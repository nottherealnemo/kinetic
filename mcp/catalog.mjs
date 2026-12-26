/**
 * Catalog — loads tokens, raw component manifests and composed examples
 * into memory, validates them at load, and exposes deterministic
 * lookup/search/recommend helpers.
 *
 * `get_component` returns the full manifest (not the summary record) so
 * agents see the authoritative source: variants with values and defaults,
 * props, examples, accessibility notes, do/don't lists.
 */
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildIndex, discover as discoverIn, rank as rankIn } from "./discovery.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const paths = {
  tokens:     join(root, "dist", "tokens.json"),
  components: join(root, "components"),
  examples:   join(root, "examples")
};

function must(file) {
  if (!existsSync(file)) {
    throw new Error(
      `Catalog bootstrap: ${file} is missing. ` +
      `Run \`npm run build\` first — it generates dist/tokens.json.`
    );
  }
  return readFileSync(file, "utf8");
}

const tokens = JSON.parse(must(paths.tokens));

/* -------- load manifests -------- */
const manifests = {};
if (existsSync(paths.components)) {
  for (const id of readdirSync(paths.components).sort()) {
    if (id.startsWith("_") || id.startsWith(".")) continue;
    const dir = join(paths.components, id);
    if (!statSync(dir).isDirectory()) continue;
    const mfPath = join(dir, "manifest.json");
    if (!existsSync(mfPath)) continue;
    const m = JSON.parse(readFileSync(mfPath, "utf8"));
    if (m.id !== id) throw new Error(`Manifest id "${m.id}" does not match folder "${id}"`);
    manifests[id] = m;
  }
}

/* -------- validate dependency graph -------- */
for (const m of Object.values(manifests)) {
  for (const dep of m.dependencies?.components ?? []) {
    if (!manifests[dep]) throw new Error(`${m.id} depends on unknown component "${dep}"`);
  }
}

/* -------- load composed examples -------- */
const examples = {};
if (existsSync(paths.examples)) {
  for (const f of readdirSync(paths.examples)) {
    const p = join(paths.examples, f);
    if (statSync(p).isFile() && f.endsWith(".json")) {
      const ex = JSON.parse(readFileSync(p, "utf8"));
      if (!ex.id) throw new Error(`Example ${f} is missing an id`);
      examples[ex.id] = ex;
    }
  }
}

/* -------- discovery index (components + patterns) -------- */
const index = buildIndex(manifests, examples);

/** The full discovery index, or only components / patterns. */
export function getIndex(kind = "all") {
  const copy = structuredClone({ ...index });
  if (kind === "components") delete copy.patterns;
  if (kind === "patterns") delete copy.components;
  return copy;
}

/** Search components and patterns from everyday phrasing; see mcp/discovery.mjs. */
export function discover(query, opts) {
  return discoverIn(index, query, opts);
}

/** Raw manifests and examples, for build-time checks. */
export function rawCatalog() {
  return { manifests: structuredClone(manifests), examples: structuredClone(examples) };
}

/* -------- helpers -------- */

const compact = (m) => ({
  id:       m.id,
  name:     m.name,
  version:  m.version,
  category: m.category,
  summary:  m.summary,
  tags:     m.tags ?? [],
  dependencies: m.dependencies?.components ?? []
});

export function listComponents() {
  return Object.values(manifests)
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(compact);
}

export function searchComponents(query, { limit = 20 } = {}) {
  const q = String(query ?? "").trim().toLowerCase();
  if (!q) return [];
  const terms = q.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const m of Object.values(manifests)) {
    const hay = [
      m.id, m.name, m.summary, m.category, ...(m.tags ?? []), ...(m.discovery?.aliases ?? [])
    ].join(" ").toLowerCase();
    let score = 0;
    for (const t of terms) {
      if (!hay.includes(t)) { score = 0; break; }
      score += 1;
      if (m.id === t || m.name.toLowerCase() === t) score += 5;
      if ((m.tags ?? []).some((tag) => tag.toLowerCase() === t)) score += 3;
      if ((m.tags ?? []).some((tag) => tag.toLowerCase().includes(t))) score += 1;
    }
    if (score > 0) scored.push({ score, m });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.m.id.localeCompare(b.m.id))
    .slice(0, limit)
    .map(({ m }) => compact(m));
}

export function getComponent(id) {
  const m = manifests[id];
  return m ? structuredClone(m) : null;
}

export function listTokens() {
  return {
    primitive: tokens.primitive,
    semantic:  tokens.semantic,
    component: tokens.component
  };
}

export function resolveToken(path) {
  const p = String(path ?? "").trim();
  if (!p) return null;
  const cssVar = (s) => `--kx-${s.replace(/\./g, "-")}`;

  if (tokens.semantic.light[p] !== undefined || tokens.semantic.dark[p] !== undefined) {
    return {
      path: p,
      layer: "semantic",
      cssVar: cssVar(p),
      values: {
        light: tokens.semantic.light[p] ?? null,
        dark:  tokens.semantic.dark[p]  ?? null
      }
    };
  }
  if (tokens.primitive[p] !== undefined) {
    return { path: p, layer: "primitive", cssVar: cssVar(p), value: tokens.primitive[p] };
  }
  const [head, ...rest] = p.split(".");
  if (head && tokens.component[head] && rest.length) {
    const key = rest.join(".");
    const section = tokens.component[head];
    if (section[key] !== undefined) {
      const out = {
        path: p,
        layer: "component",
        cssVar: `--kx-${head}-${key.replace(/\./g, "-")}`,
        value: section[key]
      };
      // An alias of a theme value: the CSS follows the theme, so report both.
      const alias = tokens.componentAlias?.[p];
      if (alias) {
        out.aliasOf = alias;
        out.values = { light: tokens.semantic.light[alias] ?? tokens.primitive[alias] ?? null, dark: tokens.semantic.dark[alias] ?? tokens.primitive[alias] ?? null };
      }
      return out;
    }
  }
  return null;
}

/**
 * Legacy recommend_components, answered by the canonical discovery search so
 * the two tools agree (same aliases, phrases, typo rules and stop words):
 *  1. components discover() finds for the task (none when it says "missing",
 *     so an unsupported request gets no unrelated controls);
 *  2. the components a matching pattern composes (a sign-up form → Card,
 *     Input, Button…), because recommend is for building a screen;
 *  3. other components that score at least half as well as the best one.
 * When the pattern matches better than any single component, step 1 keeps
 * only components that match in their own right (at least half its score).
 * Output shape is unchanged: [{ id, name, summary, score, why }].
 */
export function recommendComponents(task, { limit = 5 } = {}) {
  const query = String(task ?? "").trim();
  if (!query) return [];
  const { scored } = rankIn(index, query, "component");
  const byId = new Map(scored.map((s) => [s.x.e.id, s]));
  const why = new Map();
  const direct = discoverIn(index, query, { kind: "component", limit: 10 });
  const pattern = discoverIn(index, query, { kind: "pattern", limit: 1 });
  // Only a pattern that covers most of the task, or whose own name or other
  // name is in it ("Make an API key management screen where ..."); a stray
  // shared word ("saving", "delete") must not pull in a whole screen's components.
  const p = pattern.verdict !== "missing" ? pattern.matches[0] : null;
  const named = p ? rankIn(index, query, "pattern").scored.find((s) => s.x.e.id === p.id)?.named : false;
  const composed = p && p.score >= 19 && (p.coverage >= 0.6 || named) ? (examples[p.id]?.uses ?? []).filter((id) => manifests[id]) : [];
  // When the whole screen matches better ("sign up form"), drop weak direct hits
  // (Card, Checkbox for "sign up"), but keep parts asked for by name ("…and a destructive dialog").
  const patternScore = composed.length ? p.score : 0;
  const directIds = direct.verdict === "missing" ? [] :
    direct.matches.filter((m) => m.score >= patternScore / 2).map((m) => { why.set(m.id, m.evidence.join("; ")); return m.id; });
  for (const id of composed) if (!why.has(id)) why.set(id, `Composed in the "${p.name}" pattern (get_example ${p.id})`);
  const floor = Math.max(10, (scored[0]?.score ?? 0) / 2);
  const fill = directIds.length || composed.length
    ? scored.filter((s) => s.score >= floor && s.coverage >= 0.2).map((s) => { const id = s.x.e.id; if (!why.has(id)) why.set(id, s.evidence.join("; ")); return id; })
    : [];
  return [...new Set([...directIds, ...composed, ...fill])].slice(0, limit).map((id) => {
    const m = manifests[id];
    return { id, name: m.name, summary: m.summary, score: byId.get(id)?.score ?? 0, why: why.get(id) || m.summary.split(".")[0] + "." };
  });
}

export function listExamples() {
  return Object.values(examples)
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((e) => ({ id: e.id, title: e.title, uses: e.uses }));
}

export function getExample(id) {
  return examples[id] ? structuredClone(examples[id]) : null;
}
