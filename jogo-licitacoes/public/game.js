/* =====================================================================
 * Academia de Licitações com Gelisete — motor do jogo
 * Backends: artefato do claude.ai (db compartilhado), servidor Node
 * (login Microsoft Entra ID) e modo local (navegador).
 * ===================================================================== */
(() => {
'use strict';

// ------------------------------------------------------------ utilidades
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dataLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoje = () => dataLocal();
const ontem = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dataLocal(d); };
const dataBR = (s) => { if (!s) return ''; const [a, m, d] = String(s).slice(0, 10).split('-'); return d ? `${d}/${m}/${a}` : String(s); };
const dataDe = (v) => { const t = typeof v === 'number' ? v : Date.parse(v); return Number.isFinite(t) ? dataBR(dataLocal(new Date(t))) : ''; };
const embaralhar = (arr, rnd = Math.random) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const semente = (seed) => { let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const sortear = (arr) => arr[Math.floor(Math.random() * arr.length)];
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('pt-BR');
const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const prazo = (p, ms = 10000) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('tempo esgotado')), ms))]);
const LS = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } }
};
const chave = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

// ------------------------------------------------------------ constantes do jogo
const REINOS = window.REINOS;
const FALAS = window.FALAS;
const AVATARES = ['🧑‍💼', '👩‍💼', '🧑‍🏫', '👩‍🏫', '🧙', '🧙‍♀️', '🦉', '🦊'];
const TITULOS = [[1, 'Aprendiz de Editais'], [3, 'Analista de Propostas'], [5, 'Guardião(ã) da Habilitação'], [8, 'Especialista em Pregão'],
  [12, 'Mestre(a) dos Contratos'], [16, 'Sábio(a) das Licitações'], [20, 'Grão-Mestre(a) das Licitações']];
const TEMPO_QUESTAO = 30, TEMPO_RELAMPAGO = 60, VIDAS = 3, DICAS_POR_FASE = 2;
const PONTOS = { base: [0, 100, 150, 200], rapidez: 50, comboMax: 10, comboPasso: 0.1, dica: 0.5, repeticao: 0.5, diario: 2, chefe: 1.5,
  relampago: 40, estrela: 150, diarioBonus: 200, recordeRelampago: 100, chefeBonus: 1000 };
const XP_BASE = 600;
const nivelDe = (pts) => Math.floor((Math.sqrt(1 + 8 * pts / XP_BASE) - 1) / 2) + 1;
const xpNivel = (n) => XP_BASE * (n - 1) * n / 2;
const tituloDe = (n) => TITULOS.filter(([m]) => n >= m).pop()[1];
const DICAS_GERAIS = [
  'Planejamento é tudo: some a necessidade do ano antes de escolher a modalidade.',
  'Bens e serviços comuns? Pense primeiro no pregão eletrônico.',
  'Contratação direta não é contratação informal: justifique e comprove o preço!',
  'O edital vincula todos, inclusive o Senac.',
  'Leilão é para vender. Concurso é para premiar trabalho técnico, científico ou artístico.',
  'O diálogo competitivo serve quando você conhece o problema, mas não a melhor solução.',
  'No credenciamento não há disputa: todos que cumprirem os requisitos podem ser credenciados.',
  'Antes de aplicar sanção, garanta contraditório e ampla defesa.',
  'Seus cristais compram itens de avatar e prêmios, e gastar não tira você do ranking!',
  'Os valores-limite do Regulamento são revistos periodicamente. Consulte a tabela vigente.'
];

// ------------------------------------------------------------ loja
const LOJA = [
  { grupo: 'moldura', titulo: 'Molduras', desc: 'O contorno do seu avatar.', itens: [
    { id: 'm-padrao', nome: 'Padrão', preco: 0, cor: '#9AB0C8' },
    { id: 'm-bronze', nome: 'Bronze', preco: 300, cor: '#B87333' },
    { id: 'm-prata', nome: 'Prata', preco: 800, cor: '#AEB8C4' },
    { id: 'm-senac', nome: 'Azul e laranja', preco: 1200, cor: '#004A8D', cor2: '#F7941D' },
    { id: 'm-ouro', nome: 'Ouro', preco: 1500, cor: '#E0A82E', cor2: '#FFF1C2' },
    { id: 'm-diamante', nome: 'Diamante', preco: 3000, cor: '#5FD3F3', cor2: '#FFFFFF' }] },
  { grupo: 'acess', titulo: 'Acessórios', desc: 'Um detalhe que acompanha seu avatar.', itens: [
    { id: 'a-nenhum', nome: 'Nenhum', preco: 0, ic: '' },
    { id: 'a-capelo', nome: 'Capelo de formatura', preco: 400, ic: '🎓' },
    { id: 'a-lupa', nome: 'Lupa do auditor', preco: 500, ic: '🔍' },
    { id: 'a-oculos', nome: 'Óculos da Gelisete', preco: 600, ic: '👓' },
    { id: 'a-balanca', nome: 'Balança da isonomia', preco: 700, ic: '⚖️' },
    { id: 'a-trofeu', nome: 'Troféu', preco: 1800, ic: '🏆' },
    { id: 'a-coroa', nome: 'Coroa', preco: 2500, ic: '👑' }] },
  { grupo: 'aura', titulo: 'Auras', desc: 'Um brilho animado ao redor do avatar.', itens: [
    { id: 'u-nenhuma', nome: 'Nenhuma', preco: 0, cor: 'transparent' },
    { id: 'u-verde', nome: 'Verde', preco: 700, cor: '#1E9E62' },
    { id: 'u-azul', nome: 'Azul Senac', preco: 900, cor: '#0072BC' },
    { id: 'u-laranja', nome: 'Laranja Senac', preco: 1200, cor: '#F7941D' },
    { id: 'u-dourada', nome: 'Dourada', preco: 2000, cor: '#FFD36B' }] },
  { grupo: 'pedestal', titulo: 'Pedestais', desc: 'A base 3D onde seu avatar fica.', itens: [
    { id: 'p-padrao', nome: 'Padrão', preco: 0, cor: '#9FB3CB', cor2: '#4F6684' },
    { id: 'p-madeira', nome: 'Madeira', preco: 300, cor: '#B98352', cor2: '#6E4A22' },
    { id: 'p-marmore', nome: 'Mármore', preco: 900, cor: '#F4F4F4', cor2: '#A9A9A9' },
    { id: 'p-senac', nome: 'Laranja Senac', preco: 1200, cor: '#F7941D', cor2: '#C96F00' },
    { id: 'p-ouro', nome: 'Ouro', preco: 2200, cor: '#E7B53B', cor2: '#A87B12' }] },
  { grupo: 'titulo', titulo: 'Títulos especiais', desc: 'Aparecem abaixo do seu nome, no lugar do título de nível.', itens: [
    { id: 't-nivel', nome: 'Título do nível', preco: 0, txt: '' },
    { id: 't-isonomia', nome: 'Guardião(ã) da Isonomia', preco: 500, txt: 'Guardião(ã) da Isonomia' },
    { id: 't-relampago', nome: 'Pregoeiro(a) Relâmpago', preco: 900, txt: 'Pregoeiro(a) Relâmpago' },
    { id: 't-edital', nome: 'Mestre(a) do Edital', preco: 1500, txt: 'Mestre(a) do Edital' },
    { id: 't-lenda', nome: 'Lenda da Resolução 1.270', preco: 3000, txt: 'Lenda da Resolução 1.270' }] }
];
const REFORCOS = [
  { id: 'dica', nome: 'Dica extra', preco: 150, ic: '💡', desc: 'Uma dica a mais quando as dicas da fase acabarem.' },
  { id: 'vida', nome: 'Vida extra', preco: 200, ic: '💎', desc: 'Usada automaticamente quando suas vidas acabarem.' },
  { id: 'escudo', nome: 'Escudo de combo', preco: 250, ic: '🛡️', desc: 'Protege um combo de 3 ou mais em um erro.' }
];
const MAX_REFORCO = 3;
const ITENS = Object.fromEntries(LOJA.flatMap((g) => g.itens.map((i) => [i.id, { ...i, grupo: g.grupo }])));
const PADRAO_AV = { base: AVATARES[0], moldura: 'm-padrao', acess: 'a-nenhum', aura: 'u-nenhuma', pedestal: 'p-padrao', titulo: 't-nivel' };

function avatarHTML(cfg, tam = 96) {
  const c = { ...PADRAO_AV, ...(cfg && typeof cfg === 'object' ? cfg : {}) };
  const base = AVATARES.includes(c.base) ? c.base : PADRAO_AV.base;
  const it = (id, grupo, padrao) => (ITENS[id] && ITENS[id].grupo === grupo ? ITENS[id] : ITENS[padrao]);
  const m = it(c.moldura, 'moldura', 'm-padrao'), a = it(c.acess, 'acess', 'a-nenhum');
  const u = it(c.aura, 'aura', 'u-nenhuma'), p = it(c.pedestal, 'pedestal', 'p-padrao');
  return `<div class="avatar3d" style="--tam:${tam}px">
    ${u.cor !== 'transparent' ? `<div class="av-aura" style="background:${u.cor}"></div>` : ''}
    <div class="av-pedestal" style="background:radial-gradient(closest-side, ${p.cor}, ${p.cor2});box-shadow:0 ${Math.round(tam * .1)}px 0 -2px ${p.cor2}"></div>
    <div class="av-disco" style="border-color:${m.cor};${m.cor2 ? `outline:3px solid ${m.cor2};` : ''}">${base}</div>
    ${a.ic ? `<span class="av-acess">${a.ic}</span>` : ''}
  </div>`;
}
const tituloExibido = (p) => { const t = ITENS[p.avatarCfg?.titulo]; return t && t.txt ? t.txt : tituloDe(nivelDe(p.pontos)); };

// ------------------------------------------------------------ conquistas
const CONQUISTAS = [
  { id: 'primeiro_passo', ic: '👣', nome: 'Primeiro passo', desc: 'Conclua sua primeira fase.', ok: (p) => p.stats.fasesConcluidas >= 1 },
  { id: 'perfeito', ic: '💯', nome: 'Fase perfeita', desc: 'Conclua uma fase sem errar.', ok: (p) => p.stats.perfeitas >= 1 },
  { id: 'perfeccionista', ic: '🌟', nome: 'Perfeccionista', desc: '3 estrelas em 10 fases.', ok: (p) => Object.values(p.estrelas).filter((e) => e === 3).length >= 10 },
  { id: 'combo5', ic: '🔥', nome: 'Em chamas', desc: 'Acerte 5 seguidas.', ok: (p) => p.stats.maiorCombo >= 5 },
  { id: 'combo10', ic: '☄️', nome: 'Cometa', desc: 'Acerte 10 seguidas.', ok: (p) => p.stats.maiorCombo >= 10 },
  { id: 'velocista', ic: '⚡', nome: 'Raciocínio rápido', desc: '10 acertos em menos de 5 segundos.', ok: (p) => p.stats.rapidas >= 10 },
  { id: 'relampago', ic: '🌩️', nome: 'Duelista', desc: 'Complete um duelo relâmpago.', ok: (p) => p.stats.relampagos >= 1 },
  { id: 'relampago15', ic: '🏹', nome: 'Mestre do duelo', desc: '15 acertos em um duelo relâmpago.', ok: (p) => p.relampagoRecorde >= 15 },
  { id: 'diario1', ic: '📅', nome: 'Compromisso diário', desc: 'Complete um desafio diário.', ok: (p) => p.stats.diarios >= 1 },
  { id: 'diario7', ic: '🗓️', nome: 'Disciplina', desc: 'Complete 7 desafios diários.', ok: (p) => p.stats.diarios >= 7 },
  { id: 'ofensiva3', ic: '🕯️', nome: 'Chama acesa', desc: 'Jogue 3 dias seguidos.', ok: (p) => p.melhorOfensiva >= 3 },
  { id: 'ofensiva7', ic: '🔥', nome: 'Semana completa', desc: 'Jogue 7 dias seguidos.', ok: (p) => p.melhorOfensiva >= 7 },
  { id: 'ofensiva30', ic: '🌋', nome: 'Chama eterna', desc: 'Jogue 30 dias seguidos.', ok: (p) => p.melhorOfensiva >= 30 },
  { id: 'sem_dica', ic: '🧠', nome: 'Por conta própria', desc: '5 fases sem usar dicas.', ok: (p) => p.stats.semDica >= 5 },
  { id: 'fenix', ic: '🐦‍🔥', nome: 'Fênix', desc: 'Vença uma fase em que tinha falhado.', ok: (p) => p.stats.fenix >= 1 },
  { id: 'estudioso', ic: '📖', nome: 'Estudioso(a)', desc: '100 respostas certas.', ok: (p) => p.stats.acertos >= 100 },
  { id: 'coruja', ic: '🦉', nome: 'Coruja do edital', desc: 'Estude entre 22h e 5h.', ok: (p) => p.stats.coruja >= 1 },
  { id: 'pts1000', ic: '💎', nome: 'Mil pontos', desc: 'Alcance 1.000 pontos.', ok: (p) => p.pontos >= 1000 },
  { id: 'pts10000', ic: '💰', nome: 'Dez mil pontos', desc: 'Alcance 10.000 pontos.', ok: (p) => p.pontos >= 10000 },
  { id: 'pts50000', ic: '👑', nome: 'Cinquenta mil', desc: 'Alcance 50.000 pontos.', ok: (p) => p.pontos >= 50000 },
  { id: 'estilo', ic: '🎨', nome: 'Estilo próprio', desc: 'Compre 5 itens de avatar.', ok: (p) => p.itens.filter((i) => ITENS[i]?.preco > 0).length >= 5 },
  { id: 'resgate', ic: '🎁', nome: 'Primeiro prêmio', desc: 'Solicite seu primeiro resgate de prêmio.', ok: (p) => p.stats.resgates >= 1 },
  ...REINOS.map((r) => ({ id: 'mestre_' + r.id, ic: r.icone, nome: 'Domínio: ' + r.modalidade, desc: `Conclua as 3 fases de ${r.nome}.`, ok: (p) => [1, 2, 3].every((f) => (p.estrelas[`${r.id}-${f}`] || 0) > 0) })),
  { id: 'todas_estrelas', ic: '🌌', nome: 'Constelação', desc: '3 estrelas em todas as fases.', ok: (p) => REINOS.every((r) => [1, 2, 3].every((f) => p.estrelas[`${r.id}-${f}`] === 3)) },
  { id: 'chefe', ic: '🎓', nome: 'Aprovado(a) pela Gelisete', desc: 'Passe na prova final da Gelisete.', ok: (p) => p.stats.chefeVencido >= 1 },
  { id: 'top3', ic: '🥇', nome: 'Pódio', desc: 'Fique entre os 3 primeiros do ranking (mín. 2.000 pontos).', ok: (p) => p.melhorPosicao > 0 && p.melhorPosicao <= 3 && p.pontos >= 2000 }
];

// ------------------------------------------------------------ backends
const CONFIG_PADRAO = { aviso: '', evento: { ativo: false, fator: 2, ate: '', nome: '' }, temporada: { nome: 'Temporada 1', fim: '', premiacao: '' } };
const PREMIOS_EXEMPLO = [
  { id: 'exemplo1', nome: 'Certificado digital "Mestre das Licitações"', descricao: 'Exemplo: edite ou exclua no painel do administrador.', custo: 3000, estoque: 50, nivelMin: 5, limite: 1, ativo: true },
  { id: 'exemplo2', nome: 'Destaque no informativo interno', descricao: 'Exemplo: edite ou exclua no painel do administrador.', custo: 6000, estoque: 5, nivelMin: 8, limite: 1, ativo: true }
];

// 1) Artefato do claude.ai: identidade pela conta, dados compartilhados no db
const Art = {
  modo: 'artefato', db: null, user: null, id: null, admin: false, nomeConta: '',
  disponivel: () => !!(window.claude && typeof window.claude.use === 'function'),
  async iniciar() {
    if (!this.disponivel()) return false;
    try {
      return await prazo((async () => {
        this.db = await window.claude.use('db'); this.user = await window.claude.use('user');
        if (!this.db || !this.user) return false;
        this.id = await this.user.id(); if (!this.id) return false;
        this.admin = !!((await this.user.isOwner()) || (await this.user.canEdit()));
        try { this.nomeConta = (await this.user.me())?.name || ''; } catch { this.nomeConta = ''; }
        return true;
      })(), 15000);
    } catch { return false; }
  },
  async nomes(ids) { try { const ps = await this.user.profiles(ids); return Object.fromEntries(ids.map((i) => [i, ps?.[i]?.name || ''])); } catch { return {}; } },
  async carregarPerfil() {
    for (let t = 0; t < 3; t++) {
      try {
        const s = await prazo(this.db.collection('data/users/' + this.id).doc('progresso').get());
        if (s.exists) { const d = { ...s.data() }; return { ok: true, progresso: d, unidade: d.unidade || '' }; }
        if (!s.metadata?.fromCache) return { ok: true, progresso: null };
      } catch { /* tenta de novo */ }
      await new Promise((r) => setTimeout(r, 1500));
    }
    return { ok: false };
  },
  fila: Promise.resolve(),
  salvar(prog, uni) {
    const copia = JSON.parse(JSON.stringify({ ...prog, unidade: uni }));
    const linha = linhaRanking(prog, uni);
    this.fila = this.fila.then(async () => {
      await this.db.collection('data/users/' + this.id).doc('progresso').set(copia);
      if (!moderados.has(this.id)) await this.db.doc('ranking/' + this.id).set(linha);
    }).catch(() => toast('Não foi possível salvar agora. Tentaremos de novo na próxima ação.'));
    return this.fila;
  },
  async ranking() {
    const [q, mod] = await Promise.all([prazo(this.db.collection('ranking').get()), prazo(this.db.collection('moderacao').get()).catch(() => ({ docs: [] }))]);
    moderados = new Set(mod.docs.filter((d) => d.data().removido).map((d) => d.id));
    return q.docs.map((d) => ({ ...d.data(), id: d.id }));
  },
  async config() { const s = await prazo(this.db.doc('config/geral').get()); return s.exists ? { ...s.data() } : null; },
  salvarConfig(c) { return this.db.doc('config/geral').set(c); },
  async premios() { const q = await prazo(this.db.collection('premios').get()); return q.docs.map((d) => ({ ...d.data(), id: d.id })); },
  salvarPremio(p) { return this.db.doc('premios/' + p.id).set(p); },
  excluirPremio(id) { return this.db.doc('premios/' + id).delete(); },
  async meusResgates() { const s = await prazo(this.db.doc('resgates/' + this.id).get()); return s.exists ? { itens: [...(s.data().itens || [])] } : { itens: [] }; },
  salvarMeusResgates(doc) { return this.db.doc('resgates/' + this.id).set(doc); },
  async todosResgates() { const q = await prazo(this.db.collection('resgates').get()); return q.docs.map((d) => ({ uid: d.id, itens: [...(d.data().itens || [])] })); },
  async salvarResgatesDe(uid, doc, premioAprovado) {
    if (premioAprovado) {
      const s = await this.db.doc('premios/' + premioAprovado).get();
      if (s.exists) {
        const p = { ...s.data() };
        if ((p.estoque || 0) <= 0) throw new Error(`Sem estoque de "${p.nome}".`);
        p.estoque -= 1; await this.db.doc('premios/' + premioAprovado).set(p);
      }
    }
    return this.db.doc('resgates/' + uid).set(doc);
  },
  async meusBonus() { const s = await prazo(this.db.doc('bonus/' + this.id).get()); return s.exists ? [...(s.data().itens || [])] : []; },
  async concederBonus(uid, item) {
    const s = await this.db.doc('bonus/' + uid).get();
    const itens = s.exists ? [...(s.data().itens || [])] : [];
    itens.push(item); return this.db.doc('bonus/' + uid).set({ itens });
  },
  async jogadoresAdmin() { const lista = await this.ranking(); return lista.map((j) => ({ ...j, removido: moderados.has(j.id) })); },
  async moderar(uid, removido) { await this.db.doc('moderacao/' + uid).set({ removido, em: Date.now() }); if (removido) moderados.add(uid); else moderados.delete(uid); },
  podeTornarAdmin: false,
  async sair() {}
};

// 2) Servidor Node (login Microsoft Entra ID ou PIN de testes)
async function api(metodo, url, corpo) {
  const r = await fetch(url, { method: metodo, headers: corpo ? { 'Content-Type': 'application/json' } : {}, body: corpo ? JSON.stringify(corpo) : undefined, credentials: 'same-origin' });
  if (!(r.headers.get('content-type') || '').includes('application/json')) throw Object.assign(new Error('sem API'), { semApi: true });
  const d = await r.json();
  if (!r.ok) throw Object.assign(new Error(d.erro || 'Erro'), { status: r.status });
  return d;
}
const Srv = {
  modo: 'servidor', id: null, admin: false, nomeConta: '', info: null,
  async iniciar() {
    if (location.protocol === 'file:') return false;
    try { this.info = await prazo(api('GET', '/api/me'), 6000); } catch { return false; }
    this.aplicar(); return true;
  },
  aplicar() { const j = this.info.jogador; this.id = j?.id || null; this.admin = !!j?.admin; this.nomeConta = j?.nome || ''; },
  async loginPin(nome, uni, pin) { await api('POST', '/api/login-pin', { nome, unidade: uni, pin }); this.info = await api('GET', '/api/me'); this.aplicar(); },
  async nomes() { return {}; },
  async carregarPerfil() { try { const d = await api('GET', '/api/progresso'); return { ok: true, progresso: d.progresso, unidade: d.unidade }; } catch { return { ok: false }; } },
  salvar(prog, uni) { return api('PUT', '/api/progresso', { progresso: prog, unidade: uni }).catch((e) => { if (e.status === 401) toast('Sua sessão expirou. Entre novamente.'); }); },
  async ranking() { return (await api('GET', '/api/ranking')).ranking; },
  async config() { return api('GET', '/api/config'); },
  salvarConfig(c) { return api('PUT', '/api/admin/config', c); },
  async premios() { return (await api('GET', '/api/premios')).premios; },
  salvarPremio(p) { return api('PUT', '/api/admin/premios/' + encodeURIComponent(p.id), p); },
  excluirPremio(id) { return api('DELETE', '/api/admin/premios/' + encodeURIComponent(id)); },
  async meusResgates() { return api('GET', '/api/resgates/me'); },
  salvarMeusResgates(doc) { return api('PUT', '/api/resgates/me', doc); },
  async todosResgates() { return (await api('GET', '/api/admin/resgates')).resgates; },
  salvarResgatesDe(uid, doc) { return api('PUT', '/api/admin/resgates/' + encodeURIComponent(uid), doc); },
  async meusBonus() { return (await api('GET', '/api/bonus/me')).itens; },
  concederBonus(uid, item) { return api('POST', '/api/admin/bonus/' + encodeURIComponent(uid), item); },
  async jogadoresAdmin() { return (await api('GET', '/api/admin/jogadores')).jogadores; },
  moderar(uid, removido) { return api('PUT', '/api/admin/jogador/' + encodeURIComponent(uid), { removido }); },
  podeTornarAdmin: true,
  tornarAdmin(uid, admin) { return api('PUT', '/api/admin/jogador/' + encodeURIComponent(uid), { admin }); },
  async sair() { try { await api('POST', '/api/logout'); } catch { /* ignore */ } }
};

// 3) Local (arquivo aberto no navegador): demonstração, administração liberada
const hashLocal = (s) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(16); };
const Loc = {
  modo: 'local', id: null, admin: true, nomeConta: '',
  jog: () => LS.get('slm2_jogadores', {}),
  async iniciar() { const s = LS.get('slm2_sessao'); if (s && this.jog()[s]) { this.id = s; this.nomeConta = this.jog()[s].nome; } return true; },
  async loginPin(nome, uni, pin) {
    const js = this.jog(); const id = 'loc:' + chave(nome);
    if (js[id] && js[id].pin !== hashLocal(pin)) throw new Error('Este nome já está em uso neste navegador e o PIN não confere.');
    js[id] = js[id] || { id, nome, unidade: uni, pin: hashLocal(pin), pontos: 0 };
    LS.set('slm2_jogadores', js); LS.set('slm2_sessao', id); this.id = id; this.nomeConta = js[id].nome;
  },
  async nomes() { return {}; },
  async carregarPerfil() {
    const j = this.jog()[this.id] || {};
    return { ok: true, progresso: LS.get('slm2_prog_' + this.id) || LS.get('slm_prog_' + chave(j.nome)), unidade: j.unidade || '' };
  },
  async salvar(prog, uni) {
    LS.set('slm2_prog_' + this.id, { ...prog, unidade: uni });
    const js = this.jog(); if (js[this.id]) { Object.assign(js[this.id], linhaRanking(prog, uni), { nome: js[this.id].nome }); LS.set('slm2_jogadores', js); }
  },
  async ranking() { return Object.values(this.jog()).filter((j) => !j.removido); },
  async config() { return LS.get('slm2_config', null); },
  async salvarConfig(c) { LS.set('slm2_config', c); },
  async premios() { return Object.values(LS.get('slm2_premios', Object.fromEntries(PREMIOS_EXEMPLO.map((p) => [p.id, p])))); },
  async salvarPremio(p) { const m = Object.fromEntries((await this.premios()).map((x) => [x.id, x])); m[p.id] = p; LS.set('slm2_premios', m); },
  async excluirPremio(id) { const m = Object.fromEntries((await this.premios()).map((x) => [x.id, x])); delete m[id]; LS.set('slm2_premios', m); },
  async meusResgates() { return LS.get('slm2_resgates', {})[this.id] || { itens: [] }; },
  async salvarMeusResgates(doc) { const r = LS.get('slm2_resgates', {}); r[this.id] = doc; LS.set('slm2_resgates', r); },
  async todosResgates() { return Object.entries(LS.get('slm2_resgates', {})).map(([uid, d]) => ({ uid, itens: d.itens })); },
  async salvarResgatesDe(uid, doc, premioAprovado) {
    if (premioAprovado) { const ps = await this.premios(); const p = ps.find((x) => x.id === premioAprovado); if (p) { if (p.estoque <= 0) throw new Error(`Sem estoque de "${p.nome}".`); p.estoque--; await this.salvarPremio(p); } }
    const r = LS.get('slm2_resgates', {}); r[uid] = doc; LS.set('slm2_resgates', r);
  },
  async meusBonus() { return LS.get('slm2_bonus', {})[this.id] || []; },
  async concederBonus(uid, item) { const b = LS.get('slm2_bonus', {}); (b[uid] = b[uid] || []).push(item); LS.set('slm2_bonus', b); },
  async jogadoresAdmin() { return Object.values(this.jog()); },
  async moderar(uid, removido) { const js = this.jog(); if (js[uid]) { js[uid].removido = removido; LS.set('slm2_jogadores', js); } },
  podeTornarAdmin: false,
  async sair() { LS.del('slm2_sessao'); this.id = null; }
};

let B = Loc;               // backend em uso
let moderados = new Set(); // participantes retirados do ranking (artefato)

// ------------------------------------------------------------ estado
let prog = null, unidade = '', nomeJogador = '';
let config = { ...CONFIG_PADRAO }, premios = [], resgates = { itens: [] };
let quiz = null, timerId = null;

function progressoNovo(base) {
  return {
    versao: 2, pontos: 0, nivel: 1, estrelas: {}, falhas: {}, conquistas: [], som: true, ofensiva: 0, melhorOfensiva: 0, ultimoDia: null,
    diario: { data: null }, relampagoRecorde: 0, melhorPosicao: 0, posicao: 0,
    avatarCfg: { ...PADRAO_AV, base: base || PADRAO_AV.base }, itens: ['m-padrao', 'a-nenhum', 'u-nenhuma', 'p-padrao', 't-nivel'],
    inventario: { dica: 0, vida: 0, escudo: 0 }, gastos: 0, bonusAplicados: [],
    stats: { acertos: 0, respostas: 0, perfeitas: 0, fasesConcluidas: 0, rapidas: 0, maiorCombo: 0, diarios: 0, relampagos: 0, semDica: 0, fenix: 0, coruja: 0, chefeVencido: 0, resgates: 0 }
  };
}
function normalizar(p, base) {
  const n = progressoNovo(base);
  if (!p) return n;
  const r = { ...n, ...p, stats: { ...n.stats, ...(p.stats || {}) }, inventario: { ...n.inventario, ...(p.inventario || {}) } };
  r.estrelas = { ...(p.estrelas || {}) }; r.falhas = { ...(p.falhas || {}) }; r.diario = { ...(p.diario || n.diario) };
  r.conquistas = [...(p.conquistas || [])]; r.bonusAplicados = [...(p.bonusAplicados || [])];
  r.itens = [...new Set([...n.itens, ...(p.itens || [])])];
  r.avatarCfg = { ...n.avatarCfg, ...(p.avatarCfg || {}) };
  if (!p.avatarCfg && typeof p.avatar === 'string' && AVATARES.includes(p.avatar)) r.avatarCfg.base = p.avatar;
  return r;
}
function linhaRanking(p, uni) {
  return { nome: B.modo === 'artefato' ? '' : nomeJogador, unidade: uni || '', avatar: p.avatarCfg, titulo: tituloExibido(p), pontos: p.pontos,
    nivel: nivelDe(p.pontos), conquistas: p.conquistas.length, estrelas: totalEstrelas(p), atualizado: Date.now() };
}
const totalEstrelas = (p = prog) => Object.values(p.estrelas).reduce((a, b) => a + b, 0);
const reservado = () => resgates.itens.filter((i) => !['recusado', 'cancelado'].includes(i.status)).reduce((a, i) => a + (Number(i.custo) || 0), 0);
const saldo = () => Math.max(0, prog.pontos - (prog.gastos || 0) - reservado());

let salvarTimer = null;
function salvar(imediato = false) {
  if (!prog) return;
  prog.nivel = nivelDe(prog.pontos);
  clearTimeout(salvarTimer);
  const f = () => B.salvar(prog, unidade);
  if (imediato) return f();
  salvarTimer = setTimeout(f, 600);
}
function eventoAtivo() { const e = config.evento || {}; return e.ativo && Number(e.fator) > 1 && (!e.ate || hoje() <= e.ate) ? Number(e.fator) : 1; }

// ------------------------------------------------------------ som
let audioCtx = null;
function som(tipo) {
  if (!prog || !prog.som) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const notas = { acerto: [660, 880], erro: [220, 165], combo: [660, 880, 1100], nivel: [523, 659, 784, 1046], clique: [520], fim: [523, 784, 1046], conquista: [784, 988, 1318], moeda: [988, 1318] }[tipo] || [440];
    notas.forEach((f, i) => {
      const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
      o.type = tipo === 'erro' ? 'sawtooth' : 'triangle'; o.frequency.value = f;
      const t = audioCtx.currentTime + i * 0.09;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + 0.25);
    });
  } catch { /* sem áudio */ }
}

// ------------------------------------------------------------ Gelisete (ilustração original)
function geliseteSVG() {
  return `<svg viewBox="0 0 200 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Gelisete, sua mentora">
  <defs>
    <linearGradient id="gBlazer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D2643A"/><stop offset="1" stop-color="#A3401E"/></linearGradient>
    <linearGradient id="gChapeu" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0A63B5"/><stop offset="1" stop-color="#00305C"/></linearGradient>
  </defs>
  <ellipse cx="100" cy="226" rx="62" ry="5" fill="#00305C" opacity=".18"/>
  <path d="M36 228 C38 176 62 150 100 146 C138 150 162 176 164 228 Z" fill="url(#gBlazer)"/>
  <path d="M84 150 L100 196 L116 150 Z" fill="#F3E6D8"/>
  <path d="M84 150 L100 196 L89 202 L70 160 Z" fill="#B24A25"/><path d="M116 150 L100 196 L111 202 L130 160 Z" fill="#B24A25"/>
  <path d="M90 126 h20 v24 q-10 8 -20 0 z" fill="#E5B28F"/>
  <path d="M60 92 C58 54 80 40 100 40 C122 40 144 54 140 96 C140 118 136 132 130 140 L70 140 C64 132 60 116 60 92 Z" fill="#3B2A22"/>
  <ellipse cx="100" cy="96" rx="30" ry="36" fill="#F1C7A5"/>
  <path d="M67 94 C66 64 84 54 103 55 C120 56 134 66 135 92 C126 77 113 70 98 70 C86 73 75 82 67 94 Z" fill="#3B2A22"/>
  <path d="M68 86 C63 108 65 128 71 141 L79 141 C73 124 71 104 73 88 Z" fill="#3B2A22"/>
  <path d="M132 86 C137 108 135 128 129 141 L121 141 C127 124 129 104 127 88 Z" fill="#3B2A22"/>
  <circle cx="83" cy="111" r="5" fill="#F08F86" opacity=".35"/><circle cx="117" cy="111" r="5" fill="#F08F86" opacity=".35"/>
  <ellipse class="g-olho" cx="87" cy="97" rx="3" ry="3.6" fill="#2B2B33"/><ellipse class="g-olho" cx="113" cy="97" rx="3" ry="3.6" fill="#2B2B33"/>
  <path d="M79 86 Q87 82 95 86 M105 86 Q113 82 121 86" stroke="#3B2A22" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  <rect x="75" y="88" width="22" height="17" rx="4" fill="rgba(255,255,255,.18)" stroke="#16161A" stroke-width="3"/>
  <rect x="103" y="88" width="22" height="17" rx="4" fill="rgba(255,255,255,.18)" stroke="#16161A" stroke-width="3"/>
  <path d="M97 95 h6 M75 94 l-6 -2 M125 94 l6 -2" stroke="#16161A" stroke-width="3" stroke-linecap="round"/>
  <path d="M100 101 q-3 9 1 11" stroke="#CF987A" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path class="boca-feliz" d="M90 118 Q100 126 110 118" stroke="#B5524A" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path class="boca-triste" d="M91 122 Q100 115 109 122" stroke="#B5524A" stroke-width="3" fill="none" stroke-linecap="round"/>
  <circle cx="69" cy="113" r="3.4" fill="#1F6FD1"/><path d="M69 116 l-3 7 h6 z" fill="#1F6FD1"/>
  <ellipse cx="100" cy="60" rx="52" ry="10" fill="#00305C"/>
  <path d="M63 58 C80 52 92 18 124 4 C117 22 128 40 139 58 Z" fill="url(#gChapeu)"/>
  <path d="M66 53 Q101 43 136 53 L138 60 Q101 49 64 60 Z" fill="#F7941D"/>
  <path d="M110 22 l2.6 5.6 6 .6 -4.5 4 1.3 6 -5.4 -3.1 -5.4 3.1 1.3 -6 -4.5 -4 6 -.6 z" fill="#F7941D"/>
  <circle cx="96" cy="36" r="1.6" fill="#fff"/><circle cx="122" cy="46" r="1.3" fill="#fff"/>
  <path d="M149 196 L178 140" stroke="#5A3A22" stroke-width="5" stroke-linecap="round"/>
  <path class="g-varinha" d="M180 124 l3.4 7.2 7.8 .8 -5.8 5.2 1.7 7.7 -7.1 -4 -7.1 4 1.7 -7.7 -5.8 -5.2 7.8 -.8 z" fill="#F7941D"/>
  <ellipse cx="150" cy="194" rx="10" ry="9" fill="#F1C7A5"/>
</svg>`;
}
let falaTimer = null;
function falar(texto, humor = null, duracao = 8000) {
  if ($('#mentor').hidden) return;
  $('#mentor-fala').textContent = texto;
  const b = $('#mentor-balao'); b.classList.remove('oculto');
  const fig = $('#mentor-figura'); fig.classList.remove('g-feliz', 'g-triste'); if (humor) fig.classList.add('g-' + humor);
  clearTimeout(falaTimer);
  if (duracao) falaTimer = setTimeout(() => { b.classList.add('oculto'); fig.classList.remove('g-feliz', 'g-triste'); }, duracao);
}

// ------------------------------------------------------------ UI genérica
function mostrarTela(id) {
  $$('.tela').forEach((t) => t.classList.toggle('ativa', t.id === 'tela-' + id));
  $$('#abas button').forEach((b) => b.classList.toggle('ativo', b.dataset.ir === id));
  $('#barra').hidden = id === 'login' || id === 'quiz';
  $('#mentor').hidden = id === 'login';
  window.scrollTo(0, 0);
  const r = { mapa: renderMapa, loja: renderLoja, premios: renderPremios, conquistas: renderConquistas, ranking: renderRanking, regras: renderRegras, admin: renderAdmin }[id];
  if (r) r();
}
function toast(txt) { const box = $('#toasts'); while (box.children.length >= 4) box.firstChild.remove(); const t = document.createElement('div'); t.className = 'toast'; t.textContent = txt; $('#toasts').appendChild(t); setTimeout(() => t.remove(), 3500); }
function modal(html) { const c = $('#modal-caixa'); c.onclick = null; c.innerHTML = html; $('#modal').hidden = false; return c; }
function fecharModal() { $('#modal').hidden = true; $('#modal-caixa').onclick = null; }
function confirmar(titulo, texto, ok = 'Confirmar') {
  return new Promise((res) => {
    const c = modal(`<h2>${esc(titulo)}</h2><p>${esc(texto)}</p><div class="modal-botoes"><button class="btn btn-sec" data-r="0">Cancelar</button><button class="btn btn-pri" data-r="1">${esc(ok)}</button></div>`);
    c.onclick = (e) => { const r = e.target.closest('[data-r]'); if (!r) return; fecharModal(); res(r.dataset.r === '1'); };
  });
}
function pontosVoando(txt, el) {
  const r = el.getBoundingClientRect(); const d = document.createElement('div');
  d.className = 'pontos-voando'; d.textContent = txt; d.style.left = (r.left + r.width / 2 - 30) + 'px'; d.style.top = r.top + 'px';
  document.body.appendChild(d); setTimeout(() => d.remove(), 1000);
}
function confete(qtd = 120) {
  const cv = $('#confete'); const ctx = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const cores = ['#004A8D', '#F7941D', '#0072BC', '#FFD36B', '#1E9E62'];
  const ps = Array.from({ length: qtd }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * .5, vx: (Math.random() - .5) * 4, vy: 2 + Math.random() * 4, r: 3 + Math.random() * 5, c: sortear(cores), a: Math.random() * 6 }));
  let q = 0;
  (function anim() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    ps.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy += .05; p.a += .1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore(); });
    if (++q < 200) requestAnimationFrame(anim); else ctx.clearRect(0, 0, cv.width, cv.height);
  })();
}

// ------------------------------------------------------------ progressão
const estrelaFase = (rid, f) => prog.estrelas[`${rid}-${f}`] || 0;
const reinoLiberado = (i) => i === 0 || estrelaFase(REINOS[i - 1].id, 1) > 0;
const faseLiberada = (i, f) => reinoLiberado(i) && (f === 1 || estrelaFase(REINOS[i].id, f - 1) > 0);
const chefeLiberado = () => REINOS.every((r) => estrelaFase(r.id, 3) > 0);

function registrarDia() {
  const d = hoje(); if (prog.ultimoDia === d) return;
  prog.ofensiva = prog.ultimoDia === ontem() ? prog.ofensiva + 1 : 1;
  prog.melhorOfensiva = Math.max(prog.melhorOfensiva, prog.ofensiva); prog.ultimoDia = d;
  if (prog.ofensiva > 1) toast(`Ofensiva de ${prog.ofensiva} dias seguidos!`);
}
function ganharPontos(qtd) {
  const antes = nivelDe(prog.pontos); prog.pontos = Math.max(0, prog.pontos + qtd); const depois = nivelDe(prog.pontos);
  if (depois > antes) setTimeout(() => { som('nivel'); confete(160); toast(`Nível ${depois}: ${tituloDe(depois)}`); falar(`Parabéns! Você chegou ao nível ${depois}: ${tituloDe(depois)}.`, 'feliz'); }, 300);
}
function verificarConquistas() {
  const novas = CONQUISTAS.filter((c) => !prog.conquistas.includes(c.id) && c.ok(prog));
  novas.forEach((c, i) => { prog.conquistas.push(c.id); setTimeout(() => { som('conquista'); toast(`Conquista: ${c.ic} ${c.nome}`); }, 600 * i); });
  if (novas.length) salvar();
  return novas;
}
async function aplicarBonus() {
  let lista = []; try { lista = await B.meusBonus(); } catch { return; }
  let mudou = false;
  for (const b of lista || []) {
    if (!b || !b.id || prog.bonusAplicados.includes(b.id)) continue;
    prog.bonusAplicados.push(b.id); ganharPontos(Number(b.pts) || 0); mudou = true;
    toast(`${b.pts > 0 ? 'Bonificação recebida' : 'Ajuste de pontos'}: ${b.pts > 0 ? '+' : ''}${fmt(b.pts)} (${b.motivo || 'administração'})`);
  }
  if (mudou) { salvar(); if ($('#tela-mapa').classList.contains('ativa')) renderPainel(); }
}

// ------------------------------------------------------------ JORNADA
function renderPainel() {
  if (!prog) return;
  const n = nivelDe(prog.pontos);
  $('#pj-avatar').innerHTML = avatarHTML(prog.avatarCfg, 92);
  $('#pj-nome').textContent = nomeJogador;
  $('#pj-titulo').textContent = `Nível ${n} · ${tituloExibido(prog)}${unidade ? ' · ' + unidade : ''}`;
  const ini = xpNivel(n), fim = xpNivel(n + 1);
  $('#xp-preench').style.width = ((prog.pontos - ini) / (fim - ini) * 100) + '%';
  $('#xp-texto').textContent = `${fmt(prog.pontos - ini)} de ${fmt(fim - ini)} pontos para o nível ${n + 1}`;
  $('#st-xp').textContent = fmt(prog.pontos);
  $('#st-cristais').textContent = fmt(saldo());
  $('#st-ofensiva').textContent = (prog.ultimoDia === hoje() || prog.ultimoDia === ontem() ? prog.ofensiva : 0) + 'd';
  $('#st-estrelas').textContent = `${totalEstrelas()}/${REINOS.length * 9}`;
  $('#st-posicao').textContent = prog.posicao ? prog.posicao + 'º' : '–';
  $('#btn-som').classList.toggle('mudo', !prog.som);
}
function renderMapa() {
  renderPainel();
  const fator = eventoAtivo();
  const mural = [config.aviso ? `<b>Aviso:</b> ${esc(config.aviso)}` : '', fator > 1 ? `<b>${esc(config.evento.nome || 'Evento')}:</b> pontos multiplicados por ${fator}${config.evento.ate ? ' até ' + esc(dataBR(config.evento.ate)) : ''}!` : ''].filter(Boolean);
  $('#aviso-mural').hidden = !mural.length; $('#aviso-mural').innerHTML = mural.join('<br>');
  const feito = prog.diario.data === hoje();
  $('#btn-diario').disabled = feito;
  $('#diario-status').textContent = feito ? `Concluído hoje (+${fmt(prog.diario.pontos || 0)}). Volte amanhã!` : '7 questões · pontos em dobro';
  $('#relampago-status').textContent = `Recorde: ${prog.relampagoRecorde} acertos`;
  const ch = chefeLiberado();
  $('#btn-chefe').disabled = !ch;
  $('#chefe-status').textContent = prog.stats.chefeVencido ? `Aprovado(a) ${prog.stats.chefeVencido}x · tente de novo!` : ch ? 'Liberada! 15 questões difíceis' : `Conclua todos os reinos (${REINOS.filter((r) => estrelaFase(r.id, 3)).length}/${REINOS.length})`;

  $('#campus').innerHTML = `<div class="campus-plano">${REINOS.map((r, i) => {
    const lib = reinoLiberado(i); const fases = [1, 2, 3].filter((f) => estrelaFase(r.id, f) > 0).length;
    const est = [1, 2, 3].reduce((a, f) => a + estrelaFase(r.id, f), 0);
    return `<button class="predio ${lib ? '' : 'bloq'}" data-alvo="${i}" style="--cor:${r.cor};--h:calc(var(--s) * ${(0.35 + fases * 0.32).toFixed(2)})" aria-label="${esc(r.nome)}: ${lib ? `${est} de 9 estrelas` : 'bloqueado'}">
      <i class="p-sombra"></i><i class="p-f3"></i><i class="p-f4"></i><i class="p-f1"></i><i class="p-f2"></i><i class="p-topo"></i>
      <span class="p-rot"><span>${lib ? r.icone : '🔒'}<small>${est}★</small></span></span></button>`;
  }).join('')}</div>`;

  let proxima = false;
  $('#reinos').innerHTML = REINOS.map((r, i) => {
    const lib = reinoLiberado(i); const est = [1, 2, 3].reduce((a, f) => a + estrelaFase(r.id, f), 0);
    const fases = [1, 2, 3].map((f) => {
      const e = estrelaFase(r.id, f); const ok = faseLiberada(i, f); let cl = '';
      if (ok && !e && !proxima) { cl = 'proxima'; proxima = true; }
      return `<button class="fase ${cl}" data-reino="${i}" data-fase="${f}" ${ok ? '' : 'disabled'}><b>${ok ? '' : '🔒 '}Fase ${f}</b><small>${['', 'Básico', 'Intermediário', 'Avançado'][f]}</small><div class="estr">${'★'.repeat(e)}${'☆'.repeat(3 - e)}</div></button>`;
    }).join('');
    return `<article class="reino ${lib ? '' : 'bloqueado'}" id="reino-${i}" style="--cor:${r.cor}">
      <div class="reino-cab"><div class="reino-icone">${r.icone}</div><div style="flex:1"><div class="reino-nome">${esc(r.nome)}</div>
      <div class="reino-mod">${esc(r.modalidade)} · ${est}/9 estrelas</div><div class="reino-prog"><i style="width:${est / 9 * 100}%"></i></div></div></div>
      <div class="fases">${fases}</div></article>`;
  }).join('');
  ligarInclinacao();
}
function ligarInclinacao() {
  if (!matchMedia('(hover: hover)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  $$('.reino').forEach((el) => {
    el.onpointermove = (e) => { const r = el.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; el.style.setProperty('--ry', (x * 10) + 'deg'); el.style.setProperty('--rx', (-y * 10) + 'deg'); };
    el.onpointerleave = () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); };
  });
}

// ------------------------------------------------------------ LOJA
function renderLoja() {
  $('#loja-saldo').textContent = fmt(saldo());
  $('#loja-preview').innerHTML = avatarHTML(prog.avatarCfg, 150);
  $('#loja-preview-titulo').textContent = `${nomeJogador} · ${tituloExibido(prog)}`;
  const grupos = LOJA.map((g) => `<section class="loja-grupo"><h3>${esc(g.titulo)}</h3><p>${esc(g.desc)}</p><div class="loja-grade">${g.itens.map((it) => {
    const tem = prog.itens.includes(it.id); const eq = prog.avatarCfg[g.grupo] === it.id;
    let amostra;
    if (g.grupo === 'moldura') amostra = `<span class="amostra-moldura" style="border-color:${it.cor};${it.cor2 ? `outline:3px solid ${it.cor2}` : ''}"></span>`;
    else if (g.grupo === 'aura') amostra = it.cor === 'transparent' ? '—' : `<span class="amostra-aura" style="background:${it.cor}"></span>`;
    else if (g.grupo === 'pedestal') amostra = `<span class="amostra-moldura" style="transform:rotateX(60deg);border-color:${it.cor2};background:${it.cor}"></span>`;
    else if (g.grupo === 'titulo') amostra = '🏷️';
    else amostra = it.ic || '—';
    const btn = eq ? '<button class="btn btn-sec btn-peq" disabled>Em uso</button>'
      : tem ? `<button class="btn btn-azul btn-peq" data-equipar="${it.id}">Usar</button>`
      : `<button class="btn btn-pri btn-peq" data-comprar="${it.id}" ${saldo() < it.preco ? 'disabled' : ''}>Comprar</button>`;
    return `<div class="item ${eq ? 'equipado' : ''}"><div class="amostra">${amostra}</div><b>${esc(it.nome)}</b><span class="preco">${it.preco ? fmt(it.preco) + ' cristais' : 'Grátis'}</span>${btn}</div>`;
  }).join('')}</div></section>`).join('');
  const base = `<section class="loja-grupo"><h3>Personagem</h3><p>Troque a figura do seu avatar quando quiser, sem custo.</p><div class="loja-grade">${AVATARES.map((a) => `<div class="item ${prog.avatarCfg.base === a ? 'equipado' : ''}"><div class="amostra">${a}</div><button class="btn btn-sec btn-peq" data-base="${a}" ${prog.avatarCfg.base === a ? 'disabled' : ''}>${prog.avatarCfg.base === a ? 'Em uso' : 'Usar'}</button></div>`).join('')}</div></section>`;
  const reforcos = `<section class="loja-grupo"><h3>Reforços</h3><p>Itens de uso único durante os desafios. Máximo de ${MAX_REFORCO} de cada.</p><div class="loja-grade">${REFORCOS.map((r) => `<div class="item"><div class="amostra">${r.ic}</div><b>${esc(r.nome)}</b><small>${esc(r.desc)}</small><span class="preco">${fmt(r.preco)} cristais</span><small>Você tem: ${prog.inventario[r.id]}</small><button class="btn btn-pri btn-peq" data-reforco="${r.id}" ${saldo() < r.preco || prog.inventario[r.id] >= MAX_REFORCO ? 'disabled' : ''}>Comprar</button></div>`).join('')}</div></section>`;
  $('#loja-itens').innerHTML = base + grupos + reforcos;
}
function comprarItem(id) {
  const it = ITENS[id]; if (!it || prog.itens.includes(id) || saldo() < it.preco) return;
  prog.gastos += it.preco; prog.itens.push(id); prog.avatarCfg[it.grupo] = id;
  som('moeda'); toast(`Você comprou: ${it.nome}`); falar('Ficou ótimo! Seu avatar está cada vez mais imponente.', 'feliz', 5000);
  verificarConquistas(); salvar(); renderLoja();
}
function comprarReforco(id) {
  const r = REFORCOS.find((x) => x.id === id); if (!r || saldo() < r.preco || prog.inventario[id] >= MAX_REFORCO) return;
  prog.gastos += r.preco; prog.inventario[id]++; som('moeda'); toast(`Reforço adquirido: ${r.nome}`); salvar(); renderLoja();
}

// ------------------------------------------------------------ PRÊMIOS
async function carregarPremiosEResgates() {
  try { premios = (await B.premios()) || []; } catch { premios = []; }
  try { resgates = (await B.meusResgates()) || { itens: [] }; } catch { /* mantém */ }
}
const STATUS = { pendente: 'Em análise', aprovado: 'Aprovado', entregue: 'Entregue', recusado: 'Recusado', cancelado: 'Cancelado' };
async function renderPremios() {
  $('#lista-premios').innerHTML = '<div class="vazio">Carregando prêmios…</div>';
  await carregarPremiosEResgates();
  $('#premios-saldo').textContent = fmt(saldo());
  const ativos = premios.filter((p) => p.ativo);
  const nivel = nivelDe(prog.pontos);
  $('#lista-premios').innerHTML = ativos.length ? ativos.map((p) => {
    const usados = resgates.itens.filter((i) => i.premioId === p.id && !['recusado', 'cancelado'].includes(i.status)).length;
    let motivo = '';
    if ((p.estoque || 0) <= 0) motivo = 'Sem estoque';
    else if (nivel < (p.nivelMin || 1)) motivo = `Requer nível ${p.nivelMin}`;
    else if (usados >= (p.limite || 1)) motivo = 'Limite atingido';
    else if (saldo() < p.custo) motivo = `Faltam ${fmt(p.custo - saldo())} cristais`;
    return `<article class="premio"><div class="premio-capa"><div class="caixa3d"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>
      <div class="premio-corpo"><h3>${esc(p.nome)}</h3><p>${esc(p.descricao)}</p>
      <div class="premio-meta"><span>Nível mínimo ${esc(p.nivelMin || 1)}</span><span>Estoque ${esc(p.estoque ?? 0)}</span><span>Limite ${esc(p.limite || 1)} por pessoa</span></div></div>
      <div class="premio-rodape"><span class="preco">${fmt(p.custo)} cristais</span>${motivo ? `<small>${esc(motivo)}</small>` : `<button class="btn btn-pri btn-peq" data-resgatar="${esc(p.id)}">Resgatar</button>`}</div></article>`;
  }).join('') : '<div class="vazio">Nenhum prêmio disponível no momento. A administração do jogo publicará os prêmios aqui.</div>';
  const itens = [...resgates.itens].reverse();
  $('#meus-resgates').innerHTML = itens.length ? `<table><thead><tr><th>Prêmio</th><th class="num">Custo</th><th>Data</th><th>Situação</th><th>Observação</th><th></th></tr></thead><tbody>${itens.map((i) => `<tr>
    <td>${esc(i.nome)}</td><td class="num">${fmt(i.custo)}</td><td>${esc(dataDe(i.criado))}</td>
    <td><span class="status st-${esc(i.status)}">${esc(STATUS[i.status] || i.status)}</span></td><td>${esc(i.obs || '')}</td>
    <td>${i.status === 'pendente' ? `<button class="btn btn-sec btn-peq" data-cancelar="${esc(i.id)}">Cancelar</button>` : ''}</td></tr>`).join('')}</tbody></table>`
    : '<div class="vazio">Você ainda não solicitou resgates.</div>';
}
async function resgatar(pid) {
  const p = premios.find((x) => x.id === pid); if (!p) return;
  if (!(await confirmar('Solicitar resgate', `Resgatar "${p.nome}" por ${fmt(p.custo)} cristais? Os cristais ficam reservados até a análise do administrador e voltam para você se o pedido for recusado.`, 'Solicitar'))) return;
  const novo = { id: novoId(), premioId: p.id, nome: p.nome, custo: p.custo, status: 'pendente', criado: Date.now(), atualizado: Date.now(), obs: '', unidade };
  const doc = { itens: [...resgates.itens, novo] };
  try {
    await B.salvarMeusResgates(doc); resgates = doc; prog.stats.resgates++; verificarConquistas(); salvar();
    som('moeda'); confete(80); toast('Pedido de resgate enviado!'); falar('Pedido enviado! A administração vai analisar e você acompanha a situação aqui.', 'feliz');
  } catch (e) { toast(e.message || 'Não foi possível solicitar agora.'); }
  renderPremios();
}
async function cancelarResgate(id) {
  const doc = { itens: resgates.itens.map((i) => (i.id === id && i.status === 'pendente' ? { ...i, status: 'cancelado', atualizado: Date.now() } : i)) };
  try { await B.salvarMeusResgates(doc); resgates = doc; toast('Pedido cancelado. Os cristais voltaram para você.'); } catch (e) { toast(e.message); }
  renderPremios();
}

// ------------------------------------------------------------ CONQUISTAS
function renderConquistas() {
  $('#conq-contagem').textContent = `${prog.conquistas.length} de ${CONQUISTAS.length} conquistas desbloqueadas. Passe o mouse ou toque em uma medalha para ver como obtê-la.`;
  $('#lista-conquistas').innerHTML = CONQUISTAS.map((c) => {
    const tem = prog.conquistas.includes(c.id);
    return `<button class="medalha ${tem ? '' : 'travada'}"><div class="moeda">
      <div class="face"><div class="disco-medalha"><span>${c.ic}</span></div><b>${esc(c.nome)}</b><small>${tem ? 'Desbloqueada' : 'Bloqueada'}</small></div>
      <div class="face face-v"><b>${esc(c.nome)}</b><small>${esc(c.desc)}</small></div></div></button>`;
  }).join('');
}

// ------------------------------------------------------------ RANKING
let filtroRanking = 'geral';
async function listaRanking() {
  const lista = (await B.ranking()).filter((j) => !moderados.has(j.id)).map((j) => ({ ...j, pontos: Number(j.pontos) || 0 })).sort((a, b) => b.pontos - a.pontos);
  const semNome = lista.filter((j) => !j.nome).map((j) => j.id);
  const nomes = semNome.length ? await B.nomes(semNome) : {};
  lista.forEach((j) => { j.nome = j.nome || nomes[j.id] || (j.id === B.id ? nomeJogador : 'Participante'); });
  const i = lista.findIndex((j) => j.id === B.id);
  if (i >= 0) { prog.posicao = i + 1; if (!prog.melhorPosicao || prog.posicao < prog.melhorPosicao) prog.melhorPosicao = prog.posicao; }
  return lista;
}
async function renderRanking() {
  const aviso = $('#ranking-aviso');
  aviso.textContent = 'Carregando…';
  let lista = [];
  try { lista = await listaRanking(); verificarConquistas(); }
  catch { aviso.textContent = 'Não foi possível carregar o ranking agora.'; return; }
  aviso.textContent = B.modo === 'local' ? 'Modo de demonstração: o ranking mostra apenas quem jogou neste navegador.' : `Classificação por pontos de experiência de ${lista.length} participante(s). Gastar cristais não altera a posição.`;
  const t = config.temporada || {};
  $('#temporada').hidden = !(t.nome || t.premiacao);
  $('#temporada').innerHTML = `<b>${esc(t.nome || 'Temporada')}</b>${t.fim ? ` · encerra em ${esc(dataBR(t.fim))}` : ''}${t.premiacao ? `<br>${esc(t.premiacao)}` : ''}`;
  if (filtroRanking === 'unidades') {
    const grupos = {};
    lista.forEach((j) => { const u = (j.unidade || 'Sem unidade').trim(); grupos[u] = grupos[u] || { u, pts: 0, n: 0 }; grupos[u].pts += j.pontos; grupos[u].n++; });
    const gs = Object.values(grupos).sort((a, b) => b.pts - a.pts); const max = Math.max(1, ...gs.map((g) => g.pts));
    $('#podio').innerHTML = '';
    $('#lista-ranking').innerHTML = `<li style="display:block"><div class="barras">${gs.map((g) => `<div class="barra-linha"><span>${esc(g.u)} <small>(${g.n})</small></span><span class="trilho"><i style="width:${g.pts / max * 100}%"></i></span><b>${fmt(g.pts)}</b></div>`).join('')}</div></li>`;
    return;
  }
  if (filtroRanking === 'unidade') lista = lista.filter((j) => chave(j.unidade) === chave(unidade));
  const top = lista.slice(0, 3);
  $('#podio').innerHTML = [1, 0, 2].filter((i) => top[i]).map((i) => `<div class="podio-lugar p${i + 1}">${avatarHTML(top[i].avatar, 64)}<b>${esc(top[i].nome)}</b><small>${esc(top[i].unidade || '')}</small><small>${fmt(top[i].pontos)} pts</small><div class="podio-bloco">${i + 1}</div></div>`).join('');
  $('#lista-ranking').innerHTML = lista.length ? lista.map((j, i) => `<li class="${j.id === B.id ? 'eu' : ''}"><span class="pos">${i + 1}º</span>${avatarHTML(j.avatar, 40)}
    <div><b>${esc(j.nome)}</b><small>${esc(j.unidade || 'Sem unidade')} · Nível ${esc(j.nivel || 1)}${j.titulo ? ' · ' + esc(j.titulo) : ''} · ${esc(j.conquistas || 0)} conquistas</small></div>
    <span class="pts">${fmt(j.pontos)}</span></li>`).join('') : '<li>Nenhum participante ainda.</li>';
  renderPainel();
}

// ------------------------------------------------------------ REGRAS
function renderRegras() {
  const fator = eventoAtivo();
  $('#regras').innerHTML = `
  <article class="regra"><h3>1. Dois tipos de pontuação</h3><ul>
    <li><b>Pontos de experiência</b>: tudo o que você ganhou. Definem seu <b>nível</b> e sua <b>posição no ranking</b>, e nunca diminuem quando você gasta.</li>
    <li><b>Cristais</b>: saldo para gastar. Cristais = pontos ganhos − compras na loja − prêmios resgatados ou em análise.</li>
    <li>Cada nível exige ${fmt(XP_BASE)} pontos a mais que o anterior. Seu saldo atual: <b>${fmt(saldo())}</b> cristais.</li></ul></article>
  <article class="regra lar"><h3>2. Como ganhar pontos</h3><table><tbody>
    <tr><td>Acerto (fase 1 / 2 / 3)</td><td class="num">${PONTOS.base[1]} / ${PONTOS.base[2]} / ${PONTOS.base[3]}</td></tr>
    <tr><td>Bônus de rapidez</td><td class="num">até +${PONTOS.rapidez}</td></tr>
    <tr><td>Combo de acertos seguidos</td><td class="num">até ×${1 + PONTOS.comboMax * PONTOS.comboPasso}</td></tr>
    <tr><td>Cada estrela nova conquistada</td><td class="num">+${PONTOS.estrela}</td></tr>
    <tr><td>Desafio diário</td><td class="num">×${PONTOS.diario} e +${PONTOS.diarioBonus}</td></tr>
    <tr><td>Duelo relâmpago (por acerto)</td><td class="num">${PONTOS.relampago} × combo</td></tr>
    <tr><td>Novo recorde no duelo</td><td class="num">+${PONTOS.recordeRelampago}</td></tr>
    <tr><td>Prova final da Gelisete</td><td class="num">×${PONTOS.chefe} e +${fmt(PONTOS.chefeBonus)}</td></tr>
    <tr><td>Evento da administração</td><td class="num">${fator > 1 ? `×${fator} (ativo)` : 'quando houver'}</td></tr></tbody></table></article>
  <article class="regra"><h3>3. Reduções</h3><ul>
    <li>Usar a dica da Gelisete: a questão vale ${PONTOS.dica * 100}% dos pontos.</li>
    <li>Repetir uma fase já concluída: as respostas valem ${PONTOS.repeticao * 100}% (estrelas novas valem integralmente).</li>
    <li>Erro ou tempo esgotado: zera o combo e consome uma vida.</li></ul></article>
  <article class="regra lar"><h3>4. Como usar os cristais</h3><ol>
    <li><b>Melhorias de avatar</b> (loja): molduras, acessórios, auras, pedestais e títulos. São permanentes e podem ser trocados a qualquer momento.</li>
    <li><b>Reforços</b>: dica extra, vida extra e escudo de combo, até ${MAX_REFORCO} de cada.</li>
    <li><b>Prêmios da administração</b>: cada prêmio tem custo, estoque, nível mínimo e limite por pessoa, definidos pelo administrador.</li></ol></article>
  <article class="regra"><h3>5. Resgate de prêmios</h3><ol>
    <li>Ao solicitar, os cristais ficam <b>reservados</b> e o pedido fica "Em análise".</li>
    <li>O administrador aprova (o estoque é baixado), marca como entregue ou recusa.</li>
    <li>Pedido recusado, ou cancelado por você: os cristais <b>voltam</b> ao seu saldo.</li>
    <li>Você pode cancelar um pedido enquanto ele estiver em análise.</li></ol></article>
  <article class="regra lar"><h3>6. Integridade e temporadas</h3><ul>
    <li>A administração pode conceder <b>bonificações</b> (por exemplo, por participar de uma capacitação presencial), sempre com o motivo registrado e visível para você.</li>
    <li>Em caso de uso indevido, a administração pode retirar um participante do ranking.</li>
    <li>A premiação de cada temporada é definida pela administração e aparece na página do ranking.</li></ul></article>`;
}

// ------------------------------------------------------------ ADMIN
let abaAdmin = 'painel';
async function renderAdmin() {
  if (!B.admin) { mostrarTela('mapa'); return; }
  $$('#admin-abas .chip').forEach((c) => c.classList.toggle('ativo', c.dataset.adm === abaAdmin));
  const box = $('#admin-conteudo');
  box.onclick = null;
  box.innerHTML = '<div class="vazio">Carregando…</div>';
  try {
    if (abaAdmin === 'painel') await admPainel(box);
    if (abaAdmin === 'resgates') await admResgates(box);
    if (abaAdmin === 'premios') await admPremios(box);
    if (abaAdmin === 'jogadores') await admJogadores(box);
    if (abaAdmin === 'config') admConfig(box);
  } catch (e) { box.innerHTML = `<div class="vazio">Não foi possível carregar: ${esc(e.message)}</div>`; }
}
async function jogadoresComNome() {
  const js = await B.jogadoresAdmin();
  const sem = js.filter((j) => !j.nome).map((j) => j.id); const nomes = sem.length ? await B.nomes(sem) : {};
  js.forEach((j) => { j.nome = j.nome || nomes[j.id] || (j.id === B.id ? nomeJogador : 'Participante'); j.pontos = Number(j.pontos) || 0; });
  return js.sort((a, b) => b.pontos - a.pontos);
}
function marcarPendentes(n) { $('#adm-pend').hidden = !n; $('#adm-pend').textContent = n; }
async function admPainel(box) {
  const [js, rs, ps] = await Promise.all([jogadoresComNome(), B.todosResgates().catch(() => []), B.premios().catch(() => [])]);
  const pend = rs.flatMap((r) => r.itens).filter((i) => i.status === 'pendente').length;
  const total = js.reduce((a, j) => a + j.pontos, 0); const semana = Date.now() - 7 * 86400000;
  const ativos = js.filter((j) => (typeof j.atualizado === 'number' ? j.atualizado : Date.parse(j.atualizado || 0)) > semana).length;
  const porU = {}; js.forEach((j) => { const u = j.unidade || 'Sem unidade'; porU[u] = (porU[u] || 0) + 1; });
  const us = Object.entries(porU).sort((a, b) => b[1] - a[1]).slice(0, 10); const max = Math.max(1, ...us.map((u) => u[1]));
  marcarPendentes(pend);
  box.innerHTML = `<div class="kpis">
    <div class="kpi"><small>Participantes</small><b>${fmt(js.length)}</b></div>
    <div class="kpi"><small>Ativos nos últimos 7 dias</small><b>${fmt(ativos)}</b></div>
    <div class="kpi"><small>Pontos distribuídos</small><b>${fmt(total)}</b></div>
    <div class="kpi"><small>Média por participante</small><b>${fmt(js.length ? total / js.length : 0)}</b></div>
    <div class="kpi"><small>Resgates em análise</small><b>${fmt(pend)}</b></div>
    <div class="kpi"><small>Prêmios visíveis</small><b>${fmt(ps.filter((p) => p.ativo).length)}</b></div></div>
    <div class="bloco"><h3>Participantes por unidade</h3><div class="barras">${us.length ? us.map(([u, n]) => `<div class="barra-linha"><span>${esc(u)}</span><span class="trilho"><i style="width:${n / max * 100}%"></i></span><b>${n}</b></div>`).join('') : '<p class="nota">Ainda sem participantes.</p>'}</div></div>
    <div class="bloco"><h3>Exportar</h3><p class="nota">Copia o ranking em CSV (separado por ponto e vírgula), pronto para colar no Excel.</p><button class="btn btn-azul" id="adm-csv">Copiar ranking em CSV</button></div>`;
  $('#adm-csv').onclick = async () => {
    const linhas = [['Posição', 'Nome', 'Unidade', 'Pontos', 'Nível', 'Conquistas', 'Estrelas'], ...js.filter((j) => !j.removido).map((j, i) => [i + 1, j.nome, j.unidade || '', j.pontos, j.nivel || 1, j.conquistas || 0, j.estrelas || 0])];
    const csv = linhas.map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
    try { await navigator.clipboard.writeText(csv); toast('Ranking copiado! Cole no Excel.'); }
    catch { const c = modal(`<h2>Copie o CSV</h2><textarea readonly style="min-height:240px">${esc(csv)}</textarea><div class="modal-botoes"><button class="btn btn-pri" data-fechar>Fechar</button></div>`); c.onclick = (e) => { if (e.target.closest('[data-fechar]')) fecharModal(); }; }
  };
}
async function admResgates(box) {
  const [rs, js] = await Promise.all([B.todosResgates(), jogadoresComNome().catch(() => [])]);
  const porId = Object.fromEntries(js.map((j) => [j.id, j]));
  const faltam = rs.map((r) => r.uid).filter((u) => !porId[u] && !rs.find((r) => r.uid === u)?.nome); const extra = faltam.length ? await B.nomes(faltam) : {};
  const linhas = rs.flatMap((r) => r.itens.map((i) => ({ ...i, uid: r.uid, quem: r.nome || porId[r.uid]?.nome || extra[r.uid] || 'Participante', uni: r.unidade || porId[r.uid]?.unidade || i.unidade || '' })));
  const ordem = { pendente: 0, aprovado: 1, entregue: 2, recusado: 3, cancelado: 4 };
  const t = (v) => (typeof v === 'number' ? v : Date.parse(v) || 0);
  linhas.sort((a, b) => (ordem[a.status] - ordem[b.status]) || (t(b.criado) - t(a.criado)));
  marcarPendentes(linhas.filter((l) => l.status === 'pendente').length);
  const bt = (l, st, cls, txt) => `<button class="btn ${cls} btn-peq" data-res="${st}" data-uid="${esc(l.uid)}" data-item="${esc(l.id)}">${txt}</button>`;
  box.innerHTML = linhas.length ? `<div class="tabela-box"><table><thead><tr><th>Participante</th><th>Unidade</th><th>Prêmio</th><th class="num">Custo</th><th>Pedido em</th><th>Situação</th><th>Ações</th></tr></thead><tbody>${linhas.map((l) => `<tr>
    <td>${esc(l.quem)}</td><td>${esc(l.uni)}</td><td>${esc(l.nome)}</td><td class="num">${fmt(l.custo)}</td><td>${esc(dataDe(l.criado))}</td>
    <td><span class="status st-${esc(l.status)}">${esc(STATUS[l.status] || l.status)}</span>${l.obs ? `<br><small>${esc(l.obs)}</small>` : ''}</td>
    <td><div class="acoes">${l.status === 'pendente' ? bt(l, 'aprovado', 'btn-azul', 'Aprovar') + bt(l, 'recusado', 'btn-perigo', 'Recusar') : ''}${l.status === 'aprovado' ? bt(l, 'entregue', 'btn-pri', 'Marcar entregue') : ''}</div></td></tr>`).join('')}</tbody></table></div>`
    : '<div class="vazio">Nenhum pedido de resgate ainda.</div>';
  box.onclick = (e) => {
    const b = e.target.closest('[data-res]'); if (!b) return;
    const status = b.dataset.res, uid = b.dataset.uid, item = b.dataset.item;
    const c = modal(`<h2>${esc(STATUS[status])}</h2><p>Deseja registrar uma observação para o participante? (opcional)</p><form id="f-obs"><textarea id="obs" maxlength="200" placeholder="${status === 'recusado' ? 'Ex.: prêmio indisponível nesta temporada' : 'Ex.: retirar na Gerência de Compras'}"></textarea><div class="modal-botoes"><button type="button" class="btn btn-sec" data-x>Cancelar</button><button class="btn btn-pri">Confirmar</button></div></form>`);
    c.onclick = (ev) => { if (ev.target.closest('[data-x]')) fecharModal(); };
    $('#f-obs').onsubmit = async (ev) => {
      ev.preventDefault(); const obs = $('#obs').value.trim(); fecharModal();
      const reg = rs.find((r) => r.uid === uid); if (!reg) return;
      const alvo = reg.itens.find((i) => i.id === item);
      const doc = { itens: reg.itens.map((i) => (i.id === item ? { ...i, status, obs, atualizado: Date.now() } : i)) };
      try { await B.salvarResgatesDe(uid, doc, status === 'aprovado' ? alvo?.premioId : null); toast('Situação atualizada.'); } catch (er) { toast(er.message || 'Falha ao atualizar.'); }
      renderAdmin();
    };
  };
}
async function admPremios(box) {
  const ps = await B.premios();
  box.innerHTML = `<div class="bloco"><h3 id="pr-titulo">Novo prêmio</h3><form id="f-premio" class="form-grade" style="box-shadow:none;padding:0">
    <input type="hidden" id="pr-id">
    <label class="largo">Nome<input id="pr-nome" maxlength="100" required></label>
    <label class="largo">Descrição e forma de entrega<textarea id="pr-desc" maxlength="400"></textarea></label>
    <label>Custo (cristais)<input id="pr-custo" type="number" min="1" value="1000" required></label>
    <label>Estoque<input id="pr-estoque" type="number" min="0" value="10" required></label>
    <label>Nível mínimo<input id="pr-nivel" type="number" min="1" value="1" required></label>
    <label>Limite por participante<input id="pr-limite" type="number" min="1" value="1" required></label>
    <label class="check"><input type="checkbox" id="pr-ativo" checked> Visível para os participantes</label>
    <div class="acoes largo"><button class="btn btn-pri">Salvar prêmio</button><button type="button" class="btn btn-sec" id="pr-limpar">Limpar</button></div></form></div>
    ${ps.length ? `<div class="tabela-box"><table><thead><tr><th>Prêmio</th><th class="num">Custo</th><th class="num">Estoque</th><th class="num">Nível mín.</th><th class="num">Limite</th><th>Situação</th><th>Ações</th></tr></thead><tbody>${ps.map((p) => `<tr>
      <td>${esc(p.nome)}<br><small class="nota">${esc(p.descricao)}</small></td><td class="num">${fmt(p.custo)}</td><td class="num">${fmt(p.estoque)}</td><td class="num">${esc(p.nivelMin)}</td><td class="num">${esc(p.limite)}</td>
      <td>${p.ativo ? 'Visível' : 'Oculto'}</td><td><div class="acoes"><button class="btn btn-sec btn-peq" data-editar="${esc(p.id)}">Editar</button><button class="btn btn-perigo btn-peq" data-excluir="${esc(p.id)}">Excluir</button></div></td></tr>`).join('')}</tbody></table></div>` : '<div class="vazio">Nenhum prêmio cadastrado.</div>'}`;
  $('#pr-limpar').onclick = () => { $('#f-premio').reset(); $('#pr-id').value = ''; $('#pr-titulo').textContent = 'Novo prêmio'; };
  $('#f-premio').onsubmit = async (e) => {
    e.preventDefault();
    const p = { id: $('#pr-id').value || 'p' + novoId(), nome: $('#pr-nome').value.trim(), descricao: $('#pr-desc').value.trim(), custo: Math.max(1, +$('#pr-custo').value || 1),
      estoque: Math.max(0, +$('#pr-estoque').value || 0), nivelMin: Math.max(1, +$('#pr-nivel').value || 1), limite: Math.max(1, +$('#pr-limite').value || 1), ativo: $('#pr-ativo').checked };
    try { await B.salvarPremio(p); toast('Prêmio salvo.'); renderAdmin(); } catch (er) { toast(er.message); }
  };
  box.onclick = async (e) => {
    const ed = e.target.closest('[data-editar]'), ex = e.target.closest('[data-excluir]');
    if (ed) { const p = ps.find((x) => x.id === ed.dataset.editar); $('#pr-id').value = p.id; $('#pr-nome').value = p.nome; $('#pr-desc').value = p.descricao || ''; $('#pr-custo').value = p.custo; $('#pr-estoque').value = p.estoque; $('#pr-nivel').value = p.nivelMin; $('#pr-limite').value = p.limite; $('#pr-ativo').checked = !!p.ativo; $('#pr-titulo').textContent = 'Editar prêmio'; $('#pr-nome').focus(); }
    if (ex) { const p = ps.find((x) => x.id === ex.dataset.excluir); if (await confirmar('Excluir prêmio', `Excluir "${p.nome}"? Pedidos já feitos continuam registrados.`, 'Excluir')) { try { await B.excluirPremio(p.id); renderAdmin(); } catch (er) { toast(er.message); } } }
  };
}
async function admJogadores(box) {
  const js = await jogadoresComNome();
  box.innerHTML = js.length ? `<div class="tabela-box"><table><thead><tr><th>Participante</th><th>Unidade</th><th class="num">Pontos</th><th class="num">Nível</th><th>Situação</th><th>Ações</th></tr></thead><tbody>${js.map((j) => `<tr>
    <td>${esc(j.nome)}${j.email ? `<br><small class="nota">${esc(j.email)}</small>` : ''}</td><td>${esc(j.unidade || '')}</td><td class="num">${fmt(j.pontos)}</td><td class="num">${esc(j.nivel || 1)}</td>
    <td>${j.removido ? '<span class="status st-recusado">Fora do ranking</span>' : '<span class="status st-entregue">No ranking</span>'}${j.admin ? ' <span class="status st-aprovado">Admin</span>' : ''}</td>
    <td><div class="acoes"><button class="btn btn-azul btn-peq" data-bonus="${esc(j.id)}">Bonificar</button>
    <button class="btn btn-perigo btn-peq" data-mod="${esc(j.id)}" data-v="${j.removido ? 0 : 1}">${j.removido ? 'Restaurar' : 'Retirar do ranking'}</button>
    ${B.podeTornarAdmin && j.id !== B.id ? `<button class="btn btn-sec btn-peq" data-tadm="${esc(j.id)}" data-v="${j.admin ? 0 : 1}">${j.admin ? 'Remover admin' : 'Tornar admin'}</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>` : '<div class="vazio">Nenhum participante ainda.</div>';
  box.onclick = async (e) => {
    const bo = e.target.closest('[data-bonus]'), mo = e.target.closest('[data-mod]'), ad = e.target.closest('[data-tadm]');
    if (bo) {
      const j = js.find((x) => x.id === bo.dataset.bonus);
      const c = modal(`<h2>Bonificar ${esc(j.nome)}</h2><p>Use valores negativos para ajustes. O motivo fica visível para o participante.</p><form id="f-bonus" class="form-grade" style="box-shadow:none;padding:0;text-align:left">
        <label>Pontos<input id="bn-pts" type="number" value="500" required></label><label class="largo">Motivo<input id="bn-mot" maxlength="200" required placeholder="Ex.: participação na capacitação presencial"></label>
        <div class="modal-botoes largo"><button type="button" class="btn btn-sec" data-x>Cancelar</button><button class="btn btn-pri">Conceder</button></div></form>`);
      c.onclick = (ev) => { if (ev.target.closest('[data-x]')) fecharModal(); };
      $('#f-bonus').onsubmit = async (ev) => {
        ev.preventDefault(); const pts = Math.round(+$('#bn-pts').value || 0); const motivo = $('#bn-mot').value.trim(); fecharModal();
        if (!pts) return;
        try { await B.concederBonus(j.id, { id: novoId(), pts, motivo, data: Date.now() }); toast(`Bonificação registrada. Ela será somada quando ${j.nome} abrir o jogo.`); if (j.id === B.id) await aplicarBonus(); } catch (er) { toast(er.message); }
      };
    }
    if (mo) { const rem = mo.dataset.v === '1'; if (!rem || await confirmar('Retirar do ranking', 'O participante continua jogando, mas deixa de aparecer no ranking.', 'Retirar')) { try { await B.moderar(mo.dataset.mod, rem); renderAdmin(); } catch (er) { toast(er.message); } } }
    if (ad) { try { await B.tornarAdmin(ad.dataset.tadm, ad.dataset.v === '1'); renderAdmin(); } catch (er) { toast(er.message); } }
  };
}
function admConfig(box) {
  const c = config, e = c.evento || {}, t = c.temporada || {};
  box.innerHTML = `<form id="f-config"><div class="bloco"><h3>Aviso no mural</h3><label>Mensagem exibida no topo da Jornada<textarea id="cf-aviso" maxlength="400">${esc(c.aviso || '')}</textarea></label></div>
    <div class="bloco"><h3>Evento de pontos</h3><div class="form-grade" style="box-shadow:none;padding:0">
      <label class="check largo"><input type="checkbox" id="cf-ev-ativo" ${e.ativo ? 'checked' : ''}> Evento ativo</label>
      <label>Nome do evento<input id="cf-ev-nome" maxlength="80" value="${esc(e.nome || '')}" placeholder="Ex.: Semana das Licitações"></label>
      <label>Multiplicador de pontos<select id="cf-ev-fator">${[1.5, 2, 3].map((f) => `<option value="${f}" ${Number(e.fator) === f ? 'selected' : ''}>×${f}</option>`).join('')}</select></label>
      <label>Válido até<input type="date" id="cf-ev-ate" value="${esc(e.ate || '')}"></label></div></div>
    <div class="bloco"><h3>Temporada e premiação</h3><div class="form-grade" style="box-shadow:none;padding:0">
      <label>Nome da temporada<input id="cf-t-nome" maxlength="80" value="${esc(t.nome || '')}"></label>
      <label>Data de encerramento<input type="date" id="cf-t-fim" value="${esc(t.fim || '')}"></label>
      <label class="largo">Premiação da temporada (exibida no ranking)<textarea id="cf-t-prem" maxlength="600" placeholder="Ex.: 1º lugar: ...; 2º lugar: ...; 3º lugar: ...">${esc(t.premiacao || '')}</textarea></label></div></div>
    <button class="btn btn-pri">Salvar configurações</button></form>`;
  $('#f-config').onsubmit = async (ev) => {
    ev.preventDefault();
    const novo = { aviso: $('#cf-aviso').value.trim(), evento: { ativo: $('#cf-ev-ativo').checked, nome: $('#cf-ev-nome').value.trim(), fator: +$('#cf-ev-fator').value, ate: $('#cf-ev-ate').value },
      temporada: { nome: $('#cf-t-nome').value.trim(), fim: $('#cf-t-fim').value, premiacao: $('#cf-t-prem').value.trim() } };
    try { await B.salvarConfig(novo); config = novo; toast('Configurações salvas.'); } catch (er) { toast(er.message); }
  };
}

// ------------------------------------------------------------ QUIZ
function questoesFase(reino, fase) {
  const daFase = reino.questoes.filter((q) => q.dif === fase);
  const outras = reino.questoes.filter((q) => q.dif !== fase && q.dif <= fase + 1);
  return embaralhar(daFase).concat(embaralhar(outras)).slice(0, 5).map((q) => ({ ...q, reino }));
}
const todasQuestoes = () => REINOS.flatMap((r) => r.questoes.map((q) => ({ ...q, reino: r })));
function iniciarQuiz(cfg) {
  som('clique');
  quiz = { idx: 0, vidas: VIDAS, acertos: 0, combo: 0, maxCombo: 0, pontos: 0, dicas: DICAS_POR_FASE, usouDica: false, respondida: false, ...cfg };
  mostrarTela('quiz'); $('#quiz-local').textContent = cfg.titulo;
  if (cfg.modo === 'relampago') { quiz.fim = Date.now() + TEMPO_RELAMPAGO * 1000; clearInterval(timerId); timerId = setInterval(tickRelampago, 100); }
  if (cfg.fala) falar(cfg.fala, null, 9000);
  mostrarQuestao();
}
function iniciarFase(i, f) {
  const r = REINOS[i];
  iniciarQuiz({ modo: 'fase', reinoIdx: i, fase: f, questoes: questoesFase(r, f), titulo: `${r.nome} · Fase ${f}`,
    fala: f === 1 ? r.intro : `Fase ${f} de ${r.nome}. Agora fica mais exigente, e eu confio em você!`, replay: estrelaFase(r.id, f) > 0 });
}
function iniciarDiario() { iniciarQuiz({ modo: 'diario', questoes: embaralhar(todasQuestoes(), semente('diario-' + hoje())).slice(0, 7), titulo: 'Desafio diário', fala: 'O desafio de hoje mistura todos os reinos e vale pontos em dobro. É uma vez por dia!' }); }
function iniciarRelampago() { iniciarQuiz({ modo: 'relampago', questoes: embaralhar(todasQuestoes().filter((q) => q.tipo !== 'ordem')), titulo: 'Duelo relâmpago', vidas: Infinity, fala: 'Você tem 60 segundos! Cada acerto soma e o combo multiplica.' }); }
function iniciarChefe() { iniciarQuiz({ modo: 'chefe', questoes: embaralhar(todasQuestoes().filter((q) => q.dif >= 2)).slice(0, 15), titulo: 'Prova final da Gelisete', dicas: 1, fala: 'Esta é a minha prova final: 15 questões difíceis. Acerte 80% e receba minha aprovação!' }); }

const LETRAS = 'ABCDEFG';
function mostrarQuestao() {
  quiz.respondida = false;
  const q = quiz.questoes[quiz.idx]; if (!q) return finalizarQuiz();
  const total = quiz.modo === 'relampago' ? null : quiz.questoes.length;
  $('#quiz-progresso-preench').style.width = total ? (quiz.idx / total * 100) + '%' : '100%';
  renderVidas(); renderCombo(false); $('#quiz-pontos').textContent = fmt(quiz.pontos);
  const card = $('#cartao-questao'); card.style.setProperty('--cor', q.reino.cor); card.classList.remove('virar'); void card.offsetWidth; card.classList.add('virar');
  $('#questao-tipo').textContent = `${q.reino.icone} ${q.reino.modalidade} · ${{ mc: 'Múltipla escolha', vf: 'Verdadeiro ou falso', ordem: 'Coloque em ordem' }[q.tipo]}${total ? ` · ${quiz.idx + 1} de ${total}` : ''}`;
  $('#questao-texto').textContent = q.q;
  const box = $('#questao-opcoes'); box.className = 'opcoes';
  $('#btn-confirmar-ordem').hidden = true; $('#btn-limpar-ordem').hidden = true;
  atualizarBotaoDica(q);
  if (q.tipo === 'mc') {
    box.innerHTML = embaralhar(q.op.map((t, i) => i)).map((oi, k) => `<button class="opcao" data-i="${oi}"><span class="letra">${LETRAS[k]}</span><span>${esc(q.op[oi])}</span></button>`).join('');
  } else if (q.tipo === 'vf') {
    box.classList.add('vf'); box.innerHTML = '<button class="opcao" data-v="true">Verdadeiro</button><button class="opcao" data-v="false">Falso</button>';
  } else {
    quiz.sequencia = [];
    box.innerHTML = '<div class="ordem-alvo" id="ordem-alvo"></div>' + embaralhar(q.op.map((t, i) => i)).map((oi) => `<button class="opcao" data-ord="${oi}"><span class="letra">+</span><span>${esc(q.op[oi])}</span></button>`).join('');
    $('#btn-confirmar-ordem').hidden = false; $('#btn-confirmar-ordem').disabled = true; $('#btn-limpar-ordem').hidden = false;
  }
  if (quiz.modo !== 'relampago') iniciarTimer();
}
function atualizarBotaoDica(q) {
  const extra = prog.inventario.dica;
  const disp = quiz.modo === 'relampago' || q.tipo === 'vf' ? 0 : quiz.dicas + extra;
  $('#btn-dica').disabled = disp <= 0;
  $('#btn-dica').textContent = `Dica da Gelisete (${quiz.modo === 'relampago' ? 0 : quiz.dicas}${extra ? ` + ${extra} extra` : ''})`;
}
function renderVidas() { $('#quiz-vidas').innerHTML = quiz.vidas === Infinity ? '' : Array.from({ length: VIDAS }, (_, i) => `<span class="vida ${i < quiz.vidas ? '' : 'perdida'}"></span>`).join(''); }
const multCombo = () => 1 + Math.min(quiz.combo, PONTOS.comboMax) * PONTOS.comboPasso;
function renderCombo(animar) {
  const el = $('#quiz-combo'); el.textContent = quiz.combo >= 2 ? `Combo ${quiz.combo} · ×${multCombo().toFixed(1)}` : '';
  if (animar) { el.classList.remove('estouro'); void el.offsetWidth; el.classList.add('estouro'); }
}
function iniciarTimer() {
  clearInterval(timerId); quiz.inicioQ = Date.now(); const barra = $('#timer-preench');
  timerId = setInterval(() => {
    const rest = TEMPO_QUESTAO - (Date.now() - quiz.inicioQ) / 1000;
    barra.style.width = Math.max(0, rest / TEMPO_QUESTAO * 100) + '%'; barra.classList.toggle('urgente', rest < 8);
    if (rest <= 0) { clearInterval(timerId); responder(null, true); }
  }, 100);
}
function tickRelampago() {
  const rest = (quiz.fim - Date.now()) / 1000;
  $('#timer-preench').style.width = Math.max(0, rest / TEMPO_RELAMPAGO * 100) + '%'; $('#timer-preench').classList.toggle('urgente', rest < 10);
  if (rest <= 0) { clearInterval(timerId); finalizarQuiz(); }
}
function usarDica() {
  const q = quiz.questoes[quiz.idx]; if (quiz.respondida || q.tipo === 'vf') return;
  if (quiz.dicas > 0) quiz.dicas--; else if (prog.inventario.dica > 0) { prog.inventario.dica--; salvar(); } else return;
  if (q.tipo === 'mc') embaralhar($$('#questao-opcoes .opcao').filter((b) => +b.dataset.i !== q.r && !b.disabled)).slice(0, 2).forEach((b) => { b.classList.add('eliminada'); b.disabled = true; });
  else { if (quiz.sequencia.length) limparOrdem(); escolherOrdem($('#questao-opcoes .opcao[data-ord="0"]')); }
  quiz.usouDica = true; quiz.dicaNestaQ = true; $('#btn-dica').disabled = true;
  falar(q.tipo === 'mc' ? sortear(FALAS.dica) : 'Coloquei a primeira etapa para você. O resto é contigo!', null, 5000); som('clique');
}
function escolherOrdem(btn) {
  if (quiz.respondida || !btn || btn.disabled) return;
  const q = quiz.questoes[quiz.idx]; const oi = +btn.dataset.ord;
  quiz.sequencia.push(oi); btn.disabled = true; btn.classList.add('escolhida-ordem');
  $('#ordem-alvo').insertAdjacentHTML('beforeend', `<div class="ordem-item">${quiz.sequencia.length}. ${esc(q.op[oi])}</div>`);
  $('#btn-confirmar-ordem').disabled = quiz.sequencia.length !== q.op.length; som('clique');
}
function limparOrdem() {
  if (quiz.respondida) return; quiz.sequencia = []; $('#ordem-alvo').innerHTML = '';
  $$('#questao-opcoes .opcao').forEach((b) => { b.disabled = false; b.classList.remove('escolhida-ordem'); }); $('#btn-confirmar-ordem').disabled = true;
}
function responder(valor, tempoEsgotado = false) {
  if (quiz.respondida) return; quiz.respondida = true;
  if (quiz.modo !== 'relampago') clearInterval(timerId);
  const q = quiz.questoes[quiz.idx]; const seg = (Date.now() - (quiz.inicioQ || Date.now())) / 1000;
  const botoes = $$('#questao-opcoes .opcao'); botoes.forEach((b) => { b.disabled = true; });
  let certo = false;
  if (q.tipo === 'mc') { certo = valor === q.r; botoes.forEach((b) => { if (+b.dataset.i === q.r) b.classList.add('certa'); else if (+b.dataset.i === valor) b.classList.add('errada'); }); }
  else if (q.tipo === 'vf') { certo = valor === q.r; botoes.forEach((b) => { const v = b.dataset.v === 'true'; if (v === q.r) b.classList.add('certa'); else if (v === valor) b.classList.add('errada'); }); }
  else { const s = valor || []; certo = s.length === q.op.length && s.every((v, i) => v === i); $$('#ordem-alvo .ordem-item').forEach((el, i) => el.classList.add(s[i] === i ? 'certa' : 'errada')); $('#btn-confirmar-ordem').disabled = true; }
  prog.stats.respostas++;
  let ganho = 0, extra = '';
  if (certo) {
    quiz.acertos++; quiz.combo++; prog.stats.acertos++;
    quiz.maxCombo = Math.max(quiz.maxCombo, quiz.combo); prog.stats.maiorCombo = Math.max(prog.stats.maiorCombo, quiz.combo);
    if (quiz.modo === 'relampago') ganho = PONTOS.relampago * multCombo();
    else {
      if (seg < 5) prog.stats.rapidas++;
      ganho = (PONTOS.base[q.dif] + Math.max(0, Math.round(PONTOS.rapidez * (1 - seg / TEMPO_QUESTAO)))) * multCombo();
      if (quiz.dicaNestaQ) ganho *= PONTOS.dica;
      if (quiz.modo === 'diario') ganho *= PONTOS.diario;
      if (quiz.modo === 'chefe') ganho *= PONTOS.chefe;
      if (quiz.replay) ganho *= PONTOS.repeticao;
    }
    ganho = Math.round(ganho * eventoAtivo()); quiz.pontos += ganho;
    som(quiz.combo >= 3 && quiz.combo % 3 === 0 ? 'combo' : 'acerto');
    pontosVoando('+' + ganho, $('#questao-opcoes .certa') || $('#questao-opcoes')); renderCombo(true);
  } else {
    if (quiz.combo >= 3 && prog.inventario.escudo > 0 && quiz.modo !== 'relampago') { prog.inventario.escudo--; extra = ' Seu escudo protegeu o combo!'; }
    else quiz.combo = 0;
    if (quiz.vidas !== Infinity) {
      quiz.vidas--;
      if (quiz.vidas <= 0 && prog.inventario.vida > 0) { prog.inventario.vida--; quiz.vidas = 1; extra += ' Uma vida extra foi usada.'; }
    }
    som('erro'); renderCombo(false);
  }
  quiz.dicaNestaQ = false; renderVidas(); $('#quiz-pontos').textContent = fmt(quiz.pontos);
  if (quiz.modo === 'relampago') { const atual = quiz; setTimeout(() => { if (quiz === atual && Date.now() < atual.fim) { atual.idx++; mostrarQuestao(); } }, certo ? 450 : 1100); return; }
  const fb = $('#feedback'); fb.hidden = false; fb.classList.toggle('ruim', !certo); document.body.classList.add('feedback-aberto');
  $('#feedback-titulo').textContent = certo ? (quiz.combo >= 3 ? `Correto! Combo ${quiz.combo} · +${ganho}` : `Correto! +${ganho}`) : (tempoEsgotado ? 'O tempo acabou' : 'Não foi dessa vez');
  let resp = '';
  if (!certo) {
    if (q.tipo === 'mc') resp = `Resposta: "${q.op[q.r]}". `;
    if (q.tipo === 'vf') resp = `Resposta: ${q.r ? 'Verdadeiro' : 'Falso'}. `;
    if (q.tipo === 'ordem') resp = 'Ordem correta: ' + q.op.map((o, i) => `${i + 1}) ${o}`).join(' → ') + '. ';
  }
  $('#feedback-texto').textContent = resp + q.exp + extra;
  falar(certo ? sortear(quiz.combo >= 3 ? FALAS.combo : FALAS.acerto) : sortear(FALAS.erro), certo ? 'feliz' : 'triste', 0);
  $('#btn-continuar').focus();
}
function continuar() {
  $('#feedback').hidden = true; document.body.classList.remove('feedback-aberto'); $('#mentor-balao').classList.add('oculto');
  if (quiz.vidas <= 0) return finalizarQuiz();
  quiz.idx++; mostrarQuestao();
}
function finalizarQuiz() {
  clearInterval(timerId); $('#feedback').hidden = true; document.body.classList.remove('feedback-aberto');
  const respondidas = quiz.modo === 'relampago' ? quiz.idx + (quiz.respondida ? 1 : 0) : quiz.questoes.length;
  const pct = quiz.acertos / Math.max(1, respondidas); const falhou = quiz.vidas <= 0;
  let estrelas = 0, bonus = 0, titulo = '', msg = '';
  registrarDia(); const h = new Date().getHours(); if (h >= 22 || h < 5) prog.stats.coruja++;
  if (quiz.modo === 'fase') {
    const r = REINOS[quiz.reinoIdx]; const k = `${r.id}-${quiz.fase}`; const antes = prog.estrelas[k] || 0;
    estrelas = falhou ? 0 : pct === 1 ? 3 : pct >= 0.8 ? 2 : pct >= 0.6 ? 1 : 0;
    if (estrelas > 0) {
      if (prog.falhas[k] && !antes) prog.stats.fenix++;
      prog.stats.fasesConcluidas++; if (estrelas === 3) prog.stats.perfeitas++; if (!quiz.usouDica) prog.stats.semDica++;
      if (estrelas > antes) { bonus = (estrelas - antes) * PONTOS.estrela; prog.estrelas[k] = estrelas; }
      titulo = estrelas === 3 ? 'Fase perfeita!' : 'Fase concluída!';
      msg = estrelas === 3 ? 'Domínio total! Você está pronto(a) para o próximo desafio.' : 'Muito bem! Refaça a fase para conquistar as 3 estrelas.';
    } else {
      prog.falhas[k] = (prog.falhas[k] || 0) + 1; titulo = falhou ? 'Suas vidas acabaram' : 'Quase lá!';
      msg = 'Você precisa de 60% de acertos para avançar. Leia as explicações e tente de novo. Os pontos que você ganhou já são seus!';
    }
  } else if (quiz.modo === 'diario') {
    estrelas = pct === 1 ? 3 : pct >= 0.7 ? 2 : pct > 0 ? 1 : 0; bonus = PONTOS.diarioBonus;
    prog.diario = { data: hoje(), pontos: quiz.pontos + bonus }; prog.stats.diarios++;
    titulo = 'Desafio diário concluído!'; msg = 'Volte amanhã para manter sua ofensiva!';
  } else if (quiz.modo === 'relampago') {
    prog.stats.relampagos++; const rec = quiz.acertos > prog.relampagoRecorde;
    if (rec) { prog.relampagoRecorde = quiz.acertos; bonus = PONTOS.recordeRelampago; }
    estrelas = quiz.acertos >= 15 ? 3 : quiz.acertos >= 10 ? 2 : quiz.acertos >= 5 ? 1 : 0;
    titulo = rec ? 'Novo recorde!' : 'Duelo encerrado'; msg = `Você acertou ${quiz.acertos} de ${respondidas} em 60 segundos.`;
  } else {
    const ok = !falhou && pct >= 0.8; estrelas = ok ? (pct === 1 ? 3 : pct >= 0.9 ? 2 : 1) : 0;
    if (ok) { prog.stats.chefeVencido++; bonus = PONTOS.chefeBonus; titulo = 'Aprovado(a) pela Gelisete!'; msg = 'Você domina a Resolução 1.270/2024. Que orgulho!'; }
    else { titulo = 'Ainda não foi desta vez'; msg = 'São necessários 80% de acertos. Revise os reinos e volte!'; }
  }
  bonus = Math.round(bonus * eventoAtivo());
  const total = quiz.pontos + bonus; ganharPontos(total);
  const novas = verificarConquistas(); salvar();
  if (estrelas >= 2) { confete(); som('fim'); }
  const prox = quiz.modo === 'fase' && estrelas > 0 ? (quiz.fase < 3 ? [quiz.reinoIdx, quiz.fase + 1] : quiz.reinoIdx + 1 < REINOS.length ? [quiz.reinoIdx + 1, 1] : null) : null;
  const ant = { modo: quiz.modo, reinoIdx: quiz.reinoIdx, fase: quiz.fase };
  const c = modal(`<div class="estrelas-grandes">${[1, 2, 3].map((i) => `<span class="${i <= estrelas ? '' : 'off'}">★</span>`).join('')}</div>
    <h2>${esc(titulo)}</h2><p>${esc(msg)}</p>
    <div class="resumo"><div><b>${quiz.acertos}/${respondidas}</b><small>acertos</small></div><div><b>+${fmt(total)}</b><small>pontos${bonus ? ` (bônus ${fmt(bonus)})` : ''}</small></div>
    <div><b>${quiz.maxCombo}</b><small>maior combo</small></div><div><b>${fmt(saldo())}</b><small>cristais disponíveis</small></div></div>
    ${novas.map((n) => `<div class="nova-conquista">Nova conquista: ${n.ic} <b>${esc(n.nome)}</b></div>`).join('')}
    ${quiz.replay ? '<p><small>Fase repetida: as respostas valeram 50%.</small></p>' : ''}
    <div class="modal-botoes"><button class="btn btn-sec" data-a="mapa">Voltar à jornada</button>${quiz.modo === 'diario' ? '' : '<button class="btn btn-sec" data-a="repetir">Jogar de novo</button>'}${prox ? '<button class="btn btn-pri" data-a="prox">Próxima fase</button>' : ''}</div>`);
  c.onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; fecharModal();
    if (a === 'mapa') { mostrarTela('mapa'); falar(estrelas ? 'Excelente trabalho! Escolha seu próximo desafio.' : sortear(DICAS_GERAIS)); }
    if (a === 'prox') iniciarFase(prox[0], prox[1]);
    if (a === 'repetir') { if (ant.modo === 'fase') iniciarFase(ant.reinoIdx, ant.fase); else if (ant.modo === 'relampago') iniciarRelampago(); else iniciarChefe(); }
  };
  falar(estrelas ? sortear(FALAS.acerto) : 'Não desista! Cada tentativa deixa você mais preparado(a).', estrelas ? 'feliz' : 'triste');
}

// ------------------------------------------------------------ entrada
let avatarSel = AVATARES[0];
function mostrarEntrada(o) {
  $('#login-conectando').hidden = true;
  $('#login-microsoft').hidden = !o.microsoft;
  $('#form-perfil').hidden = !o.perfil;
  $('#campo-nome').hidden = !o.pedirNome; $('#campo-pin').hidden = !o.pedirPin;
  $('#ola-conta').textContent = o.ola || ''; $('#ola-conta').hidden = !o.ola;
  $('#nota-login').textContent = o.nota || '';
  if (o.unidade) $('#in-unidade').value = o.unidade;
}
async function entrarNoJogo(perfil, primeiraVez = {}) {
  if (!perfil.ok) { mostrarEntrada({}); $('#login-erro').textContent = 'Não foi possível carregar seu progresso agora. Recarregue a página em instantes.'; return; }
  const novo = !perfil.progresso;
  prog = normalizar(perfil.progresso, primeiraVez.avatar || avatarSel);
  unidade = primeiraVez.unidade || perfil.progresso?.unidade || perfil.unidade || '';
  try { config = { ...CONFIG_PADRAO, ...((await B.config()) || {}) }; } catch { /* padrão */ }
  try { resgates = (await B.meusResgates()) || { itens: [] }; } catch { /* vazio */ }
  $('#aba-admin').hidden = !B.admin;
  mostrarTela('mapa');
  if (novo || primeiraVez.unidade) salvar(true);
  await aplicarBonus();
  verificarConquistas();
  listaRanking().then(renderPainel).catch(() => {});
  setTimeout(() => falar(novo
    ? `Olá, ${nomeJogador.split(' ')[0]}! Eu sou a Gelisete e vou acompanhar você pela Resolução Senac nº 1.270/2024. Comece pelo Vale dos Princípios!`
    : `${sortear(FALAS.boasVindas)} ${prog.diario.data === hoje() ? 'Que tal um duelo relâmpago para subir no ranking?' : 'Seu desafio diário está esperando!'}`, 'feliz', 12000), 400);
}
async function iniciar() {
  $$('[data-gelisete]').forEach((el) => { el.innerHTML = geliseteSVG(); });
  $('#avatar-escolha').innerHTML = AVATARES.map((a, i) => `<button type="button" role="radio" aria-checked="${!i}" class="${i ? '' : 'sel'}" data-av="${a}" aria-label="Avatar ${i + 1}">${a}</button>`).join('');
  const erroUrl = new URLSearchParams(location.search).get('erro'); if (erroUrl) $('#login-erro').textContent = erroUrl;

  if (await Art.iniciar()) {
    B = Art; nomeJogador = Art.nomeConta || 'Participante';
    const perfil = await Art.carregarPerfil();
    if (!perfil.ok || perfil.progresso) return entrarNoJogo(perfil);
    mostrarEntrada({ perfil: true, ola: `Olá, ${nomeJogador}!`, nota: 'Você entrou com sua conta corporativa. Informe sua unidade e escolha um avatar.' });
    return;
  }
  if (await Srv.iniciar()) {
    B = Srv;
    if (Srv.id) {
      nomeJogador = Srv.nomeConta; const perfil = await Srv.carregarPerfil();
      if (!perfil.ok || perfil.progresso) return entrarNoJogo(perfil);
      mostrarEntrada({ perfil: true, ola: `Olá, ${nomeJogador}!`, unidade: perfil.unidade, nota: Srv.info.entra ? 'Acesso validado pelo Microsoft Entra ID (Active Directory). Confirme sua unidade e escolha um avatar.' : '' });
      return;
    }
    mostrarEntrada({ microsoft: Srv.info.entra, perfil: Srv.info.pin, pedirNome: Srv.info.pin, pedirPin: Srv.info.pin,
      nota: Srv.info.entra && Srv.info.pin ? 'Ou entre com nome e PIN (acesso de testes).' : Srv.info.pin ? 'O login corporativo Microsoft ainda não foi configurado neste servidor: usando nome e PIN.' : '' });
    return;
  }
  B = Loc; await Loc.iniciar();
  if (Loc.id) { nomeJogador = Loc.nomeConta; return entrarNoJogo(await Loc.carregarPerfil()); }
  mostrarEntrada({ perfil: true, pedirNome: true, pedirPin: true, nota: 'Modo de demonstração neste navegador: o ranking e a administração ficam só neste computador.' });
}
async function enviarPerfil(e) {
  e.preventDefault(); $('#login-erro').textContent = '';
  const nome = $('#in-nome').value.trim(), uni = $('#in-unidade').value.trim(), pin = $('#in-pin').value.trim();
  const pedeNome = !$('#campo-nome').hidden;
  if (pedeNome && nome.length < 3) { $('#login-erro').textContent = 'Informe um nome com pelo menos 3 letras.'; return; }
  if (pedeNome && !/^\d{4,8}$/.test(pin)) { $('#login-erro').textContent = 'O PIN deve ter de 4 a 8 números.'; return; }
  if (!uni) { $('#login-erro').textContent = 'Informe sua unidade ou departamento.'; return; }
  try {
    if (pedeNome) { await B.loginPin(nome, uni, pin); nomeJogador = B.nomeConta || nome; }
    const perfil = await B.carregarPerfil();
    const existente = perfil.ok && perfil.progresso;
    await entrarNoJogo(perfil, existente ? {} : { unidade: uni, avatar: avatarSel });
  } catch (er) { $('#login-erro').textContent = er.message; }
}

// ------------------------------------------------------------ eventos
function ligarEventos() {
  $('#avatar-escolha').onclick = (e) => { const b = e.target.closest('[data-av]'); if (!b) return; $$('#avatar-escolha button').forEach((x) => { x.classList.toggle('sel', x === b); x.setAttribute('aria-checked', String(x === b)); }); avatarSel = b.dataset.av; };
  $('#form-perfil').onsubmit = enviarPerfil;
  document.addEventListener('click', (e) => {
    const t = e.target;
    const ir = t.closest('[data-ir]'); if (ir) { som('clique'); mostrarTela(ir.dataset.ir); return; }
    const fase = t.closest('.fase[data-reino]'); if (fase && !fase.disabled) { iniciarFase(+fase.dataset.reino, +fase.dataset.fase); return; }
    const pr = t.closest('.predio[data-alvo]');
    if (pr) {
      const i = +pr.dataset.alvo;
      if (!reinoLiberado(i)) { toast('Conclua a fase 1 do reino anterior para liberar este prédio.'); return; }
      const card = $('#reino-' + i); card.scrollIntoView({ behavior: 'smooth', block: 'center' }); card.classList.add('destaque'); setTimeout(() => card.classList.remove('destaque'), 1800); return;
    }
    const md = t.closest('.medalha'); if (md) { md.classList.toggle('virada'); return; }
    if (t.closest('[data-comprar]')) comprarItem(t.closest('[data-comprar]').dataset.comprar);
    else if (t.closest('[data-equipar]')) { const it = ITENS[t.closest('[data-equipar]').dataset.equipar]; if (it && prog.itens.includes(it.id)) { prog.avatarCfg[it.grupo] = it.id; salvar(); renderLoja(); } }
    else if (t.closest('[data-base]')) { prog.avatarCfg.base = t.closest('[data-base]').dataset.base; salvar(); renderLoja(); }
    else if (t.closest('[data-reforco]')) comprarReforco(t.closest('[data-reforco]').dataset.reforco);
    else if (t.closest('[data-resgatar]')) resgatar(t.closest('[data-resgatar]').dataset.resgatar);
    else if (t.closest('[data-cancelar]')) cancelarResgate(t.closest('[data-cancelar]').dataset.cancelar);
  });
  $('#btn-diario').onclick = iniciarDiario; $('#btn-relampago').onclick = iniciarRelampago; $('#btn-chefe').onclick = iniciarChefe;
  $('#btn-som').onclick = () => { prog.som = !prog.som; salvar(); renderPainel(); };
  $('#btn-sair').onclick = async () => {
    if (B.modo === 'artefato') { toast('Seu acesso é pela sua conta corporativa: basta fechar a página.'); return; }
    await B.sair(); location.href = location.pathname;
  };
  $$('.filtros .chip').forEach((b) => { b.onclick = () => { $$('.filtros .chip').forEach((x) => x.classList.toggle('ativo', x === b)); filtroRanking = b.dataset.filtro; renderRanking(); }; });
  $('#admin-abas').onclick = (e) => { const c = e.target.closest('[data-adm]'); if (!c) return; abaAdmin = c.dataset.adm; renderAdmin(); };
  $('#questao-opcoes').addEventListener('click', (e) => {
    const b = e.target.closest('.opcao'); if (!b || b.disabled) return;
    if (b.dataset.i !== undefined) responder(+b.dataset.i); else if (b.dataset.v !== undefined) responder(b.dataset.v === 'true'); else if (b.dataset.ord !== undefined) escolherOrdem(b);
  });
  $('#btn-confirmar-ordem').onclick = () => responder([...quiz.sequencia]);
  $('#btn-limpar-ordem').onclick = limparOrdem; $('#btn-dica').onclick = usarDica; $('#btn-continuar').onclick = continuar;
  $('#btn-abandonar').onclick = async () => {
    if (await confirmar('Sair do desafio?', 'Os pontos desta tentativa serão perdidos.', 'Sair')) { clearInterval(timerId); $('#feedback').hidden = true; document.body.classList.remove('feedback-aberto'); quiz = null; mostrarTela('mapa'); }
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#modal').hidden) { fecharModal(); return; }
    if (!$('#tela-quiz').classList.contains('ativa') || !$('#modal').hidden) return;
    if (!$('#feedback').hidden && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); continuar(); return; }
    if (e.key.length !== 1) return;
    const n = '1234'.includes(e.key) ? +e.key - 1 : 'abcd'.indexOf(e.key.toLowerCase());
    if (n >= 0 && $('#feedback').hidden) { const b = $$('#questao-opcoes .opcao')[n]; if (b && !b.disabled) b.click(); }
  });
  $('#mentor-figura').onclick = () => falar(sortear(DICAS_GERAIS), 'feliz');
}

ligarEventos();
iniciar();
})();
