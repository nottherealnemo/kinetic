/**
 * Kinetic — Navigation Menu behavior (WAI-ARIA disclosure navigation).
 * These are links, so there is no role="menu": screen readers keep announcing
 * a list of links and Tab keeps working. Idempotent.
 *
 * Markup contract:
 *   nav.kx-nav-menu[data-kx-nav-menu][aria-label]
 *     > button.kx-nav-menu-toggle[aria-expanded][aria-controls=<listId>]   (shown below 768px)
 *     > ul.kx-nav-menu-list#<listId>
 *         > li.kx-nav-menu-item
 *             > button.kx-nav-menu-trigger[aria-expanded][aria-controls=<panelId>]
 *             > div.kx-nav-menu-panel#<panelId>[hidden] > ul.kx-nav-menu-links > li > a.kx-nav-menu-link
 *         > li.kx-nav-menu-item > a.kx-nav-menu-trigger[href]
 *
 * One panel is open at a time. Escape closes it and returns focus to its
 * button; choosing a link, tapping outside or tabbing away closes it too.
 */
export function initNavigationMenus(root = document) {
  for (const nav of root.querySelectorAll(".kx-nav-menu[data-kx-nav-menu]")) {
    if (nav.dataset.kxWired === "true") continue;
    nav.dataset.kxWired = "true";

    const toggle = nav.querySelector(":scope > .kx-nav-menu-toggle");
    const tops = [...nav.querySelectorAll(".kx-nav-menu-trigger")];
    const panelOf = (t) => t.parentElement.querySelector(":scope > .kx-nav-menu-panel");
    const openTrigger = () => tops.find((t) => t.getAttribute("aria-expanded") === "true");

    /** Show the panel, shifted left when it would leave the viewport. */
    function place(panel) {
      const inset = parseFloat(getComputedStyle(nav).getPropertyValue("--kx-navigation-menu-viewport-inset"));
      const base = panel.parentElement.getBoundingClientRect().left;
      // Measured at the left edge, never where it would overflow: on phones even a
      // moment of overflow widens the viewport, and it stays widened.
      panel.style.setProperty("--kx-nav-menu-shift", `${inset - base}px`);
      panel.hidden = false;
      const left = Math.max(inset, Math.min(base, document.documentElement.clientWidth - inset - panel.offsetWidth));
      panel.style.setProperty("--kx-nav-menu-shift", `${Math.round(left - base)}px`);
    }

    function closePanel({ restoreFocus = false } = {}) {
      const t = openTrigger();
      if (!t) return false;
      t.setAttribute("aria-expanded", "false");
      panelOf(t).hidden = true;
      if (restoreFocus) t.focus();
      return true;
    }
    function openPanel(t) {
      closePanel();
      t.setAttribute("aria-expanded", "true");
      place(panelOf(t));
    }
    function setCollapsed(collapsed) {
      nav.toggleAttribute("data-open", !collapsed);
      toggle?.setAttribute("aria-expanded", String(!collapsed));
      if (collapsed) closePanel();
    }

    toggle?.addEventListener("click", () => setCollapsed(nav.hasAttribute("data-open")));
    for (const t of tops) if (panelOf(t)) {
      t.addEventListener("click", () => (t === openTrigger() ? closePanel() : openPanel(t)));
    }

    nav.addEventListener("click", (e) => {
      if (!e.target.closest("a[href]")) return;
      // The link's page may load in place (single-page apps), so tidy up and keep focus somewhere visible.
      const wasCollapsible = nav.hasAttribute("data-open");
      closePanel({ restoreFocus: !!e.target.closest(".kx-nav-menu-panel") && !wasCollapsible });
      if (wasCollapsible) { setCollapsed(true); toggle?.focus(); }
    });

    nav.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (closePanel({ restoreFocus: true })) e.stopPropagation();
        else if (nav.hasAttribute("data-open")) { setCollapsed(true); toggle?.focus(); e.stopPropagation(); }
        return;
      }
      // Arrow keys are an extra on top of Tab.
      const at = tops.indexOf(e.target);
      if (at >= 0) {
        const to = { ArrowRight: at + 1, ArrowLeft: at - 1 + tops.length, Home: 0, End: tops.length - 1 }[e.key];
        if (to !== undefined) { e.preventDefault(); tops[to % tops.length].focus(); }
        else if (e.key === "ArrowDown" && panelOf(e.target)) {
          e.preventDefault();
          if (e.target !== openTrigger()) openPanel(e.target);
          panelOf(e.target).querySelector("a[href]")?.focus();
        }
        return;
      }
      const panel = e.target.closest(".kx-nav-menu-panel");
      if (panel && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        e.preventDefault();
        const links = [...panel.querySelectorAll("a[href]")];
        const next = links.indexOf(e.target) + (e.key === "ArrowDown" ? 1 : -1);
        (next < 0 ? openTrigger() : links[Math.min(next, links.length - 1)]).focus();
      }
    });

    // Leaving an item closes its panel; focus stays where the person went.
    nav.addEventListener("focusout", (e) => {
      const item = openTrigger()?.parentElement;
      if (item && e.relatedTarget && !item.contains(e.relatedTarget)) closePanel();
    });
    document.addEventListener("pointerdown", (e) => { if (!nav.contains(e.target)) closePanel(); });
    addEventListener("resize", () => { const t = openTrigger(); if (t) place(panelOf(t)); });
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initNavigationMenus());
  } else {
    initNavigationMenus();
  }
}
