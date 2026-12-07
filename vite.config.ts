import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// مصدر الحقيقة الوحيد: src/ (TypeScript). vite بيبني dist/، و tsc للفحص بس (noEmit). مفيش نسخة JS مكتوبة يدويًا.
// الـ service worker بيتولّد من هنا (vite-plugin-pwa) ومفيش sw.js يدوي.
export default defineConfig({
  root: ".",
  base: "/HEALTHMATE/",
  publicDir: "web",
  build: { outDir: "dist", emptyOutDir: true, rollupOptions: { input: "index.html" } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: false, // manifest.webmanifest موجود في web/
      workbox: {
        // التحميل الأول يبقى خفيف: صور التمارين اتلغت (رسم SVG داخلي)، والصوتيات بتتخزّن عند أول تشغيل
        globPatterns: ["**/*.{js,css,html,svg,webmanifest}"],
        // ملفات MediaPipe كبيرة (wasm + الموديل): بتتخزّن عند أول استخدام بدل ما تتحمّل مع التثبيت
        // التبويبات الثقيلة (الأكل، الأدوية، الصحة، التقدم، المساعد) مش في الـ precache:
        // بتتخزّن أول مرة تتفتح، عشان التثبيت والتحميل الأول يفضلوا خفاف
        // التبويبات بتتحمّل عند الطلب لكن بتتخزّن مع التثبيت، عشان أول فتح لتاب وانت offline يشتغل.
        // التحميل الأول مش بيتأثر: الـ precache بيشتغل في الخلفية بعد ما الصفحة تظهر.
        globIgnores: ["vendor/**", "assets/usda-foods-*.js", "assets/cloud-sync-*.js"],
        importScripts: ["notify-sw.js"],
        navigateFallbackDenylist: [/^\/vendor\//],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        runtimeCaching: [
          { urlPattern: ({ url }) => url.pathname.includes("/vendor/"), handler: "CacheFirst", options: { cacheName: "hm-vendor", cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 20 } } },
          // صور التمارين على الكروت: مش في الـ precache، بتتخزّن بعد أول ظهور
          { urlPattern: ({ url }) => url.pathname.includes("/images/exercises/"), handler: "CacheFirst", options: { cacheName: "hm-exercise-images", cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 40 } } },
          // تبويبات بتتحمّل عند الطلب: بتتخزّن بعد أول فتح، وبعدها بتفتح offline
          { urlPattern: ({ url }) => /\/assets\/(tabs|food|medications|health-hub|labs|habits|first-aid|med-interactions|assistant|progress)-[^/]+\.js$/.test(url.pathname), handler: "CacheFirst", options: { cacheName: "hm-tab-chunks", cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 20 } } },
          // بحث الأماكن والمستشفيات: شبكة بس. رابط البحث فيه حدود المنطقة اللي جاية من موقع المستخدم،
          // وتخزينه على الجهاز يناقض إننا بنقول للمستخدم إننا مش بنخزّن الموقع. مفيش كاش هنا خالص.
          { urlPattern: ({ url }) => /(^|\.)(nominatim\.openstreetmap\.org|overpass-api\.de|overpass\.kumi\.systems)$/.test(url.hostname), handler: "NetworkOnly" },
          // نشرات الأدوية (FDA، RxNorm، MedlinePlus، CDC): الشبكة الأول، والكاش شبكة أمان لو النت قطع.
          // اللي بييجي من الكاش بيتعلّم في شاشة النتيجة على إنه مش فحص جديد.
          { urlPattern: ({ url }) => /(^|\.)(api\.fda\.gov|rxnav\.nlm\.nih\.gov|medlineplus\.gov|wwwn\.cdc\.gov)$/.test(url.hostname), handler: "NetworkFirst", options: { cacheName: "hm-medical-live", networkTimeoutSeconds: 8, cacheableResponse: { statuses: [0, 200] }, expiration: { maxEntries: 40, maxAgeSeconds: 24 * 60 * 60 } } },
          // الحزم الكبيرة اللي بتتحمّل عند الطلب (بحث الأكل، المزامنة): أول طلب من الشبكة وبعدين من الكاش
          { urlPattern: ({ url }) => /\/assets\/(usda-foods|cloud-sync)-[^/]+\.js$/.test(url.pathname), handler: "CacheFirst", options: { cacheName: "hm-lazy-chunks", cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 10 } } },
          // التسجيلات الصوتية بتتطلب أول مرة بس وبعدين بتشتغل من الكاش
          { urlPattern: ({ url }) => url.pathname.includes("/audio/"), handler: "CacheFirst", options: { cacheName: "hm-audio", cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 30 } } },
          // نسخة احتياطية لو الملفات المحلية مش متجهزة: بتتخزّن بعد أول تحميل
          { urlPattern: /^https:\/\/(cdn\.jsdelivr\.net|storage\.googleapis\.com)\//, handler: "CacheFirst", options: { cacheName: "hm-mediapipe-cdn", cacheableResponse: { statuses: [0, 200] }, expiration: { maxEntries: 20 } } },
          { urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\//, handler: "StaleWhileRevalidate", options: { cacheName: "hm-fonts", cacheableResponse: { statuses: [0, 200] } } },
        ],
      },
    }),
  ],
});
