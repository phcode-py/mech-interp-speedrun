// Reads and writes the notebook's content folder.
// Every paper is a Markdown file with a small
// front-matter header, so the whole notebook stays readable and git-friendly.

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'content');
const KINDS = ['papers'];

// ---------- front matter ----------

function parseValue(raw) {
  const v = raw.trim();
  if (v === '') return '';
  if (/^[\[\{"]/.test(v)) {
    try { return JSON.parse(v); } catch { /* fall through */ }
  }
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(v) && !/^0\d/.test(v)) return Number(v);
  return v;
}

function formatValue(v) {
  if (Array.isArray(v) || (v && typeof v === 'object')) return JSON.stringify(v);
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  const s = String(v ?? '');
  const needsQuotes = s === '' || /^[\s\[\{"'#>|*&!%@`-]/.test(s) || /:\s/.test(s) ||
    /\s$/.test(s) || /^(true|false|-?\d+(\.\d+)?)$/.test(s) || s.includes('\n');
  return needsQuotes ? JSON.stringify(s) : s;
}

function parseDoc(text) {
  const meta = {};
  let body = text;
  if (text.startsWith('---\n')) {
    const end = text.indexOf('\n---', 4);
    if (end !== -1) {
      const head = text.slice(4, end);
      body = text.slice(end + 4).replace(/^\r?\n+/, '');
      for (const line of head.split('\n')) {
        const m = line.match(/^([A-Za-z0-9_]+):(.*)$/);
        if (m) meta[m[1]] = parseValue(m[2]);
      }
    }
  }
  return { meta, body };
}

function serializeDoc(meta, body) {
  const lines = Object.entries(meta)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${k}: ${formatValue(v)}`);
  return `---\n${lines.join('\n')}\n---\n\n${(body || '').replace(/\s+$/, '')}\n`;
}

// ---------- helpers ----------

function slugify(s) {
  return String(s).toLowerCase()
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 70) || 'untitled';
}

function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function wordCount(s) {
  return (String(s || '').match(/[A-Za-z0-9\u00C0-\u024F]+/g) || []).length;
}

function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8')); }
  catch { return fallback; }
}

function writeJSON(file, data) {
  fs.mkdirSync(ROOT, { recursive: true });
  fs.writeFileSync(path.join(ROOT, file), JSON.stringify(data, null, 2) + '\n');
}

function validKind(kind) { return KINDS.includes(kind); }
function validSlug(slug) { return /^[a-z0-9][a-z0-9-]*$/.test(slug); }

function docPath(kind, slug) { return path.join(ROOT, kind, `${slug}.md`); }

// ---------- documents ----------

function readDoc(kind, slug) {
  const file = docPath(kind, slug);
  if (!fs.existsSync(file)) return null;
  const { meta, body } = parseDoc(fs.readFileSync(file, 'utf8'));
  const stat = fs.statSync(file);
  return { kind, slug, meta, body, updated: stat.mtime.toISOString() };
}

function listDocs(kind) {
  const dir = path.join(ROOT, kind);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => readDoc(kind, f.slice(0, -3)))
    .filter(Boolean);
}

function writeDoc(kind, slug, meta, body) {
  fs.mkdirSync(path.join(ROOT, kind), { recursive: true });
  fs.writeFileSync(docPath(kind, slug), serializeDoc(meta, body));
  return readDoc(kind, slug);
}

function uniqueSlug(kind, title) {
  const base = slugify(title);
  let slug = base, i = 2;
  while (fs.existsSync(docPath(kind, slug))) slug = `${base}-${i++}`;
  return slug;
}

// Deleting never destroys a file: it moves to content/.trash so it can be restored by hand.
function trashDoc(kind, slug) {
  const file = docPath(kind, slug);
  if (!fs.existsSync(file)) return false;
  const trash = path.join(ROOT, '.trash', kind);
  fs.mkdirSync(trash, { recursive: true });
  fs.renameSync(file, path.join(trash, `${slug}-${Date.now()}.md`));
  return true;
}

// ---------- activity ----------

function logActivity({ words = 0, ref = null, event = null, extra = {} }) {
  const activity = readJSON('activity.json', {});
  const day = today();
  const entry = activity[day] || { words: 0, docs: [], events: 0 };
  entry.words += Math.max(0, words);
  if (ref && !entry.docs.includes(ref)) entry.docs.push(ref);
  if (event) entry.events += 1;
  activity[day] = entry;
  writeJSON('activity.json', activity);

  if (event) {
    const events = readJSON('events.json', []);
    events.unshift({ at: new Date().toISOString(), ref, text: event, ...extra });
    writeJSON('events.json', events.slice(0, 300));
  }
}

function loadAll() {
  const data = {
    settings: readJSON('settings.json', {}),
    board: readJSON('board.json', { columns: [] }),
    todos: readJSON('todos.json', []),
    activity: readJSON('activity.json', {}),
    events: readJSON('events.json', []),
  };
  for (const kind of KINDS) data[kind] = listDocs(kind);
  return data;
}

module.exports = {
  ROOT, KINDS, parseDoc, serializeDoc, slugify, today, wordCount,
  readJSON, writeJSON, validKind, validSlug,
  readDoc, listDocs, writeDoc, uniqueSlug, trashDoc, logActivity, loadAll,
};
