import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
for (const width of [1440, 1280, 768, 390]) {
  test("public layout and controls at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.locator("h1")).toContainText("Good food");
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.getByRole("button", { name: "Next photo" }).click();
    await expect(page.locator(".hero img")).toHaveAttribute(
      "src",
      "/photos/6591151.jpg",
    );
    await page.getByRole("button", { name: "Timeline" }).click();
    await expect(page.locator(".showcase img")).toHaveAttribute(
      "src",
      "/preview/timeline.png",
    );
    await page.locator("summary").first().focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("details").first()).toHaveAttribute("open", "");
  });
}
for (const path of ["/", "/login", "/register?role=ngo"]) {
  test("WCAG automated checks " + path, async ({ page }) => {
    await page.goto(path);
    await page.locator("h1").waitFor();
    await page.evaluate(() => document.fonts.ready);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  });
}
