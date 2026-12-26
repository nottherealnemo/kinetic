/**
 * Browser checks for moving between gallery pages. Clicking a page used to swap
 * it at once for empty preview boxes that said "Loading…", then showed a cropped
 * preview, then jumped to full height: a flash on every click.
 * Run by scripts/test-browser.mjs, which passes in its browser session and helpers.
 */

// Looks at every painted frame until the new page has settled. `bad` counts the
// frames where a preview could be seen before it was drawn at its full height.
const WATCH = `window.__watch = (go, expected) => new Promise((done) => {
  const seen = { bad: 0, frames: 0, motion: [] };
  const alpha = (el) => { let a = 1; for (; el; el = el.parentElement) { const s = getComputedStyle(el); a *= s.visibility === 'hidden' ? 0 : Number(s.opacity); } return a; };
  const start = performance.now();
  const onMotion = (e) => { if (/^page-/.test(e.animationName) && !seen.motion.includes(e.animationName)) seen.motion.push(e.animationName); };
  document.addEventListener('animationstart', onMotion);
  const look = () => {
    seen.frames++;
    const page = document.getElementById('page');
    for (const f of page.querySelectorAll('.preview-frame')) {
      const r = f.getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < 0 || alpha(f) < 0.02) continue;
      const doc = f.contentDocument, stage = doc?.getElementById('stage');
      if (!doc?.documentElement?.dataset.preview || stage.getBoundingClientRect().height > f.clientHeight + 1) { seen.bad++; break; }
    }
    // Settled means every preview can be seen, whole.
    const settled = expected(page) && !page.hasAttribute('data-entering') && [...page.querySelectorAll('.preview-frame')].every((f) => {
      const doc = f.contentDocument;
      return doc?.documentElement?.dataset.preview && alpha(f) > 0.98 && doc.getElementById('stage').getBoundingClientRect().height <= f.clientHeight + 1;
    });
    const late = performance.now() - start > 5000;
    if (!settled && !late) return requestAnimationFrame(look);
    document.removeEventListener('animationstart', onMotion);
    done({ ...seen, late });
  };
  go();
  requestAnimationFrame(look);
})`;

export async function testPageChanges({ cdp, ev, key, check, until, sleep, origin }) {
  console.log("\n[page changes]");
  const link = (href) => `document.querySelector('#catalog-nav a[href="${href}"]')`;
  let run = 0;
  const start = async (hash, width = 1280, theme = "light", reduce = false) => {
    await cdp("Emulation.setEmulatedMedia", { features: reduce ? [{ name: "prefers-reduced-motion", value: "reduce" }] : [] });
    await cdp("Emulation.setDeviceMetricsOverride", { width, height: 800, deviceScaleFactor: 1, mobile: false });
    await cdp("Page.navigate", { url: `${origin}/gallery/index.html?theme=${theme}&run=page${++run}${hash}` });
    await until("document.readyState === 'complete' && [...document.querySelectorAll('#page .preview-frame')].every((f) => f.contentDocument?.documentElement?.dataset.preview) && !!document.querySelector('#page .page-title')", 10000);
    await ev(WATCH);
  };
  const go = (href) => ev(`(() => { const a = ${link(href)}, title = document.querySelector('#page .page-title'); return __watch(() => a.click(), (page) => page.querySelector('.page-title') && page.querySelector('.page-title') !== title); })()`);

  await start("#/");
  const patterns = await ev(`[...document.querySelectorAll('#catalog-nav a[href^="#/patterns/"]')].map((a) => a.getAttribute('href'))`);
  const some = ["#/components/card", "#/patterns/team-members", "#/patterns/billing-page", "#/guides/accessibility", "#/foundations/colors", "#/"];
  for (const [width, theme, pages] of [[1280, "light", [...some, ...patterns]], [1280, "dark", some], [768, "light", some], [768, "dark", some], [390, "light", some], [390, "dark", [...some, ...patterns]]]) {
    await start("#/components/button", width, theme);
    const wrong = [];
    for (const href of pages) {
      const r = await go(href);
      if (r.bad || r.late || r.motion.join() !== "page-out,page-in") wrong.push(`${href} ${JSON.stringify(r)}`);
    }
    check(`${width} ${theme}: ${pages.length} page changes fade out, then in, and never show a preview before it is drawn at full height`, wrong.length === 0, wrong.join("; "));
  }

  // Without its script a preview is what the reader sees while a slow one loads.
  await cdp("Network.enable");
  await cdp("Network.setBlockedURLs", { urls: ["*/gallery/preview.js"] });
  await cdp("Page.navigate", { url: `${origin}/gallery/preview.html?pattern=billing-page&theme=dark` });
  await until("document.readyState === 'complete'");
  const bg = await ev("getComputedStyle(document.body).backgroundColor");
  await cdp("Network.setBlockedURLs", { urls: [] });
  check("A dark preview is dark before its script runs, not white", bg === "rgb(24, 24, 23)", bg);

  await start("#/components/button", 1280, "light", true);
  const still = await go("#/patterns/team-members");
  check("Reduced motion: the page changes with no animation, and still no unfinished preview", still.motion.length === 0 && !still.bad && !still.late, JSON.stringify(still));

  await start("#/components/button");
  await ev(`(() => { window.scrollTo({ top: 600, behavior: 'instant' }); const a = ${link("#/patterns/team-members")}; a.scrollIntoView({ block: 'center', behavior: 'instant' }); a.focus(); window.__y = scrollY; window.__nav = document.getElementById('sidebar').scrollTop; })()`);
  await key("Enter");
  await until("location.hash === '#/patterns/team-members' && document.querySelector('#catalog-nav [aria-current]').getAttribute('href') === location.hash");
  const during = await ev(`({ focus: document.activeElement.getAttribute('href'), current: document.querySelector('#catalog-nav [aria-current]').getAttribute('href'), title: document.querySelector('#page .page-title').textContent, y: scrollY, stayed: scrollY === window.__y && scrollY > 0 })`);
  await until("/^Team members/.test(document.querySelector('#page .page-title').textContent)");
  const after = await ev("({ focus: document.activeElement.id, y: scrollY, nav: document.getElementById('sidebar').scrollTop === window.__nav && window.__nav > 0 })");
  check("By keyboard: the link is marked at once and keeps focus while the old page waits in place; then focus is on the new page, at its top, and the catalog has not scrolled",
    during.focus === "#/patterns/team-members" && during.current === "#/patterns/team-members" && during.title === "Button" && during.stayed && after.focus === "main" && after.y === 0 && after.nav, JSON.stringify({ during, after }));
  await ev("history.back()");
  check("Back returns to the previous page, marked in the catalog", await until("document.querySelector('#page .page-title').textContent === 'Button' && document.querySelector('#catalog-nav [aria-current]').getAttribute('href') === '#/components/button'"));

  await ev(`${link("#/patterns/team-members")}.click()`);
  await ev("document.getElementById('nav-search').focus()");
  await until("/^Team members/.test(document.querySelector('#page .page-title').textContent)");
  check("Someone who moves to the filter while a page is on its way keeps their place there", (await ev("document.activeElement.id")) === "nav-search");

  await ev(`${link("#/components/card")}.click()`); await sleep(120);
  await ev(`${link("#/patterns/billing-page")}.click()`); await sleep(20);
  await ev(`${link("#/components/select")}.click()`);
  await until("document.querySelector('#page .page-title').textContent === 'Select'"); await sleep(1200);
  const last = await ev("({ title: document.querySelector('#page .page-title').textContent, pages: document.querySelectorAll('#main > *').length })");
  check("Clicking three pages quickly ends on the last one, once", last.title === "Select" && last.pages === 1, JSON.stringify(last));

  // Things done on a page are not page changes.
  const NOTE = "window.__motion = []; window.__title = document.querySelector('#page .page-title'); document.addEventListener('animationstart', (e) => window.__motion.push(e.animationName));";
  const QUIET = "({ same: document.querySelector('#page .page-title') === window.__title, motion: window.__motion.join(), y: Math.round(scrollY) })";
  await start("#/components/button");
  await ev(NOTE);
  await ev("document.querySelector('#page .device-switch [data-device=\"390\"]').click()");
  await ev("[...document.querySelectorAll('#page .story-title a')].at(-1).click()"); await sleep(900);
  const inPage = await ev(QUIET);
  check("A preview width and a story link do not reload or replay the page; the story link scrolls to its story", inPage.same && inPage.motion === "" && inPage.y > 100, JSON.stringify(inPage));
  await start("#/guides/accessibility");
  await ev(NOTE);
  await ev("[...document.querySelectorAll('.doc-toc a')].at(-1).click()"); await sleep(900);
  const toc = await ev(QUIET);
  check("An On this page link scrolls to its heading without reloading or replaying the page", toc.same && toc.motion === "" && toc.y > 100, JSON.stringify(toc));
  await cdp("Emulation.setEmulatedMedia", { features: [] });
}
