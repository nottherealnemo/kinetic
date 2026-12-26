/**
 * Kinetic — Event Calendar behavior.
 * Turns a plain list of events into a month grid with the chosen day's events
 * beside it (below it when narrow). Idempotent.
 *
 * Markup contract:
 *   .kx-calendar[data-kx-calendar][data-label="Launch calendar"]
 *       [data-value="YYYY-MM-DD"]   day shown first (default: today)
 *       [data-today="YYYY-MM-DD"]   optional, pins "today" for demos / tests
 *     > ul.kx-calendar-source       stays as the readable list without JavaScript
 *         li[data-tone?][data-end?="YYYY-MM-DD"]
 *           > time[datetime="YYYY-MM-DD" or "YYYY-MM-DDTHH:MM"]
 *           > .kx-calendar-event-title   (text or a link)
 *           > .kx-calendar-event-meta?   (place, people)
 *
 * There is always one chosen day. Arrow keys move it, so its events are never
 * out of step with the grid. Month buttons choose the first day with an event
 * in that month (or the 1st). Dispatches "kx-calendar-change"
 * { value, month, count } when the chosen day changes.
 *
 * App code: setCalendarEvents(calendar, [{ date, end?, time?, title, meta?, tone? }]).
 */
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const WEEKDAYS = [["Mon","Monday"],["Tue","Tuesday"],["Wed","Wednesday"],["Thu","Thursday"],["Fri","Friday"],["Sat","Saturday"],["Sun","Sunday"]];
const DAY = 86400000;
const state = new WeakMap();
let uid = 0;

const pad = (n) => String(n).padStart(2, "0");
const toIso = (t) => { const d = new Date(t); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };

/** YYYY-MM-DD to a UTC timestamp, or null if malformed or not a real date. */
function parseIso(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s ?? "").trim());
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return toIso(t) === m[0] ? t : null;
}
const weekday = (t) => (new Date(t).getUTCDay() + 6) % 7; // Monday first
const monthStart = (t, n = 0) => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1); };
const monthName = (t) => { const d = new Date(t); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const dayName = (t) => `${WEEKDAYS[weekday(t)][1]}, ${new Date(t).getUTCDate()} ${monthName(t)}`;
const shortDay = (t) => `${new Date(t).getUTCDate()} ${MONTHS[new Date(t).getUTCMonth()].slice(0, 3)}`;
/** Same day n months on, or that month's last day. */
function addMonths(t, n) {
  const first = monthStart(t, n);
  return Math.min(first + (new Date(t).getUTCDate() - 1) * DAY, monthStart(first, 1) - DAY);
}

function el(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content != null) node.append(content);
  return node;
}

function readSource(list) {
  return [...list.children].map((li) => {
    const stamp = li.querySelector("time")?.getAttribute("datetime") ?? "";
    const title = li.querySelector(".kx-calendar-event-title");
    return {
      date: stamp.slice(0, 10), time: stamp.slice(11, 16), end: li.dataset.end, tone: li.dataset.tone,
      title: title?.textContent.trim() ?? "", node: title,
      meta: li.querySelector(".kx-calendar-event-meta")?.textContent.trim()
    };
  });
}

/** Drop events without a real date, and put each day's all-day events first, then by time. */
function prepare(events) {
  return events
    .map((e) => { const from = parseIso(e.date); return { ...e, from, to: Math.max(from ?? 0, parseIso(e.end) ?? from ?? 0) }; })
    .filter((e) => e.from !== null)
    .sort((a, b) => (a.time ? 1 : 0) - (b.time ? 1 : 0) || String(a.time ?? "").localeCompare(b.time ?? "") || a.from - b.from);
}

const PREV = '<svg data-lucide="chevron-left" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m15 18-6-6 6-6"/></svg>';
const NEXT = '<svg data-lucide="chevron-right" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m9 18 6-6-6-6"/></svg>';

export function initCalendars(root = document) {
  for (const cal of root.querySelectorAll(".kx-calendar[data-kx-calendar]")) {
    if (cal.dataset.kxWired === "true") continue;
    cal.dataset.kxWired = "true";

    const source = cal.querySelector(".kx-calendar-source");
    const now = new Date();
    const today = parseIso(cal.dataset.today) ?? Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const id = `kx-cal-${++uid}`;
    let events = prepare(source ? readSource(source) : []);
    let value = parseIso(cal.dataset.value) ?? today;
    if (source) source.hidden = true;

    const ui = el("div", "kx-calendar-ui");
    ui.setAttribute("role", "group");
    ui.setAttribute("aria-label", cal.dataset.label || source?.getAttribute("aria-label") || "Calendar");
    ui.innerHTML = `
      <div class="kx-calendar-header">
        <h3 class="kx-calendar-title" id="${id}-title" aria-live="polite"></h3>
        <button type="button" class="kx-btn" data-intent="secondary" data-size="sm" data-go="today">Today</button>
        <button type="button" class="kx-btn kx-calendar-nav" data-intent="secondary" data-size="sm" data-go="-1" aria-label="Previous month">${PREV}</button>
        <button type="button" class="kx-btn kx-calendar-nav" data-intent="secondary" data-size="sm" data-go="1" aria-label="Next month">${NEXT}</button>
      </div>
      <div class="kx-calendar-frame">
        <table class="kx-calendar-grid" role="grid" aria-labelledby="${id}-title">
          <thead><tr>${WEEKDAYS.map(([s, l]) => `<th scope="col" abbr="${l}">${s}</th>`).join("")}</tr></thead>
          <tbody></tbody>
        </table>
        <section class="kx-calendar-agenda" aria-labelledby="${id}-day"></section>
      </div>`;
    cal.append(ui);
    const title = ui.querySelector(".kx-calendar-title");
    const tbody = ui.querySelector("tbody");
    const agenda = ui.querySelector(".kx-calendar-agenda");

    const on = (t) => events.filter((e) => t >= e.from && t <= e.to);

    function dayCell(t) {
      const list = on(t);
      const td = el("td");
      td.setAttribute("role", "gridcell");
      td.setAttribute("aria-selected", String(t === value));
      const btn = el("button", "kx-calendar-day");
      btn.type = "button";
      btn.dataset.date = toIso(t);
      btn.tabIndex = t === value ? 0 : -1;
      btn.setAttribute("aria-label", `${dayName(t)}, ${list.length === 0 ? "no events" : `${list.length} ${list.length === 1 ? "event" : "events"}: ${list.map((e) => e.title).join(", ")}`}`);
      if (t === today) btn.setAttribute("aria-current", "date");
      if (monthStart(t) !== monthStart(value)) btn.dataset.outside = "";
      btn.append(el("span", "kx-calendar-num", String(new Date(t).getUTCDate())));
      if (list.length) {
        const marks = el("span", "kx-calendar-marks");
        for (const e of list.slice(0, 3)) {
          const mark = el("span", "kx-calendar-mark");
          const dot = el("span", "kx-calendar-dot");
          if (e.tone) dot.dataset.tone = e.tone;
          mark.append(dot, el("span", "kx-calendar-mark-text", e.title));
          marks.append(mark);
        }
        if (list.length > 2) marks.append(el("span", "kx-calendar-more", `+${list.length - 2} more`));
        btn.append(marks);
      }
      td.append(btn);
      return td;
    }

    function renderGrid() {
      const first = monthStart(value);
      const start = first - weekday(first) * DAY;
      title.textContent = monthName(value);
      tbody.replaceChildren(...Array.from({ length: 6 }, (_, w) => {
        const tr = el("tr");
        for (let i = 0; i < 7; i++) tr.append(dayCell(start + (w * 7 + i) * DAY));
        return tr;
      }));
    }

    function renderAgenda() {
      const list = on(value);
      const heading = el("h4", "kx-calendar-agenda-title", dayName(value));
      heading.id = `${id}-day`;
      if (!list.length) { agenda.replaceChildren(heading, el("p", "kx-calendar-agenda-empty", "No events on this day.")); return; }
      const ul = el("ul", "kx-calendar-agenda-list");
      ul.setAttribute("role", "list");
      list.forEach((e, i) => {
        const li = el("li", "kx-calendar-event");
        li.style.setProperty("--kx-calendar-i", i);
        const dot = el("span", "kx-calendar-dot");
        if (e.tone) dot.dataset.tone = e.tone;
        const name = e.node ? e.node.cloneNode(true) : el("span", "kx-calendar-event-title", e.title);
        name.removeAttribute("id");
        const when = [e.to > e.from ? `${shortDay(e.from)} to ${shortDay(e.to)}` : "", e.time || (e.to > e.from ? "" : "All day")].filter(Boolean).join(", ");
        li.append(dot, name, el("span", "kx-calendar-event-meta", [when, e.meta].filter(Boolean).join(" · ")));
        ul.append(li);
      });
      agenda.replaceChildren(heading, ul);
    }

    /** Restart a one-shot entrance animation. */
    function enter(node, how) {
      node.removeAttribute("data-enter");
      void node.offsetWidth;
      node.setAttribute("data-enter", how);
    }

    function choose(t, { focus = false } = {}) {
      const before = value;
      if (t !== before) {
        value = t;
        cal.dataset.value = toIso(t);
        if (monthStart(t) === monthStart(before)) {
          for (const btn of tbody.querySelectorAll(".kx-calendar-day")) {
            const chosen = btn.dataset.date === toIso(t);
            btn.tabIndex = chosen ? 0 : -1;
            btn.parentElement.setAttribute("aria-selected", String(chosen));
          }
        } else {
          renderGrid();
          enter(tbody, t > before ? "forward" : "back");
        }
        renderAgenda();
        enter(agenda, "day");
        cal.dispatchEvent(new CustomEvent("kx-calendar-change", { bubbles: true, detail: { value: toIso(t), month: toIso(t).slice(0, 7), count: on(t).length } }));
      }
      if (focus) tbody.querySelector('[tabindex="0"]').focus();
    }

    ui.addEventListener("click", (e) => {
      const go = e.target.closest("[data-go]")?.dataset.go;
      if (go === "today") choose(today);
      else if (go) {
        const from = monthStart(value, +go), to = monthStart(from, 1) - DAY;
        const starts = events.filter((x) => x.to >= from && x.from <= to).map((x) => Math.max(x.from, from));
        choose(starts.length ? Math.min(...starts) : from);
      } else {
        const day = e.target.closest(".kx-calendar-day");
        if (day) choose(parseIso(day.dataset.date), { focus: true });
      }
    });

    tbody.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const to = {
        ArrowLeft: () => value - DAY,
        ArrowRight: () => value + DAY,
        ArrowUp: () => value - 7 * DAY,
        ArrowDown: () => value + 7 * DAY,
        Home: () => value - weekday(value) * DAY,
        End: () => value + (6 - weekday(value)) * DAY,
        PageUp: () => addMonths(value, e.shiftKey ? -12 : -1),
        PageDown: () => addMonths(value, e.shiftKey ? 12 : 1)
      }[e.key];
      if (!to) return;
      e.preventDefault();
      choose(to(), { focus: true });
    });

    state.set(cal, (next) => {
      const focused = tbody.contains(document.activeElement);
      events = prepare(next);
      renderGrid();
      renderAgenda();
      enter(agenda, "day");
      if (focused) tbody.querySelector('[tabindex="0"]').focus();
    });
    cal.dataset.value = toIso(value);
    renderGrid();
    renderAgenda();
  }
}

/** Replace the events (after a fetch or a filter). The chosen day stays. */
export function setCalendarEvents(cal, events) { state.get(cal)?.(events); }

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initCalendars());
  } else {
    initCalendars();
  }
}

export { createEventCalendar } from "./event-calendar-views.js";
