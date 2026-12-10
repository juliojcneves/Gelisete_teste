/*
 * Servidor da "Academia de Licitações com Gelisete" (Node 18+, sem dependências obrigatórias).
 *
 *   node server.js                         -> http://localhost:3000 (modo PIN, para testes)
 *
 * Login corporativo com Microsoft Entra ID (antigo Azure AD): defina as variáveis
 *   AZURE_TENANT_ID      ID do locatário (tenant)
 *   AZURE_CLIENT_ID      ID do aplicativo registrado no Entra ID
 *   AZURE_CLIENT_SECRET  segredo do aplicativo
 *   BASE_URL             endereço público do jogo, ex.: https://licitacoes.exemplo.br
 *                        (a URL de retorno registrada no Entra deve ser BASE_URL + /auth/callback)
 * Opcionais:
 *   ADMIN_EMAILS         e-mails dos administradores, separados por vírgula
 *   ADMIN_GROUP_ID       ID de um grupo do AD cujos membros são administradores
 *   GESTOR_GROUP_ID      ID de um grupo do AD cujos membros são gestores
 *   FACILITADOR_GROUP_ID ID de um grupo do AD cujos membros são facilitadores
 *                        (os grupos exigem a declaração "groups" no token)
 *   ALLOWED_DOMAINS      domínios de e-mail aceitos, ex.: senac.br,mt.senac.br
 *   ALLOW_PIN_LOGIN=1    mantém o login por nome + PIN mesmo com o Entra ID configurado
 *   PORT                 porta (padrão 3000)
 *
 * Perguntas geradas por IA na disputa ao vivo (opcional):
 *   npm install @anthropic-ai/sdk     e defina ANTHROPIC_API_KEY
 *   Sem isso, o gerador automático local monta as perguntas a partir do banco validado.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Disputa = require('./public/disputa-motor.js');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'jogadores.json');

const ENTRA = {
  tenant: process.env.AZURE_TENANT_ID || '',
  clientId: process.env.AZURE_CLIENT_ID || '',
  secret: process.env.AZURE_CLIENT_SECRET || '',
  baseUrl: (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, '')
};
const ENTRA_ON = !!(ENTRA.tenant && ENTRA.clientId && ENTRA.secret);
const PIN_PERMITIDO = !ENTRA_ON || process.env.ALLOW_PIN_LOGIN === '1';
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
const GRUPOS = { admin: process.env.ADMIN_GROUP_ID || '', gestor: process.env.GESTOR_GROUP_ID || '', facilitador: process.env.FACILITADOR_GROUP_ID || '' };
const DOMINIOS = (process.env.ALLOWED_DOMAINS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
const SEGURO = ENTRA.baseUrl.startsWith('https://');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.webp': 'image/webp', '.mp4': 'video/mp4', '.woff2': 'font/woff2'
};

// ---------------- níveis de acesso ----------------
// participante < facilitador < gestor < admin
const PAPEIS = ['participante', 'facilitador', 'gestor', 'admin'];
const NIVEL = Object.fromEntries(PAPEIS.map((p, i) => [p, i]));
const PERMISSOES = {
  'disputa.conduzir': 'facilitador', 'relatorios.ver': 'facilitador',
  'resgates.gerir': 'gestor', 'premios.gerir': 'gestor', 'bonus.conceder': 'gestor', 'jogadores.moderar': 'gestor',
  'config.editar': 'admin', 'papeis.definir': 'admin', 'auditoria.ver': 'admin', 'seguranca.gerir': 'admin'
};

// ---------------- persistência ----------------
const SEGURANCA_PADRAO = { sessaoMin: 480, tentativasPin: 5, bloqueioMin: 15, limitePontosHora: 30000, pinAtivo: true };
function novoDb() {
  return {
    jogadores: {}, admins: [], resgates: {}, bonus: {}, auditoria: [], disputas: [],
    config: { aviso: '', evento: { ativo: false, fator: 2, ate: '', nome: '' }, temporada: { id: 't1', nome: 'Temporada 1', fim: '', premiacao: '' },
      marca: { nome: 'Senac Mato Grosso', logo: '' }, seguranca: { ...SEGURANCA_PADRAO } },
    premios: {
      exemplo1: { id: 'exemplo1', nome: 'Certificado digital "Mestre das Licitações"', descricao: 'Exemplo: edite ou exclua no painel do administrador.', custo: 3000, estoque: 50, nivelMin: 5, limite: 1, ativo: true, destaque: true, raridade: 'epico' },
      exemplo2: { id: 'exemplo2', nome: 'Destaque no informativo interno', descricao: 'Exemplo: edite ou exclua no painel do administrador.', custo: 6000, estoque: 5, nivelMin: 8, limite: 1, ativo: true, destaque: false, raridade: 'lendario' }
    }
  };
}
function carregarDb() {
  let d;
  try { d = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { return novoDb(); }
  const base = novoDb();
  d = { ...base, ...d, config: { ...base.config, ...(d.config || {}) } };
  d.config.seguranca = { ...SEGURANCA_PADRAO, ...(d.config.seguranca || {}) };
  d.config.marca = { ...base.config.marca, ...(d.config.marca || {}) };
  d.config.temporada = { ...base.config.temporada, ...(d.config.temporada || {}) };
  for (const [k, j] of Object.entries(d.jogadores)) { if (!j.id) { j.id = 'pin:' + k; delete d.jogadores[k]; d.jogadores[j.id] = j; } }
  return d;
}
let db = carregarDb();
let saveTimer = null;
function salvarDb() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    fs.writeFileSync(DB_FILE + '.tmp', JSON.stringify(db, null, 1), { mode: 0o600 });
    fs.renameSync(DB_FILE + '.tmp', DB_FILE);
  }, 200);
}

// ---------------- utilidades ----------------
const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const rnd = (n = 24) => b64url(crypto.randomBytes(n));
const norm = (s, max = 60) => String(s ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
const hashPin = (pin, salt) => crypto.scryptSync(String(pin), salt, 32).toString('hex');
const ipDe = (req) => req.socket.remoteAddress || '';

const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com", "img-src 'self' data: blob:", "media-src 'self'", "connect-src 'self'",
  "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self' https://login.microsoftonline.com", "object-src 'none'"
].join('; ');
function cabecalhosSeguranca(extra = {}) {
  return { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()', 'Cross-Origin-Opener-Policy': 'same-origin',
    ...(SEGURO ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}), ...extra };
}
function send(res, status, body, headers = {}) {
  res.writeHead(status, cabecalhosSeguranca({ 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store', ...headers }));
  res.end(JSON.stringify(body));
}
function redirect(res, url, cookies = []) { res.writeHead(302, cabecalhosSeguranca({ Location: url, 'Set-Cookie': cookies })); res.end(); }
function readBody(req, max = 300_000) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > max) { reject(new Error('grande')); req.destroy(); } });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); } });
  });
}
function cookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
}
const cookie = (nome, valor, maxAge) => `${nome}=${encodeURIComponent(valor)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${SEGURO ? '; Secure' : ''}`;

// ---------------- limite de requisições (por IP) ----------------
const baldes = new Map();
function limitar(chave, porMinuto) {
  const agora = Date.now(); const b = baldes.get(chave) || { t: agora, n: porMinuto };
  b.n = Math.min(porMinuto, b.n + ((agora - b.t) / 60000) * porMinuto); b.t = agora;
  if (b.n < 1) { baldes.set(chave, b); return false; }
  b.n -= 1; baldes.set(chave, b); return true;
}
setInterval(() => { const lim = Date.now() - 600000; for (const [k, b] of baldes) if (b.t < lim) baldes.delete(k); }, 300000).unref();

// ---------------- auditoria ----------------
function auditar(quem, acao, alvo = '', detalhe = '', ip = '') {
  db.auditoria.push({ em: new Date().toISOString(), quem: quem ? `${quem.nome} (${quem.id})` : 'sistema', acao, alvo: norm(alvo, 120), detalhe: norm(detalhe, 300), ip });
  if (db.auditoria.length > 5000) db.auditoria.splice(0, db.auditoria.length - 5000);
  salvarDb();
}

// ---------------- sessões ----------------
const sessoes = new Map(); // sid -> { uid, exp, ultimo }
const ABSOLUTA = 12 * 3600 * 1000;
function criarSessao(uid) { const sid = rnd(32); sessoes.set(sid, { uid, exp: Date.now() + ABSOLUTA, ultimo: Date.now() }); return sid; }
function jogadorDaSessao(req) {
  const sid = cookies(req).slm_sid;
  const s = sid && sessoes.get(sid);
  const ocioso = (db.config.seguranca.sessaoMin || 480) * 60000;
  if (!s || s.exp < Date.now() || Date.now() - s.ultimo > ocioso) { if (sid) sessoes.delete(sid); return null; }
  s.ultimo = Date.now();
  const j = db.jogadores[s.uid];
  if (!j || j.bloqueado) return null;
  return j;
}
function papelDe(j) {
  if (!j) return 'participante';
  if (db.admins.includes(j.id)) return 'admin';
  if (j.email && ADMIN_EMAILS.includes(j.email.toLowerCase())) return 'admin';
  const g = Array.isArray(j.grupos) ? j.grupos : [];
  if (GRUPOS.admin && g.includes(GRUPOS.admin)) return 'admin';
  let p = PAPEIS.includes(j.papel) ? j.papel : 'participante';
  if (GRUPOS.gestor && g.includes(GRUPOS.gestor) && NIVEL[p] < NIVEL.gestor) p = 'gestor';
  if (GRUPOS.facilitador && g.includes(GRUPOS.facilitador) && NIVEL[p] < NIVEL.facilitador) p = 'facilitador';
  return p;
}
const pode = (j, perm) => NIVEL[papelDe(j)] >= NIVEL[PERMISSOES[perm]];
const permissoesDe = (j) => Object.keys(PERMISSOES).filter((p) => pode(j, p));
function garantirPrimeiroAdmin(j) {
  if (!ADMIN_EMAILS.length && !GRUPOS.admin && db.admins.length === 0) {
    db.admins.push(j.id);
    auditar(j, 'primeiro-admin', j.id, 'Primeiro acesso sem administrador configurado');
    console.log(`Primeiro acesso: ${j.nome} definido(a) como administrador(a) do jogo.`);
  }
}
function linhaPublica(j) {
  return { id: j.id, nome: j.nome, unidade: j.unidade || '', avatar: j.avatar || null, pontos: j.pontos || 0, nivel: j.nivel || 1,
    conquistas: j.conquistas || 0, estrelas: j.estrelas || 0, titulo: j.titulo || '', atualizado: j.atualizado || null };
}

// ---------------- Microsoft Entra ID (OIDC + PKCE) ----------------
const AUTH_BASE = `https://login.microsoftonline.com/${ENTRA.tenant}`;
let jwksCache = { at: 0, keys: [] };
async function chavesJwks() {
  if (Date.now() - jwksCache.at < 3600_000 && jwksCache.keys.length) return jwksCache.keys;
  const r = await fetch(`${AUTH_BASE}/discovery/v2.0/keys`);
  if (!r.ok) throw new Error('Falha ao obter chaves do Entra ID');
  jwksCache = { at: Date.now(), keys: (await r.json()).keys || [] };
  return jwksCache.keys;
}
async function validarIdToken(idToken, nonce) {
  const [h, p, s] = String(idToken).split('.');
  if (!h || !p || !s) throw new Error('Token inválido');
  const header = JSON.parse(fromB64url(h)); const claims = JSON.parse(fromB64url(p));
  if (header.alg !== 'RS256') throw new Error('Algoritmo não suportado');
  const jwk = (await chavesJwks()).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error('Chave de assinatura desconhecida');
  const chave = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  if (!crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), chave, fromB64url(s))) throw new Error('Assinatura inválida');
  const agora = Math.floor(Date.now() / 1000);
  if (claims.aud !== ENTRA.clientId) throw new Error('Audiência inválida');
  if (claims.iss !== `https://login.microsoftonline.com/${claims.tid}/v2.0`) throw new Error('Emissor inválido');
  if (ENTRA.tenant !== 'common' && ENTRA.tenant !== 'organizations' && claims.tid !== ENTRA.tenant) throw new Error('Locatário não autorizado');
  if (claims.exp < agora - 60 || (claims.nbf && claims.nbf > agora + 60)) throw new Error('Token expirado');
  if (claims.nonce !== nonce) throw new Error('Nonce inválido');
  return claims;
}
function iniciarLoginEntra(res) {
  const state = rnd(), nonce = rnd(), verifier = rnd(48);
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
  const q = new URLSearchParams({
    client_id: ENTRA.clientId, response_type: 'code', redirect_uri: ENTRA.baseUrl + '/auth/callback', response_mode: 'query',
    scope: 'openid profile email', state, nonce, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account'
  });
  redirect(res, `${AUTH_BASE}/oauth2/v2.0/authorize?${q}`, [cookie('slm_oidc', JSON.stringify({ state, nonce, verifier }), 600)]);
}
async function concluirLoginEntra(req, res, url) {
  const falha = (msg) => redirect(res, '/?erro=' + encodeURIComponent(msg), [cookie('slm_oidc', '', 0)]);
  let ctx; try { ctx = JSON.parse(cookies(req).slm_oidc || ''); } catch { return falha('Sessão de login expirada. Tente de novo.'); }
  if (url.searchParams.get('error')) return falha(url.searchParams.get('error_description') || 'Login cancelado.');
  if (!ctx || url.searchParams.get('state') !== ctx.state) return falha('Falha de segurança no login (state).');
  try {
    const r = await fetch(`${AUTH_BASE}/oauth2/v2.0/token`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: ENTRA.clientId, client_secret: ENTRA.secret, grant_type: 'authorization_code',
        code: url.searchParams.get('code') || '', redirect_uri: ENTRA.baseUrl + '/auth/callback', code_verifier: ctx.verifier })
    });
    const tok = await r.json();
    if (!r.ok || !tok.id_token) return falha('O Microsoft Entra ID recusou o login.');
    const c = await validarIdToken(tok.id_token, ctx.nonce);
    const email = String(c.email || c.preferred_username || '').toLowerCase();
    if (DOMINIOS.length && !DOMINIOS.some((d) => email.endsWith('@' + d))) { auditar(null, 'login-negado', email, 'Domínio não autorizado', ipDe(req)); return falha('Seu e-mail não pertence a um domínio autorizado.'); }
    const id = 'aad:' + c.oid;
    const j = db.jogadores[id] || (db.jogadores[id] = { id, pontos: 0, nivel: 1, criado: new Date().toISOString() });
    if (j.bloqueado) return falha('Seu acesso ao jogo foi suspenso pela administração.');
    Object.assign(j, { nome: norm(c.name || email, 80), email, grupos: Array.isArray(c.groups) ? c.groups : [], origem: 'entra', ultimoLogin: new Date().toISOString() });
    garantirPrimeiroAdmin(j);
    auditar(j, 'login', id, 'Microsoft Entra ID', ipDe(req));
    redirect(res, '/', [cookie('slm_sid', criarSessao(id), ABSOLUTA / 1000), cookie('slm_oidc', '', 0)]);
  } catch (e) {
    console.error('Login Entra ID:', e.message);
    falha('Não foi possível validar seu login corporativo.');
  }
}

// ---------------- anti-trapaça: crescimento máximo de pontos ----------------
function pontosPermitidos(j, novos) {
  const antes = j.pontos || 0;
  if (novos <= antes) return antes;
  const desde = j.ultimoSalvo ? Date.parse(j.ultimoSalvo) : Date.now() - 3600_000;
  const horas = Math.max(0, (Date.now() - desde) / 3600_000);
  // bonificações e prêmios de disputa concedidos pelo servidor desde o último salvamento também contam
  const bonusDesde = (db.bonus[j.id]?.itens || []).filter((b) => b.pts > 0 && Date.parse(b.data) > desde - 1000).reduce((a, b) => a + b.pts, 0);
  const teto = antes + 3000 + bonusDesde + Math.round((db.config.seguranca.limitePontosHora || 30000) * Math.min(horas, 24));
  return Math.min(novos, teto);
}

// ---------------- geração de perguntas por IA (opcional) ----------------
let clienteClaude; // undefined = ainda não tentado; null = indisponível
async function obterClienteClaude() {
  if (clienteClaude !== undefined) return clienteClaude;
  try {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    clienteClaude = new Anthropic();
  } catch { clienteClaude = null; }
  return clienteClaude;
}
async function gerarPerguntas(cfg) {
  global.window = global.window || {};
  if (!global.window.REINOS) require('./public/questions.js');
  const REINOS = global.window.REINOS;
  const cliente = await obterClienteClaude();
  if (cliente) {
    try {
      const { prompt, esquema } = Disputa.pedidoIA(REINOS, cfg);
      const resp = await cliente.beta.messages.create({
        model: 'claude-opus-5-5',
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: esquema } },
        messages: [{ role: 'user', content: prompt }]
      }, { timeout: 90000 });
      if (resp.stop_reason === 'refusal') throw new Error('O modelo recusou o pedido.');
      const texto = resp.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
      const perguntas = Disputa.validarIA(JSON.parse(texto), cfg);
      if (perguntas.length >= 3) return { perguntas, origem: 'ia' };
      throw new Error('Poucas perguntas válidas na resposta.');
    } catch (e) {
      console.error('Geração por IA indisponível, usando o gerador local:', e.message);
      return { perguntas: Disputa.gerarLocal(REINOS, cfg), origem: 'local', aviso: 'A IA não respondeu agora; as perguntas foram montadas pelo gerador automático a partir do banco validado.' };
    }
  }
  return { perguntas: Disputa.gerarLocal(REINOS, cfg), origem: 'local' };
}

// ---------------- disputa ao vivo (salas em memória + Server-Sent Events) ----------------
const salas = new Map(); // pin -> { sala, ouvintes:Set<res>, fimRegistrado }
function transmitir(pin) {
  const s = salas.get(pin); if (!s) return;
  const dados = `data: ${JSON.stringify(Disputa.publico(s.sala))}\n\n`;
  for (const res of s.ouvintes) res.write(dados);
}
function registrarFim(pin) {
  const s = salas.get(pin); if (!s || s.fimRegistrado) return;
  s.fimRegistrado = true;
  const pl = Disputa.placar(s.sala);
  const extra = [500, 300, 200];
  for (const j of pl) {
    if (!db.jogadores[j.uid]) continue;
    const pts = Math.round(j.pts / 10) + (extra[j.pos - 1] || 0);
    if (pts <= 0) continue;
    const d = db.bonus[j.uid] || (db.bonus[j.uid] = { itens: [] });
    d.itens.push({ id: rnd(8), pts, motivo: `Disputa ao vivo "${s.sala.titulo}": ${j.pos}º lugar`, data: new Date().toISOString(), por: 'Disputa ao vivo', disputa: true, pos: j.pos });
  }
  db.disputas.push({ pin, titulo: s.sala.titulo, data: new Date().toISOString(), host: s.sala.hostNome, participantes: pl.length,
    podio: pl.slice(0, 3).map((j) => ({ nome: j.nome, pts: j.pts })) });
  if (db.disputas.length > 300) db.disputas.splice(0, db.disputas.length - 300);
  salvarDb();
}
setInterval(() => {
  const agora = Date.now();
  for (const [pin, s] of salas) {
    const sala = s.sala;
    if (sala.fase === 'pergunta' && (Disputa.tempoEsgotado(sala, agora) || Disputa.todosResponderam(sala))) { Disputa.revelar(sala); transmitir(pin); }
    if (agora - sala.criada > 4 * 3600_000) { for (const r of s.ouvintes) r.end(); salas.delete(pin); }
  }
}, 250).unref();
setInterval(() => { for (const s of salas.values()) for (const r of s.ouvintes) r.write(': ping\n\n'); }, 20000).unref();

// ---------------- API ----------------
async function api(req, res, url) {
  const m = req.method, p = url.pathname, ip = ipDe(req);
  if (!limitar('api:' + ip, 600)) return send(res, 429, { erro: 'Muitas requisições. Aguarde um instante.' });
  // proteção contra CSRF: escrita só com cabeçalho próprio e da mesma origem
  if (m !== 'GET') {
    if (req.headers['x-jogo'] !== '1') return send(res, 403, { erro: 'Requisição recusada.' });
    const origem = req.headers.origin;
    if (origem && origem !== ENTRA.baseUrl && new URL(origem).host !== req.headers.host) return send(res, 403, { erro: 'Origem não autorizada.' });
  }
  const eu = jogadorDaSessao(req);
  const corpo = async (max) => { try { return await readBody(req, max); } catch { return null; } };
  const seg = db.config.seguranca;
  const pinOn = PIN_PERMITIDO && seg.pinAtivo !== false;

  if (m === 'GET' && p === '/api/me') {
    return send(res, 200, { autenticado: !!eu, entra: ENTRA_ON, pin: pinOn,
      jogador: eu ? { id: eu.id, nome: eu.nome, email: eu.email || '', unidade: eu.unidade || '', papel: papelDe(eu), permissoes: permissoesDe(eu), origem: eu.origem } : null });
  }
  if (m === 'POST' && p === '/api/login-pin') {
    if (!pinOn) return send(res, 403, { erro: 'Use o login corporativo Microsoft.' });
    if (!limitar('pin:' + ip, 10)) return send(res, 429, { erro: 'Muitas tentativas. Aguarde um minuto.' });
    const b = await corpo(); if (!b) return send(res, 400, { erro: 'JSON inválido' });
    const nome = norm(b.nome, 40), pin = String(b.pin || '');
    if (nome.length < 3) return send(res, 400, { erro: 'Informe um nome com pelo menos 3 letras.' });
    if (!/^\d{4,8}$/.test(pin)) return send(res, 400, { erro: 'O PIN deve ter de 4 a 8 números.' });
    const id = 'pin:' + nome.toLowerCase();
    let j = db.jogadores[id];
    if (j) {
      if (j.bloqueado) return send(res, 403, { erro: 'Acesso suspenso pela administração.' });
      if (j.travadoAte && Date.parse(j.travadoAte) > Date.now()) return send(res, 423, { erro: 'Conta temporariamente bloqueada por tentativas erradas. Tente mais tarde.' });
      if (!j.pinHash || !crypto.timingSafeEqual(Buffer.from(hashPin(pin, j.salt), 'hex'), Buffer.from(j.pinHash, 'hex'))) {
        j.falhas = (j.falhas || 0) + 1;
        if (j.falhas >= seg.tentativasPin) { j.travadoAte = new Date(Date.now() + seg.bloqueioMin * 60000).toISOString(); j.falhas = 0; auditar(null, 'conta-travada', id, `${seg.tentativasPin} tentativas erradas`, ip); }
        salvarDb();
        return send(res, 401, { erro: 'Este nome já está em uso e o PIN não confere.' });
      }
      j.falhas = 0; j.travadoAte = null;
    } else {
      const salt = rnd(8);
      j = db.jogadores[id] = { id, nome, unidade: norm(b.unidade), salt, pinHash: hashPin(pin, salt), origem: 'pin', pontos: 0, nivel: 1, criado: new Date().toISOString() };
      garantirPrimeiroAdmin(j);
    }
    j.ultimoLogin = new Date().toISOString();
    auditar(j, 'login', id, 'Nome e PIN', ip);
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookie('slm_sid', criarSessao(id), ABSOLUTA / 1000) });
  }
  if (m === 'POST' && (p === '/auth/logout' || p === '/api/logout')) {
    const sid = cookies(req).slm_sid; if (sid) sessoes.delete(sid);
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookie('slm_sid', '', 0) });
  }
  if (m === 'GET' && p === '/api/config') { const { seguranca, ...publica } = db.config; return send(res, 200, publica); }

  // ---- daqui em diante, exige login ----
  if (!eu) return send(res, 401, { erro: 'Entre novamente.' });

  if (m === 'GET' && p === '/api/ranking') {
    return send(res, 200, { ranking: Object.values(db.jogadores).filter((j) => !j.removido && !j.bloqueado).map(linhaPublica).sort((a, b) => b.pontos - a.pontos).slice(0, 500) });
  }
  if (m === 'GET' && p === '/api/premios') return send(res, 200, { premios: Object.values(db.premios) });
  if (p === '/api/progresso') {
    if (m === 'GET') return send(res, 200, { progresso: eu.progresso || null, unidade: eu.unidade || '' });
    if (m === 'PUT') {
      const b = await corpo(); if (!b || typeof b.progresso !== 'object' || !b.progresso) return send(res, 400, { erro: 'Dados inválidos' });
      if (JSON.stringify(b.progresso).length > 200_000) return send(res, 400, { erro: 'Progresso muito grande' });
      const prog = b.progresso;
      const pedidos = Math.max(0, Math.min(Number(prog.pontos) || 0, 50_000_000));
      const aceitos = pontosPermitidos(eu, pedidos);
      if (aceitos < pedidos) {
        eu.suspeitas = (eu.suspeitas || 0) + 1;
        auditar(eu, 'pontos-limitados', eu.id, `Pedido ${pedidos}, aceito ${aceitos}`, ip);
        prog.pontos = aceitos;
      }
      eu.progresso = prog;
      eu.unidade = norm(b.unidade ?? eu.unidade);
      eu.pontos = Math.max(eu.pontos || 0, aceitos);
      eu.nivel = Math.max(1, Math.min(200, Number(prog.nivel) || 1));
      eu.conquistas = Array.isArray(prog.conquistas) ? prog.conquistas.length : 0;
      eu.estrelas = Object.values(prog.estrelas || {}).reduce((a, v) => a + (Number(v) || 0), 0);
      eu.avatar = prog.avatarCfg && typeof prog.avatarCfg === 'object' ? prog.avatarCfg : null;
      eu.titulo = norm(b.titulo, 60);
      eu.atualizado = eu.ultimoSalvo = new Date().toISOString();
      salvarDb();
      return send(res, 200, { ok: true, pontos: eu.pontos, limitado: aceitos < pedidos });
    }
  }
  if (p === '/api/resgates/me') {
    if (m === 'GET') return send(res, 200, db.resgates[eu.id] || { itens: [] });
    if (m === 'PUT') {
      const b = await corpo(); if (!b || !Array.isArray(b.itens)) return send(res, 400, { erro: 'Dados inválidos' });
      const atual = (db.resgates[eu.id] || { itens: [] }).itens;
      const porId = Object.fromEntries(atual.map((i) => [i.id, i]));
      for (const it of b.itens) {
        const velho = porId[it.id];
        if (!velho) {
          const pr = db.premios[it.premioId];
          if (it.status !== 'pendente' || !pr || !pr.ativo || Number(it.custo) !== Number(pr.custo)) return send(res, 400, { erro: 'Pedido de resgate inválido.' });
          if ((pr.estoque || 0) <= 0) return send(res, 409, { erro: 'Prêmio sem estoque.' });
          if ((eu.nivel || 1) < (pr.nivelMin || 1)) return send(res, 403, { erro: `Este prêmio exige nível ${pr.nivelMin}.` });
          const usados = atual.filter((i) => i.premioId === pr.id && !['recusado', 'cancelado'].includes(i.status)).length;
          if (usados >= (pr.limite || 1)) return send(res, 409, { erro: 'Limite de resgates deste prêmio atingido.' });
        } else if (velho.status !== it.status && !(velho.status === 'pendente' && it.status === 'cancelado')) {
          return send(res, 403, { erro: 'Só a gestão altera a situação de um resgate.' });
        }
      }
      if (atual.some((i) => !b.itens.find((x) => x.id === i.id))) return send(res, 400, { erro: 'Não é possível apagar pedidos.' });
      db.resgates[eu.id] = { itens: b.itens.slice(-200).map((i) => porId[i.id]
        ? { ...porId[i.id], status: i.status, atualizado: new Date().toISOString() }
        : { id: norm(i.id, 40), premioId: i.premioId, nome: db.premios[i.premioId].nome, custo: db.premios[i.premioId].custo,
            status: 'pendente', criado: new Date().toISOString(), atualizado: new Date().toISOString(), obs: '' }) };
      auditar(eu, 'resgate-solicitado', eu.id, b.itens.length + ' pedido(s)', ip);
      return send(res, 200, { ok: true });
    }
  }
  if (m === 'GET' && p === '/api/bonus/me') return send(res, 200, db.bonus[eu.id] || { itens: [] });

  // ---- disputa ao vivo ----
  let mt;
  if (m === 'POST' && p === '/api/disputa/gerar') {
    if (!pode(eu, 'disputa.conduzir')) return send(res, 403, { erro: 'Somente facilitadores e administradores criam disputas.' });
    if (!limitar('gerar:' + eu.id, 6)) return send(res, 429, { erro: 'Aguarde um pouco antes de gerar novas perguntas.' });
    const b = await corpo() || {};
    const cfg = { dificuldade: norm(b.dificuldade, 10), temas: Array.isArray(b.temas) ? b.temas.map((t) => norm(t, 20)).slice(0, 12) : [],
      qtd: Number(b.qtd) || 10, tipos: ['mc', 'vf', 'ambos'].includes(b.tipos) ? b.tipos : 'ambos', temaLivre: norm(b.temaLivre, 200) };
    const r = await gerarPerguntas(cfg);
    auditar(eu, 'disputa-perguntas', '', `${r.perguntas.length} perguntas (${r.origem}), ${cfg.dificuldade}`, ip);
    return send(res, 200, r);
  }
  if (m === 'POST' && p === '/api/disputa') {
    if (!pode(eu, 'disputa.conduzir')) return send(res, 403, { erro: 'Somente facilitadores e administradores criam disputas.' });
    const b = await corpo(); if (!b || !Array.isArray(b.perguntas)) return send(res, 400, { erro: 'Dados inválidos' });
    let pin; do { pin = Disputa.gerarPin(); } while (salas.has(pin));
    const sala = Disputa.criarSala({ pin, hostId: eu.id, hostNome: eu.nome, titulo: b.titulo, perguntas: b.perguntas.slice(0, 40), tempo: b.tempo });
    if (sala.perguntas.length < 1) return send(res, 400, { erro: 'Nenhuma pergunta válida.' });
    salas.set(pin, { sala, ouvintes: new Set(), fimRegistrado: false });
    auditar(eu, 'disputa-criada', pin, `${sala.titulo} (${sala.perguntas.length} perguntas)`, ip);
    return send(res, 200, { pin });
  }
  if ((mt = p.match(/^\/api\/disputa\/(\d{6})\/(eventos|entrar|responder|controle)$/))) {
    const pin = mt[1], acao = mt[2], s = salas.get(pin);
    if (!s) return send(res, 404, { erro: 'Sala não encontrada. Confira o PIN.' });
    const sala = s.sala; const ehHost = sala.hostId === eu.id || pode(eu, 'config.editar');
    if (acao === 'eventos' && m === 'GET') {
      res.writeHead(200, cabecalhosSeguranca({ 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' }));
      res.write(`data: ${JSON.stringify(Disputa.publico(sala))}\n\n`);
      s.ouvintes.add(res);
      req.on('close', () => s.ouvintes.delete(res));
      return;
    }
    if (acao === 'entrar' && m === 'POST') {
      const b = await corpo() || {};
      const r = Disputa.entrar(sala, eu.id, b.apelido, b.avatar && typeof b.avatar === 'object' ? b.avatar : null);
      if (!r.ok) return send(res, 409, { erro: r.erro });
      transmitir(pin); return send(res, 200, { ok: true });
    }
    if (acao === 'responder' && m === 'POST') {
      const b = await corpo() || {};
      const r = Disputa.responder(sala, eu.id, Number(b.qi), Number(b.op), Date.now() - sala.inicioQ);
      if (!r) return send(res, 409, { erro: 'Resposta fora do tempo.' });
      transmitir(pin); return send(res, 200, { ok: true, registrada: true });
    }
    if (acao === 'controle' && m === 'POST') {
      if (!ehHost) return send(res, 403, { erro: 'Só quem conduz a disputa controla a sala.' });
      const b = await corpo() || {};
      if (b.acao === 'proxima' || b.acao === 'iniciar') { if (!Disputa.iniciarPergunta(sala, Date.now())) registrarFim(pin); }
      else if (b.acao === 'revelar') Disputa.revelar(sala);
      else if (b.acao === 'encerrar') { Disputa.encerrar(sala); registrarFim(pin); auditar(eu, 'disputa-encerrada', pin, sala.titulo, ip); }
      else if (b.acao === 'remover' && b.uid) Disputa.remover(sala, String(b.uid));
      else return send(res, 400, { erro: 'Ação inválida' });
      transmitir(pin); return send(res, 200, { ok: true });
    }
    return send(res, 405, { erro: 'Método não permitido' });
  }

  // ---- gestão (gestor e administrador) ----
  if (p.startsWith('/api/admin/')) {
    const exigir = (perm) => { if (pode(eu, perm)) return true; send(res, 403, { erro: 'Seu nível de acesso não permite esta ação.' }); return false; };
    if (m === 'GET' && p === '/api/admin/jogadores') {
      if (!exigir('relatorios.ver')) return;
      const verDados = pode(eu, 'jogadores.moderar');
      return send(res, 200, { jogadores: Object.values(db.jogadores).map((j) => ({ ...linhaPublica(j), ...(verDados ? { email: j.email || '', suspeitas: j.suspeitas || 0, ultimoLogin: j.ultimoLogin || null } : {}),
        removido: !!j.removido, bloqueado: !!j.bloqueado, papel: papelDe(j), origem: j.origem })) });
    }
    if (m === 'GET' && p === '/api/admin/disputas') { if (!exigir('relatorios.ver')) return; return send(res, 200, { disputas: db.disputas.slice(-100).reverse() }); }
    if (m === 'PUT' && p === '/api/admin/config') {
      if (!exigir('config.editar')) return;
      const b = await corpo(600_000); if (!b) return send(res, 400, { erro: 'JSON inválido' });
      const logo = String(b.marca?.logo || '');
      if (logo && (!/^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(logo) || logo.length > 450_000)) return send(res, 400, { erro: 'Logo inválido: use PNG, JPG, WEBP ou SVG de até 300 KB.' });
      db.config = {
        ...db.config,
        aviso: norm(b.aviso, 400),
        evento: { ativo: !!b.evento?.ativo, fator: Math.min(5, Math.max(1, Number(b.evento?.fator) || 1)), ate: norm(b.evento?.ate, 10), nome: norm(b.evento?.nome, 80) },
        temporada: { id: norm(b.temporada?.id, 20) || db.config.temporada.id || 't1', nome: norm(b.temporada?.nome, 80), fim: norm(b.temporada?.fim, 10), premiacao: norm(b.temporada?.premiacao, 600) },
        marca: { nome: norm(b.marca?.nome, 60) || 'Senac Mato Grosso', logo }
      };
      auditar(eu, 'config-alterada', '', 'Aviso, evento, temporada ou marca', ip);
      const { seguranca, ...publica } = db.config; return send(res, 200, publica);
    }
    if (p === '/api/admin/seguranca') {
      if (!exigir('seguranca.gerir')) return;
      if (m === 'PUT') {
        const b = await corpo() || {};
        const n = (v, min, max, d) => Math.min(max, Math.max(min, Math.round(Number(v)) || d));
        db.config.seguranca = { sessaoMin: n(b.sessaoMin, 15, 1440, 480), tentativasPin: n(b.tentativasPin, 3, 20, 5), bloqueioMin: n(b.bloqueioMin, 1, 1440, 15),
          limitePontosHora: n(b.limitePontosHora, 1000, 1_000_000, 30000), pinAtivo: ENTRA_ON ? !!b.pinAtivo : true };
        auditar(eu, 'seguranca-alterada', '', JSON.stringify(db.config.seguranca), ip);
      }
      const ativos = [...sessoes.values()].filter((s) => s.exp > Date.now()).length;
      return send(res, 200, { config: db.config.seguranca, status: {
        entra: ENTRA_ON, https: SEGURO, pinPermitido: PIN_PERMITIDO, dominios: DOMINIOS, gruposAd: Object.fromEntries(Object.entries(GRUPOS).map(([k, v]) => [k, !!v])),
        adminsPorEmail: ADMIN_EMAILS.length, sessoesAtivas: ativos,
        suspeitos: Object.values(db.jogadores).filter((j) => j.suspeitas).map((j) => ({ id: j.id, nome: j.nome, suspeitas: j.suspeitas })) } });
    }
    if (m === 'GET' && p === '/api/admin/auditoria') { if (!exigir('auditoria.ver')) return; return send(res, 200, { itens: db.auditoria.slice(-500).reverse() }); }
    if ((mt = p.match(/^\/api\/admin\/premios\/([\w-]{1,40})$/))) {
      if (!exigir('premios.gerir')) return;
      if (m === 'DELETE') { auditar(eu, 'premio-excluido', mt[1], db.premios[mt[1]]?.nome || '', ip); delete db.premios[mt[1]]; salvarDb(); return send(res, 200, { ok: true }); }
      if (m === 'PUT') {
        const b = await corpo(); if (!b) return send(res, 400, { erro: 'JSON inválido' });
        db.premios[mt[1]] = { id: mt[1], nome: norm(b.nome, 100), descricao: norm(b.descricao, 400), custo: Math.max(1, Number(b.custo) || 1),
          estoque: Math.max(0, Number(b.estoque) || 0), nivelMin: Math.max(1, Number(b.nivelMin) || 1), limite: Math.max(1, Number(b.limite) || 1), ativo: !!b.ativo,
          destaque: !!b.destaque, raridade: ['comum', 'raro', 'epico', 'lendario'].includes(b.raridade) ? b.raridade : 'raro' };
        auditar(eu, 'premio-salvo', mt[1], db.premios[mt[1]].nome, ip);
        return send(res, 200, db.premios[mt[1]]);
      }
    }
    if (m === 'GET' && p === '/api/admin/resgates') {
      if (!exigir('resgates.gerir')) return;
      return send(res, 200, { resgates: Object.entries(db.resgates).map(([uid, d]) => ({ uid, nome: db.jogadores[uid]?.nome || '', unidade: db.jogadores[uid]?.unidade || '', itens: d.itens })) });
    }
    if ((mt = p.match(/^\/api\/admin\/resgates\/(.+)$/)) && m === 'PUT') {
      if (!exigir('resgates.gerir')) return;
      const uid = decodeURIComponent(mt[1]); const b = await corpo();
      if (!b || !Array.isArray(b.itens)) return send(res, 400, { erro: 'Dados inválidos' });
      const antes = Object.fromEntries((db.resgates[uid]?.itens || []).map((i) => [i.id, i]));
      for (const it of b.itens) {
        const pr = db.premios[it.premioId];
        if (pr && antes[it.id]?.status === 'pendente' && it.status === 'aprovado') {
          if (pr.estoque <= 0) return send(res, 409, { erro: `Sem estoque de "${pr.nome}".` });
          pr.estoque--;
        }
        if (antes[it.id] && antes[it.id].status !== it.status) auditar(eu, 'resgate-' + norm(it.status, 12), uid, `${antes[it.id].nome}${it.obs ? ' — ' + it.obs : ''}`, ip);
      }
      db.resgates[uid] = { itens: b.itens.filter((i) => antes[i.id]).map((i) => ({ ...antes[i.id], status: norm(i.status, 12), obs: norm(i.obs, 200), atualizado: new Date().toISOString() })) };
      salvarDb(); return send(res, 200, { ok: true });
    }
    if ((mt = p.match(/^\/api\/admin\/bonus\/(.+)$/)) && m === 'POST') {
      if (!exigir('bonus.conceder')) return;
      const uid = decodeURIComponent(mt[1]); const b = await corpo();
      if (!db.jogadores[uid]) return send(res, 404, { erro: 'Jogador não encontrado' });
      const pts = Math.round(Number(b?.pts) || 0);
      if (!pts || Math.abs(pts) > 100_000) return send(res, 400, { erro: 'Informe uma quantidade de pontos válida.' });
      const d = db.bonus[uid] || (db.bonus[uid] = { itens: [] });
      d.itens.push({ id: rnd(8), pts, motivo: norm(b.motivo, 200) || 'Bonificação', data: new Date().toISOString(), por: eu.nome });
      auditar(eu, 'bonus-concedido', uid, `${pts} pts — ${norm(b.motivo, 200)}`, ip);
      return send(res, 200, d);
    }
    if ((mt = p.match(/^\/api\/admin\/jogador\/(.+)$/)) && m === 'PUT') {
      const uid = decodeURIComponent(mt[1]); const b = await corpo() || {}; const j = db.jogadores[uid];
      if (!j) return send(res, 404, { erro: 'Jogador não encontrado' });
      if ('removido' in b) { if (!exigir('jogadores.moderar')) return; j.removido = !!b.removido; auditar(eu, j.removido ? 'retirado-ranking' : 'restaurado-ranking', uid, j.nome, ip); }
      if ('bloqueado' in b) {
        if (!exigir('seguranca.gerir')) return;
        if (uid === eu.id) return send(res, 400, { erro: 'Você não pode bloquear seu próprio acesso.' });
        j.bloqueado = !!b.bloqueado;
        if (j.bloqueado) for (const [sid, s] of sessoes) if (s.uid === uid) sessoes.delete(sid);
        auditar(eu, j.bloqueado ? 'acesso-bloqueado' : 'acesso-liberado', uid, j.nome, ip);
      }
      if ('papel' in b) {
        if (!exigir('papeis.definir')) return;
        const novo = PAPEIS.includes(b.papel) ? b.papel : 'participante';
        if (uid === eu.id && novo !== 'admin') return send(res, 400, { erro: 'Você não pode reduzir seu próprio acesso.' });
        if (novo === 'admin') { if (!db.admins.includes(uid)) db.admins.push(uid); j.papel = 'admin'; }
        else { db.admins = db.admins.filter((x) => x !== uid); j.papel = novo; }
        auditar(eu, 'papel-alterado', uid, `${j.nome}: ${novo}`, ip);
      }
      salvarDb(); return send(res, 200, { ok: true, papel: papelDe(j) });
    }
  }
  return send(res, 404, { erro: 'Rota não encontrada' });
}

// ---------------- estáticos ----------------
function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR + path.sep) || path.basename(file).startsWith('.')) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, cabecalhosSeguranca({ 'Content-Type': 'text/plain; charset=utf-8' })); return res.end('Não encontrado'); }
    const tipo = MIME[path.extname(file)] || 'application/octet-stream';
    const base = cabecalhosSeguranca({ 'Content-Type': tipo, 'Accept-Ranges': 'bytes', 'Cache-Control': tipo.startsWith('text/html') ? 'no-cache' : 'public, max-age=3600',
      ...(tipo.startsWith('text/html') ? { 'Content-Security-Policy': CSP } : {}) });
    const faixa = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (faixa && (faixa[1] || faixa[2])) {
      let ini = faixa[1] ? Number(faixa[1]) : st.size - Number(faixa[2]);
      let fim = faixa[1] && faixa[2] ? Number(faixa[2]) : st.size - 1;
      if (!faixa[1]) fim = st.size - 1;
      if (ini < 0 || ini >= st.size || fim >= st.size || ini > fim) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
      res.writeHead(206, { ...base, 'Content-Range': `bytes ${ini}-${fim}/${st.size}`, 'Content-Length': fim - ini + 1 });
      return fs.createReadStream(file, { start: ini, end: fim }).pipe(res);
    }
    res.writeHead(200, { ...base, 'Content-Length': st.size });
    fs.createReadStream(file).pipe(res);
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const erro = (e) => { console.error(e); if (!res.headersSent) send(res, 500, { erro: 'Erro interno' }); };
  if (url.pathname === '/auth/login') { if (!ENTRA_ON) return redirect(res, '/'); if (!limitar('login:' + ipDe(req), 20)) return send(res, 429, { erro: 'Muitas tentativas.' }); return iniciarLoginEntra(res); }
  if (url.pathname === '/auth/callback') return concluirLoginEntra(req, res, url).catch(erro);
  if (url.pathname.startsWith('/api/') || url.pathname === '/auth/logout') return api(req, res, url).catch(erro);
  serveStatic(req, res, url);
}).listen(PORT, () => {
  console.log(`Academia de Licitações com Gelisete: http://localhost:${PORT}`);
  console.log(ENTRA_ON ? `Login Microsoft Entra ID ativo (locatário ${ENTRA.tenant}).` : 'Entra ID não configurado: usando login por nome + PIN (modo de testes).');
});
