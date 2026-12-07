// الـ service worker لازم يبقى شغال هنا عشان نختبر إعادة التحميل بدون نت،
// وده بيعارض الإعداد العام اللي بيقفل الـ SW في باقي الاختبارات.
import { expect, test } from "@playwright/test";
import { openApp } from "./helpers.ts";

test.use({ serviceWorkers: "allow" });

test("offline reload still renders the shell", async ({ page, context }) => {
  await openApp(page);
  await expect.poll(() => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return Boolean(registration?.active);
  }), { timeout: 20_000 }).toBe(true);
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("navigation").getByRole("tab")).toHaveCount(6);
  await expect(page.locator("h1")).toHaveCount(1);
});

test("local check-in survives reload and offline/online transition with the service worker active", async ({ page, context }) => {
  await openApp(page);
  // الـ SW لازم يبقى مثبّت ومخزّن الشل والتابات قبل ما نشيل الشبكة
  await expect.poll(() => page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.active)), { timeout: 20_000 }).toBe(true);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await context.setOffline(true);
  await page.getByRole("navigation").getByRole("tab").nth(1).click();
  // حقل النوم ممكن يكون جوه قسم مقفول أو ظاهر على طول، حسب نسخة الواجهة
  if (!(await page.locator("#in-sleep").isVisible().catch(() => false))) {
    const disclosure = page.locator("details.disclosure").filter({ has: page.locator("#in-sleep") });
    if (await disclosure.count()) await disclosure.first().locator("summary").click();
  }
  await page.locator("#in-sleep").fill("7");
  await page.locator("#in-sleep-quality [data-v='4']").click();
  await page.locator("#in-stress [data-v='2']").click();
  await page.locator("#in-mood [data-v='4']").click();
  await page.locator("#btn-save-checkin").click();
  const savedOffline = await page.evaluate(() => localStorage.getItem("hm.checkins"));
  expect(savedOffline, "check-in should be stored locally while offline").toContain('"sleepHours":7');

  await context.setOffline(false);
  await page.reload({ waitUntil: "domcontentloaded" });
  const persisted = await page.evaluate(() => localStorage.getItem("hm.checkins"));
  expect(persisted).toBe(savedOffline);
  const cloudState = await page.evaluate(() => ({ owner: localStorage.getItem("hm.cloud.owner"), consent: localStorage.getItem("hm.cloud.consent") }));
  expect(cloudState, "test must not authenticate or write to a real cloud account").toEqual({ owner: null, consent: null });
});
