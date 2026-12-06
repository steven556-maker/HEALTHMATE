// تحليل انتظام المواعيد (adherence). دوال صافية فوق core/medications.ts.
//
// القواعد:
//  - الجرعة بتتحسب "فاتت" لو ميعادها عدّى وماتسجلتش، أو المستخدم سجلها "فاتت".
//  - الجرعات اللي لسه ميعادها مجاش مش بتتحسب (مش بنحاسب حد على حاجة لسه محصلتش).
//  - اليوم اللي مالوش جرعات مجدولة بيطلع rate = null (مش صفر)، عشان ما يبانش كأنه إخفاق.
import { dateKey, dosesForDay } from "./medications.ts";
import type { Medication } from "./medications.ts";

export interface AdherenceDay {
  date: string;
  taken: number;
  missed: number;
  total: number;
  /** 0..1 أو null لو مفيش جرعات مستحقة في اليوم */
  rate: number | null;
}

/** نسبة اليوم اللي بنعتبرها "ملتزم" */
export const ON_TRACK_RATE = 0.8;

export function adherenceDays(meds: Medication[], now: Date, days: number): AdherenceDay[] {
  const out: AdherenceDay[] = [];
  if (!Number.isInteger(days) || days <= 0) return out;
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    let taken = 0;
    let missed = 0;
    let total = 0;
    for (const dose of dosesForDay(meds, day)) {
      // الجرعات اللي قبل ما الدواء يتضاف مش محسوبة
      if (dose.dueAt.getTime() < dose.med.createdAt && !dose.status) continue;
      const due = dose.dueAt.getTime() <= now.getTime();
      if (!dose.status && !due) continue; // لسه مجاش
      total += 1;
      if (dose.status === "taken") taken += 1;
      else if (dose.status === "missed" || due) missed += 1;
    }
    out.push({ date: dateKey(day), taken, missed, total, rate: total ? taken / total : null });
  }
  return out;
}

export interface AdherenceStats {
  taken: number;
  missed: number;
  total: number;
  rate: number | null;
  /** أيام كل جرعاتها اتاخدت */
  perfectDays: number;
  /** أيام فيها جرعات مستحقة */
  daysWithDoses: number;
  currentStreak: number;
  longestStreak: number;
}

const onTrack = (day: AdherenceDay): boolean => day.rate !== null && day.rate >= ON_TRACK_RATE;

export function adherenceStats(days: AdherenceDay[]): AdherenceStats {
  const taken = days.reduce((sum, day) => sum + day.taken, 0);
  const missed = days.reduce((sum, day) => sum + day.missed, 0);
  const total = days.reduce((sum, day) => sum + day.total, 0);

  // أطول سلسلة أيام ملتزم فيها
  let longest = 0;
  let run = 0;
  for (const day of days) {
    if (onTrack(day)) { run += 1; longest = Math.max(longest, run); }
    else if (day.rate !== null) run = 0;
  }

  // السلسلة الحالية: بنتجاهل آخر يوم لو لسه مالوش جرعات مستحقة (زي أول الصبح)
  let index = days.length - 1;
  while (index >= 0 && days[index]?.rate === null) index -= 1;
  let current = 0;
  for (; index >= 0; index -= 1) {
    const day = days[index];
    if (!day || !onTrack(day)) break;
    current += 1;
  }

  return {
    taken, missed, total,
    rate: total ? taken / total : null,
    perfectDays: days.filter((day) => day.rate === 1).length,
    daysWithDoses: days.filter((day) => day.rate !== null).length,
    currentStreak: current,
    longestStreak: longest,
  };
}

export interface SlotStat { time: string; taken: number; total: number; rate: number }

/** انتظام كل موعد (09:00 و21:00...) على حدة، عشان نعرف الموعد اللي بيتفوّت أكتر */
export function slotBreakdown(meds: Medication[], now: Date, days: number): SlotStat[] {
  const map = new Map<string, { taken: number; total: number }>();
  for (const day of adherenceDays(meds, now, days)) {
    const date = new Date(`${day.date}T00:00:00`);
    for (const dose of dosesForDay(meds, date)) {
      if (dose.dueAt.getTime() < dose.med.createdAt && !dose.status) continue;
      if (!dose.status && dose.dueAt.getTime() > now.getTime()) continue;
      const entry = map.get(dose.time) ?? { taken: 0, total: 0 };
      entry.total += 1;
      if (dose.status === "taken") entry.taken += 1;
      map.set(dose.time, entry);
    }
  }
  return [...map.entries()]
    .map(([time, value]) => ({ time, taken: value.taken, total: value.total, rate: value.total ? value.taken / value.total : 0 }))
    .sort((a, b) => a.time.localeCompare(b.time));
}

export function worstSlot(slots: SlotStat[]): SlotStat | null {
  const candidates = slots.filter((slot) => slot.total >= 3);
  if (!candidates.length) return null;
  return [...candidates].sort((a, b) => a.rate - b.rate || b.total - a.total)[0] ?? null;
}

export interface AdherenceTrend { current: number | null; previous: number | null; delta: number | null }

/** مقارنة نص الفترة الأخيرة بنصها الأول (مثلًا آخر 7 أيام مقابل الـ 7 اللي قبلهم) */
export function adherenceTrend(days: AdherenceDay[]): AdherenceTrend {
  if (days.length < 4) return { current: null, previous: null, delta: null };
  const half = Math.floor(days.length / 2);
  const recent = days.slice(days.length - half);
  const older = days.slice(days.length - half * 2, days.length - half);
  const rateOf = (list: AdherenceDay[]): number | null => {
    const total = list.reduce((sum, day) => sum + day.total, 0);
    const taken = list.reduce((sum, day) => sum + day.taken, 0);
    return total ? taken / total : null;
  };
  const current = rateOf(recent);
  const previous = rateOf(older);
  return { current, previous, delta: current !== null && previous !== null ? current - previous : null };
}

/** صفوف تقرير الانتظام (للكلام اللي بيتشارك أو الـ CSV) */
export function adherenceRows(days: AdherenceDay[]): { date: string; taken: number; missed: number; total: number; percent: number | null }[] {
  return days.map((day) => ({ date: day.date, taken: day.taken, missed: day.missed, total: day.total, percent: day.rate === null ? null : Math.round(day.rate * 100) }));
}
