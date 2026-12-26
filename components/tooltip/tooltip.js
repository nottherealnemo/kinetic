/**
 * Kinetic — Tooltip behavior.
 * Shows on hover (after tooltip.delay) and immediately on keyboard focus.
 * Hides on pointer leave, blur, or Escape. Idempotent.
 *
 * Markup contract:
 *   .kx-tooltip-wrap
 *     > <trigger> [aria-describedby=<tipId>]
 *     > .kx-tooltip#<tipId>[role=tooltip][hidden]
 */
export function initTooltips(root = document) {
  for (const wrap of root.querySelectorAll(".kx-tooltip-wrap")) {
    if (wrap.dataset.kxWired === "true") continue;
    wrap.dataset.kxWired = "true";

    const tip = wrap.querySelector(".kx-tooltip");
    if (!tip) continue;
    const delay = parseInt(getComputedStyle(wrap).getPropertyValue("--kx-tooltip-delay"), 10) || 300;
    let timer = 0;

    const EDGE = 8;
    const show = () => {
      clearTimeout(timer);
      // Centered tooltips near the viewport edge would be cut off; nudge
      // them back inside. Vertical flipping is left to data-placement.
      // Not innerWidth: on phones it grows with overflowing content.
      const vw = document.documentElement.clientWidth;
      const w = wrap.getBoundingClientRect(), center = w.left + w.width / 2;
      // Measured at the left edge, never where it would overflow: on phones even a
      // moment of overflow widens the viewport, and it stays widened.
      tip.style.transform = `translateX(${EDGE - center}px)`;
      tip.hidden = false;
      const { width } = tip.getBoundingClientRect(), base = center - width / 2;
      const shift = Math.max(EDGE, Math.min(base, vw - EDGE - width)) - base;
      tip.style.transform = shift ? `translateX(calc(-50% + ${shift}px))` : "";
    };
    const hide = () => { clearTimeout(timer); tip.hidden = true; };

    wrap.addEventListener("pointerenter", () => { clearTimeout(timer); timer = setTimeout(show, delay); });
    wrap.addEventListener("pointerleave", () => { if (!wrap.contains(document.activeElement)) hide(); else clearTimeout(timer); });
    wrap.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) show(); });
    wrap.addEventListener("focusout", (e) => { if (!wrap.contains(e.relatedTarget)) hide(); });

    // Escape dismisses without moving focus. Listen on document so it works
    // while the pointer is hovering and focus is elsewhere.
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !tip.hidden) hide();
    });
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initTooltips());
  } else {
    initTooltips();
  }
}
