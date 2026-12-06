// متابعة العادات اليومية (نوم/نشاط/مياه) وتحليلها. دوال صافية بدون DOM.
//
// المصادر:
//  - النوم: بيتقرا من الإدخال اليومي الموجود أصلًا (hm.checkins) عشان ما نكررش نفس السؤال مرتين.
//  - النشاط والمياه: hm.habits (كل يوم صف ليه updatedAt).
// الأهداف أهداف عامة للتوعية (7-9 ساعات نوم، 30 دقيقة نشاط، 2 لتر مياه) ومش توصية طبية شخصية.

export interface HabitDayLog {
  activityMinutes?: number;
  waterMl?: number;
  updatedAt?: number;
}

export interface HabitDay {
  date: string;
  sleepHours: number | null;
  sleepQuality: number | null;
  activityMinutes: number | null;
  waterMl: number | null;
}

export const WATER_GOAL_ML = 2000;
export const CUP_ML = 250;
export const ACTIVITY_GOAL_MIN = 30;
export const SLEEP_GOAL_MIN = 7;
export const SLEEP_GOAL_MAX = 9;

const pad = (n: number): string => String(n).padStart(2, "0");
export function dateKeyOf(d: Date): string { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }

const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

export function buildHabitDays(
  checkins: Record<string, { sleepHours?: number; sleepQuality?: number }>,
  habits: Record<string, HabitDayLog>,
  endDate: Date,
  n: number,
): HabitDay[] {
  if (!Number.isInteger(n) || n <= 0) return [];
  const out: HabitDay[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const day = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() - i);
    const date = dateKeyOf(day);
    const checkin = checkins[date] ?? {};
    const log = habits[date] ?? {};
    out.push({
      date,
      sleepHours: num(checkin.sleepHours),
      sleepQuality: num(checkin.sleepQuality),
      activityMinutes: num(log.activityMinutes),
      waterMl: num(log.waterMl),
    });
  }
  return out;
}

export interface HabitStats {
  days: number;
  loggedDays: number;
  avgSleep: number | null;
  avgActivity: number | null;
  avgWater: number | null;
  sleepGoalDays: number;
  activityGoalDays: number;
  waterGoalDays: number;
  /** أيام وصلت التلات أهداف في نفس اليوم */
  fullDays: number;
}

const avg = (values: number[]): number | null => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
const collect = (days: HabitDay[], pick: (day: HabitDay) => number | null): number[] =>
  days.map(pick).filter((value): value is number => value !== null);

export function habitStats(days: HabitDay[]): HabitStats {
  const sleep = collect(days, (day) => day.sleepHours);
  const activity = collect(days, (day) => day.activityMinutes);
  const water = collect(days, (day) => day.waterMl);
  return {
    days: days.length,
    loggedDays: days.filter((day) => day.sleepHours !== null || day.activityMinutes !== null || day.waterMl !== null).length,
    avgSleep: avg(sleep),
    avgActivity: avg(activity),
    avgWater: avg(water),
    sleepGoalDays: days.filter((day) => day.sleepHours !== null && day.sleepHours >= SLEEP_GOAL_MIN && day.sleepHours <= SLEEP_GOAL_MAX).length,
    activityGoalDays: days.filter((day) => (day.activityMinutes ?? 0) >= ACTIVITY_GOAL_MIN).length,
    waterGoalDays: days.filter((day) => (day.waterMl ?? 0) >= WATER_GOAL_ML).length,
    fullDays: days.filter((day) => day.sleepHours !== null && day.sleepHours >= SLEEP_GOAL_MIN && day.sleepHours <= SLEEP_GOAL_MAX
      && (day.activityMinutes ?? 0) >= ACTIVITY_GOAL_MIN && (day.waterMl ?? 0) >= WATER_GOAL_ML).length,
  };
}

export type HabitKey = "sleep" | "activity" | "water";

export interface HabitChange {
  key: HabitKey;
  current: number | null;
  previous: number | null;
  /** نسبة التغيّر (0.12 = +12%) أو null لو مفيش بيانات كفاية */
  delta: number | null;
  direction: "up" | "down" | "same";
}

/** بيقارن آخر نص الفترة بالنص اللي قبلها — كده بنكتشف تغيّر في نمط الحياة مش يوم واحد شاذ */
export function detectChanges(days: HabitDay[]): HabitChange[] {
  const half = Math.floor(days.length / 2);
  if (half < 2) return [];
  const recent = days.slice(days.length - half);
  const older = days.slice(days.length - half * 2, days.length - half);
  const keys: { key: HabitKey; pick: (day: HabitDay) => number | null }[] = [
    { key: "sleep", pick: (day) => day.sleepHours },
    { key: "activity", pick: (day) => day.activityMinutes },
    { key: "water", pick: (day) => day.waterMl },
  ];
  return keys.map(({ key, pick }) => {
    const current = avg(collect(recent, pick));
    const previous = avg(collect(older, pick));
    const delta = current !== null && previous !== null && previous > 0 ? (current - previous) / previous : null;
    const direction = delta === null || Math.abs(delta) < 0.08 ? "same" : delta > 0 ? "up" : "down";
    return { key, current, previous, delta, direction };
  });
}

export type SuggestionKey =
  | "sleepLow" | "sleepShort" | "waterLow" | "activityLow" | "activityDrop" | "sleepDrop"
  | "logMore" | "allGood" | "consistentSleep";

/** اقتراحات عامة للتوعية (مش نصيحة طبية). كل اقتراح مربوط برقم حقيقي من بياناته. */
export function habitSuggestions(days: HabitDay[], stats: HabitStats): SuggestionKey[] {
  const out: SuggestionKey[] = [];
  if (stats.loggedDays < 3) return ["logMore"];
  const changes = detectChanges(days);
  const drop = (key: HabitKey): boolean => changes.some((change) => change.key === key && change.direction === "down");
  if (stats.avgSleep !== null && stats.avgSleep < SLEEP_GOAL_MIN) out.push("sleepLow");
  if (drop("sleep")) out.push("sleepDrop");
  if (stats.avgWater !== null && stats.avgWater < WATER_GOAL_ML * 0.7) out.push("waterLow");
  if (stats.avgActivity !== null && stats.avgActivity < ACTIVITY_GOAL_MIN * 0.7) out.push("activityLow");
  if (drop("activity")) out.push("activityDrop");
  // ثبات مواعيد النوم: أقل من ساعتين فرق بين أقصر وأطول ليلة
  const sleep = collect(days, (day) => day.sleepHours);
  if (sleep.length >= 4 && Math.max(...sleep) - Math.min(...sleep) <= 2) out.push("consistentSleep");
  if (!out.length) out.push("allGood");
  return out;
}

/** صفوف التقرير (CSV/مشاركة) */
export function habitRows(days: HabitDay[]): { date: string; sleep: number | null; activity: number | null; water: number | null }[] {
  return days.map((day) => ({ date: day.date, sleep: day.sleepHours, activity: day.activityMinutes, water: day.waterMl }));
}

/** أقل عدد أيام لازم يبان فيه التقرير الشهري بدل ما يبقى فاضي */
export const MIN_DAYS_FOR_REPORT = 3;
