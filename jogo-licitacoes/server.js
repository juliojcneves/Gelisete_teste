/*
 * Servidor da "Academia de Licitações com Gelisete" (Node 18+, sem dependências).
 *
 *   node server.js                         -> http://localhost:3000 (modo PIN, para testes)
 *
 * Login corporativo com Microsoft Entra ID (antigo Azure AD): defina as variáveis
 *   AZURE_TENANT_ID      ID do locatário (tenant) do Senac
 *   AZURE_CLIENT_ID      ID do aplicativo registrado no Entra ID
 *   AZURE_CLIENT_SECRET  segredo do aplicativo
 *   BASE_URL             endereço público do jogo, ex.: https://licitacoes.senac.br
 *                        (a URL de retorno registrada no Entra deve ser BASE_URL + /auth/callback)
 * Opcionais:
 *   ADMIN_EMAILS         e-mails dos administradores, separados por vírgula
 *   ADMIN_GROUP_ID       ID de um grupo do AD cujos membros são administradores
 *                        (exige a declaração "groups" no token, configurada no registro do app)
 *   ALLOWED_DOMAINS      domínios de e-mail aceitos, ex.: senac.br,mt.senac.br
 *   ALLOW_PIN_LOGIN=1    mantém o login por nome + PIN mesmo com o Entra ID configurado
 *   PORT                 porta (padrão 3000)
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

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
const PIN_ON = !ENTRA_ON || process.env.ALLOW_PIN_LOGIN === '1';
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
const ADMIN_GROUP = process.env.ADMIN_GROUP_ID || '';
const DOMINIOS = (process.env.ALLOWED_DOMAINS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
const SEGURO = ENTRA.baseUrl.startsWith('https://');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};

// ---------------- persistência ----------------
function novoDb() {
  return {
    jogadores: {}, admins: [], resgates: {}, bonus: {},
    config: { aviso: '', evento: { ativo: false, fator: 2, ate: '', nome: '' }, temporada: { nome: 'Temporada 1', fim: '', premiacao: '' } },
    premios: {
      exemplo1: { id: 'exemplo1', nome: 'Certificado digital "Mestre das Licitações"', descricao: 'Exemplo: edite ou exclua no painel do administrador.', custo: 3000, estoque: 50, nivelMin: 5, limite: 1, ativo: true },
      exemplo2: { id: 'exemplo2', nome: 'Destaque no informativo interno', descricao: 'Exemplo: edite ou exclua no painel do administrador.', custo: 6000, estoque: 5, nivelMin: 8, limite: 1, ativo: true }
    }
  };
}
function carregarDb() {
  let d;
  try { d = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { return novoDb(); }
  const base = novoDb();
  d = { ...base, ...d, config: { ...base.config, ...(d.config || {}) } };
  // migra jogadores da versão anterior (chave = nome)
  for (const [k, j] of Object.entries(d.jogadores)) {
    if (!j.id) { j.id = 'pin:' + k; delete d.jogadores[k]; d.jogadores[j.id] = j; }
  }
  return d;
}
let db = carregarDb();
let saveTimer = null;
function salvarDb() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE + '.tmp', JSON.stringify(db, null, 1));
    fs.renameSync(DB_FILE + '.tmp', DB_FILE);
  }, 200);
}

// ---------------- utilidades ----------------
const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const rnd = (n = 24) => b64url(crypto.randomBytes(n));
const norm = (s, max = 60) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, max);
const hashPin = (pin, salt) => crypto.scryptSync(String(pin), salt, 32).toString('hex');

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}
function redirect(res, url, cookies = []) { res.writeHead(302, { Location: url, 'Set-Cookie': cookies }); res.end(); }
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 300_000) { reject(new Error('grande')); req.destroy(); } });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); } });
  });
}
function cookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
}
const cookie = (nome, valor, maxAge) => `${nome}=${encodeURIComponent(valor)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${SEGURO ? '; Secure' : ''}`;

// ---------------- sessões ----------------
const sessoes = new Map(); // sid -> { uid, exp }
const DURACAO = 12 * 3600 * 1000;
function criarSessao(uid) { const sid = rnd(32); sessoes.set(sid, { uid, exp: Date.now() + DURACAO }); return sid; }
function jogadorDaSessao(req) {
  const sid = cookies(req).slm_sid;
  const s = sid && sessoes.get(sid);
  if (!s || s.exp < Date.now()) { if (sid) sessoes.delete(sid); return null; }
  return db.jogadores[s.uid] || null;
}
function ehAdmin(j) {
  if (!j) return false;
  if (db.admins.includes(j.id)) return true;
  if (j.email && ADMIN_EMAILS.includes(j.email.toLowerCase())) return true;
  if (ADMIN_GROUP && Array.isArray(j.grupos) && j.grupos.includes(ADMIN_GROUP)) return true;
  return false;
}
function garantirPrimeiroAdmin(j) {
  // Sem nenhum administrador configurado, o primeiro jogador a entrar vira administrador.
  if (!ADMIN_EMAILS.length && !ADMIN_GROUP && db.admins.length === 0) {
    db.admins.push(j.id);
    console.log(`Primeiro acesso: ${j.nome} definido(a) como administrador(a) do jogo.`);
  }
}
function linhaPublica(j) {
  return { id: j.id, nome: j.nome, unidade: j.unidade || '', avatar: j.avatar || null, pontos: j.pontos || 0, nivel: j.nivel || 1,
    conquistas: j.conquistas || 0, estrelas: j.estrelas || 0, atualizado: j.atualizado || null };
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
    if (DOMINIOS.length && !DOMINIOS.some((d) => email.endsWith('@' + d))) return falha('Seu e-mail não pertence a um domínio autorizado.');
    const id = 'aad:' + c.oid;
    const j = db.jogadores[id] || (db.jogadores[id] = { id, pontos: 0, nivel: 1, criado: new Date().toISOString() });
    Object.assign(j, { nome: norm(c.name || email, 80), email, grupos: Array.isArray(c.groups) ? c.groups : [], origem: 'entra' });
    garantirPrimeiroAdmin(j);
    salvarDb();
    redirect(res, '/', [cookie('slm_sid', criarSessao(id), DURACAO / 1000), cookie('slm_oidc', '', 0)]);
  } catch (e) {
    console.error('Login Entra ID:', e.message);
    falha('Não foi possível validar seu login corporativo.');
  }
}

// ---------------- API ----------------
async function api(req, res, url) {
  const m = req.method, p = url.pathname;
  const eu = jogadorDaSessao(req);
  const corpo = async () => { try { return await readBody(req); } catch { return null; } };

  if (m === 'GET' && p === '/api/me') {
    return send(res, 200, { autenticado: !!eu, entra: ENTRA_ON, pin: PIN_ON,
      jogador: eu ? { id: eu.id, nome: eu.nome, email: eu.email || '', unidade: eu.unidade || '', admin: ehAdmin(eu), origem: eu.origem } : null });
  }
  if (m === 'POST' && p === '/api/login-pin') {
    if (!PIN_ON) return send(res, 403, { erro: 'Use o login corporativo Microsoft.' });
    const b = await corpo(); if (!b) return send(res, 400, { erro: 'JSON inválido' });
    const nome = norm(b.nome, 40), pin = String(b.pin || '');
    if (nome.length < 3) return send(res, 400, { erro: 'Informe um nome com pelo menos 3 letras.' });
    if (!/^\d{4,8}$/.test(pin)) return send(res, 400, { erro: 'O PIN deve ter de 4 a 8 números.' });
    const id = 'pin:' + nome.toLowerCase();
    let j = db.jogadores[id];
    if (j) { if (!j.pinHash || hashPin(pin, j.salt) !== j.pinHash) return send(res, 401, { erro: 'Este nome já está em uso e o PIN não confere.' }); }
    else {
      const salt = rnd(8);
      j = db.jogadores[id] = { id, nome, unidade: norm(b.unidade), salt, pinHash: hashPin(pin, salt), origem: 'pin', pontos: 0, nivel: 1, criado: new Date().toISOString() };
      garantirPrimeiroAdmin(j);
      salvarDb();
    }
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookie('slm_sid', criarSessao(id), DURACAO / 1000) });
  }
  if (m === 'POST' && p === '/auth/logout' || m === 'POST' && p === '/api/logout') {
    const sid = cookies(req).slm_sid; if (sid) sessoes.delete(sid);
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookie('slm_sid', '', 0) });
  }
  if (m === 'GET' && p === '/api/ranking') {
    return send(res, 200, { ranking: Object.values(db.jogadores).filter((j) => !j.removido).map(linhaPublica).sort((a, b) => b.pontos - a.pontos).slice(0, 500) });
  }
  if (m === 'GET' && p === '/api/config') return send(res, 200, db.config);
  if (m === 'GET' && p === '/api/premios') return send(res, 200, { premios: Object.values(db.premios) });

  // ---- daqui em diante, exige login ----
  if (!eu) return send(res, 401, { erro: 'Entre novamente.' });

  if (p === '/api/progresso') {
    if (m === 'GET') return send(res, 200, { progresso: eu.progresso || null, unidade: eu.unidade || '' });
    if (m === 'PUT') {
      const b = await corpo(); if (!b || typeof b.progresso !== 'object') return send(res, 400, { erro: 'Dados inválidos' });
      if (JSON.stringify(b.progresso).length > 200_000) return send(res, 400, { erro: 'Progresso muito grande' });
      const prog = b.progresso;
      eu.progresso = prog;
      eu.unidade = norm(b.unidade ?? eu.unidade);
      eu.pontos = Math.max(eu.pontos || 0, Math.min(Number(prog.pontos) || 0, 10_000_000));
      eu.nivel = Number(prog.nivel) || 1;
      eu.conquistas = Array.isArray(prog.conquistas) ? prog.conquistas.length : 0;
      eu.estrelas = Object.values(prog.estrelas || {}).reduce((a, v) => a + (Number(v) || 0), 0);
      eu.avatar = prog.avatarCfg && typeof prog.avatarCfg === 'object' ? prog.avatarCfg : null;
      eu.atualizado = new Date().toISOString();
      salvarDb();
      return send(res, 200, { ok: true });
    }
  }
  if (p === '/api/resgates/me') {
    if (m === 'GET') return send(res, 200, db.resgates[eu.id] || { itens: [] });
    if (m === 'PUT') {
      const b = await corpo(); if (!b || !Array.isArray(b.itens)) return send(res, 400, { erro: 'Dados inválidos' });
      const atual = (db.resgates[eu.id] || { itens: [] }).itens;
      const porId = Object.fromEntries(atual.map((i) => [i.id, i]));
      // o jogador só pode criar pedidos "pendente" ou cancelar os próprios pendentes
      for (const it of b.itens) {
        const velho = porId[it.id];
        if (!velho) {
          const pr = db.premios[it.premioId];
          if (it.status !== 'pendente' || !pr || !pr.ativo || Number(it.custo) !== Number(pr.custo)) return send(res, 400, { erro: 'Pedido de resgate inválido.' });
        } else if (velho.status !== it.status && !(velho.status === 'pendente' && it.status === 'cancelado')) {
          return send(res, 403, { erro: 'Só o administrador altera o status de um resgate.' });
        }
      }
      if (atual.some((i) => !b.itens.find((x) => x.id === i.id))) return send(res, 400, { erro: 'Não é possível apagar pedidos.' });
      db.resgates[eu.id] = { itens: b.itens.slice(-200).map((i) => porId[i.id]
        ? { ...porId[i.id], status: i.status, atualizado: new Date().toISOString() }
        : { id: norm(i.id, 40), premioId: i.premioId, nome: db.premios[i.premioId].nome, custo: db.premios[i.premioId].custo,
            status: 'pendente', criado: new Date().toISOString(), atualizado: new Date().toISOString(), obs: '' }) };
      salvarDb();
      return send(res, 200, { ok: true });
    }
  }
  if (m === 'GET' && p === '/api/bonus/me') return send(res, 200, db.bonus[eu.id] || { itens: [] });

  // ---- administração ----
  if (p.startsWith('/api/admin/')) {
    if (!ehAdmin(eu)) return send(res, 403, { erro: 'Acesso restrito ao administrador.' });
    if (m === 'GET' && p === '/api/admin/jogadores') {
      return send(res, 200, { jogadores: Object.values(db.jogadores).map((j) => ({ ...linhaPublica(j), email: j.email || '', removido: !!j.removido, admin: ehAdmin(j), origem: j.origem })) });
    }
    if (m === 'PUT' && p === '/api/admin/config') {
      const b = await corpo(); if (!b) return send(res, 400, { erro: 'JSON inválido' });
      db.config = {
        aviso: norm(b.aviso, 400),
        evento: { ativo: !!b.evento?.ativo, fator: Math.min(5, Math.max(1, Number(b.evento?.fator) || 1)), ate: norm(b.evento?.ate, 10), nome: norm(b.evento?.nome, 80) },
        temporada: { nome: norm(b.temporada?.nome, 80), fim: norm(b.temporada?.fim, 10), premiacao: norm(b.temporada?.premiacao, 600) }
      };
      salvarDb(); return send(res, 200, db.config);
    }
    let mt;
    if ((mt = p.match(/^\/api\/admin\/premios\/([\w-]{1,40})$/))) {
      if (m === 'DELETE') { delete db.premios[mt[1]]; salvarDb(); return send(res, 200, { ok: true }); }
      if (m === 'PUT') {
        const b = await corpo(); if (!b) return send(res, 400, { erro: 'JSON inválido' });
        db.premios[mt[1]] = { id: mt[1], nome: norm(b.nome, 100), descricao: norm(b.descricao, 400), custo: Math.max(1, Number(b.custo) || 1),
          estoque: Math.max(0, Number(b.estoque) || 0), nivelMin: Math.max(1, Number(b.nivelMin) || 1), limite: Math.max(1, Number(b.limite) || 1), ativo: !!b.ativo };
        salvarDb(); return send(res, 200, db.premios[mt[1]]);
      }
    }
    if (m === 'GET' && p === '/api/admin/resgates') {
      return send(res, 200, { resgates: Object.entries(db.resgates).map(([uid, d]) => ({ uid, nome: db.jogadores[uid]?.nome || '', unidade: db.jogadores[uid]?.unidade || '', itens: d.itens })) });
    }
    if ((mt = p.match(/^\/api\/admin\/resgates\/(.+)$/)) && m === 'PUT') {
      const uid = decodeURIComponent(mt[1]); const b = await corpo();
      if (!b || !Array.isArray(b.itens)) return send(res, 400, { erro: 'Dados inválidos' });
      const antes = Object.fromEntries((db.resgates[uid]?.itens || []).map((i) => [i.id, i]));
      for (const it of b.itens) { // baixa de estoque ao aprovar
        const pr = db.premios[it.premioId];
        if (pr && antes[it.id]?.status === 'pendente' && it.status === 'aprovado') {
          if (pr.estoque <= 0) return send(res, 409, { erro: `Sem estoque de "${pr.nome}".` });
          pr.estoque--;
        }
      }
      db.resgates[uid] = { itens: b.itens };
      salvarDb(); return send(res, 200, { ok: true });
    }
    if ((mt = p.match(/^\/api\/admin\/bonus\/(.+)$/)) && m === 'POST') {
      const uid = decodeURIComponent(mt[1]); const b = await corpo();
      if (!db.jogadores[uid]) return send(res, 404, { erro: 'Jogador não encontrado' });
      const pts = Math.round(Number(b?.pts) || 0);
      if (!pts || Math.abs(pts) > 100_000) return send(res, 400, { erro: 'Informe uma quantidade de pontos válida.' });
      const d = db.bonus[uid] || (db.bonus[uid] = { itens: [] });
      d.itens.push({ id: rnd(8), pts, motivo: norm(b.motivo, 200) || 'Bonificação', data: new Date().toISOString(), por: eu.nome });
      salvarDb(); return send(res, 200, d);
    }
    if ((mt = p.match(/^\/api\/admin\/jogador\/(.+)$/)) && m === 'PUT') {
      const uid = decodeURIComponent(mt[1]); const b = await corpo(); const j = db.jogadores[uid];
      if (!j) return send(res, 404, { erro: 'Jogador não encontrado' });
      if ('removido' in b) j.removido = !!b.removido;
      if ('admin' in b) {
        if (b.admin && !db.admins.includes(uid)) db.admins.push(uid);
        if (!b.admin) { if (uid === eu.id) return send(res, 400, { erro: 'Você não pode remover seu próprio acesso.' }); db.admins = db.admins.filter((x) => x !== uid); }
      }
      salvarDb(); return send(res, 200, { ok: true });
    }
  }
  return send(res, 404, { erro: 'Rota não encontrada' });
}

// ---------------- estáticos ----------------
function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Não encontrado'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
    res.end(data);
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const erro = (e) => { console.error(e); if (!res.headersSent) send(res, 500, { erro: 'Erro interno' }); };
  if (url.pathname === '/auth/login') { if (!ENTRA_ON) return redirect(res, '/'); return iniciarLoginEntra(res); }
  if (url.pathname === '/auth/callback') return concluirLoginEntra(req, res, url).catch(erro);
  if (url.pathname.startsWith('/api/') || url.pathname === '/auth/logout') return api(req, res, url).catch(erro);
  serveStatic(req, res, url);
}).listen(PORT, () => {
  console.log(`Academia de Licitações com Gelisete: http://localhost:${PORT}`);
  console.log(ENTRA_ON ? `Login Microsoft Entra ID ativo (locatário ${ENTRA.tenant}).` : 'Entra ID não configurado: usando login por nome + PIN (modo de testes).');
});
