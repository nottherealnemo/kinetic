#!/usr/bin/env node
/**
 * Installer, end to end, on fresh vanilla fixtures (made in the OS temp
 * folder and removed afterwards; nothing outside them is written).
 *
 *  1. Safety before writing: unknown ids, path-like ids, URLs, out-of-root
 *     --dir, symlinked folders, the Kinetic checkout itself, dependency
 *     cycles (synthetic registry), and an unknown option such as --force.
 *  2. A fresh project: inspect (nothing) → plan (exact paths, transitive
 *     dependency order, versions) → apply → files and lockfile → inspect.
 *  3. The installed components work: headless Edge (fresh throwaway profile)
 *     renders the project's own page; the command palette (which needs
 *     Dialog, which needs Button) opens, filters and closes.
 *  4. Rerun: apply again writes nothing (lockfile bytes and file times unchanged).
 *     4b. A fresh Alert Dialog install, inside an iframe, at 1280, 1920, 390 and 320:
 *     Tab and Shift+Tab stay in the modal past trailing actions hidden by CSS
 *     visibility (direct or inherited) or the hidden attribute, including on a
 *     Kinetic button; hidden on .kx-btn hides it, toggles both ways (also while
 *     a dialog is open) and leaves normal and disabled buttons unchanged.
 *  5. Conflict: a different existing file blocks the install; nothing is
 *     written, the file is unchanged and the lockfile untouched.
 *  6. Edited files are kept: a local edit survives a rerun and shows as modified.
 *  7. MCP: project_inventory / plan_install read the configured project and
 *     write nothing; without a configured root they refuse cleanly.
 *  8. A second project installs Input Group alone: Field, Input and Button
 *     come with it; the page validates, reveals, clears and fits 390 / 320.
 * 10. Lucide icons in a fresh install: LICENSE-lucide.txt ships with every
 *     component that draws one; under a self-only CSP every icon is official,
 *     aria-hidden, sized and coloured by CSS at 1280 / 390 / 320 in light and
 *     dark, taps on icons still work and focus stays visible.
 */
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveOrder } from "../installer/core.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(root, "scripts", "kinetic.mjs");
/** Installed with tokens.css every time: the font files it points at and their licence. */
const FONTS = ["LICENSE-hanken-grotesk.txt", "hanken-grotesk-latin-ext.woff2", "hanken-grotesk-latin.woff2", "hanken-grotesk-vietnamese.woff2"].map((f) => `kinetic/fonts/${f}`);
let pass = 0, fail = 0;
const check = (label, ok, detail = "") => { ok ? pass++ : fail++; console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? " — " + detail : ""}`); };
const temps = [];
const fresh = (name) => { const d = mkdtempSync(join(tmpdir(), `kinetic-${name}-`)); temps.push(d); return d; };
const children = [];
process.on("exit", () => { for (const c of children) { try { c.kill(); } catch {} } for (const d of temps) { try { rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch {} } });

const run = (...args) => {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8" });
  let json = null; try { json = JSON.parse(r.stdout); } catch {}
  return { code: r.status, out: r.stdout, err: r.stderr, json };
};
const snapshot = (dir) => {
  const out = {};
  const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); const s = statSync(p); if (s.isDirectory()) walk(p); else out[p.slice(dir.length + 1).replace(/\\/g, "/")] = { bytes: readFileSync(p, "utf8"), mtime: s.mtimeMs }; } };
  walk(dir);
  return out;
};
const vanilla = (dir) => writeFileSync(join(dir, "index.html"), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Fixture</title>
  <link rel="stylesheet" href="kinetic/tokens.css">
  <link rel="stylesheet" href="kinetic/components/button/button.css">
  <link rel="stylesheet" href="kinetic/components/dialog/dialog.css">
  <link rel="stylesheet" href="kinetic/components/command-palette/command-palette.css">
  <script type="module" src="kinetic/components/dialog/dialog.js"></script>
  <script type="module" src="kinetic/components/command-palette/command-palette.js"></script>
</head>
<body style="padding:24px">
  <button id="open" class="kx-btn" data-intent="secondary" data-opens="#cmd">Search commands</button>
  <dialog id="cmd" class="kx-command-palette" data-kx-command-palette data-shortcut="k" aria-label="Command palette">
    <div class="kx-command-palette-panel">
      <input class="kx-command-palette-input" type="text" role="combobox" aria-expanded="true" aria-controls="cmd-list" aria-autocomplete="list" aria-label="Search commands" autocomplete="off" autofocus>
      <div id="cmd-list" class="kx-command-palette-list" role="listbox" aria-label="Commands">
        <div class="kx-command-palette-item" role="option" data-command="projects"><span class="kx-command-palette-item-label">Projects</span></div>
        <div class="kx-command-palette-item" role="option" data-command="invite" data-keywords="team"><span class="kx-command-palette-item-label">Invite teammate</span></div>
      </div>
      <p class="kx-command-palette-empty" role="status" hidden>No commands match “<span data-query></span>”.</p>
    </div>
  </dialog>
</body>
</html>
`);

console.log("\n[1] unsafe input is rejected before anything is written");
{
  const p = fresh("safety"); vanilla(p);
  const before = JSON.stringify(snapshot(p));
  const cases = [
    [["plan", "--project", p, "no-such-thing"], /unknown component "no-such-thing"/, "an unknown id"],
    [["plan", "--project", p, "../popover"], /not a component id/, "a path-like id"],
    [["plan", "--project", p, "https://example.com/popover.json"], /not a component id/, "a URL"],
    [["apply", "--project", p, "--dir", "../outside", "popover"], /unsafe path/, "a --dir outside the project"],
    [["apply", "--project", p, "--dir", "C:/elsewhere", "popover"], /unsafe path/, "an absolute --dir"],
    [["apply", "--project", root, "popover"], /Kinetic checkout itself/, "the Kinetic checkout as the project"],
    [["apply", "--project", p, "--force", "popover"], /unknown option --force/, "a --force option (there is none)"],
    [["apply", "--project", p, "--registry", "http://x", "popover"], /unknown option --registry/, "a --registry option (there is none)"],
    [["apply", "popover"], /--project <dir> is required/, "no explicit --project"]
  ];
  for (const [args, re, what] of cases) {
    const r = run(...args);
    check(`rejects ${what} (exit ${r.code})`, r.code === 1 && re.test(r.err + r.out), (r.err + r.out).slice(0, 200));
  }
  // A folder on the install path that links elsewhere must stop the install.
  const outside = fresh("outside");
  symlinkSync(outside, join(p, "kinetic"), "junction");
  const r = run("apply", "--project", p, "popover");
  check("rejects a symlink / junction on the install path and writes nothing through it",
    r.code === 1 && /symlink or junction/.test(r.err + r.out) && readdirSync(outside).length === 0, (r.err + r.out).slice(0, 200));
  rmSync(join(p, "kinetic"), { recursive: false, force: true });
  check("the project is exactly as it was after every rejected command", JSON.stringify(snapshot(p)) === before);
  // Cycles can't be built from the shipped manifests, so check the resolver directly.
  const reg = { components: { a: { id: "a", dependencies: ["b"] }, b: { id: "b", dependencies: ["c"] }, c: { id: "c", dependencies: ["a"] } } };
  const cyc = resolveOrder(reg, ["a"]);
  check("a dependency cycle is reported with its path and yields no order", cyc.order.length === 0 && /cycle: a → b → c → a/.test(cyc.errors.join()), cyc.errors.join());
  const ok = resolveOrder({ components: { x: { id: "x", dependencies: ["y"] }, y: { id: "y", dependencies: [] } } }, ["x", "y"]);
  check("dependencies come before what needs them, each once", JSON.stringify(ok.order.map((o) => o.id)) === '["y","x"]');
}


console.log("\n[gradient artwork] install binary files beside the stylesheet");
{
  const p = fresh("gradient-background");
  const base = "components/gradient-background";
  const source = JSON.parse(readFileSync(join(root, base, "manifest.json"), "utf8"));
  const assets = source.files.filter(f => f.type === "asset").map(f => f.path);
  const known = ["champagne-folds","milk-glass","rose-dusk","sage-mist","lavender-dusk","smoked-bronze"].map(id => base + "/assets/" + id + ".webp");
  const plan = run("plan", "--project", p, "--dir", "design", "gradient-background", "--json");
  check("plan lists the six actual WebP files without writing", assets.length === known.length && known.every(path => assets.includes(path) && plan.json?.files.some(f => f.path === "design/" + path && f.action === "create")) && readdirSync(p).length === 0, plan.err);
  const applied = run("apply", "--project", p, "--dir", "design", "gradient-background", "--json");
  check("fresh install preserves all six binary images byte-for-byte in the stylesheet's relative asset folder", applied.code === 0 && known.every(path => {
    const a = readFileSync(join(p, "design", path));
    return a.length > 32 && a.toString("ascii", 0, 4) === "RIFF" && a.toString("ascii", 8, 12) === "WEBP" && a.equals(readFileSync(join(root, path)));
  }), applied.err);
  const repeated = run("apply", "--project", p, "--dir", "design", "gradient-background", "--json");
  check("repeated install leaves binary assets unchanged", repeated.code === 0 && repeated.json?.written?.length === 0 && repeated.json?.lockChanged === false, repeated.err);
}

console.log("\n[2] fresh vanilla project: inspect → plan → apply → inspect");
const proj = fresh("project"); vanilla(proj);
const indexBefore = readFileSync(join(proj, "index.html"), "utf8");
let r = run("inspect", "--project", proj, "--json");
check("inspect on a fresh project: nothing installed, no lockfile", r.code === 0 && r.json?.lockfile === null && r.json.installed.length === 0);
r = run("plan", "--project", proj, "command-palette", "--json");
const planned = r.json;
// Command Palette needs Dialog, and Dialog needs Button and Window Layers: those are transitive.
check("plan orders the transitive chain button, window-layers → dialog → command-palette, with versions and why each is there",
  r.code === 0 && JSON.stringify(planned?.order.map((s) => s.id)) === '["button","window-layers","dialog","command-palette"]' &&
  planned.order.every((s) => /^\d+\.\d+\.\d+$/.test(s.version) && s.installed === null) &&
  planned.order[0].reason === "dependency of dialog" && planned.order[1].reason === "dependency of dialog" && planned.order[2].reason === "dependency of command-palette" && planned.order[3].reason === "requested",
  JSON.stringify(planned?.order));
check("plan gives exact project paths and actions for every file, and writes nothing",
  JSON.stringify(planned.files.map((f) => [f.action, f.path])) === JSON.stringify([
    ["create", "kinetic/tokens.css"], ...FONTS.map((f) => ["create", f]), ["create", "kinetic/components/button/button.css"], ["create", "kinetic/components/window-layers/window-layers.js"],
    ["create", "kinetic/components/dialog/dialog.css"], ["create", "kinetic/components/dialog/dialog.js"],
    ["create", "kinetic/components/command-palette/command-palette.css"], ["create", "kinetic/components/command-palette/command-palette.js"], ["create", "kinetic/components/command-palette/LICENSE-lucide.txt"]]) &&
  !existsSync(join(proj, "kinetic")) && !existsSync(join(proj, "kinetic.lock.json")),
  JSON.stringify(planned.files.map((f) => f.path)));
r = run("apply", "--project", proj, "command-palette", "--json");
const lock = JSON.parse(readFileSync(join(proj, "kinetic.lock.json"), "utf8"));
check("apply creates exactly the planned files with the registry's bytes",
  r.code === 0 && r.json?.written.length === planned.files.length &&
  readFileSync(join(proj, "kinetic/components/command-palette/LICENSE-lucide.txt"), "utf8") === readFileSync(join(root, "icons/lucide/LICENSE"), "utf8") &&
  readFileSync(join(proj, "kinetic/components/command-palette/command-palette.js"), "utf8") === readFileSync(join(root, "components/command-palette/command-palette.js"), "utf8") &&
  readFileSync(join(proj, "kinetic/tokens.css"), "utf8") === readFileSync(join(root, "dist/tokens.css"), "utf8"),
  r.err + JSON.stringify(r.json?.written));
check("the lockfile records command-palette (requested), dialog and button (dependencies) with versions and file hashes",
  lock.components["command-palette"]?.requested === true && lock.components.dialog?.requested === false && lock.components.button?.requested === false &&
  lock.components.dialog.dependencies.includes("button") && Object.values(lock.components).every((c) => c.files.every((f) => /^[0-9a-f]{64}$/.test(f.sha256))) &&
  lock.tokens?.path === "kinetic/tokens.css", JSON.stringify(lock).slice(0, 200));
check("the fonts tokens.css points at are installed byte for byte beside it, with their licence, and recorded in the lockfile",
  FONTS.every((f) => readFileSync(join(proj, f)).equals(readFileSync(join(root, f.replace("kinetic/", "")))) && lock.fonts?.some((l) => l.path === f && /^[0-9a-f]{64}$/.test(l.sha256))) &&
  lock.fonts.length === FONTS.length && [...readFileSync(join(proj, "kinetic/tokens.css"), "utf8").matchAll(/url\('([^']+)'\)/g)].every(([, u]) => existsSync(join(proj, "kinetic", u))),
  JSON.stringify(lock.fonts));
check("the project's own page is untouched", readFileSync(join(proj, "index.html"), "utf8") === indexBefore);
r = run("inspect", "--project", proj, "--json");
check("inspect now reports the four components installed and every file unchanged",
  JSON.stringify(r.json?.installed.map((c) => c.id)) === '["button","command-palette","dialog","window-layers"]' && r.json.installed.every((c) => c.files.every((f) => f.state === "unchanged")));

console.log("\n[3] the installed component works in the project (headless Edge, fresh profile)");
const { server, url } = await serve(proj);
const browserPath = process.env.KINETIC_BROWSER || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/microsoft-edge", "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => existsSync(p));
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Headless Edge on a fresh throwaway profile (never the user's). */
async function launch() {
  const profile = fresh("browser-profile");
  const b = spawn(browserPath, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--disable-sync", "--disable-extensions",
    "--disable-background-networking", "--disable-features=msImplicitSignin,msSeamlessWebToBrowserSignIn,msEnableWebToBrowserSignIn,msEnableAADWebToBrowserSignIn",
    "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
  children.push(b);
  let port; for (let i = 0; i < 100 && !port; i++) { try { port = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0].trim(); } catch {} if (!port) await sleep(100); }
  let page; for (let i = 0; i < 50 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page"); } catch {} if (!page) await sleep(100); }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok) => ws.addEventListener("open", ok, { once: true }));
  let seq = 0; const pending = new Map(); const errors = [];
  ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.text); });
  const cdp = (method, params = {}) => new Promise((ok) => { const id = ++seq; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (e) => (await cdp("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
  await cdp("Runtime.enable");
  await cdp("Page.enable");
  const signedIn = () => existsSync(join(profile, "Default", "Preferences")) && /"account_info":\s*\[\s*\{/.test(readFileSync(join(profile, "Default", "Preferences"), "utf8"));
  return { cdp, ev, errors, signedIn, close: () => { ws.close(); b.kill(); } };
}
/** Serve one project folder over http, nothing outside it. */
async function serve(dir) {
  const server = createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "") || "index.html";
    const file = resolve(dir, rel);
    if (!file.startsWith(dir) || !existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" }[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  return { server, url: `http://127.0.0.1:${server.address().port}/index.html` };
}
if (!browserPath) { check("a headless browser is available", false, "set KINETIC_BROWSER"); }
else {
  const { cdp, ev, errors, signedIn, close } = await launch();
  await cdp("Page.navigate", { url });
  for (let i = 0; i < 50 && !(await ev("document.readyState === 'complete' && document.getElementById('cmd')?.dataset.kxWired === 'true'")); i++) await sleep(100);
  const styled = await ev(`(() => { const b = document.querySelector('.kx-btn'); return { radius: getComputedStyle(b).borderRadius, token: getComputedStyle(document.documentElement).getPropertyValue('--kx-button-radius').trim(), open: document.getElementById('cmd').open }; })()`);
  check("the page loads the installed CSS: tokens resolve, the button is styled, the palette starts closed",
    styled?.token === "10px" && styled.radius === "10px" && styled.open === false, JSON.stringify(styled));
  const fontFaces = await ev(`document.fonts.load("500 16px 'Hanken Grotesk'", "Tasks ế").then((f) => f.map((x) => x.status), (e) => String(e))`);
  check("the installed font loads in the project, Vietnamese included", JSON.stringify(fontFaces) === '["loaded","loaded"]', JSON.stringify(fontFaces));
  const [x, y] = await ev(`(() => { const r = document.getElementById('open').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  for (const type of ["mousePressed", "mouseReleased"]) await cdp("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
  await sleep(200);
  await cdp("Input.insertText", { text: "team" });
  await sleep(200);
  const opened = await ev(`({ open: document.getElementById('cmd').open, focusInput: document.activeElement.classList.contains('kx-command-palette-input'), visible: [...document.querySelectorAll('#cmd [role=option]')].filter((o) => !o.hidden && o.offsetParent).map((o) => o.textContent.trim()) })`);
  // The installed dialog.js keeps Tab and Shift+Tab inside the open modal instead of letting focus leave the page.
  const trapped = [];
  for (const modifiers of [0, 0, 8, 8]) {
    await cdp("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9, modifiers });
    await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9, modifiers });
    await sleep(60);
    trapped.push(await ev("document.getElementById('cmd').contains(document.activeElement) && document.hasFocus()"));
  }
  check("in the installed project, Tab and Shift+Tab stay inside the open modal", trapped.every(Boolean), JSON.stringify(trapped));
  await ev("document.querySelector('#cmd .kx-command-palette-input').focus()");
  await cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await sleep(200);
  const closed = await ev(`({ open: document.getElementById('cmd').open, focus: document.activeElement.id })`);
  check("the installed scripts work together: the Dialog opener shows the palette with focus in its field, typing filters by keyword, Escape closes and returns focus",
    opened?.open === true && opened.focusInput && JSON.stringify(opened.visible) === '["Invite teammate"]' && closed?.open === false && closed.focus === "open" && errors.length === 0,
    JSON.stringify({ opened, closed, errors }));
  check("the throwaway browser profile stayed signed out", !signedIn());
  close();
}
server.close();

console.log("\n[4] rerun is safe");
const snap1 = snapshot(proj);
r = run("apply", "--project", proj, "command-palette", "--json");
const snap2 = snapshot(proj);
check("apply again: exit 0, nothing written, lockfile and every file byte-identical with the same modified time",
  r.code === 0 && r.json?.written.length === 0 && r.json.lockChanged === false && JSON.stringify(snap1) === JSON.stringify(snap2) && /Nothing to do/.test(r.json.next),
  JSON.stringify({ code: r.code, written: r.json?.written, lockChanged: r.json?.lockChanged }));
r = run("plan", "--project", proj, "command-palette", "--json");
check("plan after install shows every file 'present' and each component's installed version",
  r.json?.files.every((f) => f.action === "present") && r.json.order.every((s) => s.installed === s.version));
r = run("plan", "--project", proj, "popover", "--json");
check("a new component reuses what is installed: popover's button.css is 'present', only popover's files are created",
  r.json?.ok && r.json.files.filter((f) => f.action === "create").every((f) => f.component === "popover") &&
  r.json.files.find((f) => f.path.endsWith("button.css"))?.action === "present");

const adProj = fresh("alert-dialog");
writeFileSync(join(adProj, "index.html"), "<!doctype html><html><body></body></html>\n");
r = run("plan", "--project", adProj, "alert-dialog", "--json");
check("plan for alert-dialog orders button, window-layers → dialog → alert-dialog with all 11 files",
  r.code === 0 && JSON.stringify(r.json?.order.map((s) => s.id)) === '["button","window-layers","dialog","alert-dialog"]' &&
  JSON.stringify(r.json?.files.map((f) => f.path)) === JSON.stringify([
    "kinetic/tokens.css",
    ...FONTS,
    "kinetic/components/button/button.css",
    "kinetic/components/window-layers/window-layers.js",
    "kinetic/components/dialog/dialog.css",
    "kinetic/components/dialog/dialog.js",
    "kinetic/components/alert-dialog/alert-dialog.css",
    "kinetic/components/alert-dialog/alert-dialog.js"
  ]),
  JSON.stringify(r.json?.order));
r = run("apply", "--project", adProj, "alert-dialog", "--json");
check("apply for alert-dialog installs exact CSS and JS files and records lockfile",
  r.code === 0 && r.json?.written.length === 11 &&
  readFileSync(join(adProj, "kinetic/components/alert-dialog/alert-dialog.js"), "utf8") === readFileSync(join(root, "components/alert-dialog/alert-dialog.js"), "utf8") &&
  readFileSync(join(adProj, "kinetic/components/alert-dialog/alert-dialog.css"), "utf8") === readFileSync(join(root, "components/alert-dialog/alert-dialog.css"), "utf8") &&
  readFileSync(join(adProj, "kinetic/components/dialog/dialog.js"), "utf8") === readFileSync(join(root, "components/dialog/dialog.js"), "utf8"),
  r.err + JSON.stringify(r.json?.written));

console.log("\n[4b] installed Alert Dialog: Tab stays inside past hidden trailing actions (headless Edge, fresh profile)");
// Regression: modal focus must remain inside gallery frames.
// consumer inside an iframe, a trailing action hidden with CSS visibility:hidden
// still has a box, so dialog.js took it as the last stop; the browser skips it,
// and Tab from Confirm left for the parent page. Cover direct and inherited
// visibility:hidden, the hidden attribute and a normal dialog, at desktop and phone.
{
  const variant = (id, extra) => `
  <button id="${id}-open" class="kx-btn" data-intent="danger" data-opens="#${id}">Revoke ${id}</button>
  <dialog id="${id}" class="kx-dialog kx-alert-dialog" data-tone="danger" role="alertdialog" aria-labelledby="${id}-t" aria-describedby="${id}-d">
    <form method="dialog" class="kx-dialog-panel">
      <h2 id="${id}-t" class="kx-dialog-title">Revoke ${id}?</h2>
      <p id="${id}-d" class="kx-dialog-body">Services using this key fail immediately.</p>
      <footer class="kx-dialog-footer kx-alert-dialog-footer">
        <button id="${id}-cancel" class="kx-btn" data-intent="ghost" type="submit" value="cancel" autofocus>Cancel</button>
        <button id="${id}-confirm" class="kx-btn" data-intent="danger" type="submit" value="confirm">Revoke key</button>${extra}
      </footer>
    </form>
  </dialog>`;
  writeFileSync(join(adProj, "index.html"), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Installed Alert Dialog</title>
  <link rel="stylesheet" href="kinetic/tokens.css"><link rel="stylesheet" href="kinetic/components/button/button.css">
  <link rel="stylesheet" href="kinetic/components/dialog/dialog.css"><link rel="stylesheet" href="kinetic/components/alert-dialog/alert-dialog.css">
  <style>.later { visibility: hidden; }</style>
  <script type="module" src="kinetic/components/dialog/dialog.js"></script><script type="module" src="kinetic/components/alert-dialog/alert-dialog.js"></script>
</head><body style="padding:16px">${variant("plain", "")}
  <button id="plain-next" class="kx-btn" data-intent="danger" data-opens="#plain">Revoke next key</button>
${variant("css", `\n        <button id="css-more" class="kx-btn" type="button" style="visibility:hidden">More</button>`)}
${variant("inherited", `\n        <span class="later"><button id="inherited-more" class="kx-btn" type="button">More</button></span>`)}
${variant("attr", `\n        <button id="attr-more" type="button" hidden>More</button>`)}
${variant("kxattr", `\n        <button id="kxattr-more" class="kx-btn" data-intent="secondary" type="button" hidden>More</button>`)}
${variant("dyn", `\n        <button id="dyn-more" class="kx-btn" data-intent="secondary" type="button">More</button>`)}
  <div id="row" style="margin-top:16px">
    <button id="row-a" class="kx-btn" data-intent="secondary" type="button">First</button>
    <button id="row-tog" class="kx-btn" data-intent="primary" type="button">Toggled</button>
    <button id="row-dis" class="kx-btn" data-intent="secondary" type="button" disabled>Disabled</button>
    <button id="row-b" class="kx-btn" data-intent="ghost" type="button">Last</button>
  </div>
</body></html>
`);
  writeFileSync(join(adProj, "host.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Host</title></head><body>
  <a id="outside" href="#">Outside link in the parent page</a>
  <iframe id="app" title="Installed consumer" src="index.html" style="width:100%;height:600px;border:0"></iframe>
</body></html>
`);
  const srv = createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "") || "host.html";
    const file = resolve(adProj, rel);
    if (!file.startsWith(adProj) || !existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" }[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  });
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  const browserPath = process.env.KINETIC_BROWSER || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/usr/bin/microsoft-edge", "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => existsSync(p));
  if (!browserPath) check("a headless browser is available for the installed Alert Dialog", false, "set KINETIC_BROWSER");
  else {
    const profile = fresh("browser-profile-ad");
    const b = spawn(browserPath, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--disable-sync", "--disable-extensions",
      "--disable-background-networking", "--disable-features=msImplicitSignin,msSeamlessWebToBrowserSignIn,msEnableWebToBrowserSignIn,msEnableAADWebToBrowserSignIn",
      "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
    children.push(b);
    const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
    let port; for (let i = 0; i < 100 && !port; i++) { try { port = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0].trim(); } catch {} if (!port) await sleep(100); }
    let page; for (let i = 0; i < 50 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page"); } catch {} if (!page) await sleep(100); }
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((ok) => ws.addEventListener("open", ok, { once: true }));
    let seq = 0; const pending = new Map(); const errors = [];
    ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails?.exception?.description ?? "error"); });
    const cdp = (method, params = {}) => new Promise((ok) => { const id = ++seq; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (e) => (await cdp("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
    const press = async (key, shift = false) => {
      const vk = { Tab: 9, Enter: 13, Escape: 27 }[key];
      await cdp("Input.dispatchKeyEvent", { type: key === "Enter" ? "keyDown" : "rawKeyDown", key, code: key, windowsVirtualKeyCode: vk, text: key === "Enter" ? "\r" : undefined, modifiers: shift ? 8 : 0 });
      await cdp("Input.dispatchKeyEvent", { type: "keyUp", key, code: key, windowsVirtualKeyCode: vk, modifiers: shift ? 8 : 0 });
      await sleep(80);
    };
    const F = "document.getElementById('app').contentDocument";
    const at = () => ev(`(() => { const d = ${F}, a = d.activeElement, g = d.querySelector('dialog[open]'); return { id: a?.id || a?.tagName, inside: !!g && g.contains(a), modal: !!g?.matches(':modal'), parent: document.activeElement?.id || document.activeElement?.tagName }; })()`);
    const okStep = (s, id) => s?.id === id && s.inside && s.modal && s.parent === "app";
    await cdp("Runtime.enable");
    for (const vp of [{ label: "desktop 1280", width: 1280, height: 800, mobile: false }, { label: "wide desktop 1920", width: 1920, height: 1080, mobile: false }, { label: "phone 390", width: 390, height: 844, mobile: true }, { label: "phone 320", width: 320, height: 640, mobile: true }]) {
      await cdp("Emulation.setDeviceMetricsOverride", { width: vp.width, height: vp.height, deviceScaleFactor: vp.mobile ? 2 : 1, mobile: vp.mobile });
      await cdp("Emulation.setTouchEmulationEnabled", { enabled: vp.mobile, maxTouchPoints: vp.mobile ? 5 : 1 });
      await cdp("Page.navigate", { url: `http://127.0.0.1:${srv.address().port}/host.html?vp=${vp.width}` });
      for (let i = 0; i < 80 && !(await ev(`(() => { try { return ${F}.readyState === 'complete' && ${F}.getElementById('dyn')?.dataset.kxAlertWired === 'true'; } catch { return false; } })()`)); i++) await sleep(100);
      for (const v of ["plain", "css", "inherited", "attr", "kxattr"]) {
        await ev(`${F}.getElementById('${v}-open').focus()`);
        await press("Enter"); await sleep(150);
        const start = await at();
        const path = [];
        for (const shift of [false, false, true, true]) { await press("Tab", shift); path.push(await at()); }
        await press("Escape"); await sleep(150);
        const after = await ev(`(() => { const d = ${F}; return { open: d.getElementById('${v}').open, rv: d.getElementById('${v}').returnValue, focus: d.activeElement?.id, parent: document.activeElement?.id }; })()`);
        check(`${vp.label}, ${v === "plain" ? "normal actions" : v === "css" ? "trailing action visibility:hidden" : v === "inherited" ? "trailing action inside a visibility:hidden parent" : v === "attr" ? "trailing action with the hidden attribute" : "trailing Kinetic button (.kx-btn) with the hidden attribute"}: opens on Cancel, Tab and Shift+Tab wrap Cancel <-> Revoke key without reaching the parent page, Escape restores the opener`,
          okStep(start, `${v}-cancel`) && okStep(path[0], `${v}-confirm`) && okStep(path[1], `${v}-cancel`) && okStep(path[2], `${v}-confirm`) && okStep(path[3], `${v}-cancel`) &&
          !after.open && after.rv === "cancel" && after.focus === `${v}-open` && after.parent === "app",
          JSON.stringify({ start, path, after }));
      }
      // .kx-btn sets display:inline-flex, which used to beat the browser's [hidden]
      // rule: a hidden Kinetic button still showed and took Tab. Toggle it both ways.
      const look = (id) => ev(`(() => { const el = ${F}.getElementById('${id}'), cs = getComputedStyle(el), r = el.getBoundingClientRect();
        return { display: cs.display, h: Math.round(r.height), w: Math.round(r.width), bg: cs.backgroundColor, radius: cs.borderRadius, pad: cs.paddingLeft, weight: cs.fontWeight, opacity: cs.opacity, cursor: cs.cursor }; })()`);
      const tabFrom = async (id, n = 1) => { await ev(`${F}.getElementById('${id}').focus()`); const seen = []; for (let i = 0; i < n; i++) { await press("Tab"); seen.push(await ev(`${F}.activeElement?.id`)); } return seen; };
      const shownBefore = await look("row-tog");
      const disabled = await look("row-dis");
      const pathShown = await tabFrom("row-a", 2);
      await ev(`${F}.getElementById('row-tog').hidden = true`);
      const hiddenNow = await look("row-tog");
      const pathHidden = await tabFrom("row-a", 1);
      await ev(`${F}.getElementById('row-tog').removeAttribute('hidden')`);
      const shownAgain = await look("row-tog");
      const pathAgain = await tabFrom("row-a", 1);
      await ev(`${F}.getElementById('row-tog').setAttribute('hidden', '')`);
      const hiddenAttr = await look("row-tog");
      await ev(`${F}.getElementById('row-tog').hidden = false`);
      check(`${vp.label}: a Kinetic button hides with the hidden attribute (property or setAttribute), leaves the Tab order, and returns with identical styling; disabled stays visible and out of Tab`,
        shownBefore.display === "inline-flex" && shownBefore.h > 0 && JSON.stringify(pathShown) === '["row-tog","row-b"]' &&
        hiddenNow.display === "none" && hiddenNow.h === 0 && hiddenNow.w === 0 && JSON.stringify(pathHidden) === '["row-b"]' &&
        hiddenAttr.display === "none" && JSON.stringify(shownAgain) === JSON.stringify(shownBefore) && JSON.stringify(pathAgain) === '["row-tog"]' &&
        disabled.display === "inline-flex" && disabled.h === shownBefore.h && Number(disabled.opacity) < 1 && disabled.cursor === "not-allowed",
        JSON.stringify({ shownBefore, disabled, pathShown, hiddenNow, pathHidden, hiddenAttr, shownAgain, pathAgain }));
      // Hiding and showing a Kinetic button while its dialog is open moves the Tab boundary with it.
      await ev(`${F}.getElementById('dyn-open').focus()`);
      await press("Enter"); await sleep(150);
      const dStart = await at();
      const dShown = []; for (let i = 0; i < 3; i++) { await press("Tab"); dShown.push(await at()); }
      await ev(`${F}.getElementById('dyn-more').hidden = true`);
      const dHidden = []; for (const shift of [false, false, true]) { await press("Tab", shift); dHidden.push(await at()); }
      await ev(`${F}.getElementById('dyn-more').removeAttribute('hidden')`);
      await press("Tab"); const dBack = await at();
      await press("Escape"); await sleep(150);
      const dEsc = await ev(`${F}.activeElement?.id`);
      check(`${vp.label}: toggling hidden on a Kinetic button inside an open Alert Dialog moves the Tab wrap with it; Escape restores the opener`,
        okStep(dStart, "dyn-cancel") && okStep(dShown[0], "dyn-confirm") && okStep(dShown[1], "dyn-more") && okStep(dShown[2], "dyn-cancel") &&
        okStep(dHidden[0], "dyn-confirm") && okStep(dHidden[1], "dyn-cancel") && okStep(dHidden[2], "dyn-confirm") &&
        okStep(dBack, "dyn-more") && dEsc === "dyn-open",
        JSON.stringify({ dStart, dShown, dHidden, dBack, dEsc }));
      // A second opener for the same dialog still gets Cancel first and its own focus back.
      await ev(`${F}.getElementById('plain-next').focus()`);
      await press("Enter"); await sleep(150);
      const next = await at();
      await press("Tab"); const nextTab = await at();
      await press("Escape"); await sleep(150);
      const nextBack = await ev(`${F}.activeElement?.id`);
      check(`${vp.label}: the next Revoke opener gets Cancel first, Tab stays inside, and Escape returns to that opener`,
        okStep(next, "plain-cancel") && okStep(nextTab, "plain-confirm") && nextBack === "plain-next", JSON.stringify({ next, nextTab, nextBack }));
    }
    check("the installed Alert Dialog page ran with no JavaScript errors", errors.length === 0, errors.join(" | "));
    const signedIn = existsSync(join(profile, "Default", "Preferences")) && /"account_info":\s*\[\s*\{/.test(readFileSync(join(profile, "Default", "Preferences"), "utf8"));
    check("the second throwaway browser profile stayed signed out", !signedIn);
    ws.close(); b.kill();
  }
  srv.close();
}

console.log("\n[5] a conflicting existing file blocks the install and nothing is written");
mkdirSync(join(proj, "kinetic/components/tag-input"), { recursive: true });
writeFileSync(join(proj, "kinetic/components/tag-input/tag-input.css"), "/* the project's own tag styles */\n");
const snap3 = snapshot(proj);
r = run("plan", "--project", proj, "tag-input", "--json");
check("plan reports the conflict with its exact path, still lists field and input first, and exits 2",
  r.code === 2 && r.json?.conflicts.length === 1 && r.json.conflicts[0].path === "kinetic/components/tag-input/tag-input.css" &&
  /never overwrites/.test(r.json.conflicts[0].note) && JSON.stringify(r.json.order.map((s) => s.id)) === '["field","input","tag-input"]', JSON.stringify(r.json?.order?.map((s) => s.id)));
r = run("apply", "--project", proj, "tag-input", "--json");
const snap4 = snapshot(proj);
check("apply refuses (exit 2): the project's file is unchanged, field.css, input.css and tag-input.js were not written, the lockfile is untouched",
  r.code === 2 && r.json?.applied === false && JSON.stringify(snap3) === JSON.stringify(snap4) &&
  !existsSync(join(proj, "kinetic/components/field/field.css")) && !existsSync(join(proj, "kinetic/components/input/input.css")) && !existsSync(join(proj, "kinetic/components/tag-input/tag-input.js")),
  JSON.stringify({ code: r.code, applied: r.json?.applied }));

console.log("\n[6] local edits to installed files are kept");
const btn = join(proj, "kinetic/components/button/button.css");
writeFileSync(btn, readFileSync(btn, "utf8") + "\n/* project tweak */\n");
r = run("apply", "--project", proj, "command-palette", "--json");
const modState = run("inspect", "--project", proj, "--json").json?.installed.find((c) => c.id === "button")?.files[0]?.state;
check("an edited installed file is reported 'modified-kept', not overwritten, and inspect shows it as modified",
  r.code === 0 && r.json?.files.find((f) => f.path.endsWith("button.css"))?.action === "modified-kept" &&
  readFileSync(btn, "utf8").includes("/* project tweak */") && modState === "modified", JSON.stringify({ code: r.code, modState }));

console.log("\n[7] MCP: read-only inventory and plan against the configured project");
const mcp = (env, calls) => {
  const lines = [JSON.stringify({ jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "installer-test", version: "0" } } }),
    ...calls.map((c, i) => JSON.stringify({ jsonrpc: "2.0", id: i + 1, method: "tools/call", params: c }))].join("\n") + "\n";
  const out = spawnSync(process.execPath, [join(root, "mcp", "server.mjs")], { input: lines, encoding: "utf8", env: { ...process.env, ...env } });
  return out.stdout.trim().split("\n").map((l) => JSON.parse(l));
};
const snap5 = snapshot(proj);
const replies = mcp({ KINETIC_PROJECT_ROOT: proj }, [{ name: "project_inventory", arguments: {} }, { name: "plan_install", arguments: { ids: ["tag-input"] } }, { name: "plan_install", arguments: { ids: ["slider"] } }]);
const inv = replies[1].result?.structuredContent, pt = replies[2].result?.structuredContent, ps = replies[3].result?.structuredContent;
check("project_inventory lists what is installed, including the locally modified file",
  JSON.stringify(inv?.installed.map((c) => c.id)) === '["button","command-palette","dialog","window-layers"]' && inv.installed.find((c) => c.id === "button").files[0].state === "modified");
check("plan_install shows the same conflict as the CLI, and a clean plan for slider, with the CLI apply step to run",
  pt?.ok === false && pt.conflicts[0]?.path === "kinetic/components/tag-input/tag-input.css" &&
  ps?.ok === true && ps.files.some((f) => f.path === "kinetic/components/slider/slider.js" && f.action === "create") && /kinetic\.mjs" apply --project/.test(ps.next), ps?.next);
check("the MCP calls wrote nothing", JSON.stringify(snap5) === JSON.stringify(snapshot(proj)));
const tools = mcp({ KINETIC_PROJECT_ROOT: proj }, [])[0];
const list = spawnSync(process.execPath, [join(root, "mcp", "server.mjs")], { input: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) + "\n", encoding: "utf8" });
const names = JSON.parse(list.stdout.trim()).result.tools.map((t) => t.name);
check("MCP has no tool that installs or writes (apply is CLI-only)", tools?.result && names.includes("plan_install") && names.every((n) => !/apply|write|^install|^add/.test(n)), names.join(","));
const none = mcp({ KINETIC_PROJECT_ROOT: "" }, [{ name: "project_inventory", arguments: {} }])[1];
check("without a configured project root the tools refuse with an explanation", none.result?.isError === true && /KINETIC_PROJECT_ROOT/.test(none.result.content[0].text));

console.log("\n[8] Field + Input Group in a second disposable project (transitive install, real use at 1024 / 390 / 320)");
{
  const forms = fresh("forms");
  writeFileSync(join(forms, "index.html"), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Forms fixture</title>
  <link rel="stylesheet" href="kinetic/tokens.css">
  <link rel="stylesheet" href="kinetic/components/field/field.css">
  <link rel="stylesheet" href="kinetic/components/input/input.css">
  <link rel="stylesheet" href="kinetic/components/button/button.css">
  <link rel="stylesheet" href="kinetic/components/input-group/input-group.css">
  <script type="module" src="kinetic/components/input-group/input-group.js"></script>
  <script type="module" src="kinetic/components/field/field.js"></script>
</head>
<body style="margin:0;padding:16px;font-family:sans-serif">
  <form id="f" novalidate style="display:flex;flex-direction:column;gap:16px;max-width:480px">
    <div class="kx-field" data-validate data-error-required="Enter your workspace name.">
      <label class="kx-field-label" for="site">Workspace address</label>
      <div class="kx-input-group" data-kx-input-group>
        <span class="kx-input-group-addon">https://</span>
        <input class="kx-input" id="site" required>
        <span class="kx-input-group-addon">.kinetic.app</span>
      </div>
      <span class="kx-field-hint">Lowercase letters and dashes.</span>
      <span class="kx-field-error" hidden></span>
    </div>
    <div class="kx-field">
      <label class="kx-field-label" for="pw">Password</label>
      <div class="kx-input-group" data-kx-input-group>
        <input class="kx-input" id="pw" type="password" value="secret-words">
        <button class="kx-btn kx-input-group-action" data-intent="ghost" data-size="sm" data-kx-action="reveal">Show</button>
      </div>
    </div>
    <div class="kx-field">
      <label class="kx-field-label" for="q">Search</label>
      <div class="kx-input-group" data-kx-input-group>
        <input class="kx-input" id="q" value="report">
        <button class="kx-btn kx-input-group-action" data-intent="ghost" data-size="sm" data-kx-action="clear" aria-label="Clear search"><svg data-lucide="x" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
      </div>
    </div>
    <div class="kx-field">
      <span class="kx-field-label" id="price-label">Price</span>
      <div class="kx-input-group" data-kx-input-group>
        <input class="kx-input" id="min" aria-label="Minimum price"><span class="kx-input-group-separator" aria-hidden="true">to</span><input class="kx-input" id="max" aria-label="Maximum price">
      </div>
    </div>
    <button class="kx-btn" data-intent="primary" type="submit">Save</button>
  </form>
  <p id="out"></p>
  <script type="module">document.getElementById("f").addEventListener("submit", (e) => { e.preventDefault(); document.getElementById("out").textContent = "saved"; });</script>
</body>
</html>
`);
  const ownPage = readFileSync(join(forms, "index.html"), "utf8");
  let p = run("plan", "--project", forms, "input-group", "--json");
  check("plan for input-group alone pulls Field, Input and Button first, in dependency order, with versions",
    p.code === 0 && JSON.stringify(p.json?.order.map((s) => s.id)) === '["field","input","button","input-group"]' &&
    p.json.order.find((s) => s.id === "input").version === "0.2.0" && p.json.order.find((s) => s.id === "field").reason === "dependency of input-group",
    JSON.stringify(p.json?.order));
  p = run("apply", "--project", forms, "input-group", "--json");
  check("apply writes tokens plus every file of the four components (CSS and scripts, not the example HTML)",
    p.code === 0 && JSON.stringify(p.json?.written.slice().sort()) === JSON.stringify([
      "kinetic/components/button/button.css", "kinetic/components/field/field.css", "kinetic/components/field/field.js",
      "kinetic/components/input-group/input-group.css", "kinetic/components/input-group/input-group.js",
      "kinetic/components/input/input.css", ...FONTS, "kinetic/tokens.css"]),
    JSON.stringify(p.json?.written));
  const inv = run("inspect", "--project", forms, "--json").json;
  check("inspect rediscovers all four as installed and unchanged; only input-group was requested",
    JSON.stringify(inv?.installed.map((c) => c.id)) === '["button","field","input","input-group"]' &&
    inv.installed.every((c) => c.files.every((f) => f.state === "unchanged")) &&
    inv.installed.filter((c) => c.requested).map((c) => c.id).join() === "input-group", JSON.stringify(inv?.installed?.map((c) => [c.id, c.requested])));

  if (browserPath) {
    const { server: s2, url: u2 } = await serve(forms);
    const { cdp, ev, errors, signedIn, close } = await launch();
    const key = async (k, code = k, vk = 0) => { await cdp("Input.dispatchKeyEvent", { type: "rawKeyDown", key: k, code, windowsVirtualKeyCode: vk }); await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: vk }); await sleep(80); };
    const clickOn = async (sel) => { const [x, y] = await ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); for (const type of ["mousePressed", "mouseReleased"]) await cdp("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }); await sleep(150); };
    const ready = async () => { for (let i = 0; i < 50 && !(await ev("document.readyState === 'complete' && document.querySelector('.kx-field')?.dataset.kxWired === 'true' && document.querySelector('.kx-input-group')?.dataset.kxWired === 'true'")); i++) await sleep(100); };
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 800, deviceScaleFactor: 1, mobile: false });
    await cdp("Page.navigate", { url: u2 });
    await ready();
    const wiring = await ev(`(() => { const site = document.getElementById('site'); const hint = document.querySelector('.kx-field-hint'); const addons = [...document.querySelectorAll('.kx-input-group-addon')];
      const g = document.getElementById('min').closest('.kx-input-group');
      return { labelFor: document.querySelector('label[for=site]') === site.labels[0], described: site.getAttribute('aria-describedby').split(' '), hint: hint.id, addons: addons.map((a) => a.id),
        group: g.getAttribute('role'), groupLabel: document.getElementById(g.getAttribute('aria-labelledby'))?.textContent, styled: getComputedStyle(g).borderTopWidth, required: !!document.querySelector('label[for=site] .kx-field-required[aria-hidden=true]') }; })()`);
    check("installed Field wires the label, hint and both addons to the input; the price inputs form a labelled group; CSS applies",
      wiring?.labelFor && wiring.described[0] === wiring.hint && wiring.addons.every((id) => wiring.described.includes(id)) &&
      wiring.group === "group" && wiring.groupLabel === "Price" && wiring.styled === "1px" && wiring.required, JSON.stringify(wiring));
    await clickOn("button[type=submit]");
    const blocked = await ev(`({ out: document.getElementById('out').textContent, focus: document.activeElement.id, invalid: document.getElementById('site').getAttribute('aria-invalid'), error: document.querySelector('.kx-field-error').textContent, linked: document.getElementById('site').getAttribute('aria-describedby').includes(document.querySelector('.kx-field-error').id) })`);
    check("submitting with the required address empty is stopped: focus moves to it, the error shows and is linked",
      blocked?.out === "" && blocked.focus === "site" && blocked.invalid === "true" && blocked.error === "Enter your workspace name." && blocked.linked, JSON.stringify(blocked));
    await cdp("Input.insertText", { text: "acme" });
    await sleep(100);
    const fixed = await ev(`({ invalid: document.getElementById('site').hasAttribute('aria-invalid'), hidden: document.querySelector('.kx-field-error').hidden })`);
    await clickOn("button[type=submit]");
    check("typing a value clears the error at once, and the form then submits", fixed?.invalid === false && fixed.hidden === true && (await ev("document.getElementById('out').textContent")) === "saved", JSON.stringify(fixed));
    await clickOn("[data-kx-action=reveal]");
    const shown = await ev(`({ type: document.getElementById('pw').type, text: document.querySelector('[data-kx-action=reveal]').textContent, focus: document.activeElement.dataset.kxAction })`);
    check("Show reveals the password, its text becomes Hide and focus stays on it", shown?.type === "text" && shown.text === "Hide" && shown.focus === "reveal", JSON.stringify(shown));
    await ev("document.getElementById('q').focus()");
    await key("Escape", "Escape", 27);
    const cleared = await ev(`({ value: document.getElementById('q').value, focus: document.activeElement.id, clearHidden: document.querySelector('[data-kx-action=clear]').hidden })`);
    check("Escape in the search box clears it, keeps focus there and hides the Clear button", cleared?.value === "" && cleared.focus === "q" && cleared.clearHidden === true, JSON.stringify(cleared));
    const widths = {};
    // Phones are touch screens: coarse pointer, so inline buttons must be full 44px targets.
    await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    for (const w of [390, 320]) {
      await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: 800, deviceScaleFactor: 1, mobile: true });
      await cdp("Page.navigate", { url: u2 });
      await ready();
      widths[w] = await ev(`(() => { const W = document.documentElement.clientWidth; const groups = [...document.querySelectorAll('.kx-input-group')].map((g) => g.getBoundingClientRect().right);
        const site = document.getElementById('site').getBoundingClientRect().width; const suffix = document.querySelectorAll('.kx-input-group-addon')[1];
        const btns = [...document.querySelectorAll('.kx-input-group-action:not([hidden])')].map((b) => b.getBoundingClientRect());
        return { coarse: matchMedia('(pointer: coarse)').matches, scroll: document.documentElement.scrollWidth <= W, inside: groups.every((r) => r <= W - 15), site: Math.round(site), cut: suffix.scrollWidth > suffix.clientWidth,
          btnH: Math.min(...btns.map((r) => r.height)), clearW: document.querySelector('[data-kx-action=clear]').getBoundingClientRect().width }; })()`);
    }
    await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });
    check("on 390 and 320 touch screens nothing scrolls sideways, every group fits, the input keeps room to type (>= 60px) and inline buttons are >= 44px tall (Clear 44 x 44)",
      [390, 320].every((w) => widths[w]?.coarse && widths[w].scroll && widths[w].inside && widths[w].site >= 60 && widths[w].btnH >= 44 && widths[w].clearW >= 44), JSON.stringify(widths));
    check("no script errors in the consumer page, and the throwaway profile stayed signed out", errors.length === 0 && !signedIn(), errors.join(" | "));
    close(); s2.close();
  }
  const before = snapshot(forms);
  p = run("apply", "--project", forms, "input-group", "--json");
  check("re-running the install writes nothing and leaves every file and the lockfile byte-identical",
    p.code === 0 && p.json?.written.length === 0 && JSON.stringify(snapshot(forms)) === JSON.stringify(before));
  check("the project's own page was never touched", readFileSync(join(forms, "index.html"), "utf8") === ownPage);
}

console.log("\n[9] Data Table admin behaviour in a third disposable project (selection scope, keyboard bulk action, sort, columns at 1024 / 390 / 320)");
{
  const admin = fresh("admin");
  const row = (id, owner, size) => `<tr data-id="${id}"><td class="kx-table-select-cell"><label class="kx-check"><input class="kx-check-input kx-table-select" type="checkbox"><span class="kx-check-box" aria-hidden="true"></span></label></td><th scope="row">${id}</th><td>${owner}</td><td data-sort-value="${size}">${size} MB</td><td><span class="kx-badge" data-tone="success">live</span></td></tr>`;
  writeFileSync(join(admin, "index.html"), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Admin fixture</title>
  <link rel="stylesheet" href="kinetic/tokens.css">
  <link rel="stylesheet" href="kinetic/components/badge/badge.css">
  <link rel="stylesheet" href="kinetic/components/button/button.css">
  <link rel="stylesheet" href="kinetic/components/checkbox/checkbox.css">
  <link rel="stylesheet" href="kinetic/components/table/table.css">
</head>
<body style="margin:0;padding:16px;font-family:sans-serif">
  <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
    <div class="kx-table-selection" data-for="files"></div>
    <button class="kx-btn" id="archive" data-intent="secondary" data-size="sm" type="button">Archive</button>
  </div>
  <fieldset data-kx-table-columns data-for="files" style="border:0;padding:0;margin:8px 0">
    <legend>Columns</legend>
    <label class="kx-check"><input class="kx-check-input" type="checkbox" value="owner" checked><span class="kx-check-box" aria-hidden="true"></span>Owner</label>
  </fieldset>
  <div class="kx-table-wrap" id="files" data-kx-table data-total="40" data-items="files">
    <table class="kx-table">
      <caption>Files</caption>
      <thead><tr>
        <th scope="col" class="kx-table-select-head"><label class="kx-check"><input class="kx-check-input kx-table-select-all" type="checkbox"><span class="kx-check-box" aria-hidden="true"></span></label></th>
        <th scope="col" data-col="name"><button class="kx-table-sort" type="button">Name</button></th>
        <th scope="col" data-col="owner">Owner</th>
        <th scope="col" data-col="size"><button class="kx-table-sort" type="button">Size</button></th>
        <th scope="col" data-col="status">Status</th>
      </tr></thead>
      <tbody>${row("report.pdf", "Lan", 120)}${row("logo.svg", "Minh", 9)}${row("video.mp4", "Sam", 1500)}</tbody>
    </table>
  </div>
  <p id="out" role="status"></p>
  <script type="module">
    import { getSelection, clearSelection } from "./kinetic/components/table/table.js";
    const wrap = document.getElementById("files");
    document.getElementById("archive").addEventListener("click", () => {
      const s = getSelection(wrap);
      document.getElementById("out").textContent = s.scope === "all" ? "archive all " + s.count : "archive " + s.ids.join(",");
      clearSelection(wrap);
    });
  </script>
</body>
</html>
`);
  const ownPage = readFileSync(join(admin, "index.html"), "utf8");
  let p = run("plan", "--project", admin, "table", "--json");
  check("plan for table pulls Badge, Button and Checkbox first; Table is 0.2.0",
    p.code === 0 && JSON.stringify(p.json?.order.map((s) => s.id)) === '["badge","button","checkbox","table"]' && p.json.order.at(-1).version === "0.2.0",
    JSON.stringify(p.json?.order));
  p = run("apply", "--project", admin, "table", "--json");
  check("apply writes tokens, the four stylesheets and table.js (the example HTML stays in the registry)",
    p.code === 0 && JSON.stringify(p.json?.written.slice().sort()) === JSON.stringify([
      "kinetic/components/badge/badge.css", "kinetic/components/button/button.css", "kinetic/components/checkbox/checkbox.css",
      "kinetic/components/table/table.css", "kinetic/components/table/table.js", ...FONTS, "kinetic/tokens.css"]),
    JSON.stringify(p.json?.written));

  if (browserPath) {
    const { server: s3, url: u3 } = await serve(admin);
    const { cdp, ev, errors, signedIn, close } = await launch();
    // Enter and Space carry text, so they activate buttons and checkboxes as a real key press does.
    const key = async (k, code = k, vk = 0) => { const text = k === "Enter" ? "\r" : k === " " ? " " : undefined; await cdp("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", key: k, code, windowsVirtualKeyCode: vk, text }); await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: vk }); await sleep(80); };
    const ready = async () => { for (let i = 0; i < 50 && !(await ev("document.readyState === 'complete' && document.getElementById('files')?.dataset.kxWired === 'true'")); i++) await sleep(100); };
    const bar = () => ev("document.querySelector('.kx-table-selection-text')?.textContent");
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 800, deviceScaleFactor: 1, mobile: false });
    await cdp("Page.navigate", { url: u3 });
    await ready();
    check("installed table.js wires itself: row boxes are named, nothing selected is said", (await ev("document.querySelector('tr[data-id=\"logo.svg\"] .kx-table-select').getAttribute('aria-label')")) === "Select logo.svg" && (await bar()) === "No files selected");
    await ev("document.querySelector('th[data-col=size] .kx-table-sort').focus()");
    await key("Enter", "Enter", 13);
    const sorted = await ev("[...document.querySelectorAll('tbody th[scope=row]')].map((t) => t.textContent).join()");
    check("Enter on the Size header sorts by the numeric value (9, 120, 1500), not the text", sorted === "logo.svg,report.pdf,video.mp4", sorted);
    await ev("document.querySelector('.kx-table-select-all').focus()");
    await key(" ", "Space", 32);
    const page = { bar: await bar(), offer: await ev("document.querySelector('.kx-table-selection-scope').hidden ? null : document.querySelector('.kx-table-selection-scope').textContent") };
    check("Space on the header box selects this page and offers every file", page.bar === "All 3 files on this page selected" && page.offer === "Select all 40 files", JSON.stringify(page));
    await ev("document.querySelector('.kx-table-selection-scope').focus()");
    await key("Enter", "Enter", 13);
    await ev("document.getElementById('archive').focus()");
    await key("Enter", "Enter", 13);
    check("Enter on Select all 40, then on Archive: the app gets scope all with the total, and the selection clears",
      (await ev("document.getElementById('out').textContent")) === "archive all 40" && (await bar()) === "No files selected", await ev("document.getElementById('out').textContent"));
    await ev("document.querySelector('tr[data-id=\"video.mp4\"] .kx-table-select').focus()");
    await key(" ", "Space", 32);
    await ev("document.getElementById('archive').focus()");
    await key("Enter", "Enter", 13);
    check("one row picked with Space is the only id archived", (await ev("document.getElementById('out').textContent")) === "archive video.mp4");
    await ev("document.querySelector('[data-kx-table-columns] input[value=owner]').click()");
    const cols = await ev("({ head: getComputedStyle(document.querySelector('th[data-col=owner]')).display, cells: [...document.querySelectorAll('tbody tr')].every((r) => r.cells[2].hidden) })");
    check("unticking Owner in the column chooser hides the column", cols?.head === "none" && cols.cells, JSON.stringify(cols));
    const widths = {};
    for (const w of [390, 320]) {
      await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: 800, deviceScaleFactor: 1, mobile: true });
      await cdp("Page.navigate", { url: u3 });
      await ready();
      widths[w] = await ev(`(() => { const W = document.documentElement.clientWidth, wrap = document.getElementById('files');
        return { page: document.documentElement.scrollWidth <= W, wrapScrolls: wrap.scrollWidth > wrap.clientWidth, wrapFits: wrap.getBoundingClientRect().right <= W }; })()`);
    }
    check("at 390 and 320 the page never scrolls sideways; the table scrolls inside its wrapper", [390, 320].every((w) => widths[w]?.page && widths[w].wrapScrolls && widths[w].wrapFits), JSON.stringify(widths));
    check("no script errors in the admin consumer, and the throwaway profile stayed signed out", errors.length === 0 && !signedIn(), errors.join(" | "));
    close(); s3.close();
  }
  const before = snapshot(admin);
  p = run("apply", "--project", admin, "table", "--json");
  check("re-running the table install writes nothing; the project's page is untouched",
    p.code === 0 && p.json?.written.length === 0 && JSON.stringify(snapshot(admin)) === JSON.stringify(before) && readFileSync(join(admin, "index.html"), "utf8") === ownPage);
}

console.log("\n[10] Lucide icons in a fresh offline install (licence shipped, no glyphs, real use at 1280 / 390 / 320, light and dark)");
{
  const icoProj = fresh("icons");
  const LUCIDE = JSON.parse(readFileSync(join(root, "icons", "lucide", "lucide.json"), "utf8"));
  const LICENSE = readFileSync(join(root, "icons", "lucide", "LICENSE"));
  const IDS = ["toast", "tag-input", "date-picker", "stepper", "sheet", "tooltip"];
  const snippet = (id) => JSON.parse(readFileSync(join(root, "components", id, "manifest.json"), "utf8")).examples[0].snippet;
  const p = run("apply", "--project", icoProj, ...IDS, "--json");
  const lock = JSON.parse(readFileSync(join(icoProj, "kinetic.lock.json"), "utf8"));
  const drawn = ["toast", "tag-input", "date-picker", "stepper"];
  check("apply ships LICENSE-lucide.txt (byte-identical to icons/lucide/LICENSE) with every component whose CSS or JS draws a Lucide icon, and the lockfile records it",
    p.code === 0 && drawn.every((id) => readFileSync(join(icoProj, "kinetic", "components", id, "LICENSE-lucide.txt")).equals(readFileSync(join(root, "components", id, "LICENSE-lucide.txt"))) &&
      lock.components[id].files.some((f) => f.path === `kinetic/components/${id}/LICENSE-lucide.txt`)),
    JSON.stringify(p.json?.written));
  const shipped = drawn.flatMap((id) => readdirSync(join(icoProj, "kinetic", "components", id)).filter((n) => /\.(css|js)$/.test(n)).map((n) => readFileSync(join(icoProj, "kinetic", "components", id, n), "utf8")));
  check("installed CSS and JS carry Lucide path data and no placeholder glyph (× ‹ › ✓)",
    shipped.every((s) => !/[×‹›✓]/.test(s)) && ["M18 6 6 18", "m15 18-6-6 6-6", "m9 18 6-6-6-6", "M20 6 9 17l-5-5"].every((d) => shipped.some((s) => s.includes(d))));
  writeFileSync(join(icoProj, "index.html"), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'">
  <title>Icons fixture</title>
  <link rel="stylesheet" href="kinetic/tokens.css">
${["button", "input", "dialog", ...IDS].map((id) => `  <link rel="stylesheet" href="kinetic/components/${id}/${id}.css">`).join("\n")}
  <script>window.__csp = []; document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(e.blockedURI));</script>
${["dialog", ...IDS].map((id) => `  <script type="module" src="kinetic/components/${id}/${id}.js"></script>`).join("\n")}
</head>
<body style="margin:0;padding:16px;font-family:sans-serif;background:var(--kx-color-bg-default);color:var(--kx-color-fg-default)">
  <div style="display:flex;flex-direction:column;gap:20px;max-width:560px">
    <div style="padding-top:40px">${snippet("tooltip")}</div>
    ${snippet("tag-input")}
    ${snippet("date-picker")}
    ${snippet("stepper")}
    ${snippet("sheet")}
    ${snippet("toast")}
  </div>
</body>
</html>
`);
  if (browserPath) {
    const { server: s4, url: u4 } = await serve(icoProj);
    const { cdp, ev, errors, signedIn, close } = await launch();
    const ready = async () => { for (let i = 0; i < 50 && !(await ev("document.readyState === 'complete' && !!document.querySelector('.kx-tag-remove') && document.querySelector('[data-kx-date-picker]')?.dataset.kxWired === 'true'")); i++) await sleep(100); await sleep(200); };
    const tap = async (sel) => { const [x, y] = await ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); for (const type of ["mousePressed", "mouseReleased"]) await cdp("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }); await sleep(200); };
    // Every icon on the page: official Lucide geometry, hidden from AT, sized by CSS, drawn in the control's own colour.
    const AUDIT = `(() => { const L = ${JSON.stringify(Object.fromEntries(Object.entries(LUCIDE.icons).map(([k, v]) => [k, v.nodes.map(([t, a]) => "<" + t + " " + Object.entries(a).map(([x, y]) => x + '="' + y + '"').join(" ") + "/>").join("")])))};
      const ser = (s) => [...s.children].map((c) => "<" + c.tagName + " " + [...c.attributes].map((a) => a.name + '="' + a.value + '"').join(" ") + "/>").join("");
      const icons = [...document.querySelectorAll('svg')].filter((s) => s.getClientRects().length).map((s) => { const b = s.closest('button'), r = s.getBoundingClientRect(), br = b?.getBoundingClientRect();
        return { name: s.dataset.lucide, official: ser(s) === L[s.dataset.lucide], hidden: s.getAttribute('aria-hidden') === 'true' && s.getAttribute('focusable') === 'false', w: Math.round(r.width), h: Math.round(r.height),
          inside: !br || (r.left >= br.left - 0.5 && r.right <= br.right + 0.5 && r.top >= br.top - 0.5 && r.bottom <= br.bottom + 0.5), colour: getComputedStyle(s).color === getComputedStyle(b ?? s.parentElement).color, stroke: getComputedStyle(s).stroke,
          label: b ? (b.getAttribute('aria-label') || '') : 'n/a', text: b ? b.textContent.trim() : '' }; });
      const marker = document.querySelector('.kx-stepper-step[data-status="complete"] .kx-stepper-marker'), m = getComputedStyle(marker, '::before');
      const glyphButtons = [...document.querySelectorAll('button')].filter((b) => /^[^\\p{L}\\p{N}]+$/u.test(b.textContent.trim())).map((b) => b.outerHTML.slice(0, 80));
      return { icons, glyphButtons, check: { mask: (m.maskImage || m.webkitMaskImage).includes("M20 6 9 17l-5-5"), w: parseFloat(m.width), content: m.content, bg: m.backgroundColor, colour: getComputedStyle(marker).color },
        over: document.documentElement.scrollWidth > document.documentElement.clientWidth }; })()`;
    const results = {};
    for (const [w, mobile] of [[1280, false], [390, true], [320, true]]) {
      await cdp("Emulation.setTouchEmulationEnabled", { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
      await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile });
      for (const theme of ["light", "dark"]) {
        await cdp("Page.navigate", { url: u4 });
        await ready();
        await ev(`document.documentElement.dataset.theme = '${theme}'`);
        await sleep(100);
        // Open the calendar so its month arrows render, and show a toast so its close button renders.
        await tap(".kx-date-picker-trigger");
        await ev("document.querySelector('[data-toast-title]').click()");
        await sleep(300);
        const a = await ev(AUDIT);
        const names = new Set(a?.icons.map((i) => i.name));
        const ok = a && ["copy", "x", "calendar", "chevron-left", "chevron-right"].every((n) => names.has(n)) && a.icons.every((i) => i.official && i.hidden && i.w >= 12 && i.w <= 28 && i.w === i.h && i.inside && i.colour && i.label !== "" && i.text === "") &&
          a.glyphButtons.length === 0 && a.check.mask && a.check.w > 0 && a.check.content === '""' && a.check.bg === a.check.colour && !a.over;
        results[`${w}-${theme}`] = ok ? "ok" : a;
      }
    }
    await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });
    check("at 1280, 390 and 320 in light and dark: every icon is official Lucide geometry, aria-hidden and unfocusable, 12–28px square inside its button, drawn in the button's colour; every icon button has an aria-label and no glyph text; the Stepper check is a Lucide mask in the marker's colour; nothing scrolls sideways",
      Object.values(results).every((r) => r === "ok"), JSON.stringify(results).slice(0, 1500));
    // Behaviour through the icons: taps land on the SVG and still reach the button.
    await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 900, deviceScaleFactor: 1, mobile: true });
    await cdp("Page.navigate", { url: u4 });
    await ready();
    const tags0 = await ev("document.querySelectorAll('.kx-tag').length");
    await tap(".kx-tag-remove svg");
    const tags1 = await ev("document.querySelectorAll('.kx-tag').length");
    await tap(".kx-date-picker-trigger");
    const t0 = await ev("document.querySelector('.kx-date-picker-title').textContent");
    await tap(".kx-date-picker-nav[data-nav='1'] svg");
    const t1 = await ev("document.querySelector('.kx-date-picker-title').textContent");
    await ev("document.activeElement.blur(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
    await ev("document.querySelector('[data-toast-title]').click()"); await sleep(300);
    await tap(".kx-toast-close svg"); await sleep(400);
    const toastGone = await ev("!document.querySelector('.kx-toast-close')");
    await ev("document.querySelector('[data-opens=\"#filters-sheet\"]').click()"); await sleep(300);
    await tap(".kx-sheet-close svg"); await sleep(300);
    const sheetClosed = await ev("!document.getElementById('filters-sheet').open");
    check("tapping the icon inside each control still works: tag removed, next month shown, toast dismissed, sheet closed",
      tags1 === tags0 - 1 && t0 !== t1 && toastGone && sheetClosed, JSON.stringify({ tags0, tags1, t0, t1, toastGone, sheetClosed }));
    // Keyboard focus stays visible on icon-only buttons.
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp("Page.navigate", { url: u4 });
    await ready();
    const rings = [];
    for (let i = 0; i < 12; i++) {
      await cdp("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 }); await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 }); await sleep(80);
      const r = await ev("(() => { const e = document.activeElement; if (!e?.matches('button') || !e.querySelector('svg[data-lucide]')) return null; const cs = getComputedStyle(e); return { label: e.getAttribute('aria-label'), fv: e.matches(':focus-visible'), ring: cs.boxShadow !== 'none' || (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) }; })()");
      if (r) rings.push(r);
    }
    check("Tab reaches the icon-only buttons and each shows a visible focus ring", rings.length >= 3 && rings.every((r) => r.fv && r.ring), JSON.stringify(rings));
    const net = await ev("({ csp: window.__csp, foreign: performance.getEntriesByType('resource').map((e) => e.name).filter((n) => !n.startsWith(location.origin)) })");
    check("offline: every resource came from the project itself and nothing was blocked by a self-only CSP (no CDN, no runtime fetch)", net?.csp.length === 0 && net.foreign.length === 0, JSON.stringify(net));
    check("no script errors in the icons consumer, and the throwaway profile stayed signed out", errors.length === 0 && !signedIn(), errors.join(" | "));
    close(); s4.close();
  }
}

console.log("\n[11] complete library install and module dependency closure");
{
  const ids = readdirSync(join(root, "components")).filter(id => existsSync(join(root,"components",id,"manifest.json"))).sort();
  const complete = fresh("complete-library");
  const applied = run("apply", "--project", complete, ...ids, "--json");
  const inventory = run("inspect", "--project", complete, "--json");
  check("Every catalog component installs into one fresh consumer with unchanged file hashes", applied.code === 0 && inventory.json?.installed.length === ids.length && inventory.json.installed.every(c => c.files.every(f => f.state === "unchanged")), applied.err);
  const modules = ids.flatMap(id => JSON.parse(readFileSync(join(root,"components",id,"manifest.json"),"utf8")).files.filter(f=>f.type==="script").map(f=>"./kinetic/"+f.path));
  writeFileSync(join(complete,"index.html"),`<!doctype html><html><head><link rel="stylesheet" href="kinetic/tokens.css"></head><body><script type="module">window.imported=[];try {for(const url of ${JSON.stringify(modules)}) { await import(url); imported.push(url); }} catch(e) {window.importFailure=String(e)} window.ready=true;</script></body></html>`);
  const {server,url}=await serve(complete);
  if(browserPath){const {cdp,ev,errors,close}=await launch();await cdp("Page.navigate",{url});for(let i=0;i<100&&!(await ev("window.ready"));i++)await sleep(50);check("Every installed module imports in a real browser without a missing transitive file",await ev(`window.ready && !window.importFailure && imported.length === ${modules.length}`)&&errors.length===0,JSON.stringify({errors,failure:await ev("window.importFailure")}));close();}server.close();
  const rerun=run("apply","--project",complete,...ids,"--json");check("Complete-library reinstall writes nothing",rerun.code===0&&rerun.json.written.length===0&&!rerun.json.lockChanged);
}
console.log("\n[12] standalone Image Viewer honors must-answer dialogs");
{
  const project=fresh("viewer-only");const applied=run("apply","--project",project,"image-viewer","--json");
  const viewerInventory=run("inspect","--project",project,"--json");
  check("Image Viewer alone installs Window Layers",applied.code===0&&viewerInventory.json.installed.some(c=>c.id==="window-layers"));
  writeFileSync(join(project,"index.html"),`<!doctype html><html><body><dialog id="decision" data-must-answer><button autofocus>Cancel</button></dialog><script type="module">import {openImageViewer} from './kinetic/components/image-viewer/image-viewer.js';decision.showModal();openImageViewer([{src:'/sample.webp',alt:'Sample'}]);window.ready=true;</script></body></html>`);
  const {server,url}=await serve(project);if(browserPath){const{cdp,ev,errors,close}=await launch();await cdp("Page.navigate",{url});for(let i=0;i<100&&!(await ev("window.ready"));i++)await sleep(50);check("A fresh viewer cannot open over an unanswered modal decision",await ev("window.ready && decision.open && !document.querySelector('.kx-image-viewer[open]')")&&errors.length===0,errors.join(" | "));close();}server.close();
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
