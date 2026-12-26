#!/usr/bin/env node
/**
 * Discover-first, from a fresh client that knows nothing about Kinetic.
 *
 * Uses the official @modelcontextprotocol/sdk client over stdio (a different
 * client from verify-mcp.mjs's hand-rolled one). The client is given no
 * component list: it reads the server's instructions, describes each task in
 * plain words, calls discover, then follows the `next` pointer each match
 * carries to fetch details. Every task below names behaviour, never a
 * Kinetic component. Exits non-zero on any failure.
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0, fail = 0;
const check = (label, ok, detail = "") => {
  ok ? pass++ : fail++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? " — " + detail : ""}`);
};

const transport = new StdioClientTransport({ command: process.execPath, args: [join(root, "mcp", "server.mjs")], stderr: "ignore" });
const client = new Client({ name: "fresh-discovery-client", version: "0.0.0" });
await client.connect(transport);
const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args });
  return { r, body: r.structuredContent ?? JSON.parse(r.content?.[0]?.text ?? "null") };
};

console.log("\n[fresh client] what the server tells a newcomer");
const instructions = client.getInstructions() ?? "";
check("the instructions name discover as the first step", /discover/i.test(instructions) && instructions.indexOf("discover") < instructions.indexOf("get_component"));
const { tools } = await client.listTools();
check("discover's own description says to start there", /START HERE/.test(tools.find((t) => t.name === "discover")?.description ?? ""));

console.log("\n[fresh client] describe the task → discover → follow next");
// [task in everyday words, behaviour we expect the component to have]
const TASKS = [
  ["a button that opens a short list of commands such as rename or delete", (m) => m.id === "dropdown-menu"],
  ["pick one value for a form field from a short fixed list", (m) => m.id === "select"],
  ["type to search a long list of people and choose one", (m) => m.id === "combobox"],
  ["toggle filters above a list of results", (m) => m.id === "filter-chip"],
  ["let people enter several keywords and remove them again", (m) => m.id === "tag-input"],
  ["expandable sections where more than one can be open", (m) => m.id === "accordion"],
  ["show only one of several views at a time", (m) => m.id === "tabs"],
  ["show what percentage of an upload has finished", (m) => m.id === "progress" || m.id === "file-upload"],
  ["placeholder shapes while a card's content loads", (m) => m.id === "skeleton"],
  ["a small panel next to a button that does not block the page", (m) => m.id === "popover"],
  ["block the page until the person confirms a deletion", (m) => m.id === "dialog"],
  ["Ask users if they are sure they want to permanently delete this project.", (m) => m.id === "alert-dialog"],
  ["Show a persistent inline warning about key rotation policy in the page.", (m) => m.id === "alert"],
  ["Open a modal form to edit a project name and save the changes.", (m) => m.id === "dialog"],
  ["browse folders inside folders and select one", (m) => m.id === "tree-view"],
  ["main app navigation down the left side", (m) => m.id === "sidebar"],
  ["the label, help text and error message around a form control", (m) => m.id === "field"],
  ["password box with a show button inside it", (m) => m.id === "input-group"],
  ["Enter a short piece of text in a plain text box.", (m) => m.id === "input"],
  ["select every row in the results and archive them together", (m) => m.id === "table" || m.id === "searchable-records"]
];
for (const [task, ok] of TASKS) {
  const { body: d } = await call("discover", { query: task });
  const top = d?.matches?.[0];
  if (!top) { check(`"${task}"`, false, `verdict=${d?.verdict}, no matches`); continue; }
  const { body: details } = await call(top.next.tool, top.next.arguments);
  check(`"${task}" → ${top.id} (${d.verdict}) → ${top.next.tool} returns its manifest`,
    ok(top) && details?.id === top.id && Array.isArray(details?.files) && details.files.length > 0,
    `got ${top.id}, details id ${details?.id}`);
}

console.log("\n[fresh client] a real gap");
for (const [query, id] of [
  ["line chart of monthly revenue with axes", "line-chart"],
  ["compare actual revenue against targets by team", "bar-chart"],
  ["draw a pie chart of sales by region", "donut-chart"],
  ["analytics dashboard", "analytics-dashboard"]
]) {
  const { body: result } = await call("discover", { query });
  const m = result?.matches?.[0];
  const { body: details } = m ? await call(m.next.tool, m.next.arguments) : { body: null };
  check(query + " finds " + id + " and opens its details", m?.id === id && details?.id === id, m?.id);
}
const res = await client.readResource({ uri: "kinetic://index" });
const index = JSON.parse(res.contents[0].text);
const allIds = new Set([...index.components, ...index.patterns].map(entry => entry.id));
check("the full index includes all chart types, cards and dashboard pattern",
  ["chart-frame", "line-chart", "bar-chart", "donut-chart", "stat-card", "news-card", "product-card", "analytics-dashboard"].every(id => allIds.has(id)));

console.log("\n[fresh client] gaps found by independent QA");
// "picklist" is an everyday name for a native single select; the Select it
// leads to must point at Combobox, which ships, for searchable choices.
const { body: pl } = await call("discover", { query: "picklist" });
const { body: sel } = pl?.matches?.[0] ? await call(pl.matches[0].next.tool, pl.matches[0].next.arguments) : { body: null };
const selText = JSON.stringify([sel?.do, sel?.dont]);
check(`"picklist" → select first, and Select sends searchable choices to Combobox`,
  pl?.matches?.[0]?.id === "select" && sel?.id === "select" && /combobox/i.test(selText) && !/not (yet )?shipped/i.test(selText),
  `got ${pl?.matches?.[0]?.id} (${pl?.verdict}); select do/dont: ${selText.slice(0, 200)}`);
// Video calling is not shipped. The "call" in "call to action" is not evidence
// for Button, so Button must not be offered at all.
const { body: vc } = await call("discover", { query: "multiperson video calling" });
const vcIds = [...(vc?.matches ?? []), ...(vc?.alternatives ?? [])].map((m) => m.id);
check(`"multiperson video calling" → missing, and Button is not offered for the word "call"`,
  vc?.verdict === "missing" && !vcIds.includes("button") && /Searched all/.test(vc?.evidence ?? ""),
  `verdict=${vc?.verdict} offered=${vcIds.join(",")}`);
// The full group-call request: missing, and nothing unrelated offered for "group", "several" or "start".
const { body: gc } = await call("discover", { query: "Start a group video call with several people sharing cameras and microphones" });
check(`the group video call request → missing with no unrelated alternatives`,
  gc?.verdict === "missing" && (gc?.matches ?? []).length === 0 && (gc?.alternatives ?? []).length === 0 && /Searched all/.test(gc?.evidence ?? ""),
  `verdict=${gc?.verdict} alternatives=${(gc?.alternatives ?? []).map((m) => m.id).join(",")}`);
const { body: cta } = await call("discover", { query: "a call to action for signing up" });
check(`a real call-to-action request still finds Button first`, cta?.matches?.[0]?.id === "button",
  `got ${(cta?.matches ?? []).map((m) => m.id).join(",")}`);

console.log("\n[fresh client] a pattern for a whole screen");
const { body: p } = await call("discover", { query: "a page to filter and browse a library of files", kind: "pattern" });
const { body: ex } = p?.matches?.[0] ? await call(p.matches[0].next.tool, p.matches[0].next.arguments) : { body: null };
check("a whole-screen task finds a composed pattern and get_example returns its snippet",
  p?.matches?.[0]?.kind === "pattern" && typeof ex?.snippet === "string" && ex.snippet.length > 500,
  `got ${p?.matches?.[0]?.id}`);

console.log("\n[fresh client] the legacy recommend_components agrees with discover");
// Agents that still call recommend_components must get the same answer as
// discover: the canonical name for a synonym, nothing unrelated for a gap.
for (const [task, want] of [
  ["a picklist of countries", "select"],
  ["a prominent call to action on the landing page", "button"],
  ["Enter a short piece of text in a plain text box.", "input"],
  ["Start a group video call with several people sharing cameras and microphones", null]
]) {
  const { body: rec } = await call("recommend_components", { task });
  const { body: d } = await call("discover", { query: task, kind: "component" });
  const ids = (rec ?? []).map((r) => r.id);
  check(`recommend_components "${task}" → ${want ?? "nothing"}, same as discover (${d?.verdict})`,
    Array.isArray(rec) && (want ? ids[0] === want && d?.matches?.[0]?.id === want : ids.length === 0 && d?.verdict === "missing"),
    `recommend=${ids.join(",")} discover=${(d?.matches ?? []).map((m) => m.id).join(",")}`);
}
for (const task of ["video chat with my team", "live chat with another person", "Let two people exchange private text messages in real time."]) {
  const { body: d } = await call("discover", { query: task });
  const { body: rec } = await call("recommend_components", { task });
  check(`"${task}" → missing with no unrelated alternatives on discover, and nothing from recommend_components`,
    d?.verdict === "missing" && (d?.alternatives ?? []).length === 0 && Array.isArray(rec) && rec.length === 0,
    `alternatives=${(d?.alternatives ?? []).map((m) => m.id)} recommend=${(rec ?? []).map((r) => r.id)}`);
}
for (const task of ["initial focus", "A rich text editor with inital focus and image embedding."]) {
  const { body: d } = await call("discover", { query: task });
  const { body: rec } = await call("recommend_components", { task });
  check(`"${task}" → missing with no Avatar (or other) suggestion on either tool`,
    d?.verdict === "missing" && [...(d?.matches ?? []), ...(d?.alternatives ?? [])].length === 0 && Array.isArray(rec) && rec.length === 0,
    `verdict=${d?.verdict} ids=${[...(d?.matches ?? []), ...(d?.alternatives ?? [])].map((m) => m.id)} recommend=${(rec ?? []).map((r) => r.id)}`);
}
const { body: ini } = await call("discover", { query: "initials" });
check(`"initials" is still an exact Avatar`, ini?.verdict === "exact" && ini?.matches?.[0]?.id === "avatar", `verdict=${ini?.verdict}`);
{
  const task = "Make an API key management screen where someone can revoke a key and see a success notification.";
  const { body: d } = await call("discover", { query: task });
  const { body: rec } = await call("recommend_components", { task });
  const ids = (rec ?? []).map((r) => r.id);
  check(`"${task}" → API key management on discover; recommend_components suggests Alert Dialog and Toast`,
    d?.matches?.[0]?.id === "api-key-revocation" && ["alert-dialog", "toast"].every((id) => ids.includes(id)), `discover=${(d?.matches ?? []).map((m) => m.id)} recommend=${ids}`);
}
const { body: bell } = await call("discover", { query: "notification bell with unread count" });
check(`"notification bell with unread count" still offers Toast as a partial match`,
  bell?.verdict === "missing" && bell?.alternatives?.[0]?.id === "toast", (bell?.alternatives ?? []).map((m) => m.id).join(","));
const { body: signup } = await call("recommend_components", { task: "sign up form" });
check(`recommend_components "sign up form" still lists the parts to build it (Card, Input, Button)`,
  ["card", "input", "button"].every((id) => (signup ?? []).some((r) => r.id === id)), (signup ?? []).map((r) => r.id).join(","));

await client.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
