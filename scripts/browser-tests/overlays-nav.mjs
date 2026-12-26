/**
 * Browser checks for Context Menu, Hover Card, Navigation Menu and Menubar.
 * Called by scripts/test-browser.mjs with its page driver.
 */
export async function testOverlaysNav({ cdp, ev, key, mouse, click, tap, center, open, check, sleep }) {
  const focused = () => ev("document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent?.trim() || document.activeElement?.tagName");
  const rightClick = async (x, y) => {
    await mouse("mouseMoved", x, y);
    for (const type of ["mousePressed", "mouseReleased"]) await cdp("Input.dispatchMouseEvent", { type, x, y, button: "right", clickCount: 1 });
    await sleep(80);
  };
  const touch = (enabled) => cdp("Emulation.setTouchEmulationEnabled", { enabled, maxTouchPoints: enabled ? 5 : 1 });
  const inside = (s) => ev(`(() => { const r = document.querySelector(${JSON.stringify(s)}).getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })()`);
  // On phones any sideways overflow, even while measuring, widens the page for good.
  const notWidened = async (w) => (await ev("innerWidth")) === w && (await ev("document.documentElement.scrollWidth")) <= w;
  // Lowest text contrast among visible elements, against the nearest solid background.
  const minContrast = (s) => ev(`(() => {
    const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgb = (c) => { cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; };
    const lum = (c) => { const [r,g,b] = rgb(c).slice(0,3).map(v => v/255).map(v => v <= 0.03928 ? v/12.92 : ((v+0.055)/1.055)**2.4); return 0.2126*r + 0.7152*g + 0.0722*b; };
    const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (!/, 0\\)$/.test(c) && c !== 'transparent') return c; } return 'white'; };
    const els = [...document.querySelectorAll(${JSON.stringify(s)})].filter((e) => e.getClientRects().length && e.getAttribute('aria-disabled') !== 'true');
    return els.length ? Math.min(...els.map((e) => { const a = lum(getComputedStyle(e).color), b = lum(bgOf(e)); return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05); })) : 0;
  })()`);

  /* ---------- Context Menu ---------- */
  console.log("\n[context-menu]");
  const cmHidden = () => ev("document.querySelector('.kx-context-menu-list').hidden");
  const status = () => ev("document.querySelector('#stage [role=status]').textContent");
  const row = (n) => `.kx-context-menu-target:nth-of-type(${n})`;
  await open("component=context-menu&story=files");
  let [x, y] = await center(row(2));
  await rightClick(x, y);
  let at = await ev("(() => { const r = document.querySelector('.kx-context-menu-list').getBoundingClientRect(); return [r.left, r.top]; })()");
  check("Right-click opens the menu at the pointer, focuses the first item and marks only that row",
    Math.abs(at[0] - x) <= 1 && Math.abs(at[1] - y) <= 1 && (await focused()) === "Star" &&
    (await ev("[...document.querySelectorAll('[data-context-open]')].map((t) => t.dataset.name).join()")) === "Launch plan.docx", `${at} vs ${x},${y}`);
  await key("ArrowDown"); await key("ArrowDown");
  const skipped = await focused(); await key("ArrowDown");
  check("Arrows skip the disabled item and wrap", skipped === "Delete" && (await focused()) === "Star", skipped);
  await key("d"); await key("Enter");
  check("Enter runs the action on the row it was opened for, then focus is on that row's button",
    (await status()) === "Duplicated Launch plan.docx." && (await cmHidden()) && (await focused()) === "Actions for Launch plan.docx", `${await status()} ${await focused()}`);

  await key("Enter");
  check("The visible button opens the same menu", !(await cmHidden()) && (await ev(`document.querySelector('${row(2)} button').getAttribute('aria-expanded')`)) === "true");
  await key("Escape");
  check("Escape closes and returns focus to the button", (await cmHidden()) && (await focused()) === "Actions for Launch plan.docx" && (await ev("document.querySelectorAll('[aria-expanded=true], [data-context-open]').length")) === 0);
  for (const [name, params] of [["Shift+F10", { key: "F10", code: "F10", windowsVirtualKeyCode: 121, modifiers: 8 }], ["The Menu key", { key: "ContextMenu", code: "ContextMenu", windowsVirtualKeyCode: 93 }]]) {
    await cdp("Input.dispatchKeyEvent", { type: "rawKeyDown", ...params }); await cdp("Input.dispatchKeyEvent", { type: "keyUp", ...params }); await sleep(80);
    check(`${name} on a focused control opens the menu`, !(await cmHidden()) && (await focused()) === "Star", await focused());
    await key("Escape");
  }
  await key("Enter"); await key("Tab");
  check("Tab closes the menu and moves on to the next row's button", (await cmHidden()) && (await focused()) === "Actions for Copy of Launch plan.docx", await focused());
  [x, y] = await center(row(1)); await rightClick(x, y);
  [x, y] = await center(".kx-context-menu-list [data-do=delete]"); await click(x, y);
  check("Deleting a row moves focus to the next row instead of losing it", (await status()) === "Deleted Q3 report.pdf." && (await focused()) === "Actions for Launch plan.docx", await focused());
  [x, y] = await center(row(1)); await rightClick(x, y); await click(700, 600);
  check("Click outside closes the menu", await cmHidden());

  await open("component=context-menu&story=files", 390, 700);
  await touch(true);
  [x, y] = await center(`${row(1)} .demo-file-name`);
  const press = async (ms, moveBy = 0) => {
    await cdp("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    if (moveBy) { await sleep(50); await cdp("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + moveBy }] }); }
    await sleep(ms);
    const wasOpen = !(await cmHidden());
    await cdp("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(250);
    return wasOpen;
  };
  check("A short tap on the row does not open it", !(await press(80)) && (await cmHidden()));
  check("Scrolling with a finger does not open it", !(await press(700, 40)) && (await cmHidden()));
  check("Long press opens the menu, and lifting the finger neither closes it nor picks an item", (await press(750)) && !(await cmHidden()) && (await status()) === "", await status());
  check("Menu items are at least 44px tall on touch", await ev("[...document.querySelectorAll('.kx-context-menu-list .kx-menu-item')].every((i) => i.getBoundingClientRect().height >= 44)"));
  await tap(...(await center(".kx-context-menu-list [data-do=star]")));
  check("The next tap picks an item", (await status()) === "Starred Q3 report.pdf." && (await cmHidden()), await status());
  await touch(false);

  for (const w of [1024, 768, 390, 320]) {
    await open("component=context-menu&story=edges", w, 420);
    const r = await ev("(() => { const r = document.querySelector('.kx-context-menu-target').getBoundingClientRect(); return [r.right - 4, r.bottom - 60]; })()");
    await rightClick(...r);
    check(`Opened in the bottom right corner it stays inside the frame at ${w}px`, (await inside(".kx-context-menu-list")) && (await notWidened(w)));
  }

  /* ---------- Hover Card ---------- */
  console.log("\n[hover-card]");
  const shown = (id) => ev(`!document.getElementById('${id}-card').hidden`);
  await open("component=hover-card&story=people");
  const link = "[aria-describedby=hc-mai-role]";
  [x, y] = await center(link);
  await mouse("mouseMoved", x, y); await sleep(150);
  const early = await shown("hc-mai"); await sleep(450);
  check("Hover shows the card after the delay, not before", !early && (await shown("hc-mai")));
  const [cx, cy] = await center("#hc-mai-card");
  for (let py = y; py < cy; py += 6) await mouse("mouseMoved", x, py);
  await mouse("mouseMoved", cx, cy); await sleep(400);
  check("Moving the pointer onto the card keeps it open (WCAG 1.4.13)", await shown("hc-mai"));
  await key("Escape");
  check("Escape hides it while hovering", !(await shown("hc-mai")));
  await mouse("mouseMoved", x, y); await mouse("mouseMoved", 900, 700); await sleep(600);
  check("A pointer that only passes over never opens it", !(await shown("hc-mai")));
  await key("Tab");
  check("Keyboard focus shows it at once and focus stays on the link", (await shown("hc-mai")) && (await focused()) === "Mai Tran");
  check("The link is described by a short text, not the whole card", (await ev(`document.getElementById(document.querySelector('${link}').getAttribute('aria-describedby')).textContent`)) === "Product designer, Hanoi");
  await key("Tab");
  check("Tabbing on hides the first card and shows the next", !(await shown("hc-mai")) && (await shown("hc-leo")));

  for (const w of [1024, 768, 390, 320]) {
    await open("component=hover-card&story=project", w, 420);
    await key("Tab"); await sleep(250);
    check(`With no room below, the card opens above and inside the frame at ${w}px`,
      (await inside("#hc-atlas-card")) && (await ev("document.getElementById('hc-atlas-card').dataset.side")) === "top",
      await ev("JSON.stringify({ vw: innerWidth, layout: document.documentElement.clientWidth, side: document.getElementById('hc-atlas-card').dataset.side, card: document.getElementById('hc-atlas-card').getBoundingClientRect() })"));
  }
  check("Opening the card never widens a 320px page", await notWidened(320), await ev("innerWidth"));
  await key("Tab");
  const inCard = await focused(); await key("Escape");
  check("Tab reaches the link inside; Escape closes and returns focus to the outer link", inCard === "2 open risks" && !(await shown("hc-atlas")) && (await focused()) === "Atlas migration", inCard);
  await open("component=hover-card&story=people", 390, 700);
  await touch(true); await tap(...(await center(link))); await sleep(500);
  check("On touch, a tap follows the link and shows no card", !(await shown("hc-mai")) && (await ev("location.hash")) === "#hc-mai");
  await touch(false);

  /* ---------- Navigation Menu ---------- */
  console.log("\n[navigation-menu]");
  const trig = (n) => `.kx-nav-menu-item:nth-child(${n}) > .kx-nav-menu-trigger`;
  const openPanels = () => ev("[...document.querySelectorAll('.kx-nav-menu-panel:not([hidden])')].map((p) => p.id).join()");
  await open("component=navigation-menu&story=site-header");
  await mouse("mouseMoved", ...(await center(trig(1)))); await sleep(500);
  check("Hover alone opens nothing", (await openPanels()) === "");
  await click(...(await center(trig(1)))); const p1 = await openPanels();
  await click(...(await center(trig(2))));
  check("Clicking opens a panel, and opening another closes the first", p1 === "nm1-product" && (await openPanels()) === "nm1-learn", `${p1} → ${await openPanels()}`);
  await click(700, 700);
  check("Click outside closes it", (await openPanels()) === "");
  await ev(`document.querySelector('${trig(1)}').focus()`);
  await key("ArrowDown"); const first = await ev("document.activeElement.getAttribute('href')");
  await key("Escape");
  check("Down opens the panel and goes to its first link; Escape closes and returns to the button",
    first === "#boards" && (await openPanels()) === "" && (await focused()) === "Product", first);
  await key("ArrowRight"); const r1 = await focused(); await key("End"); const r2 = await focused(); await key("ArrowRight");
  check("Right, End and wrap-around move between top-level entries", r1 === "Learn" && r2 === "Pricing" && (await focused()) === "Product", `${r1}, ${r2}`);
  await key("Enter"); for (let i = 0; i < 5; i++) await key("Tab");
  check("Tab goes through the links and out, closing the panel", (await openPanels()) === "" && (await focused()) === "Learn", await focused());
  await click(...(await center(trig(1)))); await click(...(await center("[href='#reports']")));
  check("Choosing a link goes there, closes the panel, moves aria-current and underlines its section",
    (await openPanels()) === "" && (await ev("document.getElementById('nm1-page').textContent")) === "Reports" &&
    (await ev("[...document.querySelectorAll('[aria-current=page]')].map((a) => a.getAttribute('href')).join()")) === "#reports" &&
    (await ev(`getComputedStyle(document.querySelector('${trig(1)}')).textDecorationLine`)) === "underline");
  check("No menu roles: these are links in a nav", (await ev("document.querySelectorAll('.kx-nav-menu [role]').length")) === 0);
  await open("component=navigation-menu&story=site-header", 768, 700);
  await click(...(await center(trig(2)))); await sleep(200);
  check("At 768px the row is still a row and the panel is inside the frame", await inside("#nm1-learn"));

  for (const w of [390, 320]) {
    await open("component=navigation-menu&story=mobile", w, 800);
    await touch(true);
    const collapsed = await ev("getComputedStyle(document.querySelector('.kx-nav-menu-list')).display");
    await tap(...(await center(".kx-nav-menu-toggle"))); await tap(...(await center(trig(1)))); await sleep(200);
    const size = await ev("[...document.querySelectorAll('.kx-nav-menu a, .kx-nav-menu button')].filter((e) => e.getClientRects().length).every((e) => e.getBoundingClientRect().height >= 44)");
    check(`At ${w}px the list hides behind Menu, panels open in place, nothing overflows and targets are 44px`,
      collapsed === "none" && (await inside("#nm2-product")) && size && (await notWidened(w)), `collapsed=${collapsed} 44px=${size}`);
    await key("Escape"); const afterOne = await focused(); await key("Escape");
    check(`At ${w}px Escape closes the panel first, then the list, with focus on Menu`, afterOne === "Product" && (await focused()) === "Menu" && (await ev("!document.querySelector('.kx-nav-menu').hasAttribute('data-open')")), afterOne);
    await tap(...(await center(".kx-nav-menu-toggle"))); await tap(...(await center(trig(1)))); await tap(...(await center("[href='#boards']")));
    check(`At ${w}px choosing a page closes the list`, (await ev("getComputedStyle(document.querySelector('.kx-nav-menu-list')).display")) === "none" && (await focused()) === "Menu");
    await touch(false);
  }

  /* ---------- Menubar ---------- */
  console.log("\n[menubar]");
  const openList = () => ev("[...document.querySelectorAll('.kx-menubar .kx-menu-list:not([hidden])')].map((l) => l.id).join()");
  await open("component=menubar&story=editor");
  await key("Tab"); const stop = await focused(); await key("Tab");
  check("The bar is one Tab stop", stop === "File" && (await ev("document.activeElement.id")) === "mb1-text", stop);
  await key("Tab", true); await key("ArrowRight"); const m2 = await focused(); await key("ArrowDown");
  check("Right moves along the bar; Down opens that menu on its first item", m2 === "Edit" && (await openList()) === "mb1-edit" && /^Undo/.test(await focused()), await focused());
  await key("ArrowRight");
  check("Right inside a menu opens the next one", (await openList()) === "mb1-view" && (await focused()) === "Word count", await focused());
  await key(" ");
  check("Space unticks the option, applies it and keeps the menu open",
    (await openList()) === "mb1-view" && (await ev("document.activeElement.getAttribute('aria-checked')")) === "false" && (await ev("document.getElementById('mb1-count').hidden")) === true);
  await key("l"); await key("Enter");
  check("Typing a letter jumps; Enter picks one radio option, applies it and closes",
    (await openList()) === "" && (await focused()) === "View" && (await ev("[...document.querySelectorAll('[role=menuitemradio][aria-checked=true]')].map((r) => r.textContent).join()")) === "Large text" &&
    (await ev("getComputedStyle(document.getElementById('mb1-text')).fontSize")) === "20px");
  await key("ArrowRight"); await key("ArrowUp"); const last = await focused(); await key("Escape");
  check("Right wraps to File; Up opens at the last enabled item; Escape returns to the bar", last === "Download as text" && (await openList()) === "" && (await focused()) === "File", last);
  await click(...(await center("[aria-controls=mb1-file]"))); await mouse("mouseMoved", ...(await center("[aria-controls=mb1-edit]"))); await sleep(80);
  check("With a menu open, moving the pointer along the bar switches menus", (await openList()) === "mb1-edit");
  await click(...(await center("[data-do=select]")));
  const sel = await ev("(() => { const t = document.getElementById('mb1-text'); return t.selectionEnd - t.selectionStart === t.value.length && document.activeElement === t; })()");
  await click(...(await center("[aria-controls=mb1-file]"))); await click(...(await center("[data-do=new]")));
  const cleared = await ev("document.getElementById('mb1-text').value");
  await click(...(await center("[aria-controls=mb1-edit]"))); await click(...(await center("[data-do=undo]")));
  check("Select all, New document and Undo act on the text box", sel && cleared === "" && /^Ship the new header/.test(await ev("document.getElementById('mb1-text').value")), `cleared="${cleared}"`);
  await click(...(await center("[aria-controls=mb1-view]"))); await click(900, 700);
  check("Click outside closes the menu", (await openList()) === "");
  for (const w of [768, 390, 320]) {
    await open("component=menubar&story=editor", w, 700);
    await touch(true);
    await tap(...(await center("[aria-controls=mb1-view]"))); await sleep(150);
    check(`At ${w}px by touch the last menu opens inside the frame with 44px items and no shortcut text`,
      (await inside("#mb1-view")) && (await notWidened(w)) && (await ev("[...document.querySelectorAll('#mb1-view .kx-menu-item, .kx-menubar-trigger')].every((i) => i.getBoundingClientRect().height >= 44) && getComputedStyle(document.querySelector('.kx-menubar-shortcut')).display === 'none'")));
    await touch(false);
  }

  /* ---------- both themes ---------- */
  console.log("\n[overlays and navigation: contrast]");
  for (const theme of ["light", "dark"]) {
    const low = {};
    await open("component=context-menu&story=files", 1024, 900, theme);
    await rightClick(...(await center(row(1)))); await sleep(250);
    low.context = await minContrast(".kx-menu-item, [data-context-open] small");
    await open("component=hover-card&story=people", 1024, 900, theme);
    await key("Tab"); await sleep(250);
    low.hover = await minContrast(".kx-hover-card-trigger, .kx-hover-card-title, .kx-hover-card-meta, .kx-hover-card-body");
    await open("component=navigation-menu&story=site-header", 1024, 900, theme);
    await click(...(await center(trig(1)))); await mouse("mouseMoved", ...(await center("[href='#boards']"))); await sleep(250);
    low.nav = await minContrast(".kx-nav-menu-trigger, .kx-nav-menu-link-title, .kx-nav-menu-link-text");
    await open("component=menubar&story=editor", 1024, 900, theme);
    await click(...(await center("[aria-controls=mb1-edit]"))); await mouse("mouseMoved", ...(await center("[data-do=undo]"))); await sleep(250);
    low.menubar = await minContrast(".kx-menubar-trigger, .kx-menubar .kx-menu-item, .kx-menubar-shortcut");
    check(`All text in the four components is >= 4.5:1 (${theme})`, Object.values(low).every((v) => v >= 4.5), JSON.stringify(low));
  }
}
