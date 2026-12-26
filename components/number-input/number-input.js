/**
 * Kinetic — Number Input behavior. Idempotent.
 *
 * Markup contract:
 *   .kx-number-input[data-kx-number-input]
 *     > button.kx-number-input-step[data-step="down"][aria-label]
 *     > input.kx-input[type=number][min?][max?][step?]
 *     > button.kx-number-input-step[data-step="up"][aria-label]
 *
 * The control is a native number input, so typing, Up / Down Arrow, min, max,
 * step and form posts come from the browser and Field can validate it.
 * The buttons step it (hold to repeat) and announce the new value. They are
 * left out of the Tab order because the arrow keys already do their job, and
 * use aria-disabled at a limit so a pressed button never loses focus.
 * An out-of-range number that was typed is kept, so Field can explain it.
 *
 * Every step fires the input's own "input" event, and "change" on release.
 */
const HOLD_DELAY = 400;
const HOLD_EVERY = 90;

export function initNumberInputs(root = document) {
  for (const box of root.querySelectorAll(".kx-number-input[data-kx-number-input]")) {
    if (box.dataset.kxWired === "true") continue;
    const input = box.querySelector("input.kx-input");
    const buttons = [...box.querySelectorAll(".kx-number-input-step")];
    if (!input || !buttons.length) continue;
    box.dataset.kxWired = "true";

    const status = document.createElement("span");
    status.className = "kx-number-input-status";
    status.setAttribute("role", "status");
    box.appendChild(status);

    const dirOf = (btn) => (btn.dataset.step === "down" ? -1 : 1);
    function blocked(dir) {
      if (input.disabled || input.readOnly) return true;
      if (input.value === "") return false;
      const limit = dir < 0 ? input.min : input.max;
      return limit !== "" && (dir < 0 ? input.valueAsNumber <= Number(limit) : input.valueAsNumber >= Number(limit));
    }
    function sync() {
      for (const btn of buttons) btn.setAttribute("aria-disabled", String(blocked(dirOf(btn))));
    }
    function step(dir) {
      if (blocked(dir)) return false;
      // From empty, start at the minimum instead of one step away from 0.
      if (input.value === "") input.value = input.min || "0";
      else if (dir < 0) input.stepDown();
      else input.stepUp();
      input.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    }

    for (const btn of buttons) {
      btn.type = "button";
      btn.tabIndex = -1;
      const dir = dirOf(btn);
      let timer = null;
      let held = false;
      const commit = () => {
        input.dispatchEvent(new Event("change", { bubbles: true }));
        status.textContent = input.value;
      };
      const stop = (e) => {
        if (timer === null) return;
        clearTimeout(timer);
        timer = null;
        if (held) commit();
        // Only a release on the button is followed by a click to ignore.
        if (e.type !== "pointerup") held = false;
      };
      const repeat = () => {
        if (!step(dir)) return;
        held = true;
        timer = setTimeout(repeat, HOLD_EVERY);
      };
      btn.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        held = false;
        clearTimeout(timer);
        timer = setTimeout(repeat, HOLD_DELAY);
      });
      for (const type of ["pointerup", "pointerleave", "pointercancel"]) btn.addEventListener(type, stop);
      // One step per click; the click that ends a hold has already been counted.
      btn.addEventListener("click", () => {
        if (held) { held = false; return; }
        if (step(dir)) commit();
      });
      // Touch: a long press repeats the step instead of opening the browser's menu.
      btn.addEventListener("contextmenu", (e) => e.preventDefault());
    }

    input.addEventListener("input", sync);
    input.form?.addEventListener("reset", () => setTimeout(sync));
    sync();
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initNumberInputs());
  } else {
    initNumberInputs();
  }
}
