/* Ranking, conquistas, regras e o painel de gestão (abas conforme o nível de acesso). */
(() => {
'use strict';
const App = window.App; const { $, $$, esc, fmt, S } = App;

// ------------------------------------------------------------ ranking
let filtroRanking = 'geral';
App.listaRanking = async () => {
  const mod = App.moderados();
  const lista = (await App.B.ranking()).filter((j) => !mod.has(j.id)).map((j) => ({ ...j, pontos: Number(j.pontos) || 0 })).sort((a, b) => b.pontos - a.pontos);
  const semNome = lista.filter((j) => !j.nome).map((j) => j.id);
  const nomes = semNome.length ? await App.B.nomes(semNome) : {};
  lista.forEach((j) => { j.nome = j.nome || nomes[j.id] || (j.id === App.B.id ? S.nome : 'Participante'); });
  const i = lista.findIndex((j) => j.id === App.B.id);
  if (i >= 0) { S.prog.posicao = i + 1; if (!S.prog.melhorPosicao || S.prog.posicao < S.prog.melhorPosicao) S.prog.melhorPosicao = S.prog.posicao; }
  return lista;
};
App.telas.ranking = async () => {
  const aviso = $('#ranking-aviso'); aviso.textContent = 'Carregando…';
  let lista = [];
  try { lista = await App.listaRanking(); App.verificarConquistas(); }
  catch { aviso.textContent = 'Não foi possível carregar o ranking agora.'; return; }
  aviso.textContent = App.B.modo === 'local' ? 'Modo de demonstração: o ranking mostra apenas quem jogou neste navegador.' : `${lista.length} participante(s) classificados pela experiência (XP). Gastar cristais não altera a posição.`;
  const t = S.config.temporada || {};
  $('#temporada').hidden = !(t.nome || t.premiacao);
  $('#temporada').innerHTML = `<span class="trofeu3d">🏆</span><div><b>${esc(t.nome || 'Temporada')}</b>${t.fim ? ` · encerra em ${esc(App.dataBR(t.fim))}` : ''}${t.premiacao ? `<p>${esc(t.premiacao)}</p>` : ''}</div>`;
  if (filtroRanking === 'unidades') {
    const grupos = {};
    lista.forEach((j) => { const u = (j.unidade || 'Sem unidade').trim(); grupos[u] = grupos[u] || { u, pts: 0, n: 0 }; grupos[u].pts += j.pontos; grupos[u].n++; });
    const gs = Object.values(grupos).sort((a, b) => b.pts - a.pts); const max = Math.max(1, ...gs.map((g) => g.pts));
    $('#podio').innerHTML = '';
    $('#lista-ranking').innerHTML = `<li style="display:block"><div class="barras">${gs.map((g) => `<div class="barra-linha"><span>${esc(g.u)} <small>(${g.n})</small></span><span class="trilho"><i style="width:${g.pts / max * 100}%"></i></span><b>${fmt(g.pts)}</b></div>`).join('')}</div></li>`;
    return;
  }
  if (filtroRanking === 'unidade') lista = lista.filter((j) => App.chave(j.unidade) === App.chave(S.unidade));
  if (filtroRanking.startsWith('div-')) lista = lista.filter((j) => App.divisaoDe(j.pontos).id === filtroRanking.slice(4));
  const top = lista.slice(0, 3);
  $('#podio').innerHTML = [1, 0, 2].filter((i) => top[i]).map((i) => `<div class="podio-lugar p${i + 1}">${i === 0 ? '<span class="coroa">👑</span>' : ''}${App.avatarHTML(top[i].avatar, 64)}<b>${esc(top[i].nome)}</b><small>${esc(top[i].unidade || '')}</small><small>${fmt(top[i].pontos)} XP</small><div class="podio-bloco">${i + 1}</div></div>`).join('');
  $('#lista-ranking').innerHTML = lista.length ? lista.map((j, i) => `<li class="${j.id === App.B.id ? 'eu' : ''}"><span class="pos">${i + 1}º</span>${App.divisaoHTML(j.pontos, 30)}${App.avatarHTML(j.avatar, 40)}
    <div><b>${esc(j.nome)}</b><small>${esc(j.unidade || 'Sem unidade')} · Nível ${esc(j.nivel || 1)}${j.titulo ? ' · ' + esc(j.titulo) : ''} · ${esc(j.conquistas || 0)} conquistas</small></div>
    <span class="pts">${fmt(j.pontos)}</span></li>`).join('') : '<li>Nenhum participante nesta seleção.</li>';
  App.atualizarHud();
};

// ------------------------------------------------------------ conquistas
App.telas.conquistas = () => {
  const p = S.prog;
  $('#conq-contagem').textContent = `${p.conquistas.length} de ${App.CONQUISTAS.length} conquistas desbloqueadas. Toque em uma medalha para ver como obtê-la.`;
  $('#lista-conquistas').innerHTML = App.CONQUISTAS.map((c) => {
    const tem = p.conquistas.includes(c.id);
    return `<button class="medalha ${tem ? '' : 'travada'}"><div class="moeda">
      <div class="face"><div class="disco-medalha"><span>${c.ic}</span></div><b>${esc(c.nome)}</b><small>${tem ? 'Desbloqueada' : 'Bloqueada'}</small></div>
      <div class="face face-v"><b>${esc(c.nome)}</b><small>${esc(c.desc)}</small></div></div></button>`;
  }).join('');
};

// ------------------------------------------------------------ regras
App.telas.regras = () => {
  const fator = App.eventoAtivo(), P = App.PONTOS;
  $('#regras').innerHTML = `
  <article class="regra"><h3>1. XP e cristais</h3><ul>
    <li><b>XP (experiência)</b>: tudo o que você ganhou jogando. Define seu <b>nível</b>, sua <b>divisão</b> e sua <b>posição no ranking</b>. Nunca diminui quando você gasta.</li>
    <li><b>Cristais 💠</b>: saldo para gastar = XP + cristais de baús e missões − compras − prêmios resgatados ou em análise.</li>
    <li>Seu saldo atual: <b>${fmt(App.saldo())}</b> cristais.</li></ul></article>
  <article class="regra lar"><h3>2. Como ganhar XP</h3><table><tbody>
    <tr><td>Acerto (fase 1 / 2 / 3 / Especialista)</td><td class="num">${P.base[1]} / ${P.base[2]} / ${P.base[3]} / ${P.base[4]}</td></tr>
    <tr><td>Bônus de rapidez</td><td class="num">até +${P.rapidez}</td></tr>
    <tr><td>Combo de acertos seguidos</td><td class="num">até ×${1 + P.comboMax * P.comboPasso}</td></tr>
    <tr><td>Cada estrela nova</td><td class="num">+${P.estrela}</td></tr>
    <tr><td>Desafio diário</td><td class="num">×${P.diario} e +${P.diarioBonus}</td></tr>
    <tr><td>Duelo relâmpago (por acerto)</td><td class="num">${P.relampago} × combo</td></tr>
    <tr><td>Prova final da Gelisete</td><td class="num">×${P.chefe} e +${fmt(P.chefeBonus)}</td></tr>
    <tr><td>Disputa ao vivo</td><td class="num">10% dos pontos + pódio 500/300/200</td></tr>
    <tr><td>Evento da gestão</td><td class="num">${fator > 1 ? `×${fator} (ativo)` : 'quando houver'}</td></tr></tbody></table></article>
  <article class="regra"><h3>3. Trilhas</h3><ol>${App.TRILHAS.map((t) => `<li><b>${esc(t.nome)}</b> (${esc(t.nivel)})</li>`).join('')}</ol>
    <p>Cada reino tem 4 fases, e as fases liberam em sequência. <b>Para avançar, é preciso 2 estrelas (80% de acertos).</b> Cada trilha termina com um baú.</p>
    <table><tbody>${App.FASES.map((f) => { const r = App.REGRAS_FASE[f]; return `<tr><td>Fase ${f} · ${r.nome}</td><td class="num">${r.qtd} questões · ${r.tempo}s · ${r.dicas ? r.dicas + ' dica' + (r.dicas > 1 ? 's' : '') : 'sem dicas'}</td></tr>`; }).join('')}</tbody></table></article>
  <article class="regra lar"><h3>Domínio do conteúdo</h3><ul>
    <li>Cada questão tem um nível de domínio de 0 a 5. Um acerto só sobe o nível <b>no dia da revisão</b> (depois de 1, 3, 7, 14 e 30 dias).</li>
    <li>Um erro derruba o nível em 2 e a questão volta no dia seguinte, na <b>Revisão espaçada</b>.</li>
    <li>As fases priorizam o que você menos domina, então cada tentativa traz questões diferentes.</li>
    <li><b>Prova final</b>: libera com as 5 trilhas concluídas e ${Math.round(App.CHEFE.dominioMin * 100)}% de domínio; tem ${App.CHEFE.qtd} questões, sem dicas, e exige ${Math.round(App.CHEFE.minimo * 100)}%.</li>
    <li><b>Maestria</b> (100% de domínio) só se alcança com revisões ao longo de semanas: não dá para "zerar" de uma vez.</li></ul></article>
  <article class="regra lar"><h3>4. Recompensas</h3><ul>
    <li><b>Entrada diária</b>: 7 dias seguidos de recompensas crescentes, com baú épico no 7º dia.</li>
    <li><b>Missões</b>: 3 por dia (bônus de baú raro ao completar todas) e 3 por semana.</li>
    <li><b>Passe da temporada</b>: 30 níveis, um a cada 500 XP, com baús e títulos exclusivos.</li>
    <li><b>Divisões</b>: Ferro, Bronze, Prata, Ouro, Platina, Diamante, Mestre e Lenda. Cada promoção dá um baú.</li>
    <li><b>Baús</b>: Comum, Raro, Épico e Lendário, com cristais, reforços e itens exclusivos.</li></ul></article>
  <article class="regra"><h3>5. Resgate de prêmios</h3><ol>
    <li>Ao solicitar, os cristais ficam <b>reservados</b> e o pedido fica "Em análise".</li>
    <li>A gestão aprova (o estoque é baixado), marca como entregue ou recusa.</li>
    <li>Pedido recusado ou cancelado: os cristais <b>voltam</b> ao seu saldo.</li></ol></article>
  <article class="regra lar"><h3>6. Integridade</h3><ul>
    <li>Bonificações da gestão têm o motivo registrado e visível para você.</li>
    <li>No servidor corporativo, ganhos de XP fora do padrão são limitados automaticamente e registrados para auditoria.</li>
    <li>Em caso de uso indevido, a gestão pode retirar um participante do ranking ou bloquear o acesso.</li></ul></article>`;
};

// ------------------------------------------------------------ gestão
const ABAS = [
  { id: 'painel', nome: 'Visão geral', perm: 'relatorios.ver' },
  { id: 'resgates', nome: 'Resgates', perm: 'resgates.gerir' },
  { id: 'premios', nome: 'Prêmios', perm: 'premios.gerir' },
  { id: 'jogadores', nome: 'Participantes', perm: 'relatorios.ver' },
  { id: 'disputas', nome: 'Disputas ao vivo', perm: 'relatorios.ver' },
  { id: 'config', nome: 'Eventos e temporada', perm: 'config.editar' },
  { id: 'marca', nome: 'Identidade visual', perm: 'config.editar' },
  { id: 'acesso', nome: 'Níveis de acesso', perm: 'papeis.definir' },
  { id: 'seguranca', nome: 'Segurança', perm: 'seguranca.gerir' },
  { id: 'auditoria', nome: 'Auditoria', perm: 'auditoria.ver' }
];
let aba = 'painel';
App.temGestao = () => ABAS.some((a) => App.pode(a.perm));
App.telas.admin = async () => {
  const visiveis = ABAS.filter((a) => App.pode(a.perm));
  if (!visiveis.length) { App.mostrarTela('mapa'); return; }
  if (!visiveis.find((a) => a.id === aba)) aba = visiveis[0].id;
  $('#admin-papel').textContent = `Seu nível: ${App.PAPEIS[App.B.papel].nome}. ${App.PAPEIS[App.B.papel].desc}`;
  $('#admin-abas').innerHTML = visiveis.map((a) => `<button class="chip ${a.id === aba ? 'ativo' : ''}" data-adm="${a.id}">${esc(a.nome)}${a.id === 'resgates' ? ' <span id="adm-pend" class="pill" hidden></span>' : ''}</button>`).join('');
  const box = $('#admin-conteudo'); box.onclick = null; box.innerHTML = '<div class="vazio">Carregando…</div>';
  try { await ({ painel, resgates, premios, jogadores, disputas, config, marca, acesso, seguranca, auditoria })[aba](box); }
  catch (e) { box.innerHTML = `<div class="vazio">Não foi possível carregar: ${esc(e.message)}</div>`; }
};
async function jogadoresComNome() {
  const js = await App.B.jogadoresAdmin();
  const sem = js.filter((j) => !j.nome).map((j) => j.id); const nomes = sem.length ? await App.B.nomes(sem) : {};
  js.forEach((j) => { j.nome = j.nome || nomes[j.id] || (j.id === App.B.id ? S.nome : 'Participante'); j.pontos = Number(j.pontos) || 0; });
  return js.sort((a, b) => b.pontos - a.pontos);
}
function marcarPendentes(n) { const el = $('#adm-pend'); if (el) { el.hidden = !n; el.textContent = n; } }
const verModal = (html) => { const c = App.modal(html); c.onclick = (e) => { if (e.target.closest('[data-x]')) App.fecharModal(); }; return c; };

async function painel(box) {
  const [js, rs, ps] = await Promise.all([jogadoresComNome(), App.pode('resgates.gerir') ? App.B.todosResgates().catch(() => []) : [], App.B.premios().catch(() => [])]);
  const pend = rs.flatMap((r) => r.itens).filter((i) => i.status === 'pendente').length;
  const total = js.reduce((a, j) => a + j.pontos, 0); const semana = Date.now() - 7 * 86400000;
  const ativos = js.filter((j) => (typeof j.atualizado === 'number' ? j.atualizado : Date.parse(j.atualizado || 0)) > semana).length;
  const porU = {}; js.forEach((j) => { const u = j.unidade || 'Sem unidade'; porU[u] = (porU[u] || 0) + 1; });
  const us = Object.entries(porU).sort((a, b) => b[1] - a[1]).slice(0, 10); const max = Math.max(1, ...us.map((u) => u[1]));
  const porDiv = App.DIVISOES.map((d) => ({ d, n: js.filter((j) => App.divisaoDe(j.pontos).id === d.id).length })); const maxD = Math.max(1, ...porDiv.map((x) => x.n));
  marcarPendentes(pend);
  box.innerHTML = `<div class="kpis">
    <div class="kpi"><small>Participantes</small><b>${fmt(js.length)}</b></div>
    <div class="kpi"><small>Ativos em 7 dias</small><b>${fmt(ativos)}</b></div>
    <div class="kpi"><small>XP distribuído</small><b>${fmt(total)}</b></div>
    <div class="kpi"><small>Média por participante</small><b>${fmt(js.length ? total / js.length : 0)}</b></div>
    <div class="kpi"><small>Resgates em análise</small><b>${App.pode('resgates.gerir') ? fmt(pend) : '–'}</b></div>
    <div class="kpi"><small>Prêmios visíveis</small><b>${fmt(ps.filter((p) => p.ativo).length)}</b></div></div>
    <div class="duas-col"><div class="bloco"><h3>Participantes por unidade</h3><div class="barras">${us.length ? us.map(([u, n]) => `<div class="barra-linha"><span>${esc(u)}</span><span class="trilho"><i style="width:${n / max * 100}%"></i></span><b>${n}</b></div>`).join('') : '<p class="nota">Ainda sem participantes.</p>'}</div></div>
    <div class="bloco"><h3>Participantes por divisão</h3><div class="barras">${porDiv.map((x) => `<div class="barra-linha"><span>${x.d.ic} ${esc(x.d.nome)}</span><span class="trilho"><i style="width:${x.n / maxD * 100}%;background:${x.d.cor2}"></i></span><b>${x.n}</b></div>`).join('')}</div></div></div>
    <div class="bloco"><h3>Exportar</h3><p class="nota">Copia o ranking em CSV (separado por ponto e vírgula), pronto para colar no Excel.</p><button class="btn btn-azul" id="adm-csv">Copiar ranking em CSV</button></div>`;
  $('#adm-csv').onclick = async () => {
    const linhas = [['Posição', 'Nome', 'Unidade', 'XP', 'Nível', 'Divisão', 'Conquistas', 'Estrelas'], ...js.filter((j) => !j.removido).map((j, i) => [i + 1, j.nome, j.unidade || '', j.pontos, j.nivel || 1, App.divisaoDe(j.pontos).nome, j.conquistas || 0, j.estrelas || 0])];
    const csv = linhas.map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
    try { await navigator.clipboard.writeText(csv); App.toast('Ranking copiado! Cole no Excel.'); }
    catch { verModal(`<h2>Copie o CSV</h2><textarea readonly style="min-height:240px">${esc(csv)}</textarea><div class="modal-botoes"><button class="btn btn-pri" data-x>Fechar</button></div>`); }
  };
}
async function resgates(box) {
  const [rs, js] = await Promise.all([App.B.todosResgates(), jogadoresComNome().catch(() => [])]);
  const porId = Object.fromEntries(js.map((j) => [j.id, j]));
  const faltam = rs.map((r) => r.uid).filter((u) => !porId[u] && !rs.find((r) => r.uid === u)?.nome); const extra = faltam.length ? await App.B.nomes(faltam) : {};
  const linhas = rs.flatMap((r) => r.itens.map((i) => ({ ...i, uid: r.uid, quem: r.nome || porId[r.uid]?.nome || extra[r.uid] || 'Participante', uni: r.unidade || porId[r.uid]?.unidade || i.unidade || '' })));
  const ordem = { pendente: 0, aprovado: 1, entregue: 2, recusado: 3, cancelado: 4 };
  const t = (v) => (typeof v === 'number' ? v : Date.parse(v) || 0);
  linhas.sort((a, b) => (ordem[a.status] - ordem[b.status]) || (t(b.criado) - t(a.criado)));
  marcarPendentes(linhas.filter((l) => l.status === 'pendente').length);
  const bt = (l, st, cls, txt) => `<button class="btn ${cls} btn-peq" data-res="${st}" data-uid="${esc(l.uid)}" data-item="${esc(l.id)}">${txt}</button>`;
  box.innerHTML = linhas.length ? `<div class="tabela-box"><table><thead><tr><th>Participante</th><th>Unidade</th><th>Prêmio</th><th class="num">Custo</th><th>Pedido em</th><th>Situação</th><th>Ações</th></tr></thead><tbody>${linhas.map((l) => `<tr>
    <td>${esc(l.quem)}</td><td>${esc(l.uni)}</td><td>${esc(l.nome)}</td><td class="num">${fmt(l.custo)}</td><td>${esc(App.dataDe(l.criado))}</td>
    <td><span class="status st-${esc(l.status)}">${esc(App.STATUS[l.status] || l.status)}</span>${l.obs ? `<br><small>${esc(l.obs)}</small>` : ''}</td>
    <td><div class="acoes">${l.status === 'pendente' ? bt(l, 'aprovado', 'btn-azul', 'Aprovar') + bt(l, 'recusado', 'btn-perigo', 'Recusar') : ''}${l.status === 'aprovado' ? bt(l, 'entregue', 'btn-pri', 'Marcar entregue') : ''}</div></td></tr>`).join('')}</tbody></table></div>`
    : '<div class="vazio">Nenhum pedido de resgate ainda.</div>';
  box.onclick = (e) => {
    const b = e.target.closest('[data-res]'); if (!b) return;
    const status = b.dataset.res, uid = b.dataset.uid, item = b.dataset.item;
    verModal(`<h2>${esc(App.STATUS[status])}</h2><p>Deseja registrar uma observação para o participante? (opcional)</p><form id="f-obs"><textarea id="obs" maxlength="200" placeholder="${status === 'recusado' ? 'Ex.: prêmio indisponível nesta temporada' : 'Ex.: retirar na Gerência de Compras'}"></textarea><div class="modal-botoes"><button type="button" class="btn btn-sec" data-x>Cancelar</button><button class="btn btn-pri">Confirmar</button></div></form>`);
    $('#f-obs').onsubmit = async (ev) => {
      ev.preventDefault(); const obs = $('#obs').value.trim(); App.fecharModal();
      const reg = rs.find((r) => r.uid === uid); if (!reg) return;
      const alvo = reg.itens.find((i) => i.id === item);
      const doc = { itens: reg.itens.map((i) => (i.id === item ? { ...i, status, obs, atualizado: Date.now() } : i)) };
      try { await App.B.salvarResgatesDe(uid, doc, status === 'aprovado' ? alvo?.premioId : null, { ...alvo, status, obs }); App.toast('Situação atualizada.'); } catch (er) { App.toast(er.message || 'Falha ao atualizar.'); }
      App.telas.admin();
    };
  };
}
async function premios(box) {
  const ps = await App.B.premios();
  const opRar = (v) => Object.entries(App.RARIDADES).map(([k, r]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${r.nome}</option>`).join('');
  box.innerHTML = `<div class="bloco"><h3 id="pr-titulo">Novo prêmio</h3><form id="f-premio" class="form-grade">
    <input type="hidden" id="pr-id">
    <label class="largo">Nome<input id="pr-nome" maxlength="100" required></label>
    <label class="largo">Descrição e forma de entrega<textarea id="pr-desc" maxlength="400"></textarea></label>
    <label>Custo (cristais)<input id="pr-custo" type="number" min="1" value="1000" required></label>
    <label>Estoque<input id="pr-estoque" type="number" min="0" value="10" required></label>
    <label>Nível mínimo<input id="pr-nivel" type="number" min="1" value="1" required></label>
    <label>Limite por participante<input id="pr-limite" type="number" min="1" value="1" required></label>
    <label>Raridade (moldura do card)<select id="pr-rar">${opRar('raro')}</select></label>
    <label class="check"><input type="checkbox" id="pr-destaque"> Destaque no topo da vitrine</label>
    <label class="check"><input type="checkbox" id="pr-ativo" checked> Visível para os participantes</label>
    <div class="acoes largo"><button class="btn btn-pri">Salvar prêmio</button><button type="button" class="btn btn-sec" id="pr-limpar">Limpar</button></div></form></div>
    ${ps.length ? `<div class="tabela-box"><table><thead><tr><th>Prêmio</th><th class="num">Custo</th><th class="num">Estoque</th><th class="num">Nível mín.</th><th class="num">Limite</th><th>Situação</th><th>Ações</th></tr></thead><tbody>${ps.map((p) => `<tr>
      <td>${p.destaque ? '⭐ ' : ''}${esc(p.nome)} <span class="status" style="background:${(App.RARIDADES[p.raridade] || App.RARIDADES.raro).cor}22">${esc((App.RARIDADES[p.raridade] || App.RARIDADES.raro).nome)}</span><br><small class="nota">${esc(p.descricao)}</small></td><td class="num">${fmt(p.custo)}</td><td class="num">${fmt(p.estoque)}</td><td class="num">${esc(p.nivelMin)}</td><td class="num">${esc(p.limite)}</td>
      <td>${p.ativo ? 'Visível' : 'Oculto'}</td><td><div class="acoes"><button class="btn btn-sec btn-peq" data-editar="${esc(p.id)}">Editar</button><button class="btn btn-perigo btn-peq" data-excluir="${esc(p.id)}">Excluir</button></div></td></tr>`).join('')}</tbody></table></div>` : '<div class="vazio">Nenhum prêmio cadastrado.</div>'}`;
  $('#pr-limpar').onclick = () => { $('#f-premio').reset(); $('#pr-id').value = ''; $('#pr-titulo').textContent = 'Novo prêmio'; };
  $('#f-premio').onsubmit = async (e) => {
    e.preventDefault();
    const p = { id: $('#pr-id').value || 'p' + App.novoId(), nome: $('#pr-nome').value.trim(), descricao: $('#pr-desc').value.trim(), custo: Math.max(1, +$('#pr-custo').value || 1),
      estoque: Math.max(0, +$('#pr-estoque').value || 0), nivelMin: Math.max(1, +$('#pr-nivel').value || 1), limite: Math.max(1, +$('#pr-limite').value || 1),
      ativo: $('#pr-ativo').checked, destaque: $('#pr-destaque').checked, raridade: $('#pr-rar').value };
    try { await App.B.salvarPremio(p); App.toast('Prêmio salvo.'); App.telas.admin(); } catch (er) { App.toast(er.message); }
  };
  box.onclick = async (e) => {
    const ed = e.target.closest('[data-editar]'), ex = e.target.closest('[data-excluir]');
    if (ed) { const p = ps.find((x) => x.id === ed.dataset.editar); $('#pr-id').value = p.id; $('#pr-nome').value = p.nome; $('#pr-desc').value = p.descricao || ''; $('#pr-custo').value = p.custo; $('#pr-estoque').value = p.estoque; $('#pr-nivel').value = p.nivelMin; $('#pr-limite').value = p.limite; $('#pr-ativo').checked = !!p.ativo; $('#pr-destaque').checked = !!p.destaque; $('#pr-rar').value = p.raridade || 'raro'; $('#pr-titulo').textContent = 'Editar prêmio'; $('#pr-nome').focus(); }
    if (ex) { const p = ps.find((x) => x.id === ex.dataset.excluir); if (await App.confirmar('Excluir prêmio', `Excluir "${p.nome}"? Pedidos já feitos continuam registrados.`, 'Excluir')) { try { await App.B.excluirPremio(p.id); App.telas.admin(); } catch (er) { App.toast(er.message); } } }
  };
}
async function jogadores(box) {
  const js = await jogadoresComNome();
  const moderar = App.pode('jogadores.moderar'), bonificar = App.pode('bonus.conceder');
  box.innerHTML = js.length ? `<div class="tabela-box"><table><thead><tr><th>Participante</th><th>Unidade</th><th class="num">XP</th><th>Divisão</th><th>Nível de acesso</th><th>Situação</th>${moderar || bonificar ? '<th>Ações</th>' : ''}</tr></thead><tbody>${js.map((j) => `<tr>
    <td>${esc(j.nome)}${j.email ? `<br><small class="nota">${esc(j.email)}</small>` : ''}${j.suspeitas ? `<br><small class="alerta">⚠ ${esc(j.suspeitas)} ajuste(s) de segurança</small>` : ''}</td><td>${esc(j.unidade || '')}</td><td class="num">${fmt(j.pontos)}</td>
    <td>${App.divisaoHTML(j.pontos, 24)} ${esc(App.divisaoDe(j.pontos).nome)}</td><td><span class="papel p-${esc(j.papel || 'participante')}">${esc(App.PAPEIS[j.papel || 'participante']?.nome || j.papel)}</span></td>
    <td>${j.bloqueado ? '<span class="status st-recusado">Bloqueado</span>' : j.removido ? '<span class="status st-recusado">Fora do ranking</span>' : '<span class="status st-entregue">Ativo</span>'}</td>
    ${moderar || bonificar ? `<td><div class="acoes">${bonificar ? `<button class="btn btn-azul btn-peq" data-bonus="${esc(j.id)}">Bonificar</button>` : ''}
    ${moderar && j.id !== App.B.id ? `<button class="btn btn-sec btn-peq" data-mod="${esc(j.id)}" data-v="${j.removido ? 0 : 1}">${j.removido ? 'Restaurar' : 'Retirar do ranking'}</button>` : ''}
    ${moderar && App.B.bloquear && j.id !== App.B.id ? `<button class="btn btn-perigo btn-peq" data-bloq="${esc(j.id)}" data-v="${j.bloqueado ? 0 : 1}">${j.bloqueado ? 'Desbloquear' : 'Bloquear acesso'}</button>` : ''}</div></td>` : ''}</tr>`).join('')}</tbody></table></div>` : '<div class="vazio">Nenhum participante ainda.</div>';
  box.onclick = async (e) => {
    const bo = e.target.closest('[data-bonus]'), mo = e.target.closest('[data-mod]'), bl = e.target.closest('[data-bloq]');
    if (bo) {
      const j = js.find((x) => x.id === bo.dataset.bonus);
      verModal(`<h2>Bonificar ${esc(j.nome)}</h2><p>Use valores negativos para ajustes. O motivo fica visível para o participante e registrado na auditoria.</p><form id="f-bonus" class="form-grade">
        <label>XP<input id="bn-pts" type="number" value="500" min="-5000" max="5000" required></label><label class="largo">Motivo<input id="bn-mot" maxlength="200" required placeholder="Ex.: participação na capacitação presencial"></label>
        <div class="modal-botoes largo"><button type="button" class="btn btn-sec" data-x>Cancelar</button><button class="btn btn-pri">Conceder</button></div></form>`);
      $('#f-bonus').onsubmit = async (ev) => {
        ev.preventDefault(); const pts = Math.round(+$('#bn-pts').value || 0); const motivo = $('#bn-mot').value.trim(); App.fecharModal();
        if (!pts) return;
        try { await App.B.concederBonus(j.id, { id: App.novoId(), pts, motivo, data: Date.now() }); App.toast(`Bonificação registrada. Ela será somada quando ${j.nome} abrir o jogo.`); if (j.id === App.B.id) await App.aplicarBonus(); } catch (er) { App.toast(er.message); }
      };
    }
    if (mo) { const rem = mo.dataset.v === '1'; if (!rem || await App.confirmar('Retirar do ranking', 'O participante continua jogando, mas deixa de aparecer no ranking.', 'Retirar')) { try { await App.B.moderar(mo.dataset.mod, rem); App.telas.admin(); } catch (er) { App.toast(er.message); } } }
    if (bl) { const v = bl.dataset.v === '1'; if (!v || await App.confirmar('Bloquear acesso', 'O participante é desconectado e não consegue mais entrar até ser desbloqueado.', 'Bloquear')) { try { await App.B.bloquear(bl.dataset.bloq, v); App.telas.admin(); } catch (er) { App.toast(er.message); } } }
  };
}
async function disputas(box) {
  const ds = await App.B.historicoDisputas();
  box.innerHTML = `<div class="bloco"><h3>Histórico de disputas ao vivo</h3>${ds.length ? `<div class="tabela-box"><table><thead><tr><th>Data</th><th>Disputa</th><th>Conduzida por</th><th class="num">Participantes</th><th>Pódio</th></tr></thead><tbody>${ds.map((d) => `<tr>
    <td>${esc(App.horaDe(d.data || d.atualizado))}</td><td>${esc(d.titulo)}<br><small class="nota">PIN ${esc(d.pin)}</small></td><td>${esc(d.host || d.hostNome || '')}</td><td class="num">${esc(d.participantes ?? d.placar?.length ?? 0)}</td>
    <td>${(d.podio || d.placar?.slice(0, 3) || []).map((p, i) => `${['🥇', '🥈', '🥉'][i]} ${esc(p.nome)} (${fmt(p.pts)})`).join('<br>')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="nota">Nenhuma disputa encerrada ainda. Crie uma na aba Ao vivo.</p>'}</div>`;
}
function config(box) {
  const c = S.config, e = c.evento || {}, t = c.temporada || {};
  box.innerHTML = `<form id="f-config"><div class="bloco"><h3>Aviso no mural</h3><label>Mensagem exibida no topo da Jornada<textarea id="cf-aviso" maxlength="400">${esc(c.aviso || '')}</textarea></label></div>
    <div class="bloco"><h3>Evento de XP</h3><div class="form-grade">
      <label class="check largo"><input type="checkbox" id="cf-ev-ativo" ${e.ativo ? 'checked' : ''}> Evento ativo</label>
      <label>Nome do evento<input id="cf-ev-nome" maxlength="80" value="${esc(e.nome || '')}" placeholder="Ex.: Semana das Licitações"></label>
      <label>Multiplicador<select id="cf-ev-fator">${[1.5, 2, 3].map((f) => `<option value="${f}" ${Number(e.fator) === f ? 'selected' : ''}>×${f}</option>`).join('')}</select></label>
      <label>Válido até<input type="date" id="cf-ev-ate" value="${esc(e.ate || '')}"></label></div></div>
    <div class="bloco"><h3>Temporada e premiação</h3><div class="form-grade">
      <label>Nome da temporada<input id="cf-t-nome" maxlength="80" value="${esc(t.nome || '')}"></label>
      <label>Data de encerramento<input type="date" id="cf-t-fim" value="${esc(t.fim || '')}"></label>
      <label class="largo">Premiação da temporada (exibida no ranking e nos prêmios)<textarea id="cf-t-prem" maxlength="600" placeholder="Ex.: 1º lugar: ...; 2º lugar: ...; 3º lugar: ...">${esc(t.premiacao || '')}</textarea></label>
      <label class="check largo"><input type="checkbox" id="cf-t-nova"> Iniciar uma nova temporada (zera o passe da temporada de todos; XP e ranking geral são mantidos)</label></div></div>
    <button class="btn btn-pri">Salvar configurações</button></form>`;
  $('#f-config').onsubmit = async (ev) => {
    ev.preventDefault();
    const nova = $('#cf-t-nova').checked;
    if (nova && !(await App.confirmar('Nova temporada', 'O passe da temporada recomeça do nível 0 para todos os participantes.', 'Iniciar'))) return;
    const novo = { ...S.config, aviso: $('#cf-aviso').value.trim(), evento: { ativo: $('#cf-ev-ativo').checked, nome: $('#cf-ev-nome').value.trim(), fator: +$('#cf-ev-fator').value, ate: $('#cf-ev-ate').value },
      temporada: { id: nova ? 't' + Date.now().toString(36) : (t.id || 't1'), nome: $('#cf-t-nome').value.trim(), fim: $('#cf-t-fim').value, premiacao: $('#cf-t-prem').value.trim() } };
    try { await App.B.salvarConfig(novo); S.config = novo; App.toast('Configurações salvas.'); App.telas.admin(); } catch (er) { App.toast(er.message); }
  };
}
function marca(box) {
  const m = S.config.marca || {};
  box.innerHTML = `<div class="bloco"><h3>Marca aplicada</h3>
    <p class="nota">Envie o arquivo oficial da marca do Senac Mato Grosso fornecido pela Assessoria de Comunicação (PNG, SVG, JPG ou WebP, até 300 KB, de preferência com fundo transparente). A marca aparece no cabeçalho, na tela de entrada e na disputa ao vivo. Siga o manual de identidade visual: não distorça nem altere as cores.</p>
    <div class="marca-previa"><div class="marca-fundo claro">${m.logo ? `<img src="${esc(m.logo)}" alt="Marca">` : '<span class="nota">Sem arquivo: usando o nome em texto</span>'}</div><div class="marca-fundo escuro">${m.logo ? `<img src="${esc(m.logo)}" alt="Marca">` : ''}</div></div>
    <form id="f-marca" class="form-grade">
      <label class="largo">Nome exibido<input id="mc-nome" maxlength="60" value="${esc(m.nome || 'Senac Mato Grosso')}"></label>
      <label class="largo">Arquivo da marca<input type="file" id="mc-arq" accept="image/png,image/svg+xml,image/jpeg,image/webp"></label>
      <div class="acoes largo"><button class="btn btn-pri">Salvar</button>${m.logo ? '<button type="button" class="btn btn-sec" id="mc-rem">Remover arquivo</button>' : ''}</div></form></div>`;
  let novoLogo = m.logo || '';
  $('#mc-arq').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 300 * 1024) { App.toast('Arquivo maior que 300 KB.'); e.target.value = ''; return; }
    if (!/^image\/(png|svg\+xml|jpeg|webp)$/.test(f.type)) { App.toast('Formato não aceito.'); e.target.value = ''; return; }
    const r = new FileReader(); r.onload = () => { novoLogo = r.result; $$('.marca-fundo').forEach((el) => { el.innerHTML = ''; const i = new Image(); i.src = novoLogo; i.alt = 'Marca'; el.appendChild(i); }); }; r.readAsDataURL(f);
  };
  if ($('#mc-rem')) $('#mc-rem').onclick = () => { novoLogo = ''; $$('.marca-fundo').forEach((el) => { el.innerHTML = ''; }); };
  $('#f-marca').onsubmit = async (ev) => {
    ev.preventDefault();
    const novo = { ...S.config, marca: { nome: $('#mc-nome').value.trim() || 'Senac Mato Grosso', logo: novoLogo } };
    try { await App.B.salvarConfig(novo); S.config = novo; App.aplicarMarca(); App.toast('Identidade visual atualizada.'); App.telas.admin(); } catch (er) { App.toast(er.message); }
  };
}
async function acesso(box) {
  const js = await jogadoresComNome();
  const permitidos = App.B.papeisPermitidos;
  const linhasPerm = Object.entries(App.PERM_MIN).map(([perm, min]) => `<tr><td>${esc({ 'disputa.conduzir': 'Criar e conduzir disputas ao vivo', 'relatorios.ver': 'Ver relatórios e participantes', 'resgates.gerir': 'Aprovar e entregar resgates', 'premios.gerir': 'Cadastrar prêmios', 'bonus.conceder': 'Conceder bonificações', 'jogadores.moderar': 'Moderar e bloquear participantes', 'config.editar': 'Eventos, temporada e marca', 'papeis.definir': 'Definir níveis de acesso', 'auditoria.ver': 'Ver auditoria', 'seguranca.gerir': 'Configurar segurança' }[perm])}</td>${['participante', 'facilitador', 'gestor', 'admin'].map((p) => `<td class="num">${App.permsDoPapel(p).has(perm) ? '✔' : ''}</td>`).join('')}</tr>`).join('');
  box.innerHTML = `<div class="bloco"><h3>Matriz de permissões</h3><div class="tabela-box"><table><thead><tr><th>Permissão</th>${Object.values(App.PAPEIS).map((p) => `<th class="num">${esc(p.nome)}</th>`).join('')}</tr></thead><tbody>${linhasPerm}</tbody></table></div>
    <p class="nota">${App.B.modo === 'servidor' ? 'No servidor corporativo, os níveis também podem vir de grupos do Microsoft Entra ID (variáveis ADMIN_GROUP_ID, GESTOR_GROUP_ID e FACILITADOR_GROUP_ID), que têm prioridade sobre a definição manual.' : App.B.modo === 'artefato' ? 'Nesta versão publicada no Claude, quem tem permissão de edição do artefato é administrador; aqui você pode designar facilitadores. Para níveis de gestor, use o servidor corporativo.' : 'Modo de demonstração: as definições ficam neste navegador.'}</p></div>
    <div class="bloco"><h3>Participantes</h3><div class="tabela-box"><table><thead><tr><th>Participante</th><th>Unidade</th><th>Nível de acesso</th></tr></thead><tbody>${js.map((j) => `<tr><td>${esc(j.nome)}</td><td>${esc(j.unidade || '')}</td><td>${j.id === App.B.id ? `<span class="papel p-${esc(j.papel)}">${esc(App.PAPEIS[j.papel]?.nome || '')}</span> (você)` : (permitidos.includes(j.papel || 'participante') ? `<select data-papel="${esc(j.id)}">${permitidos.map((p) => `<option value="${p}" ${p === (j.papel || 'participante') ? 'selected' : ''}>${esc(App.PAPEIS[p].nome)}</option>`).join('')}</select>` : `<span class="papel p-${esc(j.papel)}">${esc(App.PAPEIS[j.papel]?.nome || j.papel)}</span>`)}</td></tr>`).join('')}</tbody></table></div></div>`;
  box.onchange = async (e) => {
    const s = e.target.closest('[data-papel]'); if (!s) return;
    try { await App.B.definirPapel(s.dataset.papel, s.value); App.toast('Nível de acesso atualizado e registrado na auditoria.'); } catch (er) { App.toast(er.message); App.telas.admin(); }
  };
}
async function seguranca(box) {
  const d = await App.B.seguranca();
  if (!d) {
    box.innerHTML = `<div class="bloco"><h3>Segurança nesta versão</h3><ul class="lista-seg">
      ${App.B.modo === 'artefato' ? `<li>✔ Acesso somente com a conta corporativa do Claude da organização.</li><li>✔ Progresso de cada pessoa guardado em área privada (nem o administrador lê).</li>
      <li>✔ Configurações, prêmios, níveis de acesso e auditoria só podem ser gravados por editores do artefato.</li><li>✔ Cada participante só grava o próprio ranking, os próprios resgates e as próprias respostas nas disputas.</li>
      <li>✔ Registro de auditoria das ações de gestão.</li><li>ℹ Para login Microsoft Entra ID, bloqueio de contas, limites de XP por hora e sessões com expiração, use o servidor corporativo (README).</li>`
      : '<li>ℹ Modo de demonstração local: sem segurança real. Use o servidor corporativo em produção.</li>'}</ul></div>`;
    return;
  }
  const s = d.config, st = d.status;
  const item = (ok, txt) => `<li class="${ok ? 'ok' : 'atencao'}">${ok ? '✔' : '⚠'} ${txt}</li>`;
  box.innerHTML = `<div class="duas-col"><div class="bloco"><h3>Situação</h3><ul class="lista-seg">
      ${item(st.entra, st.entra ? 'Login Microsoft Entra ID (AD) configurado.' : 'Login Microsoft Entra ID não configurado.')}
      ${item(st.https, st.https ? 'Conexão protegida por HTTPS.' : 'Servidor sem HTTPS: use HTTPS em produção.')}
      ${item(!st.pinPermitido, st.pinPermitido ? 'Login por PIN (testes) está habilitado.' : 'Login por PIN desabilitado.')}
      ${item(st.dominios?.length, st.dominios?.length ? `Domínios permitidos: ${esc(st.dominios.join(', '))}` : 'Nenhuma restrição de domínio de e-mail (ALLOWED_DOMAINS).')}
      ${item(Object.values(st.gruposAd || {}).some(Boolean), Object.values(st.gruposAd || {}).some(Boolean) ? 'Níveis de acesso vinculados a grupos do AD.' : 'Níveis de acesso definidos manualmente (sem grupos do AD).')}
      <li>ℹ Administradores por e-mail: ${esc(st.adminsPorEmail)} · Sessões ativas: ${esc(st.sessoesAtivas)} · Participantes com XP ajustado pela verificação: ${esc(st.suspeitos.length)}</li>${st.suspeitos.map((j) => `<li class="atencao">⚠ ${esc(j.nome)}: ${esc(j.suspeitas)} ajuste(s)</li>`).join('')}</ul></div>
    <div class="bloco"><h3>Políticas</h3><form id="f-seg" class="form-grade">
      <label>Expiração da sessão por inatividade (min)<input id="sg-sessao" type="number" min="15" max="1440" value="${esc(s.sessaoMin)}"></label>
      <label>Tentativas de PIN antes do bloqueio<input id="sg-tent" type="number" min="3" max="20" value="${esc(s.tentativasPin)}"></label>
      <label>Bloqueio temporário (min)<input id="sg-bloq" type="number" min="1" max="1440" value="${esc(s.bloqueioMin)}"></label>
      <label>Limite de XP por hora (antitrapaça)<input id="sg-lim" type="number" min="5000" max="200000" step="1000" value="${esc(s.limitePontosHora)}"></label>
      <label class="check largo"><input type="checkbox" id="sg-pin" ${s.pinAtivo ? 'checked' : ''} ${st.pinPermitido ? '' : 'disabled'}> Aceitar login por PIN (só se ALLOW_PIN_LOGIN permitir)</label>
      <div class="acoes largo"><button class="btn btn-pri">Salvar políticas</button></div></form></div></div>`;
  $('#f-seg').onsubmit = async (ev) => {
    ev.preventDefault();
    try { await App.B.salvarSeguranca({ sessaoMin: +$('#sg-sessao').value, tentativasPin: +$('#sg-tent').value, bloqueioMin: +$('#sg-bloq').value, limitePontosHora: +$('#sg-lim').value, pinAtivo: $('#sg-pin').checked }); App.toast('Políticas salvas.'); App.telas.admin(); }
    catch (er) { App.toast(er.message); }
  };
}
const ACOES = { 'login': 'Entrada', 'login-negado': 'Entrada negada', 'conta-travada': 'Conta travada (PIN)', 'primeiro-admin': 'Primeiro administrador', 'resgate-solicitado': 'Resgate solicitado', 'acesso-bloqueado': 'Acesso bloqueado', 'acesso-liberado': 'Acesso liberado', 'logout': 'Saída', 'config-alterada': 'Configuração alterada', 'premio-salvo': 'Prêmio salvo', 'premio-excluido': 'Prêmio excluído',
  'resgate-aprovado': 'Resgate aprovado', 'resgate-recusado': 'Resgate recusado', 'resgate-entregue': 'Resgate entregue', 'bonus-concedido': 'Bonificação', 'papel-alterado': 'Nível de acesso alterado',
  'retirado-ranking': 'Retirado do ranking', 'restaurado-ranking': 'Restaurado no ranking', 'bloqueado': 'Acesso bloqueado', 'desbloqueado': 'Acesso desbloqueado', 'pontos-limitados': 'XP limitado (antitrapaça)',
  'disputa-criada': 'Disputa criada', 'disputa-encerrada': 'Disputa encerrada', 'disputa-perguntas': 'Perguntas geradas', 'seguranca-alterada': 'Segurança alterada' };
async function auditoria(box) {
  const itens = await App.B.auditoria();
  box.innerHTML = `<div class="bloco"><h3>Registro de auditoria</h3><p class="nota">Ações de gestão e eventos de segurança, do mais recente para o mais antigo.</p>
    <input id="aud-filtro" placeholder="Filtrar por pessoa, ação ou detalhe" class="filtro-busca">
    ${itens.length ? `<div class="tabela-box"><table><thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Alvo</th><th>Detalhe</th>${itens[0]?.ip !== undefined ? '<th>IP</th>' : ''}</tr></thead><tbody id="aud-linhas">${itens.map((a) => `<tr>
      <td>${esc(App.horaDe(a.em))}</td><td>${esc(a.quem || '')}</td><td>${esc(ACOES[a.acao] || a.acao)}</td><td>${esc(a.alvo || '')}</td><td>${esc(a.detalhe || '')}</td>${a.ip !== undefined ? `<td>${esc(a.ip)}</td>` : ''}</tr>`).join('')}</tbody></table></div>` : '<p class="nota">Nenhum registro ainda.</p>'}</div>`;
  $('#aud-filtro').oninput = (e) => { const f = e.target.value.toLowerCase(); $$('#aud-linhas tr').forEach((tr) => { tr.hidden = f && !tr.textContent.toLowerCase().includes(f); }); };
}

App.ligarAdmin = () => {
  $('#admin-abas').onclick = (e) => { const c = e.target.closest('[data-adm]'); if (!c) return; aba = c.dataset.adm; App.telas.admin(); };
  $$('#filtros-ranking .chip').forEach((b) => { b.onclick = () => { $$('#filtros-ranking .chip').forEach((x) => x.classList.toggle('ativo', x === b)); filtroRanking = b.dataset.filtro; App.telas.ranking(); }; });
  $('#filtro-divisao').innerHTML = '<option value="">Todas as divisões</option>' + App.DIVISOES.map((d) => `<option value="div-${d.id}">${d.ic} ${esc(d.nome)}</option>`).join('');
  $('#filtro-divisao').onchange = (e) => { filtroRanking = e.target.value || 'geral'; $$('#filtros-ranking .chip').forEach((x) => x.classList.toggle('ativo', x.dataset.filtro === filtroRanking)); App.telas.ranking(); };
  document.addEventListener('click', (e) => { const md = e.target.closest('.medalha'); if (md) md.classList.toggle('virada'); });
};
})();
