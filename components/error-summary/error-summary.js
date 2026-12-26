/**
 * Kinetic — Error Summary behavior. Idempotent.
 *
 * Markup contract:
 *   form with .kx-field[data-validate] fields
 *     > .kx-alert.kx-error-summary[data-tone="danger"][data-kx-error-summary][hidden]   (empty; at the top)
 *
 * Field checks the form on submit and marks what is wrong. When two or more
 * fields fail, this lists them at the top of the form and takes focus, so the
 * count and every message are heard at once. Each entry is a link that focuses
 * its field. With one problem Field has already focused it, so nothing is shown.
 *
 * As fields are fixed their entries are struck through (and the title counts
 * down) instead of being removed, so the form doesn't jump while someone types.
 * The list is rebuilt on the next submit.
 *
 * App code: after marking server errors with setFieldError, call
 * showErrorSummary(form).
 */
let uid = 0;
const ERROR = '.kx-field[data-state="error"]';
const entries = new WeakMap(); // summary → [{ field, item, link }]

const labelOf = (field) => {
  const label = field.querySelector(".kx-field-label")?.cloneNode(true);
  label?.querySelectorAll(".kx-field-required, .kx-field-optional").forEach((n) => n.remove());
  return label?.textContent.trim() ?? "";
};
const messageOf = (field) => field.querySelector(".kx-field-error")?.textContent.trim() ?? "";

function setTitle(summary) {
  const all = entries.get(summary);
  const left = all.filter((e) => !e.item.hasAttribute("data-fixed")).length;
  summary.querySelector(".kx-alert-title").textContent =
    left === 0 ? "All fixed. You can send the form again."
    : left === all.length ? `Fix ${left} problems to continue`
    : `${left} of ${all.length} problems left`;
}

function describe({ field, item, link }) {
  const fixed = field.dataset.state !== "error";
  item.toggleAttribute("data-fixed", fixed);
  if (!fixed) link.textContent = `${labelOf(field)}: ${messageOf(field)}`;
  if (fixed) link.setAttribute("aria-label", `Fixed. ${link.textContent}`); else link.removeAttribute("aria-label");
}

/** List the form's current field errors. Focuses the summary when it is shown. */
export function showErrorSummary(form) {
  const summary = form?.querySelector("[data-kx-error-summary]");
  if (!summary) return;
  const fields = [...form.querySelectorAll(ERROR)];
  if (fields.length < 2) { summary.hidden = true; entries.delete(summary); return; }

  const body = document.createElement("div");
  const title = document.createElement("p");
  title.className = "kx-alert-title";
  title.id = `kx-error-summary-${++uid}`;
  const list = document.createElement("ul");
  list.className = "kx-error-summary-list";
  entries.set(summary, fields.map((field) => {
    const item = document.createElement("li");
    item.className = "kx-error-summary-item";
    const link = document.createElement("a");
    link.className = "kx-error-summary-link";
    const control = field.querySelector('[aria-invalid="true"]');
    link.href = `#${control?.id ?? ""}`;
    link.addEventListener("click", (e) => {
      e.preventDefault();
      // The whole field, so its label and message are in view with the control.
      field.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      control?.focus({ preventScroll: true });
    });
    item.appendChild(link);
    list.appendChild(item);
    const entry = { field, item, link };
    describe(entry);
    return entry;
  }));
  body.append(title, list);
  summary.replaceChildren(body);
  summary.setAttribute("role", "group");
  summary.setAttribute("aria-labelledby", title.id);
  summary.tabIndex = -1;
  summary.hidden = false;
  setTitle(summary);
  summary.focus();
}

export function initErrorSummaries(root = document) {
  for (const summary of root.querySelectorAll("[data-kx-error-summary]")) {
    if (summary.dataset.kxWired === "true") continue;
    const form = summary.closest("form");
    if (!form) continue;
    summary.dataset.kxWired = "true";
    form.addEventListener("kx-field-change", (e) => {
      const entry = entries.get(summary)?.find((x) => x.field === e.target);
      if (!entry) return;
      describe(entry);
      setTitle(summary);
    });
    form.addEventListener("reset", () => { summary.hidden = true; entries.delete(summary); });
  }
}

if (typeof window !== "undefined" && window.document) {
  // Field stops an invalid submit on the form itself, so listen above it and look once it is done.
  document.addEventListener("submit", (e) => {
    if (e.target.querySelector?.("[data-kx-error-summary]")) setTimeout(() => showErrorSummary(e.target));
  }, true);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initErrorSummaries());
  } else {
    initErrorSummaries();
  }
}
