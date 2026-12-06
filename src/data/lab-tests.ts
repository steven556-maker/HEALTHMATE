// كتالوج التحاليل الشائعة: اسم عربي وإنجليزي، مرادفات (عشان نطابق اللي مكتوب في تقرير المعمل)،
// وشرح قصير لكل تحليل. الشرح توعية عامة، مش تشخيص.
//
// المصدر: MedlinePlus (المكتبة الوطنية للطب في أمريكا) — صفحة التحاليل:
// https://medlineplus.gov/lab-tests/
// المدى المرجعي مش بنخزنه هنا: بنستخدم المدى المطبوع في تقرير المعمل نفسه،
// لأن المدى بيختلف من معمل لمعمل ومن جهاز لجهاز.
export interface LabTest {
  id: string;
  en: string;
  ar: string;
  /** أسماء واختصارات بتظهر في التقارير */
  aliases: string[];
  /** الوحدة الشائعة، للعرض بس */
  unit?: string;
  /** [عربي، إنجليزي] */
  about: [string, string];
}

export const LAB_TESTS: LabTest[] = [
  {
    id: "hemoglobin", en: "Hemoglobin", ar: "الهيموجلوبين", aliases: ["hgb", "hb", "haemoglobin"], unit: "g/dL",
    about: ["البروتين اللي بيحمل الأكسجين في الدم. الرقم المنخفض بيرتبط بالأنيميا، والعالي بالجفاف أو أسباب تانية.", "The protein that carries oxygen in your blood. Low values relate to anemia, high values to dehydration or other causes."],
  },
  {
    id: "hematocrit", en: "Hematocrit", ar: "الهيماتوكريت", aliases: ["hct", "pcv", "packed cell volume"], unit: "%",
    about: ["نسبة خلايا الدم الحمراء من حجم الدم. بتتقرأ مع الهيموجلوبين عادة.", "The share of your blood made of red cells. Usually read together with hemoglobin."],
  },
  {
    id: "rbc", en: "Red blood cells", ar: "كريات الدم الحمراء", aliases: ["rbc", "red blood cell count", "erythrocytes"], unit: "10^3/uL",
    about: ["عدد كريات الدم الحمراء في وحدة حجم. بيتأثر بالأنيميا وفقد السوائل.", "How many red cells you have per volume. Affected by anemia and fluid loss."],
  },
  {
    id: "wbc", en: "White blood cells", ar: "كريات الدم البيضاء", aliases: ["wbc", "white blood cell count", "leukocytes", "tlc"], unit: "10^3/uL",
    about: ["خلايا المناعة. العدد بيرتفع مع العدوى أو الالتهاب وبيقل مع أسباب مختلفة.", "Immune cells. The count rises with infection or inflammation and can fall for other reasons."],
  },
  {
    id: "platelets", en: "Platelets", ar: "الصفائح الدموية", aliases: ["plt", "platelet count", "thrombocytes"], unit: "10^3/uL",
    about: ["الخلايا اللي بتساعد الدم يتجلط. الرقم المنخفض بيزود الميل للنزيف.", "Cells that help blood clot. A low count raises bleeding risk."],
  },
  {
    id: "mcv", en: "MCV", ar: "متوسط حجم الكرية", aliases: ["mcv", "mean corpuscular volume"], unit: "fL",
    about: ["متوسط حجم كرية الدم الحمراء. بيساعد في تمييز أنواع الأنيميا.", "Average red cell size. Helps tell types of anemia apart."],
  },
  {
    id: "fasting-glucose", en: "Fasting glucose", ar: "سكر صائم", aliases: ["fasting glucose", "fbs", "fbg", "fasting blood sugar", "glucose fasting", "سكر صائم"], unit: "mg/dL",
    about: ["سكر الدم بعد صيام. من أهم أرقام متابعة السكري.", "Blood sugar after fasting. A key number in diabetes follow-up."],
  },
  {
    id: "hba1c", en: "HbA1c", ar: "الهيموجلوبين السكري", aliases: ["hba1c", "a1c", "glycated hemoglobin", "glycosylated hemoglobin", "hemoglobin a1c"], unit: "%",
    about: ["متوسط سكر الدم على آخر شهرين لثلاثة. بيعكس انتظام السكر أكتر من قراءة يوم واحد.", "Your average blood sugar over the last two to three months, steadier than a single reading."],
  },
  {
    id: "creatinine", en: "Creatinine", ar: "الكرياتينين", aliases: ["creatinine", "s.creatinine", "serum creatinine"], unit: "mg/dL",
    about: ["فضلات بتطلع من العضلات وبتتشال بالكلى. الرقم بيساعد في تقييم وظايف الكلى.", "A waste from muscle that your kidneys clear. Used to assess kidney function."],
  },
  {
    id: "urea", en: "Urea", ar: "اليوريا", aliases: ["urea", "bun", "blood urea nitrogen", "blood urea"], unit: "mg/dL",
    about: ["فضلات من تكسير البروتين. بتتأثر بوظايف الكلى والسوائل والأكل.", "A waste from protein breakdown. Affected by kidney function, fluids and diet."],
  },
  {
    id: "egfr", en: "eGFR", ar: "معدل الترشيح", aliases: ["egfr", "gfr", "estimated gfr"], unit: "mL/min",
    about: ["تقدير لكفاءة ترشيح الكلى، بيتحسب من الكرياتينين والسن والنوع.", "An estimate of how well your kidneys filter, calculated from creatinine, age and sex."],
  },
  {
    id: "uric-acid", en: "Uric acid", ar: "حمض اليوريك", aliases: ["uric acid", "urate"], unit: "mg/dL",
    about: ["ناتج تكسير البيورين. الارتفاع بيرتبط بالنقرس وحصاوي الكلى.", "A breakdown product of purines. High values relate to gout and kidney stones."],
  },
  {
    id: "total-cholesterol", en: "Total cholesterol", ar: "الكوليسترول الكلي", aliases: ["total cholesterol", "cholesterol total", "cholesterol"], unit: "mg/dL",
    about: ["مجموع الكوليسترول في الدم. بيتقرأ مع الـ LDL والـ HDL والدهون الثلاثية.", "All cholesterol in your blood. Read together with LDL, HDL and triglycerides."],
  },
  {
    id: "ldl", en: "LDL cholesterol", ar: "الكوليسترول الضار", aliases: ["ldl", "ldl-c", "ldl cholesterol", "bad cholesterol"], unit: "mg/dL",
    about: ["الكوليسترول اللي بيرسب في الشرايين. الهدف منه بيتحدد حسب عوامل الخطر عندك.", "The cholesterol that builds up in arteries. Your target depends on your own risk factors."],
  },
  {
    id: "hdl", en: "HDL cholesterol", ar: "الكوليسترول النافع", aliases: ["hdl", "hdl-c", "hdl cholesterol", "good cholesterol"], unit: "mg/dL",
    about: ["الكوليسترول اللي بيرجع الدهون من الشرايين للكبد. الأعلى عادة أفضل.", "The cholesterol that carries fat away from arteries. Higher is usually better."],
  },
  {
    id: "triglycerides", en: "Triglycerides", ar: "الدهون الثلاثية", aliases: ["triglycerides", "tg", "trigs"], unit: "mg/dL",
    about: ["نوع دهون في الدم بيرتفع مع السكريات والدهون في الأكل ونقص الحركة.", "A blood fat that rises with sugar and fat intake and low activity."],
  },
  {
    id: "alt", en: "ALT", ar: "إنزيم الكبد ALT", aliases: ["alt", "sgpt", "alanine aminotransferase", "alanine transaminase"], unit: "U/L",
    about: ["إنزيم في خلايا الكبد. بيرتفع لما الخلايا تتأثر.", "An enzyme inside liver cells. It rises when liver cells are stressed."],
  },
  {
    id: "ast", en: "AST", ar: "إنزيم الكبد AST", aliases: ["ast", "sgot", "aspartate aminotransferase"], unit: "U/L",
    about: ["إنزيم موجود في الكبد والعضلات. بيرتفع لأسباب كتير مش كلها كبدية.", "An enzyme in liver and muscle. It rises for many reasons, not all liver-related."],
  },
  {
    id: "bilirubin", en: "Bilirubin", ar: "البيليروبين", aliases: ["bilirubin", "total bilirubin", "t.bilirubin", "direct bilirubin"], unit: "mg/dL",
    about: ["صبغة بتنتج من تكسير الهيموجلوبين وبتتشال في الكبد. ارتفاعها بيسبب اصفرار.", "A pigment from red cell breakdown, cleared by the liver. High levels can cause jaundice."],
  },
  {
    id: "albumin", en: "Albumin", ar: "الألبومين", aliases: ["albumin", "serum albumin"], unit: "g/dL",
    about: ["بروتين رئيسي في الدم بتحافظ على السوائل جوه الأوعية.", "A main blood protein that keeps fluid inside blood vessels."],
  },
  {
    id: "tsh", en: "TSH", ar: "هرمون الغدة الدرقية المنبه", aliases: ["tsh", "thyroid stimulating hormone", "thyrotropin"], unit: "uIU/mL",
    about: ["الهرمون اللي بيحفّز الغدة الدرقية. من أهم تحاليل الغدة.", "The hormone that stimulates your thyroid gland. A key thyroid test."],
  },
  {
    id: "ft4", en: "Free T4", ar: "الثيروكسين الحر", aliases: ["ft4", "free t4", "free thyroxine", "t4"], unit: "ng/dL",
    about: ["الهرمون الفعلي اللي بتفرزه الغدة الدرقية. بيتقرأ مع TSH.", "The active hormone your thyroid makes. Read together with TSH."],
  },
  {
    id: "vitamin-d", en: "Vitamin D", ar: "فيتامين د", aliases: ["vitamin d", "25-oh vitamin d", "25 hydroxy vitamin d", "vit d"], unit: "ng/mL",
    about: ["فيتامين مهم للعظام والعضلات. نقصه شائع خصوصًا مع قلة الشمس.", "A vitamin important for bones and muscles. Deficiency is common with little sun exposure."],
  },
  {
    id: "vitamin-b12", en: "Vitamin B12", ar: "فيتامين ب12", aliases: ["vitamin b12", "b12", "cobalamin"], unit: "pg/mL",
    about: ["فيتامين مهم للأعصاب وتكوين الدم. نقصه بيسبب أنيميا وتنميل.", "A vitamin important for nerves and blood cells. Low levels cause anemia and tingling."],
  },
  {
    id: "ferritin", en: "Ferritin", ar: "الفيريتين", aliases: ["ferritin", "serum ferritin"], unit: "ng/mL",
    about: ["مخزون الحديد في الجسم. بيساعد في تشخيص نقص الحديد.", "Your body's iron stores. Helps detect iron deficiency."],
  },
  {
    id: "iron", en: "Serum iron", ar: "الحديد في الدم", aliases: ["serum iron", "iron", "fe"], unit: "ug/dL",
    about: ["كمية الحديد في الدم في وقت التحليل. بيتقرأ مع الفيريتين.", "How much iron is in your blood at the time of the test. Read with ferritin."],
  },
  {
    id: "crp", en: "CRP", ar: "بروتين الالتهاب CRP", aliases: ["crp", "c-reactive protein", "hs-crp"], unit: "mg/L",
    about: ["مؤشر التهاب عام، مش بيقول مكان الالتهاب ولا سببه.", "A general marker of inflammation. It does not say where or why."],
  },
  {
    id: "esr", en: "ESR", ar: "سرعة الترسيب", aliases: ["esr", "erythrocyte sedimentation rate"], unit: "mm/hr",
    about: ["مؤشر التهاب قديم وبسيط. بيرتفع في حالات كتير.", "An old, simple inflammation marker. It rises in many conditions."],
  },
  {
    id: "calcium", en: "Calcium", ar: "الكالسيوم", aliases: ["calcium", "serum calcium", "ca"], unit: "mg/dL",
    about: ["مهم للعظام والأعصاب والعضلات. بيتظبط بهرمونات الغدة الجار درقية.", "Important for bones, nerves and muscles. Regulated by parathyroid hormones."],
  },
  {
    id: "sodium", en: "Sodium", ar: "الصوديوم", aliases: ["sodium", "na"], unit: "mmol/L",
    about: ["أهم ملح في سوائل الجسم. بيتأثر بالسوائل والأدوية.", "The main salt in body fluids. Affected by fluids and medicines."],
  },
  {
    id: "potassium", en: "Potassium", ar: "البوتاسيوم", aliases: ["potassium", "k"], unit: "mmol/L",
    about: ["ملح مهم لعمل القلب والعضلات. المستويات الشاذة بتحتاج متابعة طبية.", "A salt important for heart and muscle function. Abnormal levels need medical follow-up."],
  },
  {
    id: "tt3", en: "Total T3", ar: "الثيرونين T3", aliases: ["t3", "tt3", "total t3", "triiodothyronine"], unit: "ng/dL",
    about: ["هرمون تاني من الغدة الدرقية. بيتقرأ مع TSH و T4.", "Another thyroid hormone. Read with TSH and T4."],
  },
  {
    id: "amylase", en: "Amylase", ar: "الأميلاز", aliases: ["amylase", "serum amylase"], unit: "U/L",
    about: ["إنزيم من البنكرياس والغدد اللعابية. بيرتفع في بعض أمراض البنكرياس.", "An enzyme from the pancreas and salivary glands. Rises in some pancreatic problems."],
  },
  {
    id: "urine-protein", en: "Urine protein", ar: "البروتين في البول", aliases: ["urine protein", "protein urine", "albumin urine", "microalbumin"], unit: "mg/dL",
    about: ["وجود بروتين في البول ممكن يكون علامة على تأثر الكلى.", "Protein in urine can be a sign that the kidneys are affected."],
  },
];

/** بحث بالمعرّف (id) بدل الاسم */
export const LAB_BY_ID = new Map(LAB_TESTS.map((test) => [test.id, test]));

const normalize = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** مطابقة اسم التحليل المكتوب في التقرير مع الكتالوج */
export function findLabTest(name: string): LabTest | null {
  const target = normalize(name);
  if (!target) return null;
  let best: { test: LabTest; score: number } | null = null;
  for (const test of LAB_TESTS) {
    const names = [test.en, test.ar, ...test.aliases].map(normalize);
    for (const candidate of names) {
      if (!candidate) continue;
      let score = 0;
      if (target === candidate) score = 100;
      else if (target.startsWith(candidate) || candidate.startsWith(target)) score = 80;
      else if (target.includes(candidate)) score = 60;
      else if (candidate.includes(target) && target.length >= 3) score = 40;
      if (score > (best?.score ?? 0)) best = { test, score };
    }
  }
  return best && best.score >= 60 ? best.test : null;
}
