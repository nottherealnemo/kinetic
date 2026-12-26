/**
 * Browser checks for Number Input, Code Input, Multi-select, Error Summary and
 * the workshop-booking pattern. Run by scripts/test-browser.mjs, which passes
 * in its browser session and helpers.
 */
export default async function formTests({ cdp, ev, key, click, center, until, open, sleep, check, typeText, OVERFLOWING, consoleErrors }) {
  const json = JSON.stringify;
  const focus = (id) => ev(`document.getElementById('${id}').focus()`);
  const val = (id) => ev(`document.getElementById('${id}').value`);
  const activeId = () => ev("document.activeElement.id");
  const fieldState = (id) => ev(`(() => { const c = document.getElementById('${id}'), f = c.closest('.kx-field'), e = f.querySelector('.kx-field-error'); return { invalid: c.getAttribute('aria-invalid'), error: e && !e.hidden ? e.textContent : '', linked: !!e?.id && (c.getAttribute('aria-describedby') ?? '').includes(e.id) }; })()`);
  const paste = (id, text) => ev(`(() => { const d = new DataTransfer(); d.setData('text', ${json(text)}); document.getElementById('${id}').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); })()`);

  console.log("\n[number-input]");
  await open("component=number-input&story=basic");
  const [up, down] = ["up", "down"].map((d) => `#stage .kx-number-input [data-step=${d}]`);
  await click(...await center(up));
  check("+ adds one step and announces the new value", (await val("ni1-seats")) === "3" && (await ev("document.querySelector('.kx-number-input-status').textContent")) === "3");
  const [ux, uy] = await center(up);
  await cdp("Input.dispatchMouseEvent", { type: "mousePressed", x: ux, y: uy, button: "left", clickCount: 1 });
  await until("document.getElementById('ni1-seats').value === '8'", 3000);
  await sleep(200);
  await cdp("Input.dispatchMouseEvent", { type: "mouseReleased", x: ux, y: uy, button: "left", clickCount: 1 });
  check("Holding + repeats and stops at the maximum; the button is aria-disabled, not disabled",
    (await val("ni1-seats")) === "8" && (await ev(`(() => { const b = document.querySelector('${up}'); return b.getAttribute('aria-disabled') === 'true' && !b.disabled; })()`)));
  await click(...await center(down));
  check("The first click after a hold counts once", (await val("ni1-seats")) === "7", await val("ni1-seats"));
  await focus("ni1-seats"); await key("ArrowUp");
  check("Arrow keys step the native input and the limit follows", (await val("ni1-seats")) === "8" && (await ev(`document.querySelector('${up}').getAttribute('aria-disabled')`)) === "true");
  await ev("document.getElementById('ni1-seats').select()"); await typeText("12"); await key("Tab");
  let f = await fieldState("ni1-seats");
  check("A typed 12 is kept and explained; Tab skips the buttons to the next field", (await val("ni1-seats")) === "12" && f.error === "Choose 1 to 8 seats." && f.invalid === "true" && f.linked && (await activeId()) === "ni1-hours", json(f));
  await click(...await center(down));
  check("− brings it back to the maximum and clears the error", (await val("ni1-seats")) === "8" && (await fieldState("ni1-seats")).error === "", await val("ni1-seats"));

  console.log("\n[code-input]");
  await open("component=code-input&story=verify");
  const cells = () => ev("[...document.querySelectorAll('#ci1 .kx-code-input-cell')].map((c) => c.textContent || '_').join('')");
  const activeCells = () => ev("[...document.querySelectorAll('#ci1 .kx-code-input-cell')].map((c, i) => c.hasAttribute('data-active') && getComputedStyle(c).boxShadow !== 'none' ? i : '').join('')");
  await key("Tab"); await sleep(200);
  check("The first empty cell shows the focus ring", (await activeCells()) === "0", await activeCells());
  for (const k of ["1", "a", "2"]) await key(k);
  await sleep(200);
  check("Digits fill the cells, letters are dropped, the ring moves on", (await cells()) === "12____" && (await activeCells()) === "2", `${await cells()} ${await activeCells()}`);
  await key("Tab");
  f = await fieldState("ci1-code");
  check("Leaving a short code explains it on the one real input", f.error === "The code has 6 digits." && f.linked && f.invalid === "true", json(f));
  await ev("window.__done = []; document.querySelector('#ci1').addEventListener('kx-code-complete', (e) => __done.push(e.detail.value))");
  await focus("ci1-code"); await paste("ci1-code", "123-4 57");
  check("Pasting “123-4 57” fills every cell, clears the error and fires kx-code-complete once", (await cells()) === "123457" && json(await ev("__done")) === '["123457"]' && (await fieldState("ci1-code")).error === "", `${await cells()} ${json(await ev("__done"))}`);
  await key("Enter"); await sleep(100);
  f = await fieldState("ci1-code");
  check("A refused code shows the server's reason and keeps what was typed", /didn't match/.test(f.error) && (await val("ci1-code")) === "123457" && (await activeId()) === "ci1-code", json(f));
  await click(...await center("#ci1 .kx-code-input-cell:nth-child(6)")); await key("6");
  check("Clicking a cell and typing replaces that digit", (await cells()) === "123456", await cells());
  await key("Enter"); await sleep(100);
  check("The right code is accepted", /Verified/.test(await ev("document.getElementById('ci1-out').textContent")));
  await open("component=code-input&story=states");
  await focus("ci2-invite"); await key("End"); await typeText("x"); await typeText("9");
  check("data-kind=alphanumeric upper-cases letters", (await val("ci2-invite")) === "K7QX9", await val("ci2-invite"));

  console.log("\n[multi-select]");
  await open("component=multi-select&story=topics");
  const ms = () => ev(`(() => { const b = document.querySelector('.kx-multi-select'), i = b.querySelector('[role=combobox]'), a = document.getElementById(i.getAttribute('aria-activedescendant')); return {
    open: i.getAttribute('aria-expanded') === 'true' && !b.querySelector('[role=listbox]').hidden, active: a?.textContent.trim() ?? null,
    on: [...b.querySelectorAll('[role=option][aria-selected=true]')].map((o) => o.dataset.value).sort().join(), tags: [...b.querySelectorAll('.kx-tag-label')].map((t) => t.textContent).join(),
    posted: [...b.querySelectorAll('input[type=hidden]')].map((h) => h.name + '=' + h.value).join('&'), blocked: b.querySelectorAll('[role=option][aria-disabled=true]').length,
    shown: [...b.querySelectorAll('[role=option]')].filter((o) => !o.hidden).length, text: i.value, status: b.querySelector('[role=status]').textContent, focused: document.activeElement === i }; })()`);
  await focus("ms1");
  let s = await ms();
  check("Preset choice is a tag, ticked and posted; focus alone does not open the list", s.tags === "Design tokens" && s.on === "tokens" && s.posted === "topics=tokens" && !s.open, json(s));
  await typeText("mot"); s = await ms();
  check("Typing opens and filters the list with the first match active", s.open && s.shown === 1 && s.active === "Motion", json(s));
  await key("Enter"); s = await ms();
  check("Enter ticks it, clears the filter and keeps the list open and focus in the field", s.open && s.text === "" && s.shown === 7 && s.on === "motion,tokens" && s.focused && /Motion chosen/.test(s.status), json(s));
  await key("Home"); await key("ArrowDown"); await key("Enter"); s = await ms();
  const third = s.on;
  await key("ArrowDown"); await key("Enter"); s = await ms();
  check("At the limit of 3 the other 4 options are blocked and a further Enter only says why", s.on === third && third.split(",").length === 3 && s.blocked === 4 && /most you can choose/.test(s.status), json(s));
  await key("Escape"); s = await ms();
  check("Escape closes the list and focus stays in the field", !s.open && s.focused);
  await key("Backspace"); const onTag = await ev("document.activeElement.getAttribute('aria-label')");
  await key("Backspace"); s = await ms();
  check("Backspace moves to the last tag, Backspace again removes it and frees the limit", /^Remove /.test(onTag) && s.on.split(",").length === 2 && s.blocked === 0 && s.focused, `${onTag} ${json(s)}`);
  await key("Backspace"); await key("Delete"); await key("Backspace"); await key("Delete"); s = await ms();
  await typeText("mot"); await ev("document.activeElement.blur()"); await sleep(50);
  f = await fieldState("ms1");
  check("With nothing chosen, leaving clears stray text and shows the required error", s.on === "" && (await val("ms1")) === "" && f.error === "Choose at least one topic." && f.linked, `${json(s)} ${json(f)}`);
  await click(...await center(".kx-multi-select > .kx-tag-input")); await click(...await center("#ms1-menu [data-value=a11y]")); s = await ms(); f = await fieldState("ms1");
  check("Clicking an option chooses it, keeps the list open and clears the error", s.on === "a11y" && s.open && f.error === "" && f.invalid === null, `${json(s)} ${json(f)}`);
  await click(900, 700);
  check("Clicking elsewhere closes the list", !(await ms()).open);

  console.log("\n[error-summary]");
  await open("component=error-summary&story=form");
  const sum = () => ev(`(() => { const s = document.querySelector('[data-kx-error-summary]'); return { hidden: s.hidden, title: s.querySelector('.kx-alert-title')?.textContent, named: document.getElementById(s.getAttribute('aria-labelledby'))?.textContent, links: [...s.querySelectorAll('a')].map((a) => a.textContent), fixed: s.querySelectorAll('[data-fixed]').length, focused: document.activeElement === s, h: Math.round(s.getBoundingClientRect().height) }; })()`);
  check("The summary is hidden before a submit", (await sum()).hidden);
  await click(...await center("#es1 [type=submit]")); await sleep(300);
  s = await sum();
  check("A failed submit lists all 3 problems with their labels and takes focus", !s.hidden && s.focused && s.named === "Fix 3 problems to continue" && s.links.length === 3 && s.links[0] === "Full name: Enter your full name.", json(s));
  await key("Tab"); await key("Enter"); await sleep(200);
  check("Its link moves focus to the field", (await activeId()) === "es1-name", await activeId());
  const before = s.h; await typeText("Sam Lee"); s = await sum();
  check("Fixing a field strikes its entry and counts down without changing the summary's height", s.fixed === 1 && s.title === "2 of 3 problems left" && s.h === before, json(s));
  await ev("(() => { const e = document.getElementById('es1-email'); e.value = 'sam@company.com'; e.dispatchEvent(new Event('input', { bubbles: true })); })()");
  await click(...await center("#es1 [type=submit]")); await sleep(300);
  check("With one problem left, the summary goes and that field has focus", (await sum()).hidden && (await activeId()) === "es1-team", await activeId());

  console.log("\n[workshop booking pattern]");
  await open("pattern=workshop-booking");
  await ev("document.getElementById('wb-form').requestSubmit()"); await sleep(150);
  s = await sum();
  check("Submitting it empty lists the 5 missing answers, in order", s.links.map((l) => l.split(":")[0]).join() === "Full name,Work email,Session,Topics,Invite code", json(s));
  await focus("wb-name"); await typeText("Sam Lee"); await focus("wb-email"); await typeText("sam@company.com");
  await ev("(() => { const e = document.getElementById('wb-session'); e.selectedIndex = 1; e.dispatchEvent(new Event('change', { bubbles: true })); })()");
  await click(...await center("#wb-form [data-step=up]"));
  await focus("wb-topics"); await typeText("acc"); await key("Enter"); await key("Escape");
  await focus("wb-code"); await typeText("111111");
  s = await sum();
  check("Every kind of control clears its entry when it is fixed; the button counts seats", s.fixed === 5 && /^All fixed/.test(s.title) && (await ev("document.getElementById('wb-submit').textContent")) === "Book 3 seats", json(s));
  await key("Enter");
  check("Sending marks the button busy", (await ev("document.getElementById('wb-submit').getAttribute('aria-busy')")) === "true");
  await until("document.getElementById('wb-code').getAttribute('aria-invalid') === 'true'");
  f = await fieldState("wb-code");
  check("The server's refusal lands on the code field, with focus", /isn't for this workshop/.test(f.error) && f.linked && (await activeId()) === "wb-code", json(f));
  await paste("wb-code", "246810"); await key("Enter");
  await until("!document.getElementById('wb-done').hidden");
  const done = await ev("({ text: document.getElementById('wb-done').textContent, formGone: !document.getElementById('wb-form').getClientRects().length, focus: document.activeElement.id })");
  check("The right code books: the confirmation replaces the form and is focused", /3 seats booked for Tue 12 January/.test(done.text) && done.formGone && done.focus === "wb-done-title", json(done));
  await click(...await center("#wb-again")); await sleep(100);
  const again = await ev("({ code: document.querySelectorAll('.kx-code-input-char').length, tags: document.querySelectorAll('.kx-tag').length, seats: document.getElementById('wb-seats').value, errors: document.querySelectorAll('#wb-form [data-state=error]').length, btn: document.getElementById('wb-submit').textContent, focus: document.activeElement.id })");
  check("Book another starts clean, custom controls included", json(again) === json({ code: 0, tags: 0, seats: "2", errors: 0, btn: "Book 2 seats", focus: "wb-name" }), json(again));

  console.log("\n[new form pieces: layout, contrast, touch]");
  const bad = [];
  const STORIES = { "number-input": ["basic", "states", "mobile"], "code-input": ["verify", "states", "mobile"], "multi-select": ["topics", "states", "mobile"], "error-summary": ["form", "server"] };
  const pages = [...Object.entries(STORIES).flatMap(([c, ids]) => ids.map((id) => `component=${c}&story=${id}`)), "pattern=workshop-booking"];
  // Text in tags, options, cells, numbers and summary links against the solid colour behind it.
  const CONTRAST = `(() => { const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgb = (c) => { cv.clearRect(0,0,1,1); cv.fillStyle = c; cv.fillRect(0,0,1,1); return [...cv.getImageData(0,0,1,1).data]; };
    const lum = (c) => { const [r,g,b] = c.map(v => v/255).map(v => v <= 0.03928 ? v/12.92 : ((v+0.055)/1.055)**2.4); return 0.2126*r + 0.7152*g + 0.0722*b; };
    const bg = (el) => { for (let n = el; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c[3] === 255) return c; } return [255,255,255]; };
    return [...document.querySelectorAll('.kx-tag-label, .kx-multi-select-option:not([aria-disabled=true]), .kx-multi-select-note, .kx-code-input-char, .kx-number-input > input:enabled, .kx-error-summary-link')]
      .filter((el) => el.getClientRects().length && !el.closest('.kx-code-input:has(:disabled)')).map((el) => { const a = lum(rgb(getComputedStyle(el).color)), b = lum(bg(el)); return [el.className, (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)]; }).filter(([, r]) => r < 4.5).map(([c, r]) => c + ' ' + r.toFixed(2)); })()`;
  for (const theme of ["light", "dark"]) for (const p of pages) for (const w of [1280, 768, 390, 320]) {
    const errs = consoleErrors.length;
    await open(p, w, 900, theme);
    // Look at them in use: list open, summary shown.
    await ev("document.querySelector('.kx-multi-select .kx-tag-input-field:enabled')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); document.querySelector('form:has([data-kx-error-summary])')?.requestSubmit()");
    await sleep(260);
    const over = await ev(OVERFLOWING), low = await ev(CONTRAST);
    if (over.length || low.length || consoleErrors.length > errs) bad.push(`${theme} ${p}@${w}: ${over} ${low} ${consoleErrors.slice(errs)}`);
  }
  check(`All ${pages.length} new stories and the pattern fit 1280 / 768 / 390 / 320 in both themes, list and summary open, text at least 4.5:1`, bad.length === 0, bad.join("; "));

  await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  const small = [];
  for (const p of ["component=number-input&story=mobile", "component=multi-select&story=mobile", "component=code-input&story=mobile", "component=error-summary&story=form"]) {
    await open(p, 390, 900);
    await ev("document.querySelector('.kx-multi-select .kx-tag-input-field')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); document.querySelector('form')?.requestSubmit()");
    await sleep(260);
    small.push(...await ev("[...document.querySelectorAll('.kx-number-input-step, .kx-multi-select-option, .kx-multi-select > .kx-tag-input, .kx-code-input, .kx-error-summary-link')].map((e) => [e.className, e.getBoundingClientRect()]).filter(([, r]) => r.height < 43.5 || r.width < 43.5).map(([c, r]) => c + ' ' + r.width + 'x' + r.height)"));
  }
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });
  check("On touch every new target is at least 44px", small.length === 0, small.join("; "));

  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await open("component=multi-select&story=topics");
  check("Reduced motion: tags and the list do not animate", (await ev("[...document.querySelectorAll('.kx-tag, .kx-multi-select-menu')].every((e) => getComputedStyle(e).animationName === 'none')")) === true);
  await cdp("Emulation.setEmulatedMedia", { features: [] });
}
