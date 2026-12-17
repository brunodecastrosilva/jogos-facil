/* Jogos Fácil — conta Google e sincronização dos resultados entre aparelhos.
   Usa Firebase Authentication (Google) e Firestore: um documento por pessoa em users/{uid}.
   Sincroniza só os resultados: Diário de cada nível (histórico, sequência, melhor marca),
   recordes do Modo livre e o Diário de hoje em andamento. Zoom, menu e nível escolhido
   continuam de cada aparelho. */

const CFG = {
  apiKey: 'AIzaSyBuWuifcoY0l6xaOFi-NMnbYighvqT2xcQ',
  authDomain: 'jogos-facil.firebaseapp.com',
  projectId: 'jogos-facil',
  storageBucket: 'jogos-facil.firebasestorage.app',
  messagingSenderId: '916750771846',
  appId: '1:916750771846:web:3d81b8890b5f3bd93c5307'
};
const SDK = 'https://www.gstatic.com/firebasejs/11.0.2/';
const LV = '(facil|medio|dificil|expert)';
const SYNC = new RegExp('^(minas-facil|frota-facil|eco|eco2):(diario-' + LV + '|recordes|dia-' + LV + ')$');
const MT_KEY = 'jogos-facil:sync-mt';

const raw = Storage.prototype.setItem;
let mt = {}; try { mt = JSON.parse(localStorage.getItem(MT_KEY)) || {}; } catch (e) { mt = {}; }
let applying = false, user = null, fb = null, pushT = 0, state = 'off';

/* Marca a hora de cada gravação de resultado e agenda o envio. */
Storage.prototype.setItem = function (k, v) {
  raw.call(this, k, v);
  if (this === localStorage && !applying && SYNC.test(k)) {
    mt[k] = Date.now();
    try { raw.call(localStorage, MT_KEY, JSON.stringify(mt)); } catch (e) { /* segue */ }
    if (user) { clearTimeout(pushT); pushT = setTimeout(push, 1500); }
  }
};

/* ---------- Mescla ---------- */
const parse = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
const isWin = (e) => (e && e.w !== undefined ? e.w === 1 : true);
const score = (e) => (e.ms !== undefined ? e.ms : e.t !== undefined ? e.t : e.n);
function nextDay(k) { const p = k.split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + 1)); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); }

function mergeDiario(a, b) {
  if (!a || !a.hist) return b; if (!b || !b.hist) return a;
  const o = Object.assign({}, b, a), hist = Object.assign({}, b.hist, a.hist);
  const ks = Object.keys(hist).sort();
  o.hist = hist; o.played = ks.length;
  if ('wins' in a || 'wins' in b) o.wins = ks.filter((k) => isWin(hist[k])).length;
  if ('sum' in a || 'sum' in b) o.sum = ks.reduce((s, k) => s + (hist[k].n || 0), 0);
  let best = null, streak = 0, max = 0, last = '', prev = null;
  ks.forEach((k) => {
    const e = hist[k];
    if (isWin(e)) {
      const v = score(e); if (typeof v === 'number' && (best === null || v < best)) best = v;
      streak = prev && isWin(hist[prev]) && nextDay(prev) === k ? streak + 1 : 1; last = k;
    } else streak = 0;
    if (streak > max) max = streak; prev = k;
  });
  o.best = best; o.streak = streak; o.lastWin = last;
  o.max = Math.max(max, a.max || 0, b.max || 0);
  return o;
}
function mergeRec(a, b) {
  if (!a || typeof a !== 'object') return b; if (!b || typeof b !== 'object') return a;
  const o = Object.assign({}, b, a);
  Object.keys(o).forEach((lv) => {
    const x = a[lv], y = b[lv];
    if (x == null || y == null) return;
    if (typeof x === 'number' && typeof y === 'number') o[lv] = Math.min(x, y);
    else if (typeof x === 'object' && typeof y === 'object') {
      const bs = [x.best, y.best].filter((v) => typeof v === 'number');
      o[lv] = Object.assign({}, y, x, { best: bs.length ? Math.min(...bs) : null, wins: Math.max(x.wins || 0, y.wins || 0), games: Math.max(x.games || 0, y.games || 0) });
    }
  });
  return o;
}
function mergeDia(a, b, ta, tb) {
  if (!a) return b; if (!b) return a;
  if (a.key !== b.key) return (a.key || '') > (b.key || '') ? a : b;
  if (!!a.done !== !!b.done) return a.done ? a : b;
  return (ta || 0) >= (tb || 0) ? a : b;
}
function merge(k, a, b, ta, tb) {
  const s = k.split(':')[1];
  if (s.startsWith('diario-')) return mergeDiario(a, b);
  if (s === 'recordes') return mergeRec(a, b);
  return mergeDia(a, b, ta, tb);
}

/* ---------- Firebase ---------- */
async function load() {
  if (fb) return fb;
  const [app, auth, fs] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]);
  const a = app.initializeApp(CFG);
  fb = { auth: auth.getAuth(a), db: fs.getFirestore(a), A: auth, F: fs };
  fb.auth.languageCode = 'pt';
  return fb;
}
function localKeys() { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (SYNC.test(k)) out.push(k); } return out; }

/* Junta o que está no aparelho com o que está na nuvem e grava nos dois lados. */
async function syncAll(first) {
  if (!user) return;
  setState('busy');
  try {
    const { F, db } = fb, ref = F.doc(db, 'users', user.uid);
    const snap = await F.getDoc(ref), rem = snap.exists() ? snap.data() : {}, rd = rem.d || {}, rmt = rem.mt || {};
    const keys = new Set(localKeys().concat(Object.keys(rd).filter((k) => SYNC.test(k))));
    const outD = {}, outMt = {}; let changedLocal = false, changedRemote = false;
    keys.forEach((k) => {
      const ls = localStorage.getItem(k), loc = parse(ls), re = parse(rd[k] || 'null');
      const m = merge(k, loc, re, mt[k], rmt[k]); if (m == null) return;
      const js = JSON.stringify(m), t = Math.max(mt[k] || 0, rmt[k] || 0);
      outD[k] = js; outMt[k] = t;
      if (js !== ls) { applying = true; try { raw.call(localStorage, k, js); } catch (e) { /* segue */ } applying = false; mt[k] = t; changedLocal = true; }
      if (js !== rd[k]) changedRemote = true;
    });
    try { raw.call(localStorage, MT_KEY, JSON.stringify(mt)); } catch (e) { /* segue */ }
    if (changedRemote || !snap.exists()) await F.setDoc(ref, { d: outD, mt: outMt, nome: user.displayName || '', em: F.serverTimestamp() });
    setState('ok');
    if (changedLocal && first) {
      const last = +sessionStorage.getItem('jf-reload') || 0;
      if (Date.now() - last > 15000) { sessionStorage.setItem('jf-reload', String(Date.now())); location.reload(); }
    }
  } catch (e) {
    console.warn('[conta] sincronização falhou', e); setState('err');
  }
}
function push() { syncAll(false); }

async function entrar() {
  try {
    await load();
    const { A, auth } = fb, prov = new A.GoogleAuthProvider();
    prov.setCustomParameters({ prompt: 'select_account' });
    try { await A.signInWithPopup(auth, prov); }
    catch (e) {
      if (/popup-blocked|operation-not-supported|web-storage-unsupported/.test(e.code || '')) await A.signInWithRedirect(auth, prov);
      else if (!/popup-closed|cancelled-popup/.test(e.code || '')) { console.warn('[conta]', e); aviso('Não foi possível entrar: ' + (e.code || e.message)); }
    }
  } catch (e) { console.warn('[conta]', e); aviso('Não foi possível carregar o login. Verifique a internet.'); }
}
async function sair() { closePanel(); if (fb) await fb.A.signOut(fb.auth); }

/* ---------- Interface ---------- */
const css = document.createElement('style');
css.textContent = `
.jf-p{position:fixed;z-index:200;min-width:250px;max-width:300px;background:#0F2433;border:1px solid #2A4D63;border-radius:12px;padding:14px;box-shadow:0 12px 32px rgba(0,0,0,.45);color:#E6F1F7;font:14px/1.4 inherit}
.jf-p .u{display:flex;gap:10px;align-items:center;margin-bottom:10px}.jf-p img{width:36px;height:36px;border-radius:50%}
.jf-p b{display:block;font-size:15px}.jf-p small{color:#8FB0C3;display:block;overflow:hidden;text-overflow:ellipsis}
.jf-p .st{font-size:13px;color:#8FB0C3;margin:0 0 12px}.jf-p button{width:100%;height:40px;border-radius:8px;border:1px solid #2A4D63;background:transparent;color:inherit;font:inherit;cursor:pointer}
.jf-p button:hover{background:#163246}.jf-p button.g{background:#fff;color:#1f1f1f;border-color:#fff;font-weight:600;display:flex;align-items:center;justify-content:center;gap:10px}
.jf-on svg{display:none}.jf-on{background-size:cover!important;background-position:center!important;border-radius:50%!important}
.jf-t{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#0F2433;border:1px solid #2A4D63;color:#E6F1F7;padding:10px 16px;border-radius:10px;z-index:210;font-size:14px}
#jf-ib{gap:8px}#jf-ib img{width:22px;height:22px;border-radius:50%}
@media (max-width:860px){#jf-ib .tx{display:none}#jf-ib{width:44px;padding:0;justify-content:center}}`;
document.head.appendChild(css);

const G_ICON = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.5 0 20.1 0 24s1 7.5 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
const CLOUD = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18a4 4 0 0 1-.5-7.97A6 6 0 0 1 18 9.5 4.25 4.25 0 0 1 17.5 18H7z"/></svg>';
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STXT = { off: '', busy: 'Sincronizando…', ok: 'Resultados sincronizados neste aparelho.', err: 'Sem conexão agora. Os resultados ficam guardados aqui e sobem depois.' };

function aviso(t) { const d = document.createElement('div'); d.className = 'jf-t'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 3500); }
let panel = null, justOpened = false;
function closePanel() { if (panel) { panel.remove(); panel = null; } }
function openPanel(anchor) {
  closePanel(); justOpened = true; setTimeout(() => { justOpened = false; }, 0);
  panel = document.createElement('div'); panel.className = 'jf-p'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Conta');
  if (user) {
    panel.innerHTML = '<div class="u">' + (user.photoURL ? '<img alt="" referrerpolicy="no-referrer" src="' + esc(user.photoURL) + '">' : '') + '<div><b>' + esc(user.displayName || 'Conta Google') + '</b><small>' + esc(user.email) + '</small></div></div><p class="st">' + STXT[state] + '</p><button type="button" data-a="sair">Sair</button>';
  } else {
    panel.innerHTML = '<p class="st" style="color:#E6F1F7;margin-bottom:8px"><b>Seus resultados em todos os aparelhos</b></p><p class="st">Entre para guardar o Diário, as sequências e os recordes na sua conta e continuar no celular ou no computador.</p><button type="button" class="g" data-a="entrar">' + G_ICON + 'Entrar com Google</button>';
  }
  document.body.appendChild(panel);
  const r = anchor && anchor.getBoundingClientRect && anchor.getBoundingClientRect(), w = panel.offsetWidth;
  if (r && r.width) { panel.style.top = Math.min(innerHeight - panel.offsetHeight - 8, r.bottom + 8) + 'px'; panel.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px'; }
  else { panel.style.top = '60px'; panel.style.right = '8px'; }
  panel.querySelector('button').focus();
  panel.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'entrar') { closePanel(); entrar(); } else sair(); });
}
document.addEventListener('click', (e) => { if (panel && !justOpened && !panel.contains(e.target) && !e.target.closest('[data-conta]')) closePanel(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(); });

/* Botões: o ícone de nuvem do cabeçalho dos jogos, uma linha "Conta" no menu e um botão no Início. */
function targets() { return [].slice.call(document.querySelectorAll('button[aria-label^="Sincronização"], [data-conta]')); }
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[aria-label^="Sincronização"], [data-conta]');
  if (!b || (panel && panel.contains(b))) return;
  e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
  if (panel) { closePanel(); return; }
  const vis = b.getBoundingClientRect().width ? b : document.querySelector('.mb-m') || b;
  openPanel(vis);
}, true);

function addButtons() {
  const nav = document.querySelector('nav[aria-label="Navegação principal"]') || document.querySelector('nav');
  const tg = document.getElementById('nav-tg');
  if (nav && !document.getElementById('jf-nav')) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'rl'; b.id = 'jf-nav'; b.setAttribute('data-conta', '');
    b.innerHTML = CLOUD + '<span>Entrar com Google</span>';
    if (tg && tg.parentNode === nav) nav.insertBefore(b, tg); else nav.appendChild(b);
  }
  const copy = document.getElementById('copy');
  if (copy && !document.getElementById('jf-ib')) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.id = 'jf-ib'; b.setAttribute('data-conta', '');
    b.innerHTML = G_ICON + '<span class="tx">Entrar</span>';
    copy.parentNode.insertBefore(b, copy);
  }
}
function paint() {
  const n = document.getElementById('jf-nav');
  if (n) { const s = n.querySelector('span'); s.textContent = user ? 'Conta · ' + (user.displayName || '').split(' ')[0] : 'Entrar com Google'; }
  const ib = document.getElementById('jf-ib');
  if (ib) ib.innerHTML = user ? (user.photoURL ? '<img alt="" referrerpolicy="no-referrer" src="' + esc(user.photoURL) + '">' : CLOUD) + '<span class="tx">' + esc((user.displayName || 'Conta').split(' ')[0]) + '</span>' : G_ICON + '<span class="tx">Entrar</span>';
  targets().forEach((b) => {
    if (!b.matches('button[aria-label^="Sincronização"]')) return;
    b.setAttribute('aria-label', user ? 'Sincronização: ligada (' + (user.displayName || user.email) + ')' : 'Sincronização: desligada. Entrar com Google');
    b.title = user ? 'Conta: ' + (user.displayName || user.email) : 'Entrar com Google';
    if (user && user.photoURL) { b.classList.add('jf-on'); b.style.backgroundImage = 'url("' + user.photoURL + '")'; }
    else { b.classList.remove('jf-on'); b.style.backgroundImage = ''; }
  });
}
function setState(s) { state = s; if (panel && user) { const p = panel.querySelector('.st'); if (p) p.textContent = STXT[s]; } }

addButtons(); paint();
/* O Minas redesenha a tela; recoloca os botões se sumirem. */
new MutationObserver(() => { if (!document.getElementById('jf-nav') && document.querySelector('nav')) { addButtons(); paint(); } }).observe(document.body, { childList: true, subtree: true });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && user) { clearTimeout(pushT); push(); } });

load().then(({ A, auth }) => {
  A.getRedirectResult(auth).catch((e) => console.warn('[conta] redirect', e));
  A.onAuthStateChanged(auth, (u) => {
    user = u; paint();
    if (u) syncAll(true); else setState('off');
  });
}).catch((e) => console.warn('[conta] Firebase não carregou', e));
