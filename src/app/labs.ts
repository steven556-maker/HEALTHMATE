// تبويب التحاليل: صورة تقرير → قراءة نص → صفوف قابلة للتعديل → شرح كل تحليل ومقارنة بالمدى المطبوع.
// القراءة (OCR) بتشتغل في المتصفح من غير سيرفر ومن غير مفتاح API، والصورة نفسها مش بتطلع من الجهاز.
import { buildSeries, doctorQuestions, parseLabText, summarizeRows, testOf, trackableTests } from "../core/labs.ts";
import type { LabFlag, LabReport, LabRow } from "../core/labs.ts";
import { LAB_BY_ID } from "../data/lab-tests.ts";
import { getLocale } from "./i18n.ts";
import { notifyLocalDataChanged } from "./cloud-events.ts";
import { showToast } from "./ui.ts";

const KEY = "hm.labs.reports";

const S = {
  title: ["التحاليل", "Lab reports"],
  intro: ["ارفع صورة تقرير التحاليل، والتطبيق يقرا الأرقام ويشرح كل تحليل ويقارن بالمدى المكتوب في التقرير.", "Upload a lab report photo. The app reads the numbers, explains each test and compares it to the range printed on your report."],
  scan: ["صورة التقرير", "Report photo"],
  paste: ["أو الصق نص التقرير", "Or paste the report text"],
  pastePlaceholder: ["مثال: Hemoglobin 13.4 g/dL 13.0-17.0", "e.g. Hemoglobin 13.4 g/dL 13.0-17.0"],
  parse: ["اقرا التقرير", "Read report"],
  reading: ["بقرا الصورة…", "Reading the photo…"],
  readingHint: ["القراءة بتحصل على جهازك. الصورة مش بتطلع منه.", "Reading happens on your device. The photo never leaves it."],
  ocrFail: ["مش قادر أقرا الصورة. جرّب صورة أوضح أو الصق النص.", "Could not read the photo. Try a clearer image or paste the text."],
  nothing: ["مفيش أرقام واضحة في النص.", "No clear numbers in that text."],
  needsReview: ["مراجعة", "Check"],
  confirmUncertain: ["راجعت {count} سطر معلّم واتأكدت إنهم مطابقين للتقرير.", "I checked the {count} flagged line(s) against the report."],
  confirmFirst: ["لازم تأكد إنك راجعت الأسطر المعلّمة الأول.", "Confirm you checked the flagged lines first."],
  review: ["راجع الأرقام قبل الحفظ", "Check the numbers before saving"],
  reviewHint: ["القراءة الآلية ممكن تغلط. صحّح أي خانة غلط.", "Automatic reading can be wrong. Fix any field that looks off."],
  name: ["التحليل", "Test"],
  value: ["النتيجة", "Result"],
  unit: ["الوحدة", "Unit"],
  low: ["أقل مدى", "Low"],
  high: ["أعلى مدى", "High"],
  save: ["احفظ التقرير", "Save report"],
  saved: ["التقرير اتحفظ.", "Report saved."],
  date: ["تاريخ التحليل", "Report date"],
  reports: ["تقاريرك", "Your reports"],
  noReports: ["لسه مفيش تقارير محفوظة.", "No saved reports yet."],
  normal: ["في المدى", "In range"],
  highF: ["أعلى من المدى", "Above range"],
  lowF: ["أقل من المدى", "Below range"],
  unknownF: ["المدى مش مقروء", "Range not read"],
  remove: ["حذف", "Delete"],
  removed: ["التقرير اتحذف.", "Report deleted."],
  explain: ["إيه معناه", "What it means"],
  trend: ["التغيير عبر الوقت", "Change over time"],
  trendHint: ["نفس التحليل في أكتر من تقرير.", "The same test across more than one report."],
  questions: ["اسأل طبيبك", "Ask your doctor"],
  questionsHint: ["أسئلة جاهزة مبنية على الأرقام اللي بره المدى في تقريرك.", "Ready questions built from the results outside your printed range."],
  copy: ["انسخ الأسئلة", "Copy questions"],
  copied: ["الأسئلة اتنسخت.", "Questions copied."],
  disclaimer: ["ده شرح للتوعية ومقارنة بأرقام تقريرك، ومش تشخيص ولا بديل عن الطبيب. المدى بيختلف من معمل لمعمل.", "This is education and a comparison against your own report's numbers. It is not a diagnosis or a substitute for your doctor. Ranges differ between labs."],
  emptyRow: ["سطر مش مفهوم", "Unreadable line"],
  range: ["المدى", "range"],
  reportTitle: ["تقرير تحاليل", "Lab report"],
} as const;

const en = (): 0 | 1 => (getLocale() === "en" ? 1 : 0);
const tx = (key: keyof typeof S, values: Record<string, string | number> = {}): string =>
  S[key][en()].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ""));

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  return node;
}

function readReports(): LabReport[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    if (!Array.isArray(raw)) return [];
    return (raw as LabReport[]).filter((report) => report && typeof report.id === "string" && Array.isArray(report.rows));
  } catch {
    return [];
  }
}
function writeReports(reports: LabReport[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(reports));
    notifyLocalDataChanged();
  } catch {
    showToast(tx("nothing"));
  }
}

const flagText = (flag: LabFlag): string => tx(flag === "high" ? "highF" : flag === "low" ? "lowF" : flag === "normal" ? "normal" : "unknownF");

/** تحميل مكتبة القراءة عند أول استخدام بس (مش جزء من التطبيق، عشان التحميل الأول يفضل خفيف) */
type Ocr = { recognize: (image: Blob | string, lang: string, options?: { logger?: (message: { status: string; progress: number }) => void }) => Promise<{ data: { text: string } }> };
let ocrPromise: Promise<Ocr> | null = null;
function loadOcr(): Promise<Ocr> {
  if (ocrPromise) return ocrPromise;
  ocrPromise = new Promise<Ocr>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
    script.onload = () => {
      const api = (window as unknown as { Tesseract?: Ocr }).Tesseract;
      if (api) resolve(api);
      else reject(new Error("no tesseract"));
    };
    script.onerror = () => reject(new Error("cdn"));
    document.head.append(script);
  });
  return ocrPromise;
}

/** رسم بسيط لتحليل واحد عبر التقارير */
function trendChart(reportList: LabReport[], testId: string): SVGSVGElement | null {
  const points = buildSeries(reportList, testId);
  if (points.length < 2) return null;
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || Math.abs(max) || 1;
  const width = 320;
  const height = 96;
  const chart = svg("svg", { viewBox: `0 0 ${width} ${height + 18}`, class: "labs-chart", role: "img", "aria-label": tx("trend") });
  const step = points.length > 1 ? (width - 24) / (points.length - 1) : 0;
  const yOf = (value: number): number => 8 + (1 - (value - min) / span) * (height - 16);
  const line = points.map((point, index) => `${(12 + index * step).toFixed(1)},${yOf(point.value).toFixed(1)}`).join(" ");
  chart.append(svg("polyline", { points: line, class: "labs-chart-line" }));
  points.forEach((point, index) => {
    const dot = svg("circle", { cx: 12 + index * step, cy: yOf(point.value), r: 3.4, class: "labs-chart-dot" });
    dot.dataset.flag = point.flag;
    chart.append(dot);
    const label = svg("text", { x: 12 + index * step, y: height + 14, "text-anchor": "middle", class: "labs-chart-axis" });
    label.textContent = point.date.slice(5);
    chart.append(label);
  });
  return chart;
}

function rowCard(row: LabRow): HTMLElement {
  const card = el("div", "labs-row");
  card.dataset.flag = row.flag;
  const head = el("div", "labs-row-head");
  const test = testOf(row);
  head.append(el("b", "", test ? (en() ? test.en : test.ar) : row.name));
  head.append(el("span", "labs-flag", flagText(row.flag)));
  if (row.confidence === "low") head.append(el("span", "labs-confidence", tx("needsReview")));
  card.append(head);
  const range = row.low !== null && row.high !== null ? `${row.low} - ${row.high}` : row.high !== null ? `< ${row.high}` : row.low !== null ? `> ${row.low}` : "—";
  const value = el("p", "labs-value");
  const amount = el("b", "", `${row.value ?? "—"} ${row.unit}`);
  amount.setAttribute("dir", "ltr"); // الأرقام والوحدة تتقرا من الشمال لليمين حتى في واجهة عربي
  const rangeBox = el("span", "labs-range", `${tx("range")}: `);
  const rangeText = el("span", "", range);
  rangeText.setAttribute("dir", "ltr");
  rangeBox.append(rangeText);
  value.append(amount, rangeBox);
  card.append(value);
  if (test) card.append(el("p", "hint", test.about[en()]));
  // السطر الأصلي زي ما اتقرا، عشان أي قراءة غلط تبان
  const raw = el("small", "labs-raw", row.raw);
  raw.setAttribute("dir", "auto");
  card.append(raw);
  return card;
}

function reportCard(report: LabReport, onChange: () => void): HTMLElement {
  const card = el("article", "panel labs-report");
  const head = el("div", "labs-report-head");
  const title = el("div");
  title.append(el("b", "", report.title || tx("reports")), el("small", "", report.date));
  const summary = summarizeRows(report.rows);
  const stats = el("div", "labs-counts");
  stats.append(
    el("span", "labs-count", `${summary.normal} ${tx("normal")}`),
    el("span", "labs-count", `${summary.high} ${tx("highF")}`),
    el("span", "labs-count", `${summary.low} ${tx("lowF")}`),
  );
  head.append(title, stats);
  card.append(head);
  for (const row of report.rows) card.append(rowCard(row));

  const questions = doctorQuestions(report.rows, { ar: en() === 0, date: report.date });
  if (questions.length) {
    const block = el("details", "labs-questions");
    block.append(el("summary", "", `${tx("questions")} (${questions.length})`));
    block.append(el("p", "hint", tx("questionsHint")));
    const list = el("ul");
    for (const question of questions) list.append(el("li", "", question));
    block.append(list);
    const copy = el("button", "btn", tx("copy"));
    copy.type = "button";
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(questions.join("\n"));
        showToast(tx("copied"));
      } catch {
        showToast(tx("nothing"));
      }
    };
    block.append(copy);
    card.append(block);
  }

  const remove = el("button", "btn danger", tx("remove"));
  remove.type = "button";
  remove.onclick = () => {
    writeReports(readReports().filter((item) => item.id !== report.id));
    showToast(tx("removed"));
    onChange();
  };
  card.append(remove);
  return card;
}

/** جدول مراجعة بعد القراءة: كل خانة قابلة للتعديل قبل الحفظ */
function reviewForm(rows: LabRow[], onSave: (date: string, rows: LabRow[]) => void): HTMLElement {
  const form = el("section", "panel labs-review");
  form.append(el("h3", "", tx("review")), el("p", "hint", tx("reviewHint")));
  const table = el("div", "labs-edit");
  const inputs: { name: HTMLInputElement; value: HTMLInputElement; unit: HTMLInputElement; low: HTMLInputElement; high: HTMLInputElement }[] = [];
  for (const row of rows) {
    const line = el("div", "labs-edit-row");
    const name = el("input"); name.value = row.name; name.setAttribute("aria-label", tx("name"));
    const value = el("input"); value.value = row.value === null ? "" : String(row.value); value.inputMode = "decimal"; value.setAttribute("aria-label", tx("value"));
    const unit = el("input"); unit.value = row.unit; unit.setAttribute("aria-label", tx("unit"));
    const low = el("input"); low.value = row.low === null ? "" : String(row.low); low.inputMode = "decimal"; low.setAttribute("aria-label", tx("low"));
    const high = el("input"); high.value = row.high === null ? "" : String(row.high); high.inputMode = "decimal"; high.setAttribute("aria-label", tx("high"));
    const box = (caption: string, input: HTMLInputElement): HTMLElement => {
      const label = el("label", "labs-edit-field");
      label.append(el("span", "", caption), input);
      return label;
    };
    line.append(box(tx("name"), name), box(tx("value"), value), box(tx("unit"), unit), box(tx("low"), low), box(tx("high"), high));
    table.append(line);
    inputs.push({ name, value, unit, low, high });
  }
  form.append(table);

  // أي سطر ثقته منخفضة لازم المستخدم يأكد إنه شافه قبل الحفظ
  const uncertain = rows.filter((row) => row.confidence === "low").length;
  let confirmed: HTMLInputElement | null = null;
  if (uncertain > 0) {
    const confirmRow = el("label", "cloud-consent");
    confirmed = el("input");
    confirmed.type = "checkbox";
    confirmRow.append(confirmed, el("span", "", tx("confirmUncertain", { count: uncertain })));
    form.append(confirmRow);
  }

  const date = el("input");
  date.type = "date";
  date.value = new Date().toISOString().slice(0, 10);
  const dateField = el("label", "field");
  dateField.append(el("span", "", tx("date")), date);
  form.append(dateField);
  const save = el("button", "btn primary", tx("save"));
  save.type = "button";
  save.onclick = () => {
    if (confirmed && !confirmed.checked) { showToast(tx("confirmFirst")); return; }
    const cleaned: LabRow[] = [];
    inputs.forEach((input, index) => {
      const source = rows[index];
      if (!source) return;
      const parsed = Number(input.value.value.replace(",", "."));
      const lowValue = Number(input.low.value.replace(",", "."));
      const highValue = Number(input.high.value.replace(",", "."));
      cleaned.push({
        name: input.name.value.trim() || source.name,
        testId: source.testId,
        value: Number.isFinite(parsed) ? parsed : null,
        unit: input.unit.value.trim(),
        low: Number.isFinite(lowValue) && input.low.value.trim() !== "" ? lowValue : null,
        high: Number.isFinite(highValue) && input.high.value.trim() !== "" ? highValue : null,
        flag: "unknown",
        // المدى اللي المستخدم بيكتبه بنفسه بيعلي الثقة، ومفيش هنا أي استنتاج تلقائي
        confidence: source.confidence === "high" || (source.testId !== null && (input.low.value.trim() !== "" || input.high.value.trim() !== "")) ? "high" : "low",
        raw: source.raw,
      });
    });
    if (!cleaned.length) return;
    onSave(date.value || new Date().toISOString().slice(0, 10), cleaned);
  };
  form.append(save);
  return form;
}

function recalcFlags(rows: LabRow[]): LabRow[] {
  return rows.map((row) => {
    let flag: LabFlag = "unknown";
    if (row.value !== null) {
      if (row.high !== null && row.value > row.high) flag = "high";
      else if (row.low !== null && row.value < row.low) flag = "low";
      else if (row.low !== null || row.high !== null) flag = "normal";
    }
    return { ...row, flag };
  });
}

export function renderLabs(): void {
  const host = document.getElementById("health-labs");
  if (!host) return;
  host.replaceChildren();

  const panel = el("section", "panel module-panel");
  panel.append(el("h2", "", tx("title")), el("p", "hint", tx("intro")));

  // اختيار صورة
  const fileField = el("label", "field");
  fileField.append(el("span", "", tx("scan")));
  const file = el("input");
  file.type = "file";
  file.accept = "image/*";
  fileField.append(file);
  const status = el("p", "hint");
  panel.append(fileField, status);

  // لصق نص (بديل لما القراءة تفشل)
  const pasteField = el("label", "field");
  pasteField.append(el("span", "", tx("paste")));
  const textarea = el("textarea");
  textarea.rows = 4;
  textarea.placeholder = tx("pastePlaceholder");
  pasteField.append(textarea);
  const parseButton = el("button", "btn", tx("parse"));
  parseButton.type = "button";
  pasteField.append(parseButton);
  panel.append(pasteField);

  const reviewHost = el("div");
  panel.append(reviewHost);

  const saveReport = (date: string, rows: LabRow[]): void => {
    const report: LabReport = { id: crypto.randomUUID(), date, title: tx("reportTitle"), rows: recalcFlags(rows) };
    writeReports([...readReports(), report].sort((a, b) => b.date.localeCompare(a.date)));
    showToast(tx("saved"));
    reviewHost.replaceChildren();
    renderLabs();
  };

  parseButton.onclick = () => {
    const rows = parseLabText(textarea.value);
    if (!rows.length) {
      showToast(tx("nothing"));
      return;
    }
    reviewHost.replaceChildren(reviewForm(rows, saveReport));
  };

  file.onchange = async () => {
    const chosen = file.files?.[0];
    if (!chosen) return;
    status.textContent = `${tx("reading")} ${tx("readingHint")}`;
    try {
      const ocr = await loadOcr();
      const result = await ocr.recognize(chosen, "eng+ara", {
        logger: (message) => {
          if (message.status === "recognizing text") status.textContent = `${tx("reading")} ${Math.round(message.progress * 100)}%`;
        },
      });
      const rows = parseLabText(result.data.text);
      if (!rows.length) {
        status.textContent = tx("ocrFail");
        textarea.value = result.data.text;
        return;
      }
      status.textContent = "";
      reviewHost.replaceChildren(reviewForm(rows, saveReport));
    } catch {
      status.textContent = tx("ocrFail");
    }
  };

  host.append(panel);

  const reports = readReports().sort((a, b) => b.date.localeCompare(a.date));
  const listPanel = el("section", "panel module-panel");
  listPanel.append(el("h3", "", tx("reports")));
  if (!reports.length) {
    listPanel.append(el("p", "hint", tx("noReports")));
  } else {
    for (const report of reports) listPanel.append(reportCard(report, () => renderLabs()));
    const trackable = trackableTests(reports).slice(0, 4);
    if (trackable.length) {
      const trendPanel = el("section", "panel module-panel");
      trendPanel.append(el("h3", "", tx("trend")), el("p", "hint", tx("trendHint")));
      for (const item of trackable) {
        const chart = trendChart(reports, item.testId);
        if (!chart) continue;
        const test = LAB_BY_ID.get(item.testId);
        const wrap = el("div", "labs-trend");
        wrap.append(el("b", "", test ? (en() ? test.en : test.ar) : item.testId), chart);
        trendPanel.append(wrap);
      }
      listPanel.append(trendPanel);
    }
  }
  host.append(listPanel);
  host.append(el("p", "hint", tx("disclaimer")));
}
