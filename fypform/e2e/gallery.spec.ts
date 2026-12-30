import { expect, test } from "@playwright/test";
test("museum navigation and achievement details work", async ({
  page,
}, info) => {
  await page.goto("/gallery-preview");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator(".vault-wall button")).toHaveCount(3);
  await page.locator(".vault-wall button").nth(1).scrollIntoViewIfNeeded();
  await expect(page.locator(".vault-wall img")).toBeVisible();
  await page.screenshot({
    path: `test-results/${info.project.name}-museum-intro.png`,
    fullPage: true,
  });
  await expect(
    page.getByRole("heading", { name: "A greener campus, together" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Learning beyond the classroom" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Open evidence", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Achievement details" })
  ).toContainText("Fictional example: completed");
  await expect(page.getByAltText("Certificate page 1")).toBeVisible();
  await page.screenshot({
    path: "test-results/" + info.project.name + "-reader.png",
  });
  await page.getByLabel("Zoom in").click();
  await expect(page.getByRole("dialog")).toContainText("150%");
  await page.getByText("Next page").click();
  await expect(page.getByAltText("Certificate page 2")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByText("Download evidence").click();
  expect((await download).suggestedFilename()).toBe("certificate.pdf");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Pause motion" }).click();
  await expect(
    page.getByRole("button", { name: "Resume motion" })
  ).toHaveAttribute("aria-pressed", "true");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1
    )
  ).toBe(true);
  await page.screenshot({
    path: `test-results/${info.project.name}-museum-entered.png`,
    fullPage: true,
  });
});
test("reduced-motion gallery works without WebGL", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/gallery-preview");
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Learning beyond the classroom" })
  ).toBeVisible();
});
