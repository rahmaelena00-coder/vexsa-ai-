import "dotenv/config";
import http from "http";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import app, { createApiApp, getImageKeyCandidates } from "./api/index.ts";
import { BLOG_POSTS } from "./src/data/blogPosts.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const PORT = Number(process.env.PORT) || 3000;

const VALID_STATIC_ROUTES = new Set([
  "/",
  "/about",
  "/privacy",
  "/privacy-policy",
  "/disclaimer",
  "/contact",
  "/contact-us",
  "/terms",
  "/terms-of-use",
  "/terms-and-conditions",
  "/blog",
  "/apk",
  "/admin",
  "/admin-haya",
]);
const VALID_BLOG_SLUGS = new Set(BLOG_POSTS.map((post) => post.slug));

function isValidPageRoute(rawPath: string): boolean {
  const cleanPath = (rawPath || "/").replace(/\/+$/, "") || "/";
  if (cleanPath.toLowerCase().includes("montego")) {
    return false;
  }
  if (VALID_STATIC_ROUTES.has(cleanPath)) {
    return true;
  }
  if (cleanPath.startsWith("/blog/")) {
    try {
      const slug = decodeURIComponent(cleanPath.slice("/blog/".length));
      return VALID_BLOG_SLUGS.has(slug);
    } catch {
      return false;
    }
  }
  return false;
}

function send404Page(res: express.Response): void {
  res
    .status(404)
    .setHeader("Cache-Control", "no-store")
    .type("html")
    .send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow" />
    <title>404 - Page Not Found | Vexsa AI</title>
    <style>
      body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0b0b0f; color: #f5f5f7; display: grid; place-items: center; min-height: 100vh; padding: 24px; text-align: center; }
      main { max-width: 440px; }
      h1 { font-size: 2.5rem; margin: 0 0 12px; }
      p { color: #a1a1aa; line-height: 1.6; margin: 0 0 24px; }
      a { display: inline-block; padding: 12px 22px; border-radius: 999px; background: #ffffff; color: #0b0b0f; text-decoration: none; font-weight: 700; }
    </style>
  </head>
  <body>
    <main>
      <h1>404</h1>
      <p>The page you requested could not be found.</p>
      <a href="/">Go to Vexsa AI</a>
    </main>
  </body>
</html>`);
}

export { app, createApiApp };
export default app;

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== "production" && !IS_SERVERLESS) {
    app.use((req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") {
        next();
        return;
      }
      const reqPath = req.path || "/";
      if (reqPath.toLowerCase().includes("montego")) {
        send404Page(res);
        return;
      }
      if (
        reqPath.startsWith("/api/") ||
        reqPath.startsWith("/@") ||
        reqPath.startsWith("/src/") ||
        reqPath.startsWith("/node_modules/") ||
        reqPath.startsWith("/assets/") ||
        /\.[a-zA-Z0-9]{1,8}$/.test(reqPath)
      ) {
        next();
        return;
      }
      if (!isValidPageRoute(reqPath)) {
        send404Page(res);
        return;
      }
      next();
    });

    const vitePkg = "vite";
    const { createServer: createViteServer } = await import(vitePkg);
    const vite = await createViteServer({
      plugins: [
        {
          name: "wameed-safe-vite-client-no-hmr",
          enforce: "post",
          transform(code: string, id: string) {
            const cleanId = id.split("?")[0].replace(/\\/g, "/");
            if (cleanId.endsWith("/vite/dist/client/client.mjs")) {
              return code
                .replace(
                  "ws.send(JSON.stringify(data));",
                  "if (ws && ws.readyState === 1) ws.send(JSON.stringify(data));"
                )
                .replace(
                  "async connect(handlers) {",
                  "async connect(handlers) { return;"
                );
            }
          },
        },
      ],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        forwardConsole: false,
        allowedHosts: true,
        port: PORT,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else if (!IS_SERVERLESS) {
    const distPath = path.resolve(__dirname, "dist");
    app.use((req, res, next) => {
      if (req.path.toLowerCase().includes("montego")) {
        send404Page(res);
        return;
      }
      next();
    });
    app.use(
      "/assets",
      express.static(path.join(distPath, "assets"), {
        maxAge: "1y",
        immutable: true,
      })
    );
    app.use(
      express.static(distPath, {
        maxAge: "1d",
        setHeaders(res, filePath) {
          if (filePath.endsWith(".html") || filePath.endsWith("sw.js")) {
            res.setHeader("Cache-Control", "no-cache");
          }
        },
      })
    );
    app.get("*", (req, res) => {
      if (req.path.startsWith("/api/")) {
        res.status(404).json({ error: "API endpoint not found." });
        return;
      }
      if (!isValidPageRoute(req.path)) {
        send404Page(res);
        return;
      }
      const cleanPath = (req.path || "/").replace(/\/+$/, "") || "/";
      res.setHeader("Cache-Control", "no-cache");
      if (cleanPath === "/apk") {
        const html = fs
          .readFileSync(path.join(distPath, "index.html"), "utf8")
          .replace(/<link[^>]*rel=["']manifest["'][^>]*>/gi, "");
        res.type("html").send(html);
        return;
      }
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    void getImageKeyCandidates;
  });
}

if (!IS_SERVERLESS) {
  void startServer();
}
