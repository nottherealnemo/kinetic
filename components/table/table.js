/**
 * Kinetic — Data Table behavior (optional). Idempotent.
 * The table stays a native <table>; this script adds sorting, row selection
 * with an explicit page / all scope, column visibility and message rows.
 *
 * Markup contract:
 *   .kx-table-wrap#<id>[data-kx-table][data-sort?="manual"][data-total?][data-items?="projects"]
 *     > table.kx-table
 *         thead th[data-col][aria-sort?] > button.kx-table-sort
 *         thead th.kx-table-select-head > label.kx-check > input.kx-check-input.kx-table-select-all + span.kx-check-box
 *         tbody tr[data-id] > td.kx-table-select-cell > label.kx-check > input.kx-check-input.kx-table-select + span.kx-check-box
 *         tbody tr.kx-table-message > td   (loading / empty / error; colspan is kept right)
 *   .kx-table-selection[data-for=<id>]       optional: "3 selected" text and the scope button
 *   [data-kx-table-columns][data-for=<id>] input[type=checkbox][value=<data-col>]   optional column chooser
 *
 * Sorting: a sort button sets aria-sort on its header (ascending first, then
 * flips) and clears the others. Rows are reordered by data-sort-value or cell
 * text (numbers compare as numbers) unless data-sort="manual", where the app
 * sorts its data (paged or server results) and re-renders tbody.
 * The new order is announced. Dispatches "kx-table-sort" { column, direction }.
 *
 * Selection is kept by row id, so it survives paging, sorting and filtering
 * re-renders of tbody. The header checkbox selects or clears the rows on this
 * page (mixed when some are). When every row on the page is selected and
 * data-total says there are more, the selection bar offers "Select all N";
 * in that scope every rendered row shows selected, and unchecking one drops
 * back to an explicit selection of this page. Dispatches "kx-table-select"
 * { scope: "none" | "some" | "page" | "all", count, ids, total }.
 *
 * App code: clearSelection(wrap), getSelection(wrap), setColumnHidden(wrap, col, hidden).
 */
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const state = new WeakMap();

const rowsOf = (table) => [...table.tBodies[0]?.rows ?? []].filter((r) => !r.classList.contains("kx-table-message"));
const idOf = (row) => row.dataset.id ?? row.querySelector(".kx-table-select")?.value ?? null;
const labelOf = (row) => (row.querySelector("th[scope=row]")?.textContent ?? "").trim();

function headerCells(table) { return [...(table.tHead?.rows[0]?.cells ?? [])]; }

function announce(wrap, text) {
  let s = wrap.querySelector(":scope > .kx-table-status");
  if (!s) {
    s = document.createElement("span");
    s.className = "kx-table-status kx-visually-hidden";
    s.setAttribute("role", "status");
    wrap.appendChild(s);
  }
  s.textContent = "";
  requestAnimationFrame(() => { s.textContent = text; });
}

function items(wrap, n) {
  const plural = wrap.dataset.items || "rows";
  const one = wrap.dataset.item || plural.replace(/s$/, "");
  return `${n} ${n === 1 ? one : plural}`;
}

/** Bring every rendered row in line with the state: checkboxes, hidden columns, message colspan, bar. */
function sync(wrap) {
  const st = state.get(wrap);
  if (!st) return;
  const table = st.table;
  const heads = headerCells(table);
  const hiddenIdx = new Set(heads.map((h, i) => (st.hidden.has(h.dataset.col) ? i : -1)).filter((i) => i >= 0));
  heads.forEach((h, i) => { h.hidden = hiddenIdx.has(i); });
  const visible = heads.length - hiddenIdx.size;
  for (const row of table.tBodies[0]?.rows ?? []) {
    if (row.classList.contains("kx-table-message")) {
      if (row.cells.length === 1) row.cells[0].colSpan = visible;
      continue;
    }
    [...row.cells].forEach((c, i) => { c.hidden = hiddenIdx.has(i); });
    const box = row.querySelector(".kx-table-select");
    if (!box) continue;
    if (!box.getAttribute("aria-label") && !box.labels?.[0]?.textContent.trim()) box.setAttribute("aria-label", `Select ${labelOf(row)}`);
    const on = st.all || st.ids.has(idOf(row));
    box.checked = on;
    row.toggleAttribute("data-selected", on);
  }
  const rows = rowsOf(table).filter((r) => r.querySelector(".kx-table-select"));
  const picked = rows.filter((r) => r.querySelector(".kx-table-select").checked).length;
  const all = table.querySelector(".kx-table-select-all");
  if (all) {
    all.checked = rows.length > 0 && picked === rows.length;
    all.indeterminate = picked > 0 && picked < rows.length;
    all.disabled = rows.length === 0;
    all.setAttribute("aria-label", `Select all ${items(wrap, rows.length)} on this page`);
  }
  const total = Number(wrap.dataset.total) || rows.length;
  const count = st.all ? total : st.ids.size;
  const scope = st.all ? "all" : count === 0 ? "none" : rows.length > 0 && picked === rows.length && count === rows.length ? "page" : "some";
  const bar = wrap.id && document.querySelector(`.kx-table-selection[data-for="${wrap.id}"]`);
  if (bar) {
    let text = bar.querySelector(".kx-table-selection-text");
    let btn = bar.querySelector(".kx-table-selection-scope");
    if (!text) {
      text = document.createElement("span");
      text.className = "kx-table-selection-text";
      text.setAttribute("role", "status");
      btn = document.createElement("button");
      btn.type = "button";
      btn.className = "kx-btn kx-table-selection-scope";
      btn.dataset.intent = "ghost";
      btn.dataset.size = "sm";
      bar.append(text, btn);
      btn.addEventListener("click", () => {
        const s = state.get(wrap);
        if (s.all) { s.all = false; s.ids.clear(); } else { s.all = true; s.ids.clear(); }
        sync(wrap);
        btn.focus();
      });
    }
    text.textContent = scope === "none" ? `No ${wrap.dataset.items || "rows"} selected`
      : scope === "all" ? `All ${items(wrap, total)} selected`
      : scope === "page" ? `All ${items(wrap, count)} on this page selected`
      : `${items(wrap, count)} selected`;
    const offerAll = scope === "page" && total > count;
    btn.hidden = !(offerAll || scope === "all");
    btn.textContent = scope === "all" ? "Clear selection" : `Select all ${items(wrap, total)}`;
    bar.dataset.scope = scope;
  }
  const key = `${scope}|${count}|${[...st.ids].join(",")}`;
  if (key !== st.lastKey) {
    st.lastKey = key;
    wrap.dispatchEvent(new CustomEvent("kx-table-select", { bubbles: true, detail: { scope, count, ids: st.all ? null : [...st.ids], total } }));
  }
}

function sortRows(table, index, direction) {
  const body = table.tBodies[0];
  const rows = rowsOf(table);
  const value = (r) => { const c = r.cells[index]; return c?.dataset.sortValue ?? c?.textContent.trim() ?? ""; };
  rows.sort((a, b) => collator.compare(value(a), value(b)) * (direction === "ascending" ? 1 : -1));
  body.append(...rows);
}

export function initTables(root = document) {
  for (const wrap of root.querySelectorAll(".kx-table-wrap[data-kx-table]")) {
    if (wrap.dataset.kxWired === "true") continue;
    const table = wrap.querySelector("table.kx-table");
    if (!table) continue;
    wrap.dataset.kxWired = "true";
    const st = { table, ids: new Set(), all: false, hidden: new Set(), lastKey: "" };
    state.set(wrap, st);

    // Sorting
    table.tHead?.addEventListener("click", (e) => {
      const btn = e.target.closest(".kx-table-sort");
      if (!btn) return;
      const th = btn.closest("th");
      const index = headerCells(table).indexOf(th);
      const direction = th.getAttribute("aria-sort") === "ascending" ? "descending" : "ascending";
      for (const h of headerCells(table)) if (h !== th) h.removeAttribute("aria-sort");
      th.setAttribute("aria-sort", direction);
      if (wrap.dataset.sort !== "manual") sortRows(table, index, direction);
      announce(wrap, `Sorted by ${btn.textContent.trim()}, ${direction}.`);
      wrap.dispatchEvent(new CustomEvent("kx-table-sort", { bubbles: true, detail: { column: th.dataset.col ?? btn.textContent.trim(), direction } }));
    });

    // Selection
    table.addEventListener("change", (e) => {
      const box = e.target;
      if (box.classList.contains("kx-table-select-all")) {
        const rows = rowsOf(table).filter((r) => r.querySelector(".kx-table-select"));
        if (st.all) { st.all = false; st.ids.clear(); }
        for (const r of rows) box.checked ? st.ids.add(idOf(r)) : st.ids.delete(idOf(r));
        sync(wrap);
      } else if (box.classList.contains("kx-table-select")) {
        const row = box.closest("tr");
        if (st.all && !box.checked) {
          // Leaving "all": keep what is visible here, minus this row.
          st.all = false;
          st.ids = new Set(rowsOf(table).map(idOf).filter((id) => id !== idOf(row)));
        } else if (box.checked) st.ids.add(idOf(row));
        else st.ids.delete(idOf(row));
        sync(wrap);
      }
    });

    // Column chooser(s)
    if (wrap.id) {
      for (const chooser of document.querySelectorAll(`[data-kx-table-columns][data-for="${wrap.id}"]`)) {
        for (const box of chooser.querySelectorAll("input[type=checkbox][value]")) if (!box.checked) st.hidden.add(box.value);
        chooser.addEventListener("change", (e) => {
          const box = e.target.closest("input[type=checkbox][value]");
          if (!box) return;
          setColumnHidden(wrap, box.value, !box.checked);
        });
      }
    }

    // Re-renders of tbody (paging, filtering, app sorting) and data-total changes.
    new MutationObserver(() => sync(wrap)).observe(table.tBodies[0] ?? table, { childList: true });
    new MutationObserver(() => sync(wrap)).observe(wrap, { attributes: true, attributeFilter: ["data-total"] });
    sync(wrap);
  }
}

export function clearSelection(wrap) {
  const st = state.get(wrap);
  if (!st) return;
  st.all = false;
  st.ids.clear();
  sync(wrap);
}

/** { scope, count, ids } — ids is null when the scope is "all" (every matching row, including other pages). */
export function getSelection(wrap) {
  const st = state.get(wrap);
  if (!st) return { scope: "none", count: 0, ids: [] };
  const total = Number(wrap.dataset.total) || rowsOf(st.table).length;
  return st.all ? { scope: "all", count: total, ids: null } : { scope: st.ids.size ? "some" : "none", count: st.ids.size, ids: [...st.ids] };
}

export function setColumnHidden(wrap, col, hidden) {
  const st = state.get(wrap);
  if (!st) return;
  hidden ? st.hidden.add(col) : st.hidden.delete(col);
  for (const box of document.querySelectorAll(`[data-kx-table-columns][data-for="${wrap.id}"] input[value="${col}"]`)) box.checked = !hidden;
  sync(wrap);
  wrap.dispatchEvent(new CustomEvent("kx-table-columns", { bubbles: true, detail: { hidden: [...st.hidden] } }));
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initTables());
  } else {
    initTables();
  }
}
