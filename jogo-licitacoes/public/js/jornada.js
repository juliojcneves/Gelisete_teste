/* Jornada: mapa de trilhas (do simples ao complexo), modos de jogo e o quiz. */
(() => {
'use strict';
const App = window.App; const { $, $$, esc, fmt, S, REINOS } = App;
let quiz = null, timerId = null;

// ------------------------------------------------------------ liberação ao longo do caminho
const estrelaFase = App.estrelaFase = (rid, f) => S.prog.estrelas[`${rid}-${f}`] || 0;
function noConcluido(no) {
  if (no.tipo === 'fase') return estrelaFase(REINOS[no.reinoIdx].id, no.fase) >= App.ESTRELAS_PARA_AVANCAR;
  if (no.tipo === 'bau') return S.prog.bausTrilha.includes(no.id);
  return S.prog.stats.chefeVencido > 0;
}
const noLiberado = App.noLiberado = (i) => i === 0 || App.NOS.slice(0, i).every((n) => n.tipo === 'bau' || noConcluido(n));
const idxNoFase = (ri, f) => App.NOS.findIndex((n) => n.tipo === 'fase' && n.reinoIdx === ri && n.fase === f);
const faseLiberada = App.faseLiberada = (ri, f) => noLiberado(idxNoFase(ri, f));
const caminhoCompleto = () => noLiberado(App.NOS.length - 1);
const chefeLiberado = () => caminhoCompleto() && App.dominioPct() >= App.CHEFE.dominioMin;
const porc = (x) => Math.floor(x * 100) + '%';
App.trilhaAtual = () => { const i = App.NOS.findIndex((n, k) => n.tipo !== 'bau' && noLiberado(k) && !noConcluido(n)); return i < 0 ? App.TRILHAS.length - 1 : (App.NOS[i].trilha ?? App.TRILHAS.length - 1); };

// ------------------------------------------------------------ HUD
App.atualizarHud = () => {
  const p = S.prog; if (!p) return;
  const n = App.nivelDe(p.pontos), ini = App.xpNivel(n), fim = App.xpNivel(n + 1);
  const d = App.divisaoDe(p.pontos), di = App.divisaoIdx(p.pontos), prox = App.DIVISOES[di + 1];
  $('#hud-div').innerHTML = App.divisaoHTML(p.pontos, 40);
  $('#hud-div-nome').textContent = d.nome;
  $('#hud-div-prox').textContent = prox ? `${fmt(prox.min - p.pontos)} XP para ${prox.nome}` : 'Divisão máxima';
  $('#hud-nivel').textContent = n;
  $('#hud-xp').style.width = ((p.pontos - ini) / (fim - ini) * 100) + '%';
  $('#hud-xp-txt').textContent = `${fmt(p.pontos - ini)} / ${fmt(fim - ini)} XP`;
  $('#hud-cristais').textContent = fmt(App.saldo());
  $('#hud-ofensiva').textContent = (p.ultimoDia === App.hoje() || p.ultimoDia === App.ontem() ? p.ofensiva : 0);
  const baus = Object.values(p.baus).reduce((a, b) => a + b, 0);
  $('#hud-baus').textContent = baus; $('#hud-baus-box').classList.toggle('tem', baus > 0);
  const m = p.missoes.diarias || []; $('#hud-missoes').textContent = `${m.filter((x) => x.feito).length}/${m.length || 3}`;
  $('#usr-avatar').innerHTML = App.avatarHTML(p.avatarCfg, 36);
  $('#usr-nome').textContent = S.nome; $('#usr-papel').textContent = App.PAPEIS[App.B.papel]?.nome || '';
  $('#btn-som').classList.toggle('mudo', !p.som); $('#btn-voz').classList.toggle('mudo', !p.voz);
  App.$$('[data-alerta="recompensas"]').forEach((el) => { const n2 = App.pendenciasRecompensas?.() || 0; el.hidden = !n2; el.textContent = n2; });
};

// ------------------------------------------------------------ mapa
App.telas.mapa = () => {
  const p = S.prog; App.atualizarHud();
  const fator = App.eventoAtivo(), c = S.config;
  const mural = [c.aviso ? `<b>Aviso:</b> ${esc(c.aviso)}` : '', fator > 1 ? `<b>${esc(c.evento.nome || 'Evento')}:</b> XP ×${fator}${c.evento.ate ? ' até ' + esc(App.dataBR(c.evento.ate)) : ''}!` : ''].filter(Boolean);
  $('#aviso-mural').hidden = !mural.length; $('#aviso-mural').innerHTML = mural.join('<br>');

  const feito = p.diario.data === App.hoje(); const ch = chefeLiberado();
  const pend = App.revisoesPendentes().length; const dom = App.dominioPct();
  const chTxt = p.stats.chefeVencido ? `Aprovado(a) ${p.stats.chefeVencido}x` : ch ? 'Liberada!' : !caminhoCompleto() ? 'Conclua as 5 trilhas com 2★' : `Exige ${porc(App.CHEFE.dominioMin)} de domínio (você: ${porc(dom)})`;
  $('#modos').innerHTML = `
    <button class="modo m-diario" data-modo="diario" ${feito ? 'disabled' : ''}><span class="modo-ic">📅</span><span><b>Desafio diário</b><small>${feito ? `Feito hoje (+${fmt(p.diario.pontos || 0)})` : '7 questões · XP em dobro'}</small></span></button>
    <button class="modo m-revisao" data-modo="revisao" ${pend ? '' : 'disabled'}><span class="modo-ic">🔁</span><span><b>Revisão espaçada</b><small>${pend ? `${pend} questões vencidas hoje` : 'Nada vencido hoje · volte amanhã'}</small></span></button>
    <button class="modo m-relampago" data-modo="relampago"><span class="modo-ic">⚡</span><span><b>Duelo relâmpago</b><small>Recorde: ${p.relampagoRecorde} acertos</small></span></button>
    <button class="modo m-aovivo" data-ir="aovivo"><span class="modo-ic">📡</span><span><b>Disputa ao vivo</b><small>Entre com o PIN da sala</small></span></button>
    <button class="modo m-chefe" data-modo="chefe" ${ch ? '' : 'disabled'}><span class="modo-ic">🎓</span><span><b>Prova final</b><small>${chTxt}</small></span></button>
    <div class="dominio-geral" title="Cada questão sobe de nível só quando é acertada de novo no dia da revisão (1, 3, 7, 14 e 30 dias). Erros derrubam o nível.">
      <span>Domínio do conteúdo</span><b>${porc(dom)}</b><i class="barra-dom"><i style="width:${dom * 100}%"></i></i><small>${App.todasQuestoes().length} questões. Cada uma sobe de nível só quando é acertada de novo no dia da revisão (1, 3, 7, 14 e 30 dias): a maestria leva semanas.</small></div>`;

  const atual = App.NOS.findIndex((n, k) => n.tipo !== 'bau' && noLiberado(k) && !noConcluido(n));
  let html = '';
  App.TRILHAS.forEach((t, ti) => {
    const nos = App.NOS.map((n, k) => ({ ...n, k })).filter((n) => n.trilha === ti);
    const fases = nos.filter((n) => n.tipo === 'fase'); const feitas = fases.filter(noConcluido).length;
    const estr = fases.reduce((a, n) => a + estrelaFase(REINOS[n.reinoIdx].id, n.fase), 0);
    const aberta = noLiberado(nos[0].k);
    const domT = App.dominioPct(App.todasQuestoes().filter((q) => t.reinos.includes(q.reino.id)));
    html += `<section class="trilha ${aberta ? '' : 'fechada'}" style="--cor:${t.cor}">
      <header class="trilha-cab"><span class="trilha-num">${ti + 1}</span><div><small>${esc(t.nivel)}</small><h3>${esc(t.nome)}</h3><p>${esc(t.desc)}</p></div>
      <div class="trilha-prog"><b>${feitas}/${fases.length}</b><small>fases</small><b>${estr}★</b><small>domínio ${porc(domT)}</small></div></header>
      <div class="caminho">`;
    let reinoAnterior = -1;
    nos.forEach((n, j) => {
      const lib = noLiberado(n.k), ok = noConcluido(n), eAtual = n.k === atual;
      const off = Math.round(Math.sin(j * 0.9) * 34);
      if (n.tipo === 'fase' && n.reinoIdx !== reinoAnterior) {
        const r = REINOS[n.reinoIdx]; reinoAnterior = n.reinoIdx;
        html += `<div class="placa-reino"><span>${r.icone}</span><b>${esc(r.nome)}</b><small>${esc(r.modalidade)}</small></div>`;
      }
      if (n.tipo === 'fase') {
        const r = REINOS[n.reinoIdx], e = estrelaFase(r.id, n.fase), esp = n.fase === 4;
        html += `<div class="no-linha" style="--off:${off}%"><button class="no ${ok ? 'ok' : ''} ${lib ? '' : 'bloq'} ${eAtual ? 'atual' : ''} ${esp ? 'no-esp' : ''} ${e && !ok ? 'parcial' : ''}" data-fase="${n.reinoIdx}-${n.fase}" style="--rc:${r.cor}" aria-label="${esc(r.nome)} fase ${n.fase} ${App.REGRAS_FASE[n.fase].nome}${lib ? '' : ' (bloqueada)'}" title="Fase ${n.fase} · ${App.REGRAS_FASE[n.fase].nome}${e && !ok ? ' · faça 2★ para avançar' : ''}">
          <span class="no-topo">${lib ? (ok ? '✓' : esp ? '🧩' : n.fase) : '🔒'}</span>${eAtual ? `<span class="no-eu">${App.avatarHTML(S.prog.avatarCfg, 44)}<i>JOGAR</i></span>` : ''}</button>
          <span class="no-estrelas">${[1, 2, 3].map((x) => `<i class="${x <= e ? 'on' : ''}">★</i>`).join('')}</span></div>`;
      } else {
        const rar = App.RARIDADES[n.raridade];
        html += `<div class="no-linha" style="--off:${off}%"><button class="no no-bau ${ok ? 'ok' : ''} ${lib ? '' : 'bloq'} ${lib && !ok ? 'pronto' : ''}" data-bau-trilha="${n.id}" style="--rc:${rar.cor}" aria-label="Baú ${rar.nome} da trilha">
          <span class="bau3d mini r-${n.raridade} ${ok ? 'aberto' : ''}"><i class="tampa"></i><i class="corpo"></i></span></button><span class="no-rot">${ok ? 'Baú aberto' : 'Baú ' + rar.nome}</span></div>`;
      }
    });
    html += '</div></section>';
  });
  const chOk = p.stats.chefeVencido > 0;
  html += `<section class="trilha trilha-chefe ${ch ? '' : 'fechada'}"><div class="caminho"><div class="no-linha" style="--off:0%">
    <button class="no no-chefe ${chOk ? 'ok' : ''} ${ch ? '' : 'bloq'} ${atual === App.NOS.length - 1 ? 'atual' : ''}" data-modo="chefe" ${ch ? '' : 'disabled'} aria-label="Prova final da Gelisete">
    <img src="${App.midia('img/gelisete-sorriso.webp')}" alt=""></button><span class="no-rot"><b>Prova final da Gelisete</b><br>${App.CHEFE.qtd} questões avançadas e de especialista · ${porc(App.CHEFE.minimo)} para aprovação · sem dicas</span></div></div></section>`;
  $('#trilhas').innerHTML = html;
  const alvo = $('#trilhas .no.atual');
  if (alvo && App.rolarParaAtual) { App.rolarParaAtual = false; setTimeout(() => alvo.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250); }
};

// ------------------------------------------------------------ quiz
const todasQuestoes = App.todasQuestoes;
// Prioriza o que a pessoa menos domina: questões vencidas para revisão e de menor nível vêm primeiro.
const prioridade = (q) => { const d = S.prog.dominio[App.idQuestao(q)]; if (!d) return 1 + Math.random(); const venc = !d.prox || d.prox <= App.hoje(); return (venc ? 0 : 3) + d.n * 0.5 + Math.random(); };
const porPrioridade = (lista) => lista.map((q) => [prioridade(q), q]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
function questoesFase(reino, fase) {
  const qtd = App.REGRAS_FASE[fase].qtd;
  const daFase = porPrioridade(reino.questoes.filter((q) => q.dif === fase));
  const anteriores = porPrioridade(reino.questoes.filter((q) => q.dif < fase && q.dif >= fase - 1));
  const resto = porPrioridade(reino.questoes.filter((q) => q.dif !== fase && !anteriores.includes(q)));
  return App.embaralhar([...daFase, ...anteriores, ...resto].slice(0, qtd)).map((q) => ({ ...q, reino }));
}
function iniciarQuiz(cfg) {
  App.som('clique');
  quiz = { idx: 0, vidas: App.VIDAS, acertos: 0, combo: 0, maxCombo: 0, pontos: 0, dicas: 1, usouDica: false, respondida: false, ...cfg };
  App.mostrarTela('quiz'); $('#quiz-local').textContent = cfg.titulo;
  if (cfg.modo === 'relampago') { quiz.fim = Date.now() + App.TEMPO_RELAMPAGO * 1000; clearInterval(timerId); timerId = setInterval(tickRelampago, 100); }
  if (cfg.fala) App.falar(cfg.fala, null, 9000);
  mostrarQuestao();
}
App.iniciarFase = (i, f) => {
  if (!faseLiberada(i, f)) { App.toast('Conclua as etapas anteriores da trilha para liberar esta fase.'); return; }
  const r = REINOS[i];
  const rg = App.REGRAS_FASE[f];
  iniciarQuiz({ modo: 'fase', reinoIdx: i, fase: f, questoes: questoesFase(r, f), titulo: `${r.nome} · Fase ${f} · ${rg.nome}`, dicas: rg.dicas, semDicas: f === 4, tempo: rg.tempo,
    fala: f === 1 ? r.intro : f === 4 ? `Fase Especialista de ${r.nome}: casos práticos, sem dicas. Leia cada situação com calma.` : `Fase ${f} de ${r.nome}: ${rg.qtd} questões, ${rg.tempo} segundos cada e ${rg.dicas} dica. Você precisa de 80% para avançar!`,
    replay: estrelaFase(r.id, f) >= App.ESTRELAS_PARA_AVANCAR });
};
App.iniciarModo = (m) => {
  if (m === 'diario') { if (S.prog.diario.data === App.hoje()) return; iniciarQuiz({ modo: 'diario', questoes: App.embaralhar(todasQuestoes(), App.semente('diario-' + App.hoje())).slice(0, 7), titulo: 'Desafio diário', fala: 'O desafio de hoje mistura todas as trilhas e vale XP em dobro. É uma vez por dia!' }); }
  if (m === 'relampago') iniciarQuiz({ modo: 'relampago', questoes: App.embaralhar(todasQuestoes().filter((q) => q.tipo !== 'ordem')), titulo: 'Duelo relâmpago', vidas: Infinity, fala: 'Você tem 60 segundos! Cada acerto soma e o combo multiplica.' });
  if (m === 'revisao') {
    const pend = porPrioridade(App.revisoesPendentes()).slice(0, 10);
    if (!pend.length) { App.toast('Nenhuma questão vencida para revisar hoje. Volte amanhã!'); return; }
    iniciarQuiz({ modo: 'revisao', questoes: App.embaralhar(pend), titulo: 'Revisão espaçada', dicas: 0, fala: 'Revisar no dia certo é o que fixa o conteúdo. Cada acerto aqui aumenta seu domínio!' });
  }
  if (m === 'chefe') {
    if (!chefeLiberado()) { App.toast(caminhoCompleto() ? `A prova final exige ${porc(App.CHEFE.dominioMin)} de domínio do conteúdo. Faça as revisões espaçadas!` : 'Conclua as 5 trilhas com pelo menos 2 estrelas em cada fase.'); return; }
    const dificeis = App.embaralhar(todasQuestoes().filter((q) => q.dif >= 3)); const medias = App.embaralhar(todasQuestoes().filter((q) => q.dif === 2));
    iniciarQuiz({ modo: 'chefe', questoes: App.embaralhar([...dificeis, ...medias].slice(0, App.CHEFE.qtd)), titulo: 'Prova final da Gelisete', dicas: 0, semDicas: true,
      fala: `Esta é a minha prova final: ${App.CHEFE.qtd} questões, muitas de especialista, sem dicas. Acerte ${porc(App.CHEFE.minimo)} e receba minha aprovação!` });
  }
};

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
  if (q.tipo === 'mc') box.innerHTML = App.embaralhar(q.op.map((t, i) => i)).map((oi, k) => `<button class="opcao" data-i="${oi}"><span class="letra">${LETRAS[k]}</span><span>${esc(q.op[oi])}</span></button>`).join('');
  else if (q.tipo === 'vf') { box.classList.add('vf'); box.innerHTML = '<button class="opcao" data-v="true">Verdadeiro</button><button class="opcao" data-v="false">Falso</button>'; }
  else {
    quiz.sequencia = [];
    box.innerHTML = '<div class="ordem-alvo" id="ordem-alvo"></div>' + App.embaralhar(q.op.map((t, i) => i)).map((oi) => `<button class="opcao" data-ord="${oi}"><span class="letra">+</span><span>${esc(q.op[oi])}</span></button>`).join('');
    $('#btn-confirmar-ordem').hidden = false; $('#btn-confirmar-ordem').disabled = true; $('#btn-limpar-ordem').hidden = false;
  }
  if (quiz.modo !== 'relampago') iniciarTimer();
}
function atualizarBotaoDica(q) {
  const extra = quiz.semDicas ? 0 : S.prog.inventario.dica; const disp = quiz.modo === 'relampago' || q.tipo === 'vf' ? 0 : quiz.dicas + extra;
  $('#btn-dica').disabled = disp <= 0;
  $('#btn-dica').textContent = `Dica da Gelisete (${quiz.modo === 'relampago' ? 0 : quiz.dicas}${extra ? ` + ${extra} extra` : ''})`;
}
function renderVidas() { $('#quiz-vidas').innerHTML = quiz.vidas === Infinity ? '' : Array.from({ length: App.VIDAS }, (_, i) => `<span class="vida ${i < quiz.vidas ? '' : 'perdida'}"></span>`).join(''); }
const multCombo = () => 1 + Math.min(quiz.combo, App.PONTOS.comboMax) * App.PONTOS.comboPasso;
function renderCombo(animar) {
  const el = $('#quiz-combo'); el.textContent = quiz.combo >= 2 ? `Combo ${quiz.combo} · ×${multCombo().toFixed(1)}` : '';
  if (animar) { el.classList.remove('estouro'); void el.offsetWidth; el.classList.add('estouro'); }
}
const tempoDaQuestao = () => quiz.tempo || App.REGRAS_FASE[quiz.questoes[quiz.idx]?.dif]?.tempo || App.TEMPO_QUESTAO;
function iniciarTimer() {
  clearInterval(timerId); quiz.inicioQ = Date.now(); const barra = $('#timer-preench'); const total = tempoDaQuestao();
  timerId = setInterval(() => {
    const rest = total - (Date.now() - quiz.inicioQ) / 1000;
    barra.style.width = Math.max(0, rest / total * 100) + '%'; barra.classList.toggle('urgente', rest < 8);
    if (rest <= 0) { clearInterval(timerId); responder(null, true); }
  }, 100);
}
function tickRelampago() {
  const rest = (quiz.fim - Date.now()) / 1000;
  $('#timer-preench').style.width = Math.max(0, rest / App.TEMPO_RELAMPAGO * 100) + '%'; $('#timer-preench').classList.toggle('urgente', rest < 10);
  if (rest <= 0) { clearInterval(timerId); finalizarQuiz(); }
}
function usarDica() {
  const q = quiz.questoes[quiz.idx]; if (quiz.respondida || q.tipo === 'vf') return;
  if (quiz.dicas > 0) quiz.dicas--; else if (!quiz.semDicas && S.prog.inventario.dica > 0) { S.prog.inventario.dica--; App.salvar(); } else return;
  if (q.tipo === 'mc') App.embaralhar($$('#questao-opcoes .opcao').filter((b) => +b.dataset.i !== q.r && !b.disabled)).slice(0, 2).forEach((b) => { b.classList.add('eliminada'); b.disabled = true; });
  else { if (quiz.sequencia.length) limparOrdem(); escolherOrdem($('#questao-opcoes .opcao[data-ord="0"]')); }
  quiz.usouDica = true; quiz.dicaNestaQ = true; $('#btn-dica').disabled = true;
  App.falar(q.tipo === 'mc' ? App.sortear(App.FALAS.dica) : 'Coloquei a primeira etapa para você. O resto é contigo!', null, 5000); App.som('clique');
}
function escolherOrdem(btn) {
  if (quiz.respondida || !btn || btn.disabled) return;
  const q = quiz.questoes[quiz.idx]; const oi = +btn.dataset.ord;
  quiz.sequencia.push(oi); btn.disabled = true; btn.classList.add('escolhida-ordem');
  $('#ordem-alvo').insertAdjacentHTML('beforeend', `<div class="ordem-item">${quiz.sequencia.length}. ${esc(q.op[oi])}</div>`);
  $('#btn-confirmar-ordem').disabled = quiz.sequencia.length !== q.op.length; App.som('clique');
}
function limparOrdem() {
  if (quiz.respondida) return; quiz.sequencia = []; $('#ordem-alvo').innerHTML = '';
  $$('#questao-opcoes .opcao').forEach((b) => { b.disabled = false; b.classList.remove('escolhida-ordem'); }); $('#btn-confirmar-ordem').disabled = true;
}
function responder(valor, tempoEsgotado = false) {
  if (quiz.respondida) return; quiz.respondida = true;
  if (quiz.modo !== 'relampago') clearInterval(timerId);
  const p = S.prog, P = App.PONTOS;
  const q = quiz.questoes[quiz.idx]; const seg = (Date.now() - (quiz.inicioQ || Date.now())) / 1000;
  const botoes = $$('#questao-opcoes .opcao'); botoes.forEach((b) => { b.disabled = true; });
  let certo = false;
  if (q.tipo === 'mc') { certo = valor === q.r; botoes.forEach((b) => { if (+b.dataset.i === q.r) b.classList.add('certa'); else if (+b.dataset.i === valor) b.classList.add('errada'); }); }
  else if (q.tipo === 'vf') { certo = valor === q.r; botoes.forEach((b) => { const v = b.dataset.v === 'true'; if (v === q.r) b.classList.add('certa'); else if (v === valor) b.classList.add('errada'); }); }
  else { const s = valor || []; certo = s.length === q.op.length && s.every((v, i) => v === i); $$('#ordem-alvo .ordem-item').forEach((el, i) => el.classList.add(s[i] === i ? 'certa' : 'errada')); $('#btn-confirmar-ordem').disabled = true; }
  p.stats.respostas++;
  if (quiz.modo !== 'relampago') { const antes = App.nivelDominio(q); const d = App.registrarDominio(q, certo); quiz.domSubiu = (quiz.domSubiu || 0) + (d.n > antes ? 1 : 0); }
  let ganho = 0, extra = '';
  if (certo) {
    quiz.acertos++; quiz.combo++; p.stats.acertos++; App.evento('acerto');
    quiz.maxCombo = Math.max(quiz.maxCombo, quiz.combo); p.stats.maiorCombo = Math.max(p.stats.maiorCombo, quiz.combo); App.evento('combo', quiz.combo);
    if (quiz.modo === 'relampago') ganho = P.relampago * multCombo();
    else {
      if (seg < 5) p.stats.rapidas++;
      ganho = (P.base[q.dif] + Math.max(0, Math.round(P.rapidez * (1 - seg / tempoDaQuestao())))) * multCombo();
      if (quiz.dicaNestaQ) ganho *= P.dica;
      if (quiz.modo === 'diario') ganho *= P.diario;
      if (quiz.modo === 'chefe') ganho *= P.chefe;
      if (quiz.replay) ganho *= P.repeticao;
    }
    ganho = Math.round(ganho * App.eventoAtivo()); quiz.pontos += ganho;
    App.som(quiz.combo >= 3 && quiz.combo % 3 === 0 ? 'combo' : 'acerto');
    App.pontosVoando('+' + ganho, $('#questao-opcoes .certa') || $('#questao-opcoes')); renderCombo(true);
  } else {
    if (quiz.combo >= 3 && p.inventario.escudo > 0 && quiz.modo !== 'relampago') { p.inventario.escudo--; extra = ' Seu escudo protegeu o combo!'; }
    else quiz.combo = 0;
    if (quiz.vidas !== Infinity) { quiz.vidas--; if (quiz.vidas <= 0 && p.inventario.vida > 0) { p.inventario.vida--; quiz.vidas = 1; extra += ' Uma vida extra foi usada.'; } }
    App.som('erro'); renderCombo(false);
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
  App.falar(certo ? App.sortear(quiz.combo >= 3 ? App.FALAS.combo : App.FALAS.acerto) : App.sortear(App.FALAS.erro), certo ? 'feliz' : 'triste', 0);
  $('#btn-continuar').focus();
}
function continuar() {
  $('#feedback').hidden = true; document.body.classList.remove('feedback-aberto'); $('#mentor-balao').classList.add('oculto');
  if (quiz.vidas <= 0) return finalizarQuiz();
  quiz.idx++; mostrarQuestao();
}
function finalizarQuiz() {
  clearInterval(timerId); $('#feedback').hidden = true; document.body.classList.remove('feedback-aberto');
  const p = S.prog, P = App.PONTOS;
  const respondidas = quiz.modo === 'relampago' ? quiz.idx + (quiz.respondida ? 1 : 0) : quiz.questoes.length;
  const pct = quiz.acertos / Math.max(1, respondidas); const falhou = quiz.vidas <= 0;
  let estrelas = 0, bonus = 0, titulo = '', msg = '';
  App.registrarDia(); const h = new Date().getHours(); if (h >= 22 || h < 5) p.stats.coruja++;
  if (quiz.modo === 'fase') {
    const r = REINOS[quiz.reinoIdx]; const k = `${r.id}-${quiz.fase}`; const antes = p.estrelas[k] || 0;
    estrelas = falhou ? 0 : pct === 1 ? 3 : pct >= 0.8 ? 2 : pct >= 0.6 ? 1 : 0;
    if (estrelas > 0) {
      if (p.falhas[k] && !antes) p.stats.fenix++;
      p.stats.fasesConcluidas++; App.evento('fase'); if (estrelas === 3) { p.stats.perfeitas++; App.evento('perfeita'); } if (!quiz.usouDica) p.stats.semDica++;
      if (estrelas > antes) { bonus = (estrelas - antes) * P.estrela; p.estrelas[k] = estrelas; App.evento('estrela', estrelas - antes); }
      titulo = estrelas === 3 ? 'Fase perfeita!' : estrelas === 2 ? 'Fase concluída!' : 'Quase lá: 1 estrela';
      msg = estrelas === 3 ? 'Excelente! As questões voltam nas revisões espaçadas para fixar o conteúdo.' : estrelas === 2 ? 'Próxima etapa liberada. Refaça para buscar as 3 estrelas.' : 'Você precisa de 2 estrelas (80% de acertos) para avançar. As questões mudam a cada tentativa: priorizo o que você menos domina.';
    } else {
      p.falhas[k] = (p.falhas[k] || 0) + 1; titulo = falhou ? 'Suas vidas acabaram' : 'Ainda não';
      msg = 'Para avançar é preciso 80% de acertos (2 estrelas). Leia as explicações e tente de novo: o XP que você ganhou já é seu!';
    }
  } else if (quiz.modo === 'diario') {
    estrelas = pct === 1 ? 3 : pct >= 0.7 ? 2 : pct > 0 ? 1 : 0; bonus = P.diarioBonus;
    p.diario = { data: App.hoje(), pontos: quiz.pontos + bonus }; p.stats.diarios++; App.evento('diario');
    titulo = 'Desafio diário concluído!'; msg = 'Volte amanhã para manter sua ofensiva!';
  } else if (quiz.modo === 'revisao') {
    estrelas = pct === 1 ? 3 : pct >= 0.8 ? 2 : pct > 0 ? 1 : 0;
    titulo = 'Revisão concluída'; msg = `${quiz.domSubiu || 0} questões subiram de nível de domínio. As que você errou voltam amanhã.`;
  } else if (quiz.modo === 'relampago') {
    p.stats.relampagos++; App.evento('relampago'); const rec = quiz.acertos > p.relampagoRecorde;
    if (rec) { p.relampagoRecorde = quiz.acertos; bonus = P.recordeRelampago; }
    estrelas = quiz.acertos >= 15 ? 3 : quiz.acertos >= 10 ? 2 : quiz.acertos >= 5 ? 1 : 0;
    titulo = rec ? 'Novo recorde!' : 'Duelo encerrado'; msg = `Você acertou ${quiz.acertos} de ${respondidas} em 60 segundos.`;
  } else {
    const ok = !falhou && pct >= App.CHEFE.minimo; estrelas = ok ? (pct === 1 ? 3 : pct >= 0.95 ? 2 : 1) : 0;
    if (ok) { p.stats.chefeVencido++; bonus = P.chefeBonus; titulo = 'Aprovado(a) pela Gelisete!'; msg = 'Você domina a Resolução 1.270/2024. Que orgulho! Um baú lendário é seu.'; p.baus.lendario++; }
    else { titulo = 'Ainda não foi desta vez'; msg = `São necessários ${Math.round(App.CHEFE.minimo * 100)}% de acertos. Faça as revisões espaçadas e volte!`; }
  }
  bonus = Math.round(bonus * App.eventoAtivo());
  const total = quiz.pontos + bonus; App.ganharPontos(total);
  const novas = App.verificarConquistas(); App.salvar();
  if (estrelas >= 2) { App.confete(); App.som('fim'); }
  // próxima etapa no caminho
  let prox = null;
  if (quiz.modo === 'fase' && estrelas >= App.ESTRELAS_PARA_AVANCAR) {
    const i = idxNoFase(quiz.reinoIdx, quiz.fase); const n = App.NOS[i + 1];
    if (n?.tipo === 'fase') prox = { tipo: 'fase', ri: n.reinoIdx, f: n.fase }; else if (n?.tipo === 'bau' && !S.prog.bausTrilha.includes(n.id)) prox = { tipo: 'bau', id: n.id };
  }
  const ant = { modo: quiz.modo, reinoIdx: quiz.reinoIdx, fase: quiz.fase };
  const replay = quiz.replay;
  App.mostrarTela('mapa');
  const c = App.modal(`<div class="estrelas-grandes">${[1, 2, 3].map((i) => `<span class="${i <= estrelas ? '' : 'off'}">★</span>`).join('')}</div>
    <h2>${esc(titulo)}</h2><p>${esc(msg)}</p>
    <div class="resumo"><div><b>${quiz.acertos}/${respondidas}</b><small>acertos</small></div><div><b>+${fmt(total)}</b><small>XP${bonus ? ` (bônus ${fmt(bonus)})` : ''}</small></div>
    <div><b>${quiz.maxCombo}</b><small>maior combo</small></div><div><b>${porc(App.dominioPct())}</b><small>domínio do conteúdo</small></div></div>
    ${novas.map((n) => `<div class="nova-conquista">Nova conquista: ${n.ic} <b>${esc(n.nome)}</b></div>`).join('')}
    ${replay ? '<p><small>Fase repetida: as respostas valeram 50%.</small></p>' : ''}
    <div class="modal-botoes"><button class="btn btn-sec" data-a="mapa">Voltar ao mapa</button>${quiz.modo === 'diario' ? '' : '<button class="btn btn-sec" data-a="repetir">Jogar de novo</button>'}${prox ? `<button class="btn btn-pri" data-a="prox">${prox.tipo === 'bau' ? 'Abrir o baú da trilha!' : 'Próxima fase'}</button>` : ''}</div>`);
  quiz = null;
  c.onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; App.fecharModal();
    if (a === 'mapa') { App.falar(estrelas ? 'Excelente trabalho! Escolha seu próximo desafio.' : App.sortear(App.DICAS_GERAIS)); }
    if (a === 'prox') { if (prox.tipo === 'fase') App.iniciarFase(prox.ri, prox.f); else { App.mostrarTela('mapa'); App.abrirBauTrilha(prox.id); } }
    if (a === 'repetir') { if (ant.modo === 'fase') App.iniciarFase(ant.reinoIdx, ant.fase); else App.iniciarModo(ant.modo); }
  };
  App.falar(estrelas ? App.sortear(App.FALAS.acerto) : 'Não desista! Cada tentativa deixa você mais preparado(a).', estrelas ? 'feliz' : 'triste');
}
App.abrirBauTrilha = (id) => {
  const i = App.NOS.findIndex((n) => n.id === id); const n = App.NOS[i];
  if (!n || !noLiberado(i)) { App.toast('Conclua as fases da trilha para abrir este baú.'); return; }
  if (S.prog.bausTrilha.includes(id)) { App.toast('Você já abriu este baú. Siga para a próxima trilha!'); return; }
  S.prog.bausTrilha.push(id); App.abrirBau(n.raridade, 'Baú da trilha ' + App.TRILHAS[n.trilha].nome);
};

// ------------------------------------------------------------ eventos
App.ligarJornada = () => {
  document.addEventListener('click', (e) => {
    const t = e.target;
    const f = t.closest('[data-fase]'); if (f && f.closest('#trilhas')) { const [ri, fa] = f.dataset.fase.split('-').map(Number); App.iniciarFase(ri, fa); return; }
    const bt = t.closest('[data-bau-trilha]'); if (bt) { App.abrirBauTrilha(bt.dataset.bauTrilha); return; }
    const m = t.closest('[data-modo]'); if (m && !m.disabled) App.iniciarModo(m.dataset.modo);
  });
  $('#questao-opcoes').addEventListener('click', (e) => {
    const b = e.target.closest('.opcao'); if (!b || b.disabled) return;
    if (b.dataset.i !== undefined) responder(+b.dataset.i); else if (b.dataset.v !== undefined) responder(b.dataset.v === 'true'); else if (b.dataset.ord !== undefined) escolherOrdem(b);
  });
  $('#btn-confirmar-ordem').onclick = () => responder([...quiz.sequencia]);
  $('#btn-limpar-ordem').onclick = limparOrdem; $('#btn-dica').onclick = usarDica; $('#btn-continuar').onclick = continuar;
  $('#btn-abandonar').onclick = async () => {
    if (await App.confirmar('Sair do desafio?', 'O XP desta tentativa será perdido.', 'Sair')) { clearInterval(timerId); $('#feedback').hidden = true; document.body.classList.remove('feedback-aberto'); quiz = null; App.mostrarTela('mapa'); }
  };
  document.addEventListener('keydown', (e) => {
    if (!$('#tela-quiz').classList.contains('ativa') || !$('#modal').hidden || !quiz) return;
    if (!$('#feedback').hidden && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); continuar(); return; }
    if (e.key.length !== 1) return;
    const n = '1234'.includes(e.key) ? +e.key - 1 : 'abcd'.indexOf(e.key.toLowerCase());
    if (n >= 0 && $('#feedback').hidden) { const b = $$('#questao-opcoes .opcao')[n]; if (b && !b.disabled) b.click(); }
  });
};
})();
