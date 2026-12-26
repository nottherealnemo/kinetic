#!/usr/bin/env node
/**
 * Walk components/<id>/manifest.json, validate against the token set, and
 * produce two deterministic outputs:
 *   dist/registry.json        - full catalog, one object per component
 *   dist/registry.index.json  - compact index for fast list/search
 *
 * The output shape is the one the MCP server reads: every record has
 * description (aliased from the manifest's summary), a flat `dependencies`
 * array of component ids, `defaults` pulled from variants, a `props`
 * array, and `dos` / `donts` arrays.
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DESIGN_GUIDANCE } from "../mcp/design-guidance.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const componentsDir = join(root, "components");
const outDir = join(root, "dist");
mkdirSync(outDir, { recursive: true });

const tokensPath = join(outDir, "tokens.json");
if (!existsSync(tokensPath)) {
  console.error("[registry] dist/tokens.json missing. Run `npm run build:tokens` first.");
  process.exit(1);
}
const tokens = JSON.parse(readFileSync(tokensPath, "utf8"));
const knownSemantic  = new Set(Object.keys(tokens.semantic.light));
const knownPrimitive = new Set(Object.keys(tokens.primitive));
const knownComponent = new Set();
for (const [name, section] of Object.entries(tokens.component)) {
  for (const key of Object.keys(section)) knownComponent.add(`${name}.${key}`);
}

const errors = [];
const warnings = [];
const manifests = [];

const ids = readdirSync(componentsDir)
  .filter((n) => !n.startsWith("_") && !n.startsWith(".") && statSync(join(componentsDir, n)).isDirectory())
  .sort();

for (const id of ids) {
  const mfPath = join(componentsDir, id, "manifest.json");
  if (!existsSync(mfPath)) { errors.push(`${id}: no manifest.json`); continue; }
  let m;
  try { m = JSON.parse(readFileSync(mfPath, "utf8")); }
  catch (e) { errors.push(`${id}: invalid JSON (${e.message})`); continue; }

  if (m.id !== id)                                errors.push(`${id}: manifest id "${m.id}" does not match folder`);
  if (!/^[a-z][a-z0-9-]*$/.test(m.id ?? ""))      errors.push(`${id}: id must be kebab-case`);
  if (!/^\d+\.\d+\.\d+$/.test(m.version ?? ""))   errors.push(`${id}: version must be semver major.minor.patch`);
  for (const key of ["name", "category", "summary", "dependencies", "variants", "accessibility"]) {
    if (!(key in m)) errors.push(`${id}: missing required field "${key}"`);
  }

  for (const t of m.dependencies?.tokens ?? []) {
    if (knownSemantic.has(t) || knownPrimitive.has(t) || knownComponent.has(t)) continue;
    warnings.push(`${id}: token "${t}" is neither semantic, primitive nor component`);
  }
  for (const f of m.files ?? []) {
    const p = join(root, f.path);
    if (!existsSync(p)) errors.push(`${id}: declared file ${f.path} is missing`);
  }

  manifests.push(m);
}

const idSet = new Set(manifests.map((m) => m.id));
for (const m of manifests) {
  for (const dep of m.dependencies?.components ?? []) {
    if (dep === m.id)    errors.push(`${m.id}: self-dependency`);
    if (!idSet.has(dep)) errors.push(`${m.id}: depends on unknown component "${dep}"`);
  }
}

if (errors.length) {
  console.error("[registry] validation failed:");
  for (const e of errors) console.error("  - " + e);
  process.exit(1);
}
if (warnings.length) {
  console.warn("[registry] warnings:");
  for (const w of warnings) console.warn("  - " + w);
}

/* -------- shape each record for the MCP server -------- */

function toRecord(m) {
  const variants = m.variants ?? {};
  const defaults = {};
  for (const [name, spec] of Object.entries(variants)) {
    if (spec && typeof spec === "object" && "default" in spec) defaults[name] = spec.default;
  }

  const propsArr = [];
  for (const [name, spec] of Object.entries(m.props ?? {})) {
    propsArr.push({
      name,
      type: spec.type ?? "string",
      required: !!spec.required,
      default: spec.default ?? null,
      enum: spec.values ?? undefined,
      description: spec.notes ?? ""
    });
  }

  const tokenUsage = classifyTokens(m.dependencies?.tokens ?? []);

  return {
    id: m.id,
    name: m.name,
    version: m.version,
    status: m.stable ? "stable" : "preview",
    category: m.category,
    description: m.summary,
    tags: m.tags ?? [],
    dependencies: m.dependencies?.components ?? [],
    tokenUsage,
    variants,
    defaults,
    props: propsArr,
    selectors: m.selectors ?? {},
    files: m.files ?? [],
    examples: m.examples ?? [],
    dos: m.do ?? [],
    donts: m.dont ?? [],
    accessibility: m.accessibility ?? {},
    recommendedWith: m.recommendedWith ?? []
  };
}

function classifyTokens(paths) {
  const out = { semantic: [], primitive: [], component: [] };
  for (const p of paths) {
    if (knownSemantic.has(p))  out.semantic.push(p);
    else if (knownPrimitive.has(p)) out.primitive.push(p);
    else if (knownComponent.has(p)) out.component.push(p);
  }
  return out;
}

const components = manifests.map(toRecord);

const registry = {
  name: "kinetic",
  version: JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version,
  description: "Kinetic design system registry. Stable component ids, dependency graph, token usage and full component manifests.",
  designGuidance: DESIGN_GUIDANCE,
  tokens: {
    themes: Object.keys(tokens.semantic),
    cssVarPrefix: "--kx-"
  },
  components
};

writeFileSync(join(outDir, "registry.json"), JSON.stringify(registry, null, 2), "utf8");

const index = {
  name: registry.name,
  version: registry.version,
  components: components.map(({ id, name, version, category, status, description, tags, dependencies }) =>
    ({ id, name, version, category, status, description, tags, dependencies }))
};
writeFileSync(join(outDir, "registry.index.json"), JSON.stringify(index, null, 2), "utf8");

console.log(`[registry] ${components.length} components: ${components.map((c) => c.id).join(", ")}`);
