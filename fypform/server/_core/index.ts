import "dotenv/config";
import express from "express";
import * as Sentry from "@sentry/node";
import { installSecurity } from "../security";
import { installAssistant } from "../assistantRoutes";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";

async function startServer() {
  if (process.argv.includes("--development")) process.env.NODE_ENV = "development";
  process.env.NODE_ENV ??= "production";
  const app = express();
  const server = createServer(app);

  if (process.env.SENTRY_DSN) Sentry.init({ dsn: process.env.SENTRY_DSN, tracesSampleRate: 0, beforeSend(event) { delete event.user; delete event.request; delete event.breadcrumbs; return event; } });
  app.disable("x-powered-by");
  installSecurity(app);
  app.use("/api", (_req,res,next)=>{res.set("Cache-Control","no-store");next()});
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ limit: "10mb", extended: true }));

  installAssistant(app);

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
      allowMethodOverride: true,
      onError({ error }) { if (error.code === "INTERNAL_SERVER_ERROR") Sentry.captureException(error.cause ?? error); },
    })
  );

  app.use("/api", (_req, res) => res.status(404).json({ error: "API endpoint not found." }));
  app.use(((error, _req, res, _next) => {
    const status = error?.type === "entity.too.large" ? 413 : error instanceof SyntaxError ? 400 : 500;
    if (status === 500) Sentry.captureException(error);
    res.status(status).json({ error: status === 413 ? "The request is too large." : status === 400 ? "Invalid request format." : "Unable to complete this request." });
  }) as express.ErrorRequestHandler);

  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", error => { console.error("Server failed:", error.message); process.exit(1); });
  server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
}

startServer().catch(error => { console.error(error); process.exit(1); });
