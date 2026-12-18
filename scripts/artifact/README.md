# Artifact build

Rebuilds a project's Design System artifact from this repo, so the two never drift.

```bash
npm run artifact            # demo
node scripts/artifact/build.mjs <project>
```

Output lands in `.artifact/<project>/project/` (gitignored). Publish it to the artifact in patch mode; the page owns `design-system.json`, `fonts/`, `tokens.css`, `api/` and `manifest.json`, so the build leaves those alone.

What comes from where:

- `components/bundle.css`: `globals.css` + `components.css`, verbatim.
- `components/bundle.js`: `demo/components.js`, with each init guarded.
- `components/<Name>/`: each `demo/components/<slug>/index.html` page. Section titles, notes, React snippets and the HTML reference come from the page.
- `tokens.json`: values resolved by headless Chrome from `globals.css`, in both themes.
- `content/<project>/`: what only the artifact has. The README, token usage notes (`tokens.json`), the cover, asset group notes, and per-card settings (`components.json`: group, height, sections to leave out of the preview).

Needs macOS (`sips`) and Google Chrome.
