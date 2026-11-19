import "dotenv/config";
import http from "http";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import app, { createApiApp, getImageKeyCandidates } from "./api/index.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const PORT = Number(process.env.PORT) || 3000;

export { app, createApiApp };
export default app;

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== "production" && !IS_SERVERLESS) {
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
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    const keys = getImageKeyCandidates();
    console.log(
      `Vexsa AI 🔮 server running on http://0.0.0.0:${PORT} (image keys: ${keys.map((k) => k.source).join(", ") || "none"})`
    );
  });
}

if (!IS_SERVERLESS) {
  void startServer();
}
