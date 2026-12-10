/* Entrada no jogo: escolha do backend, login, marca Senac MT, navegação e a mentora. */
(() => {
'use strict';
const App = window.App; const { $, $$, esc, S } = App;
let avatarSel = App.AVATARES[0];

App.aplicarMarca = () => {
  const m = S.config.marca || {}; const nome = m.nome || 'Senac Mato Grosso';
  $$('[data-marca]').forEach((el) => {
    el.innerHTML = '';
    if (m.logo) { const i = new Image(); i.src = m.logo; i.alt = nome; i.className = 'marca-logo'; el.appendChild(i); }
    else el.innerHTML = `<span class="marca-texto"><b>Senac</b><small>${esc(nome.replace(/^Senac\s*/i, '') || 'Mato Grosso')}</small></span>`;
  });
};
function aplicarAcesso() {
  $('#aba-admin').hidden = !App.temGestao();
  $$('[data-perm]').forEach((el) => { el.hidden = !App.pode(el.dataset.perm); });
  document.body.dataset.papel = App.B.papel;
}

function mostrarEntrada(o) {
  $('#login-conectando').hidden = true;
  $('#login-microsoft').hidden = !o.microsoft;
  $('#form-perfil').hidden = !o.perfil;
  $('#campo-nome').hidden = !o.pedirNome; $('#campo-pin').hidden = !o.pedirPin;
  $('#ola-conta').textContent = o.ola || ''; $('#ola-conta').hidden = !o.ola;
  $('#nota-login').textContent = o.nota || '';
  if (o.unidade) $('#in-unidade').value = o.unidade;
}
async function carregarConfig() {
  try { const c = (await App.B.config()) || {}; S.config = { ...App.CONFIG_PADRAO, ...c, marca: { ...App.CONFIG_PADRAO.marca, ...(c.marca || {}) }, temporada: { ...App.CONFIG_PADRAO.temporada, ...(c.temporada || {}) } }; }
  catch { /* padrão */ }
  App.aplicarMarca();
}
async function entrarNoJogo(perfil, primeiraVez = {}) {
  if (!perfil.ok) { mostrarEntrada({}); $('#login-erro').textContent = 'Não foi possível carregar seu progresso agora. Recarregue a página em instantes.'; return; }
  const novo = !perfil.progresso;
  S.prog = App.normalizar(perfil.progresso, primeiraVez.avatar || avatarSel);
  S.unidade = primeiraVez.unidade || perfil.progresso?.unidade || perfil.unidade || '';
  await carregarConfig();
  try { S.resgates = (await App.B.meusResgates()) || { itens: [] }; } catch { /* vazio */ }
  // migração: quem já tinha o nível alcançado não recebe promoções retroativas
  if (S.prog.divisaoMax === 0 && S.prog.pontos > 0 && !perfil.progresso?.divisaoMax) S.prog.divisaoMax = App.divisaoIdx(S.prog.pontos);
  App.renovarMissoes();
  aplicarAcesso();
  App.rolarParaAtual = true;
  App.mostrarTela('mapa');
  if (novo || primeiraVez.unidade) App.salvar(true);
  await App.aplicarBonus();
  App.verificarConquistas();
  App.listaRanking().then(App.atualizarHud).catch(() => {});
  if (!S.prog.viuAbertura) App.quandoLivre(() => { App.abrirApresentacao(); });
  App.quandoLivre(() => App.verificarLogin());
  App.quandoLivre(() => { if (!novo) App.falar(`${App.sortear(App.FALAS.boasVindas)} ${S.prog.diario.data === App.hoje() ? 'Que tal um duelo relâmpago para subir no ranking?' : 'Seu desafio diário está esperando!'}`, 'feliz', 12000); return false; });
  if (novo) setTimeout(() => App.falar(`Olá, ${S.nome.split(' ')[0]}! Vamos começar pela trilha Fundamentos. Cada trilha termina com um baú!`, 'feliz', 12000), 1500);
}
async function iniciar() {
  App.precarregarGelisete();
  App.aplicarMarca();
  $('#avatar-escolha').innerHTML = App.AVATARES.map((a, i) => `<button type="button" role="radio" aria-checked="${!i}" class="${i ? '' : 'sel'}" data-av="${a}" aria-label="Avatar ${i + 1}">${a}</button>`).join('');
  const erroUrl = new URLSearchParams(location.search).get('erro'); if (erroUrl) $('#login-erro').textContent = erroUrl;
  App.prepararVoz();

  if (await App.Art.iniciar()) {
    App.B = App.Art; S.nome = App.Art.nomeConta || 'Participante';
    carregarConfig();
    const perfil = await App.Art.carregarPerfil();
    if (!perfil.ok || perfil.progresso) return entrarNoJogo(perfil);
    mostrarEntrada({ perfil: true, ola: `Olá, ${S.nome}!`, nota: 'Você entrou com sua conta corporativa. Informe sua unidade e escolha um avatar.' });
    return;
  }
  if (await App.Srv.iniciar()) {
    App.B = App.Srv; carregarConfig();
    if (App.Srv.id) {
      S.nome = App.Srv.nomeConta; const perfil = await App.Srv.carregarPerfil();
      if (!perfil.ok || perfil.progresso) return entrarNoJogo(perfil);
      mostrarEntrada({ perfil: true, ola: `Olá, ${S.nome}!`, unidade: perfil.unidade, nota: App.Srv.info.entra ? 'Acesso validado pelo Microsoft Entra ID (Active Directory). Confirme sua unidade e escolha um avatar.' : '' });
      return;
    }
    mostrarEntrada({ microsoft: App.Srv.info.entra, perfil: App.Srv.info.pin, pedirNome: App.Srv.info.pin, pedirPin: App.Srv.info.pin,
      nota: App.Srv.info.entra && App.Srv.info.pin ? 'Ou entre com nome e PIN (acesso de testes).' : App.Srv.info.pin ? 'O login corporativo Microsoft ainda não foi configurado neste servidor: usando nome e PIN.' : '' });
    return;
  }
  App.B = App.Loc; await App.Loc.iniciar(); carregarConfig();
  if (App.Loc.id) { S.nome = App.Loc.nomeConta; return entrarNoJogo(await App.Loc.carregarPerfil()); }
  mostrarEntrada({ perfil: true, pedirNome: true, pedirPin: true, nota: 'Modo de demonstração neste navegador: o ranking e a gestão ficam só neste computador.' });
}
async function enviarPerfil(e) {
  e.preventDefault(); $('#login-erro').textContent = '';
  const nome = $('#in-nome').value.trim(), uni = $('#in-unidade').value.trim(), pin = $('#in-pin').value.trim();
  const pedeNome = !$('#campo-nome').hidden;
  if (pedeNome && nome.length < 3) { $('#login-erro').textContent = 'Informe um nome com pelo menos 3 letras.'; return; }
  if (pedeNome && !/^\d{4,8}$/.test(pin)) { $('#login-erro').textContent = 'O PIN deve ter de 4 a 8 números.'; return; }
  if (!uni) { $('#login-erro').textContent = 'Informe sua unidade ou departamento.'; return; }
  try {
    if (pedeNome) { await App.B.loginPin(nome, uni, pin); S.nome = App.B.nomeConta || nome; }
    const perfil = await App.B.carregarPerfil();
    const existente = perfil.ok && perfil.progresso;
    await entrarNoJogo(perfil, existente ? {} : { unidade: uni, avatar: avatarSel });
  } catch (er) { $('#login-erro').textContent = er.message; }
}

function ligar() {
  $('#avatar-escolha').onclick = (e) => { const b = e.target.closest('[data-av]'); if (!b) return; $$('#avatar-escolha button').forEach((x) => { x.classList.toggle('sel', x === b); x.setAttribute('aria-checked', String(x === b)); }); avatarSel = b.dataset.av; };
  $('#form-perfil').onsubmit = enviarPerfil;
  document.addEventListener('click', (e) => {
    const ir = e.target.closest('[data-ir]');
    if (ir && S.prog) { App.som('clique'); if (document.body.dataset.tela === 'palco') App.fecharPalco(); App.mostrarTela(ir.dataset.ir); }
    if (e.target.closest('[data-video]')) App.abrirApresentacao();
  });
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' && !$('#modal-caixa').classList.contains('bau-modal')) App.fecharModal(); });
  $('#btn-som').onclick = () => { S.prog.som = !S.prog.som; App.salvar(); App.atualizarHud(); };
  $('#btn-voz').onclick = () => { S.prog.voz = !S.prog.voz; App.salvar(); App.atualizarHud(); if (S.prog.voz) App.falar('Pronto! Agora eu também falo com você.', 'feliz', 5000); else App.calar(); };
  $('#btn-sair').onclick = async () => {
    if (App.B.modo === 'artefato') { App.toast('Seu acesso é pela sua conta corporativa: basta fechar a página.'); return; }
    await App.B.sair(); location.href = location.pathname;
  };
  $('#mentor-figura').onclick = () => App.falar(App.sortear(App.DICAS_GERAIS), 'feliz');
  $('#mentor-fechar').onclick = () => { $('#mentor-balao').classList.add('oculto'); App.calar(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#modal').hidden && !$('#modal-caixa').classList.contains('bau-modal')) App.fecharModal(); });
  App.ligarJornada(); App.ligarRecompensas(); App.ligarAdmin(); App.ligarAoVivo();
}
const boot = () => { ligar(); iniciar(); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
