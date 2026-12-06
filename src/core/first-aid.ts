// أدوات الإسعافات الأولية: بحث في المواقف، إحصاء أكتر الحالات اللي بتتفتح، وأقرب مستشفيات.
// المستشفيات بتتجاب من OpenStreetMap عن طريق photon.komoot.io — من غير مفتاح API.
import { EMERGENCY_NUMBERS, FIRST_AID } from "../data/first-aid.ts";
import type { FirstAidCase } from "../data/first-aid.ts";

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

export interface Hospital {
  name: string;
  lat: number;
  lon: number;
  distanceKm: number;
  address: string;
}

function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLon = (bLon - aLon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** أقرب المستشفيات حوالين نقطة معينة (OpenStreetMap) */
export async function nearestHospitals(lat: number, lon: number, limit = 5): Promise<Hospital[]> {
  // photon بيرفض q فاضي (400)، فلازم كلمة بحث
  const url = `https://photon.komoot.io/api/?q=hospital&lat=${lat}&lon=${lon}&osm_tag=amenity:hospital&limit=20`;
  const response = await fetch(url, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`photon ${response.status}`);
  const data = (await response.json()) as { features?: { properties?: Record<string, unknown>; geometry?: { coordinates?: number[] } }[] };
  const hospitals: Hospital[] = [];
  for (const feature of data.features ?? []) {
    const coordinates = feature.geometry?.coordinates;
    const properties = feature.properties ?? {};
    if (!coordinates || coordinates.length < 2) continue;
    const [lonValue, latValue] = coordinates as [number, number];
    const name = String(properties.name ?? properties.street ?? "").trim();
    if (!name) continue;
    const address = [properties.city, properties.state, properties.country].filter(Boolean).map(String).join(" · ");
    hospitals.push({ name, lat: latValue, lon: lonValue, distanceKm: distanceKm(lat, lon, latValue, lonValue), address });
  }
  return hospitals.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, limit);
}

export function mapsLink(hospital: Hospital): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${hospital.lat},${hospital.lon}`;
}
