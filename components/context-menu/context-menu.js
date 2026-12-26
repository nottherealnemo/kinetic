/**
 * Kinetic — Context Menu behavior. One menu serves every target in the root.
 * Idempotent: safe to re-run after rendering stories.
 *
 * Markup contract:
 *   .kx-context-menu[data-kx-context-menu]
 *     .kx-context-menu-target                     (one or many: rows, cards, a canvas)
 *       button.kx-context-menu-button[aria-haspopup=menu][aria-expanded][aria-controls=<listId>]
 *     > ul.kx-menu-list.kx-context-menu-list#<listId>[role=menu][hidden]
 *         > li[role=none] > button.kx-menu-item[role=menuitem]
 *
 * Opens on right-click, long press (touch), Shift+F10 or the Menu key on
 * anything focused in a target, and on the target's visible button. The button
 * is what makes the actions findable, so every target needs one.
 *
 * Choosing an item dispatches "kx-context-menu-select" on the root with
 * detail { item, target }, after the menu closed and focus went back.
 */
const LONG_PRESS_MS = 500;
const LONG_PRESS_SLOP = 10;

export function initContextMenus(root = document) {
  for (const menu of root.querySelectorAll(".kx-context-menu[data-kx-context-menu]")) {
    if (menu.dataset.kxWired === "true") continue;
    const list = menu.querySelector(":scope > .kx-context-menu-list");
    if (!list) continue;
    menu.dataset.kxWired = "true";

    let target = null, button = null, returnTo = null;
    const items = () => [...list.querySelectorAll("[role='menuitem']")].filter((i) => i.getAttribute("aria-disabled") !== "true");
    for (const i of list.querySelectorAll("[role='menuitem']")) i.tabIndex = -1;
    const targetOf = (el) => (list.contains(el) ? null : el.closest(".kx-context-menu-target"));

    /** Open for a target at a viewport point; `above` is the edge to flip to when there is no room below. */
    function open(next, x, y, above = y) {
      close({ restoreFocus: false });
      target = next;
      button = target.querySelector(".kx-context-menu-button");
      returnTo = target.contains(document.activeElement) ? document.activeElement : button;
      target.setAttribute("data-context-open", "");
      button?.setAttribute("aria-expanded", "true");
      list.hidden = false;
      const inset = parseFloat(getComputedStyle(list).getPropertyValue("--kx-context-menu-viewport-inset"));
      const w = list.offsetWidth, h = list.offsetHeight;
      const top = y + h > document.documentElement.clientHeight - inset && above - h >= inset ? above - h : y;
      list.style.left = `${Math.max(inset, Math.min(x, document.documentElement.clientWidth - inset - w))}px`;
      list.style.top = `${Math.max(inset, Math.min(top, document.documentElement.clientHeight - inset - h))}px`;
      items()[0]?.focus({ preventScroll: true });
    }
    function openAt(el, next) {
      const r = el.getBoundingClientRect();
      open(next, r.left, r.bottom + 4, r.top - 4);
    }

    function close({ restoreFocus = true } = {}) {
      if (list.hidden) return;
      list.hidden = true;
      target.removeAttribute("data-context-open");
      button?.setAttribute("aria-expanded", "false");
      if (restoreFocus) returnTo?.focus({ preventScroll: true });
    }

    function choose(item) {
      if (!item || item.getAttribute("aria-disabled") === "true") return;
      const chosenFor = target;
      close();
      menu.dispatchEvent(new CustomEvent("kx-context-menu-select", { bubbles: true, detail: { item, target: chosenFor } }));
    }

    /* ---- opening ---- */
    menu.addEventListener("contextmenu", (e) => {
      // The Menu key also fires this on key up, when focus is already in the list.
      if (list.contains(e.target)) { e.preventDefault(); return; }
      const next = targetOf(e.target);
      if (!next) return;
      e.preventDefault();
      // Android fires contextmenu for the same long press that already opened it.
      if (swallowClick) return;
      if (press) { endPress(); swallowClick = true; }
      open(next, e.clientX, e.clientY);
    });
    menu.addEventListener("keydown", (e) => {
      if (e.key !== "ContextMenu" && !(e.key === "F10" && e.shiftKey)) return;
      const next = targetOf(e.target);
      if (!next && !list.contains(e.target)) return;
      e.preventDefault();
      if (next) openAt(e.target, next);
    });
    menu.addEventListener("click", (e) => {
      const b = e.target.closest(".kx-context-menu-button");
      if (!b) return;
      if (b.getAttribute("aria-expanded") === "true") close();
      else openAt(b, targetOf(b));
    });

    // Long press: iOS never fires contextmenu, so time the press ourselves.
    let press = null, swallowClick = false;
    const endPress = () => { clearTimeout(press?.timer); press = null; };
    menu.addEventListener("pointerdown", (e) => {
      const next = e.pointerType === "touch" && targetOf(e.target);
      if (!next) return;
      const { clientX: x, clientY: y } = e;
      press = { x, y, timer: setTimeout(() => { press = null; swallowClick = true; open(next, x, y); }, LONG_PRESS_MS) };
    });
    menu.addEventListener("pointermove", (e) => {
      if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > LONG_PRESS_SLOP) endPress();
    });
    for (const type of ["pointerup", "pointercancel"]) menu.addEventListener(type, endPress);
    // Lifting the finger must not press whatever is now under it.
    document.addEventListener("click", (e) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    }, true);

    /* ---- inside the menu ---- */
    list.addEventListener("keydown", (e) => {
      const all = items();
      const cur = all.indexOf(document.activeElement);
      const go = (i) => { e.preventDefault(); all[(i + all.length) % all.length]?.focus(); };
      if (e.key === "ArrowDown")      go(cur + 1);
      else if (e.key === "ArrowUp")   go(cur < 0 ? -1 : cur - 1);
      else if (e.key === "Home")      go(0);
      else if (e.key === "End")       go(-1);
      else if (e.key === "Escape")    { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === "Tab")       close(); // focus returns first, so Tab carries on from the target
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(e.target.closest("[role='menuitem']")); }
      else if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const order = [...all.slice(cur + 1), ...all.slice(0, cur + 1)];
        order.find((i) => i.textContent.trim().toLowerCase().startsWith(e.key.toLowerCase()))?.focus();
      }
    });
    list.addEventListener("click", (e) => choose(e.target.closest("[role='menuitem']")));
    // One highlight: the pointer moves focus instead of adding a second one.
    list.addEventListener("pointermove", (e) => {
      const item = e.target.closest("[role='menuitem']");
      if (item && item !== document.activeElement && items().includes(item)) item.focus({ preventScroll: true });
    });

    /* ---- closing from outside ---- */
    document.addEventListener("pointerdown", (e) => {
      swallowClick = false;
      if (!list.contains(e.target) && !(button && button.contains(e.target))) close({ restoreFocus: false });
    }, true);
    // The list is fixed to the viewport, so it would drift away from its target.
    addEventListener("scroll", (e) => { if (e.target !== list) close(); }, true);
    addEventListener("resize", () => close());
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initContextMenus());
  } else {
    initContextMenus();
  }
}
