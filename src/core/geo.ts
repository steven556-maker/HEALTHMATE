// الموقع في مكان واحد: طلب واحد للجهاز، حفظ قصير للإحداثيات، وحسابات مسافات مشتركة.
// أي حاجة في التطبيق محتاجة مكان المستخدم بتعدي من هنا، عشان السلوك ما يختلفش من شاشة لشاشة.

export interface Coords {
  lat: number;
  lon: number;
}

export type GeoFailure = "unsupported" | "denied" | "timeout" | "unavailable";

export type LocateResult =
  | { ok: true; coords: Coords; accuracy: number }
  | { ok: false; reason: GeoFailure };

export interface LocateOptions {
  /** تجاهل الإحداثيات المحفوظة واطلب قراءة جديدة من الجهاز */
  fresh?: boolean;
  timeoutMs?: number;
}

// دقيقة واحدة: كفاية إن المستخدم يتنقل بين الشاشات من غير طلبات ورا بعض، وقصيرة عشان
// ما نستخدمش موقع قديم بعد ما يكون اتحرك.
const CACHE_MS = 60_000;

let cached: { coords: Coords; accuracy: number; at: number } | null = null;
let pending: Promise<LocateResult> | null = null;

/** آخر إحداثيات معروفة لو لسه جديدة، وإلا null */
export function lastCoords(): Coords | null {
  if (!cached) return null;
  return Date.now() - cached.at < CACHE_MS ? { ...cached.coords } : null;
}

/** تسجيل إحداثيات جايه من مكان تاني (مثلاً المستخدم كتب عنوانه) */
export function rememberCoords(coords: Coords, accuracy = 0): void {
  cached = { coords: { ...coords }, accuracy, at: Date.now() };
}

export function forgetCoords(): void {
  cached = null;
}

/**
 * طلب موقع المستخدم. طلب واحد بس في نفس اللحظة: لو أكتر من شاشة طلبت في نفس الوقت
 * بيرجعوا كلهم نفس النتيجة. ولو في إحداثيات حديثة بنستخدمها على طول.
 */
export function locate(options: LocateOptions = {}): Promise<LocateResult> {
  if (!options.fresh) {
    const known = lastCoords();
    if (known) return Promise.resolve({ ok: true, coords: known, accuracy: cached?.accuracy ?? 0 });
  }
  if (pending) return pending;
  const request = askDevice(options.timeoutMs ?? 10_000).then((result) => {
    pending = null;
    if (result.ok) rememberCoords(result.coords, result.accuracy);
    return result;
  });
  pending = request;
  return request;
}

function askDevice(timeoutMs: number): Promise<LocateResult> {
  const geo = typeof navigator === "undefined" ? undefined : navigator.geolocation;
  if (!geo || typeof geo.getCurrentPosition !== "function") {
    return Promise.resolve({ ok: false, reason: "unsupported" as const });
  }
  return new Promise<LocateResult>((resolve) => {
    try {
      geo.getCurrentPosition(
        (position) =>
          resolve({
            ok: true,
            coords: { lat: position.coords.latitude, lon: position.coords.longitude },
            accuracy: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : 0,
          }),
        (error) => resolve({ ok: false, reason: failureOf(error) }),
        // دقة عادية كفاية لحساب مسافة مستشفى، وبتوفر وقت وبطارية عن الـ GPS الدقيق
        { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 60_000 },
      );
    } catch {
      resolve({ ok: false, reason: "unavailable" as const });
    }
  });
}

function failureOf(error: GeolocationPositionError | undefined): GeoFailure {
  const code = error?.code;
  if (code === 1) return "denied"; // PERMISSION_DENIED
  if (code === 3) return "timeout"; // TIMEOUT
  return "unavailable"; // POSITION_UNAVAILABLE أو أي حاجة تانية
}

/** المسافة بين نقطتين بالكيلومتر (haversine) */
export function distanceKm(a: Coords, b: Coords): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** بتحسب المسافة لكل عنصر وترتب من الأقرب للأبعد */
export function withDistance<T extends Coords>(items: readonly T[], from: Coords): (T & { distanceKm: number })[] {
  return items
    .map((item) => ({ ...item, distanceKm: distanceKm(from, item) }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

/** بتشيل أي حاجة بره النص قطر */
export function withinKm<T extends { distanceKm: number }>(items: readonly T[], km: number): T[] {
  return items.filter((item) => item.distanceKm <= km);
}

/**
 * لينك خريطة بديل لما مفيش إحداثيات أو لما الخدمة تفشل.
 * مع إحداثيات بيفتح حوالين المستخدم، ومن غيرها بيفتح بحث عادي.
 */
export function mapLink(coords: Coords | null, query = "hospital"): string {
  const term = encodeURIComponent(query);
  if (!coords) return `https://www.google.com/maps/search/${term}`;
  return `https://www.google.com/maps/search/${term}/@${coords.lat},${coords.lon},14z`;
}

// ---- مزوّد البحث عن الأماكن ----
// إعداد واحد للتطبيق كله: تغيير PLACES_PROVIDER بيبدّل الخدمة من غير ما نلمس أي شاشة.
// سياسة Nominatim العامة: طلب واحد لكل عملية يستخدمها المستخدم، مفيش إكمال تلقائي،
// النتايج بتتكاش، ولازم نعرض نسبة المصدر (attribution) مع لينك.

export interface PlacesProvider {
  id: string;
  /** اسم الخدمة اللي بيتقال للمستخدم في سطر الإفصاح */
  name: string;
  searchUrl: string;
  attributionText: string;
  attributionHref: string;
}

const PROVIDERS = {
  nominatim: {
    id: "nominatim",
    name: "OpenStreetMap",
    searchUrl: "https://nominatim.openstreetmap.org/search",
    attributionText: "© OpenStreetMap contributors",
    attributionHref: "https://www.openstreetmap.org/copyright",
  },
} satisfies Record<string, PlacesProvider>;

/** المزوّد الافتراضي المبني في الكود، وبيستخدم لو ملف الإعداد مش موجود */
export const PLACES_PROVIDER: keyof typeof PROVIDERS = "nominatim";
export const places: PlacesProvider = PROVIDERS[PLACES_PROVIDER];

const CONFIG_TIMEOUT = 4_000;

function configUrl(): string {
  // vite بيبدّل السطر ده وقت البناء بمسار الأساس (github pages: /HEALTHMATE/)
  try {
    return `${import.meta.env.BASE_URL}places-provider.json`;
  } catch {
    return "/places-provider.json";
  }
}

function isProvider(value: unknown): value is PlacesProvider {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string"
    && typeof item.name === "string"
    && typeof item.searchUrl === "string"
    && /^https?:\/\//.test(item.searchUrl)
    && typeof item.attributionText === "string"
    && typeof item.attributionHref === "string";
}

let configPromise: Promise<PlacesProvider> | null = null;

/**
 * بيقرا مزوّد البحث من web/places-provider.json مرة واحدة في الجلسة.
 * الملف بيتبعت مع الموقع، فتغييره بيغيّر الخدمة من غير أي بناء أو تحديث للتطبيق.
 * لو الملف ناقص أو مش صالح، بيرجع للمزوّد الافتراضي المبني في الكود.
 */
export function loadPlaces(): Promise<PlacesProvider> {
  if (!configPromise) {
    configPromise = (async () => {
      try {
        const response = await fetch(configUrl(), { signal: AbortSignal.timeout(CONFIG_TIMEOUT), headers: { accept: "application/json" } });
        if (!response.ok) return places;
        const data: unknown = await response.json();
        return isProvider(data) ? data : places;
      } catch {
        return places;
      }
    })();
  }
  return configPromise;
}
