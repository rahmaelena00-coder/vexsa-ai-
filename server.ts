import "dotenv/config";
import http from "http";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import app, { createApiApp, getImageKeyCandidates } from "./api/index.ts";
import { BLOG_POSTS, type BlogPost } from "./src/data/blogPosts.ts";
import {
  build404PageHtml,
  buildAboutPageHtml,
  buildBlogIndexHtml,
  buildBlogPostHtml,
} from "./src/seo/prerenderPages.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const PORT = Number(process.env.PORT) || 3000;

const VALID_SPA_ROUTES = new Set([
  "/",
  "/privacy",
  "/privacy-policy",
  "/disclaimer",
  "/contact",
  "/contact-us",
  "/terms",
  "/terms-of-use",
  "/terms-and-conditions",
  "/apk",
  "/admin",
  "/admin-haya",
]);
const BLOG_POST_BY_SLUG = new Map<string, BlogPost>(
  BLOG_POSTS.map((post) => [post.slug, post])
);

function normalizePagePath(rawPath: string): string {
  return (rawPath || "/").replace(/\/+$/, "") || "/";
}

function getBlogPostForPath(cleanPath: string): BlogPost | null {
  if (!cleanPath.startsWith("/blog/")) return null;
  try {
    const slug = decodeURIComponent(cleanPath.slice("/blog/".length));
    return BLOG_POST_BY_SLUG.get(slug) ?? null;
  } catch {
    return null;
  }
}

function isValidPageRoute(rawPath: string): boolean {
  const cleanPath = normalizePagePath(rawPath);
  if (cleanPath.toLowerCase().includes("montego")) {
    return false;
  }
  if (cleanPath === "/about" || cleanPath === "/blog") {
    return true;
  }
  if (getBlogPostForPath(cleanPath)) {
    return true;
  }
  return VALID_SPA_ROUTES.has(cleanPath);
}

function send404Page(res: express.Response, distPath?: string): void {
  res.status(404).setHeader("Cache-Control", "no-store").type("html");
  if (distPath) {
    const file404 = path.join(distPath, "404.html");
    if (fs.existsSync(file404)) {
      res.sendFile(file404);
      return;
    }
  }
  res.send(build404PageHtml());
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

      const cleanPath = normalizePagePath(reqPath);
      if (cleanPath === "/about") {
        res.status(200).setHeader("Cache-Control", "no-cache").type("html").send(buildAboutPageHtml());
        return;
      }
      if (cleanPath === "/blog") {
        res.status(200).setHeader("Cache-Control", "no-cache").type("html").send(buildBlogIndexHtml());
        return;
      }
      const blogPost = getBlogPostForPath(cleanPath);
      if (blogPost) {
        res
          .status(200)
          .setHeader("Cache-Control", "no-cache")
          .type("html")
          .send(buildBlogPostHtml(blogPost));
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
        send404Page(res, distPath);
        return;
      }
      next();
    });

    // Serve prerendered SEO HTML directly before express.static to avoid directory trailing-slash redirects
    app.get(["/about", "/about/"], (_req, res) => {
      const target = path.join(distPath, "about", "index.html");
      res.setHeader("Cache-Control", "no-cache");
      if (fs.existsSync(target)) {
        res.sendFile(target);
        return;
      }
      res.type("html").send(buildAboutPageHtml());
    });

    app.get(["/blog", "/blog/"], (_req, res) => {
      const target = path.join(distPath, "blog", "index.html");
      res.setHeader("Cache-Control", "no-cache");
      if (fs.existsSync(target)) {
        res.sendFile(target);
        return;
      }
      res.type("html").send(buildBlogIndexHtml());
    });

    app.get("/blog/:slug", (req, res) => {
      const blogPost = BLOG_POST_BY_SLUG.get(req.params.slug);
      if (!blogPost) {
        send404Page(res, distPath);
        return;
      }
      const target = path.join(distPath, "blog", blogPost.slug, "index.html");
      res.setHeader("Cache-Control", "no-cache");
      if (fs.existsSync(target)) {
        res.sendFile(target);
        return;
      }
      res.type("html").send(buildBlogPostHtml(blogPost));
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
        redirect: false,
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
        send404Page(res, distPath);
        return;
      }
      const cleanPath = normalizePagePath(req.path);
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
