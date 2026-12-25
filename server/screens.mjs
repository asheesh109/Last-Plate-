import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
const secrets = JSON.parse(await readFile(".env.plate", "utf8"));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    baseURL: "http://127.0.0.1:5173",
  });
  page.setDefaultTimeout(13000);
  page.on("pageerror", (e) => console.log(e.message.slice(0, 120)));
  async function snap(name, fullPage = false) {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(450);
    console.log(
      name,
      await page.evaluate(() => [
        innerWidth,
        document.documentElement.scrollWidth,
      ]),
    );
    await page.screenshot({
      path: name + ".png",
      fullPage,
      animations: "disabled",
    });
  }
  await page.goto("/login");
  await page.getByLabel("Email address").fill("pantry@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill(secrets["pantry@example.test"]);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.locator(".listing").first().waitFor();
  await page.locator(".pin").first().waitFor();
  await page.waitForTimeout(2200);
  console.log(
    "loaded tiles",
    await page.locator(".leaflet-tile-loaded").count(),
  );
  await snap("public/preview/map");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1100);
  const visible = await page.locator(".map").evaluate((map) => {
    const bounds = map.getBoundingClientRect();
    return Array.from(map.querySelectorAll(".pin")).every((pin) => {
      const box = pin.getBoundingClientRect();
      return (
        box.left >= bounds.left &&
        box.right <= bounds.right &&
        box.top >= bounds.top &&
        box.bottom <= bounds.bottom
      );
    });
  });
  if (!visible) throw Error("A mobile marker is outside the map");
  await snap("docs/mobile", true);
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.getByText("Reservations", { exact: true }).click();
  await page.locator(".booking").first().waitFor();
  await snap("public/preview/reservations");
  await page
    .locator(".booking")
    .filter({ hasText: "Lentil dal" })
    .first()
    .getByRole("link")
    .click();
  await page.locator(".event").first().waitFor();
  await snap("public/preview/timeline", true);
  await page.getByText("Impact", { exact: true }).click();
  await page.locator(".stats").waitFor();
  await snap("public/preview/impact");
  await page.getByText("Log out").click();
  await page.getByRole("button", { name: "Log in" }).waitFor();
  await snap("docs/login");
  for (const width of [1440, 1280, 768, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
    await page.goto("/");
    await page.locator(".hero img").waitFor();
    await page.evaluate(async () =>
      Promise.all(
        [...document.images].map((i) => {
          i.loading = "eager";
          return i.decode();
        }),
      ),
    );
    await snap("docs/landing-" + width, true);
  }
} finally {
  await browser.close();
}
