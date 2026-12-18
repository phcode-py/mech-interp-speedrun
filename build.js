// Builds a read-only, publishable copy of the notebook into ./dist.
// Included: your reading notes.
// Left out: drafts, suggested papers, the board, and anything with `public: false`.
// Host the dist/ folder anywhere static (GitHub Pages, Netlify, Cloudflare Pages).

const fs = require('fs');
const path = require('path');
const C = require('./lib/content');

const OUT = path.join(__dirname, 'dist');
const all = C.loadAll();

const isPublic = (d) => d.meta.public !== false;
const data = {
  settings: all.settings,
  activity: all.activity,
  events: [],
  board: { columns: [], cards: [] },
  todos: [],
  papers: all.papers.filter((d) => d.meta.status !== 'suggested' && isPublic(d)),
};

// Only keep events that point at something public.
const keep = new Set(['papers'].flatMap((k) => data[k].map((d) => `${k}/${d.slug}`)));
data.events = all.events.filter((e) => e.ref && keep.has(e.ref)).slice(0, 50);

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const f of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, f.name), d = path.join(dst, f.name);
    if (f.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}

fs.rmSync(OUT, { recursive: true, force: true });
copyDir(path.join(__dirname, 'public'), OUT);
fs.mkdirSync(path.join(OUT, 'vendor'), { recursive: true });
fs.copyFileSync(path.join(__dirname, 'node_modules/marked/lib/marked.umd.js'), path.join(OUT, 'vendor/marked.js'));
const kx = path.join(__dirname, 'node_modules/katex/dist');
fs.mkdirSync(path.join(OUT, 'vendor/katex'), { recursive: true });
fs.copyFileSync(path.join(kx, 'katex.min.js'), path.join(OUT, 'vendor/katex/katex.min.js'));
fs.copyFileSync(path.join(kx, 'katex.min.css'), path.join(OUT, 'vendor/katex/katex.min.css'));
copyDir(path.join(kx, 'fonts'), path.join(OUT, 'vendor/katex/fonts'));

const index = path.join(OUT, 'index.html');
// The repository the site edits when you sign in (see public/remote.js).
let repo = process.env.GITHUB_REPOSITORY || '';
if (!repo) {
  try {
    const url = require('child_process').execSync('git remote get-url origin', { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    repo = (url.match(/github\.com[:/]([^/]+\/[^/.]+?)(\.git)?$/) || [])[1] || '';
  } catch { /* not a git checkout */ }
}
fs.writeFileSync(index, fs.readFileSync(index, 'utf8').replace('<!--STATIC-->', `<script>window.STATIC = true; window.REPO = ${JSON.stringify(repo)};</script>`));
fs.writeFileSync(path.join(OUT, 'data.json'), JSON.stringify(data));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

console.log(`Built dist/ with ${data.papers.length} papers.`);
