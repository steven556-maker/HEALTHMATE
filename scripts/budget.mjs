// ميزانية التحميل الأول: بتتقاس على dist بعد البناء وبس، وبترفض لو عدّت الحد.
// الأرقام دي مضغوطة بـ gzip (اللي المتصفح بيستلمه فعلًا)، والتحديث ليها قرار واعي مش صدفة.
import { readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

const BUDGET = {
  entryJsKiB: 150,   // حزمة الشل + شاشة التمرين
  entryCssKiB: 25,   // كل الستايلات الحرجة
  totalKiB: 200,     // الشل كله: JS + CSS
};
const dir = "dist/assets";
const gz = (file) => gzipSync(readFileSync(join(dir, file))).length / 1024;
const files = readdirSync(dir);
const entry = files.filter((f) => /^index-.*\.(js|css)$/.test(f));
const js = entry.filter((f) => f.endsWith(".js")).reduce((n, f) => n + gz(f), 0);
const css = entry.filter((f) => f.endsWith(".css")).reduce((n, f) => n + gz(f), 0);
const rows = [
  ["entry js", js, BUDGET.entryJsKiB],
  ["entry css", css, BUDGET.entryCssKiB],
  ["total", js + css, BUDGET.totalKiB],
];
let failed = false;
for (const [name, value, limit] of rows) {
  const ok = value <= limit;
  if (!ok) failed = true;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}: ${value.toFixed(1)} KiB / ${limit} KiB`);
}
if (failed) {
  console.error("ميزانية التحميل الأول اتعدّت. شوف إيه اللي دخل الحزمة الأساسية وطلع بره الشل.");
  process.exit(1);
}
