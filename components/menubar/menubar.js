/**
 * Kinetic — Menubar behavior (WAI-ARIA menubar pattern).
 * Idempotent: safe to re-run after rendering stories.
 *
 * Markup contract:
 *   ul.kx-menubar[data-kx-menubar][role=menubar][aria-label]
 *     > li.kx-menubar-menu[role=none]
 *         > button.kx-menubar-trigger[role=menuitem][aria-haspopup=menu][aria-expanded][aria-controls=<listId>]
 *         > ul.kx-menu-list#<listId>[role=menu][aria-label][hidden]
 *             > li[role=none] > button.kx-menu-item[role=menuitem | menuitemcheckbox | menuitemradio]
 *   Radio items sit in li[role=none] > ul[role=group][aria-label]; one per group is checked.
 *
 * Choosing an item dispatches "kx-menubar-select" on the root with
 * detail { item, checked } (checked is null for plain commands). aria-checked
 * is already updated. Space keeps the menu open on checkable items.
 * The menubar shows shortcuts but does not listen for them: the app owns those.
 */
const ITEM = "[role='menuitem'], [role='menuitemcheckbox'], [role='menuitemradio']";

export function initMenubars(root = document) {
  for (const bar of root.querySelectorAll(".kx-menubar[data-kx-menubar]")) {
    if (bar.dataset.kxWired === "true") continue;
    bar.dataset.kxWired = "true";

    const triggers = [...bar.querySelectorAll(".kx-menubar-trigger")];
    const listOf = (t) => t.parentElement.querySelector(":scope > .kx-menu-list");
    const items = (t) => [...listOf(t).querySelectorAll(ITEM)].filter((i) => i.getAttribute("aria-disabled") !== "true");
    const opened = () => triggers.find((t) => t.getAttribute("aria-expanded") === "true");
    // One Tab stop for the whole bar.
    triggers.forEach((t, i) => { t.tabIndex = i ? -1 : 0; for (const it of listOf(t).querySelectorAll(ITEM)) it.tabIndex = -1; });

    function focusTrigger(t) {
      for (const x of triggers) x.tabIndex = x === t ? 0 : -1;
      t.focus();
    }
    function close({ restoreFocus = true } = {}) {
      const t = opened();
      if (!t) return;
      listOf(t).hidden = true;
      t.setAttribute("aria-expanded", "false");
      if (restoreFocus) focusTrigger(t);
    }
    /** focus: "first" | "last" item, or "trigger" (pointer). */
    function open(t, focus = "first") {
      close({ restoreFocus: false });
      const list = listOf(t);
      t.setAttribute("aria-expanded", "true");
      const inset = parseFloat(getComputedStyle(bar).getPropertyValue("--kx-menubar-viewport-inset"));
      const base = t.parentElement.getBoundingClientRect().left;
      // Measured at the left edge, never where it would overflow: on phones even a
      // moment of overflow widens the viewport, and it stays widened.
      list.style.setProperty("--kx-menubar-shift", `${inset - base}px`);
      list.hidden = false;
      const left = Math.max(inset, Math.min(base, document.documentElement.clientWidth - inset - list.offsetWidth));
      list.style.setProperty("--kx-menubar-shift", `${Math.round(left - base)}px`);
      focusTrigger(t);
      if (focus !== "trigger") items(t).at(focus === "last" ? -1 : 0)?.focus();
    }

    function choose(item, { keepOpen = false } = {}) {
      if (!item || item.getAttribute("aria-disabled") === "true") return;
      const role = item.getAttribute("role");
      let checked = null;
      if (role === "menuitemcheckbox") {
        checked = item.getAttribute("aria-checked") !== "true";
        item.setAttribute("aria-checked", String(checked));
      } else if (role === "menuitemradio") {
        checked = true;
        for (const r of item.closest("[role='group'], [role='menu']").querySelectorAll("[role='menuitemradio']")) r.setAttribute("aria-checked", String(r === item));
      }
      if (!(keepOpen && checked !== null)) close();
      bar.dispatchEvent(new CustomEvent("kx-menubar-select", { bubbles: true, detail: { item, checked } }));
    }

    bar.addEventListener("keydown", (e) => {
      const t = e.target.closest(".kx-menubar-menu")?.querySelector(":scope > .kx-menubar-trigger");
      if (!t || e.ctrlKey || e.metaKey || e.altKey) return;
      const inList = e.target !== t;
      const list = inList ? items(t) : triggers;
      const cur = list.indexOf(e.target);
      const at = (arr, i) => arr[(i + arr.length) % arr.length];
      const focus = (el) => { if (el) (inList ? el.focus() : focusTrigger(el)); };
      const k = e.key;

      if (k === "ArrowRight" || k === "ArrowLeft") {
        const next = at(triggers, triggers.indexOf(t) + (k === "ArrowRight" ? 1 : -1));
        if (opened()) open(next, inList ? "first" : "trigger"); else focusTrigger(next);
      }
      else if (k === "ArrowDown") { if (inList) focus(at(list, cur + 1)); else open(t, "first"); }
      else if (k === "ArrowUp")   { if (inList) focus(at(list, cur < 0 ? -1 : cur - 1)); else open(t, "last"); }
      else if (k === "Home")      focus(list[0]);
      else if (k === "End")       focus(list.at(-1));
      else if (k === "Enter" || k === " ") {
        if (inList) choose(e.target.closest(ITEM), { keepOpen: k === " " }); else open(t, "first");
      }
      else if (k === "Escape")    { if (!opened()) return; e.stopPropagation(); close(); }
      else if (k === "Tab")       { close(); return; } // focus is back on the bar's one Tab stop, so Tab moves on
      else if (k.length === 1) {
        const order = [...list.slice(cur + 1), ...list.slice(0, cur + 1)];
        focus(order.find((i) => i.textContent.trim().toLowerCase().startsWith(k.toLowerCase())));
      }
      else return;
      e.preventDefault();
    });

    bar.addEventListener("click", (e) => {
      const t = e.target.closest(".kx-menubar-trigger");
      if (t) { if (t === opened()) close(); else open(t, "trigger"); }
      else choose(e.target.closest(ITEM));
    });
    // With a menu open, moving across the bar switches menus, as in desktop apps.
    bar.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch" || !opened()) return;
      const t = e.target.closest(".kx-menubar-trigger");
      if (t) { if (t !== opened()) open(t, "trigger"); return; }
      const item = e.target.closest(ITEM);
      if (item && item !== document.activeElement && items(opened()).includes(item)) item.focus({ preventScroll: true });
    });
    bar.addEventListener("focusout", (e) => { if (e.relatedTarget && !bar.contains(e.relatedTarget)) close({ restoreFocus: false }); });
    document.addEventListener("pointerdown", (e) => { if (!bar.contains(e.target)) close({ restoreFocus: false }); });
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initMenubars());
  } else {
    initMenubars();
  }
}
