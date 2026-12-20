/* Mech Interp Speedrun: a single-page lab notebook.
   Works in two modes: local (served by server.js, everything editable)
   and static (built by build.js, read-only, for publishing). */
'use strict';
(() => {

// REMOTE: the published site, signed in on this device, saving to GitHub (see remote.js).
// STATIC: the published site for everyone else, read-only.
const REMOTE = !!window.Remote?.enabled;
const STATIC = !!window.STATIC && !REMOTE;
const SAVE_HINT = REMOTE ? 'Check your connection; your edits are kept on this page until saving works.' : 'Is the server still running?';
const KINDS = ['papers'];
const KIND = {
  papers: { noun: 'paper', route: 'paper', home: '#/map', homeLabel: 'Reading map' },
};
const ROUTE_KIND = { paper: 'papers' };
const PAPER_STATUS = [
  { id: 'suggested', label: 'Suggested' },
  { id: 'todo', label: 'To read' },
  { id: 'skimmed', label: 'Skimmed' },
  { id: 'read', label: 'Read' },
  { id: 'summarized', label: 'Summarized' },
];
const STATUSES = {
  papers: PAPER_STATUS,
};
const LEVEL = { suggested: -1, todo: 0, skimmed: 1, read: 2, summarized: 3 };

const TEMPLATES = {
  papers: `## In one sentence\n\n\n## Key ideas\n\n- \n\n## How it works\n\n\n## What I'm unsure about\n\n?? \n\n## Connections\n\n- \n`,
};

const ICON = {
  today: '<rect x="3.5" y="6" width="4.5" height="12" rx="1.2"/><rect x="9.75" y="6" width="4.5" height="12" rx="1.2"/><rect x="16" y="6" width="4.5" height="12" rx="1.2"/>',
  map: '<circle cx="6" cy="6" r="2.2"/><circle cx="18" cy="7" r="2.2"/><circle cx="7" cy="18" r="2.2"/><circle cx="17.5" cy="17.5" r="2.2"/><path d="M8.2 6.3l7.6.6M6.4 8.2l.4 7.6M9.2 17.9l6.1-.3M17.8 9.2l-.2 6.1"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
const svg = (name, cls = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" class="${cls}">${ICON[name]}</svg>`;

// ---------- tiny helpers ----------

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const arr = (v) => Array.isArray(v) ? v : (v ? String(v).split(',').map((x) => x.trim()).filter(Boolean) : []);
const wc = (s) => (String(s || '').match(/[A-Za-z0-9\u00C0-\u024F]+/g) || []).length;
const key = (d) => `${d.kind}/${d.slug}`;
const href = (d) => `#/${KIND[d.kind].route}/${d.slug}`;
const level = (p) => LEVEL[p.meta.status] ?? 0;
const plural = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const dayDiff = (a, b) => Math.round((parseYmd(ymd(b)) - parseYmd(ymd(a))) / 864e5);
const fmtDate = (d, o) => d.toLocaleDateString('en-US', o);
const isTyping = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

function ago(iso) {
  if (!iso) return '';
  const t = new Date(iso), s = (Date.now() - t) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 6) return `${Math.floor(s / 86400)} d ago`;
  return fmtDate(t, { month: 'short', day: 'numeric' });
}

function plainText(md) {
  return String(md || '')
    .replace(/^\?\?.*$/gm, '')
    .replace(/\$\$[\s\S]*?\$\$/g, '')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2').replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/^#+\s.*$/gm, '').replace(/[*_`>#]/g, '').replace(/^\s*[-+]\s(\[.\]\s)?/gm, '')
    .replace(/\s+/g, ' ').trim();
}
const firstSentences = (md, n = 220) => { const t = plainText(md); return t.length > n ? t.slice(0, n).replace(/\s\S*$/, '') + '…' : t; };

// ---------- state ----------

const S = {
  data: null, byKey: new Map(), names: new Map(), all: [],
  back: new Map(), out: new Map(), missing: new Map(), questions: [],
  modes: {}, saveT: {}, pending: new Map(),
  mapMode: 'map', qFilter: 'all', qEdit: null, mapHidden: new Set(), sort: { k: 'status', dir: -1 },
  openCard: null, drawer: null, drawerEnter: false, lastPath: null,
};

async function api(method, url, body) {
  if (REMOTE) return window.Remote.api(method, url, body);
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `Request failed (${r.status})`);
  return r.json();
}

async function fetchData() {
  S.data = STATIC ? await fetch('data.json').then((r) => r.json()) : await api('GET', '/api/data');
  for (const k of KINDS) S.data[k] = S.data[k] || [];
  S.data.settings = S.data.settings || {};
  S.data.board = S.data.board || { columns: [], cards: [] };
  S.data.todos = Array.isArray(S.data.todos) ? S.data.todos : [];
  S.loadedAt = Date.now();
  reindex();
}

// ---------- index: links, backlinks, questions ----------

const WIKI_RE = /\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/g;
const Q_RE = /^\?\?[ \t]+(.+?)(?:[ \t]*=>[ \t]*(.+?))?[ \t]*$/gm;
const TASK_RE = /^(\s*(?:[-*+]|\d+[.)])\s+)\[([ xX])\]/gm;

function resolve(t) {
  const n = norm(t);
  if (!n) return null;
  return S.names.get(n) || (n.endsWith('s') && S.names.get(n.slice(0, -1))) || S.names.get(n + 's') || null;
}

function reindex() {
  const byKey = new Map(), names = new Map(), all = [];
  for (const k of KINDS) for (const d of S.data[k]) { d.kind = k; byKey.set(key(d), d); all.push(d); }
  const add = (n, k) => { const x = norm(n); if (x && !names.has(x)) names.set(x, k); };
  for (const k of KINDS) for (const d of S.data[k]) { add(d.meta.title, key(d)); add(d.slug.replace(/-/g, ' '), key(d)); }
  Object.assign(S, { byKey, names, all });

  const back = new Map(), out = new Map(), missing = new Map(), questions = [];
  for (const d of all) {
    const k = key(d), outs = new Set(), body = d.body || '';
    for (const m of body.matchAll(WIKI_RE)) {
      const t = m[1].trim();
      if (!t) continue;
      const r = resolve(t);
      if (r) { if (r !== k) { outs.add(r); if (!back.has(r)) back.set(r, new Set()); back.get(r).add(k); } }
      else { const n = norm(t); if (!missing.has(n)) missing.set(n, { name: t, sources: new Set() }); missing.get(n).sources.add(k); }
    }
    out.set(k, outs);
    for (const m of body.matchAll(Q_RE)) questions.push({ key: k, q: m[1].trim(), a: (m[2] || '').trim() });
  }
  Object.assign(S, { back, out, missing, questions });
}

// ---------- markdown ----------

const md = new marked.Marked({ gfm: true, breaks: false });
const tex = (s, display) => { try { return katex.renderToString(s, { displayMode: display, throwOnError: false }); } catch { return esc(s); } };
md.use({
  extensions: [
    {
      name: 'mathBlock', level: 'block',
      start(src) { const i = src.indexOf('$$'); return i < 0 ? undefined : i; },
      tokenizer(src) { const m = /^\$\$([\s\S]+?)\$\$[ \t]*(?:\n|$)/.exec(src); if (m) return { type: 'mathBlock', raw: m[0], text: m[1].trim() }; },
      renderer(t) { return tex(t.text, true); },
    },
    {
      name: 'question', level: 'block',
      start(src) { const m = /(^|\n)\?\?[ \t]/.exec(src); return m ? m.index + m[1].length : undefined; },
      tokenizer(src) {
        const m = /^\?\?[ \t]+(.+?)(?:[ \t]*=>[ \t]*(.+?))?[ \t]*(?:\n|$)/.exec(src);
        if (!m) return;
        const t = { type: 'question', raw: m[0], answered: !!m[2], qTokens: [], aTokens: [] };
        this.lexer.inline(m[1], t.qTokens);
        if (m[2]) this.lexer.inline(m[2], t.aTokens);
        return t;
      },
      renderer(t) {
        return `<div class="q${t.answered ? ' answered' : ''}"><span class="q-mark" aria-hidden="true">${t.answered ? '✓' : '?'}</span><div><p class="q-text">${this.parser.parseInline(t.qTokens)}</p>${t.answered ? `<p class="q-ans">${this.parser.parseInline(t.aTokens)}</p>` : ''}</div></div>`;
      },
      childTokens: ['qTokens', 'aTokens'],
    },
    {
      name: 'mathInline', level: 'inline',
      start(src) { const i = src.indexOf('$'); return i < 0 ? undefined : i; },
      tokenizer(src) { const m = /^\$(?!\s)((?:\\\$|[^$\n])+?)(?<!\s)\$(?!\d)/.exec(src); if (m) return { type: 'mathInline', raw: m[0], text: m[1] }; },
      renderer(t) { return tex(t.text, false); },
    },
    {
      name: 'wiki', level: 'inline',
      start(src) { const i = src.indexOf('[['); return i < 0 ? undefined : i; },
      tokenizer(src) { const m = /^\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/.exec(src); if (m) return { type: 'wiki', raw: m[0], target: m[1].trim(), label: (m[2] || m[1]).trim() }; },
      renderer(t) {
        const k = resolve(t.target), d = k && S.byKey.get(k);
        if (d) return `<a class="wl wl-${d.kind}" href="${href(d)}">${esc(t.label)}</a>`;
        return esc(t.label);
      },
    },
  ],
});
const renderMd = (src) => { try { return md.parse(src || ''); } catch (e) { return `<pre>${esc(src)}</pre>`; } };
const renderInline = (src) => { try { return md.parseInline(src || ''); } catch { return esc(src); } };

// ---------- shell: rail, toast, tooltip ----------

function runInfo() {
  const s = S.data.settings;
  const start = s.start ? parseYmd(s.start) : parseYmd(ymd(new Date()));
  return { start, idx: dayDiff(start, new Date()) };
}

function dayLabel() {
  const R = runInfo();
  if (R.idx < 0) return `Starts in ${plural(-R.idx, 'day')}`;
  return `Day ${R.idx + 1}, since ${fmtDate(R.start, { month: 'short', day: 'numeric' })}`;
}

function renderRail() {
  const papers = S.data.papers.filter((p) => level(p) >= 0);
  const read = papers.filter((p) => level(p) >= 2).length;
  const doing = (S.data.board.cards || []).filter((c) => c.col === 'doing').length;
  const openTodos = (S.data.todos || []).filter((t) => !t.done).length;
  const items = [
    ['', 'today', 'Today', STATIC ? '' : (openTodos ? `${openTodos} to do` : (doing ? `${doing} doing` : ''))],
    ['map', 'map', 'Reading map', `${read}/${papers.length}`],
  ];
  const theme = document.documentElement.dataset.theme;
  const title = S.data.settings.title || 'Mech Interp Speedrun';
  $('#rail').innerHTML = `
    <a class="brand" href="#/">
      <span class="brand-mark" aria-hidden="true"><i style="--a:.3"></i><i style="--a:.62"></i><i style="--a:1"></i></span>
      <span><span class="brand-name">${esc(title)}</span><span class="brand-day">${esc(dayLabel())}</span></span>
    </a>
    <div class="nav">
      ${items.map(([r, ic, label, count]) => `<a href="#/${r}" data-nav="${r}">${svg(ic)}<span>${label}</span>${count !== '' ? `<span class="count">${esc(count)}</span>` : ''}</a>`).join('')}
    </div>
    <div class="rail-foot">
      <button type="button" data-act="palette">${svg('search')}<span class="label">Search</span><kbd>⌘K</kbd></button>
      <button type="button" data-act="theme">${svg(theme === 'dark' ? 'sun' : 'moon')}<span class="label">${theme === 'dark' ? 'Light mode' : 'Dark mode'}</span></button>
      ${STATIC ? (window.REPO ? `<button type="button" data-act="sign-in">${svg('key')}<span class="label">Sign in to edit</span></button>` : '') : `<a href="#/settings" data-nav="settings">${svg('settings')}<span class="label">Settings</span></a>`}
      ${REMOTE ? `<p class="sync" id="sync" aria-live="polite"></p>` : ''}
    </div>`;
  if (REMOTE) drawSync();
  markNav();
}

// Saving state on the published site: edits are committed to GitHub a few seconds after you stop.
function drawSync() {
  const el = $('#sync');
  if (!el) return;
  const st = window.Remote.status();
  const text = { saved: 'All changes saved to GitHub', pending: 'Changes waiting to save…', saving: 'Saving to GitHub…', error: 'Couldn’t save. Retry' }[st];
  el.className = `sync s-${st}`;
  el.innerHTML = st === 'error' ? `<button type="button" data-act="sync-retry" title="${esc(window.Remote.error())}">${text}</button>` : esc(text);
}

function openSignIn() {
  openDialog(`<form class="dialog-body" id="signin-form">
    <h2>Sign in to edit</h2>
    <p class="muted" style="margin:0 0 14px">Edits on this site are saved as commits to <a href="https://github.com/${esc(window.REPO)}" target="_blank" rel="noopener">${esc(window.REPO)}</a>, so this device needs a GitHub token that can write to that repository. You only do this once per device.</p>
    <ol class="steps">
      <li><a href="${esc(window.Remote.tokenUrl)}" target="_blank" rel="noopener">Create a fine-grained token on GitHub</a>.</li>
      <li>Under <b>Repository access</b>, choose <b>Only select repositories</b> and pick <b>${esc(window.REPO.split('/')[1])}</b>.</li>
      <li>Under <b>Permissions</b>, set <b>Contents</b> to <b>Read and write</b>. Nothing else is needed.</li>
      <li>Generate it, copy it and paste it here.</li>
    </ol>
    <div class="field"><label for="si-token">Token</label><input class="input" id="si-token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…" required></div>
    <p class="hint" style="margin:-6px 0 16px">The token stays in this browser only. It is never added to the site or the repository. Sign out in Settings to remove it.</p>
    <p class="form-error" id="si-error" role="alert" hidden></p>
    <div class="dialog-actions"><button type="button" class="btn btn-quiet" data-act="close-dialog">Cancel</button><button class="btn btn-primary" type="submit">Sign in</button></div>
  </form>`, (dlg) => {
    const input = $('#si-token', dlg), err = $('#si-error', dlg);
    input.focus();
    $('#signin-form', dlg).addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('button[type="submit"]', dlg);
      btn.disabled = true; btn.textContent = 'Checking…'; err.hidden = true;
      try {
        await window.Remote.signIn(input.value);
        location.reload();
      } catch (x) {
        err.textContent = x.message; err.hidden = false;
        btn.disabled = false; btn.textContent = 'Sign in';
      }
    });
  });
}

function markNav() {
  const cur = (location.hash.replace(/^#\/?/, '').split('/')[0]) || '';
  const map = { paper: 'map', today: '', board: '' };
  const active = map[cur] ?? cur;
  $$('[data-nav]').forEach((a) => { if (a.dataset.nav === active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}

let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2400);
}

function showTip(el, html) {
  const tip = $('#tip');
  tip.innerHTML = html;
  tip.hidden = false;
  const r = el.getBoundingClientRect(), tr = tip.getBoundingClientRect();
  let x = r.left + r.width / 2 - tr.width / 2, y = r.top - tr.height - 10;
  if (y < 8) y = r.bottom + 10;
  x = Math.max(8, Math.min(x, innerWidth - tr.width - 8));
  tip.style.left = `${x}px`;
  tip.style.top = `${y}px`;
}
const hideTip = () => { $('#tip').hidden = true; };

// ---------- saving ----------

function setSaveState(state, msg) {
  const el = $('#save-state');
  if (!el) return;
  el.className = `save-state ${state}`;
  el.textContent = { dirty: 'Unsaved', saving: 'Saving…', saved: 'Saved', error: msg ? `Not saved: ${msg}` : 'Not saved' }[state] || '';
}

function scheduleSave(doc, delay = 700) {
  if (STATIC) return;
  const k = key(doc);
  setSaveState('dirty');
  S.pending.set(k, doc);
  clearTimeout(S.saveT[k]);
  S.saveT[k] = setTimeout(() => saveDoc(doc), delay);
}

async function saveDoc(doc) {
  const k = key(doc);
  clearTimeout(S.saveT[k]);
  S.pending.delete(k);
  setSaveState('saving');
  try {
    const r = await api('PUT', `/api/doc/${doc.kind}/${doc.slug}`, { meta: doc.meta, body: doc.body });
    doc.updated = r.updated;
    if (!S.pending.has(k)) setSaveState('saved');
    reindex();
    renderRail();
  } catch (e) {
    setSaveState('error', e.message);
    toast(`Couldn’t save “${doc.meta.title}”. ${SAVE_HINT}`);
  }
}

function flushSaves(keepalive = false) {
  for (const doc of S.pending.values()) {
    clearTimeout(S.saveT[key(doc)]);
    if (keepalive && REMOTE) { saveDoc(doc); continue; }
    if (keepalive) {
      fetch(`/api/doc/${doc.kind}/${doc.slug}`, { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ meta: doc.meta, body: doc.body }) });
    } else saveDoc(doc);
  }
  if (keepalive) S.pending.clear();
}

let boardT;
function saveBoard() {
  if (STATIC) return;
  clearTimeout(boardT);
  boardT = setTimeout(() => api('PUT', '/api/board', S.data.board).catch(() => toast(`Couldn’t save the board. ${SAVE_HINT}`)), 350);
  renderRail();
}

async function logEvent(text, ref = null) {
  if (STATIC) return;
  try { await api('POST', '/api/log', { text, ref }); } catch { /* not critical */ }
}

// ---------- router ----------

function route() {
  hideTip();
  closeSuggest();
  const parts = location.hash.replace(/^#\/?/, '').split('/').map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
  const [a = '', b, c] = parts;
  const path = `${a}/${b || ''}`;
  if (path !== S.lastPath) { window.scrollTo(0, 0); S.lastPath = path; }
  markNav();
  const views = {
    '': viewToday, today: viewToday, board: viewToday, map: viewMap, settings: STATIC ? null : viewSettings,
  };
  if (ROUTE_KIND[a]) return viewDoc(ROUTE_KIND[a], b, c);
  const v = views[a];
  if (v) return v();
  setView('Not found', `<div class="wrap"><h1 class="page-title">Nothing here</h1><p class="lede">This page doesn’t exist. <a href="#/">Go to Today</a>.</p></div>`);
}

function setView(title, html) {
  document.title = `${title ? title + ' – ' : ''}${S.data.settings.title || 'Mech Interp Speedrun'}`;
  $('#view').innerHTML = html;
}

// ---------- view: today (home) ----------

// What counts as activity: skimming, reading or summarizing a paper (from the status log and
// each paper's "Read on" date), plus writing at least 50 words of notes in a day.
const ACTIVE_STATUSES = ['skimmed', 'read', 'summarized'];
const STATUS_VERB = { skimmed: 'Skimmed', read: 'Read', summarized: 'Summarized' };

function activityByDay() {
  const out = {};
  const get = (k) => out[k] || (out[k] = { items: new Map(), words: 0 });
  for (const e of S.data.events || []) {
    if (e.ref && ACTIVE_STATUSES.includes(e.status)) get(ymd(new Date(e.at))).items.set(`${e.ref}:${e.status}`, e.text);
  }
  for (const p of S.data.papers) {
    if (!p.meta.read_on || level(p) < 1) continue;
    const items = get(p.meta.read_on).items, k = key(p);
    if (![...items.keys()].some((x) => x.startsWith(`${k}:`))) items.set(`${k}:date`, `${STATUS_VERB[p.meta.status] || 'Read'} “${p.meta.title}”`);
  }
  for (const [k, a] of Object.entries(S.data.activity || {})) {
    if ((a.words || 0) >= 50) get(k).words = a.words;
    if (a.manual > 0) get(k).manual = a.manual; // a level entered by hand in content/activity.json
  }
  for (const v of Object.values(out)) v.count = v.items.size + (v.words >= 50 ? 1 : 0) + (v.manual || 0);
  return out;
}

function trackOrder() {
  const o = {};
  (S.data.settings.tracks || []).forEach((t, i) => { o[t.id] = i; });
  return o;
}

function nextPapers(n) {
  const o = trackOrder();
  return S.data.papers.filter((p) => p.meta.status === 'todo')
    .sort((a, b) => (o[a.meta.track] ?? 99) - (o[b.meta.track] ?? 99) || String(a.meta.added).localeCompare(String(b.meta.added)) || a.meta.title.localeCompare(b.meta.title))
    .slice(0, n);
}

function trackName(id) {
  const t = (S.data.settings.tracks || []).find((x) => x.id === id);
  return t ? t.name : 'Unsorted';
}

// The days of the run as a simple strip, read left to right: from the first day
// to 30 days from today, two weeks per row.
function activityGrid(R, act) {
  const today = new Date();
  const start = R.idx < 0 ? today : R.start;
  const end = addDays(today, 30);
  const total = dayDiff(start, end) + 1;
  let cells = '';
  for (let i = 0; i < total; i++) {
    const day = addDays(start, i), k = ymd(day);
    const future = dayDiff(today, day) > 0;
    const n = act[k]?.count || 0;
    const cls = ['cell', future ? 'future' : `l${Math.min(n, 4)}`, ymd(today) === k && 'today', day.getDate() === 1 && 'first'].filter(Boolean).join(' ');
    cells += `<button type="button" class="${cls}" data-day="${k}" aria-label="${esc(fmtDate(day, { weekday: 'long', month: 'long', day: 'numeric' }))}: ${future ? 'ahead' : (n === 1 ? '1 activity' : `${n} activities`)}"></button>`;
  }
  const short = (d) => fmtDate(d, { month: 'short', day: 'numeric' });
  return `<div class="strip">
    <div class="strip-cells" role="group" aria-label="Activity per day, ${short(start)} to ${short(end)}">${cells}</div>
    <div class="strip-foot"><span>${short(start)}</span><span class="strip-legend" aria-hidden="true">Less <span class="cell l0"></span><span class="cell l1"></span><span class="cell l2"></span><span class="cell l3"></span><span class="cell l4"></span> More</span><span>${short(end)}</span></div>
  </div>`;
}

async function viewToday() {
  if (!STATIC && Date.now() - (S.loadedAt || 0) > 1500) {
    try { await fetchData(); renderRail(); } catch { /* use what we have */ }
  }
  const R = runInfo(), d = S.data, papers = d.papers, act = activityByDay();
  const read = papers.filter((p) => level(p) >= 2).length;
  const skimmed = papers.filter((p) => level(p) === 1).length;
  const queue = papers.filter((p) => level(p) === 0).length;
  const words = S.all.reduce((s, x) => s + wc(x.body), 0);
  const next = nextPapers(4);
  const today = new Date();

  const topTodo = (d.todos || []).find((t) => !t.done);
  const topPaper = topTodo?.paper && S.byKey.get(`papers/${topTodo.paper}`);
  const nextText = topTodo
    ? (topPaper ? `<a href="${href(topPaper)}">${esc(todoLabel(topTodo))}</a>` : esc(topTodo.text))
    : (next[0] ? `<a href="${href(next[0])}">${esc(next[0].meta.title)}</a>` : '');
  const lede = R.idx < 0
    ? `The run starts ${fmtDate(R.start, { weekday: 'long', month: 'long', day: 'numeric' })}. ${plural(queue, 'paper')} ${queue === 1 ? 'is' : 'are'} waiting on your list.`
    : `Since ${fmtDate(R.start, { month: 'long', day: 'numeric' })}: ${plural(read, 'paper')} read, ${skimmed} skimmed, ${words.toLocaleString('en-US')} words of notes.${nextText ? ` Next on your list: ${nextText}${/[.!?]$/.test(topTodo?.text || '') && !topPaper ? '' : '.'}` : ''}`;

  const activeOn = (dt) => (act[ymd(dt)]?.count || 0) > 0;
  let streak = 0;
  for (let i = activeOn(today) ? 0 : 1; i < 1000; i++) { if (activeOn(addDays(today, -i))) streak++; else break; }
  const activeDays = Object.entries(act).filter(([k, v]) => v.count > 0 && k >= ymd(R.start)).length;

  const row = (p, sub) => `<li><a class="row" href="${href(p)}"><span class="sw s-${esc(p.meta.status)}"></span><span class="row-title">${esc(p.meta.title)}</span><span class="row-sub">${esc(sub)}</span></a></li>`;

  setView('Today', `<div class="wrap">
    <header class="hero">
      <div class="hero-text">
        <div class="hero-line"><h1 class="hero-title">Day ${Math.max(R.idx + 1, 0)}</h1><p class="hero-date">${fmtDate(today, { weekday: 'long', month: 'long', day: 'numeric' })}</p></div>
        <p class="hero-lede">${lede}</p>
      </div>
      <div class="hero-activity">
        ${activityGrid(R, act)}
        <p class="contrib-stats"><span><b>${streak}</b> day streak</span><span><b>${activeDays}</b> active ${activeDays === 1 ? 'day' : 'days'}</span></p>
      </div>
    </header>

    <div class="today-grid">
      ${STATIC ? `<section>
          <h2 class="section-title">Up next</h2>
          ${next.length ? `<ul class="rowlist">${next.map((p) => row(p, trackName(p.meta.track))).join('')}</ul>` : ''}
        </section>` : `<section id="todo-section">${todosHtml()}</section>`}
    </div>
    ${STATIC ? '' : `<section id="board-section" class="board-section">${boardHtml()}</section>`}
  </div>`);
}

function dayTip(k) {
  const a = activityByDay()[k];
  const day = parseYmd(k);
  let html = `<b>${fmtDate(day, { weekday: 'short', month: 'short', day: 'numeric' })}</b>`;
  if (dayDiff(new Date(), day) > 0) return `${html}<br>Still ahead.`;
  if (!a || !a.count) return `${html}<br>No reading recorded.`;
  const items = [...a.items.values()];
  if (a.words >= 50) items.push(`Wrote ${a.words.toLocaleString('en-US')} words of notes`);
  if (a.manual) items.push('Reading entered by hand');
  return `${html}<ul>${items.slice(0, 8).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
}

// ---------- to-do list (part of Today) ----------

// A to-do can point at a paper: "Read …", "Skim …" or "Summarize …".
// Ticking it off moves the paper to that status, which counts as activity.
const ACTIONS = {
  read: { label: 'Read', status: 'read' },
  skim: { label: 'Skim', status: 'skimmed' },
  summarize: { label: 'Summarize', status: 'summarized' },
};
const actionsFor = (p) => (level(p) <= 0 ? ['read', 'skim'] : level(p) === 1 ? ['read', 'summarize'] : level(p) === 2 ? ['summarize'] : []);

function todoLabel(t) {
  const p = t.paper && S.byKey.get(`papers/${t.paper}`);
  return p ? `${ACTIONS[t.action]?.label || 'Read'} ${p.meta.title}` : t.text;
}

function todosHtml() {
  const todos = S.data.todos || [];
  const open = todos.filter((t) => !t.done), done = todos.filter((t) => t.done);
  const item = (t) => {
    const p = t.paper && S.byKey.get(`papers/${t.paper}`);
    const body = p
      ? `<span class="todo-text linked"><span class="todo-verb v-${esc(t.action || 'read')}">${esc(ACTIONS[t.action]?.label || 'Read')}</span> <a href="${href(p)}">${esc(p.meta.title)}</a></span>`
      : `<span class="todo-text" contenteditable="true" spellcheck="false" data-todo-text>${esc(t.text)}</span>`;
    return `<li class="todo${t.done ? ' done' : ''}" data-todo="${t.id}">
      ${t.done ? '' : `<span class="grip" data-grip title="Drag to reorder" aria-hidden="true"><svg viewBox="0 0 10 16"><circle cx="2.5" cy="3" r="1.3"/><circle cx="7.5" cy="3" r="1.3"/><circle cx="2.5" cy="8" r="1.3"/><circle cx="7.5" cy="8" r="1.3"/><circle cx="2.5" cy="13" r="1.3"/><circle cx="7.5" cy="13" r="1.3"/></svg></span>`}
      <input type="checkbox" data-todo-check ${t.done ? 'checked' : ''} aria-label="Done: ${esc(todoLabel(t))}">
      ${body}
      <button type="button" class="x" data-todo-del aria-label="Delete to-do">×</button>
    </li>`;
  };
  return `<h2 class="section-title">To-do</h2>
    ${open.length ? `<ul class="todo-list" data-todo-open>${open.map(item).join('')}</ul>` : ''}
    <div class="todo-add">
      <input class="input todo-new" data-todo-new placeholder="Add a to-do, or type a paper’s name" aria-label="New to-do" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="todo-suggest">
      <div class="todo-suggest" id="todo-suggest" role="listbox" hidden></div>
    </div>
    ${!open.length && !done.length ? '<p class="todo-empty">The top item becomes “Next on your list”. Drag items to reorder them.</p>' : ''}
    ${done.length ? `<div class="todo-done-head"><span>Done</span><button type="button" class="btn btn-quiet btn-sm" data-todo-clear>Clear ${done.length}</button></div>
      <ul class="todo-list">${done.map(item).join('')}</ul>` : ''}`;
}

// Re-render Today without refetching, so unsaved to-do edits aren't overwritten.
function refreshToday(focusNew) {
  S.loadedAt = Date.now();
  viewToday().then(() => { if (focusNew) $('[data-todo-new]')?.focus({ preventScroll: true }); });
  renderRail();
}

let todosT;
function saveTodos() {
  if (STATIC) return;
  clearTimeout(todosT);
  todosT = setTimeout(() => api('PUT', '/api/todos', S.data.todos).catch(() => toast(`Couldn’t save your to-dos. ${SAVE_HINT}`)), 250);
}

function addTodo(todo) {
  S.data.todos.push({ id: `t${Date.now().toString(36)}`, done: false, created: ymd(new Date()), ...todo });
  saveTodos();
  refreshToday(true);
}

function moveTodo(id, beforeId) {
  const list = S.data.todos, item = list.find((x) => x.id === id);
  if (!item || id === beforeId) return;
  list.splice(list.indexOf(item), 1);
  let at = beforeId ? list.findIndex((x) => x.id === beforeId) : -1;
  if (at < 0) at = list.map((x) => !x.done).lastIndexOf(true) + 1;
  list.splice(at, 0, item);
  saveTodos();
  refreshToday();
}

// Suggestions under the add field: papers matching what you typed, each with the next sensible actions.
// Typing a verb first ("skim toy") narrows to that action.
function todoSuggestions(value) {
  const words = norm(value).split(' ').filter(Boolean);
  if (!words.length) return [];
  let only = null;
  const verb = Object.keys(ACTIONS).find((a) => words[0].length >= 3 && a.startsWith(words[0].replace(/summarise/, 'summarize')));
  if (verb) { only = verb; words.shift(); }
  const o = trackOrder();
  const papers = S.data.papers
    .filter((p) => words.every((w) => norm(`${p.meta.title} ${p.meta.authors || ''} ${arr(p.meta.tags).join(' ')}`).includes(w)))
    .sort((a, b) => (level(a) < 0) - (level(b) < 0) || (o[a.meta.track] ?? 99) - (o[b.meta.track] ?? 99) || a.meta.title.localeCompare(b.meta.title));
  const out = [];
  for (const p of papers) {
    for (const a of actionsFor(p)) {
      if (only && a !== only) continue;
      if (S.data.todos.some((t) => !t.done && t.paper === p.slug && t.action === a)) continue;
      out.push({ paper: p.slug, action: a, p });
    }
    if (out.length >= 7) break;
  }
  return out.slice(0, 7);
}

function drawSuggest(input) {
  const box = $('#todo-suggest');
  if (!box) return;
  const opts = todoSuggestions(input.value);
  S.todoOpts = opts;
  box.hidden = !opts.length;
  input.setAttribute('aria-expanded', String(!!opts.length));
  box.innerHTML = opts.map((o, i) => `<button type="button" role="option" data-sug="${i}" aria-selected="false">
    <span class="todo-verb v-${o.action}">${ACTIONS[o.action].label}</span><span class="sug-title">${esc(o.p.meta.title)}</span><span class="sw s-${esc(o.p.meta.status)}" title="${esc(PAPER_STATUS.find((s) => s.id === o.p.meta.status)?.label || '')}"></span>
  </button>`).join('') + (opts.length ? '<p class="sug-hint">↑↓ to choose, Enter to add. Enter without choosing adds your text as is.</p>' : '');
}

// ---------- view: reading map ----------

// ---------- questions (the ?? lines in a paper's notes), shown per paper on the reading map ----------

// The ?? lines of one paper, in order, with where they sit in the notes.
function paperQuestions(p) {
  const out = [];
  const lines = String(p.body || '').split('\n');
  lines.forEach((line, i) => {
    const m = line.match(/^\?\?[ \t]+(.+?)(?:[ \t]*=>[ \t]*(.+?))?[ \t]*$/);
    if (m) out.push({ line: i, q: m[1].trim(), a: (m[2] || '').trim() });
  });
  return out;
}

// Rewrite one ?? line (or add a new one after the last), save, and redraw.
function writeQuestion(p, lineNo, q, a) {
  const lines = String(p.body || '').split('\n');
  const text = `?? ${q.trim()}${a && a.trim() ? ` => ${a.trim()}` : ''}`;
  if (lineNo == null) {
    const qs = paperQuestions(p);
    if (qs.length) lines.splice(qs[qs.length - 1].line + 1, 0, text);
    else {
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      lines.push('', text);
    }
  } else lines[lineNo] = text;
  p.body = lines.join('\n');
  reindex();
  saveDoc(p);
}

function questionsHtml(papers) {
  const o = trackOrder();
  const groups = papers
    .map((p) => ({ p, qs: paperQuestions(p) }))
    .filter((g) => g.qs.length && (S.qFilter === 'all' || g.qs.some((q) => !q.a)))
    .sort((a, b) => (a.qs.some((q) => !q.a) ? 0 : 1) - (b.qs.some((q) => !q.a) ? 0 : 1)
      || (o[a.p.meta.track] ?? 99) - (o[b.p.meta.track] ?? 99) || a.p.meta.title.localeCompare(b.p.meta.title));
  const all = papers.flatMap((p) => paperQuestions(p));
  const open = all.filter((q) => !q.a).length, answered = all.length - open;
  const without = papers.filter((p) => level(p) >= 0 && !paperQuestions(p).length)
    .sort((a, b) => level(b) - level(a) || a.meta.title.localeCompare(b.meta.title));

  const item = (p, q) => {
    const editing = S.qEdit && S.qEdit.slug === p.slug && S.qEdit.line === q.line;
    return `<li class="qitem${q.a ? ' answered' : ''}" data-q-slug="${p.slug}" data-q-line="${q.line}">
      <span class="q-mark" aria-hidden="true">${q.a ? '✓' : '?'}</span>
      <div class="qbody">
        <p class="q-text">${renderInline(q.q)}</p>
        ${editing
          ? `<input class="input q-ans-input" data-q-ans value="${esc(q.a)}" placeholder="Write the answer and press Enter. Esc cancels." aria-label="Answer">`
          : q.a ? `<p class="q-ans">${renderInline(q.a)}</p>` : ''}
      </div>
      ${STATIC || editing ? '' : `<button type="button" class="q-act" data-q-answer>${q.a ? 'Edit answer' : 'Answer'}</button>`}
    </li>`;
  };

  return `<div class="qview">
    <div class="qview-head">
      <p class="muted">${all.length ? `${plural(open, 'open question')}, ${answered} answered. Questions are the lines in your notes that start with <code>??</code>.` : 'No questions yet. Ask one below, or start a line in a paper’s notes with <code>??</code>.'}</p>
      ${answered ? `<div class="seg seg-sm" role="group" aria-label="Which questions">
        <button type="button" data-q-filter="all" aria-pressed="${S.qFilter === 'all'}">All</button>
        <button type="button" data-q-filter="open" aria-pressed="${S.qFilter === 'open'}">Open</button>
      </div>` : ''}
    </div>
    ${groups.map(({ p, qs }) => {
      const shown = S.qFilter === 'open' ? qs.filter((q) => !q.a) : [...qs.filter((q) => !q.a), ...qs.filter((q) => q.a)];
      return `<section class="qpaper">
        <header class="qp-head">
          <span class="sw s-${esc(p.meta.status)}" title="${esc(PAPER_STATUS.find((s) => s.id === p.meta.status)?.label || '')}"></span>
          <a class="qp-title" href="${href(p)}" data-peek="${p.slug}">${esc(p.meta.title)}</a>
          <span class="qp-track">${esc(trackName(p.meta.track))}</span>
        </header>
        <ul class="qlist">${shown.map((q) => item(p, q)).join('')}</ul>
        ${STATIC ? '' : `<input class="input q-new" data-q-new="${p.slug}" placeholder="Ask another question about this paper" aria-label="New question about ${esc(p.meta.title)}">`}
      </section>`;
    }).join('')}
    ${STATIC || !without.length ? '' : `<section class="qpaper q-other">
      <header class="qp-head"><span class="qp-title">Ask about another paper</span></header>
      <div class="q-other-row">
        <select class="select" data-q-paper aria-label="Paper">${without.map((p) => `<option value="${p.slug}">${esc(p.meta.title)}</option>`).join('')}</select>
        <input class="input q-new" data-q-new="" placeholder="Your question" aria-label="New question">
      </div>
    </section>`}
  </div>`;
}

function viewMap() {
  const d = S.data, tracks = [...(d.settings.tracks || [])];
  const papers = d.papers;
  if (papers.some((p) => !tracks.find((t) => t.id === p.meta.track))) tracks.push({ id: '__none', name: 'Unsorted', blurb: 'Papers without a track. Pick one in the paper’s panel.' });
  const visible = (p) => !S.mapHidden.has(p.meta.status || 'todo');
  const counts = Object.fromEntries(PAPER_STATUS.map((s) => [s.id, papers.filter((p) => (p.meta.status || 'todo') === s.id).length]));
  const inTrack = (t) => papers.filter((p) => (t.id === '__none' ? !d.settings.tracks?.find((x) => x.id === p.meta.track) : p.meta.track === t.id));
  const firstAuthor = (p) => String(p.meta.authors || '').replace(/\bet al\.?/i, '').split(/[,&]| and /)[0].trim().split(' ').pop();
  const onList = papers.filter((p) => level(p) >= 0);
  const readN = onList.filter((p) => level(p) >= 2).length;
  const openQ = S.questions.filter((q) => !q.a && S.byKey.get(q.key)?.kind === 'papers').length;

  const node = (p) => {
    const m = [firstAuthor(p), p.meta.year].filter(Boolean).join(' ');
    const notes = wc(p.body) >= 30;
    const open = S.questions.filter((q) => q.key === key(p) && !q.a).length;
    const qc = open ? `<span class="qc" title="${plural(open, 'open question')}">?\u2009${open}</span>` : '';
    return `<a class="node s-${esc(p.meta.status || 'todo')}${notes ? ' has-notes' : ''}${S.drawer === p.slug ? ' peeked' : ''}" href="${href(p)}" data-peek="${p.slug}"><span class="t">${esc(p.meta.title)}</span>${m || qc ? `<span class="m">${esc(m)}${qc}</span>` : ''}</a>`;
  };

  let body;
  if (S.mapMode === 'map') {
    body = `<div class="layers">${tracks.map((t) => {
      const all = inTrack(t), ps = all.filter(visible);
      if (!all.length && t.id === '__none') return '';
      const real = all.filter((p) => level(p) >= 0), r = real.filter((p) => level(p) >= 2).length;
      ps.sort((a, b) => level(b) - level(a) || a.meta.title.localeCompare(b.meta.title));
      return `<section class="layer${r ? ' lit' : ''}">
        <div class="layer-head">
          <h2>${esc(t.name)}</h2>${t.blurb ? `<p>${esc(t.blurb)}</p>` : ''}
          <span class="cov-count">${real.length ? `${r} of ${real.length} read` : 'Nothing on your list yet'}</span>
          ${STATIC || t.id === '__none' ? '' : `<button type="button" class="layer-add" data-act="new" data-kind="papers" data-track="${esc(t.id)}">${svg('plus')}Add paper</button>`}
        </div>
        <div class="nodes">${ps.map(node).join('') || '<span class="faint" style="font-size:14px">No papers match the filter.</span>'}</div>
      </section>`;
    }).join('')}</div>
    <div class="map-hint">
      <span><span class="sw s-suggested"></span>Suggested reading that isn’t on your list yet</span>
      <span><span class="dot-notes"></span>Has notes</span>
    </div>`;
  } else if (S.mapMode === 'questions') {
    body = questionsHtml(papers.filter(visible));
  } else {
    const { k, dir } = S.sort;
    const val = (p) => ({ title: p.meta.title.toLowerCase(), track: trackName(p.meta.track), status: level(p), read_on: p.meta.read_on || '', notes: wc(p.body) }[k]);
    const rows = papers.filter(visible).sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * dir);
    const th = (id, label) => `<th data-sort="${id}" ${k === id ? `aria-sort="${dir > 0 ? 'ascending' : 'descending'}"` : ''} scope="col">${label}${k === id ? (dir > 0 ? ' ↑' : ' ↓') : ''}</th>`;
    body = `<div class="table-wrap"><table class="table"><thead><tr>${th('title', 'Title')}${th('track', 'Track')}${th('status', 'Status')}${th('read_on', 'Read on')}${th('notes', 'Notes')}</tr></thead><tbody>
      ${rows.map((p) => `<tr>
        <td class="title"><a href="${href(p)}" data-peek="${p.slug}">${esc(p.meta.title)}</a></td>
        <td class="muted">${esc(trackName(p.meta.track))}</td>
        <td>${STATIC ? esc(PAPER_STATUS.find((s) => s.id === p.meta.status)?.label || '') : `<span style="display:inline-flex;gap:8px;align-items:center"><span class="sw s-${esc(p.meta.status)}"></span><select class="select" data-status-for="${p.slug}" aria-label="Status of ${esc(p.meta.title)}">${PAPER_STATUS.map((s) => `<option value="${s.id}" ${s.id === p.meta.status ? 'selected' : ''}>${s.label}</option>`).join('')}</select></span>`}</td>
        <td class="num muted">${p.meta.read_on ? esc(fmtDate(parseYmd(p.meta.read_on), { month: 'short', day: 'numeric' })) : ''}</td>
        <td class="num muted">${wc(p.body) ? plural(wc(p.body), 'word') : ''}</td>
      </tr>`).join('')}
    </tbody></table></div>`;
  }

  setView('Reading map', `<div class="wrap">
    <header class="page-head">
      <div>
        <h1 class="page-title">Reading map</h1>
        <p class="lede">${readN} of ${plural(onList.length, 'paper')} read, across ${plural(tracks.filter((t) => t.id !== '__none').length, 'track')}. ${STATIC ? 'Click a paper to read the notes.' : 'Click a paper to see your notes and change its status.'}</p>
      </div>
      <div style="display:flex;gap:10px;align-items:center">
        <div class="seg" role="group" aria-label="Layout">
          <button type="button" data-map-mode="map" aria-pressed="${S.mapMode === 'map'}">Map</button>
          <button type="button" data-map-mode="list" aria-pressed="${S.mapMode === 'list'}">List</button>
          <button type="button" data-map-mode="questions" aria-pressed="${S.mapMode === 'questions'}">Questions${openQ ? `<span class="seg-n">${openQ}</span>` : ''}</button>
        </div>
        ${STATIC ? '' : `<button class="btn btn-primary" data-act="new" data-kind="papers">${svg('plus')}Add paper</button>`}
      </div>
    </header>
    <div class="colorbar" role="group" aria-label="Show papers by status">
      ${PAPER_STATUS.map((s) => `<button type="button" data-filter="${s.id}" aria-pressed="${!S.mapHidden.has(s.id)}"><span class="sw s-${s.id}"></span>${s.label}<span class="n">${counts[s.id]}</span></button>`).join('')}
    </div>
    ${body}
  </div>
  ${drawerHtml()}`);
}

function drawerHtml() {
  const p = S.drawer && S.byKey.get(`papers/${S.drawer}`);
  if (!p) return '';
  const m = p.meta, words = wc(p.body);
  const by = [m.authors, m.year].filter(Boolean).join(', ');
  const status = STATIC
    ? `<span class="pill ${level(p) >= 2 ? 'on' : ''}">${esc(PAPER_STATUS.find((s) => s.id === m.status)?.label || '')}</span>`
    : `<div class="seg" role="group" aria-label="Status">${PAPER_STATUS.map((s) => `<button type="button" data-peek-status="${s.id}" aria-pressed="${m.status === s.id}"><span class="sw s-${s.id}"></span>${s.label}</button>`).join('')}</div>`;
  const readOn = level(p) < 1 ? '' : STATIC
    ? (m.read_on ? `<p class="muted drawer-date">Read ${esc(fmtDate(parseYmd(m.read_on), { month: 'long', day: 'numeric' }))}</p>` : '')
    : `<label class="drawer-date muted">Read on <input class="input" type="date" data-peek-field="read_on" value="${esc(m.read_on || '')}"></label>`;
  return `<div class="scrim" data-act="close-drawer"></div>
  <aside class="drawer${S.drawerEnter ? ' enter' : ''}" role="dialog" aria-labelledby="drawer-title">
    <div class="drawer-top"><span class="muted">${esc(trackName(m.track))}</span><button type="button" class="btn btn-quiet btn-sm" data-act="close-drawer">Close</button></div>
    <h2 class="drawer-title" id="drawer-title" tabindex="-1">${esc(m.title)}</h2>
    ${by ? `<p class="drawer-by">${esc(by)}</p>` : ''}
    <div class="drawer-status">${status}${readOn}</div>
    <div class="drawer-actions">
      ${m.url ? `<a class="btn" href="${esc(m.url)}" target="_blank" rel="noopener">${svg('ext')}Open paper</a>` : ''}
      <a class="btn btn-primary" href="${href(p)}${words || STATIC ? '' : '/write'}">${words ? 'Open notes' : (STATIC ? 'Open page' : 'Write notes')}</a>
    </div>
    <div class="drawer-notes">${words ? `<div class="prose">${renderMd(p.body)}</div>` : `<p class="muted">${STATIC ? 'No notes yet.' : 'No notes yet. When you’ve read it, write down the one idea you want to keep.'}</p>`}</div>
  </aside>`;
}

function openDrawer(slug) {
  S.drawer = slug;
  S.drawerEnter = true;
  viewMap();
  S.drawerEnter = false;
  $('#drawer-title')?.focus({ preventScroll: true });
}
function closeDrawer() {
  S.drawer = null;
  viewMap();
}

// Setting a paper's status also stamps today's date as "Read on" the first time it's read.
function setPaperStatus(p, status) {
  if (p.meta.status === status) return false;
  p.meta.status = status;
  if (LEVEL[status] >= 1 && !p.meta.read_on) p.meta.read_on = ymd(new Date());
  if (LEVEL[status] < 1) delete p.meta.read_on;
  syncPaperTodos(p);
  return true;
}

// Paper to-dos follow the paper: reaching a status ticks off the matching to-dos, and a
// paper that is skimmed or read without notes gets a "Summarize" to-do.
function syncPaperTodos(p) {
  if (STATIC || !S.data.todos) return;
  let changed = false;
  for (const t of S.data.todos) {
    if (t.done || t.paper !== p.slug) continue;
    if (level(p) >= LEVEL[ACTIONS[t.action]?.status]) { t.done = true; t.doneAt = ymd(new Date()); changed = true; }
  }
  if ((level(p) === 1 || level(p) === 2) && wc(p.body) < 30 && !S.data.todos.some((t) => !t.done && t.paper === p.slug && t.action === 'summarize')) {
    S.data.todos.push({ id: `t${Date.now().toString(36)}${p.slug.length}`, paper: p.slug, action: 'summarize', text: `Summarize ${p.meta.title}`, done: false, created: ymd(new Date()) });
    changed = true;
  }
  if (changed) saveTodos();
}

// ---------- view: documents ----------

function metaFields(doc) {
  const m = doc.meta, k = doc.kind;
  const statusSeg = (list) => STATIC
    ? `<span class="pill ${['read', 'summarized', 'published', 'done', 'active'].includes(m.status) ? 'on' : ''}">${esc(list.find((s) => s.id === m.status)?.label || m.status || '')}</span>`
    : `<div class="seg" role="group" aria-label="Status">${list.map((s) => `<button type="button" data-set-status="${s.id}" aria-pressed="${m.status === s.id}">${k === 'papers' ? `<span class="sw s-${s.id}"></span>` : ''}${s.label}</button>`).join('')}</div>`;
  const input = (f, label, opts = {}) => STATIC
    ? (m[f] ? `<dt>${label}</dt><dd>${esc(Array.isArray(m[f]) ? m[f].join(', ') : m[f])}</dd>` : '')
    : `<dt><label for="f-${f}">${label}</label></dt><dd><input class="input ${opts.short ? 'short' : ''}" id="f-${f}" data-field="${f}" ${opts.list ? 'data-list="1"' : ''} value="${esc(Array.isArray(m[f]) ? m[f].join(', ') : (m[f] ?? ''))}" placeholder="${esc(opts.ph || '')}" ${opts.type ? `type="${opts.type}"` : ''}></dd>`;
  const link = (label, ph) => STATIC
    ? (m.url ? `<dt>${label}</dt><dd><a class="ext" href="${esc(m.url)}" target="_blank" rel="noopener">${svg('ext')}${esc(new URL(m.url, location.href).hostname)}</a></dd>` : '')
    : `<dt><label for="f-url">${label}</label></dt><dd><input class="input" id="f-url" data-field="url" value="${esc(m.url || '')}" placeholder="${ph}" type="url">${m.url ? `<a class="ext" href="${esc(m.url)}" target="_blank" rel="noopener">${svg('ext')}Open</a>` : ''}</dd>`;

  if (k === 'papers') {
    const tracks = S.data.settings.tracks || [];
    const track = STATIC
      ? `<dt>Track</dt><dd>${esc(trackName(m.track))}</dd>`
      : `<dt><label for="f-track">Track</label></dt><dd><select class="select" id="f-track" data-field="track" style="max-width:320px">${tracks.map((t) => `<option value="${esc(t.id)}" ${t.id === m.track ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}<option value="" ${tracks.find((t) => t.id === m.track) ? '' : 'selected'}>Unsorted</option></select></dd>`;
    return `<dt>Status</dt><dd class="wide">${statusSeg(PAPER_STATUS)}</dd>${track}${link('Link', 'https://arxiv.org/abs/…')}${input('authors', 'Authors', { ph: 'Who wrote it' })}${input('year', 'Year', { short: true })}${level(doc) >= 1 ? input('read_on', 'Read on', { type: 'date' }) : ''}${input('tags', 'Tags', { list: true, ph: 'Comma-separated' })}`;
  }
  return '';
}

function emptyNote(doc) {
  if (STATIC) return `<div class="note-empty"><p>No notes yet.</p></div>`;
  const k = doc.kind, m = doc.meta;
  const open = m.url ? `<a class="btn" href="${esc(m.url)}" target="_blank" rel="noopener">${svg('ext')}Open ${k === 'papers' ? 'paper' : 'link'}</a>` : '';
  const tpl = TEMPLATES[k] ? `<button class="btn btn-primary" data-act="template">Start from a template</button>` : '';
  const free = `<button class="btn" data-act="write">Write freely</button>`;
  if (k === 'papers') {
    if (m.status === 'suggested') return `<div class="note-empty"><h2>Suggested reading</h2><p>This paper isn’t on your reading list yet. Add it and it moves into Up next on Today.</p><div class="actions"><button class="btn btn-primary" data-set-status="todo">Add to reading list</button>${open}</div></div>`;
    if (level(doc) >= 1) return `<div class="note-empty"><h2>You’ve read this. What do you want to keep?</h2><p>Write down the one idea worth remembering, then what you’re still unsure about. Start a line with <code>??</code> to mark an open question.</p><div class="actions">${tpl}${free}</div></div>`;
    return `<div class="note-empty"><h2>Not read yet</h2><p>Open the paper, then come back and write what you understood. The template gives you a structure to fill in.</p><div class="actions">${open}${tpl}${free}</div></div>`;
  }
  return '';
}

function asideHtml(doc) {
  const k = key(doc);
  const qs = S.questions.filter((q) => q.key === k);
  const outs = [...(S.out.get(k) || [])].map((x) => S.byKey.get(x)).filter(Boolean);
  const backs = [...(S.back.get(k) || [])].map((x) => S.byKey.get(x)).filter(Boolean);
  const li = (d) => `<li><a href="${href(d)}">${esc(d.meta.title)}</a></li>`;
  return `
    ${qs.length ? `<section><h3>Questions here</h3><ul>${qs.map((q) => `<li class="qmini${q.a ? ' answered' : ''}"><span>${renderInline(q.q)}</span></li>`).join('')}</ul></section>` : ''}
    ${outs.length ? `<section><h3>Links to</h3><ul>${outs.map(li).join('')}</ul></section>` : ''}
    ${backs.length ? `<section><h3>Mentioned in</h3><ul>${backs.map(li).join('')}</ul></section>` : ''}
    <section class="facts">
      ${doc.meta.added ? `<span>Added ${esc(fmtDate(parseYmd(doc.meta.added), { month: 'short', day: 'numeric', year: 'numeric' }))}</span>` : ''}
      ${doc.updated ? `<span>Edited ${esc(ago(doc.updated))}</span>` : ''}
      <span>${plural(wc(doc.body), 'word')}</span>
    </section>`;
}

function viewDoc(kind, slug, sub) {
  const doc = S.byKey.get(`${kind}/${slug}`);
  const K = KIND[kind];
  if (!doc) {
    return setView('Not found', `<div class="wrap"><h1 class="page-title">This ${K.noun} doesn’t exist</h1><p class="lede">It may have been renamed or moved to the trash. <a href="${K.home}">Back to ${K.homeLabel}</a>.</p></div>`);
  }
  const k = key(doc);
  if (sub === 'write' && !STATIC) { S.modes[k] = 'write'; history.replaceState(null, '', href(doc)); }
  const mode = STATIC ? 'read' : (S.modes[k] || 'read');
  const m = doc.meta;

  setView(m.title, `<article class="doc doc-${kind}">
    <div class="doc-bar">
      <a class="back" href="${K.home}">${svg('back')}${K.homeLabel}</a>
      <span class="spacer"></span>
      ${STATIC ? '' : `<span class="save-state" id="save-state" aria-live="polite"></span>
      <div class="seg" role="group" aria-label="Mode">
        <button type="button" data-mode="read" aria-pressed="${mode === 'read'}">Read</button>
        <button type="button" data-mode="write" aria-pressed="${mode === 'write'}">Write</button>
      </div>
      <button type="button" class="btn btn-quiet btn-sm" data-act="delete">Delete</button>`}
    </div>
    <header class="doc-head">
      <h1 class="doc-title" id="doc-title" ${STATIC ? '' : 'contenteditable="true" spellcheck="false" aria-label="Title"'}>${esc(m.title)}</h1>
      <dl class="meta">${metaFields(doc)}</dl>
    </header>
    <div id="doc-main"></div>
  </article>`);
  renderDocMain(doc, mode);
}

function renderDocMain(doc, mode) {
  const main = $('#doc-main');
  if (!main) return;
  if (mode === 'write') {
    main.innerHTML = `
      <div class="seg editor-tabs" role="group" aria-label="Editor pane">
        <button type="button" data-pane="text" aria-pressed="true">Markdown</button>
        <button type="button" data-pane="preview" aria-pressed="false">Preview</button>
      </div>
      <div class="editor" id="editor">
        <textarea id="ta" spellcheck="true" aria-label="Notes in Markdown" placeholder="Write in Markdown…">${esc(doc.body)}</textarea>
        <div class="preview prose" id="pv" aria-label="Preview">${renderMd(doc.body)}</div>
      </div>
      <div class="editor-help">
        <span><code>[[Paper title]]</code> links another paper</span>
        <span><code>?? question</code> adds an open question</span>
        <span><code>?? question =&gt; answer</code> answers it</span>
        <span><code>$x^2$</code> math</span>
        <span><kbd style="margin:0">Esc</kbd> back to reading</span>
      </div>`;
    bindEditor(doc);
  } else {
    const body = (doc.body || '').trim();
    main.innerHTML = `<div class="doc-grid">
      <div>${body ? `<div class="prose" id="prose">${renderMd(doc.body)}</div>` : emptyNote(doc)}</div>
      <aside class="aside">${asideHtml(doc)}</aside>
    </div>`;
    const prose = $('#prose');
    if (prose) {
      $$('input[type="checkbox"]', prose).forEach((cb, i) => { cb.disabled = STATIC; cb.dataset.task = i; });
      prose.addEventListener('change', (e) => {
        const cb = e.target;
        if (cb.type !== 'checkbox') return;
        const idx = Number(cb.dataset.task);
        let n = -1;
        doc.body = doc.body.replace(TASK_RE, (all, pre) => (++n === idx ? `${pre}[${cb.checked ? 'x' : ' '}]` : all));
        scheduleSave(doc, 150);
      });
    }
  }
}

function setMode(doc, mode) {
  S.modes[key(doc)] = mode;
  $$('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  renderDocMain(doc, mode);
  if (mode === 'write') $('#ta')?.focus();
}

function currentDoc() {
  const [a, b] = location.hash.replace(/^#\/?/, '').split('/');
  return ROUTE_KIND[a] ? S.byKey.get(`${ROUTE_KIND[a]}/${decodeURIComponent(b || '')}`) : null;
}

// ---------- editor & [[ suggestions ----------

let pvT;
function bindEditor(doc) {
  const ta = $('#ta'), pv = $('#pv');
  const autosize = () => { ta.style.height = 'auto'; ta.style.height = `${Math.max(ta.scrollHeight, innerHeight * 0.62)}px`; };
  autosize();
  ta.addEventListener('input', () => {
    doc.body = ta.value;
    scheduleSave(doc);
    autosize();
    clearTimeout(pvT);
    pvT = setTimeout(() => { pv.innerHTML = renderMd(doc.body); }, 120);
    updateSuggest(ta);
  });
  ta.addEventListener('click', () => updateSuggest(ta));
  ta.addEventListener('blur', () => setTimeout(closeSuggest, 150));
  ta.addEventListener('keydown', (e) => {
    const sug = $('.suggest');
    if (sug) {
      const items = $$('button', sug);
      let i = items.findIndex((b) => b.getAttribute('aria-selected') === 'true');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        i = (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach((b, j) => b.setAttribute('aria-selected', String(i === j)));
        items[i].scrollIntoView({ block: 'nearest' });
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); items[i]?.click(); return; }
      if (e.key === 'Escape') { e.preventDefault(); closeSuggest(); return; }
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); saveDoc(doc); return; }
    if (e.key === 'Escape') { e.preventDefault(); setMode(doc, 'read'); }
  });
  $$('[data-pane]').forEach((b) => b.addEventListener('click', () => {
    $$('[data-pane]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $('#editor').classList.toggle('show-preview', b.dataset.pane === 'preview');
    if (b.dataset.pane === 'preview') pv.innerHTML = renderMd(doc.body);
  }));
}

function caretXY(ta) {
  const div = document.createElement('div'), cs = getComputedStyle(ta);
  for (const p of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderLeftWidth', 'boxSizing', 'width', 'tabSize', 'wordSpacing']) div.style[p] = cs[p];
  Object.assign(div.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', top: '0', left: '-9999px' });
  div.textContent = ta.value.slice(0, ta.selectionStart);
  const span = document.createElement('span');
  span.textContent = '\u200b';
  div.appendChild(span);
  document.body.appendChild(div);
  const r = ta.getBoundingClientRect();
  const pos = { x: r.left + span.offsetLeft - ta.scrollLeft, y: r.top + span.offsetTop - ta.scrollTop + parseFloat(cs.lineHeight) + 4 };
  div.remove();
  return pos;
}

function closeSuggest() { $('.suggest')?.remove(); }

function updateSuggest(ta) {
  const before = ta.value.slice(0, ta.selectionStart);
  const m = before.match(/\[\[([^\]\n|]{0,48})$/);
  if (!m) return closeSuggest();
  const q = norm(m[1]);
  const words = q.split(' ').filter(Boolean);
  const order = { papers: 0 };
  let hits = S.all.filter((d) => words.every((w) => norm(d.meta.title + ' ' + arr(d.meta.aliases).join(' ')).includes(w)))
    .sort((a, b) => order[a.kind] - order[b.kind] || a.meta.title.localeCompare(b.meta.title)).slice(0, 8);
  const opts = hits.map((d) => ({ label: d.meta.title, insert: d.meta.title, kind: KIND[d.kind].noun }));
  if (!opts.length) return closeSuggest();
  closeSuggest();
  const box = document.createElement('div');
  box.className = 'suggest';
  box.setAttribute('role', 'listbox');
  box.innerHTML = opts.map((o, i) => `<button type="button" role="option" aria-selected="${i === 0}" data-i="${i}"><span>${esc(o.label)}</span><span class="k">${esc(o.kind)}</span></button>`).join('');
  document.body.appendChild(box);
  const { x, y } = caretXY(ta);
  box.style.left = `${Math.min(x, innerWidth - box.offsetWidth - 12)}px`;
  box.style.top = `${y + box.offsetHeight > innerHeight ? y - box.offsetHeight - 28 : y}px`;
  box.addEventListener('mousedown', (e) => e.preventDefault());
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const o = opts[Number(b.dataset.i)];
    const start = ta.selectionStart - m[1].length;
    const after = ta.value.slice(ta.selectionStart).replace(/^[^\]\n]*\]\]/, '');
    ta.value = ta.value.slice(0, start) + o.insert + ']]' + after;
    const caret = start + o.insert.length + 2;
    ta.setSelectionRange(caret, caret);
    closeSuggest();
    ta.dispatchEvent(new Event('input'));
    closeSuggest();
    ta.focus();
  });
}

// ---------- board (part of Today) ----------

function boardCard(c) {
  const tasks = c.tasks || [];
  if (S.openCard === c.id) {
    const cols = S.data.board.columns;
    return `<div class="bcard open" data-card="${c.id}"><div class="bedit">
      <input class="input" data-cf="title" value="${esc(c.title)}" aria-label="Card title">
      <textarea class="textarea" data-cf="notes" placeholder="Notes" aria-label="Notes">${esc(c.notes || '')}</textarea>
      ${tasks.length ? `<ul class="tasks">${tasks.map((t, i) => `<li class="${t.done ? 'done' : ''}"><input type="checkbox" data-task="${i}" ${t.done ? 'checked' : ''} aria-label="Mark step done"><span>${esc(t.text)}</span><button type="button" class="x" data-del-task="${i}" aria-label="Remove step">×</button></li>`).join('')}</ul>` : ''}
      <input class="input" data-cf="newtask" placeholder="Add a step, then press Enter" aria-label="New step">
      <div class="row-actions">
        <select class="select" data-cf="col" aria-label="Column">${cols.map((x) => `<option value="${x.id}" ${x.id === c.col ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
        <button type="button" class="btn btn-quiet btn-sm btn-danger" data-act="del-card">Delete</button>
        <span style="flex:1"></span>
        <button type="button" class="btn btn-sm" data-act="close-card">Close</button>
      </div>
    </div></div>`;
  }
  const n = tasks.length, done = tasks.filter((t) => t.done).length;
  const linked = c.link && S.byKey.get(c.link);
  const meta = (n ? `<span class="progress"><i style="width:${(done / n) * 100}%"></i></span><span class="num">${done}/${n}</span>` : '') +
    (linked ? `<a class="blink" href="${href(linked)}">${esc(linked.meta.title)}</a>` : '') +
    (c.notes && !n && !linked ? '<span>Has notes</span>' : '');
  return `<div class="bcard" draggable="true" data-card="${c.id}" tabindex="0" role="button" aria-label="Edit card: ${esc(c.title)}"><div class="bt">${esc(c.title)}</div><div class="bmeta">${meta}</div></div>`;
}

function boardHtml() {
  const b = S.data.board;
  b.cards = b.cards || [];
  return `<h2 class="section-title">Board</h2>
    <p class="section-note">To-dos and ideas. Move a card right once it’s clear what to do. Drag cards, or open one to move it.</p>
    <div class="board">${b.columns.map((col) => {
      const cards = b.cards.filter((c) => c.col === col.id);
      return `<section class="col" data-col="${col.id}" aria-label="${esc(col.name)}">
        <div class="col-head"><h3>${esc(col.name)}</h3><span class="n">${cards.length}</span></div>
        <p class="col-hint">${esc(col.hint || '')}</p>
        <div class="col-cards">${cards.map(boardCard).join('')}</div>
        <div class="add-card"><input class="input" data-add-card="${col.id}" placeholder="Add a card" aria-label="Add a card to ${esc(col.name)}"></div>
      </section>`;
    }).join('')}</div>`;
}

function renderBoard() {
  const el = $('#board-section');
  if (el) el.innerHTML = boardHtml();
  if (S.openCard) $(`[data-card="${S.openCard}"] [data-cf="title"]`)?.focus({ preventScroll: true });
}

function findCard(id) { return S.data.board.cards.find((c) => c.id === id); }

function moveCard(card, col, beforeId) {
  const cards = S.data.board.cards;
  const wasDone = card.col === 'done';
  cards.splice(cards.indexOf(card), 1);
  card.col = col;
  let at = beforeId ? cards.findIndex((c) => c.id === beforeId) : -1;
  if (at < 0) {
    const lastInCol = cards.map((c) => c.col).lastIndexOf(col);
    at = lastInCol + 1 || cards.length;
  }
  cards.splice(at, 0, card);
  saveBoard();
  if (col === 'done' && !wasDone) logEvent(`Finished “${card.title}”`, card.link || null);
  renderBoard();
  if (col === 'done' && !wasDone) {
    $(`[data-card="${card.id}"]`)?.classList.add('flash');
    toast('Nice. Moved to Done.');
  }
}

// ---------- view: settings ----------

function viewSettings() {
  const s = structuredClone(S.data.settings);
  s.tracks = s.tracks || [];
  const draw = () => {
    setView('Settings', `<div class="wrap">
      <header class="page-head"><div><h1 class="page-title">Settings</h1><p class="lede">The basics of the run, and the tracks that organize your reading map.</p></div></header>
      <form class="form" id="settings-form">
        <div class="field"><label for="s-title">Site title</label><input class="input" id="s-title" name="title" value="${esc(s.title || '')}"></div>
        <div class="field"><label for="s-start">First day of the run</label><input class="input" id="s-start" name="start" type="date" value="${esc(s.start || '')}" style="max-width:220px"><p class="hint">Today counts the days from here.</p></div>
        <div class="field">
          <label>Tracks</label>
          <p class="hint" style="margin:0 0 10px">Each track is a layer on the reading map, in this order.</p>
          ${s.tracks.map((t, i) => `<div class="track-edit">
            <input class="input" data-track="${i}" data-tf="name" value="${esc(t.name)}" aria-label="Track name">
            <textarea class="textarea" data-track="${i}" data-tf="blurb" aria-label="Track description">${esc(t.blurb || '')}</textarea>
            <div class="tbtns">
              <button type="button" class="btn btn-quiet btn-sm" data-track-move="${i}" data-dir="-1" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="btn btn-quiet btn-sm" data-track-move="${i}" data-dir="1" aria-label="Move down" ${i === s.tracks.length - 1 ? 'disabled' : ''}>↓</button>
              <button type="button" class="btn btn-quiet btn-sm btn-danger" data-track-del="${i}" aria-label="Remove track">×</button>
            </div>
          </div>`).join('')}
          <button type="button" class="btn btn-sm" data-track-add>${svg('plus')}Add track</button>
        </div>
        <div><button class="btn btn-primary" type="submit">Save settings</button></div>
        ${REMOTE ? `<div class="callout">
          <p style="margin:0 0 8px"><b>Editing on the website.</b> This device is signed in with a GitHub token and saves your edits as commits to <a href="https://github.com/${esc(window.REPO)}" target="_blank" rel="noopener">${esc(window.REPO)}</a>. The public version of the site updates a minute or two later. To-dos and the board stay out of the public version, but the repository itself is public.</p>
          <p style="margin:0 0 12px">If you also edit on your laptop with <code>npm start</code>, it pulls these edits from GitHub first.</p>
          <button type="button" class="btn btn-sm" data-act="sign-out">Sign out on this device</button>
        </div>` : `<div class="callout">
          <p style="margin:0 0 8px"><b>Publishing.</b> Run <code>npm run publish-site</code> to commit and push; GitHub then rebuilds the public site. It includes your reading notes and the day strip. Suggested papers, to-dos, the board and any paper with <code>public: false</code> in its file stay out.</p>
          <p style="margin:0">Everything lives as Markdown in <code>content/</code>, so you can also edit files directly and keep the folder in git.</p>
        </div>`}
      </form>
    </div>`);
    const form = $('#settings-form');
    form.addEventListener('input', (e) => {
      const el = e.target;
      if (el.dataset.track) s.tracks[Number(el.dataset.track)][el.dataset.tf] = el.value;
      else if (el.name) s[el.name] = el.value;
    });
    form.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.trackMove) { const i = Number(b.dataset.trackMove), j = i + Number(b.dataset.dir); [s.tracks[i], s.tracks[j]] = [s.tracks[j], s.tracks[i]]; draw(); }
      if (b.dataset.trackDel) { s.tracks.splice(Number(b.dataset.trackDel), 1); draw(); }
      if (b.hasAttribute('data-track-add')) { s.tracks.push({ id: `track-${Date.now().toString(36)}`, name: 'New track', blurb: '' }); draw(); }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('PUT', '/api/settings', s);
        S.data.settings = structuredClone(s);
        renderRail();
        toast('Settings saved');
      } catch (err) { toast(`Couldn’t save settings: ${err.message}`); }
    });
  };
  draw();
}

// ---------- creating & deleting ----------

async function createDoc(kind, title, meta = {}, body = '') {
  const doc = await api('POST', `/api/doc/${kind}`, { title, meta, body });
  doc.kind = kind;
  S.data[kind].push(doc);
  reindex();
  renderRail();
  return doc;
}

function openDialog(html, onMount) {
  const ov = $('#overlay');
  ov.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">${html}</div>`;
  ov.hidden = false;
  S.prevFocus = document.activeElement;
  onMount?.(ov.firstElementChild);
}
function closeDialog() {
  const ov = $('#overlay');
  if (ov.hidden) return;
  ov.hidden = true;
  ov.innerHTML = '';
  S.prevFocus?.focus?.();
}

function openNewDialog(kind, preset = {}) {
  if (STATIC) return;
  const K = KIND[kind];
  const tracks = S.data.settings.tracks || [];
  const defStatus = { papers: 'todo' }[kind];
  openDialog(`<form class="dialog-body" id="new-form">
    <h2>New ${K.noun}</h2>
    <div class="field"><label for="n-title">Title</label><input class="input" id="n-title" required autocomplete="off" placeholder="${kind === 'papers' ? 'Paste a link or type the title' : ''}"></div>
    ${kind === 'papers' ? `
      <div class="field"><label for="n-url">Link</label><input class="input" id="n-url" type="url" placeholder="https://"></div>
      <div class="field"><label for="n-track">Track</label><select class="select" id="n-track">${tracks.map((t) => `<option value="${esc(t.id)}" ${t.id === preset.track ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}<option value="">Unsorted</option></select></div>` : ''}
    <div class="dialog-actions"><button type="button" class="btn btn-quiet" data-act="close-dialog">Cancel</button><button class="btn btn-primary" type="submit">Create ${K.noun}</button></div>
  </form>`, (dlg) => {
    const t = $('#n-title', dlg);
    t.focus();
    if (kind === 'papers') {
      t.addEventListener('paste', (e) => {
        const text = e.clipboardData.getData('text').trim();
        if (/^https?:\/\/\S+$/.test(text)) {
          e.preventDefault();
          $('#n-url', dlg).value = text;
          t.placeholder = 'Now give it a title';
        }
      });
    }
    $('#new-form', dlg).addEventListener('submit', async (e) => {
      e.preventDefault();
      const meta = {};
      if (defStatus) meta.status = defStatus;
      if (kind === 'papers') { meta.track = $('#n-track', dlg).value; const u = $('#n-url', dlg).value.trim(); if (u) meta.url = u; }
      try {
        const doc = await createDoc(kind, t.value.trim(), meta);
        closeDialog();
        const onMap = location.hash.replace(/^#\/?/, '').split('/')[0] === 'map';
        if (kind === 'papers' && onMap) { S.mapHidden.delete('todo'); openDrawer(doc.slug); toast('Added to the reading map'); return; }
        S.modes[key(doc)] = kind === 'papers' ? 'read' : 'write';
        location.hash = href(doc);
      } catch (err) { toast(`Couldn’t create it: ${err.message}`); }
    });
  });
}

function confirmDelete(doc) {
  openDialog(`<div class="dialog-body">
    <h2>Move “${esc(doc.meta.title)}” to the trash?</h2>
    <p class="muted" style="margin:0">The file moves to <code>content/.trash</code>, so you can restore it by moving it back.</p>
    <div class="dialog-actions"><button type="button" class="btn btn-quiet" data-act="close-dialog">Cancel</button><button type="button" class="btn btn-primary" id="confirm-del">Move to trash</button></div>
  </div>`, (dlg) => {
    const btn = $('#confirm-del', dlg);
    btn.focus();
    btn.addEventListener('click', async () => {
      try {
        S.pending.delete(key(doc));
        await api('DELETE', `/api/doc/${doc.kind}/${doc.slug}`);
        S.data[doc.kind] = S.data[doc.kind].filter((d) => d !== doc);
        reindex();
        renderRail();
        closeDialog();
        location.hash = KIND[doc.kind].home;
        toast('Moved to trash');
      } catch (e) { toast(`Couldn’t delete it: ${e.message}`); }
    });
  });
}

// ---------- command palette ----------

function openPalette() {
  const nav = [
    ['Today', '#/'], ['Reading map', '#/map'], ...(STATIC ? [] : [['Settings', '#/settings']]),
  ];
  const actions = STATIC ? [] : KINDS.map((k) => ({ label: `New ${KIND[k].noun}`, run: () => openNewDialog(k), k: 'Create' }));
  openDialog(`<input class="palette-input" id="pal-q" placeholder="Search notes or jump to a page" aria-label="Search" autocomplete="off"><div class="palette-list" id="pal-list" role="listbox"></div>`, (dlg) => {
    const input = $('#pal-q', dlg), list = $('#pal-list', dlg);
    let items = [];
    const draw = () => {
      const q = norm(input.value), ws = q.split(' ').filter(Boolean);
      const match = (s) => ws.every((w) => norm(s).includes(w));
      const docs = S.all.filter((d) => match(`${d.meta.title} ${arr(d.meta.aliases).join(' ')} ${arr(d.meta.tags).join(' ')}`))
        .sort((a, b) => (norm(a.meta.title).startsWith(q) ? -1 : 0) - (norm(b.meta.title).startsWith(q) ? -1 : 0) || a.meta.title.localeCompare(b.meta.title))
        .slice(0, q ? 12 : 6)
        .map((d) => ({ label: d.meta.title, k: KIND[d.kind].noun, run: () => { location.hash = href(d); } }));
      if (q.length > 2 && docs.length < 12) {
        const seen = new Set(docs.map((x) => x.label));
        S.all.filter((d) => !seen.has(d.meta.title) && match(d.body || '')).slice(0, 12 - docs.length)
          .forEach((d) => docs.push({ label: d.meta.title, k: `mentioned in ${KIND[d.kind].noun}`, run: () => { location.hash = href(d); } }));
      }
      const go = nav.filter(([l]) => match(l)).map(([l, h]) => ({ label: l, k: 'Go to', run: () => { location.hash = h; } }));
      const acts = actions.filter((a) => match(a.label));
      const groups = q ? [['Notes', docs], ['Create', acts], ['Pages', go]] : [['Create', acts], ['Pages', go], ['Notes', docs]];
      items = [];
      list.innerHTML = groups.filter(([, xs]) => xs.length).map(([g, xs]) => `<div class="grp">${g}</div>${xs.map((x) => { items.push(x); return `<button type="button" role="option" data-i="${items.length - 1}" aria-selected="${items.length === 1}"><span>${esc(x.label)}</span><span class="k">${esc(x.k)}</span></button>`; }).join('')}`).join('') || '<div class="none">Nothing matches. Try fewer words.</div>';
    };
    const sel = () => $$('button', list).findIndex((b) => b.getAttribute('aria-selected') === 'true');
    const run = (i) => { const it = items[i]; if (!it) return; closeDialog(); it.run(); };
    input.addEventListener('input', draw);
    input.addEventListener('keydown', (e) => {
      const bs = $$('button', list);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const i = (sel() + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length;
        bs.forEach((b, j) => b.setAttribute('aria-selected', String(i === j)));
        bs[i]?.scrollIntoView({ block: 'nearest' });
      }
      if (e.key === 'Enter') { e.preventDefault(); run(sel()); }
    });
    list.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) run(Number(b.dataset.i)); });
    draw();
    input.focus();
  });
}

// ---------- global events ----------

function bindGlobal() {
  window.addEventListener('hashchange', () => { flushSaves(); route(); });
  window.addEventListener('beforeunload', () => flushSaves(true));

  $('#overlay').addEventListener('mousedown', (e) => { if (e.target.id === 'overlay') closeDialog(); });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#overlay').hidden ? openPalette() : closeDialog(); return; }
    if (e.key === 'Escape' && !$('#overlay').hidden) { e.preventDefault(); closeDialog(); return; }
    if (e.key === 'Escape' && S.drawer && $('.drawer') && !isTyping(document.activeElement)) { e.preventDefault(); closeDrawer(); return; }
    if (isTyping(document.activeElement) || e.metaKey || e.ctrlKey || e.altKey || !$('#overlay').hidden) return;
    if (e.key === '/') { e.preventDefault(); openPalette(); }
    const doc = currentDoc();
    if (e.key === 'e' && doc && !STATIC) { e.preventDefault(); setMode(doc, 'write'); }
  });

  // rail
  $('#rail').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'palette') openPalette();
    if (b.dataset.act === 'sign-in') openSignIn();
    if (b.dataset.act === 'sync-retry') window.Remote.flush().then(() => toast('Saved to GitHub')).catch((x) => toast(`Still couldn’t save: ${x.message}`));
    if (b.dataset.act === 'theme') {
      const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = t;
      localStorage.setItem('theme', t);
      renderRail();
    }
  });

  $('#overlay').addEventListener('click', (e) => { if (e.target.closest('[data-act="close-dialog"]')) closeDialog(); });

  const view = $('#view');

  // tooltips for day tokens
  const tipOn = (e) => { const t = e.target.closest?.('[data-day]'); if (t) showTip(t, dayTip(t.dataset.day)); };
  const tipOff = (e) => { if (e.target.closest?.('[data-day]')) hideTip(); };
  view.addEventListener('mouseover', tipOn);
  view.addEventListener('focusin', tipOn);
  view.addEventListener('mouseout', tipOff);
  view.addEventListener('focusout', tipOff);
  view.addEventListener('focusout', (e) => {
    const t = e.target;
    if (t.dataset?.todoNew !== undefined) { setTimeout(() => { const b = $('#todo-suggest'); if (b && document.activeElement !== t) b.hidden = true; }, 120); return; }
    if (t.dataset?.todoText === undefined || !t.isConnected || t.textContent.trim()) return;
    S.data.todos = S.data.todos.filter((x) => x.id !== t.closest('[data-todo]').dataset.todo);
    saveTodos(); refreshToday();
  });
  view.addEventListener('mousedown', (e) => {
    if (e.target.closest('#todo-suggest')) e.preventDefault(); // keep focus in the add field
  });

  view.addEventListener('click', async (e) => {
    const t = e.target;
    const act = t.closest('[data-act]')?.dataset.act;
    const doc = currentDoc();

    if (act === 'new') { const b = t.closest('[data-act]'); return openNewDialog(b.dataset.kind, { track: b.dataset.track }); }
    if (act === 'close-drawer') return closeDrawer();
    if (act === 'sign-out') {
      try { await window.Remote.flush(); } catch { if (!confirm('Some edits haven’t been saved to GitHub yet. Sign out anyway and lose them?')) return; }
      window.Remote.signOut();
      location.hash = '#/';
      location.reload();
      return;
    }
    if (t.closest('[data-todo-del]')) {
      const id = t.closest('[data-todo]').dataset.todo;
      S.data.todos = S.data.todos.filter((x) => x.id !== id);
      saveTodos(); refreshToday();
      return;
    }
    if (t.closest('[data-todo-clear]')) {
      S.data.todos = S.data.todos.filter((x) => !x.done);
      saveTodos(); refreshToday();
      return toast('Cleared finished to-dos');
    }
    const sug = t.closest('[data-sug]');
    if (sug) {
      const o = S.todoOpts[Number(sug.dataset.sug)];
      return addTodo({ paper: o.paper, action: o.action, text: `${ACTIONS[o.action].label} ${o.p.meta.title}` });
    }

    // reading map: a click on a paper opens its side panel (cmd/ctrl-click still opens the full page)
    const peek = t.closest('[data-peek]');
    if (peek && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); return openDrawer(peek.dataset.peek); }
    const ps = t.closest('[data-peek-status]');
    if (ps && S.drawer) {
      const p = S.byKey.get(`papers/${S.drawer}`);
      if (!setPaperStatus(p, ps.dataset.peekStatus)) return;
      viewMap();
      await saveDoc(p);
      viewMap();
      return toast(`Marked as ${PAPER_STATUS.find((x) => x.id === p.meta.status).label.toLowerCase()}`);
    }
    if (act === 'delete' && doc) return confirmDelete(doc);
    if (act === 'write' && doc) return setMode(doc, 'write');
    if (act === 'template' && doc) {
      doc.body = TEMPLATES[doc.kind] + (doc.body || '');
      scheduleSave(doc, 100);
      setMode(doc, 'write');
      const ta = $('#ta');
      const at = doc.body.indexOf('\n\n') + 2;
      ta.setSelectionRange(at, at);
      return;
    }
    // doc page controls
    const mb = t.closest('[data-mode]');
    if (mb && doc) return setMode(doc, mb.dataset.mode);
    const sb = t.closest('[data-set-status]');
    if (sb && doc) {
      if (doc.kind === 'papers') { if (!setPaperStatus(doc, sb.dataset.setStatus)) return; }
      else { if (doc.meta.status === sb.dataset.setStatus) return; doc.meta.status = sb.dataset.setStatus; }
      await saveDoc(doc);
      const list = STATUSES[doc.kind] || [];
      viewDoc(doc.kind, doc.slug);
      toast(`Marked as ${(list.find((s) => s.id === doc.meta.status)?.label || doc.meta.status).toLowerCase()}`);
      return;
    }

    // map controls
    const qf = t.closest('[data-q-filter]');
    if (qf) { S.qFilter = qf.dataset.qFilter; return viewMap(); }
    if (t.closest('[data-q-answer]')) {
      const li = t.closest('.qitem');
      S.qEdit = { slug: li.dataset.qSlug, line: Number(li.dataset.qLine) };
      viewMap();
      const inp = $('[data-q-ans]');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      return;
    }
    const mm = t.closest('[data-map-mode]');
    if (mm) { S.mapMode = mm.dataset.mapMode; return viewMap(); }
    const fb = t.closest('[data-filter]');
    if (fb) { const s = fb.dataset.filter; S.mapHidden.has(s) ? S.mapHidden.delete(s) : S.mapHidden.add(s); return viewMap(); }
    const th = t.closest('[data-sort]');
    if (th) { const k = th.dataset.sort; S.sort = { k, dir: S.sort.k === k ? -S.sort.dir : (k === 'title' || k === 'track' ? 1 : -1) }; return viewMap(); }


    // board
    const cardEl = t.closest('.bcard');
    if (cardEl) {
      const card = findCard(cardEl.dataset.card);
      if (!card) return;
      if (t.closest('a')) return;
      if (act === 'close-card') { S.openCard = null; return renderBoard(); }
      if (act === 'del-card') {
        S.data.board.cards = S.data.board.cards.filter((c) => c !== card);
        S.openCard = null; saveBoard(); toast('Card deleted'); return renderBoard();
      }
      const del = t.closest('[data-del-task]');
      if (del) { card.tasks.splice(Number(del.dataset.delTask), 1); saveBoard(); return renderBoard(); }
      if (!cardEl.classList.contains('open')) { S.openCard = card.id; return renderBoard(); }
    }
  });

  view.addEventListener('keydown', (e) => {
    const t = e.target;
    // questions on the reading map: answer one, or ask a new one
    if (t.dataset.qAns !== undefined && (e.key === 'Enter' || e.key === 'Escape')) {
      e.preventDefault();
      const li = t.closest('.qitem'), p = S.byKey.get(`papers/${li.dataset.qSlug}`);
      const q = p && paperQuestions(p).find((x) => x.line === Number(li.dataset.qLine));
      S.qEdit = null;
      if (e.key === 'Enter' && q && t.value.trim() !== q.a) {
        writeQuestion(p, q.line, q.q, t.value);
        toast(t.value.trim() ? 'Answer saved' : 'Answer removed; the question is open again');
      }
      return viewMap();
    }
    if (t.dataset.qNew !== undefined && e.key === 'Enter' && t.value.trim()) {
      e.preventDefault();
      const slug = t.dataset.qNew || $('[data-q-paper]')?.value;
      const p = slug && S.byKey.get(`papers/${slug}`);
      if (!p) return;
      writeQuestion(p, null, t.value.replace(/^\?\?\s*/, ''));
      viewMap();
      $(`[data-q-new="${slug}"]`)?.focus();
      return;
    }
    // title and to-do text: Enter finishes editing
    if ((t.id === 'doc-title' || t.dataset.todoText !== undefined) && e.key === 'Enter') { e.preventDefault(); t.blur(); }
    // to-do: add, with paper suggestions
    if (t.dataset.todoNew !== undefined) {
      const box = $('#todo-suggest'), items = box && !box.hidden ? $$('[data-sug]', box) : [];
      let i = items.findIndex((b) => b.getAttribute('aria-selected') === 'true');
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && items.length) {
        e.preventDefault();
        i = e.key === 'ArrowDown' ? (i + 1) % items.length : (i <= 0 ? items.length - 1 : i - 1);
        items.forEach((b, j) => b.setAttribute('aria-selected', String(i === j)));
        return;
      }
      if (e.key === 'Escape' && items.length) { e.preventDefault(); box.hidden = true; return; }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (i >= 0) return items[i].click();
        if (t.value.trim()) addTodo({ text: t.value.trim() });
        return;
      }
    }
    // to-do: Alt+Up/Down moves an item
    const li = t.closest?.('.todo:not(.done)');
    if (li && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const open = S.data.todos.filter((x) => !x.done);
      const idx = open.findIndex((x) => x.id === li.dataset.todo), to = idx + (e.key === 'ArrowUp' ? -1 : 1);
      if (to < 0 || to >= open.length) return;
      moveTodo(open[idx].id, e.key === 'ArrowUp' ? open[to].id : (open[to + 1]?.id || null));
      setTimeout(() => $(`[data-todo="${open[idx].id}"] [data-todo-check]`)?.focus(), 30);
    }
    // board: add card
    if (t.dataset.addCard && e.key === 'Enter' && t.value.trim()) {
      const board = S.data.board;
      board.nextId = board.nextId || board.cards.length + 1;
      const card = { id: `c${board.nextId++}`, col: t.dataset.addCard, title: t.value.trim(), notes: '', tasks: [] };
      board.cards.push(card);
      saveBoard();
      renderBoard();
      $(`[data-add-card="${card.col}"]`)?.focus();
    }
    // board: add step
    if (t.dataset.cf === 'newtask' && e.key === 'Enter' && t.value.trim()) {
      const card = findCard(t.closest('.bcard').dataset.card);
      card.tasks = card.tasks || [];
      card.tasks.push({ text: t.value.trim(), done: false });
      saveBoard();
      renderBoard();
      $(`[data-card="${card.id}"] [data-cf="newtask"]`)?.focus();
    }
    if (t.classList.contains('bcard') && !t.classList.contains('open') && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      S.openCard = t.dataset.card;
      renderBoard();
    }
    if (e.key === 'Escape' && t.closest('.bcard.open')) { S.openCard = null; renderBoard(); }
  });

  view.addEventListener('input', (e) => {
    const t = e.target, doc = currentDoc();
    if (doc && t.id === 'doc-title') { doc.meta.title = t.textContent.replace(/\s+/g, ' ').trim() || 'Untitled'; scheduleSave(doc); }
    if (t.dataset.todoText !== undefined) {
      const todo = S.data.todos.find((x) => x.id === t.closest('[data-todo]').dataset.todo);
      if (todo) { todo.text = t.textContent.replace(/\s+/g, ' ').trim(); saveTodos(); }
    }
    if (t.dataset.todoNew !== undefined) drawSuggest(t);
    if (t.dataset.peekField && S.drawer) {
      const p = S.byKey.get(`papers/${S.drawer}`);
      p.meta[t.dataset.peekField] = t.value;
      scheduleSave(p);
    }
    if (doc && t.dataset.field) {
      const f = t.dataset.field;
      doc.meta[f] = t.dataset.list ? arr(t.value) : t.value;
      scheduleSave(doc);
    }
    const cardEl = t.closest('.bcard.open');
    if (cardEl && (t.dataset.cf === 'title' || t.dataset.cf === 'notes')) {
      findCard(cardEl.dataset.card)[t.dataset.cf] = t.value;
      saveBoard();
    }
  });

  view.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.todoCheck !== undefined) {
      const todo = S.data.todos.find((x) => x.id === t.closest('[data-todo]').dataset.todo);
      todo.done = t.checked;
      if (t.checked) todo.doneAt = ymd(new Date()); else delete todo.doneAt;
      saveTodos();
      // Ticking off "Read X" also marks the paper as read (never lowers its status).
      const p = t.checked && todo.paper && S.byKey.get(`papers/${todo.paper}`);
      const target = p && ACTIONS[todo.action]?.status;
      if (p && target && LEVEL[target] > level(p)) {
        setPaperStatus(p, target);
        saveDoc(p).then(() => refreshToday());
        toast(`Marked “${p.meta.title}” as ${PAPER_STATUS.find((x) => x.id === target).label.toLowerCase()}`);
      } else setTimeout(() => refreshToday(), t.checked ? 280 : 0);
    }
    if (t.dataset.statusFor) {
      const p = S.byKey.get(`papers/${t.dataset.statusFor}`);
      if (setPaperStatus(p, t.value)) saveDoc(p).then(viewMap);
    }
    const cardEl = t.closest('.bcard.open');
    if (cardEl) {
      const card = findCard(cardEl.dataset.card);
      if (t.dataset.task) { card.tasks[Number(t.dataset.task)].done = t.checked; t.closest('li').classList.toggle('done', t.checked); saveBoard(); }
      if (t.dataset.cf === 'col') { S.openCard = null; moveCard(card, t.value, null); }
    }
  });

  view.addEventListener('paste', (e) => {
    if (e.target.id === 'doc-title' || e.target.dataset?.todoText !== undefined) { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s+/g, ' ')); }
  });

  // to-do reordering: drag an item by its grip (mouse, pen or touch)
  view.addEventListener('pointerdown', (e) => {
    const grip = e.target.closest('[data-grip]');
    if (!grip || e.button > 0) return;
    e.preventDefault();
    const li = grip.closest('.todo'), list = li.parentElement;
    const id = li.dataset.todo;
    const startY = e.clientY;
    let before = undefined;
    li.classList.add('dragging');
    document.body.classList.add('sorting');
    const others = () => $$('.todo', list).filter((el) => el !== li);
    const move = (ev) => {
      li.style.transform = `translateY(${ev.clientY - startY}px)`;
      $$('.drop-before', list).forEach((x) => x.classList.remove('drop-before'));
      list.classList.remove('drop-end');
      const b = others().find((el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2 > ev.clientY; });
      before = b ? b.dataset.todo : null;
      if (b) b.classList.add('drop-before'); else list.classList.add('drop-end');
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      document.body.classList.remove('sorting');
      li.classList.remove('dragging');
      li.style.transform = '';
      $$('.drop-before', list).forEach((x) => x.classList.remove('drop-before'));
      list.classList.remove('drop-end');
      if (before === undefined) return;
      const open = S.data.todos.filter((x) => !x.done).map((x) => x.id);
      const next = open[open.indexOf(id) + 1] || null;
      if (before !== next) moveTodo(id, before);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  });

  // board drag and drop
  let dragId = null;
  view.addEventListener('dragstart', (e) => {
    const c = e.target.closest?.('.bcard');
    if (!c) return;
    dragId = c.dataset.card;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragId);
    requestAnimationFrame(() => c.classList.add('dragging'));
  });
  view.addEventListener('dragend', () => { $$('.dragging, .col.over').forEach((x) => x.classList.remove('dragging', 'over')); dragId = null; });
  view.addEventListener('dragover', (e) => {
    const col = e.target.closest?.('.col');
    if (!col || !dragId) return;
    e.preventDefault();
    $$('.col.over').forEach((x) => x !== col && x.classList.remove('over'));
    col.classList.add('over');
  });
  view.addEventListener('dragleave', (e) => { const col = e.target.closest?.('.col'); if (col && !col.contains(e.relatedTarget)) col.classList.remove('over'); });
  view.addEventListener('drop', (e) => {
    const col = e.target.closest?.('.col');
    if (!col || !dragId) return;
    e.preventDefault();
    const card = findCard(dragId);
    const before = $$('.bcard', col).find((el) => el.dataset.card !== dragId && el.getBoundingClientRect().top + el.offsetHeight / 2 > e.clientY);
    moveCard(card, col.dataset.col, before?.dataset.card || null);
  });
}

// ---------- boot ----------

(async function boot() {
  try {
    await fetchData();
  } catch (e) {
    if (REMOTE) {
      $('#view').innerHTML = `<div class="wrap"><h1 class="page-title">Can’t load your notes from GitHub</h1><p class="lede">${esc(e.message)}</p><p><button class="btn" onclick="location.reload()">Try again</button> <button class="btn btn-quiet" id="boot-signout">Sign out on this device</button></p></div>`;
      $('#boot-signout').addEventListener('click', () => { window.Remote.signOut(); location.reload(); });
      return;
    }
    $('#view').innerHTML = `<div class="wrap"><h1 class="page-title">Can’t reach your notes</h1><p class="lede">${STATIC ? 'The file data.json is missing next to this page. Rebuild with <code>npm run build</code>.' : 'The notebook server isn’t answering. Start it with <code>npm start</code> in the project folder, then reload this page.'}</p></div>`;
    return;
  }
  renderRail();
  bindGlobal();
  if (REMOTE) window.Remote.onStatus(drawSync);
  route();
})();

})();
