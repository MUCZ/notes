# Research Notes

Static HTML research notes published via GitHub Pages: <https://mucz.github.io/notes/>

## Publishing workflow

1. Add a standalone HTML file under `posts/` (either `posts/<slug>.html` or `posts/<slug>/index.html`).
   - Files or directories starting with `_` or `.` are ignored (see `posts/_template.html`).
   - Optional `<meta>` tags read by the indexer:
     ```html
     <title>Note Title</title>
     <meta name="description" content="One-sentence summary.">
     <meta name="date" content="2026-12-24">
     <meta name="status" content="checkpoint"> <!-- deep-dive | checkpoint | parked -->
     <meta name="tags" content="agents, routing">
     ```
2. Rebuild the root index:
   ```bash
   python3 scripts/build_index.py
   ```
3. Commit and push to `main`:
   ```bash
   git add -A
   git commit -m "Add note: <slug>"
   git push
   ```
