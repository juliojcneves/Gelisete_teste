/* =====================================================================
 * Disputa ao vivo: motor (regras, pontuação, placar) e gerador de perguntas.
 * Usado pelo navegador (artefato e modo local) e pelo servidor Node.
 * Não acessa rede nem tela: tudo é função pura sobre o objeto "sala".
 * ===================================================================== */
(function (raiz, fabrica) {
  const m = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else raiz.Disputa = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LIMITE_JOGADORES = 50;
  const TEMPOS = [10, 15, 20, 30, 45];
  const PONTOS_MAX = 1000;          // resposta certa instantânea
  const BONUS_SEQUENCIA = 100;      // por acerto seguido, a partir do 2º
  const BONUS_SEQUENCIA_MAX = 500;

  const limpar = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

  // ------------------------------------------------------------------ sala
  function criarSala({ pin, hostId, hostNome, titulo, perguntas, tempo }) {
    return {
      pin: String(pin), hostId, hostNome: limpar(hostNome, 60), titulo: limpar(titulo, 80) || 'Disputa ao vivo',
      tempo: TEMPOS.includes(Number(tempo)) ? Number(tempo) : 20,
      perguntas: perguntas.map(normalizarPergunta).filter(Boolean),
      fase: 'lobby', idx: -1, inicioQ: 0, criada: Date.now(), versao: 1,
      jogadores: {}, ordem: []
    };
  }
  function gerarPin() { return String(Math.floor(100000 + Math.random() * 900000)); }

  function entrar(sala, uid, nome, avatar) {
    if (sala.jogadores[uid]) { sala.jogadores[uid].nome = limpar(nome, 24) || sala.jogadores[uid].nome; return { ok: true }; }
    if (sala.fase === 'fim') return { ok: false, erro: 'Esta disputa já terminou.' };
    if (sala.ordem.length >= LIMITE_JOGADORES) return { ok: false, erro: `Sala cheia: o limite é de ${LIMITE_JOGADORES} participantes.` };
    const apelido = limpar(nome, 24);
    if (apelido.length < 2) return { ok: false, erro: 'Informe um apelido com pelo menos 2 letras.' };
    if (Object.values(sala.jogadores).some((j) => j.nome.toLowerCase() === apelido.toLowerCase())) return { ok: false, erro: 'Já existe alguém com esse apelido na sala.' };
    sala.jogadores[uid] = { nome: apelido, avatar: avatar || null, pts: 0, seq: 0, acertos: 0, resp: {}, ultimo: 0 };
    sala.ordem.push(uid); sala.versao++;
    return { ok: true };
  }
  function remover(sala, uid) { if (sala.jogadores[uid]) { delete sala.jogadores[uid]; sala.ordem = sala.ordem.filter((x) => x !== uid); sala.versao++; } }

  function iniciarPergunta(sala, agora) {
    if (sala.idx + 1 >= sala.perguntas.length) { sala.fase = 'fim'; sala.versao++; return false; }
    sala.idx++; sala.fase = 'pergunta'; sala.inicioQ = agora; sala.versao++;
    return true;
  }
  const pontosPor = (ms, tempoSeg) => Math.round(PONTOS_MAX * (1 - Math.min(1, Math.max(0, ms / (tempoSeg * 1000))) / 2));

  // ms = tempo que o participante levou (medido pelo servidor, ou informado pelo navegador no artefato)
  function responder(sala, uid, qi, op, ms) {
    const j = sala.jogadores[uid];
    if (!j || sala.fase !== 'pergunta' || qi !== sala.idx || j.resp[qi]) return null;
    const p = sala.perguntas[qi];
    const t = Math.min(sala.tempo * 1000, Math.max(0, Math.round(Number(ms) || 0)));
    const opcao = Number(op);
    if (!Number.isInteger(opcao) || opcao < 0 || opcao >= p.op.length) return null;
    const certo = opcao === p.r;
    let ganho = 0;
    if (certo) { j.seq++; j.acertos++; ganho = pontosPor(t, sala.tempo) + Math.min(BONUS_SEQUENCIA_MAX, BONUS_SEQUENCIA * Math.max(0, j.seq - 1)); }
    else j.seq = 0;
    j.pts += ganho; j.ultimo = ganho;
    j.resp[qi] = { op: opcao, ms: t, certo, ganho };
    sala.versao++;
    return j.resp[qi];
  }
  // quem não respondeu dentro do tempo perde a sequência
  function revelar(sala) {
    if (sala.fase !== 'pergunta') return;
    for (const j of Object.values(sala.jogadores)) if (!j.resp[sala.idx]) { j.seq = 0; j.ultimo = 0; }
    sala.fase = 'resultado'; sala.versao++;
  }
  function encerrar(sala) { sala.fase = 'fim'; sala.versao++; }

  const respostasDaVez = (sala) => Object.values(sala.jogadores).filter((j) => j.resp[sala.idx]).length;
  const todosResponderam = (sala) => sala.ordem.length > 0 && respostasDaVez(sala) >= sala.ordem.length;
  const tempoEsgotado = (sala, agora) => sala.fase === 'pergunta' && agora - sala.inicioQ >= sala.tempo * 1000 + 300;

  function placar(sala) {
    return sala.ordem.map((uid) => ({ uid, ...sala.jogadores[uid] }))
      .sort((a, b) => b.pts - a.pts || b.acertos - a.acertos)
      .map((j, i) => ({ uid: j.uid, nome: j.nome, avatar: j.avatar, pts: j.pts, seq: j.seq, acertos: j.acertos, ultimo: j.ultimo, pos: i + 1 }));
  }

  // O que todos podem ver. A resposta certa só aparece depois do tempo.
  function publico(sala) {
    const p = sala.perguntas[sala.idx];
    const revelada = sala.fase === 'resultado' || sala.fase === 'fim';
    const base = { pin: sala.pin, titulo: sala.titulo, hostId: sala.hostId, hostNome: sala.hostNome, fase: sala.fase, idx: sala.idx,
      total: sala.perguntas.length, tempo: sala.tempo, inicioQ: sala.inicioQ, versao: sala.versao, limite: LIMITE_JOGADORES,
      participantes: sala.ordem.map((uid) => ({ uid, nome: sala.jogadores[uid].nome, avatar: sala.jogadores[uid].avatar })),
      respondidas: sala.fase === 'pergunta' ? respostasDaVez(sala) : 0 };
    if (p && sala.fase !== 'lobby') {
      base.pergunta = { tipo: p.tipo, q: p.q, op: p.op, tema: p.tema || '' };
      if (revelada && sala.fase !== 'fim') {
        base.pergunta.r = p.r; base.pergunta.exp = p.exp;
        base.distribuicao = p.op.map((_, i) => Object.values(sala.jogadores).filter((j) => j.resp[sala.idx]?.op === i).length);
        base.minhas = Object.fromEntries(sala.ordem.map((uid) => [uid, sala.jogadores[uid].resp[sala.idx] || null]));
      }
    }
    if (sala.fase !== 'lobby' && sala.fase !== 'pergunta') base.placar = placar(sala);
    return base;
  }

  // ------------------------------------------------------------------ perguntas
  function normalizarPergunta(p) {
    if (!p || typeof p !== 'object') return null;
    const tipo = p.tipo === 'vf' ? 'vf' : 'mc';
    let op = Array.isArray(p.op) ? p.op.map((o) => limpar(o, 140)).filter(Boolean) : [];
    let r = p.r;
    if (tipo === 'vf') { op = ['Verdadeiro', 'Falso']; r = typeof r === 'boolean' ? (r ? 0 : 1) : Number(r) === 0 ? 0 : 1; }
    else { r = Number(r); if (op.length < 2 || op.length > 6 || !Number.isInteger(r) || r < 0 || r >= op.length) return null; }
    const q = limpar(p.q, 360); if (q.length < 10) return null;
    return { tipo, q, op, r, exp: limpar(p.exp, 400), tema: limpar(p.tema, 60), dif: Number(p.dif) || 0, origem: p.origem || 'banco' };
  }

  const DIFICULDADES = {
    facil: { nome: 'Fácil', difs: [1], desc: 'conceitos básicos e definições diretas' },
    medio: { nome: 'Médio', difs: [1, 2], desc: 'aplicação dos conceitos em situações comuns' },
    dificil: { nome: 'Difícil', difs: [2, 3], desc: 'casos práticos, exceções e detalhes do procedimento' },
    especialista: { nome: 'Especialista', difs: [3, 4], desc: 'casos práticos complexos, para quem já atua na área' },
    misto: { nome: 'Misto', difs: [1, 2, 3, 4], desc: 'mistura equilibrada de níveis' }
  };

  function embaralhar(a, rnd = Math.random) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function embaralharOpcoes(p, rnd) {
    if (p.tipo !== 'mc') return p;
    const ordem = embaralhar(p.op.map((_, i) => i), rnd);
    return { ...p, op: ordem.map((i) => p.op[i]), r: ordem.indexOf(p.r) };
  }

  // Gerador automático local: usa o banco validado e cria variações
  // (verdadeiro/falso a partir das alternativas das questões de múltipla escolha).
  function gerarLocal(reinos, cfg, rnd = Math.random) {
    const dif = DIFICULDADES[cfg.dificuldade] || DIFICULDADES.misto;
    const temas = Array.isArray(cfg.temas) && cfg.temas.length ? cfg.temas : reinos.map((r) => r.id);
    const qtd = Math.min(40, Math.max(3, Number(cfg.qtd) || 10));
    const tipos = cfg.tipos || 'ambos';
    const fonte = reinos.filter((r) => temas.includes(r.id))
      .flatMap((r) => r.questoes.filter((q) => q.tipo !== 'ordem').map((q) => ({ ...q, tema: r.modalidade })));
    let base = fonte.filter((q) => dif.difs.includes(q.dif));
    if (base.length < qtd) base = fonte;
    const cand = [];
    for (const q of base) {
      if (q.tipo === 'mc' && tipos !== 'vf') cand.push({ ...q, origem: 'banco' });
      if (q.tipo === 'vf' && tipos !== 'mc') cand.push({ ...q, origem: 'banco' });
      if (q.tipo === 'mc' && tipos !== 'mc') {
        const k = rnd() < 0.5 ? q.r : Math.floor(rnd() * q.op.length);
        cand.push({ tipo: 'vf', tema: q.tema, dif: q.dif, origem: 'variacao',
          q: `${q.q} Afirmação: a resposta correta é "${q.op[k]}".`, r: k === q.r, exp: q.exp });
      }
    }
    const escolhidas = embaralhar(cand, rnd).slice(0, qtd).map(normalizarPergunta).filter(Boolean).map((p) => embaralharOpcoes(p, rnd));
    return escolhidas;
  }

  // Pedido para o Claude criar perguntas inéditas apoiadas SOMENTE no banco validado.
  const ESQUEMA = {
    type: 'object', additionalProperties: false, required: ['perguntas'],
    properties: { perguntas: { type: 'array', items: { type: 'object', additionalProperties: false,
      required: ['tipo', 'q', 'op', 'r', 'exp', 'tema'],
      properties: { tipo: { type: 'string', enum: ['mc', 'vf'] }, q: { type: 'string' }, op: { type: 'array', items: { type: 'string' } },
        r: { type: 'integer' }, exp: { type: 'string' }, tema: { type: 'string' } } } } }
  };
  function pedidoIA(reinos, cfg) {
    const dif = DIFICULDADES[cfg.dificuldade] || DIFICULDADES.misto;
    const temas = Array.isArray(cfg.temas) && cfg.temas.length ? cfg.temas : reinos.map((r) => r.id);
    const qtd = Math.min(30, Math.max(3, Number(cfg.qtd) || 10));
    const tipos = cfg.tipos === 'mc' ? 'somente múltipla escolha' : cfg.tipos === 'vf' ? 'somente verdadeiro ou falso' : 'cerca de 70% múltipla escolha e 30% verdadeiro ou falso';
    const extra = limpar(cfg.temaLivre, 200);
    const material = reinos.filter((r) => temas.includes(r.id)).map((r) => `## ${r.modalidade}\n` + r.questoes.map((q) => {
      const resp = q.tipo === 'mc' ? q.op[q.r] : q.tipo === 'vf' ? (q.r ? 'Verdadeiro' : 'Falso') : q.op.join(' → ');
      return `- ${q.q} | Resposta: ${resp} | ${q.exp}`;
    }).join('\n')).join('\n\n');
    const prompt = `Você elabora perguntas para uma disputa ao vivo de capacitação de empregados do Senac sobre licitações e contratos (Resolução Senac nº 1.270/2024).

Crie exatamente ${qtd} perguntas NOVAS, ${tipos}.
Dificuldade: ${dif.nome} (${dif.desc}).
Temas escolhidos pelo administrador: ${reinos.filter((r) => temas.includes(r.id)).map((r) => r.modalidade).join(', ')}.${extra ? `\nFoco adicional pedido pelo administrador: "${extra}". Se o material não tiver fatos sobre esse foco, use o assunto mais próximo do material.` : ''}

Regras obrigatórias:
1. Use SOMENTE fatos que estão no MATERIAL DE REFERÊNCIA abaixo. Não invente prazos, valores em reais, percentuais, números de artigos ou regras que não estejam nele.
2. Escreva em português do Brasil, com linguagem clara e profissional.
3. Enunciado com no máximo 200 caracteres. Alternativas com no máximo 90 caracteres.
4. Múltipla escolha ("mc"): exatamente 4 alternativas em "op", só uma correta, distratores plausíveis; "r" é o índice (0 a 3) da correta. Varie a posição da correta.
5. Verdadeiro ou falso ("vf"): "op" = ["Verdadeiro", "Falso"] e "r" = 0 se a afirmação for verdadeira, 1 se for falsa. Equilibre verdadeiras e falsas.
6. "exp": explicação curta (até 220 caracteres) do porquê da resposta, com base no material.
7. "tema": o nome da modalidade ou assunto da pergunta.
8. Não copie enunciados do material: reformule, crie situações práticas e compare conceitos.

Responda somente com JSON no formato {"perguntas":[{"tipo":"mc","q":"...","op":["...","...","...","..."],"r":2,"exp":"...","tema":"..."}]}.

MATERIAL DE REFERÊNCIA (conteúdo validado do jogo):
${material}`;
    return { prompt, esquema: ESQUEMA, qtd };
  }
  function validarIA(dados, cfg) {
    const lista = Array.isArray(dados) ? dados : Array.isArray(dados?.perguntas) ? dados.perguntas : [];
    const vistas = new Set();
    const ok = [];
    for (const bruta of lista) {
      const p = normalizarPergunta({ ...bruta, origem: 'ia' });
      if (!p) continue;
      if (cfg.tipos === 'mc' && p.tipo !== 'mc') continue;
      if (cfg.tipos === 'vf' && p.tipo !== 'vf') continue;
      if (p.tipo === 'mc' && p.op.length !== 4) continue;
      const k = p.q.toLowerCase();
      if (vistas.has(k)) continue;
      vistas.add(k); ok.push(p);
    }
    return ok;
  }

  return { LIMITE_JOGADORES, TEMPOS, PONTOS_MAX, DIFICULDADES, criarSala, gerarPin, entrar, remover, iniciarPergunta, responder, revelar, encerrar,
    todosResponderam, tempoEsgotado, respostasDaVez, placar, publico, normalizarPergunta, gerarLocal, pedidoIA, validarIA, pontosPor, embaralhar };
});
