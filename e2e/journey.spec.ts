import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { local } from "../client/src/api";
const keys = JSON.parse(readFileSync(".env.plate", "utf8"));
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function login(p: Page, handle: string) {
  await p.goto("/login");
  const email = handle + "@example.test";
  await p.getByLabel("Email address").fill(email);
  await p.getByLabel("Password", { exact: true }).fill(keys[email]);
  await button(p, "Log in").click();
  await expect(p).toHaveURL(/dashboard/);
}
async function confirm(p: Page, name: string) {
  await button(p, name).click();
  await button(p, "Confirm").click();
  await expect(p.getByRole("dialog")).toHaveCount(0);
}
test("public navigation, role selection, onboarding and administrator approval", async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await button(page, "Menu").click();
  await page.locator("nav").getByText("How it works").click();
  await expect(page).toHaveURL(/#how/);
  await page.getByText("Find Available Food").first().click();
  await expect(page.getByLabel("Rescue Organization")).toBeChecked();
  const name = "Demo relief " + randomUUID().slice(0, 8);
  await page.getByLabel("Email address").fill(randomUUID() + "@example.test");
  await page.getByLabel("Password", { exact: true }).fill(randomUUID());
  await button(page, "Create account").click();
  await expect(page).toHaveURL(/onboarding/);
  for (const [k, v] of Object.entries({
    "Organization name": name,
    Locality: "Belapur",
    Latitude: "19.025",
    Longitude: "73.035",
  }))
    await page.getByLabel(k).fill(v);
  await button(page, "Submit for review").click();
  await expect(page.getByText("Review pending")).toBeVisible();
  const admin = await browser.newPage();
  await login(admin, "review");
  await admin.getByRole("link", { name: "Organizations", exact: true }).click();
  await admin
    .locator("article")
    .filter({ hasText: name })
    .getByRole("button")
    .click();
  await button(admin, "Approve organization").click();
  await expect(page.getByText("Nearby donations")).toBeVisible({
    timeout: 25000,
  });
  await expect(page.locator(".listing").first()).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.goto("/register");
  await expect(page).toHaveURL(/dashboard/);
  await page.goto("/login");
  await expect(page).toHaveURL(/dashboard/);
  await button(page, "Log out").click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(button(page, "Log in")).toBeVisible();
  await page.goto("/");
  await page.getByText("Donate Surplus Food").first().click();
  await expect(page.getByLabel("Food Donor")).toBeChecked();
  await admin.close();
});
test("Belapur wedding, concurrent teams, checklist, handover, pickup, distribution and dashboard", async ({
  browser,
  page: donor,
}) => {
  test.setTimeout(140000);
  const a = await browser.newPage(),
    b = await browser.newPage();
  await Promise.all([
    login(donor, "wedding"),
    login(a, "pantry"),
    login(b, "collective"),
  ]);
  async function baseline(p: Page) {
    const res = await p.request.get("/api/v1/analytics");
    return (await res.json()).data.servings;
  }
  const previous = new Map(
    await Promise.all(
      [donor, a, b].map(async (p) => [p, await baseline(p)] as const),
    ),
  );
  const title = "Belapur wedding rice · " + randomUUID().slice(0, 6);
  await donor.getByText("List surplus food").click();
  for (const [label, value] of Object.entries({
    "Donation title": title,
    "Food description": "Fictional rice and vegetables",
    "Estimated servings": "100",
    "Prepared at": local(new Date(Date.now() - 3600000).toISOString()),
    "Pickup deadline": local(new Date(Date.now() + 7200000).toISOString()),
    "Handling history": "Packed by kitchen staff",
    "Storage conditions": "In kitchen holding area",
    "Packaging condition": "Covered trays",
    "Known allergens or unknown": "Unknown",
    "Pickup instructions": "Demo loading bay",
  }))
    await donor.getByLabel(label, { exact: true }).fill(value);
  await button(donor, "Publish donation").click();
  await expect(donor.getByRole("heading", { name: title })).toBeVisible();
  for (const p of [a, b]) {
    await p.getByLabel("Search donations").fill(title);
    await p.getByText(title).click();
    await button(p, "Reserve donation").click();
  }
  const responses = await Promise.all([
    a.waitForResponse((r) => r.url().endsWith("/reserve")),
    b.waitForResponse((r) => r.url().endsWith("/reserve")),
    button(a, "Confirm").click(),
    button(b, "Confirm").click(),
  ] as const);
  expect([responses[0].status(), responses[1].status()].sort()).toEqual([
    200, 409,
  ]);
  const winner = responses[0].ok() ? a : b;
  await expect(donor.locator(".status")).toHaveText("reserved", {
    timeout: 22000,
  });
  await button(winner, "Review collection").click();
  for (const c of await winner.getByRole("checkbox").all()) await c.check();
  await button(winner, "Confirm").click();
  await expect(button(donor, "Confirm handover")).toBeVisible({
    timeout: 22000,
  });
  await confirm(donor, "Confirm handover");
  await expect(button(winner, "Confirm pickup")).toBeVisible({
    timeout: 22000,
  });
  await confirm(winner, "Confirm pickup");
  await confirm(winner, "Confirm distribution");
  for (const p of [winner, donor]) {
    await expect(
      p.getByText("Distribution confirmed", { exact: true }),
    ).toBeVisible({ timeout: 22000 });
    await expect(p.locator(".event")).toHaveCount(6);
    await p.getByText("Impact", { exact: true }).click();
    await expect(p.getByText("Estimated servings")).toBeVisible();
    await expect(p.locator(".stats dd").nth(1)).toHaveText(
      String(previous.get(p) + 100),
    );
  }
  await a.close();
  await b.close();
});
