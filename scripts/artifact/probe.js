// Runs in headless Chrome for build.mjs: resolves every documented token
// against globals.css in both themes and prints the values as JSON.
window.onerror = (m, s, l, c, e) => {
  document.body.textContent = JSON.stringify({ error: String(m) + " " + (e && e.stack) });
};
const want = window.WANT;
const p = document.getElementById("p");
// Chrome reports mixed colors as oklab()/color(srgb …); convert them here
// rather than through a canvas, which rounds translucent colors off.
const lin = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
const parse = (css) => {
  const m = css.match(/^([a-z]+)\(([^)]*)\)$/);
  const [chans, alpha] = m[2].replace(/^srgb /, "").split("/");
  const n = chans
    .trim()
    .split(/[\s,]+/)
    .map((v) => (v === "none" ? 0 : parseFloat(v) / (v.endsWith("%") ? 100 : 1)));
  const a =
    alpha !== undefined
      ? parseFloat(alpha) / (alpha.trim().endsWith("%") ? 100 : 1)
      : n.length > 3
        ? n[3]
        : 1;
  let rgb;
  if (m[1] === "rgb" || m[1] === "rgba") rgb = n.slice(0, 3).map((v) => v / 255);
  else if (m[1] === "color") rgb = n.slice(0, 3);
  else {
    const L = n[0];
    const hue = (n[2] * Math.PI) / 180;
    const [A, B] = m[1] === "oklch" ? [n[1] * Math.cos(hue), n[1] * Math.sin(hue)] : [n[1], n[2]];
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const mm = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    rgb = [
      4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s
    ].map(lin);
  }
  return [...rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255)), a];
};
const h = (n) => n.toString(16).padStart(2, "0");
const hex = (css) => {
  const [r, g, b, a] = parse(css);
  return "#" + h(r) + h(g) + h(b) + (a >= 1 ? "" : h(Math.round(a * 255)));
};
const rgba = (css) => {
  const [r, g, b, a] = parse(css);
  return "rgba(" + r + ", " + g + ", " + b + ", " + Math.round(a * 1000) / 1000 + ")";
};
const shadow = (s) =>
  s === "none"
    ? s
    : s
        .split(/,(?![^(]*\))/)
        .map((part) => {
          const color = part.match(/[a-z-]+\([^)]*\)/)[0];
          let rest = part
            .replace(color, "")
            .trim()
            .split(/\s+/)
            .map((v) => (v === "0px" ? "0" : v));
          if (rest.includes("inset")) rest = ["inset", ...rest.filter((v) => v !== "inset")];
          return rest.join(" ") + " " + rgba(color);
        })
        .join(", ");
const out = { missing: [] };
for (const theme of ["light", "dark"]) {
  document.documentElement.dataset.theme = theme;
  const root = getComputedStyle(document.documentElement);
  const raw = (n) => root.getPropertyValue("--" + n).trim();
  out[theme] = { colors: {}, shadows: {} };
  for (const n of want.colors) {
    if (!raw(n)) out.missing.push(n);
    p.style.color = "var(--" + n + ")";
    out[theme].colors[n] = hex(getComputedStyle(p).color);
  }
  for (const n of want.shadows) {
    p.style.boxShadow = "var(--" + n + ")";
    out[theme].shadows[n] = shadow(getComputedStyle(p).boxShadow);
  }
  if (theme === "light") {
    out.scalars = Object.fromEntries(want.scalars.map((n) => [n, raw(n)]));
    out.type = Object.fromEntries(
      want.type.map((n) => [
        n,
        [raw("font-" + n + "-size"), raw("font-" + n + "-lh"), raw("font-" + n + "-weight")]
      ])
    );
  }
}
document.body.textContent = JSON.stringify(out);
