/* Disputa ao vivo: até 50 participantes respondendo ao mesmo tempo, com tempo definido.
 * Quanto mais rápido o acerto, mais pontos. Perguntas elaboradas automaticamente:
 * quem conduz só escolhe a dificuldade e, se quiser, os temas.
 * Transportes: servidor (Server-Sent Events), artefato (banco compartilhado) e local (abas + participantes simulados). */
(() => {
'use strict';
const App = window.App; const { $, $$, esc, fmt, S } = App; const D = window.Disputa;

// ------------------------------------------------------------ peças visuais das respostas
const FORMAS = [
  { nome: 'hexágono', cor: '#F7941D', svg: '<path d="M12 2 21 7v10l-9 5-9-5V7z"/>' },
  { nome: 'estrela', cor: '#0072BC', svg: '<path d="m12 2 2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z"/>' },
  { nome: 'gota', cor: '#1E9E62', svg: '<path d="M12 2s7 8 7 13a7 7 0 0 1-14 0c0-5 7-13 7-13z"/>' },
  { nome: 'raio', cor: '#7B4BC4', svg: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>' },
  { nome: 'lua', cor: '#00305C', svg: '<path d="M15 3a9 9 0 1 0 6 15A8 8 0 0 1 15 3z"/>' },
  { nome: 'escudo', cor: '#B8322A', svg: '<path d="M12 2 20 5v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z"/>' }
];
const FORMAS_VF = [{ nome: 'verdadeiro', cor: '#1E9E62', svg: '<path d="M4 12.5 9.5 18 20 6.5" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>' },
  { nome: 'falso', cor: '#B8322A', svg: '<path d="M6 6l12 12M18 6 6 18" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>' }];
const forma = (tipo, i) => (tipo === 'vf' ? FORMAS_VF[i] : FORMAS[i % FORMAS.length]);
const icone = (f) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="#fff">${f.svg}</svg>`;

// ------------------------------------------------------------ motor executado no navegador de quem conduz (artefato e local)
function motorNoNavegador(canal) {
  let sala = null, recusados = {}, aoEstado = null, pararEntradas = null, tick = null, botsTimers = [], fimRegistrado = false;
  const publicar = () => { if (!sala) return; const pub = { ...D.publico(sala), recusados }; aoEstado?.(pub); canal.publicar(sala.pin, pub); };
  const processar = (entradas) => {
    if (!sala) return; let mudou = false;
    for (const e of entradas) {
      if (!e || !e.uid || e.pin !== sala.pin) continue;
      if (!sala.jogadores[e.uid]) {
        if (recusados[e.uid] && recusados[e.uid].nome === e.nome) continue;
        const r = D.entrar(sala, e.uid, e.nome, e.avatar || null);
        if (!r.ok) recusados[e.uid] = { nome: e.nome, erro: r.erro }; else delete recusados[e.uid];
        mudou = true;
      }
      for (const [qi, v] of Object.entries(e.resp || {})) {
        if (Number(qi) === sala.idx && sala.jogadores[e.uid] && !sala.jogadores[e.uid].resp[qi] && D.responder(sala, e.uid, Number(qi), v.op, v.ms)) mudou = true;
      }
    }
    if (mudou) publicar();
  };
  const registrarFim = () => {
    if (fimRegistrado || !sala) return; fimRegistrado = true;
    const pl = D.placar(sala);
    canal.historico?.({ pin: sala.pin, titulo: sala.titulo, data: new Date().toISOString(), host: sala.hostNome, participantes: pl.length, podio: pl.slice(0, 3).map((j) => ({ nome: j.nome, pts: j.pts })) });
    App.B.auditar?.('disputa-encerrada', sala.pin, `${sala.titulo} (${pl.length} participantes)`);
  };
  // participantes simulados para demonstração local
  const NOMES_BOT = ['Ana (simulada)', 'Bruno (simulado)', 'Carla (simulada)', 'Diego (simulado)', 'Elisa (simulada)', 'Fábio (simulado)'];
  const agendarBots = () => {
    if (!canal.bots || !sala || sala.fase !== 'pergunta') return;
    const p = sala.perguntas[sala.idx], qi = sala.idx;
    Object.keys(sala.jogadores).filter((u) => u.startsWith('bot-')).forEach((uid) => {
      const habil = 0.45 + (uid.charCodeAt(4) % 5) * 0.1;
      botsTimers.push(setTimeout(() => {
        if (!sala || sala.idx !== qi || sala.fase !== 'pergunta') return;
        const op = Math.random() < habil ? p.r : Math.floor(Math.random() * p.op.length);
        D.responder(sala, uid, qi, op, Date.now() - sala.inicioQ); publicar();
      }, 1200 + Math.random() * sala.tempo * 850));
    });
  };
  return {
    async criar({ titulo, perguntas, tempo }) {
      sala = D.criarSala({ pin: D.gerarPin(), hostId: App.B.id, hostNome: S.nome, titulo, perguntas, tempo }); recusados = {}; fimRegistrado = false;
      if (!sala.perguntas.length) throw new Error('Nenhuma pergunta válida.');
      App.B.auditar?.('disputa-criada', sala.pin, `${sala.titulo} (${sala.perguntas.length} perguntas)`);
      return sala.pin;
    },
    hospedar(pin, cb) {
      aoEstado = cb; publicar();
      pararEntradas = canal.ouvirEntradas(pin, processar);
      if (canal.bots) NOMES_BOT.forEach((n, i) => botsTimers.push(setTimeout(() => { if (sala?.fase === 'lobby') { D.entrar(sala, 'bot-' + i, n, { base: App.sortear(App.AVATARES) }); publicar(); } }, 900 + i * 700)));
      tick = setInterval(() => { if (sala?.fase === 'pergunta' && (D.tempoEsgotado(sala, Date.now()) || D.todosResponderam(sala))) { D.revelar(sala); publicar(); } }, 250);
      return () => { clearInterval(tick); botsTimers.forEach(clearTimeout); pararEntradas?.(); if (sala && sala.fase !== 'fim') { D.encerrar(sala); publicar(); registrarFim(); } sala = null; aoEstado = null; };
    },
    async controle(pin, acao, uid) {
      if (!sala) return;
      if (acao === 'iniciar' || acao === 'proxima') { if (D.iniciarPergunta(sala, Date.now())) agendarBots(); else registrarFim(); }
      else if (acao === 'revelar') D.revelar(sala);
      else if (acao === 'encerrar') { D.encerrar(sala); registrarFim(); }
      else if (acao === 'remover') { D.remover(sala, uid); recusados[uid] = { nome: '', erro: 'Você foi removido(a) da sala por quem conduz a disputa.' }; }
      publicar();
    }
  };
}

// ------------------------------------------------------------ transporte: servidor
const viaServidor = () => ({
  gerar: (cfg) => App.api('POST', '/api/disputa/gerar', cfg),
  criar: async (d) => (await App.api('POST', '/api/disputa', d)).pin,
  ouvir(pin, cb, erro) {
    const es = new EventSource(`/api/disputa/${pin}/eventos`);
    es.onmessage = (e) => { try { cb(JSON.parse(e.data)); } catch { /* ignora */ } };
    es.onerror = () => { if (es.readyState === EventSource.CLOSED) erro?.('A conexão com a sala foi encerrada.'); };
    return () => es.close();
  },
  hospedar(pin, cb) { return this.ouvir(pin, cb); },
  entrar: (pin, apelido, avatar) => App.api('POST', `/api/disputa/${pin}/entrar`, { apelido, avatar }),
  responder: (pin, qi, op) => App.api('POST', `/api/disputa/${pin}/responder`, { qi, op }),
  controle: (pin, acao, uid) => App.api('POST', `/api/disputa/${pin}/controle`, { acao, uid }),
  aplicarResultado: () => setTimeout(() => App.aplicarBonus(), 1500)
});

// ------------------------------------------------------------ transporte: artefato (banco compartilhado)
function viaArtefato() {
  const db = () => App.Art.db; let hostDoc = null, minhaEntrada = null, fila = Promise.resolve(), ultimo = null, gravando = false;
  const canal = {
    publicar(pin, pub) {
      ultimo = { ...pub, ativa: pub.fase !== 'fim', atualizado: Date.now() };
      if (gravando) return; gravando = true;
      const gravar = () => { const doc = ultimo; ultimo = null; fila = fila.then(() => db().doc('disputas/' + App.B.id).set(JSON.parse(JSON.stringify(doc)))).catch(() => App.toast('Falha ao transmitir a sala. Verifique a conexão.'))
        .then(() => new Promise((r) => setTimeout(r, 200))).then(() => { if (ultimo) gravar(); else gravando = false; }); };
      gravar();
    },
    ouvirEntradas(pin, fn) { return db().collection('disputa_resp').where('pin', '==', pin).onSnapshot((q) => fn(q.docs.map((d) => ({ uid: d.id, ...d.data() }))), () => {}); }
  };
  const motor = motorNoNavegador(canal);
  return {
    async gerar(cfg) {
      const local = () => ({ perguntas: D.gerarLocal(App.REINOS, cfg), origem: 'local' });
      const sample = App.Art.sample;
      if (!sample) return { ...local(), aviso: 'A geração por IA não está disponível nesta visualização: usei o gerador automático do jogo.' };
      try {
        const { prompt } = D.pedidoIA(App.REINOS, cfg);
        const dados = await App.prazo(sample.json(prompt, { modelTier: 'default' }), 90000);
        const perguntas = D.validarIA(dados, cfg);
        if (perguntas.length < Math.min(3, cfg.qtd)) return { ...local(), aviso: 'A IA não devolveu perguntas suficientes: usei o gerador automático do jogo.' };
        return { perguntas: perguntas.slice(0, cfg.qtd), origem: 'ia' };
      } catch (e) {
        const motivo = e?.code === 'not_granted' ? 'A permissão para consultar o Claude não foi concedida' : e?.code === 'rate_limited' ? 'Limite de uso do Claude atingido no momento' : e?.message === 'tempo esgotado' ? 'A IA demorou mais de 90 segundos' : 'A IA não respondeu';
        return { ...local(), aviso: `${motivo}: usei o gerador automático do jogo.` };
      }
    },
    criar: (d) => motor.criar(d),
    hospedar: (pin, cb) => motor.hospedar(pin, cb),
    controle: (pin, acao, uid) => motor.controle(pin, acao, uid),
    async entrar(pin, apelido, avatar) {
      const q = await App.prazo(db().collection('disputas').where('pin', '==', pin).get());
      const doc = q.docs.find((d) => d.data().ativa);
      if (!doc) throw new Error('Sala não encontrada ou já encerrada. Confira o PIN.');
      hostDoc = doc.id;
      minhaEntrada = { pin, nome: apelido, avatar, resp: {}, em: Date.now() };
      await db().doc('disputa_resp/' + App.B.id).set(JSON.parse(JSON.stringify(minhaEntrada)));
    },
    ouvir(pin, cb) { return db().doc('disputas/' + hostDoc).onSnapshot((s) => { if (s.exists) cb(s.data()); }, () => {}); },
    async responder(pin, qi, op, ms) {
      minhaEntrada.resp = { ...minhaEntrada.resp, [qi]: { op, ms } };
      await db().doc('disputa_resp/' + App.B.id).set(JSON.parse(JSON.stringify(minhaEntrada)));
    },
    aplicarResultado: (estado) => autoAplicar(estado)
  };
}

// ------------------------------------------------------------ transporte: local (outras abas deste navegador + participantes simulados)
function viaLocal() {
  const bc = 'BroadcastChannel' in window ? new BroadcastChannel('academia-disputa') : null;
  let meuId = sessionStorage.getItem('disputa-uid'); if (!meuId) { meuId = 'aba-' + App.novoId(); sessionStorage.setItem('disputa-uid', meuId); }
  const entradas = new Map(); let minha = null;
  const canal = {
    bots: true,
    publicar(pin, pub) { bc?.postMessage({ t: 'estado', pin, pub }); },
    ouvirEntradas(pin, fn) {
      const h = (e) => { const m = e.data; if (m?.t === 'entrada' && m.pin === pin) { entradas.set(m.uid, m); fn([...entradas.values()]); } };
      bc?.addEventListener('message', h); return () => bc?.removeEventListener('message', h);
    },
    historico(h) { const a = App.LS.get('slm2_disputas', []); a.push(h); App.LS.set('slm2_disputas', a.slice(-50)); }
  };
  const motor = motorNoNavegador(canal);
  return {
    async gerar(cfg) { return { perguntas: D.gerarLocal(App.REINOS, cfg), origem: 'local' }; },
    criar: (d) => motor.criar(d),
    hospedar: (pin, cb) => motor.hospedar(pin, cb),
    controle: (pin, acao, uid) => motor.controle(pin, acao, uid),
    async entrar(pin, apelido, avatar) {
      if (!bc) throw new Error('Este navegador não permite disputas entre abas.');
      minha = { t: 'entrada', pin, uid: meuId, nome: apelido, avatar, resp: {} };
      const ok = await new Promise((res) => {
        const h = (e) => { if (e.data?.t === 'estado' && e.data.pin === pin) { bc.removeEventListener('message', h); res(true); } };
        bc.addEventListener('message', h); bc.postMessage(minha); setTimeout(() => { bc.removeEventListener('message', h); res(false); }, 3000);
      });
      if (!ok) throw new Error('Sala não encontrada. No modo de demonstração, a sala precisa estar aberta em outra aba deste navegador.');
    },
    ouvir(pin, cb) { const h = (e) => { if (e.data?.t === 'estado' && e.data.pin === pin) cb(e.data.pub); }; bc.addEventListener('message', h); return () => bc.removeEventListener('message', h); },
    async responder(pin, qi, op, ms) { minha.resp = { ...minha.resp, [qi]: { op, ms } }; bc.postMessage(minha); },
    aplicarResultado: (estado) => autoAplicar(estado),
    get meuId() { return meuId; }
  };
}

// No artefato e no modo local, cada participante soma a própria experiência da disputa (uma vez por sala).
function autoAplicar(estado) {
  const p = S.prog; const eu = (estado.placar || []).find((j) => j.uid === meuUid()); if (!eu) return;
  const chave = `${estado.pin}-${estado.hostId}-${estado.total}`;
  if (p.disputasAplicadas.includes(chave)) return;
  p.disputasAplicadas = [...p.disputasAplicadas, chave].slice(-60);
  const xp = Math.round(eu.pts / 10) + ([500, 300, 200][eu.pos - 1] || 0);
  p.stats.disputas++; if (eu.pos <= 3) p.stats.podiosDisputa++;
  App.ganharPontos(xp); App.evento('aovivo'); App.verificarConquistas(); App.salvar();
  App.toast(`Disputa ao vivo: +${fmt(xp)} XP (${eu.pos}º lugar)`, 'ouro');
}

let T = null;
const transporte = () => (T = T || (App.B.modo === 'servidor' ? viaServidor() : App.B.modo === 'artefato' ? viaArtefato() : viaLocal()));
const meuUid = () => (App.B.modo === 'local' ? transporte().meuId : App.B.id);

// ------------------------------------------------------------ tela "Ao vivo" (entrar e criar)
let rascunho = null; // { cfg, perguntas, origem, aviso }
App.telas.aovivo = () => {
  const pode = App.pode('disputa.conduzir');
  $('#av-criar').hidden = !pode;
  $('#av-so-facilitador').hidden = pode;
  if (!$('#av-apelido').value) $('#av-apelido').value = (S.nome || '').split(' ')[0].slice(0, 24);
  if (pode && !$('#av-temas').children.length) {
    $('#av-temas').innerHTML = App.REINOS.map((r) => `<label class="chip-check"><input type="checkbox" value="${r.id}"><span>${r.icone} ${esc(r.modalidade)}</span></label>`).join('');
  }
  if (App.B.modo === 'local') $('#av-nota-modo').textContent = 'Modo de demonstração: a sala recebe participantes simulados e de outras abas deste navegador.';
  else if (App.B.modo === 'artefato') $('#av-nota-modo').textContent = 'As perguntas são elaboradas pelo Claude com base no conteúdo validado do jogo (o primeiro uso pede sua permissão). Se não for possível, o gerador automático do jogo assume.';
  else $('#av-nota-modo').textContent = 'As perguntas são elaboradas automaticamente pelo servidor, com base no conteúdo validado do jogo.';
  renderRascunho();
};
function lerCfg() {
  return { dificuldade: $('#av-dif').value, temas: $$('#av-temas input:checked').map((i) => i.value), qtd: +$('#av-qtd').value, tipos: $('#av-tipos').value, temaLivre: $('#av-livre').value.trim() };
}
async function gerar() {
  const cfg = lerCfg(); const btn = $('#av-gerar');
  btn.disabled = true; btn.innerHTML = '<span class="giro"></span> Elaborando perguntas…';
  App.falar('Estou preparando as perguntas da disputa. Um instante!', null, 5000);
  try {
    const r = await transporte().gerar(cfg);
    rascunho = { cfg, ...r };
    if (!r.perguntas?.length) throw new Error('Nenhuma pergunta foi gerada. Tente outros temas.');
    App.som('moeda');
  } catch (e) { App.toast(e.message || 'Não foi possível gerar as perguntas.'); }
  btn.disabled = false; btn.textContent = 'Gerar perguntas automaticamente';
  renderRascunho();
}
function renderRascunho() {
  const box = $('#av-revisao');
  if (!rascunho?.perguntas?.length) { box.hidden = true; return; }
  box.hidden = false;
  const dif = D.DIFICULDADES[rascunho.cfg.dificuldade]?.nome || '';
  $('#av-origem').innerHTML = `<b>${rascunho.perguntas.length} perguntas · ${esc(dif)}</b> · ${rascunho.origem === 'ia' ? 'elaboradas pela IA a partir do conteúdo validado' : 'geradas automaticamente do banco validado (com variações)'}${rascunho.aviso ? `<br><small class="alerta">${esc(rascunho.aviso)}</small>` : ''}`;
  $('#av-lista').innerHTML = rascunho.perguntas.map((p, i) => `<li><div class="rv-cab"><span class="tag">${p.tipo === 'vf' ? 'V ou F' : 'Múltipla escolha'}</span>${p.tema ? `<span class="tag tema">${esc(p.tema)}</span>` : ''}<button class="btn-ic peq" data-rv-rem="${i}" title="Remover pergunta" aria-label="Remover pergunta">✕</button></div>
    <b>${i + 1}. ${esc(p.q)}</b><ul>${p.op.map((o, k) => `<li class="${k === p.r ? 'certa' : ''}">${k === p.r ? '✔ ' : ''}${esc(o)}</li>`).join('')}</ul>${p.exp ? `<small>${esc(p.exp)}</small>` : ''}</li>`).join('');
}
async function abrirSala() {
  if (!rascunho?.perguntas?.length) return;
  const titulo = $('#av-titulo').value.trim() || 'Disputa ao vivo', tempo = +$('#av-tempo').value;
  try {
    const pin = await transporte().criar({ titulo, perguntas: rascunho.perguntas, tempo });
    rascunho = null; renderRascunho();
    abrirPalco({ papel: 'host', pin });
  } catch (e) { App.toast(e.message || 'Não foi possível abrir a sala.'); }
}
async function entrarComPin(e) {
  e?.preventDefault();
  const pin = $('#av-pin').value.replace(/\D/g, ''), apelido = $('#av-apelido').value.trim();
  $('#av-erro').textContent = '';
  if (pin.length !== 6) { $('#av-erro').textContent = 'O PIN tem 6 números.'; return; }
  if (apelido.length < 2) { $('#av-erro').textContent = 'Informe um apelido com pelo menos 2 letras.'; return; }
  const btn = $('#av-entrar'); btn.disabled = true;
  try { await transporte().entrar(pin, apelido, S.prog.avatarCfg); abrirPalco({ papel: 'jogador', pin, apelido }); }
  catch (er) { $('#av-erro').textContent = er.message || 'Não foi possível entrar.'; }
  btn.disabled = false;
}

// ------------------------------------------------------------ palco
let ctx = null;
function abrirPalco({ papel, pin, apelido }) {
  fecharPalco();
  ctx = { papel, pin, apelido, estado: null, minhas: {}, t0: {}, parar: null, anim: null, fimAplicado: false, ultimaFase: '' };
  App.mostrarTela('palco');
  $('#palco').innerHTML = '<div class="palco-msg"><span class="giro"></span> Conectando à sala…</div>';
  const t = transporte();
  ctx.parar = papel === 'host' ? t.hospedar(pin, aoEstado) : t.ouvir(pin, aoEstado, (m) => { App.toast(m); });
  ctx.anim = setInterval(atualizarRelogio, 100);
}
function fecharPalco() { if (!ctx) return; clearInterval(ctx.anim); try { ctx.parar?.(); } catch { /* ignore */ } ctx = null; }
App.fecharPalco = fecharPalco;

function aoEstado(est) {
  if (!ctx || !est) return;
  const anterior = ctx.estado; ctx.estado = est;
  if (ctx.papel === 'jogador') {
    const rec = est.recusados?.[meuUid()];
    if (rec && !est.participantes.some((p) => p.uid === meuUid())) { App.toast(rec.erro); fecharPalco(); App.mostrarTela('aovivo'); $('#av-erro').textContent = rec.erro; return; }
  }
  if (est.fase === 'pergunta' && ctx.t0[est.idx] === undefined) { ctx.t0[est.idx] = Date.now(); App.som('gongo'); }
  const chaveFase = est.fase + est.idx;
  const mudouFase = chaveFase !== ctx.ultimaFase; ctx.ultimaFase = chaveFase;
  if (est.fase === 'fim' && !ctx.fimAplicado) {
    ctx.fimAplicado = true; App.confete(200); App.som('fim');
    if (ctx.papel === 'jogador') transporte().aplicarResultado(est);
  }
  if (est.fase === 'resultado' && mudouFase && ctx.papel === 'jogador') { const m = est.minhas?.[meuUid()]; App.som(m?.certo ? 'acerto' : 'erro'); }
  if (mudouFase || !anterior) render(); else atualizarParcial();
}
function restante() {
  const e = ctx?.estado; if (!e || e.fase !== 'pergunta') return 0;
  return Math.max(0, e.tempo * 1000 - (Date.now() - (ctx.t0[e.idx] ?? Date.now())));
}
function atualizarRelogio() {
  const r = restante(); const el = $('#pl-relogio'); if (!el || !ctx?.estado) return;
  const seg = Math.ceil(r / 1000); el.querySelector('b').textContent = seg;
  el.style.setProperty('--p', (r / (ctx.estado.tempo * 1000)).toFixed(3)); el.classList.toggle('urgente', seg <= 5);
  if (seg <= 5 && seg > 0 && el.dataset.ultimo !== String(seg)) { el.dataset.ultimo = seg; App.som('tique'); }
}
function atualizarParcial() {
  const e = ctx.estado;
  const c = $('#pl-contagem'); if (c) c.textContent = e.fase === 'pergunta' ? `${e.respondidas} de ${e.participantes.length} responderam` : `${e.participantes.length} de ${e.limite} participantes`;
  if (e.fase === 'lobby') { const l = $('#pl-lobby-lista'); if (l) l.innerHTML = chipsParticipantes(e); const b = $('#pl-iniciar'); if (b) b.disabled = !e.participantes.length; }
}
const marcaHTML = () => { const m = S.config.marca || {}; return m.logo ? `<img class="pl-logo" src="${esc(m.logo)}" alt="${esc(m.nome || '')}">` : `<span class="pl-marca">${esc(m.nome || 'Senac Mato Grosso')}</span>`; };
const chipsParticipantes = (e) => e.participantes.map((p) => `<span class="pl-chip ${p.uid === meuUid() ? 'eu' : ''}">${App.avatarHTML(p.avatar, 28)}<b>${esc(p.nome)}</b>${ctx.papel === 'host' ? `<button data-pl-rem="${esc(p.uid)}" title="Remover" aria-label="Remover ${esc(p.nome)}">✕</button>` : ''}</span>`).join('') || '<p class="pl-espera">Aguardando participantes…</p>';
const tiles = (p, { clicavel, revelado, dist, minha }) => `<div class="pl-tiles ${p.tipo === 'vf' ? 'vf' : ''} n${p.op.length}">${p.op.map((o, i) => {
  const f = forma(p.tipo, i), certo = revelado && i === p.r;
  return `<button class="pl-tile ${revelado ? (certo ? 'certa' : 'apagada') : ''} ${minha === i ? 'minha' : ''}" style="--cor:${f.cor}" ${clicavel ? `data-pl-op="${i}"` : 'disabled'} aria-label="${esc(f.nome)}: ${esc(o)}">
    <span class="pl-forma">${icone(f)}</span><span class="pl-txt">${esc(o)}</span>${dist ? `<span class="pl-dist">${dist[i]}</span>` : ''}${certo ? '<span class="pl-ok">✔</span>' : ''}</button>`;
}).join('')}</div>`;
const placarHTML = (pl, n = 5) => `<ol class="pl-placar">${pl.slice(0, n).map((j) => `<li class="${j.uid === meuUid() ? 'eu' : ''}"><span class="pos">${j.pos}</span>${App.avatarHTML(j.avatar, 32)}<b>${esc(j.nome)}</b>${j.seq >= 2 ? `<span class="seq">🔥${j.seq}</span>` : ''}<span class="pts">${fmt(j.pts)}</span></li>`).join('')}</ol>`;

function render() {
  const e = ctx.estado, host = ctx.papel === 'host', box = $('#palco');
  const topo = `<header class="pl-topo">${marcaHTML()}<span class="pl-titulo">${esc(e.titulo)}</span><span class="pl-pin">PIN <b>${esc(e.pin)}</b></span>
    ${e.fase !== 'lobby' && e.fase !== 'fim' ? `<span class="pl-num">${e.idx + 1}/${e.total}</span>` : ''}<button class="btn-ic claro" id="pl-sair" title="Sair da sala" aria-label="Sair da sala">✕</button></header>`;
  let corpo = '';
  if (e.fase === 'lobby') {
    corpo = host
      ? `<div class="pl-lobby"><p class="pl-convite">Entre no jogo, abra <b>Ao vivo</b> e digite o PIN</p><div class="pl-pin-grande">${esc(e.pin).split('').map((d) => `<span>${d}</span>`).join('')}</div>
         <p class="pl-contagem" id="pl-contagem">${e.participantes.length} de ${e.limite} participantes</p><div class="pl-lobby-lista" id="pl-lobby-lista">${chipsParticipantes(e)}</div>
         <div class="pl-acoes"><button class="btn btn-pri grande" id="pl-iniciar" ${e.participantes.length ? '' : 'disabled'}>Começar a disputa</button></div>
         <p class="pl-dica">${e.total} perguntas · ${e.tempo} segundos cada · acertos mais rápidos valem mais</p></div>`
      : `<div class="pl-lobby"><div class="pl-eu">${App.avatarHTML(S.prog.avatarCfg, 110)}</div><h2>Você está na sala, ${esc(ctx.apelido)}!</h2><p>Veja seu apelido na tela de quem conduz. A disputa começa em instantes.</p>
         <p class="pl-contagem" id="pl-contagem">${e.participantes.length} de ${e.limite} participantes</p><div class="pl-ondas"><i></i><i></i><i></i></div></div>`;
  } else if (e.fase === 'pergunta') {
    const minha = ctx.minhas[e.idx];
    const relogio = `<div class="pl-relogio" id="pl-relogio" style="--p:1"><b>${e.tempo}</b></div>`;
    corpo = host
      ? `<div class="pl-pergunta"><div class="pl-q-linha">${relogio}<h2 class="pl-q">${esc(e.pergunta.q)}</h2><div class="pl-contador"><b id="pl-contagem">${e.respondidas} de ${e.participantes.length} responderam</b></div></div>
         ${tiles(e.pergunta, { clicavel: false })}<div class="pl-acoes"><button class="btn btn-sec" id="pl-revelar">Encerrar tempo e revelar</button></div></div>`
      : minha === undefined
        ? `<div class="pl-pergunta jogador"><div class="pl-q-linha">${relogio}<h2 class="pl-q">${esc(e.pergunta.q)}</h2></div>${tiles(e.pergunta, { clicavel: true })}</div>`
        : `<div class="pl-aguarde"><div class="pl-tiles n1"><div class="pl-tile minha" style="--cor:${forma(e.pergunta.tipo, minha).cor}"><span class="pl-forma">${icone(forma(e.pergunta.tipo, minha))}</span><span class="pl-txt">${esc(e.pergunta.op[minha])}</span></div></div><h2>Resposta enviada!</h2><p>Aguardando os demais participantes…</p>${relogio}</div>`;
  } else if (e.fase === 'resultado') {
    const total = e.distribuicao.reduce((a, b) => a + b, 0) || 1;
    if (host) {
      const ultimo = e.idx + 1 >= e.total;
      corpo = `<div class="pl-resultado"><h2 class="pl-q">${esc(e.pergunta.q)}</h2>
        <div class="pl-barras">${e.pergunta.op.map((o, i) => { const f = forma(e.pergunta.tipo, i); return `<div class="pl-barra ${i === e.pergunta.r ? 'certa' : ''}" style="--cor:${f.cor};--h:${(e.distribuicao[i] / total * 100).toFixed(0)}%"><span class="pl-barra-col"><i></i></span><b>${e.distribuicao[i]}${i === e.pergunta.r ? ' ✔' : ''}</b><span class="pl-forma">${icone(f)}</span></div>`; }).join('')}</div>
        ${tiles(e.pergunta, { clicavel: false, revelado: true })}${e.pergunta.exp ? `<p class="pl-exp"><img src="${App.midia('img/gelisete-fala.webp')}" alt=""> ${esc(e.pergunta.exp)}</p>` : ''}
        <h3>Placar</h3>${placarHTML(e.placar)}<div class="pl-acoes"><button class="btn btn-pri grande" id="pl-proxima">${ultimo ? 'Ver o pódio final' : 'Próxima pergunta'}</button></div></div>`;
    } else {
      const m = e.minhas?.[meuUid()], eu = e.placar.find((j) => j.uid === meuUid());
      const acima = eu && eu.pos > 1 ? e.placar[eu.pos - 2] : null;
      corpo = `<div class="pl-feedback ${m?.certo ? 'certo' : 'errado'}"><div class="pl-fb-ic">${m?.certo ? '✔' : m ? '✖' : '⏱'}</div><h2>${m?.certo ? 'Correto!' : m ? 'Não foi dessa vez' : 'O tempo acabou'}</h2>
        ${m?.certo ? `<p class="pl-ganho">+${fmt(m.ganho)}</p>${eu?.seq >= 2 ? `<p class="pl-seq">🔥 ${eu.seq} acertos seguidos</p>` : ''}` : ''}
        <p>Resposta certa: <b>${esc(e.pergunta.op[e.pergunta.r])}</b></p>${e.pergunta.exp ? `<p class="pl-exp-j">${esc(e.pergunta.exp)}</p>` : ''}
        ${eu ? `<div class="pl-posicao"><b>${eu.pos}º lugar</b><span>${fmt(eu.pts)} pontos</span>${acima ? `<small>${fmt(acima.pts - eu.pts)} pontos atrás de ${esc(acima.nome)}</small>` : '<small>Você está na liderança!</small>'}</div>` : ''}</div>`;
    }
  } else {
    const pl = e.placar || [], eu = pl.find((j) => j.uid === meuUid());
    const top = pl.slice(0, 3);
    corpo = `<div class="pl-fim"><h2>Pódio final</h2><div class="podio pl-podio">${[1, 0, 2].filter((i) => top[i]).map((i) => `<div class="podio-lugar p${i + 1}">${i === 0 ? '<span class="coroa">👑</span>' : ''}${App.avatarHTML(top[i].avatar, 72)}<b>${esc(top[i].nome)}</b><small>${fmt(top[i].pts)} pts</small><div class="podio-bloco">${i + 1}</div></div>`).join('')}</div>
      ${!host && eu ? `<div class="pl-posicao final"><b>Você terminou em ${eu.pos}º lugar</b><span>${fmt(eu.pts)} pontos · ${eu.acertos} acerto(s)</span><small>+${fmt(Math.round(eu.pts / 10) + ([500, 300, 200][eu.pos - 1] || 0))} XP para sua jornada</small></div>` : ''}
      ${placarHTML(pl, 50)}<div class="pl-acoes"><button class="btn btn-pri" id="pl-voltar">${host ? 'Voltar e criar outra disputa' : 'Voltar ao jogo'}</button></div></div>`;
    if (!pl.length) corpo = '<div class="pl-fim"><h2>Disputa encerrada</h2><div class="pl-acoes"><button class="btn btn-pri" id="pl-voltar">Voltar</button></div></div>';
  }
  box.className = 'palco fase-' + e.fase + (host ? ' host' : ' jogador');
  box.innerHTML = topo + `<div class="pl-corpo">${corpo}</div>`;
  atualizarRelogio();
}

async function responder(op) {
  const e = ctx?.estado; if (!e || e.fase !== 'pergunta' || ctx.minhas[e.idx] !== undefined) return;
  const ms = Date.now() - (ctx.t0[e.idx] ?? Date.now());
  ctx.minhas[e.idx] = op; App.som('clique'); render();
  try { await transporte().responder(ctx.pin, e.idx, op, ms); }
  catch (er) { App.toast(er.message || 'Resposta não registrada.'); }
}
async function controle(acao, uid) {
  try { await transporte().controle(ctx.pin, acao, uid); } catch (er) { App.toast(er.message || 'Falha no comando.'); }
}

App.ligarAoVivo = () => {
  $('#av-form-entrar').onsubmit = entrarComPin;
  $('#av-pin').oninput = (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); };
  $('#av-gerar').onclick = gerar;
  $('#av-abrir').onclick = abrirSala;
  $('#av-descartar').onclick = () => { rascunho = null; renderRascunho(); };
  $('#av-lista').onclick = (e) => { const b = e.target.closest('[data-rv-rem]'); if (!b) return; rascunho.perguntas.splice(+b.dataset.rvRem, 1); renderRascunho(); };
  $('#palco').addEventListener('click', async (e) => {
    const t = e.target; if (!ctx) return;
    const op = t.closest('[data-pl-op]'); if (op) { responder(+op.dataset.plOp); return; }
    if (t.closest('#pl-iniciar')) controle('iniciar');
    else if (t.closest('#pl-revelar')) controle('revelar');
    else if (t.closest('#pl-proxima')) controle('proxima');
    else if (t.closest('[data-pl-rem]')) controle('remover', t.closest('[data-pl-rem]').dataset.plRem);
    else if (t.closest('#pl-voltar')) { fecharPalco(); App.mostrarTela('aovivo'); }
    else if (t.closest('#pl-sair')) {
      const ativa = ctx.estado && ctx.estado.fase !== 'fim';
      if (ctx.papel === 'host' && ativa) { if (!(await App.confirmar('Encerrar a disputa?', 'Ao sair, a disputa é encerrada para todos e o pódio é registrado.', 'Encerrar'))) return; await controle('encerrar'); }
      else if (ativa && !(await App.confirmar('Sair da disputa?', 'Você deixa de pontuar nesta sala.', 'Sair'))) return;
      fecharPalco(); App.mostrarTela('aovivo');
    }
  });
  document.addEventListener('keydown', (e) => {
    if (!ctx || ctx.papel !== 'jogador' || !$('#tela-palco').classList.contains('ativa') || !$('#modal').hidden) return;
    const n = '123456'.indexOf(e.key); if (n >= 0) { const b = $$('#palco [data-pl-op]')[n]; if (b) b.click(); }
  });
  // convite por link: ?pin=123456
  const pin = new URLSearchParams(location.search).get('pin'); if (pin && /^\d{6}$/.test(pin)) $('#av-pin').value = pin;
};
})();
