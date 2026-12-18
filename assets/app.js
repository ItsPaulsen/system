// Docs-site chrome for every project page: nav, sidebar, search, pagination,
// code tabs and copy, palette/type previews from :root, grid overlay. Tokens
// are declared with data-token (the CSS custom-property name, sans "--").
// Component behavior lives in /demo/components.js, which loads first; init()
// starts it once the chrome is in.
/* global toast, wireTablist, initComponents */

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    toast(label);
  } catch {
    toast("Copy failed");
  }
}

/* ── Theme ─────────────────────────────────────────────────────────────── */

function currentTheme() {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function setTheme(theme) {
  // Suppress transitions across the swap, otherwise every element with a
  // color transition (buttons, pagination, cards) animates its background
  // change and reads as a flash.
  const root = document.documentElement;
  root.classList.add("no-transitions");
  root.dataset.theme = theme;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => root.classList.remove("no-transitions"));
  });
  try {
    localStorage.setItem("theme", theme);
  } catch {
    /* storage may be unavailable; theme still applies for this page */
  }
  const btn = document.querySelector(".theme-toggle");
  if (btn) btn.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} theme`);
}

function injectSkipLink() {
  if (document.querySelector(".skip-link")) return;
  const wrap = document.querySelector(".wrap");
  if (!wrap) return;
  if (!wrap.id) wrap.id = "main";
  wrap.setAttribute("tabindex", "-1");
  // .wrap is the skip target and the main landmark. Pages ship it as <main>; only
  // patch role for a legacy <div class="wrap"> (a real <main> needs no role).
  if (wrap.tagName !== "MAIN" && !wrap.hasAttribute("role")) wrap.setAttribute("role", "main");
  const a = document.createElement("a");
  a.className = "skip-link";
  a.href = `#${wrap.id}`;
  a.textContent = "Skip to content";
  document.body.prepend(a);
}

function injectNav() {
  if (document.querySelector(".site-nav")) return;
  // The example is a standalone product mock with its own nav, no docs chrome.
  if (isExamplePath()) return;
  const nav = document.createElement("header");
  nav.className = "site-nav";
  const isRoot = location.pathname === "/" || location.pathname === "/index.html";
  // Root landing: no project to label and nothing to scroll under, so the nav
  // drops its brand and its surface, just the theme toggle floating on the page.
  if (isRoot) nav.classList.add("site-nav--bare");
  // Icons are Tabler (tabler.io, MIT), inlined so the shell stays
  // dependency-free. `menu` is a custom two-line mark that morphs into a close
  // (X) via CSS; the rest are Tabler paths. The hamburger keeps its own
  // stroke-width in CSS (.ham-line) so the shared stroke-width below is free to
  // match Tabler's default of 2.
  const tabler = {
    menu: '<line class="ham-line ham-line--top" x1="4" x2="20" y1="9" y2="9"/><line class="ham-line ham-line--bot" x1="4" x2="20" y1="15" y2="15"/>',
    sun: '<path d="M14.828 14.828a4 4 0 1 0 -5.656 -5.656a4 4 0 0 0 5.656 5.656z"/><path d="M6.343 17.657l-1.414 1.414"/><path d="M6.343 6.343l-1.414 -1.414"/><path d="M17.657 6.343l1.414 -1.414"/><path d="M17.657 17.657l1.414 1.414"/><path d="M4 12l-2 0"/><path d="M12 4l0 -2"/><path d="M20 12l2 0"/><path d="M12 20l0 2"/>',
    moon: '<path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z"/>',
    "arrow-left": '<path d="M5 12l14 0"/><path d="M5 12l6 6"/><path d="M5 12l6 -6"/>',
    "brand-github":
      '<path d="M9 19c-4.3 1.4 -4.3 -2.5 -6 -3m12 5v-3.5c0 -1 .1 -1.4 -.5 -2c2.8 -.3 5.5 -1.4 5.5 -6a4.6 4.6 0 0 0 -1.3 -3.2a4.2 4.2 0 0 0 -.1 -3.2s-1.1 -.3 -3.5 1.3a12.3 12.3 0 0 0 -6.2 0c-2.4 -1.6 -3.5 -1.3 -3.5 -1.3a4.2 4.2 0 0 0 -.1 3.2a4.6 4.6 0 0 0 -1.3 3.2c0 4.6 2.7 5.7 5.5 6c-.6 .6 -.6 1.2 -.5 2v3.5"/>'
  };
  const icon = (name, size = 18, cls = "") =>
    `<svg class="icon${cls ? ` ${cls}` : ""}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${tabler[name]}</svg>`;

  // Detect the project from the URL: /demo/... → "Demo". At the site root the
  // title falls back to "system" so the nav still has a label.
  const projectMatch = location.pathname.match(/^\/([^/]+)\//);
  const projectSlug = projectMatch ? projectMatch[1] : null;
  const projectName = projectSlug ? projectSlug[0].toUpperCase() + projectSlug.slice(1) : "system";
  const projectHref = projectSlug ? `/${projectSlug}/` : "/";

  // The menu button only toggles the per-project sidebar, so show it only where
  // a sidebar exists, not the root landing, not an unknown project.
  const menuBtn = currentProjectPages()
    ? `<button class="site-nav__menu" type="button" aria-label="Toggle menu" aria-expanded="false">${icon("menu", 24)}</button>`
    : "";

  // Single entry point into the composed example, shown on every docs page of a
  // project (not the root landing). Opens in a new tab so the docs stay put and
  // the example needs no back affordance of its own.
  const exampleBtn = currentProjectPages()
    ? `<a class="btn btn--outline" href="${EXAMPLE_HREF}" target="_blank" rel="noopener">Example</a>`
    : "";

  // Typeahead over this project's pages. Only where a sidebar exists; the
  // results list is populated + wired in wireSearch() once the DOM is ready.
  const searchInput = currentProjectPages()
    ? `<div class="site-nav__search-wrap">
          <input class="site-nav__search" type="search" name="site-search" placeholder="Search…" aria-label="Search this project" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="nav-search-results" aria-autocomplete="list" />
          <ul class="site-nav__results" id="nav-search-results" role="listbox" hidden></ul>
        </div>`
    : "";

  nav.innerHTML = `
    <div class="site-nav__inner">
      <div class="site-nav__left">
        ${menuBtn}
        ${isRoot ? "" : `<a class="site-nav__brand" href="${projectHref}"></a>`}
      </div>
      <div class="site-nav__right">
        ${searchInput}
        ${searchInput ? '<span class="site-nav__divider" aria-hidden="true"></span>' : ""}
        ${exampleBtn}
        ${exampleBtn ? '<span class="site-nav__divider" aria-hidden="true"></span>' : ""}
        <a class="site-nav__source" href="https://github.com/ItsPaulsen/system" target="_blank" rel="noopener" aria-label="View source on GitHub">${icon("brand-github", 18)}</a>
        <button class="theme-toggle" type="button" aria-label="Switch theme">
          ${icon("sun", 18, "icon-sun")}${icon("moon", 18, "icon-moon")}
        </button>
      </div>
    </div>`;
  document.body.prepend(nav);
  // Set the brand label as text (not interpolated into innerHTML) since it's
  // derived from the URL path.
  const brand = nav.querySelector(".site-nav__brand");
  if (brand) brand.textContent = projectName;
  setTheme(currentTheme());
}

// Per-project sidebar nav, keyed by the URL's first path segment (/demo/… →
// "demo"). Each entry is one page; the current one is highlighted, and one
// topic per page reads cleaner than one giant scrolling doc. Add a project by
// dropping a new key here, the sidebar, back link, and pagination all follow.
const PROJECT_PAGES = {
  demo: [
    {
      group: "Foundation",
      links: [
        { label: "Introduction", href: "/demo/" },
        { label: "Colors", href: "/demo/colors/" },
        { label: "Theming", href: "/demo/theming/" },
        { label: "Typography", href: "/demo/typography/" },
        { label: "Layout", href: "/demo/layout/" },
        { label: "Radii", href: "/demo/radii/" },
        { label: "Shadows", href: "/demo/shadows/" },
        { label: "Motion", href: "/demo/motion/" }
      ]
    },
    {
      group: "Components",
      links: [
        { label: "Accordion", href: "/demo/components/accordion/" },
        { label: "Alert", href: "/demo/components/alert/" },
        { label: "Avatar", href: "/demo/components/avatar/" },
        { label: "Badge", href: "/demo/components/badge/" },
        { label: "Breadcrumb", href: "/demo/components/breadcrumb/" },
        { label: "Button", href: "/demo/components/button/" },
        { label: "Calendar", href: "/demo/components/calendar/" },
        { label: "Card", href: "/demo/components/card/" },
        { label: "Carousel", href: "/demo/components/carousel/" },
        { label: "Checkbox", href: "/demo/components/checkbox/" },
        { label: "Combobox", href: "/demo/components/combobox/" },
        { label: "Date Picker", href: "/demo/components/date-picker/" },
        { label: "Date Range", href: "/demo/components/date-range/" },
        { label: "Dialog", href: "/demo/components/dialog/" },
        { label: "Dropdown Menu", href: "/demo/components/dropdown/" },
        { label: "Empty", href: "/demo/components/empty/" },
        { label: "Error Summary", href: "/demo/components/error-summary/" },
        { label: "File Upload", href: "/demo/components/file-upload/" },
        { label: "Filter Chips", href: "/demo/components/chip/" },
        { label: "Input", href: "/demo/components/input/" },
        { label: "Input Group", href: "/demo/components/input-group/" },
        { label: "Item", href: "/demo/components/item/" },
        { label: "Link", href: "/demo/components/link/" },
        { label: "Native Select", href: "/demo/components/native-select/" },
        { label: "Navigation Menu", href: "/demo/components/navigation-menu/" },
        { label: "Number Field", href: "/demo/components/number-field/" },
        { label: "Pagination", href: "/demo/components/pagination/" },
        { label: "Popover", href: "/demo/components/popover/" },
        { label: "Progress", href: "/demo/components/progress/" },
        { label: "Radio Group", href: "/demo/components/radio/" },
        { label: "Scroll Area", href: "/demo/components/scroll-area/" },
        { label: "Select", href: "/demo/components/select/" },
        { label: "Separator", href: "/demo/components/separator/" },
        { label: "Sheet", href: "/demo/components/sheet/" },
        { label: "Skeleton", href: "/demo/components/skeleton/" },
        { label: "Slider", href: "/demo/components/slider/" },
        { label: "Spinner", href: "/demo/components/spinner/" },
        { label: "Switch", href: "/demo/components/switch/" },
        { label: "Table", href: "/demo/components/table/" },
        { label: "Tabs", href: "/demo/components/tabs/" },
        { label: "Textarea", href: "/demo/components/textarea/" },
        { label: "Toast", href: "/demo/components/toast/" },
        { label: "Toggle Group", href: "/demo/components/toggle-group/" },
        { label: "Tooltip", href: "/demo/components/tooltip/" }
      ]
    }
  ]
};

// The page groups for the project in the current URL, or null at the site root
// / on any path without a matching project entry.
function currentProjectPages() {
  const slug = (location.pathname.match(/^\/([^/]+)\//) || [])[1];
  return (slug && PROJECT_PAGES[slug]) || null;
}

// The composed "components in a real UI" example, one mini-product (Home →
// Blog → Article → Settings) that navigates itself. It's reached from the
// Example button in the docs nav and opens in its own tab. These screens bring
// their own chrome, so the docs nav + sidebar opt out on this path (below).
const EXAMPLE_HREF = "/demo/example/";
function isExamplePath() {
  return location.pathname.startsWith(EXAMPLE_HREF);
}

// Tabler arrow-left at 16px with stroke 2, the usual pagination weight.
const ARROW_LEFT_ICON =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l14 0"/><path d="M5 12l6 6"/><path d="M5 12l6 -6"/></svg>';

function isCurrentPage(href) {
  const here = location.pathname.replace(/\/index\.html$/, "/");
  const there = href.replace(/\/index\.html$/, "/");
  return here === there;
}

// Build the sidebar for the current project. Wrap the content in a shell so the
// sidebar can sit beside it as a sticky left column.
function injectSidebar() {
  // No project pages (site root, or an unknown project) → leave it chrome-free.
  // The example path matches a project but is a standalone mock, no sidebar.
  if (isExamplePath()) return;
  const pages = currentProjectPages();
  if (!pages) return;
  if (document.querySelector(".sidebar")) return;
  const wrap = document.querySelector(".wrap");
  let region;
  if (wrap && !wrap.closest(".content-region")) {
    const shell = document.createElement("div");
    shell.className = "shell";
    region = document.createElement("div");
    region.className = "content-region";
    wrap.parentNode.insertBefore(shell, wrap);
    region.appendChild(wrap);
    shell.appendChild(region);
  }

  const aside = document.createElement("aside");
  aside.className = "sidebar";
  // Focus holder: opening the drawer moves focus here (not the first link, which
  // would show a stray focus ring) so keyboard/Esc work with nothing highlighted.
  aside.tabIndex = -1;
  // Inner spans give us a pill hover: the anchor stays full width
  // for a wide click target, but the visual bg wraps only the label.
  const backLink = `<a class="sidebar__back" href="/"><span>${ARROW_LEFT_ICON}All projects</span></a>`;
  aside.innerHTML =
    backLink +
    pages
      .map(
        (g) => `
      <div class="sidebar__group">
        <p class="sidebar__group-title">${g.group}</p>
        ${g.links
          .map(
            (l) =>
              `<a class="sidebar__link${isCurrentPage(l.href) ? " is-active" : ""}" href="${l.href}"><span>${l.label}${l.new ? '<i class="sidebar__new" aria-hidden="true"></i>' : ""}</span></a>`
          )
          .join("")}
      </div>`
      )
      .join("");

  const backdrop = document.createElement("div");
  backdrop.className = "sidebar-backdrop";

  const shell = region ? region.closest(".shell") : null;
  if (shell) shell.insertBefore(aside, region);
  else document.body.append(aside);
  document.body.append(backdrop);
  wireSidebar(aside, backdrop);
  persistSidebarScroll(aside);
}

// Keep the sidebar where you left it across page loads (a persistent
// sidebar). Each page is a fresh document, so cross-document view transitions
// otherwise render the new sidebar at the top and scroll the active item out of
// view. sessionStorage keeps the offset per tab, keyed by project so separate
// sidebars don't clobber each other. Restore runs synchronously here, app.js is
// deferred and the sidebar was just appended, so it applies before first paint,
// no flash. Save on pagehide, which also covers the bfcache case.
function persistSidebarScroll(aside) {
  const key = `sidebar-scroll:${location.pathname.split("/")[1] || ""}`;
  try {
    const saved = sessionStorage.getItem(key);
    if (saved !== null) aside.scrollTop = +saved;
  } catch {
    /* storage may be unavailable; sidebar just starts at the top */
  }
  window.addEventListener("pagehide", () => {
    try {
      sessionStorage.setItem(key, aside.scrollTop);
    } catch {
      /* storage may be unavailable; scroll simply won't persist */
    }
  });
}

function wireSidebar(aside, backdrop) {
  const menuBtn = document.querySelector(".site-nav__menu");
  const region = document.querySelector(".content-region");
  // Enable animation transiently for the duration of an actual open/close.
  // If .is-anim persisted, a later resize across the mobile breakpoint would
  // animate the drawer's default → hidden state and cause a fade on resize.
  let animTimer;
  const animate = () => {
    aside.classList.add("is-anim");
    clearTimeout(animTimer);
    animTimer = setTimeout(() => aside.classList.remove("is-anim"), 250);
  };
  const isOpen = () => aside.classList.contains("is-open");

  const onKeydown = (e) => {
    if (e.key === "Escape") close(true);
  };

  const open = () => {
    animate();
    aside.classList.add("is-open");
    backdrop.classList.add("is-open");
    if (menuBtn) menuBtn.setAttribute("aria-expanded", "true");
    // Modal-style: the rest of the page is inert (not focusable/clickable)
    // while the drawer is open, and focus moves into it. No scroll-lock,
    // the page keeps its single, always-hidden scrollbar.
    if (region) region.inert = true;
    document.addEventListener("keydown", onKeydown);
    aside.focus({ preventScroll: true });
  };

  // restoreFocus: return focus to the menu button on a user-driven close, but
  // not when a resize to desktop auto-closes (the button is hidden there).
  const close = (restoreFocus) => {
    if (!isOpen()) return;
    animate();
    aside.classList.remove("is-open");
    backdrop.classList.remove("is-open");
    if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
    if (region) region.inert = false;
    document.removeEventListener("keydown", onKeydown);
    if (restoreFocus && menuBtn) menuBtn.focus();
  };

  if (menuBtn) {
    menuBtn.addEventListener("click", () => (isOpen() ? close(true) : open()));
  }
  backdrop.addEventListener("click", () => close(true));
  aside.addEventListener("click", (e) => {
    // A link click navigates away; close without stealing focus back.
    if (e.target.closest(".sidebar__link")) close(false);
  });
  // Crossing to desktop turns the drawer into a static column, force it closed
  // so `inert` can't strand the (now visible) main content.
  window.matchMedia("(min-width: 1024px)").addEventListener("change", (e) => {
    if (e.matches) close(false);
  });
}

/* ── Token hydration ───────────────────────────────────────────────────── */

// Colors page: family definitions rendered into palette tables at init.
// Keeping this as data (not HTML) means adding/removing a token is one line.
// States: 3-column families expand to base + `-hover` + `-active` per row;
// single-column families (Fill) render one swatch per base token.
const PALETTE_FAMILIES = [
  {
    title: "Neutral",
    note: "Borders, dividers, and quiet surfaces.",
    tokens: [
      "neutral-gray-1",
      "neutral-gray-2",
      "neutral-gray-3",
      "neutral-gray-4",
      "neutral-white",
      "neutral-black"
    ]
  },
  {
    title: "Background",
    note: "Page and card surfaces.",
    tokens: ["background-primary", "background-secondary"]
  },
  {
    title: "Ink",
    note: "Text and icon tones.",
    tokens: ["ink-primary", "ink-secondary", "ink-tertiary"]
  },
  {
    title: "Primary",
    note: "Solid for filled controls, soft for tinted surfaces, foreground for text sitting on the soft surface (matters most in dark theme).",
    tokens: ["primary", "primary-foreground", "primary-soft"]
  },
  {
    title: "Tints",
    note: "Solid + soft alpha. The solid doubles as text on its own soft background.",
    tokens: [
      "red",
      "red-soft",
      "amber",
      "amber-soft",
      "green",
      "green-soft",
      "blue",
      "blue-soft",
      "fuchsia",
      "fuchsia-soft"
    ]
  },
  {
    title: "Focus",
    note: "A lighter, softer tone derived from the primary, so it retints with the brand.",
    tokens: ["focus"]
  },
  { title: "Overlay", note: "Modal and drawer backdrops.", tokens: ["overlay"] },
  {
    title: "Fill",
    note: "Alpha tints for hovers, presses, selected rows, and dividers.",
    tokens: ["fill-primary", "fill-secondary", "fill-tertiary", "fill-quaternary"]
  }
];

const PALETTE_STATES = ["default", "hover", "active"];

function renderPaletteFamily(family) {
  const headerCells = PALETTE_STATES.map(
    (s) => `<th class="palette-table__state">${s[0].toUpperCase() + s.slice(1)}</th>`
  ).join("");
  const rows = family.tokens
    .map((base) => {
      const cells = PALETTE_STATES.map((s) => {
        const token = s === "default" ? base : `${base}-${s}`;
        return `<td class="palette-table__state"><button type="button" class="palette-swatch" data-token="${token}" aria-label="Copy ${token}"></button></td>`;
      }).join("");
      return `<tr><th scope="row"><code>${base}</code></th>${cells}</tr>`;
    })
    .join("");
  const note = family.note ? `<p class="section-note">${family.note}</p>` : "";
  return `
    <section class="preview-block">
      <h3 class="subhead">${family.title}</h3>
      ${note}
      <article class="palette-table">
        <div class="palette-table__scroll">
          <table>
            <thead>
              <tr><th class="palette-table__token">Token</th>${headerCells}</tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </article>
    </section>
  `;
}

function renderPalette() {
  const host = document.querySelector("[data-palette-host]");
  if (!host) return;
  host.innerHTML = PALETTE_FAMILIES.map(renderPaletteFamily).join("");
}

// A hidden probe lets the browser resolve any token, color-mix, relative
// rgb(from …), var() chains, down to a concrete sRGB value we can serialise.
// So swatches copy a clean, paste-ready hex (#6C2BF5) instead of the authored
// expression, always in sync with the tokens because it's read live, never
// stored. See-through tokens copy as 8-digit hex (#404040B3).
//
// A hidden probe resolves the token (color-mix, relative rgb(from …), var()
// chains) to a computed color, which we then rasterise on a 1×1 canvas to get
// concrete 8-bit sRGB channels. The canvas step matters: browsers serialise a
// resolved color-mix as oklab()/color(srgb …), not rgb(), so string-parsing
// alone would miss every mixed hover/active token, rasterising normalises them
// all to bytes.
let colorProbe, colorCtx;
function tokenToHex(token) {
  if (!colorProbe) {
    colorProbe = document.createElement("span");
    colorProbe.style.cssText = "position:absolute;width:0;height:0;visibility:hidden";
    document.body.appendChild(colorProbe);
    colorCtx = document.createElement("canvas").getContext("2d");
  }
  colorProbe.style.color = "";
  colorProbe.style.color = `var(--${token})`;
  const resolved = getComputedStyle(colorProbe).color;
  if (!resolved) return null;

  // Split the resolved color into an opaque form + its alpha. We only ever
  // rasterise the OPAQUE form: an opaque pixel round-trips through canvas
  // exactly, whereas a transparent one is stored premultiplied and drifts ±1.
  // The alpha comes straight from the string, so both stay exact.
  let alpha = 1;
  let opaque = resolved;
  const modern = resolved.match(/\/\s*([\d.]+%?)\s*\)$/); // "oklab(… / 0.7)" etc.
  const legacy = resolved.match(/^rgba?\(([^)]+)\)$/); // "rgba(40, 40, 40, 0.7)"
  if (modern) {
    alpha = modern[1].endsWith("%") ? parseFloat(modern[1]) / 100 : parseFloat(modern[1]);
    opaque = resolved.replace(/\/\s*[\d.]+%?\s*\)$/, ")");
  } else if (legacy) {
    const n = legacy[1].split(",").map((s) => s.trim());
    if (n.length === 4) {
      alpha = parseFloat(n[3]);
      opaque = `rgb(${n[0]}, ${n[1]}, ${n[2]})`;
    }
  }

  colorCtx.clearRect(0, 0, 1, 1);
  colorCtx.fillStyle = opaque;
  colorCtx.fillRect(0, 0, 1, 1);
  const [r, g, b] = colorCtx.getImageData(0, 0, 1, 1).data; // exact, pixel is opaque
  const h = (n) => n.toString(16).padStart(2, "0");
  let hex = `#${h(r)}${h(g)}${h(b)}`;
  if (alpha < 1) hex += h(Math.round(alpha * 255)); // 8-digit only when transparent
  return hex.toUpperCase();
}

// Fill each swatch's color from its :root token; copy target is the resolved
// hex (falls back to the raw value if a browser won't serialise it as rgb).
function hydratePalette() {
  const rootStyle = getComputedStyle(document.documentElement);
  document.querySelectorAll(".palette-swatch").forEach((el) => {
    const { token } = el.dataset;
    if (!token) return;
    const value = rootStyle.getPropertyValue(`--${token}`).trim();
    if (!value) return;
    el.style.setProperty("--c", value);
    el.dataset.copy = tokenToHex(token) || value;
  });
}

// Append a two-part arrow to each .link-list anchor. On hover the horizontal
// line fades in and the chevron slides right, so the arrow "grows" out of the
// text. Injected here so the intro HTML stays lean.
const LINK_ARROW_SVG =
  '<svg class="link-arrow" viewBox="0 0 12 12" fill="none" aria-hidden="true">' +
  '<path class="link-arrow__line" d="M1.5 6h8" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<g class="link-arrow__chevron"><path d="M3.5 2l4 4-4 4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></g>' +
  "</svg>";

// Landing-page link lists rendered from PROJECT_PAGES (the same source as the
// sidebar) so they can't drift out of sync. A <ul data-project-group="…">
// is filled with that group's links, minus the current page (skips the intro's
// own self-link). Run before hydrateLinkListArrows so the arrows land on these.
function hydrateProjectLinks() {
  const pages = currentProjectPages();
  if (!pages) return;
  document.querySelectorAll("[data-project-group]").forEach((ul) => {
    const group = pages.find((g) => g.group === ul.dataset.projectGroup);
    if (!group) return;
    ul.innerHTML = group.links
      .filter((l) => !isCurrentPage(l.href))
      .map((l) => `<li><a href="${l.href}">${l.label}</a></li>`)
      .join("");
  });
}

function hydrateLinkListArrows() {
  document.querySelectorAll(".link-list a").forEach((a) => {
    if (a.querySelector(".link-arrow")) return;
    a.insertAdjacentHTML("beforeend", LINK_ARROW_SVG);
  });
}

// Generic: fill a copyable preview element from its :root token, then optionally style a preview.
function hydratePreview(selector, valueSelector, apply) {
  const rootStyle = getComputedStyle(document.documentElement);
  document.querySelectorAll(selector).forEach((el) => {
    const { token } = el.dataset;
    if (!token) return;
    const value = rootStyle.getPropertyValue(`--${token}`).trim();
    if (!value) return;
    const valueEl = el.querySelector(valueSelector);
    if (valueEl) valueEl.textContent = value;
    el.dataset.copy = value;
    if (apply) apply(el, value);
  });
}

function setSpec(row, name, text) {
  const el = row.querySelector(`[data-spec="${name}"]`);
  if (el) el.textContent = text;
}

// Read each type role's metrics. Size comes from computed style (px); line-height
// from the raw token so unitless multipliers show as "1.5" not "24px".
function hydrateType() {
  const rootStyle = getComputedStyle(document.documentElement);
  document.querySelectorAll(".type-row").forEach((row) => {
    const sample = row.querySelector(".type-row__sample");
    if (!sample) return;
    const cs = getComputedStyle(sample);
    const sizePx = Math.round(parseFloat(cs.fontSize));
    const { token } = row.dataset;
    const lhRaw = token ? rootStyle.getPropertyValue(`--${token}-lh`).trim() : "";
    // Computed line-height is "normal" (parseFloat → NaN) when no token drives
    // it; print "normal" rather than "NaN".
    const lhComputed = parseFloat(cs.lineHeight);
    const lh = lhRaw || (Number.isNaN(lhComputed) ? "normal" : Math.round(lhComputed));
    // CSS-shorthand-style: size / line-height / weight.
    setSpec(row, "size", `${sizePx}/${lh}/${cs.fontWeight}`);
    setSpec(row, "lh", "");
    setSpec(row, "weight", "");
  });
}

// Rebuild the grid overlay's columns to match --grid-columns at the current breakpoint,
// and label the outer margin bands with the current --grid-margin.
function buildGridOverlay() {
  const cols = document.querySelector("[data-grid-cols]");
  if (!cols) return;
  const rootStyle = getComputedStyle(document.documentElement);

  const count = parseInt(rootStyle.getPropertyValue("--grid-columns"), 10);
  if (count && cols.children.length !== count) {
    cols.replaceChildren();
    for (let i = 0; i < count; i += 1) {
      const col = document.createElement("span");
      col.className = "grid-overlay__col";
      cols.appendChild(col);
    }
  }

  const margin = rootStyle.getPropertyValue("--grid-margin").trim();
  document.querySelectorAll("[data-grid-margin-label]").forEach((el) => {
    el.textContent = margin;
  });
}

// Show/hide the grid overlay and keep any [data-grid-toggle] control in sync.
// Pass a boolean to set explicitly, or omit to flip the current state.
function setGridOverlay(show) {
  const overlay = document.querySelector("[data-grid-overlay]");
  if (!overlay) return;
  const next = typeof show === "boolean" ? show : overlay.hidden;
  overlay.hidden = !next;
  overlay.setAttribute("aria-hidden", String(!next));
  document.querySelectorAll("[data-grid-toggle]").forEach((btn) => {
    btn.setAttribute("aria-checked", String(next));
  });
}

// Footer link columns are a responsive pattern, rendered by breakpoint:
//   • mobile  → native <details> accordions (a shared name = one open at a time,
//     first open), so the toggle, chevron, and open/close animation are all the
//     browser's own.
//   • desktop → a static heading + list, with no <summary> at all. A primary
//     <summary> is always a focusable control and can't legally be made inert (a
//     tabindex on it trips the "interactive element in a summary" audit), so at
//     md the columns become plain, non-interactive markup instead.
//
// The label/link data is read once from the injected markup, then the nav is
// re-rendered on each breakpoint cross. Only reconcile when the breakpoint
// actually crosses: mobile browsers fire `resize` on every scroll (the toolbar
// shows/hides), and re-rendering each time would slam the user's open column
// shut and re-open the first one.
let footerWide;
let footerData;
function syncFooterColumns() {
  const nav = document.querySelector(".ex-footer__nav");
  if (!nav) return;
  const wide = window.matchMedia("(min-width: 768px)").matches;
  if (footerData && wide === footerWide) return;
  footerWide = wide;
  if (!footerData) {
    footerData = [...nav.querySelectorAll(".ex-footer__col")].map((col) => ({
      label: col.querySelector(".ex-footer__col-head").textContent.trim(),
      links: [...col.querySelectorAll(".ex-footer__col-list a")].map((a) => ({
        text: a.textContent.trim(),
        href: a.getAttribute("href")
      }))
    }));
  }
  nav.innerHTML = footerData
    .map((col, i) => {
      const items = col.links.map((l) => `<li><a href="${l.href}">${l.text}</a></li>`).join("");
      if (wide) {
        return `<div class="ex-footer__col"><div class="ex-footer__col-head">${col.label}</div><ul class="ex-footer__col-list">${items}</ul></div>`;
      }
      return `<details class="ex-footer__col" name="ex-footer-nav"${i === 0 ? " open" : ""}><summary class="ex-footer__col-head">${col.label}</summary><ul class="ex-footer__col-list">${items}</ul></details>`;
    })
    .join("");
}

function refreshResponsive() {
  hydrateType();
  // Layout-page grid tokens (--grid-columns etc.) change with viewport, so re-hydrate.
  hydratePreviews();
  buildGridOverlay();
  syncFooterColumns();
}

/* ── Init ──────────────────────────────────────────────────────────────── */

// Token-driven demos, space bars, radius/shadow chips. Grouped so a theme
// switch or viewport change can re-run them (shadow values are theme-dependent).
function hydratePreviews() {
  hydratePreview(".token-list__row", ".token-list__value", (el, value) => {
    const bar = el.querySelector("[data-space-bar]");
    if (bar) bar.style.width = value;
    delete el.dataset.copy;
  });
  hydratePreview(".preview-card", ".preview-card__value", (el, value) => {
    const shadow = el.querySelector("[data-shadow-demo]");
    // Append --surface-rim so the chip matches a real elevated surface, a
    // no-op in light, the top-edge highlight in dark.
    if (shadow) shadow.style.boxShadow = `${value}, var(--surface-rim)`;
    const radius = el.querySelector("[data-radius-demo]");
    if (radius) radius.style.borderRadius = value;
    delete el.dataset.copy;
  });
}

// Grid breakpoint tabs, swap the values shown without needing a viewport
// resize. Values mirror the media queries in demo/tokens.css.
const GRID_BREAKPOINTS = {
  mobile: {
    name: "Base",
    threshold: "< 768px",
    "grid-columns": "4",
    "grid-gutter": "16px",
    "grid-margin": "16px",
    "container-max": "1280px"
  },
  tablet: {
    name: "<code>breakpoint-md</code>",
    threshold: "≥ 768px",
    "grid-columns": "12",
    "grid-gutter": "20px",
    "grid-margin": "24px",
    "container-max": "1280px"
  },
  desktop: {
    name: "<code>breakpoint-lg</code>",
    threshold: "≥ 1024px",
    "grid-columns": "12",
    "grid-gutter": "20px",
    "grid-margin": "32px",
    "container-max": "1280px"
  }
};

function initGridTabs() {
  const tabList = document.querySelector("[data-grid-tabs]");
  const panel = document.querySelector("[data-grid-panel]");
  if (!tabList || !panel) return;
  const tabs = [...tabList.querySelectorAll(".docs-tabs__tab")];
  // Every tab drives the single breakpoint panel; wire the tab/panel pairing.
  const panelId = panel.id || (panel.id = "grid-tab-panel");
  panel.setAttribute("role", "tabpanel");
  tabs.forEach((t, i) => {
    if (!t.id) t.id = `${panelId}-tab-${i}`;
    t.setAttribute("aria-controls", panelId);
  });
  const setActive = (tab) => {
    const values = GRID_BREAKPOINTS[tab.dataset.tab];
    if (!values) return;
    panel.setAttribute("aria-labelledby", tab.id);
    panel.querySelectorAll("[data-grid-key]").forEach((el) => {
      const v = values[el.dataset.gridKey] || "";
      if (el.dataset.gridKey === "name") el.innerHTML = v;
      else el.textContent = v;
    });
  };
  const activate = wireTablist(tabs, setActive);
  // Default to the first tab so entering the page always starts here.
  const first = tabs.find((t) => t.getAttribute("aria-selected") === "true") || tabs[0];
  if (first) activate(first, false);
}

// Tabler arrow-right at 16px, stroke 2, matches ARROW_LEFT_ICON.
const ARROW_RIGHT_16 =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l14 0"/><path d="M13 18l6 -6"/><path d="M13 6l6 6"/></svg>';

// Inject a prev/next pair at the bottom of each doc page.
function injectPagination() {
  const wrap = document.querySelector(".wrap");
  if (!wrap || document.querySelector(".pager")) return;
  const pages = currentProjectPages();
  if (!pages) return;
  const flat = pages.flatMap((g) => g.links);
  const idx = flat.findIndex((l) => isCurrentPage(l.href));
  if (idx < 0) return;
  const prev = idx > 0 ? flat[idx - 1] : null;
  const next = idx < flat.length - 1 ? flat[idx + 1] : null;
  if (!prev && !next) return;
  const nav = document.createElement("nav");
  nav.className = "pager";
  nav.setAttribute("aria-label", "Docs pagination");
  const parts = [];
  if (prev) {
    parts.push(
      `<a class="pager__link pager__link--prev" href="${prev.href}">${ARROW_LEFT_ICON}<span>${prev.label}</span></a>`
    );
  }
  if (next) {
    parts.push(
      `<a class="pager__link pager__link--next" href="${next.href}"><span>${next.label}</span>${ARROW_RIGHT_16}</a>`
    );
  }
  nav.innerHTML = parts.join("");
  wrap.appendChild(nav);
}

const COPY_ICON =
  '<svg class="code-copy__copy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7m0 2.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667z"/><path d="M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1"/></svg>';
const CHECK_ICON =
  '<svg class="code-copy__check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5l10 -10"/></svg>';

// Code blocks longer than this many lines start collapsed behind a "View Code"
// fade; anything 4 lines or shorter is shown in full with no toggle.
const CODE_COLLAPSE_MIN_LINES = 4;

// Strip the shared leading indentation from a slice so it reads as standalone
// source, then trim surrounding blank lines.
function dedent(text) {
  const lines = text.split("\n");
  const indents = lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length);
  const min = indents.length ? Math.min(...indents) : 0;
  return lines
    .map((l) => l.slice(min))
    .join("\n")
    .replace(/^\n+|\n+$/g, "");
}

const FORCED_COLORS_SECTION = "Forced colors (Windows High Contrast)";

// Sections in components.css are separated by "── Name ──" banner comments.
function isCssBanner(line) {
  return line.includes("── ") && line.includes(" ─");
}

// The classes a selector actually styles: its subject (the last compound), not
// its ancestors, so ".popover .calendar" styles .calendar and not .popover.
function subjectClasses(sel) {
  const subject =
    sel
      .replace(/\([^)]*\)/g, "")
      .split(/[\s>+~]+/)
      .filter(Boolean)
      .pop() || "";
  return [...subject.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]);
}

// Every class a chunk of CSS styles, so we can tell whose rules are whose.
function styledClasses(css) {
  const out = new Set();
  for (const line of css.split("\n")) {
    if (/^\s*[a-z-]+\s*:/i.test(line) || !line.includes(".")) continue; // declaration
    for (const sel of line.replace(/\{$/, "").split(",")) {
      subjectClasses(sel).forEach((c) => out.add(c));
    }
  }
  return out;
}

// The rules inside the forced-colors @media, as { comment, sels, decls } with the
// comment that sits above each one. The block is prettier-formatted, so a rule's
// selectors run until the line ending in "{" and its body until the closing brace
// one level in.
function forcedColorsRules(text) {
  const lines = rawSection(text, FORCED_COLORS_SECTION).split("\n");
  const open = lines.findIndex((l) => l.includes("@media (forced-colors: active)"));
  if (open === -1) return [];
  const rules = [];
  let comment = [];
  let sels = [];
  let decls = null;
  let inComment = false;
  for (let i = open + 1; i < lines.length; i++) {
    const line = lines[i];
    if (decls) {
      if (/^\s{4}\}\s*$/.test(line)) {
        rules.push({ comment, sels, decls });
        comment = [];
        sels = [];
        decls = null;
      } else decls.push(line.trim());
    } else if (inComment) {
      comment.push(line);
      if (line.includes("*/")) inComment = false;
    } else if (/^\s*\/\*/.test(line)) {
      comment = [line];
      inComment = !line.includes("*/");
    } else if (!line.trim()) {
      comment = [];
    } else if (/^\s{2}\}\s*$/.test(line)) {
      break; // end of the @media block
    } else {
      sels.push(
        ...line
          .replace(/\s*\{$/, "")
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean)
      );
      if (line.trimEnd().endsWith("{")) decls = [];
    }
  }
  return rules;
}

// Re-emit one rule at two-space indent.
function formatRule(rule) {
  const out = [];
  if (rule.comment.length) {
    dedent(rule.comment.join("\n"))
      .split("\n")
      .forEach((c) => out.push("  " + c));
  }
  rule.sels.forEach((sel, i) => out.push("  " + sel + (i === rule.sels.length - 1 ? " {" : ",")));
  rule.decls.forEach((d) => out.push(d ? "    " + d : ""));
  out.push("  }");
  return out;
}

// The forced-colors work lives in one trailing block (it has to: those rules beat
// a component's own by source order, not specificity), so a copied section would
// otherwise hand over a component with no high-contrast support. Rebuild just this
// component's slice of it, narrowing the grouped selectors to the ones it styles.
function forcedColorsFor(text, sectionCss) {
  const own = styledClasses(sectionCss);
  const kept = [];
  for (const rule of forcedColorsRules(text)) {
    const mine = rule.sels.filter((sel) => subjectClasses(sel).some((c) => own.has(c)));
    if (!mine.length) continue;
    // Keep the comment only for a whole rule; on a narrowed one it would mislead.
    const comment = mine.length === rule.sels.length ? rule.comment : [];
    kept.push({ comment, sels: mine, decls: rule.decls });
  }
  if (!kept.length) return "";
  return [
    "/* Forced colors (Windows High Contrast): this component's overrides. Keep them",
    "   after the rules above, since they win on source order, not specificity. */",
    "@media (forced-colors: active) {",
    ...kept.flatMap((rule, i) => (i ? ["", ...formatRule(rule)] : formatRule(rule))),
    "}"
  ].join("\n");
}

// The run between a "── Name ──" banner in components.css and the next banner.
function rawSection(text, name) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => isCssBanner(l) && l.includes(`── ${name} ─`));
  if (start === -1) return "";
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (isCssBanner(lines[i])) {
      end = i;
      break;
    }
  }
  return lines.slice(start + 1, end).join("\n");
}

// A component's CSS is its own section plus its forced-colors overrides, so what
// you copy is the whole component and not just its normal-mode rules. A page that
// documents two components (Progress + Steps) names both, comma-separated, and
// hands over each in turn.
function extractSection(text, names) {
  return names
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean)
    .map((name) => {
      const body = rawSection(text, name);
      if (!body) return "";
      if (name === FORCED_COLORS_SECTION) return dedent(body);
      const forced = forcedColorsFor(text, body);
      return dedent(body) + (forced ? "\n\n" + forced : "");
    })
    .filter(Boolean)
    .join("\n\n");
}

// A component's behaviour is a top-level declaration in components.js: an init
// function or a `const` binding holding an IIFE (the toast helper). Both run to
// the first line that closes in column 0 ("}" for a function, "})();" for the
// IIFE); everything in between is indented, so nothing closes early.
function extractFunction(text, name) {
  const lines = text.split("\n");
  const start = lines.findIndex(
    (l) => l.startsWith(`function ${name}(`) || l.startsWith(`const ${name} = `)
  );
  if (start === -1) return "";
  let end = start;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^[})]/.test(lines[i])) {
      end = i;
      break;
    }
  }
  return dedent(lines.slice(start, end + 1).join("\n"));
}

// Minimal syntax highlighter for the auto-extracted slices. Walks the source
// with sticky regexes and wraps matches in the same tok-* spans the hand-written
// Markup blocks use. Input is our own source, and every matched slice is escaped
// before it becomes markup, so innerHTML is safe here.
const HL_ESCAPE = (s) =>
  s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

const HL_RULES = {
  js: [
    ["tok-com", /\/\/[^\n]*|\/\*[\s\S]*?\*\//y],
    ["tok-str", /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/y],
    [
      "tok-key",
      /\b(?:async|await|break|case|catch|class|const|continue|default|delete|do|else|export|extends|false|finally|for|from|function|if|import|in|instanceof|let|new|null|of|return|switch|this|throw|true|try|typeof|undefined|var|void|while|yield)\b/y
    ],
    ["tok-var", /\b\d+(?:\.\d+)?\b/y],
    ["tok-fn", /[A-Za-z_$][\w$]*(?=\s*\()/y]
  ],
  css: [
    ["tok-com", /\/\*[\s\S]*?\*\//y],
    ["tok-str", /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/y],
    ["tok-key", /@[\w-]+/y],
    ["tok-selector", /[.#][\w-]+|&|::?[A-Za-z-][\w-]*|\[[^\]]*\]/y],
    ["tok-var", /--[\w-]+/y],
    ["tok-fn", /[A-Za-z-]+(?=\()/y],
    ["tok-prop", /[A-Za-z-]+(?=\s*:)/y]
  ],
  html: [
    ["tok-com", /<!--[\s\S]*?-->/y],
    ["tok-str", /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/y],
    ["tok-key", /<\/?[a-zA-Z][\w-]*|\/?>/y],
    ["tok-prop", /[a-zA-Z-]+(?==)/y]
  ],
  jsx: [
    ["tok-com", /\/\/[^\n]*|\/\*[\s\S]*?\*\//y],
    ["tok-str", /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/y],
    [
      "tok-key",
      /\b(?:async|await|break|case|catch|class|const|continue|default|delete|do|else|export|extends|false|finally|for|from|function|if|import|in|instanceof|let|new|null|of|return|switch|this|throw|true|try|typeof|undefined|var|void|while|yield)\b/y
    ],
    ["tok-key", /<\/?[A-Za-z][\w.]*|\/?>/y],
    ["tok-prop", /[A-Za-z-]+(?==)/y],
    ["tok-var", /\b\d+(?:\.\d+)?\b/y],
    ["tok-fn", /[A-Za-z_$][\w$]*(?=\s*\()/y]
  ]
};

function highlight(code, lang) {
  const rules = HL_RULES[lang] || [];
  let out = "";
  let i = 0;
  while (i < code.length) {
    let hit = false;
    for (const [cls, re] of rules) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (m && m[0]) {
        out += `<span class="${cls}">${HL_ESCAPE(m[0])}</span>`;
        i += m[0].length;
        hit = true;
        break;
      }
    }
    if (!hit) {
      out += HL_ESCAPE(code[i]);
      i++;
    }
  }
  return out;
}

// Fill every [data-source] holder with a live slice of the real source file, so
// each component page shows the exact CSS / JS it needs with zero drift. Slices
// reuse the collapsible code panel via injectCodeCopy().
async function hydrateSource() {
  const holders = document.querySelectorAll("[data-source]");
  if (!holders.length) return;
  const cache = new Map();
  const load = (src) => {
    if (!cache.has(src))
      cache.set(
        src,
        fetch(src).then((r) => r.text())
      );
    return cache.get(src);
  };
  await Promise.all(
    [...holders].map(async (holder) => {
      try {
        const text = await load(holder.dataset.source);
        const slice = holder.dataset.section
          ? extractSection(text, holder.dataset.section)
          : holder.dataset.fn
            ? extractFunction(text, holder.dataset.fn)
            : dedent(text); // whole file (e.g. a React component)
        if (!slice) return;
        const src = holder.dataset.source;
        const lang = src.endsWith(".css") ? "css" : src.endsWith(".jsx") ? "jsx" : "js";
        const pre = document.createElement("pre");
        const code = document.createElement("code");
        code.innerHTML = highlight(slice, lang);
        pre.appendChild(code);
        holder.appendChild(pre);
      } catch {
        /* offline / file moved, leave the holder empty */
      }
    })
  );
  injectCodeCopy();
}

// Attribute names React spells differently from HTML. Anything not listed
// (aria-*, data-*, viewBox, fill, stroke, d, …) is already valid JSX as-is.
const JSX_ATTRS = {
  class: "className",
  for: "htmlFor",
  tabindex: "tabIndex",
  "stroke-width": "strokeWidth",
  "stroke-linecap": "strokeLinecap",
  "stroke-linejoin": "strokeLinejoin",
  "fill-rule": "fillRule",
  "clip-rule": "clipRule"
};

// Derive a JSX snippet from extracted HTML for passthrough components (no props):
// rename those attributes. The all-lowercase [a-z-]+ match leaves camelCase
// attrs (viewBox) and boolean attrs untouched. Icon-heavy examples still want a
// hand-written script (Tabler components, not raw inline SVG).
function htmlToJsx(html) {
  return html.replace(/(\s)([a-z-]+)=/g, (_, sp, name) => sp + (JSX_ATTRS[name] || name) + "=");
}

// Per-example code: each [data-example] wraps a live preview and
// a <script class="example__react"> holding its JSX. The HTML version is read
// straight from the preview's own markup (no drift). A page-level
// [data-code-tabs] toggles which language every example shows.
function initExamples() {
  const tablist = document.querySelector("[data-code-tabs]");
  const examples = [...document.querySelectorAll("[data-example]")];
  if (!tablist || !examples.length) return;

  examples.forEach((ex, i) => {
    const preview = ex.querySelector(".component-preview");
    const reactEl = ex.querySelector(".example__react");
    const html = preview ? dedent(preview.innerHTML).trim() : "";
    ex._code = {
      html,
      // Prop-rich components ship a hand-written <script class="example__react">;
      // passthrough components (just classes) derive their JSX from the HTML.
      react: reactEl ? dedent(reactEl.textContent).trim() : htmlToJsx(html)
    };
    reactEl?.remove();
    const holder = document.createElement("div");
    holder.className = "example__code";
    holder.id = `example-code-${i}`;
    holder.setAttribute("role", "tabpanel");
    ex.appendChild(holder);
  });

  const render = (lang) => {
    examples.forEach((ex) => {
      const holder = ex.querySelector(".example__code");
      holder.textContent = "";
      const code = ex._code[lang];
      if (!code) {
        holder.hidden = true;
        return;
      }
      holder.hidden = false;
      const pre = document.createElement("pre");
      const codeEl = document.createElement("code");
      codeEl.innerHTML = highlight(code, lang === "html" ? "html" : "jsx");
      pre.appendChild(codeEl);
      holder.appendChild(pre);
    });
    // Whole sections tagged [data-lang] (e.g. the bottom Component reference)
    // follow the same tab.
    document.querySelectorAll("[data-lang]").forEach((el) => {
      el.hidden = el.dataset.lang !== lang;
    });
    injectCodeCopy();
  };

  const tabs = [...tablist.querySelectorAll("[data-code-lang]")];
  // The per-example code holders are the tabpanels; every language tab controls
  // the whole set (content swaps in place), each labelled by the selected tab.
  const holders = examples.map((ex) => ex.querySelector(".example__code"));
  const panelIds = holders.map((h) => h.id).join(" ");
  tabs.forEach((tab, i) => {
    if (!tab.id) tab.id = `code-tab-${i}`;
    tab.setAttribute("aria-controls", panelIds);
  });
  const activate = wireTablist(tabs, (tab) => {
    render(tab.dataset.codeLang);
    holders.forEach((h) => h.setAttribute("aria-labelledby", tab.id));
  });
  const active = tabs.find((t) => t.getAttribute("aria-selected") === "true") || tabs[0];
  activate(active, false);
}

// Split already-highlighted code HTML into per-line <span class="line"> wrappers,
// re-balancing any highlight span that crosses a line break (e.g. a multi-line
// comment). Lines are rejoined with "\n" so the copied text is unchanged; the
// numbers come from a CSS counter, so they're never part of the DOM text.
function wrapLines(html) {
  const open = [];
  const lines = [[]];
  const cur = () => lines[lines.length - 1];
  let i = 0;
  while (i < html.length) {
    if (html[i] === "<") {
      const end = html.indexOf(">", i);
      const tag = html.slice(i, end + 1);
      if (tag.startsWith("</")) open.pop();
      else open.push(tag);
      cur().push(tag);
      i = end + 1;
    } else {
      let j = i;
      while (j < html.length && html[j] !== "<" && html[j] !== "\n") j += 1;
      if (j > i) cur().push(html.slice(i, j));
      if (html[j] === "\n") {
        open.forEach(() => cur().push("</span>"));
        lines.push([]);
        open.forEach((t) => cur().push(t));
        i = j + 1;
      } else {
        i = j;
      }
    }
  }
  return lines.map((f) => `<span class="line">${f.join("")}</span>`).join("\n");
}

function injectCodeCopy() {
  document.querySelectorAll("pre").forEach((pre) => {
    if (pre.parentElement?.classList.contains("code-block")) return;
    const code = pre.querySelector("code");
    if (!code) return;
    const wrapper = document.createElement("div");
    wrapper.className = "code-block";
    pre.parentNode.insertBefore(wrapper, pre);
    wrapper.appendChild(pre);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "code-copy";
    btn.setAttribute("aria-label", "Copy code");
    btn.innerHTML = COPY_ICON + CHECK_ICON;
    wrapper.appendChild(btn);

    // Line numbers via a per-line ::before counter (Shiki-style): wrap each line
    // in <span class="line"> so a future line-highlight background can bleed
    // full-width behind the number. Lines stay joined by newlines, so copy is
    // unchanged and the numbers (CSS-generated) never enter the selection.
    code.innerHTML = wrapLines(code.innerHTML);
    wrapper.classList.add("code-block--numbered");

    // Collapse only the per-example snippets. Standalone reference blocks (the
    // bottom Component, CSS, Markup) show in full, no expand.
    if (!pre.closest(".example__code")) return;
    // Counting .line works even while the block is hidden (a tab away), unlike
    // measuring height.
    if (code.querySelectorAll(".line").length <= CODE_COLLAPSE_MIN_LINES) return;
    wrapper.classList.add("code-block--collapsible", "is-collapsed");
    // Non-interactive fade container; only the pill button inside is clickable.
    const toggle = document.createElement("div");
    toggle.className = "code-block__toggle";
    const btn2 = document.createElement("button");
    btn2.type = "button";
    btn2.className = "code-block__toggle-pill btn btn--outline";
    btn2.textContent = "View Code";
    // One-way: open into the scroll box and drop the fade + pill. Keep
    // the collapsible class so the opened max-height + scroll still apply.
    btn2.addEventListener("click", () => {
      wrapper.classList.remove("is-collapsed");
      toggle.remove();
    });
    toggle.appendChild(btn2);
    wrapper.appendChild(toggle);
  });
}

// Typeahead over this project's pages: type to see matching results, Enter
// goes to the highlighted one (first by default), click/arrow-keys to pick.
// The page list is read from the sidebar the search sits alongside.
function wireSearch() {
  const input = document.querySelector(".site-nav__search");
  const results = document.querySelector(".site-nav__results");
  if (!input || !results) return;
  const pages = [...document.querySelectorAll(".sidebar__link")].map((a) => ({
    href: a.getAttribute("href"),
    label: a.textContent.trim()
  }));
  let matches = [];
  let active = -1;

  const close = () => {
    results.hidden = true;
    results.innerHTML = "";
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    active = -1;
  };

  const paint = () => {
    const items = results.querySelectorAll(".site-nav__result[data-href]");
    items.forEach((li, i) => {
      const on = i === active;
      li.classList.toggle("is-active", on);
      li.setAttribute("aria-selected", String(on));
    });
    // Expose the highlighted row to assistive tech so arrowing announces it.
    const activeEl = items[active];
    if (activeEl) input.setAttribute("aria-activedescendant", activeEl.id);
    else input.removeAttribute("aria-activedescendant");
  };

  const move = (delta) => {
    if (!matches.length) return;
    active = (active + delta + matches.length) % matches.length;
    paint();
  };

  const go = () => {
    if (matches[active]) location.href = matches[active].href;
  };

  input.addEventListener("input", () => {
    const q = input.value.trim().toLowerCase();
    if (!q) return close();
    matches = pages.filter((p) => p.label.toLowerCase().includes(q)).slice(0, 8);
    input.setAttribute("aria-expanded", "true");
    results.hidden = false;
    if (!matches.length) {
      active = -1;
      results.innerHTML =
        '<li class="site-nav__result site-nav__result--empty" role="presentation">No matches</li>';
      return;
    }
    active = 0;
    results.innerHTML = matches
      .map(
        (p, i) =>
          `<li class="site-nav__result" id="nav-search-result-${i}" role="option" aria-selected="false" data-href="${p.href}">${p.label}</li>`
      )
      .join("");
    paint();
  });

  input.addEventListener("keydown", (event) => {
    if (results.hidden) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      go();
    } else if (event.key === "Escape") {
      close();
    }
  });

  // Hover moves the selection so there's only ever one highlight and Enter
  // follows the cursor.
  results.addEventListener("mouseover", (event) => {
    const li = event.target.closest(".site-nav__result[data-href]");
    if (!li) return;
    active = [...results.querySelectorAll(".site-nav__result")].indexOf(li);
    paint();
  });

  // pointerdown (not click) fires before the input's blur closes the list.
  results.addEventListener("pointerdown", (event) => {
    const li = event.target.closest(".site-nav__result[data-href]");
    if (!li) return;
    event.preventDefault();
    location.href = li.dataset.href;
  });

  input.addEventListener("blur", () => setTimeout(close, 120));
}

function init() {
  injectNav();
  injectSkipLink();
  injectSidebar();
  wireSearch();
  injectPagination();
  injectCodeCopy();
  hydrateSource();
  initExamples();
  hydrateProjectLinks();
  hydrateLinkListArrows();
  renderPalette();
  hydratePalette();
  hydratePreviews();
  initGridTabs();
  // Components last, so markup the chrome injects gets wired too.
  initComponents();
  refreshResponsive();

  let frame;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(refreshResponsive);
  });

  // "g" toggles the grid overlay on any page that includes it. Ignore the key
  // while typing in a field or when a modifier is held, so shortcuts and text
  // entry aren't hijacked.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "g" && event.key !== "G") return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const el = event.target;
    if (el.closest("input, textarea, select, [contenteditable]")) return;
    if (!document.querySelector("[data-grid-overlay]")) return;
    event.preventDefault();
    setGridOverlay();
  });

  document.addEventListener("click", (event) => {
    // Placeholder demo links (href="#") shouldn't scroll to top or add a hash.
    const placeholder = event.target.closest('a[href="#"]');
    if (placeholder) {
      event.preventDefault();
      return;
    }
    const themeBtn = event.target.closest(".theme-toggle");
    if (themeBtn) {
      setTheme(currentTheme() === "dark" ? "light" : "dark");
      // Re-read all token-driven previews so their swatches, values, and copy
      // targets match the new theme.
      // refreshResponsive() already re-hydrates the previews.
      refreshResponsive();
      hydratePalette();
      return;
    }
    const gridBtn = event.target.closest("[data-grid-toggle]");
    if (gridBtn) {
      setGridOverlay();
      return;
    }
    const cssBtn = event.target.closest("[data-copy-css]");
    if (cssBtn) {
      const src = cssBtn.dataset.copyCss;
      const section = cssBtn.dataset.copySection; // optional: a components.css section
      const label = section ? "Copied CSS" : `Copied ${src.split("/").pop()}`;
      fetch(src)
        .then((r) => r.text())
        .then((text) => copyText(section ? extractSection(text, section) : text.trim(), label))
        .catch(() => toast("Copy failed"));
      return;
    }
    const codeCopy = event.target.closest(".code-copy");
    if (codeCopy) {
      const code = codeCopy.parentElement.querySelector("code");
      if (!code) return;
      // navigator.clipboard is undefined on insecure origins (file://, plain
      // http), so guard before deref, or it throws before the .catch.
      if (!navigator.clipboard) {
        toast("Copy failed");
        return;
      }
      navigator.clipboard
        .writeText(code.textContent)
        .then(() => {
          codeCopy.classList.add("is-copied");
          clearTimeout(codeCopy._copyTimer);
          codeCopy._copyTimer = setTimeout(() => codeCopy.classList.remove("is-copied"), 2000);
        })
        .catch(() => toast("Copy failed"));
      return;
    }
    const target = event.target.closest("[data-copy]");
    if (target) copyText(target.dataset.copy, `Copied ${target.dataset.copy}`);
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
