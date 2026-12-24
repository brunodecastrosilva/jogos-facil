/* Jogos Fácil — código comum a todas as páginas: datas do Diário, casca (menu, cabeçalho, mostradores),
   zoom, tamanho do tabuleiro, janelas, avisos, resultado do Diário e barra de ferramentas do celular.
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
  { id: 'eco', nome: 'Eco', curto: 'Eco', page: 'eco.html', pre: 'eco:' }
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
  como: ic('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.5-1.2 1-1.2 1.9M12 17h.01"/>'),
  reiniciar: ic('<path d="M4 5v5h5"/><path d="M4.600 10A8 8 0 1 1 4 13.500"/>'),
  voltar: ic('<path d="M15 5l-7 7 7 7"/>'), ir: ic('<path d="M9 5l7 7-7 7"/>'), relogio: ic('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  pontos: ic('<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g>'),
  fechar: ic('<path d="M6 6l12 12M18 6L6 18"/>'), certo: ic('<path d="M5 12.5l4.5 4.5L19 7"/>'),
  menor: ic('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20M8 10.5h5"/>'), maior: ic('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20M8 10.5h5M10.5 8v5"/>'),
  desfazer: ic('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
  google: '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.5 0 20.1 0 24s1 7.5 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>'
};
// Desenhos usados dentro dos blocos e nas capas do Início.
// São imagens prontas, uma só na memória: desenho vetorial dentro de cada bloco clonava milhares de elementos e travava a página.
const ONDA = '<i class="wvs"></i>', SUB = '<i class="sbm"></i>', MINA = '<i class="mw"></i>', FLAG = '<i class="fg"></i>';

/* ---------- Aviso ---------- */
let avT = 0;
function aviso(t, ms) {
  const el = $('#toast'); if (!el) return;
  el.hidden = true; delete el.dataset.dica; if (!t) return;
  el.textContent = t; void el.offsetWidth; el.hidden = false; clearTimeout(avT); avT = setTimeout(() => { el.hidden = true; }, ms || Math.max(2600, 1200 + t.length * 45));
}

/* ---------- Janela ---------- */
let abridor = null, jnT = 0;
const janelaAberta = () => { const w = $('#dgw'); return !!w && !w.hidden && !w.classList.contains('out'); };
function janela(o) {
  clearTimeout(jnT); abridor = document.activeElement; aviso('');
  $('#dg-t').textContent = o.titulo; $('#dg-s').textContent = o.sub || ''; $('#dg-s').hidden = !o.sub;
  const b = $('#dg-b'), f = $('#dg-f'); b.textContent = ''; f.textContent = ''; b.hidden = !o.corpo;
  if (o.corpo) b.appendChild(o.corpo);
  (o.acoes || []).forEach((a) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'btn ' + a.cls; x.textContent = a.nome; x.onclick = () => a.faz(x); f.appendChild(x); });
  $('#scrim').className = 'scrim'; $('#dgw').className = 'dgw'; $('#scrim').hidden = false; $('#dgw').hidden = false;
  $('.app').inert = true; $('#dg').scrollTop = 0; $('#dg').focus();
}
function fecharJanela() {
  if (!janelaAberta()) return;
  $('.app').inert = false;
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
  return { href: 'index.html', nome: 'Voltar ao Início' };
}

/* ====================== Casca e controle dos jogos ====================== */
let J = null, L = null, aberto = false, dlv = 'medio', vista = 'jogo', zoom = 1, ro = null;

function casca(o) {
  const g = JOGOS.find((x) => x.id === o.id); L = loja(g.pre);
  const item = (v, i, t) => '<button class="rl" type="button" data-v="' + v + '">' + i + '<span>' + t + '</span></button>';
  document.body.insertAdjacentHTML('beforeend',
    '<div class="app"><header class="cab"><a class="ib" id="b-ini" href="index.html" aria-label="Início" title="Início"></a>' +
    '<div class="guia" id="guia"><div class="mst" title="' + o.leds[0] + '">' + o.icones[0] + '<b class="led" id="led-a" role="img"></b></div>' +
    '<div class="nv" role="group" aria-label="Nível"><button class="ib" id="nv-a" type="button">' + IC.voltar + '</button><b id="nv-n" aria-live="polite"></b><button class="ib" id="nv-p" type="button">' + IC.ir + '</button><div class="dseg" id="dseg"></div></div>' +
    '<div class="mst" title="' + o.leds[1] + '"><b class="led" id="led-b" role="img"></b>' + o.icones[1] + '</div></div>' +
    '<button class="ib" id="mb-m" type="button" aria-label="Menu" title="Menu" aria-expanded="false" aria-controls="nav">' + IC.pontos + '</button></header>' +
    '<nav class="nav" id="nav" aria-label="Menu">' + item('como', IC.como, 'Como jogar') + '<button class="rl" id="b-rei" type="button" hidden>' + IC.reiniciar + '<span>Reiniciar jogo</span></button><button class="rl" id="b-op" type="button" role="switch" hidden><i class="lig"></i><span></span></button>' +
    '<div class="zm" role="group" aria-label="Tamanho dos blocos"><button class="ib" id="z-out" type="button" aria-label="Diminuir os blocos" title="Diminuir">' + IC.menor + '</button><button class="zv" id="z-v" type="button" title="Voltar ao tamanho automático">100%</button><button class="ib" id="z-in" type="button" aria-label="Aumentar os blocos" title="Aumentar">' + IC.maior + '</button></div>' +
    '<button class="rl" id="jf-nav" type="button" data-conta>' + IC.google + '<span>Entrar com Google</span></button></nav>' +
    '<main class="main" id="main"><div class="play" id="v-jogo"><button class="btn sec" id="ver" type="button" hidden>Ver resultado</button>' +
    '<div class="palco" id="palco"><div class="bw" id="bw"><div class="bd" id="bd" role="group" aria-label="Tabuleiro"></div></div></div>' + (o.pe || '') + '<div class="mtb" id="mtb" role="toolbar" aria-label="Ferramentas"></div></div>' +
    '<div class="page" id="v-como" hidden></div></main></div>' +
    '<div class="scrim" id="scrim" hidden></div><div class="dgw" id="dgw" hidden><div class="dg" id="dg" role="dialog" aria-modal="true" aria-labelledby="dg-t" tabindex="-1"><div class="dgh"><div><h2 id="dg-t"></h2><p id="dg-s"></p></div><button class="ib" id="dg-x" type="button" aria-label="Fechar">' + IC.fechar + '</button></div><div id="dg-b"></div><div class="dgf" id="dg-f"></div></div></div>' +
    '<p class="toast" id="toast" role="status" hidden></p>');
  return L;
}

/* ---------- Mostradores ---------- */
function led(q, txt, lab) { const e = $('#led-' + q); if (e.textContent !== String(txt)) e.textContent = txt; if (lab) e.setAttribute('aria-label', lab); }
// O botão que reabre o resultado aparece junto com a janela do fim, ou ao abrir um nível já jogado: o tabuleiro não muda de tamanho no meio da animação.
function encerrou(sim) { if (!sim) $('#ver').hidden = true; }
const verBotao = () => { $('#ver').hidden = !J.acabou(); };

/* ---------- Níveis ---------- */
// Um nível por vez: o nome entre as setas e uma barrinha por nível, que também leva direto a ele.
const vizinho = (d) => ORD[(ORD.indexOf(dlv) + d + 4) % 4];
function niveis() {
  const el = $('#dseg'), key = dayKey();
  const h = ORD.map((k) => {
    const st = J.situacao(k, key), t = NOME[k] + ({ won: ', resolvido hoje', lost: ', perdido hoje', play: ', em andamento' }[st] || '');
    return '<button class="sg ' + (st === 'play' ? 'curso' : st) + '" type="button" data-k="' + k + '" aria-pressed="' + (k === dlv) + '" aria-label="' + t + '" title="' + t + '"></button>';
  }).join('');
  if (el._h !== h) { const f = el.contains(document.activeElement); el._h = h; el.innerHTML = h; if (f) $('[aria-pressed="true"]', el).focus(); }
  const n = $('#nv-n'), nome = innerWidth < 600 ? CURTO[dlv] : NOME[dlv]; if (n.textContent !== nome) n.textContent = nome;
  [['#nv-a', -1, 'Nível anterior: '], ['#nv-p', 1, 'Próximo nível: ']].forEach((x) => { const b = $(x[0]); b.title = x[2] + NOME[vizinho(x[1])]; b.setAttribute('aria-label', b.title); });
}
function depois() { rota(true); niveis(); ferramentas(); verBotao(); }
function abrirDia(lv) { J.sair(); aberto = true; dlv = lv; L.set('dia-nivel', lv); J.abrirDia(lv, dayKey()); depois(); tocar(); }
function ir(v) {
  menu(false);
  if (v === 'dia') { if (!aberto) abrirDia(dlv); v = 'jogo'; }
  const antes = vista; vista = v;
  $('#v-jogo').hidden = v !== 'jogo'; $('#v-como').hidden = v !== 'como';
  const c = v === 'jogo' ? 'dia' : v;
  $$('.rl[data-v]').forEach((b) => { if (b.dataset.v === c) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (v !== 'jogo') $('#main').scrollTop = 0;
  const ini = $('#b-ini'), jg = v === 'jogo'; ini.innerHTML = jg ? IC.casa : IC.voltar; ini.title = jg ? 'Início' : 'Voltar ao jogo'; ini.setAttribute('aria-label', ini.title); $('#guia').classList.toggle('some', !jg); if (jg) verBotao();
  if (antes !== v) aviso('');
  ferramentas(); tocar(); medir();
}
// O tempo só corre com o jogo na tela.
function tocar() { if (vista === 'jogo' && !document.hidden) J.retomar(); else J.pausar(); }

/* ---------- Endereço: #diario-<nível> ---------- */
function rota(grava) {
  if (grava) { const h = '#diario-' + dlv; if (location.hash !== h) try { history.replaceState(null, '', h); } catch (e) { /* segue */ } return null; }
  const h = location.hash.slice(1), m = /^diario-(\w+)$/.exec(h);
  return m && NOME[m[1]] ? m[1] : '';
}

/* ---------- Resultado do Diário ---------- */
// Placar: o número da partida bem grande, uma linha embaixo dele e as barrinhas do dia, as mesmas da guia.
function resultado() {
  const r = J.resultado(); if (!r) return; verBotao();
  const nx = proximo(J.id, dlv), key = r.key, corpo = document.createElement('div');
  corpo.innerHTML = '<p class="big' + (r.perdeu ? ' lost' : '') + '">' + r.numero + '</p><p class="dres' + (r.recorde ? ' rcd' : '') + '">' + r.rotulo + '</p>' +
    '<div class="dseg" aria-hidden="true">' + ORD.map((k) => '<i class="sg ' + (J.situacao(k, key) === 'play' ? 'curso' : J.situacao(k, key)) + '"></i>').join('') + '</div>' +
    (key !== dayKey() ? '<p>O ' + J.obj + ' novo já está disponível. Feche esta janela para jogar.</p>' : '') + '<div class="man"></div>';
  janela({ titulo: NOME[dlv], corpo, acoes: [
    { nome: nx.nome, cls: 'go', faz() { fecharJanela(); if (nx.lv) { abrirDia(nx.lv); ir('dia'); } else location.href = nx.href; } },
    { nome: 'Compartilhar', cls: 'liso', faz: (b) => compartilhar(b, J.nome + ' · ' + NOME[dlv] + ' #' + dayNum(key) + ' · ' + dayLabel(key) + '\n' + r.texto + (r.seq > 1 ? '\n🔥 ' + r.seq + ' dias seguidos' : ''), $('.man', corpo)) }] });
}
// Limpa o tabuleiro de hoje. O tempo continua de onde estava: zerar deixaria refazer de cabeça e bater o recorde.
function reiniciar() {
  menu(false); const corpo = document.createElement('div'); corpo.innerHTML = '<p>O tabuleiro volta ao começo e as suas marcações somem. O tempo continua contando.</p>';
  janela({ titulo: 'Reiniciar o jogo?', corpo, acoes: [
    { nome: 'Reiniciar', cls: 'go', faz() { fecharJanela(); if (!J.andando() || J.acabou()) return; J.reiniciar(); if (vista !== 'jogo') ir('dia'); niveis(); ferramentas(); tocar(); medir(); } },
    { nome: 'Cancelar', cls: 'liso', faz: fecharJanela }] });
}
// Chamado pelo jogo no fim do Diário: marca o nível e abre o resultado depois da animação.
function fimDoDia(ms) { niveis(); const k = dlv; setTimeout(() => { if (dlv === k && vista === 'jogo' && J.acabou() && !janelaAberta()) resultado(); }, ms); }

/* ---------- Como jogar ---------- */
function passos(a, fim) {
  $('#v-como').innerHTML = '<div class="tit"><img src="arte/' + J.id + '.svg?v=20261224k" alt=""><div><h1>Como jogar</h1><p class="sb">' + a.length + ' passos, na ordem em que você usa.</p></div></div>' + a.map((s, i) => '<section class="gs"><div class="gi" aria-hidden="true">' + s[0] + '</div><div class="gt"><h2><span class="gn" aria-hidden="true">' + (i + 1) + '</span>' + s[1] + '</h2>' + [].concat(s[2]).map((p) => '<p>' + p + '</p>').join('') + '</div></section>').join('') + (fim ? '<p>' + fim + '</p>' : '');
}

/* ---------- Tamanho do tabuleiro ----------
   O palco ocupa todo o espaço livre; o bloco é o maior que cabe, entre um mínimo confortável e 64 px, vezes a lupa.
   J.grade() diz as colunas e linhas em blocos (a Frota soma .8 dos números). */
let mT = 0;
function medir() { cancelAnimationFrame(mT); mT = requestAnimationFrame(medirJa); }
function medirJa() {
  if (!J || vista !== 'jogo') return;
  const g = J.grade(); if (!g) return;
  const m = mob(), p = $('#palco'), pad = (m ? 8 : 16) + (g.borda || 0), W = p.clientWidth - pad, H = p.clientHeight - pad;
  if (W < 40) return;
  // Se couber inteiro com blocos razoáveis, cabe sem rolar; senão, blocos de tamanho confortável e o tabuleiro rola.
  const livre = deitado() ? 20 : m ? 26 : 22, min = m ? 30 : 26, cabe = (gp) => Math.min((W - gp * Math.ceil(g.cols - 1)) / g.cols, m && !deitado() ? 99 : (H - gp * Math.ceil(g.lins - 1)) / g.lins);
  let gp = 4, cs = cabe(4); if (cs < 34) { gp = 3; cs = cabe(3); }
  if (m) { const t = Math.min(cs, (H - 4 * Math.ceil(g.lins - 1)) / g.lins); if (t >= 36 || t >= cs * .88) cs = t; } // no celular, encolhe um pouco se assim couber inteiro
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
  const el = $('#mtb');
  el.innerHTML = (J.barra || []).map((x) => x === '|' ? '<i aria-hidden="true"></i>' : x[2] === null ? '<output data-id="' + x[0] + '"><b></b>' + x[1] + '</output>' : '<button type="button" data-id="' + x[0] + '"' + (x[3] ? ' data-t="1"' : '') + '>' + x[2] + '<span>' + x[1] + '</span></button>').join('');
  el.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const id = b.dataset.id; J.ferramenta(id, !!b.dataset.t); ferramentas(); };
}
function ferramentas() {
  const el = $('#mtb'); el.hidden = vista !== 'jogo'; if (el.hidden || !J) return;
  $$('button', el).forEach((b) => { const id = b.dataset.id; if (b.dataset.t) b.setAttribute('aria-pressed', String(id === J.mao)); b.disabled = !!(J.desligada && J.desligada(id)); });
  $$('output', el).forEach((o) => { $('b', o).textContent = J.valor(o.dataset.id); });
}

/* ---------- Menu ---------- */
function menu(abre) { const n = $('#nav'), b = $('#mb-m'); if (n.classList.contains('open') === abre) return; $('#b-rei').disabled = !J.andando() || J.acabou(); if (J.opcao) $('#b-op').setAttribute('aria-checked', String(J.opcao.ligada())); n.classList.toggle('open', abre); b.setAttribute('aria-expanded', String(abre)); }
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
  $('#dseg').onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) { if (vista !== 'jogo') ir('dia'); if (b.dataset.k !== dlv) abrirDia(b.dataset.k); } };
  $('#nv-a').onclick = () => abrirDia(vizinho(-1)); $('#nv-p').onclick = () => abrirDia(vizinho(1));
  $('#z-out').onclick = () => setZoom(zoom - .1); $('#z-in').onclick = () => setZoom(zoom + .1); $('#z-v').onclick = () => setZoom(1);
  $('#dg-x').onclick = fecharJanela; $('#scrim').onclick = fecharJanela;
  $('#b-ini').onclick = (e) => { if (vista !== 'jogo') { e.preventDefault(); ir('dia'); } };
  // Opção própria do jogo que depende do ponteiro: só aparece onde há mouse.
  if (J.opcao && matchMedia('(hover:hover)').matches) { const b = $('#b-op'); b.hidden = false; $('span', b).textContent = J.opcao.nome; b.onclick = () => { J.opcao.alternar(); b.setAttribute('aria-checked', String(J.opcao.ligada())); }; }
  $('#b-rei').hidden = !J.reiniciar; $('#b-rei').onclick = reiniciar;
  $('#mb-m').onclick = (e) => { e.stopPropagation(); menu(!$('#nav').classList.contains('open')); };
  document.addEventListener('click', (e) => { if (!e.target.closest('#nav')) menu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (janelaAberta()) { e.preventDefault(); fecharJanela(); } else menu(false); } });
  $('#ver').onclick = resultado;
  passos(J.passos, J.passosFim);
  // Traz logo as peças que só aparecem durante a partida, para não piscarem na primeira vez.
  (window.requestIdleCallback || setTimeout)(() => ({ minas: ['bandeira', 'mina'], frota: ['onda', 'onda-laranja'], eco: ['peixe', 'onda-clara'] }[J.id]).forEach((n) => { new Image().src = 'arte/' + n + '.webp?v=2'; }));
  const r = rota(), dl = L.get('dia-nivel'); dlv = r || (NOME[dl] ? dl : 'medio');
  setZoom(typeof z === 'number' && z >= .5 && z <= 3 ? z : 1);
  ir('dia'); medirJa();
  addEventListener('hashchange', () => { const q = rota(); if (!q) return; fecharJanela(); if (q !== dlv) abrirDia(q); ir('dia'); });
  ro = new ResizeObserver(medir); ro.observe($('#palco'));
  const muda = () => { formato(); menu(false); if (J.virou) J.virou(); niveis(); ferramentas(); medir(); };
  mqMob.addEventListener('change', muda); mqDeit.addEventListener('change', muda); addEventListener('resize', niveis);
  document.addEventListener('visibilitychange', () => { tocar(); J.salvar(); if (!document.hidden) virada(); });
  addEventListener('pagehide', () => J.salvar());
  setInterval(virada, 20000);
  if (!L.get('visto')) { L.set('visto', 1); if (!J.andando()) { aviso(J.dica[mob() ? 1 : 0], 6000); $('#toast').dataset.dica = 1; } }
  // A dica sai da frente na primeira jogada.
  $('#bd').addEventListener('pointerdown', () => { if ($('#toast').dataset.dica) aviso(''); });
}
// Meia-noite: troca o Diário se o de ontem já acabou ou nem começou.
let ultimo = dayKey();
function virada() {
  const k = dayKey(); if (k !== ultimo) { ultimo = k; niveis(); }
  if (J.diaDe() !== k && !J.andando() && !janelaAberta()) abrirDia(dlv);
}

return { SITE, ORD, NOME, CURTO, JOGOS, IC, ONDA, SUB, MINA, FLAG, $, $$, mob, deitado, calmo, dd2, dayKey, dayNum, dayLabel, dayLong, prevKey, falta, fmt, sorteio, loja, sequencia, aviso, janela, fecharJanela, janelaAberta, compartilhar, casca, ligar, led, encerrou, niveis, resultado, fimDoDia, ferramentas, medir, onda, seta, toque: () => dedo !== 'mouse',
  get dlv() { return dlv; }, get vista() { return vista; } };
})();
