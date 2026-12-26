/**
 * Browser checks for the composed example pages: sign-in-page,
 * support-dashboard, team-members and billing-page.
 * Called by scripts/test-browser.mjs with its browser helpers.
 */
export async function testExamplePages({ cdp, ev, key, click, center, until, sleep, open, typeText, text, hidden, check, consoleErrors, OVERFLOWING }) {
  const focusId = () => ev("document.activeElement.id");
  const press = async (sel) => { await ev(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: 'center' })`); await click(...(await center(sel))); };
  const fill = async (id, value) => { await ev(`(() => { const i = document.getElementById(${JSON.stringify(id)}); i.focus(); i.select?.(); })()`); await typeText(value); };
  const choose = (sel, value) => ev(`(() => { const s = document.querySelector(${JSON.stringify(sel)}); s.focus(); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  const page = async (id, root, width = 1280, theme = "light") => { await open(`pattern=${id}`, width, 900, theme); await until(`document.getElementById('${root}')?.dataset.ready === 'true'`); };
  const view = (name) => until(`!document.querySelector("[data-view='${name}']").hidden`);

  console.log("\n[sign-in page]");
  await page("sign-in-page", "si");
  await press("#si-form [type=submit]");
  check("An empty sign-in names both problems and focuses the first",
    (await focusId()) === "si-email" && (await ev("[...document.querySelectorAll('#si-form .kx-field-error')].map((e) => e.textContent).join('|')")) === "Enter your work email.|Enter your password.");
  await fill("si-email", "lan@northwind.com"); await fill("si-password", "nope"); await key("Enter");
  await until("!!document.querySelector('#si-refused .kx-alert')");
  const refused = await text("#si-refused");
  check("A refused sign-in is one alert that does not say which part was wrong; the email stays, the password clears and has focus",
    /Email or password is wrong/.test(refused) && (await ev("document.getElementById('si-email').value")) === "lan@northwind.com" && (await ev("document.getElementById('si-password').value")) === "" && (await focusId()) === "si-password", refused);
  await fill("si-password", "kinetic-demo"); await key("Enter"); await view("done"); await sleep(50);
  check("The right password signs in, names the account and moves focus to the new heading", (await text("#si-who")) === "lan@northwind.com" && (await focusId()) === "si-h4");
  await press("[data-view=done] [data-go]"); await view("sign-in");
  await press("[data-go=reset]"); await view("email"); await sleep(50);
  const carried = await ev("document.getElementById('si-email-2').value");
  await press("#si-email-form [type=submit]"); await view("sent"); await sleep(50);
  const sent = await text("[data-view=sent] .si-intro p");
  check("Forgot password carries the email over, and the answer does not reveal whether the account exists",
    carried === "lan@northwind.com" && /^If lan@northwind\.com has an account/.test(sent) && (await focusId()) === "si-h3", sent);
  await press("#si-resend"); await until("document.getElementById('si-resent').textContent !== ''");
  check("Send again confirms in a status line", /Sent again/.test(await text("#si-resent")));

  console.log("\n[support dashboard]");
  await page("support-dashboard", "sd");
  const counts = () => ev("[...document.querySelectorAll('[data-queue] span')].map((s) => s.textContent).join(',')");
  const load = () => ev("[...document.querySelectorAll('#sd-team [role=meter]')].map((m) => m.getAttribute('aria-valuetext')).join('|')");
  const before = { counts: await counts(), load: await load() };
  check("Undo is not offered before there is something to undo", await hidden("#sd-undo"));
  await press("[data-queue=unassigned]"); await until("/^Unassigned/.test(document.getElementById('sd-queue-title').textContent)"); await sleep(50);
  check("Choosing a queue marks it current, shows only its tickets and focuses its heading",
    (await ev("document.querySelector('[data-queue=unassigned]').getAttribute('aria-current')")) === "page" && (await ev("document.querySelectorAll('.sd-ticket').length")) === 2 && (await focusId()) === "sd-queue-title");
  await choose("[data-assign='4821']", "Sam Ortiz"); await until("document.querySelectorAll('.sd-ticket').length === 1");
  const after = { counts: await counts(), load: await load() };
  check("Assigning a ticket takes it out of Unassigned and moves the queue counts and that person's load together",
    before.counts === "6,2,2,2" && after.counts === "6,1,2,2" && before.load === "2 of 4|1 of 4|1 of 4" && after.load === "2 of 4|1 of 4|2 of 4", JSON.stringify({ before, after }));
  await press("[data-solve='4809']"); await until("!document.getElementById('sd-empty').hidden"); await sleep(50);
  check("Solving the last one shows this queue's own empty state, keeps focus on the page and offers Undo",
    /Every ticket has an owner/.test(await text("#sd-empty")) && (await focusId()) === "sd-queue-title" && !(await hidden("#sd-undo")));
  await press("#sd-undo");
  check("Undo puts the ticket back and focuses it", (await counts()) === "6,1,2,2" && (await ev("document.activeElement.dataset.solve")) === "4809");
  await choose("#sd-range", "today"); await until("/18/.test(document.getElementById('sd-stats').textContent)");
  check("The period changes the headline numbers and the channel split, and says so",
    (await ev("document.querySelector('#sd-channels [role=meter]').getAttribute('aria-valuetext')")) === "9 of 18" && /^Today: 18 new tickets/.test(await text("#sd-range-said")));

  console.log("\n[team members page]");
  await page("team-members", "tm");
  await choose("[data-role='lan@northwind.com']", "Member");
  check("The only owner can't be demoted, and the page says what to do instead",
    (await ev("document.querySelector(\"[data-role='lan@northwind.com']\").value")) === "Owner" && /Make someone else an owner first/.test(await text("#tm-said")));
  await fill("tm-q", "zzz");
  const none = !(await hidden("#tm-none"));
  await press("#tm-reset");
  check("A search with no match offers a way back that restores everyone", none && (await ev("document.querySelectorAll('#tm-members .tm-row').length")) === 5 && (await focusId()) === "tm-q");
  await press("[data-remove='sam@northwind.com']"); await key("Escape"); await sleep(100);
  const kept = await ev("document.activeElement.dataset.remove");
  await press("[data-remove='sam@northwind.com']"); await press("#tm-remove [value=confirm]"); await until("document.querySelectorAll('#tm-members .tm-row').length === 4"); await sleep(50);
  check("Remove asks first: Escape keeps the person and the focus, confirm removes them and frees the seat",
    kept === "sam@northwind.com" && (await text("#tm-said")) === "Removed Sam Ortiz. 4 seats left." && (await ev("document.activeElement !== document.body")), await text("#tm-said"));
  await press("#tm-invite-open");
  const invite = async (v) => { await fill("tm-emails", v); await key("Enter"); await sleep(60); return text("#tm-emails-field .kx-field-error"); };
  const errs = [await invite("not-an-email"), await invite("ana@northwind.com"), await invite("a@x.com, b@x.com, c@x.com, d@x.com, e@x.com")];
  check("Invites are checked for address, duplicates and seats before anything is sent",
    /Check the addresses/.test(errs[0]) && /already here or invited/.test(errs[1]) && errs[2] === "That is 5 people and you have 4 seats left.", JSON.stringify(errs));
  await invite("new@x.com"); await sleep(150);
  check("A good invite closes the dialog, opens Pending invites with it on top and confirms",
    !(await ev("document.getElementById('tm-invite').open")) && !(await hidden("#tm-p2")) && /new@x\.com/.test(await text("#tm-invites .tm-row")) && (await text("#tm-said")) === "Invited new@x.com. 3 seats left.", await text("#tm-said"));

  console.log("\n[plan and billing page]");
  await page("billing-page", "bl");
  const seats = (n) => ev(`(() => { const s = document.getElementById('bl-seats'); s.value = ${n}; s.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  const sum = () => text("#bl-sum > :last-child dd");
  const canReview = () => ev("!document.getElementById('bl-review').disabled");
  const start = { sum: await sum(), can: await canReview() };
  await seats(4); const low = { can: await canReview(), why: await text("#bl-sum-note") };
  await seats(10); await press("#bl-plans .kx-radio:has([value=business])");
  const month = await sum();
  await press(".kx-radio:has([value=year])");
  const year = await sum();
  check("The summary follows plan, seats and payment, and yearly costs ten months", start.sum === "$96 a month" && !start.can && month === "$200 a month" && year === "$2,000 a year" && (await canReview()), JSON.stringify({ start, month, year }));
  check("Fewer seats than people in the workspace can't be bought, and the reason is shown", !low.can && /^6 people use this workspace/.test(low.why), JSON.stringify(low));
  await press("#bl-plans .kx-radio:has([value=starter])");
  check("A plan too small for the current projects is refused with the reason", !(await canReview()) && (await seats(3), await seats(6), /Starter/.test(await text("#bl-sum-note"))));
  await press("#bl-plans .kx-radio:has([value=business])"); await seats(10);
  await press("#bl-review"); await press("#bl-confirm [value=cancel]"); await sleep(80);
  const cancelled = { now: await text("#bl-now"), focus: await focusId() };
  await press("#bl-review"); await press("#bl-confirm [value=confirm]"); await sleep(80);
  check("Cancel changes nothing; confirm updates the plan, its limits and the confirmation",
    /^Team, 8 seats/.test(cancelled.now) && cancelled.focus === "bl-review" && /^Business, 10 seats, \$2,000 a year/.test(await text("#bl-now")) && /41 of 500/.test(await text("#bl-usage")) && /Plan changed/.test(await text("#bl-saved")) && (await focusId()) === "bl-sum-title", JSON.stringify(cancelled));

  await open("pattern=billing-page", 390, 900); await sleep(150);
  check("On a phone the summary comes right after the plan choice, before usage and invoices",
    await ev("(() => { const y = (id) => document.getElementById(id).getBoundingClientRect().top; return y('bl-plan-title') < y('bl-sum-title') && y('bl-sum-title') < y('bl-use-title'); })()"));

  await ev("document.getElementById('bl-confirm').showModal()"); await sleep(250);
  const gap = await ev("(() => { const r = document.getElementById('bl-confirm').getBoundingClientRect(); return [r.left, innerWidth - r.right]; })()");
  check("The confirmation keeps a margin from both edges of a phone", gap.every((g) => g >= 16), JSON.stringify(gap));

  console.log("\n[example pages: layout]");
  const PAGES = { "sign-in-page": "si", "support-dashboard": "sd", "team-members": "tm", "billing-page": "bl" };
  // Every visible button, field and select outside a text box is one height.
  const HEIGHTS = (root) => `[...new Set([...document.querySelectorAll('#${root} :is(.kx-btn:not(.kx-input-group-action), .kx-select, .kx-input-group, .kx-field > .kx-input)')].filter((e) => e.offsetParent).map((e) => Math.round(e.getBoundingClientRect().height)))]`;
  const NAMELESS = (root) => `[...document.querySelectorAll('#${root} :is(button, input, select)')].filter((e) => !(e.textContent.trim() || e.getAttribute('aria-label') || e.labels?.length)).length`;
  for (const [id, root] of Object.entries(PAGES)) {
    const bad = [];
    for (const [w, theme, touch] of [[1280, "light", false], [1280, "dark", false], [768, "light", false], [390, "light", true], [390, "dark", true], [320, "light", true]]) {
      const errors = consoleErrors.length;
      await cdp("Emulation.setTouchEmulationEnabled", { enabled: touch, maxTouchPoints: touch ? 5 : 1 });
      await page(id, root, w, theme);
      const m = { over: await ev(OVERFLOWING), wide: await ev("document.documentElement.scrollWidth - innerWidth"), heights: await ev(HEIGHTS(root)), nameless: await ev(NAMELESS(root)), errors: consoleErrors.slice(errors) };
      const want = touch ? [44, 46] : [32]; // Input Group is 44px inside its border on touch
      if (m.over.length || m.wide > 0 || m.nameless || m.errors.length || !m.heights.every((h) => want.includes(h))) bad.push(`${w} ${theme}: ${JSON.stringify(m)}`);
    }
    check(`${id}: at 1280, 768, 390 and 320 nothing overflows, controls share one size (32px, 44px on touch) and all have names`, bad.length === 0, bad.join("; "));
  }
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: false, maxTouchPoints: 1 });
}
