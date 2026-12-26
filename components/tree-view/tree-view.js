/**
 * Kinetic — Tree View behavior (WAI-ARIA tree, single select). Idempotent.
 *
 * Markup contract:
 *   ul.kx-tree[role=tree][aria-label][data-kx-tree]
 *     > li[role=treeitem][data-value][aria-expanded?][aria-selected][aria-disabled?]
 *         > span.kx-tree-row > span.kx-tree-toggle[aria-hidden] + span.kx-tree-label + span.kx-tree-count?
 *         > ul[role=group] > li[role=treeitem] …      (children; aria-expanded on the parent)
 *
 * One item is in the Tab order (the selected one, else the first). Up / Down
 * move through visible items, Right opens a closed parent or moves to its
 * first child, Left closes an open parent or moves to the parent, Home / End,
 * typing a letter jumps to the next visible item starting with it, Enter /
 * Space select. Clicking a row selects it; clicking the chevron, or a parent
 * row that is already selected, opens or closes it.
 * Selecting dispatches "kx-tree-select" on the tree, detail { value, label, path }.
 */
export function initTrees(root = document) {
  for (const tree of root.querySelectorAll(".kx-tree[data-kx-tree]")) {
    if (tree.dataset.kxWired === "true") continue;
    tree.dataset.kxWired = "true";

    const items = () => Array.from(tree.querySelectorAll("[role='treeitem']"));
    const isVisible = (it) => { for (let p = it.parentElement.closest("[role='treeitem']"); p; p = p.parentElement.closest("[role='treeitem']")) if (p.getAttribute("aria-expanded") !== "true") return false; return true; };
    const visible = () => items().filter(isVisible);
    const parentOf = (it) => it.parentElement.closest("[role='treeitem']");
    const labelOf = (it) => it.querySelector(":scope > .kx-tree-row .kx-tree-label")?.textContent.trim() ?? "";
    const isParent = (it) => it.hasAttribute("aria-expanded");

    for (const it of items()) {
      let level = 1;
      for (let p = parentOf(it); p; p = parentOf(p)) level++;
      it.style.setProperty("--kx-tree-level", level);
      if (!it.hasAttribute("aria-selected")) it.setAttribute("aria-selected", "false");
      const label = it.querySelector(":scope > .kx-tree-row .kx-tree-label");
      if (label && !label.title) label.title = label.textContent.trim();
    }

    function setTabStop(it) {
      for (const i of items()) i.tabIndex = i === it ? 0 : -1;
    }
    function focus(it) { if (!it) return; setTabStop(it); it.focus(); }

    function setExpanded(it, open) {
      if (!isParent(it)) return;
      it.setAttribute("aria-expanded", String(open));
      // Never leave focus inside a closed branch.
      if (!open && it.querySelector("[role='treeitem']:focus")) focus(it);
      tree.dispatchEvent(new CustomEvent("kx-tree-toggle", { bubbles: true, detail: { value: it.dataset.value, open } }));
    }

    function select(it) {
      if (!it || it.getAttribute("aria-disabled") === "true") return;
      for (const i of items()) i.setAttribute("aria-selected", String(i === it));
      const path = [];
      for (let p = it; p; p = parentOf(p)) path.unshift(labelOf(p));
      tree.dispatchEvent(new CustomEvent("kx-tree-select", { bubbles: true, detail: { value: it.dataset.value, label: labelOf(it), path } }));
    }

    // App code: select by value without moving focus; opens its ancestors. See selectTreeItem().
    tree.addEventListener("kx-tree-set", (e) => {
      const it = items().find((i) => i.dataset.value === e.detail.value);
      if (!it) return;
      for (let p = parentOf(it); p; p = parentOf(p)) p.setAttribute("aria-expanded", "true");
      select(it);
      setTabStop(it);
    });

    setTabStop(items().find((i) => i.getAttribute("aria-selected") === "true" && isVisible(i)) ?? items()[0]);

    tree.addEventListener("keydown", (e) => {
      const it = e.target.closest("[role='treeitem']");
      if (!it || e.altKey || e.ctrlKey || e.metaKey) return;
      const vis = visible();
      const i = vis.indexOf(it);
      let handled = true;
      switch (e.key) {
        case "ArrowDown": focus(vis[i + 1]); break;
        case "ArrowUp":   focus(vis[i - 1]); break;
        case "Home":      focus(vis[0]); break;
        case "End":       focus(vis[vis.length - 1]); break;
        case "ArrowRight":
          if (isParent(it) && it.getAttribute("aria-expanded") !== "true") setExpanded(it, true);
          else if (isParent(it)) focus(it.querySelector("[role='group'] > [role='treeitem']"));
          break;
        case "ArrowLeft":
          if (isParent(it) && it.getAttribute("aria-expanded") === "true") setExpanded(it, false);
          else focus(parentOf(it));
          break;
        case "Enter": case " ": select(it); break;
        default:
          if (e.key.length === 1 && /\S/.test(e.key)) {
            const ch = e.key.toLowerCase();
            const order = [...vis.slice(i + 1), ...vis.slice(0, i + 1)];
            focus(order.find((x) => labelOf(x).toLowerCase().startsWith(ch)));
          } else handled = false;
      }
      if (handled) { e.preventDefault(); e.stopPropagation(); }
    });

    tree.addEventListener("click", (e) => {
      const row = e.target.closest(".kx-tree-row");
      if (!row || !tree.contains(row)) return;
      const it = row.parentElement;
      const onToggle = !!e.target.closest(".kx-tree-toggle");
      const wasSelected = it.getAttribute("aria-selected") === "true";
      if (onToggle || (wasSelected && isParent(it))) setExpanded(it, it.getAttribute("aria-expanded") !== "true");
      if (!onToggle) select(it);
      focus(it);
    });
  }
}

/** Select the item with this data-value from app code (focus does not move). Fires kx-tree-select. */
export function selectTreeItem(tree, value) {
  tree?.dispatchEvent(new CustomEvent("kx-tree-set", { detail: { value } }));
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initTrees());
  } else {
    initTrees();
  }
}
