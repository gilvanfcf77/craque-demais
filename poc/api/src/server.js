import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadData, validateData } from './data.js';
import { DEFAULT_CONFIG } from './questions.js';
import { createMatchStore, HttpError } from './matches.js';

const PORT = Number(process.env.PORT) || 3001;
const MAX_BODY_BYTES = 10_000;
// Built front-end (npm run build). In dev Vite serves it instead, so it may not exist.
const STATIC_DIR = resolve(
  process.env.STATIC_DIR ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'web', 'dist'),
);
const serveStatic = existsSync(join(STATIC_DIR, 'index.html'));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
};

const data = loadData();
const { errors, warnings } = validateData(data, DEFAULT_CONFIG);
if (errors.length) {
  console.error('Dados inválidos:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}
const unverified = warnings.filter((w) => w.startsWith('não conferido')).length;
const store = createMatchStore(data);

const routes = [
  ['GET', /^\/api\/health$/, () => ({
    ok: true,
    players: data.players.length,
    stats: data.stats.length,
    unverifiedStats: unverified,
    activeMatches: store.size(),
  })],
  ['POST', /^\/api\/matches$/, (_, body) => store.create(body)],
  ['GET', /^\/api\/matches\/([\w-]+)\/rounds\/(\d+)$/, ([id, n]) => store.openRound(id, n)],
  ['POST', /^\/api\/matches\/([\w-]+)\/rounds\/(\d+)\/answer$/, ([id, n], body) =>
    store.answer(id, n, body?.choice ?? null)],
  ['GET', /^\/api\/matches\/([\w-]+)\/summary$/, ([id]) => store.summary(id)],
];

function readBody(req) {
  return new Promise((resolveBody, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'Corpo grande demais'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolveBody({});
      try {
        resolveBody(JSON.parse(raw));
      } catch {
        reject(new HttpError(400, 'JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(payload));
}

async function handleApi(req, res, pathname) {
  try {
    for (const [method, pattern, handler] of routes) {
      const match = pattern.exec(pathname);
      if (!match || method !== req.method) continue;
      const body = method === 'POST' ? await readBody(req) : undefined;
      sendJson(res, 200, await handler(match.slice(1), body));
      return;
    }
    throw new HttpError(404, 'Rota não encontrada');
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error(err);
    sendJson(res, status, { error: status === 500 ? 'Erro interno' : err.message });
  }
}

function sendFile(res, file, cache) {
  res.writeHead(200, {
    'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
    // Vite puts a content hash in asset names, so those can be cached forever.
    'Cache-Control': cache ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  createReadStream(file).pipe(res);
}

function handleStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'Método não permitido' });
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return sendJson(res, 400, { error: 'Endereço inválido' });
  }
  const file = normalize(join(STATIC_DIR, decoded));
  if (!file.startsWith(STATIC_DIR + sep) && file !== STATIC_DIR) return sendJson(res, 403, { error: 'Proibido' });
  if (existsSync(file) && statSync(file).isFile()) return sendFile(res, file, pathname.startsWith('/assets/'));
  // Single-page app: unknown paths get the index.
  sendFile(res, join(STATIC_DIR, 'index.html'), false);
}

const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  const started = Date.now();
  res.on('finish', () => {
    if (pathname.startsWith('/api/')) console.log(`${req.method} ${pathname} ${res.statusCode} ${Date.now() - started}ms`);
  });

  if (pathname.startsWith('/api/')) return handleApi(req, res, pathname);
  if (serveStatic) return handleStatic(req, res, pathname);
  sendJson(res, 404, { error: 'Front não compilado. Em desenvolvimento, use o Vite (npm run dev).' });
});

server.listen(PORT, () => {
  console.log(`Craque Demais em http://localhost:${PORT}${serveStatic ? '' : ' (só API)'}`);
  console.log(`${data.players.length} jogadores, ${data.stats.length} estatísticas (${unverified} não conferidas)`);
});
