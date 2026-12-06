// تبويب الإسعافات الأولية: اختار الموقف، اقرا الخطوات، واتصل بالطوارئ في خطوة واحدة.
// الأرقام والمستشفيات بتتحدد من موقع الجهاز (لو المستخدم وافق)، والخطوات من مصادر موثوقة مكتوبة في data/first-aid.ts.
import { CASE_BY_ID, EMERGENCY_NUMBERS, FIRST_AID } from "../data/first-aid.ts";
import type { FirstAidCase } from "../data/first-aid.ts";
import { mapsLink, nearestHospitals, recordView, searchCases, topCases } from "../core/first-aid.ts";
import type { Hospital } from "../core/first-aid.ts";
import { getLocale } from "./i18n.ts";
import { showToast } from "./ui.ts";

const S = {
  title: ["الإسعافات الأولية", "First aid"],
  intro: ["اختار الموقف اللي قدامك، والخطوات قصيرة ومرتبة. لو في علامة خطر، اتصل بالطوارئ فورًا.", "Pick the situation in front of you; the steps are short and ordered. If you see a danger sign, call emergency services right away."],
  callNow: ["اتصل بالإسعاف", "Call an ambulance"],
  otherNumbers: ["أرقام تانية", "Other numbers"],
  search: ["دور على الموقف", "Search a situation"],
  searchPlaceholder: ["مثال: حرق، نزيف، غصة", "e.g. burn, bleeding, choking"],
  danger: ["علامات خطر — اتصل بالطوارئ فورًا", "Danger signs: call emergency services now"],
  steps: ["الخطوات", "Steps"],
  source: ["المصدر", "Source"],
  back: ["رجوع للقائمة", "Back to the list"],
  hospitals: ["مستشفيات قريبة", "Nearby hospitals"],
  hospitalsHint: ["بنستخدم موقعك عشان نجيب أقرب مستشفيات من OpenStreetMap. الموقع مش بيتخزن.", "We use your location to find nearby hospitals from OpenStreetMap. Your location is not stored."],
  locating: ["بحدد موقعك…", "Finding your location…"],
  denied: ["مش قادر أوصل للموقع. افتح الخريطة بنفسك.", "Could not get your location. Open the map yourself."],
  noHospitals: ["مفيش نتايج قريبة. جرّب تاني بعد شوية.", "No nearby results. Try again in a moment."],
  directions: ["الاتجاهات", "Directions"],
  km: ["كم", "km"],
  top: ["أكتر المواقف اللي فتحتها", "Situations you opened most"],
  topHint: ["ده تحليل لاستخدامك انت للتطبيق، مش إحصاء طبي.", "This reflects your own use of the app, not medical statistics."],
  empty: ["مفيش موقف بالاسم ده. جرّب كلمة تانية.", "No situation with that name. Try another word."],
  disclaimer: ["الخطوات دي إسعافات أولية عامة للتوعية، ومش بديل عن تدريب معتمد أو عن الطبيب. في أي شك، اتصل بالطوارئ.", "These are general first-aid steps for awareness, not a substitute for certified training or a doctor. When in doubt, call emergency services."],
} as const;

const en = (): 0 | 1 => (getLocale() === "en" ? 1 : 0);
const tx = (key: keyof typeof S): string => S[key][en()];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** الموقف المفتوح حاليًا (بيفضل مفتوح لو المستخدم رجع للتبويب) */
let currentId: string | null = null;

function callButton(label: string, number: string): HTMLAnchorElement {
  const link = el("a", "btn primary fa-call");
  link.href = `tel:${number}`;
  link.textContent = `${label} ${number}`;
  return link;
}

function caseCard(item: FirstAidCase, onOpen: (id: string) => void): HTMLElement {
  const card = el("button", "fa-chip");
  card.type = "button";
  card.append(el("span", "fa-chip-icon"), el("span", "", en() ? item.en : item.ar));
  card.onclick = () => onOpen(item.id);
  return card;
}

function detail(item: FirstAidCase, onBack: () => void, onHospitals: () => void): HTMLElement {
  recordView(item.id);
  const panel = el("section", "panel fa-detail");
  const head = el("div", "fa-detail-head");
  head.append(el("span", "fa-chip-icon"), el("h3", "", en() ? item.en : item.ar));
  panel.append(head);

  if (item.redFlags.length) {
    const danger = el("div", "fa-danger");
    danger.append(el("b", "", tx("danger")));
    for (const flag of item.redFlags) danger.append(el("p", "", en() ? flag.en : flag.ar));
    panel.append(danger);
  }

  panel.append(el("h4", "", tx("steps")));
  const list = el("ol", "fa-steps");
  for (const step of item.steps) list.append(el("li", "", en() ? step.en : step.ar));
  panel.append(list);

  const actions = el("div", "fa-actions");
  actions.append(callButton(tx("callNow"), "123"));
  const hospitals = el("button", "btn", tx("hospitals"));
  hospitals.type = "button";
  hospitals.onclick = onHospitals;
  actions.append(hospitals);
  const back = el("button", "btn ghost", tx("back"));
  back.type = "button";
  back.onclick = onBack;
  actions.append(back);
  panel.append(actions);
  const source = el("p", "hint");
  source.append(document.createTextNode(`${tx("source")}: `));
  const bdi = el("bdi", "", item.source);
  source.append(bdi);
  panel.append(source);
  return panel;
}

function hospitalsPanel(): HTMLElement {
  const panel = el("section", "panel fa-hospitals");
  panel.append(el("h3", "", tx("hospitals")), el("p", "hint", tx("hospitalsHint")));
  const status = el("p", "hint", tx("locating"));
  panel.append(status);
  const list = el("div", "fa-hospital-list");
  panel.append(list);

  if (!navigator.geolocation) {
    status.textContent = tx("denied");
    return panel;
  }
  navigator.geolocation.getCurrentPosition(
    async (position) => {
      try {
        const hospitals: Hospital[] = await nearestHospitals(position.coords.latitude, position.coords.longitude);
        status.textContent = "";
        if (!hospitals.length) {
          status.textContent = tx("noHospitals");
          return;
        }
        for (const hospital of hospitals) {
          const row = el("div", "fa-hospital");
          const text = el("div");
          text.append(el("b", "", hospital.name), el("small", "", `${hospital.distanceKm.toFixed(1)} ${tx("km")}${hospital.address ? ` · ${hospital.address}` : ""}`));
          const link = el("a", "btn", tx("directions"));
          link.href = mapsLink(hospital);
          link.target = "_blank";
          link.rel = "noopener";
          row.append(text, link);
          list.append(row);
        }
      } catch {
        status.textContent = tx("noHospitals");
        const fallback = el("a", "btn", tx("directions"));
        fallback.href = `https://www.google.com/maps/search/hospital/@${position.coords.latitude},${position.coords.longitude},14z`;
        fallback.target = "_blank";
        fallback.rel = "noopener";
        list.append(fallback);
      }
    },
    () => {
      status.textContent = tx("denied");
    },
    { timeout: 10_000, maximumAge: 300_000 },
  );
  return panel;
}

export function renderFirstAid(): void {
  const host = document.getElementById("health-firstaid");
  if (!host) return;
  host.replaceChildren();

  const panel = el("section", "panel module-panel");
  panel.append(el("h2", "", tx("title")), el("p", "hint", tx("intro")));

  const callBar = el("div", "fa-callbar");
  callBar.append(callButton(tx("callNow"), "123"));
  const numbers = el("details", "fa-numbers");
  numbers.append(el("summary", "", tx("otherNumbers")));
  const numberList = el("div", "fa-number-list");
  for (const entry of EMERGENCY_NUMBERS) {
    const row = el("a", "fa-number");
    row.href = `tel:${entry.number}`;
    row.append(el("span", "", en() ? entry.en : entry.ar), el("b", "", entry.number));
    numberList.append(row);
  }
  numbers.append(numberList);
  callBar.append(numbers);
  panel.append(callBar);

  if (currentId && CASE_BY_ID.has(currentId)) {
    const item = CASE_BY_ID.get(currentId)!;
    panel.append(detail(item, () => { currentId = null; renderFirstAid(); }, () => {
      const existing = host.querySelector(".fa-hospitals");
      if (existing) existing.remove();
      else host.append(hospitalsPanel());
    }));
    host.append(panel);
    host.append(el("p", "hint", tx("disclaimer")));
    return;
  }

  const search = el("input");
  search.type = "search";
  search.placeholder = tx("searchPlaceholder");
  search.setAttribute("aria-label", tx("search"));
  const searchField = el("label", "field");
  searchField.append(el("span", "", tx("search")), search);
  panel.append(searchField);

  const grid = el("div", "fa-grid");
  const fill = (query: string): void => {
    grid.replaceChildren();
    const matches = searchCases(query);
    if (!matches.length) {
      grid.append(el("p", "hint", tx("empty")));
      return;
    }
    for (const item of matches) grid.append(caseCard(item, (id) => { currentId = id; renderFirstAid(); }));
  };
  search.oninput = () => fill(search.value);
  fill("");
  panel.append(grid);
  host.append(panel);

  const top = topCases(3);
  if (top.length) {
    const topPanel = el("section", "panel module-panel");
    topPanel.append(el("h3", "", tx("top")), el("p", "hint", tx("topHint")));
    const topGrid = el("div", "fa-grid");
    for (const entry of top) topGrid.append(caseCard(entry.item, (id) => { currentId = id; renderFirstAid(); }));
    topPanel.append(topGrid);
    host.append(topPanel);
  }

  host.append(el("p", "hint", tx("disclaimer")));
  if (!FIRST_AID.length) showToast(tx("empty"));
}
