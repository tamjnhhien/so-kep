import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const distDir = path.resolve(process.argv[2] ?? "dist");
const basePath = "/so-kep/";
const port = Number(process.env.E2E_PORT ?? 4173);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

// Phục vụ dist/ dưới /so-kep/ giống hệt GitHub Pages để bắt sớm lỗi đường dẫn tuyệt đối.
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url ?? "/", "http://127.0.0.1").pathname);
  if (pathname === "/so-kep") {
    res.writeHead(302, { location: basePath });
    res.end();
    return;
  }
  if (!pathname.startsWith(basePath)) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  let filePath = path.resolve(distDir, "./" + pathname.slice(basePath.length));
  if (
    (filePath === distDir || filePath.startsWith(distDir + path.sep)) &&
    fs.existsSync(filePath) &&
    fs.statSync(filePath).isDirectory()
  ) {
    filePath = path.join(filePath, "index.html");
  }
  if (!filePath.startsWith(distDir + path.sep) || !fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  const contentType = MIME[path.extname(filePath)] ?? "application/octet-stream";
  res.writeHead(200, { "content-type": contentType });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Serving ${distDir} at http://127.0.0.1:${port}${basePath}`);
});
