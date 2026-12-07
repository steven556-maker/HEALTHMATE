// واجهة العادات اليومية: تسجيل النوم/النشاط/المياه، تحليل، اكتشاف تغيّر النمط، وتقارير أسبوعية وشهرية.
// النوم بيتحفظ في hm.checkins (نفس الإدخال اليومي الموجود) والنشاط والمياه في hm.habits.
import {
  ACTIVITY_GOAL_MIN, CUP_ML, MIN_DAYS_FOR_REPORT, SLEEP_GOAL_MAX, SLEEP_GOAL_MIN, WATER_GOAL_ML,
  buildHabitDays, dateKeyOf, detectChanges, habitRows, habitStats, habitSuggestions,
} from "../core/habits.ts";
import type { HabitDay, HabitDayLog, SuggestionKey } from "../core/habits.ts";
import { csvCell } from "../core/report.ts";
import { getLocale } from "./i18n.ts";
import { store } from "./storage.ts";
import { showToast } from "./ui.ts";

const KEY = "hm.habits";

const S = {
  title: ["العادات اليومية", "Daily habits"],
  intro: ["سجّل نومك ونشاطك والمياه كل يوم، والتطبيق يوريك التغيّر في نمط حياتك باقتراحات عامة. الأرقام من جهازك.", "Log sleep, activity and water each day; the app shows how your routine is changing with general suggestions. Numbers come from this device."],
  sleep: ["نوم امبارح (ساعات)", "Sleep last night (hours)"],
  activity: ["نشاط النهارده (دقايق)", "Activity today (minutes)"],
  water: ["مياه النهارده", "Water today"],
  save: ["حفظ", "Save"],
  saved: ["اتحفظ.", "Saved."],
  invalid: ["راجع الرقم.", "Check the number."],
  cup: ["كوباية", "Cup"],
  addCup: ["+{ml} مل", "+{ml} ml"],
  undo: ["تصفير", "Reset"],
  week: ["آخر 7 أيام", "Last 7 days"],
  month: ["آخر 30 يوم", "Last 30 days"],
  hours: ["ساعة", "h"],
  minutes: ["دقيقة", "min"],
  liter: ["لتر", "L"],
  sleepTitle: ["النوم", "Sleep"],
  activityTitle: ["النشاط", "Activity"],
  waterTitle: ["المياه", "Water"],
  fullDays: ["أيام كاملة", "Full days"],
  goalsLine: ["الهدف العام: {sleep} ساعات نوم · {activity} دقيقة نشاط · {water} لتر مياه.", "General target: {sleep} hours sleep · {activity} min activity · {water} L water."],
  goalDays: ["{days} يوم وصلت الهدف", "{days} days hit the target"],
  changes: ["تغيّر في نمط حياتك", "Change in your routine"],
  changeUp: ["زيادة {points}% عن الفترة اللي قبلها", "Up {points}% from the previous period"],
  changeDown: ["نقص {points}% عن الفترة اللي قبلها", "Down {points}% from the previous period"],
  changeSame: ["ثابت تقريبًا.", "About the same."],
  changeNone: ["لسه محتاج بيانات أكتر للمقارنة.", "Need more data to compare."],
  suggestions: ["اقتراحات", "Suggestions"],
  report: ["التقرير", "Report"],
  share: ["مشاركة التقرير", "Share report"],
  csv: ["تصدير CSV", "Export CSV"],
  reportTitle: ["تقرير العادات", "Habits report"],
  reportPeriod: ["آخر {days} يوم", "Last {days} days"],
  reportSleep: ["متوسط النوم: {value} ساعة", "Average sleep: {value} h"],
  reportActivity: ["متوسط النشاط: {value} دقيقة", "Average activity: {value} min"],
  reportWater: ["متوسط المياه: {value} لتر", "Average water: {value} L"],
  reportDays: ["أيام وصلت الأهداف: نوم {sleep} · نشاط {activity} · مياه {water}", "Days hitting targets: sleep {sleep} · activity {activity} · water {water}"],
  copied: ["التقرير اتنسخ.", "Report copied."],
  noData: ["لسه مفيش بيانات كفاية. سجّل يومين تلاتة والتقرير هيبدأ يبان.", "Not enough data yet. Log two or three days and the report appears."],
  earlyTrend: ["سجّلت {days} من 7 أيام. متوسط النوم {sleep} ساعة، الحركة {activity} دقيقة، المياه {water} لتر. التحليل الكامل بيبدأ بعد {min} أيام.", "You logged {days} of the last 7 days. Average sleep {sleep} h, activity {activity} min, water {water} L. Full analysis starts after {min} days."],
  notMedical: ["اقتراحات عامة للتوعية مش نصيحة طبية، ولو عندك مرض مزمن أو بتاخد دوا اسأل طبيبك قبل ما تغيّر نمط حياتك.", "General awareness suggestions, not medical advice. If you have a chronic condition or take medication, ask your doctor before changing your routine."],
  suggestionsText: {
    sleepLow: ["متوسط نومك أقل من 7 ساعات. جرّب تنام وتصحى في نفس الميعاد كل يوم.", "Your sleep averages under 7 hours. Try the same bedtime and wake time daily."],
    sleepDrop: ["نومك قلّ عن الفترة اللي فاتت. شوف إيه اللي اتغيّر في مساءك.", "Your sleep dropped versus the previous period. Look at what changed in your evenings."],
    waterLow: ["شرب المياه قليل. حط إزازة مية جانبك واشرب مع كل وجبة.", "You are drinking little water. Keep a bottle nearby and drink with each meal."],
    activityLow: ["نشاطك اليومي قليل. 20 دقيقة مشي بتحسب، ومش لازم جيم.", "Your daily activity is low. A 20-minute walk counts, no gym needed."],
    activityDrop: ["نشاطك قلّ عن الفترة اللي فاتت. جرّب تمرين قصير من التمارين في التطبيق.", "Your activity dropped versus the previous period. Try a short workout from the app."],
    consistentSleep: ["مواعيد نومك ثابتة، وده بيساعد على راحة أحسن. كمّل كده.", "Your sleep times are steady, which helps you rest better. Keep it up."],
    logMore: ["سجّل 3 أيام على الأقل عشان التحليل يبان.", "Log at least 3 days for the analysis to show."],
    allGood: ["عاداتك في المدى العام. كمّل تسجيل عشان تشوف الاتجاه.", "Your habits are in a healthy range. Keep logging to see the trend."],
  } as Record<SuggestionKey, [string, string]>,
} as const;

type CopyKey = Exclude<keyof typeof S, "suggestionsText">;
const en = (): 0 | 1 => (getLocale() === "en" ? 1 : 0);
function tx(key: CopyKey, values: Record<string, string | number> = {}): string {
  return (S[key] as readonly [string, string])[en()].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ""));
}
const suggestionText = (key: SuggestionKey): string => S.suggestionsText[key][en()];
const habitKeyName = (key: "sleep" | "activity" | "water"): string =>
  key === "sleep" ? tx("sleepTitle") : key === "activity" ? tx("activityTitle") : tx("waterTitle");

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// البيانات جاية من الجهاز، فبناخد الحقول المعروفة بس ونسيب الباقي
const NUMERIC: (keyof HabitDayLog)[] = ["activityMinutes", "waterMl", "updatedAt"];

function readHabits(): Record<string, HabitDayLog> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const clean: Record<string, HabitDayLog> = {};
    for (const [day, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !entry || typeof entry !== "object") continue;
      const source = entry as Record<string, unknown>;
      const log: HabitDayLog = {};
      for (const field of NUMERIC) {
        const value = source[field];
        if (typeof value === "number" && Number.isFinite(value)) log[field] = value;
      }
      clean[day] = log;
    }
    return clean;
  } catch { return {}; }
}

function writeDay(date: string, patch: Partial<HabitDayLog>): void {
  const all = readHabits();
  all[date] = { ...(all[date] ?? {}), ...patch, updatedAt: Date.now() };
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    showToast(tx("invalid"));
    return;
  }
  window.dispatchEvent(new Event("healthmate:refresh"));
  showToast(tx("saved"));
  renderHabits();
}

const fmt = (value: number | null, unit: string, digits = 0): string => (value === null ? "—" : `${value.toFixed(digits)} ${unit}`);

function metricCard(label: string, value: string, detail: string): HTMLElement {
  const card = el("article", "module-metric");
  card.append(el("span", "module-metric-label", label), el("strong", "", value), el("small", "", detail));
  return card;
}

function weekGrid(days: HabitDay[]): HTMLElement {
  const wrap = el("div", "habit-week");
  const grid = el("div", "habit-days");
  for (const day of days) {
    const cell = el("div", "habit-day");
    const date = new Date(`${day.date}T00:00:00`);
    cell.append(el("b", "", date.toLocaleDateString(getLocale() === "ar" ? "ar-EG" : "en-US", { weekday: "short" })));
    const score = [
      day.sleepHours !== null && day.sleepHours >= SLEEP_GOAL_MIN,
      (day.activityMinutes ?? 0) >= ACTIVITY_GOAL_MIN,
      (day.waterMl ?? 0) >= WATER_GOAL_ML,
    ].filter(Boolean).length;
    cell.dataset.level = score >= 2 ? "ok" : score === 1 ? "warn" : "low";
    cell.append(el("span", "", `${score}/3`));
    grid.append(cell);
  }
  wrap.append(grid, el("p", "module-note", tx("goalsLine", { sleep: `${SLEEP_GOAL_MIN}-${SLEEP_GOAL_MAX}`, activity: ACTIVITY_GOAL_MIN, water: WATER_GOAL_ML / 1000 })));
  return wrap;
}

function reportText(days: HabitDay[], stats: ReturnType<typeof habitStats>): string {
  return [
    `${tx("reportTitle")} · ${tx("reportPeriod", { days: days.length })}`,
    tx("reportSleep", { value: stats.avgSleep === null ? "—" : stats.avgSleep.toFixed(1) }),
    tx("reportActivity", { value: stats.avgActivity === null ? "—" : Math.round(stats.avgActivity) }),
    tx("reportWater", { value: stats.avgWater === null ? "—" : (stats.avgWater / 1000).toFixed(1) }),
    tx("reportDays", { sleep: stats.sleepGoalDays, activity: stats.activityGoalDays, water: stats.waterGoalDays }),
    "",
    tx("notMedical"),
  ].join("\n");
}

function downloadCsv(days: HabitDay[]): void {
  const header = ["date", "sleep_hours", "activity_minutes", "water_ml"].map(csvCell).join(",");
  const body = habitRows(days).map((row) => [row.date, row.sleep ?? "", row.activity ?? "", row.water ?? ""].map(csvCell).join(","));
  const csv = `\uFEFF${[header, ...body].join("\r\n")}\r\n`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `healthmate-habits-${days.at(-1)?.date ?? "report"}.csv`;
  document.body.append(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function renderHabits(): void {
  const host = document.getElementById("health-habits");
  if (!host) return;
  host.replaceChildren();
  const now = new Date();
  const today = dateKeyOf(now);
  const habits = readHabits();
  const checkins = store.getCheckins();
  const days30 = buildHabitDays(checkins, habits, now, 30);
  const days7 = days30.slice(-7);
  const stats7 = habitStats(days7);
  const stats30 = habitStats(days30);
  const loggedToday = habits[today] ?? {};
  const checkinToday = checkins[today] ?? {};

  const panel = el("section", "panel module-panel");
  panel.append(el("h2", "", tx("title")), el("p", "hint", tx("intro")));

  const log = el("div", "habit-log");

  // النوم (بيتسجل في hm.checkins عشان يظهر في لوحة التقدم كمان)
  const sleepRow = el("div", "habit-row");
  const sleepHead = el("div", "habit-row-head");
  sleepHead.append(el("b", "", tx("sleep")), el("small", "", checkinToday.sleepHours ? `${checkinToday.sleepHours} ${tx("hours")}` : "—"));
  const sleepInput = el("input");
  sleepInput.type = "number"; sleepInput.min = "0"; sleepInput.max = "16"; sleepInput.step = "0.5"; sleepInput.inputMode = "decimal";
  sleepInput.value = checkinToday.sleepHours === undefined ? "" : String(checkinToday.sleepHours);
  const sleepSave = el("button", "btn", tx("save")); sleepSave.type = "button";
  sleepSave.onclick = () => {
    const hours = Number(sleepInput.value);
    if (!Number.isFinite(hours) || hours < 0 || hours > 16) { showToast(tx("invalid")); return; }
    store.saveCheckin(today, { ...(store.getCheckins()[today] ?? {}), sleepHours: hours });
    showToast(tx("saved"));
    renderHabits();
  };
  const sleepInputRow = el("div", "habit-input-row");
  sleepInputRow.append(sleepInput, sleepSave);
  sleepRow.append(sleepHead, sleepInputRow);
  log.append(sleepRow);

  // النشاط
  const activityRow = el("div", "habit-row");
  const activityHead = el("div", "habit-row-head");
  activityHead.append(el("b", "", tx("activity")), el("small", "", loggedToday.activityMinutes ? `${loggedToday.activityMinutes} ${tx("minutes")}` : "—"));
  const activityInput = el("input");
  activityInput.type = "number"; activityInput.min = "0"; activityInput.max = "600"; activityInput.step = "5"; activityInput.inputMode = "numeric";
  activityInput.value = loggedToday.activityMinutes === undefined ? "" : String(loggedToday.activityMinutes);
  const activitySave = el("button", "btn", tx("save")); activitySave.type = "button";
  activitySave.onclick = () => {
    const minutes = Number(activityInput.value);
    if (!Number.isFinite(minutes) || minutes < 0 || minutes > 600) { showToast(tx("invalid")); return; }
    writeDay(today, { activityMinutes: Math.round(minutes) });
  };
  const activityInputRow = el("div", "habit-input-row");
  activityInputRow.append(activityInput, activitySave);
  activityRow.append(activityHead, activityInputRow);
  log.append(activityRow);

  // المياه: 8 كوبايات (كل كوباية 250 مل)
  const waterRow = el("div", "habit-row");
  const waterHead = el("div", "habit-row-head");
  const waterMl = loggedToday.waterMl ?? 0;
  waterHead.append(el("b", "", tx("water")), el("small", "", `${(waterMl / 1000).toFixed(2)} ${tx("liter")}`));
  const cups = el("div", "habit-cups");
  for (let index = 1; index <= 8; index++) {
    const cup = el("button", "habit-cup", String(index));
    cup.type = "button";
    cup.setAttribute("aria-pressed", String(waterMl >= index * CUP_ML));
    cup.setAttribute("aria-label", `${index} ${tx("cup")}`);
    cup.onclick = () => writeDay(today, { waterMl: index * CUP_ML });
    cups.append(cup);
  }
  const waterActions = el("div", "habit-input-row");
  const addCup = el("button", "btn", tx("addCup", { ml: CUP_ML })); addCup.type = "button";
  addCup.onclick = () => writeDay(today, { waterMl: waterMl + CUP_ML });
  const reset = el("button", "btn", tx("undo")); reset.type = "button";
  reset.onclick = () => writeDay(today, { waterMl: 0 });
  waterActions.append(addCup, reset);
  waterRow.append(waterHead, cups, waterActions);
  log.append(waterRow);
  panel.append(log);

  if (stats30.loggedDays >= MIN_DAYS_FOR_REPORT) {
    const metrics = el("div", "module-metrics");
    metrics.append(
      metricCard(tx("sleepTitle"), fmt(stats7.avgSleep, tx("hours"), 1), tx("goalDays", { days: stats7.sleepGoalDays })),
      metricCard(tx("activityTitle"), fmt(stats7.avgActivity, tx("minutes")), tx("goalDays", { days: stats7.activityGoalDays })),
      metricCard(tx("waterTitle"), fmt(stats7.avgWater === null ? null : stats7.avgWater / 1000, tx("liter"), 1), tx("goalDays", { days: stats7.waterGoalDays })),
      metricCard(tx("fullDays"), `${stats7.fullDays}/7`, tx("week")),
    );
    panel.append(el("h3", "", tx("week")), metrics, weekGrid(days7));

    const changes = detectChanges(days30);
    const changeList = el("div", "module-results");
    changeList.append(el("h3", "", tx("changes")));
    const shown = changes.filter((change) => change.direction !== "same");
    if (!shown.length) changeList.append(el("p", "module-note", changes.some((change) => change.delta === null) ? tx("changeNone") : tx("changeSame")));
    for (const change of shown) {
      const line = el("p", "habit-change");
      line.dataset.dir = change.direction;
      const points = Math.round(Math.abs(change.delta ?? 0) * 100);
      line.textContent = `${habitKeyName(change.key)}: ${tx(change.direction === "up" ? "changeUp" : "changeDown", { points })}`;
      changeList.append(line);
    }
    panel.append(changeList);

    const suggestions = el("div", "habit-suggestions");
    suggestions.append(el("h3", "", tx("suggestions")));
    for (const key of habitSuggestions(days30, stats30)) {
      const card = el("article", "habit-suggestion");
      card.append(el("p", "", suggestionText(key)));
      suggestions.append(card);
    }
    panel.append(suggestions);

    const actions = el("div", "actions");
    const share = el("button", "btn", tx("share")); share.type = "button";
    share.onclick = async () => {
      const text = reportText(days7, stats7);
      try {
        if (navigator.share) await navigator.share({ title: tx("reportTitle"), text });
        else { await navigator.clipboard.writeText(text); showToast(tx("copied")); }
      } catch { /* المستخدم لغى المشاركة */ }
    };
    const csv = el("button", "btn", tx("csv")); csv.type = "button";
    csv.onclick = () => downloadCsv(days30);
    actions.append(share, csv);
    panel.append(el("h3", "", tx("report")), actions, el("p", "hint", tx("notMedical")));
  } else if (stats30.loggedDays > 0) {
    // أول ما يبقى فيه تسجيل واحد، بنعرض رسم الأسبوع وجملة الاتجاه بدل نص فاضي
    panel.append(el("h3", "", tx("week")), weekGrid(days7));
    panel.append(el("p", "hint", tx("earlyTrend", {
      days: stats7.loggedDays,
      sleep: stats7.avgSleep === null ? "—" : stats7.avgSleep.toFixed(1),
      activity: stats7.avgActivity === null ? "—" : Math.round(stats7.avgActivity),
      water: stats7.avgWater === null ? "—" : (stats7.avgWater / 1000).toFixed(1),
      min: MIN_DAYS_FOR_REPORT,
    })));
    panel.append(el("p", "hint", tx("noData")));
  } else {
    panel.append(el("p", "hint", tx("noData")));
  }

  host.append(panel);
}
