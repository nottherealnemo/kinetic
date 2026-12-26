/**
 * Kinetic — Stepper controller for multi-step forms.
 * The .kx-stepper indicator works without this script. This wires an
 * indicator to step panels with Back / Next buttons, checks the current
 * panel before moving on, and keeps the indicator in sync.
 * Idempotent: safe to re-run after rendering stories.
 *
 * Markup contract:
 *   .kx-steps[data-kx-steps]
 *     > ol.kx-stepper > li.kx-stepper-step  (one per panel, same order)
 *     > section.kx-steps-panel[aria-labelledby=<headingId>]  (all but the current are hidden)
 *         > h2#<headingId>[tabindex=-1]
 *         > button[data-step-back]  /  button[data-step-next]  /  button[data-step-finish]
 *     > .kx-steps-done[hidden]?   (shown after finishing)
 *
 * A panel is valid when every native control passes checkValidity() and
 * nothing inside has aria-invalid="true" (e.g. a Date Picker error).
 * Events on the root: "kx-step-change" (detail.index), "kx-steps-complete".
 */
const STATUS_TEXT = { complete: "completed", current: "current step", error: "needs attention", upcoming: "not started" };

function setStatus(step, status) {
  step.dataset.status = status;
  if (status === "current" || status === "error") step.setAttribute("aria-current", "step");
  else step.removeAttribute("aria-current");
  let sr = step.querySelector(".kx-stepper-sr");
  if (!sr) {
    sr = document.createElement("span");
    sr.className = "kx-stepper-sr";
    step.appendChild(sr);
  }
  sr.textContent = `, ${STATUS_TEXT[status]}`;
}

function controls(panel) {
  return Array.from(panel.querySelectorAll("input, select, textarea"))
    .filter((el) => !el.disabled && el.type !== "hidden" && !el.closest("[hidden]"));
}

function fieldError(el, message) {
  const field = el.closest(".kx-field");
  if (!field) return;
  let err = field.querySelector(".kx-field-error[data-steps-error]");
  if (!message) {
    if (err) err.hidden = true;
    if (!field.querySelector(".kx-field-error:not([hidden])")) field.removeAttribute("data-state");
    return;
  }
  if (!err) {
    err = document.createElement("span");
    err.className = "kx-field-error";
    err.dataset.stepsError = "";
    err.id = `${el.id || "field"}-steps-error`;
    field.appendChild(err);
    const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
    if (!ids.includes(err.id)) el.setAttribute("aria-describedby", [...ids, err.id].join(" "));
  }
  err.textContent = message;
  err.hidden = false;
  field.dataset.state = "error";
}

/** Check one panel; mark invalid fields and return the first invalid control (or null). */
function validate(panel) {
  // Let components that validate on change (Date Picker) report empty required values.
  for (const el of panel.querySelectorAll(".kx-date-picker-input")) el.dispatchEvent(new Event("change", { bubbles: true }));
  let first = null;
  for (const el of controls(panel)) {
    const nativeOk = el.checkValidity();
    // A control that already reported its own error (Date Picker) keeps that one message.
    if (!nativeOk && el.getAttribute("aria-invalid") !== "true") {
      el.setAttribute("aria-invalid", "true");
      fieldError(el, el.dataset.errorMessage || el.validationMessage);
    }
    if (!first && (!nativeOk || el.getAttribute("aria-invalid") === "true")) first = el;
  }
  // File Upload: a required upload needs at least one listed file.
  for (const box of panel.querySelectorAll(".kx-file-upload[data-required]")) {
    const ok = box.querySelectorAll(".kx-file-upload-item").length > 0;
    const err = box.querySelector(".kx-file-upload-error");
    if (!ok && err) { err.textContent = box.dataset.required || "Add at least one file."; err.hidden = false; box.dataset.state = "error"; }
    if (!ok && !first) first = box.querySelector(".kx-file-upload-input");
  }
  return first;
}

export function goToStep(root, index) {
  root.dispatchEvent(new CustomEvent("kx-steps-goto", { detail: { index } }));
}

export function initSteppers(root = document) {
  for (const box of root.querySelectorAll(".kx-steps[data-kx-steps]")) {
    if (box.dataset.kxWired === "true") continue;
    box.dataset.kxWired = "true";

    const steps  = Array.from(box.querySelectorAll(".kx-stepper .kx-stepper-step"));
    const panels = Array.from(box.querySelectorAll(".kx-steps-panel"));
    const done   = box.querySelector(".kx-steps-done");
    if (!panels.length || steps.length !== panels.length) continue;

    let current = Math.max(0, panels.findIndex((p) => !p.hidden));
    let furthest = current;

    function show(index, { focus = true } = {}) {
      current = index;
      furthest = Math.max(furthest, index);
      panels.forEach((p, i) => { p.hidden = i !== index; });
      // Every step before the furthest one reached has passed validation.
      steps.forEach((s, i) => setStatus(s, i === index ? "current" : i < furthest ? "complete" : "upcoming"));
      if (focus) panels[index].querySelector("h1, h2, h3, [data-step-heading]")?.focus();
      box.dispatchEvent(new CustomEvent("kx-step-change", { bubbles: true, detail: { index } }));
    }

    function tryAdvance(finish) {
      const panel = panels[current];
      const bad = validate(panel);
      if (bad) {
        setStatus(steps[current], "error");
        bad.focus();
        return;
      }
      if (finish) {
        steps.forEach((s) => setStatus(s, "complete"));
        panels.forEach((p) => { p.hidden = true; });
        if (done) { done.hidden = false; done.querySelector("h1, h2, h3, [data-step-heading]")?.focus(); }
        box.dispatchEvent(new CustomEvent("kx-steps-complete", { bubbles: true }));
        return;
      }
      if (current < panels.length - 1) show(current + 1);
    }

    box.addEventListener("click", (e) => {
      if (e.target.closest("[data-step-next]"))   { e.preventDefault(); tryAdvance(false); }
      else if (e.target.closest("[data-step-finish]")) { e.preventDefault(); tryAdvance(true); }
      else if (e.target.closest("[data-step-back]"))   { e.preventDefault(); if (current > 0) show(current - 1); }
    });

    // Clear an error as soon as the field is fixed; restore "current" once the panel is clean.
    const recheck = (e) => {
      const el = e.target;
      if (!(el instanceof HTMLElement)) return;
      if (el.matches("input, select, textarea") && el.getAttribute("aria-invalid") === "true" && !el.classList.contains("kx-date-picker-input") && el.checkValidity()) {
        el.removeAttribute("aria-invalid");
        fieldError(el, null);
      }
      const panel = el.closest(".kx-steps-panel");
      const fu = el.closest(".kx-file-upload[data-required]");
      if (fu?.querySelector(".kx-file-upload-item")) {
        const err = fu.querySelector(".kx-file-upload-error");
        if (err) err.hidden = true;
        delete fu.dataset.state;
      }
      const idx = panels.indexOf(panel);
      if (idx === current && steps[idx].dataset.status === "error" && !panel.querySelector("[aria-invalid='true']")) setStatus(steps[idx], "current");
    };
    box.addEventListener("input", recheck);
    box.addEventListener("change", recheck);
    box.addEventListener("kx-date-change", recheck);
    box.addEventListener("kx-files-added", recheck);

    // Jumping (e.g. from a Command Palette) is allowed back to any step already reached.
    box.addEventListener("kx-steps-goto", (e) => {
      const i = e.detail?.index;
      if (Number.isInteger(i) && i >= 0 && i <= furthest && i < panels.length) {
        if (done) done.hidden = true;
        show(i);
      }
    });

    show(current, { focus: false });
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initSteppers());
  } else {
    initSteppers();
  }
}
