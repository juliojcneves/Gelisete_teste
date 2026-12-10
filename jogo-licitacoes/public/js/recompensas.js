/* Recompensas: calendário de entrada, missões, baús com raridade, passe da temporada,
 * promoções de divisão, loja de avatar e prêmios da administração. */
(() => {
'use strict';
const App = window.App; const { $, $$, esc, fmt, S } = App;
const ORDEM_RAR = ['comum', 'raro', 'epico', 'lendario'];
const entre = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));

// ------------------------------------------------------------ baús
App.abrirBau = (raridade, origem = '') => {
  const p = S.prog, rar = App.RARIDADES[raridade];
  const chance = { comum: 0, raro: 0.15, epico: 0.4, lendario: 1 }[raridade];
  let cristais = entre(rar.cristais), item = null;
  if (Math.random() < chance) {
    const nivel = ORDEM_RAR.indexOf(raridade);
    const opcoes = Object.values(App.ITENS).filter((i) => i.exclusivo && ORDEM_RAR.indexOf(i.exclusivo) <= nivel && !p.itens.includes(i.id));
    const melhores = opcoes.filter((i) => i.exclusivo === raridade);
    item = App.sortear(melhores.length ? melhores : opcoes.length ? opcoes : [null]);
    if (!item) cristais += Math.round(rar.cristais[1] / 2);
  }
  if (raridade !== 'comum' && Math.random() < 0.35) { const r = App.sortear(App.REFORCOS); if (p.inventario[r.id] < App.MAX_REFORCO) p.inventario[r.id]++; else cristais += 50; var reforco = r; }
  p.extras = (p.extras || 0) + cristais; if (item) p.itens.push(item.id);
  p.stats.bausAbertos++; if (raridade === 'lendario') p.stats.lendarios++;
  App.evento('bau'); App.verificarConquistas(); App.salvar();
  const c = App.modal(`<div class="abertura-bau r-${raridade}"><div class="raios"></div><div class="bau3d grande r-${raridade}" id="bau-anim"><i class="tampa"></i><i class="corpo"></i></div></div>
    <p class="rar-rotulo" style="color:${rar.cor}">${esc(rar.nome)}</p><h2>${esc(origem || 'Baú ' + rar.nome)}</h2>
    <div class="premios-bau" id="premios-bau" hidden>
      <div class="pb-item"><span>💠</span><b>+${fmt(cristais)}</b><small>cristais</small></div>
      ${item ? `<div class="pb-item exclusivo" style="--cor:${App.RARIDADES[item.exclusivo].cor}"><span>${item.ic || '✨'}</span><b>${esc(item.nome)}</b><small>Item exclusivo ${esc(App.RARIDADES[item.exclusivo].nome)}</small></div>` : ''}
      ${reforco ? `<div class="pb-item"><span>${reforco.ic}</span><b>${esc(reforco.nome)}</b><small>reforço</small></div>` : ''}
    </div>
    <div class="modal-botoes"><button class="btn btn-pri" id="bau-btn">Abrir!</button></div>`, 'bau-modal');
  App.som('clique');
  const abrir = () => {
    $('#bau-anim').classList.add('abrindo'); App.som('bau');
    setTimeout(() => { $('#bau-anim').classList.add('aberto'); $('#premios-bau').hidden = false; App.confete(raridade === 'lendario' ? 220 : raridade === 'epico' ? 140 : 70);
      $('#bau-btn').textContent = item ? 'Equipar depois na loja' : 'Coletar'; $('#bau-btn').onclick = () => { App.fecharModal(); App.atualizarHud(); App.telas[document.body.dataset.tela]?.(); }; }, 900);
  };
  $('#bau-btn').onclick = abrir;
  c.onclick = null;
};
App.abrirBauInventario = (r) => { if (!S.prog.baus[r]) return; S.prog.baus[r]--; App.abrirBau(r); };

// ------------------------------------------------------------ calendário de entrada (7 dias)
App.CALENDARIO = [
  { ic: '💠', txt: '50 cristais', f: (p) => { p.extras += 50; } },
  { ic: '🧰', txt: 'Baú comum', f: (p) => { p.baus.comum++; } },
  { ic: '💠', txt: '100 cristais', f: (p) => { p.extras += 100; } },
  { ic: '💡', txt: 'Dica extra', f: (p) => { p.inventario.dica = Math.min(App.MAX_REFORCO, p.inventario.dica + 1); } },
  { ic: '💠', txt: '150 cristais', f: (p) => { p.extras += 150; } },
  { ic: '🎁', txt: 'Baú raro', f: (p) => { p.baus.raro++; } },
  { ic: '👑', txt: 'Baú épico', f: (p) => { p.baus.epico++; } }
];
App.loginPendente = () => S.prog.login.ultimo !== App.hoje();
App.verificarLogin = () => {
  if (!App.loginPendente()) return false;
  const l = S.prog.login; const dia = l.ultimo === App.ontem() ? (l.dia % 7) + 1 : 1;
  const c = App.modal(`<p class="sobretitulo">Recompensa de entrada</p><h2>Dia ${dia} de 7</h2><p>Entre todos os dias para ganhar recompensas cada vez melhores. O 7º dia vale um baú épico!</p>
    <div class="calendario">${App.CALENDARIO.map((r, i) => `<div class="cal-dia ${i + 1 < dia ? 'pego' : ''} ${i + 1 === dia ? 'hoje' : ''}"><small>Dia ${i + 1}</small><span>${r.ic}</span><b>${esc(r.txt)}</b></div>`).join('')}</div>
    <div class="modal-botoes"><button class="btn btn-pri" data-coletar>Coletar</button></div>`, 'largo');
  c.onclick = (e) => {
    if (!e.target.closest('[data-coletar]')) return;
    App.CALENDARIO[dia - 1].f(S.prog); S.prog.login = { dia, ultimo: App.hoje() };
    App.som('moeda'); App.confete(60); App.toast(`Recompensa do dia ${dia}: ${App.CALENDARIO[dia - 1].txt}`); App.fecharModal(); App.salvar(); App.atualizarHud();
    if (dia === 7) App.falar('Uma semana inteira comigo! Abra seu baú épico na aba Recompensas.', 'feliz');
  };
  return true;
};

// ------------------------------------------------------------ missões
const MISSOES_DIA = [
  { id: 'acertos10', tipo: 'acerto', meta: 10, txt: 'Acerte 10 questões', premio: 80 },
  { id: 'acertos20', tipo: 'acerto', meta: 20, txt: 'Acerte 20 questões', premio: 140 },
  { id: 'fase2', tipo: 'fase', meta: 2, txt: 'Conclua 2 fases', premio: 100 },
  { id: 'perfeita', tipo: 'perfeita', meta: 1, txt: 'Faça uma fase perfeita', premio: 120 },
  { id: 'relampago', tipo: 'relampago', meta: 1, txt: 'Jogue um duelo relâmpago', premio: 80 },
  { id: 'diario', tipo: 'diario', meta: 1, txt: 'Complete o desafio diário', premio: 100 },
  { id: 'combo5', tipo: 'combo', meta: 5, txt: 'Faça um combo de 5', premio: 100, max: true },
  { id: 'xp800', tipo: 'xp', meta: 800, txt: 'Ganhe 800 XP', premio: 120 },
  { id: 'estrela3', tipo: 'estrela', meta: 3, txt: 'Conquiste 3 estrelas novas', premio: 120 }
];
const MISSOES_SEMANA = [
  { id: 's-fases', tipo: 'fase', meta: 10, txt: 'Conclua 10 fases', bau: 'raro' },
  { id: 's-acertos', tipo: 'acerto', meta: 80, txt: 'Acerte 80 questões', bau: 'raro' },
  { id: 's-diario', tipo: 'diario', meta: 5, txt: 'Complete 5 desafios diários', bau: 'epico' },
  { id: 's-xp', tipo: 'xp', meta: 6000, txt: 'Ganhe 6.000 XP', bau: 'epico' },
  { id: 's-aovivo', tipo: 'aovivo', meta: 1, txt: 'Participe de uma disputa ao vivo', bau: 'raro' },
  { id: 's-baus', tipo: 'bau', meta: 5, txt: 'Abra 5 baús', bau: 'raro' }
];
function renovarMissoes() {
  const m = S.prog.missoes;
  if (m.dia !== App.hoje()) {
    const rnd = App.semente('missoes-' + App.hoje() + App.B.id);
    m.dia = App.hoje(); m.bonusDia = false;
    m.diarias = App.embaralhar(MISSOES_DIA, rnd).slice(0, 3).map((x) => ({ id: x.id, prog: 0, feito: false, pego: false }));
  }
  const sem = App.semanaId();
  if (m.semana !== sem) {
    const rnd = App.semente('semana-' + sem + App.B.id);
    m.semana = sem; m.semanais = App.embaralhar(MISSOES_SEMANA, rnd).slice(0, 3).map((x) => ({ id: x.id, prog: 0, feito: false, pego: false }));
  }
}
App.renovarMissoes = renovarMissoes;
const defDe = (id) => MISSOES_DIA.find((x) => x.id === id) || MISSOES_SEMANA.find((x) => x.id === id);
function progredir(tipo, n) {
  if (!S.prog) return; renovarMissoes();
  for (const m of [...S.prog.missoes.diarias, ...S.prog.missoes.semanais]) {
    const d = defDe(m.id); if (!d || m.feito || d.tipo !== tipo) continue;
    m.prog = d.max ? Math.max(m.prog, n) : m.prog + n;
    if (m.prog >= d.meta) { m.prog = d.meta; m.feito = true; S.prog.stats.missoes++; setTimeout(() => { App.som('conquista'); App.toast(`Missão cumprida: ${d.txt}`, 'ouro'); }, 400); }
  }
}
App.ganchos.evento.push((tipo, n) => progredir(tipo, n));
App.ganchos.pontos.push((qtd) => { if (qtd > 0) progredir('xp', qtd); });
function coletarMissao(id) {
  const m = [...S.prog.missoes.diarias, ...S.prog.missoes.semanais].find((x) => x.id === id); const d = defDe(id);
  if (!m || !m.feito || m.pego) return;
  m.pego = true;
  if (d.bau) { S.prog.baus[d.bau]++; App.toast(`Você ganhou um baú ${App.RARIDADES[d.bau].nome}!`, 'ouro'); }
  else { S.prog.extras += d.premio; App.toast(`+${d.premio} cristais`); }
  App.som('moeda');
  const ds = S.prog.missoes.diarias;
  if (!S.prog.missoes.bonusDia && ds.length && ds.every((x) => x.pego)) { S.prog.missoes.bonusDia = true; S.prog.baus.raro++; App.confete(90); App.toast('Todas as missões do dia: baú raro de bônus!', 'ouro'); }
  App.verificarConquistas(); App.salvar(); App.telas.recompensas();
}

// ------------------------------------------------------------ passe da temporada
const PASSE_NIVEIS = 30, PASSE_XP = 500;
App.recompensaPasse = (n) => {
  if (n === 30) return { ic: '🌟', txt: 'Baú lendário + título "Lenda da Temporada"', f: (p) => { p.baus.lendario++; if (!p.itens.includes('t-temporada')) p.itens.push('t-temporada'); } };
  if (n === 20) return { ic: '👑', txt: 'Baú épico', f: (p) => { p.baus.epico++; } };
  if (n === 10) return { ic: '🎤', txt: 'Título "Campeã(o) ao Vivo"', f: (p) => { if (!p.itens.includes('t-aovivo')) p.itens.push('t-aovivo'); else p.extras += 400; } };
  if (n % 5 === 0) return { ic: '🎁', txt: 'Baú raro', f: (p) => { p.baus.raro++; } };
  if (n % 2 === 0) return { ic: '🧰', txt: 'Baú comum', f: (p) => { p.baus.comum++; } };
  const v = 60 + n * 10; return { ic: '💠', txt: `${v} cristais`, f: (p) => { p.extras += v; } };
};
function sincronizarPasse() {
  const t = S.config.temporada?.id || 't1', ps = S.prog.passe;
  if (ps.temporada !== t) { ps.temporada = t; ps.xp = 0; ps.resgatados = []; }
}
App.ganchos.pontos.push((qtd) => { if (qtd > 0 && S.prog) { sincronizarPasse(); S.prog.passe.xp += qtd; } });
const nivelPasse = () => Math.min(PASSE_NIVEIS, Math.floor(S.prog.passe.xp / PASSE_XP));
function coletarPasse(n) {
  if (n > nivelPasse() || S.prog.passe.resgatados.includes(n)) return;
  const r = App.recompensaPasse(n); r.f(S.prog); S.prog.passe.resgatados.push(n);
  App.som('moeda'); App.toast(`Passe nível ${n}: ${r.txt}`, 'ouro'); App.verificarConquistas(); App.salvar(); App.telas.recompensas();
}

// ------------------------------------------------------------ promoção de divisão
App.ganchos.pontos.push(() => {
  const p = S.prog; if (!p) return;
  const i = App.divisaoIdx(p.pontos);
  if (i > (p.divisaoMax || 0)) {
    p.divisaoMax = i; const d = App.DIVISOES[i]; const bau = i >= 7 ? 'lendario' : i >= 4 ? 'epico' : 'raro';
    p.baus[bau]++;
    App.quandoLivre(() => {
      const c = App.modal(`<div class="promocao">${App.divisaoHTML(p.pontos, 120)}</div><p class="sobretitulo">Promoção!</p><h2>Divisão ${esc(d.nome)}</h2>
        <p>Você subiu de divisão e ganhou um <b>baú ${esc(App.RARIDADES[bau].nome)}</b>.</p><div class="modal-botoes"><button class="btn btn-pri" data-ok>Incrível!</button></div>`);
      c.onclick = (e) => { if (e.target.closest('[data-ok]')) App.fecharModal(); };
      App.som('nivel'); App.confete(180); App.falar(`Divisão ${d.nome}! Você está entre os melhores. Continue assim!`, 'feliz');
    });
  }
});

App.pendenciasRecompensas = () => {
  const p = S.prog; if (!p) return 0;
  const baus = Object.values(p.baus).reduce((a, b) => a + b, 0);
  const miss = [...(p.missoes.diarias || []), ...(p.missoes.semanais || [])].filter((m) => m.feito && !m.pego).length;
  const passe = p.passe.temporada === (S.config.temporada?.id || 't1') ? Array.from({ length: nivelPasse() }, (_, i) => i + 1).filter((n) => !p.passe.resgatados.includes(n)).length : 0;
  return baus + miss + passe + (App.loginPendente() ? 1 : 0);
};

App.telas.recompensas = () => {
  const p = S.prog; renovarMissoes(); sincronizarPasse(); App.atualizarHud();
  const missao = (m) => { const d = defDe(m.id); return `<div class="missao ${m.feito ? 'feita' : ''}"><div><b>${esc(d.txt)}</b>
      <div class="barra-mini"><i style="width:${Math.min(100, m.prog / d.meta * 100)}%"></i></div><small>${fmt(m.prog)} / ${fmt(d.meta)}</small></div>
      <span class="missao-premio">${d.bau ? `🎁 Baú ${App.RARIDADES[d.bau].nome}` : `💠 ${d.premio}`}</span>
      ${m.feito && !m.pego ? `<button class="btn btn-pri btn-peq" data-missao="${m.id}">Coletar</button>` : m.pego ? '<span class="ok-check">✓</span>' : ''}</div>`; };
  const np = nivelPasse(), t = S.config.temporada || {};
  const l = p.login;
  $('#rec-conteudo').innerHTML = `
  <section class="painel-rec">
    <h3>Baús <small>Abra para ganhar cristais, reforços e itens exclusivos</small></h3>
    <div class="baus-inv">${ORDEM_RAR.map((r) => `<button class="bau-slot ${p.baus[r] ? 'tem' : ''}" data-abrir-bau="${r}" ${p.baus[r] ? '' : 'disabled'} style="--cor:${App.RARIDADES[r].cor}">
      <span class="bau3d r-${r}"><i class="tampa"></i><i class="corpo"></i></span><b>${App.RARIDADES[r].nome}</b><small>${p.baus[r] ? `${p.baus[r]} para abrir` : 'nenhum'}</small></button>`).join('')}</div>
    <p class="nota">Chances de item exclusivo: Raro 15% · Épico 40% · Lendário 100%. Cristais de baús são para a loja e não alteram o ranking.</p>
  </section>
  <div class="duas-col">
    <section class="painel-rec"><h3>Missões do dia <small>renovam à meia-noite</small></h3>${p.missoes.diarias.map(missao).join('')}
      <p class="nota">${p.missoes.bonusDia ? 'Bônus do dia coletado!' : 'Colete as 3 missões do dia e ganhe um baú raro de bônus.'}</p></section>
    <section class="painel-rec"><h3>Missões da semana <small>renovam na segunda-feira</small></h3>${p.missoes.semanais.map(missao).join('')}</section>
  </div>
  <section class="painel-rec">
    <h3>Passe da temporada: ${esc(t.nome || 'Temporada')} <small>Nível ${np} de ${PASSE_NIVEIS}${t.fim ? ` · termina em ${esc(App.dataBR(t.fim))}` : ''}</small></h3>
    <div class="barra-xp grande"><div style="width:${np >= PASSE_NIVEIS ? 100 : (p.passe.xp % PASSE_XP) / PASSE_XP * 100}%"></div></div>
    <p class="nota">Cada ${PASSE_XP} XP ganhos nesta temporada sobem um nível do passe. ${np < PASSE_NIVEIS ? `Faltam ${fmt(PASSE_XP - (p.passe.xp % PASSE_XP))} XP para o nível ${np + 1}.` : 'Passe completo!'}</p>
    <div class="passe">${Array.from({ length: PASSE_NIVEIS }, (_, i) => { const n = i + 1, r = App.recompensaPasse(n), pego = p.passe.resgatados.includes(n), lib = n <= np;
      return `<div class="passe-nivel ${lib ? 'lib' : ''} ${pego ? 'pego' : ''} ${n % 10 === 0 ? 'marco' : ''}"><small>${n}</small><span>${r.ic}</span><b>${esc(r.txt)}</b>
      ${lib && !pego ? `<button class="btn btn-pri btn-peq" data-passe="${n}">Pegar</button>` : pego ? '<i>✓</i>' : '<i>🔒</i>'}</div>`; }).join('')}</div>
  </section>
  <div class="duas-col">
    <section class="painel-rec"><h3>Entrada diária <small>dia ${l.ultimo === App.hoje() || l.ultimo === App.ontem() ? l.dia : 0} de 7</small></h3>
      <div class="calendario">${App.CALENDARIO.map((r, i) => `<div class="cal-dia ${(l.ultimo === App.hoje() || l.ultimo === App.ontem()) && i < l.dia ? 'pego' : ''}"><small>Dia ${i + 1}</small><span>${r.ic}</span><b>${esc(r.txt)}</b></div>`).join('')}</div>
      ${App.loginPendente() ? '<button class="btn btn-pri" data-login>Coletar recompensa de hoje</button>' : '<p class="nota">Volte amanhã para o próximo dia. Se faltar um dia, o calendário recomeça.</p>'}</section>
    <section class="painel-rec"><h3>Divisões <small>pela experiência total</small></h3>
      <div class="divisoes">${App.DIVISOES.map((d, i) => `<div class="div-item ${i <= App.divisaoIdx(p.pontos) ? 'alcancada' : ''} ${i === App.divisaoIdx(p.pontos) ? 'atual' : ''}">${App.divisaoHTML(d.min, 46)}<b>${esc(d.nome)}</b><small>${fmt(d.min)} XP</small></div>`).join('')}</div>
      <p class="nota">Cada promoção dá um baú: Raro até Ouro, Épico de Platina a Mestre, Lendário na divisão Lenda.</p></section>
  </div>`;
};

// ------------------------------------------------------------ loja
const amostra = (g, it) => {
  if (g === 'moldura') return it.grad ? `<span class="amostra-moldura" style="border:0;background:${it.grad}"></span>` : `<span class="amostra-moldura" style="border-color:${it.cor};${it.cor2 ? `outline:3px solid ${it.cor2}` : ''}"></span>`;
  if (g === 'aura') return it.cor === 'transparent' ? '—' : `<span class="amostra-aura" style="background:${it.cor}"></span>`;
  if (g === 'pedestal') return `<span class="amostra-moldura" style="transform:rotateX(60deg);border-color:${it.cor2};background:${it.cor}"></span>`;
  if (g === 'titulo') return '🏷️';
  return it.ic || '—';
};
App.telas.loja = () => {
  const p = S.prog; App.atualizarHud();
  $('#loja-saldo').textContent = fmt(App.saldo());
  $('#loja-preview').innerHTML = App.avatarHTML(p.avatarCfg, 150);
  $('#loja-preview-titulo').textContent = `${S.nome} · ${App.tituloExibido(p)}`;
  const grupos = App.LOJA.map((g) => `<section class="loja-grupo"><h3>${esc(g.titulo)}</h3><p>${esc(g.desc)}</p><div class="loja-grade">${g.itens.map((it) => {
    const tem = p.itens.includes(it.id), eq = p.avatarCfg[g.grupo] === it.id;
    const rar = it.exclusivo ? App.RARIDADES[it.exclusivo] : null;
    const btn = eq ? '<button class="btn btn-sec btn-peq" disabled>Em uso</button>'
      : tem ? `<button class="btn btn-azul btn-peq" data-equipar="${it.id}">Usar</button>`
      : it.exclusivo ? `<small class="so-bau">Só em baús ${esc(rar.nome.toLowerCase())}s${it.exclusivo === 'lendario' ? ' e no passe' : ''}</small>`
      : `<button class="btn btn-pri btn-peq" data-comprar="${it.id}" ${App.saldo() < it.preco ? 'disabled' : ''}>Comprar</button>`;
    return `<div class="item ${eq ? 'equipado' : ''} ${rar ? 'exclusivo' : ''} ${rar && !tem ? 'trancado' : ''}" ${rar ? `style="--cor:${rar.cor}"` : ''}>${rar ? `<span class="tag-rar">${esc(rar.nome)}</span>` : ''}<div class="amostra">${amostra(g.grupo, it)}</div><b>${esc(it.nome)}</b><span class="preco">${it.exclusivo ? 'Exclusivo' : it.preco ? fmt(it.preco) + ' 💠' : 'Grátis'}</span>${btn}</div>`;
  }).join('')}</div></section>`).join('');
  const bases = [...App.AVATARES, ...App.AVATARES_EXCLUSIVOS.filter((a) => p.basesExtras.includes(a))];
  const base = `<section class="loja-grupo"><h3>Personagem</h3><p>Troque a figura do seu avatar quando quiser, sem custo. Personagens especiais aparecem nos baús lendários.</p><div class="loja-grade">${bases.map((a) => `<div class="item ${p.avatarCfg.base === a ? 'equipado' : ''}"><div class="amostra">${a}</div><button class="btn btn-sec btn-peq" data-base="${a}" ${p.avatarCfg.base === a ? 'disabled' : ''}>${p.avatarCfg.base === a ? 'Em uso' : 'Usar'}</button></div>`).join('')}</div></section>`;
  const reforcos = `<section class="loja-grupo"><h3>Reforços</h3><p>Itens de uso único durante os desafios. Máximo de ${App.MAX_REFORCO} de cada.</p><div class="loja-grade">${App.REFORCOS.map((r) => `<div class="item"><div class="amostra">${r.ic}</div><b>${esc(r.nome)}</b><small>${esc(r.desc)}</small><span class="preco">${fmt(r.preco)} 💠</span><small>Você tem: ${p.inventario[r.id]}</small><button class="btn btn-pri btn-peq" data-reforco="${r.id}" ${App.saldo() < r.preco || p.inventario[r.id] >= App.MAX_REFORCO ? 'disabled' : ''}>Comprar</button></div>`).join('')}</div></section>`;
  $('#loja-itens').innerHTML = base + reforcos + grupos;
};
function comprarItem(id) {
  const it = App.ITENS[id], p = S.prog; if (!it || it.exclusivo || p.itens.includes(id) || App.saldo() < it.preco) return;
  p.gastos += it.preco; p.itens.push(id); p.avatarCfg[it.grupo] = id;
  App.som('moeda'); App.toast(`Você comprou: ${it.nome}`); App.falar('Ficou ótimo! Seu avatar está cada vez mais imponente.', 'feliz', 5000);
  App.verificarConquistas(); App.salvar(); App.telas.loja();
}
function comprarReforco(id) {
  const r = App.REFORCOS.find((x) => x.id === id), p = S.prog; if (!r || App.saldo() < r.preco || p.inventario[id] >= App.MAX_REFORCO) return;
  p.gastos += r.preco; p.inventario[id]++; App.som('moeda'); App.toast(`Reforço adquirido: ${r.nome}`); App.salvar(); App.telas.loja();
}
// personagens exclusivos vêm dos baús lendários
App.ganchos.evento.push((tipo) => {
  if (tipo !== 'bau' || !S.prog) return;
  const falta = App.AVATARES_EXCLUSIVOS.filter((a) => !S.prog.basesExtras.includes(a));
  if (falta.length && S.prog.stats.lendarios > S.prog.basesExtras.length) { const a = App.sortear(falta); S.prog.basesExtras.push(a); setTimeout(() => App.toast(`Personagem exclusivo desbloqueado: ${a}`, 'ouro'), 1400); }
});

// ------------------------------------------------------------ prêmios
App.STATUS = { pendente: 'Em análise', aprovado: 'Aprovado', entregue: 'Entregue', recusado: 'Recusado', cancelado: 'Cancelado' };
async function carregarPremiosEResgates() {
  try { S.premios = (await App.B.premios()) || []; } catch { S.premios = []; }
  try { S.resgates = (await App.B.meusResgates()) || { itens: [] }; } catch { /* mantém */ }
}
App.telas.premios = async () => {
  $('#lista-premios').innerHTML = '<div class="vazio">Carregando prêmios…</div>';
  await carregarPremiosEResgates(); App.atualizarHud();
  const saldo = App.saldo(); $('#premios-saldo').textContent = fmt(saldo);
  const nivel = App.nivelDe(S.prog.pontos);
  const ativos = S.premios.filter((p) => p.ativo).sort((a, b) => (b.destaque ? 1 : 0) - (a.destaque ? 1 : 0) || a.custo - b.custo);
  const card = (p) => {
    const usados = S.resgates.itens.filter((i) => i.premioId === p.id && !['recusado', 'cancelado'].includes(i.status)).length;
    let motivo = '';
    if ((p.estoque || 0) <= 0) motivo = 'Esgotado';
    else if (nivel < (p.nivelMin || 1)) motivo = `Requer nível ${p.nivelMin}`;
    else if (usados >= (p.limite || 1)) motivo = 'Limite atingido';
    const rar = App.RARIDADES[p.raridade] || App.RARIDADES.raro;
    const pct = Math.min(100, saldo / Math.max(1, p.custo) * 100);
    const poucos = (p.estoque || 0) > 0 && p.estoque <= 3;
    return `<article class="premio ${p.destaque ? 'destaque' : ''}" style="--cor:${rar.cor}">
      ${p.destaque ? '<span class="faixa-destaque">Destaque</span>' : ''}<span class="tag-rar">${esc(rar.nome)}</span>
      <div class="premio-capa"><div class="presente3d"><i class="pr-tampa"></i><i class="pr-caixa"></i><i class="pr-laco"></i></div></div>
      <div class="premio-corpo"><h3>${esc(p.nome)}</h3><p>${esc(p.descricao)}</p>
      <div class="premio-meta"><span>Nível ${esc(p.nivelMin || 1)}+</span><span class="${poucos ? 'urgente' : ''}">${poucos ? `Só ${esc(p.estoque)} restante(s)!` : `Estoque ${esc(p.estoque ?? 0)}`}</span><span>Limite ${esc(p.limite || 1)}</span></div>
      <div class="meta-cristais"><div class="barra-mini"><i style="width:${pct}%"></i></div><small>${pct >= 100 ? 'Você já pode resgatar!' : `${fmt(saldo)} de ${fmt(p.custo)} cristais`}</small></div></div>
      <div class="premio-rodape"><span class="preco">${fmt(p.custo)} 💠</span>${motivo ? `<small>${esc(motivo)}</small>` : saldo < p.custo ? `<small>Faltam ${fmt(p.custo - saldo)}</small>` : `<button class="btn btn-pri btn-peq" data-resgatar="${esc(p.id)}">Resgatar</button>`}</div></article>`;
  };
  $('#lista-premios').innerHTML = ativos.length ? ativos.map(card).join('') : '<div class="vazio">Nenhum prêmio disponível no momento. A gestão do jogo publicará os prêmios aqui.</div>';
  const t = S.config.temporada || {};
  $('#premios-temporada').hidden = !t.premiacao;
  $('#premios-temporada').innerHTML = t.premiacao ? `<span class="trofeu3d">🏆</span><div><b>Premiação da ${esc(t.nome || 'temporada')}</b>${t.fim ? ` · até ${esc(App.dataBR(t.fim))}` : ''}<p>${esc(t.premiacao)}</p></div>` : '';
  const itens = [...S.resgates.itens].reverse();
  $('#meus-resgates').innerHTML = itens.length ? `<table><thead><tr><th>Prêmio</th><th class="num">Custo</th><th>Data</th><th>Situação</th><th>Observação</th><th></th></tr></thead><tbody>${itens.map((i) => `<tr>
    <td>${esc(i.nome)}</td><td class="num">${fmt(i.custo)}</td><td>${esc(App.dataDe(i.criado))}</td>
    <td><span class="status st-${esc(i.status)}">${esc(App.STATUS[i.status] || i.status)}</span></td><td>${esc(i.obs || '')}</td>
    <td>${i.status === 'pendente' ? `<button class="btn btn-sec btn-peq" data-cancelar="${esc(i.id)}">Cancelar</button>` : ''}</td></tr>`).join('')}</tbody></table>`
    : '<div class="vazio">Você ainda não solicitou resgates.</div>';
};
async function resgatar(pid) {
  const p = S.premios.find((x) => x.id === pid); if (!p) return;
  if (!(await App.confirmar('Solicitar resgate', `Resgatar "${p.nome}" por ${fmt(p.custo)} cristais? Os cristais ficam reservados até a análise da gestão e voltam para você se o pedido for recusado.`, 'Solicitar'))) return;
  const novo = { id: App.novoId(), premioId: p.id, nome: p.nome, custo: p.custo, status: 'pendente', criado: Date.now(), atualizado: Date.now(), obs: '', unidade: S.unidade };
  const doc = { itens: [...S.resgates.itens, novo] };
  try {
    await App.B.salvarMeusResgates(doc); S.resgates = doc; S.prog.stats.resgates++; App.verificarConquistas(); App.salvar();
    App.som('moeda'); App.confete(80); App.toast('Pedido de resgate enviado!'); App.falar('Pedido enviado! A gestão vai analisar e você acompanha a situação aqui.', 'feliz');
  } catch (e) { App.toast(e.message || 'Não foi possível solicitar agora.'); }
  App.telas.premios();
}
async function cancelarResgate(id) {
  const doc = { itens: S.resgates.itens.map((i) => (i.id === id && i.status === 'pendente' ? { ...i, status: 'cancelado', atualizado: Date.now() } : i)) };
  try { await App.B.salvarMeusResgates(doc); S.resgates = doc; App.toast('Pedido cancelado. Os cristais voltaram para você.'); } catch (e) { App.toast(e.message); }
  App.telas.premios();
}

App.ligarRecompensas = () => {
  document.addEventListener('click', (e) => {
    const t = e.target, q = (s) => t.closest(s);
    if (q('[data-abrir-bau]')) App.abrirBauInventario(q('[data-abrir-bau]').dataset.abrirBau);
    else if (q('[data-missao]')) coletarMissao(q('[data-missao]').dataset.missao);
    else if (q('[data-passe]')) coletarPasse(+q('[data-passe]').dataset.passe);
    else if (q('[data-login]')) { App.verificarLogin(); }
    else if (q('[data-comprar]')) comprarItem(q('[data-comprar]').dataset.comprar);
    else if (q('[data-equipar]')) { const it = App.ITENS[q('[data-equipar]').dataset.equipar]; if (it && S.prog.itens.includes(it.id)) { S.prog.avatarCfg[it.grupo] = it.id; App.salvar(); App.telas.loja(); } }
    else if (q('[data-base]')) { S.prog.avatarCfg.base = q('[data-base]').dataset.base; App.salvar(); App.telas.loja(); }
    else if (q('[data-reforco]')) comprarReforco(q('[data-reforco]').dataset.reforco);
    else if (q('[data-resgatar]')) resgatar(q('[data-resgatar]').dataset.resgatar);
    else if (q('[data-cancelar]')) cancelarResgate(q('[data-cancelar]').dataset.cancelar);
  });
};
})();
