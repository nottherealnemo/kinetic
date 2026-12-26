/**
 * Kinetic gallery — Storybook-style SPA.
 * Hash routes:
 *   #/                                → overview
 *   #/foundations/colors|typography|spacing
 *   #/components/<id>                 → full page per component with stories
 *   #/patterns/<id>                   → composed example
 * Sidebar filter narrows the catalog in-place.
 * Each story renders through an isolated iframe at desktop | 390 | 320.
 */
import { COMPONENT_STORIES, FOUNDATION_STORIES, PATTERN_STORIES } from "/gallery/stories.js";
import { renderMarkdown } from "/gallery/mdparser.js";

const GETTING_STARTED = [
  { slug: "overview",          title: "Overview",                mdPath: "/docs/overview.md" },
  { slug: "installation",      title: "Installation",            mdPath: "/docs/installation.md" },
  { slug: "import-styles",     title: "Import Styles and Fonts", mdPath: "/docs/import-styles.md" },
  { slug: "connect-mcp",       title: "Connect MCP",             mdPath: "/docs/connect-mcp.md" },
  { slug: "verify-connection", title: "Verify the Connection",   mdPath: "/docs/verify-connection.md" },
  { slug: "install-into-project", title: "Install into a project", mdPath: "/docs/install-into-project.md" }
];

const GUIDES = [
  { slug: "design-quality", title: "Design quality", mdPath: "/docs/design-quality.md" },
  { slug: "build-screen",    title: "Build a screen",          mdPath: "/docs/build-screen.md" },
  { slug: "accessibility",   title: "Accessibility",           mdPath: "/docs/accessibility.md" },
  { slug: "component-index", title: "Component index",         mdPath: "/docs/component-index.md" },
  { slug: "troubleshooting", title: "Troubleshooting",         mdPath: "/docs/troubleshooting.md" }
];

const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const CATEGORY_LABELS = {
  actions:    "Actions",
  forms:      "Forms",
  surfaces:   "Surfaces",
  status:     "Status",
  overlays:   "Overlays",
  navigation: "Navigation",
  feedback:   "Feedback",
  data:       "Data"
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url} → ${res.status}`);
  return res.json();
}

/* ---------------- theme ---------------- */

const themeButtons = $$("[data-set-theme]");
const themeOverride = new URLSearchParams(location.search).get("theme");
let currentTheme =
  themeOverride === "dark" || themeOverride === "light"
    ? themeOverride
    : (localStorage.getItem("kinetic.theme") === "dark" ? "dark" : "light");

function applyTheme(t) {
  currentTheme = t;
  document.documentElement.setAttribute("data-theme", t);
  localStorage.setItem("kinetic.theme", t);
  for (const b of themeButtons) b.setAttribute("aria-pressed", String(b.dataset.setTheme === t));
  for (const link of $$("[data-full-preview]")) {
    const u = new URL(link.href, location.href);
    u.searchParams.set("theme", t);
    link.href = u.pathname + u.search;
  }
  // Repaint iframes with new theme param.
  for (const iframe of $$(".preview-frame")) {
    const u = new URL(iframe.src, location.href);
    u.searchParams.set("theme", t);
    iframe.src = u.pathname + u.search;
  }
}
for (const b of themeButtons) b.addEventListener("click", () => applyTheme(b.dataset.setTheme));

/* ---------------- mobile menu ---------------- */

const sidebar = $("#sidebar");
const menuToggle = $("#menu-toggle");
menuToggle.addEventListener("click", () => {
  const open = sidebar.getAttribute("data-open") === "true";
  sidebar.setAttribute("data-open", String(!open));
  menuToggle.setAttribute("aria-expanded", String(!open));
});

function closeSidebarOnMobile() {
  if (window.matchMedia("(max-width: 860px)").matches) {
    sidebar.setAttribute("data-open", "false");
    menuToggle.setAttribute("aria-expanded", "false");
  }
}

/* ---------------- iframe autosize ---------------- */

/* Iframe autosize — use the stage's intrinsic height as reported, no extra
   increment (that fed back into body min-height:100vh and caused growth). */
window.addEventListener("message", (ev) => {
  if (ev.data?.type !== "kinetic:preview-size") return;
  const key = ev.data.key;
  const h = Math.max(80, Math.ceil(ev.data.height));
  const iframe = document.querySelector(`iframe[name="${CSS.escape(key)}"]`);
  if (!iframe) return;
  const curPx = parseInt(iframe.style.height, 10);
  if (curPx !== h) { // skip unchanged, allow shrinking
    iframe.style.height = `${h}px`;
    // Previews above a deep-linked story grow as they load; keep the story in place.
    if (deepLinkStory) document.getElementById(deepLinkStory)?.scrollIntoView({ block: "start", behavior: "instant" });
  }
  iframe.dataset.ready = "";
  iframe.dispatchEvent(new Event("preview-ready"));
});

// Set briefly after a #/components/<id>/<story> visit; cleared on the reader's
// first scroll input so a late resize never yanks the page back.
let deepLinkStory = null;
for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) {
  window.addEventListener(type, () => { deepLinkStory = null; }, { passive: true });
}

/* ---------------- router ---------------- */

function parseRoute() {
  // "On this page" links are #/guides/<id>:<heading>.
  const [hash, heading] = location.hash.replace(/^#/, "").split("?")[0].split(":");
  const parts = hash.split("/").filter(Boolean);
  if (parts.length === 0) return { kind: "overview" };
  if (parts[0] === "getting-started" && parts[1]) return { kind: "doc", section: "getting-started", id: parts[1], heading };
  if (parts[0] === "guides"          && parts[1]) return { kind: "doc", section: "guides",          id: parts[1], heading };
  if (parts[0] === "foundations"     && parts[1]) return { kind: "foundations", id: parts[1] };
  if (parts[0] === "components"      && parts[1]) return { kind: "component",   id: parts[1], story: parts[2] };
  if (parts[0] === "patterns"        && parts[1]) return { kind: "pattern",     id: parts[1] };
  return { kind: "overview" };
}

function hrefFor(route) {
  switch (route.kind) {
    case "overview":    return "#/";
    case "foundations": return `#/foundations/${route.id}`;
    case "component":   return `#/components/${route.id}`;
    case "pattern":     return `#/patterns/${route.id}`;
  }
}

/* ---------------- sidebar ---------------- */

let state = { registry: null, tokens: null, aliases: new Map() };

function groupComponentsByCategory(components) {
  const groups = {};
  for (const c of components) {
    (groups[c.category] ??= []).push(c);
  }
  return groups;
}

function renderSidebar() {
  const nav = $("#catalog-nav");
  const current = parseRoute();
  const filter = ($("#nav-search").value || "").trim().toLowerCase();

  const match = (hay) => !filter || hay.toLowerCase().includes(filter);
  const matchAlias = (id) => (state.aliases.get(id) ?? []).some(match);

  const parts = [];

  // Overview
  parts.push(`
    <div class="nav-group">
      <a class="nav-link" href="#/" ${current.kind === "overview" ? 'aria-current="page"' : ""}>Overview</a>
    </div>
  `);

  // Getting Started
  const gsItems = GETTING_STARTED.filter(d => match(d.title) || match(d.slug));
  if (gsItems.length) {
    parts.push(`
      <div class="nav-group">
        <div class="nav-group-title">Getting Started</div>
        ${gsItems.map(d => `
          <a class="nav-link" href="#/getting-started/${d.slug}" ${current.kind === "doc" && current.section === "getting-started" && current.id === d.slug ? 'aria-current="page"' : ""}>
            ${esc(d.title)}
          </a>
        `).join("")}
      </div>
    `);
  }

  // Foundations
  const foundationItems = Object.values(FOUNDATION_STORIES).filter(f =>
    match(f.title) || match(f.id)
  );
  if (foundationItems.length) {
    parts.push(`
      <div class="nav-group">
        <div class="nav-group-title">Foundations</div>
        ${foundationItems.map(f => `
          <a class="nav-link" href="#/foundations/${f.id}" ${current.kind === "foundations" && current.id === f.id ? 'aria-current="page"' : ""}>
            ${esc(f.title)}
          </a>
        `).join("")}
      </div>
    `);
  }

  // Components grouped by category
  let componentHits = 0;
  const groups = groupComponentsByCategory(state.registry.components);
  const groupedParts = [];
  for (const [cat, items] of Object.entries(groups)) {
    const visible = items.filter(c =>
      match(c.name) || match(c.id) || (c.tags || []).some(t => match(t)) || matchAlias(c.id)
    );
    if (!visible.length) continue;
    componentHits += visible.length;
    groupedParts.push(`
      <div class="nav-group">
        <div class="nav-group-title">${esc(CATEGORY_LABELS[cat] ?? cat)}</div>
        ${visible.map(c => `
          <a class="nav-link" href="#/components/${c.id}" ${current.kind === "component" && current.id === c.id ? 'aria-current="page"' : ""}>
            <span>${esc(c.name)}</span>
            <span class="nav-badge">v${esc(c.version)}</span>
          </a>
        `).join("")}
      </div>
    `);
  }
  parts.push(groupedParts.join(""));

  // Guides
  const guideItems = GUIDES.filter(d => match(d.title) || match(d.slug));
  if (guideItems.length) {
    parts.push(`
      <div class="nav-group">
        <div class="nav-group-title">Guides</div>
        ${guideItems.map(d => `
          <a class="nav-link" href="#/guides/${d.slug}" ${current.kind === "doc" && current.section === "guides" && current.id === d.slug ? 'aria-current="page"' : ""}>
            ${esc(d.title)}
          </a>
        `).join("")}
      </div>
    `);
  }

  // Patterns
  const patternItems = Object.values(PATTERN_STORIES).filter(p => match(p.title) || match(p.id) || matchAlias(p.id));
  if (patternItems.length) {
    parts.push(`
      <div class="nav-group">
        <div class="nav-group-title">Patterns</div>
        ${patternItems.map(p => `
          <a class="nav-link" href="#/patterns/${p.id}" ${current.kind === "pattern" && current.id === p.id ? 'aria-current="page"' : ""}>
            ${esc(p.title)}
          </a>
        `).join("")}
      </div>
    `);
  }

  nav.innerHTML = parts.join("");

  // Overview is always listed, so an empty nav never happens: say so when no
  // component or pattern matches, and clear it when one does or the filter is cleared.
  const status = $("#nav-search-status");
  const typed = ($("#nav-search").value || "").trim();
  const message = filter && componentHits + patternItems.length === 0 ? `No components or patterns match "${typed}".` : "";
  if (status && status.textContent !== message) status.textContent = message;
}

// Moves the current mark without rebuilding the list, so the clicked link keeps focus.
function markCurrentLink(route) {
  const href = route.kind === "doc" ? `#/${route.section}/${route.id}` : hrefFor(route);
  for (const a of $$("#catalog-nav .nav-link")) {
    if (a.getAttribute("href") === href) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

/* ---------------- preview widget ---------------- */

let frameSeq = 0;
function previewWidget({ component, pattern, story, defaultDevice = "desktop" }) {
  const key = `frame-${++frameSeq}`;
  const params = new URLSearchParams();
  if (component) { params.set("component", component); if (story) params.set("story", story); }
  if (pattern)   { params.set("pattern",   pattern); }
  params.set("theme", currentTheme);
  const src = `/gallery/preview.html?${params.toString()}`;

  return `
    <div class="story-toolbar">
      <div></div>
      <div class="device-switch" role="group" aria-label="Preview width">
        <button type="button" data-device="desktop" ${defaultDevice === "desktop" ? 'aria-pressed="true"' : 'aria-pressed="false"'}>Desktop</button>
        <button type="button" data-device="390"     ${defaultDevice === "390"     ? 'aria-pressed="true"' : 'aria-pressed="false"'}>390</button>
        <button type="button" data-device="320"     ${defaultDevice === "320"     ? 'aria-pressed="true"' : 'aria-pressed="false"'}>320</button>
      </div>
    </div>
    <div class="preview-shell">
      <div class="preview-frame-wrap" data-device="${defaultDevice}">
        <iframe class="preview-frame" name="${key}" title="Preview" src="${src}"></iframe>
      </div>
    </div>
  `;
}

function wireDocCopy(root = document) {
  for (const btn of $$("[data-copy]", root)) {
    btn.addEventListener("click", async () => {
      const pre = btn.parentElement.querySelector("pre code");
      if (!pre) return;
      try {
        await navigator.clipboard.writeText(pre.textContent);
        const prev = btn.textContent;
        btn.textContent = "Copied";
        setTimeout(() => { btn.textContent = prev; }, 1200);
      } catch { /* clipboard blocked — ignore */ }
    });
  }
}

function wirePreviewWidgets(root = document) {
  for (const toolbar of $$(".story-toolbar", root)) {
    const wrap = toolbar.nextElementSibling?.querySelector(".preview-frame-wrap");
    if (!wrap) continue;
    for (const btn of $$("button[data-device]", toolbar)) {
      btn.addEventListener("click", () => {
        for (const b of $$("button[data-device]", toolbar)) b.setAttribute("aria-pressed", "false");
        btn.setAttribute("aria-pressed", "true");
        wrap.setAttribute("data-device", btn.dataset.device);
      });
    }
  }
}

/* ---------------- page renderers ---------------- */

function renderOverview() {
  const r = state.registry;
  const components = r.components;
  return `
    <header class="page-head gallery-overview-hero">
      <h1 class="page-title">Kinetic component library</h1>
      <p class="page-summary">
        Find components, inspect working examples and install them into your project. Agents can discover the same catalog through the read-only local MCP server.
      </p>
      <div class="page-meta">
        <code>v${esc(r.version)}</code>
        <span>${components.length} components</span>
        <span>Light and dark themes</span>
        <code>prefix ${esc(r.tokens.cssVarPrefix)}</code>
      </div>
    </header>
    <section class="section">
      <h2 class="section-h">Getting Started</h2>
      <div class="overview-grid">
        ${GETTING_STARTED.map(d => `
          <a class="overview-card" href="#/getting-started/${d.slug}">
            <h3>${esc(d.title)}</h3>

          </a>
        `).join("")}
      </div>
    </section>
    <section class="section">
      <h2 class="section-h">Foundations</h2>
      <div class="overview-grid">
        ${Object.values(FOUNDATION_STORIES).map(f => `
          <a class="overview-card" href="#/foundations/${f.id}">
            <h3>${esc(f.title)}</h3>
            <p>${esc(f.summary)}</p>
          </a>
        `).join("")}
      </div>
    </section>
    <section class="section">
      <h2 class="section-h">Guides</h2>
      <div class="overview-grid">
        ${GUIDES.map(d => `
          <a class="overview-card" href="#/guides/${d.slug}">
            <h3>${esc(d.title)}</h3>

          </a>
        `).join("")}
      </div>
    </section>
    <section class="section">
      <h2 class="section-h">Components</h2>
      <div class="overview-grid">
        ${components.map(c => `
          <a class="overview-card" href="#/components/${c.id}">
            <h3>${esc(c.name)}</h3>
            <p>${esc(c.description ?? "")}</p>
            <div class="page-meta"><code>${esc(c.category)}</code><code>v${esc(c.version)}</code></div>
          </a>
        `).join("")}
      </div>
    </section>
    <section class="section">
      <h2 class="section-h">Patterns</h2>
      <div class="overview-grid">
        ${Object.values(PATTERN_STORIES).map(p => `
          <a class="overview-card" href="#/patterns/${p.id}">
            <h3>${esc(p.title)}</h3>
            <p>${esc(p.summary)}</p>
          </a>
        `).join("")}
      </div>
    </section>
  `;
}

function renderFoundation(id) {
  const f = FOUNDATION_STORIES[id];
  if (!f) return `<p>Unknown foundation: ${esc(id)}</p>`;
  const body =
    f.renderer === "colors"     ? renderColorFoundation() :
    f.renderer === "typography" ? renderTypographyFoundation() :
    f.renderer === "spacing"    ? renderSpacingFoundation() :
    "";
  return `
    <header class="page-head">
      <h1 class="page-title">${esc(f.title)}</h1>
      <p class="page-summary">${esc(f.summary)}</p>
    </header>
    ${body}
  `;
}

function renderColorFoundation() {
  const t = state.tokens;
  const semantic = t.semantic?.[currentTheme] ?? t.semantic?.light ?? {};
  const roles = [
    "color.bg.default", "color.bg.elevated", "color.bg.rail", "color.bg.subtle", "color.bg.muted", "color.bg.inverse",
    "color.fg.default", "color.fg.muted", "color.fg.subtle", "color.fg.inverse",
    "color.action.bg", "color.action.fg",
    "color.accent.bg", "color.accent.fg",
    "color.border.default", "color.border.strong", "color.border.focus",
    "color.status.success.bg", "color.status.warning.bg", "color.status.danger.bg", "color.status.info.bg",
    "color.link", "color.brand", "color.data.primary"
  ];
  return `
    <section class="section">
      <h2 class="section-h">Semantic roles (${esc(currentTheme)} theme)</h2>
      <div class="color-grid">
        ${roles.map(path => {
          const cssVar = "--kx-" + path.replace(/\./g, "-");
          const val = semantic[path] ?? "";
          return `
            <div class="color-chip">
              <div class="swatch" style="background: var(${cssVar})"></div>
              <div class="meta">
                <div class="path">${esc(path)}</div>
                <div class="val">${esc(val || "—")}</div>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    </section>
  `;
}

function renderTypographyFoundation() {
  const scale = [
    ["display-xl", "64px"],
    ["display-lg", "48px"],
    ["display-md", "32px"],
    ["heading-lg", "24px"],
    ["heading-md", "20px"],
    ["heading-sm", "18px"],
    ["body",       "16px"],
    ["body-sm",    "14px"],
    ["caption",    "12px"]
  ];
  return `
    <section class="section">
      <h2 class="section-h">Families</h2>
      <div class="type-row">
        <div class="label">font.family.display - Georgia / Charter</div>
        <div style="font: 400 36px var(--kx-font-family-display); letter-spacing: -.035em;">Thoughtful foundations.</div>
      </div>
      <div class="type-row">
        <div class="label">font.family.sans — Hanken Grotesk</div>
        <div style="font: 500 24px var(--kx-font-family-sans); letter-spacing: -0.01em;">The quick brown fox jumps over 1,234 lazy dogs.</div>
      </div>
      <div class="type-row">
        <div class="label">font.family.mono — Geist Mono</div>
        <div style="font: 500 16px var(--kx-font-family-mono);">const kinetic = { accent: "soft gold" };</div>
      </div>
    </section>
    <section class="section">
      <h2 class="section-h">Scale</h2>
      ${scale.map(([k, px]) => `
        <div class="type-row">
          <div class="label">font.size.${esc(k)} · ${esc(px)}</div>
          <div style="font: 500 var(--kx-font-size-${esc(k)}) var(--kx-font-family-sans); line-height: 1.2;">Discover · Compose · Verify</div>
        </div>
      `).join("")}
    </section>
  `;
}

function renderSpacingFoundation() {
  const space = [1,2,3,4,5,6,8,10,12,16,20];
  const radii = ["sm","md","lg","xl","2xl","pill"];
  const sizeMap = { 1:"4px", 2:"8px", 3:"12px", 4:"16px", 5:"20px", 6:"24px", 8:"32px", 10:"40px", 12:"48px", 16:"64px", 20:"80px" };
  return `
    <section class="section">
      <h2 class="section-h">Space scale</h2>
      ${space.map(n => `
        <div class="scale-row">
          <div class="scale-key">space.${n} · ${sizeMap[n]}</div>
          <div class="scale-box" style="width: var(--kx-space-${n});"></div>
        </div>
      `).join("")}
    </section>
    <section class="section">
      <h2 class="section-h">Radius scale</h2>
      ${radii.map(k => `
        <div class="scale-row">
          <div class="scale-key">radius.${k}</div>
          <div class="scale-radius-box" style="border-radius: var(--kx-radius-${k});"></div>
        </div>
      `).join("")}
    </section>
  `;
}

function renderComponent(id, manifest) {
  if (!manifest) return `<p>Unknown component: ${esc(id)}</p>`;
  const stories = COMPONENT_STORIES[id] ?? [];
  const reg = state.registry.components.find(c => c.id === id);

  const storiesHtml = stories.map(s => `
    <article class="story" id="story-${esc(s.id)}">
      <div class="story-head">
        <h3 class="story-title"><a href="#/components/${esc(id)}/${esc(s.id)}">${esc(s.title)}</a></h3>
        ${s.summary ? `<p class="story-summary">${esc(s.summary)}</p>` : ""}
      </div>
      ${previewWidget({ component: id, story: s.id, defaultDevice: s.mobile ? "390" : "desktop" })}
    </article>
  `).join("");

  const tokenGroups = reg?.tokenUsage ?? {};

  return `
    <header class="page-head">
      <h1 class="page-title">${esc(manifest.name)}</h1>
      <p class="page-summary">${esc(manifest.summary)}</p>
      <div class="page-meta">
        <code>id ${esc(manifest.id)}</code>
        <code>v${esc(manifest.version)}</code>
        <code>${manifest.stable ? "stable" : "experimental"}</code>
        ${(manifest.tags || []).slice(0,4).map(t => `<code>${esc(t)}</code>`).join("")}
      </div>
    </header>

    <section class="section">
      <h2 class="section-h">Stories</h2>
      <p class="section-sub">Examples use fictional sample data and service states. Change the preview width to check responsive behavior.</p>
      ${storiesHtml || "<p>No stories yet.</p>"}
    </section>

    <section class="section">
      <h2 class="section-h">Usage</h2>
      <div class="rules">
        <div class="do">
          <h4>Do</h4>
          <ul>${(manifest.do || []).map(t => `<li>${esc(t)}</li>`).join("")}</ul>
        </div>
        <div class="dont">
          <h4>Don't</h4>
          <ul>${(manifest.dont || []).map(t => `<li>${esc(t)}</li>`).join("")}</ul>
        </div>
      </div>
    </section>

    <section class="section">
      <h2 class="section-h">Accessibility</h2>
      <dl class="data-list">
        ${Object.entries(manifest.accessibility || {}).map(([k, v]) => `
          <dt>${esc(k)}</dt>
          <dd>${Array.isArray(v) ? `<ul>${v.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : esc(String(v))}</dd>
        `).join("")}
      </dl>
    </section>

    <section class="section">
      <h2 class="section-h">API</h2>
      <h3 style="font-size: var(--kx-font-size-heading-sm); margin: 0 0 var(--kx-space-2)">Variants</h3>
      <dl class="data-list">
        ${Object.entries(manifest.variants || {}).map(([k, v]) => `
          <dt>${esc(k)}</dt>
          <dd><code>${esc((v.values || []).join(" | "))}</code> · default <code>${esc(v.default)}</code>${v.notes ? `<div style="color: var(--kx-color-fg-muted); margin-top:4px">${esc(v.notes)}</div>` : ""}</dd>
        `).join("")}
      </dl>
      <h3 style="font-size: var(--kx-font-size-heading-sm); margin: var(--kx-space-5) 0 var(--kx-space-2)">Props</h3>
      <dl class="data-list">
        ${Object.entries(manifest.props || {}).map(([k, v]) => `
          <dt>${esc(k)}</dt>
          <dd><code>${esc(v.type)}${v.values ? " · " + v.values.join(" | ") : ""}</code>${v.required ? " · required" : ""}${v.default !== undefined ? ` · default <code>${esc(String(v.default))}</code>` : ""}${v.notes ? `<div style="color: var(--kx-color-fg-muted); margin-top:4px">${esc(v.notes)}</div>` : ""}</dd>
        `).join("")}
      </dl>
      <h3 style="font-size: var(--kx-font-size-heading-sm); margin: var(--kx-space-5) 0 var(--kx-space-2)">Selectors</h3>
      <dl class="data-list">
        ${Object.entries(manifest.selectors || {}).map(([k, v]) => `
          <dt>${esc(k)}</dt>
          <dd><code>${esc(Array.isArray(v) ? v.join(", ") : v)}</code></dd>
        `).join("")}
      </dl>
    </section>

    <section class="section">
      <h2 class="section-h">Tokens</h2>
      ${Object.entries(tokenGroups).map(([layer, list]) => list.length ? `
        <h3 style="font-size: var(--kx-font-size-heading-sm); margin: var(--kx-space-4) 0 var(--kx-space-2); text-transform: capitalize;">${esc(layer)}</h3>
        <ul class="token-pill-list">${list.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      ` : "").join("")}
    </section>

    ${(reg?.dependencies?.length) ? `
      <section class="section">
        <h2 class="section-h">Dependencies</h2>
        <ul class="token-pill-list">${reg.dependencies.map(d => `<li><a href="#/components/${esc(d)}">${esc(d)}</a></li>`).join("")}</ul>
      </section>
    ` : ""}

    ${(manifest.recommendedWith?.length) ? `
      <section class="section">
        <h2 class="section-h">Works well with</h2>
        <ul class="token-pill-list">${manifest.recommendedWith.map(d => `<li><a href="#/components/${esc(d)}">${esc(d)}</a></li>`).join("")}</ul>
      </section>
    ` : ""}
  `;
}

async function renderDoc(section, id) {
  const list = section === "getting-started" ? GETTING_STARTED : GUIDES;
  const doc = list.find(d => d.slug === id);
  if (!doc) return `<p>Unknown doc: ${esc(section)}/${esc(id)}</p>`;
  const res = await fetch(doc.mdPath);
  if (!res.ok) return `<p>Doc failed to load (${res.status}): ${esc(doc.mdPath)}</p>`;
  const md = await res.text();
  const { html, toc } = renderMarkdown(md);
  // Resolve documentation links against their Markdown file, then keep known
  // guides inside the gallery. A bare relative .md link otherwise hits /gallery/.
  const routedHtml = html.replace(/href="([^\"]+\.md)(#[^\"]*)?"/g, (original, path, heading = "") => {
    const target = new URL(path, location.origin + doc.mdPath);
    if (target.origin !== location.origin) return original;
    for (const [group, pages] of [["getting-started", GETTING_STARTED], ["guides", GUIDES]]) {
      const page = pages.find(p => p.mdPath === target.pathname);
      if (page) return `href="#/${group}/${page.slug}${heading ? ':' + heading.slice(1) : ''}"`;
    }
    return `href="${esc(target.pathname + heading)}"`;
  });
  const idx = list.findIndex(d => d.slug === id);
  const prev = idx > 0 ? list[idx - 1] : null;
  const next = idx < list.length - 1 ? list[idx + 1] : null;
  const prefix = section === "getting-started" ? "/getting-started" : "/guides";

  return `
    <div class="doc-layout">
      <article class="doc-main">
        <header class="page-head">
          <h1 class="page-title">${esc(doc.title)}</h1>
        </header>
        <div class="doc-prose">${routedHtml}</div>
        <nav class="doc-pager" aria-label="Pagination">
          ${prev ? `<a class="doc-pager-link" href="#${prefix}/${prev.slug}"><span><svg data-lucide="arrow-left" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg> Previous</span><strong>${esc(prev.title)}</strong></a>` : "<span></span>"}
          ${next ? `<a class="doc-pager-link doc-pager-next" href="#${prefix}/${next.slug}"><span>Next <svg data-lucide="arrow-right" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></span><strong>${esc(next.title)}</strong></a>` : "<span></span>"}
        </nav>
      </article>
      ${toc.length ? `
        <aside class="doc-toc" aria-label="On this page">
          <div class="doc-toc-head">On this page</div>
          <ul>${toc.map(t => `<li class="doc-toc-l${t.level}"><a href="#${hashPrefixFor(section, id)}:${t.id}">${esc(t.text)}</a></li>`).join("")}</ul>
        </aside>
      ` : ""}
    </div>
  `;
}

function hashPrefixFor(section, id) {
  // not used for scrolling (browsers handle id anchors only in the main doc) — kept for future deep-link TOC scroll.
  return `/${section}/${id}`;
}

function renderPattern(id) {
  const p = PATTERN_STORIES[id];
  if (!p) return `<p>Unknown pattern: ${esc(id)}</p>`;
  return `
    <header class="page-head">
      <h1 class="page-title">${esc(p.title)}</h1>
      <p class="page-summary">${esc(p.summary)}</p>
      <div class="page-meta">
        <span>Uses:</span>
        <span class="pattern-uses">
          ${(p.uses || []).map(u => `<a href="#/components/${esc(u)}">${esc(u)}</a>`).join("")}
        </span>
      </div>
    </header>
    <section class="section">
      <div class="pattern-preview-heading">
        <h2 class="section-h">Preview</h2>
        <a class="pattern-full-preview" data-full-preview target="_blank" rel="noopener" href="/gallery/preview.html?pattern=${encodeURIComponent(id)}&amp;theme=${currentTheme}">Open full preview</a>
      </div>
      ${previewWidget({ pattern: id, defaultDevice: "desktop" })}
    </section>
  `;
}

/* ---------------- boot ---------------- */

async function loadManifest(id) {
  return fetchJson(`/components/${id}/manifest.json`);
}

/* Page changes: the old page stays until the next one, previews included, is
   ready behind it. Then the old page fades out and the new one draws in. */
const PREVIEW_WAIT_MS = 800; // past this, show the page; late previews fade in on their own
let shownPage = null;
let turn = 0; // a newer click cancels an older page change

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Settles at once when nothing moves (reduced motion).
const motionDone = (...els) => Promise.allSettled(els.flatMap((el) => el.getAnimations()).map((a) => a.finished));

function previewsReady(root) {
  const waiting = $$(".preview-frame:not([data-ready])", root);
  return Promise.race([
    Promise.all(waiting.map((f) => new Promise((r) => f.addEventListener("preview-ready", r, { once: true })))),
    sleep(PREVIEW_WAIT_MS)
  ]);
}

function scrollToTarget(route, behavior) {
  deepLinkStory = route.kind === "component" && route.story ? `story-${route.story}` : null;
  const target = document.getElementById(deepLinkStory ?? route.heading ?? "");
  if (target) target.scrollIntoView({ block: "start", behavior });
  else window.scrollTo({ top: 0, behavior });
}

async function renderRoute() {
  const route = parseRoute();
  const page = $("#page");
  const mine = ++turn;
  const startFocus = document.activeElement;
  closeSidebarOnMobile();
  markCurrentLink(route);
  $("#next-page")?.remove();
  page.removeAttribute("data-leaving");

  // A story or heading link on the page already shown only scrolls.
  const pageKey = [route.kind, route.section, route.id].join("/");
  if (pageKey === shownPage) {
    $("#main").focus({ preventScroll: true });
    scrollToTarget(route, "auto");
    return;
  }

  let html = "";
  if (route.kind === "overview") {
    html = renderOverview();
  } else if (route.kind === "foundations") {
    html = renderFoundation(route.id);
  } else if (route.kind === "component") {
    try {
      const manifest = await loadManifest(route.id);
      html = renderComponent(route.id, manifest);
    } catch (e) {
      html = `<p>Failed to load component "${esc(route.id)}": ${esc(e.message)}</p>`;
    }
  } else if (route.kind === "pattern") {
    html = renderPattern(route.id);
  } else if (route.kind === "doc") {
    html = await renderDoc(route.section, route.id);
  }

  if (mine !== turn) return;

  // Built beside the old page and never moved: moving an iframe reloads it.
  const next = document.createElement("div");
  next.id = "next-page";
  next.style.width = `${page.clientWidth}px`;
  next.innerHTML = html;
  wirePreviewWidgets(next);
  wireDocCopy(next);
  page.after(next);

  if (shownPage !== null) {
    await previewsReady(next);
    if (mine !== turn) return;
    page.setAttribute("data-leaving", "");
    // The timer covers a background tab, where animations do not run.
    await Promise.race([motionDone(page), sleep(300)]);
    if (mine !== turn) return;
    next.setAttribute("data-entering", "");
  }

  page.remove();
  next.id = "page";
  next.removeAttribute("style");
  motionDone(...next.children).then(() => next.removeAttribute("data-entering"));
  shownPage = pageKey;
  // Move focus to the page content for keyboard users, unless they have already
  // moved on (typing in the filter, say) while the page was getting ready.
  const now = document.activeElement;
  if (now === startFocus || now === document.body) $("#main").focus({ preventScroll: true });
  scrollToTarget(route, "instant");
}

async function boot() {
  try {
    const [registry, tokens] = await Promise.all([
      fetchJson("/dist/registry.json"),
      fetchJson("/dist/tokens.json")
    ]);
    state.registry = registry;
    state.tokens = tokens;
    // Other names come from the same generated catalog MCP discover uses. Search
    // still works on names, ids and tags if the index has not been built.
    const index = await fetchJson("/dist/discovery-index.json").catch(() => null);
    for (const e of [...(index?.components ?? []), ...(index?.patterns ?? [])]) state.aliases.set(e.id, e.aliases ?? []);
    applyTheme(currentTheme);
    const search = $("#nav-search");
    let restoredFilter;
    const restoreFilter = () => {
      const value = new URL(location.href).searchParams.get("filter")?.slice(0, 160) || "";
      // Hash navigation also emits popstate. Keep its focused link in the DOM
      // when the filter has not changed.
      if (value === restoredFilter) return;
      restoredFilter = search.value = value;
      renderSidebar();
    };
    restoreFilter();
    search.addEventListener("input", () => {
      const url = new URL(location.href);
      if (search.value) url.searchParams.set("filter", search.value.slice(0, 160)); else url.searchParams.delete("filter");
      history.replaceState(null, "", url);
      restoredFilter = url.searchParams.get("filter") || "";
      renderSidebar();
    });
    window.addEventListener("popstate", restoreFilter);
    window.addEventListener("hashchange", renderRoute);
    // Back and Forward would otherwise scroll the old page before it leaves.
    history.scrollRestoration = "manual";
    renderRoute();
  } catch (e) {
    $("#page").innerHTML = `<pre style="padding:16px; background: var(--kx-color-bg-muted); border-radius: 8px;">Gallery failed to load: ${esc(e.stack ?? e.message)}</pre>`;
  }
}

boot();
