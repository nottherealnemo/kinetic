/**
 * Kinetic — Accordion behavior (WAI-ARIA accordion pattern).
 * Idempotent: safe to re-run after rendering stories.
 *
 * Markup contract:
 *   .kx-accordion[data-kx-accordion][data-single?]
 *     > .kx-accordion-item
 *         > h3.kx-accordion-heading
 *             > button.kx-accordion-trigger[aria-expanded][aria-controls=<panelId>][aria-disabled?]
 *         > div.kx-accordion-panel#<panelId>[role=region][aria-labelledby=<triggerId>][hidden?]
 *
 * data-single: opening one section closes the others.
 * Toggling dispatches "kx-accordion-toggle" on the root, detail { id, open }.
 */
export function initAccordions(root = document) {
  for (const acc of root.querySelectorAll(".kx-accordion[data-kx-accordion]")) {
    if (acc.dataset.kxWired === "true") continue;
    acc.dataset.kxWired = "true";

    const triggers = () => Array.from(acc.querySelectorAll(":scope > .kx-accordion-item > .kx-accordion-heading > .kx-accordion-trigger"));
    const panelOf = (t) => { const id = t.getAttribute("aria-controls"); return id ? acc.querySelector(`#${CSS.escape(id)}`) : null; };

    // Keep panel visibility in step with aria-expanded from the markup.
    for (const t of triggers()) {
      const p = panelOf(t);
      if (p) p.hidden = t.getAttribute("aria-expanded") !== "true";
    }

    function set(t, open) {
      const p = panelOf(t);
      if (!p || (t.getAttribute("aria-expanded") === "true") === open) return;
      t.setAttribute("aria-expanded", String(open));
      p.hidden = !open;
      acc.dispatchEvent(new CustomEvent("kx-accordion-toggle", { bubbles: true, detail: { id: p.id, open } }));
    }

    acc.addEventListener("click", (e) => {
      const t = e.target.closest(".kx-accordion-trigger");
      if (!t || !triggers().includes(t) || t.getAttribute("aria-disabled") === "true") return;
      const open = t.getAttribute("aria-expanded") !== "true";
      if (open && acc.hasAttribute("data-single")) for (const o of triggers()) if (o !== t) set(o, false);
      set(t, open);
    });

    // Arrow keys move between headers; Enter / Space come from the native button.
    acc.addEventListener("keydown", (e) => {
      const all = triggers();
      const i = all.indexOf(e.target);
      if (i < 0) return;
      let next = null;
      if (e.key === "ArrowDown") next = all[(i + 1) % all.length];
      else if (e.key === "ArrowUp") next = all[(i - 1 + all.length) % all.length];
      else if (e.key === "Home") next = all[0];
      else if (e.key === "End") next = all[all.length - 1];
      if (next) { e.preventDefault(); next.focus(); }
    });
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initAccordions());
  } else {
    initAccordions();
  }
}
