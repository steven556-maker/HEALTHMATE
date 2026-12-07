// أدوات الإسعافات الأولية: بحث في المواقف، إحصاء أكتر الحالات اللي بتتفتح، وأقرب مستشفيات.
// المستشفيات بتتجاب من OpenStreetMap عن طريق Nominatim، من غير مفتاح API.
import { EMERGENCY_NUMBERS, FIRST_AID } from "../data/first-aid.ts";
import type { FirstAidCase } from "../data/first-aid.ts";
import { loadPlaces, withDistance, withinKm } from "./geo.ts";
import type { Coords } from "./geo.ts";

const normalize = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** بحث بسيط: الاسم العربي أو الإنجليزي أو كلمة من الكلمات المفتاحية */
export function searchCases(query: string): FirstAidCase[] {
  const target = normalize(query);
  if (!target) return FIRST_AID;
  return FIRST_AID.filter((item) => {
    const haystack = normalize([item.ar, item.en, ...item.keywords].join(" "));
    return haystack.includes(target) || target.split(" ").every((word) => haystack.includes(word));
  });
}

const VIEWS_KEY = "hm.firstaid.views";

export function readViews(): Record<string, number> {
  try {
    const raw = JSON.parse(localStorage.getItem(VIEWS_KEY) ?? "{}") as unknown;
    return raw && typeof raw === "object" ? (raw as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function recordView(id: string): void {
  const views = readViews();
  views[id] = (views[id] ?? 0) + 1;
  try {
    localStorage.setItem(VIEWS_KEY, JSON.stringify(views));
  } catch {
    /* التخزين ممتلئ أو ممنوع: الإحصاء مش أساسي */
  }
}

/** أكتر الحالات اللي المستخدم فتحها — تحليل استخدام حقيقي، مش إحصاء طبي */
export function topCases(limit = 3): { item: FirstAidCase; count: number }[] {
  const views = readViews();
  return Object.entries(views)
    .map(([id, count]) => ({ item: FIRST_AID.find((entry) => entry.id === id), count }))
    .filter((entry): entry is { item: FirstAidCase; count: number } => Boolean(entry.item))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export function emergencyNumbers(code: string): { ar: string; en: string; number: string }[] {
  return EMERGENCY_NUMBERS.filter((entry) => entry.code === code);
}

export interface Hospital extends Coords {
  name: string;
  distanceKm: number;
  address: string;
}

export interface HospitalOptions {
  limit?: number;
  /** أقصى مسافة نقبلها بالكيلومتر؛ أي حاجة أبعد بتتشال بدل ما تتعرض كأنها "قريبة" */
  radiusKm?: number;
}

/** نص قطر البحث عن مستشفيات: 30 كم حوالين المستخدم */
export const HOSPITAL_RADIUS_KM = 30;

// كاش النتايج: نفس المكان في خلال 5 دقايق بيرجع من الذاكرة بدل ما نبعت طلب تاني
const RESULT_CACHE_MS = 5 * 60_000;
const resultCache = new Map<string, { at: number; hospitals: Hospital[] }>();

// Nominatim بيطلب طلب واحد في الثانية على الأكثر، فبنستنى لو حصل طلبين ورا بعض
let lastCallAt = 0;
async function throttle(): Promise<void> {
  const wait = 1_000 - (Date.now() - lastCallAt);
  lastCallAt = Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
}

interface NominatimPlace {
  name?: string;
  display_name?: string;
  lat?: string;
  lon?: string;
  type?: string;
  address?: Record<string, string>;
}

// في OSM أحيانًا شارع متوسّم كمستشفى، واسمه بيبدأ بـ "شارع" أو "طريق"
const STREET_NAME = /^(شارع|طريق|street|road|avenue|st\.?)\s/i;

function placeName(place: NominatimPlace): string {
  const name = (place.name ?? "").trim();
  if (name) return name;
  return (place.display_name ?? "").split(",")[0].trim();
}

function placeAddress(place: NominatimPlace): string {
  const address = place.address ?? {};
  const parts = [
    address.road ?? address.pedestrian ?? address.street,
    address.suburb ?? address.neighbourhood ?? address.city_district,
    address.city ?? address.town ?? address.village ?? address.state,
  ];
  return parts.filter((part): part is string => Boolean(part)).join(" · ");
}

/**
 * طلب واحد في Nominatim جوه مربع حوالين النقطة (bounded).
 * مفيش أي حاجة بتتبعت غير الإحداثيات وكلمة البحث وشكل الرد المطلوب.
 */
async function searchHospitals(from: Coords, span: number): Promise<Hospital[]> {
  const { lat, lon } = from;
  const provider = await loadPlaces();
  const url =
    `${provider.searchUrl}?format=jsonv2&addressdetails=1&limit=40&q=hospital` +
    `&viewbox=${lon - span},${lat + span},${lon + span},${lat - span}&bounded=1`;
  await throttle();
  const response = await fetch(url, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`places ${response.status}`);
  const data = (await response.json()) as NominatimPlace[];
  const found: Hospital[] = [];
  for (const place of data) {
    // q=hospital بيجيب كمان شوارع اسمها "مستشفى"، فبنقبل المستشفيات بس
    if (place.type !== "hospital") continue;
    const placeLat = Number(place.lat);
    const placeLon = Number(place.lon);
    if (!Number.isFinite(placeLat) || !Number.isFinite(placeLon)) continue;
    const name = placeName(place);
    if (!name || STREET_NAME.test(name)) continue;
    found.push({ name, lat: placeLat, lon: placeLon, distanceKm: 0, address: placeAddress(place) });
  }
  return found;
}

/**
 * أقرب المستشفيات حوالين نقطة معينة (OpenStreetMap/Nominatim).
 * طلب واحد بس لكل عملية، مربع البحث بيتحدد من النص قطر، والترتيب بالمسافة الحقيقية
 * (خط مستقيم)، وأي حاجة بره النص قطر بتتشال. photon كان بيرجّع نتايج على بعد آلاف
 * الكيلومترات ومش بيلاقي القريب في المدن الصغيرة، فسبناه.
 */
export async function nearestHospitals(from: Coords, options: HospitalOptions = {}): Promise<Hospital[]> {
  const { limit = 6, radiusKm = HOSPITAL_RADIUS_KM } = options;
  const cacheKey = `${from.lat.toFixed(2)},${from.lon.toFixed(2)}|${radiusKm}|${limit}`;
  const cached = resultCache.get(cacheKey);
  if (cached && Date.now() - cached.at < RESULT_CACHE_MS) return cached.hospitals;

  const span = Math.min(1.5, radiusKm / 111); // حوالي النص قطر بالدرجات
  const found = await searchHospitals(from, span);

  const unique = new Map<string, Hospital>();
  for (const hospital of found) {
    const key = `${hospital.name}@${hospital.lat.toFixed(3)},${hospital.lon.toFixed(3)}`;
    if (!unique.has(key)) unique.set(key, hospital);
  }
  const hospitals = withinKm(withDistance([...unique.values()], from), radiusKm).slice(0, limit);
  resultCache.set(cacheKey, { at: Date.now(), hospitals });
  return hospitals;
}

export function mapsLink(hospital: Hospital): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${hospital.lat},${hospital.lon}`;
}
