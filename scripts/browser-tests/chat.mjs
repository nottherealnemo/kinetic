/**
 * The chat components, driven with real keys and pointer moves: Chat Message, Conversation, Prompt Composer,
 * Prompt Suggestions, Source Card, Action Confirmation, Access Notice and Chat Panel.
 * Called by scripts/test-browser.mjs with its helpers.
 */
export async function chatTests({ ev, key, click, center, until, open, check, sleep, cdp, ORIGIN }) {
  console.log("\n[chat]");
  const type = (text) => cdp("Input.insertText", { text });
  const press = async (sel) => click(...(await center(sel)));
  const STATUS = "document.querySelector('.kx-conversation-status').textContent";
  const LAST = "[...document.querySelectorAll('.kx-chat-message')].at(-1)";
  const wide = "(() => { const w = innerWidth; return document.documentElement.scrollWidth <= w && ![...document.querySelectorAll('#stage *')].some((n) => { const r = n.getBoundingClientRect(); return r.width && r.right > w + 1 && !n.closest('pre'); }); })()";

  // Text from a model is untrusted: it may repeat whatever someone wrote in a task.
  await open("component=chat-message&story=reply");
  const safe = await ev(`(async () => {
    const { createChatMessage, safeLink } = await import("${ORIGIN}/components/chat-message/chat-message.js");
    const { createSourceList } = await import("${ORIGIN}/components/source-card/source-card.js");
    const { createActionConfirmation } = await import("${ORIGIN}/components/action-confirmation/action-confirmation.js");
    const { createAccessNotice } = await import("${ORIGIN}/components/access-notice/access-notice.js");
    const { createPromptSuggestions } = await import("${ORIGIN}/components/prompt-suggestions/prompt-suggestions.js");
    const bad = "<img src=x onerror=window.bad=1><script>window.bad=1</scr" + "ipt>";
    const m = createChatMessage({ text: bad + "\\n\\n[go](javascript:window.bad=1) ![p](https://evil.example/p.png) [bank.example](https://evil.example/x) [task](#t1)\\n\\n- **" + bad + "**\\n\\n\`\`\`\\n" + bad + "\\n\`\`\`" });
    const user = createChatMessage({ from: "user", text: bad + " **not bold**" });
    const others = [createSourceList([{ title: bad, meta: bad, href: "javascript:window.bad=1" }]), createActionConfirmation({ title: bad, body: bad, changes: [{ label: bad, from: bad, to: bad }], confirmLabel: bad }).el, createAccessNotice({ title: bad, body: bad }), createPromptSuggestions([bad])];
    document.body.append(m.el, user.el, ...others); await new Promise((r) => setTimeout(r, 200));
    const all = [m.el, user.el, ...others], links = [...m.el.querySelectorAll("a")];
    const long = performance.now(); createChatMessage({ text: "**[a](*\`".repeat(6000) + "\\n" + "((".repeat(20000) + "\\n" + "* a".repeat(20000) }); 
    const result = { made: all.flatMap((e) => [...e.querySelectorAll("img, script, iframe")]).length, ran: !!window.bad, hrefs: links.map((a) => a.getAttribute("href")), told: links.find((a) => a.textContent.startsWith("bank"))?.textContent, rel: links.find((a) => a.target)?.rel, bold: user.el.querySelectorAll("strong").length, card: !!others[0].querySelector("a"), schemes: ["javascript:x", "data:text/html,x", "file:///c:/x", "vbscript:x"].every((u) => safeLink(u) === null), slow: Math.round(performance.now() - long) };
    all.forEach((e) => e.remove()); return result; })()`);
  check("Untrusted text never becomes markup, a script, a picture or an unsafe link, in a message and in every card", safe && safe.made === 0 && !safe.ran && !safe.hrefs.some((h) => /^javascript/i.test(h)) && safe.bold === 0 && !safe.card && safe.schemes, JSON.stringify(safe));
  check("A link to another site names the site, whatever its words say", safe?.told === "bank.example (evil.example)" && /noopener/.test(safe.rel), JSON.stringify(safe));
  check("Very long hostile text is still drawn quickly", safe?.slow < 1500, `${safe?.slow}ms`);

  const written = await ev(`(async () => {
    const { createChatMessage } = await import("${ORIGIN}/components/chat-message/chat-message.js"), frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
    const m = createChatMessage(), seen = []; document.body.append(m.el);
    m.append("First paragraph.\\n\\n"); await frame(); const first = m.el.querySelector("p:not(.kx-chat-message-thinking)");
    for (const t of ["Two **la", "te** tasks, see [the pl", "an](https://exam", "ple.com/a)."]) { m.append(t); await frame(); seen.push(m.el.querySelector(".kx-chat-message-content").lastElementChild.innerText); }
    const kept = first === m.el.querySelector(".kx-chat-message-content").firstElementChild, signal = m.signal;
    m.stop(); m.append("LATE"); const text = m.text; m.restart(); const again = m.state + m.text + signal.aborted + m.signal.aborted; m.el.remove();
    return { seen, kept, late: text.includes("LATE"), again }; })()`);
  check("While it is written, half a link or bold word never shows its marks, and finished paragraphs are not drawn again", written?.kept && !written.seen.some((s) => /[*[\]]|\(ht/.test(s)), JSON.stringify(written));
  check("Stop drops late words and aborts the signal; restart is empty, thinking and has a new signal", written && !written.late && written.again === "thinkingtruefalse", JSON.stringify(written));

  const PRESSED = "[...document.querySelectorAll('[data-action=up], [data-action=down]')].map((b) => b.getAttribute('aria-pressed')).join()";
  await ev("window.acts = []; document.addEventListener('kx-chat-message-action', (e) => window.acts.push(e.detail.action + ':' + (e.detail.action === 'copy' ? e.detail.value.length > 50 : e.detail.value)))");
  await ev("document.querySelector('[data-action=up]').focus()"); await key("Enter"); const one = await ev(PRESSED); await key("Tab"); await key(" "); const two = await ev(PRESSED); await key(" "); const none = await ev(PRESSED);
  check("Good and Poor reply are toggles, one at a time, and can be taken back", one === "true,false" && two === "false,true" && none === "false,false" && (await ev("window.acts.join('|')")) === "feedback:up|feedback:down|feedback:null", [one, two, none, await ev("window.acts.join('|')")].join(" / "));
  await ev("Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.copied = t; } } })"); await press("[data-action=copy]");
  const said = await ev("document.querySelector('.kx-chat-message-said').textContent"); await ev("navigator.clipboard.writeText = async () => { throw new Error('no'); }"); await press("[data-action=copy]");
  check("Copy takes the text and says so; when the browser refuses, it says that where people can see it", said === "Copied" && (await ev("window.copied.startsWith('### Checkout')")) && (await ev("(() => { const s = document.querySelector('.kx-chat-message-said'); return /Could not copy/.test(s.textContent) && s.getBoundingClientRect().width > 50; })()")), said);

  // Composer
  await open("component=prompt-composer&story=ready"); const OUT = "document.getElementById('pc1-out').textContent", A = "document.getElementById('pc1-a')";
  check("Send is disabled while the box is empty", await ev(`${A}.form.querySelector('button').disabled`));
  await press("#pc1-a"); await type("Xin chào"); await ev(`${A}.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }))`); const composing = await ev(OUT);
  await key("Enter", true); await type("hai"); const before = await ev(`${A}.value`); await key("Enter"); 
  check("Enter sends and empties the box; Shift+Enter is a new line; Enter in an input method does not send", composing === "Nothing sent yet." && /^Xin chào\n?hai$/.test(before) && /^Sent: Xin chào/.test(await ev(OUT)) && (await ev(`${A}.value === '' && document.activeElement === ${A}`)), JSON.stringify([composing, before, await ev(OUT)]));
  const low = await ev(`${A}.offsetHeight`); await type("a\nb\nc\nd\ne"); const high = await ev(`${A}.offsetHeight`); check("The box grows with the text", high > low + 40, `${low} -> ${high}`);
  await press("#pc1-b"); await type("next"); await key("Enter"); const held = await ev(`${OUT} + document.getElementById('pc1-b').value`); await ev("document.getElementById('pc1-b').form.querySelector('button').focus()"); const stopName = await ev("document.activeElement.getAttribute('aria-label')"); await key("Enter");
  check("While busy Enter keeps the draft, and the button is Stop, then Send", /next$/.test(held) && !/Sent: next/.test(held) && stopName === "Stop" && (await ev(OUT)) === "Stopped." && (await ev("document.activeElement.getAttribute('aria-label')")) === "Send", held);

  // Conversation, with the scripted responder
  await open("component=conversation&story=scripted", 1024, 800); await ev("document.querySelector('.kx-prompt-suggestion').focus()"); await key("Enter"); await sleep(250);
  check("A suggestion asks its question: it thinks, says so once, and the focus is in the text box", (await ev(`${LAST}.dataset.state`)) === "thinking" && /is thinking/.test(await ev(STATUS)) && (await ev("document.activeElement.id")) === "cv1-prompt");
  await until(`${LAST}.dataset.state === 'writing'`); await sleep(500); const during = await ev(STATUS);
  await until(`${LAST}.dataset.state === 'done'`, 9000); await sleep(200); const after = await ev(STATUS);
  check("The reply is announced once, when complete, with its sources", /is thinking/.test(during) && /Two tasks are late/.test(after) && /on time/.test(after) && /Sources: 2/.test(after) && (await ev("document.querySelector('.kx-conversation-log').getAttribute('aria-live')")) === "off", JSON.stringify({ during, after }));
  await press(".kx-chat-message-extras [data-prompt]"); await until(`${LAST}.dataset.state === 'done' && !!document.querySelector('.kx-action-confirmation')`, 9000); await sleep(200);
  check("The confirmation is announced and takes no focus", /Needs your answer: Move 2 tasks/.test(await ev(STATUS)) && (await ev("document.activeElement.id")) === "cv1-prompt");
  check("Only the newest reply can be written again", (await ev("[...document.querySelectorAll('[data-action=regenerate]')].filter((b) => b.offsetWidth).length")) === 1);
  await type("anything"); await key("Enter"); await until(`${LAST}.dataset.state === 'writing'`); await press(".kx-prompt-composer button[type=submit]"); const stopped = await ev(`${LAST}.innerText`); await sleep(400);
  check("Stop ends the reply where it is and says so; the button is Send again", /You stopped this reply/.test(stopped) && stopped === (await ev(`${LAST}.innerText`)) && (await ev("document.querySelector('.kx-prompt-composer button[type=submit]').getAttribute('aria-label')")) === "Send", stopped);
  const count = await ev("document.querySelectorAll('.kx-chat-message').length"); await ev(`${LAST}.querySelector('[data-action=regenerate]').focus()`); await key("Enter"); const focused = await ev(`document.activeElement === ${LAST}`); await until(`${LAST}.dataset.state === 'done'`, 9000);
  check("Write again replaces the same reply and keeps the focus on it", focused && (await ev("document.querySelectorAll('.kx-chat-message').length")) === count && /fixed answers/.test(await ev(`${LAST}.innerText`)));
  await ev("document.querySelector('#cv1-prompt').focus()"); await type("late"); await key("Enter"); await until(`${LAST}.dataset.state === 'writing'`); await ev("document.querySelector('.kx-conversation-log').scrollTop = 0"); await sleep(500);
  const stay = await ev("document.querySelector('.kx-conversation-log').scrollTop + '|' + !document.querySelector('.kx-conversation-jump').hidden"); await press(".kx-conversation-jump"); await sleep(400);
  check("Reading higher up is not interrupted; Latest returns to the end and follows again", stay === "0|true" && (await ev("(() => { const l = document.querySelector('.kx-conversation-log'); return l.scrollHeight - l.scrollTop - l.clientHeight < 32 && document.querySelector('.kx-conversation-jump').hidden; })()")), stay);
  const broken = await ev(`(async () => { const { connectConversation } = await import("${ORIGIN}/components/conversation/conversation.js"); const box = document.createElement("div"); box.innerHTML = '<div class="kx-conversation"><div class="kx-conversation-log" role="log"></div></div>' + document.querySelector(".kx-prompt-composer").outerHTML.replace(/ data-(kx-wired|busy)="[^"]*"/g, ""); document.body.append(box);
    const seen = [], quiet = console.error; console.error = () => {}; const c = connectConversation(box, { respond(p, r, { history }) { seen.push(history.length); if (seen.length === 1) throw new Error("down"); r.append("ok"); } }); c.ask("a"); await new Promise((r) => setTimeout(r, 50)); const state = c.log.messages[1].state; box.querySelector("[data-action=regenerate]").click(); await new Promise((r) => setTimeout(r, 50)); const again = c.log.messages[1].text; c.ask("b"); await new Promise((r) => setTimeout(r, 50)); console.error = quiet; box.remove(); return [state, again, seen.join()].join("|"); })()`);
  check("A responder that throws gives a failed reply that can be written again; history holds only earlier turns", broken === "failed|ok|0,0,2", broken);

  // Confirmation
  await open("component=action-confirmation&story=change"); const CARD = "document.querySelector('.kx-action-confirmation')";
  await ev("window.yes = []; document.addEventListener('kx-action-decision', (e) => window.yes.push(e.detail.approved)); document.querySelector('.kx-action-confirmation button').focus()"); const quiet = await ev(`${CARD}.dataset.state + window.yes.length`); await key("Enter"); await key("Enter"); const busy = await ev(`${CARD}.dataset.state`); await until(`${CARD}.dataset.state === 'done'`);
  check("Nothing happens before the answer; it counts once, then the result replaces the buttons and the focus stays on the card", quiet === "waiting0" && busy === "working" && (await ev("window.yes.join()")) === "true" && (await ev(`${CARD}.querySelectorAll('button').length === 0 && document.activeElement === ${CARD}`)) && /2 tasks moved/.test(await ev(`${CARD}.querySelector('[role=status]').textContent`)), `${quiet} ${busy}`);
  await open("component=action-confirmation&story=change"); await press(".kx-action-confirmation button + button"); check("Cancel says that nothing was changed", /Nothing was changed/.test(await ev(`${CARD}.innerText`)) && (await ev(`${CARD}.dataset.state`)) === "cancelled");

  // Panel
  await open("component=chat-panel&story=assistant", 1024, 800); const OPEN = "document.getElementById('assistant').open", LAUNCH = "document.querySelector('.kx-chat-launcher')";
  await ev(`${LAUNCH}.focus()`); await key("Enter"); await sleep(250);
  check("The launcher opens the panel beside a page that stays usable, with the focus in the text box", (await ev(`${OPEN} && !document.getElementById('assistant').matches(':modal') && ${LAUNCH}.getAttribute('aria-expanded') === 'true'`)) && (await ev("document.activeElement.id")) === "assistant-prompt");
  await type("late"); await key("Enter"); await sleep(200); await key("Escape"); await sleep(250); const closed = await ev(`!${OPEN} && document.activeElement === ${LAUNCH} && ${LAUNCH}.getAttribute('aria-expanded') === 'false'`);
  check("Escape closes it and returns the focus", closed); await until(`${LAUNCH}.hasAttribute('data-unread')`, 9000);
  check("A reply that ends while it is closed marks the launcher and is announced", (await ev("document.querySelector('.kx-chat-panel-news').textContent")) === "New reply from Assistant");
  await press(".kx-chat-launcher"); await sleep(250); check("Opening shows the kept conversation and clears the mark", (await ev(`!${LAUNCH}.hasAttribute('data-unread') && document.querySelectorAll('.kx-chat-message').length`)) === 2);
  await press("#assistant-new"); check("New chat brings the greeting back", await ev("!document.querySelector('.kx-conversation-empty').hidden && !document.querySelector('.kx-chat-message')"));
  await ev("document.activeElement.blur()"); await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 1, mobile: false }); await sleep(300);
  check("Made narrow while open, it becomes a full-screen modal and stays open", await ev("(() => { const p = document.getElementById('assistant'), r = p.getBoundingClientRect(); return p.matches(':modal') && r.width === innerWidth && r.height === innerHeight; })()"));
  await open("component=chat-panel&story=phone", 390, 780); await press(".kx-chat-launcher"); await sleep(250); let inside = true; for (let i = 0; i < 12; i++) { await key("Tab"); inside &&= await ev("!!document.activeElement.closest('.kx-chat-panel')"); }
  check("On a phone Tab stays inside the panel", inside && (await ev(OPEN)));

  // Sizes and contrast
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  await open("component=chat-panel&story=phone", 390, 780); await ev("document.querySelector('.kx-chat-launcher').click()"); await sleep(250); await ev("document.querySelector('.kx-prompt-suggestion').click()"); await until(`${LAST}.dataset.state === 'done'`, 9000);
  const small = await ev("[...document.querySelectorAll('.kx-chat-panel button')].filter((b) => b.offsetWidth && (b.offsetHeight < 44 || b.offsetWidth < 44)).map((b) => b.ariaLabel || b.textContent).join()"); const zoom = await ev("parseFloat(getComputedStyle(document.querySelector('.kx-prompt-composer-input')).fontSize)");
  check("With touch every button is at least 44px, and the text box is 16px so iOS does not zoom", small === "" && zoom >= 16, `${small} ${zoom}`); await cdp("Emulation.setTouchEmulationEnabled", { enabled: false });
  const stories = [["chat-message", "reply"], ["chat-message", "states"], ["conversation", "scripted"], ["prompt-composer", "ready"], ["prompt-suggestions", "start"], ["source-card", "mixed"], ["action-confirmation", "change"], ["action-confirmation", "results"], ["access-notice", "role"]];
  const spill = [], faint = [];
  for (const theme of ["light", "dark"]) for (const [c, s] of stories) for (const w of [320, 1024]) {
    await open(`component=${c}&story=${s}`, w, 800, theme); await sleep(200);
    if (!(await ev(wide))) spill.push(`${c}/${s} ${w}`);
    if (w === 320) continue;
    faint.push(...(await ev(`(() => { const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true }), rgb = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; };
      const lum = ([r, g, b]) => { const f = (v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); }, out = [];
      for (const n of document.querySelectorAll("#stage *")) { if (![...n.childNodes].some((t) => t.nodeType === 3 && t.data.trim()) || !n.offsetWidth || n.closest(":disabled, script")) continue; let b = n; while (b && rgb(getComputedStyle(b).backgroundColor)[3] < 255) b = b.parentElement; const x = lum(rgb(getComputedStyle(n).color)), y = lum(rgb(getComputedStyle(b || document.body).backgroundColor)), r = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); if (r < 4.5) out.push("${theme} " + n.className + " " + r.toFixed(2)); } return out; })()`)));
  }
  check("Nothing spills sideways at 320 and 1024 in light and dark", spill.length === 0, spill.join(", "));
  check("All text reaches 4.5:1 in light and dark", faint.length === 0, [...new Set(faint)].join(", "));
}
