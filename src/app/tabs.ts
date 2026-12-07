// تحميل التبويبات عند الطلب: الشاشة الأولى بتحمّل الشل وشاشة التمرين بس،
// وكل تبويب تاني (الأكل، الأدوية، الصحة، التقدم، المساعد) بيتحمّل أول ما المستخدم يفتحه.
// كده تحميل التمرين ما بيجيبش كود التحاليل والإسعافات والأدوية معاه.
// الشكل ده متكرر هنا بنفس حقول progress.ts، عشان الملف يشتغل لوحده من غير ما يعتمد على ترتيب الرفع
export type ProgressActions = {
  backToPicker: () => void;
  startSession: () => Promise<void>;
  endSession: (showSummary: boolean) => void;
  // نفس توقيع progress.ts بالظبط (any هنا مقصود عشان الأنواع تتحول من غير تعارض)
  activate: (session: any) => void;
  getSession: () => any;
};

export type Tab = "workout" | "progress" | "food" | "medications" | "health" | "assistant";

export const TABS: readonly Tab[] = ["workout", "progress", "food", "medications", "health", "assistant"];

/** دالة رسم التبويب بعد ما الموديول يتحمّل ويتظبط */
type Renderer = () => void;

// كل تبويب بيتحمّل مرة واحدة، ووعد واحد بيتشارك بين كل الطلبات
const pending = new Map<Tab, Promise<Renderer>>();

function load(tab: Tab, actions: ProgressActions): Promise<Renderer> {
  const cached = pending.get(tab);
  if (cached) return cached;
  let job: Promise<Renderer>;
  switch (tab) {
    case "progress":
      job = import("./progress.ts").then((m) => { m.initProgress(actions); return m.renderProgress; });
      break;
    case "food":
      job = import("./food.ts").then((m) => m.renderFoodCard);
      break;
    case "medications":
      job = import("./medications.ts").then((m) => { m.initMedications(); return m.renderMedications; });
      break;
    case "health":
      job = import("./health-hub.ts").then((m) => { m.initHealthHub(); return m.renderHealth; });
      break;
    case "assistant":
      job = import("./assistant.ts").then((m) => { m.initAssistant(); return () => { /* الشاشة بترسم نفسها */ }; });
      break;
    default:
      job = Promise.resolve(() => { /* شاشة التمرين مش هنا */ });
  }
  pending.set(tab, job);
  // لو التحميل فشل (شبكة قطعت أول مرة) بنشيل الوعد عشان المحاولة الجاية تعيد
  job.catch(() => pending.delete(tab));
  return job;
}

/** بترجّع دالة رسم التبويب، وبتفتح الموديول أول مرة بس */
export function tabRenderer(tab: Tab, actions: ProgressActions): Promise<Renderer> {
  return load(tab, actions);
}
