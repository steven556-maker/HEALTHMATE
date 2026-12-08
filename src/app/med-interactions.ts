// واجهة فحص التداخلات الدوائية. الفحص المحلي بيشتغل على طول، والفحص الأونلاين (RxNorm + نشرات FDA)
// بيحتاج موافقة صريحة لأن أسماء الأدوية بتتبعت لخدمات حكومية أمريكية مجانية (NLM و FDA).
// اللي بيتبعت: أسماء الأدوية بس، من غير اسم المستخدم ولا أي معرف حساب.
import { checkLocalPairs, genericName, ingredientsToFetch, mergeFindings, scanLabels, summarizeFindings } from "../core/interactions.ts";
import type { DrugRef, Finding } from "../core/interactions.ts";
import { getLocale } from "./i18n.ts";
import { readMedications } from "./med-store.ts";
import { showToast } from "./ui.ts";

const CONSENT_KEY = "hm.med.check-consent";
const DRUG_CACHE_KEY = "hm.drugs.cache";
// رقم إصدار الكاش: النسخة 1 كانت بتخزّن مواد فعّالة غلط من البحث التقريبي، فبنطنّش عنها
const CACHE_VERSION = 2;
const LABEL_CACHE_KEY = "hm.labels.cache";
const CACHE_TTL = 30 * 86_400_000;
const MAX_LABELS = 8;
const MAX_LABEL_CHARS = 14_000;

const S = {
  title: ["فحص التداخلات الدوائية", "Drug interaction check"],
  intro: ["فحص مبدئي بيقارن أدويتك ببعضها من نشرة الدواء الرسمية. الفحص ده مش تشخيص ومش بديل عن الصيدلي أو الطبيب، وغياب التنبيه مش معناه إن مفيش تداخل.", "An initial check that compares your medicines against the official drug label. It is not a diagnosis and not a substitute for a pharmacist or doctor, and no warning does not prove there is no interaction."],
  askPro: ["لو ظهر أي تداخل، اسأل الصيدلي أو الطبيب قبل ما تاخد الدواين مع بعض، ومتوقفش أو تغيّر جرعة دوا موصوف من نفسك.", "If any interaction shows up, ask your pharmacist or doctor before taking both, and never stop or change a prescribed dose on your own."],
  consent: ["أوافق إن أسماء أدويتي تتبعت لـ RxNorm (المكتبة الوطنية الأمريكية للطب) ولنشرات FDA عن طريق openFDA عشان الفحص الأونلاين. اللي بيتبعت أسماء الأدوية بس، من غير اسمك ولا أي معرف حساب.", "I agree my medicine names are sent to RxNorm (U.S. National Library of Medicine) and FDA labels through openFDA for the online check. Only the medicine names are sent, with no name or account identifier."],
  check: ["افحص التداخلات", "Check interactions"],
  checking: ["بنفحص…", "Checking…"],
  needTwo: ["محتاج دواين على الأقل مسجلين عشان نقدر نقارن.", "You need at least two medications saved to compare."],
  needConsent: ["علّم على الموافقة الأول عشان الفحص الأونلاين. الفحص من غير إنترنت شغال على طول.", "Tick the consent box for the online check. The offline check always runs."],
  localOnly: ["الفحص الأونلاين مش متاح دلوقتي، فالنتيجة من الجدول المحلي لأشهر التداخلات بس.", "The online check is unavailable right now, so these results come from the built-in table of common interactions only."],
  high: ["تداخل مهم", "Important"],
  moderate: ["تداخل محتمل", "Possible"],
  mention: ["مذكور في النشرة", "Mentioned in label"],
  bannerHigh: ["في تداخل محتاج رأي طبيب أو صيدلي قبل ما تاخد الدواين مع بعض.", "One interaction needs a doctor or pharmacist before you take both."],
  bannerModerate: ["في تداخلات محتملة. اسأل الصيدلي أو الطبيب قبل الجمع.", "There are possible interactions. Ask a pharmacist or doctor before combining."],
  coverageOnline: ["الفحص أونلاين وكامل: اتراجعت نشرات RxNorm وFDA لكل الأدوية المسجلة.", "Online and complete: RxNorm and FDA labels were checked for every saved medicine."],
  coveragePartial: ["الفحص أونلاين، بس التغطية ناقصة. النتيجة تحت مش نهائية.", "Online, but coverage is incomplete. The result below is not final."],
  coverageLocal: ["الفحص من الجدول المحلي بس، من غير أي اتصال بخدمات خارجية.", "Built-in table only, with no call to any outside service."],
  coverageUnknown: ["الفحص أونلاين مش اتعمل: الأسماء اللي كتبتها مش معروفة عند RxNorm، فمفيش نشرة اتقارنت. اكتب الاسم العام بالإنجليزي (مثلًا metformin).", "The online check did not run: RxNorm does not know the names you typed, so no label was compared. Type the generic English name (for example metformin)."],
  coverageCached: ["النتيجة دي من نسخة محفوظة على الجهاز من {time}، مش فحص جديد. لو عايز نتيجة محدّثة اضغط افحص تاني وانت متصل بالنت.", "This result comes from a copy saved on your device on {time}; it is not a fresh check. Run it again while connected for an up-to-date result."],
  cachedNote: ["مفيش اتصال بالخدمات دلوقتي، فبنعرض آخر نشرة محفوظة بدل ما نعرض نتيجة فاضية.", "The services are unreachable right now, so the last saved label is shown instead of an empty result."],
  bannerPartial: ["الفحص ناقص: مش كل الأدوية اتراجعت، فمفيش نتيجة نهائية. غياب التنبيه مش معناه إن مفيش تداخل.", "This check is incomplete: not every medicine was reviewed, so there is no final answer. No warning does not mean there is no interaction."],
  partialNote: ["ناقص {count} اسم من الفحص: الخدمة مرجّعتش نشرة ليهم أو مقدرناش نحدد الاسم. جرّب تاني بعد شوية أو اسأل الصيدلي.", "{count} name(s) were not covered: the service returned no label for them or we could not pin the name down. Try again later or ask a pharmacist."],
  bannerNone: ["مفيش تداخلات معروفة في الفحص المبدئي. ده مش نفي نهائي: اسأل الصيدلي لو في أي شك أو لو بتاخد مكملات وأعشاب.", "No known interactions in this initial check. That is not proof: ask a pharmacist if you have any doubt or take supplements or herbs."],
  fromLabel: ["من نشرة الدواء (FDA)", "From the FDA label"],
  unresolved: ["الأسماء دي مش عرفنا نحددها بدقة: {names}. اكتب الاسم العام بالإنجليزي (مثلًا metformin) للنتيجة الأدق.", "We could not pin down these names: {names}. Type the generic English name (for example metformin) for a better result."],
  sources: ["المصادر", "Sources"],
  sourcesBody: ["أسماء المواد الفعّالة من RxNorm (المكتبة الوطنية الأمريكية للطب). نصوص التداخلات من قسم Drug Interactions في نشرات الأدوية المعتمدة عند FDA عن طريق openFDA. الجدول المحلي مبني على نفس النشرات.", "Ingredient names come from RxNorm (U.S. National Library of Medicine). Interaction text comes from the Drug Interactions section of FDA-approved labels through openFDA. The built-in table is based on the same labels."],
  checked: ["آخر فحص: {time} · {count} دوا", "Last check: {time} · {count} medicines"],
  localBadge: ["جدول محلي", "Built-in table"],
  onlineBadge: ["فحص أونلاين", "Online check"],
  onlinePartial: ["فحص أونلاين · تغطية ناقصة", "Online check · partial coverage"],
  noMeds: ["لسه مفيش أدوية مسجلة.", "No medications saved yet."],
  quote: ["من النشرة: ", "From the label: "],
} as const;
const en = (): 0 | 1 => (getLocale() === "en" ? 1 : 0);
function tx(key: keyof typeof S, values: Record<string, string | number> = {}): string {
  return S[key][en()].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ""));
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

interface DrugCache { [name: string]: { ingredients: string[]; at: number; v?: number } }
interface LabelCache { [ingredient: string]: { text: string; at: number } }

function readCache<T extends object>(key: string): T {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as T) : ({} as T);
  } catch { return {} as T; }
}
function writeCache(key: string, value: object): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* التخزين ممتلئ: الفحص بيكمل من غير كاش */ }
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(9_000), headers: { Accept: "application/json" } });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch { return null; }
}

interface ResolvedDrug { ingredients: string[]; resolved: boolean; cachedAt: number | null }

/** الاسم اللي كتبه المستخدم → أسماء المواد الفعّالة حسب RxNorm (مع كاش 30 يوم) */
async function resolveDrug(name: string): Promise<ResolvedDrug> {
  const cache = readCache<DrugCache>(DRUG_CACHE_KEY);
  const key = name.trim().toLowerCase();
  const cached = cache[key];
  if (cached && cached.v === CACHE_VERSION && Date.now() - cached.at < CACHE_TTL) return { ingredients: cached.ingredients, resolved: true, cachedAt: cached.at };
  const fallback = genericName(name);
  // RxNorm مالوش أسماء بالعربي، وأي استعلام بحروف مش لاتينية بيرجع أدوية مالهاش علاقة بالاسم
  // اللي اتكتب (باراسيتامول ووارفارين بيرجعوا نفس النتيجة)، فبنعتبرها أسماء مش معروفة.
  if (!/[a-z]/i.test(fallback)) return { ingredients: [fallback], resolved: false, cachedAt: null };
  // search=0 يعني مطابقة الاسم نفسه (مع المرادفات المعتمدة زي paracetamol ← acetaminophen)،
  // مش بحث تقريبي: البحث التقريبي (search=2) بيرجّع أول نتيجة حتى لو دوا تاني خالص.
  const ids = await getJson<{ idGroup?: { rxnormId?: string[] } }>(
    `https://rxnav.nlm.nih.gov/REST/rxcui.json?name=${encodeURIComponent(fallback)}&search=0`,
  );
  const rxcui = ids?.idGroup?.rxnormId?.[0];
  if (!rxcui) return { ingredients: [fallback], resolved: false, cachedAt: null };
  const [props, related] = await Promise.all([
    getJson<{ properties?: { name?: string } }>(`https://rxnav.nlm.nih.gov/REST/rxcui/${rxcui}/properties.json`),
    getJson<{ relatedGroup?: { conceptGroup?: { conceptProperties?: { name?: string }[] }[] } }>(
      `https://rxnav.nlm.nih.gov/REST/rxcui/${rxcui}/related.json?tty=IN`,
    ),
  ]);
  const ingredients = (related?.relatedGroup?.conceptGroup ?? [])
    .flatMap((group) => (group.conceptProperties ?? []).map((item) => (item.name ?? "").toLowerCase()))
    .filter((item) => item.length > 2);
  const list = ingredients.length ? ingredients : [(props?.properties?.name ?? fallback).toLowerCase()];
  cache[key] = { ingredients: list, at: Date.now(), v: CACHE_VERSION };
  writeCache(DRUG_CACHE_KEY, cache);
  return { ingredients: list, resolved: true, cachedAt: null };
}

// openFDA بيرجّع مصفوفة نصوص، ولو رجّع نص مفرد بنتعامل معاه زي ما هو
function labelText(value: string[] | string | undefined): string {
  if (Array.isArray(value)) return value.join(" ");
  return typeof value === "string" ? value : "";
}

/** قسم التداخلات من نشرة الدواء الرسمية */
async function fetchLabel(ingredient: string): Promise<{ text: string; cachedAt: number | null }> {
  const cache = readCache<LabelCache>(LABEL_CACHE_KEY);
  const cached = cache[ingredient];
  if (cached && Date.now() - cached.at < CACHE_TTL) return { text: cached.text, cachedAt: cached.at };
  const query = encodeURIComponent(`openfda.generic_name:"${ingredient}"`);
  const data = await getJson<{ results?: { drug_interactions?: string[] | string }[] }>(
    `https://api.fda.gov/drug/label.json?search=${query}&limit=3`,
  );
  const text = (data?.results ?? [])
    .map((row) => labelText(row.drug_interactions))
    .find((value) => value.length > 60) ?? "";
  cache[ingredient] = { text: text.slice(0, MAX_LABEL_CHARS), at: Date.now() };
  writeCache(LABEL_CACHE_KEY, cache);
  return { text: text.slice(0, MAX_LABEL_CHARS), cachedAt: null };
}

interface RunState {
  findings: Finding[];
  unresolved: string[];
  online: boolean;
  /** تغطية الفحص ناقصة: في أدوية أو نشرة مش عرفنا نراجعها */
  partial: boolean;
  /** كام اسم فات من الفحص */
  gap: number;
  /** كل الأدوية اللي اتكتبت أسماء مش معروفة، فمفيش نشرة اتقارنت أصلًا */
  namesUnknown: boolean;
  at: number;
  count: number;
  /** آخر نشرة/اسم اتقرا من النسخة المحفوظة بدل الشبكة (أو إحنا offline) */
  cachedAt: number | null;
}

let lastRun: RunState | null = null;
let running = false;

function drugRefs(): DrugRef[] {
  return readMedications().map((med) => ({ id: med.id, name: med.name, ingredients: [genericName(med.name)] }));
}

function levelChip(level: Finding["level"]): HTMLElement {
  const chip = el("span", "module-chip", tx(level === "high" ? "high" : level === "moderate" ? "moderate" : "mention"));
  chip.dataset.level = level;
  return chip;
}

function findingCard(finding: Finding): HTMLElement {
  const card = el("article", "module-finding");
  card.dataset.level = finding.level;
  const head = el("div", "module-finding-head");
  head.append(levelChip(finding.level), el("b", "", `${finding.aName} + ${finding.bName}`));
  card.append(head);
  if (finding.note) card.append(el("p", "", finding.note[getLocale()]));
  if (finding.quote) {
    const quote = el("blockquote", "module-quote");
    const label = el("span", "module-quote-label", tx("quote"));
    const body = el("span", "", finding.quote);
    body.setAttribute("dir", "ltr");
    quote.append(label, body);
    card.append(quote);
  }
  card.append(el("small", "module-source", finding.source));
  return card;
}

function renderResults(host: HTMLElement): void {
  host.replaceChildren();
  const meds = readMedications();
  if (meds.length < 2) { host.append(el("p", "hint", tx("needTwo"))); return; }
  const state = lastRun;
  if (!state) return;

  // حالة التغطية هي أول حاجة بتتقرا، قبل أي استنتاج عن التداخلات
  const coverage = el("p", "module-coverage");
  // نتيجة من النسخة المحفوظة مش فحص جديد: لازم تبان كده، مش كأنها أونلاين لايف
  const fromCache = state.online && state.cachedAt !== null;
  coverage.dataset.state = fromCache ? "cached" : state.online ? (state.partial ? "partial" : "online") : "local";
  coverage.textContent = fromCache
    ? tx("coverageCached", { time: new Date(state.cachedAt as number).toLocaleString(getLocale() === "en" ? "en-GB" : "ar-EG", { dateStyle: "medium", timeStyle: "short" }) })
    : state.online ? (state.partial ? tx("coveragePartial") : tx("coverageOnline"))
      : state.namesUnknown ? tx("coverageUnknown") : tx("coverageLocal");
  host.append(coverage);

  const summary = summarizeFindings(state.findings);
  // التغطية الناقصة حالة مستقلة: ممنوع تظهر كأنها "مفيش تداخلات"
  const incomplete = !state.online || state.partial;
  const banner = el("p", "module-banner");
  banner.dataset.level = summary.top ?? (incomplete ? "partial" : "none");
  banner.textContent =
    summary.top === "high" ? tx("bannerHigh")
      : summary.top === "moderate" ? tx("bannerModerate")
        : incomplete ? tx("bannerPartial")
          : tx("bannerNone");
  host.append(banner);

  if (state.findings.length) {
    const list = el("div", "module-findings");
    for (const finding of state.findings) list.append(findingCard(finding));
    host.append(list);
  }

  const badge = state.online ? (state.partial ? "onlinePartial" : "onlineBadge") : "localBadge";
  host.append(el("p", "module-note", `${tx(badge)} · ${tx("checked", {
    time: new Date(state.at).toLocaleTimeString(getLocale() === "ar" ? "ar-EG" : "en-US", { hour: "2-digit", minute: "2-digit" }),
    count: state.count,
  })}`));

  if (state.partial && state.gap > 0) host.append(el("p", "hint", tx("partialNote", { count: state.gap })));
  if (state.unresolved.length) host.append(el("p", "hint", tx("unresolved", { names: state.unresolved.join(", ") })));
  if (fromCache) host.append(el("p", "hint", tx("cachedNote")));
  if (!state.online && !state.namesUnknown) host.append(el("p", "hint", tx("localOnly")));
  host.append(el("p", "module-warning", tx("askPro")));
}

async function runCheck(status: HTMLElement, host: HTMLElement, button: HTMLButtonElement): Promise<void> {
  if (running) return;
  const meds = readMedications();
  if (meds.length < 2) { status.textContent = tx("needTwo"); return; }
  const consent = document.getElementById("interaction-consent") as HTMLInputElement | null;
  if (!consent?.checked) { status.textContent = tx("needConsent"); consent?.focus(); return; }

  running = true;
  button.disabled = true;
  status.textContent = tx("checking");

  const refs = drugRefs();
  const unresolved: string[] = [];
  const unknownIds = new Set<string>();
  const resolved: DrugRef[] = [];
  let online = true;
  // أقدم نسخة محفوظة اتستخدمت في الفحص ده: بيحدد إزاي نعرض التغطية
  let cachedAt: number | null = null;
  const noteCached = (at: number | null): void => { if (at !== null && (cachedAt === null || at < cachedAt)) cachedAt = at; };
  try {
    for (const [index, ref] of refs.entries()) {
      status.textContent = `${tx("checking")} ${index + 1}/${refs.length}`;
      const result = await resolveDrug(ref.name);
      noteCached(result.cachedAt);
      if (!result.resolved) { unresolved.push(ref.name); unknownIds.add(ref.id); }
      resolved.push({ ...ref, ingredients: result.ingredients });
    }

    // الفحص المحلي بيشتغل مهما كان، وبيتعرض فوق النتائج الأونلاين
    const localFindings = checkLocalPairs(resolved);
    const labels: Record<string, string> = {};
    // النشرات بتتجاب للأدوية اللي اتحددت بس: اسم مش معروف مش معناه نشرة ناقصة،
    // ده اسم اتعدّ مرة واحدة في gap تحت
    const checkable = resolved.filter((drug) => !unknownIds.has(drug.id));
    const wanted = ingredientsToFetch(checkable);
    const ingredients = wanted.slice(0, MAX_LABELS);
    for (const [index, ingredient] of ingredients.entries()) {
      status.textContent = `${tx("checking")} ${index + 1}/${ingredients.length}`;
      const label = await fetchLabel(ingredient);
      if (label.text) labels[ingredient] = label.text;
      noteCached(label.cachedAt);
      await new Promise((resolve) => setTimeout(resolve, 220)); // رفقًا بحدود الخدمة المجانية
    }
    const labelFindings = scanLabels(checkable, labels);
    online = ingredients.length > 0 && Object.keys(labels).length > 0;

    // أي نشرة مرجّعتش، أو أي اسم زيادة عن حد الخدمة، أو أي دوا مش عرفنا نحدده
    // بيخلي التغطية ناقصة، والنتيجة ما تتقريش كأنها كاملة
    const missingLabels = ingredients.filter((ingredient) => !labels[ingredient]).length;
    const skipped = wanted.length - ingredients.length;
    const gap = missingLabels + skipped + unresolved.length;
    const partial = !online || gap > 0;

    const namesUnknown = unresolved.length === refs.length;
    const merged = mergeFindings([...localFindings, ...labelFindings]);
    // لو مفيش نت خالص، أي نتيجة جاية لازم تكون من النسخة المحفوظة حتى لو مفيش طلب اتصل
    lastRun = { findings: merged, unresolved, online, partial, gap, namesUnknown, at: Date.now(), count: resolved.length, cachedAt: navigator.onLine ? cachedAt : (cachedAt ?? Date.now()) };
  } catch (error) {
    console.warn("[interactions] online check failed", error);
    lastRun = { findings: checkLocalPairs(resolved.length ? resolved : drugRefs()), unresolved, online: false, partial: true, gap: refs.length, namesUnknown: false, at: Date.now(), count: refs.length, cachedAt: null };
    showToast(tx("localOnly"), 6000);
  } finally {
    running = false;
    button.disabled = false;
    status.textContent = "";
    renderResults(host);
  }
}

export function buildInteractionsPanel(): HTMLElement {
  const panel = el("section", "panel module-panel");
  panel.id = "med-interactions-panel";
  panel.append(el("h2", "", tx("title")), el("p", "hint", tx("intro")));

  const host = el("div", "module-results");
  const status = el("p", "hint");
  status.setAttribute("role", "status");

  const consentWrap = el("label", "cloud-consent");
  const checkbox = el("input");
  checkbox.type = "checkbox";
  checkbox.id = "interaction-consent";
  try { checkbox.checked = localStorage.getItem(CONSENT_KEY) === "1"; } catch { /* تجاهل */ }
  checkbox.onchange = () => {
    try {
      if (checkbox.checked) localStorage.setItem(CONSENT_KEY, "1");
      else localStorage.removeItem(CONSENT_KEY);
    } catch { /* تجاهل */ }
  };
  consentWrap.append(checkbox, el("span", "", tx("consent")));

  const button = el("button", "btn primary", tx("check"));
  button.type = "button";
  button.onclick = () => void runCheck(status, host, button);

  // الفحص المحلي بيتحسب فورًا (بدون شبكة) عشان المستخدم يشوف نتيجة من أول لحظة
  const refs = drugRefs();
  if (refs.length >= 2) {
    const local = checkLocalPairs(refs);
    lastRun = { findings: local, unresolved: [], online: false, partial: false, gap: 0, namesUnknown: false, at: Date.now(), count: refs.length, cachedAt: null };
  }

  panel.append(host, consentWrap, button, status);
  const sources = el("details", "disclosure");
  sources.append(el("summary", "", tx("sources")), el("p", "hint", tx("sourcesBody")));
  panel.append(sources);
  renderResults(host);
  return panel;
}
