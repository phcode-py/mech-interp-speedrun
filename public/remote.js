/* Editing the published site through GitHub.

   The published site is static, so there is no server to save to. When you sign in on a device
   with a GitHub token (kept only in this browser's localStorage), this file stands in for the
   local server: it reads content/ straight from the repository and saves edits as commits.
   Edits are batched, so a burst of typing becomes one commit a few seconds later.

   It answers the same requests as server.js (GET /api/data, PUT /api/doc/..., and so on), so the
   app itself doesn't need to know which one it is talking to. */

(function () {
  const TOKEN_KEY = 'mis-gh-token';
  const REPO = window.REPO || '';
  const BRANCH = window.REPO_BRANCH || 'main';
  const API = window.GH_API || 'https://api.github.com'; // overridable for local testing
  const DEBOUNCE = 2500;

  const token = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } };

  // ---------- front matter (same format as lib/content.js) ----------

  function parseValue(raw) {
    const v = raw.trim();
    if (v === '') return '';
    if (/^[\[\{"]/.test(v)) { try { return JSON.parse(v); } catch { /* fall through */ } }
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
        body = text.slice(end + 4).replace(/^\r?\n+/, '');
        for (const line of text.slice(4, end).split('\n')) {
          const m = line.match(/^([A-Za-z0-9_]+):(.*)$/);
          if (m) meta[m[1]] = parseValue(m[2]);
        }
      }
    }
    return { meta, body };
  }
  function serializeDoc(meta, body) {
    const lines = Object.entries(meta).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `${k}: ${formatValue(v)}`);
    return `---\n${lines.join('\n')}\n---\n\n${(body || '').replace(/\s+$/, '')}\n`;
  }
  const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'untitled';
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const wordCount = (s) => (String(s || '').match(/[A-Za-z0-9\u00C0-\u024F]+/g) || []).length;

  // ---------- GitHub ----------

  async function gh(method, path, body, tok = token()) {
    const r = await fetch(`${API}${path}`, {
      method,
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${tok}`, 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
    if (!r.ok) {
      const msg = (await r.json().catch(() => ({}))).message || `GitHub answered ${r.status}`;
      const err = new Error(r.status === 401 ? 'Your GitHub token was refused. Sign in again.' : r.status === 403 || r.status === 404 ? `GitHub refused access to ${REPO}. Check that the token covers this repository with read and write access to contents. (${msg})` : msg);
      err.status = r.status;
      throw err;
    }
    return r.status === 204 ? null : r.json();
  }
  const b64decode = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), (c) => c.charCodeAt(0)));

  // ---------- the files, kept in memory ----------

  const files = new Map(); // 'content/...' -> text
  const queue = new Map(); // path -> text, or null to delete
  let flushT = null, flushing = null, status = 'saved', lastError = '';
  const listeners = new Set();
  const setStatus = (s, err = '') => { status = s; lastError = err; listeners.forEach((fn) => fn(s, err)); };

  const readJSON = (name, fallback) => { try { return JSON.parse(files.get(`content/${name}`)); } catch { return fallback; } };
  function put(path, text) {
    if (text !== null && files.get(path) === text) return;
    if (text === null) files.delete(path); else files.set(path, text);
    queue.set(path, text);
    setStatus('pending');
    clearTimeout(flushT);
    flushT = setTimeout(flush, DEBOUNCE);
  }
  const writeJSON = (name, data) => put(`content/${name}`, JSON.stringify(data, null, 2) + '\n');

  async function load() {
    const ref = await gh('GET', `/repos/${REPO}/git/ref/heads/${BRANCH}`);
    const commit = await gh('GET', `/repos/${REPO}/git/commits/${ref.object.sha}`);
    const tree = await gh('GET', `/repos/${REPO}/git/trees/${commit.tree.sha}?recursive=1`);
    const wanted = tree.tree.filter((t) => t.type === 'blob' && /^content\/(papers\/[^/]+\.md|[^/]+\.json)$/.test(t.path));
    const texts = await Promise.all(wanted.map((t) => gh('GET', `/repos/${REPO}/git/blobs/${t.sha}`).then((b) => b64decode(b.content))));
    files.clear();
    wanted.forEach((t, i) => files.set(t.path, texts[i]));
    // Changes made while loading (none expected) stay queued and win.
    for (const [p, t] of queue) { if (t === null) files.delete(p); else files.set(p, t); }
  }

  function docs(kind) {
    const out = [];
    for (const [p, text] of files) {
      const m = p.match(new RegExp(`^content/${kind}/([^/]+)\\.md$`));
      if (m) out.push({ kind, slug: m[1], ...parseDoc(text) });
    }
    return out;
  }
  const readDoc = (kind, slug) => { const t = files.get(`content/${kind}/${slug}.md`); return t == null ? null : { kind, slug, ...parseDoc(t), updated: new Date().toISOString() }; };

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

  // One commit for everything queued: new tree on top of the branch head, then move the branch.
  // If someone pushed in between (say, from your laptop), redo it on the new head.
  async function commitQueued() {
    const batch = new Map(queue);
    queue.clear();
    const names = [...batch.keys()].map((p) => p.replace(/^content\//, '').replace(/\.(md|json)$/, '').replace(/^papers\//, ''));
    const message = `Edit ${names.slice(0, 4).join(', ')}${names.length > 4 ? ` and ${names.length - 4} more` : ''} (from the website)`;
    const entries = [...batch].map(([path, text]) => (text === null
      ? { path, mode: '100644', type: 'blob', sha: null }
      : { path, mode: '100644', type: 'blob', content: text }));
    try {
      for (let attempt = 0; ; attempt++) {
        const ref = await gh('GET', `/repos/${REPO}/git/ref/heads/${BRANCH}`);
        const head = await gh('GET', `/repos/${REPO}/git/commits/${ref.object.sha}`);
        const tree = await gh('POST', `/repos/${REPO}/git/trees`, { base_tree: head.tree.sha, tree: entries });
        const commit = await gh('POST', `/repos/${REPO}/git/commits`, { message, tree: tree.sha, parents: [head.sha] });
        try {
          await gh('PATCH', `/repos/${REPO}/git/refs/heads/${BRANCH}`, { sha: commit.sha });
          return;
        } catch (err) {
          if (err.status !== 422 || attempt >= 3) throw err;
        }
      }
    } catch (err) {
      // Put the batch back (newer queued edits to the same file win) so nothing is lost.
      for (const [p, t] of batch) if (!queue.has(p)) queue.set(p, t);
      throw err;
    }
  }

  async function flush() {
    clearTimeout(flushT);
    if (flushing) { await flushing; if (!queue.size) return; }
    if (!queue.size) return;
    setStatus('saving');
    flushing = commitQueued()
      .then(() => setStatus(queue.size ? 'pending' : 'saved'))
      .catch((err) => { setStatus('error', err.message); throw err; })
      .finally(() => { flushing = null; if (queue.size && status !== 'error') flushT = setTimeout(flush, DEBOUNCE); });
    return flushing;
  }

  // ---------- the same API as server.js ----------

  const STATUS_WORDS = { papers: { todo: 'Queued %', skimmed: 'Skimmed %', read: 'Read %', summarized: 'Summarized %' } };

  async function api(method, url, body) {
    const [, , resource, kind, slug] = url.split('?')[0].split('/');
    if (method === 'GET' && resource === 'data') {
      await load();
      return { settings: readJSON('settings.json', {}), board: readJSON('board.json', { columns: [] }), todos: readJSON('todos.json', []), activity: readJSON('activity.json', {}), events: readJSON('events.json', []), papers: docs('papers') };
    }
    if (method === 'PUT' && ['board', 'settings', 'todos'].includes(resource)) {
      writeJSON(`${resource}.json`, body);
      if (resource !== 'settings') logActivity({ ref: resource });
      return { ok: true };
    }
    if (method === 'POST' && resource === 'log') {
      if (typeof body?.text === 'string' && body.text.trim()) logActivity({ ref: body.ref || null, event: body.text.slice(0, 300) });
      return { ok: true };
    }
    if (resource === 'doc' && kind === 'papers') {
      if (method === 'POST' && !slug) {
        const { title = 'Untitled', meta = {}, body: text = '' } = body || {};
        let s = slugify(title), base = s, i = 2;
        while (files.has(`content/${kind}/${s}.md`)) s = `${base}-${i++}`;
        put(`content/${kind}/${s}.md`, serializeDoc({ title, ...meta, added: today() }, text));
        logActivity({ ref: `${kind}/${s}`, words: wordCount(text), event: `Added paper “${title}”` });
        return readDoc(kind, s);
      }
      const prev = readDoc(kind, slug);
      if (!prev) throw new Error('Document not found');
      if (method === 'PUT') {
        const { meta = prev.meta, body: text = prev.body } = body || {};
        put(`content/${kind}/${slug}.md`, serializeDoc(meta, text));
        const words = STATUS_WORDS[kind];
        const event = words && meta.status !== prev.meta.status && words[meta.status] ? words[meta.status].replace('%', `“${meta.title || slug}”`) : null;
        logActivity({ ref: `${kind}/${slug}`, words: wordCount(text) - wordCount(prev.body), event, extra: event ? { status: meta.status } : {} });
        return readDoc(kind, slug);
      }
      if (method === 'DELETE') { put(`content/${kind}/${slug}.md`, null); return { ok: true }; }
    }
    throw new Error('Unknown request');
  }

  // ---------- signing in ----------

  async function signIn(tok) {
    tok = String(tok || '').trim();
    if (!tok) throw new Error('Paste a token first.');
    try {
      await gh('GET', `/repos/${REPO}/git/ref/heads/${BRANCH}`, null, tok);
    } catch (err) {
      if (err.status === 401) throw new Error('GitHub didn’t accept this token. Check that you copied all of it, and that it hasn’t expired.');
      throw err;
    }
    localStorage.setItem(TOKEN_KEY, tok);
  }
  function signOut() { try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } }

  // Don't lose a batch when the tab closes or goes to the background.
  window.addEventListener('beforeunload', (e) => { if (queue.size || flushing) { flush(); e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && queue.size) flush().catch(() => {}); });

  window.Remote = {
    enabled: !!(window.STATIC && REPO && token()),
    repo: REPO,
    api, flush, signIn, signOut,
    status: () => status,
    error: () => lastError,
    onStatus: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    tokenUrl: `https://github.com/settings/personal-access-tokens/new?name=${encodeURIComponent('Speedrun notebook')}&description=${encodeURIComponent(`Edit ${REPO} from the website`)}&expires_in=90&contents=write`,
  };
})();
