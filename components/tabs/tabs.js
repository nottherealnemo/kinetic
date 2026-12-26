/**
 * Kinetic — Tabs behavior.
 * Roving tabindex + arrow-key activation on anything matching `.kx-tabs`.
 * Idempotent: safe to re-run after rendering stories dynamically.
 */
export function initTabs(root = document) {
  const tablists = root.querySelectorAll(".kx-tabs [role='tablist']");
  for (const list of tablists) {
    if (list.dataset.kxWired === "true") continue;
    list.dataset.kxWired = "true";
    const tabs = Array.from(list.querySelectorAll("[role='tab']"));
    if (!tabs.length) continue;

    const container = list.closest(".kx-tabs");
    const panels = container ? Array.from(container.querySelectorAll(":scope > [role='tabpanel']")) : [];

    // Routing is opt-in: local widgets retain their existing behavior.
    const urlParam = container?.dataset.urlParam;
    const initial = Math.max(0, tabs.findIndex(t => t.getAttribute("aria-selected") === "true"));
    function activate(index, { focus = true, write = true } = {}) {
      tabs.forEach((t, i) => {
        const on = i === index;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
      });
      for (const p of panels) {
        const forId = tabs[index].getAttribute("aria-controls");
        p.hidden = p.id !== forId;
      }
      if (focus) tabs[index].focus();
      if (urlParam && write) {
        const url = new URL(location.href);
        url.searchParams.set(urlParam, tabs[index].getAttribute("aria-controls"));
        if (url.href !== location.href) history.pushState(null, "", url);
      }
    }

    if (urlParam) {
      const restore = () => {
        if (!container.isConnected) { window.removeEventListener("popstate", restore); return; }
        const value = new URL(location.href).searchParams.get(urlParam);
        const index = tabs.findIndex(t => t.getAttribute("aria-controls") === value);
        const focus = list.contains(document.activeElement);
        activate(index < 0 ? initial : index, { focus, write: false });
      };
      restore();
      window.addEventListener("popstate", restore);
    }

    list.addEventListener("keydown", (e) => {
      const cur = tabs.findIndex((t) => t === document.activeElement);
      if (cur < 0) return;
      if (e.key === "ArrowRight") { e.preventDefault(); activate((cur + 1) % tabs.length); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); activate((cur - 1 + tabs.length) % tabs.length); }
      else if (e.key === "Home") { e.preventDefault(); activate(0); }
      else if (e.key === "End")  { e.preventDefault(); activate(tabs.length - 1); }
    });

    for (const t of tabs) {
      t.addEventListener("click", () => {
        const i = tabs.indexOf(t);
        if (i >= 0) activate(i);
      });
    }
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initTabs());
  } else {
    initTabs();
  }
}
