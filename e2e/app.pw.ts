import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page: p }) => {
  p.on("pageerror", (e) => {
    throw e;
  });
  p.on("console", (m) => {
    if (m.type() === "error") throw Error(m.text());
  });
  p.on("dialog", (d) => d.accept());
  await p.goto("/");
  await expect(p.locator(".sky")).toBeVisible();
});
test("workspace, project, task, comment, persistence, search, reset", async ({
  page: p,
}) => {
  const click = (name: string) =>
      p.getByRole("button", { name, exact: true }).first().click(),
    dlg = p.locator("dialog");
  await p.locator(".workspace").click();
  await dlg.getByLabel("New Workspace").fill("Test Studio");
  await click("Save");
  await expect(p.locator(".workspace")).toContainText("Test Studio");
  await click("New Project");
  await dlg.getByLabel("Name").fill("QA Release");
  await click("Save");
  await expect(dlg).not.toBeVisible();
  await click("New Task");
  await dlg.getByLabel("Name").fill("Preflight");
  await dlg.getByPlaceholder(/New comment/).fill("@Alex Morgan Ready");
  await click("Save");
  await expect(p.locator(".cardtitle")).toHaveText("Preflight");
  await p.reload();
  await expect(p.locator(".sky")).toBeVisible();
  await p.keyboard.press("Control+k");
  await dlg.locator("input").fill("Preflight");
  await dlg.locator("input").press("Enter");
  await expect(dlg).toContainText("Ready");
  await dlg.getByLabel("Name").fill("Final check");
  await click("Save");
  await click("My Tasks");
  await expect(p.locator(".taskrow")).toContainText("Final check");
  await p.locator(".tools input").fill("Not here");
  await expect(p.locator(".taskrow")).toHaveCount(0);
  await click("Demo mode");
  await click("Reset demo");
  await expect(p.locator(".workspace")).toContainText("Nova Studio");
});
test("kanban pointer drag and reload", async ({ page: p }) => {
  const open = () => p.locator("aside").getByText("Website Redesign").click();
  await open();
  const cols = p.locator(".column"),
    card = cols.nth(2).locator(".card").first();
  const name = await card.locator(".cardtitle").innerText();
  await card
    .locator(".handle")
    .dragTo(cols.nth(1).locator("header"), { steps: 15 });
  await expect(cols.nth(1)).toContainText(name);
  await p.reload();
  await open();
  await expect(cols.nth(1)).toContainText(name);
  await p.locator(".tools select").last().selectOption("2");
  await expect(p.locator(".card .badge").first()).toHaveText("High");
});
test("responsive, keyboard, analytics, calendar, theme", async ({
  page: p,
}) => {
  for (const width of [360, 390, 768, 1024, 1280, 1440, 1920]) {
    await p.setViewportSize({ width, height: 880 });
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      width,
    );
  }
  await p.keyboard.press("c");
  await expect(p.locator("dialog")).toBeVisible();
  await p.keyboard.press("Escape");
  await p.getByTitle("Analytics", { exact: true }).click();
  await expect(p.locator(".donut")).toHaveCount(2);
  await p.getByTitle("Calendar", { exact: true }).click();
  await expect(p.locator(".calendar>div")).toHaveCount(42);
  await p.getByText("Week", { exact: true }).click();
  await expect(p.locator(".calendar>div")).toHaveCount(7);
  await p.getByTitle("Settings").click();
  await p.getByRole("combobox", { name: "Theme" }).selectOption("1");
  await expect(p.locator("html")).toHaveAttribute("data-theme", "Light");
});
test("landing and account boundary", async ({ page: p }) => {
  await p.goto("/home");
  await p.getByText("List", { exact: true }).click();
  await expect(p.locator(".taskrow").first()).toBeVisible();
  await p.goto("/app");
  await expect(p.locator(".sky")).toBeVisible();
  await p.goto("/auth?new");
  await expect(p.locator(".sky")).toBeVisible();
  await expect(p.locator("input[type=password]")).toHaveCount(0);
});
test("touch navigation and completion", async ({ browser }) => {
  const p = await browser.newPage({
    hasTouch: true,
    viewport: { width: 360, height: 800 },
    reducedMotion: "reduce",
  });
  await p.goto("/");
  await p.getByTitle("Menu").tap();
  await p.getByTitle("My Tasks").tap();
  const t = p.locator(".tick").first();
  await t.tap();
  await expect(t).toHaveClass(/done/);
  await p.close();
});
test("archive, restore, calendar creation, task deletion and CSV", async ({
  page: p,
}) => {
  await p.getByTitle("Calendar", { exact: true }).click();
  await p.locator(".calendar>div").nth(15).locator("button").first().click();
  const dlg = p.locator("dialog");
  await dlg.getByLabel("Name").fill("Date test");
  await dlg.getByText("Save", { exact: true }).click();
  await p.getByText("Date test", { exact: true }).click();
  await dlg.getByText("Delete", { exact: true }).click();
  await expect(p.getByText("Date test", { exact: true })).toHaveCount(0);
  await p.locator("aside").getByText("Website Redesign").click();
  const file = p.waitForEvent("download");
  await p.getByText("CSV", { exact: true }).click();
  expect((await file).suggestedFilename()).toBe("orbit.csv");
  await p.getByText("Manage", { exact: true }).click();
  await dlg.getByText("Archive", { exact: true }).click();
  await expect(p.locator("aside")).not.toContainText("Website Redesign");
  await p
    .locator(".tools")
    .getByText(/Website Redesign/)
    .click();
  await dlg.getByText("Restore", { exact: true }).click();
  await expect(p.locator("aside")).toContainText("Website Redesign");
});
test("rollback when browser storage fails", async ({ page: p }) => {
  await p.evaluate(() => {
    Storage.prototype.setItem = function () {
      throw new Error("Storage full");
    };
  });
  await p.locator(".tick").first().click();
  await expect(p.getByRole("status")).toContainText("Storage full");
  await expect(p.locator(".taskrow").first()).toContainText(
    "Design new landing page",
  );
});
