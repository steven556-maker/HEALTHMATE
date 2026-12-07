// اختبارات الوحدات: تخزين معزول لكل اختبار، واعتراض للطلبات الخارجية،
// وتغطية للحالات اللي المستخدم بيشوفها فعلًا (نجاح، مهلة، رد مكسور، تغطية ناقصة).
import { expect, test } from "@playwright/test";
import { mockInteractions, openApp, openTab, twoMedications } from "./helpers.ts";

test("shell: one h1, six tab panels, tab switching without overflow", async ({ page }) => {
  await openApp(page);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator('section[role="tabpanel"]')).toHaveCount(6);
  for (const label of [/التقدم|Progress/, /الأكل|Food/, /الدواء|Meds/, /الصحة|Health/, /المساعد|Assistant/]) {
    await openTab(page, label);
    const box = await page.evaluate(() => ({ w: document.documentElement.clientWidth, s: document.documentElement.scrollWidth }));
    expect(box.s, `horizontal overflow on ${label}`).toBeLessThanOrEqual(box.w + 1);
  }
});

test("medication interactions: coverage state comes before any conclusion", async ({ page }) => {
  await openApp(page, { seed: { "hm.medications": twoMedications, "hm.med.check-consent": "1" }, mock: (p) => mockInteractions(p, "success") });
  await openTab(page, /الدواء|Meds/);
  await page.getByRole("button", { name: /افحص التداخلات|Check interactions/ }).click();
  const panel = page.locator("#med-interactions-panel");
  await expect(panel.locator(".module-coverage")).toBeVisible({ timeout: 20_000 });
  await expect(panel.locator(".module-coverage")).toHaveAttribute("data-state", "online", { timeout: 25_000 });
  await expect(panel.locator(".module-results > *").first()).toHaveClass(/module-coverage/);
});

test("medication interactions: partial coverage is labelled incomplete, not clear", async ({ page }) => {
  await openApp(page, { seed: { "hm.medications": twoMedications, "hm.med.check-consent": "1" }, mock: (p) => mockInteractions(p, "partial") });
  await openTab(page, /الدواء|Meds/);
  await page.getByRole("button", { name: /افحص التداخلات|Check interactions/ }).click();
  const panel = page.locator("#med-interactions-panel");
  await expect(panel.locator(".module-coverage")).toHaveAttribute("data-state", "partial", { timeout: 20_000 });
  await expect(panel.locator(".module-coverage")).toContainText(/ناقصة|incomplete/, { timeout: 25_000 });
});

test("medication interactions: broken and timed-out responses never claim a clean result", async ({ page }) => {
  for (const mode of ["malformed", "timeout"] as const) {
    await openApp(page, { seed: { "hm.medications": twoMedications, "hm.med.check-consent": "1" }, mock: (p) => mockInteractions(p, mode) });
    await openTab(page, /الدواء|Meds/);
    await page.getByRole("button", { name: /افحص التداخلات|Check interactions/ }).click();
    const panel = page.locator("#med-interactions-panel");
    await expect(panel.locator(".module-coverage")).toBeVisible({ timeout: 30_000 });
    await expect(panel.locator(".module-coverage")).not.toHaveAttribute("data-state", "online", { timeout: 30_000 });
  }
});

test("labs: an unknown test needs review and cannot be saved until confirmed", async ({ page }) => {
  await openApp(page);
  await openTab(page, /الصحة|Health/);
  await page.getByRole("button", { name: /التحاليل|Labs/ }).click();
  await page.locator("#health-labs textarea").fill("Hemoglobin 12.1 g/dL 13.0-17.0\nVitamin D 25-OH 18 ng/mL");
  await page.getByRole("button", { name: /اقرا التقرير|Read report/ }).click();
  const review = page.locator("#health-labs .labs-review");
  await expect(review).toBeVisible();
  await review.locator("button.btn.primary").click();
  await expect(page.locator("#health-labs .labs-report")).toHaveCount(0);
  await review.locator("input[type=checkbox]").first().check();
  await review.locator("button.btn.primary").click();
  await expect(page.locator("#health-labs .labs-report")).toHaveCount(1);
  await expect(page.locator("#health-labs .labs-confidence")).toHaveCount(1);
  await expect(page.locator("#health-labs .labs-raw")).toHaveCount(2);
});

test("first aid: every opened case shows its own source link and a reachable emergency call", async ({ page }) => {
  await openApp(page);
  await openTab(page, /الصحة|Health/);
  await page.getByRole("button", { name: /الإسعافات|First aid/ }).click();
  await page.getByRole("button", { name: /نزيف|Bleeding/ }).first().click();
  const detail = page.locator(".fa-detail");
  await expect(detail.locator('a[href*="medlineplus.gov"]')).toHaveAttribute("href", /medlineplus\.gov\/ency\/article\/000045/);
  await expect(detail).toContainText(/آخر مراجعة|Last reviewed/);
  const call = page.locator(".fa-call-float");
  await expect(call).toHaveAttribute("href", "tel:123");
  await page.evaluate(() => window.scrollTo(0, 600));
  await expect(call).toBeInViewport();
});

test("habits: two logged days show the seven-day grid instead of only the empty text", async ({ page }) => {
  await openApp(page, { seed: { "hm.habits": (() => {
    const pad = (n: number) => String(n).padStart(2, "0");
    const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const now = new Date();
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    return { [key(yesterday)]: { activityMinutes: 15, waterMl: 1000, updatedAt: yesterday.getTime() }, [key(now)]: { activityMinutes: 25, waterMl: 1500, updatedAt: now.getTime() } };
  })() } });
  await openTab(page, /الصحة|Health/);
  await page.getByRole("button", { name: /العادات|Habits/ }).click();
  const body = page.locator("#health-body");
  await expect(body.locator(".habit-week")).toHaveCount(1);
  await expect(body).toContainText(/2 من 7|2 of 7/);
  await expect(body).toContainText(/التحليل الكامل|Full analysis/);
});

test("food: saved totals carry the estimate caveat next to them", async ({ page }) => {
  const now = Date.now();
  await openApp(page, { seed: { "hm.meals": [
    { at: now - 3_600_000, dishId: "kushari", grams: 300, low: 400, high: 520, ar: "كشري", en: "Kushari" },
  ] } });
  await openTab(page, /الأكل|Food/);
  const totals = page.locator(".food-totals");
  await expect(totals).toContainText("≈");
  await expect(totals.locator(".food-total-note")).toBeVisible();
});

test("assistant: what leaves the device is stated before the consent checkbox", async ({ page }) => {
  await openApp(page);
  await openTab(page, /المساعد|Assistant/);
  await expect(page.locator(".assistant-payload")).toContainText(/رسالة|message/);
  await expect(page.locator("#assistant-consent")).not.toBeChecked();
});
