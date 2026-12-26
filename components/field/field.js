/**
 * Kinetic — Field behavior. Idempotent.
 *
 * Markup contract:
 *   .kx-field[data-orientation?="horizontal"][data-validate?]
 *     > label.kx-field-label[for?]          (or <span class="kx-field-label"> for a grouped control)
 *     > the control: input | select | textarea | .kx-input-group[role=group] | [data-kx-field-control]
 *     > .kx-field-hint (optional)
 *     > .kx-field-error (optional; may start hidden or empty)
 *
 * Wiring, so every control is announced with its label, help and error:
 *   - the label points at the control (for=id); a grouped control gets
 *     role="group" and aria-labelledby the label, and clicking the label
 *     focuses its first input;
 *   - aria-describedby lists the hint and, while it is shown, the error
 *     (ids that were already there are kept);
 *   - aria-invalid and data-state="error" follow the error.
 *
 * With data-validate the browser's own constraint checks run: after the first
 * blur, and on submit of the enclosing form, where the first invalid field
 * gets focus and the submit is stopped. Messages come from
 * data-error-required / data-error-type / data-error-pattern / data-error-range /
 * data-error-length on the field, falling back to the browser's message.
 * Fixing the value clears the error as you type.
 *
 * App code: setFieldError(field, message) / clearFieldError(field), or
 * dispatch "kx-field-set-error" with detail { message } on the field.
 * Changes dispatch "kx-field-change" with detail { invalid, message }.
 */
const CONTROL = "input:not([type=hidden]), select, textarea";
let uid = 0;
const newId = (prefix) => `${prefix}-${(++uid).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const ensureId = (el, prefix) => (el.id ||= newId(prefix));

function partsOf(field) {
  const own = (sel) => [...field.querySelectorAll(sel)].find((el) => el.closest(".kx-field") === field) ?? null;
  const group = own(".kx-input-group");
  const groupInputs = group ? [...group.querySelectorAll(CONTROL)] : [];
  const control = own("[data-kx-field-control]") ?? (groupInputs.length > 1 ? group : own(CONTROL));
  return { label: own(".kx-field-label"), hint: own(".kx-field-hint"), error: own(".kx-field-error"), control, grouped: control === group && groupInputs.length > 1, inputs: groupInputs.length > 1 ? groupInputs : control ? [control] : [] };
}

/** The elements that receive aria-describedby / aria-invalid (every input of a group). */
function targets(p) { return p.grouped ? p.inputs : p.control ? [p.control] : []; }

/**
 * Sync aria-describedby / aria-invalid with what is shown. On first wiring
 * (keep = true) only add: links the author already wrote, even to a
 * still-hidden error that their own script will show, are left in place.
 */
function describe(p, { keep = false } = {}) {
  const showError = p.error && !p.error.hidden && p.error.textContent.trim() !== "";
  for (const el of targets(p)) {
    const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
    const want = ids.filter((id) => id !== p.hint?.id && (keep || id !== p.error?.id));
    // Keep the field's own hint and error first, then anything else (addons, app text).
    const own = [];
    if (p.hint && !p.hint.hidden) own.push(ensureId(p.hint, "kx-hint"));
    if (showError) own.push(ensureId(p.error, "kx-error"));
    const next = [...own, ...want];
    if (next.length) el.setAttribute("aria-describedby", next.join(" ")); else el.removeAttribute("aria-describedby");
    // Only a field that has an error element owns aria-invalid; otherwise leave the app's value alone.
    if (!p.error || (keep && !showError)) continue;
    if (showError) el.setAttribute("aria-invalid", "true"); else el.removeAttribute("aria-invalid");
  }
  return showError;
}

function show(field, message) {
  const p = partsOf(field);
  if (message) {
    if (!p.error) {
      p.error = document.createElement("span");
      p.error.className = "kx-field-error";
      field.appendChild(p.error);
    }
    ensureId(p.error, "kx-error");
    p.error.textContent = message;
    p.error.hidden = false;
    field.setAttribute("data-state", "error");
  } else {
    if (p.error) { p.error.textContent = ""; p.error.hidden = true; }
    if (field.getAttribute("data-state") === "error") field.removeAttribute("data-state");
  }
  describe(p);
  field.dispatchEvent(new CustomEvent("kx-field-change", { bubbles: true, detail: { invalid: !!message, message: message || "" } }));
}

/** The message for the first failing check, or "" when the field is valid. */
function messageFor(field) {
  const p = partsOf(field);
  for (const el of p.inputs) {
    if (typeof el.checkValidity !== "function" || el.disabled || el.checkValidity()) continue;
    const v = el.validity, d = field.dataset;
    if (v.valueMissing) return d.errorRequired || el.validationMessage;
    if (v.typeMismatch) return d.errorType || el.validationMessage;
    if (v.patternMismatch) return d.errorPattern || el.validationMessage;
    if (v.rangeUnderflow || v.rangeOverflow || v.stepMismatch) return d.errorRange || el.validationMessage;
    if (v.tooShort || v.tooLong) return d.errorLength || el.validationMessage;
    return el.validationMessage;
  }
  return "";
}

export function setFieldError(field, message) { if (field) show(field, message || ""); }
export function clearFieldError(field) { if (field) show(field, ""); }
/** Runs the field's checks now and shows the result. Returns true when valid. */
export function validateField(field) { const m = messageFor(field); show(field, m); return !m; }

export function initFields(root = document) {
  for (const field of root.querySelectorAll(".kx-field")) {
    if (field.dataset.kxWired === "true") continue;
    const p = partsOf(field);
    if (!p.control) continue;
    field.dataset.kxWired = "true";

    if (p.grouped) {
      p.control.setAttribute("role", "group");
      if (p.label) {
        p.control.setAttribute("aria-labelledby", ensureId(p.label, "kx-label"));
        if (p.label.tagName === "LABEL") p.label.removeAttribute("for");
        p.label.addEventListener("click", (e) => { e.preventDefault(); p.inputs.find((i) => !i.disabled)?.focus(); });
      }
    } else if (p.control.labels?.length || p.control.hasAttribute("aria-labelledby") || p.control.hasAttribute("aria-label")) {
      // Already labelled (a wrapping <label class="kx-field">, for=, or ARIA): leave it.
    } else if (p.label?.tagName === "LABEL" && p.control.matches(CONTROL)) {
      p.label.htmlFor = ensureId(p.control, "kx-control");
    } else if (p.label) {
      p.control.setAttribute("aria-labelledby", ensureId(p.label, "kx-label"));
    }
    // A required control shows the mark; screen readers hear "required" from the control itself.
    const required = p.inputs.some((i) => i.required);
    if (required && p.label && !p.label.querySelector(".kx-field-required") && !p.label.querySelector(".kx-field-optional")) {
      const mark = document.createElement("span");
      mark.className = "kx-field-required";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = "*";
      p.label.appendChild(mark);
    }
    if (field.getAttribute("data-state") === "error" && p.error && p.error.textContent.trim()) p.error.hidden = false;
    describe(p, { keep: true });
    // data-state="error" with no message element: still mark the control invalid.
    if (field.getAttribute("data-state") === "error" && !p.error) for (const el of targets(p)) el.setAttribute("aria-invalid", "true");

    field.addEventListener("kx-field-set-error", (e) => show(field, e.detail?.message || ""));

    if (field.hasAttribute("data-validate")) {
      let touched = false;
      field.addEventListener("focusout", (e) => {
        if (field.contains(e.relatedTarget)) return; // still inside a grouped control
        touched = true;
        validateField(field);
      });
      field.addEventListener("input", () => {
        if (!touched && field.getAttribute("data-state") !== "error") return;
        // Clear as soon as it is fixed; don't nag with a new message mid-typing.
        if (!messageFor(field)) show(field, "");
      });
      field.addEventListener("change", () => { if (touched || field.getAttribute("data-state") === "error") validateField(field); });
    }
  }

  // Forms with validated fields: check them all on submit and focus the first problem.
  for (const form of root.querySelectorAll("form")) {
    if (form.dataset.kxFieldsWired === "true" || !form.querySelector(".kx-field[data-validate]")) continue;
    form.dataset.kxFieldsWired = "true";
    form.noValidate = true; // our messages replace the browser's bubbles
    form.addEventListener("submit", (e) => {
      const fields = [...form.querySelectorAll(".kx-field[data-validate]")];
      const bad = fields.filter((f) => !validateField(f));
      if (!bad.length) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const first = partsOf(bad[0]).inputs.find((i) => !i.checkValidity()) ?? partsOf(bad[0]).inputs[0];
      first?.focus();
    }, true);
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initFields());
  } else {
    initFields();
  }
}
