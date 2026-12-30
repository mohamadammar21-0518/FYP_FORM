import { expect, test } from "@playwright/test";
for (const route of ["/", "/advisor", "/admin"]) {
  test(`public portal renders without horizontal overflow: ${route}`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(route);
    await expect(page.locator("main").first()).toBeVisible();
    await expect(page.locator("h1").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
    await page.screenshot({ path: `test-results/${info.project.name}-${route.replaceAll("/", "") || "student"}.png`, fullPage: true });
  });
}
test("production API refuses cross-origin requests and unauthenticated chatbot", async ({ request }) => {
  const denied = await request.post("/api/assistant/chat", { headers: { Origin: "https://attacker.example" }, data: { question: "Hello" } });
  expect(denied.status()).toBe(403);
  const anonymous = await request.get("/api/assistant/history");
  expect(anonymous.status()).toBe(403);
  const health = await request.get("/api/health");
  expect(health.headers()["content-security-policy"]).toContain("object-src 'none'");
  expect(health.headers()["x-content-type-options"]).toBe("nosniff");
});
