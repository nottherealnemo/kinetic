/**
 * Kinetic — Sidebar behavior. Idempotent.
 *
 * 1. Group disclosure: .kx-sidebar-group-toggle[aria-expanded][aria-controls]
 *    shows/hides the list it controls.
 * 2. Mobile toggle: .kx-sidebar-toggle[aria-controls=<navId>] opens and
 *    closes nav.kx-sidebar[data-collapsible] below 768px. Escape closes it
 *    and returns focus to the toggle.
 */
export function initSidebars(root = document) {
  for (const btn of root.querySelectorAll(".kx-sidebar-group-toggle[aria-controls]")) {
    if (btn.dataset.kxWired === "true") continue;
    btn.dataset.kxWired = "true";
    btn.addEventListener("click", () => {
      const list = document.getElementById(btn.getAttribute("aria-controls"));
      if (!list) return;
      const expanded = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", String(!expanded));
      list.hidden = expanded;
    });
  }

  for (const toggle of root.querySelectorAll(".kx-sidebar-toggle[aria-controls]")) {
    if (toggle.dataset.kxWired === "true") continue;
    toggle.dataset.kxWired = "true";
    const nav = document.getElementById(toggle.getAttribute("aria-controls"));
    if (!nav) continue;

    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      if (open) nav.setAttribute("data-open", ""); else nav.removeAttribute("data-open");
    };
    toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
    nav.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.hasAttribute("data-open") && getComputedStyle(toggle).display !== "none") {
        setOpen(false);
        toggle.focus();
      }
    });
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initSidebars());
  } else {
    initSidebars();
  }
}
