/**
 * Kinetic — Input Group behavior. Idempotent.
 *
 * Markup contract:
 *   .kx-input-group[data-kx-input-group][data-size?]
 *     > .kx-input-group-addon[data-inline?]       text before/after ("https://", "$", "kg")
 *     > input.kx-input                            one, or several for a grouped value
 *     > .kx-input-group-separator                 between grouped inputs ("to")
 *     > button.kx-btn.kx-input-group-action[data-kx-action?="clear"|"reveal"|"copy"]
 *
 * - Addon text is added to the input's aria-describedby, so "https://" or
 *   "USD" is announced with the field (an addon with aria-hidden is skipped).
 *   Pressing on an addon focuses the input instead of selecting the text.
 * - Several inputs make a grouped value: the group gets role="group" (Field
 *   labels it); each input needs its own aria-label ("Minimum", "Maximum").
 * - clear: hidden while the input is empty; clears it, fires "input", returns
 *   focus to the input and announces "Cleared". Escape in the input does the
 *   same when there is text.
 * - reveal: toggles a password between hidden and shown; the button's text
 *   says what pressing it will do ("Show" / "Hide") and the change is announced.
 * - copy: copies the input's value and announces "Copied" (or how to copy by
 *   hand if the clipboard is unavailable).
 * - Any other button is the app's own (submit a search, apply a code).
 * Actions dispatch "kx-input-group-action" with detail { action, input }.
 */
let uid = 0;

function announce(group, message) {
  let status = group.parentElement?.querySelector(":scope > .kx-input-group-status");
  if (!status) {
    status = document.createElement("span");
    status.className = "kx-input-group-status";
    status.setAttribute("role", "status");
    group.after(status);
  }
  // Clear first so the same message twice is announced twice.
  status.textContent = "";
  requestAnimationFrame(() => { status.textContent = message; });
}

function targetOf(group, btn) {
  const id = btn.getAttribute("aria-controls");
  return (id && document.getElementById(id)) || group.querySelector("input.kx-input");
}

async function copy(input) {
  try {
    if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
    await navigator.clipboard.writeText(input.value);
    return true;
  } catch {
    input.focus();
    input.select();
    try { return document.execCommand("copy"); } catch { return false; }
  }
}

export function initInputGroups(root = document) {
  for (const group of root.querySelectorAll(".kx-input-group[data-kx-input-group]")) {
    if (group.dataset.kxWired === "true") continue;
    group.dataset.kxWired = "true";
    const inputs = [...group.querySelectorAll("input.kx-input")];
    if (!inputs.length) continue;

    if (inputs.length > 1) group.setAttribute("role", "group");

    // Addons describe the input they sit next to (the nearest one for grouped values).
    for (const addon of group.querySelectorAll(".kx-input-group-addon")) {
      if (addon.getAttribute("aria-hidden") === "true" || !addon.textContent.trim()) continue;
      addon.id ||= `kx-addon-${(++uid).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const after = inputs.find((i) => addon.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_FOLLOWING);
      const before = [...inputs].reverse().find((i) => addon.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_PRECEDING);
      const input = addon.nextElementSibling === after ? after : before ?? after;
      const ids = (input.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
      if (!ids.includes(addon.id)) input.setAttribute("aria-describedby", [...ids, addon.id].join(" "));
      addon.addEventListener("mousedown", (e) => { if (!input.disabled) { e.preventDefault(); input.focus(); } });
    }

    for (const btn of group.querySelectorAll(".kx-input-group-action[data-kx-action]")) {
      const input = targetOf(group, btn);
      if (!input) continue;
      btn.type = "button";
      btn.setAttribute("aria-controls", input.id ||= `kx-ig-${(++uid).toString(36)}`);
      const action = btn.dataset.kxAction;
      if (action === "clear") {
        if (!btn.getAttribute("aria-label") && !btn.textContent.trim()) btn.setAttribute("aria-label", "Clear");
        const sync = () => { btn.hidden = input.value === "" || input.disabled; };
        const clear = () => {
          input.value = "";
          input.dispatchEvent(new Event("input", { bubbles: true }));
          input.dispatchEvent(new Event("change", { bubbles: true }));
          sync();
          input.focus();
          announce(group, "Cleared.");
        };
        input.addEventListener("input", sync);
        input.addEventListener("keydown", (e) => {
          if (e.key === "Escape" && input.value !== "") { e.preventDefault(); e.stopPropagation(); clear(); }
        });
        btn.addEventListener("click", () => { clear(); group.dispatchEvent(new CustomEvent("kx-input-group-action", { bubbles: true, detail: { action, input } })); });
        sync();
      } else if (action === "reveal") {
        const sync = () => { btn.textContent = input.type === "password" ? "Show" : "Hide"; };
        btn.addEventListener("click", () => {
          input.type = input.type === "password" ? "text" : "password";
          sync();
          announce(group, input.type === "text" ? "Password shown." : "Password hidden.");
          group.dispatchEvent(new CustomEvent("kx-input-group-action", { bubbles: true, detail: { action, input } }));
        });
        sync();
      } else if (action === "copy") {
        btn.addEventListener("click", async () => {
          const ok = await copy(input);
          btn.focus();
          announce(group, ok ? "Copied." : "Couldn't copy. Select the text and press Ctrl+C.");
          group.dispatchEvent(new CustomEvent("kx-input-group-action", { bubbles: true, detail: { action, input, ok } }));
        });
      }
    }
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initInputGroups());
  } else {
    initInputGroups();
  }
}
