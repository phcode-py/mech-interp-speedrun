# Mech Interp Speedrun

A notebook for an open-ended run through mechanistic interpretability: a Today page with your to-dos and activity, and a reading map of papers with notes.

## Run it

```bash
npm install   # once
npm start     # then open http://localhost:4747
```

Everything you write is saved as Markdown in `content/` as you type. You can also edit those files directly; reload the page to see changes.

## How it fits together

| Page | What it's for |
| --- | --- |
| **Today** (home) | Day *n* since you started, and a strip of days from the start to 30 days ahead, shaded by activity. Skimming, reading or summarizing a paper counts, as does writing 50+ words of notes in a day; a paper's *Read on* date counts for that day. Below: one to-do list (the top item is "Next on your list"; drag by the handle or Alt+↑/↓ to reorder; type a paper's name to add "Read / Skim / Summarize *paper*", and ticking that off moves the paper's status; changing a paper's status on the map ticks off its to-dos, and a paper read without notes gets a "Summarize" to-do), and the board. |
| **Reading map** | Papers grouped into tracks. A paper fills in with amber as it goes from *to read* → *skimmed* → *read* → *summarized*. Click one to open a side panel with its notes, status and link; ⌘-click opens the full page. Dashed papers are suggestions. |

### Writing notes

- `[[Paper title]]` links to another paper. `[[Target|shown text]]` changes the link text. Type `[[` for suggestions.
- `?? question` highlights an open question; `?? question => answer` marks it answered. Open questions are listed beside the note.
- `$x^2$` and `$$ ... $$` for math (KaTeX).
- `- [ ] step` checkboxes can be ticked in read mode.
- Keys: `⌘K` or `/` search, `E` edit the open note, `Esc` back to reading, `⌘S` save now.

## Publish

The public site is at https://preinhardt.com/mech-interp-speedrun/ (repo: https://github.com/phcode-py/mech-interp-speedrun). To update it, run

```bash
npm run publish-site
```

which commits everything and pushes; GitHub Actions then runs `npm run build` and deploys `dist/` to Pages within a minute or two. The public site is read-only and shows your paper notes and the day strip; to-dos, the board and suggested papers are left out of it. Add `public: false` to a paper's file to keep that paper off the site.

The repository itself is public, so everything in `content/` (including to-dos, the board and the activity log) can be read on GitHub. `content/.trash/` stays local.

## Files

```
content/
  papers/*.md
  todos.json      board.json        settings.json     activity.json     events.json
  .trash/         deleted notes land here; move a file back to restore it
public/           the app (index.html, app.css, app.js)
server.js         local server and save API
build.js          static export
```
