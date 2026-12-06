// لوحة الأدوية بواجهة React. نفس أرقام core/adherence.ts بالظبط، بس الشكل بقى كروت KPI
// كبيرة + عدّاد نصف دايرة + رسم يومي، زي مرجع التصميم اللي المستخدم بعته.
// التنسيق كله Tailwind (متثبت أصلًا في المشروع) + متغيرات tokens.css، فالوضع الليلي بيجي لوحده.
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { adherenceDays, adherenceStats, slotBreakdown, worstSlot } from "../../core/adherence.ts";
import type { AdherenceDay, SlotStat } from "../../core/adherence.ts";
import { csvCell } from "../../core/report.ts";
import { getLocale } from "../../app/i18n.ts";
import { readMedications } from "../../app/med-store.ts";
import { showToast } from "../../app/ui.ts";

type Range = 7 | 14 | 30;

const S = {
  eyebrow: ["HEALTHMATE · الأدوية", "HEALTHMATE · Medications"],
  title: ["لوحة الأدوية", "Medication dashboard"],
  live: ["من سجل جهازك", "From your device log"],
  r7: ["7 أيام", "7 days"],
  r14: ["14 يوم", "14 days"],
  r30: ["30 يوم", "30 days"],
  adherence: ["الالتزام", "Adherence"],
  missed: ["جرعات فايتة", "Missed doses"],
  streak: ["أيام متواصلة", "Days on track"],
  doses: ["جرعات اتاخدت", "Doses taken"],
  unitRate: ["%", "%"],
  unitDose: ["جرعة", "doses"],
  unitDay: ["يوم", "days"],
  prevWas: ["قبلها {value}", "before {value}"],
  prevNone: ["مفيش فترة قبلها", "no earlier period"],
  longest: ["أطول سلسلة {n} يوم", "Longest run {n} days"],
  gaugeTitle: ["الالتزام في الفترة", "Adherence this period"],
  gaugeGoal: ["الهدف {n}%", "Goal {n}%"],
  gaugeSub: ["{taken} من {total} جرعة", "{taken} of {total} doses"],
  daily: ["اليوم بيوم", "Day by day"],
  dailyNote: ["كل عمود يوم؛ الخط المتقطع هو الهدف", "One bar per day; the dashed line is the goal"],
  slots: ["انتظام المواعيد", "Reliability by time"],
  slotOf: ["{taken} من {total} · {pct}%", "{taken} of {total} · {pct}%"],
  worst: ["أكتر موعد بيتفوّت: {time}", "Most missed time: {time}"],
  share: ["مشاركة", "Share"],
  csv: ["CSV", "CSV"],
  reportTitle: ["تقرير انتظام الأدوية", "Medication adherence report"],
  reportRange: ["آخر {days} يوم", "Last {days} days"],
  reportRate: ["نسبة الالتزام: {rate}", "Adherence: {rate}"],
  reportTaken: ["جرعات اتاخدت: {taken} من {total}", "Doses taken: {taken} of {total}"],
  reportMissed: ["جرعات فايتة: {missed}", "Missed doses: {missed}"],
  reportStreak: ["أيام متواصلة ملتزم: {days}", "Days on track in a row: {days}"],
  copied: ["التقرير اتنسخ.", "Report copied."],
  emptyTitle: ["لسه مفيش أرقام", "No numbers yet"],
  noMeds: ["ضيف دوا بمواعيده الأول، وبعدها اللوحة هتعرض انتظامك.", "Add a medication with its times first, then this panel shows your adherence."],
  emptyBody: ["سجّل جرعة «تم» أو «فاتت» من القائمة فوق، واللوحة هتتعبّى لوحدها.", "Log a dose as taken or missed in the list above and this panel fills itself."],
  disclaimer: ["الأرقام للتوعية والمتابعة فقط، ومش بديل عن تعليمات الطبيب أو الصيدلي.", "These numbers are for awareness and tracking only, not a substitute for your doctor's or pharmacist's instructions."],
  emptyChart: ["مفيش جرعات مستحقة في الفترة دي", "No doses were due in this period"],
} as const;

const en = (): 0 | 1 => (getLocale() === "en" ? 1 : 0);
function tx(key: keyof typeof S, values: Record<string, string | number> = {}): string {
  return S[key][en()].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ""));
}

const pct = (rate: number | null): string => (rate === null ? "—" : `${Math.round(rate * 100)}`);
const GOAL = 0.8;

function rateOf(days: AdherenceDay[]): number | null {
  const total = days.reduce((sum, day) => sum + day.total, 0);
  const taken = days.reduce((sum, day) => sum + day.taken, 0);
  return total ? taken / total : null;
}
function shortDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(getLocale() === "ar" ? "ar-EG" : "en-US", { day: "numeric", month: "short" });
}
function weekday(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(getLocale() === "ar" ? "ar-EG" : "en-US", { weekday: "short" });
}

/** شريحة الفرق: سهم + رقم بس، والتفاصيل في السطر اللي تحتها */
function Chip({ current, previous, unit }: { current: number | null; previous: number | null; unit: "pt" | "count" }): ReactNode {
  if (current === null || previous === null) return null;
  const diff = unit === "pt" ? Math.round((current - previous) * 100) : Math.round(current - previous);
  if (Math.abs(diff) < (unit === "pt" ? 2 : 1)) return null;
  const up = diff > 0;
  // الجرعات الفايتة: الزيادة فيها وحشة، فالأخضر بيتقلب
  const good = unit === "pt" ? up : !up;
  const style: CSSProperties = good
    ? { background: "var(--accent-soft)", color: "var(--accent-text)" }
    : { background: "var(--danger-soft)", color: "var(--danger)" };
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums" style={style}>
      {up ? "▲" : "▼"} {Math.abs(diff)}
    </span>
  );
}

/** خط صغير جوه كارت الأرقام */
function Spark({ values }: { values: (number | null)[] }): ReactNode {
  const points = values.map((value, index) => {
    const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
    const y = 26 - (value ?? 0) * 22;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="h-7 w-full" aria-hidden="true">
      <polyline points={points.join(" ")} fill="none" stroke="var(--accent)" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** أعمدة صغيرة جوه الكارت (للجرعات الفايتة والأيام الكاملة) */
function MiniBars({ values, bad }: { values: number[]; bad?: boolean }): ReactNode {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-7 items-end gap-[2px]" aria-hidden="true">
      {values.map((value, index) => (
        <i
          key={index}
          className="flex-1 rounded-[2px]"
          style={{
            height: `${Math.max(2, (value / max) * 100)}%`,
            background: value === 0 ? "var(--line)" : bad ? "var(--danger)" : "var(--accent)",
            opacity: value === 0 ? 1 : 0.85,
          }}
        />
      ))}
    </div>
  );
}

function KpiCard({ label, value, unit, chip, caption, chart }: { label: string; value: string; unit: string; chip: ReactNode; caption: string; chart: ReactNode }): ReactNode {
  return (
    <article className="min-w-0 flex-1 rounded-[18px] border border-[color:var(--line)] bg-[var(--surface)] p-2.5">
      <span className="block text-[10px] text-[color:var(--muted)]">{label}</span>
      <div className="mt-1 flex items-baseline gap-1">
        <strong className="text-[24px] font-semibold leading-none tabular-nums text-[color:var(--ink)]">{value}</strong>
        <span className="text-[10px] text-[color:var(--muted)]">{unit}</span>
      </div>
      <div className="mt-1.5 flex items-center gap-1">
        {chip}
        <span className="truncate text-[10px] text-[color:var(--muted)]">{caption}</span>
      </div>
      <div className="mt-2">{chart}</div>
    </article>
  );
}

/** عدّاد نصف دايرة: القوس بيتحرك بحجم النسبة، وفيه شرطات صغيرة حواليه */
function Gauge({ rate }: { rate: number | null }): ReactNode {
  const value = rate === null ? 0 : Math.max(0, Math.min(1, rate));
  const ticks = Array.from({ length: 21 }, (_, index) => index / 20);
  return (
    <div className="relative mx-auto mt-2 w-full max-w-[260px]">
      <svg viewBox="0 0 200 118" className="w-full" role="img" aria-label={`${tx("gaugeTitle")}: ${pct(rate)}%`}>
        {ticks.map((tick) => {
          const angle = Math.PI * (1 - tick);
          const cx = 100 + Math.cos(angle) * 92;
          const cy = 100 - Math.sin(angle) * 92;
          const inner = 84;
          const x1 = 100 + Math.cos(angle) * inner;
          const y1 = 100 - Math.sin(angle) * inner;
          return <line key={tick} x1={x1} y1={y1} x2={cx} y2={cy} stroke="var(--line-strong)" strokeWidth={tick <= value ? 2 : 1} strokeLinecap="round" opacity={tick <= value ? 0.9 : 0.45} />;
        })}
        <path d="M 16 100 A 84 84 0 0 1 184 100" fill="none" stroke="var(--surface-muted)" strokeWidth="12" strokeLinecap="round" />
        <path
          d="M 16 100 A 84 84 0 0 1 184 100"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="12"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${(value * 100).toFixed(1)} 100`}
          className="transition-[stroke-dasharray] duration-700 ease-out"
        />
        <text x="100" y="88" textAnchor="middle" className="fill-[color:var(--ink)] text-[30px] font-semibold tabular-nums">{pct(rate)}<tspan className="text-[14px]">%</tspan></text>
      </svg>
    </div>
  );
}

function DailyChart({ days }: { days: AdherenceDay[] }): ReactNode {
  const due = days.filter((day) => day.rate !== null);
  if (!due.length) return <p className="py-6 text-center text-[12px] text-[color:var(--muted)]">{tx("emptyChart")}</p>;
  const labelEvery = days.length > 14 ? 7 : days.length > 7 ? 2 : 1;
  return (
    <div>
      <div className="relative flex h-[112px] items-end gap-[3px]">
        <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[color:var(--line-strong)]" style={{ bottom: `${GOAL * 100}%` }} />
        {days.map((day) => {
          const rate = day.rate;
          const color = rate === null ? "var(--line)" : rate >= GOAL ? "var(--accent)" : rate >= 0.5 ? "var(--warning)" : "var(--danger)";
          return (
            <div key={day.date} className="flex-1" title={`${shortDate(day.date)} · ${rate === null ? "—" : `${Math.round(rate * 100)}%`}`}>
              <i className="block rounded-t-[3px]" style={{ height: rate === null ? 2 : Math.max(4, rate * 100), background: color, opacity: rate === null ? 1 : 0.9 }} />
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex gap-[3px]">
        {days.map((day, index) => (
          <span key={day.date} className="flex-1 text-center text-[9px] text-[color:var(--muted)]">{index % labelEvery === 0 ? weekday(day.date) : ""}</span>
        ))}
      </div>
    </div>
  );
}

function SlotRows({ slots, worst }: { slots: SlotStat[]; worst: SlotStat | null }): ReactNode {
  return (
    <div className="mt-2 space-y-2.5">
      {slots.map((slot) => (
        <div key={slot.time}>
          <div className="flex items-center justify-between text-[11px]">
            <b className="tabular-nums text-[color:var(--ink)]">{slot.time}</b>
            <span className="tabular-nums text-[color:var(--muted)]">{tx("slotOf", { taken: slot.taken, total: slot.total, pct: Math.round(slot.rate * 100) })}</span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
            <i className="block h-full rounded-full" style={{ width: `${Math.round(slot.rate * 100)}%`, background: slot.rate >= GOAL ? "var(--accent)" : slot.rate >= 0.5 ? "var(--warning)" : "var(--danger)" }} />
          </div>
          {worst && worst.time === slot.time && <p className="mt-1 text-[10px] text-[color:var(--muted)]">{tx("worst", { time: slot.time })}</p>}
        </div>
      ))}
    </div>
  );
}

function downloadCsv(days: AdherenceDay[]): void {
  const header = ["date", "taken", "missed", "total", "percent"].map(csvCell).join(",");
  const body = days.map((day) => [day.date, day.taken, day.missed, day.total, day.rate === null ? "" : Math.round(day.rate * 100)].map(csvCell).join(","));
  const csv = `\uFEFF${[header, ...body].join("\r\n")}\r\n`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `healthmate-medications-${days.at(-1)?.date ?? "report"}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default function MedDashboard(): ReactNode {
  const [range, setRange] = useState<Range>(7);
  const [, bump] = useState(0);

  useEffect(() => {
    const update = () => bump((value) => value + 1);
    window.addEventListener("healthmate:refresh", update);
    window.addEventListener("healthmate:locale", update);
    // الجرعة بتتحول لـ"فاتت" لما ميعادها يعدّي، فبنعيد الحساب كل دقيقة من غير ما نلمس التخزين
    const timer = window.setInterval(update, 60_000);
    return () => {
      window.removeEventListener("healthmate:refresh", update);
      window.removeEventListener("healthmate:locale", update);
      window.clearInterval(timer);
    };
  }, []);

  const meds = readMedications();
  const now = new Date();
  // الفترة المختارة + الفترة اللي قبلها (للمقارنة في شرائح الفرق)
  const all = adherenceDays(meds, now, range * 2);
  const current = all.slice(range);
  const previous = all.slice(0, range);
  const stats = adherenceStats(current);
  const slots = slotBreakdown(meds, now, range);
  const worst = worstSlot(slots);
  const previousRate = rateOf(previous);
  const previousMissed = previous.reduce((sum, day) => sum + day.missed, 0);
  const rate = stats.rate;
  const missed = current.reduce((sum, day) => sum + day.missed, 0);

  if (!meds.length) {
    return (
      <section className="rounded-[20px] border border-[color:var(--line)] bg-[var(--surface)] p-4">
        <h2 className="text-[15px] font-semibold text-[color:var(--ink)]">{tx("emptyTitle")}</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-[color:var(--muted)]">{tx("noMeds")}</p>
      </section>
    );
  }

  const rangeLabel = current.length ? `${shortDate(current[0]!.date)} — ${shortDate(current.at(-1)!.date)}` : "";

  return (
    <section className="w-full min-w-0 rounded-[20px] border border-[color:var(--line)] bg-[var(--page)] p-3" aria-labelledby="med-dash-title">
      <header className="flex items-start justify-between gap-2 px-1">
        <div>
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[color:var(--muted)]">{tx("eyebrow")}</span>
          <h2 id="med-dash-title" className="mt-0.5 text-[17px] font-semibold leading-tight text-[color:var(--ink)]">{tx("title")}</h2>
        </div>
        <span className="mt-1 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[color:var(--line)] px-2 py-1 text-[10px] text-[color:var(--muted)]">
          <i className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--accent)" }} />
          {tx("live")}
        </span>
      </header>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex rounded-full bg-[var(--surface-muted)] p-0.5" role="tablist" aria-label={tx("title")}>
          {([7, 14, 30] as Range[]).map((option) => (
            <button
              key={option}
              type="button"
              role="tab"
              aria-selected={range === option}
              onClick={() => setRange(option)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${range === option ? "bg-[var(--surface)] text-[color:var(--ink)] shadow-[var(--shadow-sm)]" : "text-[color:var(--muted)]"}`}
            >
              {tx(option === 7 ? "r7" : option === 14 ? "r14" : "r30")}
            </button>
          ))}
        </div>
        <span className="text-[10px] tabular-nums text-[color:var(--muted)]">{rangeLabel}</span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <KpiCard
          label={tx("adherence")}
          value={pct(rate)}
          unit={tx("unitRate")}
          chip={<Chip current={rate} previous={previousRate} unit="pt" />}
          caption={previousRate === null ? tx("prevNone") : tx("prevWas", { value: `${pct(previousRate)}%` })}
          chart={<Spark values={current.map((day) => day.rate)} />}
        />
        <KpiCard
          label={tx("missed")}
          value={String(missed)}
          unit={tx("unitDose")}
          chip={<Chip current={missed} previous={previousMissed} unit="count" />}
          caption={tx("prevWas", { value: previousMissed })}
          chart={<MiniBars values={current.map((day) => day.missed)} bad />}
        />
        <KpiCard
          label={tx("streak")}
          value={String(stats.currentStreak)}
          unit={tx("unitDay")}
          chip={null}
          caption={tx("longest", { n: stats.longestStreak })}
          chart={<MiniBars values={current.map((day) => (day.rate === 1 ? 1 : 0))} />}
        />
      </div>

      <section className="mt-3 rounded-[18px] border border-[color:var(--line)] bg-[var(--surface)] p-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[12px] font-semibold text-[color:var(--ink)]">{tx("gaugeTitle")}</h3>
          <span className="text-[10px] text-[color:var(--muted)]">{tx("gaugeGoal", { n: Math.round(GOAL * 100) })}</span>
        </div>
        <Gauge rate={rate} />
        <div className="mt-1 flex items-center justify-center gap-1.5">
          <Chip current={rate} previous={previousRate} unit="pt" />
          <p className="text-[11px] tabular-nums text-[color:var(--muted)]">{tx("gaugeSub", { taken: stats.taken, total: stats.total })}</p>
        </div>
      </section>

      <section className="mt-3 rounded-[18px] border border-[color:var(--line)] bg-[var(--surface)] p-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[12px] font-semibold text-[color:var(--ink)]">{tx("daily")}</h3>
          <span className="text-[10px] text-[color:var(--muted)]">{tx("dailyNote")}</span>
        </div>
        <div className="mt-3">
          <DailyChart days={current} />
        </div>
      </section>

      {slots.length > 0 && (
        <section className="mt-3 rounded-[18px] border border-[color:var(--line)] bg-[var(--surface)] p-3">
          <h3 className="text-[12px] font-semibold text-[color:var(--ink)]">{tx("slots")}</h3>
          <SlotRows slots={slots} worst={worst} />
        </section>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          className="btn primary w-full whitespace-nowrap"
          onClick={async () => {
            const text = [
              tx("reportTitle"),
              tx("reportRange", { days: range }),
              tx("reportRate", { rate: `${pct(rate)}%` }),
              tx("reportTaken", { taken: stats.taken, total: stats.total }),
              tx("reportMissed", { missed }),
              tx("reportStreak", { days: stats.currentStreak }),
              "",
              tx("disclaimer"),
            ].join("\n");
            try {
              if (navigator.share) await navigator.share({ title: tx("reportTitle"), text });
              else {
                await navigator.clipboard.writeText(text);
                showToast(tx("copied"));
              }
            } catch {
              /* المستخدم لغى المشاركة */
            }
          }}
        >
          {tx("share")}
        </button>
        <button type="button" className="btn w-full whitespace-nowrap" onClick={() => downloadCsv(current)}>{tx("csv")}</button>
      </div>
      <p className="mt-2 px-1 text-[10px] leading-relaxed text-[color:var(--muted)]">{tx("disclaimer")}</p>
    </section>
  );
}

// الرسم مرة واحدة بس لكل وعاء؛ إعادة الرسم بتتم من جوّه React نفسه (أحداث التحديث).
const roots = new WeakMap<HTMLElement, Root>();

export function mountMedDashboard(host: HTMLElement): void {
  const existing = roots.get(host);
  if (existing) {
    existing.render(<MedDashboard />);
    return;
  }
  const root = createRoot(host);
  roots.set(host, root);
  root.render(<MedDashboard />);
}
