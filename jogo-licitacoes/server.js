/*
 * Servidor do jogo "A Jornada do Senhor dos Magos" (sem dependências externas).
 *   node server.js           -> http://localhost:3000
 *   PORT=8080 node server.js
 *
 * Serve os arquivos de /public e uma API simples de jogadores e ranking,
 * persistida em data/jogadores.json.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'jogadores.json');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};

// ---------- persistência ----------
function loadDb() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch { return { jogadores: {} }; }
}
let db = loadDb();
let saveTimer = null;
function saveDb() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
    fs.renameSync(tmp, DB_FILE);
  }, 200);
}

const hashPin = (pin, salt) => crypto.scryptSync(String(pin), salt, 32).toString('hex');
const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ');
const keyOf = (nome) => norm(nome).toLowerCase();

function publicPlayer(p) {
  return { nome: p.nome, unidade: p.unidade, pontos: p.pontos || 0, nivel: p.nivel || 1,
    conquistas: p.conquistas || 0, estrelas: p.estrelas || 0, avatar: p.avatar || '🧙', atualizado: p.atualizado };
}

// ---------- utilidades HTTP ----------
function send(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
  res.end(data);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 200_000) { reject(new Error('payload grande')); req.destroy(); } });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); } });
  });
}
function auth(body) {
  const p = db.jogadores[keyOf(body.nome)];
  if (!p || !body.token || p.token !== body.token) return null;
  return p;
}

// ---------- rotas da API ----------
async function api(req, res, url) {
  if (req.method === 'GET' && url.pathname === '/api/ranking') {
    const lista = Object.values(db.jogadores).map(publicPlayer)
      .sort((a, b) => b.pontos - a.pontos || b.estrelas - a.estrelas).slice(0, 200);
    return send(res, 200, { ranking: lista, total: Object.keys(db.jogadores).length });
  }
  if (req.method !== 'POST') return send(res, 405, { erro: 'Método não permitido' });
  let body;
  try { body = await readBody(req); } catch { return send(res, 400, { erro: 'JSON inválido' }); }

  if (url.pathname === '/api/registrar') {
    const nome = norm(body.nome).slice(0, 40);
    const unidade = norm(body.unidade).slice(0, 60);
    const pin = String(body.pin || '');
    if (nome.length < 3) return send(res, 400, { erro: 'Informe um nome com pelo menos 3 letras.' });
    if (!/^\d{4,8}$/.test(pin)) return send(res, 400, { erro: 'O PIN deve ter de 4 a 8 números.' });
    const k = keyOf(nome);
    const existente = db.jogadores[k];
    if (existente) {
      // Já existe: funciona como login
      if (hashPin(pin, existente.salt) !== existente.pinHash) return send(res, 401, { erro: 'Este nome já está em uso e o PIN não confere.' });
      existente.token = crypto.randomBytes(16).toString('hex');
      saveDb();
      return send(res, 200, { token: existente.token, nome: existente.nome, unidade: existente.unidade, progresso: existente.progresso || null });
    }
    const salt = crypto.randomBytes(8).toString('hex');
    db.jogadores[k] = { nome, unidade, salt, pinHash: hashPin(pin, salt), token: crypto.randomBytes(16).toString('hex'),
      pontos: 0, nivel: 1, conquistas: 0, estrelas: 0, criado: new Date().toISOString(), atualizado: new Date().toISOString() };
    saveDb();
    return send(res, 201, { token: db.jogadores[k].token, nome, unidade, progresso: null });
  }

  if (url.pathname === '/api/sincronizar') {
    const p = auth(body);
    if (!p) return send(res, 401, { erro: 'Sessão inválida. Entre novamente.' });
    const prog = body.progresso || {};
    const json = JSON.stringify(prog);
    if (json.length > 150_000) return send(res, 400, { erro: 'Progresso muito grande.' });
    // Validação básica para evitar pontuações absurdas
    const pontos = Math.max(0, Math.min(Number(prog.pontos) || 0, 5_000_000));
    p.progresso = prog;
    p.pontos = Math.max(p.pontos || 0, pontos); // nunca reduz o ranking por engano
    p.nivel = Number(prog.nivel) || 1;
    p.conquistas = Array.isArray(prog.conquistas) ? prog.conquistas.length : 0;
    p.estrelas = Object.values(prog.estrelas || {}).reduce((a, b) => a + (Number(b) || 0), 0);
    p.avatar = typeof prog.avatar === 'string' ? prog.avatar.slice(0, 4) : '🧙';
    p.atualizado = new Date().toISOString();
    saveDb();
    const lista = Object.values(db.jogadores).sort((a, b) => (b.pontos || 0) - (a.pontos || 0));
    return send(res, 200, { ok: true, posicao: lista.indexOf(p) + 1, total: lista.length });
  }
  return send(res, 404, { erro: 'Rota não encontrada' });
}

// ---------- arquivos estáticos ----------
function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Não encontrado'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    api(req, res, url).catch((e) => { console.error(e); send(res, 500, { erro: 'Erro interno' }); });
  } else {
    serveStatic(req, res, url);
  }
}).listen(PORT, () => console.log(`🧙 Jornada do Senhor dos Magos rodando em http://localhost:${PORT}`));
