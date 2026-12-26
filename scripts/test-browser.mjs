#!/usr/bin/env node
import { chatTests } from "./browser-tests/chat.mjs";
import { releaseTests } from "./browser-tests/release.mjs";
import { designQualityTests } from "./browser-tests/design-quality.mjs";
/**
 * Browser behavior tests for Kinetic's scripted components.
 *
 * Starts its own gallery server on a spare port, launches a headless
 * Chromium browser (Edge or Chrome) and drives it over the Chrome DevTools
 * Protocol with real key presses and pointer moves. No npm dependencies:
 * it uses Node's built-in fetch and WebSocket (Node 22+).
 *
 * Covers keyboard paths, focus return, hover rules, live-region setup,
 * 390px layouts, reduced motion and measured contrast for Dropdown Menu,
 * Tooltip, Toast, Sheet and Sidebar, then loads every gallery story and
 * fails on any JavaScript error.
 *
 * Browser: set KINETIC_BROWSER to an executable path, otherwise the usual
 * Edge / Chrome / Chromium install locations are tried.
 */
import { testDataDisplay } from "./test-browser-data.mjs";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { testOverlaysNav } from "./browser-tests/overlays-nav.mjs";
import { testExamplePages } from "./test-example-pages.mjs";
import { testRegressions } from "./browser-tests/regressions.mjs";
import { testPageChanges } from "./browser-tests/page-change.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

// How many ship, so adding one never means editing a number here.
const COMPONENT_COUNT = readdirSync(join(root, "components")).filter((id) => existsSync(join(root, "components", id, "manifest.json"))).length;
const PATTERN_COUNT = readdirSync(join(root, "examples")).filter((f) => f.endsWith(".json")).length;

const children = [];
let profileDir = null;
// Synchronous last resort, safe inside process "exit" handlers.
function cleanupSync() {
  for (const c of children) { try { c.kill(); } catch {} }
  if (profileDir) { try { rmSync(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch {} }
}
process.on("exit", cleanupSync);

function die(msg) { console.error(`test:browser — ${msg}`); process.exit(1); }

if (typeof WebSocket === "undefined") die(`needs Node 22 or newer for the built-in WebSocket (running ${process.version}).`);
if (!existsSync(join(root, "dist", "tokens.css"))) die("dist/tokens.css is missing. Run `npm run build` first.");

const CANDIDATES = {
  win32: [
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe"
  ],
  darwin: [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Chromium.app/Contents/MacOS/Chromium"
  ],
  linux: ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge"]
};
const browserPath = process.env.KINETIC_BROWSER || (CANDIDATES[process.platform] ?? []).find((p) => existsSync(p));
if (!browserPath || !existsSync(browserPath)) die("no Edge / Chrome / Chromium found. Set KINETIC_BROWSER to the browser executable.");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Set to hold back every gallery/stories.js request, to prove story loading
// waits for readiness instead of guessing a delay.
const STORIES_DELAY_MS = Number(process.env.KINETIC_TEST_STORIES_DELAY_MS || 0);
profileDir = mkdtempSync(join(tmpdir(), "kinetic-browser-"));

/* -------- gallery server on a spare port -------- */
const galleryPort = 20000 + Math.floor(Math.random() * 20000);
const server = spawn(process.execPath, [join(root, "scripts", "serve-gallery.mjs")], {
  env: { ...process.env, PORT: String(galleryPort) }, stdio: ["ignore", "pipe", "pipe"]
});
children.push(server);
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error("gallery server did not start")), 10000);
  server.stdout.on("data", (d) => { if (String(d).includes("http://")) { clearTimeout(t); res(); } });
  server.on("exit", (code) => rej(new Error(`gallery server exited (${code})`)));
}).catch((e) => die(e.message));
const ORIGIN = `http://localhost:${galleryPort}`;
const BASE = `${ORIGIN}/gallery/preview.html`;

/* -------- headless browser + CDP -------- */
const browser = spawn(browserPath, [
  "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
  // Keep the throwaway profile signed out and offline from the user's account.
  // Otherwise Edge signs in with the Windows account mid-run, syncs extensions,
  // and their welcome tabs push this page into the background (rAF and dialog
  // "close" events then stop and checks fail at random). The end of the run
  // checks that the profile stayed signed out.
  "--disable-sync", "--disable-extensions", "--disable-background-networking",
  "--disable-features=msImplicitSignin,msSeamlessWebToBrowserSignIn,msEnableWebToBrowserSignIn,msEnableAADWebToBrowserSignIn",
  "--remote-debugging-port=0", `--user-data-dir=${profileDir}`, "about:blank"
], { stdio: "ignore" });
children.push(browser);

let debugPort;
for (let i = 0; i < 100 && !debugPort; i++) {
  try { debugPort = readFileSync(join(profileDir, "DevToolsActivePort"), "utf8").split("\n")[0].trim(); } catch {}
  if (!debugPort) await sleep(100);
}
if (!debugPort) die(`browser did not open a debugging port (${browserPath}).`);

let targets = [];
for (let i = 0; i < 50 && !targets.some((t) => t.type === "page"); i++) {
  try { targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json(); } catch {}
  if (!targets.some((t) => t.type === "page")) await sleep(100);
}
const page = targets.find((t) => t.type === "page");
if (!page) die("browser opened no page target.");

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.addEventListener("open", r, { once: true }); ws.addEventListener("error", j, { once: true }); })
  .catch(() => die("could not connect to the browser's debugging socket."));

let seq = 0;
const pending = new Map();
const consoleErrors = [];
ws.addEventListener("message", (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); return; }
  if (d.method === "Fetch.requestPaused") {
    setTimeout(() => cdp("Fetch.continueRequest", { requestId: d.params.requestId }).catch(() => {}), STORIES_DELAY_MS);
    return;
  }
  if (d.method === "Runtime.exceptionThrown") consoleErrors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
  if (d.method === "Log.entryAdded" && d.params.entry.level === "error" && !/favicon\.ico/.test(d.params.entry.url ?? "")) {
    consoleErrors.push(`${d.params.entry.text} ${d.params.entry.url ?? ""}`.trim());
  }
});
const cdp = (method, params = {}) => new Promise((res, rej) => {
  const id = ++seq;
  const t = setTimeout(() => { pending.delete(id); rej(new Error(`CDP ${method} timed out`)); }, 15000);
  pending.set(id, (d) => { clearTimeout(t); res(d); });
  ws.send(JSON.stringify({ id, method, params }));
});
const ev = async (expr) => { const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value; };

const KEYS = { ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39, Home: 36, End: 35, PageUp: 33, PageDown: 34, Escape: 27, Enter: 13, Tab: 9, Backspace: 8, Delete: 46, " ": 32 };
async function key(k, shift = false) {
  const vk = KEYS[k] ?? k.toUpperCase().charCodeAt(0);
  const text = k === "Enter" ? "\r" : k.length === 1 ? k : undefined;
  const modifiers = shift ? 8 : 0;
  await cdp("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", key: k, code: k.length === 1 ? `Key${k.toUpperCase()}` : k, windowsVirtualKeyCode: vk, text, modifiers });
  await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: k, windowsVirtualKeyCode: vk, modifiers });
  await sleep(60);
}
async function mouse(type, x, y) { await cdp("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" ? "none" : "left", clickCount: 1 }); }
async function click(x, y) { await mouse("mouseMoved", x, y); await mouse("mousePressed", x, y); await mouse("mouseReleased", x, y); await sleep(80); }
async function center(sel) { return ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; })()`); }
// Poll for a condition instead of sleeping a fixed time, so slow machines don't flake.
async function until(expr, timeout = 4000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (await ev(expr).catch(() => false)) return true; await sleep(50); }
  return false;
}
// preview.js sets data-preview="ready" once the story is rendered and wired
// ("error" if it could not load). Bounded so a broken story fails, not hangs.
async function waitPreview() {
  const ok = await until("document.readyState === 'complete' && !!document.documentElement.dataset.preview", 10000 + STORIES_DELAY_MS);
  return ok ? ev("document.documentElement.dataset.preview") : "timeout";
}
async function load(component, story, width = 1024, height = 768) {
  await cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await cdp("Page.navigate", { url: `${BASE}?component=${component}&story=${story}` });
  await waitPreview();
  await sleep(150);
  await ev("document.body.focus()");
}
const active = () => ev("document.activeElement?.textContent?.trim() || document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName");

let pass = 0, fail = 0;
const failures = [];
function check(label, ok, detail = "") {
  if (ok) { pass++; console.log(`  PASS  ${label}`); }
  else { fail++; failures.push({ label, detail }); console.log(`  FAIL  ${label}${detail ? " — " + detail : ""}`); }
}

console.log("Kinetic browser tests");
console.log("---------------------");
console.log(`browser: ${browserPath}`);

await cdp("Page.enable"); await cdp("Runtime.enable"); await cdp("Log.enable");
if (STORIES_DELAY_MS) {
  await cdp("Network.enable");
  await cdp("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp("Fetch.enable", { patterns: [{ urlPattern: "*/gallery/stories.js*" }] });
  console.log(`(holding back gallery/stories.js by ${STORIES_DELAY_MS}ms on every load)`);
}

/* ---------- Dropdown Menu ---------- */
console.log("\n[dropdown-menu]");
await load("dropdown-menu", "actions");
await ev("document.querySelector('.kx-menu-trigger').focus()");
await key("ArrowDown");
check("ArrowDown on trigger opens and focuses first item",
  (await ev("!document.querySelector('.kx-menu-list').hidden && document.querySelector('.kx-menu-trigger').getAttribute('aria-expanded')")) === "true" && (await active()) === "Rename", await active());
await key("ArrowDown"); await key("ArrowDown");
check("ArrowDown skips the disabled item", (await active()) === "Delete", await active());
await key("ArrowDown");
check("ArrowDown wraps to the first item", (await active()) === "Rename", await active());
await key("End"); const e1 = await active(); await key("Home");
check("End / Home jump to last / first", e1 === "Delete" && (await active()) === "Rename");
await key("d"); const d1 = await active(); await key("d");
check("Type-ahead 'd' cycles Duplicate → Delete", d1 === "Duplicate" && (await active()) === "Delete", `${d1}, ${await active()}`);
await key("Escape");
check("Escape closes and returns focus to trigger",
  (await ev("document.querySelector('.kx-menu-list').hidden")) === true && (await ev("document.activeElement.classList.contains('kx-menu-trigger')")) === true);
await ev("window.__chosen = null; document.querySelector('.kx-menu').addEventListener('kx-menu-select', e => window.__chosen = e.detail.item.textContent.trim())");
await key("Enter"); const afterEnter = await active(); await key("ArrowDown"); await key("Enter");
check("Enter opens; Enter on an item fires kx-menu-select, closes, refocuses trigger",
  afterEnter === "Rename" && (await ev("window.__chosen")) === "Duplicate" && (await ev("document.querySelector('.kx-menu-list').hidden")) === true && (await ev("document.activeElement.classList.contains('kx-menu-trigger')")) === true,
  `afterEnter=${afterEnter} chosen=${await ev("window.__chosen")}`);
await key("ArrowUp");
check("ArrowUp on trigger opens and focuses last item", (await active()) === "Delete", await active());
await ev("window.__chosen = null");
const [dx, dy] = await center(".kx-menu-item[aria-disabled='true']"); await click(dx, dy);
check("Clicking a disabled item does nothing", (await ev("window.__chosen")) === null && (await ev("document.querySelector('.kx-menu-list').hidden")) === false);
await click(600, 600);
check("Click outside closes the menu", (await ev("document.querySelector('.kx-menu-list').hidden")) === true);
await ev("document.querySelector('.kx-menu-trigger').focus()"); await key("ArrowDown"); await key("Tab");
check("Tab closes the menu", (await ev("document.querySelector('.kx-menu-list').hidden")) === true);

await load("dropdown-menu", "align-end", 390, 700);
await ev("document.querySelector('.kx-menu-trigger').focus()"); await key("ArrowDown");
check("align=end list stays inside a 390px viewport",
  await ev("(() => { const r = document.querySelector('.kx-menu-list').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()"));

// Contrast of the danger item, idle and hovered, in both themes.
const CONTRAST = `(() => {
  const lum = (c) => { const unit = c.startsWith('color(') ? 1 : 255; const [r,g,b] = c.match(/[\\d.]+/g).slice(0,3).map(Number).map(v => v/unit).map(v => v <= 0.03928 ? v/12.92 : ((v+0.055)/1.055)**2.4); return 0.2126*r + 0.7152*g + 0.0722*b; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); };
  const item = document.querySelector('.kx-menu-item[data-intent=danger]');
  const probe = document.createElement('div'); document.body.appendChild(probe);
  const resolve = (v) => { probe.style.color = v; return getComputedStyle(probe).color; };
  const fg = getComputedStyle(item).color;
  const bg = resolve('var(--kx-color-bg-default)'), hover = resolve('var(--kx-color-bg-muted)');
  return Math.min(ratio(fg, bg), ratio(fg, hover));
})()`;
for (const theme of ["light", "dark"]) {
  await cdp("Page.navigate", { url: `${BASE}?component=dropdown-menu&story=actions&theme=${theme}` }); await waitPreview(); await sleep(150);
  const c = await ev(CONTRAST);
  check(`Danger menu item >= 4.5:1 on idle and hover backgrounds (${theme})`, c >= 4.5, `min ratio ${c?.toFixed?.(2)}`);
}

/* ---------- Tooltip ---------- */
console.log("\n[tooltip]");
await load("tooltip", "basic");
await key("Tab");
check("Keyboard focus shows the tooltip immediately", (await ev("document.getElementById('tt1').hidden")) === false);
await key("Escape");
check("Escape hides it and focus stays on the trigger",
  (await ev("document.getElementById('tt1').hidden")) === true && (await ev("document.activeElement.getAttribute('aria-describedby')")) === "tt1");
await key("Tab");
check("Tabbing on hides the first and shows the second",
  (await ev("document.getElementById('tt1').hidden")) === true && (await ev("document.getElementById('tt2').hidden")) === false);
await key("Tab", true); await ev("document.activeElement.blur()");
const [bx, by] = await center("[aria-describedby='tt1']");
await mouse("mouseMoved", bx, by); await sleep(120);
const earlyHidden = await ev("document.getElementById('tt1').hidden");
await sleep(400);
check("Hover shows after the delay, not before", earlyHidden === true && (await ev("document.getElementById('tt1').hidden")) === false);
const [tx, ty] = await center("#tt1");
for (let y = by; y >= ty; y -= 4) await mouse("mouseMoved", bx, y);
await mouse("mouseMoved", tx, ty); await sleep(150);
check("Moving the pointer onto the tooltip keeps it open (WCAG 1.4.13)", (await ev("document.getElementById('tt1').hidden")) === false);
await mouse("mouseMoved", 900, 600); await sleep(100);
check("Leaving hides it", (await ev("document.getElementById('tt1').hidden")) === true);
check("Tooltip has role=tooltip and is not focusable", await ev("(() => { const t = document.getElementById('tt1'); return t.getAttribute('role') === 'tooltip' && t.tabIndex < 0; })()"));

await load("tooltip", "basic", 390, 400);
await key("Tab"); await key("Tab");
check("Long tooltip near the left edge is shifted inside a 390px viewport",
  await ev("(() => { const r = document.getElementById('tt2').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()"),
  await ev("JSON.stringify(document.getElementById('tt2').getBoundingClientRect())"));

await load("tooltip", "bottom");
await key("Tab");
check("Bottom placement renders below the trigger",
  await ev("document.getElementById('tt3').getBoundingClientRect().top > document.querySelector('[aria-describedby=tt3]').getBoundingClientRect().bottom"));

/* ---------- Toast ---------- */
console.log("\n[toast]");
await load("toast", "tones");
check("Live region exists before any toast is shown",
  await ev("(() => { const r = document.querySelector('.kx-toast-region'); return !!r && r.getAttribute('role') === 'status' && r.getAttribute('aria-live') === 'polite' && r.children.length === 0; })()"));
await ev("[...document.querySelectorAll('[data-toast-title]')].find(b => b.textContent === 'Success').click()");
await ev("[...document.querySelectorAll('[data-toast-title]')].find(b => b.textContent === 'Info (stays)').click()");
check("Clicking triggers adds toasts with title, body and tone",
  await ev("(() => { const t = document.querySelectorAll('.kx-toast'); return t.length === 2 && t[0].dataset.tone === 'success' && t[0].querySelector('.kx-toast-body').textContent === 'Your profile is up to date.'; })()"));
const [sx, sy] = await center(".kx-toast[data-tone='success']");
await mouse("mouseMoved", sx, sy);
await sleep(5600);
check("Hovering pauses the 5s timer", (await ev("document.querySelectorAll('.kx-toast[data-tone=success]').length")) === 1);
await mouse("mouseMoved", 10, 10);
await sleep(5800);
check("After the pointer leaves, it hides once the remaining time runs out",
  (await ev("document.querySelectorAll('.kx-toast[data-tone=success]').length")) === 0);
check("duration=0 toast is still there", (await ev("document.querySelectorAll('.kx-toast[data-tone=info]').length")) === 1);
const [cx, cy] = await center(".kx-toast[data-tone='info'] .kx-toast-close"); await click(cx, cy); await sleep(500);
check("Dismiss button removes it", (await ev("document.querySelectorAll('.kx-toast').length")) === 0);
check("No toast took focus", (await ev("document.activeElement.closest('.kx-toast') === null")) === true);

await load("toast", "mobile", 390, 700);
await ev("document.querySelector('[data-toast-title]').click()"); await sleep(300);
check("Toast fits inside a 390px viewport",
  await ev("(() => { const r = document.querySelector('.kx-toast').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()"));

/* ---------- Sheet ---------- */
console.log("\n[sheet]");
await load("sheet", "right");
await ev("document.querySelector('[data-opens=\"#sh1\"]').focus()"); await key("Enter"); await sleep(400);
check("Enter on opener opens the sheet as a modal", (await ev("document.getElementById('sh1').open && document.getElementById('sh1').matches(':modal')")) === true);
check("Sheet is pinned to the right edge, full height",
  await ev("(() => { const r = document.querySelector('#sh1 .kx-sheet-panel').getBoundingClientRect(); return Math.abs(r.right - innerWidth) < 1 && Math.abs(r.height - innerHeight) < 1; })()"));
await ev("document.querySelector('#sh1 .kx-input').focus()"); await key("Enter"); await sleep(200);
check("Enter in a field submits as Apply (never as × or Reset)",
  (await ev("document.getElementById('sh1').returnValue")) === "apply",
  `open=${await ev("document.getElementById('sh1').open")} returnValue=${await ev("document.getElementById('sh1').returnValue")}`);
// Reopen if implicit submit closed it via the Reset/Apply button (expected form behavior).
await ev("const d = document.getElementById('sh1'); if (!d.open) { document.querySelector('[data-opens=\"#sh1\"]').click(); }"); await sleep(300);
await key("Escape"); await sleep(200);
check("Escape closes and returns focus to the opener",
  (await ev("document.getElementById('sh1').open")) === false && (await ev("document.activeElement.getAttribute('data-opens')")) === "#sh1");
await ev("document.querySelector('[data-opens=\"#sh1\"]').click()"); await sleep(400);
const [xx, xy] = await center("#sh1 .kx-sheet-close"); await click(xx, xy); await sleep(200);
check("× button closes", (await ev("document.getElementById('sh1').open")) === false);
await ev("document.querySelector('[data-opens=\"#sh1\"]').click()"); await sleep(400);
await click(50, 300); await sleep(200);
check("Backdrop click closes", (await ev("document.getElementById('sh1').open")) === false);
await ev("document.querySelector('[data-opens=\"#sh1\"]').click()"); await sleep(400);
const [px, py] = await center("#sh1 .kx-sheet-body p"); await click(px, py); await sleep(200);
check("Click inside the panel does not close", (await ev("document.getElementById('sh1').open")) === true);

await load("sheet", "bottom", 390, 700);
await ev("document.querySelector('[data-opens=\"#sh2\"]').click()"); await sleep(400);
check("Bottom sheet sits on the bottom edge, full width, ≤ 85% tall",
  await ev("(() => { const r = document.querySelector('#sh2 .kx-sheet-panel').getBoundingClientRect(); return Math.abs(r.bottom - innerHeight) < 1 && Math.abs(r.width - innerWidth) < 1 && r.height <= innerHeight * 0.85 + 1; })()"));

/* ---------- Alert Dialog ---------- */
console.log("\n[alert-dialog]");
await load("alert-dialog", "destructive");
await ev("document.getElementById('ad1-open').focus()");
await key("Enter"); await sleep(200);
check("Enter on opener opens alert-dialog modally with role=alertdialog and safe default focus on Cancel",
  (await ev("(() => { const d = document.getElementById('ad1'); return d.open && d.matches(':modal') && d.getAttribute('role') === 'alertdialog' && document.activeElement?.id === 'ad1-cancel'; })()")) === true,
  await active());
await key("Tab");
const afterTab1 = await ev("document.activeElement?.id");
await key("Tab");
const afterTab2 = await ev("document.activeElement?.id");
await key("Tab", true);
const afterShiftTab = await ev("document.activeElement?.id");
check("Focus is trapped inside alert-dialog (Tab cycles Cancel -> Confirm and stays inside modal; Shift+Tab returns)",
  afterTab1 === "ad1-confirm" && afterTab2 !== "ad1-bg" && afterTab2 !== "ad1-open" && (afterShiftTab === "ad1-cancel" || afterShiftTab === "ad1-confirm"),
  `t1=${afterTab1} t2=${afterTab2} st=${afterShiftTab}`);
await click(20, 20); await sleep(150);
check("Backdrop click does NOT dismiss alert-dialog and keeps focus inside",
  (await ev("document.getElementById('ad1').open && !!document.activeElement?.closest('#ad1')")) === true);
await key("Escape"); await sleep(150);
check("Escape cancels with returnValue='cancel', updates status, and restores focus to opener",
  (await ev("(() => { const d = document.getElementById('ad1'); return !d.open && d.returnValue === 'cancel' && document.activeElement?.id === 'ad1-open' && /Cancelled/.test(document.getElementById('ad1-status').textContent); })()")) === true);
await key("Enter"); await sleep(200);
await key("Tab"); await key("Enter"); await sleep(150);
check("Confirming closes with returnValue='confirm', fires confirm event, and restores focus to opener",
  (await ev("(() => { const d = document.getElementById('ad1'); return !d.open && d.returnValue === 'confirm' && document.activeElement?.id === 'ad1-open' && /Confirmed/.test(document.getElementById('ad1-status').textContent); })()")) === true);

await load("alert-dialog", "tones");
await ev("document.getElementById('ad4-open').click()"); await sleep(200);
check("Danger-first DOM order still puts safe default focus on Cancel",
  (await ev("document.activeElement?.id")) === "ad4-cancel", await ev("document.activeElement?.id"));
await key("Escape"); await sleep(150);

for (const [w, theme] of [[390, "light"], [320, "dark"]]) {
  await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: 700, deviceScaleFactor: 1, mobile: w < 768 });
  await cdp("Page.navigate", { url: `${BASE}?component=alert-dialog&story=mobile&theme=${theme}` });
  await waitPreview(); await sleep(150);
  await ev("document.getElementById('ad-mob-open').focus()"); await key("Enter"); await sleep(200);
  const m = await ev(`(() => {
    const d = document.getElementById('ad-mob');
    const p = d.querySelector('.kx-dialog-panel').getBoundingClientRect();
    const cancel = document.getElementById('ad-mob-cancel').getBoundingClientRect();
    const confirm = document.getElementById('ad-mob-confirm').getBoundingClientRect();
    const lum = (c) => { const unit = c.startsWith('color(') ? 1 : 255; const [r,g,b] = c.match(/[\\d.]+/g).slice(0,3).map(Number).map(v => v/unit).map(v => v <= 0.03928 ? v/12.92 : ((v+0.055)/1.055)**2.4); return 0.2126*r + 0.7152*g + 0.0722*b; };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); };
    const title = getComputedStyle(document.getElementById('ad-mob-t')).color;
    const panelBg = getComputedStyle(d.querySelector('.kx-dialog-panel')).backgroundColor;
    return {
      open: d.open,
      focus: document.activeElement?.id,
      inside: p.left >= 8 && p.right <= innerWidth - 8,
      stacked: confirm.bottom <= cancel.top + 1 && Math.abs(cancel.width - confirm.width) < 2,
      titleContrast: ratio(title, panelBg),
      over: document.documentElement.scrollWidth - document.documentElement.clientWidth
    };
  })()`);
  check(`Mobile alert-dialog at ${w}px (${theme}): fits gutters, stacks buttons cleanly, safe focus on Cancel, >= 4.5:1 title contrast`,
    m?.open && m.focus === "ad-mob-cancel" && m.inside && m.stacked && m.titleContrast >= 4.5 && m.over <= 0, JSON.stringify(m));
  await key("Escape"); await sleep(150);
}

/* ---------- Sidebar ---------- */
console.log("\n[sidebar]");
await load("sidebar", "app");
check("Desktop: Menu toggle absent, nav visible", await ev("getComputedStyle(document.getElementById('sb1')).display !== 'none'"));
await ev("document.querySelector('.kx-sidebar-group-toggle').focus()"); await key("Enter");
check("Group toggle collapses its list",
  (await ev("document.getElementById('sb1-settings').hidden")) === true && (await ev("document.querySelector('.kx-sidebar-group-toggle').getAttribute('aria-expanded')")) === "false");
await key(" ");
check("Space expands it again", (await ev("document.getElementById('sb1-settings').hidden")) === false);

await load("sidebar", "app", 390, 700);
check("Non-collapsible sidebar stays visible at 390px", await ev("getComputedStyle(document.getElementById('sb1')).display !== 'none' && document.getElementById('sb1').getBoundingClientRect().height > 0"));

await load("sidebar", "mobile", 390, 700);
check("Mobile: nav hidden, Menu visible",
  (await ev("getComputedStyle(document.getElementById('sb2')).display")) === "none" && (await ev("getComputedStyle(document.querySelector('.kx-sidebar-toggle')).display")) !== "none");
await ev("document.querySelector('.kx-sidebar-toggle').focus()"); await key("Enter");
check("Menu opens the nav", (await ev("getComputedStyle(document.getElementById('sb2')).display")) !== "none" && (await ev("document.querySelector('.kx-sidebar-toggle').getAttribute('aria-expanded')")) === "true");
await key("Tab"); await key("Escape");
check("Escape inside the nav closes it and refocuses Menu",
  (await ev("getComputedStyle(document.getElementById('sb2')).display")) === "none" && (await ev("document.activeElement.classList.contains('kx-sidebar-toggle')")) === true);

/* ---------- Reduced motion ---------- */
console.log("\n[reduced motion]");
await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await load("sheet", "right");
await ev("document.querySelector('[data-opens=\"#sh1\"]').click()"); await sleep(100);
check("Sheet has no slide animation under reduced motion", (await ev("getComputedStyle(document.getElementById('sh1')).animationName")) === "none");
await load("toast", "tones");
await ev("document.querySelector('[data-toast-title]').click()"); await sleep(50);
check("Toast has no slide animation under reduced motion", (await ev("getComputedStyle(document.querySelector('.kx-toast')).animationName")) === "none");

/* ---------- Data Table narrow widths ---------- */
// A wide table must scroll inside .kx-table-wrap. If the wrap stops being a
// containing block, its visually-hidden "Actions" header escapes the scroll
// box and the whole page scrolls sideways at 390 / 320px.
console.log("\n[table]");
await cdp("Emulation.setEmulatedMedia", { features: [] });
for (const [label, url] of [["Table story", `${BASE}?component=table&story=basic`], ["Searchable records pattern", `${BASE}?pattern=searchable-records`]]) {
  for (const w of [390, 320]) {
    await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: true });
    await cdp("Page.navigate", { url });
    await waitPreview();
    const m = await ev("({ page: document.documentElement.scrollWidth - document.documentElement.clientWidth, wrap: (w => w.scrollWidth > w.clientWidth)(document.querySelector('.kx-table-wrap')) })");
    check(`${label} at ${w}px: table scrolls in its wrapper, page does not`, m?.page <= 0 && m?.wrap === true, JSON.stringify(m));
  }
}

/* ---------- Searchable records pagination ---------- */
// Release blocker: page links were bare ?page=N, so inside the preview they
// navigated the iframe to preview.html?page=N, lost ?pattern=… and blanked
// the table. Paging must change the rows in place and respect both ends.
console.log("\n[records pagination]");
const REC = {
  rows: "[...document.querySelectorAll('#stage .kx-table tbody th[scope=row]')].map((t) => t.textContent).join(',')",
  // "focusable" tries to focus the link, then puts focus back where it was.
  state: `(() => {
    const had = document.activeElement;
    const link = (a) => a && { disabled: a.getAttribute('aria-disabled'), href: a.getAttribute('href'), focusable: (a.focus(), document.activeElement === a) };
    const out = { search: location.search, tableShown: !!document.querySelector('#stage .kx-table')?.offsetParent,
      range: document.getElementById('rec-range')?.textContent, focus: had?.textContent?.trim(),
      current: document.querySelector('#stage .kx-pagination [aria-current=page]')?.textContent,
      prev: link(document.querySelector('#stage .kx-pagination a[rel=prev]')), next: link(document.querySelector('#stage .kx-pagination a[rel=next]')),
      over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    had?.focus?.();
    return out;
  })()`
};
// A missing link is reported by the checks that follow, not by a crash here.
async function recClick(selector) {
  if (!(await ev(`!!document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({ block: 'center' }) || !!document.querySelector(${JSON.stringify(selector)})`))) return;
  const [x, y] = await center(selector);
  await click(x, y);
  await waitPreview();
}
async function recEnter(selector) {
  if (!(await ev(`(document.querySelector(${JSON.stringify(selector)})?.focus(), !!document.querySelector(${JSON.stringify(selector)}))`))) return;
  await key("Enter");
  await waitPreview();
}
for (const w of [1024, 390, 320]) {
  await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 768 });
  await cdp("Page.navigate", { url: `${BASE}?pattern=searchable-records` });
  await waitPreview();
  await until("document.getElementById('rec-pages')?.dataset.kxWired === 'true'");
  let st = await ev(REC.state);
  check(`[${w}px] page 1: first three projects, Prev disabled and out of the tab order`,
    (await ev(REC.rows)) === "kinetic-01,docs-site,billing-api" && st.range === "Showing 1–3 of 26 projects" &&
    st.prev?.disabled === "true" && st.prev.href === null && st.prev.focusable === false && st.next?.disabled === null && st.current === "1",
    JSON.stringify(st));
  await recClick("#stage .kx-pagination a[rel=prev]");
  check(`[${w}px] clicking disabled Prev changes nothing`, (await ev(REC.rows)) === "kinetic-01,docs-site,billing-api" && (await ev("location.search")) === "?pattern=searchable-records");

  await recClick('#stage .kx-pagination a[href*="page=9"]');
  await until("document.querySelector('#stage .kx-pagination [aria-current=page]')?.textContent === '9'", 3000);
  st = await ev(REC.state);
  check(`[${w}px] clicking 9 shows the last two projects in place; the preview URL keeps ?pattern=`,
    (await ev(REC.rows)) === "archive,prototype" && new URLSearchParams(st.search).get('pattern') === 'searchable-records' && new URLSearchParams(st.search).get('page') === '9' && st.tableShown &&
    st.range === "Showing 25–26 of 26 projects" && st.current === "9", JSON.stringify(st));
  check(`[${w}px] on the last page Next is disabled, out of the tab order, and focus is on page 9`,
    st.next?.disabled === "true" && st.next.href === null && st.next.focusable === false && st.prev?.disabled === null && st.focus === "9", JSON.stringify(st));
  await recClick("#stage .kx-pagination a[rel=next]");
  check(`[${w}px] clicking disabled Next changes nothing`, (await ev(REC.rows)) === "archive,prototype" && new URLSearchParams(await ev("location.search")).get('page') === '9');

  await recEnter("#stage .kx-pagination a[rel=prev]");
  st = await ev(REC.state);
  check(`[${w}px] Enter on Prev goes to page 8 and keeps focus on Prev`,
    (await ev(REC.rows)) === "analytics,legacy-api,sandbox" && st.current === "8" && st.focus === "Prev" && st.tableShown, JSON.stringify(st));
  await recEnter("#stage .kx-pagination a[rel=next]");
  st = await ev(REC.state);
  check(`[${w}px] Enter on Next to the last page moves focus to page 9 because Next is now disabled`,
    (await ev(REC.rows)) === "archive,prototype" && st.focus === "9" && st.next?.disabled === "true", JSON.stringify(st));

  await recClick('#stage .kx-pagination a[href*="page=1"]');
  await recEnter('#stage .kx-pagination a[href*="page=2"]');
  st = await ev(REC.state);
  check(`[${w}px] Enter on page 2 shows projects 4–6 in place with the table visible`,
    (await ev(REC.rows)) === "marketing-site,auth-service,mobile-app" && new URLSearchParams(st.search).get('pattern') === 'searchable-records' && new URLSearchParams(st.search).get('page') === '2' && st.tableShown &&
    st.range === "Showing 4–6 of 26 projects" && st.current === "2" && st.focus === "2" && st.prev?.disabled === null, JSON.stringify(st));
  await recEnter("#stage .kx-pagination a[rel=prev]");
  st = await ev(REC.state);
  check(`[${w}px] back on page 1 Prev is disabled again, focus moves to page 1, and the row menu still opens`,
    (await ev(REC.rows)) === "kinetic-01,docs-site,billing-api" && st.prev?.disabled === "true" && st.focus === "1" &&
    (await ev("(document.querySelector('#stage .kx-menu-trigger').click(), !document.querySelector('#stage .kx-menu-list').hidden)")) === true, JSON.stringify(st));
  await key("Escape");
  check(`[${w}px] paging never makes the page scroll sideways`, st.over <= 0, `over=${st.over}`);
}

/* ---------- Settings page saving ---------- */
// The settings forms had no handler, so Enter in a field submitted them and
// reloaded the preview without ?pattern= (blank stage). Saving must stay on
// the page, validate, and confirm through the status region.
console.log("\n[settings save]");
const SET = `(() => ({
  search: location.search,
  formShown: !!document.querySelector('#stage #sp-p1 form')?.offsetParent,
  saved: document.getElementById('sp-saved')?.textContent.includes('Saved') ?? false,
  focus: document.activeElement?.id || document.activeElement?.textContent?.trim().slice(0, 30),
  name: (i => i && { invalid: i.getAttribute('aria-invalid'), error: document.getElementById('sp-name-error')?.hidden ? '' : document.getElementById('sp-name-error')?.textContent, linked: (i.getAttribute('aria-describedby') ?? '').includes('sp-name-error') })(document.getElementById('sp-name')),
  email: (i => i && { invalid: i.getAttribute('aria-invalid'), error: document.getElementById('sp-email-error')?.hidden ? '' : document.getElementById('sp-email-error')?.textContent })(document.getElementById('sp-email')),
  over: document.documentElement.scrollWidth - document.documentElement.clientWidth
}))()`;
// A missing button is reported by the checks that follow, not by a crash here.
async function clickButton(selector) {
  if (!(await ev(`(b => (b?.scrollIntoView({ block: 'center' }), !!b))(document.querySelector(${JSON.stringify(selector)}))`))) return;
  const [x, y] = await center(selector);
  await click(x, y);
}
async function setValue(id, value) {
  await ev(`(i => { if (!i) return; i.focus(); i.value = ${JSON.stringify(value)}; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById(${JSON.stringify(id)}))`);
}
for (const w of [1024, 390, 320]) {
  await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 768 });
  await cdp("Page.navigate", { url: `${BASE}?pattern=settings-page` });
  await waitPreview();
  await until("document.getElementById('sp-saved')?.dataset.kxWired === 'true'");
  let st = await ev(SET);
  check(`[${w}px] nothing claims "Saved" before a save`, st?.saved === false && st.formShown, JSON.stringify(st));

  await ev("document.querySelector('#stage form input')?.focus()");
  await key("Enter"); await sleep(200); await waitPreview();
  st = await ev(SET);
  check(`[${w}px] Enter in Display name saves in place: preview keeps ?pattern=, form stays, "Saved" appears, focus stays in the field`,
    st?.search === "?pattern=settings-page" && st.formShown && st.saved && st.focus === "sp-name", JSON.stringify(st));

  await setValue("sp-name", "");
  await clickButton("#sp-p1 [type=submit]"); await waitPreview();
  st = await ev(SET);
  check(`[${w}px] saving an empty Display name shows its linked error, focuses it, and drops "Saved"`,
    st?.search === "?pattern=settings-page" && !st.saved && st.focus === "sp-name" &&
    st.name?.invalid === "true" && st.name.error === "Enter a display name." && st.name.linked, JSON.stringify(st));
  await setValue("sp-name", "Casey E.");
  st = await ev(SET);
  check(`[${w}px] typing a name clears the error and leaves no stale message to be read`,
    st?.name?.invalid === null && st.name.error === "" && (await ev("document.getElementById('sp-name-error').textContent")) === "", JSON.stringify(st));

  await setValue("sp-email", "not-an-email");
  await key("Enter"); await sleep(200); await waitPreview();
  st = await ev(SET);
  check(`[${w}px] Enter with a bad email keeps the page, flags the email and focuses it`,
    st?.search === "?pattern=settings-page" && !st.saved && st.focus === "sp-email" &&
    st.email?.invalid === "true" && /work email/.test(st.email.error), JSON.stringify(st));
  await setValue("sp-email", "member@kinetic.dev");

  await ev("document.getElementById('sp-t2')?.click()");
  await clickButton("#sp-p2 [type=submit]"); await sleep(200); await waitPreview();
  st = await ev(SET);
  check(`[${w}px] Save on the Notifications tab confirms in place`, new URLSearchParams(st?.search).get('pattern') === 'settings-page' && new URLSearchParams(st?.search).get('section') === 'sp-p2' && st.saved, JSON.stringify(st));
  check(`[${w}px] saving never makes the page scroll sideways`, st?.over <= 0, `over=${st?.over}`);
}

/* ---------- Every story loads without JavaScript errors ---------- */
/* ---------- Batch: Date Picker, Command Palette, File Upload, Stepper ---------- */
// Poll for a condition instead of sleeping a fixed time, so slow machines don't flake.
async function open(params, width = 1024, height = 900, theme = "light") {
  await cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 768 });
  await cdp("Page.navigate", { url: `${BASE}?${params}&theme=${theme}` });
  await waitPreview();
  await sleep(150);
  await ev("document.body.focus()");
}
const sel = (s) => JSON.stringify(s);


console.log("\n[gradient background artwork]");
for (const width of [320, 390, 1440]) {
  for (const theme of ["light", "dark"]) {
    await open("component=gradient-background&story=colorways", width, 1000, theme);
    const art = await ev("(async () => {const tiles = [...document.querySelectorAll('.kx-gradient-background[data-art]')]; const rects = tiles.map(n => n.getBoundingClientRect()); const images = await Promise.all(tiles.map(async n => { const img = new Image(); const uri = getComputedStyle(n).backgroundImage; img.src = uri.slice(5,-2); try { await img.decode(); return img.naturalWidth >= 400 && img.naturalHeight >= 240; } catch { return false; } })); return {fit: rects.every(r => r.width > 0 && r.left >= 0 && r.right <= innerWidth), colors: new Set(tiles.map(n => getComputedStyle(n).backgroundColor)).size, loaded: images.filter(Boolean).length, decorative: tiles.every(n => !n.hasAttribute('role') && !n.hasAttribute('tabindex') && !n.hasAttribute('aria-label'))};})()");
    check("six decorative gradient backdrops decode and fit at " + width + "px " + theme, art?.fit && art.loaded === 6 && art.colors === 6 && art.decorative, JSON.stringify(art));
    await open("component=gradient-background&story=glass-overlay", width, 1000, theme);
    const overlay = await ev("(() => { const panel = document.querySelector('.kx-gradient-background-demo .kx-card[data-surface=glass]'); const title = panel?.querySelector('h3'); const r = title?.getBoundingClientRect(); return panel?.textContent.includes('readable layer') && r?.width > 0 && r.right <= innerWidth && getComputedStyle(panel).backdropFilter.includes('blur'); })()");
    check("glass overlay retains visible content at " + width + "px " + theme, overlay);
  }
}

console.log("\n[chart components and dashboard]");
for (const width of [320, 390, 1440]) {
  for (const theme of ["light", "dark"]) {
    await open("pattern=analytics-dashboard", width, 1000, theme);
    const featured = await ev("(async () => { const hero = document.querySelector('.kx-dashboard-hero'), intro = document.querySelector('.kx-dashboard-intro'), products = document.querySelector('.kx-dashboard-product-table'), kpis = document.querySelector('.kx-dashboard-kpis'), charts = document.querySelector('.kx-dashboard-charts'); const image = new Image(); image.src = getComputedStyle(hero).backgroundImage.slice(5,-2); try { await image.decode(); } catch { return false; } const r = n => n.getBoundingClientRect(); return image.naturalWidth === 768 && r(intro).bottom < r(hero).top && r(kpis).bottom < r(products).top && r(products).bottom < r(charts).top && products.querySelectorAll('tbody tr').length === 3 && ((r(hero).right <= r(kpis).left) === (innerWidth > 700)); })()");
    check("dashboard at " + width + "px " + theme + ": gold artwork decodes and product table follows the featured KPIs", featured);
    const lampConsistent = await ev("(() => {const row=document.querySelector('[data-product-media=desk-lamp]')?.closest('tr'), card=document.querySelector('.kx-dashboard-aside .kx-product-card'), details=document.querySelector('#kx-dashboard-product'); return !!row && !!card && !!details && card.textContent.includes(row.cells[2].textContent.trim()+' units') && details.textContent.includes(row.querySelector('small').textContent.trim()) && Number(row.cells[3].textContent.replace(/[^0-9.]/g, '')) === Number(row.cells[2].textContent) * Number(card.querySelector('.kx-product-card-price').textContent.replace(/[^0-9.]/g, ''));})()");
    check("dashboard at " + width + "px " + theme + ": Form Desk Lamp row and product card agree on units, SKU and revenue", lampConsistent);
    const thumbs = await ev("(async () => { const imgs = [...document.querySelectorAll('.kx-dashboard-product-name img')]; await Promise.all(imgs.map(img => img.decode())); return imgs.length === 3 && imgs.every(img => img.naturalWidth === 144 && img.alt === ''); })()");
    check("dashboard at " + width + "px " + theme + ": all product thumbnails decode and stay decorative", thumbs);
    await cdp("Input.dispatchKeyEvent", {type:"rawKeyDown",key:"k",code:"KeyK",windowsVirtualKeyCode:75,modifiers:1});
    await cdp("Input.dispatchKeyEvent", {type:"keyUp",key:"k",code:"KeyK",windowsVirtualKeyCode:75,modifiers:1});
    check("dashboard at " + width + "px " + theme + ": Alt+K focuses the actual search field", (await ev("document.activeElement.id")) === "kx-dash-query");
    await ev("document.querySelector('[data-kx-product-check]').focus()");
    await key(" ");
    const selection = () => ev("(() => { const all=document.querySelector('[data-kx-products-all]'); return [document.querySelectorAll('[data-kx-product-check]:checked').length, all.checked, all.indeterminate, document.querySelector('.kx-dashboard-selection-count').textContent].join('|'); })()");
    check("dashboard at " + width + "px " + theme + ": keyboard row selection reflects mixed, all and none", (await selection()) === "1|false|true|1 selected" && await (async () => { await ev("document.querySelector('[data-kx-products-all]').focus()"); await key(" "); const all = (await selection()) === "3|true|false|3 selected"; await key(" "); return all && (await selection()) === "0|false|false|"; })());
    const ready = await until(`document.querySelectorAll("kx-chart[data-chart-ready] svg[role=img]").length === 3`);
    const checks = await ev(`(() => {
      const stage = document.querySelector("#stage");
      const charts = [...stage.querySelectorAll("kx-chart")];
      const visible = charts.every(c => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.height > 0; });
      return {
        fit: visible && stage.scrollWidth <= stage.clientWidth,
        stats: stage.querySelectorAll(".kx-stat-card").length,
        contents: stage.querySelectorAll(".kx-news-card,.kx-product-card").length,
        comparison: !!stage.querySelector('[data-kind=line] svg [stroke-dasharray]'),
        target: stage.querySelectorAll("[data-kind=bar] svg [data-chart-target]").length,
        donutLabels: stage.querySelectorAll("[data-kind=donut] .kx-chart-sources dt").length,
        tableRows: ["line", "bar", "donut"].map(kind => charts.find(c => c.dataset.kind === kind)?.querySelectorAll("tbody tr").length),
        anchors: [...stage.querySelectorAll("a[href^='#']")].every(a => document.getElementById(a.hash.slice(1))),
        theme: document.documentElement.dataset.theme
      };
    })()`);
    check(`dashboard at ${width}px ${theme}: all charts render, fit, and include semantic values and non-color comparison marks`,
      ready && checks?.fit && checks?.stats === 3 && checks?.contents === 2 && checks?.comparison && checks?.target === 3 && checks?.donutLabels === 4 &&
      checks?.tableRows?.join(",") === "3,3,4" && checks?.anchors && checks?.theme === theme, JSON.stringify(checks));
    await ev(`document.querySelector('[data-kind=line] summary').focus()`);
    await key("Enter");
    check(`dashboard ${width}px ${theme}: keyboard reveals exact values`, await until(`document.querySelector('[data-kind=line] details').open && document.querySelector('[data-kind=line] tbody td').textContent === "79"`));
  }
}
for (const [component, title] of [["line-chart", "Museum visits by week"], ["bar-chart", "Event registrations"], ["donut-chart", "Workshop budget"]]) {
  await open(`component=${component}&story=mobile`, 320, 800);
  check(`${component} standalone mobile example renders`, await until(`document.querySelector("kx-chart[data-chart-ready] h3")?.textContent === ${JSON.stringify(title)}`));
}
await ev(`(() => {
  const c = document.querySelector("kx-chart");
  for (const cell of c.querySelectorAll("tbody td")) cell.dataset.value = "0";
  c.render();
})()`);
check("donut with zero total shows a readable empty state, never NaN geometry",
  await ev(`document.querySelector('[data-chart-plot]').textContent === "No chart data available." && !document.querySelector('[data-chart-plot] svg')`));

console.log("\n[glass card default and fallback]");
for (const theme of ["light", "dark"]) {
  for (const width of [320, 1440]) {
    await cdp("Emulation.setEmulatedMedia", { features: [] });
    await open("component=card&story=glass", width, 800, theme);
    const glass = await ev(`(() => { const e=document.querySelector('.kx-card[data-surface="glass"]'), s=getComputedStyle(e), r=e.getBoundingClientRect(); return {blur:s.backdropFilter,fill:s.backgroundColor,fit:r.left>=0 && r.right<=innerWidth,font:getComputedStyle(e.querySelector('h3')).fontFamily}; })()`);
    check("Glass Card "+theme+" "+width+"px uses translucent fill, serif and blur without overflow",
      glass?.blur === "blur(14px)" && glass?.fill.startsWith("rgba") && glass.fit && glass.font.includes("Hanken Grotesk"), JSON.stringify(glass));
  }
}
await cdp("Emulation.setEmulatedMedia", { features: [{name:"prefers-reduced-transparency",value:"reduce"}] });
await open("component=card&story=glass", 390, 800, "light");
const noTransparency = await ev(`(() => { const s=getComputedStyle(document.querySelector('.kx-card[data-surface="glass"]')); return [s.backdropFilter,s.backgroundColor,matchMedia('(prefers-reduced-transparency: reduce)').matches]; })()`);
check("Reduced transparency turns glass into an opaque readable Card", noTransparency?.[0] === "none" && noTransparency[1].startsWith("rgb(") && noTransparency[2], JSON.stringify(noTransparency));
await cdp("Emulation.setEmulatedMedia", { features: [{name:"forced-colors",value:"active"}] });
await open("component=card&story=glass", 390, 800, "dark");
const highContrast = await ev(`(() => { const s=getComputedStyle(document.querySelector('.kx-card[data-surface="glass"]')); return [s.backdropFilter,s.backgroundColor,matchMedia('(forced-colors: active)').matches]; })()`);
check("Forced colors use an opaque glass fallback", highContrast?.[0] === "none" && highContrast[1].startsWith("rgb(") && highContrast[2], JSON.stringify(highContrast));
await cdp("Emulation.setEmulatedMedia", { features: [] });


console.log("\n[date-picker]");
await cdp("Emulation.setEmulatedMedia", { features: [] });
await open("component=date-picker&story=range");
await ev(`document.querySelector('.kx-date-picker-trigger').focus()`);
await key("Enter");
check("Enter on the calendar button opens the grid and focuses today (12 Jan 2027)",
  await until(`!document.querySelector('.kx-date-picker-popover').hidden && document.activeElement?.dataset.date === '2027-01-12'`), await active());
check("Month heading names the month", (await ev(`document.querySelector('.kx-date-picker-title').textContent`)) === "January 2027");
await key("ArrowRight"); await key("ArrowDown");
check("Right then Down moves one day and one week (→ 20 Jan)", (await ev("document.activeElement.dataset.date")) === "2027-01-20", await ev("document.activeElement.dataset.date"));
await key("End");
check("End jumps to Sunday of that week (24 Jan)", (await ev("document.activeElement.dataset.date")) === "2027-01-24");
await key("PageDown");
check("Page Down moves a month and re-renders the grid (24 Feb)",
  (await ev("document.activeElement.dataset.date")) === "2027-02-24" && (await ev(`document.querySelector('.kx-date-picker-title').textContent`)) === "February 2027");
await key("Enter");
check("Enter chooses the day, fills the field, closes and refocuses the calendar button",
  (await ev(`document.querySelector('.kx-date-picker-input').value`)) === "2027-02-24" &&
  (await ev(`document.querySelector('.kx-date-picker-popover').hidden`)) === true &&
  (await ev(`document.activeElement.classList.contains('kx-date-picker-trigger')`)) === true);
check("kx-date-change sets data-value on the root", (await ev(`document.querySelector('.kx-date-picker').dataset.value`)) === "2027-02-24");
await key("Enter");
await until(`!document.querySelector('.kx-date-picker-popover').hidden`);
check("Reopening focuses the chosen day, marked aria-selected",
  (await ev(`document.activeElement.dataset.date === '2027-02-24' && document.activeElement.getAttribute('aria-selected') === 'true'`)) === true);
await key("Escape");
check("Escape closes and returns focus to the calendar button",
  (await ev(`document.querySelector('.kx-date-picker-popover').hidden && document.activeElement.classList.contains('kx-date-picker-trigger')`)) === true);
// Out-of-range days are visible but cannot be chosen.
await key("Enter"); await until(`!document.querySelector('.kx-date-picker-popover').hidden`);
await ev(`document.querySelector('[data-date="2027-01-03"]') || null`);
for (let i = 0; i < 2; i++) await key("PageUp");
check("Days before the minimum are aria-disabled", (await ev(`document.querySelector('[data-date="2027-01-03"]')?.getAttribute('aria-disabled')`)) === "true");
check("Previous-month button is disabled at the minimum month", (await ev(`document.querySelector('[data-nav="-1"]').disabled`)) === true);
await ev(`document.querySelector('[data-date="2027-01-03"]').click()`);
check("Clicking a disabled day does not choose it", (await ev(`document.querySelector('.kx-date-picker-input').value`)) === "2027-02-24");
await key("Escape");
// Typed values.
await ev(`(() => { const i = document.querySelector('.kx-date-picker-input'); i.focus(); i.value = '2027-13-40'; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
check("A malformed typed date sets aria-invalid and shows a linked error",
  (await ev(`(() => { const i = document.querySelector('.kx-date-picker-input'); const e = document.getElementById(i.getAttribute('aria-describedby').split(' ').pop()); return i.getAttribute('aria-invalid') === 'true' && !e.hidden && /YYYY-MM-DD/.test(e.textContent); })()`)) === true);
await ev(`(() => { const i = document.querySelector('.kx-date-picker-input'); i.value = '2027-07-01'; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
check("An out-of-range typed date names the allowed range",
  /between 2027-01-04 and 2027-06-30/.test(await ev(`document.querySelector('.kx-field-error:not([hidden])')?.textContent ?? ''`)));
await ev(`(() => { const i = document.querySelector('.kx-date-picker-input'); i.value = '2027-03-15'; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
check("A valid typed date clears the error and updates data-value",
  (await ev(`!document.querySelector('.kx-date-picker-input').hasAttribute('aria-invalid') && document.querySelector('.kx-date-picker').dataset.value === '2027-03-15'`)) === true);
await ev(`document.querySelector('.kx-date-picker-input').focus()`);
await cdp("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "ArrowDown", code: "ArrowDown", windowsVirtualKeyCode: 40, modifiers: 1 });
await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowDown", code: "ArrowDown", windowsVirtualKeyCode: 40, modifiers: 1 });
check("Alt + Down in the field opens the calendar on the typed date",
  await until(`document.activeElement?.dataset?.date === '2027-03-15'`));
await key("Escape");

console.log("\n[command-palette]");
await open("component=command-palette&story=basic");
await ev(`document.querySelector('[data-opens="#cp1"]').focus()`);
await cdp("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "k", code: "KeyK", windowsVirtualKeyCode: 75, modifiers: 2 });
await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "k", code: "KeyK", windowsVirtualKeyCode: 75, modifiers: 2 });
check("Ctrl + K opens it as a modal with focus in the search input",
  await until(`document.getElementById('cp1').open && document.getElementById('cp1').matches(':modal') && document.activeElement.classList.contains('kx-command-palette-input')`));
check("First command is active via aria-activedescendant",
  (await ev(`document.getElementById(document.activeElement.getAttribute('aria-activedescendant'))?.textContent.trim().startsWith('Projects')`)) === true);
for (const ch of "inv") { await cdp("Input.insertText", { text: ch }); }
await sleep(50);
check("Typing filters by label and keywords; empty groups hide",
  (await ev(`[...document.querySelectorAll('#cp1 [role=option]')].filter(o => !o.hidden).map(o => o.dataset.command).join(',')`)) === "invite" &&
  (await ev(`document.querySelector('#cp1 .kx-command-palette-group').hidden`)) === true);
await ev(`(() => { const i = document.querySelector('#cp1 .kx-command-palette-input'); i.value = 'people'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
check("A keyword-only match ('people') finds Members and Invite",
  (await ev(`[...document.querySelectorAll('#cp1 [role=option]')].filter(o => !o.hidden).map(o => o.dataset.command).join(',')`)) === "go-members,invite");
await ev(`(() => { const i = document.querySelector('#cp1 .kx-command-palette-input'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
await key("ArrowUp");
check("Up from the first command wraps to the last enabled one, skipping the disabled Export",
  (await ev(`document.getElementById(document.activeElement.getAttribute('aria-activedescendant'))?.dataset.command`)) === "theme");
await key("ArrowUp");
check("Up again skips the disabled Export command",
  (await ev(`document.getElementById(document.activeElement.getAttribute('aria-activedescendant'))?.dataset.command`)) === "invite");
await key("Enter");
check("Enter runs the command: closes, fires kx-command, returns focus to the opener",
  await until(`!document.getElementById('cp1').open && document.getElementById('cp1-out').textContent === 'Ran: invite' && document.activeElement.matches('[data-opens="#cp1"]')`), await active());
await ev(`document.querySelector('[data-opens="#cp1"]').click()`);
await until(`document.getElementById('cp1').open`);
check("It reopens with a cleared query", (await ev(`document.querySelector('#cp1 .kx-command-palette-input').value`)) === "");
await key("Escape");
check("Escape closes without running anything", await until(`!document.getElementById('cp1').open`) && (await ev(`document.getElementById('cp1-out').textContent`)) === "Ran: invite");
await open("component=command-palette&story=states");
await ev(`document.getElementById('cp3-open').click()`);
await until(`document.getElementById('cp3').open`);
check("No matches shows a status message naming the query",
  (await ev(`(() => { const e = document.querySelector('#cp3 .kx-command-palette-empty'); return !e.hidden && e.getAttribute('role') === 'status' && e.textContent.includes('invoice'); })()`)) === true);
await key("Escape");
await ev(`document.querySelector('[data-opens="#cp2"]').click()`);
await until(`document.getElementById('cp2').open`);
check("Loading state shows Searching… and hides the list",
  (await ev(`getComputedStyle(document.querySelector('#cp2 .kx-command-palette-loading')).display !== 'none' && getComputedStyle(document.querySelector('#cp2 .kx-command-palette-list')).display === 'none'`)) === true);
await key("Escape");
await open("component=command-palette&story=mobile", 320, 640);
await ev(`document.querySelector('[data-opens="#cp4"]').click()`);
await until(`document.getElementById('cp4').open`);
check("At 320px the palette keeps a 16px margin each side",
  (await ev(`(() => { const r = document.querySelector('#cp4 .kx-command-palette-panel').getBoundingClientRect(); return Math.round(r.left) >= 16 && Math.round(innerWidth - r.right) >= 16; })()`)) === true);
await key("Escape");

console.log("\n[file-upload]");
const dropFiles = (target, files) => ev(`(() => {
  const dt = new DataTransfer();
  for (const [name, size, type] of ${JSON.stringify(files)}) dt.items.add(new File([new Uint8Array(size)], name, { type }));
  const zone = document.querySelector(${sel(target)}).querySelector('.kx-file-upload-dropzone');
  zone.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
  zone.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
})()`);
await open("component=file-upload&story=upload");
await dropFiles("#fu1", [["logo.svg", 2048, "image/svg+xml"], ["fail-guide.pdf", 4096, "application/pdf"]]);
check("Dropping two accepted files lists both, each with a named progress bar",
  (await ev(`[...document.querySelectorAll('#fu1 .kx-file-upload-item')].map(li => li.querySelector('[role=progressbar]').getAttribute('aria-labelledby') && document.getElementById(li.querySelector('[role=progressbar]').getAttribute('aria-labelledby')).textContent).join(',')`)) === "logo.svg,fail-guide.pdf");
check("Added files are announced politely", await until(`document.querySelector('#fu1 .kx-file-upload-status').textContent === '2 files added.'`));
check("Uploads finish: one done, the 'fail' file errors with a Retry button",
  await until(`(() => { const s = [...document.querySelectorAll('#fu1 .kx-file-upload-item')].map(li => li.dataset.status).join(','); return s === 'done,error' && !!document.querySelector('#fu1 [data-retry]'); })()`, 6000));
await ev(`document.querySelector('#fu1 [data-retry]').click()`);
check("Retry re-queues the file, removes the Retry button and fires kx-file-retry",
  await until(`[...document.querySelectorAll('#fu1 .kx-file-upload-item')][1].dataset.status !== 'error' && !document.querySelector('#fu1 [data-retry]')`));
check("The retried file completes", await until(`[...document.querySelectorAll('#fu1 .kx-file-upload-item')][1].dataset.status === 'done'`, 6000));
await dropFiles("#fu1", [["brand.zip", 100, "application/zip"], ["huge.png", 6 * 1024 * 1024, "image/png"], ["a.png", 10, "image/png"], ["b.png", 10, "image/png"]]);
check("Refused files are explained in a role=alert: type, size and the 3-file limit",
  (await ev(`(() => { const e = document.querySelector('#fu1 .kx-file-upload-error'); return !e.hidden && e.getAttribute('role') === 'alert' && /brand\\.zip isn't an accepted/.test(e.textContent) && /huge\\.png is larger than 5\\.0 MB/.test(e.textContent) && /b\\.png wasn't added: up to 3 files/.test(e.textContent); })()`)) === true,
  await ev(`document.querySelector('#fu1 .kx-file-upload-error').textContent`));
check("Only the file that fits was added (3 total)", (await ev(`document.querySelectorAll('#fu1 .kx-file-upload-item').length`)) === 3);
check("The drop zone shows the error state", (await ev(`document.getElementById('fu1').dataset.state`)) === "error");
await ev(`document.querySelectorAll('#fu1 [data-remove]')[0].focus()`);
await key("Enter");
check("Remove deletes the file and moves focus to the next file's Remove",
  (await ev(`document.querySelectorAll('#fu1 .kx-file-upload-item').length`)) === 2 &&
  (await ev(`document.activeElement.matches('[data-remove]') && document.activeElement.getAttribute('aria-label') === 'Remove fail-guide.pdf'`)) === true);
await key("Enter"); await key("Enter");
check("Removing the last file returns focus to the drop zone input",
  (await ev(`document.querySelectorAll('#fu1 .kx-file-upload-item').length === 0 && document.activeElement.classList.contains('kx-file-upload-input')`)) === true);
check("The drop zone shows a focus ring while its input has focus",
  (await ev(`getComputedStyle(document.querySelector('#fu1 .kx-file-upload-dropzone')).boxShadow !== 'none'`)) === true);
await open("component=file-upload&story=single");
await dropFiles(".kx-file-upload", [["first.png", 10, "image/png"]]);
await dropFiles(".kx-file-upload", [["second.png", 10, "image/png"]]);
check("A single-file upload replaces its file instead of refusing the new one",
  (await ev(`[...document.querySelectorAll('.kx-file-upload')[0].querySelectorAll('.kx-file-upload-name')].map(n => n.textContent).join(',')`)) === "second.png");
await dropFiles(".kx-file-upload:nth-of-type(2)", [["x.pdf", 10, "application/pdf"]]);
check("A disabled upload ignores drops", (await ev(`document.querySelectorAll('.kx-file-upload')[1].querySelectorAll('.kx-file-upload-item').length`)) === 0);

console.log("\n[stepper]");
await open("component=stepper&story=flow");
check("The first step starts as the current step, announced as such",
  (await ev(`(() => { const s = document.querySelector('.kx-stepper-step'); return s.getAttribute('aria-current') === 'step' && s.querySelector('.kx-stepper-sr').textContent === ', current step'; })()`)) === true);
await ev(`document.querySelector('[data-step-next]').click()`);
check("Next with an empty required field stays, marks the step 'needs attention' and focuses the field",
  (await ev(`(() => { const s = document.querySelector('.kx-stepper-step'); const i = document.getElementById('sf-company'); return s.dataset.status === 'error' && /needs attention/.test(s.textContent) && document.activeElement === i && i.getAttribute('aria-invalid') === 'true'; })()`)) === true);
check("The field error uses the step's message and is linked by aria-describedby",
  (await ev(`(() => { const i = document.getElementById('sf-company'); const e = document.getElementById(i.getAttribute('aria-describedby')); return e?.textContent === 'Enter your company name.' && !e.hidden; })()`)) === true);
await cdp("Input.insertText", { text: "Example Workspace" });
check("Fixing the field clears its error and the step's warning",
  (await ev(`!document.getElementById('sf-company').hasAttribute('aria-invalid') && document.querySelector('.kx-stepper-step').dataset.status === 'current'`)) === true);
await ev(`document.querySelector('[data-step-next]').click()`);
check("Next moves on: step 1 completed, step 2 current, focus on the step 2 heading",
  (await ev(`(() => { const s = document.querySelectorAll('.kx-stepper-step'); return s[0].dataset.status === 'complete' && s[1].getAttribute('aria-current') === 'step' && document.activeElement.id === 'sf-h2'; })()`)) === true, await active());
await ev(`document.querySelectorAll('.kx-steps-panel')[1].querySelector('[data-step-back]').click()`);
check("Back returns to step 1 and keeps what was typed",
  (await ev(`document.activeElement.id === 'sf-h1' && document.getElementById('sf-company').value === 'Example Workspace'`)) === true);
await ev(`document.querySelector('[data-step-next]').click()`);
await ev(`(() => { const i = document.getElementById('sf-email'); i.value = 'not-an-email'; })()`);
await ev(`document.querySelectorAll('.kx-steps-panel')[1].querySelector('[data-step-next]').click()`);
check("An invalid email blocks step 2", (await ev(`document.querySelectorAll('.kx-stepper-step')[1].dataset.status`)) === "error");
await ev(`(() => { const i = document.getElementById('sf-email'); i.value = 'member@orca.dev'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
await ev(`document.querySelectorAll('.kx-steps-panel')[1].querySelector('[data-step-next]').click()`);
await ev(`document.querySelector('[data-step-finish]').click()`);
check("Finishing marks every step complete and focuses the done message",
  (await ev(`[...document.querySelectorAll('.kx-stepper-step')].every(s => s.dataset.status === 'complete') && !document.querySelector('.kx-steps-done').hidden && document.activeElement.closest('.kx-steps-done') !== null`)) === true);
await open("component=stepper&story=mobile", 320, 640);
check("At 320px a five-step stepper shows every marker and only the current label, inside the screen",
  (await ev(`(() => { const ol = document.querySelector('.kx-stepper'); const vis = [...ol.querySelectorAll('.kx-stepper-label')].filter(l => l.offsetParent); return ol.querySelectorAll('.kx-stepper-marker').length === 5 && vis.length === 1 && vis[0].textContent === 'Delivery speed' && ol.scrollWidth <= ol.clientWidth && ol.getBoundingClientRect().right <= innerWidth; })()`)) === true);

console.log("\n[batch layout, both themes]");
const BATCH = { "date-picker": ["range", "states", "mobile"], "command-palette": ["basic", "states", "mobile"], "file-upload": ["upload", "states", "single", "mobile"], stepper: ["indicator", "flow", "vertical", "mobile"] };
const layoutFails = [];
for (const theme of ["light", "dark"]) {
  for (const [c, ids] of Object.entries(BATCH)) {
    for (const id of ids) {
      for (const w of [1024, 390, 320]) {
        const before = consoleErrors.length;
        await open(`component=${c}&story=${id}`, w, 900, theme);
        const m = await ev(`({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, theme: document.documentElement.dataset.theme })`);
        if (m.over > 0 || m.theme !== theme || consoleErrors.length > before) layoutFails.push(`${theme} ${c}/${id}@${w}: overflow ${m.over} ${consoleErrors.slice(before).join(" | ")}`);
      }
    }
  }
}
check("Every new story renders without JS errors or sideways scroll at 1024 / 390 / 320 in light and dark", layoutFails.length === 0, layoutFails.join("; "));
// The calendar must also fit when open on the smallest screen.
await open("component=date-picker&story=mobile", 320, 700, "dark");
await ev(`document.querySelector('.kx-date-picker-trigger').click()`);
await until(`!document.querySelector('.kx-date-picker-popover').hidden`);
check("Open calendar fits a 320px screen in dark theme",
  (await ev(`(() => { const r = document.querySelector('.kx-date-picker-popover').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; })()`)) === true);

console.log("\n[onboarding pattern]");
await open("pattern=onboarding", 390, 900);
await until("!!document.querySelector('#ob-steps[data-kx-wired]')");
await ev(`document.querySelector('#ob-steps [data-step-next]').click()`);
check("The empty launch date shows one error message, not the date picker's and the browser's both",
  (await ev(`[...document.getElementById('ob-launch').closest('.kx-field').querySelectorAll('.kx-field-error')].filter(e => !e.hidden).map(e => e.textContent).join(' | ')`)) === "Enter a date.",
  await ev(`[...document.getElementById('ob-launch').closest('.kx-field').querySelectorAll('.kx-field-error')].filter(e => !e.hidden).map(e => e.textContent).join(' | ')`));
check("Continue on an empty first step flags both the name and the launch date",
  (await ev(`document.getElementById('ob-name').getAttribute('aria-invalid') === 'true' && document.getElementById('ob-launch').getAttribute('aria-invalid') === 'true' && document.activeElement.id === 'ob-name' && document.querySelector('#ob-steps .kx-stepper-step').dataset.status === 'error'`)) === true, await active());
await cdp("Input.insertText", { text: "Example Workspace" });
await ev(`(() => { const i = document.getElementById('ob-launch'); i.value = '2027-02-01'; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await ev(`document.querySelector('#ob-steps [data-step-next]').click()`);
check("With both fixed, Continue reaches the Brand step and focuses its heading",
  (await ev(`document.activeElement.id === 'ob-h2' && document.querySelectorAll('#ob-steps .kx-stepper-step')[0].dataset.status === 'complete'`)) === true, await active());
await ev(`document.querySelectorAll('#ob-steps .kx-steps-panel')[1].querySelector('[data-step-next]').click()`);
check("The Brand step refuses to continue without a logo and says why",
  (await ev(`(() => { const e = document.querySelector('#ob-files .kx-file-upload-error'); return !e.hidden && e.textContent === 'Add your logo to continue.' && document.activeElement.id === 'ob-files-input'; })()`)) === true);
await dropFiles("#ob-files", [["orca-logo.svg", 3000, "image/svg+xml"]]);
check("Adding the logo clears the error and the upload completes",
  await until(`document.querySelector('#ob-files .kx-file-upload-error').hidden && document.querySelector('#ob-files .kx-file-upload-item')?.dataset.status === 'done'`, 5000));
await ev(`document.querySelectorAll('#ob-steps .kx-steps-panel')[1].querySelector('[data-step-next]').click()`);
check("Continue reaches the Team step", (await ev(`document.activeElement.id`)) === "ob-h3");
await cdp("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "k", code: "KeyK", windowsVirtualKeyCode: 75, modifiers: 2 });
await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "k", code: "KeyK", windowsVirtualKeyCode: 75, modifiers: 2 });
await until(`document.getElementById('ob-palette').open`);
check("Ctrl + K offers every step reached so far",
  (await ev(`[...document.querySelectorAll('#ob-palette [role=option]')].every(o => o.getAttribute('aria-disabled') !== 'true')`)) === true);
await key("Escape");
await until(`!document.getElementById('ob-palette').open`);
// Open from the visible button: its focus-return must not undo the jump.
await ev(`document.querySelector('[data-opens="#ob-palette"]').focus()`);
await key("Enter");
await until(`document.getElementById('ob-palette').open`);
await cdp("Input.insertText", { text: "launch" });
// The dialog's "close" event (which returns focus to the opener) fires after
// close() returns, so wait for it before judging where focus ended up.
await ev(`(window.__obClosed = new Promise((r) => document.getElementById('ob-palette').addEventListener('close', () => setTimeout(r, 50), { once: true })), true)`);
await key("Enter");
await ev(`window.__obClosed`);
check("Running 'Workspace' from the palette jumps back and leaves focus on that step's heading, not the opener",
  (await ev(`!document.getElementById('ob-palette').open && document.activeElement.id === 'ob-h1'`)) === true, await active());
check("Jumping back keeps the entered values", (await ev(`document.getElementById('ob-name').value === 'Example Workspace' && document.getElementById('ob-launch').value === '2027-02-01'`)) === true);
for (let i = 0; i < 2; i++) await ev(`document.querySelector('#ob-steps .kx-steps-panel:not([hidden]) [data-step-next]').click()`);
await ev(`document.querySelector('#ob-steps [data-step-finish]').click()`);
check("Create workspace finishes the flow and focuses the success message",
  (await ev(`!document.querySelector('#ob-steps .kx-steps-done').hidden && document.activeElement.textContent === 'Workspace created'`)) === true, await active());
const obFails = [];
for (const theme of ["light", "dark"]) for (const w of [1024, 390, 320]) {
  const before = consoleErrors.length;
  await open("pattern=onboarding", w, 900, theme);
  const over = await ev("document.documentElement.scrollWidth - document.documentElement.clientWidth");
  if (over > 0 || consoleErrors.length > before) obFails.push(`${theme}@${w}: overflow ${over} ${consoleErrors.slice(before).join(" | ")}`);
}
check("Onboarding renders without JS errors or sideways scroll at 1024 / 390 / 320 in light and dark", obFails.length === 0, obFails.join("; "));

/* ---------- Expansion: Accordion, Popover, Slider, Filter Chip, Tag Input, Tree View ---------- */
const typeText = (text) => cdp("Input.insertText", { text });
async function touchTap(x, y) {
  await cdp("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, radiusX: 6, radiusY: 6 }] });
  await sleep(40);
  await cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(200);
}
const focusId = () => ev("document.activeElement?.id || ''");
// Hidden means both: the attribute is set and CSS doesn't override it (a
// display: flex rule beats [hidden] unless the component handles it).
const hidden = (s) => ev(`(() => { const el = document.querySelector(${sel(s)}); return el.hidden && getComputedStyle(el).display === 'none'; })()`);
const text = (s) => ev(`document.querySelector(${sel(s)}).textContent.trim()`);
const attr = (s, a) => ev(`document.querySelector(${sel(s)}).getAttribute(${sel(a)})`);
// Anything poking past the frame edge, ignoring deliberate scroll / clip containers.
const OVERFLOWING = `(() => { const W = innerWidth, bad = [];
  for (const el of document.querySelectorAll('#stage *')) {
    if (el.closest('[hidden]') || getComputedStyle(el).display === 'none') continue;
    let p = el.parentElement, clipped = false;
    while (p && p.id !== 'stage') { if (getComputedStyle(p).overflowX !== 'visible') { clipped = true; break; } p = p.parentElement; }
    if (clipped) continue;
    const r = el.getBoundingClientRect(); if (r.width && (r.right > W + 0.5 || r.left < -0.5)) bad.push(el.tagName + '.' + el.className);
  } return bad.slice(0, 3); })()`;

console.log("\n[accordion]");
await open("component=accordion&story=faq");
await ev(`document.getElementById('ac1-t1').focus()`);
await key("ArrowDown");
check("Down Arrow moves to the next header", (await focusId()) === "ac1-t2");
await key("Enter");
check("Enter opens that section and shows its panel", (await attr("#ac1-t2", "aria-expanded")) === "true" && (await hidden("#ac1-p2")) === false && (await hidden("#ac1-p1")) === false);
await key(" ");
check("Space closes it again; focus stays on the header", (await hidden("#ac1-p2")) === true && (await focusId()) === "ac1-t2");
await key("End"); const endId = await focusId(); await key("Home"); const homeId = await focusId(); await key("ArrowUp");
check("End / Home jump to the last / first header and Up wraps", endId === "ac1-t4" && homeId === "ac1-t1" && (await focusId()) === "ac1-t4", `${endId} ${homeId} ${await focusId()}`);
await click(...(await center("#ac1-t3")));
check("A disabled section stays focusable but does not open", (await hidden("#ac1-p3")) === true && (await attr("#ac1-t3", "aria-expanded")) === "false");
check("A closed panel is not rendered, so its link is out of the Tab order",
  await ev(`getComputedStyle(document.getElementById('ac1-p2')).display === 'none'`));
await open("component=accordion&story=single");
await click(...(await center("#ac2-t2")));
check("data-single: opening Size closes File type", (await hidden("#ac2-p2")) === false && (await hidden("#ac2-p1")) === true && (await attr("#ac2-t1", "aria-expanded")) === "false");
await open("component=accordion&story=mobile", 320, 700, "dark");
check("Mobile: long headers wrap, each header is >= 44px tall and nothing overflows 320px",
  await ev(`[...document.querySelectorAll('.kx-accordion-trigger')].every((t) => t.getBoundingClientRect().height >= 44)`) && (await ev(OVERFLOWING)).length === 0);

console.log("\n[popover]");
await open("component=popover&story=form");
await click(...(await center(".kx-popover-trigger")));
check("Opening moves focus into the popover's field and sets aria-expanded",
  (await focusId()) === "pv1-input" && (await attr(".kx-popover-trigger", "aria-expanded")) === "true");
await ev(`document.getElementById('pv1-input').select()`); await key("Backspace"); await key("Enter");
check("Saving an empty name shows a linked error, keeps it open and focus in the field",
  (await hidden("#pv1-error")) === false && (await attr("#pv1-input", "aria-invalid")) === "true" &&
  (await attr("#pv1-input", "aria-describedby")) === "pv1-error" && (await hidden("#pv1")) === false && (await focusId()) === "pv1-input");
await typeText("Logos 2027"); await key("Enter");
check("A valid name closes it, returns focus to the trigger and confirms",
  (await hidden("#pv1")) === true && (await ev("document.activeElement.classList.contains('kx-popover-trigger')")) === true &&
  (await text("#pv1-status")) === "Renamed to Logos 2027." && (await text("#pv1-name")) === "Logos 2027");
await key("Enter");
check("Enter on the trigger reopens it", (await hidden("#pv1")) === false);
await key("Escape");
check("Escape closes it and returns focus to the trigger", (await hidden("#pv1")) === true && (await ev("document.activeElement.classList.contains('kx-popover-trigger')")) === true);
await click(...(await center(".kx-popover-trigger")));
await click(900, 600);
check("Clicking outside closes it without pulling focus back to the trigger",
  (await hidden("#pv1")) === true && (await ev("document.activeElement.classList.contains('kx-popover-trigger')")) === false);
// A short frame leaves no room below the bottom button, as in a gallery iframe sized to its content.
await open("component=popover&story=edges", 320, 340, "dark");
await click(...(await center("[aria-controls='pv3']")));
const flip = await ev(`(() => { const p = document.getElementById('pv3'), t = document.querySelector('[aria-controls=pv3]'); const r = p.getBoundingClientRect(), tr = t.getBoundingClientRect(); return { side: p.dataset.side, above: r.bottom <= tr.top, inside: r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; })()`);
check("At 320: a popover with no room below flips above its button and stays on screen", flip.side === "top" && flip.above && flip.inside, JSON.stringify(flip));
await key("Escape");
await click(...(await center("[aria-controls='pv2']")));
check("At 320: an end-aligned popover at the right edge stays inside the screen",
  await ev(`(() => { const r = document.getElementById('pv2').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()`));
await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
for (const w of [390, 320]) {
  await open("component=popover&story=mobile", w, 700, w === 320 ? "dark" : "light");
  await touchTap(...(await center(".kx-popover-trigger")));
  const inside = await ev(`(() => { const p = document.getElementById('pv4'); if (p.hidden) return 'closed'; const r = p.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()`);
  await touchTap(10, 250);
  check(`Touch at ${w}: tap opens it inside the screen; tapping outside closes it`, inside === true && (await hidden("#pv4")) === true, String(inside));
}
await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });

console.log("\n[slider]");
await open("component=slider&story=single");
await ev(`document.getElementById('sl1').focus()`);
await key("ArrowRight");
check("Right Arrow moves one step; visible and spoken values carry the unit",
  (await ev("document.getElementById('sl1').value")) === "60" && (await text("#stage .kx-slider-value")) === "60 MB" && (await attr("#sl1", "aria-valuetext")) === "60 MB");
await key("End"); const atEnd = await ev("document.getElementById('sl1').value"); await key("Home");
check("End / Home jump to the maximum / minimum", atEnd === "200" && (await ev("document.getElementById('sl1').value")) === "0");
const trackPt = await ev(`(() => { const r = document.getElementById('sl1').getBoundingClientRect(); return [r.left + r.width * 0.75, r.top + r.height / 2]; })()`);
await click(...trackPt);
const sv = Number(await ev("document.getElementById('sl1').value"));
const fill = Number(await ev(`getComputedStyle(document.querySelector('#stage .kx-slider-control')).getPropertyValue('--kx-slider-to-n')`));
check("Clicking the track moves the value there and the filled part follows", sv >= 130 && sv <= 170 && Math.abs(fill - sv / 200) < 0.001, `value=${sv} fill=${fill}`);
check("The disabled slider is a disabled native range", await ev("document.getElementById('sl2').disabled && document.getElementById('sl2').type === 'range'"));
await open("component=slider&story=range");
await ev(`(() => { window.__sl = []; document.querySelector('.kx-slider').addEventListener('kx-slider-change', (e) => window.__sl.push(e.detail)); document.querySelector('[data-thumb=min]').focus(); })()`);
await key("End");
check("Range: the min thumb can't pass the max thumb (stops one step below) and the value reads both ends",
  (await ev("document.querySelector('[data-thumb=min]').value")) === "110" && (await text(".kx-slider-value")) === "$110 – $120" &&
  (await ev("window.__sl.at(-1)?.min === 110 && window.__sl.at(-1)?.max === 120")) === true, await text(".kx-slider-value"));
await key("Home");
const [mx, my] = await ev(`(() => { const i = document.querySelector('[data-thumb=max]'); const r = i.getBoundingClientRect(); const t = 20; const f = (i.value - i.min) / (i.max - i.min); return [r.left + t / 2 + (r.width - t) * f, r.top + r.height / 2]; })()`);
await mouse("mouseMoved", mx, my); await mouse("mousePressed", mx, my);
// A drag is a move with the button held (buttons: 1); plain mouseMoved is a hover.
for (let d = 1; d <= 5; d++) await cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: mx + d * 25, y: my, button: "left", buttons: 1 });
await mouse("mouseReleased", mx + 125, my); await sleep(80);
const maxAfter = Number(await ev("document.querySelector('[data-thumb=max]').value"));
check("Range: dragging the max thumb with the mouse moves only the max value", maxAfter > 120 && (await ev("document.querySelector('[data-thumb=min]').value")) === "0", `max=${maxAfter}`);
await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await open("component=slider&story=mobile", 320, 700, "dark");
const coarse = await ev("matchMedia('(pointer: coarse)').matches");
const thumbPx = await ev(`parseFloat(getComputedStyle(document.querySelector('.kx-slider')).getPropertyValue('--kx-slider-thumb'))`);
const tt = await ev(`(() => { const i = document.querySelector('[data-thumb=max]'); const r = i.getBoundingClientRect(); const t = parseFloat(getComputedStyle(i.closest('.kx-slider')).getPropertyValue('--kx-slider-thumb')); return [r.left + t / 2 + (r.width - t) * 0.4, r.top + r.height / 2]; })()`);
await cdp("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: tt[0], y: tt[1] }] });
for (let d = 1; d <= 6; d++) { await cdp("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: tt[0] + d * 12, y: tt[1] }] }); await sleep(16); }
await cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(100);
const touchMax = Number(await ev("document.querySelector('[data-thumb=max]').value"));
check("Touch at 320: thumbs grow to 28px and dragging the max thumb by finger moves it",
  coarse === true && thumbPx === 28 && touchMax > 40 && (await ev(OVERFLOWING)).length === 0, `coarse=${coarse} thumb=${thumbPx} max=${touchMax}`);
await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });

console.log("\n[filter-chip]");
await open("component=filter-chip&story=counts");
await click(...(await center("[data-value=vector]")));
check("Pressing a chip toggles aria-pressed and the result line updates",
  (await attr("[data-value=vector]", "aria-pressed")) === "true" && (await text("#fc1-status")) === "Showing 20 files: Images, Vectors.");
await click(...(await center("[data-value=video]")));
check("A zero-count chip (aria-disabled) does not toggle", (await attr("[data-value=video]", "aria-pressed")) === "false");
check("Counts carry a hidden unit, so the name reads 'Images 12 files'",
  (await ev(`document.querySelector('[data-value=image]').textContent.replace(/\\s+/g, ' ').trim()`)) === "Images12 files");
await ev(`document.querySelector('[data-value=image]').focus()`); await key("ArrowRight"); const afterRight = await attr(":focus", "data-value"); await key("End");
check("Right Arrow / End move between chips (disabled ones included)", afterRight === "vector" && (await attr(":focus", "data-value")) === "video");
await ev(`document.querySelector('[data-chip-clear]').focus()`); await key("Enter");
check("Clear releases every chip, hides itself and moves focus to the first chip",
  (await ev(`[...document.querySelectorAll('.kx-chip')].every((c) => c.getAttribute('aria-pressed') === 'false')`)) === true &&
  (await hidden("[data-chip-clear]")) === true && (await attr(":focus", "data-value")) === "image" && (await text("#fc1-status")) === "Showing all 24 files.");
await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await open("component=filter-chip&story=scroll", 320, 700, "dark");
const chipH = await ev(`document.querySelector('.kx-chip').getBoundingClientRect().height`);
await touchTap(...(await center("[data-value=draft]")));
const tapPressed = await attr("[data-value=draft]", "aria-pressed");
await ev(`document.querySelector('[data-value=draft]').focus()`); await key("End");
const scroll = await ev(`(() => { const g = document.querySelector('.kx-chip-group'), c = document.querySelector('[data-value=archived]'); const gr = g.getBoundingClientRect(), cr = c.getBoundingClientRect(); return { scrolls: g.scrollWidth > g.clientWidth, left: g.scrollLeft, visible: cr.right <= gr.right + 1 && cr.left >= gr.left - 1 }; })()`);
check("Scrolling row at 320: 40px touch chips, tap toggles, End scrolls the last chip into view, page does not overflow",
  chipH === 40 && tapPressed === "true" && scroll.scrolls && scroll.left > 0 && scroll.visible && (await ev(OVERFLOWING)).length === 0, JSON.stringify({ chipH, tapPressed, ...scroll }));
await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });

console.log("\n[tag-input]");
await open("component=tag-input&story=keywords");
const tagList = () => ev(`[...document.querySelectorAll('#stage .kx-tag-label')].map((t) => t.textContent)`);
await ev(`document.getElementById('ti1').focus()`); await typeText("icons"); await key("Enter");
check("Enter adds the typed text as a tag, clears the field, announces it and updates the form value",
  JSON.stringify(await tagList()) === JSON.stringify(["logo", "dark mode", "icons"]) && (await ev("document.getElementById('ti1').value")) === "" &&
  (await text(".kx-tag-input-status")) === "Added icons." && (await ev(`document.querySelector('input[type=hidden][name=keywords]').value`)) === "logo,dark mode,icons");
await typeText("LOGO"); await key("Enter");
const errId = await ev(`document.querySelector('#stage .kx-field-error')?.id`);
check("A duplicate (any case) shows a linked error and keeps the typed text",
  (await tagList()).length === 3 && (await ev("document.getElementById('ti1').value")) === "LOGO" && (await attr("#ti1", "aria-invalid")) === "true" &&
  (await attr("#ti1", "aria-describedby")).split(" ").includes(errId) && /already added/.test(await text(".kx-field-error")));
await typeText("s");
check("Typing again clears the error", (await ev("document.getElementById('ti1').hasAttribute('aria-invalid')")) === false && (await hidden(".kx-field-error")) === true);
await ev(`(() => { const i = document.getElementById('ti1'); i.value = ''; i.dispatchEvent(new Event('input')); })()`);
await key("Backspace");
check("Backspace in the empty field moves to the last tag's remove button", (await attr(":focus", "aria-label")) === "Remove icons");
await key("Backspace");
check("Backspace there removes it and focus returns to the field (it was the last tag)",
  JSON.stringify(await tagList()) === JSON.stringify(["logo", "dark mode"]) && (await focusId()) === "ti1" && (await text(".kx-tag-input-status")) === "Removed icons.");
await ev(`(() => { const dt = new DataTransfer(); dt.setData('text', 'print, web, , social, video, extra'); document.getElementById('ti1').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); })()`);
check("Pasting a comma list adds each value, skips blanks and stops at the maximum of 6 with an error",
  JSON.stringify(await tagList()) === JSON.stringify(["logo", "dark mode", "print", "web", "social", "video"]) && /up to 6/.test(await text(".kx-field-error")), JSON.stringify(await tagList()));
await click(...(await center("[aria-label='Remove dark mode']")));
check("Clicking × removes that tag and focus moves to the next tag's remove button",
  !(await tagList()).includes("dark mode") && (await attr(":focus", "aria-label")) === "Remove print");
await key("ArrowLeft"); const leftTo = await attr(":focus", "aria-label");
await ev(`document.querySelector('[aria-label="Remove video"]').focus()`); await key("ArrowRight");
check("Left / Right Arrow move between remove buttons and back to the field", leftTo === "Remove logo" && (await focusId()) === "ti1");
await open("component=tag-input&story=states");
await ev(`document.getElementById('ti3').focus()`); await typeText("ops"); await key("Enter");
check("A full field (max 3) refuses another tag with 'up to 3'", /up to 3/.test(await ev(`document.getElementById('ti3').closest('.kx-field').querySelector('.kx-field-error')?.textContent ?? ''`)));
check("The disabled field is disabled and its read-only tag has no remove button", await ev("document.getElementById('ti4').disabled && !document.getElementById('ti4').closest('.kx-tag-input').querySelector('.kx-tag-remove')"));
await open("component=tag-input&story=mobile", 320, 700, "dark");
check("At 320 a long tag is cut with an ellipsis but its remove button keeps the full name; nothing overflows",
  await ev(`(() => { const l = document.querySelector('.kx-tag-label'); return l.scrollWidth > l.clientWidth && l.title === 'quarterly brand refresh guidelines'; })()`) &&
  (await attr(".kx-tag-remove", "aria-label")) === "Remove quarterly brand refresh guidelines" && (await ev(OVERFLOWING)).length === 0);

console.log("\n[tree-view]");
await open("component=tree-view&story=folders");
const tf = () => ev(`document.activeElement?.dataset?.value ?? ''`);
const tabStops = () => ev(`[...document.querySelectorAll('[role=treeitem]')].filter((i) => i.tabIndex === 0).map((i) => i.dataset.value).join()`);
check("One Tab stop: only the selected item has tabindex=0", (await tabStops()) === "logos");
await ev(`document.querySelector('[data-value=logos]').focus()`);
await key("ArrowUp"); const up = await tf(); await key("ArrowLeft");
check("Up moves to the parent row; Left closes an open parent", up === "brand" && (await attr("[data-value=brand]", "aria-expanded")) === "false");
await key("ArrowDown");
check("Down skips the closed branch's children", (await tf()) === "product");
await key("ArrowRight"); const opened = await attr("[data-value=product]", "aria-expanded"); await key("ArrowRight");
check("Right opens a closed parent, then moves to its first child", opened === "true" && (await tf()) === "screens");
await key("ArrowLeft");
check("Left on a child moves to its parent", (await tf()) === "product");
await key("m");
check("Typing a letter jumps to the next visible item starting with it", (await tf()) === "marketing");
await key("Home"); const home = await tf(); await key("End");
check("Home / End jump to the first / last visible item", home === "brand" && (await tf()) === "marketing");
await key("Enter");
check("Enter selects; the selection event reports the path and the Tab stop follows",
  (await attr("[data-value=marketing]", "aria-selected")) === "true" && (await attr("[data-value=logos]", "aria-selected")) === "false" &&
  (await text("#tv1-status")) === "Selected: Marketing" && (await tabStops()) === "marketing");
await click(...(await center("[data-value=illustrations] > .kx-tree-row")));
check("Clicking a row selects it", (await text("#tv1-status")) === "Selected: Product › Illustrations" && (await tf()) === "illustrations");
await click(...(await center("[data-value=product] > .kx-tree-row > .kx-tree-toggle")));
check("Closing a parent that holds focus moves focus to the parent", (await attr("[data-value=product]", "aria-expanded")) === "false" && (await tf()) === "product");
await open("component=tree-view&story=states", 320, 700, "dark");
await ev(`document.querySelector('[data-value=fr]').focus()`); await key("Enter");
check("A disabled item can be focused but not selected", (await attr("[data-value=fr]", "aria-selected")) === "false" && (await attr("[data-value=muc]", "aria-selected")) === "true");
check("At 320: four levels deep, the long label is cut with an ellipsis (full text in title) and nothing overflows",
  await ev(`(() => { const l = document.querySelector('[data-value=muc] .kx-tree-label'); return l.scrollWidth > l.clientWidth && l.title.startsWith('Munich office'); })()`) && (await ev(OVERFLOWING)).length === 0);
check("An empty tree shows its message instead of an empty box", (await ev(`document.querySelector('.kx-tree-empty')?.offsetHeight > 0`)) === true);
await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await open("component=tree-view&story=mobile", 390, 700);
const rowH = await ev(`document.querySelector('.kx-tree-row').getBoundingClientRect().height`);
await touchTap(...(await center("[data-value=app] > .kx-tree-row > .kx-tree-toggle")));
const appOpen = await attr("[data-value=app]", "aria-expanded");
await touchTap(...(await center("[data-value=pricing] > .kx-tree-row")));
check("Touch at 390: rows are 44px tall, tapping the chevron opens a folder and tapping a row selects it",
  rowH >= 44 && appOpen === "true" && (await attr("[data-value=pricing]", "aria-selected")) === "true", `rowH=${rowH} open=${appOpen}`);
await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });

console.log("\n[field]");
await open("component=field&story=validation");
const fieldWiring = await ev(`(() => { const e = document.getElementById('fd1-email'); const hint = e.closest('.kx-field').querySelector('.kx-field-hint');
  return { label: e.labels[0]?.textContent.replace('*', '').trim(), first: e.getAttribute('aria-describedby')?.split(' ')[0] === hint.id,
    marks: [...document.querySelectorAll('#fd1 .kx-field-label')].map((l) => !!l.querySelector('.kx-field-required[aria-hidden=true]')) }; })()`);
check("Each label points at its control, the hint is announced first, and only required fields get the decorative *",
  fieldWiring.label === "Work email" && fieldWiring.first && JSON.stringify(fieldWiring.marks) === "[true,true,false]", JSON.stringify(fieldWiring));
await ev(`document.getElementById('fd1-email').focus()`);
check("No error before the person has left the field", (await hidden("#fd1 .kx-field-error")) === true);
await key("Tab");
const emailErr = () => ev(`(() => { const e = document.getElementById('fd1-email'); const err = e.closest('.kx-field').querySelector('.kx-field-error');
  return { text: err.hidden ? '' : err.textContent, invalid: e.getAttribute('aria-invalid'), linked: (e.getAttribute('aria-describedby') ?? '').split(' ').includes(err.id), state: e.closest('.kx-field').dataset.state ?? '' }; })()`);
let ee = await emailErr();
check("Leaving a required field empty shows its own message, linked, with aria-invalid and the error state",
  ee.text === "Enter your work email." && ee.invalid === "true" && ee.linked && ee.state === "error", JSON.stringify(ee));
await ev(`document.getElementById('fd1-email').focus()`); await typeText("sam@"); await key("Tab");
ee = await emailErr();
check("A malformed email gets the type message, not the required one", ee.text === "Enter an email address like name@company.com.", JSON.stringify(ee));
await ev(`document.getElementById('fd1-email').focus()`); await typeText("acme.com");
ee = await emailErr();
check("Fixing the value clears the error while typing (aria-invalid and the link go too)", ee.text === "" && ee.invalid === null && !ee.linked && ee.state === "", JSON.stringify(ee));
await click(...(await center("#fd1 button[type=submit]")));
check("Submit with an empty password is stopped and focus moves to it, with its message",
  (await focusId()) === "fd1-pw" && (await text("#fd1-out")) === "" && /Choose a password/.test(await ev(`document.getElementById('fd1-pw').closest('.kx-field').querySelector('.kx-field-error').textContent`)));
await typeText("short"); await key("Tab");
check("Too short (minlength) shows the length message after leaving", /at least 10/.test(await ev(`document.getElementById('fd1-pw').closest('.kx-field').querySelector('.kx-field-error').textContent`)));
await ev(`document.getElementById('fd1-pw').focus()`); await typeText(" enough!");
await click(...(await center("#fd1 button[type=submit]")));
check("Once every field is valid the form submits normally", (await text("#fd1-out")) === "Account created for sam@acme.com.", await text("#fd1-out"));

await open("component=field&story=settings");
const srv = await ev(`(() => { const u = document.getElementById('fd2-user'); const f = u.closest('.kx-field'); const ids = u.getAttribute('aria-describedby').split(' ');
  return { invalid: u.getAttribute('aria-invalid'), hint: ids[0] === f.querySelector('.kx-field-hint').id, err: ids.includes(f.querySelector('.kx-field-error').id), text: f.querySelector('.kx-field-error').textContent }; })()`);
check("An error set by app code (setFieldError) is shown, linked after the hint and marks the input invalid",
  srv.invalid === "true" && srv.hint && srv.err && /taken/.test(srv.text), JSON.stringify(srv));
await ev(`document.getElementById('fd2-user').focus()`); await typeText("-lee");
check("Changing the value clears the server error (clearFieldError)", (await attr("#fd2-user", "aria-invalid")) === null && (await hidden("#fd2-user-field .kx-field-error")) === true);
const beside = await ev(`(() => { const l = document.querySelector('label[for=fd2-zone]').getBoundingClientRect(); const c = document.getElementById('fd2-zone').getBoundingClientRect(); return l.right <= c.left && Math.abs(l.top - c.top) < 16; })()`);
await open("component=field&story=settings", 390, 900, "dark");
const stacked = await ev(`(() => { const l = document.querySelector('label[for=fd2-zone]').getBoundingClientRect(); const c = document.getElementById('fd2-zone').getBoundingClientRect(); return l.bottom <= c.top + 1; })()`);
check("Horizontal fields put the label beside the control at 1024 and stack it above at 390", beside && stacked && (await ev(OVERFLOWING)).length === 0, JSON.stringify({ beside, stacked }));
await open("component=field&story=mobile", 320, 800, "dark");
const rowWrap = await ev(`document.getElementById('fd3-zip').getBoundingClientRect().top > document.getElementById('fd3-city').getBoundingClientRect().top`);
await ev(`document.getElementById('fd3-zip').focus()`); await typeText("70"); await key("Tab");
check("At 320 City and Postcode wrap onto separate lines; a 2-digit postcode gets the pattern message; nothing overflows",
  rowWrap && /5 digits/.test(await ev(`document.getElementById('fd3-zip').closest('.kx-field').querySelector('.kx-field-error').textContent`)) && (await ev(OVERFLOWING)).length === 0);
await open("component=field&story=mobile", 390, 800);
check("At 390 City and Postcode sit side by side", await ev(`Math.abs(document.getElementById('fd3-zip').getBoundingClientRect().top - document.getElementById('fd3-city').getBoundingClientRect().top) < 2`));

console.log("\n[input-group]");
await open("component=input-group&story=addons");
const addonWiring = await ev(`(() => { const s = document.getElementById('ig1-site'); const ids = s.getAttribute('aria-describedby').split(' '); const f = s.closest('.kx-field');
  const addons = [...f.querySelectorAll('.kx-input-group-addon')].map((a) => a.id); const amount = document.getElementById('ig1-amount').getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent);
  return { hintFirst: ids[0] === f.querySelector('.kx-field-hint').id, addons: addons.every((id) => ids.includes(id)), amount }; })()`);
check("Prefix and suffix text are announced with the input after the hint; a decorative ($, aria-hidden) addon is not",
  addonWiring.hintFirst && addonWiring.addons && JSON.stringify(addonWiring.amount) === '["USD"]', JSON.stringify(addonWiring));
await click(...(await center("#ig1-site ~ .kx-input-group-addon")));
check("Pressing on the suffix text focuses the input", (await focusId()) === "ig1-site");
const igStatus = (id) => ev(`document.getElementById(${sel(id)}).closest('.kx-field').querySelector('.kx-input-group-status')?.textContent ?? ''`);
await open("component=input-group&story=actions");
await click(...(await center("#ig2-pw ~ [data-kx-action=reveal]")));
await sleep(60);
const rev1 = { type: await attr("#ig2-pw", "type"), label: await text("#ig2-pw ~ [data-kx-action=reveal]"), said: await igStatus("ig2-pw"), focus: await ev("document.activeElement.dataset.kxAction") };
await key("Enter"); await sleep(60);
const rev2 = { type: await attr("#ig2-pw", "type"), label: await text("#ig2-pw ~ [data-kx-action=reveal]"), said: await igStatus("ig2-pw") };
check("Show reveals the password and becomes Hide (announced); Enter on it hides it again; focus stays on the button",
  rev1.type === "text" && rev1.label === "Hide" && rev1.said === "Password shown." && rev1.focus === "reveal" && rev2.type === "password" && rev2.label === "Show" && rev2.said === "Password hidden.",
  JSON.stringify({ rev1, rev2 }));
await cdp("Browser.grantPermissions", { permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] }).catch(() => {});
await click(...(await center("#ig2-link ~ [data-kx-action=copy]")));
await sleep(150);
const copied = await igStatus("ig2-link");
check("Copy announces the result in a polite status (Copied., or how to copy by hand if the clipboard is blocked)", copied === "Copied." || /Ctrl\+C/.test(copied), copied);
await ev(`document.getElementById('ig2-q').focus()`);
await key("Tab"); const tab1 = await attr(":focus", "aria-label"); await key("Tab"); const tab2 = await text(":focus");
check("Tab goes from the search box to Clear and then Search", tab1 === "Clear search" && tab2 === "Search", `${tab1} → ${tab2}`);
await click(...(await center("[aria-label='Clear search']")));
check("× clears the box, returns focus to it and hides itself", (await ev("document.getElementById('ig2-q').value")) === "" && (await focusId()) === "ig2-q" && (await hidden("#ig2-search [data-kx-action=clear]")) === true);
await key("Enter");
const emptySearch = await text("#ig2-out");
await typeText("logo");
const clearBack = (await hidden("#ig2-search [data-kx-action=clear]")) === false;
await key("Enter");
check("Enter submits the search (the app's own button); typing brings Clear back", emptySearch === "Type something to search." && clearBack && (await text("#ig2-out")) === "Searching for “logo”.", emptySearch);
await key("Escape");
check("Escape clears the search box when it has text", (await ev("document.getElementById('ig2-q').value")) === "" && (await focusId()) === "ig2-q");

await open("component=input-group&story=grouped");
const grp = await ev(`(() => { const g = document.getElementById('ig3-min').closest('.kx-input-group'); return { role: g.getAttribute('role'), name: document.getElementById(g.getAttribute('aria-labelledby'))?.textContent, names: [...g.querySelectorAll('input')].map((i) => i.getAttribute('aria-label')) }; })()`);
check("Two inputs for one value form a group named by the field label, each with its own name",
  grp.role === "group" && grp.name === "Price range" && JSON.stringify(grp.names) === '["Minimum price","Maximum price"]', JSON.stringify(grp));
await ev(`(() => { const i = document.getElementById('ig3-min'); i.focus(); i.select(); })()`); await typeText("-5"); await key("Tab");
const midGroup = { focus: await focusId(), err: await hidden(".kx-field[data-validate] .kx-field-error") };
await key("Tab");
const rangeErr = await ev(`(() => { const f = document.getElementById('ig3-min').closest('.kx-field'); const e = f.querySelector('.kx-field-error'); return { text: e.hidden ? '' : e.textContent, min: document.getElementById('ig3-min').getAttribute('aria-invalid'), max: document.getElementById('ig3-max').getAttribute('aria-invalid'), red: getComputedStyle(f.querySelector('.kx-input-group')).borderTopColor }; })()`);
check("Moving between the two inputs doesn't validate yet; leaving the group shows one range error for both, with a red box",
  midGroup.focus === "ig3-max" && midGroup.err === true && rangeErr.text === "Prices start at 0." && rangeErr.min === "true" && rangeErr.max === "true" && rangeErr.red !== "rgba(0, 0, 0, 0)", JSON.stringify({ midGroup, rangeErr }));

await open("component=input-group&story=states");
const sizes = await ev(`[...document.querySelectorAll('#stage > .demo-col > .kx-input-group')].map((g) => Math.round(g.getBoundingClientRect().height))`);
const errState = await ev(`(() => { const i = document.getElementById('ig4-code'); const f = i.closest('.kx-field'); return { invalid: i.getAttribute('aria-invalid'), linked: i.getAttribute('aria-describedby')?.includes(f.querySelector('.kx-field-error').id), danger: getComputedStyle(f.querySelector('.kx-input-group')).borderTopColor === getComputedStyle(f.querySelector('.kx-field-error')).color }; })()`);
check("Sizes are 32 / 40 / 48px; an error field marks its input invalid, links the message and draws the box in the error colour; disabled hides Clear",
  JSON.stringify(sizes) === "[32,40,48]" && errState.invalid === "true" && errState.linked && errState.danger && (await hidden("#ig4-off ~ [data-kx-action=clear]")) === true,
  JSON.stringify({ sizes, errState }));
await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
for (const [w, theme] of [[390, "light"], [320, "dark"]]) {
  await open("component=input-group&story=mobile", w, 800, theme);
  const m = await ev(`(() => { const s = document.getElementById('ig5-site'); const suf = s.nextElementSibling; const btn = document.querySelector('#stage [type=submit]').getBoundingClientRect(); const W = innerWidth;
    return { site: Math.round(s.getBoundingClientRect().width), cut: suf.scrollWidth > suf.clientWidth, stillSaid: (s.getAttribute('aria-describedby') ?? '').includes(suf.id), btnIn: btn.right <= W && btn.width >= 44 }; })()`);
  const [tx, ty] = await center("[aria-label='Clear search']");
  await touchTap(tx, ty);
  const tapped = { value: await ev("document.getElementById('ig5-q').value"), focus: await focusId() };
  check(`Mobile ${w} (${theme}): long suffix cut with an ellipsis but still announced, the input keeps >= 60px, Search fits, × works by touch, nothing overflows`,
    m.site >= 60 && m.cut && m.stillSaid && m.btnIn && tapped.value === "" && tapped.focus === "ig5-q" && (await ev(OVERFLOWING)).length === 0, JSON.stringify({ m, tapped }));
}
await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });

// The real gallery page, not just the bare preview: on a phone the story iframe is
// narrower than the screen (260px at 320), and touch must give 44px buttons.
const IGF = "document.querySelector('#story-mobile iframe')";
const IG_GEOM = `(() => { const f = ${IGF}, d = f.contentDocument, w = f.contentWindow;
  const site = d.getElementById('ig5-site'), sfx = site.nextElementSibling, cs = w.getComputedStyle(sfx);
  const shown = sfx.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const acts = [...d.querySelectorAll('#stage .kx-input-group-action')].map((b) => { const r = b.getBoundingClientRect(); return { t: b.getAttribute('aria-label') || b.textContent.trim(), h: r.height, w: r.width }; });
  return { coarse: w.matchMedia('(pointer: coarse)').matches, frame: w.innerWidth, site: site.getBoundingClientRect().width,
    suffix: { shown: Math.round(shown), font: parseFloat(cs.fontSize), ellipsis: cs.textOverflow === 'ellipsis' && sfx.scrollWidth > sfx.clientWidth, said: (site.getAttribute('aria-describedby') ?? '').split(' ').includes(sfx.id) && sfx.textContent === '.workspaces.kinetic.app' },
    acts, over: d.documentElement.scrollWidth > d.documentElement.clientWidth || document.documentElement.scrollWidth > document.documentElement.clientWidth }; })()`;
const igIn = (sel) => ev(`(() => { const f = ${IGF}, fr = f.getBoundingClientRect(), r = f.contentDocument.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [fr.left + r.left + r.width / 2, fr.top + r.top + r.height / 2]; })()`);
let igRun = 0;
for (const c of [
  { label: "phone 390, touch", vw: 390, vh: 844, mobile: true },
  { label: "phone 320, touch", vw: 320, vh: 640, mobile: true },
  { label: "desktop page, 390 preset, touch", vw: 1280, vh: 800, mobile: false, device: "390" },
  { label: "desktop page, 320 preset, touch", vw: 1280, vh: 800, mobile: false, device: "320" }
]) {
  await cdp("Emulation.setDeviceMetricsOverride", { width: c.vw, height: c.vh, deviceScaleFactor: c.mobile ? 2 : 1, mobile: c.mobile });
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await cdp("Page.navigate", { url: BASE.replace("gallery/preview.html", "gallery/index.html") + `?run=ig${++igRun}#/components/input-group/mobile` });
  await until(`(() => { const f = ${IGF}; return !!f && f.contentDocument?.documentElement.dataset.preview === 'ready' && !!f.contentDocument.getElementById('ig5-site'); })()`, 15000 + 2 * STORIES_DELAY_MS);
  if (c.device) {
    await ev(`document.querySelector('#story-mobile .device-switch [data-device="${c.device}"]').click()`);
    await until(`document.querySelector('#story-mobile .preview-frame-wrap').dataset.device === '${c.device}'`);
    await sleep(400); // width transition
  }
  await ev("document.getElementById('story-mobile').scrollIntoView({ block: 'start', behavior: 'instant' })"); await sleep(150);
  const g = await ev(IG_GEOM);
  await touchTap(...(await igIn("[aria-label='Clear search']")));
  const cleared = await ev(`${IGF}.contentDocument.getElementById('ig5-q').value === ''`);
  check(`Input Group in the gallery, ${c.label}: every inline button >= 44px tall (× >= 44px wide), the address keeps >= 60px to type, the long suffix still shows text, is cut with an ellipsis and announced in full, × clears by touch, nothing overflows`,
    g.coarse && g.acts.length === 3 && g.acts.every((a) => a.h >= 44) && g.acts.find((a) => a.t === "Clear search").w >= 44 && g.site >= 60 &&
    g.suffix.shown >= 40 && g.suffix.font >= 14 && g.suffix.ellipsis && g.suffix.said && cleared && !g.over, JSON.stringify({ ...g, cleared }));
}
await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });
// A mouse keeps the compact desktop look: inline buttons inset 3px inside a 40px box.
await open("component=input-group&story=mobile", 1024, 800, "light");
const fine = await ev(`({ group: document.getElementById('ig5-q').parentElement.getBoundingClientRect().height, btns: [...document.querySelectorAll('#stage .kx-input-group-action')].map((b) => b.getBoundingClientRect().height) })`);
check("With a mouse, the group stays 40px and its buttons 32px (inset), as before", fine.group === 40 && fine.btns.every((h) => h === 32), JSON.stringify(fine));

console.log("\n[field + input group layout, both themes]");
const M2 = { field: ["validation", "settings", "mobile"], "input-group": ["addons", "actions", "grouped", "states", "mobile"] };
const m2Fails = [];
for (const theme of ["light", "dark"]) for (const [c, ids] of Object.entries(M2)) for (const id of ids) for (const w of [1024, 390, 320]) {
  const before = consoleErrors.length;
  await open(`component=${c}&story=${id}`, w, 900, theme);
  const st = await ev("document.documentElement.dataset.preview"), bad = await ev(OVERFLOWING);
  if (st !== "ready" || bad.length || consoleErrors.length > before) m2Fails.push(`${theme} ${c}/${id}@${w}: ${st} ${bad.join(",")} ${consoleErrors.slice(before).join(" | ")}`);
}
check("All 8 Field and Input Group stories render ready, without JS errors or anything past the edge, at 1024 / 390 / 320 in light and dark", m2Fails.length === 0, m2Fails.join("; "));

await (await import("./browser-tests/forms.mjs")).default({ cdp, ev, key, click, center, until, open, sleep, check, typeText, OVERFLOWING, consoleErrors });

console.log("\n[table behaviour]");
await open("component=table&story=selection");
const orderRows = () => ev(`[...document.querySelectorAll('#tb-orders tbody th[scope=row]')].map((t) => t.textContent).join(',')`);
const tableStatus = () => ev(`document.querySelector('#tb-orders .kx-table-status')?.textContent ?? ''`);
await click(...(await center("#tb-orders th[data-col=total] .kx-table-sort")));
await sleep(60);
const asc = { rows: await orderRows(), sort: await attr("#tb-orders th[data-col=total]", "aria-sort"), said: await tableStatus() };
await key("Enter"); await sleep(60);
const desc = { rows: await orderRows(), sort: await attr("#tb-orders th[data-col=total]", "aria-sort") };
check("A sort header orders rows by value (numbers as numbers), sets aria-sort, announces it, and flips on the next press",
  asc.rows === "A-1001,A-1002,A-1003" && asc.sort === "ascending" && asc.said === "Sorted by Total, ascending." && desc.rows === "A-1003,A-1002,A-1001" && desc.sort === "descending",
  JSON.stringify({ asc, desc }));
const barText = (id) => ev(`document.querySelector('.kx-table-selection[data-for=${id}] .kx-table-selection-text')?.textContent ?? ''`);
const scopeBtn = (id) => ev(`(() => { const b = document.querySelector('.kx-table-selection[data-for=${id}] .kx-table-selection-scope'); return b && !b.hidden ? b.textContent : null; })()`);
check("Row boxes are named after their row; nothing selected says so", (await attr("#tb-orders tr[data-id=A-1002] .kx-table-select", "aria-label")) === "Select A-1002" && (await barText("tb-orders")) === "No orders selected");
await ev(`document.querySelector('#tb-orders tr[data-id=A-1002] .kx-table-select').focus()`); await key(" ");
const some = { bar: await barText("tb-orders"), mixed: await ev(`document.querySelector('#tb-orders .kx-table-select-all').indeterminate`), sel: await ev(`document.querySelector('#tb-orders tr[data-id=A-1002]').hasAttribute('data-selected')`) };
check("Space on a row box selects it; the header box shows mixed and the bar counts it", some.bar === "1 order selected" && some.mixed === true && some.sel === true, JSON.stringify(some));
await ev(`document.querySelector('#tb-orders .kx-table-select-all').focus()`); await key(" ");
const pageScope = { bar: await barText("tb-orders"), offer: await scopeBtn("tb-orders"), label: await attr("#tb-orders .kx-table-select-all", "aria-label") };
check("The header box selects this page, says it covers 3 orders on this page, and the bar offers all 42",
  pageScope.bar === "All 3 orders on this page selected" && pageScope.offer === "Select all 42 orders" && pageScope.label === "Select all 3 orders on this page", JSON.stringify(pageScope));
await ev(`document.querySelector('.kx-table-selection[data-for=tb-orders] .kx-table-selection-scope').focus()`); await key("Enter");
const allScope = { bar: await barText("tb-orders"), btn: await scopeBtn("tb-orders"), focus: await ev("document.activeElement.classList.contains('kx-table-selection-scope')") };
check("Select all 42 switches the scope to every matching row, and the same button (still focused) now clears it",
  allScope.bar === "All 42 orders selected" && allScope.btn === "Clear selection" && allScope.focus, JSON.stringify(allScope));
await ev(`document.querySelector('#tb-orders tr[data-id=A-1001] .kx-table-select').click()`);
check("Unticking one row while everything is selected drops back to an explicit selection of this page minus that row", (await barText("tb-orders")) === "2 orders selected");
await ev(`document.querySelector('[data-kx-table-columns][data-for=tb-orders] input[value=total]').click()`);
check("Unticking Total in the column chooser hides that header and its cells",
  await ev(`(() => { const h = document.querySelector('#tb-orders th[data-col=total]'); const cells = [...document.querySelectorAll('#tb-orders tbody tr')].map((r) => r.cells[3]); return h.hidden && getComputedStyle(h).display === 'none' && cells.every((c) => c.hidden && getComputedStyle(c).display === 'none'); })()`));
await open("component=table&story=states");
check("Message rows span every column, and a busy table dims its old rows",
  await ev(`[...document.querySelectorAll('.kx-table-message td')].every((td) => td.colSpan === 3) && getComputedStyle(document.querySelector('.kx-table-wrap[aria-busy=true] tbody')).opacity === '0.5'`));

console.log("\n[admin records]");
const RECS = {
  rows: () => ev(`[...document.querySelectorAll('#rec-table tbody th[scope=row]')].map((t) => t.textContent).join(',')`),
  range: () => text("#rec-range"),
  bar: () => barText("rec-table"),
  // Search waits 200ms for typing to stop, then loads for 350ms: wait for the load to start, then to finish.
  settled: async () => { await until(`document.getElementById('rec-table').getAttribute('aria-busy') === 'true'`, 1500); return until(`!document.getElementById('rec-table').hasAttribute('aria-busy') && !/Loading/.test(document.getElementById('rec-range').textContent)`, 4000); }
};
await open("pattern=searchable-records", 1024, 900);
await until("document.getElementById('rec-pages')?.dataset.kxWired === 'true'");
check("Starts on page 1, newest first, with nothing selected and the bulk actions marked unavailable",
  (await RECS.rows()) === "kinetic-01,docs-site,billing-api" && (await RECS.bar()) === "No projects selected" && (await attr("#rec-archive", "aria-disabled")) === "true" && (await attr("#rec-table th[data-col=updated]", "aria-sort")) === "descending");
await ev(`document.getElementById('rec-q').focus()`); await typeText("api");
const sawLoading = await until(`document.getElementById('rec-table').getAttribute('aria-busy') === 'true' && document.getElementById('rec-range').textContent === 'Loading projects…'`, 1500);
await RECS.settled();
check("Search shows a loading state (aria-busy, old rows stay) and then only the matches", sawLoading && (await RECS.rows()) === "billing-api,legacy-api" && (await RECS.range()) === "Showing 1–2 of 2 projects", `${sawLoading} ${await RECS.rows()} ${await RECS.range()}`);
await typeText("zzz"); await RECS.settled();
const emptyState = await ev(`(() => { const td = document.querySelector('#rec-table tr.kx-table-message td'); return td && { title: td.querySelector('.kx-empty-state-title')?.textContent, span: td.colSpan, btn: !!td.querySelector('[data-clear-filters]') }; })()`);
check("No matches shows an Empty State that names the search, spans the table and offers Clear filters",
  emptyState?.title === "No projects match “apizzz”" && emptyState.span === 6 && emptyState.btn && (await RECS.range()) === "No projects to show", JSON.stringify(emptyState));
await click(...(await center("#rec-table [data-clear-filters]")));
await RECS.settled();
check("Clear filters brings every project back and puts focus in the search box", (await RECS.range()) === "Showing 1–3 of 26 projects" && (await focusId()) === "rec-q" && (await ev("document.getElementById('rec-q').value")) === "");
await ev(`(() => { const o = document.getElementById('rec-owner'); o.value = 'Sam Ortiz'; o.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await RECS.settled();
check("The owner filter narrows to that person's projects and keeps paging", (await RECS.rows()) === "billing-api,mobile-app,email-worker" && (await RECS.range()) === "Showing 1–3 of 8 projects", await RECS.range());
await ev(`(() => { const o = document.getElementById('rec-owner'); o.value = 'Anyone'; o.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await RECS.settled();
await click(...(await center("#rec-table th[data-col=name] .kx-table-sort")));
const byName = { rows: await RECS.rows(), name: await attr("#rec-table th[data-col=name]", "aria-sort"), upd: await attr("#rec-table th[data-col=updated]", "aria-sort") };
await recClick('#stage .kx-pagination a[href*="page=2"]');
const byName2 = await RECS.rows();
await click(...(await center("#rec-table th[data-col=name] .kx-table-sort")));
const byNameDesc = await RECS.rows();
check("Sorting by Name reorders every result (not just this page), pages keep that order, and a second press reverses it",
  byName.rows === "admin-console,analytics,archive" && byName.name === "ascending" && byName.upd === null && byName2 === "audit-log,auth-service,billing-api" && byNameDesc === "webhooks,status-page,search-index",
  JSON.stringify({ byName, byName2, byNameDesc }));
await click(...(await center("#rec-table th[data-col=updated] .kx-table-sort")));
await click(...(await center("#rec-table th[data-col=updated] .kx-table-sort")));
check("Updated sorts oldest first, then back to newest first", (await RECS.rows()) === "kinetic-01,docs-site,billing-api" && (await attr("#rec-table th[data-col=updated]", "aria-sort")) === "descending");

// Selection scope and bulk actions, keyboard only.
await ev(`document.querySelector('#rec-table .kx-table-select-all').focus()`); await key(" ");
const recPage = { bar: await RECS.bar(), offer: await scopeBtn("rec-table"), archive: await text("#rec-archive"), enabled: await attr("#rec-archive", "aria-disabled") };
check("Space on the header box selects this page's 3 projects; the bulk buttons show the count and the bar offers all 26",
  recPage.bar === "All 3 projects on this page selected" && recPage.offer === "Select all 26 projects" && recPage.archive === "Archive 3" && recPage.enabled === "false", JSON.stringify(recPage));
await ev(`document.querySelector('.kx-table-selection[data-for=rec-table] .kx-table-selection-scope').focus()`); await key("Enter");
await recClick('#stage .kx-pagination a[href*="page=2"]');
const allPage2 = { bar: await RECS.bar(), checked: await ev(`[...document.querySelectorAll('#rec-table tbody .kx-table-select')].every((b) => b.checked)`), del: await text("#rec-delete-many") };
check("With all 26 selected, rows on other pages show selected too and Delete says 26", allPage2.bar === "All 26 projects selected" && allPage2.checked && allPage2.del === "Delete 26…", JSON.stringify(allPage2));
await ev(`document.getElementById('rec-delete-many').focus()`); await key("Enter");
const dlg = { open: await ev("document.getElementById('rec-confirm').open"), title: await text("#rec-confirm-title"), body: await text("#rec-confirm-body"), focus: await ev("document.activeElement.textContent.trim()") };
await key("Escape");
check("Delete… opens a confirmation that repeats the scope (all 26, including other pages); Escape cancels, deletes nothing and returns focus",
  dlg.open && dlg.title === "Delete 26 projects?" && /including ones on other pages/.test(dlg.body) && dlg.focus === "Cancel" &&
  !(await ev("document.getElementById('rec-confirm').open")) && (await RECS.range()) === "Showing 4–6 of 26 projects" && (await focusId()) === "rec-delete-many", JSON.stringify(dlg));
await ev(`document.querySelector('.kx-table-selection[data-for=rec-table] .kx-table-selection-scope').focus()`); await key("Enter");
check("Clear selection empties it", (await RECS.bar()) === "No projects selected");
await ev(`document.querySelector('#rec-table tr[data-id="marketing-site"] .kx-table-select').focus()`); await key(" ");
await ev(`document.querySelector('#rec-table tr[data-id="mobile-app"] .kx-table-select').focus()`); await key(" ");
await ev(`document.getElementById('rec-archive').focus()`); await key("Enter");
const archived = { said: await text("#rec-result"), badges: await ev(`['marketing-site','mobile-app','auth-service'].map((id) => document.querySelector('#rec-table tr[data-id="' + id + '"] .kx-badge').textContent)`), bar: await RECS.bar(), focus: await focusId(), disabled: await attr("#rec-archive", "aria-disabled") };
check("Two rows picked with Space, then Enter on Archive: only those two are archived, it is announced, the selection clears and focus stays on Archive",
  archived.said === "Archived 2 projects." && JSON.stringify(archived.badges) === '["archived","archived","live"]' && archived.bar === "No projects selected" && archived.focus === "rec-archive" && archived.disabled === "true", JSON.stringify(archived));
await key("Enter");
check("Archive with nothing selected explains what to do instead of acting", (await text("#rec-result")) === "Select projects first, then archive them.");
await ev(`document.querySelector('#rec-table tr[data-id="auth-service"] .kx-table-select').focus()`); await key(" ");
await ev(`document.getElementById('rec-delete-many').focus()`); await key("Enter");
const one = await text("#rec-confirm-title");
await ev(`document.getElementById('rec-confirm-ok').focus()`); await key("Enter");
check("Deleting one selected project by keyboard: the dialog names it, the row goes, the total drops, it is announced and focus returns to Delete",
  one === "Delete “auth-service”?" && !(await RECS.rows()).includes("auth-service") && (await RECS.range()) === "Showing 4–6 of 25 projects" &&
  (await text("#rec-result")) === "Deleted 1 project." && (await focusId()) === "rec-delete-many", `${one} ${await RECS.rows()} ${await RECS.range()}`);
await ev(`document.querySelector('#rec-table tr[data-id="marketing-site"] .kx-table-select').click()`);
await ev(`document.getElementById('rec-q').focus()`); await typeText("e"); await RECS.settled();
check("Changing the search clears the selection, so a bulk action can't hit rows that are no longer shown", (await RECS.bar()) === "No projects selected" && (await attr("#rec-archive", "aria-disabled")) === "true");
await key("Escape"); await RECS.settled();
await click(...(await center(".kx-popover-trigger[aria-controls=rec-cols]")));
const colFocus = await ev("document.activeElement.value");
await key(" ");
await key("Escape");
await recClick('#stage .kx-pagination a[href*="page=2"]');
const hiddenOwner = await ev(`(() => { const idx = [...document.querySelectorAll('#rec-table thead th')].findIndex((h) => h.dataset.col === 'owner'); return { head: document.querySelector('#rec-table th[data-col=owner]').hidden, cells: [...document.querySelectorAll('#rec-table tbody tr')].every((r) => r.cells[idx].hidden) }; })()`);
check("Columns: opening the popover focuses Owner (Name can't be hidden); Space hides that column, and it stays hidden on the next page",
  colFocus === "owner" && hiddenOwner.head && hiddenOwner.cells, JSON.stringify({ hiddenOwner, colFocus }));
await ev(`document.getElementById('rec-q').focus()`); await typeText("qqq"); await RECS.settled();
check("The empty-state row spans the visible columns (5 with Owner hidden)", (await ev(`document.querySelector('#rec-table tr.kx-table-message td').colSpan`)) === 5);
await ev(`document.querySelector('#rec-table .kx-menu-trigger')?.click()`);
check("With no rows there is no row menu, and nothing throws", (await ev(`!document.querySelector('#rec-table tbody .kx-menu-trigger')`)) === true);

// Row menu Delete reuses the same confirmation and focus path.
await open("pattern=searchable-records", 1024, 900);
await until("document.getElementById('rec-pages')?.dataset.kxWired === 'true'");
await ev(`document.querySelector('#rec-table tr[data-id="docs-site"] .kx-menu-trigger').click()`);
await ev(`document.querySelector('#rec-table tr[data-id="docs-site"] [data-action=delete]').click()`);
const rowDlg = await text("#rec-confirm-title");
await ev(`document.getElementById('rec-confirm-ok').click()`);
await until(`!document.getElementById('rec-confirm').open && !document.querySelector('#rec-table tr[data-id="docs-site"]')`, 1500);
check("A row's Delete opens the same confirmation for that project; afterwards focus lands on the select-all box (the row is gone)",
  rowDlg === "Delete “docs-site”?" && (await RECS.rows()) === "kinetic-01,billing-api,marketing-site" && (await ev("document.activeElement.classList.contains('kx-table-select-all')")), `${rowDlg} ${await RECS.rows()}`);

// Phones: a finger tap selects; nothing spills sideways.
await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
for (const [w, theme] of [[390, "light"], [320, "dark"]]) {
  await open("pattern=searchable-records", w, 900, theme);
  await until("document.getElementById('rec-pages')?.dataset.kxWired === 'true'");
  await ev(`document.querySelector('#rec-table tr[data-id="kinetic-01"] .kx-check').scrollIntoView({ block: 'center' })`);
  await touchTap(...(await center('#rec-table tr[data-id="kinetic-01"] .kx-check-box')));
  const tapped = { bar: await RECS.bar(), page: await ev("document.documentElement.scrollWidth - document.documentElement.clientWidth"), bad: await ev(OVERFLOWING) };
  check(`Records at ${w} (${theme}): tapping a row box selects it, the toolbar wraps, and the page never scrolls sideways`,
    tapped.bar === "1 project selected" && tapped.page <= 0 && tapped.bad.length === 0, JSON.stringify(tapped));
}
await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });

console.log("\n[admin records + table layout, both themes]");
const m2bFails = [];
for (const theme of ["light", "dark"]) for (const params of ["component=table&story=selection", "component=table&story=states", "pattern=searchable-records"]) for (const w of [1024, 390, 320]) {
  const before = consoleErrors.length;
  await open(params, w, 900, theme);
  const st = await ev("document.documentElement.dataset.preview"), bad = await ev(OVERFLOWING);
  if (st !== "ready" || bad.length || consoleErrors.length > before) m2bFails.push(`${theme} ${params}@${w}: ${st} ${bad.join(",")} ${consoleErrors.slice(before).join(" | ")}`);
}
check("The two new Table stories and the admin records pattern render ready, without JS errors or overflow, at 1024 / 390 / 320 in light and dark", m2bFails.length === 0, m2bFails.join("; "));

console.log("\n[expansion layout, both themes]");
const EXP = { accordion: ["faq", "single", "mobile"], popover: ["form", "edges", "mobile"], slider: ["single", "range", "mobile"], "filter-chip": ["counts", "scroll"], "tag-input": ["keywords", "states", "mobile"], "tree-view": ["folders", "states", "mobile"] };
const expFails = [];
for (const theme of ["light", "dark"]) for (const [c, ids] of Object.entries(EXP)) for (const id of ids) for (const w of [1024, 390, 320]) {
  const before = consoleErrors.length;
  await open(`component=${c}&story=${id}`, w, 900, theme);
  const st = await ev("document.documentElement.dataset.preview"), bad = await ev(OVERFLOWING);
  if (st !== "ready" || bad.length || consoleErrors.length > before) expFails.push(`${theme} ${c}/${id}@${w}: ${st} ${bad.join(",")} ${consoleErrors.slice(before).join(" | ")}`);
}
check("All 17 new stories render ready, without JS errors or anything past the edge, at 1024 / 390 / 320 in light and dark", expFails.length === 0, expFails.join("; "));

console.log("\n[asset library pattern]");
for (const [w, theme] of [[1024, "light"], [390, "light"], [320, "dark"]]) {
  const before = consoleErrors.length;
  await open("pattern=asset-library", w, 1400, theme);
  const status = () => text("#fw-status");
  const rows = () => ev(`document.querySelectorAll('#fw-results li').length`);
  const count = (v) => ev(`document.querySelector('[data-type-count=${v}]').firstChild.textContent`);
  const start = { s: await status(), n: await rows(), alert: await hidden("#fw-error"), empty: await hidden("#fw-empty"), img: await count("image") };
  await click(...(await center("[data-value=logos] > .kx-tree-row")));
  const logos = { s: await status(), video: await count("video"), doc: await count("doc"), docDisabled: await attr("#fw-types [data-value=doc]", "aria-disabled") };
  await click(...(await center("#fw-types [data-value=vector]")));
  const vec = await rows();
  await ev(`document.querySelector('#fw-size [data-thumb=min]').focus()`); await key("End");
  const empty = { s: await status(), shown: (await hidden("#fw-empty")) === false, list: await hidden("#fw-results"), meta: await text("#fw-size-meta") };
  await click(...(await center("#fw-reset")));
  const reset = { s: await status(), focus: await focusId(), pressed: await ev(`document.querySelectorAll('#fw-types [aria-pressed=true]').length`), all: await attr("[data-value=all]", "aria-selected"), min: await ev(`document.querySelector('#fw-size [data-thumb=min]').value`) };
  check(`${w} ${theme}: folder, type chips and size range narrow the list; counts follow and a zero-count type is disabled`,
    start.s === "Showing 20 of 20 in All assets." && start.n === 20 && start.alert && start.empty && start.img === "9" &&
    logos.s === "Showing 4 of 4 in Logos." && logos.video === "1" && logos.doc === "0" && logos.docDisabled === "true" && vec === 2,
    JSON.stringify({ start, logos, vec }));
  check(`${w} ${theme}: too narrow a range shows the Empty State; Clear all filters resets folder, chips and slider and moves focus to Results`,
    empty.shown && empty.list && empty.s === "No assets in Logos match." && empty.meta === "95–100 MB" &&
    reset.s === "Showing 20 of 20 in All assets." && reset.focus === "fw-results-title" && reset.pressed === 0 && reset.all === "true" && reset.min === "0",
    JSON.stringify({ empty, reset }));
  await click(...(await center("[data-value=archive] > .kx-tree-row")));
  const loading = await status();
  await until(`!document.getElementById('fw-error').hidden`);
  const failed = { s: await status(), role: await attr("#fw-error", "role") };
  await click(...(await center("#fw-retry")));
  const retryFocus = await focusId();
  await until(`document.getElementById('fw-status').textContent.startsWith('Showing')`);
  check(`${w} ${theme}: Archive shows loading, then an alert with Try again; retrying keeps focus at Results and loads it`,
    loading === "Loading Archive…" && failed.s === "Archive could not be loaded." && failed.role === "alert" &&
    retryFocus === "fw-results-title" && (await status()) === "Showing 3 of 3 in Archive." && (await hidden("#fw-error")) === true,
    JSON.stringify({ loading, failed, retryFocus, s: await status() }));
  await click(...(await center("[data-value=all] > .kx-tree-row")));
  await click(...(await center("#fw-acc-kw-t")));
  await ev(`document.getElementById('fw-kw-input').focus()`); await typeText("launch"); await key("Enter");
  check(`${w} ${theme}: a keyword from the Accordion's Tag Input filters across all folders`,
    (await status()) === "Showing 3 of 23 in All assets." && (await text("#fw-kw-meta")) === "1 on", await status());
  await click(...(await center("[aria-controls=fw-save]")));
  const saveFocus = await focusId();
  await key("Enter"); const errEmpty = await text("#fw-view-error");
  await typeText("Brand Logos"); await key("Enter"); const errDup = await text("#fw-view-error");
  await ev(`(() => { const i = document.getElementById('fw-view-name'); i.value = ''; i.dispatchEvent(new Event('input')); })()`);
  await typeText("Launch assets"); await key("Enter");
  check(`${w} ${theme}: Save view popover validates empty and duplicate names, then saves, closes and returns focus`,
    saveFocus === "fw-view-name" && errEmpty === "Give the view a name." && /already have a view called/.test(errDup) && (await hidden("#fw-save")) === true &&
    (await ev("document.activeElement.getAttribute('aria-controls')")) === "fw-save" && (await text("#fw-saved")) === "Saved view “Launch assets”.",
    JSON.stringify({ saveFocus, errEmpty, errDup }));
  check(`${w} ${theme}: no JavaScript errors and nothing past the edge`, consoleErrors.length === before && (await ev(OVERFLOWING)).length === 0, consoleErrors.slice(before).join(" | "));
}
// The Save view popover must fit at 320 even though its button sits at the right.
await open("pattern=asset-library", 320, 900, "dark");
await click(...(await center("[aria-controls=fw-save]")));
check("320 dark: the Save view popover stays inside the screen", await ev(`(() => { const r = document.getElementById('fw-save').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()`));

console.log("\n[gallery sidebar search]");
// People type the names they know. Names, ids, tags and titles keep working; the
// catalog's canonical other names (the same aliases MCP discover uses) find the entry too.
await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await cdp("Page.navigate", { url: BASE.replace("gallery/preview.html", "gallery/index.html") + "?run=search#/overview" });
await until("document.querySelectorAll('#catalog-nav a[href^=\"#/components/\"]').length > 30", 15000);
const navSearch = async (q) => {
  await ev("(() => { const s = document.getElementById('nav-search'); s.value = ''; s.focus(); })()");
  if (q) await typeText(q);
  await sleep(120);
  return ev(`({ links: [...document.querySelectorAll('#catalog-nav a.nav-link')].map((a) => a.getAttribute('href')), empty: document.getElementById('nav-search-status')?.textContent !== '' })`);
};
const comps = (r) => r.links.filter((h) => h.startsWith("#/components/")).map((h) => h.slice(13));
const pats = (r) => r.links.filter((h) => h.startsWith("#/patterns/")).map((h) => h.slice(11));
const keep = {};
for (const q of ["", "button", "typeahead", "toggle", "install", "records", "zzzz"]) keep[q] = await navSearch(q);
check("Search keeps today's matches: empty lists every component; names, tags, guide and pattern titles still match; nonsense matches no component or pattern",
  comps(keep[""]).length === COMPONENT_COUNT && ["button", "input-group"].every((id) => comps(keep.button).includes(id)) &&
  JSON.stringify(comps(keep.typeahead)) === '["combobox"]' && ["checkbox", "switch", "filter-chip"].every((id) => comps(keep.toggle).includes(id)) &&
  keep.install.links.includes("#/getting-started/install-into-project") && pats(keep.records).includes("searchable-records") &&
  comps(keep.zzzz).length === 0 && pats(keep.zzzz).length === 0,
  JSON.stringify(Object.fromEntries(Object.entries(keep).map(([q, r]) => [q, q === "" ? comps(r).length : r.links]))));
const byAlias = {};
for (const q of ["picklist", "form field", "data grid", "cta", "media library", "admin list"]) byAlias[q] = await navSearch(q);
check("Other names from the catalog find their entry: picklist → Select, form field → Field (not Input), data grid → Data Table, CTA → Button",
  JSON.stringify(comps(byAlias.picklist)) === '["select"]' && comps(byAlias["form field"]).includes("field") && !comps(byAlias["form field"]).includes("input") &&
  JSON.stringify(comps(byAlias["data grid"])) === '["table"]' && comps(byAlias.cta).includes("button"),
  JSON.stringify(Object.fromEntries(Object.entries(byAlias).map(([q, r]) => [q, r.links]))));
check("Pattern other names work too: media library → asset library, admin list → searchable records",
  pats(byAlias["media library"]).includes("asset-library") && pats(byAlias["admin list"]).includes("searchable-records"),
  JSON.stringify({ media: byAlias["media library"].links, admin: byAlias["admin list"].links }));
await navSearch("");

console.log("\n[gallery search: no-results status]");
// Overview is always listed, so the old "No results" text (shown only for an
// empty nav) never appeared. A role=status line next to the filter, present
// from load, now says when no component or pattern matches and clears again.
const STATUS = "(() => { const s = document.getElementById('nav-search-status'); const r = s?.getBoundingClientRect(); return s && { role: s.getAttribute('role'), text: s.textContent, w: Math.round(r.width), h: Math.round(r.height), inside: r.left >= 0 && r.right <= innerWidth + 0.5, describes: document.getElementById('nav-search').getAttribute('aria-describedby') === 'nav-search-status', comps: document.querySelectorAll('#catalog-nav a[href^=\"#/components/\"]').length, pats: document.querySelectorAll('#catalog-nav a[href^=\"#/patterns/\"]').length, overview: !!document.querySelector('#catalog-nav a[href=\"#/\"]'), over: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()";
let statusRun = 0;
for (const c of [
  { label: "desktop 1280", vw: 1280, vh: 800, mobile: false, touch: false, theme: "light" },
  { label: "phone 390", vw: 390, vh: 844, mobile: true, touch: true, theme: "dark" },
  { label: "phone 320", vw: 320, vh: 640, mobile: true, touch: true, theme: "light" }
]) {
  await cdp("Emulation.setDeviceMetricsOverride", { width: c.vw, height: c.vh, deviceScaleFactor: c.mobile ? 2 : 1, mobile: c.mobile });
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: c.touch, maxTouchPoints: c.touch ? 5 : 1 });
  await cdp("Page.navigate", { url: BASE.replace("gallery/preview.html", "gallery/index.html") + `?theme=${c.theme}&run=status${++statusRun}#/overview` });
  await until("document.querySelectorAll('#catalog-nav a[href^=\"#/components/\"]').length > 30", 15000);
  if (c.mobile) { await tap(...(await center("#menu-toggle"))); await until("document.getElementById('sidebar').dataset.open === 'true'"); await sleep(350); }
  const atLoad = await ev(STATUS);
  const search = async (q) => {
    await ev("(() => { const s = document.getElementById('nav-search'); s.value = ''; s.dispatchEvent(new Event('input')); s.focus(); })()");
    if (q) await typeText(q);
    await sleep(120);
    return ev(STATUS);
  };
  const none = await search("zzzz");
  const real = await search("picklist");
  const none2 = await search("qqqq");
  const cleared = await search("");
  const guideOnly = await search("install");
  check(`${c.label}: the status line exists from load (role=status, describes the filter) and is empty`,
    atLoad?.role === "status" && atLoad.describes && atLoad.text === "" && atLoad.h === 0, JSON.stringify(atLoad));
  check(`${c.label}: nonsense shows "No components or patterns match" on screen, with Overview still listed and no component or pattern`,
    none?.text === 'No components or patterns match "zzzz".' && none.h > 0 && none.inside && none.comps === 0 && none.pats === 0 && none.overview && none.over <= 0, JSON.stringify(none));
  check(`${c.label}: the message clears as soon as something matches (picklist → Select) and when the filter is cleared`,
    real?.text === "" && real.comps === 1 && none2?.text === 'No components or patterns match "qqqq".' && cleared?.text === "" && cleared.comps > 30 && cleared.h === 0,
    JSON.stringify({ real, none2, cleared }));
  check(`${c.label}: a guide-only match (install) still says no component or pattern matches`,
    guideOnly?.text === 'No components or patterns match "install".' && guideOnly.comps === 0 && guideOnly.pats === 0, JSON.stringify(guideOnly));
}
await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });
await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

console.log("\n[api key revocation pattern]");
for (const [w, theme] of [[1024, "light"], [390, "light"], [320, "dark"]]) {
  const before = consoleErrors.length;
  await open("pattern=api-key-revocation", w, 900, theme);
  await until("document.getElementById('ak-revoke-dialog')?.dataset.akPatternWired === 'true'");
  await ev("document.querySelector('[data-revoke-key=\"prod-gateway\"]').focus()");
  await key("Enter"); await sleep(200);
  const openState = await ev("({ open: document.getElementById('ak-revoke-dialog').open, focus: document.activeElement?.value, title: document.getElementById('ak-dlg-t').textContent })");
  await key("Escape"); await sleep(200);
  const cancelState = await ev("({ open: document.getElementById('ak-revoke-dialog').open, focus: document.activeElement?.dataset.revokeKey, status: document.getElementById('ak-status').textContent })");
  await key("Enter"); await sleep(200);
  await key("Tab"); await key("Enter"); await sleep(250);
  const confirmState = await ev("({ open: document.getElementById('ak-revoke-dialog').open, focus: document.activeElement?.id, status: document.getElementById('ak-status').textContent, badge: document.querySelector('[data-key-id=\"prod-gateway\"] [data-key-badge]').textContent, toast: document.querySelector('.kx-toast-title')?.textContent ?? '', over: document.documentElement.scrollWidth - document.documentElement.clientWidth })");
  check(`${w} ${theme}: API key revocation pattern opens with safe focus, Escape keeps key and returns focus, Confirm revokes, shows toast, focuses status, zero overflow`,
    openState?.open && openState.focus === "cancel" && openState.title === "Revoke Production gateway?" &&
    cancelState?.open === false && cancelState.focus === "prod-gateway" && /Kept Production gateway/.test(cancelState.status) &&
    confirmState?.open === false && confirmState.focus === "ak-status" && confirmState.badge === "revoked" &&
    confirmState.toast === "API key revoked" && confirmState.over <= 0 && consoleErrors.length === before,
    JSON.stringify({ openState, cancelState, confirmState, errs: consoleErrors.slice(before) }));
}

console.log("\n[gallery links to new stories]");
await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await cdp("Page.navigate", { url: BASE.replace("gallery/preview.html", "gallery/index.html") + "?run=exp#/components/tree-view/states" });
await until("(() => { const f = [...document.querySelectorAll('iframe')]; return f.length > 0 && f.every((i) => i.contentDocument?.documentElement.dataset.preview); })()", 15000 + 2 * STORIES_DELAY_MS);
await sleep(600);
const tvTop = await ev("Math.round(document.getElementById('story-states')?.getBoundingClientRect().top ?? -1)");
check("#/components/tree-view/states opens with that story at the top of the page", tvTop >= 0 && tvTop <= 80, `top=${tvTop}`);
// People (not only agents) need to find components without knowing Kinetic's names.
await cdp("Page.navigate", { url: BASE.replace("gallery/preview.html", "gallery/index.html") + "?run=idx#/guides/component-index" });
await until("document.querySelectorAll('.doc-prose li').length > 30", 15000);
const idx = await ev(`(() => { const items = [...document.querySelectorAll('.doc-prose ul li')].filter((li) => /Also called:/.test(li.textContent)); const tree = items.find((li) => li.querySelector('strong')?.textContent === 'Tree View'); const sel = items.find((li) => li.querySelector('strong')?.textContent === 'Select'); return { h1: document.querySelector('main h1')?.textContent.trim(), components: items.filter((li) => /Not the same as:/.test(li.textContent)).length, patterns: items.filter((li) => /Composes:/.test(li.textContent)).length, tree: /folder tree/.test(tree?.textContent ?? ''), picklist: /picklist/.test(sel?.textContent ?? ''), nav: !!document.querySelector('a[href="#/guides/component-index"]') }; })()`);
// Someone looking up Select must be sent to Combobox, which ships, for searchable choices.
await cdp("Page.navigate", { url: BASE.replace("gallery/preview.html", "gallery/index.html") + "?run=sel#/components/select" });
await until("document.querySelectorAll('.dont li').length > 0", 15000);
const selDont = await ev(`[...document.querySelectorAll('.dont li')].map((li) => li.textContent).join(' | ')`);
check("The gallery's Select page sends searchable choices to Combobox and does not call it unshipped", /Combobox/.test(selDont) && !/not (yet )?shipped/i.test(selDont), selDont);
await cdp("Page.navigate", { url: BASE.replace("gallery/preview.html", "gallery/index.html") + "?run=inst#/getting-started/install-into-project" });
await until("document.querySelectorAll('.doc-prose .doc-code').length >= 5", 15000);
const inst = await ev(`({ h1: document.querySelector('main h1')?.textContent.trim(), apply: /kinetic\\.mjs apply --project/.test(document.querySelector('.doc-prose').textContent), nav: !!document.querySelector('a[href="#/getting-started/install-into-project"]') })`);
check("The gallery's Install into a project guide renders with the apply command and its own nav link", inst.h1 === "Install into a project" && inst.apply && inst.nav, JSON.stringify(inst));
check("The gallery's Component index guide lists every component and pattern with their other names", idx.h1 === "Component index" && idx.components === COMPONENT_COUNT && idx.patterns === PATTERN_COUNT && idx.tree && idx.picklist && idx.nav, JSON.stringify(idx));

console.log("\n[gallery deep links]");
// A story link must land on that story even though the previews above it
// finish loading (and grow) after the first scroll.
await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await cdp("Page.navigate", { url: BASE.replace("gallery/preview.html", "gallery/index.html") + "#/components/date-picker/states" });
// Every preview iframe on the page must report ready before measuring.
await until("(() => { const f = [...document.querySelectorAll('iframe')]; return f.length > 0 && f.every((i) => i.contentDocument?.documentElement.dataset.preview); })()", 15000 + 2 * STORIES_DELAY_MS);
await sleep(600);
const deepTop = await ev("Math.round(document.getElementById('story-states')?.getBoundingClientRect().top ?? -1)");
check("#/components/date-picker/states opens with that story at the top of the page", deepTop >= 0 && deepTop <= 80, `top=${deepTop}`);

console.log("\n[dropdown dots menu in the gallery]");
// The ••• story puts the menu in a flex row. A stretched .kx-menu box hung the
// list ~160px below the trigger, past the iframe's bottom edge, so only the
// first item could be tapped. Drive the real gallery page (iframe inside the
// Desktop / 390 / 320 frame) with touch, on phone viewports and presets.
const DOTS = "document.querySelector('#story-align-end iframe')";
async function tap(x, y) {
  await cdp("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, radiusX: 8, radiusY: 8 }] });
  await sleep(40);
  await cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await sleep(200);
}
// Page coordinates of an element inside the ••• story's iframe.
const inDots = (sel, i = 0) => ev(`(() => { const f = ${DOTS}; const fr = f.getBoundingClientRect(); const r = f.contentDocument.querySelectorAll(${JSON.stringify(sel)})[${i}].getBoundingClientRect(); return [fr.left + r.left + r.width/2, fr.top + r.top + r.height/2]; })()`);
const DOTS_GEOM = `(() => {
  const f = ${DOTS}, d = f.contentDocument, w = f.contentWindow, fr = f.getBoundingClientRect();
  const t = d.querySelector('.kx-menu-trigger').getBoundingClientRect(), l = d.querySelector('.kx-menu-list').getBoundingClientRect();
  // Every item must be the topmost thing at its center, seen from the gallery page.
  const unreachable = [...d.querySelectorAll('.kx-menu-item')].filter((i) => { const r = i.getBoundingClientRect(); const x = r.left + r.width/2, y = r.top + r.height/2;
    return document.elementFromPoint(fr.left + x, fr.top + y) !== f || d.elementFromPoint(x, y) !== i; }).map((i) => i.textContent.trim());
  return { gap: Math.round(l.top - t.bottom), endDelta: Math.round(Math.abs(l.right - t.right)), inside: l.left >= 0 && l.right <= w.innerWidth && l.bottom <= w.innerHeight,
    scrolled: d.scrollingElement.scrollTop, unreachable, expanded: d.querySelector('.kx-menu-trigger').getAttribute('aria-expanded'),
    icon: (() => { const b = d.querySelector('.kx-menu-trigger'), s = b.querySelector('svg'), r = s?.getBoundingClientRect(); return { lucide: s?.dataset.lucide, w: r?.width, h: r?.height, text: b.textContent.trim(), name: b.getAttribute('aria-label') }; })() };
})()`;
const DOTS_CASES = [
  { label: "phone 390, touch, light", vw: 390, vh: 844, mobile: true, touch: true, theme: "light" },
  { label: "phone 320, touch, dark", vw: 320, vh: 640, mobile: true, touch: true, theme: "dark" },
  { label: "desktop, Desktop preset, mouse, light", vw: 1280, vh: 800, mobile: false, touch: false, device: "desktop", theme: "light" },
  { label: "desktop, 390 preset, touch, dark", vw: 1280, vh: 800, mobile: false, touch: true, device: "390", theme: "dark" },
  { label: "desktop, 320 preset, touch, light", vw: 1280, vh: 800, mobile: false, touch: true, device: "320", theme: "light" }
];
let dotsRun = 0;
for (const c of DOTS_CASES) {
  await cdp("Emulation.setDeviceMetricsOverride", { width: c.vw, height: c.vh, deviceScaleFactor: c.mobile ? 2 : 1, mobile: c.mobile });
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: c.touch, maxTouchPoints: c.touch ? 5 : 1 });
  // A distinct query string forces a real reload; a hash-only change would keep the old page and menu state.
  await cdp("Page.navigate", { url: BASE.replace("gallery/preview.html", "gallery/index.html") + `?theme=${c.theme}&run=${++dotsRun}#/components/dropdown-menu/align-end` });
  await until(`(() => { const f = ${DOTS}; return !!f && f.contentDocument?.documentElement.dataset.preview === 'ready' && !!f.contentDocument.querySelector('.kx-menu-trigger'); })()`, 15000 + 2 * STORIES_DELAY_MS);
  const press = (x, y) => (c.touch ? tap(x, y) : click(x, y));
  if (c.device) {
    const [bx, by] = await center(`#story-align-end .device-switch [data-device="${c.device}"]`);
    await press(bx, by);
    await until(`document.querySelector('#story-align-end .preview-frame-wrap').dataset.device === '${c.device}'`);
    await sleep(400); // width transition
  }
  // gallery.css sets scroll-behavior: smooth; scroll instantly so the tap hits where we measured.
  await ev("document.getElementById('story-align-end').scrollIntoView({ block: 'start', behavior: 'instant' })"); await sleep(150);
  await press(...(await inDots(".kx-menu-trigger")));
  const g = await ev(DOTS_GEOM);
  check(`••• ${c.label}: one tap opens the list right under the trigger, inside the preview, every item tappable`,
    g.icon.lucide === "ellipsis" && g.icon.w === 20 && g.icon.h === 20 && g.icon.text === "" && g.icon.name === "More options" && g.expanded === "true" && g.gap >= 0 && g.gap <= 8 && g.endDelta <= 1 && g.inside && g.scrolled === 0 && g.unreachable.length === 0, JSON.stringify(g));
  await ev(`(() => { window.__dots = null; ${DOTS}.contentDocument.querySelector('.kx-menu').addEventListener('kx-menu-select', (e) => { window.__dots = e.detail.item.textContent.trim(); }, { once: true }); })()`);
  await press(...(await inDots(".kx-menu-item", 2)));
  check(`••• ${c.label}: tapping the last item (Archive) selects it and closes the menu`,
    (await ev("window.__dots")) === "Archive" && (await ev(`${DOTS}.contentDocument.querySelector('.kx-menu-list').hidden`)) === true, `chosen=${await ev("window.__dots")}`);
  await press(...(await inDots(".kx-menu-trigger")));
  const [sx, sy] = await ev(`(() => { const fr = ${DOTS}.getBoundingClientRect(); return [fr.left + 16, fr.bottom - 12]; })()`);
  await press(sx, sy);
  check(`••• ${c.label}: tapping elsewhere in the preview dismisses it`,
    (await ev(`${DOTS}.contentDocument.querySelector('.kx-menu-list').hidden`)) === true && (await ev(`${DOTS}.contentDocument.querySelector('.kx-menu-trigger').getAttribute('aria-expanded')`)) === "false");
}
// Keyboard after the fix, at 320 in the gallery: Enter opens anchored, Escape returns focus.
await ev(`${DOTS}.contentDocument.querySelector('.kx-menu-trigger').focus()`);
await key("Enter");
const kb = await ev(DOTS_GEOM);
const kbFocus = await ev(`${DOTS}.contentDocument.activeElement.textContent.trim()`);
await key("Escape");
check("••• keyboard: Enter opens anchored with focus on Share; Escape closes and refocuses the trigger",
  kb.expanded === "true" && kb.gap >= 0 && kb.gap <= 8 && kb.inside && kbFocus === "Share" &&
  (await ev(`${DOTS}.contentDocument.activeElement.classList.contains('kx-menu-trigger')`)) === true, `${JSON.stringify(kb)} focus=${kbFocus}`);
await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });

console.log("\n[lucide icons in the gallery: Tooltip icon buttons and the doc pager]");
// The Tooltip story's icon buttons showed ⧉ and ▤ as stand-in glyphs. In the real
// gallery page (story iframe), at desktop and phone widths in both themes, each
// button now draws its Lucide icon, keeps its name and shows its tooltip on focus.
const TT = "document.querySelector('#story-basic iframe')";
const TT_GEOM = `(() => {
  const f = ${TT}, d = f.contentDocument, w = f.contentWindow, fr = f.getBoundingClientRect();
  const lum = (c) => { const [r,g,b] = c.match(/[\\d.]+/g).slice(0,3).map(Number).map(v => v/255).map(v => v <= 0.03928 ? v/12.92 : ((v+0.055)/1.055)**2.4); return 0.2126*r + 0.7152*g + 0.0722*b; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); };
  const bg = w.getComputedStyle(d.body).backgroundColor;
  return ['Copy link', 'Archive'].map((name) => { const b = d.querySelector('[aria-label="' + name + '"]'), s = b.querySelector('svg'), r = s.getBoundingClientRect(), br = b.getBoundingClientRect();
    const top = document.elementFromPoint(fr.left + r.left + r.width / 2, fr.top + r.top + r.height / 2) === f && b.contains(d.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    return { name, lucide: s.dataset.lucide, w: r.width, h: r.height, text: b.textContent.trim(), hidden: s.getAttribute('aria-hidden'), inside: r.left >= br.left && r.right <= br.right && r.top >= br.top && r.bottom <= br.bottom,
      btn: [Math.round(br.width), Math.round(br.height)], top, contrast: +ratio(w.getComputedStyle(s).color, bg === 'rgba(0, 0, 0, 0)' ? w.getComputedStyle(d.documentElement).backgroundColor : bg).toFixed(2), inView: br.right <= w.innerWidth };
  });
})()`;
let ttRun = 0;
for (const c of [
  { label: "desktop 1280, light", vw: 1280, vh: 800, mobile: false, theme: "light" }, { label: "desktop 1280, dark", vw: 1280, vh: 800, mobile: false, theme: "dark" },
  { label: "phone 390, touch, light", vw: 390, vh: 844, mobile: true, theme: "light" }, { label: "phone 390, touch, dark", vw: 390, vh: 844, mobile: true, theme: "dark" },
  { label: "phone 320, touch, light", vw: 320, vh: 640, mobile: true, theme: "light" }, { label: "phone 320, touch, dark", vw: 320, vh: 640, mobile: true, theme: "dark" }
]) {
  await cdp("Emulation.setDeviceMetricsOverride", { width: c.vw, height: c.vh, deviceScaleFactor: c.mobile ? 2 : 1, mobile: c.mobile });
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: c.mobile, maxTouchPoints: c.mobile ? 5 : 1 });
  await cdp("Page.navigate", { url: BASE.replace("gallery/preview.html", "gallery/index.html") + `?theme=${c.theme}&run=tt${++ttRun}#/components/tooltip/basic` });
  await until(`(() => { const f = ${TT}; return !!f && f.contentDocument?.documentElement.dataset.preview === 'ready' && !!f.contentDocument.querySelector('[aria-label="Archive"] svg'); })()`, 15000 + 2 * STORIES_DELAY_MS);
  await ev("document.getElementById('story-basic').scrollIntoView({ block: 'start', behavior: 'instant' })"); await sleep(150);
  const g = await ev(TT_GEOM);
  // Keyboard focus (Tab from Copy link) is what shows a tooltip at once; programmatic focus is not :focus-visible.
  await ev(`${TT}.contentDocument.querySelector('[aria-label="Copy link"]').focus()`); await key("Tab"); await sleep(150);
  const tip = await ev(`(() => { const t = ${TT}.contentDocument.getElementById('tt2'); return !t.hidden && t.getBoundingClientRect().width > 0; })()`);
  check(`Tooltip in the gallery, ${c.label}: Copy link draws Lucide copy, Archive draws Lucide archive (20px, aria-hidden, no glyph text, >= 3:1 against the page, tappable at the icon); focus still shows the tooltip`,
    g.map((x) => x.lucide).join() === "copy,archive" && g.every((x) => x.w === 20 && x.h === 20 && x.text === "" && x.hidden === "true" && x.inside && x.top && x.contrast >= 3 && x.inView) && tip, JSON.stringify({ g, tip }));
}
await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });
for (const [vw, theme] of [[1280, "light"], [320, "dark"]]) {
  await cdp("Emulation.setDeviceMetricsOverride", { width: vw, height: 800, deviceScaleFactor: 1, mobile: vw < 500 });
  await cdp("Page.navigate", { url: BASE.replace("gallery/preview.html", "gallery/index.html") + `?theme=${theme}&run=pg${vw}#/guides/component-index` });
  await until("document.querySelectorAll('.doc-pager-link').length > 0", 15000);
  const pg = await ev(`[...document.querySelectorAll('.doc-pager-link')].map((a) => { const s = a.querySelector('span svg'), r = s?.getBoundingClientRect(); return { icon: s?.dataset.lucide, hidden: s?.getAttribute('aria-hidden'), w: r?.width, label: a.querySelector('span').textContent.trim(), fits: a.getBoundingClientRect().right <= document.documentElement.clientWidth }; })`);
  check(`Doc pager at ${vw} (${theme}): Previous / Next use Lucide arrow-left / arrow-right (aria-hidden), keep their words and fit`,
    pg.length >= 1 && pg.every((p) => p.hidden === "true" && p.w === 16 && p.fits && ((p.label === "Previous" && p.icon === "arrow-left") || (p.label === "Next" && p.icon === "arrow-right"))), JSON.stringify(pg));
}

console.log("\n[theme tokens: computed in the browser]");
// Component tokens that alias a theme value (placeholder colour, shadows, backdrops) must follow
// the active theme, and the OS dark preference must apply when the page sets no data-theme.
const THEME_PROBE = `(() => {
  const lum = (c) => { const [r,g,b] = c.match(/[\\d.]+/g).slice(0,3).map(Number).map(v => v/255).map(v => v <= 0.03928 ? v/12.92 : ((v+0.055)/1.055)**2.4); return 0.2126*r + 0.7152*g + 0.0722*b; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); };
  const probe = document.createElement('div'); document.body.appendChild(probe);
  const color = (v) => { probe.style.color = v; return getComputedStyle(probe).color; };
  const shadow = (v) => { probe.style.boxShadow = v; return getComputedStyle(probe).boxShadow; };
  const input = document.querySelector('#stage input.kx-input[placeholder]');
  const out = input ? { placeholder: getComputedStyle(input, '::placeholder').color, subtle: color('var(--kx-color-fg-subtle)'), inputBg: getComputedStyle(input).backgroundColor } : {};
  if (input) out.placeholderRatio = +ratio(out.placeholder, out.inputBg).toFixed(2);
  const card = document.querySelector('#stage .kx-card');
  if (card) { out.cardShadow = getComputedStyle(card).boxShadow; out.themeShadowSm = shadow('var(--kx-shadow-sm)'); }
  out.rootBg = getComputedStyle(document.documentElement).getPropertyValue('--kx-color-bg-default').trim();
  out.scheme = getComputedStyle(document.documentElement).colorScheme;
  probe.remove();
  return out;
})()`;
const themeSeen = {};
for (const theme of ["light", "dark"]) {
  await open("component=input&story=types", 1024, 900, theme);
  themeSeen[`input-${theme}`] = await ev(THEME_PROBE);
  await open("component=card&story=surfaces", 1024, 900, theme);
  themeSeen[`card-${theme}`] = await ev(THEME_PROBE);
}
const il = themeSeen["input-light"], id = themeSeen["input-dark"], cl = themeSeen["card-light"], cd = themeSeen["card-dark"];
check("Light theme: placeholder is the neutral fg.subtle (neutral.600, rgb(104, 104, 100)), card shadow the light shadow.sm, page background #FAFAF9",
  il.placeholder === "rgb(104, 104, 100)" && il.placeholder === il.subtle && cl.cardShadow === "rgba(0, 0, 0, 0.05) 0px 1px 2px 0px" && cl.cardShadow === cl.themeShadowSm && il.rootBg === "#FAFAF9", JSON.stringify({ il, cl }));
check("Dark theme: the input placeholder uses the dark fg.subtle, not the light one", id.placeholder === id.subtle && id.placeholder !== il.placeholder, JSON.stringify(id));
check("Placeholder text stays readable on the input in light and dark (>= 4.5:1)", il.placeholderRatio >= 4.5 && id.placeholderRatio >= 4.5, `light ${il.placeholderRatio}:1, dark ${id.placeholderRatio}:1`);
// Every enabled field with a placeholder, in every story that shows one, against the
// background actually behind it (the nearest ancestor with a solid fill).
const PH_SWEEP = `(() => {
  const lum = (c) => { const [r,g,b] = c.match(/[\\d.]+/g).slice(0,3).map(Number).map(v => v/255).map(v => v <= 0.03928 ? v/12.92 : ((v+0.055)/1.055)**2.4); return 0.2126*r + 0.7152*g + 0.0722*b; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); };
  const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; const a = c.match(/[\\d.]+/g); if (a && (a.length < 4 || Number(a[3]) === 1)) return c; } return 'rgb(255, 255, 255)'; };
  return [...document.querySelectorAll('[placeholder]')].filter((el) => !el.disabled && el.getClientRects().length)
    .map((el) => ({ id: el.id || el.className, r: +ratio(getComputedStyle(el, '::placeholder').color, bgOf(el)).toFixed(2) }));
})()`;
const PH_STORIES = [["input", "types"], ["input", "sizes"], ["textarea", "notes"], ["combobox", "basic"], ["date-picker", "range"], ["command-palette", "states"], ["input-group", "addons"], ["tag-input", "states"]];
const phLow = [];
let phCount = 0;
for (const theme of ["light", "dark"]) for (const [c, story] of PH_STORIES) {
  await open(`component=${c}&story=${story}`, 1024, 900, theme);
  for (const f of await ev(PH_SWEEP)) { phCount++; if (f.r < 4.5) phLow.push(`${theme} ${c}/${story} ${f.id} ${f.r}:1`); }
}
check(`Every visible placeholder (${phCount} across Input, Textarea, Combobox, Date Picker, Command Palette, Input Group, Tag Input, light and dark) is >= 4.5:1 on its background`,
  phCount >= 16 && phLow.length === 0, phLow.join("; ") || `${phCount} checked`);
check("Dark theme: the card shadow follows the dark shadow.sm", cd.cardShadow === cd.themeShadowSm && cd.cardShadow !== cl.cardShadow, JSON.stringify(cd));
for (const theme of ["light", "dark"]) {
  await open("component=dialog&story=confirm", 1024, 900, theme);
  await ev("document.querySelector('[data-opens=\"#dlg-confirm\"]').click()");
  await sleep(300);
  themeSeen[`dialog-${theme}`] = await ev(`(() => { const d = document.getElementById('dlg-confirm'); const p = document.createElement('div'); document.body.appendChild(p); p.style.color = 'var(--kx-color-bg-overlay)'; const want = getComputedStyle(p).color; p.style.boxShadow = 'var(--kx-shadow-lg)'; const sh = getComputedStyle(p).boxShadow; p.remove();
    return { backdrop: getComputedStyle(d, '::backdrop').backgroundColor, overlay: want, shadow: getComputedStyle(d.querySelector('.kx-dialog-panel') || d).boxShadow, themeShadow: sh }; })()`);
  await key("Escape");
}
const dl = themeSeen["dialog-light"], dd = themeSeen["dialog-dark"];
check("Dialog backdrop and shadow follow the theme (light keeps rgba(20, 20, 20, 0.4); dark uses the dark overlay)",
  dl.backdrop === "rgba(20, 20, 20, 0.4)" && dd.backdrop === dd.overlay && dd.backdrop !== dl.backdrop && dd.shadow === dd.themeShadow, JSON.stringify({ dl, dd }));

// No data-theme on the page: the OS preference decides. An explicit data-theme always wins.
const osCase = async (scheme, attr) => {
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] });
  await open("component=input&story=types", 1024, 900, "light");
  await ev(attr === null ? "document.documentElement.removeAttribute('data-theme')" : `document.documentElement.setAttribute('data-theme', '${attr}')`);
  return ev(THEME_PROBE);
};
const osDark = await osCase("dark", null), osLight = await osCase("light", null), osDarkForcedLight = await osCase("dark", "light"), osLightForcedDark = await osCase("light", "dark");
await cdp("Emulation.setEmulatedMedia", { features: [] });
check("No data-theme + OS dark: dark tokens apply (background #181817, color-scheme dark, dark placeholder)",
  osDark.rootBg === "#181817" && osDark.scheme === "dark" && osDark.placeholder === id.placeholder, JSON.stringify(osDark));
check("No data-theme + OS light stays light; an explicit data-theme overrides the OS either way",
  osLight.rootBg === "#FAFAF9" && osLight.placeholder === il.placeholder && osDarkForcedLight.rootBg === "#FAFAF9" && osDarkForcedLight.placeholder === il.placeholder &&
  osLightForcedDark.rootBg === "#181817" && osLightForcedDark.placeholder === id.placeholder,
  JSON.stringify({ osLight, osDarkForcedLight, osLightForcedDark }));
// A dark section inside a light page: component aliases resolve against the nearest data-theme.
await open("component=card&story=surfaces", 1024, 900, "light");
const nested = await ev(`(() => { document.getElementById('stage').setAttribute('data-theme', 'dark'); const c = document.querySelector('#stage .kx-card'); const p = document.createElement('div'); document.getElementById('stage').appendChild(p); p.style.boxShadow = 'var(--kx-shadow-sm)'; const want = getComputedStyle(p).boxShadow; p.remove(); return { card: getComputedStyle(c).boxShadow, want, root: getComputedStyle(document.documentElement).getPropertyValue('--kx-card-shadow').trim() }; })()`);
check("A data-theme='dark' section inside a light page gets dark component shadows; the page root keeps light",
  nested.card === cd.cardShadow && nested.card === nested.want && nested.root === "0 1px 2px rgba(0, 0, 0, 0.05)", JSON.stringify(nested));

console.log("\n[modal Tab wrap and toast reach in the gallery]");
// Regression: modal focus must remain inside gallery frames.
// 390 and 320: (1) Tab past the last button, or Shift+Tab before the first,
// left the open Alert Dialog for the gallery page around the preview iframe —
// showModal() only makes the iframe's own page inert. (2) After revoking
// Production gateway, the corner success toast covered Staging runner's Revoke.
// Drive the same gallery iframes with keyboard, mouse and touch.
const MODAL_CASES = [
  { label: "desktop 1280, mouse", vw: 1280, vh: 800, mobile: false, touch: false, theme: "light" },
  { label: "wide desktop 1920, mouse", vw: 1920, vh: 1080, mobile: false, touch: false, theme: "dark" },
  { label: "phone 390, touch", vw: 390, vh: 844, mobile: true, touch: true, theme: "light" },
  { label: "phone 320, touch", vw: 320, vh: 640, mobile: true, touch: true, theme: "dark" }
];
let modalRun = 0;
// FRAME is an expression for the preview iframe on the gallery page.
async function galleryFrame(c, route, FRAME, ready) {
  await cdp("Emulation.setDeviceMetricsOverride", { width: c.vw, height: c.vh, deviceScaleFactor: c.mobile ? 2 : 1, mobile: c.mobile });
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: c.touch, maxTouchPoints: c.touch ? 5 : 1 });
  await cdp("Page.navigate", { url: BASE.replace("gallery/preview.html", "gallery/index.html") + `?theme=${c.theme}&run=modal${++modalRun}#${route}` });
  return until(`(() => { const f = ${FRAME}; return !!f && f.contentDocument?.documentElement.dataset.preview === 'ready' && !!f.contentDocument.querySelector(${JSON.stringify(ready)}); })()`, 15000 + 2 * STORIES_DELAY_MS);
}
// Where focus is after each key, seen from both the iframe and the gallery page.
const focusAt = (FRAME) => ev(`(() => { const f = ${FRAME}, d = f.contentDocument, a = d.activeElement, g = d.querySelector('dialog[open]');
  return { active: a?.id || a?.textContent.trim(), inside: !!g && g.contains(a), modal: !!g?.matches(':modal'), outer: document.activeElement === f ? 'iframe' : (document.activeElement?.textContent.trim().slice(0, 30) || document.activeElement?.tagName) }; })()`);
async function tabWalk(FRAME) {
  const path = [];
  for (const shift of [false, false, false, true, true, true]) { await key("Tab", shift); path.push(await focusAt(FRAME)); }
  return path;
}
const walkOk = (path, expected) => path.length === expected.length && path.every((p, i) => p.active === expected[i] && p.inside && p.modal && p.outer === "iframe");
async function pressIn(c, FRAME, sel) {
  const at = await ev(`(() => { const f = ${FRAME}, fr = f.getBoundingClientRect(), el = f.contentDocument.querySelector(${JSON.stringify(sel)}); if (!el) return null; const r = el.getBoundingClientRect(); return [fr.left + r.left + r.width/2, fr.top + r.top + r.height/2]; })()`);
  if (!at) return false;
  await (c.touch ? tap(...at) : click(...at));
  return true;
}

for (const c of MODAL_CASES) {
  // Alert Dialog, mobile story: Cancel first, Tab cycles Cancel <-> Delete workspace inside the modal.
  let F = "document.querySelector('#story-mobile iframe')";
  if (!(await galleryFrame(c, "/components/alert-dialog/mobile", F, "#ad-mob-open"))) { check(`${c.label}: alert-dialog gallery story loads`, false); continue; }
  await ev(`(() => { ${F}.scrollIntoView({ block: 'center', behavior: 'instant' }); ${F}.contentDocument.getElementById('ad-mob-open').focus(); })()`);
  await key("Enter"); await sleep(200);
  const adOpen = await focusAt(F);
  const adPath = await tabWalk(F);
  await key("Escape"); await sleep(200);
  const adEsc = await ev(`(() => { const d = ${F}.contentDocument; return { open: d.getElementById('ad-mob').open, rv: d.getElementById('ad-mob').returnValue, active: d.activeElement.id, outer: document.activeElement === ${F} }; })()`);
  check(`${c.label}: Alert Dialog opens on Cancel, Tab / Shift+Tab wrap between its two buttons without reaching the gallery, Escape cancels and refocuses the opener`,
    adOpen.active === "ad-mob-cancel" && adOpen.modal &&
    walkOk(adPath, ["ad-mob-confirm", "ad-mob-cancel", "ad-mob-confirm", "ad-mob-cancel", "ad-mob-confirm", "ad-mob-cancel"]) &&
    !adEsc.open && adEsc.rv === "cancel" && adEsc.active === "ad-mob-open" && adEsc.outer,
    JSON.stringify({ adOpen, adPath, adEsc }));

  // Regular Dialog, confirm story: shares the same dialog.js wrap.
  F = "document.querySelector('#story-confirm iframe')";
  if (!(await galleryFrame(c, "/components/dialog/confirm", F, "#dlg-confirm"))) { check(`${c.label}: dialog gallery story loads`, false); continue; }
  await ev(`(() => { ${F}.scrollIntoView({ block: 'center', behavior: 'instant' }); ${F}.contentDocument.querySelector('[data-opens="#dlg-confirm"]').focus(); })()`);
  await key("Enter"); await sleep(200);
  const dOpen = await focusAt(F);
  const dPath = await tabWalk(F);
  await key("Escape"); await sleep(200);
  const dEsc = await ev(`(() => { const d = ${F}.contentDocument; return { open: d.getElementById('dlg-confirm').open, active: d.activeElement.getAttribute('data-opens'), outer: document.activeElement === ${F} }; })()`);
  check(`${c.label}: Dialog keeps Tab / Shift+Tab inside (Cancel <-> Delete), Escape closes and refocuses the opener`,
    dOpen.active === "Cancel" && dOpen.modal && walkOk(dPath, ["Delete", "Cancel", "Delete", "Cancel", "Delete", "Cancel"]) &&
    !dEsc.open && dEsc.active === "#dlg-confirm" && dEsc.outer,
    JSON.stringify({ dOpen, dPath, dEsc }));

  // API key revocation pattern.
  F = "document.querySelector('.preview-frame')";
  if (!(await galleryFrame(c, "/patterns/api-key-revocation", F, "#ak-revoke-dialog[data-ak-pattern-wired='true']"))) { check(`${c.label}: api-key-revocation gallery pattern loads`, false); continue; }
  await ev(`(() => { ${F}.scrollIntoView({ block: 'start', behavior: 'instant' }); ${F}.contentDocument.querySelector('[data-revoke-key="prod-gateway"]').focus(); })()`);
  await key("Enter"); await sleep(200);
  const kOpen = await focusAt(F);
  const kPath = await tabWalk(F);
  const region = await ev(`(() => { const r = ${F}.contentDocument.querySelector('.kx-toast-region'); return r && { role: r.getAttribute('role'), live: r.getAttribute('aria-live'), empty: r.children.length === 0 }; })()`);
  await key("Tab"); await key("Enter"); await sleep(300);
  const done = await ev(`(() => { const d = ${F}.contentDocument; return { open: d.getElementById('ak-revoke-dialog').open, active: d.activeElement.id, status: d.getElementById('ak-status').textContent, toast: d.querySelector('.kx-toast-title')?.textContent ?? '', inRegion: !!d.querySelector('.kx-toast-region[role="status"][aria-live="polite"] .kx-toast') }; })()`);
  check(`${c.label}: API key alert dialog opens on Cancel and Tab / Shift+Tab stay on Cancel <-> Revoke key; confirming revokes and announces through the existing polite live region`,
    kOpen.active === "Cancel" && walkOk(kPath, ["Revoke key", "Cancel", "Revoke key", "Cancel", "Revoke key", "Cancel"]) &&
    region?.role === "status" && region.live === "polite" && region.empty &&
    !done.open && done.active === "ak-status" && /Revoked Production gateway/.test(done.status) && done.toast === "API key revoked" && done.inRegion,
    JSON.stringify({ kOpen, kPath, region, done }));
  // Staging runner's Revoke must be the topmost element at every probe point while the toast is showing.
  await ev(`${F}.contentDocument.querySelector('[data-revoke-key="staging-runner"]').scrollIntoView({ block: 'center', behavior: 'instant' })`); await sleep(100);
  const reach = await ev(`(() => { const f = ${F}, fr = f.getBoundingClientRect(), d = f.contentDocument, b = d.querySelector('[data-revoke-key="staging-runner"]'), r = b.getBoundingClientRect(), t = d.querySelector('.kx-toast');
    const misses = [];
    for (const fx of [0.12, 0.5, 0.88]) for (const fy of [0.14, 0.5, 0.86]) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy, hit = d.elementFromPoint(x, y);
      if (!b.contains(hit) || document.elementFromPoint(fr.left + x, fr.top + y) !== f) misses.push([fx, fy, hit?.className]);
    }
    const tr = t?.getBoundingClientRect();
    return { misses, toast: !!t, overlaps: !!tr && tr.left < r.right && tr.right > r.left && tr.top < r.bottom && tr.bottom > r.top }; })()`);
  await pressIn(c, F, '[data-revoke-key="staging-runner"]'); await sleep(250);
  const stage = await ev(`(() => { const d = ${F}.contentDocument; return { open: d.getElementById('ak-revoke-dialog').open, title: d.getElementById('ak-dlg-t').textContent, active: d.activeElement.textContent.trim(), toastStill: !!d.querySelector('.kx-toast:not([data-leaving])') }; })()`);
  check(`${c.label}: with the success toast still showing, Staging runner's Revoke is uncovered at all 9 probe points and one ${c.touch ? "tap" : "click"} opens its alert dialog on Cancel`,
    reach.toast && reach.misses.length === 0 && !reach.overlaps && stage.open && stage.title === "Revoke Staging runner?" && stage.active === "Cancel" && stage.toastStill,
    JSON.stringify({ reach, stage }));
  await key("Escape"); await sleep(200);
  const closed = await pressIn(c, F, ".kx-toast-close");
  const gone = closed && await until(`!${F}.contentDocument.querySelector('.kx-toast')`, 1500);
  const after = await ev(`(() => { const d = ${F}.contentDocument; return { staging: d.querySelector('[data-key-id="staging-runner"] [data-key-badge]').textContent, status: d.getElementById('ak-status').textContent }; })()`);
  check(`${c.label}: Escape keeps Staging runner active, and the toast's close button dismisses it by ${c.touch ? "touch" : "mouse"}`,
    gone && after.staging === "active" && /Kept Staging runner/.test(after.status), JSON.stringify({ gone, after }));
}
await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });

/* ---------- Data display: List, Description List, Timeline, Event Calendar, Project record ---------- */
await testDataDisplay({ open, ev, key, click, center, until, check, cdp, typeText, touchTap, focusId, text, attr, OVERFLOWING, consoleErrors });
await testOverlaysNav({ cdp, ev, key, mouse, click, tap, center, open, check, sleep });
await testRegressions({ cdp, ev, key, open, check });
await testPageChanges({ cdp, ev, key, check, until, sleep, origin: ORIGIN });
await testExamplePages({ cdp, ev, key, click, center, until, sleep, open, typeText, text, hidden, check, consoleErrors, OVERFLOWING });

await chatTests({ev,key,click,center,until,open,check,sleep,cdp,ORIGIN});
await releaseTests({open,ev,key,click,center,check,cdp,until,ORIGIN});
console.log("\n[all stories]");
await cdp("Emulation.setEmulatedMedia", { features: [] });
await cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 768, deviceScaleFactor: 1, mobile: false });
const { COMPONENT_STORIES } = await import(pathToFileURL(join(root, "gallery", "stories.js")).href);
let storyCount = 0;
const broken = [];
// Placeholder glyphs (⧉ ▤ ••• × ‹ ›) used to stand in for icons. A control whose
// only text is symbols has no real icon; an inline SVG must be a vendored Lucide
// icon, hidden from assistive tech (the control carries the name).
const ICON_AUDIT = "(() => { const s = document.getElementById('stage') || document.body;\n  const controls = [...s.querySelectorAll('button, a, kbd, summary, [role=button], [role=menuitem]')];\n  const glyph = controls.flatMap((b) => {\n    if (!b.getClientRects().length || getComputedStyle(b).visibility === 'hidden') return [];\n    if (b.matches('.kx-emoji-picker-emoji[aria-label], .kx-reaction[aria-label]')) return [];\n    const value = (b.innerText ?? b.textContent).trim();\n    const pseudo = ['::before','::after'].map(part => getComputedStyle(b, part).content.replace(/^[\"']|[\"']$/g,''));\n    const pictogram = /[\\u2190-\\u21ff\\u25a0-\\u25ff]|\\p{Extended_Pictographic}/u;\n    const flags = [];\n    if (value && (/^[^\\p{L}\\p{N}]+$/u.test(value) || pictogram.test(value))) flags.push('glyph:'+value);\n    for (const p of pseudo) if (p && (/^[^\\p{L}\\p{N}]+$/u.test(p) || pictogram.test(p))) flags.push('css:'+p);\n    if (b.matches('summary') && getComputedStyle(b).display === 'list-item' && getComputedStyle(b).listStyleType !== 'none') flags.push('native summary marker:'+value);\n    if (b.matches('summary') && getComputedStyle(b,'::before').maskImage === 'none' && !b.querySelector('svg[data-lucide]')) flags.push('summary lacks Lucide:'+value);\n    return flags;\n  });\n  const all = [...s.querySelectorAll('svg')].filter((v) =>\n    !(v.closest('kx-chart [data-chart-plot]') && v.matches('[role=img][aria-label]') && v.getAttribute('aria-label').trim()));\n  const bad = all.filter((v) => !v.dataset.lucide || v.getAttribute('aria-hidden') !== 'true' || v.getAttribute('focusable') !== 'false').map((v) => 'svg:' + v.outerHTML.slice(0,70));\n  return {glyph,bad,svgs:all.length};\n})()";
const iconIssues = [];
let iconSvgs = 0;
consoleErrors.length = 0;
for (const [c, stories] of Object.entries(COMPONENT_STORIES)) {
  for (const st of stories) {
    const before = consoleErrors.length;
    await cdp("Page.navigate", { url: `${BASE}?component=${c}&story=${st.id}` });
    const state = await waitPreview();
    storyCount++;
    const empty = await ev("document.getElementById('stage').children.length === 0");
    if (state !== "ready" || empty || consoleErrors.length > before) broken.push(`${c}/${st.id} (${state}${empty ? ", empty" : ""}) ${consoleErrors.slice(before).join(" | ")}`);
    const ic = await ev(ICON_AUDIT);
    iconSvgs += ic.svgs;
    if (ic.glyph.length || ic.bad.length) iconIssues.push(`${c}/${st.id}: ${[...ic.glyph, ...ic.bad].join(" ")}`);
  }
}
check(`All ${storyCount} component stories render with no JavaScript errors`, broken.length === 0, broken.join("; "));
check(`No story control shows a placeholder glyph as its icon, and all ${iconSvgs} non-chart inline SVGs are aria-hidden Lucide icons`, iconSvgs >= 20 && iconIssues.length === 0, iconIssues.join("; "));

const { PATTERN_STORIES: iconPatterns } = await import(pathToFileURL(join(root, "gallery", "stories.js")).href);
const patternIconIssues = [];
for (const id of Object.keys(iconPatterns)) {
  await open(`pattern=${id}`, 1024, 900, "light");
  const ic = await ev(ICON_AUDIT);
  if (ic.glyph.length || ic.bad.length) patternIconIssues.push(id + ": " + [...ic.glyph, ...ic.bad].join(" "));
}
await cdp("Page.navigate", { url: ORIGIN + "/gallery/index.html#/patterns/analytics-dashboard" });
await until("!!document.querySelector('[data-full-preview]')");
const shellIcons = await ev(ICON_AUDIT);
check("The gallery shell and all " + Object.keys(iconPatterns).length + " patterns use no fake glyphs or native triangles",
  !!shellIcons && !shellIcons.glyph.length && !shellIcons.bad.length && !patternIconIssues.length,
  [...(shellIcons?.glyph ?? []), ...(shellIcons?.bad ?? []), ...patternIconIssues].join("; "));
await open("component=command-palette&story=basic", 1024, 900);
const paletteReady = await ev("(() => { const p=document.querySelector('[data-kx-command-palette]'); if (!p) return false; p.showModal(); return true; })()");
check("The icon-audit Command Palette opens", paletteReady === true);
if (paletteReady) {
  const picons = await ev(ICON_AUDIT);
  check("The open Command Palette has no arrow glyphs and renders both Lucide key icons",
    !picons.glyph.length && !picons.bad.length && await ev("document.querySelectorAll('.kx-key-arrow svg[data-lucide]').length === 2"),
    JSON.stringify(picons));
}

console.log("\n[wide desktop 1920]");
await designQualityTests({open,ev,key,click,center,check,cdp,until,ORIGIN});
// Release candidate: every component story and every pattern at a 1920 px
// desktop renders, logs no errors and keeps everything inside the viewport.
const { PATTERN_STORIES } = await import(pathToFileURL(join(root, "gallery", "stories.js")).href);
const wide = [];
let wideCount = 0;
for (const theme of ["light", "dark"]) {
  for (const [c, stories] of Object.entries(COMPONENT_STORIES)) for (const st of stories) {
    const before = consoleErrors.length;
    await open(`component=${c}&story=${st.id}`, 1920, 1080, theme);
    wideCount++;
    const over = await ev(OVERFLOWING);
    if (over.length || consoleErrors.length > before) wide.push(`${theme} ${c}/${st.id} ${over.join(",")} ${consoleErrors.slice(before).join(" | ")}`);
  }
  for (const id of Object.keys(PATTERN_STORIES)) {
    const before = consoleErrors.length;
    await open(`pattern=${id}`, 1920, 1080, theme);
    wideCount++;
    const ready = await ev("document.documentElement.dataset.preview");
    const over = await ev(OVERFLOWING);
    if (ready !== "ready" || over.length || consoleErrors.length > before) wide.push(`${theme} pattern ${id} (${ready}) ${over.join(",")} ${consoleErrors.slice(before).join(" | ")}`);
  }
}
check(`At 1920 px, light and dark, all ${wideCount} component stories and patterns render with no JavaScript errors and nothing past the viewport`,
  wideCount === 2 * (storyCount + Object.keys(PATTERN_STORIES).length) && wide.length === 0, wide.join("; "));

console.log("\n[isolated profile]");
const pageTargets = (await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json()).filter((t) => t.type === "page");
check("The test browser opened no other tabs (no sign-in, sync or extension pages)",
  pageTargets.length === 1, pageTargets.map((t) => t.url).join(" | "));
// Close the browser through CDP so its helper processes exit too, then
// remove the temporary profile once it has released its files.
const browserExited = new Promise((r) => browser.once("exit", r));
await cdp("Browser.close").catch(() => {});
await Promise.race([browserExited, sleep(5000)]);
await sleep(500);
let prefs = "";
try { prefs = readFileSync(join(profileDir, "Default", "Preferences"), "utf8"); } catch {}
check("The throwaway profile stayed signed out (no account was added to it)",
  prefs !== "" && !/"account_info":\[\{/.test(prefs), prefs ? "account_info present" : "no Preferences file written");

console.log("\n---------------------");
console.log(`${pass} passed, ${fail} failed`);
if (fail) {
  console.log("\nFailures:");
  for (const f of failures) console.log(`  - ${f.label}${f.detail ? " — " + f.detail : ""}`);
}
ws.close();
server.kill();
cleanupSync();
process.exit(fail ? 1 : 0);
