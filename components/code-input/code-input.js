/**
 * Kinetic — Code Input behavior. Idempotent.
 *
 * Markup contract:
 *   .kx-code-input[data-kx-code-input][data-group?][data-kind?="numeric"|"alphanumeric"]
 *     > input.kx-code-input-field[maxlength]    maxlength is the number of cells
 *
 * There is one real input, not one per character, so the label, paste, SMS
 * autofill, undo, form posts and Field validation all work as in any text box
 * and screen readers hear one field. The script draws a cell per character
 * (aria-hidden) under the transparent input and keeps them in step.
 *
 * - Characters that can't be in the code are dropped: pasting "123 456" or
 *   "123-456" gives 123456. data-kind="alphanumeric" also allows A–Z, upper-cased.
 * - Clicking a cell or using Left / Right moves to it; typing replaces it.
 * - Dispatches "kx-code-complete" with detail { value } when the last cell is
 *   filled. Nothing is submitted for you.
 */
export function initCodeInputs(root = document) {
  for (const box of root.querySelectorAll(".kx-code-input[data-kx-code-input]")) {
    if (box.dataset.kxWired === "true") continue;
    const input = box.querySelector(".kx-code-input-field");
    const length = input?.maxLength ?? -1;
    if (length < 1) continue;
    box.dataset.kxWired = "true";

    const alpha = box.dataset.kind === "alphanumeric";
    const clean = (text) => (alpha ? text.toUpperCase().replace(/[^A-Z0-9]/g, "") : text.replace(/[^0-9]/g, ""));
    const every = Number(box.dataset.group) || 0;

    const row = document.createElement("span");
    row.className = "kx-code-input-cells";
    row.setAttribute("aria-hidden", "true");
    const cells = Array.from({ length }, (_, i) => {
      const cell = document.createElement("span");
      cell.className = "kx-code-input-cell";
      if (every && i && i % every === 0) cell.setAttribute("data-group-start", "");
      row.appendChild(cell);
      return cell;
    });
    box.appendChild(row);

    let last = input.value;
    function draw() {
      cells.forEach((cell, i) => {
        const ch = input.value[i] ?? "";
        if (cell.textContent === ch) return;
        cell.replaceChildren();
        if (!ch) return;
        const span = document.createElement("span");
        span.className = "kx-code-input-char";
        span.textContent = ch;
        cell.appendChild(span);
      });
      mark();
    }
    // The cell the caret is on, or every cell in a selection.
    function mark() {
      const from = Math.min(input.selectionStart ?? 0, length - 1);
      const to = Math.max(from + 1, input.selectionEnd ?? 0);
      cells.forEach((cell, i) => cell.toggleAttribute("data-active", i >= from && i < to));
    }
    function changed() {
      draw();
      if (input.value.length === length && input.value !== last) {
        box.dispatchEvent(new CustomEvent("kx-code-complete", { bubbles: true, detail: { value: input.value } }));
      }
      last = input.value;
    }

    // Typing on a filled cell replaces its character instead of being refused by maxlength.
    input.addEventListener("beforeinput", (e) => {
      if (e.inputType !== "insertText" || !e.data) return;
      if (!clean(e.data)) { e.preventDefault(); return; }
      const at = input.selectionStart;
      if (at === input.selectionEnd && at < input.value.length) input.setSelectionRange(at, at + 1);
    });
    input.addEventListener("input", () => {
      const next = clean(input.value).slice(0, length);
      if (next !== input.value) {
        const at = clean(input.value.slice(0, input.selectionStart)).length;
        input.value = next;
        input.setSelectionRange(at, at);
      }
      changed();
    });
    // maxlength would cut "123 456" before the space could be dropped, so paste is handled here.
    input.addEventListener("paste", (e) => {
      const text = clean(e.clipboardData?.getData("text") ?? "");
      e.preventDefault();
      if (!text || input.disabled || input.readOnly) return;
      const from = text.length >= length ? 0 : input.selectionStart;
      const to = text.length >= length ? input.value.length : Math.max(input.selectionEnd, from + text.length);
      const value = (input.value.slice(0, from) + text + input.value.slice(to)).slice(0, length);
      input.value = value;
      const at = Math.min(from + text.length, value.length);
      input.setSelectionRange(at, at);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    // The hidden text doesn't line up with the cells, so place the caret by cell.
    input.addEventListener("click", (e) => {
      if (input.selectionStart !== input.selectionEnd) return;
      const hit = cells.findIndex((cell) => e.clientX <= cell.getBoundingClientRect().right);
      const at = Math.min(hit < 0 ? length : hit, input.value.length);
      input.setSelectionRange(at, at);
      mark();
    });
    input.addEventListener("focus", mark);
    document.addEventListener("selectionchange", () => { if (document.activeElement === input) mark(); });
    input.form?.addEventListener("reset", () => setTimeout(() => { last = input.value; draw(); }));
    draw();
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initCodeInputs());
  } else {
    initCodeInputs();
  }
}
