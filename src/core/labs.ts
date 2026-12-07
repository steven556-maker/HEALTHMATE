// قراءة تقرير تحاليل نصي: سطر لكل تحليل، وكل سطر فيه الاسم والقيمة والوحدة والمدى المرجعي.
// الدوال هنا صافية (بدون DOM وبدون تخزين) عشان تتست بسهولة.
//
// قاعدة مهمة: بنقارن بالمدى المطبوع في التقرير نفسه، مش بمدى من عندنا.
// المدى بيختلف بين المعامل، واللي مكتوب في تقريرك هو المرجع.
import { LAB_BY_ID, findLabTest } from "../data/lab-tests.ts";
import type { LabTest } from "../data/lab-tests.ts";

export type LabFlag = "low" | "normal" | "high" | "unknown";

export interface LabRow {
  /** الاسم زي ما اتقرأ من التقرير */
  name: string;
  /** التحليل المعروف اللي طابقناه (لو موجود) */
  testId: string | null;
  value: number | null;
  unit: string;
  low: number | null;
  high: number | null;
  flag: LabFlag;
  /** ثقة القراءة: عالية لو عرفنا التحليل وفيه مدى مطبوع، ومنخفضة لو أي حاجة منهم ناقصة */
  confidence: "high" | "low";
  /** السطر الأصلي، عشان المستخدم يراجع لو القراءة غلط */
  raw: string;
}

export interface LabReport {
  id: string;
  /** مصدر النص: صورة اتقرت بـ OCR أو نص ملزوق */
  source?: "ocr" | "paste";
  /** YYYY-MM-DD */
  date: string;
  title: string;
  rows: LabRow[];
}

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** أرقام عربية/فارسية وفواصل عشرية عربية → أرقام إنجليزية */
export function normalizeNumbers(input: string): string {
  let out = "";
  for (const char of input) {
    const ar = AR_DIGITS.indexOf(char);
    const fa = FA_DIGITS.indexOf(char);
    if (ar >= 0) out += String(ar);
    else if (fa >= 0) out += String(fa);
    else if (char === "٫" || char === "،") out += ".";
    else if (char === "–" || char === "—" || char === "−") out += "-";
    else out += char;
  }
  return out;
}

const NUMBER = "\\d+(?:\\.\\d+)?";
const RANGE_RE = new RegExp(`(${NUMBER})\\s*(?:-|to|إلى)\\s*(${NUMBER})`, "i");
const BOUND_RE = new RegExp(`([<>≤≥])\\s*(${NUMBER})`);

/** رقم من سطر، مع تجاهل الأرقام اللي شكلها جزء من اسم (زي T4 أو B12) */
function pickValue(text: string): { value: number; index: number; length: number } | null {
  const matches = [...text.matchAll(new RegExp(NUMBER, "g"))];
  for (const match of matches) {
    const index = match.index ?? 0;
    const before = text[index - 1] ?? " ";
    const after = text[index + match[0].length] ?? " ";
    // T4 / B12 / T3: رقم ملزوق بحرف قبله ومش متبوع بوحدة → جزء من الاسم
    if (/[a-z\u0600-\u06FF]/i.test(before) && !/[a-z%µμ/]/i.test(after)) continue;
    // 25-OH / 25(OH)D: الرقم جزء من اسم التحليل، مش القيمة
    if (/^\s*[-(]\s*[a-z(]/i.test(text.slice(index + match[0].length))) continue;
    const value = Number(match[0]);
    if (!Number.isFinite(value) || value > 1_000_000) continue;
    return { value, index, length: match[0].length };
  }
  return null;
}

function unitAfter(text: string): string {
  const match = text.match(/^[\s|:]*([a-zµμ%][a-z0-9µμ%^/*.]*)/i);
  return match ? match[1].replace(/[.,;]+$/, "") : "";
}

const HEADER_WORDS = /(reference|result|unit|patient|report|lab|hospital|clinic|date|name|age|sex|sample|page|test\s+result)/i;

// وحدات مكتوبة بشكل مختلف في التقارير → شكل واحد موحّد
const UNITS: Record<string, string> = {
  "mg/dl": "mg/dL", "g/dl": "g/dL", "mmol/l": "mmol/L", "umol/l": "µmol/L", "µmol/l": "µmol/L",
  "u/l": "U/L", "iu/l": "IU/L", "miu/ml": "mIU/mL", "ng/ml": "ng/mL", "pg/ml": "pg/mL",
  "meq/l": "mEq/L", "fl": "fL", "pg": "pg", "k/ul": "K/µL", "10^3/ul": "10³/µL",
  "10*3/ul": "10³/µL", "10^3/µl": "10³/µL", "10*3/µl": "10³/µL", "x10^3/ul": "10³/µL",
  "mil/ul": "10³/µL", "mm/hr": "mm/hr", "sec": "s", "s": "s", "ratio": "ratio",
};

/** توحيد شكل الوحدة من غير ما نغيّر معناها */
export function normalizeUnit(unit: string): string {
  const clean = unit.trim().replace(/\s+/g, "").replace(/[.,;]+$/, "");
  if (!clean) return "";
  return UNITS[clean.toLowerCase()] ?? clean;
}

/** سطر واحد من التقرير → صف تحليل (أو null لو السطر مش نتيجة) */
export function parseLabLine(rawLine: string): LabRow | null {
  const raw = rawLine.trim();
  if (!raw || raw.length < 4) return null;
  let line = normalizeNumbers(raw).replace(/\s+/g, " ");

  // المدى المرجعي: أول نمط "رقم - رقم" في السطر
  let low: number | null = null;
  let high: number | null = null;
  const range = line.match(RANGE_RE);
  if (range && range.index !== undefined) {
    low = Number(range[1]);
    high = Number(range[2]);
    if (low > high) [low, high] = [high, low];
    line = line.slice(0, range.index) + " " + line.slice(range.index + range[0].length);
  } else {
    // "أقل من 200" أو "<200" أو "> 5"
    const bound = line.match(BOUND_RE);
    if (bound && bound.index !== undefined) {
      const value = Number(bound[2]);
      if (bound[1] === "<" || bound[1] === "≤") high = value;
      else low = value;
      line = line.slice(0, bound.index) + " " + line.slice(bound.index + bound[0].length);
    }
  }

  // لو فيه أكتر من مدى في السطر، بنسيب الأول ونشيل الباقي عشان ما يتقراش كقيمة
  line = line.replace(RANGE_RE, " ");

  // القيمة: أول رقم متبقي بعد شيل المدى
  const picked = pickValue(line);
  if (!picked) return null;
  const name = line.slice(0, picked.index).replace(/[\s|:=\-–]+$/g, "").replace(/^\s*\d+[.)]\s*/, "").trim();
  if (name.length < 2 || HEADER_WORDS.test(name) || /^\d+$/.test(name)) return null;

  const rest = line.slice(picked.index + picked.length);
  const unit = normalizeUnit(unitAfter(rest));
  const value = picked.value;
  const testId = findLabTest(name)?.id ?? null;
  return {
    name,
    testId,
    value,
    unit,
    low,
    high,
    flag: flagOf(value, low, high),
    // التحليل اللي مش عارفينه أو اللي من غير مدى مطبوع لازم يتشاف بعين المستخدم
    confidence: testId && (low !== null || high !== null) ? "high" : "low",
    raw,
  };
}

export function flagOf(value: number | null, low: number | null, high: number | null): LabFlag {
  if (value === null) return "unknown";
  if (high !== null && value > high) return "high";
  if (low !== null && value < low) return "low";
  if (low === null && high === null) return "unknown";
  return "normal";
}

/** نص التقرير كله (من صورة اتقرت أو من لصق) → صفوف */
export function parseLabText(text: string): LabRow[] {
  const rows: LabRow[] = [];
  for (const line of normalizeNumbers(text).split(/\r?\n/)) {
    const row = parseLabLine(line);
    if (row) rows.push(row);
  }
  return rows;
}

export interface LabSummary { normal: number; high: number; low: number; unknown: number; total: number }

export function summarizeRows(rows: LabRow[]): LabSummary {
  return {
    normal: rows.filter((row) => row.flag === "normal").length,
    high: rows.filter((row) => row.flag === "high").length,
    low: rows.filter((row) => row.flag === "low").length,
    unknown: rows.filter((row) => row.flag === "unknown").length,
    total: rows.length,
  };
}

export function testOf(row: LabRow): LabTest | null {
  return (row.testId ? LAB_BY_ID.get(row.testId) ?? null : null) ?? findLabTest(row.name);
}

export interface SeriesPoint { date: string; value: number; flag: LabFlag }

/** نفس التحليل عبر أكتر من تقرير، مرتب بالتاريخ — للرسم البياني */
export function buildSeries(reports: LabReport[], testId: string): SeriesPoint[] {
  const points: SeriesPoint[] = [];
  for (const report of reports) {
    for (const row of report.rows) {
      if (row.testId !== testId || row.value === null) continue;
      points.push({ date: report.date, value: row.value, flag: row.flag });
    }
  }
  return points.sort((a, b) => a.date.localeCompare(b.date));
}

/** التحاليل اللي ليها أكتر من قراءة، عشان نعرض رسم لكل واحد منها */
export function trackableTests(reports: LabReport[]): { testId: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const report of reports) {
    for (const row of report.rows) {
      if (!row.testId) continue;
      counts.set(row.testId, (counts.get(row.testId) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .filter(([, count]) => count >= 2)
    .map(([testId, count]) => ({ testId, count }))
    .sort((a, b) => b.count - a.count);
}

export interface QuestionOptions { ar: boolean; date?: string }

/**
 * أسئلة جاهزة للطبيب. بتتولد من الأرقام اللي بره المدى المطبوع في التقرير،
 * وبتفضل أسئلة عامة عن إعادة التحليل. مفيش أي تشخيص ولا توصية علاج.
 */
export function doctorQuestions(rows: LabRow[], options: QuestionOptions): string[] {
  const ar = options.ar;
  const out: string[] = [];
  const when = options.date ? (ar ? ` (تحليل ${options.date})` : ` (${options.date})`) : "";
  for (const row of rows) {
    if (row.flag !== "high" && row.flag !== "low") continue;
    const name = testOf(row) ? (ar ? testOf(row)!.ar : testOf(row)!.en) : row.name;
    const range = row.low !== null && row.high !== null ? `${row.low} - ${row.high}` : row.high !== null ? `< ${row.high}` : row.low !== null ? `> ${row.low}` : "—";
    if (ar) {
      out.push(`${name}: النتيجة ${row.value} ${row.unit} والمدى المكتوب في التقرير ${range}${when}. إيه اللي المفروض نعمله؟`);
    } else {
      out.push(`${name}: result ${row.value} ${row.unit} against the printed range ${range}${when}. What should we do next?`);
    }
  }
  const abnormal = rows.filter((row) => row.flag === "high" || row.flag === "low").length;
  if (ar) {
    out.push("هل محتاج أعيد التحليل؟ وإمتى بالظبط؟");
    out.push("هل في تحليل تاني المفروض أعمله مع الأرقام دي؟");
    if (abnormal > 1) out.push("هل التحاليل اللي بره المدى مرتبطة ببعض؟");
    out.push("هل في دوا أو مكمل باخده ممكن يأثر على النتيجة؟");
  } else {
    out.push("Do I need to repeat the test, and when exactly?");
    out.push("Should I add any other test alongside these results?");
    if (abnormal > 1) out.push("Are the out-of-range results related to each other?");
    out.push("Could any medicine or supplement I take affect these results?");
  }
  return out;
}
