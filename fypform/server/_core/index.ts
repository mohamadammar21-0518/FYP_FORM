import "dotenv/config";
import express from "express";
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

  app.disable("x-powered-by");
  app.use("/api", (_req,res,next)=>{res.set("Cache-Control","no-store");next()});
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ limit: "10mb", extended: true }));

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  if (process.env.NODE_ENV === "development" && process.env.FYP_PYTHON_PORTAL === "1") {
    app.get("/", (_req, res) => res.redirect("http://localhost:5000/"));
  }

  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
      allowMethodOverride: true,
    })
  );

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
