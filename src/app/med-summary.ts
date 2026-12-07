// ملخص الالتزام بالأدوية: بيتقرأ من كارت الصفحة الرئيسية والتقدم والتقرير،
// فمعزول هنا عشان ما يجرّش شاشة الأدوية كلها (الفورم والأزرار) للتحميل الأول.
import { medicationSummary as summarize } from "../core/medications.ts";
import { readMedications } from "./med-store.ts";

export function medicationSummary(): Record<string, { taken: number; total: number }> {
  return summarize(readMedications(), new Date(), 30);
}
