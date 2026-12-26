/**
 * Kinetic installer — read-only half: inventory, dependency resolution and
 * dry-run plans. Used by the CLI (scripts/kinetic.mjs, which alone can apply
 * a plan) and by the MCP server (project_inventory / plan_install, read-only).
 *
 * Source of components: this Kinetic checkout only (components/<id>/ and the
 * built dist/tokens.css and dist/fonts/). There is no network access, no registry URL option
 * and no install script of any kind.
 *
 * Installed layout inside a project (default dir "kinetic"):
 *   <dir>/tokens.css
 *   <dir>/fonts/   the font files tokens.css points at, with their licence
 *   <dir>/components/<id>/<id>.css, <id>.js, and LICENSE-lucide.txt where it draws Lucide icons
 *   kinetic.lock.json   the inventory: what is installed, versions, file hashes
 */
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const KINETIC_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const LOCKFILE = "kinetic.lock.json";
export const LOCKFILE_VERSION = 1;
const ID = /^[a-z][a-z0-9-]*$/;

export class InstallError extends Error {}
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

/* ------------------------------------------------------------------ */
/* Trusted local registry                                              */
/* ------------------------------------------------------------------ */

/** Read every component manifest in this checkout. Sources must stay inside their own folder. */
export function loadRegistry(kineticRoot = KINETIC_ROOT) {
  const componentsDir = join(kineticRoot, "components");
  const pkg = JSON.parse(readFileSync(join(kineticRoot, "package.json"), "utf8"));
  const components = {};
  for (const id of readdirSync(componentsDir).sort()) {
    const folder = join(componentsDir, id);
    if (!statSync(folder).isDirectory() || !existsSync(join(folder, "manifest.json"))) continue;
    const m = JSON.parse(readFileSync(join(folder, "manifest.json"), "utf8"));
    const files = (m.files ?? []).filter((f) => f.type === "css" || f.type === "script" || f.type === "license" || f.type === "asset").map((f) => {
      const src = resolve(kineticRoot, f.path);
      if (!inside(folder, src)) throw new InstallError(`registry: ${id} declares ${f.path}, outside its own folder`);
      if (lstatSync(src).isSymbolicLink()) throw new InstallError(`registry: ${id} file ${f.path} is a symlink`);
      return { type: f.type, name: src.slice(folder.length + 1).split(sep).join("/"), src };
    });
    components[id] = { id, name: m.name, version: m.version, dependencies: m.dependencies?.components ?? [], files };
  }
  const tokens = join(kineticRoot, "dist", "tokens.css");
  const fontsDir = join(kineticRoot, "dist", "fonts");
  const fonts = existsSync(fontsDir) ? readdirSync(fontsDir).sort().map((name) => ({ name, src: join(fontsDir, name) })) : [];
  return { version: pkg.version, components, tokens: existsSync(tokens) ? tokens : null, fonts };
}

/**
 * Order the requested ids and everything they depend on, dependencies first.
 * Rejects malformed and unknown ids and dependency cycles before anything else happens.
 */
export function resolveOrder(registry, ids) {
  const errors = [];
  for (const id of ids) {
    if (!ID.test(id)) errors.push(`"${id}" is not a component id (lowercase letters, digits and hyphens; no paths or URLs)`);
    else if (!registry.components[id]) errors.push(`unknown component "${id}" — call discover / get_index to find the right id`);
  }
  if (errors.length) return { order: [], errors };
  const order = [], state = new Map(), why = new Map();
  const visit = (id, chain) => {
    if (state.get(id) === "done") return;
    if (state.get(id) === "visiting") { errors.push(`dependency cycle: ${[...chain, id].join(" → ")}`); return; }
    const c = registry.components[id];
    if (!c) { errors.push(`${chain.at(-1)} depends on unknown component "${id}"`); return; }
    state.set(id, "visiting");
    for (const d of c.dependencies) {
      if (!why.has(d)) why.set(d, `dependency of ${id}`);
      visit(d, [...chain, id]);
    }
    state.set(id, "done");
    order.push(id);
  };
  for (const id of ids) { why.set(id, "requested"); visit(id, []); }
  return { order: errors.length ? [] : order.map((id) => ({ id, reason: why.get(id) })), errors };
}

/* ------------------------------------------------------------------ */
/* Paths: everything stays inside the project, no symlinks on the way  */
/* ------------------------------------------------------------------ */

function inside(root, p) {
  const r = relative(root, p);
  return r !== "" && !r.startsWith("..") && !isAbsolute(r);
}

/** The project root must be an existing real directory, given explicitly. */
export function projectRoot(dir) {
  if (!dir) throw new InstallError("no project root given (use --project <dir>, or set KINETIC_PROJECT_ROOT for MCP)");
  const abs = resolve(dir);
  if (!existsSync(abs) || !statSync(abs).isDirectory()) throw new InstallError(`project root ${abs} is not an existing directory`);
  if (lstatSync(abs).isSymbolicLink()) throw new InstallError(`project root ${abs} is a symlink; give the real directory`);
  const real = realpathSync.native(abs);
  if (real === realpathSync.native(KINETIC_ROOT) || inside(realpathSync.native(KINETIC_ROOT), real)) {
    throw new InstallError(`project root ${real} is the Kinetic checkout itself; install into a separate project`);
  }
  return real;
}

/**
 * Resolve a project-relative path safely: no absolute paths, no "..", nothing
 * outside the root, and no existing symlink or junction anywhere on the way.
 */
export function safePath(root, rel) {
  if (typeof rel !== "string" || !rel || isAbsolute(rel) || /^[a-zA-Z]:/.test(rel) || rel.includes("\0")) {
    throw new InstallError(`unsafe path "${rel}": must be relative to the project root`);
  }
  const parts = rel.split(/[\\/]+/);
  if (parts.some((p) => p === ".." || p === ".")) throw new InstallError(`unsafe path "${rel}": no "." or ".." segments`);
  const abs = resolve(root, ...parts);
  if (!inside(root, abs)) throw new InstallError(`unsafe path "${rel}": outside the project root`);
  let cur = root;
  for (const p of parts) {
    cur = join(cur, p);
    if (!existsSync(cur) && !isLink(cur)) break;
    if (isLink(cur)) throw new InstallError(`unsafe path "${rel}": ${relative(root, cur)} is a symlink or junction`);
  }
  return abs;
}
function isLink(p) { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } }

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

export function readLock(root) {
  const p = safePath(root, LOCKFILE);
  if (!existsSync(p)) return null;
  let lock;
  try { lock = JSON.parse(readFileSync(p, "utf8")); } catch (e) { throw new InstallError(`${LOCKFILE} is not valid JSON (${e.message}); fix or remove it by hand`); }
  if (lock?.lockfileVersion !== LOCKFILE_VERSION || typeof lock.components !== "object") throw new InstallError(`${LOCKFILE} has an unknown format`);
  return lock;
}

const fileState = (root, path, expected) => {
  const abs = safePath(root, path);
  if (!existsSync(abs)) return "missing";
  return sha256(readFileSync(abs)) === expected ? "unchanged" : "modified";
};

/** What is installed in the project, file by file, and what the registry now offers. */
export function inspect(dir, registry = loadRegistry()) {
  const root = projectRoot(dir);
  const lock = readLock(root);
  if (!lock) return { project: root, lockfile: null, installed: [], note: `No ${LOCKFILE}: nothing installed by Kinetic yet. Use plan to see what an install would do.` };
  const installed = Object.entries(lock.components).sort(([a], [b]) => a.localeCompare(b)).map(([id, c]) => ({
    id, version: c.version, requested: c.requested, dependencies: c.dependencies,
    available: registry.components[id]?.version ?? null,
    files: c.files.map((f) => ({ path: f.path, state: fileState(root, f.path, f.sha256) }))
  }));
  const tokens = lock.tokens ? { path: lock.tokens.path, state: fileState(root, lock.tokens.path, lock.tokens.sha256) } : null;
  const fonts = (lock.fonts ?? []).map((f) => ({ path: f.path, state: fileState(root, f.path, f.sha256) }));
  return { project: root, lockfile: LOCKFILE, kinetic: lock.kinetic, dir: lock.dir, tokens, fonts, installed };
}

/* ------------------------------------------------------------------ */
/* Dry-run plan                                                        */
/* ------------------------------------------------------------------ */

/**
 * Exactly what an install of `ids` would do, without writing anything:
 * dependency order, versions, every target path with its action, conflicts
 * and errors. `ok` is true only when apply may proceed.
 */
export function plan(dir, ids, { installDir, registry = loadRegistry() } = {}) {
  const root = projectRoot(dir);
  const errors = [];
  const lock = (() => { try { return readLock(root); } catch (e) { errors.push(e.message); return undefined; } })();
  const base = installDir ?? lock?.dir ?? "kinetic";
  if (lock && installDir && installDir !== lock.dir) errors.push(`this project installs into "${lock.dir}" (from ${LOCKFILE}); --dir "${installDir}" would split it`);
  try { safePath(root, base); } catch (e) { errors.push(e.message); }
  if (!registry.tokens) errors.push("dist/tokens.css is missing in the Kinetic checkout; run npm run build there first");
  if (!registry.fonts.length) errors.push("dist/fonts is missing in the Kinetic checkout; run npm run build there first");
  const { order, errors: orderErrors } = resolveOrder(registry, [...new Set(ids)]);
  errors.push(...orderErrors);
  if (errors.length) return { ok: false, project: root, dir: base, requested: ids, order: [], files: [], conflicts: [], errors };

  const files = [];
  const entry = (owner, src, rel, tracked) => {
    let abs;
    try { abs = safePath(root, rel); } catch (e) { errors.push(e.message); return; }
    const want = sha256(readFileSync(src));
    const f = { component: owner, path: rel, source: relative(KINETIC_ROOT, src).split(sep).join("/"), sha256: want };
    if (!existsSync(abs)) {
      f.action = "create";
      if (tracked) f.note = "recorded as installed but missing; it will be restored";
    } else if (!statSync(abs).isFile()) {
      f.action = "conflict"; f.note = "a folder or other non-file is in the way";
    } else {
      const have = sha256(readFileSync(abs));
      if (have === want) f.action = "present";
      else if (tracked && tracked.sha256 === want) { f.action = "modified-kept"; f.note = "edited in this project since install; kept as is"; }
      else { f.action = "conflict"; f.note = tracked ? "installed from a different version and the registry file differs; overwriting would lose it" : "a different file already exists here and Kinetic never overwrites"; }
    }
    files.push(f);
  };
  const trackedFile = (path) => {
    if (!lock) return null;
    if (lock.tokens?.path === path) return lock.tokens;
    for (const f of lock.fonts ?? []) if (f.path === path) return f;
    for (const c of Object.values(lock.components)) for (const f of c.files) if (f.path === path) return f;
    return null;
  };
  const tokensPath = `${base}/tokens.css`;
  entry("tokens", registry.tokens, tokensPath, trackedFile(tokensPath));
  for (const f of registry.fonts) { const p = `${base}/fonts/${f.name}`; entry("fonts", f.src, p, trackedFile(p)); }
  const steps = order.map(({ id, reason }) => {
    const c = registry.components[id];
    for (const f of c.files) { const p = `${base}/components/${id}/${f.name}`; entry(id, f.src, p, trackedFile(p)); }
    const had = lock?.components?.[id];
    return { id, version: c.version, installed: had?.version ?? null, reason, dependencies: c.dependencies };
  });
  const conflicts = files.filter((f) => f.action === "conflict");
  const writes = files.filter((f) => f.action === "create").length;
  return {
    ok: !errors.length && !conflicts.length,
    project: root, dir: base, lockfile: LOCKFILE, requested: ids, order: steps, files, conflicts, errors,
    summary: `${steps.length} component(s) in dependency order; ${writes} file(s) to create, ${files.filter((f) => f.action === "present").length} already present, ${files.filter((f) => f.action === "modified-kept").length} modified and kept, ${conflicts.length} conflict(s).`,
    next: errors.length || conflicts.length
      ? "Resolve the conflicts or errors by hand (Kinetic never overwrites); then plan again."
      : `To install, run: node "${join(KINETIC_ROOT, "scripts", "kinetic.mjs")}" apply --project "${root}" ${ids.join(" ")}`
  };
}

/** The lockfile content an applied plan leads to (deterministic; no timestamps). */
export function nextLock(planResult, registry, previous) {
  const lock = previous ? structuredClone(previous) : { lockfileVersion: LOCKFILE_VERSION, kinetic: registry.version, dir: planResult.dir, tokens: null, fonts: [], components: {} };
  lock.kinetic = registry.version;
  const t = planResult.files.find((f) => f.component === "tokens");
  lock.tokens = { path: t.path, sha256: t.sha256 };
  lock.fonts = planResult.files.filter((f) => f.component === "fonts").map((f) => ({ path: f.path, sha256: f.sha256 }));
  for (const step of planResult.order) {
    const old = lock.components[step.id];
    lock.components[step.id] = {
      version: step.version,
      requested: Boolean(old?.requested) || planResult.requested.includes(step.id),
      dependencies: step.dependencies,
      files: planResult.files.filter((f) => f.component === step.id).map((f) => ({ path: f.path, sha256: f.sha256 }))
    };
  }
  lock.components = Object.fromEntries(Object.entries(lock.components).sort(([a], [b]) => a.localeCompare(b)));
  return lock;
}
