// الشاشة المشتركة لأي حاجة "قريبة مني": طلب الموقع مرة واحدة، حالات واضحة للمستخدم،
// وبديل على الخريطة لو الموقع مرفوض أو الخدمة وقعت. أي تبويب محتاج مكان المستخدم بيركّب من هنا.
import { loadPlaces, locate, mapLink, places } from "../core/geo.ts";
import type { Coords, GeoFailure } from "../core/geo.ts";
import { getLocale } from "./i18n.ts";

const S = {
  // لازم تظهر قبل أول بحث: المستخدم يعرف إن الإحداثيات بتتبعت لمين
  disclosure: ["بنبعت إحداثيات موقعك (أو منطقة البحث) لـ {provider} عشان نجيب النتايج، ومش بنخزّنها.", "We send your coordinates (or the search area) to {provider} to get the results, and we do not store them."],
  locating: ["بحدد موقعك…", "Finding your location…"],
  searching: ["بندور على أقرب {what}…", "Looking for the nearest {what}…"],
  denied: ["انت رفضت الوصول للموقع. مفيش مشكلة: افتح الخريطة واختار بنفسك.", "You blocked location access. No problem: open the map and pick yourself."],
  timeout: ["جهازك اتأخر في تحديد الموقع. جرّب تاني أو افتح الخريطة.", "Your device took too long to find you. Try again or open the map."],
  unavailable: ["مش قادرين نحدد موقعك دلوقتي. جرّب تاني أو افتح الخريطة.", "We could not get your location right now. Try again or open the map."],
  unsupported: ["الجهاز ده مش بيدعم تحديد الموقع. افتح الخريطة واختار بنفسك.", "This device does not support location. Open the map and pick yourself."],
  failed: ["خدمة الخريطة مش بترد دلوقتي. جرّب تاني أو افتح الخريطة.", "The map service is not responding. Try again or open the map."],
  // بيانات الخريطة ناقصة، فممنوع نقول "مفيش مستشفيات"
  none: ["مفيش نتايج في الخريطة في النطاق ده ({km} كم). افتح الخريطة عشان تشوف بنفسك.", "No results on the map within this range ({km} km). Open the map to look yourself."],
  ready: ["مسافات خط مستقيم من سجلات الخريطة، مش مسافة بالطريق ومش تأكيد إن المستشفى بيستقبل طوارئ.", "Straight-line distances from map records, not road distance, and not a confirmation that the hospital has an emergency department."],
  retry: ["جرّب تاني", "Try again"],
  openMap: ["افتح الخريطة", "Open the map"],
} as const;

const en = (): 0 | 1 => (getLocale() === "en" ? 1 : 0);

function tx(key: keyof typeof S, values: Record<string, string | number> = {}): string {
  return S[key][en()].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ""));
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export interface NearbySetup<T> {
  /** اسم اللي بندور عليه في الرسائل، زي "مستشفيات" */
  what: string;
  /** بحث جوجل مابس البديل لو مفيش نتايج أو الموقع مرفوض */
  mapQuery: string;
  /** النتايج بتتجاب بالإحداثيات اللي المستخدم سمح بيها */
  search: (from: Coords) => Promise<T[]>;
  render: (items: T[], list: HTMLElement) => void;
  radiusKm?: number;
}

export interface NearbyPanel {
  element: HTMLElement;
  refresh: () => void;
}

/**
 * بيركّب بلوك "قريب مني": بيقول للمستخدم إن الإحداثيات بتتبعت لمين، بيطلب الموقع،
 * بيعرض حالة واضحة في كل خطوة، بيرسم النتائج المرتبة بالمسافة، وبيحط نسبة المصدر.
 */
export function nearbyPanel<T>(setup: NearbySetup<T>): NearbyPanel {
  const root = el("div");
  const disclosure = el("p", "hint", tx("disclosure", { provider: places.name }));
  const status = el("p", "hint", tx("locating"));
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const actions = el("div", "fa-actions");
  const list = el("div", "fa-hospital-list");
  list.setAttribute("aria-busy", "true");

  // نسبة المصدر مطلوبة مع بيانات OpenStreetMap
  const credit = el("p", "hint");
  const creditLink = el("a", "", places.attributionText);
  creditLink.href = places.attributionHref;
  creditLink.target = "_blank";
  creditLink.rel = "noopener";
  creditLink.dir = "ltr";
  credit.append(creditLink);

  root.append(disclosure, status, actions, list, credit);

  // المزوّد ممكن يتغيّر من ملف الإعداد، فبنحدّث الإفصاح والنسبة بعد ما يوصل
  void loadPlaces().then((provider) => {
    disclosure.textContent = tx("disclosure", { provider: provider.name });
    creditLink.textContent = provider.attributionText;
    creditLink.href = provider.attributionHref;
  });

  // رقم لكل محاولة: لو المستخدم داس "جرّب تاني" قبل ما الأولى تخلص، النتيجة القديمة بتتطنش
  let attempt = 0;

  const problem = (kind: GeoFailure | "service" | "empty", coords: Coords | null): void => {
    list.setAttribute("aria-busy", "false");
    if (kind === "empty") status.textContent = tx("none", { km: setup.radiusKm ?? 30 });
    else if (kind === "service") status.textContent = tx("failed");
    else status.textContent = tx(kind);

    const map = el("a", "btn", tx("openMap"));
    map.href = mapLink(coords, setup.mapQuery);
    map.target = "_blank";
    map.rel = "noopener";
    actions.append(map);
    if (kind !== "unsupported") {
      const retry = el("button", "btn ghost", tx("retry"));
      retry.type = "button";
      retry.onclick = () => void run(true);
      actions.append(retry);
    }
  };

  const run = async (fresh: boolean): Promise<void> => {
    const current = ++attempt;
    actions.replaceChildren();
    list.replaceChildren();
    list.setAttribute("aria-busy", "true");
    status.textContent = tx("locating");

    const fix = await locate({ fresh });
    if (current !== attempt) return;
    if (!fix.ok) {
      problem(fix.reason, null);
      return;
    }

    status.textContent = tx("searching", { what: setup.what });
    try {
      const items = await setup.search(fix.coords);
      if (current !== attempt) return;
      list.setAttribute("aria-busy", "false");
      if (!items.length) {
        problem("empty", fix.coords);
        return;
      }
      status.textContent = tx("ready");
      setup.render(items, list);
    } catch {
      if (current !== attempt) return;
      problem("service", fix.coords);
    }
  };

  void run(false);
  return { element: root, refresh: () => void run(false) };
}
