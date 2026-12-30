import { afterEach, expect, it, vi } from "vitest";
import { allowedOrigins, originGuard,apiRateLimited } from "./security";
afterEach(() => vi.unstubAllEnvs());
it("normalizes exact origins without allowing suffix attacks", () => {
  vi.stubEnv("CLERK_PORTAL_ORIGIN", "https://portal.example.edu/"); vi.stubEnv("ALLOWED_ORIGINS", "https://staging.example.edu");
  expect(allowedOrigins().has("https://portal.example.edu")).toBe(true);
  expect(allowedOrigins().has("https://portal.example.edu.attacker.com")).toBe(false);
});
it('returns structured errors for batched portal requests when rate limited',()=>{
 const json=vi.fn(),status=vi.fn(()=>({json}));
 apiRateLimited({path:'/trpc/progress.mine,progress.planMine',query:{batch:'1'}} as never,{status} as never,vi.fn());
 expect(status).toHaveBeenCalledWith(429);
 expect(json.mock.calls[0][0]).toHaveLength(2);
 expect(json.mock.calls[0][0][0].error.json.data.code).toBe('TOO_MANY_REQUESTS');
});
it("rejects a cross-origin request before reaching data handlers", () => {
  vi.stubEnv("CLERK_PORTAL_ORIGIN", "https://portal.example.edu");
  const next = vi.fn(); const json = vi.fn(); const status = vi.fn(() => ({ json }));
  originGuard({ get: () => "https://attacker.example" } as never, { status } as never, next);
  expect(status).toHaveBeenCalledWith(403); expect(next).not.toHaveBeenCalled();
});
