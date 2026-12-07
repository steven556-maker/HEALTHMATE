import type { SessionRecord } from "../core/coach/rules.ts";
import type { CheckIn } from "../core/analytics.ts";
import type { Level } from "../core/exercises/types.ts";
import { normalizeSession } from "../core/merge.ts";
import type { SessionRow } from "../core/merge.ts";
import { readParqRecord } from "../core/parq.ts";
import type { ParqRecord } from "../core/parq.ts";
import { DEFAULT_WEEKLY_GOAL } from "../core/streaks.ts";
import { notifyLocalDataChanged } from "./cloud-events.ts";
import { showToast } from "./ui.ts";
import { t } from "./i18n.ts";

// طبقة تخزين محلية (localStorage). السجلات على الجهاز، وبتتزامن مع حساب سحابي بس بعد تسجيل الدخول وموافقة المستخدم.
// كل عنصر (جلسة/دواء/إدخال يومي) ليه updatedAt وحذفه tombstone، عشان الدمج بين الأجهزة يشتغل على مستوى العنصر.

export type FontSize = "normal" | "large" | "xlarge";
export type Theme = "auto" | "light" | "dark";

export interface Settings {
  level: Level;
  fontSize: FontSize;
  muted: boolean;
  facing: "user" | "environment";
  accepted: boolean; // وافق على شاشة الترحيب وإخلاء المسؤولية
  theme: Theme;
  weeklyGoal: number; // عدد أيام التمرين المستهدفة أسبوعيًا
  // عادي (full) أو دقة أعلى (heavy)
  poseModel?: "standard" | "high";
  updatedAt?: number;
}

const DEFAULT_SETTINGS: Settings = { level: "normal", fontSize: "normal", muted: false, facing: "user", accepted: false, theme: "auto", weeklyGoal: DEFAULT_WEEKLY_GOAL, poseModel: "standard" };
const K = { sessions: "hm.sessions", checkins: "hm.checkins", settings: "hm.settings", parq: "hm.parq" } as const;

// إصدار شكل البيانات المحلية. أي تغيير في الشكل بيزوّد الرقم وبيتكتب له خطوة ترحيل تحت.
export const SCHEMA_VERSION = 1;
const VERSION_KEY = "hm.schema";
/** كل مفاتيح الجهاز اللي "مسح كل البيانات" لازم يشيلها */
export const ALL_LOCAL_KEYS = [
  ...Object.values(K), "hm.medications", "hm.routine", "hm.assistant.chat", "hm.assistant.summary-consent",
  "hm.cloud.owner", "hm.cloud.consent", "hm.cloud.lastSync", "hm.med.notified", "hm.push.enabled", "hm.profile", "hm.meals", "hm.food.photo-consent",
  "hm.habits", "hm.health.section", "hm.med.check-consent", "hm.drugs.cache", "hm.labels.cache", "hm.labs.reports", "hm.firstaid.views",
  VERSION_KEY,
] as const;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
// ---- التحقق من الشكل وقت القراءة ----
// أي حاجة جاية من localStorage بتتعامل كمدخل مش موثوق: ممكن تكون من إصدار قديم أو متعدلة يدويًا.

type Guard<T> = (value: unknown) => T | null;

const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);
const finite = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const text = (value: unknown): string | null => (typeof value === "string" ? value : null);

/** قراءة مع تحقق: لو الشكل غلط بنرجع القيمة الافتراضية بدل ما نكمل ببيانات مكسورة */
export function readChecked<T>(key: string, fallback: T, guard: Guard<T>): T {
  return guard(read<unknown>(key, fallback)) ?? fallback;
}

function listOf<T>(item: Guard<T>): Guard<T[]> {
  return (value) => (Array.isArray(value) ? value.map(item).filter((row): row is T => row !== null) : null);
}

const settingsGuard: Guard<Settings> = (value) => {
  if (!isObject(value)) return null;
  const level = value.level;
  const fontSize = value.fontSize;
  const theme = value.theme;
  const facing = value.facing;
  const poseModel = value.poseModel;
  return {
    level: level === "easy" || level === "normal" ? level : DEFAULT_SETTINGS.level,
    fontSize: fontSize === "normal" || fontSize === "large" || fontSize === "xlarge" ? fontSize : DEFAULT_SETTINGS.fontSize,
    muted: typeof value.muted === "boolean" ? value.muted : DEFAULT_SETTINGS.muted,
    facing: facing === "user" || facing === "environment" ? facing : DEFAULT_SETTINGS.facing,
    accepted: typeof value.accepted === "boolean" ? value.accepted : DEFAULT_SETTINGS.accepted,
    theme: theme === "auto" || theme === "light" || theme === "dark" ? theme : DEFAULT_SETTINGS.theme,
    weeklyGoal: Math.min(7, Math.max(1, finite(value.weeklyGoal) ?? DEFAULT_SETTINGS.weeklyGoal)),
    poseModel: poseModel === "standard" || poseModel === "high" ? poseModel : DEFAULT_SETTINGS.poseModel,
    updatedAt: finite(value.updatedAt) ?? undefined,
  };
};

const medicationGuard: Guard<Record<string, unknown>> = (value) => {
  if (!isObject(value)) return null;
  const id = text(value.id);
  const name = text(value.name);
  if (!id || !name || !name.trim()) return null;
  return value;
};

const reportGuard: Guard<Record<string, unknown>> = (value) => {
  if (!isObject(value)) return null;
  const id = text(value.id);
  const date = text(value.date);
  if (!id || !date) return null;
  return value;
};

// شكل الوجبة: مفيش id، فيه وقت واسم أكلة ووزن ونطاق سعرات (Meal في food.ts)
const mealGuard: Guard<Record<string, unknown>> = (value) => {
  if (!isObject(value)) return null;
  const ok = text(value.dishId) && finite(value.at) !== null && finite(value.grams) !== null && finite(value.low) !== null && finite(value.high) !== null;
  return ok ? value : null;
};

const habitMapGuard: Guard<Record<string, unknown>> = (value) => {
  if (!isObject(value)) return null;
  const clean: Record<string, unknown> = {};
  for (const [day, entry] of Object.entries(value)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !isObject(entry)) continue;
    clean[day] = entry;
  }
  return clean;
};

/** بيمسح الصفوف المكسورة من كل مفتاح، ويسيب الصالح في مكانه */
function sanitizeAll(): void {
  write(K.settings, store.getSettings());
  write(K.sessions, allSessions());
  write("hm.medications", readChecked("hm.medications", [], listOf(medicationGuard)));
  write("hm.labs.reports", readChecked("hm.labs.reports", [], listOf(reportGuard)));
  write("hm.meals", readChecked("hm.meals", [], listOf(mealGuard)));
  write("hm.habits", readChecked("hm.habits", {}, habitMapGuard));
}

/**
 * بيتأكد إن البيانات المحلية على الإصدار الحالي، وبيرحّل لو قديمة.
 * بيتنادى مرة واحدة عند بدء التطبيق قبل أي قراءة.
 */
export function ensureSchema(): number {
  let stored = 0;
  try {
    stored = Number(localStorage.getItem(VERSION_KEY) ?? 0) || 0;
  } catch {
    return SCHEMA_VERSION; // التخزين ممنوع: مفيش حاجة نرحّلها
  }
  if (stored === SCHEMA_VERSION) return SCHEMA_VERSION;
  // الإصدار 0 (قبل الترقيم) → 1: نفس الشكل، بس بنتحقق من كل مفتاح ونشيل المكسور
  sanitizeAll();
  try {
    localStorage.setItem(VERSION_KEY, String(SCHEMA_VERSION));
  } catch {
    /* مش مشكلة: هنعيد المحاولة في التشغيل الجاي */
  }
  return SCHEMA_VERSION;
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    notifyLocalDataChanged();
    return true;
  } catch {
    showToast(t("storageUnavailable")); // التخزين ممتلئ أو ممنوع: المستخدم لازم يعرف إن الحفظ ما تمّش
    return false;
  }
}

function allSessions(): SessionRow[] {
  const raw = read<unknown>(K.sessions, []);
  return (Array.isArray(raw) ? raw : []).map(normalizeSession).filter((row): row is SessionRow => row !== null);
}

export const store = {
  getSettings: (): Settings => readChecked(K.settings, DEFAULT_SETTINGS, settingsGuard),
  saveSettings: (s: Settings) => write(K.settings, { ...s, updatedAt: Date.now() }),

  /** الجلسات الظاهرة (من غير المحذوفة) */
  getSessions: (): SessionRow[] => allSessions().filter((row) => !row.deleted),
  addSession(s: SessionRecord) {
    const now = Date.now();
    write(K.sessions, [...allSessions(), { ...s, id: crypto.randomUUID(), updatedAt: now }]);
  },
  /** حذف = tombstone (مش مسح الصف)، عشان الحذف ينتقل للأجهزة التانية ومترجعش الجلسة بالمزامنة */
  deleteSession(id: string) {
    const now = Date.now();
    write(K.sessions, allSessions().map((row) => (row.id === id ? { ...row, deleted: true, updatedAt: now } : row)));
  },

  getCheckins: (): Record<string, CheckIn> => read<Record<string, CheckIn>>(K.checkins, {}),
  saveCheckin(dateKey: string, c: CheckIn) {
    write(K.checkins, { ...store.getCheckins(), [dateKey]: { ...c, updatedAt: Date.now() } });
  },

  getParq: (): ParqRecord | null => readParqRecord(read<unknown>(K.parq, null)),
  saveParq(record: ParqRecord) { write(K.parq, record); },

  clearAll() {
    for (const key of ALL_LOCAL_KEYS) localStorage.removeItem(key);
  },
};
