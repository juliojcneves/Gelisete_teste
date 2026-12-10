/* =====================================================================
 * A Jornada do Senhor dos Magos — motor do jogo
 * ===================================================================== */
(() => {
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hoje = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD local
const ontem = () => { const d = new Date(); d.setDate(d.getDate() - 1); return d.toLocaleDateString('sv-SE'); };
const embaralhar = (arr, rnd = Math.random) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rndSemente = (seed) => { let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const aleatorio = (arr) => arr[Math.floor(Math.random() * arr.length)];
const fmt = (n) => Math.round(n).toLocaleString('pt-BR');

const REINOS = window.REINOS;
const FALAS = window.FALAS;
const AVATARES = ['🧙', '🧙‍♀️', '🧝', '🧝‍♀️', '🦉', '🐉', '🦄', '🧚'];
const DICAS_GERAIS = [
  'Planejamento é o feitiço mais poderoso: some toda a necessidade do ano antes de escolher a modalidade.',
  'Bens e serviços comuns? Pense primeiro no pregão eletrônico.',
  'Contratação direta não é contratação informal: justifique tudo e comprove o preço!',
  'O edital é a lei interna da licitação. Todos — inclusive o Senac — ficam vinculados a ele.',
  'Leilão é para VENDER. Concurso é para PREMIAR trabalho técnico, científico ou artístico.',
  'O diálogo competitivo serve quando você conhece o problema, mas não a melhor solução.',
  'No credenciamento não há disputa: todos que cumprirem os requisitos podem ser credenciados.',
  'Antes de punir um fornecedor, garanta o contraditório e a ampla defesa.',
  'Volte amanhã para manter sua ofensiva 🔥 e ganhar pontos em dobro no Desafio Diário!',
  'Os valores-limite do Regulamento são revistos periodicamente. Consulte sempre a tabela vigente.'
];
const TITULOS = [
  [1, 'Aprendiz de Editais'], [3, 'Escriba das Propostas'], [5, 'Guardião da Habilitação'],
  [8, 'Feiticeiro do Pregão'], [12, 'Mago dos Contratos'], [16, 'Arquimago das Licitações'], [20, 'Senhor dos Magos']
];
const TEMPO_QUESTAO = 30;
const TEMPO_RELAMPAGO = 60;
const VIDAS = 3;
const DICAS_POR_FASE = 2;

// ---------- Níveis ----------
const XP_BASE = 600;
const nivelDe = (pts) => Math.floor((Math.sqrt(1 + 8 * pts / XP_BASE) - 1) / 2) + 1;
const xpParaNivel = (n) => XP_BASE * (n - 1) * n / 2;
const tituloDe = (n) => TITULOS.filter(([min]) => n >= min).pop()[1];

// ---------- Conquistas ----------
const CONQUISTAS = [
  { id: 'primeiro_passo', ic: '👣', nome: 'Primeiro Passo', desc: 'Conclua sua primeira fase.', ok: (p) => p.stats.fasesConcluidas >= 1 },
  { id: 'perfeito', ic: '💯', nome: 'Feitiço Perfeito', desc: 'Conclua uma fase sem errar nada.', ok: (p) => p.stats.perfeitas >= 1 },
  { id: 'perfeccionista', ic: '🌟', nome: 'Perfeccionista', desc: 'Obtenha 3 estrelas em 10 fases.', ok: (p) => Object.values(p.estrelas).filter((e) => e === 3).length >= 10 },
  { id: 'combo5', ic: '🔥', nome: 'Em Chamas', desc: 'Acerte 5 seguidas.', ok: (p) => p.stats.maiorCombo >= 5 },
  { id: 'combo10', ic: '☄️', nome: 'Cometa Arcano', desc: 'Acerte 10 seguidas.', ok: (p) => p.stats.maiorCombo >= 10 },
  { id: 'velocista', ic: '⚡', nome: 'Raio Arcano', desc: 'Acerte 10 questões em menos de 5 segundos.', ok: (p) => p.stats.rapidas >= 10 },
  { id: 'relampago', ic: '🌩️', nome: 'Duelista', desc: 'Complete um Duelo Relâmpago.', ok: (p) => p.stats.relampagos >= 1 },
  { id: 'relampago15', ic: '🏹', nome: 'Mestre do Duelo', desc: 'Acerte 15 questões em um Duelo Relâmpago.', ok: (p) => p.relampagoRecorde >= 15 },
  { id: 'diario1', ic: '🌙', nome: 'Ritual Diário', desc: 'Complete um Desafio Diário.', ok: (p) => p.stats.diarios >= 1 },
  { id: 'diario7', ic: '📅', nome: 'Disciplina de Mago', desc: 'Complete 7 Desafios Diários.', ok: (p) => p.stats.diarios >= 7 },
  { id: 'ofensiva3', ic: '🕯️', nome: 'Chama Acesa', desc: 'Jogue 3 dias seguidos.', ok: (p) => p.melhorOfensiva >= 3 },
  { id: 'ofensiva7', ic: '🔥', nome: 'Semana Encantada', desc: 'Jogue 7 dias seguidos.', ok: (p) => p.melhorOfensiva >= 7 },
  { id: 'ofensiva30', ic: '🌋', nome: 'Chama Eterna', desc: 'Jogue 30 dias seguidos.', ok: (p) => p.melhorOfensiva >= 30 },
  { id: 'sem_dica', ic: '🧠', nome: 'Mente Pura', desc: 'Conclua 5 fases sem usar dicas.', ok: (p) => p.stats.semDica >= 5 },
  { id: 'fenix', ic: '🐦‍🔥', nome: 'Fênix', desc: 'Vença uma fase em que você já tinha falhado.', ok: (p) => p.stats.fenix >= 1 },
  { id: 'estudioso', ic: '📖', nome: 'Rato de Biblioteca', desc: 'Acerte 100 questões no total.', ok: (p) => p.stats.acertos >= 100 },
  { id: 'coruja', ic: '🦉', nome: 'Coruja de Edital', desc: 'Estude entre 22h e 5h.', ok: (p) => p.stats.coruja >= 1 },
  { id: 'pts1000', ic: '💎', nome: 'Mil Cristais', desc: 'Alcance 1.000 pontos.', ok: (p) => p.pontos >= 1000 },
  { id: 'pts10000', ic: '💰', nome: 'Tesouro do Mago', desc: 'Alcance 10.000 pontos.', ok: (p) => p.pontos >= 10000 },
  { id: 'pts50000', ic: '👑', nome: 'Fortuna Lendária', desc: 'Alcance 50.000 pontos.', ok: (p) => p.pontos >= 50000 },
  ...REINOS.map((r) => ({ id: 'mestre_' + r.id, ic: r.icone, nome: 'Mestre: ' + r.modalidade, desc: `Conclua as 3 fases de ${r.nome}.`, ok: (p) => [1, 2, 3].every((f) => (p.estrelas[`${r.id}-${f}`] || 0) > 0) })),
  { id: 'todas_estrelas', ic: '🌌', nome: 'Constelação Completa', desc: '3 estrelas em todas as fases.', ok: (p) => REINOS.every((r) => [1, 2, 3].every((f) => p.estrelas[`${r.id}-${f}`] === 3)) },
  { id: 'chefe', ic: '🧙‍♂️', nome: 'Herdeiro do Trono', desc: 'Vença o Senhor dos Magos no Trono.', ok: (p) => p.stats.chefeVencido >= 1 },
  { id: 'top3', ic: '🥇', nome: 'Pódio Arcano', desc: 'Fique entre os 3 primeiros do ranking (com pelo menos 2.000 pontos).', ok: (p) => p.melhorPosicao > 0 && p.melhorPosicao <= 3 && p.pontos >= 2000 }
];

// ---------- Estado ----------
let sessao = null;   // { nome, unidade, token, modo: 'online'|'local' }
let prog = null;     // progresso do jogador
let quiz = null;     // sessão de quiz atual
let timerId = null;

function progressoNovo(avatar) {
  return {
    versao: 1, pontos: 0, nivel: 1, estrelas: {}, falhas: {}, conquistas: [], avatar: avatar || '🧙', som: true,
    ofensiva: 0, melhorOfensiva: 0, ultimoDia: null, diario: { data: null }, relampagoRecorde: 0, melhorPosicao: 0, posicao: 0,
    stats: { acertos: 0, respostas: 0, perfeitas: 0, fasesConcluidas: 0, rapidas: 0, maiorCombo: 0, diarios: 0, relampagos: 0, semDica: 0, fenix: 0, coruja: 0, chefeVencido: 0 }
  };
}
function normalizarProg(p, avatar) {
  const base = progressoNovo(avatar);
  if (!p) return base;
  return { ...base, ...p, stats: { ...base.stats, ...(p.stats || {}) }, diario: p.diario || base.diario, estrelas: p.estrelas || {}, falhas: p.falhas || {} };
}

// ---------- Armazenamento / API ----------
const LS = {
  get: (k, d = null) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento */ } }
};
const chave = (nome) => nome.trim().toLowerCase().replace(/\s+/g, ' ');
const hashLocal = (s) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(16); };

async function apiPost(rota, corpo) {
  const r = await fetch(rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  const ct = r.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw Object.assign(new Error('sem API'), { semApi: true });
  const dados = await r.json();
  if (!r.ok) throw Object.assign(new Error(dados.erro || 'Erro'), { status: r.status });
  return dados;
}

// ---------- Modo artefato (claude.ai): banco compartilhado ----------
let artDb = null, artId = null;
const temClaude = () => !!(window.claude && typeof window.claude.use === 'function');
function detectarArtefato() {
  if (!temClaude()) return Promise.resolve(false);
  const tentativa = (async () => {
    const db = await window.claude.use('db');
    const user = await window.claude.use('user');
    if (!db || !user) return false;
    const id = await user.id();
    if (!id) return false;
    artDb = db; artId = id;
    return true;
  })().catch(() => false);
  return Promise.race([tentativa, new Promise((r) => setTimeout(() => r(false), 12000))]);
}
async function carregarProgArtefato() {
  try {
    const snap = await artDb.collection('data/users/' + artId).doc('progresso').get();
    return snap.exists ? { ...snap.data() } : null;
  } catch { return null; }
}
let gravando = false, gravarDeNovo = false;
async function gravarArtefato() {
  if (gravando) { gravarDeNovo = true; return; }
  gravando = true;
  try {
    const copia = JSON.parse(JSON.stringify(prog));
    await artDb.collection('data/users/' + artId).doc('progresso').set({ ...copia, nomeJogador: sessao.nome, unidade: sessao.unidade || '' });
    await artDb.doc('ranking/' + artId).set({
      nome: sessao.nome, unidade: sessao.unidade || '', avatar: prog.avatar, pontos: prog.pontos, nivel: prog.nivel,
      conquistas: prog.conquistas.length, estrelas: totalEstrelas(), atualizado: Date.now()
    });
  } catch (e) {
    toast('Não foi possível salvar no ranking agora. Seu progresso segue salvo neste navegador.');
  } finally {
    gravando = false;
    if (gravarDeNovo) { gravarDeNovo = false; gravarArtefato(); }
  }
}
async function listaRankingArtefato() {
  const q = await artDb.collection('ranking').orderBy('pontos', 'desc').limit(300).get();
  return q.docs.map((d) => ({ ...d.data(), id: d.id }));
}

async function entrar(nome, unidade, pin, avatar) {
  if (artDb) {
    sessao = { nome, unidade, token: null, modo: 'artefato' };
    const remoto = await carregarProgArtefato();
    const local = LS.get('slm_prog_art_' + artId);
    const melhor = remoto && (!local || (remoto.pontos || 0) >= (local.pontos || 0)) ? remoto : local;
    prog = normalizarProg(melhor, avatar);
    if (avatar) prog.avatar = avatar;
    LS.set('slm_sessao', sessao);
    salvar();
    return;
  }
  try {
    const d = await apiPost('/api/registrar', { nome, unidade, pin });
    sessao = { nome: d.nome, unidade: d.unidade || unidade, token: d.token, modo: 'online' };
    const local = LS.get('slm_prog_' + chave(d.nome));
    // usa o progresso com mais pontos (servidor ou este navegador)
    const melhor = (d.progresso && (!local || (d.progresso.pontos || 0) >= (local.pontos || 0))) ? d.progresso : local;
    prog = normalizarProg(melhor, avatar);
  } catch (e) {
    if (!e.semApi && !(e instanceof TypeError)) throw e;
    // Modo local (arquivo aberto direto ou servidor indisponível)
    const jogadores = LS.get('slm_jogadores', {});
    const k = chave(nome);
    if (jogadores[k] && jogadores[k].pin !== hashLocal(pin)) throw new Error('Este nome já está em uso neste navegador e o PIN não confere.');
    jogadores[k] = jogadores[k] || { nome, unidade, pin: hashLocal(pin) };
    LS.set('slm_jogadores', jogadores);
    sessao = { nome: jogadores[k].nome, unidade: jogadores[k].unidade, token: null, modo: 'local' };
    prog = normalizarProg(LS.get('slm_prog_' + k), avatar);
  }
  if (avatar && !prog.conquistas.length && !prog.pontos) prog.avatar = avatar;
  LS.set('slm_sessao', sessao);
  salvar();
}

let syncTimer = null;
function salvar() {
  if (!sessao || !prog) return;
  prog.nivel = nivelDe(prog.pontos);
  if (sessao.modo === 'artefato') {
    LS.set('slm_prog_art_' + artId, prog);
    clearTimeout(syncTimer);
    syncTimer = setTimeout(gravarArtefato, 500);
    return;
  }
  LS.set('slm_prog_' + chave(sessao.nome), prog);
  if (sessao.modo === 'local') {
    const jogadores = LS.get('slm_jogadores', {});
    const k = chave(sessao.nome);
    if (jogadores[k]) {
      Object.assign(jogadores[k], { pontos: prog.pontos, nivel: prog.nivel, avatar: prog.avatar, conquistas: prog.conquistas.length,
        estrelas: Object.values(prog.estrelas).reduce((a, b) => a + b, 0) });
      LS.set('slm_jogadores', jogadores);
    }
    atualizarPosicao(rankingLocal());
    return;
  }
  clearTimeout(syncTimer);
  syncTimer = setTimeout(async () => {
    try {
      const d = await apiPost('/api/sincronizar', { nome: sessao.nome, token: sessao.token, progresso: prog });
      prog.posicao = d.posicao;
      if (!prog.melhorPosicao || d.posicao < prog.melhorPosicao) prog.melhorPosicao = d.posicao;
      LS.set('slm_prog_' + chave(sessao.nome), prog);
      $('#hud-posicao').textContent = d.posicao + 'º';
      verificarConquistas();
    } catch (e) {
      if (e.status === 401) toast('Sessão expirada: entre novamente para sincronizar o ranking.');
    }
  }, 400);
}

function rankingLocal() {
  return Object.values(LS.get('slm_jogadores', {})).map((j) => ({ ...j, pontos: j.pontos || 0 })).sort((a, b) => b.pontos - a.pontos);
}
function atualizarPosicao(lista) {
  const i = lista.findIndex((j) => sessao.modo === 'artefato' ? j.id === artId : chave(j.nome) === chave(sessao.nome));
  if (i >= 0) {
    prog.posicao = i + 1;
    if (!prog.melhorPosicao || prog.posicao < prog.melhorPosicao) prog.melhorPosicao = prog.posicao;
    $('#hud-posicao').textContent = prog.posicao + 'º';
  }
}

// ---------- Som ----------
let audioCtx = null;
function som(tipo) {
  if (!prog || !prog.som) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const notas = { acerto: [660, 880], erro: [220, 160], combo: [660, 880, 1100], nivel: [523, 659, 784, 1046], clique: [500], fim: [523, 784, 1046], conquista: [784, 988, 1318] }[tipo] || [440];
    notas.forEach((f, i) => {
      const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
      o.type = tipo === 'erro' ? 'sawtooth' : 'triangle'; o.frequency.value = f;
      const t = audioCtx.currentTime + i * 0.09;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + 0.25);
    });
  } catch { /* sem áudio */ }
}

// ---------- Mago (SVG original) ----------
function magoSVG() {
  return `<svg viewBox="0 0 120 140" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Arquimago Licitus">
    <defs>
      <radialGradient id="gOrbe" cx="50%" cy="40%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#7bd3ff"/></radialGradient>
      <linearGradient id="gManto" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5b3fd1"/><stop offset="1" stop-color="#2c1b7a"/></linearGradient>
    </defs>
    <line x1="100" y1="34" x2="94" y2="136" stroke="#8a5a2b" stroke-width="5" stroke-linecap="round"/>
    <circle class="orbe" cx="101" cy="28" r="10" fill="url(#gOrbe)"/>
    <circle cx="101" cy="28" r="15" fill="#7bd3ff" opacity=".18"/>
    <path d="M28 136 Q30 80 60 70 Q90 80 92 136 Z" fill="url(#gManto)"/>
    <path d="M60 70 L52 136 M60 70 L68 136" stroke="#ffd66b" stroke-width="1.5" opacity=".6"/>
    <circle cx="44" cy="105" r="2" fill="#ffd66b"/><circle cx="76" cy="118" r="2" fill="#ffd66b"/><circle cx="72" cy="94" r="1.6" fill="#ffd66b"/>
    <ellipse cx="94" cy="98" rx="7" ry="6" fill="#f2c9a0"/>
    <circle cx="60" cy="56" r="17" fill="#f2c9a0"/>
    <path d="M42 58 Q44 98 60 104 Q76 98 78 58 Q70 70 60 68 Q50 70 42 58 Z" fill="#f4f4f8"/>
    <path d="M52 64 Q60 60 68 64" stroke="#e6e6ee" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path class="boca-feliz" d="M55 70 Q60 74 65 70" stroke="#8a4a4a" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path class="boca-triste" d="M55 73 Q60 69 65 73" stroke="#8a4a4a" stroke-width="2" fill="none" stroke-linecap="round"/>
    <ellipse class="olho" cx="53" cy="53" rx="2.4" ry="3" fill="#2a1d4a"/>
    <ellipse class="olho" cx="67" cy="53" rx="2.4" ry="3" fill="#2a1d4a"/>
    <path d="M48 47 L57 48 M63 48 L72 47" stroke="#eee" stroke-width="3" stroke-linecap="round"/>
    <path d="M30 46 Q60 34 90 46 Q60 52 30 46 Z" fill="#3b2596"/>
    <path d="M38 44 Q56 -6 84 6 Q70 12 74 42 Z" fill="#4a2fb8"/>
    <path d="M40 40 Q60 34 78 40" stroke="#ffd66b" stroke-width="3" fill="none"/>
    <path d="M60 22 l2 5 5 .5 -4 3 1.5 5 -4.5 -3 -4.5 3 1.5 -5 -4 -3 5 -.5 z" fill="#ffd66b"/>
    <circle cx="70" cy="12" r="1.5" fill="#fff"/><circle cx="52" cy="30" r="1.2" fill="#fff"/>
  </svg>`;
}

let falaTimer = null;
function falar(texto, humor = null, duracao = 8000) {
  const m = $('#mentor');
  if (m.hidden) return;
  const balao = $('#mentor-balao');
  $('#mentor-fala').textContent = texto;
  balao.classList.remove('oculto');
  const fig = $('#mentor-figura');
  fig.classList.remove('mago-feliz', 'mago-triste');
  if (humor) fig.classList.add('mago-' + humor);
  clearTimeout(falaTimer);
  if (duracao) falaTimer = setTimeout(() => { balao.classList.add('oculto'); fig.classList.remove('mago-feliz', 'mago-triste'); }, duracao);
}

// ---------- UI genérica ----------
function mostrarTela(id) {
  $$('.tela').forEach((t) => t.classList.toggle('ativa', t.id === 'tela-' + id));
  $('#mentor').hidden = id === 'login';
  window.scrollTo(0, 0);
  if (id === 'mapa') renderMapa();
  if (id === 'conquistas') renderConquistas();
  if (id === 'ranking') renderRanking();
}
function toast(txt) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = txt;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), 3300);
}
function modal(html) {
  $('#modal-caixa').innerHTML = html;
  $('#modal').hidden = false;
  return $('#modal-caixa');
}
function fecharModal() { $('#modal').hidden = true; }
function pontosFlutuantes(txt, el) {
  const r = el.getBoundingClientRect();
  const d = document.createElement('div');
  d.className = 'pontos-flutuantes'; d.textContent = txt;
  d.style.left = (r.left + r.width / 2 - 30) + 'px'; d.style.top = (r.top) + 'px';
  document.body.appendChild(d); setTimeout(() => d.remove(), 1000);
}

// Confete
function confete(qtd = 120) {
  const cv = $('#confete'); const ctx = cv.getContext('2d');
  cv.width = innerWidth; cv.height = innerHeight;
  const cores = ['#ffd66b', '#8b6cff', '#3ddc97', '#ff5fa2', '#4fd1ff'];
  const ps = Array.from({ length: qtd }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * .5, vx: (Math.random() - .5) * 4, vy: 2 + Math.random() * 4, r: Math.random() * 6, c: aleatorio(cores), a: Math.random() * 6 }));
  let quadros = 0;
  (function anim() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    ps.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy += .05; p.a += .1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore(); });
    if (++quadros < 200) requestAnimationFrame(anim); else ctx.clearRect(0, 0, cv.width, cv.height);
  })();
}

// ---------- Progressão ----------
const estrelaFase = (rid, f) => prog.estrelas[`${rid}-${f}`] || 0;
const reinoLiberado = (i) => i === 0 || estrelaFase(REINOS[i - 1].id, 1) > 0;
const faseLiberada = (i, f) => reinoLiberado(i) && (f === 1 || estrelaFase(REINOS[i].id, f - 1) > 0);
const chefeLiberado = () => REINOS.every((r) => estrelaFase(r.id, 3) > 0);
const totalEstrelas = () => Object.values(prog.estrelas).reduce((a, b) => a + b, 0);

function registrarDia() {
  const d = hoje();
  if (prog.ultimoDia === d) return;
  prog.ofensiva = prog.ultimoDia === ontem() ? prog.ofensiva + 1 : 1;
  prog.melhorOfensiva = Math.max(prog.melhorOfensiva, prog.ofensiva);
  prog.ultimoDia = d;
  if (prog.ofensiva > 1) toast(`🔥 Ofensiva de ${prog.ofensiva} dias!`);
}

function ganharPontos(qtd) {
  const antes = nivelDe(prog.pontos);
  prog.pontos += qtd;
  const depois = nivelDe(prog.pontos);
  if (depois > antes) {
    setTimeout(() => {
      som('nivel'); confete(160);
      toast(`⬆️ Nível ${depois}! ${tituloDe(depois)}`);
      falar(`Você alcançou o nível ${depois}! Agora é ${tituloDe(depois)}. Estou orgulhoso!`, 'feliz');
    }, 300);
  }
}

function verificarConquistas() {
  const novas = [];
  for (const c of CONQUISTAS) {
    if (!prog.conquistas.includes(c.id) && c.ok(prog)) { prog.conquistas.push(c.id); novas.push(c); }
  }
  novas.forEach((c, i) => setTimeout(() => { som('conquista'); toast(`🏅 Conquista: ${c.ic} ${c.nome}`); }, 600 * i));
  if (novas.length) salvar();
  return novas;
}

// ---------- Render: HUD e mapa ----------
function renderHud() {
  const n = nivelDe(prog.pontos);
  $('#hud-avatar').textContent = prog.avatar;
  $('#hud-nome').textContent = sessao.nome;
  $('#hud-titulo').textContent = `Nível ${n} · ${tituloDe(n)}`;
  const ini = xpParaNivel(n), fim = xpParaNivel(n + 1);
  $('#barra-xp-preench').style.width = ((prog.pontos - ini) / (fim - ini) * 100) + '%';
  $('#barra-xp-texto').textContent = `${fmt(prog.pontos - ini)} / ${fmt(fim - ini)} XP`;
  $('#hud-pontos').textContent = fmt(prog.pontos);
  $('#hud-ofensiva').textContent = prog.ultimoDia === hoje() || prog.ultimoDia === ontem() ? prog.ofensiva : 0;
  $('#hud-estrelas').textContent = `${totalEstrelas()}/${REINOS.length * 9}`;
  $('#hud-posicao').textContent = prog.posicao ? prog.posicao + 'º' : '–';
  $('#btn-som').textContent = prog.som ? '🔊' : '🔇';
}

function renderMapa() {
  renderHud();
  const feitoHoje = prog.diario.data === hoje();
  $('#btn-diario').disabled = feitoHoje;
  $('#diario-status').textContent = feitoHoje ? `Concluído hoje (+${fmt(prog.diario.pontos || 0)}) · volte amanhã!` : '7 questões · pontos em dobro';
  $('#relampago-status').textContent = `60 segundos · recorde: ${prog.relampagoRecorde} acertos`;
  const ch = chefeLiberado();
  $('#btn-chefe').disabled = !ch;
  $('#chefe-status').textContent = prog.stats.chefeVencido ? `Vencido ${prog.stats.chefeVencido}x · desafie de novo!` : ch ? 'Desafio final liberado!' : `Conclua as 3 fases de todos os reinos (${REINOS.filter((r) => estrelaFase(r.id, 3)).length}/${REINOS.length})`;

  let proximaMarcada = false;
  $('#reinos').innerHTML = REINOS.map((r, i) => {
    const lib = reinoLiberado(i);
    const est = [1, 2, 3].reduce((a, f) => a + estrelaFase(r.id, f), 0);
    const fases = [1, 2, 3].map((f) => {
      const e = estrelaFase(r.id, f); const ok = faseLiberada(i, f);
      let classe = '';
      if (ok && !e && !proximaMarcada) { classe = 'proxima'; proximaMarcada = true; }
      return `<button class="fase ${classe}" data-reino="${i}" data-fase="${f}" ${ok ? '' : 'disabled'}>
        <b>${ok ? 'Fase ' + f : '🔒 Fase ' + f}</b><small>${['', 'Aprendiz', 'Adepto', 'Mestre'][f]}</small>
        <div class="estrelas-fase">${'★'.repeat(e)}${'☆'.repeat(3 - e)}</div></button>`;
    }).join('');
    return `<article class="reino ${lib ? '' : 'bloqueado'}" style="--cor:${r.cor}">
      ${lib ? '' : '<span class="cadeado">🔒</span>'}
      <div class="reino-cab"><div class="reino-icone">${r.icone}</div>
        <div><div class="reino-nome">${esc(r.nome)}</div><div class="reino-mod">Modalidade: ${esc(r.modalidade)}</div>
        <div class="reino-progresso">${est}/9 ★ · ${r.questoes.length} desafios</div></div></div>
      <div class="fases">${fases}</div></article>`;
  }).join('');
}

// ---------- Conquistas e Ranking ----------
function renderConquistas() {
  $('#conq-contagem').textContent = `${prog.conquistas.length}/${CONQUISTAS.length}`;
  $('#lista-conquistas').innerHTML = CONQUISTAS.map((c) => {
    const tem = prog.conquistas.includes(c.id);
    return `<div class="conquista ${tem ? '' : 'travada'}"><span class="ic">${c.ic}</span><div><b>${esc(c.nome)}</b><small>${esc(c.desc)}</small></div></div>`;
  }).join('');
}

let filtroRanking = 'geral';
async function renderRanking() {
  let lista = [];
  const aviso = $('#ranking-aviso');
  if (sessao.modo === 'artefato') {
    try { lista = await listaRankingArtefato(); aviso.textContent = 'Ranking geral de todos os jogadores que abriram este jogo.'; }
    catch { aviso.textContent = 'Não foi possível carregar o ranking agora. Tente novamente em instantes.'; }
  } else if (sessao.modo === 'online') {
    try { const r = await fetch('/api/ranking'); lista = (await r.json()).ranking; aviso.textContent = 'Ranking geral de todos os jogadores. Atualizado em tempo real.'; }
    catch { aviso.textContent = 'Não foi possível carregar o ranking agora.'; }
  } else {
    lista = rankingLocal();
    aviso.textContent = '⚠️ Modo local: o ranking mostra apenas os jogadores deste navegador. Rode o servidor (node server.js) para o ranking geral de todos os usuários.';
  }
  atualizarPosicao(lista);
  if (filtroRanking === 'unidade') lista = lista.filter((j) => chave(j.unidade || '') === chave(sessao.unidade || ''));
  const eu = (j) => sessao.modo === 'artefato' ? j.id === artId : chave(j.nome) === chave(sessao.nome);
  const top = lista.slice(0, 3);
  const ordemPodio = [1, 0, 2];
  $('#podio').innerHTML = ordemPodio.filter((i) => top[i]).map((i) => {
    const j = top[i];
    return `<div class="podio-lugar p${i + 1}"><div class="med">${['🥇', '🥈', '🥉'][i]}</div><div class="av">${esc(j.avatar || '🧙')}</div>
      <b>${esc(j.nome)}</b><small>${esc(j.unidade || '')}</small><div class="pts">💎 ${fmt(j.pontos)}</div></div>`;
  }).join('');
  $('#lista-ranking').innerHTML = lista.length ? lista.map((j, i) => `<li class="${eu(j) ? 'eu' : ''}">
      <span class="pos">${i + 1}º</span><span class="av">${esc(j.avatar || '🧙')}</span>
      <div><b>${esc(j.nome)}</b><small>${esc(j.unidade || '—')} · Nível ${j.nivel || 1} · ${j.conquistas || 0} conquistas · ${j.estrelas || 0} ★</small></div>
      <span class="pts">${fmt(j.pontos)}</span></li>`).join('') : '<li>Nenhum jogador ainda.</li>';
}

// ---------- Montagem dos quizzes ----------
function questoesFase(reino, fase) {
  const daFase = reino.questoes.filter((q) => q.dif === fase);
  const outras = reino.questoes.filter((q) => q.dif !== fase && q.dif <= fase + 1);
  return embaralhar(daFase).concat(embaralhar(outras)).slice(0, 5).map((q) => ({ ...q, reino }));
}
function todasQuestoes() { return REINOS.flatMap((r) => r.questoes.map((q) => ({ ...q, reino: r }))); }

function iniciarQuiz(cfg) {
  som('clique');
  quiz = { idx: 0, vidas: VIDAS, acertos: 0, combo: 0, maxCombo: 0, pontos: 0, dicas: DICAS_POR_FASE, usouDica: false, rapidas: 0, respondida: false, ...cfg };
  mostrarTela('quiz');
  $('#quiz-local').textContent = cfg.titulo;
  if (cfg.modo === 'relampago') {
    quiz.fim = Date.now() + TEMPO_RELAMPAGO * 1000;
    clearInterval(timerId);
    timerId = setInterval(tickRelampago, 100);
  }
  if (cfg.falaInicial) falar(cfg.falaInicial, null, 9000);
  mostrarQuestao();
}

function iniciarFase(i, f) {
  const r = REINOS[i];
  iniciarQuiz({ modo: 'fase', reinoIdx: i, fase: f, questoes: questoesFase(r, f), titulo: `${r.icone} ${r.nome} · Fase ${f}`,
    falaInicial: f === 1 ? r.intro : `Fase ${f} de ${r.nome}. Os desafios ficam mais difíceis... confio em você!`,
    replay: estrelaFase(r.id, f) > 0 });
}
function iniciarDiario() {
  const rnd = rndSemente('diario-' + hoje());
  iniciarQuiz({ modo: 'diario', questoes: embaralhar(todasQuestoes(), rnd).slice(0, 7), titulo: '🌙 Desafio Diário',
    falaInicial: 'O Desafio Diário mistura todos os reinos. Pontos em DOBRO! Só pode ser feito uma vez por dia.' });
}
function iniciarRelampago() {
  const qs = embaralhar(todasQuestoes().filter((q) => q.tipo !== 'ordem'));
  iniciarQuiz({ modo: 'relampago', questoes: qs, titulo: '⚡ Duelo Relâmpago', vidas: Infinity,
    falaInicial: 'Rápido! Você tem 60 segundos. Cada acerto vale pontos e o combo multiplica!' });
}
function iniciarChefe() {
  const qs = embaralhar(todasQuestoes().filter((q) => q.dif >= 2)).slice(0, 15);
  iniciarQuiz({ modo: 'chefe', questoes: qs, titulo: '👑 Trono do Senhor dos Magos', dicas: 1,
    falaInicial: 'Então chegou ao meu trono... Responda 15 desafios dos mais difíceis. Acerte 80% e será digno do título!' });
}

// ---------- Questão ----------
const LETRAS = 'ABCDEFG';
function mostrarQuestao() {
  quiz.respondida = false;
  const q = quiz.questoes[quiz.idx];
  if (!q) return finalizarQuiz();
  const total = quiz.modo === 'relampago' ? null : quiz.questoes.length;
  $('#quiz-progresso-preench').style.width = total ? (quiz.idx / total * 100) + '%' : '100%';
  renderVidas();
  renderCombo(false);
  $('#quiz-pontos').textContent = fmt(quiz.pontos);
  $('#questao-tipo').textContent = `${q.reino.icone} ${q.reino.modalidade} · ${{ mc: 'Múltipla escolha', vf: 'Verdadeiro ou falso', ordem: 'Coloque em ordem' }[q.tipo]}${total ? ` · ${quiz.idx + 1}/${total}` : ''}`;
  $('#questao-texto').textContent = q.q;
  const box = $('#questao-opcoes');
  box.className = 'opcoes';
  $('#btn-confirmar-ordem').hidden = true; $('#btn-limpar-ordem').hidden = true;
  $('#btn-dica').disabled = quiz.dicas <= 0 || q.tipo === 'vf' || quiz.modo === 'relampago';
  $('#btn-dica').textContent = `🔮 Dica do Mago (${quiz.modo === 'relampago' ? 0 : quiz.dicas})`;

  if (q.tipo === 'mc') {
    const ordem = embaralhar(q.op.map((t, i) => i));
    quiz.ordemOpcoes = ordem;
    box.innerHTML = ordem.map((oi, k) => `<button class="opcao" data-i="${oi}"><span class="letra">${LETRAS[k]}</span><span>${esc(q.op[oi])}</span></button>`).join('');
  } else if (q.tipo === 'vf') {
    box.classList.add('vf');
    box.innerHTML = `<button class="opcao" data-v="true">✔ Verdadeiro</button><button class="opcao" data-v="false">✘ Falso</button>`;
  } else {
    quiz.sequencia = [];
    const ordem = embaralhar(q.op.map((t, i) => i));
    box.innerHTML = `<div class="ordem-alvo" id="ordem-alvo"></div>` + ordem.map((oi) => `<button class="opcao" data-ord="${oi}"><span class="letra">•</span><span>${esc(q.op[oi])}</span></button>`).join('');
    $('#btn-confirmar-ordem').hidden = false; $('#btn-confirmar-ordem').disabled = true;
    $('#btn-limpar-ordem').hidden = false;
  }
  if (quiz.modo !== 'relampago') iniciarTimer();
}

function renderVidas() {
  $('#quiz-vidas').innerHTML = quiz.vidas === Infinity ? '' : Array.from({ length: VIDAS }, (_, i) => `<span class="${i < quiz.vidas ? '' : 'perdida'}">💠</span>`).join('');
}
function multCombo() { return 1 + Math.min(quiz.combo, 10) * 0.1; }
function renderCombo(animar) {
  const el = $('#quiz-combo');
  el.textContent = quiz.combo >= 2 ? `🔥 Combo x${quiz.combo} (×${multCombo().toFixed(1)})` : '';
  if (animar) { el.classList.remove('estouro'); void el.offsetWidth; el.classList.add('estouro'); }
}

function iniciarTimer() {
  clearInterval(timerId);
  quiz.inicioQ = Date.now();
  const barra = $('#timer-preench');
  timerId = setInterval(() => {
    const rest = TEMPO_QUESTAO - (Date.now() - quiz.inicioQ) / 1000;
    barra.style.width = Math.max(0, rest / TEMPO_QUESTAO * 100) + '%';
    barra.classList.toggle('urgente', rest < 8);
    if (rest <= 0) { clearInterval(timerId); responder(null, true); }
  }, 100);
}
function tickRelampago() {
  const rest = (quiz.fim - Date.now()) / 1000;
  $('#timer-preench').style.width = Math.max(0, rest / TEMPO_RELAMPAGO * 100) + '%';
  $('#timer-preench').classList.toggle('urgente', rest < 10);
  if (rest <= 0) { clearInterval(timerId); finalizarQuiz(); }
}

function usarDica() {
  const q = quiz.questoes[quiz.idx];
  if (quiz.respondida || quiz.dicas <= 0) return;
  if (q.tipo === 'mc') {
    const erradas = embaralhar($$('#questao-opcoes .opcao').filter((b) => +b.dataset.i !== q.r && !b.disabled)).slice(0, 2);
    erradas.forEach((b) => { b.classList.add('eliminada'); b.disabled = true; });
  } else if (q.tipo === 'ordem') {
    if (quiz.sequencia.length) limparOrdem();
    const btn = $(`#questao-opcoes .opcao[data-ord="0"]`);
    escolherOrdem(btn);
  } else return;
  quiz.dicas--; quiz.usouDica = true; quiz.dicaNestaQ = true;
  prog.stats.dicasUsadas = (prog.stats.dicasUsadas || 0) + 1;
  $('#btn-dica').disabled = true;
  $('#btn-dica').textContent = `🔮 Dica do Mago (${quiz.dicas})`;
  falar(q.tipo === 'mc' ? aleatorio(FALAS.dica) : 'Coloquei a primeira etapa para você. O resto é contigo!', null, 5000);
  som('clique');
}

function escolherOrdem(btn) {
  if (quiz.respondida || btn.disabled) return;
  const q = quiz.questoes[quiz.idx];
  const oi = +btn.dataset.ord;
  quiz.sequencia.push(oi);
  btn.disabled = true; btn.classList.add('escolhida-ordem');
  $('#ordem-alvo').insertAdjacentHTML('beforeend', `<div class="ordem-item">${quiz.sequencia.length}. ${esc(q.op[oi])}</div>`);
  $('#btn-confirmar-ordem').disabled = quiz.sequencia.length !== q.op.length;
  som('clique');
}
function limparOrdem() {
  if (quiz.respondida) return;
  quiz.sequencia = [];
  $('#ordem-alvo').innerHTML = '';
  $$('#questao-opcoes .opcao').forEach((b) => { b.disabled = false; b.classList.remove('escolhida-ordem'); });
  $('#btn-confirmar-ordem').disabled = true;
}

function responder(valor, tempoEsgotado = false) {
  if (quiz.respondida) return;
  quiz.respondida = true;
  if (quiz.modo !== 'relampago') clearInterval(timerId);
  const q = quiz.questoes[quiz.idx];
  const segundos = (Date.now() - (quiz.inicioQ || Date.now())) / 1000;
  let certo = false;
  const botoes = $$('#questao-opcoes .opcao');
  botoes.forEach((b) => { b.disabled = true; });

  if (q.tipo === 'mc') {
    certo = valor === q.r;
    botoes.forEach((b) => { if (+b.dataset.i === q.r) b.classList.add('certa'); else if (+b.dataset.i === valor) b.classList.add('errada'); });
  } else if (q.tipo === 'vf') {
    certo = valor === q.r;
    botoes.forEach((b) => { const v = b.dataset.v === 'true'; if (v === q.r) b.classList.add('certa'); else if (v === valor) b.classList.add('errada'); });
  } else {
    const seq = valor || [];
    certo = seq.length === q.op.length && seq.every((v, i) => v === i);
    $$('#ordem-alvo .ordem-item').forEach((el, i) => el.classList.add(seq[i] === i ? 'certa' : 'errada'));
    $('#btn-confirmar-ordem').disabled = true;
  }

  prog.stats.respostas++;
  let ganho = 0;
  if (certo) {
    quiz.acertos++; quiz.combo++; prog.stats.acertos++;
    quiz.maxCombo = Math.max(quiz.maxCombo, quiz.combo);
    prog.stats.maiorCombo = Math.max(prog.stats.maiorCombo, quiz.combo);
    if (quiz.modo === 'relampago') {
      ganho = 40 * multCombo();
    } else {
      if (segundos < 5) { quiz.rapidas++; prog.stats.rapidas++; }
      const bonusTempo = Math.max(0, Math.round(50 * (1 - segundos / TEMPO_QUESTAO)));
      ganho = (100 * [1, 1, 1.5, 2][q.dif] + bonusTempo) * multCombo();
      if (quiz.dicaNestaQ) ganho /= 2;
      if (quiz.modo === 'diario') ganho *= 2;
      if (quiz.modo === 'chefe') ganho *= 1.5;
      if (quiz.replay) ganho *= 0.5;
    }
    ganho = Math.round(ganho);
    quiz.pontos += ganho;
    som(quiz.combo >= 3 && quiz.combo % 3 === 0 ? 'combo' : 'acerto');
    const alvo = $('#questao-opcoes .certa') || $('#questao-opcoes');
    pontosFlutuantes('+' + ganho, alvo);
    renderCombo(true);
  } else {
    quiz.combo = 0;
    if (quiz.vidas !== Infinity) quiz.vidas--;
    som('erro');
    renderCombo(false);
  }
  quiz.dicaNestaQ = false;
  renderVidas();
  $('#quiz-pontos').textContent = fmt(quiz.pontos);

  if (quiz.modo === 'relampago') {
    const atual = quiz;
    setTimeout(() => { if (quiz === atual && Date.now() < atual.fim) { atual.idx++; mostrarQuestao(); } }, certo ? 450 : 1100);
    return;
  }

  // Feedback com explicação do mago
  const fb = $('#feedback');
  fb.hidden = false; fb.classList.toggle('erro-fb', !certo);
  document.body.classList.add('feedback-aberto');
  let titulo;
  if (certo) titulo = quiz.combo >= 3 ? `✨ Correto! Combo x${quiz.combo}! +${ganho}` : `✅ Correto! +${ganho}`;
  else titulo = tempoEsgotado ? '⏳ O tempo acabou!' : '❌ Não foi dessa vez';
  $('#feedback-titulo').textContent = titulo;
  let resp = '';
  if (!certo) {
    if (q.tipo === 'mc') resp = `Resposta: "${q.op[q.r]}". `;
    if (q.tipo === 'vf') resp = `Resposta: ${q.r ? 'Verdadeiro' : 'Falso'}. `;
    if (q.tipo === 'ordem') resp = 'Ordem correta: ' + q.op.map((o, i) => `${i + 1}) ${o}`).join(' → ') + '. ';
  }
  $('#feedback-texto').textContent = resp + q.exp;
  falar(certo ? (quiz.combo >= 3 ? aleatorio(FALAS.combo) : aleatorio(FALAS.acerto)) : aleatorio(FALAS.erro), certo ? 'feliz' : 'triste', 0);
  $('#btn-continuar').focus();
}

function continuar() {
  $('#feedback').hidden = true;
  document.body.classList.remove('feedback-aberto');
  $('#mentor-balao').classList.add('oculto');
  if (quiz.vidas <= 0) return finalizarQuiz();
  quiz.idx++;
  mostrarQuestao();
}

// ---------- Fim do quiz ----------
function finalizarQuiz() {
  clearInterval(timerId);
  $('#feedback').hidden = true;
  document.body.classList.remove('feedback-aberto');
  const respondidas = quiz.modo === 'relampago' ? quiz.idx + (quiz.respondida ? 1 : 0) : quiz.questoes.length;
  const pct = quiz.acertos / Math.max(1, quiz.modo === 'relampago' ? respondidas : quiz.questoes.length);
  const falhou = quiz.vidas <= 0;
  let estrelas = 0, bonus = 0, titulo = '', msg = '';
  registrarDia();
  const h = new Date().getHours(); if (h >= 22 || h < 5) prog.stats.coruja++;

  if (quiz.modo === 'fase') {
    const r = REINOS[quiz.reinoIdx]; const k = `${r.id}-${quiz.fase}`;
    estrelas = falhou ? 0 : pct === 1 ? 3 : pct >= 0.8 ? 2 : pct >= 0.6 ? 1 : 0;
    const antes = prog.estrelas[k] || 0;
    if (estrelas > 0) {
      if (prog.falhas[k] && !antes) prog.stats.fenix++;
      prog.stats.fasesConcluidas++;
      if (estrelas === 3) prog.stats.perfeitas++;
      if (!quiz.usouDica) prog.stats.semDica++;
      if (estrelas > antes) { bonus = (estrelas - antes) * 150; prog.estrelas[k] = estrelas; }
      titulo = estrelas === 3 ? 'Fase perfeita!' : 'Fase concluída!';
      msg = estrelas === 3 ? 'Domínio total! Você está pronto para o próximo desafio.' : 'Muito bem! Refaça a fase para conquistar 3 estrelas.';
    } else {
      prog.falhas[k] = (prog.falhas[k] || 0) + 1;
      titulo = falhou ? 'Seus cristais de mana acabaram!' : 'Quase lá!';
      msg = 'Você precisa de 60% de acertos para avançar. Leia as explicações e tente de novo — os pontos que ganhou já são seus!';
    }
  } else if (quiz.modo === 'diario') {
    estrelas = pct === 1 ? 3 : pct >= 0.7 ? 2 : pct > 0 ? 1 : 0;
    bonus = 200;
    prog.diario = { data: hoje(), pontos: quiz.pontos + bonus };
    prog.stats.diarios++;
    titulo = 'Desafio Diário concluído!'; msg = 'Volte amanhã para um novo desafio e mantenha sua ofensiva acesa! 🔥';
  } else if (quiz.modo === 'relampago') {
    prog.stats.relampagos++;
    const recorde = quiz.acertos > prog.relampagoRecorde;
    if (recorde) { prog.relampagoRecorde = quiz.acertos; bonus = 100; }
    estrelas = quiz.acertos >= 15 ? 3 : quiz.acertos >= 10 ? 2 : quiz.acertos >= 5 ? 1 : 0;
    titulo = recorde ? '⚡ Novo recorde!' : 'Duelo encerrado!';
    msg = `Você acertou ${quiz.acertos} de ${respondidas} em 60 segundos.`;
  } else if (quiz.modo === 'chefe') {
    const venceu = !falhou && pct >= 0.8;
    estrelas = venceu ? (pct === 1 ? 3 : pct >= 0.9 ? 2 : 1) : 0;
    if (venceu) { prog.stats.chefeVencido++; bonus = 1000; titulo = '👑 Você é digno do Trono!'; msg = 'Você venceu o Senhor dos Magos. Seu nome será lembrado em todos os Departamentos Regionais!'; }
    else { titulo = 'O Senhor dos Magos resiste...'; msg = 'Você precisa de 80% de acertos sem perder todos os cristais. Treine nos reinos e volte!'; }
  }

  const total = quiz.pontos + bonus;
  ganharPontos(total);
  const novas = verificarConquistas();
  salvar();
  if (estrelas >= 2) { confete(); som('fim'); }

  const proxima = quiz.modo === 'fase' && estrelas > 0 ? proximaFase(quiz.reinoIdx, quiz.fase) : null;
  const caixa = modal(`
    <div class="estrelas-grandes">${[1, 2, 3].map((i) => `<span>${i <= estrelas ? '⭐' : '☆'}</span>`).join('')}</div>
    <h2>${esc(titulo)}</h2><p>${esc(msg)}</p>
    <div class="resumo">
      <div><b>${quiz.acertos}/${respondidas}</b><small>acertos</small></div>
      <div><b>+${fmt(total)}</b><small>pontos${bonus ? ` (bônus ${fmt(bonus)})` : ''}</small></div>
      <div><b>x${quiz.maxCombo}</b><small>maior combo</small></div>
      <div><b>${fmt(prog.pontos)}</b><small>total de pontos</small></div>
    </div>
    ${novas.map((c) => `<div class="nova-conquista">🏅 Nova conquista: ${c.ic} <b>${esc(c.nome)}</b></div>`).join('')}
    ${quiz.replay ? '<p><small>Fase repetida: pontos das respostas valem 50%.</small></p>' : ''}
    <div class="modal-botoes">
      <button class="btn btn-secundario" data-acao="mapa">🗺️ Mapa</button>
      ${quiz.modo === 'diario' ? '' : '<button class="btn btn-secundario" data-acao="repetir">🔁 Jogar de novo</button>'}
      ${proxima ? '<button class="btn btn-primario" data-acao="proxima">Próxima fase ➜</button>' : ''}
    </div>`);
  const cfgAnterior = { modo: quiz.modo, reinoIdx: quiz.reinoIdx, fase: quiz.fase };
  caixa.onclick = (e) => {
    const a = e.target.closest('[data-acao]')?.dataset.acao; if (!a) return;
    fecharModal();
    if (a === 'mapa') { mostrarTela('mapa'); falar(estrelas ? 'Excelente trabalho! Escolha seu próximo desafio.' : aleatorio(DICAS_GERAIS)); }
    if (a === 'proxima') iniciarFase(proxima[0], proxima[1]);
    if (a === 'repetir') {
      if (cfgAnterior.modo === 'fase') iniciarFase(cfgAnterior.reinoIdx, cfgAnterior.fase);
      else if (cfgAnterior.modo === 'relampago') iniciarRelampago();
      else if (cfgAnterior.modo === 'chefe') iniciarChefe();
    }
  };
  falar(estrelas ? aleatorio(FALAS.acerto) : 'Não desista! Cada tentativa deixa você mais sábio.', estrelas ? 'feliz' : 'triste');
}

function proximaFase(i, f) {
  if (f < 3) return [i, f + 1];
  if (i + 1 < REINOS.length) return [i + 1, 1];
  return null;
}

// ---------- Inicialização ----------
function iniciarJogo() {
  registrarSaudacao();
  mostrarTela('mapa');
  verificarConquistas();
  salvar();
}
function registrarSaudacao() {
  const primeira = !prog.stats.respostas;
  setTimeout(() => falar(primeira
    ? `Saudações, ${sessao.nome.split(' ')[0]}! Eu sou o Arquimago Licitus, o Senhor dos Magos. Vou guiá-lo pelos reinos da Resolução Senac nº 1.270/2024. Comece pelo Vale dos Princípios!`
    : `${aleatorio(FALAS.boasVindas)} ${sessao.nome.split(' ')[0]}, ${prog.diario.data === hoje() ? 'que tal subir no ranking com um Duelo Relâmpago?' : 'seu Desafio Diário está esperando!'}`, 'feliz', 12000), 400);
}

function montarCeu() {
  const c = $('#estrelas-fundo');
  c.innerHTML = Array.from({ length: 90 }, () => `<i style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${Math.random() * 3}s;opacity:${Math.random()}"></i>`).join('');
}

function ligarEventos() {
  // login
  let avatarSel = AVATARES[0];
  $('#avatar-escolha').innerHTML = AVATARES.map((a, i) => `<button type="button" role="radio" class="${i ? '' : 'sel'}" data-av="${a}" aria-label="Avatar ${a}">${a}</button>`).join('');
  $('#avatar-escolha').onclick = (e) => {
    const b = e.target.closest('[data-av]'); if (!b) return;
    $$('#avatar-escolha button').forEach((x) => x.classList.toggle('sel', x === b)); avatarSel = b.dataset.av;
  };
  $('#form-login').onsubmit = async (e) => {
    e.preventDefault();
    $('#login-erro').textContent = '';
    const nome = $('#in-nome').value.trim(), unidade = $('#in-unidade').value.trim(), pin = $('#in-pin').value.trim();
    if (nome.length < 3) return ($('#login-erro').textContent = 'Informe um nome com pelo menos 3 letras.');
    if (!artDb && !/^\d{4,8}$/.test(pin)) return ($('#login-erro').textContent = 'O PIN deve ter de 4 a 8 números.');
    try { await entrar(nome, unidade, pin, avatarSel); iniciarJogo(); }
    catch (err) { $('#login-erro').textContent = err.message; }
  };

  // navegação
  document.addEventListener('click', (e) => {
    const ir = e.target.closest('[data-ir]'); if (ir) { som('clique'); mostrarTela(ir.dataset.ir); }
    const fase = e.target.closest('.fase[data-reino]');
    if (fase && !fase.disabled) iniciarFase(+fase.dataset.reino, +fase.dataset.fase);
  });
  $('#btn-diario').onclick = iniciarDiario;
  $('#btn-relampago').onclick = iniciarRelampago;
  $('#btn-chefe').onclick = iniciarChefe;
  $('#btn-som').onclick = () => { prog.som = !prog.som; salvar(); renderHud(); };
  $('#btn-sair').onclick = () => { localStorage.removeItem('slm_sessao'); sessao = null; prog = null; mostrarTela('login'); };
  $$('.ranking-filtros .btn-chip').forEach((b) => b.onclick = () => {
    $$('.ranking-filtros .btn-chip').forEach((x) => x.classList.toggle('ativo', x === b));
    filtroRanking = b.dataset.filtro; renderRanking();
  });

  // quiz
  $('#questao-opcoes').addEventListener('click', (e) => {
    const b = e.target.closest('.opcao'); if (!b || b.disabled) return;
    if (b.dataset.i !== undefined) responder(+b.dataset.i);
    else if (b.dataset.v !== undefined) responder(b.dataset.v === 'true');
    else if (b.dataset.ord !== undefined) escolherOrdem(b);
  });
  $('#btn-confirmar-ordem').onclick = () => responder([...quiz.sequencia]);
  $('#btn-limpar-ordem').onclick = limparOrdem;
  $('#btn-dica').onclick = usarDica;
  $('#btn-continuar').onclick = continuar;
  $('#btn-abandonar').onclick = () => {
    const c = modal(`<h2>Abandonar o desafio?</h2><p>Os pontos desta tentativa serão perdidos.</p>
      <div class="modal-botoes"><button class="btn btn-secundario" data-x="nao">Continuar jogando</button><button class="btn btn-primario" data-x="sim">Abandonar</button></div>`);
    c.onclick = (e) => {
      const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return;
      fecharModal();
      if (x === 'sim') { clearInterval(timerId); $('#feedback').hidden = true; document.body.classList.remove('feedback-aberto'); quiz = null; mostrarTela('mapa'); }
    };
  };
  // atalhos de teclado
  document.addEventListener('keydown', (e) => {
    if (!$('#tela-quiz').classList.contains('ativa') || !$('#modal').hidden) return;
    if (!$('#feedback').hidden && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); continuar(); return; }
    const n = '123456'.indexOf(e.key) >= 0 ? '123456'.indexOf(e.key) : 'abcdef'.indexOf(e.key.toLowerCase());
    if (n >= 0 && $('#feedback').hidden) { const b = $$('#questao-opcoes .opcao')[n]; if (b && !b.disabled) b.click(); }
  });

  // mentor
  $$('[data-mago]').forEach((el) => { el.innerHTML = magoSVG(); });
  $('#mentor-figura').onclick = () => falar(aleatorio(DICAS_GERAIS), 'feliz');
}

async function restaurarSessao() {
  if (temClaude()) {
    $('#login-erro').textContent = '';
    $('#login-status').textContent = '🔮 Conectando ao ranking dos magos...';
    const ok = await detectarArtefato();
    if (ok) {
      $('#campo-pin').hidden = true; $('#in-pin').required = false;
      $('#login-status').textContent = 'Conectado! Seu progresso e o ranking ficam salvos na sua conta.';
      $('.aviso-login').textContent = 'Você é identificado pela sua conta: não precisa de PIN.';
      const remoto = await carregarProgArtefato();
      if (remoto && remoto.nomeJogador) {
        sessao = { nome: remoto.nomeJogador, unidade: remoto.unidade || '', token: null, modo: 'artefato' };
        const local = LS.get('slm_prog_art_' + artId);
        prog = normalizarProg(local && (local.pontos || 0) > (remoto.pontos || 0) ? local : remoto);
        return true;
      }
      return false;
    }
    $('#login-status').textContent = 'Sem conexão com o ranking compartilhado: jogando em modo local.';
  }
  const s = LS.get('slm_sessao');
  if (!s || s.modo === 'artefato') return false;
  sessao = s;
  prog = normalizarProg(LS.get('slm_prog_' + chave(s.nome)));
  return true;
}

montarCeu();
ligarEventos();
mostrarTela('login');
restaurarSessao().then((ok) => { if (ok) iniciarJogo(); });
})();
