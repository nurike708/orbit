import { test, expect } from "@playwright/test";
test("private contexts keep edits separate and reset restores the sample", async ({
  browser,
  baseURL,
}) => {
  const first = await browser.newContext({ baseURL }),
    second = await browser.newContext({ baseURL });
  try {
    const a = await first.newPage(),
      b = await second.newPage();
    await Promise.all([a.goto("/"), b.goto("/")]);
    for (const p of [a, b])
      await expect(p.locator(".taskrow").first()).toContainText(
        "Design new landing page",
      );
    await a.locator(".tick").first().click();
    await expect(a.locator(".taskrow").first()).not.toContainText(
      "Design new landing page",
    );
    await a.reload();
    await expect(a.locator(".taskrow").first()).toContainText(
      "Review onboarding flow",
    );
    await b.reload();
    await expect(b.locator(".taskrow").first()).toContainText(
      "Design new landing page",
    );
    await a.locator(".demo").click();
    a.once("dialog", (d) => d.accept());
    await a.getByText("Reset demo", { exact: true }).click();
    await expect(a.locator(".taskrow").first()).toContainText(
      "Design new landing page",
    );
  } finally {
    await first.close();
    await second.close();
  }
});
test("links, social image, favicon and not found", async ({
  page,
  request,
}) => {
  await page.goto("/home");
  await page.waitForSelector(".preview");
  for (const href of await page
    .locator("a")
    .evaluateAll((links) => links.map((l) => l.getAttribute("href")!))) {
    if (href.startsWith("#")) await expect(page.locator(href)).toHaveCount(1);
    else expect((await request.get(href)).ok()).toBeTruthy();
  }
  const image = await page
    .locator('meta[property="og:image"]')
    .getAttribute("content");
  expect(
    (await request.get(new URL(image!).pathname)).headers()["content-type"],
  ).toContain("image/jpeg");
  expect(
    (
      await request.get(
        (await page.locator("link[rel=icon]").first().getAttribute("href"))!,
      )
    ).ok(),
  ).toBeTruthy();
  await page.getByRole("link", { name: "Open Demo" }).first().click();
  await expect(page.locator(".sky")).toBeVisible();
  expect((await page.goto("/no-such-orbit-page"))?.status()).toBe(404);
  await page.getByText("Open Demo").click();
  await expect(page.locator(".sky")).toBeVisible();
});
test("navigation, people, notifications, timeline and profile", async ({
  page: p,
}) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto("/");
  await p.getByTitle("Team", { exact: true }).click();
  await p.locator(".member").first().waitFor();
  await p.locator(".form input").first().fill("Demo Tester");
  await p.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(p.locator(".member")).toHaveCount(9);
  await p.locator(".bell").click();
  await p.getByRole("button", { name: "Mark all read" }).click();
  await expect(p.locator(".bell i")).toHaveCount(0);
  await p.locator("aside").getByText("Website Redesign").click();
  await p.getByText("Timeline", { exact: true }).click();
  await p.locator(".bar").first().click();
  await expect(p.locator("dialog input[type=date]")).toHaveCount(2);
  await p.keyboard.press("Escape");
  await p.locator(".profile").click();
  await p.locator("dialog input").fill("Taylor Smith");
  await p.getByRole("button", { name: "Save", exact: true }).click();
  await expect(p.locator(".profile")).toContainText("Taylor Smith");
  expect(errors).toEqual([]);
});
