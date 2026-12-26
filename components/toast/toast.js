/**
 * Kinetic — Toast behavior.
 *
 * showToast({ title, body?, tone?, duration? }) adds a toast to the page's
 * live region and returns a dismiss() function. duration is in ms; the
 * default is 5000, and 0 keeps the toast until it is dismissed.
 * The timer pauses while the pointer is over the toast or focus is inside
 * it, so people have time to read it (WCAG 2.2.1).
 *
 * Declarative triggers: any element with [data-toast-title] shows a toast on
 * click, using data-toast-body, data-toast-tone and data-toast-duration.
 *
 * The region (ol.kx-toast-region[role=status]) is created up front by
 * initToasts(), because screen readers only announce changes to a live
 * region that already existed.
 */
const DEFAULT_DURATION = 5000;

function getRegion() {
  let region = document.querySelector(".kx-toast-region");
  if (!region) {
    region = document.createElement("ol");
    region.className = "kx-toast-region";
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    region.setAttribute("aria-label", "Notifications");
    document.body.appendChild(region);
  }
  return region;
}

export function showToast({ title, body = "", tone = "neutral", duration = DEFAULT_DURATION } = {}) {
  const region = getRegion();
  const toast = document.createElement("li");
  toast.className = "kx-toast";
  if (tone !== "neutral") toast.dataset.tone = tone;

  const content = document.createElement("div");
  content.className = "kx-toast-content";
  const t = document.createElement("p");
  t.className = "kx-toast-title";
  t.textContent = title;
  content.appendChild(t);
  if (body) {
    const b = document.createElement("p");
    b.className = "kx-toast-body";
    b.textContent = body;
    content.appendChild(b);
  }

  const close = document.createElement("button");
  close.type = "button";
  close.className = "kx-toast-close";
  close.setAttribute("aria-label", "Dismiss notification");
  // Lucide "x" icon (icons/lucide; ISC and MIT, see LICENSE-lucide.txt).
  close.innerHTML = '<svg data-lucide="x" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

  toast.append(content, close);
  region.appendChild(toast);

  let timer = 0;
  let remaining = duration;
  let startedAt = 0;
  let gone = false;

  function dismiss() {
    if (gone) return;
    gone = true;
    clearTimeout(timer);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { toast.remove(); return; }
    toast.dataset.leaving = "";
    toast.addEventListener("transitionend", () => toast.remove(), { once: true });
    setTimeout(() => toast.remove(), 400); // fallback if transitionend never fires
  }
  const start = () => {
    if (!duration || gone) return;
    startedAt = Date.now();
    timer = setTimeout(dismiss, remaining);
  };
  const pause = () => {
    if (!duration || !startedAt) return;
    clearTimeout(timer);
    remaining -= Date.now() - startedAt;
    startedAt = 0;
  };
  const resume = () => {
    if (toast.matches(":hover") || toast.contains(document.activeElement)) return;
    start();
  };

  close.addEventListener("click", dismiss);
  toast.addEventListener("pointerenter", pause);
  toast.addEventListener("pointerleave", resume);
  toast.addEventListener("focusin", pause);
  toast.addEventListener("focusout", (e) => { if (!toast.contains(e.relatedTarget)) resume(); });
  start();

  return dismiss;
}

export function initToasts(root = document) {
  getRegion();
  for (const trigger of root.querySelectorAll("[data-toast-title]")) {
    if (trigger.dataset.kxWired === "true") continue;
    trigger.dataset.kxWired = "true";
    trigger.addEventListener("click", () => {
      const d = trigger.dataset;
      showToast({
        title: d.toastTitle,
        body: d.toastBody,
        tone: d.toastTone,
        duration: d.toastDuration !== undefined ? Number(d.toastDuration) : undefined
      });
    });
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initToasts());
  } else {
    initToasts();
  }
}
