/* Jogos Fácil — código comum a todas as páginas: datas do Diário, casca (menu, cabeçalho, mostradores),
   zoom, tamanho do tabuleiro, janelas, avisos, resultado do Diário, recordes e barra de ferramentas do celular.
   Cada jogo entrega um objeto com o que é só dele e chama JF.ligar(jogo). */
const JF = (() => {
'use strict';
const SITE = 'https://brunodecastrosilva.github.io/jogos-facil/';
const ORD = ['facil', 'medio', 'dificil', 'expert'];
const NOME = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil', expert: 'Especialista' };
const CURTO = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil', expert: 'Expert' };
const JOGOS = [
  { id: 'minas', nome: 'Minas Fácil', curto: 'Minas', page: 'minas.html', pre: 'minas-facil:' },
  { id: 'frota', nome: 'Frota Fácil', curto: 'Frota', page: 'frota.html', pre: 'frota-facil:' },
  { id: 'eco', nome: 'Eco', curto: 'Eco', page: 'eco.html', pre: 'eco:' },
  { id: 'eco2', nome: 'Eco 2', curto: 'Eco 2', page: 'eco2.html', pre: 'eco2:' }
];
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const raiz = document.documentElement;

/* ---------- Formato da tela ---------- */
const mqMob = matchMedia('(max-width:860px),(max-height:500px)'), mqDeit = matchMedia('(max-height:500px) and (orientation:landscape)');
const mqCalmo = matchMedia('(prefers-reduced-motion:reduce)');
function formato() { raiz.classList.toggle('mob', mqMob.matches); raiz.classList.toggle('deit', mqDeit.matches); }
formato();
const mob = () => mqMob.matches, deitado = () => mqDeit.matches, calmo = () => mqCalmo.matches;

/* ---------- Datas do Diário (dia local do jogador) ---------- */
const INICIO = Date.UTC(2026, 11, 9); // Diário #1
const dd2 = (v) => String(v).padStart(2, '0');
const partes = (k) => k.split('-').map(Number);
const dayKey = (d) => { d = d || new Date(); return d.getFullYear() + '-' + dd2(d.getMonth() + 1) + '-' + dd2(d.getDate()); };
const dayNum = (k) => { const p = partes(k || dayKey()); return Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - INICIO) / 864e5) + 1; };
const dayLabel = (k) => { const p = k.split('-'); return p[2] + '/' + p[1]; };
const dayLong = (k) => { const p = partes(k), t = new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1); };
const prevKey = (k) => { const p = partes(k), d = new Date(Date.UTC(p[0], p[1] - 1, p[2] - 1)); return d.getUTCFullYear() + '-' + dd2(d.getUTCMonth() + 1) + '-' + dd2(d.getUTCDate()); };
const falta = () => { const n = new Date(), l = Math.max(0, Math.floor((new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n) / 1000)); return Math.floor(l / 3600) + ':' + dd2(Math.floor(l / 60) % 60) + ':' + dd2(l % 60); };
const fmt = (s) => Math.floor(s / 60) + ':' + dd2(Math.floor(s) % 60);
// Sorteio com semente: o mesmo texto dá sempre a mesma sequência, então o Diário é igual para todo mundo.
function sorteio(txt) {
  let h = 1779033703 ^ txt.length;
  for (let i = 0; i < txt.length; i++) { h = Math.imul(h ^ txt.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ---------- Guardar no navegador ---------- */
const loja = (pre) => ({
  get(k) { try { return JSON.parse(localStorage.getItem(pre + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(pre + k, JSON.stringify(v)); } catch (e) { /* segue só na memória */ } }
});
const sequencia = (s) => { const k = dayKey(); return s && (s.lastWin === k || s.lastWin === prevKey(k)) ? s.streak || 0 : 0; };

/* ---------- Ícones ---------- */
const ic = (d, x) => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"' + (x || '') + '>' + d + '</svg>';
const IC = {
  casa: ic('<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5"/>'), mais: ic('<path d="M12 5v14M5 12h14"/>'), menos: ic('<path d="M5 12h14"/>'),
  dia: ic('<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.6" fill="currentColor"/>'),
  livre: ic('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16"/>'),
  rec: ic('<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7"/>'),
  como: ic('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.5-1.2 1-1.2 1.9M12 17h.01"/>'),
  rail: ic('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/><path class="chev" d="M16 9.5l-2.5 2.5 2.5 2.5"/>'),
  pontos: ic('<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g>'),
  fechar: ic('<path d="M6 6l12 12M18 6L6 18"/>'), certo: ic('<path d="M5 12.5l4.5 4.5L19 7"/>'),
  menor: ic('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20M8 10.5h5"/>'), maior: ic('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20M8 10.5h5M10.5 8v5"/>'),
  desfazer: ic('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
  google: '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.5 0 20.1 0 24s1 7.5 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>'
};
// Desenhos usados dentro dos blocos e nas capas do Início.
const ONDA = '<svg class="ic wvs" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/></svg>';
const SUB = '<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#jf-sub"/></svg>';
const MINA = '<span class="mw" aria-hidden="true"><svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(18 50 50)"><rect x="46" y="5" width="8" height="20" rx="4" fill="#A66941"></rect><rect x="47.2" y="6.5" width="2.2" height="14" rx="1.1" fill="#D19F7A"></rect><rect x="43.2" y="13.5" width="13.6" height="6" rx="2.2" fill="#8295A0"></rect></g><g transform="rotate(54 50 50)"><rect x="46" y="5" width="8" height="20" rx="4" fill="#804C2E"></rect><rect x="47.2" y="6.5" width="2.2" height="14" rx="1.1" fill="#AC7957"></rect><rect x="43.2" y="13.5" width="13.6" height="6" rx="2.2" fill="#576974"></rect></g><g transform="rotate(90 50 50)"><rect x="46" y="5" width="8" height="20" rx="4" fill="#5D321D"></rect><rect x="47.2" y="6.5" width="2.2" height="14" rx="1.1" fill="#8B5737"></rect><rect x="43.2" y="13.5" width="13.6" height="6" rx="2.2" fill="#30424D"></rect></g><g transform="rotate(126 50 50)"><rect x="46" y="5" width="8" height="20" rx="4" fill="#4B2514"></rect><rect x="47.2" y="6.5" width="2.2" height="14" rx="1.1" fill="#7B4627"></rect><rect x="43.2" y="13.5" width="13.6" height="6" rx="2.2" fill="#1C2E39"></rect></g><g transform="rotate(162 50 50)"><rect x="46" y="5" width="8" height="20" rx="4" fill="#512917"></rect><rect x="47.2" y="6.5" width="2.2" height="14" rx="1.1" fill="#804C2C"></rect><rect x="43.2" y="13.5" width="13.6" height="6" rx="2.2" fill="#233540"></rect></g><g transform="rotate(198 50 50)"><rect x="46" y="5" width="8" height="20" rx="4" fill="#6D3E25"></rect><rect x="47.2" y="6.5" width="2.2" height="14" rx="1.1" fill="#9A6746"></rect><rect x="43.2" y="13.5" width="13.6" height="6" rx="2.2" fill="#42545F"></rect></g><g transform="rotate(234 50 50)"><rect x="46" y="5" width="8" height="20" rx="4" fill="#935B38"></rect><rect x="47.2" y="6.5" width="2.2" height="14" rx="1.1" fill="#BF8D69"></rect><rect x="43.2" y="13.5" width="13.6" height="6" rx="2.2" fill="#6D808B"></rect></g><g transform="rotate(270 50 50)"><rect x="46" y="5" width="8" height="20" rx="4" fill="#B67549"></rect><rect x="47.2" y="6.5" width="2.2" height="14" rx="1.1" fill="#E0AF89"></rect><rect x="43.2" y="13.5" width="13.6" height="6" rx="2.2" fill="#94A7B2"></rect></g><g transform="rotate(306 50 50)"><rect x="46" y="5" width="8" height="20" rx="4" fill="#C88252"></rect><rect x="47.2" y="6.5" width="2.2" height="14" rx="1.1" fill="#F0C099"></rect><rect x="43.2" y="13.5" width="13.6" height="6" rx="2.2" fill="#A8BBC6"></rect></g><g transform="rotate(342 50 50)"><rect x="46" y="5" width="8" height="20" rx="4" fill="#C27E4F"></rect><rect x="47.2" y="6.5" width="2.2" height="14" rx="1.1" fill="#EBBA94"></rect><rect x="43.2" y="13.5" width="13.6" height="6" rx="2.2" fill="#A1B4BF"></rect></g></svg><i></i><svg viewBox="0 0 100 100" aria-hidden="true"><rect x="18.8" y="48.4" width="62.4" height="2.4" rx="1.2" fill="#10222C" opacity=".75"></rect><rect x="19.5" y="50.8" width="61" height="1" rx=".5" fill="#FFFFFF" opacity=".28"></rect><circle cx="38" cy="34" r="6.4" fill="#4E6A76" stroke="#22363F" stroke-width="1"></circle><path d="M38 34L34.7 29.6" stroke="#8A4E2A" stroke-width="6.2" stroke-linecap="round" fill="none"></path><circle cx="34.7" cy="29.6" r="3.1" fill="#C98352"></circle><circle cx="33.8" cy="28.7" r="1.3" fill="#F6D2B0"></circle><circle cx="64" cy="33" r="6.4" fill="#4E6A76" stroke="#22363F" stroke-width="1"></circle><path d="M64 33L67.5 28.8" stroke="#8A4E2A" stroke-width="6.2" stroke-linecap="round" fill="none"></path><circle cx="67.5" cy="28.8" r="3.1" fill="#C98352"></circle><circle cx="66.6" cy="27.9" r="1.3" fill="#F6D2B0"></circle><circle cx="34" cy="66" r="6.4" fill="#4E6A76" stroke="#22363F" stroke-width="1"></circle><path d="M34 66L30.1 69.9" stroke="#8A4E2A" stroke-width="6.2" stroke-linecap="round" fill="none"></path><circle cx="30.1" cy="69.9" r="3.1" fill="#C98352"></circle><circle cx="29.2" cy="69.0" r="1.3" fill="#F6D2B0"></circle><circle cx="63" cy="69" r="6.4" fill="#4E6A76" stroke="#22363F" stroke-width="1"></circle><path d="M63 69L66.1 73.5" stroke="#8A4E2A" stroke-width="6.2" stroke-linecap="round" fill="none"></path><circle cx="66.1" cy="73.5" r="3.1" fill="#C98352"></circle><circle cx="65.2" cy="72.6" r="1.3" fill="#F6D2B0"></circle></svg></span>', FLAG = '<span class="fg"><i></i></span>';
const SIMBOLOS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="jf-aco" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F1F7F7"/><stop offset=".3" stop-color="#A9C0C7"/><stop offset=".7" stop-color="#5E7C87"/><stop offset="1" stop-color="#223945"/></linearGradient>' +
  '<symbol id="jf-sub" viewBox="0 0 40 40"><path d="M22 10V5.5h5" stroke="#C9D8DD" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 18l1.6-7.2A2 2 0 0 1 18.6 9.3h5.6a2 2 0 0 1 2 1.5L28 18z" fill="url(#jf-aco)"/><path d="M4 16.5l4.5 4v5l-4.5 4z" fill="#5E7C87"/><rect x="6.5" y="16.5" width="31" height="13" rx="6.5" fill="url(#jf-aco)"/><path d="M12 18.4h19" stroke="#fff" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"/><g fill="#FFC65C" stroke="#3A2A08" stroke-width=".9"><circle cx="15" cy="23" r="2"/><circle cx="22" cy="23" r="2"/><circle cx="29" cy="23" r="2"/></g></symbol></defs></svg>';
const SONAR = '<span class="tela"></span><span class="sweep"></span><span class="blip"></span><span class="vidro"></span>' + IC.certo.replace('"ic"', '"ic ok"') + IC.fechar.replace('"ic"', '"ic no"');

/* ---------- Aviso ---------- */
let avT = 0;
function aviso(t, ms) {
  const el = $('#toast'); if (!el) return;
  el.hidden = true; delete el.dataset.dica; if (!t) return;
  el.textContent = t; void el.offsetWidth; el.hidden = false; clearTimeout(avT); avT = setTimeout(() => { el.hidden = true; }, ms || Math.max(2600, 1200 + t.length * 45));
}

/* ---------- Janela ---------- */
let abridor = null, jnT = 0, contaT = 0;
const janelaAberta = () => { const w = $('#dgw'); return !!w && !w.hidden && !w.classList.contains('out'); };
function janela(o) {
  clearTimeout(jnT); clearInterval(contaT); abridor = document.activeElement; aviso('');
  $('#dg-t').textContent = o.titulo; $('#dg-s').textContent = o.sub || ''; $('#dg-s').hidden = !o.sub;
  const b = $('#dg-b'), f = $('#dg-f'); b.textContent = ''; f.textContent = ''; b.hidden = !o.corpo;
  if (o.corpo) b.appendChild(o.corpo);
  (o.acoes || []).forEach((a) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'btn ' + a.cls; x.textContent = a.nome; x.onclick = () => a.faz(x); f.appendChild(x); });
  $('#scrim').className = 'scrim'; $('#dgw').className = 'dgw'; $('#scrim').hidden = false; $('#dgw').hidden = false;
  $('.app').inert = true; $('#dg').scrollTop = 0; $('#dg').focus();
}
function fecharJanela() {
  if (!janelaAberta()) return;
  clearInterval(contaT); $('.app').inert = false;
  const fim = () => { $('#scrim').hidden = true; $('#dgw').hidden = true; };
  if (calmo()) fim(); else { $('#scrim').classList.add('out'); $('#dgw').classList.add('out'); jnT = setTimeout(fim, 280); }
  if (abridor && abridor.isConnected && abridor.focus) abridor.focus({ preventScroll: true });
}

/* ---------- Compartilhar ---------- */
function compartilhar(btn, txt, onde) {
  const rot = btn.textContent, texto = txt + '\n' + SITE;
  const ok = () => { if (!btn.offsetWidth) { aviso('Resultado copiado.'); return; } btn.textContent = 'Copiado!'; setTimeout(() => { btn.textContent = rot; }, 2200); };
  const manual = () => {
    onde.innerHTML = '<p class="nxt">Não deu para copiar sozinho. Selecione o texto abaixo e copie:</p><textarea class="ta" readonly aria-label="Resultado para compartilhar"></textarea>';
    const t = $('textarea', onde); t.value = texto; t.focus(); t.select();
  };
  const antigo = () => {
    try { const t = document.createElement('textarea'); t.value = texto; t.readOnly = true; t.style.cssText = 'position:fixed;opacity:0'; btn.parentNode.appendChild(t); t.select(); const r = document.execCommand('copy'); t.remove(); if (r) ok(); else manual(); } catch (e) { manual(); }
  };
  const copiar = () => { try { navigator.clipboard.writeText(texto).then(ok, antigo); } catch (e) { antigo(); } };
  // No celular, abre a folha de compartilhar do próprio aparelho (WhatsApp, Mensagens…).
  if (mob() && navigator.share) navigator.share({ text: texto }).catch((e) => { if (e.name !== 'AbortError') copiar(); }); else copiar();
}

/* ---------- Próximo Diário ainda não jogado: os outros níveis deste jogo, depois os outros jogos ---------- */
function proximo(id, lv) {
  const key = dayKey(), gi = JOGOS.findIndex((g) => g.id === id), li = ORD.indexOf(lv);
  const feito = (g, l) => { const s = loja(g.pre).get('diario-' + l); return !!(s && s.hist && s.hist[key]); };
  for (let j = 1; j < 4; j++) { const l = ORD[(li + j) % 4]; if (!feito(JOGOS[gi], l)) return { lv: l, nome: 'Próximo: ' + NOME[l] }; }
  for (let k = 1; k < JOGOS.length; k++) { const g = JOGOS[(gi + k) % JOGOS.length]; for (const l of ORD) if (!feito(g, l)) return { href: g.page + '#diario-' + l, nome: 'Próximo: ' + g.curto + ' · ' + NOME[l] }; }
  return { href: 'index.html', nome: 'Tudo feito hoje · Início' };
}

/* ====================== Casca e controle dos jogos ====================== */
let J = null, L = null, modo = '', dlv = 'medio', vista = 'jogo', zoom = 1, ro = null;

function casca(o) {
  const g = JOGOS.find((x) => x.id === o.id); L = loja(g.pre);
  const item = (v, i, t) => '<button class="rl" type="button" data-v="' + v + '">' + i + '<span' + (v === 'dia' ? ' id="nav-dia"' : '') + '>' + t + '</span></button>';
  document.body.insertAdjacentHTML('beforeend', SIMBOLOS +
    '<div class="app"><nav class="nav" id="nav" aria-label="Navegação principal"><a class="brand" href="index.html" aria-label="' + g.nome + '. Voltar ao Início"><img src="icone.svg" alt="" width="32" height="32"><span>' + g.nome + '</span></a>' +
    '<a class="rl so-desk" href="index.html">' + IC.casa + '<span>Início</span></a><button class="btn go novo" id="b-novo" type="button">' + IC.mais + '<span>Novo jogo</span></button>' +
    item('dia', IC.dia, 'Diário') + item('livre', IC.livre, 'Modo livre') + item('rec', IC.rec, 'Recordes') + item('como', IC.como, 'Como jogar') +
    '<button class="rl so-mob" id="jf-nav" type="button" data-conta>' + IC.google + '<span>Entrar com Google</span></button>' +
    '<button class="rl ntg so-desk" id="nav-tg" type="button">' + IC.rail + '<span>Recolher menu</span></button></nav>' +
    '<div class="col"><header class="cab"><div class="zm so-desk" role="group" aria-label="Zoom do tabuleiro"><button class="ib" id="z-out" type="button" aria-label="Diminuir o tabuleiro" title="Diminuir">' + IC.menor + '</button><button class="zv" id="z-v" type="button" title="Voltar ao tamanho automático">100%</button><button class="ib" id="z-in" type="button" aria-label="Aumentar o tabuleiro" title="Aumentar">' + IC.maior + '</button></div>' +
    '<a class="ib so-mob" href="index.html" aria-label="Início">' + IC.casa + '</a><div class="seg dseg" id="dseg" role="group" aria-label="Nível"></div>' +
    '<div class="cd so-desk"><button class="btn ghost" id="jf-ib" type="button" data-conta>' + IC.google + '<span>Entrar</span></button></div><button class="ib so-mob" id="mb-m" type="button" aria-label="Menu" aria-expanded="false" aria-controls="nav">' + IC.pontos + '</button></header>' +
    '<main class="main" id="main"><div class="play" id="v-jogo"><div class="top"><div><span class="cap" id="cap-a">' + o.leds[0] + '</span><div class="led" id="led-a" role="img"></div></div><button class="face idle" id="face" type="button">' + SONAR + '</button><div><span class="cap">' + o.leds[1] + '</span><div class="led" id="led-b" role="img"></div></div>' + (o.topo || '') + '</div>' +
    '<div class="palco" id="palco"><div class="bw" id="bw"><div class="bd" id="bd" role="group" aria-label="Tabuleiro"></div></div>' + (o.lado || '') + '</div>' + (o.pe || '') + '</div>' +
    '<div class="page" id="v-rec" hidden></div><div class="page" id="v-como" hidden></div></main><div class="mtb" id="mtb" role="toolbar" aria-label="Ferramentas"></div></div></div>' +
    '<div class="scrim" id="scrim" hidden></div><div class="dgw" id="dgw" hidden><div class="dg" id="dg" role="dialog" aria-modal="true" aria-labelledby="dg-t" tabindex="-1"><div class="dgh"><div><h2 id="dg-t"></h2><p id="dg-s"></p></div><button class="ib" id="dg-x" type="button" aria-label="Fechar">' + IC.fechar + '</button></div><div id="dg-b"></div><div class="dgf" id="dg-f"></div></div></div>' +
    '<p class="toast" id="toast" role="status" hidden></p>');
  return L;
}

/* ---------- Mostradores ---------- */
function led(q, txt, lab) { const e = $('#led-' + q); if (e.textContent !== String(txt)) e.textContent = txt; if (lab) e.setAttribute('aria-label', lab); }
// estado: 'idle' parado, '' girando, 'busy' preparando, 'won', 'lost'
function sonar(estado) {
  const f = $('#face'), c = 'face' + (estado ? ' ' + estado : ''), fim = estado === 'won' || estado === 'lost', dia = modo === 'dia';
  if (f.className !== c) f.className = c;
  const t = dia ? (fim ? 'Ver o resultado do Diário' : 'Sonar do Diário') : 'Começar outro ' + J.obj;
  if (f.title !== t) { f.title = t; f.setAttribute('aria-label', (estado === 'won' ? 'Vitória. ' : estado === 'lost' ? 'Derrota. ' : '') + t); }
}

/* ---------- Níveis ---------- */
function niveis() {
  const el = $('#dseg'), on = modo === 'dia' ? dlv : J.nivelLivre(), key = dayKey();
  const h = ORD.map((k) => {
    const st = modo === 'dia' ? J.situacao(k, key) : '', d = { won: ', resolvido hoje', lost: ', perdido hoje', play: ', em andamento' }[st] || '';
    return '<button class="sg" type="button" data-k="' + k + '" aria-pressed="' + (k === on) + '" aria-label="' + NOME[k] + d + '">' + (mob() && innerWidth < 480 ? CURTO[k] : NOME[k]) +
      (st === 'won' ? '<span class="ck" aria-hidden="true">✓</span>' : st === 'lost' ? '<span class="xk" aria-hidden="true">✗</span>' : st === 'play' && k !== on ? '<span class="pk" aria-hidden="true"></span>' : '') + '</button>';
  }).join('');
  if (el._h !== h) { el._h = h; el.innerHTML = h; }
  el.setAttribute('aria-label', modo === 'dia' ? 'Nível do Diário' : 'Nível do Modo livre');
  $('#nav-dia').textContent = 'Diário #' + dayNum();
}
function escolher(k) {
  if (modo === 'dia') { if (k !== dlv) abrirDia(k); return; }
  if (k === J.nivelLivre() && !J.acabou()) return;
  confirmar(() => { J.novoLivre(k); depois(); });
}
// Pergunta antes de jogar fora uma partida do Modo livre em andamento.
function confirmar(faz) {
  if (!J.andando()) { faz(); return; }
  janela({ titulo: 'Começar outro ' + J.obj + '?', sub: 'O ' + J.obj + ' atual será descartado. Não dá para desfazer.', acoes: [{ nome: 'Descartar ' + J.obj, cls: 'del', faz() { fecharJanela(); faz(); } }, { nome: 'Continuar jogando', cls: 'sec', faz: fecharJanela }] });
}
function depois() { rota(true); niveis(); ferramentas(); }
function abrirDia(lv) { J.sair(); modo = 'dia'; dlv = lv; L.set('dia-nivel', lv); J.abrirDia(lv, dayKey()); depois(); tocar(); }
function ir(v) {
  menu(false);
  if (v === 'dia' || v === 'livre') {
    if (v !== modo) { if (v === 'dia') abrirDia(dlv); else { if (modo) J.sair(); modo = 'livre'; J.abrirLivre(); depois(); } }
    v = 'jogo';
  }
  const antes = vista; vista = v;
  $('#v-jogo').hidden = v !== 'jogo'; $('#v-rec').hidden = v !== 'rec'; $('#v-como').hidden = v !== 'como';
  const c = v === 'jogo' ? modo : v;
  $$('.rl[data-v]').forEach((b) => { if (b.dataset.v === c) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (v === 'rec') recordes();
  if (v !== 'jogo') $('#main').scrollTop = 0;
  if (antes !== v) aviso('');
  ferramentas(); tocar(); medir();
}
// O tempo só corre com o jogo na tela.
function tocar() { if (vista === 'jogo' && !document.hidden) J.retomar(); else J.pausar(); }

/* ---------- Endereço: #diario-<nível> ou #livre ---------- */
function rota(grava) {
  if (grava) { const h = modo === 'dia' ? '#diario-' + dlv : '#livre'; if (location.hash !== h) try { history.replaceState(null, '', h); } catch (e) { /* segue */ } return null; }
  const h = location.hash.slice(1), m = /^diario-(\w+)$/.exec(h);
  return m && NOME[m[1]] ? { m: 'dia', lv: m[1] } : h === 'livre' ? { m: 'livre' } : h === 'diario' ? { m: 'dia' } : null;
}

/* ---------- Novo jogo ---------- */
function novoJogo() {
  menu(false);
  let sel = J.nivelLivre() || ORD.find((k) => k === L.get('nivel')) || 'medio';
  const corpo = document.createElement('div'), seg = document.createElement('div'), nota = document.createElement('p'); let extra = null;
  seg.className = 'seg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Nível'); nota.style.marginTop = '12px';
  const pinta = () => { $$('button', seg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === sel))); nota.textContent = sel ? J.sobre(sel) : 'Medidas à sua escolha. Não entra nos recordes.'; };
  ORD.forEach((k) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'sg'; b.dataset.k = k; b.textContent = NOME[k]; b.onclick = () => { sel = k; if (extra) extra.nivel(k); pinta(); }; seg.appendChild(b); });
  corpo.append(seg, nota);
  if (J.medidas) { extra = J.medidas((k) => { sel = k; pinta(); }); corpo.appendChild(extra.el); }
  pinta();
  janela({ titulo: 'Novo jogo', sub: 'Abre no Modo livre. ' + J.garantia, corpo, acoes: [{ nome: 'Começar jogo', cls: 'go', faz() { fecharJanela(); if (modo !== 'livre') { J.sair(); modo = 'livre'; } J.novoLivre(sel || extra.valor()); depois(); ir('livre'); } }] });
}

/* ---------- Resultado do Diário ---------- */
function resultado() {
  const r = J.resultado(); if (!r) return;
  const nx = proximo(J.id, dlv), key = r.key, corpo = document.createElement('div');
  corpo.innerHTML = '<p class="dres">' + r.frase + '</p>' + (r.trilha ? '<p class="trail" aria-hidden="true">' + r.trilha + '</p>' : '') + '<div class="st4">' + r.quadros.map((x) => '<div class="stb"><b>' + x[0] + '</b><span>' + x[1] + '</span></div>').join('') + '</div><p class="nxt"></p><div class="man"></div>';
  const cd = () => { $('.nxt', corpo).innerHTML = key !== dayKey() ? 'O ' + J.obj + ' novo já está disponível. Feche esta janela para jogar.' : 'Próximo ' + J.obj + ' em <b>' + falta() + '</b>'; };
  janela({ titulo: 'Diário #' + dayNum(key) + ' · ' + NOME[dlv], sub: dayLong(key), corpo, acoes: [
    { nome: 'Compartilhar', cls: 'pri', faz: (b) => compartilhar(b, J.nome + ' · ' + NOME[dlv] + ' #' + dayNum(key) + ' · ' + dayLabel(key) + '\n' + r.texto + (r.seq > 1 ? '\n🔥 ' + r.seq + ' dias seguidos' : ''), $('.man', corpo)) },
    { nome: nx.nome, cls: 'sec', faz() { fecharJanela(); if (nx.lv) { abrirDia(nx.lv); ir('dia'); } else location.href = nx.href; } }] });
  cd(); contaT = setInterval(cd, 1000);
}
// Chamado pelo jogo no fim do Diário: marca o nível e abre o resultado depois da animação.
function fimDoDia(ms) { niveis(); const k = dlv; setTimeout(() => { if (modo === 'dia' && dlv === k && vista === 'jogo' && J.acabou() && !janelaAberta()) resultado(); }, ms); }

/* ---------- Recordes ---------- */
function recordes() {
  const r = J.recordes(), lista = (a) => '<ul class="rec">' + a.map((x) => '<li><div><b>' + x[0] + '</b><span>' + x[1] + '</span></div>' + (x[2] === null ? '<span>' + (x[3] || '—') + '</span>' : '<b class="t">' + x[2] + '</b>') + '</li>').join('') + '</ul>';
  $('#v-rec').innerHTML = '<h1>Recordes</h1><p>' + r.nota + ' Tudo fica guardado neste navegador e, se você entrar com o Google, também na sua conta.</p><h2>Diário</h2>' + lista(r.dia) + '<h2>Modo livre</h2>' + lista(r.livre) + (r.fim ? '<p>' + r.fim + '</p>' : '');
}
function passos(a, fim) {
  $('#v-como').innerHTML = '<h1>Como jogar</h1><p>' + a.length + ' passos, na ordem em que você usa.</p>' + a.map((s, i) => '<section class="gs"><div class="gi" aria-hidden="true">' + s[0] + '</div><div class="gt"><h2><span class="gn" aria-hidden="true">' + (i + 1) + '</span>' + s[1] + '</h2>' + [].concat(s[2]).map((p) => '<p>' + p + '</p>').join('') + '</div></section>').join('') + (fim ? '<p>' + fim + '</p>' : '');
}

/* ---------- Tamanho do tabuleiro ----------
   O palco ocupa todo o espaço livre; o bloco é o maior que cabe, entre um mínimo confortável e 64 px, vezes a lupa.
   J.grade() diz as colunas e linhas em blocos (a Frota soma .8 dos números) e a largura de um painel ao lado. */
let mT = 0;
function medir() { cancelAnimationFrame(mT); mT = requestAnimationFrame(medirJa); }
function medirJa() {
  if (!J || vista !== 'jogo') return;
  const g = J.grade(); if (!g) return;
  const m = mob(), p = $('#palco'), pad = m ? 8 : 16, W = p.clientWidth - pad - (g.lado || 0), H = p.clientHeight - pad;
  if (W < 40) return;
  // Se couber inteiro com blocos razoáveis, cabe sem rolar; senão, blocos de tamanho confortável e o tabuleiro rola.
  const livre = m ? 26 : 22, min = m ? 30 : 26, cabe = (gp) => Math.min((W - gp * Math.ceil(g.cols - 1)) / g.cols, m && !deitado() ? 99 : (H - gp * Math.ceil(g.lins - 1)) / g.lins);
  let gp = 4, cs = cabe(4); if (cs < 34) { gp = 3; cs = cabe(3); }
  if (m) { const t = Math.min(cs, (H - 4 * Math.ceil(g.lins - 1)) / g.lins); if (t >= 36) cs = t; } // no celular, encolhe um pouco se assim couber inteiro
  cs = Math.max(10, Math.floor((cs >= livre ? Math.min(64, cs) : min) * zoom));
  if (cs < 18) gp = 2; else if (zoom > 1 && cs >= 34) gp = 4;
  const b = $('#bd').style; b.setProperty('--cs', cs + 'px'); b.setProperty('--gp', gp + 'px');
  $('#v-jogo').style.setProperty('--cs', cs + 'px');
  if (J.mediu) J.mediu(cs, gp);
}
function setZoom(z) {
  zoom = Math.round(Math.max(.5, Math.min(3, z)) * 10) / 10; L.set('zoom-f', zoom);
  $('#z-v').textContent = Math.round(zoom * 100) + '%'; $('#z-out').disabled = zoom <= .5; $('#z-in').disabled = zoom >= 3; medir(); ferramentas();
}
// Pinça com dois dedos muda a lupa, como em qualquer mapa.
function pinca(el) {
  let d0 = 0, z0 = 1; const d = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  el.addEventListener('touchstart', (e) => { if (e.touches.length === 2) { d0 = d(e); z0 = zoom; cancelarToque(); } }, { passive: true });
  el.addEventListener('touchmove', (e) => { if (e.touches.length === 2 && d0) { if (e.cancelable) e.preventDefault(); const z = Math.round(Math.max(.5, Math.min(3, z0 * d(e) / d0)) * 10) / 10; if (z !== zoom) setZoom(z); } }, { passive: false });
  el.addEventListener('touchend', (e) => { if (e.touches.length < 2) d0 = 0; }, { passive: true });
}

/* ---------- Toque longo no celular = botão direito ---------- */
let tqT = 0, comido = 0, dedo = 'mouse';
function cancelarToque() { clearTimeout(tqT); tqT = 0; }
function toqueLongo(bd) {
  let x = 0, y = 0;
  addEventListener('pointerdown', (e) => {
    dedo = e.pointerType; if (dedo === 'mouse') return;
    const c = e.target.closest('#bd [data-i], #bd .bdg'); cancelarToque(); if (!c || !e.isPrimary) return;
    x = e.clientX; y = e.clientY;
    tqT = setTimeout(() => { tqT = 0; comido = Date.now(); if (navigator.vibrate) try { navigator.vibrate(15); } catch (er) { /* segue */ } c.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: x, clientY: y })); }, 420);
  }, true);
  addEventListener('pointermove', (e) => { if (tqT && Math.hypot(e.clientX - x, e.clientY - y) > 10) cancelarToque(); }, true);
  ['pointerup', 'pointercancel'].forEach((n) => addEventListener(n, () => { if (comido) comido = Date.now(); cancelarToque(); }, true));
  addEventListener('click', (e) => { if (comido && Date.now() - comido < 500) { e.stopPropagation(); e.preventDefault(); } comido = 0; }, true);
  bd.addEventListener('contextmenu', (e) => { e.preventDefault(); if (e.isTrusted && dedo !== 'mouse') e.stopImmediatePropagation(); }, true);
}

/* ---------- Barra de ferramentas do celular ---------- */
function montarFerramentas() {
  const el = $('#mtb'), z = ['|', ['zout', 'Menor', IC.menor], ['zin', 'Maior', IC.maior]];
  el.innerHTML = (J.barra || []).concat(z).map((x) => x === '|' ? '<i aria-hidden="true"></i>' : x[2] === null ? '<output data-id="' + x[0] + '"><b></b>' + x[1] + '</output>' : '<button type="button" data-id="' + x[0] + '"' + (x[3] ? ' data-t="1"' : '') + '>' + x[2] + '<span>' + x[1] + '</span></button>').join('');
  el.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const id = b.dataset.id; if (id === 'zin') setZoom(zoom + .1); else if (id === 'zout') setZoom(zoom - .1); else J.ferramenta(id, !!b.dataset.t); ferramentas(); };
}
function ferramentas() {
  const el = $('#mtb'); el.hidden = vista !== 'jogo'; if (el.hidden || !J) return;
  $$('button', el).forEach((b) => { const id = b.dataset.id; if (b.dataset.t) b.setAttribute('aria-pressed', String(id === J.mao)); b.disabled = id === 'zin' ? zoom >= 3 : id === 'zout' ? zoom <= .5 : !!(J.desligada && J.desligada(id)); });
  $$('output', el).forEach((o) => { $('b', o).textContent = J.valor(o.dataset.id); });
}

/* ---------- Menu ---------- */
function menu(abre) { const n = $('#nav'), b = $('#mb-m'); if (n.classList.contains('open') === abre) return; n.classList.toggle('open', abre); b.setAttribute('aria-expanded', String(abre)); }
function recolher(x, grava) {
  $('.app').classList.toggle('nm', x); const t = $('#nav-tg'); t.setAttribute('aria-expanded', String(!x)); $('span', t).textContent = x ? 'Expandir menu' : 'Recolher menu';
  $$('.nav .rl, .nav .novo').forEach((b) => { if (x) b.title = b.textContent.trim(); else b.removeAttribute('title'); });
  if (grava) L.set('menu', x);
}

/* ---------- Onda de vitória: os blocos sobem do centro para fora ---------- */
function onda(cells, cols) {
  if (calmo()) return; const lins = Math.ceil(cells.length / cols), k = Math.min(55, 900 / Math.hypot(lins / 2, cols / 2));
  cells.forEach((b, j) => { b.style.animationDelay = Math.round(Math.hypot(Math.floor(j / cols) - (lins - 1) / 2, j % cols - (cols - 1) / 2) * k) + 'ms'; b.classList.add('wv'); });
  setTimeout(() => cells.forEach((b) => { b.style.animationDelay = ''; b.classList.remove('wv'); }), 1700);
}
// Setas do teclado: devolve o bloco vizinho, ou -1. No celular em pé o tabuleiro pode estar de lado.
function seta(e, i, cols, lins, lado) {
  let d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return -1;
  e.preventDefault(); if (lado) d = [d[1], d[0]];
  const c = i % cols + d[0], r = Math.floor(i / cols) + d[1]; return c < 0 || r < 0 || c >= cols || r >= lins ? -1 : r * cols + c;
}

/* ---------- Ligar ---------- */
function ligar(jogo) {
  J = jogo; J.nome = JOGOS.find((g) => g.id === J.id).nome;
  const z = L.get('zoom-f'); montarFerramentas(); toqueLongo($('#bd')); pinca($('#palco'));
  $$('.rl[data-v]').forEach((b) => { b.onclick = () => ir(b.dataset.v); });
  $('#b-novo').onclick = novoJogo;
  $('#dseg').onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) { if (vista !== 'jogo') ir(modo); escolher(b.dataset.k); } };
  $('#z-out').onclick = () => setZoom(zoom - .1); $('#z-in').onclick = () => setZoom(zoom + .1); $('#z-v').onclick = () => setZoom(1);
  $('#dg-x').onclick = fecharJanela; $('#scrim').onclick = fecharJanela;
  $('#nav-tg').onclick = () => recolher(!$('.app').classList.contains('nm'), true);
  $('#mb-m').onclick = (e) => { e.stopPropagation(); menu(!$('#nav').classList.contains('open')); };
  document.addEventListener('click', (e) => { if (!e.target.closest('#nav')) menu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (janelaAberta()) { e.preventDefault(); fecharJanela(); } else menu(false); } });
  $('#face').onclick = () => {
    if (J.ocupado && J.ocupado()) return;
    if (modo === 'dia') { if (J.acabou()) resultado(); else aviso('O Diário tem um ' + J.obj + ' por dia. Para jogar outros, use o Modo livre.'); return; }
    confirmar(() => { J.novoLivre(null); depois(); });
  };
  const nm = L.get('menu'); recolher(typeof nm === 'boolean' ? nm : innerWidth < 1500, false);
  passos(J.passos, J.passosFim);
  const r = rota(), dl = L.get('dia-nivel'); dlv = r && r.lv ? r.lv : NOME[dl] ? dl : 'medio';
  setZoom(typeof z === 'number' && z >= .5 && z <= 3 ? z : 1);
  ir(r && r.m === 'livre' ? 'livre' : 'dia'); medirJa();
  addEventListener('hashchange', () => { const q = rota(); if (!q) return; fecharJanela(); if (q.lv && (q.lv !== dlv || modo !== 'dia')) abrirDia(q.lv); ir(q.m); });
  ro = new ResizeObserver(medir); ro.observe($('#palco'));
  const muda = () => { formato(); menu(false); if (J.virou) J.virou(); niveis(); ferramentas(); medir(); };
  mqMob.addEventListener('change', muda); mqDeit.addEventListener('change', muda); addEventListener('resize', niveis);
  document.addEventListener('visibilitychange', () => { tocar(); J.salvar(); if (!document.hidden) virada(); });
  addEventListener('pagehide', () => J.salvar());
  setInterval(virada, 20000);
  if (!L.get('visto')) { L.set('visto', 1); if (!J.andando()) { aviso(J.dica[mob() ? 1 : 0], 9000); $('#toast').dataset.dica = 1; } }
  // A dica sai da frente na primeira jogada.
  $('#bd').addEventListener('pointerdown', () => { if ($('#toast').dataset.dica) aviso(''); });
}
// Meia-noite: troca o Diário se o de ontem já acabou ou nem começou.
let ultimo = dayKey();
function virada() {
  const k = dayKey(); if (k !== ultimo) { ultimo = k; niveis(); }
  if (modo === 'dia' && J.diaDe() !== k && !J.andando() && !janelaAberta()) abrirDia(dlv);
}

return { SITE, ORD, NOME, CURTO, JOGOS, IC, ONDA, SUB, MINA, FLAG, SIMBOLOS, SONAR, $, $$, mob, deitado, calmo, dd2, dayKey, dayNum, dayLabel, dayLong, prevKey, falta, fmt, sorteio, loja, sequencia, aviso, janela, fecharJanela, janelaAberta, compartilhar, casca, ligar, led, sonar, niveis, resultado, fimDoDia, ferramentas, medir, onda, seta, toque: () => dedo !== 'mouse',
  get modo() { return modo; }, get dlv() { return dlv; }, get vista() { return vista; } };
})();
