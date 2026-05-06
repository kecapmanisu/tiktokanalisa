const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");
const { analyzeTikTokLink } = require("./lib/tiktok");

const root = __dirname;
const port = Number(process.env.PORT || 3000);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        req.destroy();
        reject(new Error("Request body terlalu besar."));
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

async function handleAnalyze(req, res, parsedUrl) {
  try {
    let videoUrl = "";

    if (req.method === "GET") {
      videoUrl = parsedUrl.searchParams.get("url") || "";
    } else if (req.method === "POST") {
      const raw = await readRequestBody(req);
      const payload = raw ? JSON.parse(raw) : {};
      videoUrl = payload.url || "";
    } else {
      sendJson(res, 405, { success: false, error: "Method not allowed." });
      return;
    }

    const data = await analyzeTikTokLink(videoUrl);
    sendJson(res, 200, { success: true, data });
  } catch (error) {
    sendJson(res, 400, {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error."
    });
  }
}

function serveStatic(req, res, parsedUrl) {
  let pathname = decodeURIComponent(parsedUrl.pathname);
  if (pathname === "/") pathname = "/index.html";

  const requestedPath = path.normalize(path.join(root, pathname));
  if (!requestedPath.startsWith(root)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(requestedPath, (error, content) => {
    if (error) {
      fs.readFile(path.join(root, "index.html"), (fallbackError, fallbackContent) => {
        if (fallbackError) {
          res.writeHead(404);
          res.end("Not found");
          return;
        }
        res.writeHead(200, { "Content-Type": mimeTypes[".html"] });
        res.end(fallbackContent);
      });
      return;
    }

    const ext = path.extname(requestedPath);
    res.writeHead(200, { "Content-Type": mimeTypes[ext] || "application/octet-stream" });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (parsedUrl.pathname === "/api/analyze") {
    await handleAnalyze(req, res, parsedUrl);
    return;
  }

  serveStatic(req, res, parsedUrl);
});

server.listen(port, () => {
  console.log(`Patch Studio TikTok Checker running at http://localhost:${port}`);
});
