#!/usr/bin/env node
// Zero-dependency static HTTP server for Saffron & Hearth with proper CORS headers
// on public Open Agentic Web JSON artifacts (agent-manifest.json, *.network.json,
// links.json, agent-mcp.json, .well-known/*, data/*.json, and bridge/agent-manifest.json).

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const portArgIndex = process.argv.indexOf("--port");
const PORT =
  portArgIndex !== -1 && process.argv[portArgIndex + 1]
    ? Number(process.argv[portArgIndex + 1])
    : Number(process.env.PORT || 8080);
const HOST = process.env.HOST || "127.0.0.1";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".hocon": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".txt": "text/plain; charset=utf-8",
};

function isPublicCorsPath(relPath) {
  return (
    relPath === "agent-manifest.json" ||
    relPath === "links.json" ||
    relPath === "agent-mcp.json" ||
    relPath.endsWith(".network.json") ||
    relPath.endsWith(".hocon") ||
    relPath.startsWith(".well-known/") ||
    relPath.startsWith("data/") ||
    relPath === "bridge/agent-manifest.json"
  );
}

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url || "/", `http://${HOST}:${PORT}`);
  let pathname = decodeURIComponent(reqUrl.pathname);
  if (pathname === "/" || pathname.endsWith("/")) {
    pathname = `${pathname}index.html`;
  }
  const relPath = pathname.replace(/^\/+/, "");
  const fullPath = path.resolve(ROOT, relPath);
  if (!fullPath.startsWith(ROOT)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  const cors = isPublicCorsPath(relPath);
  if (req.method === "OPTIONS") {
    const headers = cors
      ? {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        }
      : {};
    res.writeHead(204, headers);
    res.end();
    return;
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    const headers = {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "no-cache",
    };
    if (cors) {
      headers["Access-Control-Allow-Origin"] = "*";
    }
    res.writeHead(200, headers);
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(fullPath).pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Saffron & Hearth open agentic site serving at http://${HOST}:${PORT}/`);
});
