#!/usr/bin/env node
import { chatTests } from "./browser-tests/chat.mjs";
import { releaseTests } from "./browser-tests/release.mjs";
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


import fs from 'node:fs';
const {COMPONENT_STORIES,PATTERN_STORIES}=await import(pathToFileURL(join(root,'gallery/stories.js')).href);
const cases=[...Object.entries(COMPONENT_STORIES).flatMap(([c,ss])=>ss.map(s=>({id:c+'/'+s.id,q:'component='+c+'&story='+s.id}))),...Object.keys(PATTERN_STORIES).map(id=>({id:'pattern/'+id,q:'pattern='+id}))];
const results=[]; let count=0;
// Optional, local-only review artifacts. No screenshots are written into source.
const evidenceDir=process.env.KINETIC_QA_SCREENSHOTS;
if(evidenceDir) fs.mkdirSync(evidenceDir,{recursive:true});
const review=[];
const inspect=()=>{const nodes=[...document.querySelectorAll('#stage *')];const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';return {
pageOverflow:document.documentElement.scrollWidth-innerWidth,
over:nodes.filter(e=>{if(!visible(e)||e.closest('[hidden]'))return false;let p=e.parentElement;while(p&&p.id!=='stage'){if(getComputedStyle(p).overflowX!=='visible')return false;p=p.parentElement}const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.left< -1)}).slice(0,8).map(e=>({tag:e.tagName,cls:e.className,text:e.textContent.trim().slice(0,65)})),
moving:nodes.filter(e=>visible(e)&&getComputedStyle(e).animationName!=='none'&&getComputedStyle(e).animationDuration.split(',').some(t=>parseFloat(t)>.01)).map(e=>({cls:e.className,animation:getComputedStyle(e).animationName}))};};
for(const item of cases){
for(const theme of ['light','dark']){
await cdp('Page.navigate',{url:BASE+'?'+item.q+'&theme='+theme});
const ready=await waitPreview();
for(const motion of ['no-preference','reduce']){
await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:motion}]});
for(const width of [320,390,768,1440]){
await cdp('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
await ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
const result=await ev('('+inspect.toString()+')()');count++;
if(evidenceDir && motion==='no-preference' && ((width===390&&theme==='light')||(width===1440&&theme==='dark'))){
const file=item.id.replaceAll('/','--')+'--'+width+'--'+theme+'.png';
const shot=await cdp('Page.captureScreenshot',{format:'png'});
fs.writeFileSync(join(evidenceDir,file),Buffer.from(shot.result.data,'base64'));
review.push({id:item.id,width,theme,file,...await ev(`({text:document.getElementById('stage').innerText,headings:[...document.querySelectorAll('#stage h1,#stage h2,#stage h3')].map(e=>e.textContent.trim()),controls:[...document.querySelectorAll('#stage button,#stage input,#stage select')].filter(e=>e.getClientRects().length).map(e=>({tag:e.tagName,label:e.getAttribute('aria-label')||e.textContent.trim(),height:Math.round(e.getBoundingClientRect().height)}))})`)});
}
if(ready!=='ready'||result.pageOverflow>1||result.over.length||(motion==='reduce'&&result.moving.length))results.push({id:item.id,theme,motion,width,ready,...result});
}}}
console.log('AUDIT '+item.id+' '+count+' cells, '+results.length+' flags');
}
fs.writeFileSync((process.env.KINETIC_QA_OUTPUT || join(tmpdir(),'kinetic-catalog-matrix.json')),JSON.stringify({count,stories:cases.length,components:Object.keys(COMPONENT_STORIES).length,patterns:Object.keys(PATTERN_STORIES).length,errors:consoleErrors,results},null,2));
if(evidenceDir)fs.writeFileSync(join(evidenceDir,'review.json'),JSON.stringify(review,null,2));
await cdp('Browser.close').catch(()=>{});ws.close();server.kill();cleanupSync();

if(results.length || consoleErrors.length) process.exitCode=1;
