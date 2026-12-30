import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import type { Express, RequestHandler } from "express";

export function allowedOrigins() {
  return new Set([process.env.CLERK_PORTAL_ORIGIN, ...(process.env.ALLOWED_ORIGINS ?? "").split(",")]
    .filter(Boolean).map(value => new URL(value!.trim()).origin));
}

export const originGuard: RequestHandler = (req, res, next) => {
  const origin = req.get("origin");
  if (origin && !allowedOrigins().has(origin)) {
    res.status(403).json({ error: "This origin is not allowed." });
    return;
  }
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  if (req.method === "OPTIONS") { res.sendStatus(204); return; }
  next();
};

export const apiRateLimited:RequestHandler=(req,res)=>{
 const message="Too many requests. Wait a few minutes, then try again.";
 const error={error:{json:{message,code:-32029,data:{code:"TOO_MANY_REQUESTS",httpStatus:429}}}};
 res.status(429).json(req.path.startsWith('/trpc/')?(req.query.batch==='1'?Array.from({length:Math.min(100,req.path.slice(6).split(',').length)},()=>error):error):{error:message});
};

export function installSecurity(app: Express) {
  const production = process.env.NODE_ENV === "production";
  // Configure only the number of trusted reverse proxies in front of this server.
  const hops = Number(process.env.TRUST_PROXY_HOPS ?? 0);
  if (Number.isInteger(hops) && hops > 0 && hops <= 5) app.set("trust proxy", hops);
  app.use(helmet({
    contentSecurityPolicy: production ? {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'wasm-unsafe-eval'", "https://*.clerk.accounts.dev", "https://clerk.aiu.edu.my", "https://challenges.cloudflare.com", ...(process.env.CLERK_CSP_ORIGINS ?? "").split(",").filter(Boolean)],
        connectSrc: ["'self'", "https://*.clerk.accounts.dev", "https://*.clerk.com", "https://*.ingest.sentry.io", "https://*.ingest.us.sentry.io", ...(process.env.CLERK_CSP_ORIGINS ?? "").split(",").filter(Boolean)],
        imgSrc: ["'self'", "data:", "blob:", "https://img.clerk.com", "https://aiu.edu.my", "https://www.aiu.edu.my"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        workerSrc: ["'self'", "blob:"],
        frameSrc: ["https://challenges.cloudflare.com"],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'", "blob:"],
        upgradeInsecureRequests: null,
      },
    } : false,
    crossOriginEmbedderPolicy: false,
    strictTransportSecurity: production ? undefined : false,
  }));
  app.use("/api", originGuard);
  // Covers normal multi-panel polling; expensive operations retain their own limit.
  app.use("/api", rateLimit({ windowMs: 15 * 60_000, limit: 1200, skip: req => req.path === "/health", standardHeaders: "draft-8", legacyHeaders: false,handler:apiRateLimited }));
  const expensive = rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: "draft-8", legacyHeaders: false });
  app.use("/api", (req, res, next) => /assistant|askAssistant|addAchievement|savePrevious/i.test(req.path) ? expensive(req, res, next) : next());
}
