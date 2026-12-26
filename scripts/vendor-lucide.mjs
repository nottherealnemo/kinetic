/**
 * Vendor the Lucide icons Kinetic uses into icons/lucide/, from a Lucide
 * package already on disk (no network). Writes, for each icon in ICONS:
 *   icons/lucide/<name>.svg   the official SVG, as lucide-static publishes it
 * plus icons/lucide/lucide.json (pinned source, element data, file hashes)
 * and icons/lucide/LICENSE (verbatim from the package).
 *
 * Usage: node scripts/vendor-lucide.mjs <path to lucide or lucide-react package> [--integrity sha512-...]
 * Adding an icon: add its Lucide name to ICONS, re-run, then copy its markup
 * (see AGENTS.md, "Icons"). npm run test:icons checks every use against lucide.json.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ICONS = ["activity", "app-window", "archive", "archive-arrow-up", "arrow-left", "arrow-right", "arrow-up-down", "at-sign", "bell", "calendar", "chart-column", "chart-line", "chart-no-axes-column", "chart-no-axes-combined", "check", "chevron-down", "chevron-left", "chevron-right", "circle", "circle-check", "clock", "code", "coffee", "contrast", "copy", "download", "ellipsis", "external-link", "eye", "face-slightly-smiling", "face-slightly-smiling-plus", "file", "folder", "hand", "heart", "house", "image", "inbox", "italic", "layout-grid", "leaf", "letter-b", "letter-h", "lightbulb", "link", "list", "list-checks", "list-ordered", "list-tree", "loader", "mail", "mail-open", "maximize-2", "message-square", "messages-square", "minus", "package", "panel-right", "paperclip", "plane", "play", "plus", "reply", "search", "signal-high", "signal-low", "signal-medium", "square-check-big", "square-code", "target", "text-quote", "trash", "trending-down", "trending-up", "triangle-exclamation-point", "trophy", "upload", "workflow", "x", "zoom-in"];

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
ICONS.push("arrow-down", "arrow-up", "lock", "refresh-cw", "sparkles", "square", "thumbs-down", "thumbs-up"); // the chat components
ICONS.push("building-complex"); // navigation examples
ICONS.push("languages", "log-out", "pause", "video", "video-off"); // communication examples
const [pkgDir, ...rest] = process.argv.slice(2);
if (!pkgDir) { console.error("usage: node scripts/vendor-lucide.mjs <lucide package dir> [--integrity sha512-...]"); process.exit(2); }
const integrity = rest[rest.indexOf("--integrity") + 1] ?? null;
const pkg = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8"));
if (!["lucide", "lucide-react", "lucide-static"].includes(pkg.name)) throw new Error(`${pkgDir} is ${pkg.name}, not a Lucide package`);

/** Element list of one icon, read as data from the package's ES module (never executed). */
function nodes(name) {
  const src = readFileSync(join(pkgDir, "dist", "esm", "icons", `${name}.mjs`), "utf8");
  const block = src.match(/node:\s*\[([\s\S]*?)\]\s*\n\s*\};/);
  if (!block) throw new Error(`${name}: no icon node data found`);
  const out = [...block[1].matchAll(/\[\s*"(\w+)",\s*\{([^}]*)\}\s*\]/g)].map(([, tag, body]) => {
    const attrs = {};
    for (const [, k, v] of body.matchAll(/"?([\w-]+)"?:\s*"([^"]*)"/g)) if (k !== "key") attrs[k] = v;
    return [tag, attrs];
  });
  if (!out.length) throw new Error(`${name}: empty icon`);
  return out;
}

const el = ([tag, a]) => `  <${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(" ")} />`;
const svgFile = (name, n) => [
  `<!-- @license lucide v${pkg.version} - ISC (see LICENSE) -->`,
  "<svg", '  class="lucide lucide-' + name + '"', '  xmlns="http://www.w3.org/2000/svg"', '  width="24"', '  height="24"',
  '  viewBox="0 0 24 24"', '  fill="none"', '  stroke="currentColor"', '  stroke-width="2"', '  stroke-linecap="round"', '  stroke-linejoin="round"', ">",
  ...n.map(el), "</svg>", ""
].join("\n");

const out = join(root, "icons", "lucide");
mkdirSync(out, { recursive: true });
const icons = {};
for (const name of ICONS) {
  const n = nodes(name);
  const text = svgFile(name, n);
  writeFileSync(join(out, `${name}.svg`), text);
  icons[name] = { nodes: n, sha256: createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex") };
}
const license = readFileSync(join(pkgDir, "LICENSE"));
const featherList = license.toString().match(/derived from the Feather project:\s*\n\s*\n([^\n]+)/)?.[1].split(/,\s*/) ?? [];
const feather = ICONS.filter((n) => featherList.includes(n));
writeFileSync(join(out, "LICENSE"), license);
writeFileSync(join(out, "lucide.json"), JSON.stringify({
  source: { package: pkg.name, version: pkg.version, integrity, files: "dist/esm/icons/<name>.mjs", homepage: "https://lucide.dev" },
  license: { file: "icons/lucide/LICENSE", spdx: "ISC", featherDerivedMIT: feather, note: "Icons in featherDerivedMIT are listed in LICENSE as derived from Feather and are also under its MIT License, Copyright (c) 2013-present Cole Bemis.", sha256: createHash("sha256").update(license.toString("utf8").replace(/\r\n/g, "\n")).digest("hex") },
  icons
}, null, 2) + "\n");
console.log(`vendored ${ICONS.length} icons from ${pkg.name} ${pkg.version} into icons/lucide/`);
