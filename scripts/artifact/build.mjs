// Builds a project's Design System artifact (the "System" artifact on claude.ai)
// from this repo, so the artifact never drifts from the site.
//
//   node scripts/artifact/build.mjs [project]     (default: demo)
//
// Output: .artifact/<project>/project/, laid out like the artifact's own
// project/ folder. Publish it in patch mode: files the page manages itself
// (design-system.json, fonts, tokens.css, api/, manifest.json) are not built.
//
// Sources:
//   - CSS (globals.css + components.css) and components.js: the repo, verbatim.
//   - Component previews + READMEs: demo/components/*/index.html.
//   - Token values: resolved by headless Chrome from globals.css.
//   - Authored text (README, token usage notes, cover, card groups):
//     scripts/artifact/content/<project>/.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PROJECT = process.argv[2] || "demo";
const CONTENT = path.join(ROOT, "scripts/artifact/content", PROJECT);
const OUT = path.join(ROOT, ".artifact", PROJECT, "project");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PREVIEW_CAP = 256 * 1024;

const read = (p) => fs.readFileSync(p, "utf8");
const write = (rel, text) => {
  const p = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
};
const cards = JSON.parse(read(path.join(CONTENT, "components.json")));

fs.rmSync(OUT, { recursive: true, force: true });

// ── Bundles ──────────────────────────────────────────────────────────────

const globalsCss = read(path.join(ROOT, PROJECT, "globals.css"));
const componentsCss = read(path.join(ROOT, "demo/components.css"));
write(
  "components/bundle.css",
  "/* System: foundation + tokens (globals.css) and every component (components.css). Layered: base, tokens, components. */\n" +
    globalsCss +
    "\n" +
    componentsCss
);

// components.js verbatim, with each init guarded so one failing component
// can't blank the others in a preview frame.
const componentsJs = read(path.join(ROOT, "demo/components.js"));
const initStart = componentsJs.indexOf("\nfunction initComponents() {");
const initEnd = componentsJs.indexOf("\n}\n", initStart) + 3;
if (initStart === -1) throw new Error("components.js: initComponents() not found");
const initBody = componentsJs
  .slice(initStart, initEnd)
  .split("\n")
  .map((line) => {
    const m = line.match(/^( {2})((toast\.mount|[a-zA-Z]+)\(\);)$/);
    return m ? `${m[1]}try { ${m[2]} } catch (e) { console.warn('${m[3]}', e); }` : line;
  })
  .join("\n");
// Previews are written with document.write, so a literal comment opener in
// a regex would start an HTML comment there.
const bundleJs = (
  componentsJs.slice(0, initStart) +
  initBody +
  componentsJs.slice(initEnd)
).replace(/<!--/g, "<\\!--");
write(
  "components/bundle.js",
  '/* @ds-bundle: {"format":4,"namespace":"System","components":[]} */\n' +
    "/* Component behavior: the reference site's demo/components.js. Plain CSS components; no React. */\n" +
    "window.System = window.System || {};\n(function () {\n" +
    bundleJs.trimEnd() +
    "\n\n})();\n"
);

// ── Images (inlined: preview frames can't load the artifact's own URLs) ───

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "artifact-"));
const MIME = { png: "image/png", svg: "image/svg+xml", webp: "image/webp", jpg: "image/jpeg" };
const dataUri = (rel) => {
  let file = path.join(ROOT, rel);
  const ext = path.extname(file).slice(1);
  // Avatars are 1000px+ masters; 160px keeps the Avatar preview under the cap.
  if (ext === "png" && rel.includes("/avatar-")) {
    const small = path.join(TMP, path.basename(file));
    execFileSync("sips", ["-Z", "160", file, "--out", small], { stdio: "ignore" });
    file = small;
  }
  return `data:${MIME[ext]};base64,${fs.readFileSync(file).toString("base64")}`;
};
const inlineImages = (html) =>
  html.replace(
    /(src|href)="\/(assets\/[^"]+\.(?:png|svg|webp|jpg))"/g,
    (_, a, rel) => `${a}="${dataUri(rel)}"`
  );

// ── Component pages → previews + READMEs ─────────────────────────────────

const decode = (s) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
const toMarkdown = (html) =>
  decode(
    html
      .replace(/<code>([\s\S]*?)<\/code>/g, (_, c) => "`" + c + "`")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim()
  );
const dedent = (text) => {
  const lines = text.replace(/^\s*\n|\n\s*$/g, "").split("\n");
  const pad = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
  return lines.map((l) => l.slice(pad)).join("\n");
};
// The element starting at `start`, matched by counting nested same-name tags.
const element = (html, start, tag) => {
  const re = new RegExp(`<${tag}\\b|</${tag}>`, "g");
  re.lastIndex = start;
  let depth = 0;
  for (let m; (m = re.exec(html));) {
    depth += m[0][1] === "/" ? -1 : 1;
    if (depth === 0) return html.slice(start, re.lastIndex);
  }
  throw new Error(`unclosed <${tag}>`);
};

const PREVIEW_BASE = `  body { margin: 0; padding: 24px; background: var(--background-primary); color: var(--ink-primary); font-family: var(--font-sans); line-height: 1.5; -webkit-font-smoothing: antialiased; }
  .ds-blocks { display: grid; gap: 16px; }
  .ds-label { margin: 0 0 8px; font-size: 0.75rem; font-weight: 500; color: var(--ink-secondary); }
  .component-preview { display: flex; align-items: center; align-content: center; justify-content: center; gap: 16px; min-height: 160px; padding: 2.5rem; background: var(--background-secondary); border: var(--border-width) solid var(--fill-tertiary); border-radius: var(--radius-md); }
  .component-preview > * { max-width: 100%; }
  .component-preview > .calendar { max-width: none; }
`;
const FONTS =
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap" />';

const pascal = (slug) => slug.replace(/(^|-)([a-z])/g, (_, __, c) => c.toUpperCase());
const pagesDir = path.join(ROOT, PROJECT, "components");
const built = [];

for (const slug of fs.readdirSync(pagesDir).sort()) {
  const file = path.join(pagesDir, slug, "index.html");
  if (!fs.existsSync(file)) continue;
  const html = read(file);
  const name = pascal(slug);
  const meta = cards[slug] || {};
  const title = toMarkdown(html.match(/<h1>([\s\S]*?)<\/h1>/)[1]);
  const section = decode(html.match(/data-copy-section="([^"]+)"/)?.[1] || title);
  const reactFile = html.match(/data-source="\/(react\/[^"]+\.jsx)"/)?.[1] || `react/${name}.jsx`;
  const lede = toMarkdown(html.match(/<p class="lede">([\s\S]*?)<\/p>/)[1]);
  const headStyles = [...html.split("</head>")[0].matchAll(/<style>([\s\S]*?)<\/style>/g)].map(
    (m) => m[1]
  );

  const sections = [];
  let htmlRef = "";
  for (const m of html.matchAll(/<section class="preview-block"( data-lang="(\w+)")?>/g)) {
    const block = element(html, m.index, "section");
    const heading = toMarkdown(block.match(/<h2 class="subhead">([\s\S]*?)<\/h2>/)[1]);
    if (heading === "Component") {
      if (m[2] === "html")
        htmlRef = decode(
          block.match(/<pre><code>([\s\S]*?)<\/code><\/pre>/)[1].replace(/<[^>]+>/g, "")
        );
      continue;
    }
    const note = block.match(/<p class="section-note">([\s\S]*?)<\/p>/);
    const react = block.match(
      /<script type="text\/plain" class="example__react">([\s\S]*?)<\/script>/
    );
    const at = block.indexOf('<div class="component-preview');
    sections.push({
      heading,
      note: note ? toMarkdown(note[1]) : "",
      react: react ? dedent(react[1]) : "",
      // A dropped section keeps its docs but gets no preview card.
      preview: at === -1 || (meta.drop || []).includes(heading) ? "" : element(block, at, "div")
    });
  }

  const group = meta.group || "Components";
  const height = meta.height || 120 + 150 * sections.filter((s) => s.preview).length;
  const subtitle = lede.replace(/"/g, "&quot;");
  let preview =
    `<!-- @dsCard group="${group}" height=${height} subtitle="${subtitle}" -->\n${FONTS}\n<style>\n${PREVIEW_BASE}` +
    (headStyles.length
      ? `  /* Page-specific demo styles from the reference site */\n${headStyles.join("\n")}\n`
      : "") +
    (meta.css ? `  ${meta.css}\n` : "") +
    `</style>\n<div class="ds-blocks">\n` +
    sections
      .filter((s) => s.preview)
      .map(
        (s) =>
          `  <section>\n    <p class="ds-label">${s.heading}</p>\n    ${s.preview}\n  </section>\n`
      )
      .join("") +
    "</div>\n";
  preview = inlineImages(preview);
  if (Buffer.byteLength(preview) > PREVIEW_CAP)
    throw new Error(`${name}: preview is over the 256KB cap`);
  write(`components/${name}/preview.html`, preview);

  const readme = [
    `# ${title}`,
    lede,
    `Styles: the \`${section}\` section of \`components/bundle.css\`. Markup: plain HTML classes, or the React wrapper \`${reactFile}\`, which emits the same classes.`,
    ...sections.flatMap((s) => [
      `## ${s.heading}`,
      ...(s.note ? [s.note] : []),
      ...(s.react ? ["```jsx\n" + s.react + "\n```"] : [])
    ]),
    ...(htmlRef ? ["## HTML", "```html\n" + htmlRef.trim() + "\n```"] : [])
  ];
  write(`components/${name}/README.md`, readme.join("\n\n") + "\n");
  built.push(name);
}

// ── Authored content ─────────────────────────────────────────────────────

write("README.md", read(path.join(CONTENT, "README.md")));
for (const group of fs.readdirSync(path.join(CONTENT, "assets"))) {
  write(`assets/${group}/README.md`, read(path.join(CONTENT, "assets", group, "README.md")));
}
write(
  "components/Cover/preview.html",
  read(path.join(CONTENT, "cover.html")).replace(/\{\{(avatar-\d)\}\}/g, (_, n) =>
    dataUri(`assets/illustrations/${n}.png`)
  )
);

// ── Tokens: authored usage notes + values resolved from the CSS ──────────

const tokens = JSON.parse(read(path.join(CONTENT, "tokens.json")));
const scalarFamilies = ["spacing", "radius", "border", "fontWeight", "breakpoint", "zIndex"];
const probe = {
  colors: tokens.color.tokens.map((t) => t.name),
  shadows: tokens.shadow.tokens.map((t) => t.name),
  scalars: scalarFamilies.flatMap((f) => tokens[f].tokens.map((t) => t.name)),
  type: tokens.type.groups.flatMap((g) => g.styles.map((s) => s.name))
};
const probeHtml = `<!doctype html><html><head>
<link rel="stylesheet" href="${new URL(`file://${path.join(ROOT, PROJECT, "globals.css")}`).href}">
</head><body><div id="p"></div>
<script>window.WANT = ${JSON.stringify(probe)};</script>
<script src="${new URL(`file://${path.join(ROOT, "scripts/artifact/probe.js")}`).href}"></script>
</body></html>`;
const probeFile = path.join(TMP, "probe.html");
fs.writeFileSync(probeFile, probeHtml);
const dom = execFileSync(
  CHROME,
  [
    "--headless",
    "--disable-gpu",
    "--allow-file-access-from-files",
    "--virtual-time-budget=3000",
    "--dump-dom",
    `file://${probeFile}`
  ],
  { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
);
const resolved = JSON.parse(decode(dom.replace(/^[\s\S]*<body>|<\/body>[\s\S]*$/g, "")));
if (resolved.error) throw new Error(`Token probe failed: ${resolved.error}`);
if (resolved.missing.length)
  throw new Error(`Tokens missing from the CSS: ${resolved.missing.join(", ")}`);
// Aliases ("{primary-foreground}") are authored references; keep them.
for (const t of tokens.color.tokens)
  if (!String(t.value.light).startsWith("{"))
    t.value = { light: resolved.light.colors[t.name], dark: resolved.dark.colors[t.name] };
for (const t of tokens.shadow.tokens)
  t.value = { light: resolved.light.shadows[t.name], dark: resolved.dark.shadows[t.name] };
for (const f of scalarFamilies)
  for (const t of tokens[f].tokens) t.value = resolved.scalars[t.name] || t.value;
for (const g of tokens.type.groups)
  for (const s of g.styles) {
    const [size, lh, weight] = resolved.type[s.name];
    Object.assign(s, {
      fontSize: size || s.fontSize,
      lineHeight: lh || s.lineHeight,
      fontWeight: weight || s.fontWeight
    });
  }
const ref = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
  cwd: ROOT,
  encoding: "utf8"
}).trim();
tokens.meta = { ...tokens.meta, ref: `main@${ref}`, synced: new Date().toISOString().slice(0, 10) };
write("tokens.json", JSON.stringify(tokens, null, 2) + "\n");

// Tokens declared in the CSS but not documented here: list them so they get a usage note.
const declared = new Set([...globalsCss.matchAll(/^\s*--([a-z0-9-]+):/gm)].map((m) => m[1]));
const documented = new Set([...probe.colors, ...probe.shadows, ...probe.scalars]);
const colorish = [...declared].filter(
  (n) =>
    /^(background|ink|fill|primary|red|amber|green|blue|fuchsia|border|focus|surface)/.test(n) &&
    !documented.has(n)
);

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`Built ${built.length} components + tokens into ${path.relative(ROOT, OUT)}/`);
if (colorish.length)
  console.log(
    `Undocumented tokens (add to content/${PROJECT}/tokens.json if public): ${colorish.join(", ")}`
  );
