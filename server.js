// Local server for the speedrun notebook: serves the app and saves edits to ./content.
// Run with `npm start`, then open http://localhost:4747

const http = require('http');
const fs = require('fs');
const path = require('path');
const C = require('./lib/content');

const PORT = Number(process.env.PORT) || 4747;
const PUBLIC = path.join(__dirname, 'public');
const VENDOR = {
  '/vendor/marked.js': path.join(__dirname, 'node_modules/marked/lib/marked.umd.js'),
};
const KATEX_DIR = path.join(__dirname, 'node_modules/katex/dist');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
};

const STATUS_WORDS = {
  papers: { todo: 'Queued %', skimmed: 'Skimmed %', read: 'Read %', summarized: 'Summarized %' },
};
const KIND_NOUN = { papers: 'paper' };

function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 5e6) req.destroy(); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

function serveFile(res, file) {
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, 'Not found', 'text/plain');
    send(res, 200, buf, TYPES[path.extname(file)] || 'application/octet-stream');
  });
}

function safeJoin(root, rel) {
  const p = path.normalize(path.join(root, rel));
  return p.startsWith(root) ? p : null;
}

async function api(req, res, parts) {
  const [, , resource, kind, slug] = parts; // ['', 'api', resource, kind, slug]

  if (req.method === 'GET' && resource === 'data') return send(res, 200, C.loadAll());

  if (req.method === 'PUT' && ['board', 'settings', 'todos'].includes(resource)) {
    const body = await readBody(req);
    C.writeJSON(`${resource}.json`, body);
    if (resource !== 'settings') C.logActivity({ ref: resource });
    return send(res, 200, { ok: true });
  }

  if (req.method === 'POST' && resource === 'log') {
    const { text, ref = null } = await readBody(req);
    if (typeof text === 'string' && text.trim()) C.logActivity({ ref, event: text.slice(0, 300) });
    return send(res, 200, { ok: true });
  }

  if (resource === 'doc' && C.validKind(kind)) {
    // Create a document
    if (req.method === 'POST' && !slug) {
      const { title = 'Untitled', meta = {}, body = '' } = await readBody(req);
      const newSlug = C.uniqueSlug(kind, title);
      const doc = C.writeDoc(kind, newSlug, { title, ...meta, added: C.today() }, body);
      C.logActivity({ ref: `${kind}/${newSlug}`, words: C.wordCount(body), event: `Added ${KIND_NOUN[kind]} “${title}”` });
      return send(res, 201, doc);
    }
    if (!slug || !C.validSlug(slug)) return send(res, 400, { error: 'Invalid document name' });
    const prev = C.readDoc(kind, slug);
    if (!prev) return send(res, 404, { error: 'Document not found' });

    if (req.method === 'PUT') {
      const { meta = prev.meta, body = prev.body } = await readBody(req);
      const doc = C.writeDoc(kind, slug, meta, body);
      const delta = C.wordCount(body) - C.wordCount(prev.body);
      let event = null;
      const words = STATUS_WORDS[kind];
      if (words && meta.status !== prev.meta.status && words[meta.status]) {
        event = words[meta.status].replace('%', `“${meta.title || slug}”`);
      }
      C.logActivity({ ref: `${kind}/${slug}`, words: delta, event, extra: event ? { status: meta.status } : {} });
      return send(res, 200, doc);
    }
    if (req.method === 'DELETE') {
      C.trashDoc(kind, slug);
      return send(res, 200, { ok: true });
    }
  }
  return send(res, 404, { error: 'Unknown request' });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname);
    const parts = pathname.split('/');

    if (parts[1] === 'api') return await api(req, res, parts);
    if (VENDOR[pathname]) return serveFile(res, VENDOR[pathname]);
    if (pathname.startsWith('/vendor/katex/')) {
      const file = safeJoin(KATEX_DIR, pathname.slice('/vendor/katex/'.length));
      return file ? serveFile(res, file) : send(res, 403, 'Forbidden', 'text/plain');
    }
    const file = safeJoin(PUBLIC, pathname === '/' ? 'index.html' : pathname);
    return file ? serveFile(res, file) : send(res, 403, 'Forbidden', 'text/plain');
  } catch (err) {
    console.error(err);
    send(res, 500, { error: err.message });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Speedrun notebook running at http://localhost:${PORT}`);
});
