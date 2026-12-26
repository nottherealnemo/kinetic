/**
 * Browser checks for problems found while merging the demo branches: hidden
 * buttons that still showed, dialogs flush with a phone's edges, popovers that
 * opened off a phone's screen, error text too dim on the dark theme, tooltips
 * cut off by a phone's edge, and alert titles too close to their background.
 * Run by scripts/test-browser.mjs, which passes in its browser session and helpers.
 */
export async function testRegressions({ cdp, ev, key, open, check }) {
  console.log("\n[regressions]");
  await open("component=button&story=intents");
  const btn = JSON.parse(await ev(`(() => { const b = document.querySelector('#stage .kx-btn'), show = () => getComputedStyle(b).display; const out = { before: show() };
    b.hidden = true; out.hidden = show(); b.focus(); out.focusable = document.activeElement === b; b.hidden = false; out.after = show(); return JSON.stringify(out); })()`));
  check("A button with the hidden attribute is gone and can't take focus, then comes back as it was",
    btn.hidden === "none" && !btn.focusable && btn.before !== "none" && btn.after === btn.before, JSON.stringify(btn));

  const flush = [];
  for (const w of [390, 320]) for (const size of ["sm", "", "lg"]) {
    await open("component=dialog&story=confirm", w, 700);
    const m = JSON.parse(await ev(`(() => { const d = document.querySelector('dialog.kx-dialog'); d.dataset.size = '${size}'; d.style.animation = 'none'; d.showModal(); const r = d.getBoundingClientRect(); return JSON.stringify([r.left, document.documentElement.clientWidth - r.right]); })()`));
    if (m.some((side) => side < 16)) flush.push(`${size || "default"} at ${w}: ${m}`);
  }
  check("Every dialog size keeps a 16px side margin at 390 and 320", flush.length === 0, flush.join("; "));

  // clientWidth, not innerWidth: innerWidth grows with whatever overflows, so it would hide this bug.
  const off = [];
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  for (const w of [390, 320]) for (const place of ["flex-start", "center", "flex-end"]) for (const align of ["start", "end"]) {
    await open("component=popover&story=form", w, 700);
    const p = JSON.parse(await ev(`(() => { const wrap = document.querySelector('.kx-popover-wrap'), row = document.createElement('div'); row.style.cssText = 'display: flex; justify-content: ${place}';
      document.getElementById('stage').replaceChildren(row); row.append(wrap); wrap.dataset.align = '${align}'; wrap.querySelector('.kx-popover-trigger').click();
      const r = wrap.querySelector('.kx-popover').getBoundingClientRect(), page = document.documentElement; return JSON.stringify({ left: r.left, right: page.clientWidth - r.right, widened: Math.max(innerWidth, page.scrollWidth) - page.clientWidth }); })()`));
    if (p.left < 7.5 || p.right < 7.5 || p.widened > 0) off.push(`${place}/${align} at ${w}: ${JSON.stringify(p)}`);
  }
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });
  check("A popover opens inside a 390 and 320 phone screen wherever its button is, without widening the page", off.length === 0, off.join("; "));

  const dim = [];
  for (const theme of ["light", "dark"]) {
    await open("component=field&story=validation", 1024, 900, theme);
    const low = JSON.parse(await ev(`(() => {
      const lum = (c) => { const [r, g, b] = c.match(/[\\d.]+/g).slice(0, 3).map((v) => v / 255).map((v) => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      const el = document.createElement('p'); document.getElementById('stage').append(el);
      const out = {};
      for (const cls of ['kx-field-error', 'kx-field-required']) for (const bg of ['default', 'subtle', 'muted']) {
        el.className = cls; el.style.background = 'var(--kx-color-bg-' + bg + ')';
        out[cls + ' on ' + bg] = +ratio(getComputedStyle(el).color, getComputedStyle(el).backgroundColor).toFixed(2);
      }
      return JSON.stringify(out); })()`));
    for (const [where, r] of Object.entries(low)) if (!(r >= 4.5)) dim.push(`${where} (${theme}) ${r}`);
  }
  check("Field error text and the required mark are >= 4.5:1 on every page background in light and dark", dim.length === 0, dim.join("; "));

  // Three ways a tooltip meets a phone's edge, each with the longest text it can hold.
  const cut = [];
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  for (const w of [390, 320]) for (const place of ["flex-start", "center", "flex-end"]) for (const side of ["top", "bottom"]) {
    await open("component=tooltip&story=basic", w, 700);
    await ev(`(() => { const wrap = document.querySelector('.kx-tooltip-wrap'), row = document.createElement('div'); row.style.cssText = 'display: flex; padding-block: 120px; justify-content: ${place}';
      document.getElementById('stage').replaceChildren(row); row.append(wrap); wrap.dataset.placement = '${side}';
      wrap.querySelector('.kx-tooltip').textContent = 'Move to archive. You can restore it for 30 days.'; })()`);
    await key("Tab"); // a real key press: the tooltip only opens for keyboard focus
    const t = JSON.parse(await ev(`(() => { const tip = document.querySelector('.kx-tooltip'), btn = document.querySelector('.kx-tooltip-wrap > .kx-btn');
      const r = tip.getBoundingClientRect(), b = btn.getBoundingClientRect(), page = document.documentElement;
      return JSON.stringify({ shown: !tip.hidden, left: r.left, right: page.clientWidth - r.right, offCentre: Math.abs((r.left + r.right) / 2 - (b.left + b.right) / 2), widened: Math.max(innerWidth, page.scrollWidth) - page.clientWidth }); })()`));
    if (!t.shown || t.left < 7.5 || t.right < 7.5 || t.widened > 0 || (place === "center" && t.offCentre > 1)) cut.push(`${place}/${side} at ${w}: ${JSON.stringify(t)}`);
  }
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });
  check("A tooltip shows whole on a 390 and 320 phone screen wherever its button is, centred when there is room, without widening the page", cut.length === 0, cut.join("; "));

  // Read back as pixels, because the colours are color-mix() results.
  const faint = [], ratios = [];
  for (const theme of ["light", "dark"]) for (const [story, tones] of [["component=alert&story=tones", ["info", "success", "warning", "danger", "none"]], ["component=error-summary&story=form", ["danger"]]]) {
    await open(story, 1024, 900, theme);
    const found = JSON.parse(await ev(`(() => {
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const lum = (c) => { ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255).map((v) => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      const form = document.querySelector('form:has([data-kx-error-summary])'); if (form) form.requestSubmit(); else { const plain = document.querySelector('.kx-alert').cloneNode(true); plain.removeAttribute('data-tone'); document.getElementById('stage').append(plain); }
      return new Promise((done) => setTimeout(() => done(JSON.stringify([...document.querySelectorAll('.kx-alert:not([hidden])')].map((a) => {
        const bg = getComputedStyle(a).backgroundColor, on = (sel) => [...a.querySelectorAll(sel)].map((e) => ratio(getComputedStyle(e).color, bg));
        return { tone: a.dataset.tone ?? 'none', title: Math.min(...on('.kx-alert-title')), text: Math.min(...on('.kx-alert-body, .kx-error-summary-link')) };
      }))), 400)); })()`));
    const what = story.includes("error-summary") ? "error summary" : "alert";
    for (const tone of tones) if (!found.some((f) => f.tone === tone)) faint.push(`${what} ${tone} (${theme}) not shown`);
    for (const f of found) {
      ratios.push(`${what} ${f.tone} ${theme} ${f.title.toFixed(2)}`);
      if (!(f.title >= 4.5 && f.text >= 4.5)) faint.push(`${what} ${f.tone} (${theme}) title ${f.title.toFixed(2)}, text ${f.text.toFixed(2)}`);
    }
  }
  console.log(`  alert title contrast: ${ratios.join(", ")}`);
  check("Alert and Error Summary titles and text are >= 4.5:1 on their own box, every tone, light and dark", faint.length === 0, faint.join("; "));

  // The *.text tokens are shared, so they must work on any page background, not only inside an alert.
  const weak = [];
  for (const theme of ["light", "dark"]) {
    await open("component=alert&story=tones", 1024, 900, theme);
    weak.push(...JSON.parse(await ev(`(() => {
      const lum = (c) => { const [r, g, b] = c.match(/[\\d.]+/g).slice(0, 3).map((v) => v / 255).map((v) => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const el = document.createElement('p'); document.getElementById('stage').append(el); const out = [];
      for (const tone of ['danger', 'warning', 'info']) for (const bg of ['default', 'subtle', 'muted']) {
        const token = '--kx-color-status-' + tone + '-text'; el.style.cssText = 'color: var(' + token + '); background: var(--kx-color-bg-' + bg + ')';
        const [x, y] = [getComputedStyle(el).color, getComputedStyle(el).backgroundColor].map(lum), r = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
        if (!getComputedStyle(el).getPropertyValue(token) || !(r >= 4.5)) out.push(tone + ' on ' + bg + ' (${theme}) ' + r.toFixed(2));
      }
      return JSON.stringify(out); })()`)));
  }
  check("The danger, warning and info text tokens are >= 4.5:1 on every page background in light and dark", weak.length === 0, weak.join("; "));
}
