/**
 * Kinetic — Date Picker behavior.
 * A typed text field plus a calendar popover (WAI-ARIA date picker dialog
 * pattern). Idempotent: safe to re-run after rendering stories.
 *
 * Markup contract:
 *   .kx-date-picker[data-kx-date-picker]
 *       [data-min="YYYY-MM-DD"] [data-max="YYYY-MM-DD"]
 *       [data-today="YYYY-MM-DD"]   (optional, pins "today" for demos/tests)
 *     > input.kx-input.kx-date-picker-input
 *     > button.kx-date-picker-trigger[aria-haspopup=dialog][aria-expanded][aria-controls=<popId>]
 *     > div.kx-date-picker-popover#<popId>[role=dialog][hidden]   (filled by this script)
 *
 * Values are ISO dates (YYYY-MM-DD). A valid choice sets data-value on the
 * root and dispatches "kx-date-change" with detail.value. Invalid or
 * out-of-range typed values set aria-invalid and show a .kx-field-error.
 */
import { registerWindow, windowOpened } from "../window-layers/window-layers.js";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const WEEKDAYS = [["Mo","Monday"],["Tu","Tuesday"],["We","Wednesday"],["Th","Thursday"],["Fr","Friday"],["Sa","Saturday"],["Su","Sunday"]];

const pad = (n) => String(n).padStart(2, "0");
const toIso = (t) => { const d = new Date(t); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
const DAY = 86400000;

/** Parse YYYY-MM-DD to a UTC timestamp, or null if malformed or not a real date. */
function parseIso(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? "").trim());
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2] - 1, +m[3]];
  const t = Date.UTC(y, mo, d);
  const back = new Date(t);
  return back.getUTCFullYear() === y && back.getUTCMonth() === mo && back.getUTCDate() === d ? t : null;
}

function addMonths(t, n) {
  const d = new Date(t);
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + n, day = d.getUTCDate();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(day, last));
}

const longLabel = (t) => {
  const d = new Date(t);
  return `${WEEKDAYS[(d.getUTCDay() + 6) % 7][1]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

export function initDatePickers(root = document) {
  for (const picker of root.querySelectorAll(".kx-date-picker[data-kx-date-picker]")) {
    if (picker.dataset.kxWired === "true") continue;
    picker.dataset.kxWired = "true";

    const input   = picker.querySelector(".kx-date-picker-input");
    const trigger = picker.querySelector(".kx-date-picker-trigger");
    const pop     = picker.querySelector(".kx-date-picker-popover");
    if (!input || !trigger || !pop) continue;

    const min = parseIso(picker.dataset.min);
    const max = parseIso(picker.dataset.max);
    const now = new Date();
    const today = parseIso(picker.dataset.today) ?? Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const clamp = (t) => Math.min(max ?? t, Math.max(min ?? t, t));
    const inRange = (t) => (min === null || t >= min) && (max === null || t <= max);

    let selected = parseIso(input.value);
    let focusDay = clamp(selected ?? today);
    const popId = pop.id || `${input.id || "dp"}-calendar`;
    pop.id = popId;
    trigger.setAttribute("aria-controls", popId);

    /* ---- error message wiring ---- */
    const field = picker.closest(".kx-field");
    let errorEl = null;
    function setError(msg) {
      if (!msg) {
        input.removeAttribute("aria-invalid");
        field?.removeAttribute("data-state");
        if (errorEl) errorEl.hidden = true;
        return;
      }
      if (!errorEl) {
        errorEl = document.createElement("span");
        errorEl.className = "kx-field-error";
        errorEl.id = `${popId}-error`;
        (field ?? picker).appendChild(errorEl);
        const ids = (input.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
        input.setAttribute("aria-describedby", [...ids, errorEl.id].join(" "));
      }
      errorEl.textContent = msg;
      errorEl.hidden = false;
      input.setAttribute("aria-invalid", "true");
      field?.setAttribute("data-state", "error");
    }

    function commit(t, { fromTyping = false } = {}) {
      selected = t;
      focusDay = t;
      if (!fromTyping) input.value = toIso(t);
      picker.dataset.value = toIso(t);
      setError(null);
      picker.dispatchEvent(new CustomEvent("kx-date-change", { bubbles: true, detail: { value: toIso(t) } }));
    }

    /* ---- popover rendering ---- */
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-modal", "false");
    // Month arrows: Lucide "chevron-left" / "chevron-right" (icons/lucide; ISC and MIT, see LICENSE-lucide.txt).
    pop.innerHTML = `
      <div class="kx-date-picker-header">
        <button type="button" class="kx-date-picker-nav" data-nav="-1" aria-label="Previous month"><svg data-lucide="chevron-left" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m15 18-6-6 6-6"/></svg></button>
        <h2 class="kx-date-picker-title" id="${popId}-title" aria-live="polite"></h2>
        <button type="button" class="kx-date-picker-nav" data-nav="1" aria-label="Next month"><svg data-lucide="chevron-right" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m9 18 6-6-6-6"/></svg></button>
      </div>
      <table class="kx-date-picker-grid" role="grid" aria-labelledby="${popId}-title">
        <thead><tr>${WEEKDAYS.map(([s, l]) => `<th scope="col" abbr="${l}">${s}</th>`).join("")}</tr></thead>
        <tbody></tbody>
      </table>`;
    pop.setAttribute("aria-labelledby", `${popId}-title`);
    const title = pop.querySelector(".kx-date-picker-title");
    const tbody = pop.querySelector("tbody");

    function render() {
      const d = new Date(focusDay);
      const y = d.getUTCFullYear(), m = d.getUTCMonth();
      title.textContent = `${MONTHS[m]} ${y}`;
      const first = Date.UTC(y, m, 1);
      const start = first - ((new Date(first).getUTCDay() + 6) % 7) * DAY; // Monday-first grid
      let html = "";
      for (let w = 0; w < 6; w++) {
        html += "<tr>";
        for (let i = 0; i < 7; i++) {
          const t = start + (w * 7 + i) * DAY;
          const inMonth = new Date(t).getUTCMonth() === m;
          const attrs = [
            `data-date="${toIso(t)}"`,
            `aria-label="${longLabel(t)}"`,
            `tabindex="${t === focusDay ? 0 : -1}"`,
            t === selected ? 'aria-selected="true"' : "",
            t === today ? 'aria-current="date"' : "",
            inRange(t) ? "" : 'aria-disabled="true"',
            inMonth ? "" : "data-outside"
          ].filter(Boolean).join(" ");
          html += `<td role="gridcell"><button type="button" class="kx-date-picker-day" ${attrs}>${new Date(t).getUTCDate()}</button></td>`;
        }
        html += "</tr>";
      }
      tbody.innerHTML = html;
      const prev = pop.querySelector('[data-nav="-1"]'), next = pop.querySelector('[data-nav="1"]');
      prev.disabled = min !== null && Date.UTC(y, m, 0) < min;
      next.disabled = max !== null && Date.UTC(y, m + 1, 1) > max;
    }

    const isOpen = () => !pop.hidden;
    const focusCurrent = () => pop.querySelector(`[data-date="${toIso(focusDay)}"]`)?.focus();

    // Below the field if the calendar fits, else above, else the roomier side
    // with the days scrolling inside.
    function place() {
      const inset = 8;
      pop.removeAttribute("data-side");
      pop.style.maxHeight = "";
      const r = pop.getBoundingClientRect();
      const box = picker.getBoundingClientRect();
      const below = innerHeight - inset - r.top;
      const above = box.top - (r.top - box.bottom) - inset;
      if (r.height <= below) return;
      if (above > below) pop.setAttribute("data-side", "top");
      if (r.height > Math.max(above, below)) pop.style.maxHeight = `${Math.floor(Math.max(above, below))}px`;
    }

    function open() {
      if (isOpen()) return;
      const typed = parseIso(input.value);
      focusDay = clamp(typed ?? selected ?? today);
      render();
      pop.hidden = false;
      place();
      trigger.setAttribute("aria-expanded", "true");
      focusCurrent();
      windowOpened(pop);
    }

    function close({ restoreFocus = true } = {}) {
      if (!isOpen()) return;
      pop.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
      if (restoreFocus) trigger.focus();
    }

    function moveTo(t) {
      const before = new Date(focusDay).getUTCMonth();
      focusDay = t;
      if (new Date(t).getUTCMonth() !== before || !pop.querySelector(`[data-date="${toIso(t)}"]`)) render();
      else for (const b of tbody.querySelectorAll("button")) b.tabIndex = b.dataset.date === toIso(t) ? 0 : -1;
      focusCurrent();
    }

    registerWindow(pop, () => close({ restoreFocus: pop.contains(document.activeElement) }));
    trigger.addEventListener("click", () => (isOpen() ? close() : open()));
    addEventListener("resize", () => { if (isOpen()) place(); });

    pop.addEventListener("click", (e) => {
      const nav = e.target.closest(".kx-date-picker-nav");
      if (nav) { focusDay = addMonths(focusDay, +nav.dataset.nav); render(); return; }
      const day = e.target.closest(".kx-date-picker-day");
      if (day && day.getAttribute("aria-disabled") !== "true") { commit(parseIso(day.dataset.date)); close(); }
    });

    pop.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (!e.target.classList.contains("kx-date-picker-day")) return;
      const wd = (new Date(focusDay).getUTCDay() + 6) % 7;
      const moves = {
        ArrowLeft: () => focusDay - DAY,
        ArrowRight: () => focusDay + DAY,
        ArrowUp: () => focusDay - 7 * DAY,
        ArrowDown: () => focusDay + 7 * DAY,
        Home: () => focusDay - wd * DAY,
        End: () => focusDay + (6 - wd) * DAY,
        PageUp: () => addMonths(focusDay, e.shiftKey ? -12 : -1),
        PageDown: () => addMonths(focusDay, e.shiftKey ? 12 : 1)
      };
      if (moves[e.key]) { e.preventDefault(); moveTo(moves[e.key]()); }
      else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (inRange(focusDay)) { commit(focusDay); close(); }
      }
    });

    // Typed entry: validate on change (blur or Enter), not on every keystroke.
    function validateTyped() {
      const raw = input.value.trim();
      if (!raw) {
        selected = null;
        delete picker.dataset.value;
        if (input.required) setError("Enter a date.");
        else setError(null);
        return;
      }
      const t = parseIso(raw);
      if (t === null) { setError("Use the format YYYY-MM-DD, for example 2027-01-15."); return; }
      if (!inRange(t)) {
        const range = min !== null && max !== null ? `between ${toIso(min)} and ${toIso(max)}`
          : min !== null ? `on or after ${toIso(min)}` : `on or before ${toIso(max)}`;
        setError(`Choose a date ${range}.`);
        return;
      }
      commit(t, { fromTyping: true });
    }
    input.addEventListener("change", validateTyped);
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" && e.altKey) { e.preventDefault(); open(); }
    });

    document.addEventListener("pointerdown", (e) => {
      if (isOpen() && !picker.contains(e.target)) close({ restoreFocus: false });
    });
    picker.addEventListener("focusout", (e) => {
      if (isOpen() && e.relatedTarget && !picker.contains(e.relatedTarget)) close({ restoreFocus: false });
    });

    if (selected !== null) picker.dataset.value = toIso(selected);
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initDatePickers());
  } else {
    initDatePickers();
  }
}
