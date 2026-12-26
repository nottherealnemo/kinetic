/**
 * Kinetic — Multi-select behavior. Idempotent.
 *
 * Markup contract:
 *   .kx-multi-select[data-kx-multi-select][data-name?][data-max?]
 *     > .kx-tag-input                        (Tag Input's box, without data-kx-tag-input)
 *         > ul.kx-tag-list[aria-label]       filled by this script
 *         > input.kx-tag-input-field[role=combobox][aria-controls=<menuId>][required?]
 *     > ul.kx-combobox-menu.kx-multi-select-menu#<menuId>[role=listbox][aria-multiselectable=true][hidden]
 *         > li.kx-combobox-option.kx-multi-select-option[role=option][data-value?][aria-selected?]
 *
 * Click, typing or Down / Up Arrow opens the list; typing filters it. Enter or
 * a click chooses or un-chooses and the list stays open for the next one.
 * Escape, Tab or a click elsewhere closes it. Text that was typed but not
 * chosen is cleared on leaving, since only listed values count.
 * Backspace in the empty field moves to the last tag; Backspace / Delete there
 * removes it; Left / Right move along the tags.
 * With data-name, one hidden input per value is posted, as a native
 * <select multiple> would. "required" means at least one value.
 * Changes dispatch "kx-multi-select-change", detail { values, added?, removed? }.
 */
export function initMultiSelects(root = document) {
  for (const box of root.querySelectorAll(".kx-multi-select[data-kx-multi-select]")) {
    if (box.dataset.kxWired === "true") continue;
    const shell = box.querySelector(".kx-tag-input");
    const list = box.querySelector(".kx-tag-list");
    const input = box.querySelector(".kx-tag-input-field");
    const menu = box.querySelector(".kx-multi-select-menu");
    if (!shell || !list || !input || !menu) continue;
    box.dataset.kxWired = "true";

    const max = Number(box.dataset.max) || Infinity;
    const placeholder = input.placeholder;
    const required = input.required;
    const options = [...menu.querySelectorAll(".kx-multi-select-option")];
    options.forEach((o, i) => { o.id ||= `${menu.id}-opt-${i}`; });
    const labelOf = (o) => o.textContent.trim();
    const valueOf = (o) => o.dataset.value ?? labelOf(o);
    const isOn = (o) => o.getAttribute("aria-selected") === "true";
    const initial = options.filter(isOn);
    // In the order they were chosen, which is the order of the tags.
    let chosen = [...initial];
    let active = null;

    const status = document.createElement("span");
    status.className = "kx-tag-input-status";
    status.setAttribute("role", "status");
    const store = document.createElement("span");
    store.hidden = true;
    box.append(status, store);

    const note = (text) => {
      const li = document.createElement("li");
      li.className = "kx-multi-select-note";
      li.setAttribute("role", "presentation");
      li.textContent = text;
      li.hidden = true;
      return li;
    };
    const none = note("No matches");
    const full = note(`That's ${max}, the most you can choose. Remove one to choose another.`);
    menu.prepend(full);
    menu.append(none);

    if (required) {
      input.setAttribute("aria-required", "true");
      // Field adds its * from the required attribute, which is off once something is chosen.
      const label = box.closest(".kx-field")?.querySelector(".kx-field-label");
      if (label && !label.querySelector(".kx-field-required")) {
        const mark = document.createElement("span");
        mark.className = "kx-field-required";
        mark.setAttribute("aria-hidden", "true");
        mark.textContent = "*";
        label.appendChild(mark);
      }
    }

    const removers = () => [...list.querySelectorAll(".kx-tag-remove")];
    const visible = () => options.filter((o) => !o.hidden);

    function makeTag(option) {
      const li = document.createElement("li");
      li.className = "kx-tag";
      const label = document.createElement("span");
      label.className = "kx-tag-label";
      label.textContent = label.title = labelOf(option);
      li.append(label);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "kx-tag-remove";
      btn.setAttribute("aria-label", `Remove ${labelOf(option)}`);
      btn.innerHTML = '<svg data-lucide="x" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
      btn.disabled = input.disabled;
      li.append(btn);
      li.kxOption = option;
      return li;
    }

    function render() {
      // Keep the tags that stay, so only a new one animates in.
      const tags = [...list.children].filter((t) => t.kxOption);
      list.replaceChildren(...chosen.map((o) => tags.find((t) => t.kxOption === o) ?? makeTag(o)));
      const atMax = chosen.length >= max;
      for (const o of options) {
        const on = chosen.includes(o);
        o.setAttribute("aria-selected", String(on));
        if (atMax && !on) o.setAttribute("aria-disabled", "true"); else o.removeAttribute("aria-disabled");
      }
      full.hidden = !atMax;
      input.placeholder = chosen.length ? "" : placeholder;
      input.required = required && !chosen.length;
      store.replaceChildren(...(box.dataset.name && !input.disabled ? chosen : []).map((o) => {
        const hidden = document.createElement("input");
        hidden.type = "hidden";
        hidden.name = box.dataset.name;
        hidden.value = valueOf(o);
        return hidden;
      }));
    }

    function change(detail) {
      render();
      const values = chosen.map(valueOf);
      box.dispatchEvent(new CustomEvent("kx-multi-select-change", { bubbles: true, detail: { values, ...detail } }));
      // Lets Field clear or show its error, as for a native control.
      box.dispatchEvent(new Event("input", { bubbles: true }));
      box.dispatchEvent(new Event("change", { bubbles: true }));
    }

    function toggle(option) {
      if (chosen.includes(option)) { remove(option); return; }
      if (chosen.length >= max) { status.textContent = full.textContent; return; }
      chosen.push(option);
      status.textContent = `${labelOf(option)} chosen. ${chosen.length} in total.`;
      change({ added: valueOf(option) });
    }
    function remove(option) {
      chosen = chosen.filter((o) => o !== option);
      status.textContent = `${labelOf(option)} removed. ${chosen.length} in total.`;
      change({ removed: valueOf(option) });
    }

    function setActive(option) {
      active?.removeAttribute("data-active");
      active = option ?? null;
      if (!active) { input.removeAttribute("aria-activedescendant"); return; }
      active.setAttribute("data-active", "true");
      input.setAttribute("aria-activedescendant", active.id);
      active.scrollIntoView({ block: "nearest" });
    }
    function filter() {
      const q = input.value.trim().toLowerCase();
      for (const o of options) o.hidden = q !== "" && !labelOf(o).toLowerCase().includes(q);
      none.hidden = visible().length > 0;
      if (!none.hidden) status.textContent = none.textContent;
    }
    function open() {
      if (!menu.hidden || input.disabled) return;
      filter();
      menu.hidden = false;
      input.setAttribute("aria-expanded", "true");
    }
    function close() {
      menu.hidden = true;
      input.setAttribute("aria-expanded", "false");
      setActive(null);
    }

    input.addEventListener("input", (e) => {
      open();
      filter();
      setActive(input.value.trim() ? visible()[0] : null);
      // Typing in the filter is not a new value yet.
      e.stopPropagation();
    });
    input.addEventListener("keydown", (e) => {
      if (e.isComposing) return;
      const vis = visible();
      const at = vis.indexOf(active);
      const isOpen = !menu.hidden;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const down = e.key === "ArrowDown";
        open();
        if (at < 0) setActive(down ? vis[0] : vis.at(-1));
        else setActive(vis[(at + (down ? 1 : -1) + vis.length) % vis.length]);
      } else if (e.key === "Enter" && isOpen) {
        e.preventDefault();
        if (!active) return;
        toggle(active);
        if (input.value) { input.value = ""; filter(); active.scrollIntoView({ block: "nearest" }); }
      } else if (e.key === "Escape" && (isOpen || input.value)) {
        e.preventDefault();
        e.stopPropagation();
        input.value = "";
        close();
      } else if ((e.key === "Backspace" && input.value === "" || e.key === "ArrowLeft" && input.selectionStart === 0 && input.selectionEnd === 0) && removers().length) {
        e.preventDefault();
        close();
        removers().at(-1).focus();
      }
    });

    // Keep focus in the text field while the list is used; clicks on the box open and close it.
    menu.addEventListener("mousedown", (e) => e.preventDefault());
    menu.addEventListener("click", (e) => {
      const option = e.target.closest(".kx-multi-select-option");
      if (!option) return;
      toggle(option);
      if (input.value) { input.value = ""; filter(); }
      setActive(option);
    });
    shell.addEventListener("mousedown", (e) => {
      if (e.target.closest(".kx-tag-remove")) return;
      const onInput = e.target === input;
      if (!onInput) { e.preventDefault(); input.focus(); }
      if (menu.hidden) open(); else if (!onInput) close();
    });

    function removeTag(btn) {
      const i = removers().indexOf(btn);
      remove(btn.closest(".kx-tag").kxOption);
      (removers()[i] ?? input).focus();
    }
    list.addEventListener("click", (e) => {
      const btn = e.target.closest(".kx-tag-remove");
      if (btn) removeTag(btn);
    });
    list.addEventListener("keydown", (e) => {
      const btn = e.target.closest(".kx-tag-remove");
      if (!btn) return;
      const all = removers();
      const i = all.indexOf(btn);
      if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); removeTag(btn); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); (all[i - 1] ?? btn).focus(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); (all[i + 1] ?? input).focus(); }
    });

    // Runs before Field's own check, which must see an empty filter.
    box.addEventListener("focusout", (e) => {
      if (box.contains(e.relatedTarget)) return;
      input.value = "";
      close();
    });
    input.form?.addEventListener("reset", () => setTimeout(() => { chosen = [...initial]; close(); render(); }));

    if (input.disabled) shell.setAttribute("data-disabled", "");
    render();
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initMultiSelects());
  } else {
    initMultiSelects();
  }
}
