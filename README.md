<p align="center"><img src="docs/banner.png" alt="HEALTHMATE" width="100%"></p>

# HEALTHMATE

**Home workouts with real-time form guidance from your phone camera. Private by default, bilingual (Arabic RTL / English LTR), installable as a PWA.**

**Try it live: [steven556-maker.github.io/HEALTHMATE](https://steven556-maker.github.io/HEALTHMATE/)**

<p align="center">
  <img src="docs/screenshots/main.jpeg" alt="Home screen with the Today's plan card suggesting a squat workout" width="240">
  <img src="docs/screenshots/train.jpeg" alt="Exercise picker with push-up, plank, lunge and glute bridge cards" width="240">
  <img src="docs/screenshots/food.jpeg" alt="Food log with koshari selected and its calorie range estimate" width="240">
</p>

<div align="center">

[![CI](https://github.com/steven556-maker/HEALTHMATE/actions/workflows/ci.yml/badge.svg)](https://github.com/steven556-maker/HEALTHMATE/actions/workflows/ci.yml)
[![Deploy](https://github.com/steven556-maker/HEALTHMATE/actions/workflows/deploy.yml/badge.svg)](https://github.com/steven556-maker/HEALTHMATE/actions/workflows/deploy.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-optional-3ECF8E?logo=supabase&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8)

[English](#overview) | [العربية](#النسخة-العربية)

</div>

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Available scripts](#available-scripts)
- [Project structure](#project-structure)
- [Configuration](#configuration)
- [Optional Supabase setup](#optional-supabase-setup)
- [Deployment](#deployment)
- [Privacy and security](#privacy-and-security)
- [Testing](#testing-and-quality-checks)
- [Known limitations](#known-limitations)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)
- [النسخة العربية](#النسخة-العربية)

---

## Overview

HEALTHMATE helps users follow guided home workouts and monitor their activity. Exercise-pose analysis runs in the browser, while user records are stored locally by default. Optional account and cloud-sync features are available when configured and enabled by the user.

The app is designed for mobile and switches language and text direction (Arabic RTL / English LTR).

> HEALTHMATE is for awareness and tracking only. It is not a substitute for a doctor or physiotherapist and does not provide diagnosis or medication advice.

## Features

- **Camera-guided workouts:** 15 supported exercises in two groups. Bodyweight: squat, push-up, plank, lunge, glute bridge, wall sit, sit-to-stand (30-second chair-stand test), high knees, mountain climbers, and leg raise. Weighted (dumbbell): goblet squat, biceps curl, shoulder press, lateral raise, and Romanian deadlift. Dumbbell arm exercises count each arm separately.
- **Live exercise feedback:** repetition counting or hold timers, with form checks and plain-language corrections.
- **Today's plan:** a card that suggests the day's workout from logged sleep, mood, and training, with an in-card check-in.
- **Food log:** 63 Egyptian and Arabic dishes, each with a published source, plus about 2,600 generic foods from the USDA FoodData Central database. Search handles Arabic spelling; calories are shown as a range with a clear estimate disclaimer. No branded products, restaurants, or alcohol. A meal photo can instead suggest the dish and portion: it needs an explicit consent tick, the photo is resized on the device and not stored, and the suggestion is shown for review before it is logged.
- **Audio coaching:** 20 bundled recorded Arabic cues (MP3), device speech synthesis for English, and a fallback when an audio file is unavailable. A shared queue prevents overlapping prompts; a global mute control is provided.
- **Progress tracking:** weekly activity dashboard and sleep, stress, and mood check-ins.
- **Rules-based coaching:** suggestions include the reason behind each recommendation.
- **Medication organiser:** local-only stock and adherence tracking. It does not recommend medication or doses. Optional Web Push medication reminders are available (see Known limitations).
- **Arabic and English:** right-to-left Arabic and left-to-right English layouts, with matching translation keys checked by a test.
- **Installable PWA:** offline-capable generated service worker, light and dark themes.
- **Optional cloud account and sync:** Supabase Auth and Postgres with Row Level Security, explicit consent before upload, and per-item merging across devices (a `version` column prevents silent overwrites).
- **Optional AI assistant:** Cloudflare Worker proxy with Gemini model failover, then Groq, then a static FAQ fallback. Requires sign-in. Serious-symptom messages direct users toward urgent care.

**Camera tips:** most exercises track best filmed side-on with the full movement visible. Biceps curl, shoulder press, and lateral raise accept any camera angle, so they also work from the front; keep both arms visible so each arm is counted.

---

## Technology stack

| Area | Technology |
| --- | --- |
| Application | TypeScript 5.7, Vite 6, vanilla TS core with React 19 islands, Tailwind CSS 4, lucide-react |
| Pose estimation | MediaPipe Tasks Vision 0.10.14 |
| PWA | vite-plugin-pwa |
| Local storage | Browser `localStorage` |
| Optional backend | Supabase Auth, Postgres, Row Level Security |
| Optional server functions | Cloudflare Workers and KV |
| Optional AI assistant | Gemini, Groq, static fallback |
| Quality checks | ESLint 9, `node --test` with `tsx`, Playwright |
| CI/CD | GitHub Actions, GitHub Pages |

## Architecture

```text
Browser
  ├─ Vite + TypeScript application, with isolated React UI islands
  ├─ MediaPipe Pose Landmarker
  │    └─ Joint angles, repetition counting, and exercise-form rules
  ├─ localStorage (default local-first data store)
  ├─ Supabase (optional)
  │    └─ Authentication and user data protected by RLS
  └─ Cloudflare Worker (optional)
       ├─ POST /api/chat
       ├─ GET /api/health and /push/*
       ├─ Supabase-token verification, KV quota, and rate limiting
       └─ Gemini model failover → Groq → static fallback

Deployment: GitHub Pages at /HEALTHMATE/
```

### Architecture notes

- `src/` is the source of truth. `vite build` generates `dist/`.
- TypeScript checking uses `tsc --noEmit`; it does not emit build files.
- The core camera and exercise pipeline is implemented in vanilla TypeScript. React is used for isolated UI areas such as charts, navigation, and the progress dashboard.
- The service worker is generated by `vite-plugin-pwa` and loads `web/notify-sw.js`.
- Sync is merge-based, not overwrite: records merge by `id`, `updatedAt` and tombstones (`src/core/merge.ts`), and the database uses a `version` column for compare-and-set.
- Assistant resilience: quota errors (429/404) skip to the next model instantly; transient errors (5xx, timeout, network) retry in up to 3 rounds; the UI retries silently before showing a built-in reply.
- MediaPipe assets are self-hosted in `web/vendor`. If they are unavailable, the application falls back to the matching CDN version (0.10.14).

---

## Getting started

### Requirements

- Node.js 22 (the version used in CI) and npm
- A browser with camera access

Camera access requires `localhost` during development or HTTPS when deployed. Opening the dev server from a phone over plain HTTP (the network IP it prints) will not give camera access; use HTTPS.

### Install dependencies

```bash
git clone https://github.com/steven556-maker/HEALTHMATE.git
cd HEALTHMATE
npm ci
```

### Start the development server

```bash
npm run dev
```

The application runs locally without environment variables. Account and assistant features display as not configured until their corresponding services are set up.

### Build and preview

The production build uses the `/HEALTHMATE/` base path.

```bash
npm run build
npm run preview
```

The preview server is expected at:

```text
http://localhost:4173/HEALTHMATE/
```

---

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server on all network interfaces (runs the vendor preparation step first) |
| `npm run serve` | Alias for `npm run dev`; same Vite development server |
| `npm run build` | Type-check and build the application into `dist/` |
| `npm run preview` | Preview the production build |
| `npm run typecheck` | Run TypeScript checking with `tsc --noEmit` |
| `npm run lint` | Run ESLint |
| `npm test` | Run unit and integration tests |
| `npm run test:e2e` | Run Playwright end-to-end tests (`test:e2e:headed` for a visible browser) |
| `npm run vendor` | Copy MediaPipe WASM files to `web/vendor` and fetch the model |
| `npm run check:env` | Validate environment configuration before a cloud-enabled build |
| `npm run dev:worker` | Run the Cloudflare Worker locally on port 8787 (copy `worker/.dev.vars.example` to `worker/.dev.vars` first; run it next to `npm run dev`) |

---

## Project structure

```text
.
├── src/
│   ├── core/          pure logic: angles, exercises, rep counter, form rules, coach,
│   │                  analytics, merge/sync, medications, backup
│   ├── app/           UI modules, storage, audio, i18n, assistant, cloud sync, push
│   ├── components/ui/ React islands (progress dashboard, sign-in)
│   ├── data/          food data: generated USDA food table
│   ├── locales/       ar.json, en.json
│   └── styles/
├── web/               static assets: audio cues, images, icons, manifest, notify-sw.js, styles
├── worker/            assistant Worker (chat, model chain, retry, fallback, push)
├── supabase/          schema.sql (table, RLS, version column, delete_my_account())
├── scripts/           vendor-mediapipe, check-build-env, gen-vapid
├── tests/             unit/integration tests and tests/e2e
├── docs/              verification, preview deployment, feasibility notes
└── .github/workflows/ ci.yml, deploy.yml, preview.yml
```

## Configuration

Cloud features are optional. To configure them, copy `.env.example` to `.env` and provide the relevant values.

| Variable | Used in | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Build/client | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Build/client | Supabase publishable/anonymous key; access must be protected by RLS |
| `VITE_ASSISTANT_URL` | Build/client | Deployed assistant Worker URL |
| `VITE_PUSH_PUBLIC_KEY` | Build/client | Optional Web Push public key |
| `VITE_GOOGLE_AUTH` | Build/client | Set to `true` to show Google sign-in |

### Worker secrets and variables

| Name | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Primary AI provider (secret) |
| `GROQ_API_KEY` | Optional second provider (secret) |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Used to verify user tokens |
| `ALLOWED_ORIGIN` | Allowed browser origins (CORS) |
| `GEMINI_MODELS` | Ordered model chain |
| `RATE_KV` | KV namespace for the per-user daily quota |
| `VAPID_PRIVATE_JWK` | Optional Web Push private key |

Configure provider secrets on the Worker using Wrangler, for example:

```bash
wrangler secret put GEMINI_API_KEY
```

**Never** place provider API keys or a Supabase `service_role` key in client-side code or in `VITE_` variables. Do not commit real secrets to the repository.

---

## Optional Supabase setup

Cloud sync is not enabled merely by adding configuration: users must sign in and provide consent before their data is uploaded. The full setup steps — creating the project, running `supabase/schema.sql`, and configuring Auth URLs — are in [`docs/verify-cloud-and-assistant.md`](docs/verify-cloud-and-assistant.md).

---

## Deployment

### GitHub Pages

- The workflow at `.github/workflows/deploy.yml` publishes `dist/` when changes are pushed to `main`.
- Configure the GitHub Actions secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` when using Supabase.
- Configure the Actions variable `VITE_ASSISTANT_URL` when using the assistant.
- Keep the repository name `HEALTHMATE`, because the published site uses the `/HEALTHMATE/` base path.

### Optional Cloudflare Worker

```bash
npx wrangler deploy --config worker/wrangler.toml
```

The Worker needs a KV namespace named `RATE_KV` and the secrets listed under [Configuration](#configuration). CI deployment variables, pull request previews, and verification steps are documented in [`docs/preview-deployment.md`](docs/preview-deployment.md) and [`docs/verify-cloud-and-assistant.md`](docs/verify-cloud-and-assistant.md).

---

## Privacy and security

- **Camera processing:** pose analysis runs in the browser. Camera frames and video are not uploaded or stored by the pose-analysis feature.
- **Default storage:** records are stored in browser `localStorage` by default.
- **Optional cloud sync:** data is sent to Supabase only after the user signs in and consents to sync.
- **Excluded from sync:** chat history and camera data are not synced.
- **Assistant context:** the assistant receives only recent chat messages (the last 20, up to 2000 characters each). A separate consent switch is required before it receives a limited numeric summary (sessions in the last 7 days and today's sleep, stress, and mood). Body weight is not sent.
- **Meal photos:** a meal photo is sent through the Worker to Google Gemini to identify the dish, only after an explicit consent tick. The photo is resized on the device and is not stored. Workout camera frames never leave the device.
- **Third-party requests:** depending on enabled features and asset availability, the app may contact Supabase, the assistant Worker, Google Fonts, and the MediaPipe CDN fallback.
- **Worker protection:** the Worker requires a valid signed-in user and applies per-IP and per-user daily limits.
- **Database:** Row Level Security applies to every operation, `anon` has no access, and rows are capped at 2 MB.
- **Account deletion:** the in-app “delete my account and data” action removes cloud data. Signing out alone does not delete it.

Review the deployed configuration and this section before using the application with real user data.

---

## Testing and quality checks

Run the main checks with:

```bash
npm run typecheck
npm run lint
npm test
```

Unit and integration tests cover angle math, rep counting, exercise rules, the coach, analytics, merge and sync, medications, the assistant model chain and retry logic, the Worker, audio coordination, push, and locale key parity.

Run browser end-to-end tests with:

```bash
npx playwright install chromium
npm run test:e2e
```

End-to-end tests target the deployed site by default. Set `HEALTHMATE_BASE_URL` to test a different URL.

---

## Known limitations

- Repetition counting and form checks are heuristic rules over estimated joint angles. Accuracy depends on camera angle, lighting, and how much of the body is visible, so counts can be off in poor conditions. Exercise-pose accuracy has not been clinically validated.
- All exercises except biceps curl, shoulder press, and lateral raise need a side-on camera view; those three accept any camera angle. If one arm blocks the other, per-arm counts can drift.
- Web Push medication reminders are implemented in the Worker but are disabled in the default GitHub Pages build; they require VAPID keys.
- Bundled recorded voice cues are Arabic only and cover a fixed set of lines; anything outside that set uses the device's speech synthesis. Some devices may not provide an Arabic voice, in which case the cue is shown as text.
- Assistant chat text is processed by external AI providers (Gemini, then Groq) through the Worker. Camera frames never leave the device, but chat messages do, and meal photos are sent to Gemini only after an explicit consent tick and are not stored.
- Google sign-in is hidden unless `VITE_GOOGLE_AUTH=true`. The deployed application uses email and password by default.

---

## Roadmap

Items below are not implemented yet (checked against the current code).

- [ ] Workout reminders, missed-session alerts and a weekly summary notification (current push reminders cover medications only)
- [ ] Web Push enabled in the default GitHub Pages build (needs VAPID keys)
- [ ] Recorded English voice cues
- [ ] PNG app icons and a splash screen (the manifest uses an SVG icon only)
- [ ] Standalone privacy policy and terms pages
- [ ] Landing page and a step-by-step user guide in Arabic and English
- [ ] Documented device test matrix (iPhone and Android, lighting, body sizes, offline)

## Contributing

Suggestions and pull requests are welcome.

1. Fork the repository and create a branch: `git checkout -b feat/my-change`.
2. Make your change and keep `src/locales/ar.json` and `en.json` in sync.
3. Run `npm run typecheck && npm run lint && npm test`.
4. Open a pull request describing the change and how you tested it.

Do not commit secrets or API keys. Report security issues privately to the maintainer rather than in a public issue.

By contributing, you agree that your contributions are licensed under the MIT License.

## License

Released under the [MIT License](LICENSE).

---

<div dir="rtl">

## النسخة العربية

**HEALTHMATE** تطبيق ويب ثنائي اللغة (عربي RTL / إنجليزي LTR) قابل للتثبيت لمتابعة التمارين المنزلية بكاميرا الهاتف. يعدّ التكرارات ويقيس زمن الثبات ويعطي تصحيحات للوضعية مع تنبيهات صوتية.

**جرّبه من هنا: [steven556-maker.github.io/HEALTHMATE](https://steven556-maker.github.io/HEALTHMATE/)**

### المميزات

- 15 تمرينًا بتتبع الكاميرا على مجموعتين. وزن الجسم: سكوات، ضغط، بلانك، لانج، جسر الأرداف، جلسة الحيطة، الوقوف من الكرسي، رفع الركبة، متسلق الجبال، رفع الأرجل. بالدمبل: سكوات بدمبل، بايسبس، ضغط كتف، رفرفة جانبية، ديدليفت روماني. تمارين الذراع بالدمبل تعد كل ذراع لوحدها.
- خطة النهارده: كارت يقترح تمرين اليوم حسب النوم والمزاج والتدريب المسجل، مع تسجيل الحالة من داخل الكارت.
- سجل الأكل: 63 طبقًا مصريًا وعربيًا لكل منها مصدر منشور، بالإضافة إلى حوالي 2600 صنف عام من قاعدة USDA العالمية. البحث يتفهم الإملاء العربي، والسعرات تظهر كنطاق مع توضيح أنها تقدير تقريبي. لا منتجات بماركات ولا مطاعم ولا كحول.
- تنبيهات صوتية: 20 تسجيلًا عربيًا مرفقًا، وصوت الجهاز للإنجليزية وكاحتياط.
- تقدم أسبوعي، متابعة النوم والتوتر والمزاج، ومدرب قائم على قواعد يوضح سبب كل اقتراح.
- منظم أدوية محلي، لا يقترح جرعات أبدًا.
- مساعد اختياري عبر Cloudflare Worker: Gemini ثم Groq ثم ردود ثابتة.
- حساب ومزامنة اختياريان عبر Supabase مع سياسات RLS.
- يعمل كـ PWA ويدعم الوضعين الفاتح والداكن.

### دقة العد

عدّ التكرارات وتصحيح الوضعية قواعد تعمل على زوايا المفاصل المقدّرة من الكاميرا، فالدقة تتأثر بزاوية التصوير والإضاءة وظهور الجسم كاملًا في الكادر. أغلب التمارين تحتاج التصوير من الجنب، أما البايسبس وضغط الكتف والرفرفة الجانبية فتصلح من أي زاوية — مع إبقاء الذراعين ظاهرتين حتى تُعدّ كل ذراع بشكل صحيح. الدقة لم تُختبر طبيًا.

### التشغيل محليًا

```sh
npm ci
npm run dev
```

الكاميرا تحتاج `localhost` أو HTTPS. بدون ملف `.env` يعمل التطبيق محليًا بالكامل. لإنشاء نسخة النشر: `npm run build`، ثم `npm run preview` للمعاينة.

### إعداد Supabase (اختياري)

الخطوات الكاملة في `docs/verify-cloud-and-assistant.md`. لا تضع مفتاح `service_role` في الواجهة. المزامنة لا تبدأ إلا بعد تسجيل الدخول والموافقة.

### الخصوصية

- تحليل الحركة يتم داخل المتصفح، ولا تُرفع صور الكاميرا أو الفيديو أبدًا.
- السجلات تبقى على جهازك افتراضيًا، ولا تُرفع إلا بعد تسجيل الدخول والموافقة على المزامنة.
- نص محادثة المساعد يُعالج عبر مزودي ذكاء اصطناعي خارجيين (Gemini ثم Groq) عن طريق الـ Worker.
- مفاتيح المزوّد (Gemini وGroq) محفوظة كأسرار في الـ Worker فقط.
- زر «احذف حسابي وبياناتي» يحذف الحساب وبياناته من السحابة.

### تنبيه

التطبيق للتوعية والمتابعة فقط، وليس بديلًا للطبيب أو العلاج الطبيعي، ولا يقدم تشخيصًا أو توصيات دوائية.

</div>
