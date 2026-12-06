// فحص مبدئي لتداخلات الأدوية. دوال صافية: مفيش DOM ولا شبكة هنا، فالمنطق كله قابل للاختبار.
//
// المصدرين:
//  1. جدول محلي لأشهر التداخلات الموثقة (src/data/interaction-pairs.ts) — بيشتغل بدون إنترنت.
//  2. قسم Drug Interactions في نشرة الدواء الرسمية من openFDA (FDA) لأي دواين مش في الجدول.
//
// مهم: الفحص مبدئي. وجود اسم الدوا في نشرة التانية معناه إن النشرة بتتكلم عن تفاعل محتمل،
// وغياب الاسم مش معناه إن مفيش تداخل. القرار دايمًا للطبيب أو الصيدلي.
import { KNOWN_PAIRS } from "../data/interaction-pairs.ts";

export type Severity = "high" | "moderate" | "mention";

export interface DrugRef {
  id: string;
  name: string;
  /** الأسماء العامة (ingredients) اللي اتحددت للدوا. لو مش معروف بنستخدم الاسم نفسه. */
  ingredients: string[];
}

export interface Finding {
  aId: string;
  bId: string;
  aName: string;
  bName: string;
  aIngredient: string;
  bIngredient: string;
  level: Severity;
  origin: "local" | "label";
  note?: { ar: string; en: string };
  quote?: string;
  source: string;
}

/** كلمات بتتشال من آخر الاسم (أملاح وأشكال دوائية) عشان "metformin hydrochloride" تبقى "metformin" */
const TAIL_WORDS = new Set([
  "hydrochloride", "hcl", "sodium", "potassium", "calcium", "magnesium", "sulfate", "sulphate", "succinate",
  "tartrate", "maleate", "mesylate", "besylate", "besilate", "fumarate", "citrate", "acetate", "phosphate",
  "nitrate", "monohydrate", "dihydrate", "hydrate", "xr", "er", "sr", "mr", "cr", "dr", "la", "sr.",
  "tablets", "tablet", "capsules", "capsule", "syrup", "drops", "injection", "cream", "ointment", "spray",
]);

/** أسماء تجارية شائعة في مصر والعالم → الاسم العام. بتشتغل بدون إنترنت قبل أي استعلام. */
export const BRAND_ALIASES: Record<string, string> = {
  panadol: "paracetamol", "panadol extra": "paracetamol", adol: "paracetamol", paramol: "paracetamol", cetal: "paracetamol",
  cataflam: "diclofenac", voltaren: "diclofenac", declophen: "diclofenac",
  brufen: "ibuprofen", ibuprofen: "ibuprofen", apranax: "naproxen", naproxen: "naproxen",
  mobic: "meloxicam", ponstan: "mefenamic acid", indocid: "indomethacin",
  asprin: "aspirin", "aspirin protect": "aspirin", "baby aspirin": "aspirin",
  concor: "bisoprolol", "concor plus": "bisoprolol", tenormin: "atenolol", betaloc: "metoprolol", carvedilol: "carvedilol",
  capoten: "captopril", renitec: "enalapril", tritace: "ramipril", zestril: "lisinopril", "co-zaar": "losartan", zaar: "losartan",
  norvasc: "amlodipine", aldactone: "spironolactone", lasix: "furosemide", "lasix 40": "furosemide",
  glucophage: "metformin", cidophage: "metformin", "glucophage xr": "metformin", diamicron: "gliclazide",
  amaryl: "glimepiride", januvia: "sitagliptin", lantus: "insulin glargine", mixtard: "insulin",
  eutirox: "levothyroxine", eltroxin: "levothyroxine", thyrox: "levothyroxine",
  lipitor: "atorvastatin", crestor: "rosuvastatin", zocor: "simvastatin", "zocor 20": "simvastatin",
  controloc: "pantoprazole", losec: "omeprazole", omex: "omeprazole", nexium: "esomeprazole",
  augmentin: "amoxicillin", curam: "amoxicillin", hibiotic: "amoxicillin",
  zithromax: "azithromycin", azomax: "azithromycin", cipro: "ciprofloxacin", ciprobay: "ciprofloxacin", tavanic: "levofloxacin",
  flagyl: "metronidazole", diflucan: "fluconazole", sporanox: "itraconazole",
  coumadin: "warfarin", marevan: "warfarin", xarelto: "rivaroxaban", eliquis: "apixaban", plavix: "clopidogrel",
  "clexane": "enoxaparin", fragmin: "dalteparin",
  zoloft: "sertraline", prozac: "fluoxetine", "cipralex": "escitalopram", cipram: "citalopram", seroxat: "paroxetine", efexor: "venlafaxine", cymbalta: "duloxetine",
  lustral: "sertraline", faverin: "fluvoxamine",
  tramal: "tramadol", "tramadol": "tramadol", contramal: "tramadol", ultracet: "tramadol",
  neurontin: "gabapentin", lyrica: "pregabalin", "valium": "diazepam", xanax: "alprazolam", "ativan": "lorazepam",
  solupred: "prednisolone", hostacortin: "prednisone", dexamethasone: "dexamethasone",
  ventolin: "salbutamol", "seretide": "salmeterol", symbicort: "budesonide",
  "voltaren emulgel": "diclofenac", "diclac": "diclofenac",
  "esomeprazole": "esomeprazole", "zantac": "ranitidine",
};

/** ينضّف الاسم للبحث: حروف صغيرة، من غير جرعات وأشكال دوائية، والأسماء التجارية بترجع للاسم العام */
export function genericName(raw: string): string {
  const lower = raw.toLowerCase().replace(/[()[\]]/g, " ").replace(/\s+/g, " ").trim();
  const alias = BRAND_ALIASES[lower];
  if (alias) return alias;
  // اسم تجاري متبوع بجرعة: "concor 5 mg" أو "cataflam 50"
  const withoutDose = lower
    .replace(/[0-9]+([.,][0-9]+)?\s*(mg|ml|mcg|ug|iu|g|%)\b/g, " ")
    .replace(/\s+[0-9]+([.,][0-9]+)?\s*$/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const alias2 = BRAND_ALIASES[withoutDose];
  if (alias2) return alias2;
  // "cataflam 50 قرص" → أول كلمة اسم تجاري معروف
  const firstWord = withoutDose.split(" ")[0];
  if (firstWord && BRAND_ALIASES[firstWord]) return BRAND_ALIASES[firstWord];
  const words = withoutDose.replace(/[^a-z\u0600-\u06ff/\s-]/g, " ").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  while (words.length > 1 && TAIL_WORDS.has(words[words.length - 1])) words.pop();
  return words.join(" ").trim() || lower;
}

function escapeRe(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** بيطابق "warfarin" مع "warfarin sodium" و"amoxicillin" مع "amoxicillin/clavulanate" */
export function sameIngredient(a: string, b: string): boolean {
  const na = a.trim().toLowerCase(), nb = b.trim().toLowerCase();
  if (!na || !nb) return false;
  if (na === nb) return true;
  const word = (haystack: string, needle: string): boolean =>
    new RegExp(`(^|[^a-z0-9])${escapeRe(needle)}([^a-z0-9]|$)`).test(haystack);
  return word(na, nb) || word(nb, na);
}

function matchesAny(ingredient: string, list: string[]): boolean {
  return list.some((name) => sameIngredient(ingredient, name));
}

export function pairKey(aId: string, bId: string): string {
  return [aId, bId].sort().join("|");
}

/** التداخلات المعروفة بين الأدوية المسجّلة (بدون إنترنت). */
export function checkLocalPairs(drugs: DrugRef[]): Finding[] {
  const out: Finding[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < drugs.length; i++) {
    for (let j = i + 1; j < drugs.length; j++) {
      const left = drugs[i], right = drugs[j];
      if (!left || !right) continue;
      for (const ia of left.ingredients) {
        for (const ib of right.ingredients) {
          if (sameIngredient(ia, ib)) continue; // نفس الدوا مكرر مرتين، مش تداخل
          const hit = KNOWN_PAIRS.find((pair) =>
            (matchesAny(ia, pair.a) && matchesAny(ib, pair.b)) || (matchesAny(ia, pair.b) && matchesAny(ib, pair.a)));
          if (!hit) continue;
          const key = `${pairKey(left.id, right.id)}|${hit.source}`;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({
            aId: left.id, bId: right.id, aName: left.name, bName: right.name,
            aIngredient: ia, bIngredient: ib, level: hit.level, origin: "local",
            note: { ar: hit.ar, en: hit.en }, source: hit.source,
          });
        }
      }
    }
  }
  return sortFindings(out);
}

const HIGH_RE = /contraindicat|do not (use|co-?administer|take|combine)|must not|should not be (used|co-?administered)|fatal|death|life-threatening|boxed warning|serious and sometimes fatal/i;
const MODERATE_RE = /monitor|caution|increases? (the )?risk|may (increase|decrease|reduce|enhance|prolong)|serious|bleeding|qt|hyperkalemia|serotonin|toxicity|rhabdomyolysis|hypotension/i;

export function levelOfSentence(sentence: string): Severity {
  if (HIGH_RE.test(sentence)) return "high";
  if (MODERATE_RE.test(sentence)) return "moderate";
  return "mention";
}

/** يقسّم نص النشرة لجمل (النشرة بتطلع سطر واحد طويل). */
export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.;:])\s+(?=[A-Z(])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 15);
}

/** أقوى جملة في النشرة بتذكر الدوا التاني، أو null لو مش مذكور. */
export function findMention(text: string, others: string[]): { level: Severity; quote: string } | null {
  if (!text) return null;
  const names = others.map((name) => name.trim().toLowerCase()).filter((name) => name.length > 2);
  if (!names.length) return null;
  let best: { level: Severity; quote: string } | null = null;
  for (const sentence of splitSentences(text)) {
    const lower = sentence.toLowerCase();
    if (!names.some((name) => sameIngredient(lower, name) || new RegExp(`(^|[^a-z0-9])${escapeRe(name)}([^a-z0-9]|$)`).test(lower))) continue;
    const level = levelOfSentence(sentence);
    const quote = sentence.length > 320 ? `${sentence.slice(0, 317).trimEnd()}…` : sentence;
    if (!best || rank(level) > rank(best.level)) best = { level, quote };
  }
  return best;
}

export function rank(level: Severity): number {
  return level === "high" ? 3 : level === "moderate" ? 2 : 1;
}

export function sortFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((x, y) => rank(y.level) - rank(x.level) || x.aName.localeCompare(y.aName) || x.bName.localeCompare(y.bName));
}

/**
 * فحص نشرات الأدوية. `labels` مفتاحه الاسم العام (lowercase) وقيمته نص قسم Drug Interactions.
 * بيدوّر على اسم الدوا التاني جوه نشرة كل دوا، ويرجّع الجملة اللي بتذكرهم مع تقدير خطورتها من صياغة النشرة نفسها.
 */
export function scanLabels(drugs: DrugRef[], labels: Record<string, string>): Finding[] {
  const out: Finding[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < drugs.length; i++) {
    for (let j = i + 1; j < drugs.length; j++) {
      const left = drugs[i], right = drugs[j];
      if (!left || !right) continue;
      const directions: [DrugRef, DrugRef][] = [[left, right], [right, left]];
      for (const [source, other] of directions) {
        for (const ingredient of source.ingredients) {
          const text = labels[ingredient.toLowerCase()];
          if (!text) continue;
          const hit = findMention(text, other.ingredients);
          if (!hit) continue;
          const key = `${pairKey(source.id, other.id)}|${hit.quote}`;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({
            aId: source.id, bId: other.id, aName: source.name, bName: other.name,
            aIngredient: ingredient, bIngredient: other.ingredients.join(", "),
            level: hit.level, origin: "label", quote: hit.quote, source: "FDA label (openFDA), Drug Interactions",
          });
        }
      }
    }
  }
  return sortFindings(out);
}

/** الأسماء اللي هنحتاج نشراتها: كل المواد الفعّالة مرة واحدة */
export function ingredientsToFetch(drugs: DrugRef[]): string[] {
  const set = new Set<string>();
  for (const drug of drugs) for (const ingredient of drug.ingredients) set.add(ingredient.toLowerCase());
  return [...set];
}

/**
 * يجمّع نتايج نفس الزوج في سطر واحد: أعلى درجة، وشرح الجدول المحلي، واقتباس النشرة.
 * من غير كده نفس الزوج بيظهر 3 مرات (جدول محلي + نشرة كل دوا).
 */
export function mergeFindings(findings: Finding[]): Finding[] {
  const groups = new Map<string, Finding>();
  for (const finding of findings) {
    const key = pairKey(finding.aId, finding.bId);
    const existing = groups.get(key);
    if (!existing) { groups.set(key, { ...finding }); continue; }
    const winner = rank(finding.level) > rank(existing.level) ? finding : existing;
    groups.set(key, {
      ...winner,
      note: existing.note ?? finding.note,
      quote: existing.quote ?? finding.quote,
      source: existing.origin === "local" || finding.origin === "local"
        ? existing.origin === "local" ? existing.source : finding.source
        : winner.source,
    });
  }
  return sortFindings([...groups.values()]);
}

/** ملخص سريع للعرض: أعلى درجة، وعدد كل درجة */
export function summarizeFindings(findings: Finding[]): { top: Severity | null; high: number; moderate: number; mention: number } {
  return {
    top: findings.length ? sortFindings(findings)[0].level : null,
    high: findings.filter((f) => f.level === "high").length,
    moderate: findings.filter((f) => f.level === "moderate").length,
    mention: findings.filter((f) => f.level === "mention").length,
  };
}
