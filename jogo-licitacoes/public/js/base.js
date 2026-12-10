/* =====================================================================
 * Academia de Licitações com Gelisete — base comum
 * Utilidades, regras do jogo, estado, a mentora Gelisete, backends
 * (artefato do claude.ai, servidor Node com Microsoft Entra ID, modo local)
 * e níveis de acesso. Os demais módulos leem tudo de window.App.
 * ===================================================================== */
(() => {
'use strict';
const App = window.App = { telas: {}, ganchos: { pontos: [], evento: [] } };

// ------------------------------------------------------------ utilidades
const $ = App.$ = (s, el = document) => el.querySelector(s);
App.$$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = App.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dataLocal = App.dataLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
App.hoje = () => dataLocal();
App.ontem = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dataLocal(d); };
App.emDias = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return dataLocal(d); };
App.semanaId = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return dataLocal(x); };
App.dataBR = (s) => { if (!s) return ''; const [a, m, d] = String(s).slice(0, 10).split('-'); return d ? `${d}/${m}/${a}` : String(s); };
App.dataDe = (v) => { const t = typeof v === 'number' ? v : Date.parse(v); return Number.isFinite(t) ? App.dataBR(dataLocal(new Date(t))) : ''; };
App.horaDe = (v) => { const t = typeof v === 'number' ? v : Date.parse(v); return Number.isFinite(t) ? new Date(t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : ''; };
App.embaralhar = (arr, rnd = Math.random) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
App.semente = (seed) => { let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const sortear = App.sortear = (arr) => arr[Math.floor(Math.random() * arr.length)];
const fmt = App.fmt = (n) => Math.round(Number(n) || 0).toLocaleString('pt-BR');
const novoId = App.novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const prazo = App.prazo = (p, ms = 10000) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('tempo esgotado')), ms))]);
const LS = App.LS = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } }
};
App.chave = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

// ------------------------------------------------------------ regras do jogo
const REINOS = App.REINOS = window.REINOS;
App.FALAS = window.FALAS;
const AVATARES = App.AVATARES = ['🧑‍💼', '👩‍💼', '👨‍💼', '🧑‍🏫', '👩‍🏫', '👨‍🏫', '🧑‍⚖️', '🦉'];
const AVATARES_EXCLUSIVOS = App.AVATARES_EXCLUSIVOS = ['🦸', '🧑‍🚀', '🐲', '🦁'];
const TITULOS = [[1, 'Aprendiz de Editais'], [3, 'Analista de Propostas'], [5, 'Guardião(ã) da Habilitação'], [8, 'Especialista em Pregão'],
  [12, 'Mestre(a) dos Contratos'], [16, 'Sábio(a) das Licitações'], [20, 'Grão-Mestre(a) das Licitações']];
Object.assign(App, { TEMPO_QUESTAO: 30, TEMPO_RELAMPAGO: 60, VIDAS: 3, DICAS_POR_FASE: 2, XP_BASE: 600 });
// Fases de cada reino: quanto mais avançada, mais questões, menos tempo e menos dicas.
App.FASES = [1, 2, 3, 4];
App.REGRAS_FASE = {
  1: { nome: 'Básico', qtd: 5, tempo: 30, dicas: 2 },
  2: { nome: 'Intermediário', qtd: 6, tempo: 25, dicas: 1 },
  3: { nome: 'Avançado', qtd: 7, tempo: 22, dicas: 1 },
  4: { nome: 'Especialista', qtd: 7, tempo: 40, dicas: 0 }
};
App.ESTRELAS_PARA_AVANCAR = 2; // 80% de acertos para liberar a próxima etapa
App.CHEFE = { qtd: 20, minimo: 0.85, dominioMin: 0.3 };
App.PONTOS = { base: [0, 100, 150, 200, 300], rapidez: 50, comboMax: 10, comboPasso: 0.1, dica: 0.5, repeticao: 0.5, diario: 2, chefe: 1.5,
  relampago: 40, estrela: 150, diarioBonus: 200, recordeRelampago: 100, chefeBonus: 1000 };
const nivelDe = App.nivelDe = (pts) => Math.floor((Math.sqrt(1 + 8 * pts / App.XP_BASE) - 1) / 2) + 1;
App.xpNivel = (n) => App.XP_BASE * (n - 1) * n / 2;
const tituloDe = App.tituloDe = (n) => TITULOS.filter(([m]) => n >= m).pop()[1];
App.DICAS_GERAIS = [
  'Planejamento é tudo: some a necessidade do ano antes de escolher a modalidade.',
  'Bens e serviços comuns? Pense primeiro no pregão eletrônico.',
  'Contratação direta não é contratação informal: justifique e comprove o preço!',
  'O edital vincula todos, inclusive o Senac.',
  'Leilão é para vender. Concurso é para premiar trabalho técnico, científico ou artístico.',
  'O diálogo competitivo serve quando você conhece o problema, mas não a melhor solução.',
  'No credenciamento não há disputa: todos que cumprirem os requisitos podem ser credenciados.',
  'Antes de aplicar sanção, garanta contraditório e ampla defesa.',
  'Missões diárias renovam todo dia: complete as três e ganhe um baú raro!',
  'Os valores-limite do Regulamento são revistos periodicamente. Consulte a tabela vigente.'
];

// Trilhas: do mais simples ao mais complexo
App.TRILHAS = [
  { id: 't1', nome: 'Fundamentos', nivel: 'Iniciante', cor: '#0072BC', desc: 'Princípios e conceitos que sustentam toda contratação.', reinos: ['principios'] },
  { id: 't2', nome: 'Modalidades essenciais', nivel: 'Básico', cor: '#004A8D', desc: 'Pregão e concorrência: as modalidades do dia a dia.', reinos: ['pregao', 'concorrencia'] },
  { id: 't3', nome: 'Modalidades especiais', nivel: 'Intermediário', cor: '#5B4BB7', desc: 'Concurso, leilão e diálogo competitivo.', reinos: ['concurso', 'leilao', 'dialogo'] },
  { id: 't4', nome: 'Contratação direta e procedimentos auxiliares', nivel: 'Avançado', cor: '#2E8B57', desc: 'Dispensa, inexigibilidade, registro de preços e credenciamento.', reinos: ['direta', 'registro'] },
  { id: 't5', nome: 'Gestão de contratos', nivel: 'Especialista', cor: '#B8322A', desc: 'Execução, alterações, fiscalização e sanções.', reinos: ['contratos'] }
];
const idxReino = Object.fromEntries(REINOS.map((r, i) => [r.id, i]));
// sequência de nós do mapa: fases de cada reino, um baú ao fim de cada trilha e a prova final
App.NOS = [];
App.TRILHAS.forEach((t, ti) => {
  t.reinos.forEach((rid) => App.FASES.forEach((f) => App.NOS.push({ tipo: 'fase', trilha: ti, reinoIdx: idxReino[rid], fase: f })));
  App.NOS.push({ tipo: 'bau', trilha: ti, id: 'bau-' + t.id, raridade: ['raro', 'raro', 'epico', 'epico', 'lendario'][ti] });
});
App.NOS.push({ tipo: 'chefe' });

// Divisões ranqueadas pela experiência total
App.DIVISOES = [
  { id: 'ferro', nome: 'Ferro', min: 0, cor: '#8A96A8', cor2: '#4E5A6B', ic: '⚙️' },
  { id: 'bronze', nome: 'Bronze', min: 1500, cor: '#C98B53', cor2: '#7A4A1E', ic: '🛡️' },
  { id: 'prata', nome: 'Prata', min: 4000, cor: '#D3DCE6', cor2: '#7D8A9C', ic: '⚔️' },
  { id: 'ouro', nome: 'Ouro', min: 8000, cor: '#F6C64B', cor2: '#A97A06', ic: '🏅' },
  { id: 'platina', nome: 'Platina', min: 15000, cor: '#7FE0D4', cor2: '#1F8378', ic: '💠' },
  { id: 'diamante', nome: 'Diamante', min: 25000, cor: '#8CC8FF', cor2: '#2560B8', ic: '💎' },
  { id: 'mestre', nome: 'Mestre', min: 40000, cor: '#C59BFF', cor2: '#5B2BA8', ic: '🔮' },
  { id: 'lenda', nome: 'Lenda', min: 60000, cor: '#FFB04A', cor2: '#C2410C', ic: '👑' }
];
App.divisaoIdx = (pts) => App.DIVISOES.reduce((a, d, i) => (pts >= d.min ? i : a), 0);
App.divisaoDe = (pts) => App.DIVISOES[App.divisaoIdx(pts)];
App.divisaoHTML = (pts, tam = 44) => { const d = App.divisaoDe(pts); return `<span class="emblema" style="--tam:${tam}px;--c1:${d.cor};--c2:${d.cor2}" title="Divisão ${esc(d.nome)}"><span>${d.ic}</span></span>`; };

App.RARIDADES = {
  comum: { nome: 'Comum', cor: '#8FA3BC', cristais: [40, 90] },
  raro: { nome: 'Raro', cor: '#2E8BEA', cristais: [120, 240] },
  epico: { nome: 'Épico', cor: '#9B5BEA', cristais: [300, 550] },
  lendario: { nome: 'Lendário', cor: '#F5A524', cristais: [700, 1200] }
};

// ------------------------------------------------------------ loja e itens
App.LOJA = [
  { grupo: 'moldura', titulo: 'Molduras', desc: 'O contorno do seu avatar.', itens: [
    { id: 'm-padrao', nome: 'Padrão', preco: 0, cor: '#9AB0C8' },
    { id: 'm-bronze', nome: 'Bronze', preco: 300, cor: '#B87333' },
    { id: 'm-prata', nome: 'Prata', preco: 800, cor: '#AEB8C4' },
    { id: 'm-senac', nome: 'Azul e laranja', preco: 1200, cor: '#004A8D', cor2: '#F7941D' },
    { id: 'm-ouro', nome: 'Ouro', preco: 1500, cor: '#E0A82E', cor2: '#FFF1C2' },
    { id: 'm-diamante', nome: 'Diamante', preco: 3000, cor: '#5FD3F3', cor2: '#FFFFFF' },
    { id: 'm-holo', nome: 'Holográfica', preco: 0, exclusivo: 'epico', grad: 'conic-gradient(#ff6b6b,#ffd93d,#6bff95,#6bc5ff,#c56bff,#ff6b6b)' },
    { id: 'm-fogo', nome: 'Chamas lendárias', preco: 0, exclusivo: 'lendario', grad: 'conic-gradient(#ff3d00,#ffb300,#ff6d00,#ffd54f,#ff3d00)' }] },
  { grupo: 'acess', titulo: 'Acessórios', desc: 'Um detalhe que acompanha seu avatar.', itens: [
    { id: 'a-nenhum', nome: 'Nenhum', preco: 0, ic: '' },
    { id: 'a-capelo', nome: 'Capelo de formatura', preco: 400, ic: '🎓' },
    { id: 'a-lupa', nome: 'Lupa do auditor', preco: 500, ic: '🔍' },
    { id: 'a-oculos', nome: 'Óculos da Gelisete', preco: 600, ic: '👓' },
    { id: 'a-balanca', nome: 'Balança da isonomia', preco: 700, ic: '⚖️' },
    { id: 'a-trofeu', nome: 'Troféu', preco: 1800, ic: '🏆' },
    { id: 'a-coroa', nome: 'Coroa', preco: 2500, ic: '👑' },
    { id: 'a-foguete', nome: 'Foguete', preco: 0, exclusivo: 'raro', ic: '🚀' },
    { id: 'a-varinha', nome: 'Varinha da Gelisete', preco: 0, exclusivo: 'raro', ic: '🪄' },
    { id: 'a-diamante', nome: 'Diamante raro', preco: 0, exclusivo: 'epico', ic: '💎' },
    { id: 'a-estrela', nome: 'Estrela cadente', preco: 0, exclusivo: 'lendario', ic: '🌠' }] },
  { grupo: 'aura', titulo: 'Auras', desc: 'Um brilho animado ao redor do avatar.', itens: [
    { id: 'u-nenhuma', nome: 'Nenhuma', preco: 0, cor: 'transparent' },
    { id: 'u-verde', nome: 'Verde', preco: 700, cor: '#1E9E62' },
    { id: 'u-azul', nome: 'Azul Senac', preco: 900, cor: '#0072BC' },
    { id: 'u-laranja', nome: 'Laranja Senac', preco: 1200, cor: '#F7941D' },
    { id: 'u-dourada', nome: 'Dourada', preco: 2000, cor: '#FFD36B' },
    { id: 'u-arcoiris', nome: 'Arco-íris', preco: 0, exclusivo: 'epico', cor: 'conic-gradient(#ff6b6b,#ffd93d,#6bff95,#6bc5ff,#c56bff,#ff6b6b)' },
    { id: 'u-galaxia', nome: 'Galáxia', preco: 0, exclusivo: 'lendario', cor: 'radial-gradient(circle,#c56bff,#2a1b6b 60%,#0b0730)' }] },
  { grupo: 'pedestal', titulo: 'Pedestais', desc: 'A base 3D onde seu avatar fica.', itens: [
    { id: 'p-padrao', nome: 'Padrão', preco: 0, cor: '#9FB3CB', cor2: '#4F6684' },
    { id: 'p-madeira', nome: 'Madeira', preco: 300, cor: '#B98352', cor2: '#6E4A22' },
    { id: 'p-marmore', nome: 'Mármore', preco: 900, cor: '#F4F4F4', cor2: '#A9A9A9' },
    { id: 'p-senac', nome: 'Laranja Senac', preco: 1200, cor: '#F7941D', cor2: '#C96F00' },
    { id: 'p-ouro', nome: 'Ouro', preco: 2200, cor: '#E7B53B', cor2: '#A87B12' },
    { id: 'p-cristal', nome: 'Cristal', preco: 0, exclusivo: 'epico', cor: '#B8F1FF', cor2: '#3AA6C9' },
    { id: 'p-lenda', nome: 'Trono lendário', preco: 0, exclusivo: 'lendario', cor: '#FFCF66', cor2: '#9B3D00' }] },
  { grupo: 'titulo', titulo: 'Títulos especiais', desc: 'Aparecem abaixo do seu nome, no lugar do título de nível.', itens: [
    { id: 't-nivel', nome: 'Título do nível', preco: 0, txt: '' },
    { id: 't-isonomia', nome: 'Guardião(ã) da Isonomia', preco: 500, txt: 'Guardião(ã) da Isonomia' },
    { id: 't-relampago', nome: 'Pregoeiro(a) Relâmpago', preco: 900, txt: 'Pregoeiro(a) Relâmpago' },
    { id: 't-edital', nome: 'Mestre(a) do Edital', preco: 1500, txt: 'Mestre(a) do Edital' },
    { id: 't-lenda', nome: 'Lenda da Resolução 1.270', preco: 3000, txt: 'Lenda da Resolução 1.270' },
    { id: 't-aovivo', nome: 'Campeã(o) ao Vivo', preco: 0, exclusivo: 'epico', txt: 'Campeã(o) ao Vivo' },
    { id: 't-temporada', nome: 'Lenda da Temporada', preco: 0, exclusivo: 'lendario', txt: 'Lenda da Temporada' }] }
];
App.REFORCOS = [
  { id: 'dica', nome: 'Dica extra', preco: 150, ic: '💡', desc: 'Uma dica a mais quando as dicas da fase acabarem.' },
  { id: 'vida', nome: 'Vida extra', preco: 200, ic: '💎', desc: 'Usada automaticamente quando suas vidas acabarem.' },
  { id: 'escudo', nome: 'Escudo de combo', preco: 250, ic: '🛡️', desc: 'Protege um combo de 3 ou mais em um erro.' }
];
App.MAX_REFORCO = 5;
const ITENS = App.ITENS = Object.fromEntries(App.LOJA.flatMap((g) => g.itens.map((i) => [i.id, { ...i, grupo: g.grupo }])));
const PADRAO_AV = App.PADRAO_AV = { base: AVATARES[0], moldura: 'm-padrao', acess: 'a-nenhum', aura: 'u-nenhuma', pedestal: 'p-padrao', titulo: 't-nivel' };

App.avatarHTML = (cfg, tam = 96) => {
  const c = { ...PADRAO_AV, ...(cfg && typeof cfg === 'object' ? cfg : {}) };
  const base = AVATARES.includes(c.base) || AVATARES_EXCLUSIVOS.includes(c.base) ? c.base : PADRAO_AV.base;
  const it = (id, grupo, padrao) => (ITENS[id] && ITENS[id].grupo === grupo ? ITENS[id] : ITENS[padrao]);
  const m = it(c.moldura, 'moldura', 'm-padrao'), a = it(c.acess, 'acess', 'a-nenhum');
  const u = it(c.aura, 'aura', 'u-nenhuma'), p = it(c.pedestal, 'pedestal', 'p-padrao');
  const moldura = m.grad ? `class="av-disco moldura-grad" style="--grad:${m.grad}"` : `class="av-disco" style="border-color:${m.cor};${m.cor2 ? `outline:3px solid ${m.cor2};` : ''}"`;
  return `<div class="avatar3d" style="--tam:${tam}px">
    ${u.cor !== 'transparent' ? `<div class="av-aura" style="background:${u.cor}"></div>` : ''}
    <div class="av-pedestal" style="background:radial-gradient(closest-side, ${p.cor}, ${p.cor2});box-shadow:0 ${Math.round(tam * .1)}px 0 -2px ${p.cor2}"></div>
    <div ${moldura}>${base}</div>
    ${a.ic ? `<span class="av-acess">${a.ic}</span>` : ''}
  </div>`;
};
App.tituloExibido = (p) => { const t = ITENS[p.avatarCfg?.titulo]; return t && t.txt ? t.txt : tituloDe(nivelDe(p.pontos)); };

// ------------------------------------------------------------ conquistas
App.CONQUISTAS = [
  { id: 'primeiro_passo', ic: '👣', nome: 'Primeiro passo', desc: 'Conclua sua primeira fase.', ok: (p) => p.stats.fasesConcluidas >= 1 },
  { id: 'perfeito', ic: '💯', nome: 'Fase perfeita', desc: 'Conclua uma fase sem errar.', ok: (p) => p.stats.perfeitas >= 1 },
  { id: 'perfeccionista', ic: '🌟', nome: 'Perfeccionista', desc: '3 estrelas em 10 fases.', ok: (p) => Object.values(p.estrelas).filter((e) => e === 3).length >= 10 },
  { id: 'combo5', ic: '🔥', nome: 'Em chamas', desc: 'Acerte 5 seguidas.', ok: (p) => p.stats.maiorCombo >= 5 },
  { id: 'combo10', ic: '☄️', nome: 'Cometa', desc: 'Acerte 10 seguidas.', ok: (p) => p.stats.maiorCombo >= 10 },
  { id: 'velocista', ic: '⚡', nome: 'Raciocínio rápido', desc: '10 acertos em menos de 5 segundos.', ok: (p) => p.stats.rapidas >= 10 },
  { id: 'relampago', ic: '🌩️', nome: 'Duelista', desc: 'Complete um duelo relâmpago.', ok: (p) => p.stats.relampagos >= 1 },
  { id: 'relampago15', ic: '🏹', nome: 'Mestre do duelo', desc: '15 acertos em um duelo relâmpago.', ok: (p) => p.relampagoRecorde >= 15 },
  { id: 'diario7', ic: '🗓️', nome: 'Disciplina', desc: 'Complete 7 desafios diários.', ok: (p) => p.stats.diarios >= 7 },
  { id: 'ofensiva7', ic: '🔥', nome: 'Semana completa', desc: 'Jogue 7 dias seguidos.', ok: (p) => p.melhorOfensiva >= 7 },
  { id: 'ofensiva30', ic: '🌋', nome: 'Chama eterna', desc: 'Jogue 30 dias seguidos.', ok: (p) => p.melhorOfensiva >= 30 },
  { id: 'sem_dica', ic: '🧠', nome: 'Por conta própria', desc: '5 fases sem usar dicas.', ok: (p) => p.stats.semDica >= 5 },
  { id: 'fenix', ic: '🐦‍🔥', nome: 'Fênix', desc: 'Vença uma fase em que tinha falhado.', ok: (p) => p.stats.fenix >= 1 },
  { id: 'estudioso', ic: '📖', nome: 'Estudioso(a)', desc: '100 respostas certas.', ok: (p) => p.stats.acertos >= 100 },
  { id: 'aovivo1', ic: '📡', nome: 'Ao vivo!', desc: 'Participe de uma disputa ao vivo.', ok: (p) => p.stats.disputas >= 1 },
  { id: 'aovivo_podio', ic: '🎤', nome: 'Pódio ao vivo', desc: 'Termine uma disputa ao vivo entre os 3 primeiros.', ok: (p) => p.stats.podiosDisputa >= 1 },
  { id: 'missoes10', ic: '🎯', nome: 'Missão cumprida', desc: 'Complete 10 missões.', ok: (p) => p.stats.missoes >= 10 },
  { id: 'baus10', ic: '🧰', nome: 'Caçador(a) de baús', desc: 'Abra 10 baús.', ok: (p) => p.stats.bausAbertos >= 10 },
  { id: 'lendario', ic: '🌟', nome: 'Sorte lendária', desc: 'Abra um baú lendário.', ok: (p) => p.stats.lendarios >= 1 },
  { id: 'div_ouro', ic: '🏅', nome: 'Divisão Ouro', desc: 'Alcance a divisão Ouro.', ok: (p) => p.pontos >= 8000 },
  { id: 'div_diamante', ic: '💎', nome: 'Divisão Diamante', desc: 'Alcance a divisão Diamante.', ok: (p) => p.pontos >= 25000 },
  { id: 'passe10', ic: '🎟️', nome: 'Passe em dia', desc: 'Chegue ao nível 10 do passe da temporada.', ok: (p) => (p.passe?.xp || 0) >= 5000 },
  { id: 'estilo', ic: '🎨', nome: 'Estilo próprio', desc: 'Tenha 5 itens de avatar além dos padrões.', ok: (p) => p.itens.filter((i) => ITENS[i] && (ITENS[i].preco > 0 || ITENS[i].exclusivo)).length >= 5 },
  { id: 'resgate', ic: '🎁', nome: 'Primeiro prêmio', desc: 'Solicite seu primeiro resgate de prêmio.', ok: (p) => p.stats.resgates >= 1 },
  ...App.TRILHAS.map((t, ti) => ({ id: 'trilha_' + t.id, ic: ['🌱', '🧭', '🗺️', '🧗', '🏔️'][ti], nome: 'Trilha concluída: ' + t.nome, desc: `Conclua todas as fases da trilha ${ti + 1}.`,
    ok: (p) => t.reinos.every((rid) => App.FASES.every((f) => (p.estrelas[`${rid}-${f}`] || 0) >= App.ESTRELAS_PARA_AVANCAR)) })),
  { id: 'todas_estrelas', ic: '🌌', nome: 'Constelação', desc: '3 estrelas em todas as fases.', ok: (p) => REINOS.every((r) => App.FASES.every((f) => p.estrelas[`${r.id}-${f}`] === 3)) },
  { id: 'especialista', ic: '🧩', nome: 'Caso resolvido', desc: 'Conclua uma fase Especialista.', ok: (p) => REINOS.some((r) => (p.estrelas[`${r.id}-4`] || 0) > 0) },
  { id: 'revisor', ic: '🔁', nome: 'Memória de elefante', desc: 'Acerte 30 questões em revisões espaçadas.', ok: (p) => (p.stats.revisoes || 0) >= 30 },
  { id: 'dominio50', ic: '📚', nome: 'Meio caminho', desc: 'Alcance 50% de domínio do conteúdo.', ok: (p) => App.dominioPct(null, p) >= 0.5 },
  { id: 'maestria', ic: '🏛️', nome: 'Maestria', desc: 'Domine 100% do conteúdo (exige revisões ao longo de semanas).', ok: (p) => App.dominioPct(null, p) >= 1 },
  { id: 'chefe', ic: '🎓', nome: 'Aprovado(a) pela Gelisete', desc: 'Passe na prova final da Gelisete.', ok: (p) => p.stats.chefeVencido >= 1 },
  { id: 'top3', ic: '🥇', nome: 'Pódio geral', desc: 'Fique entre os 3 primeiros do ranking (mín. 2.000 pontos).', ok: (p) => p.melhorPosicao > 0 && p.melhorPosicao <= 3 && p.pontos >= 2000 }
];

// ------------------------------------------------------------ níveis de acesso
App.PAPEIS = {
  participante: { nome: 'Participante', desc: 'Joga, participa de disputas, usa a loja e solicita prêmios.' },
  facilitador: { nome: 'Facilitador(a)', desc: 'Também cria e conduz disputas ao vivo e vê relatórios.' },
  gestor: { nome: 'Gestor(a)', desc: 'Também aprova resgates, cadastra prêmios, bonifica e modera participantes.' },
  admin: { nome: 'Administrador(a)', desc: 'Acesso total: configurações, marca, níveis de acesso, segurança e auditoria.' }
};
const PERM_MIN = App.PERM_MIN = {
  'disputa.conduzir': 'facilitador', 'relatorios.ver': 'facilitador',
  'resgates.gerir': 'gestor', 'premios.gerir': 'gestor', 'bonus.conceder': 'gestor', 'jogadores.moderar': 'gestor',
  'config.editar': 'admin', 'papeis.definir': 'admin', 'auditoria.ver': 'admin', 'seguranca.gerir': 'admin'
};
const ORDEM = ['participante', 'facilitador', 'gestor', 'admin'];
App.permsDoPapel = (papel) => new Set(Object.keys(PERM_MIN).filter((p) => ORDEM.indexOf(papel) >= ORDEM.indexOf(PERM_MIN[p])));
App.pode = (perm) => !!App.B?.perms?.has(perm);

// ------------------------------------------------------------ estado
App.CONFIG_PADRAO = { aviso: '', evento: { ativo: false, fator: 2, ate: '', nome: '' }, temporada: { id: 't1', nome: 'Temporada 1', fim: '', premiacao: '' }, marca: { nome: 'Senac Mato Grosso', logo: '' } };
App.PREMIOS_EXEMPLO = [
  { id: 'exemplo1', nome: 'Certificado digital "Mestre das Licitações"', descricao: 'Exemplo: edite ou exclua no painel de gestão.', custo: 3000, estoque: 50, nivelMin: 5, limite: 1, ativo: true, destaque: true, raridade: 'epico' },
  { id: 'exemplo2', nome: 'Destaque no informativo interno', descricao: 'Exemplo: edite ou exclua no painel de gestão.', custo: 6000, estoque: 5, nivelMin: 8, limite: 1, ativo: true, destaque: false, raridade: 'lendario' }
];
const S = App.S = { prog: null, unidade: '', nome: '', config: { ...App.CONFIG_PADRAO }, premios: [], resgates: { itens: [] } };

App.progressoNovo = (base) => ({
  versao: 3, pontos: 0, nivel: 1, estrelas: {}, falhas: {}, conquistas: [], som: true, voz: false, ofensiva: 0, melhorOfensiva: 0, ultimoDia: null,
  diario: { data: null }, relampagoRecorde: 0, melhorPosicao: 0, posicao: 0,
  avatarCfg: { ...PADRAO_AV, base: base || PADRAO_AV.base }, itens: ['m-padrao', 'a-nenhum', 'u-nenhuma', 'p-padrao', 't-nivel'],
  inventario: { dica: 0, vida: 0, escudo: 0 }, gastos: 0, extras: 0, bonusAplicados: [],
  baus: { comum: 0, raro: 0, epico: 0, lendario: 0 }, bausTrilha: [], login: { dia: 0, ultimo: null },
  missoes: { dia: null, diarias: [], semana: null, semanais: [], bonusDia: false }, passe: { temporada: null, xp: 0, resgatados: [] },
  divisaoMax: 0, viuAbertura: false, disputasAplicadas: [], basesExtras: [], dominio: {},
  stats: { acertos: 0, respostas: 0, perfeitas: 0, fasesConcluidas: 0, rapidas: 0, maiorCombo: 0, diarios: 0, relampagos: 0, semDica: 0, fenix: 0, coruja: 0,
    chefeVencido: 0, revisoes: 0, resgates: 0, disputas: 0, podiosDisputa: 0, missoes: 0, bausAbertos: 0, lendarios: 0 }
});
App.normalizar = (p, base) => {
  const n = App.progressoNovo(base);
  if (!p) return n;
  const r = { ...n, ...p, stats: { ...n.stats, ...(p.stats || {}) }, inventario: { ...n.inventario, ...(p.inventario || {}) }, baus: { ...n.baus, ...(p.baus || {}) } };
  r.estrelas = { ...(p.estrelas || {}) }; r.falhas = { ...(p.falhas || {}) }; r.diario = { ...(p.diario || n.diario) };
  r.conquistas = [...(p.conquistas || [])]; r.bonusAplicados = [...(p.bonusAplicados || [])]; r.bausTrilha = [...(p.bausTrilha || [])];
  r.dominio = { ...(p.dominio || {}) };
  r.disputasAplicadas = [...(p.disputasAplicadas || [])]; r.basesExtras = [...(p.basesExtras || [])];
  r.login = { ...n.login, ...(p.login || {}) }; r.passe = { ...n.passe, ...(p.passe || {}), resgatados: [...(p.passe?.resgatados || [])] };
  r.missoes = { ...n.missoes, ...(p.missoes || {}), diarias: (p.missoes?.diarias || []).map((m) => ({ ...m })), semanais: (p.missoes?.semanais || []).map((m) => ({ ...m })) };
  r.itens = [...new Set([...n.itens, ...(p.itens || [])])];
  r.avatarCfg = { ...n.avatarCfg, ...(p.avatarCfg || {}) };
  if (!p.avatarCfg && typeof p.avatar === 'string' && AVATARES.includes(p.avatar)) r.avatarCfg.base = p.avatar;
  return r;
};
// ------------------------------------------------------------ domínio do conteúdo (revisão espaçada)
// Cada questão tem um nível de domínio de 0 a 5. Um acerto só sobe o nível quando a questão está "vencida"
// (chegou o dia da revisão); um erro derruba o nível e agenda revisão para amanhã. Dominar 100% leva semanas.
App.INTERVALOS = [0, 1, 3, 7, 14, 30];
App.MAX_DOMINIO = 5;
App.idQuestao = (q) => { let h = 5381; const t = q.q; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return 'q' + (h >>> 0).toString(36); };
App.todasQuestoes = () => REINOS.flatMap((r) => r.questoes.map((q) => ({ ...q, reino: r })));
App.registrarDominio = (q, certo, p = S.prog) => {
  const id = App.idQuestao(q); const d = p.dominio[id] || { n: 0, prox: null, erros: 0 };
  const vencida = !d.prox || d.prox <= App.hoje();
  if (certo) {
    if (vencida) { d.n = Math.min(App.MAX_DOMINIO, d.n + 1); d.prox = App.emDias(App.INTERVALOS[d.n]); if (d.n > 1) p.stats.revisoes = (p.stats.revisoes || 0) + 1; }
  } else { d.n = Math.max(0, d.n - 2); d.erros = (d.erros || 0) + 1; d.prox = App.emDias(1); }
  p.dominio[id] = d; return d;
};
App.nivelDominio = (q, p = S.prog) => p.dominio[App.idQuestao(q)]?.n || 0;
App.dominioPct = (lista, p = S.prog) => {
  const qs = lista || App.todasQuestoes(); if (!qs.length) return 0;
  return qs.reduce((a, q) => a + Math.min(App.MAX_DOMINIO, p.dominio?.[App.idQuestao(q)]?.n || 0), 0) / (qs.length * App.MAX_DOMINIO);
};
App.revisoesPendentes = (p = S.prog) => App.todasQuestoes().filter((q) => { const d = p.dominio[App.idQuestao(q)]; return d && d.n < App.MAX_DOMINIO && d.prox && d.prox <= App.hoje(); });
App.totalEstrelas = (p = S.prog) => Object.values(p.estrelas).reduce((a, b) => a + b, 0);
App.linhaRanking = (p, uni) => ({ nome: App.B.modo === 'artefato' ? '' : S.nome, unidade: uni || '', avatar: p.avatarCfg, titulo: App.tituloExibido(p), pontos: p.pontos,
  nivel: nivelDe(p.pontos), conquistas: p.conquistas.length, estrelas: App.totalEstrelas(p), atualizado: Date.now() });
App.reservado = () => S.resgates.itens.filter((i) => !['recusado', 'cancelado'].includes(i.status)).reduce((a, i) => a + (Number(i.custo) || 0), 0);
App.saldo = () => Math.max(0, S.prog.pontos + (S.prog.extras || 0) - (S.prog.gastos || 0) - App.reservado());
App.eventoAtivo = () => { const e = S.config.evento || {}; return e.ativo && Number(e.fator) > 1 && (!e.ate || App.hoje() <= e.ate) ? Number(e.fator) : 1; };

let salvarTimer = null;
App.salvar = (imediato = false) => {
  if (!S.prog) return;
  S.prog.nivel = nivelDe(S.prog.pontos);
  clearTimeout(salvarTimer);
  const f = () => App.B.salvar(S.prog, S.unidade);
  if (imediato) return f();
  salvarTimer = setTimeout(f, 600);
};

// ------------------------------------------------------------ som
let audioCtx = null;
App.som = (tipo) => {
  if (!S.prog || !S.prog.som) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const notas = { acerto: [660, 880], erro: [220, 165], combo: [660, 880, 1100], nivel: [523, 659, 784, 1046], clique: [520], fim: [523, 784, 1046],
      conquista: [784, 988, 1318], moeda: [988, 1318], bau: [392, 523, 659, 784, 1046], tique: [1200], gongo: [196, 262, 330] }[tipo] || [440];
    notas.forEach((f, i) => {
      const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
      o.type = tipo === 'erro' ? 'sawtooth' : 'triangle'; o.frequency.value = f;
      const t = audioCtx.currentTime + i * 0.09;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(tipo === 'tique' ? 0.05 : 0.16, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + 0.25);
    });
  } catch { /* sem áudio */ }
};

// ------------------------------------------------------------ Gelisete: retrato, expressões, voz e vídeo
const EXPRESSOES = { neutra: 'img/gelisete-neutra.webp', feliz: 'img/gelisete-feliz.webp', vibra: 'img/gelisete-vibra.webp',
  fala: 'img/gelisete-fala.webp', hmm: 'img/gelisete-hmm.webp', sorriso: 'img/gelisete-sorriso.webp' };
App.EXPRESSOES = EXPRESSOES;
// Na versão em arquivo único, as mídias vêm embutidas em window.MIDIAS; senão, usa o caminho do arquivo.
App.midia = (caminho) => (window.MIDIAS && window.MIDIAS[caminho]) || caminho;
App.precarregarGelisete = () => Object.values(EXPRESSOES).forEach((src) => { const i = new Image(); i.src = App.midia(src); });
function expressao(nome) { const img = $('#mentor-img'); const alvo = EXPRESSOES[nome] && App.midia(EXPRESSOES[nome]); if (img && alvo && img.getAttribute('src') !== alvo) img.src = alvo; }
App.expressao = expressao;

let tts = null;
App.prepararVoz = async () => {
  try { if (window.claude?.use) tts = await window.claude.use('tts'); } catch { tts = null; }
  const temVoz = !!tts || 'speechSynthesis' in window;
  $('#btn-voz').hidden = !temVoz;
};
function vozPtBR() {
  const vs = window.speechSynthesis?.getVoices?.() || [];
  return vs.find((v) => /pt[-_]BR/i.test(v.lang) && /female|mulher|francisca|maria|luciana|vit[oó]ria/i.test(v.name)) || vs.find((v) => /pt[-_]BR/i.test(v.lang)) || vs.find((v) => /^pt/i.test(v.lang));
}
App.dizer = (texto) => {
  if (!S.prog?.voz || !texto) return;
  if (tts) { tts.speak(texto, { language: 'pt-BR', voice: 'airy' }).catch(() => {}); return; }
  if ('speechSynthesis' in window) {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texto); u.lang = 'pt-BR'; const v = vozPtBR(); if (v) u.voice = v; u.rate = 1.02; u.pitch = 1.05;
    speechSynthesis.speak(u);
  }
};
App.calar = () => { try { tts?.stop(); } catch { /* ignore */ } try { window.speechSynthesis?.cancel(); } catch { /* ignore */ } };

let falaTimer = null, digitarTimer = null;
App.falar = (texto, humor = null, duracao = 9000) => {
  if ($('#mentor').hidden) return;
  const alvo = $('#mentor-fala'); const b = $('#mentor-balao');
  b.classList.remove('oculto'); clearInterval(digitarTimer); clearTimeout(falaTimer);
  const fig = $('#mentor-figura'); fig.classList.remove('g-feliz', 'g-triste'); if (humor) fig.classList.add('g-' + humor);
  expressao(humor === 'feliz' ? sortear(['feliz', 'vibra']) : humor === 'triste' ? 'hmm' : 'fala');
  // efeito de digitação
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduzido) alvo.textContent = texto;
  else { let i = 0; alvo.textContent = ''; digitarTimer = setInterval(() => { i += 2; alvo.textContent = texto.slice(0, i); if (i >= texto.length) { clearInterval(digitarTimer); if (!humor) expressao('sorriso'); } }, 18); }
  App.dizer(texto);
  if (duracao) falaTimer = setTimeout(() => { b.classList.add('oculto'); fig.classList.remove('g-feliz', 'g-triste'); expressao('neutra'); }, duracao);
};
App.abrirApresentacao = () => {
  const c = App.modal(`<div class="video-gelisete"><video id="video-abertura" src="${App.midia('media/abertura.mp4')}" poster="${App.midia('media/abertura-capa.webp')}" controls playsinline preload="metadata"></video></div>
    <h2>Uma mensagem da Gelisete</h2><p>Sua mentora na Academia de Licitações.</p>
    <div class="modal-botoes"><button class="btn btn-pri" data-fechar>Vamos começar!</button></div>`, 'largo');
  const v = $('#video-abertura'); v.play().catch(() => {});
  c.onclick = (e) => { if (e.target.closest('[data-fechar]')) { v.pause(); App.fecharModal(); } };
  if (S.prog && !S.prog.viuAbertura) { S.prog.viuAbertura = true; App.salvar(); }
};

// ------------------------------------------------------------ UI genérica
App.mostrarTela = (id) => {
  App.$$('.tela').forEach((t) => t.classList.toggle('ativa', t.id === 'tela-' + id));
  App.$$('#abas button').forEach((b) => b.classList.toggle('ativo', b.dataset.ir === id));
  const imersiva = id === 'login' || id === 'quiz' || id === 'palco';
  $('#barra').hidden = imersiva; $('#hud').hidden = imersiva;
  $('#mentor').hidden = id === 'login' || id === 'palco';
  document.body.dataset.tela = id;
  window.scrollTo(0, 0);
  App.telas[id]?.();
  setTimeout(proximaDaFila, 400);
};
App.toast = (txt, tipo = '') => {
  const box = $('#toasts'); while (box.children.length >= 4) box.firstChild.remove();
  const t = document.createElement('div'); t.className = 'toast ' + tipo; t.textContent = txt; box.appendChild(t); setTimeout(() => t.remove(), 3600);
};
App.modal = (html, classe = '') => { const c = $('#modal-caixa'); c.onclick = null; c.className = 'modal-caixa ' + classe; c.innerHTML = html; $('#modal').hidden = false; return c; };
App.fecharModal = () => { const v = $('#modal video'); if (v) v.pause(); $('#modal').hidden = true; $('#modal-caixa').onclick = null; setTimeout(proximaDaFila, 350); };
// janelas que esperam a vez: só abrem quando não há outra aberta e a pessoa não está num desafio
const filaModal = [];
function proximaDaFila() {
  if (!filaModal.length || !$('#modal').hidden || ['quiz', 'palco', 'login'].includes(document.body.dataset.tela)) return;
  const f = filaModal.shift(); if (f() === false) proximaDaFila();
}
App.quandoLivre = (fn) => { filaModal.push(fn); setTimeout(proximaDaFila, 50); };
App.confirmar = (titulo, texto, ok = 'Confirmar') => new Promise((res) => {
  const c = App.modal(`<h2>${esc(titulo)}</h2><p>${esc(texto)}</p><div class="modal-botoes"><button class="btn btn-sec" data-r="0">Cancelar</button><button class="btn btn-pri" data-r="1">${esc(ok)}</button></div>`);
  c.onclick = (e) => { const r = e.target.closest('[data-r]'); if (!r) return; App.fecharModal(); res(r.dataset.r === '1'); };
});
App.pontosVoando = (txt, el) => {
  const r = el.getBoundingClientRect(); const d = document.createElement('div');
  d.className = 'pontos-voando'; d.textContent = txt; d.style.left = (r.left + r.width / 2 - 30) + 'px'; d.style.top = r.top + 'px';
  document.body.appendChild(d); setTimeout(() => d.remove(), 1000);
};
App.confete = (qtd = 120) => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = $('#confete'); const ctx = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const cores = ['#004A8D', '#F7941D', '#0072BC', '#FFD36B', '#1E9E62', '#9B5BEA'];
  const ps = Array.from({ length: qtd }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * .5, vx: (Math.random() - .5) * 4, vy: 2 + Math.random() * 4, r: 3 + Math.random() * 5, c: sortear(cores), a: Math.random() * 6 }));
  let q = 0;
  (function anim() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    ps.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy += .05; p.a += .1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore(); });
    if (++q < 200) requestAnimationFrame(anim); else ctx.clearRect(0, 0, cv.width, cv.height);
  })();
};

// ------------------------------------------------------------ progressão (comum a todos os modos)
App.registrarDia = () => {
  const p = S.prog, d = App.hoje(); if (p.ultimoDia === d) return;
  p.ofensiva = p.ultimoDia === App.ontem() ? p.ofensiva + 1 : 1;
  p.melhorOfensiva = Math.max(p.melhorOfensiva, p.ofensiva); p.ultimoDia = d;
  if (p.ofensiva > 1) App.toast(`Ofensiva de ${p.ofensiva} dias seguidos!`);
};
App.ganharPontos = (qtd) => {
  const p = S.prog; const antes = nivelDe(p.pontos); p.pontos = Math.max(0, p.pontos + qtd); const depois = nivelDe(p.pontos);
  if (depois > antes) setTimeout(() => { App.som('nivel'); App.confete(160); App.toast(`Nível ${depois}: ${tituloDe(depois)}`); App.falar(`Parabéns! Você chegou ao nível ${depois}: ${tituloDe(depois)}.`, 'feliz'); }, 300);
  App.ganchos.pontos.forEach((f) => f(qtd));
};
App.evento = (tipo, n = 1) => App.ganchos.evento.forEach((f) => f(tipo, n));
App.verificarConquistas = () => {
  const p = S.prog;
  const novas = App.CONQUISTAS.filter((c) => !p.conquistas.includes(c.id) && c.ok(p));
  novas.forEach((c, i) => { p.conquistas.push(c.id); setTimeout(() => { App.som('conquista'); App.toast(`Conquista: ${c.ic} ${c.nome}`, 'ouro'); }, 600 * i); });
  if (novas.length) App.salvar();
  return novas;
};
App.aplicarBonus = async () => {
  let lista = []; try { lista = await App.B.meusBonus(); } catch { return; }
  let mudou = false;
  for (const b of lista || []) {
    if (!b || !b.id || S.prog.bonusAplicados.includes(b.id)) continue;
    S.prog.bonusAplicados.push(b.id); App.ganharPontos(Number(b.pts) || 0); mudou = true;
    if (b.disputa) { S.prog.stats.disputas++; if (b.pos <= 3) S.prog.stats.podiosDisputa++; }
    App.toast(`${b.pts > 0 ? 'Você recebeu' : 'Ajuste de pontos'}: ${b.pts > 0 ? '+' : ''}${fmt(b.pts)} (${b.motivo || 'administração'})`);
  }
  if (mudou) { App.verificarConquistas(); App.salvar(); App.atualizarHud?.(); }
};

// ================================================================== BACKENDS
// Interface comum: iniciar, nomes, carregarPerfil, salvar, ranking, config/salvarConfig, premios..., resgates..., bonus...,
// jogadoresAdmin, moderar, definirPapel, auditar/auditoria, seguranca, historicoDisputas, aoVivo{...}, sair.
let moderados = new Set();
App.moderados = () => moderados;

// ---------- 1) Artefato do claude.ai ----------
const Art = App.Art = {
  modo: 'artefato', db: null, user: null, id: null, papel: 'participante', perms: new Set(), nomeConta: '', sample: null,
  disponivel: () => !!(window.claude && typeof window.claude.use === 'function'),
  async iniciar() {
    if (!this.disponivel()) return false;
    try {
      return await prazo((async () => {
        this.db = await window.claude.use('db'); this.user = await window.claude.use('user');
        if (!this.db || !this.user) return false;
        this.id = await this.user.id(); if (!this.id) return false;
        const admin = !!((await this.user.isOwner()) || (await this.user.canEdit()));
        let papel = admin ? 'admin' : 'participante';
        if (!admin) { try { const s = await prazo(this.db.doc('papeis/' + this.id).get(), 5000); if (s.exists && s.data().papel === 'facilitador') papel = 'facilitador'; } catch { /* participante */ } }
        this.papel = papel; this.perms = App.permsDoPapel(papel);
        try { this.nomeConta = (await this.user.me())?.name || ''; } catch { this.nomeConta = ''; }
        window.claude.use('sample').then((s) => { this.sample = s; }).catch(() => {});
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
    const linha = App.linhaRanking(prog, uni);
    this.fila = this.fila.then(async () => {
      await this.db.collection('data/users/' + this.id).doc('progresso').set(copia);
      if (!moderados.has(this.id)) await this.db.doc('ranking/' + this.id).set(linha);
    }).catch(() => App.toast('Não foi possível salvar agora. Tentaremos de novo na próxima ação.'));
    return this.fila;
  },
  async ranking() {
    const [q, mod] = await Promise.all([prazo(this.db.collection('ranking').get()), prazo(this.db.collection('moderacao').get()).catch(() => ({ docs: [] }))]);
    moderados = new Set(mod.docs.filter((d) => d.data().removido).map((d) => d.id));
    return q.docs.map((d) => ({ ...d.data(), id: d.id }));
  },
  async config() {
    const [g, m] = await Promise.all([prazo(this.db.doc('config/geral').get()), prazo(this.db.doc('config/marca').get()).catch(() => null)]);
    const c = g.exists ? { ...g.data() } : {};
    if (m?.exists) c.marca = { ...m.data() };
    return c;
  },
  async salvarConfig(c) { const { marca, ...geral } = c; await this.db.doc('config/geral').set(geral); if (marca) await this.db.doc('config/marca').set(marca); await this.auditar('config-alterada', '', 'Aviso, evento, temporada ou marca'); },
  async premios() { const q = await prazo(this.db.collection('premios').get()); return q.docs.map((d) => ({ ...d.data(), id: d.id })); },
  async salvarPremio(p) { await this.db.doc('premios/' + p.id).set(p); await this.auditar('premio-salvo', p.id, p.nome); },
  async excluirPremio(id) { await this.db.doc('premios/' + id).delete(); await this.auditar('premio-excluido', id, ''); },
  async meusResgates() { const s = await prazo(this.db.doc('resgates/' + this.id).get()); return s.exists ? { itens: [...(s.data().itens || [])] } : { itens: [] }; },
  salvarMeusResgates(doc) { return this.db.doc('resgates/' + this.id).set(doc); },
  async todosResgates() { const q = await prazo(this.db.collection('resgates').get()); return q.docs.map((d) => ({ uid: d.id, itens: [...(d.data().itens || [])] })); },
  async salvarResgatesDe(uid, doc, premioAprovado, item) {
    if (premioAprovado) {
      const s = await this.db.doc('premios/' + premioAprovado).get();
      if (s.exists) {
        const p = { ...s.data() };
        if ((p.estoque || 0) <= 0) throw new Error(`Sem estoque de "${p.nome}".`);
        p.estoque -= 1; await this.db.doc('premios/' + premioAprovado).set(p);
      }
    }
    await this.db.doc('resgates/' + uid).set(doc);
    if (item) await this.auditar('resgate-' + item.status, uid, item.nome + (item.obs ? ' — ' + item.obs : ''));
  },
  async meusBonus() { const s = await prazo(this.db.doc('bonus/' + this.id).get()); return s.exists ? [...(s.data().itens || [])] : []; },
  async concederBonus(uid, item) {
    const s = await this.db.doc('bonus/' + uid).get();
    const itens = s.exists ? [...(s.data().itens || [])] : [];
    itens.push(item); await this.db.doc('bonus/' + uid).set({ itens });
    await this.auditar('bonus-concedido', uid, `${item.pts} pts — ${item.motivo}`);
  },
  async jogadoresAdmin() {
    const [lista, papeis] = await Promise.all([this.ranking(), prazo(this.db.collection('papeis').get()).catch(() => ({ docs: [] }))]);
    const pp = Object.fromEntries(papeis.docs.map((d) => [d.id, d.data().papel]));
    return lista.map((j) => ({ ...j, removido: moderados.has(j.id), papel: j.id === this.id ? this.papel : (pp[j.id] || 'participante') }));
  },
  async moderar(uid, removido) {
    await this.db.doc('moderacao/' + uid).set({ removido, em: Date.now() });
    if (removido) moderados.add(uid); else moderados.delete(uid);
    await this.auditar(removido ? 'retirado-ranking' : 'restaurado-ranking', uid, '');
  },
  papeisPermitidos: ['participante', 'facilitador'],
  async definirPapel(uid, papel) { await this.db.doc('papeis/' + uid).set({ papel, em: Date.now() }); await this.auditar('papel-alterado', uid, papel); },
  async auditar(acao, alvo = '', detalhe = '') {
    if (this.papel !== 'admin') return;
    try { await this.db.doc('auditoria/' + Date.now() + '-' + novoId()).set({ em: new Date().toISOString(), quem: S.nome || this.nomeConta, uid: this.id, acao, alvo: String(alvo).slice(0, 120), detalhe: String(detalhe).slice(0, 300) }); } catch { /* sem auditoria */ }
  },
  async auditoria() {
    let q;
    try { q = await prazo(this.db.collection('auditoria').orderBy('em', 'desc').limit(300).get()); }
    catch { q = await prazo(this.db.collection('auditoria').get()); }
    return q.docs.map((d) => d.data()).sort((a, b) => String(b.em).localeCompare(String(a.em))).slice(0, 300);
  },
  async seguranca() { return null; },
  async historicoDisputas() { const q = await prazo(this.db.collection('disputas').get()); return q.docs.map((d) => d.data()).filter((d) => d.fase === 'fim').sort((a, b) => (b.atualizado || 0) - (a.atualizado || 0)).slice(0, 50); },
  async sair() {}
};

// ---------- 2) Servidor Node (Microsoft Entra ID ou PIN de testes) ----------
async function api(metodo, url, corpo) {
  const h = { 'X-Jogo': '1' }; if (corpo) h['Content-Type'] = 'application/json';
  const r = await fetch(url, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined, credentials: 'same-origin' });
  if (!(r.headers.get('content-type') || '').includes('application/json')) throw Object.assign(new Error('sem API'), { semApi: true });
  const d = await r.json();
  if (!r.ok) throw Object.assign(new Error(d.erro || 'Erro'), { status: r.status });
  return d;
}
App.api = api;
const Srv = App.Srv = {
  modo: 'servidor', id: null, papel: 'participante', perms: new Set(), nomeConta: '', info: null,
  async iniciar() {
    if (location.protocol === 'file:') return false;
    try { this.info = await prazo(api('GET', '/api/me'), 6000); } catch { return false; }
    this.aplicar(); return true;
  },
  aplicar() { const j = this.info.jogador; this.id = j?.id || null; this.papel = j?.papel || 'participante'; this.perms = new Set(j?.permissoes || []); this.nomeConta = j?.nome || ''; },
  async loginPin(nome, uni, pin) { await api('POST', '/api/login-pin', { nome, unidade: uni, pin }); this.info = await api('GET', '/api/me'); this.aplicar(); },
  async nomes() { return {}; },
  async carregarPerfil() { try { const d = await api('GET', '/api/progresso'); return { ok: true, progresso: d.progresso, unidade: d.unidade }; } catch { return { ok: false }; } },
  async salvar(prog, uni) {
    try {
      const r = await api('PUT', '/api/progresso', { progresso: prog, unidade: uni, titulo: App.tituloExibido(prog) });
      if (r.limitado && S.prog) { S.prog.pontos = r.pontos; App.toast('Seus pontos foram ajustados pela verificação de segurança.'); App.atualizarHud?.(); }
    } catch (e) { if (e.status === 401) App.toast('Sua sessão expirou. Entre novamente.'); }
  },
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
  papeisPermitidos: ['participante', 'facilitador', 'gestor', 'admin'],
  definirPapel(uid, papel) { return api('PUT', '/api/admin/jogador/' + encodeURIComponent(uid), { papel }); },
  bloquear(uid, bloqueado) { return api('PUT', '/api/admin/jogador/' + encodeURIComponent(uid), { bloqueado }); },
  async auditar() { /* o servidor registra sozinho */ },
  async auditoria() { return (await api('GET', '/api/admin/auditoria')).itens; },
  seguranca() { return api('GET', '/api/admin/seguranca'); },
  salvarSeguranca(c) { return api('PUT', '/api/admin/seguranca', c); },
  async historicoDisputas() { return (await api('GET', '/api/admin/disputas')).disputas; },
  async sair() { try { await api('POST', '/api/logout'); } catch { /* ignore */ } }
};

// ---------- 3) Local (arquivo aberto no navegador): demonstração ----------
const hashLocal = (s) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(16); };
const Loc = App.Loc = {
  modo: 'local', id: null, papel: 'admin', perms: App.permsDoPapel('admin'), nomeConta: '',
  jog: () => LS.get('slm2_jogadores', {}),
  async iniciar() { const s = LS.get('slm2_sessao'); if (s && this.jog()[s]) { this.id = s; this.nomeConta = this.jog()[s].nome; } return true; },
  async loginPin(nome, uni, pin) {
    const js = this.jog(); const id = 'loc:' + App.chave(nome);
    if (js[id] && js[id].pin !== hashLocal(pin)) throw new Error('Este nome já está em uso neste navegador e o PIN não confere.');
    js[id] = js[id] || { id, nome, unidade: uni, pin: hashLocal(pin), pontos: 0 };
    LS.set('slm2_jogadores', js); LS.set('slm2_sessao', id); this.id = id; this.nomeConta = js[id].nome;
  },
  async nomes() { return {}; },
  async carregarPerfil() { const j = this.jog()[this.id] || {}; return { ok: true, progresso: LS.get('slm2_prog_' + this.id), unidade: j.unidade || '' }; },
  async salvar(prog, uni) {
    LS.set('slm2_prog_' + this.id, { ...prog, unidade: uni });
    const js = this.jog(); if (js[this.id]) { Object.assign(js[this.id], App.linhaRanking(prog, uni), { nome: js[this.id].nome }); LS.set('slm2_jogadores', js); }
  },
  async ranking() { return Object.values(this.jog()).filter((j) => !j.removido).map(({ pin, ...j }) => j); },
  async config() { return LS.get('slm2_config', null); },
  async salvarConfig(c) { LS.set('slm2_config', c); this.auditar('config-alterada', '', ''); },
  async premios() { return Object.values(LS.get('slm2_premios', Object.fromEntries(App.PREMIOS_EXEMPLO.map((p) => [p.id, p])))); },
  async salvarPremio(p) { const m = Object.fromEntries((await this.premios()).map((x) => [x.id, x])); m[p.id] = p; LS.set('slm2_premios', m); this.auditar('premio-salvo', p.id, p.nome); },
  async excluirPremio(id) { const m = Object.fromEntries((await this.premios()).map((x) => [x.id, x])); delete m[id]; LS.set('slm2_premios', m); this.auditar('premio-excluido', id, ''); },
  async meusResgates() { return LS.get('slm2_resgates', {})[this.id] || { itens: [] }; },
  async salvarMeusResgates(doc) { const r = LS.get('slm2_resgates', {}); r[this.id] = doc; LS.set('slm2_resgates', r); },
  async todosResgates() { return Object.entries(LS.get('slm2_resgates', {})).map(([uid, d]) => ({ uid, itens: d.itens })); },
  async salvarResgatesDe(uid, doc, premioAprovado, item) {
    if (premioAprovado) { const ps = await this.premios(); const p = ps.find((x) => x.id === premioAprovado); if (p) { if (p.estoque <= 0) throw new Error(`Sem estoque de "${p.nome}".`); p.estoque--; await this.salvarPremio(p); } }
    const r = LS.get('slm2_resgates', {}); r[uid] = doc; LS.set('slm2_resgates', r);
    if (item) this.auditar('resgate-' + item.status, uid, item.nome);
  },
  async meusBonus() { return LS.get('slm2_bonus', {})[this.id] || []; },
  async concederBonus(uid, item) { const b = LS.get('slm2_bonus', {}); (b[uid] = b[uid] || []).push(item); LS.set('slm2_bonus', b); this.auditar('bonus-concedido', uid, `${item.pts} pts`); },
  async jogadoresAdmin() { return Object.values(this.jog()).map(({ pin, ...j }) => ({ ...j, papel: j.id === this.id ? 'admin' : (j.papel || 'participante') })); },
  async moderar(uid, removido) { const js = this.jog(); if (js[uid]) { js[uid].removido = removido; LS.set('slm2_jogadores', js); } this.auditar(removido ? 'retirado-ranking' : 'restaurado-ranking', uid, ''); },
  papeisPermitidos: ['participante', 'facilitador', 'gestor', 'admin'],
  async definirPapel(uid, papel) { const js = this.jog(); if (js[uid]) { js[uid].papel = papel; LS.set('slm2_jogadores', js); } this.auditar('papel-alterado', uid, papel); },
  auditar(acao, alvo = '', detalhe = '') { const a = LS.get('slm2_auditoria', []); a.push({ em: new Date().toISOString(), quem: S.nome, acao, alvo, detalhe }); LS.set('slm2_auditoria', a.slice(-500)); },
  async auditoria() { return LS.get('slm2_auditoria', []).slice().reverse(); },
  async seguranca() { return null; },
  async historicoDisputas() { return LS.get('slm2_disputas', []).slice().reverse(); },
  async sair() { LS.del('slm2_sessao'); this.id = null; }
};
App.B = Loc;
})();
