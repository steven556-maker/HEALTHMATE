// سجل الوجبات: قراءة/كتابة على الجهاز بس + مجموع السعرات.
// الملف صغير عمدًا عشان كارت "خطة النهارده" يقرأ منه من غير ما يجيب قاعدة الأكل كلها معاه.
import { dishById } from "../../worker/src/food.ts";

const KEY = "hm.meals";
export interface Meal { at: number; dishId: string; grams: number; low: number; high: number; ar?: string; en?: string }

export function readMeals(): Meal[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(v)) return [];
    return v.filter((m): m is Meal => !!m && typeof m.at === "number" && typeof m.dishId === "string" && typeof m.grams === "number" && typeof m.low === "number" && typeof m.high === "number").slice(-300);
  } catch { return []; }
}

export function saveMeals(meals: Meal[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(meals.slice(-300))); } catch { /* المساحة اتملّت: بنسيب السجل زي ما هو */ }
}

export function clearMeals(): void {
  try { localStorage.removeItem(KEY); } catch { /* تجاهل */ }
}

/** مجموع نطاق السعرات لوجبات من وقت معيّن. بيرجّع null لو مفيش وجبات (مفيش صفر مصطنع). */
export function totalSince(meals: Meal[], since: number): { low: number; high: number; count: number } | null {
  const rows = meals.filter((m) => m.at >= since);
  if (!rows.length) return null;
  return { low: rows.reduce((n, m) => n + m.low, 0), high: rows.reduce((n, m) => n + m.high, 0), count: rows.length };
}

export const mealName = (meal: Meal): string => (meal.ar ?? meal.en) ?? (dishById(meal.dishId)?.ar ?? "");
