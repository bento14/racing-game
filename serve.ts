// Solaris Ridge GP — a tiny static server for playing the game on your
// own machine. Serves game/ at http://localhost:8080 and opens it.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { exec } from "node:child_process";

const root = resolve(import.meta.dirname, "game");
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".json": "application/json",
};

const server = createServer(async (req, res) => {
  try {
    const path = req.url === "/" ? "/index.html" : req.url.split("?")[0];
    const file = join(root, path);
    const data = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});

server.listen(8080, () => {
  console.log("Solaris Ridge GP at http://localhost:8080");
  exec("xdg-open http://localhost:8080 >/dev/null 2>&1 || true");
});
