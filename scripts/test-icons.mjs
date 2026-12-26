#!/usr/bin/env node
/**
 * Icons are vendored Lucide, never placeholder glyphs. Static, offline checks:
 *  1. icons/lucide/ is pinned: lucide.json names the package, version and
 *     integrity; every <name>.svg and the LICENSE match their recorded sha256.
 *  2. Every inline <svg> in component markup, scripts, manifests, examples and
 *     the gallery is a Lucide icon (data-lucide) whose elements equal the
 *     vendored ones exactly, hidden from assistive tech and unfocusable.
 *  3. Every component whose shipped CSS or JS draws Lucide geometry declares
 *     LICENSE-lucide.txt (type "license", installed with it), byte-identical
 *     to icons/lucide/LICENSE.
 *  4. No control uses a stand-in glyph as its icon: no button or link whose
 *     only text is symbols, no script that sets one, no CSS content glyph.
 *     Real text keeps its characters: the "W × H" separator, keycaps, prose arrows.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0, fail = 0;
const check = (label, ok, detail = "") => { ok ? pass++ : fail++; console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? " — " + detail : ""}`); };
// Hashes are of the LF form, so a checkout with core.autocrlf (CRLF on disk) still matches.
const sha = (b) => createHash("sha256").update(b.toString("utf8").replace(/\r\n/g, "\n")).digest("hex");
const read = (p) => readFileSync(join(root, p), "utf8");
const walk = (dir, out = []) => { for (const n of readdirSync(join(root, dir))) { const p = `${dir}/${n}`; statSync(join(root, p)).isDirectory() ? walk(p, out) : out.push(p); } return out; };

console.log("\n[1] pinned Lucide source");
const L = JSON.parse(read("icons/lucide/lucide.json"));
check("lucide.json pins the package, an exact version and its npm integrity", /^lucide(-react|-static)?$/.test(L.source.package) && /^\d+\.\d+\.\d+$/.test(L.source.version) && /^sha512-/.test(L.source.integrity ?? ""), JSON.stringify(L.source));
const svgDrift = Object.entries(L.icons).filter(([n, v]) => !existsSync(join(root, "icons/lucide", `${n}.svg`)) || sha(readFileSync(join(root, "icons/lucide", `${n}.svg`))) !== v.sha256).map(([n]) => n);
check(`all ${Object.keys(L.icons).length} vendored SVGs match their recorded hashes`, svgDrift.length === 0, svgDrift.join(", "));
const LICENSE = readFileSync(join(root, "icons/lucide/LICENSE"));
check("icons/lucide/LICENSE matches its recorded hash and carries the ISC notice and Feather's MIT notice",
  sha(LICENSE) === L.license.sha256 && /ISC License/.test(LICENSE) && /Copyright \(c\) 2013-present Cole Bemis/.test(LICENSE));

console.log("\n[2] every inline SVG is an exact, hidden Lucide icon");
const inner = (name) => L.icons[name]?.nodes.map(([t, a]) => `<${t} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("");
const SOURCES = [...walk("components"), ...walk("gallery"), ...walk("examples")].filter((p) => /\.(html|js|json)$/.test(p));
const uses = [], badSvg = [];
for (const p of SOURCES) {
  const text = read(p).replace(/\\"/g, '"'); // manifests and examples hold markup inside JSON strings
  for (const m of text.matchAll(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/g)) {
    const [, attrs, body] = m, name = attrs.match(/data-lucide="([^"]+)"/)?.[1];
    const ok = name && body === inner(name) && /viewBox="0 0 24 24"/.test(attrs) && /stroke="currentColor"/.test(attrs) && /fill="none"/.test(attrs) &&
      /aria-hidden="true"/.test(attrs) && /focusable="false"/.test(attrs);
    (ok ? uses : badSvg).push(`${p}: ${name ?? m[0].slice(0, 60)}`);
  }
}
check(`${uses.length} inline icons: each is data-lucide with the vendored elements verbatim, currentColor, aria-hidden, focusable=false`, uses.length >= 40 && badSvg.length === 0, badSvg.join("; "));
const seen = (file, name) => uses.some((u) => u.startsWith(file + ":") && u.endsWith(`: ${name}`));
const EXPECT = [
  ["components/tooltip/tooltip.html", "copy"], ["components/tooltip/manifest.json", "copy"], ["gallery/stories.js", "copy"], ["gallery/stories.js", "archive"],
  ["gallery/stories.js", "ellipsis"], ["examples/searchable-records.json", "ellipsis"], ["components/sheet/sheet.html", "x"], ["components/toast/toast.js", "x"],
  ["components/tag-input/tag-input.js", "x"], ["components/input-group/manifest.json", "x"], ["components/date-picker/date-picker.js", "chevron-left"],
  ["components/date-picker/date-picker.js", "chevron-right"], ["components/date-picker/date-picker.html", "calendar"], ["components/file-upload/file-upload.html", "upload"],
  ["components/empty-state/empty-state.html", "folder"], ["gallery/stories.js", "search"], ["components/button/manifest.json", "arrow-right"], ["gallery/gallery.js", "arrow-left"], ["components/command-palette/command-palette.html", "arrow-right"], ["components/command-palette/manifest.json", "arrow-right"]
];
const missing = EXPECT.filter(([f, n]) => !seen(f, n)).map((x) => x.join(" "));
check("the replaced placeholders now use their Lucide icons (Tooltip copy/archive, Dropdown dots, close, month arrows, calendar, upload, folder, search, pager)", missing.length === 0, missing.join("; "));
const stepper = read("components/stepper/stepper.css");
check("the Stepper's completed tick is a CSS mask of Lucide check (official path) in the marker's colour, with a forced-colors fallback",
  stepper.includes(`<path d='${L.icons.check.nodes[0][1].d}'/>`) && /background: currentColor;/.test(stepper) && /forced-colors: active/.test(stepper));

console.log("\n[3] the licence travels with every shipped file that draws Lucide");
const paths = Object.values(L.icons).flatMap((v) => v.nodes.map(([, a]) => a.d).filter(Boolean)).filter((d) => d.length >= 8);
const lic = [];
for (const id of readdirSync(join(root, "components")).filter((n) => existsSync(join(root, "components", n, "manifest.json")))) {
  const m = JSON.parse(read(`components/${id}/manifest.json`));
  const shipped = (m.files ?? []).filter((f) => f.type === "css" || f.type === "script");
  const draws = shipped.some((f) => { const s = read(f.path); return s.includes("data-lucide") || paths.some((d) => s.includes(d)); });
  const l = (m.files ?? []).find((f) => f.type === "license");
  if (draws && !(l && l.path === `components/${id}/LICENSE-lucide.txt` && sha(readFileSync(join(root, l.path))) === sha(LICENSE))) lic.push(`${id}: draws Lucide but ships no identical LICENSE-lucide.txt`);
  if (!draws && l && !JSON.stringify(m.examples ?? []).includes("data-lucide")) lic.push(`${id}: declares a Lucide licence it does not need`);
}
check("Every shipped Lucide renderer and the palette examples carry the Lucide licence", lic.length === 0 &&
  ["toast", "tag-input", "date-picker", "stepper", "chart-frame", "command-palette", "accordion", "sidebar", "tree-view"].every((id) => JSON.parse(read(`components/${id}/manifest.json`)).files.some((f) => f.type === "license")), lic.join("; "));

console.log("\n[4] no placeholder glyph stands in for an icon");
const SYMBOLS_ONLY = /^[^\p{L}\p{N}]+$/u;
const glyphs = [];
for (const p of SOURCES) {
  const text = read(p).replace(/\\"/g, '"').replace(/\\n/g, "\n");
  for (const m of text.matchAll(/<(button|a|kbd|summary)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
    const visible = m[2].replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "").replace(/\$\{[^}]*\}/g, "x").trim();
    if (visible && SYMBOLS_ONLY.test(visible)) glyphs.push(`${p}: <${m[1]}>${visible}`);
  }
  for (const m of text.matchAll(/\.(?:textContent|innerText)\s*=\s*(["'`])([^"'`]+)\1/g)) if (SYMBOLS_ONLY.test(m[2].trim()) && /[^\x20-\x7E]/.test(m[2])) glyphs.push(`${p}: sets "${m[2]}"`);
}
for (const p of [...walk("components"), ...walk("gallery")].filter((x) => x.endsWith(".css"))) {
  for (const m of read(p).matchAll(/content:\s*(["'])([^"']+)\1/g)) {
    const t = m[2].trim();
    if (t && SYMBOLS_ONLY.test(t) && !(p === "components/breadcrumb/breadcrumb.css" && t === "/")) glyphs.push(p + ': content "' + t + '"');
  }
}
check("no button or link shows only symbols, no script sets a glyph as a label, no CSS content draws a non-ASCII glyph", glyphs.length === 0, glyphs.join("; "));
const kept = read("gallery/stories.js").includes('<span class="kx-input-group-separator" aria-hidden="true">×</span>');
const disclosureCss = read("components/chart-frame/chart.css");
const disclosure = disclosureCss.includes("summary::before") && disclosureCss.includes("::-webkit-details-marker") &&
  disclosureCss.includes("<path d='" + L.icons["chevron-right"].nodes[0][1].d + "'/>");
check("Native chart summaries use vendored chevrons and the mathematical dimensions separator stays ×", kept && disclosure);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
