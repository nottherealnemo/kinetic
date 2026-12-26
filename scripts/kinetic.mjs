#!/usr/bin/env node
/**
 * Kinetic project installer (local, vanilla HTML/CSS/JS).
 *
 *   node scripts/kinetic.mjs inspect --project <dir> [--json]
 *   node scripts/kinetic.mjs plan    --project <dir> [--dir kinetic] <id...> [--json]
 *   node scripts/kinetic.mjs apply   --project <dir> [--dir kinetic] <id...> [--json]
 *
 * inspect and plan never write. apply recomputes the plan and writes only if
 * it has no errors and no conflicts: it creates missing files (never
 * overwrites one), then updates kinetic.lock.json. Running apply again with
 * nothing to do writes nothing. Sources come only from this checkout; there
 * is no network access, no registry URL and no install script.
 *
 * Exit codes: 0 ok, 1 bad usage or unsafe input, 2 conflicts (nothing written).
 */
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, writeFileSync, writeSync } from "node:fs";
import { dirname, join } from "node:path";
import { InstallError, KINETIC_ROOT, LOCKFILE, inspect, loadRegistry, nextLock, plan, projectRoot, readLock, safePath } from "../installer/core.mjs";

const USAGE = `usage:
  kinetic inspect --project <dir> [--json]
  kinetic plan    --project <dir> [--dir <folder>] <component-id...> [--json]
  kinetic apply   --project <dir> [--dir <folder>] <component-id...> [--json]`;

function parse(argv) {
  const [command, ...rest] = argv;
  const out = { command, ids: [], json: false };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--json") out.json = true;
    else if (a === "--project" || a === "--dir") { if (!rest[i + 1]) throw new InstallError(`${a} needs a value`); out[a.slice(2)] = rest[++i]; }
    else if (a.startsWith("--")) throw new InstallError(`unknown option ${a} (there is deliberately no --force, --registry or --url)`);
    else out.ids.push(a);
  }
  if (!["inspect", "plan", "apply"].includes(command)) throw new InstallError(USAGE);
  if (!out.project) throw new InstallError("--project <dir> is required: name the project to read or change explicitly");
  if (command !== "inspect" && !out.ids.length) throw new InstallError(`${command} needs at least one component id`);
  return out;
}

function printPlan(p) {
  console.log(`Project: ${p.project}`);
  for (const e of p.errors) console.log(`  ERROR  ${e}`);
  if (p.order.length) {
    console.log(`Install order (dependencies first):`);
    for (const s of p.order) console.log(`  ${s.id}@${s.version}${s.installed ? ` (installed: ${s.installed})` : ""} — ${s.reason}`);
    console.log(`Files:`);
    for (const f of p.files) console.log(`  ${f.action.padEnd(13)} ${f.path}${f.note ? `  (${f.note})` : ""}`);
    console.log(p.summary);
  }
  console.log(p.next ?? "");
}

function apply(args) {
  const registry = loadRegistry();
  const p = plan(args.project, args.ids, { installDir: args.dir, registry });
  if (!p.ok) return { code: p.errors.length ? 1 : 2, result: { applied: false, written: [], ...p } };
  const root = projectRoot(args.project);
  const written = [];
  try {
    for (const f of p.files.filter((x) => x.action === "create")) {
      const abs = safePath(root, f.path); // re-checked right before writing
      mkdirSync(dirname(abs), { recursive: true });
      safePath(root, f.path); // no symlink appeared while creating folders
      const fd = openSync(abs, "wx"); // exclusive: fails rather than overwrite
      try { writeSync(fd, readFileSync(sourceOf(f))); } finally { closeSync(fd); }
      written.push(f.path);
    }
  } catch (e) {
    for (const w of written.reverse()) { try { rmSync(safePath(root, w)); } catch {} }
    throw new InstallError(`apply stopped and removed the ${written.length} file(s) it had created: ${e.message}`);
  }
  const before = readLock(root);
  const lock = nextLock(p, registry, before);
  const text = JSON.stringify(lock, null, 2) + "\n";
  const lockPath = safePath(root, LOCKFILE);
  const lockChanged = !existsSync(lockPath) || readFileSync(lockPath, "utf8") !== text;
  if (lockChanged) {
    const tmp = safePath(root, `${LOCKFILE}.tmp`);
    try { writeFileSync(tmp, text, { flag: "wx" }); }
    catch (e) {
      if (e.code === "EEXIST") throw new InstallError(`${LOCKFILE}.tmp exists (left by an interrupted run?). The ${written.length} new file(s) are in place; delete the .tmp file and run apply again to record them.`);
      throw e;
    }
    renameSync(tmp, lockPath);
  }
  return { code: 0, result: { applied: true, written, lockChanged, ...p, next: written.length || lockChanged ? "Installed. Link the CSS and scripts listed in the lockfile from your page." : "Nothing to do: everything requested is already installed." } };
}

const sourceOf = (f) => join(KINETIC_ROOT, f.source);

try {
  const args = parse(process.argv.slice(2));
  if (args.command === "inspect") {
    const r = inspect(args.project);
    if (args.json) console.log(JSON.stringify(r, null, 2));
    else {
      console.log(`Project: ${r.project}`);
      if (!r.lockfile) console.log(r.note);
      else {
        if (r.tokens) console.log(`  tokens   ${r.tokens.path} (${r.tokens.state})`);
        for (const c of r.installed) console.log(`  ${c.id}@${c.version}${c.requested ? "" : " (dependency)"}${c.available && c.available !== c.version ? ` — registry has ${c.available}` : ""}: ${c.files.map((f) => `${f.path} (${f.state})`).join(", ")}`);
      }
    }
    process.exit(0);
  }
  if (args.command === "plan") {
    const p = plan(args.project, args.ids, { installDir: args.dir });
    if (args.json) console.log(JSON.stringify(p, null, 2)); else printPlan(p);
    process.exit(p.ok ? 0 : p.errors.length ? 1 : 2);
  }
  const { code, result } = apply(args);
  if (args.json) console.log(JSON.stringify(result, null, 2));
  else {
    printPlan(result);
    if (result.applied) console.log(`Wrote ${result.written.length} file(s)${result.lockChanged ? ` and updated ${LOCKFILE}` : ""}.`);
    else console.log("Nothing was written.");
  }
  process.exit(code);
} catch (e) {
  if (!(e instanceof InstallError)) throw e;
  console.error(`kinetic: ${e.message}`);
  process.exit(1);
}
