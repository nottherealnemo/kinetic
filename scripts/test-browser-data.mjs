/**
 * Browser checks for the data-display pieces. Called by test-browser.mjs with
 * its helpers, so there is one browser, one profile and one pass / fail count.
 */
export async function testDataDisplay({ open, ev, key, click, center, until, check, cdp, typeText, touchTap, focusId, text, attr, OVERFLOWING, consoleErrors }) {
  const day = () => ev("document.activeElement?.dataset?.date ?? ''");
  const cal = () => ev(`(() => { const c = document.querySelector('.kx-calendar'); return {
    value: c.dataset.value, title: c.querySelector('.kx-calendar-title').textContent,
    heading: c.querySelector('.kx-calendar-agenda-title').textContent,
    events: [...c.querySelectorAll('.kx-calendar-agenda .kx-calendar-event-title')].map((e) => e.textContent),
    selected: [...c.querySelectorAll('td[aria-selected=true] button')].map((b) => b.dataset.date).join(),
    stops: c.querySelectorAll('tbody button[tabindex="0"]').length }; })()`);

  console.log("\n[event-calendar]");
  await open("component=event-calendar&story=month");
  let s = await cal();
  check("The list becomes a month; the chosen day's events are all-day first, then by time",
    s.title === "January 2027" && s.heading === "Tuesday, 12 January 2027" && s.events.join() === "Copy due,Design review,Client call", JSON.stringify(s));
  check("The source list is hidden, so events are not read twice", await ev("document.querySelector('.kx-calendar-source').hidden"));
  check("A day is named with its full date and every event, including those the grid cuts to '+1 more'",
    (await attr("[data-date='2027-01-12']", "aria-label")) === "Tuesday, 12 January 2027, 3 events: Copy due, Design review, Client call" &&
    (await text("[data-date='2027-01-12'] .kx-calendar-more")) === "+1 more", await attr("[data-date='2027-01-12']", "aria-label"));
  check("A multi-day event is on each of its days and not the day after",
    await ev("['18','19','20'].every((d) => /Beta week/.test(document.querySelector(`[data-date='2027-01-${d}']`).ariaLabel)) && !/Beta week/.test(document.querySelector(`[data-date='2027-01-21']`).ariaLabel)"));
  check("Today is marked with aria-current", (await attr("[aria-current=date]", "data-date")) === "2027-01-14");
  await ev("window.__cal = []; document.addEventListener('kx-calendar-change', (e) => window.__cal.push(e.detail))");
  await ev("document.querySelector('[data-date=\"2027-01-12\"]').focus()");
  await key("ArrowRight"); await key("ArrowDown"); await key("End");
  s = await cal();
  check("Arrow keys and End move the chosen day; focus, selection and events stay together with one Tab stop",
    (await day()) === "2027-01-24" && s.selected === "2027-01-24" && s.stops === 1 && s.events.length === 0 && s.heading === "Sunday, 24 January 2027", JSON.stringify(s));
  await key("ArrowDown"); await key("PageUp");
  s = await cal();
  check("Page Up from 31 January goes to 31 December", (await day()) === "2026-12-31" && s.title === "December 2026", JSON.stringify(s));
  await key("PageDown"); await key("PageDown");
  check("Page Down from 31 January stops at 28 February, not March", (await day()) === "2027-02-28", await day());
  check("Each change is reported once with its value, month and event count",
    await ev("JSON.stringify(window.__cal[0]) === '{\"value\":\"2027-01-13\",\"month\":\"2027-01\",\"count\":0}' && window.__cal.length === 7"), await ev("JSON.stringify(window.__cal)"));
  await click(...(await center("[data-go=today]")));
  await click(...(await center("[data-go='1']")));
  s = await cal();
  check("Next month chooses that month's first day with an event, and focus stays on the button",
    s.value === "2027-02-09" && s.events.join() === "Retrospective" && (await ev("document.activeElement.dataset.go")) === "1", JSON.stringify(s));
  await click(...(await center("[data-go='1']")));
  s = await cal();
  check("A month with no events chooses the 1st and says so", s.value === "2027-03-01" && (await text(".kx-calendar-agenda-empty")) === "No events on this day.", JSON.stringify(s));
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await click(...(await center("[data-go='-1']")));
  check("Reduced motion: the new month appears without moving", (await ev("getComputedStyle(document.querySelector('.kx-calendar tbody')).animationName")) === "none");
  await cdp("Emulation.setEmulatedMedia", { features: [] });

  await open("component=event-calendar&story=filter");
  await until("document.querySelectorAll('.kx-calendar-event').length === 3");
  const all = (await cal()).events.join();
  await click(...(await center("[data-value=marketing]")));
  s = await cal();
  const filtered = await text("#cal-status");
  await click(...(await center("[data-chip-clear]")));
  check("Filter chips change the events and keep the chosen day; Clear brings them back",
    all === "Press list due,Homepage critique,Release 2.4" && s.events.join() === "Press list due" && s.value === "2027-01-13" &&
    filtered === "Showing marketing, 2 events" && (await cal()).events.join() === all, JSON.stringify({ all, s, filtered }));

  console.log("\n[list]");
  await open("component=list&story=detail");
  await until("!!document.getElementById('ls-title')");
  const row = await ev("(() => { const r = document.querySelectorAll('#ls-files li')[1].getBoundingClientRect(); return [r.right - 6, r.bottom - 6]; })()");
  await click(...row);
  check("A click anywhere on the row opens it, marks it current and moves focus to the detail",
    (await text("#ls-title")) === "Homepage hero" && (await focusId()) === "ls-title" &&
    (await ev("[...document.querySelectorAll('#ls-files [aria-current]')].map((a) => a.textContent).join()")) === "Homepage hero");
  await open("component=list&story=filter");
  const names = () => ev("[...document.querySelectorAll('#lf-list li:not([hidden]) .kx-list-title')].map((e) => e.textContent).join()");
  await until("document.readyState === 'complete'");
  await ev("(() => { const s = document.getElementById('lf-sort'); s.value = 'size'; s.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById('lf-q').focus(); })()");
  const bySize = await names();
  await typeText("image");
  const images = [await names(), await text("#lf-status")];
  await typeText("zz");
  const none = await ev("document.getElementById('lf-list').hidden && !document.getElementById('lf-empty').hidden");
  await click(...(await center("#lf-clear")));
  check("Sort and search work together; no match offers Clear, which restores the rows and returns to the field",
    bySize.startsWith("Teaser film,Homepage hero") && images.join() === "Homepage hero,Brand logos,2 files" && none && (await names()) === bySize && (await focusId()) === "lf-q", JSON.stringify({ bySize, images, none }));

  console.log("\n[timeline]");
  await open("component=timeline&story=activity");
  await click(...(await center("#tl-earlier")));
  check("Show earlier activity adds the next day, moves focus to its heading and leaves no dead button",
    (await focusId()) === "tl-d2" && (await ev("document.querySelectorAll('#tl-feed .kx-timeline-item').length")) === 5 && (await ev("!document.getElementById('tl-earlier')")));

  console.log("\n[description-list]");
  const beside = () => ev("(() => { const t = document.querySelector('.kx-dl-term').getBoundingClientRect(), v = document.querySelector('.kx-dl-value').getBoundingClientRect(); return v.left >= t.right; })()");
  await open("component=description-list&story=rows"); const wide = await beside();
  await open("component=description-list&story=rows", 390); const narrow = await beside();
  await open("component=description-list&story=totals", 320); const totals = await beside();
  check("Terms sit beside values when wide and above them at 390; amounts stay beside their label even at 320", wide && !narrow && totals, JSON.stringify({ wide, narrow, totals }));

  console.log("\n[project-record pattern]");
  for (const [w, theme] of [[1024, "light"], [768, "light"], [390, "light"], [320, "dark"]]) {
    await open("pattern=project-record", w, 1000, theme);
    await until("document.querySelector('.kx-calendar')?.dataset.kxWired === 'true'");
    const bad = [], look = async () => bad.push(...(await ev(OVERFLOWING)));
    await look();
    await click(...(await center("#pr-q1")));
    const answer = await ev("!document.getElementById('pr-a1').hidden");
    await click(...(await center("#pr-t-activity"))); await look();
    await click(...(await center("#pr-form button")));
    const error = await text("#pr-note-field .kx-field-error");
    const errorFocus = await focusId();
    await typeText("Call <b>Aiko</b>"); await key("Enter");
    const first = await ev("(() => { const i = document.querySelector('#pr-feed li'); return { n: document.querySelectorAll('#pr-feed li').length, body: i.querySelector('.kx-timeline-body').textContent, tags: i.querySelectorAll('b').length, invalid: document.getElementById('pr-note').getAttribute('aria-invalid') }; })()");
    await click(...(await center("#pr-t-schedule"))); await look();
    await click(...(await center("[data-date='2027-01-19']")));
    const agenda = (await cal()).events.join();
    await click(...(await center("#pr-t-team"))); await look();
    const team = await ev("document.querySelectorAll('#pr-team .kx-list-item').length");
    check(`${w} ${theme}: every tab works, an empty note is explained, a note is added as text, and nothing passes the edge`,
      answer && error === "Write a note first." && errorFocus === "pr-note" && first.n === 4 && first.body === "Call <b>Aiko</b>" && first.tags === 0 && first.invalid !== "true" &&
      agenda === "Beta week" && team === 4 && bad.length === 0, JSON.stringify({ answer, error, errorFocus, first, agenda, team, bad }));
  }

  console.log("\n[data display: touch, contrast, layout]");
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await open("component=event-calendar&story=mobile", 320, 900);
  await touchTap(...(await center("[data-date='2027-01-28']")));
  const touch = await ev("[...document.querySelectorAll('.kx-calendar-header button')].map((b) => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); })");
  const cellW = await ev("document.querySelector('.kx-calendar-day').getBoundingClientRect().height");
  check("At 320 by touch: a tap chooses a day, header buttons are 44px and days are at least 44px tall",
    (await cal()).events.join() === "Launch" && touch.every((n) => n >= 44) && cellW >= 44, JSON.stringify({ touch, cellW }));
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });

  // Text on whatever is actually painted behind it, in both themes.
  const LOW = `(() => {
    const rgb = (c) => { const m = c.match(/[\\d.]+/g).map(Number); return c.startsWith('color(') ? [m[0]*255, m[1]*255, m[2]*255, m[3] ?? 1] : [m[0], m[1], m[2], m[3] ?? 1]; };
    const lum = (c) => { const [r,g,b] = c.slice(0,3).map((v) => (v /= 255) <= 0.03928 ? v/12.92 : ((v+0.055)/1.055)**2.4); return 0.2126*r + 0.7152*g + 0.0722*b; };
    const bad = [];
    for (const el of document.querySelectorAll('#stage *')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || !el.getClientRects().length || el.closest('.kx-badge, .kx-visually-hidden, script, style, option')) continue;
      let p = el; while (p && rgb(getComputedStyle(p).backgroundColor)[3] < 1) p = p.parentElement;
      const a = lum(rgb(getComputedStyle(el).color)), b = lum(rgb(getComputedStyle(p ?? document.body).backgroundColor));
      const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (r < 4.5) bad.push(el.className + ' "' + el.textContent.trim().slice(0, 20) + '" ' + r.toFixed(2));
    } return bad.slice(0, 5); })()`;
  const { DATA_COMPONENT_STORIES } = await import("../gallery/stories-data.js");
  const layout = [], contrast = [];
  for (const theme of ["light", "dark"]) for (const [c, stories] of Object.entries(DATA_COMPONENT_STORIES)) for (const { id } of stories) {
    const before = consoleErrors.length;
    // One load per story, then the frame is resized: layout here is CSS only.
    await open(`component=${c}&story=${id}`, 1024, 900, theme);
    if ((await ev("document.documentElement.dataset.preview")) !== "ready") layout.push(`${theme} ${c}/${id}: not ready`);
    for (const w of [1024, 768, 390, 320]) {
      await cdp("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 768 });
      await until(`innerWidth === ${w}`);
      const bad = await ev(OVERFLOWING);
      if (bad.length) layout.push(`${theme} ${c}/${id}@${w}: ${bad.join()}`);
      if (w === 1024 || w === 390) for (const b of await ev(LOW)) contrast.push(`${theme} ${c}/${id}@${w}: ${b}`);
    }
    if (consoleErrors.length > before) layout.push(`${theme} ${c}/${id}: ${consoleErrors.slice(before).join(" | ")}`);
  }
  check("Every new story renders without errors or anything past the edge at 1024 / 768 / 390 / 320 in light and dark", layout.length === 0, layout.join("; "));
  check("All text in the new stories is at least 4.5:1 on its background in light and dark", contrast.length === 0, contrast.join("; "));
}
