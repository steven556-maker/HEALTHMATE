// أدوات مشتركة لكل اختبارات المتصفح: كل اختبار بيبدأ من تخزين فاضي،
// والطلبات الخارجية بتتاعترض عشان النتيجة تبقى معروفة ومتكررة.
import { expect, type Page } from "@playwright/test";

export type Locale = "ar" | "en";

const SETTINGS = {
  accepted: true, level: "normal", fontSize: "normal", muted: true,
  facing: "user", theme: "dark", weeklyGoal: 3, poseModel: "standard",
};

/** يفتح التطبيق بتخزين معزول: كل اختبار بيبدأ من الصفر، ومفيش بيانات من اختبار تاني */
export async function openApp(page: Page, options: { locale?: Locale; seed?: Record<string, unknown>; mock?: (page: Page) => Promise<void> } = {}): Promise<void> {
  const locale = options.locale ?? "ar";
  const seed = options.seed ?? {};
  await page.addInitScript(({ locale, settings, seed }) => {
    // المسح مرة واحدة لكل تبويب: إعادة تحميل الصفحة لازم تلاقي اللي اتحفظ قبلها
    if (sessionStorage.getItem("hm.test.seeded") === "1") return;
    sessionStorage.setItem("hm.test.seeded", "1");
    localStorage.clear();
    localStorage.setItem("hm.language", locale);
    localStorage.setItem("hm.settings", JSON.stringify(settings));
    for (const [key, value] of Object.entries(seed)) localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
  }, { locale, settings: SETTINGS, seed });
  // الاعتراض بيتسجّل قبل أي تحميل، عشان أول طلب خارجي يلاقي الرد الجاهز
  if (options.mock) await options.mock(page);
  await page.goto("./", { waitUntil: "domcontentloaded" });
  // نافذة الترحيب بتظهر بعد التحميل، فلازم نتأكد إنها اتقفلت قبل أي كليك تاني
  const accept = page.locator("#btn-accept");
  await accept.waitFor({ state: "visible", timeout: 5_000 }).catch(() => { /* مسجّل قبل كده */ });
  if (await accept.isVisible().catch(() => false)) await accept.click();
  await expect(page.locator("#welcome")).toBeHidden();
  await expect(page.getByRole("navigation").getByRole("tab")).toHaveCount(6);
}

/** يفتح تبويب بالاسم العربي أو الإنجليزي */
export async function openTab(page: Page, label: RegExp): Promise<void> {
  await page.getByRole("navigation").getByRole("tab", { name: label }).click();
  await expect(page.getByRole("tabpanel", { name: label })).toBeVisible();
}

/** أدوية جاهزة في التخزين، عشان اختبار التداخلات ما يحتاجش يملأ فورم */
export const twoMedications = [
  { id: "m1", name: "paracetamol", dose: "قرص", times: "09:00", createdAt: 1, updatedAt: 1, initialStock: 20, adjustments: [], log: {}, logAt: {} },
  { id: "m2", name: "omeprazole", dose: "قرص", times: "09:00", createdAt: 1, updatedAt: 1, initialStock: 20, adjustments: [], log: {}, logAt: {} },
];

export type MockMode = "success" | "timeout" | "malformed" | "partial";

/** اعتراض RxNorm + openFDA بالحالات الأربعة اللي محتاجين نغطيها */
export async function mockInteractions(page: Page, mode: MockMode): Promise<void> {
  const names: Record<string, string> = { "161": "paracetamol", "7646": "omeprazole" };
  await page.route("**/REST/rxcui.json**", (route) => {
    const name = decodeURIComponent(route.request().url().split("name=")[1]?.split("&")[0] ?? "").toLowerCase();
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ idGroup: { rxnormId: [name.includes("omeprazole") ? "7646" : "161"] } }) });
  });
  await page.route("**/REST/rxcui/*/properties.json**", (route) => {
    const id = route.request().url().split("/rxcui/")[1].split("/")[0];
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ properties: { name: names[id] } }) });
  });
  await page.route("**/REST/rxcui/*/related.json**", (route) => {
    const id = route.request().url().split("/rxcui/")[1].split("/")[0];
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ relatedGroup: { conceptGroup: [{ conceptProperties: [{ name: names[id] }] }] } }) });
  });
  await page.route("**/api.fda.gov/**", (route) => {
    const url = route.request().url();
    const label = url.includes("omeprazole") ? "omeprazole" : "paracetamol";
    if (mode === "timeout") return route.abort("timedout");
    if (mode === "malformed") return route.fulfill({ status: 200, contentType: "application/json", body: "{not json" });
    if (mode === "partial" && label === "omeprazole") return route.fulfill({ status: 500, contentType: "application/json", body: '{"error":"boom"}' });
    // التطبيق بيتجاهل أي نص أقصر من 60 حرف (بيعتبرها فقرة مش موجودة)، فالرد التجريبي لازم يعدّي الطول ده
    const text = `Synthetic interaction text for ${label} used only by the browser test harness, long enough to pass the minimum length check in the app.`;
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ results: [{ drug_interactions: [text] }] }) });
  });
}
