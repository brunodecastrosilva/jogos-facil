/* Jogos Fácil — conta Google e sincronização dos resultados entre aparelhos.
   Usa Firebase Authentication (Google) e Firestore: um documento por pessoa em users/{uid}.
   Sincroniza só os resultados: Diário de cada nível (histórico, sequência, melhor marca),
   e o Diário de hoje em andamento. Zoom, menu e nível escolhido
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
// O Eco 2 e o Modo livre saíram do site; eco2 e recordes continuam aqui só para não apagar da conta o que já foi jogado.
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
  const fim = (v) => !!v.done || v.status === 'won' || v.status === 'lost', nova = (v) => !v.done && v.status === 'ready'; // terminado vence andamento, andamento vence não começado
  if (fim(a) !== fim(b)) return fim(a) ? a : b;
  if (nova(a) !== nova(b)) return nova(a) ? b : a;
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
  const [app, auth, fs] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore-lite.js')]);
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
    if (localStorage.getItem(AP) === null && rem.ap) guardarAp(rem.ap); // apelido escolhido em outro aparelho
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
    if (changedRemote || !snap.exists()) await F.setDoc(ref, { d: outD, mt: outMt, nome: user.displayName || '', em: F.serverTimestamp() }, { merge: true });
    setState('ok'); avisar(); publicar();
    if (changedLocal && first) {
      const last = +sessionStorage.getItem('jf-reload') || 0;
      if (Date.now() - last > 15000) { sessionStorage.setItem('jf-reload', String(Date.now())); location.reload(); }
    }
  } catch (e) {
    console.warn('[conta] sincronização falhou', e); setState('err');
  }
}
function push() { syncAll(false); }

/* ---------- Ranking do dia ----------
   ranking/{dia}/j/{uid}: apelido e, por jogo, pontos (Fácil 1, Médio 2, Difícil 3, Especialista 4), desempate (segundos ou pulsos)
   e s, o número que ordena. Só entra quem fez login e escolheu um apelido. */
const AP = 'jogos-facil:apelido', PESO = 1e7;
const RK = { m: ['minas-facil', (h) => (h.w === 1 ? Math.floor(h.ms / 1000) : -1)], f: ['frota-facil', (h) => h.t], e: ['eco', (h) => h.n] };
const apelido = () => localStorage.getItem(AP) || '';
const guardarAp = (v) => { try { raw.call(localStorage, AP, v); } catch (e) { /* segue */ } };
const limpar = (v) => String(v).replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
function meus(dia) {
  const o = {};
  Object.keys(RK).forEach((g) => {
    let p = 0, t = 0;
    JF.ORD.forEach((lv, i) => { const s = parse(localStorage.getItem(RK[g][0] + ':diario-' + lv)), h = s && s.hist && s.hist[dia], v = h ? RK[g][1](h) : -1; if (v >= 0) { p += i + 1; t += Math.round(v); } });
    if (p) { t = Math.min(t, PESO - 1); o[g] = { p, t, s: p * PESO - t }; }
  });
  return o;
}
const meuDoc = (dia) => fb.F.doc(fb.db, 'ranking', dia, 'j', user.uid);
let publicado = '';
async function publicar() {
  if (!user || !apelido()) return; const dia = JF.dayKey(), m = meus(dia); if (!Object.keys(m).length) return;
  const o = Object.assign({ n: apelido() }, m), t = dia + JSON.stringify(o); if (t === publicado) return;
  try { await fb.F.setDoc(meuDoc(dia), Object.assign(o, { q: fb.F.serverTimestamp() })); publicado = t; } catch (e) { console.warn('[ranking]', e); }
}
async function lerRanking() {
  await load(); if (user) await publicar();
  const { F, db } = fb, dia = JF.dayKey(), col = F.collection(db, 'ranking', dia, 'j'), eu = user && apelido() ? meus(dia) : {}, o = {};
  await Promise.all(Object.keys(RK).map(async (g) => {
    const s = await F.getDocs(F.query(col, F.orderBy(g + '.s', 'desc'), F.limit(5)));
    o[g] = s.docs.map((d, i) => { const v = d.data(); return { pos: i + 1, n: String(v.n), p: v[g].p, t: v[g].t, eu: !!user && d.id === user.uid }; });
    if (eu[g] && !o[g].some((x) => x.eu)) { const c = await F.getCount(F.query(col, F.where(g + '.s', '>', eu[g].s))); o[g] = o[g].slice(0, 4).concat({ pos: c.data().count + 1, n: apelido(), p: eu[g].p, t: eu[g].t, eu: true }); }
  }));
  return o;
}
async function mudarAp(v) { guardarAp(v); publicado = ''; await fb.F.setDoc(fb.F.doc(fb.db, 'users', user.uid), { ap: v }, { merge: true }).catch((e) => console.warn('[ranking]', e)); }
window.JFConta = {
  get logado() { return !!user; }, get apelido() { return apelido(); }, limpar, ranking: lerRanking,
  async entrarRanking(v) { await mudarAp(v); await publicar(); },
  async sairRanking() { await mudarAp(''); await fb.F.deleteDoc(meuDoc(JF.dayKey())).catch((e) => console.warn('[ranking]', e)); }
};
const avisar = () => dispatchEvent(new Event('jf-conta'));

async function entrar() {
  try {
    raw.call(localStorage, 'jogos-facil:conta', '1');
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

/* ---------- Interface: todo botão com data-conta abre o painel. O estilo fica em comum.css ---------- */
const G_ICON = JF.IC.google;
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STXT = { off: '', busy: 'Sincronizando…', ok: 'Resultados sincronizados neste aparelho.', err: 'Sem conexão agora. Os resultados ficam guardados aqui e sobem depois.' };
const aviso = (t) => JF.aviso(t, 5000), foto = () => (user.photoURL ? '<img alt="" referrerpolicy="no-referrer" src="' + esc(user.photoURL) + '">' : G_ICON);
let panel = null, dono = null;
function closePanel(volta) { if (!panel) return; panel.remove(); panel = null; if (volta && dono && dono.isConnected) dono.focus(); }
function openPanel(anchor) {
  closePanel(); dono = anchor;
  panel = document.createElement('div'); panel.className = 'jf-p'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Conta');
  panel.innerHTML = user
    ? '<div class="u">' + foto() + '<div><b>' + esc(user.displayName || 'Conta Google') + '</b><small>' + esc(user.email) + '</small></div></div><p class="st" role="status">' + STXT[state] + '</p><button type="button" class="btn sec" data-a="sair">Sair da conta</button>'
    : '<p><b>Seus resultados em todos os aparelhos</b></p><p>Entre para guardar o Diário, as sequências e os recordes na sua conta e continuar no celular ou no computador.</p><button type="button" class="btn jf-g" data-a="entrar">' + G_ICON + 'Entrar com Google</button>';
  if (!user) ligar(); // já deixa o login pronto para abrir no clique
  document.body.appendChild(panel);
  const r = anchor.getBoundingClientRect(), w = panel.offsetWidth;
  panel.style.top = Math.max(8, Math.min(innerHeight - panel.offsetHeight - 8, r.bottom + 8)) + 'px'; panel.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
  panel.querySelector('button').focus();
  panel.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'entrar') { closePanel(); entrar(); } else sair(); });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-conta]');
  if (!b) { if (panel && !panel.contains(e.target)) closePanel(); return; }
  if (panel) { closePanel(); return; }
  openPanel(b.id === 'jf-nav' ? document.getElementById('mb-m') : b); // o menu do celular fecha junto
  if (b.id === 'jf-nav') { const n = document.getElementById('nav'); n.classList.remove('open'); document.getElementById('mb-m').setAttribute('aria-expanded', 'false'); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(true); });
function paint() {
  const nome = user ? (user.displayName || 'Conta').split(' ')[0] : '';
  document.querySelectorAll('[data-conta]:not([data-fixo])').forEach((b) => {
    b.innerHTML = user ? foto() + '<span>' + esc(b.id === 'jf-nav' ? 'Conta · ' + nome : nome) + '</span>' : G_ICON + '<span>' + (b.id === 'jf-nav' ? 'Entrar com Google' : 'Entrar') + '</span>';
    b.setAttribute('aria-label', user ? 'Conta: ' + (user.displayName || user.email) : 'Entrar com Google'); b.setAttribute('aria-haspopup', 'dialog');
  });
}
function setState(s) { state = s; if (panel && user) { const p = panel.querySelector('.st'); if (p) p.textContent = STXT[s]; } }

paint(); avisar();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && user) { clearTimeout(pushT); push(); } });

/* Sem conta neste aparelho, o Firebase nem é carregado: fica para quando a pessoa abrir o painel. */
let ligado = null;
function ligar() {
  if (!ligado) ligado = load().then(({ A, auth }) => {
    A.getRedirectResult(auth).catch((e) => console.warn('[conta] redirect', e));
    A.onAuthStateChanged(auth, (u) => {
      if (!u) localStorage.removeItem(AP); // o apelido é da conta, não do aparelho
      user = u; paint(); avisar(); try { raw.call(localStorage, 'jogos-facil:conta', u ? '1' : '0'); } catch (e) { /* segue */ }
      if (u) syncAll(true); else setState('off');
    });
  }).catch((e) => { ligado = null; console.warn('[conta] Firebase não carregou', e); });
  return ligado;
}
if (localStorage.getItem('jogos-facil:conta') !== '0') (window.requestIdleCallback || setTimeout)(ligar); // depois de a página estar pronta
