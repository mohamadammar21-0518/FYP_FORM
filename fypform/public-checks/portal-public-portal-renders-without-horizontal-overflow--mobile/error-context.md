# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: portal.spec.ts >> public portal renders without horizontal overflow: /
- Location: e2e\portal.spec.ts:3:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('main').first()
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('main').first() with timeout 5000ms
  - waiting for locator('main').first()

```

```yaml
- region "Notifications alt+T"
- link "Skip to content":
  - /url: "#portal-content"
- banner:
  - link "AIU / Student journey Albukhary International University":
    - /url: /
    - strong: AIU / Student journey
    - text: Albukhary International University
  - button "Menu"
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | for (const route of ["/", "/advisor", "/admin"]) {
  3  |   test(`public portal renders without horizontal overflow: ${route}`, async ({ page }, info) => {
  4  |     const errors: string[] = [];
  5  |     page.on("pageerror", error => errors.push(error.message));
  6  |     await page.goto(route);
> 7  |     await expect(page.locator("main").first()).toBeVisible();
     |                                                ^ Error: expect(locator).toBeVisible() failed
  8  |     await expect(page.locator("h1").first()).toBeVisible();
  9  |     expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  10 |     expect(errors).toEqual([]);
  11 |     await page.screenshot({ path: `test-results/${info.project.name}-${route.replaceAll("/", "") || "student"}.png`, fullPage: true });
  12 |   });
  13 | }
  14 | test("production API refuses cross-origin requests and unauthenticated chatbot", async ({ request }) => {
  15 |   const denied = await request.post("/api/assistant/chat", { headers: { Origin: "https://attacker.example" }, data: { question: "Hello" } });
  16 |   expect(denied.status()).toBe(403);
  17 |   const anonymous = await request.get("/api/assistant/history");
  18 |   expect(anonymous.status()).toBe(403);
  19 |   const health = await request.get("/api/health");
  20 |   expect(health.headers()["content-security-policy"]).toContain("object-src 'none'");
  21 |   expect(health.headers()["x-content-type-options"]).toBe("nosniff");
  22 | });
  23 | 
```