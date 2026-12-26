/**
 * Stories for Context Menu, Hover Card, Navigation Menu and Menubar.
 * Spread into COMPONENT_STORIES in stories.js; same shape as every story there.
 */

const fileRow = (id, name, meta) => `
    <li class="kx-context-menu-target" data-name="${name}">
      <span><span class="demo-file-name">${name}</span><br><small style="color:var(--kx-color-fg-muted)">${meta}</small></span>
      <button type="button" class="kx-btn kx-context-menu-button" data-intent="ghost" data-size="sm" aria-label="Actions for ${name}" aria-haspopup="menu" aria-expanded="false" aria-controls="${id}"><svg data-lucide="ellipsis" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></button>
    </li>`;

const navLink = (href, title, text) =>
  `<li><a class="kx-nav-menu-link" href="${href}"><span class="kx-nav-menu-link-title">${title}</span><span class="kx-nav-menu-link-text">${text}</span></a></li>`;

const siteNav = (id) => `
<div style="min-height:380px">
  <nav class="kx-nav-menu" data-kx-nav-menu aria-label="Main" id="${id}">
    <button type="button" class="kx-btn kx-nav-menu-toggle" data-intent="secondary" aria-expanded="false" aria-controls="${id}-list">Menu</button>
    <ul class="kx-nav-menu-list" id="${id}-list">
      <li class="kx-nav-menu-item">
        <button type="button" class="kx-nav-menu-trigger" aria-expanded="false" aria-controls="${id}-product">Product</button>
        <div class="kx-nav-menu-panel" id="${id}-product" hidden>
          <ul class="kx-nav-menu-links">
            ${navLink("#boards", "Boards", "Plan work by stage")}
            ${navLink("#timeline", "Timeline", "See dates and what depends on what")}
            ${navLink("#reports", "Reports", "What shipped and what is late")}
            ${navLink("#automations", "Automations", "Hand routine steps to rules")}
          </ul>
        </div>
      </li>
      <li class="kx-nav-menu-item">
        <button type="button" class="kx-nav-menu-trigger" aria-expanded="false" aria-controls="${id}-learn">Learn</button>
        <div class="kx-nav-menu-panel" id="${id}-learn" hidden>
          <ul class="kx-nav-menu-links">
            ${navLink("#guides", "Guides", "Short walkthroughs for common jobs")}
            ${navLink("#changelog", "Changelog", "New and changed, by week")}
          </ul>
        </div>
      </li>
      <li class="kx-nav-menu-item"><a class="kx-nav-menu-trigger" href="#pricing" aria-current="page">Pricing</a></li>
    </ul>
  </nav>
  <h2 id="${id}-page" aria-live="polite" style="margin:24px 0 0; font-size:20px">Pricing</h2>
  <script type="module">
    const nav = document.getElementById("${id}");
    nav.addEventListener("click", (e) => {
      const link = e.target.closest("a[href]");
      if (!link) return;
      e.preventDefault();
      nav.querySelector("[aria-current]")?.removeAttribute("aria-current");
      link.setAttribute("aria-current", "page");
      document.getElementById("${id}-page").textContent = (link.querySelector(".kx-nav-menu-link-title") ?? link).textContent;
    });
  </script>
</div>`;

const person = (id, initials, name, role, text) => `<span class="kx-hover-card-wrap">
    <a class="kx-hover-card-trigger" href="#${id}" aria-describedby="${id}-role">${name}</a>
    <span class="kx-hover-card" id="${id}-card" hidden>
      <span class="kx-hover-card-header">
        <span class="kx-avatar" aria-hidden="true">${initials.slice(0, 1)}</span>
        <span class="kx-hover-card-heading">
          <span class="kx-hover-card-title">${name}</span>
          <span class="kx-hover-card-meta" id="${id}-role">${role}</span>
        </span>
      </span>
      <span class="kx-hover-card-body">${text}</span>
    </span>
  </span>`;

export const OVERLAY_NAV_STORIES = {
  "context-menu": [
    {
      id: "files",
      title: "File list",
      summary: "Right-click a row, long-press it on touch, or press its ••• button. Shift+F10 works from the button too. Every action runs on the row it was opened for.",
      html: `
<div class="kx-context-menu" data-kx-context-menu id="cm1" style="min-height:330px">
  <ul class="demo-list" aria-label="Files">${fileRow("cm1-list", "Q3 report.pdf", "2.4 MB, edited today")}${fileRow("cm1-list", "Launch plan.docx", "310 KB, edited Monday")}${fileRow("cm1-list", "Logo dark.svg", "24 KB, edited 3 days ago")}
  </ul>
  <ul class="kx-menu-list kx-context-menu-list" id="cm1-list" role="menu" aria-label="File actions" hidden>
    <li role="none"><button type="button" class="kx-menu-item" role="menuitem" data-do="star">Star</button></li>
    <li role="none"><button type="button" class="kx-menu-item" role="menuitem" data-do="duplicate">Duplicate</button></li>
    <li role="none"><button type="button" class="kx-menu-item" role="menuitem" aria-disabled="true">Move to team</button></li>
    <li class="kx-menu-separator" role="separator"></li>
    <li role="none"><button type="button" class="kx-menu-item" role="menuitem" data-intent="danger" data-do="delete">Delete</button></li>
  </ul>
  <p id="cm1-status" role="status" style="margin:12px 0 0; font-size:14px"></p>
  <script type="module">
    const root = document.getElementById("cm1"), status = document.getElementById("cm1-status");
    root.addEventListener("kx-context-menu-select", ({ detail: { item, target } }) => {
      const label = target.querySelector(".demo-file-name"), name = target.dataset.name;
      if (item.dataset.do === "star") {
        const on = target.toggleAttribute("data-starred");
        label.textContent = (on ? "★ " : "") + name;
        status.textContent = (on ? "Starred " : "Removed the star from ") + name + ".";
      } else if (item.dataset.do === "duplicate") {
        const copy = target.cloneNode(true);
        copy.dataset.name = "Copy of " + name;
        copy.removeAttribute("data-starred");
        copy.querySelector(".demo-file-name").textContent = copy.dataset.name;
        copy.querySelector("button").setAttribute("aria-label", "Actions for " + copy.dataset.name);
        target.after(copy);
        status.textContent = "Duplicated " + name + ".";
      } else {
        const next = target.nextElementSibling ?? target.previousElementSibling;
        target.remove();
        next?.querySelector("button").focus();
        status.textContent = "Deleted " + name + ".";
      }
    });
  </script>
</div>`
    },
    {
      id: "edges",
      title: "Near the edges",
      summary: "The menu opens at the pointer and moves back inside the frame when it would be cut off. Try the bottom right corner.",
      mobile: true,
      html: `
<div class="kx-context-menu" data-kx-context-menu id="cm2">
  <div class="kx-context-menu-target" style="box-sizing:border-box; min-height:300px; padding:12px; display:flex; justify-content:space-between; align-items:flex-end; border:1px dashed var(--kx-color-border-strong); border-radius:var(--kx-radius-md); font-size:14px">
    <span id="cm2-status" role="status">Zoom 100%</span>
    <button type="button" class="kx-btn kx-context-menu-button" data-intent="secondary" data-size="sm" aria-haspopup="menu" aria-expanded="false" aria-controls="cm2-list">Canvas actions</button>
  </div>
  <ul class="kx-menu-list kx-context-menu-list" id="cm2-list" role="menu" aria-label="Canvas actions" hidden>
    <li role="none"><button type="button" class="kx-menu-item" role="menuitem" data-zoom="25">Zoom in</button></li>
    <li role="none"><button type="button" class="kx-menu-item" role="menuitem" data-zoom="-25">Zoom out</button></li>
    <li class="kx-menu-separator" role="separator"></li>
    <li role="none"><button type="button" class="kx-menu-item" role="menuitem" data-zoom="0">Reset zoom</button></li>
  </ul>
  <script type="module">
    let zoom = 100;
    document.getElementById("cm2").addEventListener("kx-context-menu-select", ({ detail: { item } }) => {
      const by = Number(item.dataset.zoom);
      zoom = by ? Math.min(400, Math.max(25, zoom + by)) : 100;
      document.getElementById("cm2-status").textContent = "Zoom " + zoom + "%";
    });
  </script>
</div>`
    }
  ],

  "hover-card": [
    {
      id: "people",
      title: "People in a sentence",
      summary: "Hover a name, or Tab to it. The card waits a moment on hover, stays while the pointer is on it, and Escape hides it. On touch, a tap follows the link.",
      html: `
<div style="min-height:230px; font-size:16px; line-height:1.6">
  ${person("hc-mai", "MT", "Mai Tran", "Product designer, Hanoi", "Owns the billing and onboarding flows. Usually replies within a day.")} assigned the invoice bug to
  ${person("hc-leo", "LP", "Leo Park", "Engineer, Seoul", "Works on payments. Away until Thursday.")} this morning.
</div>`
    },
    {
      id: "project",
      title: "Project, with a link inside",
      summary: "Tab goes from the link into the card. With no room below, the card opens above.",
      mobile: true,
      html: `
<div style="min-height:300px; display:flex; flex-direction:column; justify-content:flex-end; align-items:flex-end">
  <span class="kx-hover-card-wrap">
    <a class="kx-hover-card-trigger" href="#atlas" aria-describedby="hc-atlas-meta">Atlas migration</a>
    <span class="kx-hover-card" id="hc-atlas-card" hidden>
      <span class="kx-hover-card-heading">
        <span class="kx-hover-card-title">Atlas migration</span>
        <span class="kx-hover-card-meta" id="hc-atlas-meta">18 of 24 tasks done, due 14 March</span>
      </span>
      <span class="kx-hover-card-body">Moves customer records to the new region. <a class="kx-hover-card-trigger" href="#atlas-risks">2 open risks</a></span>
    </span>
  </span>
</div>`
    }
  ],

  "navigation-menu": [
    {
      id: "site-header",
      title: "Site header",
      summary: "Product and Learn open a panel; Pricing is a plain link. Panels open on click, one at a time. Escape closes and returns focus. The current page, or the section that holds it, is underlined.",
      html: siteNav("nm1")
    },
    {
      id: "mobile",
      title: "On a phone",
      summary: "Below 768px the list sits behind a Menu button and panels open in place. Choosing a page closes the list.",
      mobile: true,
      html: siteNav("nm2")
    }
  ],

  menubar: [
    {
      id: "editor",
      title: "Document editor",
      summary: "Left and Right move between menus; Down opens one. Space ticks an option and keeps the menu open. The shortcuts shown are the text box's own.",
      html: `
<div style="min-height:360px" id="mb1">
  <ul class="kx-menubar" data-kx-menubar role="menubar" aria-label="Document">
    <li class="kx-menubar-menu" role="none">
      <button type="button" class="kx-menubar-trigger" role="menuitem" aria-haspopup="menu" aria-expanded="false" aria-controls="mb1-file">File</button>
      <ul class="kx-menu-list" id="mb1-file" role="menu" aria-label="File" hidden>
        <li role="none"><button type="button" class="kx-menu-item" role="menuitem" data-do="new">New document</button></li>
        <li role="none"><button type="button" class="kx-menu-item" role="menuitem" data-do="download">Download as text</button></li>
        <li role="none"><button type="button" class="kx-menu-item" role="menuitem" aria-disabled="true">Share (sign in first)</button></li>
      </ul>
    </li>
    <li class="kx-menubar-menu" role="none">
      <button type="button" class="kx-menubar-trigger" role="menuitem" aria-haspopup="menu" aria-expanded="false" aria-controls="mb1-edit">Edit</button>
      <ul class="kx-menu-list" id="mb1-edit" role="menu" aria-label="Edit" hidden>
        <li role="none"><button type="button" class="kx-menu-item" role="menuitem" data-do="undo" aria-keyshortcuts="Control+Z">Undo <span class="kx-menubar-shortcut" aria-hidden="true">Ctrl+Z</span></button></li>
        <li role="none"><button type="button" class="kx-menu-item" role="menuitem" data-do="select" aria-keyshortcuts="Control+A">Select all <span class="kx-menubar-shortcut" aria-hidden="true">Ctrl+A</span></button></li>
      </ul>
    </li>
    <li class="kx-menubar-menu" role="none">
      <button type="button" class="kx-menubar-trigger" role="menuitem" aria-haspopup="menu" aria-expanded="false" aria-controls="mb1-view">View</button>
      <ul class="kx-menu-list" id="mb1-view" role="menu" aria-label="View" hidden>
        <li role="none"><button type="button" class="kx-menu-item" role="menuitemcheckbox" aria-checked="true" data-do="count">Word count</button></li>
        <li class="kx-menu-separator" role="separator"></li>
        <li role="none"><ul role="group" aria-label="Text size">
          <li role="none"><button type="button" class="kx-menu-item" role="menuitemradio" aria-checked="false" data-size-px="14">Small text</button></li>
          <li role="none"><button type="button" class="kx-menu-item" role="menuitemradio" aria-checked="true" data-size-px="16">Default text</button></li>
          <li role="none"><button type="button" class="kx-menu-item" role="menuitemradio" aria-checked="false" data-size-px="20">Large text</button></li>
        </ul></li>
      </ul>
    </li>
  </ul>
  <div class="kx-field" style="margin-top:12px; max-width:560px">
    <label class="kx-field-label" for="mb1-text">Meeting notes</label>
    <textarea class="kx-textarea" id="mb1-text" rows="6">Ship the new header on Tuesday. Leo checks the phone layout first.</textarea>
    <span class="kx-field-hint" id="mb1-count" role="status"></span>
  </div>
  <script type="module">
    const root = document.getElementById("mb1"), text = document.getElementById("mb1-text"), count = document.getElementById("mb1-count");
    const words = () => { const n = text.value.split(/\\s+/).filter(Boolean).length; count.textContent = n + (n === 1 ? " word" : " words"); };
    words();
    text.addEventListener("input", words);
    if (/Mac|iPhone|iPad/.test(navigator.platform)) for (const s of root.querySelectorAll(".kx-menubar-shortcut")) {
      s.textContent = s.textContent.replace("Ctrl+", "⌘");
      const item = s.parentElement;
      item.setAttribute("aria-keyshortcuts", item.getAttribute("aria-keyshortcuts").replace("Control", "Meta"));
    }
    root.addEventListener("kx-menubar-select", ({ detail: { item, checked } }) => {
      const action = item.dataset.do;
      if (item.dataset.sizePx) text.style.fontSize = item.dataset.sizePx + "px";
      else if (action === "count") count.hidden = !checked;
      else if (action === "download") {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([text.value], { type: "text/plain" }));
        a.download = "meeting-notes.txt";
        a.click();
        URL.revokeObjectURL(a.href);
      } else {
        // Editing commands act in the text box, through the browser, so Undo can take them back.
        text.focus();
        if (action === "undo") document.execCommand("undo");
        else text.select();
        if (action === "new") document.execCommand("delete");
      }
    });
  </script>
</div>`
    }
  ]
};
