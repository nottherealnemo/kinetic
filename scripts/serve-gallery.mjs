#!/usr/bin/env node
/**
 * Tiny static file server for the local gallery.
 * Serves the whole project root at http://localhost:4173/.
 * Zero dependencies, read-only, exits on Ctrl-C.
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, resolve, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const port = Number(process.env.PORT) || 4173;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css":  "text/css; charset=utf-8",
  ".js":   "text/javascript; charset=utf-8",
  ".mjs":  "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg":  "image/svg+xml",
  ".png":  "image/png",
  ".webp": "image/webp",
  ".ico":  "image/x-icon",
  ".woff": "font/woff",
  ".woff2":"font/woff2"
};

function safeJoin(reqPath) {
  const rel = normalize(decodeURIComponent(reqPath.replace(/\?.*$/, ""))).replace(/^(\.\.(\/|\\|$))+/g, "");
  const abs = join(root, rel);
  if (!abs.startsWith(root)) return null;
  return abs;
}

const server = createServer(async (req, res) => {
  try {
    const noQuery = req.url.replace(/\?.*$/, "");
    let urlPath = noQuery === "/" || noQuery === "" ? "/gallery/index.html" : req.url;
    const abs = safeJoin(urlPath);
    if (!abs) { res.writeHead(400).end("bad path"); return; }

    let target = abs;
    try {
      const s = await stat(target);
      if (s.isDirectory()) target = join(target, "index.html");
    } catch {
      res.writeHead(404, { "content-type": "text/plain" }).end(`not found: ${urlPath}`);
      return;
    }

    const body = await readFile(target);
    const type = TYPES[extname(target).toLowerCase()] ?? "application/octet-stream";
    res.writeHead(200, {
      "content-type": type,
      "cache-control": "no-store"
    }).end(body);
  } catch (e) {
    res.writeHead(500, { "content-type": "text/plain" }).end(String(e?.message ?? e));
  }
});

server.listen(port, process.env.KINETIC_HOST || "127.0.0.1", () => {
  console.log(`[gallery] http://localhost:${port}/`);
  console.log(`[gallery] serving ${root}`);
  console.log(`[gallery] Ctrl-C to stop.`);
});
