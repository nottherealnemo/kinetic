/**
 * Kinetic — Tag Input behavior. Idempotent.
 *
 * Markup contract:
 *   .kx-field
 *     > label.kx-field-label[for=<inputId>]
 *     > .kx-tag-input[data-kx-tag-input][data-max?][data-name?]
 *         > ul.kx-tag-list[aria-label]  > li.kx-tag > span.kx-tag-label + button.kx-tag-remove[aria-label="Remove <tag>"]
 *         > input.kx-tag-input-field#<inputId>
 *     > .kx-field-hint (optional)
 *
 * Enter or comma adds the typed text as a tag; pasting "a, b, c" adds three.
 * Duplicates (any case), empty text and going over data-max show an inline
 * error linked to the field. Backspace in the empty field moves focus to the
 * last tag's remove button; Backspace / Delete there removes it, and focus
 * goes to the next tag (or back to the field). Left / Right move between
 * remove buttons and the field. Additions and removals are announced in a
 * polite live region. With data-name, a hidden input carries the values
 * comma-separated for form posts.
 * Changes dispatch "kx-tags-change" on the root, detail { values, added?, removed? }.
 */
export function initTagInputs(root = document) {
  for (const box of root.querySelectorAll(".kx-tag-input[data-kx-tag-input]")) {
    if (box.dataset.kxWired === "true") continue;
    const input = box.querySelector(".kx-tag-input-field");
    const list = box.querySelector(".kx-tag-list");
    if (!input || !list) continue;
    box.dataset.kxWired = "true";

    const max = Number(box.dataset.max) || Infinity;
    const field = box.closest(".kx-field");
    const baseId = input.id || `kx-tags-${Math.random().toString(36).slice(2, 8)}`;
    input.id = baseId;

    const status = document.createElement("span");
    status.className = "kx-tag-input-status";
    status.setAttribute("role", "status");
    box.appendChild(status);

    let hidden = null;
    if (box.dataset.name) {
      hidden = document.createElement("input");
      hidden.type = "hidden";
      hidden.name = box.dataset.name;
      box.appendChild(hidden);
    }

    let errorEl = null;
    function setError(msg) {
      if (!msg) {
        input.removeAttribute("aria-invalid");
        box.removeAttribute("data-state");
        if (errorEl) { errorEl.hidden = true; errorEl.textContent = ""; }
        return;
      }
      if (!errorEl) {
        errorEl = document.createElement("span");
        errorEl.className = "kx-field-error";
        errorEl.id = `${baseId}-error`;
        (field ?? box.parentElement).appendChild(errorEl);
        const ids = (input.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
        input.setAttribute("aria-describedby", [...ids, errorEl.id].join(" "));
      }
      errorEl.textContent = msg;
      errorEl.hidden = false;
      input.setAttribute("aria-invalid", "true");
      box.setAttribute("data-state", "error");
    }

    const tags = () => Array.from(list.querySelectorAll(".kx-tag"));
    const values = () => tags().map((t) => t.querySelector(".kx-tag-label").textContent.trim());
    // Read-only tags (e.g. in a disabled box) may have no remove button.
    const removers = () => tags().map((t) => t.querySelector(".kx-tag-remove")).filter(Boolean);

    function sync(detail) {
      if (hidden) hidden.value = values().join(",");
      box.dispatchEvent(new CustomEvent("kx-tags-change", { bubbles: true, detail: { values: values(), ...detail } }));
    }

    function makeTag(text) {
      const li = document.createElement("li");
      li.className = "kx-tag";
      const label = document.createElement("span");
      label.className = "kx-tag-label";
      label.textContent = text;
      label.title = text;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "kx-tag-remove";
      btn.setAttribute("aria-label", `Remove ${text}`);
      // Lucide "x" icon (icons/lucide; ISC and MIT, see LICENSE-lucide.txt).
      btn.innerHTML = '<svg data-lucide="x" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
      li.append(label, btn);
      return li;
    }

    // Returns the tags actually added; reports the first problem it hits.
    function add(raw) {
      const parts = raw.split(",").map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean);
      const added = [];
      let problem = null;
      for (const text of parts) {
        if (values().some((v) => v.toLowerCase() === text.toLowerCase())) { problem ??= `“${text}” is already added.`; continue; }
        if (values().length >= max) { problem ??= `You can add up to ${max}. Remove one to add another.`; break; }
        list.appendChild(makeTag(text));
        added.push(text);
      }
      if (added.length) {
        status.textContent = added.length === 1 ? `Added ${added[0]}.` : `Added ${added.join(", ")}.`;
        sync({ added });
      }
      setError(problem);
      return added;
    }

    function remove(tag) {
      const i = removers().indexOf(tag.querySelector(".kx-tag-remove"));
      const text = tag.querySelector(".kx-tag-label").textContent.trim();
      tag.remove();
      setError(null);
      status.textContent = `Removed ${text}.`;
      const rest = removers();
      (rest[i] ?? input).focus();
      sync({ removed: text });
    }

    input.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === ",") && !e.isComposing) {
        e.preventDefault();
        if (!input.value.trim()) { if (e.key === "Enter") setError(null); return; }
        if (add(input.value).length || !input.getAttribute("aria-invalid")) input.value = "";
      } else if (e.key === "Backspace" && input.value === "" && removers().length) {
        e.preventDefault();
        removers().at(-1).focus();
      } else if (e.key === "ArrowLeft" && input.selectionStart === 0 && input.selectionEnd === 0 && removers().length) {
        e.preventDefault();
        removers().at(-1).focus();
      }
    });
    input.addEventListener("input", () => { if (input.getAttribute("aria-invalid")) setError(null); });
    input.addEventListener("paste", (e) => {
      const text = e.clipboardData?.getData("text") ?? "";
      if (!text.includes(",")) return;
      e.preventDefault();
      const added = add(input.value + text);
      if (added.length) input.value = "";
    });

    list.addEventListener("click", (e) => {
      const btn = e.target.closest(".kx-tag-remove");
      if (btn && !box.hasAttribute("data-disabled")) remove(btn.closest(".kx-tag"));
    });
    list.addEventListener("keydown", (e) => {
      const btn = e.target.closest(".kx-tag-remove");
      if (!btn) return;
      const all = removers();
      const i = all.indexOf(btn);
      if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); remove(btn.closest(".kx-tag")); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); (all[i - 1] ?? btn).focus(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); (all[i + 1] ?? input).focus(); }
    });
    // Clicking the empty part of the box focuses the field, like a text input.
    box.addEventListener("mousedown", (e) => {
      if (e.target === box || e.target === list) { e.preventDefault(); input.focus(); }
    });

    // App code: replace every tag at once (e.g. "Clear all filters"); see setTags().
    box.addEventListener("kx-tags-set", (e) => {
      for (const t of tags()) t.remove();
      setError(null);
      for (const v of e.detail.values) if (v && !values().some((x) => x.toLowerCase() === String(v).toLowerCase())) list.appendChild(makeTag(String(v)));
      sync({});
    });

    for (const label of list.querySelectorAll(".kx-tag-label")) if (!label.title) label.title = label.textContent.trim();
    for (const btn of removers()) if (!btn.getAttribute("aria-label")) btn.setAttribute("aria-label", `Remove ${btn.closest(".kx-tag").querySelector(".kx-tag-label")?.textContent.trim() ?? ""}`);
    if (hidden) hidden.value = values().join(",");
  }
}

/** Replace a tag input's tags from app code. Fires kx-tags-change; nothing is announced. */
export function setTags(box, values = []) {
  box?.dispatchEvent(new CustomEvent("kx-tags-set", { detail: { values } }));
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initTagInputs());
  } else {
    initTagInputs();
  }
}
