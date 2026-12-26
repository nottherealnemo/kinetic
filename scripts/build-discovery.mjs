#!/usr/bin/env node
/**
 * Build the discovery index and check that every shipped component and
 * pattern can actually be found — by MCP, in the docs and in the gallery.
 *
 * Writes:
 *   dist/discovery-index.json  - the same index MCP serves (get_index, kinetic://index)
 *   docs/component-index.md    - the human-readable index (generated; do not hand-edit)
 *
 * Fails the build (exit 1) when:
 *   - a manifest or example has no discovery metadata, or too little to search by;
 *   - a near-neighbour names an unknown component or gives no reason to choose;
 *   - a component's own id, name or task phrase does not lead back to it through discover;
 *   - a component has no gallery story or is not loaded by the gallery preview;
 *   - a pattern has no gallery story;
 *   - the README does not name a component;
 *   - a manifest, example or guide says a shipped component has not shipped.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { rawCatalog, discover, getIndex } from "../mcp/catalog.mjs";
import { indexMarkdown } from "../mcp/discovery.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { manifests, examples } = rawCatalog();
const ids = new Set(Object.keys(manifests));
const errors = [];

/* ---- metadata present and usable ---- */
for (const m of Object.values(manifests)) {
  const d = m.discovery;
  if (!d) { errors.push(`${m.id}: manifest has no "discovery" block`); continue; }
  if (!Array.isArray(d.aliases) || d.aliases.length < 2) errors.push(`${m.id}: discovery.aliases needs at least 2 other names`);
  if (!Array.isArray(d.tasks) || d.tasks.length < 2) errors.push(`${m.id}: discovery.tasks needs at least 2 task phrases`);
  if (!Array.isArray(d.neighbors) || !d.neighbors.length) errors.push(`${m.id}: discovery.neighbors needs at least 1 near neighbour`);
  for (const n of d.neighbors ?? []) {
    if (!ids.has(n.id)) errors.push(`${m.id}: neighbour "${n.id}" is not a shipped component`);
    if (n.id === m.id) errors.push(`${m.id}: lists itself as a neighbour`);
    if (!n.choose || n.choose.length < 20) errors.push(`${m.id}: neighbour "${n.id}" needs a "choose" sentence`);
  }
}
for (const e of Object.values(examples)) {
  const d = e.discovery;
  if (!d) { errors.push(`pattern ${e.id}: example has no "discovery" block`); continue; }
  if (!Array.isArray(d.aliases) || d.aliases.length < 2) errors.push(`pattern ${e.id}: discovery.aliases needs at least 2 other names`);
  if (!Array.isArray(d.tasks) || !d.tasks.length) errors.push(`pattern ${e.id}: discovery.tasks needs at least 1 task phrase`);
  for (const u of e.uses ?? []) if (!ids.has(u)) errors.push(`pattern ${e.id}: uses unknown component "${u}"`);
}

/* ---- no other name may hijack another entry's own id or name ---- */
const fold = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, "");
const owners = new Map();
for (const m of Object.values(manifests)) for (const n of [m.id, m.name]) owners.set(fold(n), m.id);
for (const m of Object.values(manifests)) for (const a of m.discovery?.aliases ?? []) {
  const o = owners.get(fold(a));
  if (o && o !== m.id) errors.push(`${m.id}: alias "${a}" is the name of ${o}; pick a different other name`);
}

/* ---- discoverable through the same matcher MCP uses ----
 * An entry's own aliases and task phrases always mention it, so these checks
 * prove the matcher indexes every field and that each task phrase is
 * distinctive (another entry must not outrank its owner); they do not judge
 * whether the phrases are good. The no-names matrix in verify-mcp does that. */
if (!errors.length) {
  for (const m of Object.values(manifests)) {
    for (const q of [m.id, m.name]) {
      const r = discover(q);
      if (r.matches[0]?.id !== m.id || r.verdict !== "exact") errors.push(`${m.id}: discover("${q}") gives ${r.verdict} ${r.matches[0]?.id ?? "nothing"}, not an exact hit`);
    }
    for (const a of m.discovery.aliases) {
      const r = discover(a, { limit: 50 });
      if (!r.matches.some((x) => x.id === m.id)) errors.push(`${m.id}: its alias "${a}" does not find it`);
    }
    for (const t of m.discovery.tasks) {
      const r = discover(t, { limit: 50 });
      const at = r.matches.findIndex((x) => x.id === m.id);
      if (at < 0 || at > 2) errors.push(`${m.id}: its task "${t}" ranks it ${at < 0 ? "nowhere" : at + 1} (must be top 3)`);
    }
  }
  for (const e of Object.values(examples)) {
    const r = discover(e.title, { limit: 50 });
    if (!r.matches.some((x) => x.id === e.id)) errors.push(`pattern ${e.id}: its title does not find it`);
    for (const t of e.discovery.tasks) {
      const r2 = discover(t, { limit: 50 });
      if (!r2.matches.some((x) => x.id === e.id)) errors.push(`pattern ${e.id}: its task "${t}" does not find it`);
    }
  }
}

/* ---- gallery and docs ---- */
const { COMPONENT_STORIES, PATTERN_STORIES } = await import(pathToFileURL(join(root, "gallery", "stories.js")).href);
const preview = readFileSync(join(root, "gallery", "preview.html"), "utf8");
const readme = readFileSync(join(root, "README.md"), "utf8");
for (const m of Object.values(manifests)) {
  if (!COMPONENT_STORIES[m.id]?.length) errors.push(`${m.id}: no gallery story in gallery/stories.js`);
  for (const f of m.files ?? []) {
    if ((f.type === "css" || f.type === "script") && !preview.includes(`/${f.path}`)) errors.push(`${m.id}: gallery/preview.html does not load ${f.path}`);
  }
  if (!readme.includes(m.name)) errors.push(`${m.id}: README.md does not name "${m.name}"`);
}
for (const e of Object.values(examples)) {
  if (!PATTERN_STORIES[e.id]) errors.push(`pattern ${e.id}: no gallery story in gallery/stories.js`);
}
for (const id of Object.keys(COMPONENT_STORIES)) if (!ids.has(id)) errors.push(`gallery story "${id}" has no component manifest`);

/* ---- no guidance calls a shipped component unshipped ---- */
// e.g. Select once said "that's Combobox (not yet shipped)" after Combobox shipped,
// sending agents to build what already exists.
const docs = ["README.md", "AGENTS.md", "docs/overview.md", "docs/accessibility.md", "docs/connect-mcp.md", "docs/install-into-project.md"];
const texts = [
  ...Object.values(manifests).map((m) => [`components/${m.id}/manifest.json`, JSON.stringify(m)]),
  ...Object.values(examples).map((e) => [`examples/${e.id}.json`, JSON.stringify(e)]),
  ...docs.map((p) => [p, readFileSync(join(root, p), "utf8")])
];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
for (const m of Object.values(manifests)) {
  const stale = new RegExp(`\\b${esc(m.name)}\\s*\\((?:not (?:yet )?shipped|not available yet|coming soon)\\)|\\b${esc(m.name)} (?:has not|hasn't|is not yet|isn't yet) (?:shipped|available)`, "i");
  for (const [p, t] of texts) if (stale.test(t)) errors.push(`${p}: says ${m.name} has not shipped, but components/${m.id} ships`);
}

if (errors.length) {
  console.error("[discovery] parity check failed:");
  for (const e of errors) console.error("  - " + e);
  process.exit(1);
}

/* ---- outputs ---- */
const index = getIndex();
mkdirSync(join(root, "dist"), { recursive: true });
writeFileSync(join(root, "dist", "discovery-index.json"), JSON.stringify(index, null, 2) + "\n", "utf8");
writeFileSync(join(root, "docs", "component-index.md"), indexMarkdown(index), "utf8");
console.log(`[discovery] ${index.counts.components} components and ${index.counts.patterns} patterns indexed; every one found by id, name, aliases and task phrases, has a gallery story and is named in the README.`);
console.log(`[discovery] wrote dist/discovery-index.json and docs/component-index.md`);
