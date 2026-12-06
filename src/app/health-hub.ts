// تبويب "الصحة": وعاء واحد للأقسام (العادات، التحاليل، الإسعافات).
// كل قسم مسجل هنا وبيترسم بس لما يبقى هو المختار، عشان التطبيق ما يحمّلش شغل مش محتاجه.
import { renderHabits } from "./habits.ts";
import { renderLabs } from "./labs.ts";
import { renderFirstAid } from "./first-aid.ts";
import { getLocale } from "./i18n.ts";

interface HealthSection { id: string; label: () => string; render: () => void }

const S = {
  title: ["الصحة", "Health"],
  habits: ["العادات", "Habits"],
  labs: ["التحاليل", "Labs"],
  firstaid: ["الإسعافات", "First aid"],
} as const;
const en = (): 0 | 1 => (getLocale() === "en" ? 1 : 0);
const tx = (key: keyof typeof S): string => S[key][en()];

const SECTIONS: HealthSection[] = [
  { id: "habits", label: () => tx("habits"), render: renderHabits },
  { id: "labs", label: () => tx("labs"), render: renderLabs },
  { id: "firstaid", label: () => tx("firstaid"), render: renderFirstAid },
];

const ACTIVE_KEY = "hm.health.section";

function activeSection(): HealthSection {
  let stored: string | null = null;
  try { stored = localStorage.getItem(ACTIVE_KEY); } catch { /* تجاهل */ }
  return SECTIONS.find((section) => section.id === stored) ?? SECTIONS[0];
}

function setActive(id: string): void {
  try { localStorage.setItem(ACTIVE_KEY, id); } catch { /* تجاهل */ }
  renderHealth();
}

export function renderHealth(): void {
  const nav = document.getElementById("health-subnav");
  const body = document.getElementById("health-body");
  if (!nav || !body) return;
  const current = activeSection();
  nav.replaceChildren();
  if (SECTIONS.length > 1) {
    for (const section of SECTIONS) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = section.label();
      button.setAttribute("aria-pressed", String(section.id === current.id));
      button.onclick = () => setActive(section.id);
      nav.append(button);
    }
    nav.hidden = false;
  } else {
    nav.hidden = true;
  }
  body.dataset.section = current.id;
  // كل قسم بيرسم جوه وعاء باسمه (health-<id>) عشان ما يمسحش رسم قسم تاني
  const hostId = `health-${current.id}`;
  if (!document.getElementById(hostId)) {
    body.replaceChildren();
    const host = document.createElement("div");
    host.id = hostId;
    body.append(host);
  }
  current.render();
}

export function initHealthHub(): void {
  window.addEventListener("healthmate:locale", () => {
    const tab = document.getElementById("tab-health");
    if (tab && !tab.hidden) renderHealth();
  });
}
