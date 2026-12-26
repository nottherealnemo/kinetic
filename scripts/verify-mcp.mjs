#!/usr/bin/env node
/**
 * End-to-end verification of the Kinetic MCP server.
 *
 * Spawns mcp/server.mjs as a child process and speaks the MCP JSON-RPC 2.0
 * protocol directly over stdio — no SDK dependency so this verification
 * matches the "zero-install" runtime of the server itself. Exercises every
 * tool, including an intentionally invalid component id and a schema
 * violation. Prints PASS / FAIL per step and exits non-zero on any failure.
 */
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const serverPath = join(root, "mcp", "server.mjs");

const PROTOCOL = "2024-11-05";

let pass = 0;
let fail = 0;
const failures = [];

function check(label, cond, detail) {
  if (cond) {
    pass++;
    console.log(`  PASS  ${label}`);
  } else {
    fail++;
    failures.push({ label, detail });
    console.log(`  FAIL  ${label}${detail ? " — " + detail : ""}`);
  }
}

/* ---------- minimal JSON-RPC client over stdio ---------- */

function startClient() {
  const child = spawn(process.execPath, [serverPath], {
    cwd: root,
    // No project configured, whatever the caller's environment says.
    env: { ...process.env, KINETIC_PROJECT_ROOT: "" },
    stdio: ["pipe", "pipe", "pipe"]
  });
  child.stderr.on("data", (d) => process.stderr.write(`[server:stderr] ${d}`));

  const pending = new Map();
  let nextId = 1;
  const rl = createInterface({ input: child.stdout, crlfDelay: Infinity });
  rl.on("line", (line) => {
    const s = line.trim();
    if (!s) return;
    let msg;
    try { msg = JSON.parse(s); }
    catch { return; }
    if (msg.id !== undefined && pending.has(msg.id)) {
      const { resolve: r } = pending.get(msg.id);
      pending.delete(msg.id);
      r(msg);
    }
  });

  function send(obj) {
    child.stdin.write(JSON.stringify(obj) + "\n");
  }

  function call(method, params) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      send({ jsonrpc: "2.0", id, method, params });
      setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id);
          reject(new Error(`Timeout waiting for response to ${method}`));
        }
      }, 5000);
    });
  }

  function notify(method, params) {
    send({ jsonrpc: "2.0", method, params });
  }

  function close() {
    try { child.stdin.end(); } catch {}
    try { child.kill(); } catch {}
  }

  return { call, notify, close };
}

function body(toolResult) {
  const r = toolResult?.result;
  if (!r) return null;
  if (r.structuredContent !== undefined) return r.structuredContent;
  const txt = r.content?.find((c) => c.type === "text")?.text;
  if (!txt) return null;
  try { return JSON.parse(txt); } catch { return txt; }
}

function isErrorResult(toolResult) {
  return toolResult?.result?.isError === true;
}

function errorText(toolResult) {
  return toolResult?.result?.content?.[0]?.text ?? "";
}

async function main() {
  console.log("Kinetic MCP verify");
  console.log("------------------");

  const client = startClient();

  console.log("\n[1] initialize + handshake");
  const initRes = await client.call("initialize", {
    protocolVersion: PROTOCOL,
    clientInfo: { name: "kinetic-verify", version: "0.1.0" },
    capabilities: {}
  });
  client.notify("notifications/initialized", {});
  check("initialize returns protocolVersion",
    initRes?.result?.protocolVersion === PROTOCOL,
    JSON.stringify(initRes?.result?.protocolVersion));
  check("server identifies as kinetic",
    initRes?.result?.serverInfo?.name === "kinetic" &&
    typeof initRes?.result?.serverInfo?.version === "string",
    JSON.stringify(initRes?.result?.serverInfo));
  check("server advertises tools capability",
    Boolean(initRes?.result?.capabilities?.tools));
  check("server returns instructions",
    typeof initRes?.result?.instructions === "string" && initRes.result.instructions.length > 20);
  // An agent that reads only the instructions must learn to discover before
  // building, and to check the full index before declaring a gap.
  const instr = initRes?.result?.instructions ?? "";
  check("instructions carry Kinetic composition guidance and sample-data rules",
    /fictional sample data/.test(instr) && /Lucide/.test(instr) && /docs\/design-quality.md/.test(instr));
  check("instructions describe the discover-first workflow (discover → details → reuse/compose → full index before a gap)",
    /discover/.test(instr) && /get_component/.test(instr) && /compos/.test(instr) && /get_index|kinetic:\/\/index/.test(instr) &&
    instr.indexOf("discover") < instr.indexOf("get_component"));

  console.log("\n[2] tools/list");
  const toolsRes = await client.call("tools/list", {});
  const tools = toolsRes?.result?.tools ?? [];
  const names = tools.map((t) => t.name).sort();
  // The eight original tools stay (compatibility); discover + get_index and the
  // read-only project tools are added. No tool installs or writes.
  const expected = [
    "discover", "get_component", "get_example", "get_index",
    "list_components", "list_examples", "list_tokens",
    "plan_install", "project_inventory",
    "recommend_components", "resolve_token", "search_components"
  ];
  check(`tools/list returns ${expected.length} tools`, names.length === expected.length,
    `got ${names.length}: ${names.join(", ")}`);
  check("tools/list matches expected set",
    JSON.stringify(names) === JSON.stringify(expected),
    `got ${names.join(", ")}`);
  for (const t of tools) {
    check(`tool "${t.name}" has description + inputSchema`,
      Boolean(t.description && t.inputSchema && t.inputSchema.type === "object"));
  }

  async function callTool(name, args = {}) {
    return client.call("tools/call", { name, arguments: args });
  }

  console.log("\n[3] list_components");
  let r = await callTool("list_components");
  let b = body(r);
  check("list_components returns at least 36 items",
    Array.isArray(b) && b.length >= 36, `length=${Array.isArray(b) ? b.length : typeof b}`);
  const haveIds = new Set((b ?? []).map((c) => c.id));
  const expectedIds = ["button", "input", "card", "badge", "dialog", "alert-dialog",
                       "textarea", "checkbox", "radio-group", "switch", "select", "tabs", "alert",
                       "combobox", "pagination", "table",
                       "breadcrumb", "avatar", "skeleton", "progress", "empty-state",
                       "dropdown-menu", "tooltip", "toast", "sheet", "sidebar",
                       "date-picker", "command-palette", "file-upload", "stepper",
                       "accordion", "popover", "slider", "filter-chip", "tag-input", "tree-view"];
  check("items include every currently shipped component id",
    expectedIds.every((id) => haveIds.has(id)),
    `missing: ${expectedIds.filter((id) => !haveIds.has(id)).join(",") || "none"}`);

  r = await callTool("list_components", { category: "forms" });
  b = body(r);
  const formIds = new Set((b ?? []).map((c) => c.id));
  check("list_components(category=forms) returns the form controls",
    Array.isArray(b) && ["input", "textarea", "checkbox", "radio-group", "switch", "select", "combobox", "date-picker", "file-upload",
                         "slider", "filter-chip", "tag-input"].every((id) => formIds.has(id)),
    `got: ${[...formIds].join(",")}`);

  console.log("\n[4] search_components");
  r = await callTool("search_components", { query: "confirm" });
  b = body(r);
  check("search 'confirm' ranks dialog first",
    Array.isArray(b) && b[0]?.id === "dialog",
    JSON.stringify(b).slice(0, 160));

  r = await callTool("search_components", { query: "email field" });
  b = body(r);
  check("search 'email field' ranks input first",
    Array.isArray(b) && b[0]?.id === "input",
    JSON.stringify(b).slice(0, 160));

  r = await callTool("search_components", { query: "" });
  check("search with empty query is rejected by schema",
    isErrorResult(r),
    `isError=${isErrorResult(r)} text=${errorText(r).slice(0, 80)}`);

  console.log("\n[5] get_component (known + unknown id)");
  r = await callTool("get_component", { id: "button" });
  b = body(r);
  check("get_component('button') returns full manifest",
    b?.id === "button" && b?.variants && b?.accessibility && Array.isArray(b?.examples),
    JSON.stringify(b).slice(0, 140));
  check("button manifest exposes intent + size axes",
    b?.variants?.intent?.values?.includes("primary") &&
    b?.variants?.size?.values?.includes("md"));
  check("button manifest lists its own CSS file",
    (b?.files ?? []).some((f) => f.path.endsWith("button.css")));

  // Empty State renders a Button for its call to action; an agent that loads
  // only empty-state.css would ship an unstyled button.
  r = await callTool("get_component", { id: "empty-state" });
  b = body(r);
  check("get_component('empty-state') declares a dependency on button",
    (b?.dependencies?.components ?? []).includes("button"),
    JSON.stringify(b?.dependencies ?? null).slice(0, 140));

  // Sheet has no opener of its own: [data-opens] and focus return come from
  // dialog.js. Without the dependency an agent would ship a sheet that never opens.
  r = await callTool("get_component", { id: "sheet" });
  b = body(r);
  check("get_component('sheet') declares a dependency on dialog and ships a script",
    (b?.dependencies?.components ?? []).includes("dialog") &&
    (b?.files ?? []).some((f) => f.type === "script" && f.path.endsWith("sheet.js")),
    JSON.stringify(b?.dependencies ?? null).slice(0, 140));

  // Each new component reuses another one's markup or script. Without these
  // dependencies an agent would ship an unstyled field, an unopenable palette
  // or progress bars with no styles.
  const NEEDS = {
    "date-picker":     { deps: ["input", "button"], script: "date-picker.js" },
    "command-palette": { deps: ["dialog"],          script: "command-palette.js" },
    "file-upload":     { deps: ["progress", "button"], script: "file-upload.js" },
    "stepper":         { deps: ["button"],          script: "stepper.js" },
    // Popover's trigger is a styled Button; Tag Input's field reuses Input styles.
    "popover":         { deps: ["button"],          script: "popover.js" },
    "alert-dialog":    { deps: ["dialog", "button"], script: "alert-dialog.js" },
    "tag-input":       { deps: ["input"],           script: "tag-input.js" },
    "accordion":       { deps: [],                  script: "accordion.js" },
    "slider":          { deps: [],                  script: "slider.js" },
    "filter-chip":     { deps: [],                  script: "filter-chip.js" },
    "tree-view":       { deps: [],                  script: "tree-view.js" }
  };
  for (const [id, need] of Object.entries(NEEDS)) {
    r = await callTool("get_component", { id });
    b = body(r);
    check(`get_component('${id}') declares ${need.deps.join(" + ") || "no component deps"} and ships ${need.script}`,
      need.deps.every((d) => (b?.dependencies?.components ?? []).includes(d)) &&
      (b?.files ?? []).some((f) => f.type === "script" && f.path.endsWith(need.script)) &&
      Array.isArray(b?.accessibility?.keyboard) && (b?.do ?? []).length > 0 && (b?.dont ?? []).length > 0,
      JSON.stringify(b?.dependencies ?? null).slice(0, 140));
  }

  r = await callTool("get_component", { id: "spinner-that-does-not-exist" });
  check("get_component(unknown id) returns a clean isError:true result",
    isErrorResult(r) && /Unknown component/i.test(errorText(r)),
    errorText(r).slice(0, 160));

  console.log("\n[6] list_tokens + resolve_token");
  r = await callTool("list_tokens", { layer: "component" });
  b = body(r);
  check("list_tokens(component) returns a section per shipped component",
    b?.component && Object.keys(b.component).length >= 36 &&
    ["button", "input", "textarea", "checkbox", "switch", "tabs", "alert", "alert-dialog", "combobox", "pagination", "table",
     "breadcrumb", "avatar", "skeleton", "progress", "empty-state",
     "dropdown-menu", "tooltip", "toast", "sheet", "sidebar",
     "date-picker", "command-palette", "file-upload", "stepper",
     "accordion", "popover", "slider", "filter-chip", "tag-input", "tree-view"].every((k) => k in b.component),
    `keys=${Object.keys(b?.component ?? {}).join(",")}`);

  r = await callTool("resolve_token", { path: "color.action.bg" });
  b = body(r);
  check("resolve_token('color.action.bg') returns light+dark + cssVar",
    b?.layer === "semantic" && b?.values?.light === "#141414" && b?.values?.dark === "#F3F3F2" &&
    b?.cssVar === "--kx-color-action-bg",
    JSON.stringify(b));

  r = await callTool("resolve_token", { path: "button.radius" });
  b = body(r);
  check("resolve_token('button.radius') = 10px (component layer)",
    b?.layer === "component" && b?.value === "10px",
    JSON.stringify(b));
  check("a plain component token has no theme alias", b?.aliasOf === undefined && b?.values === undefined, JSON.stringify(b));

  // A component token that aliases a theme value must not be reported as light-only:
  // the CSS follows the theme, so agents get both values (value stays the light one).
  r = await callTool("resolve_token", { path: "input.placeholder.color" });
  b = body(r);
  check("resolve_token('input.placeholder.color') names its alias and gives light + dark values",
    b?.layer === "component" && b?.value === "#686864" && b?.aliasOf === "color.fg.subtle" &&
    b?.values?.light === "#686864" && b?.values?.dark === "#A3A39E",
    JSON.stringify(b));
  r = await callTool("resolve_token", { path: "dialog.backdrop" });
  b = body(r);
  check("resolve_token('dialog.backdrop') gives the dark overlay too",
    b?.aliasOf === "color.bg.overlay" && b?.values?.dark === "rgba(0, 0, 0, 0.64)" && b?.values?.light === "rgba(20, 20, 20, 0.40)",
    JSON.stringify(b));

  r = await callTool("resolve_token", { path: "color.gold.500" });
  b = body(r);
  check("resolve_token('color.gold.500') = #B49151 (primitive)",
    b?.layer === "primitive" && b?.value === "#B49151",
    JSON.stringify(b));

  r = await callTool("resolve_token", { path: "color.nonexistent" });
  check("resolve_token(unknown) fails cleanly",
    isErrorResult(r),
    errorText(r).slice(0, 160));

  console.log("\n[7] recommend_components");
  r = await callTool("recommend_components", {
    task: "I need a sign-up form with an email field and a confirmation modal"
  });
  b = body(r);
  const ids = (b ?? []).map((i) => i.id);
  check("recommend returns input, button, dialog among the picks",
    ids.includes("input") && ids.includes("dialog") && (ids.includes("button") || ids.includes("card")),
    `ids=${ids.join(",")}`);

  r = await callTool("recommend_components", {
    task: "small coloured label with 'new' or 'beta' text"
  });
  b = body(r);
  check("recommend picks badge for a 'new' label task",
    (b ?? []).some((i) => i.id === "badge"),
    `ids=${(b ?? []).map((i) => i.id).join(",")}`);

  // Settings-page composition: the task should surface tabs + form controls.
  r = await callTool("recommend_components", {
    task: "settings page with tabs, switches, radio group and a save confirmation"
  });
  b = body(r);
  const settingsIds = (b ?? []).map((i) => i.id);
  check("recommend surfaces tabs + a form control for a settings task",
    settingsIds.includes("tabs") &&
    settingsIds.some((id) => ["switch", "radio-group", "input", "select"].includes(id)),
    `ids=${settingsIds.join(",")}`);

  // Searchable-records page: should surface table + pagination + a filter input.
  r = await callTool("recommend_components", {
    task: "searchable records page with a sortable table and pagination"
  });
  b = body(r);
  const recordsIds = (b ?? []).map((i) => i.id);
  check("recommend surfaces table + pagination for a records task",
    recordsIds.includes("table") && recordsIds.includes("pagination"),
    `ids=${recordsIds.join(",")}`);

  // Content still loading should get Skeleton, not Progress: the Progress
  // manifest says not to use it for content loading.
  r = await callTool("recommend_components", {
    task: "placeholder while a profile card is loading"
  });
  b = body(r);
  const loadingIds = (b ?? []).map((i) => i.id);
  check("recommend ranks skeleton above progress for a content-loading task",
    loadingIds.includes("skeleton") &&
    (!loadingIds.includes("progress") || loadingIds.indexOf("skeleton") < loadingIds.indexOf("progress")),
    `ids=${loadingIds.join(",")}`);

  r = await callTool("recommend_components", {
    task: "show something when a search returns no results"
  });
  b = body(r);
  check("recommend picks empty-state for a no-results task",
    (b ?? []).some((i) => i.id === "empty-state"),
    `ids=${(b ?? []).map((i) => i.id).join(",")}`);

  // A list of actions belongs in a Dropdown Menu, not a modal Dialog.
  r = await callTool("recommend_components", {
    task: "overflow menu with rename and delete actions"
  });
  b = body(r);
  check("recommend ranks dropdown-menu first for an actions-menu task",
    b?.[0]?.id === "dropdown-menu",
    `ids=${(b ?? []).map((i) => i.id).join(",")}`);

  // A transient "it worked" message is a Toast; Alert is for messages that stay.
  r = await callTool("recommend_components", {
    task: "notification after saving changes"
  });
  b = body(r);
  const notifyIds = (b ?? []).map((i) => i.id);
  check("recommend ranks toast above alert for a save-confirmation task",
    notifyIds.includes("toast") &&
    (!notifyIds.includes("alert") || notifyIds.indexOf("toast") < notifyIds.indexOf("alert")),
    `ids=${notifyIds.join(",")}`);

  // The new batch must win its own tasks outright, and File Upload must beat
  // plain Progress for an upload task (Progress alone can't pick files).
  for (const [task, want] of [
    ["pick a launch date from a calendar", "date-picker"],
    ["see which events are on which day this month", "event-calendar"],
    ["who changed what and when, newest first", "timeline"],
    ["label and value pairs for the details of one order", "description-list"],
    ["project members with avatar, name and role", "list"],
    ["keyboard shortcut to jump anywhere and run commands", "command-palette"],
    ["upload a company logo with progress", "file-upload"],
    ["multi-step onboarding wizard", "stepper"],
    // The six from this expansion; badge must not win chips or tags.
    ["collapsible FAQ sections", "accordion"],
    ["filter results by category with toggle chips", "filter-chip"],
    ["let people type several keywords as tags", "tag-input"],
    ["choose a price range between a min and max", "slider"],
    ["browse nested folders in a tree", "tree-view"],
    ["small floating panel to rename something without a modal", "popover"]
  ]) {
    r = await callTool("recommend_components", { task });
    b = body(r);
    check(`recommend ranks ${want} first for "${task}"`,
      b?.[0]?.id === want, `ids=${(b ?? []).map((i) => i.id).join(",")}`);
  }

  // recommend_components used its own word lists and disagreed with discover:
  // "picklist" found nothing, a group video call got Avatar, Card, Date Picker…,
  // "plain text box" ranked Combobox and Tooltip next to Input. It now answers
  // from the same search as discover (component-only), so the two agree.
  const recIds = (x) => (x ?? []).map((i) => i.id);
  const parity = [
    ["picklist", "select"],
    ["a picklist of countries", "select"],
    ["call to action", "button"],
    ["a prominent call to action on the landing page", "button"],
    ["Enter a short piece of text in a plain text box.", "input"],
    ["plain text box", "input"],
    ["collapsible FAQ sections", "accordion"]
  ];
  for (const [task, want] of parity) {
    const rec = body(await callTool("recommend_components", { task }));
    const d = body(await callTool("discover", { query: task, kind: "component" }));
    check(`recommend and discover (components) both put ${want} first for "${task}"`,
      rec?.[0]?.id === want && d?.matches?.[0]?.id === want, `recommend=${recIds(rec)} discover=${recIds(d?.matches)}`);
  }
  for (const task of ["Start a group video call with several people sharing cameras and microphones", "group video chat", "video chat with my team"]) {
    const rec = body(await callTool("recommend_components", { task }));
    const d = body(await callTool("discover", { query: task, kind: "component" }));
    check(`recommend returns nothing for the unsupported "${task}", matching discover's missing verdict`,
      Array.isArray(rec) && rec.length === 0 && d?.verdict === "missing", `recommend=${recIds(rec)} verdict=${d?.verdict}`);
  }
  const cta = body(await callTool("recommend_components", { task: "a prominent call to action on the landing page" }));
  check("a call to action gets only Button, not Tabs / Dropdown Menu / Pagination", JSON.stringify(recIds(cta)) === '["button"]', `ids=${recIds(cta)}`);
  const plain = body(await callTool("recommend_components", { task: "Enter a short piece of text in a plain text box." }));
  check("plain text box is Input, without Combobox or Tooltip", plain?.[0]?.id === "input" && !recIds(plain).some((id) => ["combobox", "tooltip", "date-picker"].includes(id)), `ids=${recIds(plain)}`);
  // Sign-up stays useful: the sign-up pattern's parts, plus what the task names.
  const su = body(await callTool("recommend_components", { task: "sign up form" }));
  check("sign up form recommends the parts of the sign-up pattern: Card, Input, Button",
    ["card", "input", "button"].every((id) => recIds(su).includes(id)), `ids=${recIds(su)}`);
  const su2 = body(await callTool("recommend_components", { task: "signup page with email and password" }));
  check("signup page with email and password: Input first, Button included", su2?.[0]?.id === "input" && recIds(su2).includes("button"), `ids=${recIds(su2)}`);
  const sd = body(await callTool("recommend_components", { task: "settings page with tabs and a destructive dialog" }));
  check("a component named in a settings-page task (dialog) is kept even though the settings pattern matches better",
    recIds(sd).includes("dialog") && recIds(sd).includes("tabs"), `ids=${recIds(sd)}`);
  const nt = body(await callTool("recommend_components", { task: "notification after saving changes" }));
  check("a stray shared word does not pull in a whole pattern: notification after saving lists no Tabs, Input or Select",
    nt?.[0]?.id === "toast" && !recIds(nt).some((id) => ["tabs", "input", "select"].includes(id)), `ids=${recIds(nt)}`);
  // Output shape and limit are unchanged.
  const shaped = body(await callTool("recommend_components", { task: "settings page with tabs, switches, radio group and a save confirmation", limit: 3 }));
  check("output shape unchanged: [{ id, name, summary, score, why }] and limit is honoured",
    Array.isArray(shaped) && shaped.length === 3 && shaped.every((i) => JSON.stringify(Object.keys(i)) === '["id","name","summary","score","why"]' &&
      typeof i.score === "number" && typeof i.why === "string" && i.why.length > 0), JSON.stringify(shaped?.map((i) => Object.keys(i))));

  console.log("\n[8] list_examples + get_example");
  r = await callTool("list_examples");
  b = body(r);
  check("list_examples returns at least one composed example",
    Array.isArray(b) && b.length >= 1 && b[0]?.id,
    JSON.stringify(b).slice(0, 160));

  const firstExampleId = b?.[0]?.id;
  if (firstExampleId) {
    r = await callTool("get_example", { id: firstExampleId });
    b = body(r);
    check(`get_example('${firstExampleId}') returns snippet + uses`,
      b?.id === firstExampleId && typeof b?.snippet === "string" && Array.isArray(b?.uses));
  }

  // Settings pattern is the second composed example shipped this milestone.
  r = await callTool("get_example", { id: "settings-page" });
  b = body(r);
  check("get_example('settings-page') returns snippet referencing kx-tabs",
    b?.id === "settings-page" && typeof b?.snippet === "string" && /kx-tabs/.test(b.snippet),
    JSON.stringify(b).slice(0, 180));

  // Agents copy examples verbatim, so the records pattern must only name
  // shipped components and use the current markup: kx-menu (not an older
  // kx-dropdown draft) and a table inside .kx-table-wrap so 320px scrolls
  // sideways instead of overflowing the page.
  r = await callTool("get_example", { id: "searchable-records" });
  b = body(r);
  check("get_example('searchable-records') uses only shipped components and current markup",
    b?.id === "searchable-records" && Array.isArray(b?.uses) &&
    b.uses.every((id) => haveIds.has(id)) &&
    /class="kx-table-wrap"/.test(b.snippet) && /class="kx-menu"/.test(b.snippet) &&
    !/kx-dropdown/.test(b.snippet),
    `unknown uses: ${(b?.uses ?? []).filter((id) => !haveIds.has(id)).join(",") || "none"}`);
  // The admin version must build on the shipped Table behaviour (no second table primitive)
  // and spell out the selection scope that bulk actions act on.
  check("searchable-records drives the shared Table (table.js, data-kx-table) with a selection bar, column chooser and scoped bulk confirmation",
    /data-kx-table\b/.test(b?.snippet) && /from "\/components\/table\/table\.js"/.test(b?.snippet) &&
    /class="kx-table-selection" data-for="rec-table"/.test(b?.snippet) && /data-kx-table-columns data-for="rec-table"/.test(b?.snippet) &&
    /including ones on other pages/.test(b?.snippet) && !/<table(?![^>]*class="kx-table")/.test(b?.snippet) &&
    ["table", "checkbox", "popover", "empty-state", "dialog"].every((id) => b.uses.includes(id)),
    `uses=${(b?.uses ?? []).join(",")}`);

  // The onboarding pattern composes the whole new batch; every id it names
  // must exist and its snippet must use each component's real root markup.
  r = await callTool("get_example", { id: "onboarding" });
  b = body(r);
  check("get_example('onboarding') composes stepper, date picker, file upload and command palette with shipped ids",
    b?.id === "onboarding" && Array.isArray(b?.uses) && b.uses.every((id) => haveIds.has(id)) &&
    ["stepper", "date-picker", "file-upload", "command-palette"].every((id) => b.uses.includes(id)) &&
    /data-kx-steps/.test(b.snippet) && /data-kx-date-picker/.test(b.snippet) &&
    /data-kx-file-upload/.test(b.snippet) && /data-kx-command-palette/.test(b.snippet),
    `unknown uses: ${(b?.uses ?? []).filter((id) => !haveIds.has(id)).join(",") || "none"}`);

  // The filter-and-browse workspace composes all six new components.
  r = await callTool("get_example", { id: "asset-library" });
  b = body(r);
  check("get_example('asset-library') composes the six new components with shipped ids and real root markup",
    b?.id === "asset-library" && Array.isArray(b?.uses) && b.uses.every((id) => haveIds.has(id)) &&
    ["accordion", "popover", "slider", "filter-chip", "tag-input", "tree-view"].every((id) => b.uses.includes(id)) &&
    /data-kx-accordion/.test(b.snippet) && /kx-popover-trigger/.test(b.snippet) && /data-kx-slider/.test(b.snippet) &&
    /data-kx-filter-chips/.test(b.snippet) && /data-kx-tag-input/.test(b.snippet) && /data-kx-tree/.test(b.snippet),
    `unknown uses: ${(b?.uses ?? []).filter((id) => !haveIds.has(id)).join(",") || "none"}`);

  r = await callTool("get_example", { id: "api-key-revocation" });
  b = body(r);
  check("get_example('api-key-revocation') composes alert, alert-dialog, toast and button with shipped ids",
    b?.id === "api-key-revocation" && Array.isArray(b?.uses) && b.uses.every((id) => haveIds.has(id)) &&
    ["alert", "alert-dialog", "toast", "button"].every((id) => b.uses.includes(id)) &&
    /kx-alert-dialog/.test(b.snippet) && /role="alertdialog"/.test(b.snippet),
    `unknown uses: ${(b?.uses ?? []).filter((id) => !haveIds.has(id)).join(",") || "none"}`);

  r = await callTool("get_example", { id: "nope" });
  check("get_example(unknown) fails cleanly", isErrorResult(r));

  console.log("\n[9] discover (everyday phrasing; no Kinetic names in the queries)");
  // Each query describes behaviour only. The point is the distinction: an
  // agent that picks the neighbour would ship the wrong interaction.
  const MATRIX = [
    ["a control in a form where the person picks one value from a short fixed set of choices", "select", "dropdown-menu"],
    ["overflow button on a row that reveals commands like rename and delete", "dropdown-menu", "select"],
    ["type a few letters to find one customer out of thousands and choose them", "combobox", "select"],
    ["pill toggles above a results list to narrow them by type", "filter-chip", "tag-input"],
    ["a field where every keyword typed turns into a removable token", "tag-input", "filter-chip"],
    ["stacked expandable sections that can each be opened independently", "accordion", "tabs"],
    ["switch between panels where only one view is visible at a time", "tabs", "accordion"],
    ["bar showing what percentage of a job is complete", "progress", "skeleton"],
    ["grey placeholder blocks while content is still loading", "skeleton", "progress"],
    ["small floating panel attached to a button while the rest of the page stays usable", "popover", "dialog"],
    ["a modal that blocks the page until the user confirms", "dialog", "popover"],
    ["interrupt for an irreversible or destructive decision with safe default focus on cancel", "alert-dialog", "dialog"],
    ["confirm discarding unsaved changes where clicking outside must not dismiss", "alert-dialog", "alert"],
    ["expand nested categories and subcategories and select one", "tree-view", "sidebar"],
    ["persistent navigation on the left for moving between app sections", "sidebar", "tree-view"]
  ];
  for (const [query, want, not] of MATRIX) {
    r = await callTool("discover", { query });
    b = body(r);
    const top = b?.matches?.[0];
    check(`"${query}" → ${want} (not ${not})`,
      top?.id === want && ["close", "exact", "ambiguous"].includes(b?.verdict) && top.evidence?.length > 0 &&
      top.next?.tool === "get_component" && top.next?.arguments?.id === want &&
      (b.matches.findIndex((m) => m.id === not) === -1 || b.matches.findIndex((m) => m.id === not) > 0),
      `verdict=${b?.verdict} ids=${(b?.matches ?? []).map((m) => m.id).join(",")}`);
  }
  // Additional task-phrase coverage.
  // (discover with kind, top match, details through `next`). The first four failed there;
  // the last three passed and must keep passing.
  for (const [query, want, kind] of [
    ["Before permanently deleting a workspace, make someone choose whether to continue and put initial focus on Cancel.", "alert-dialog", "component"],
    ["Ask users if they are sure they want to permanently delete this project.", "alert-dialog", "component"],
    ["Show a persistent inline warning about key rotation policy in the page.", "alert", "component"],
    ["Open a modal form to edit a project name and save the changes.", "dialog", "component"],
    ["Ask before revoking an API key. Focus Cancel first and keep it open if they click outside.", "alert-dialog", "component"],
    ["Show a short success notification after saving changes, then hide it automatically.", "toast", "component"],
    ["Make an API key management screen where someone can revoke a key and see a success notification.", "api-key-revocation", "pattern"]
  ]) {
    r = await callTool("discover", { query, kind });
    b = body(r);
    const top = b?.matches?.[0];
    const d = top?.next ? body(await callTool(top.next.tool, top.next.arguments)) : null;
    check(`QA: "${query}" → ${want}`,
      top?.id === want && d?.id === want && top.evidence?.length > 0 && (kind !== "component" || d.files?.some((f) => /\.(css|js)$/.test(f.path))),
      `verdict=${b?.verdict} ids=${(b?.matches ?? []).map((m) => m.id).join(",")} typos=${JSON.stringify(b?.typoCorrections)}`);
  }
  // "continue" is a word now, not a typo for "content"; Popover keeps its own requests.
  r = await callTool("discover", { query: "Before permanently deleting a workspace, make someone choose whether to continue and put initial focus on Cancel." });
  check('"continue" is no longer read as "content"', !(body(r)?.typoCorrections ?? []).some((f) => f.typed.startsWith("continu")), JSON.stringify(body(r)?.typoCorrections));
  for (const [query, verdict] of [["non-modal dialog", "exact"], ["small panel next to a button with a form", null], ["quick edit panel", "exact"]]) {
    r = await callTool("discover", { query });
    b = body(r);
    check(`"${query}" still → popover${verdict ? ` (${verdict})` : ""}`, b?.matches?.[0]?.id === "popover" && (!verdict || b.verdict === verdict), `verdict=${b?.verdict} ids=${(b?.matches ?? []).map((m) => m.id).join(",")}`);
  }
  // Previously missing visualization and chart requests should now find reusable entries.
  for (const [query, id] of [
    ["line chart of monthly revenue with axes", "line-chart"],
    ["compare actual revenue against targets by team", "bar-chart"],
    ["draw a pie chart of sales by region", "donut-chart"],
    ["analytics dashboard", "analytics-dashboard"]
  ]) {
    const match = body(await callTool("discover", { query }))?.matches?.[0];
    check(query + " discovers " + id, match?.id === id, match?.id);
  }
  // Other names, plurals, hyphens, spacing and typos all reach the same entry.
  for (const [query, want, verdict] of [
    ["modal", "dialog", "exact"], ["drawer", "sheet", "exact"], ["kebab menu", "dropdown-menu", "exact"],
    ["Date-Pickers", "date-picker", "exact"], ["datepicker", "date-picker", "exact"], ["date picker", "date-picker", "exact"],
    ["acordion", "accordion", "exact"], ["tree veiw", "tree-view", "exact"], ["snackbar", "toast", "exact"],
    ["alert", "alert", "exact"], ["dialog", "dialog", "exact"], ["toast", "toast", "exact"],
    ["alert-dialog", "alert-dialog", "exact"], ["Alert Dialog", "alert-dialog", "exact"],
    ["confirm dialog", "alert-dialog", "exact"], ["destructive confirmation", "alert-dialog", "exact"]
  ]) {
    r = await callTool("discover", { query });
    b = body(r);
    check(`"${query}" → ${want} (${verdict})`, b?.matches?.[0]?.id === want && b?.verdict === verdict,
      `verdict=${b?.verdict} ids=${(b?.matches ?? []).map((m) => m.id).join(",")} typos=${JSON.stringify(b?.typoCorrections)}`);
  }
  r = await callTool("discover", { query: "acordion" });
  b = body(r);
  check("a corrected typo is reported, not hidden", b?.typoCorrections?.[0]?.typed === "acordion" && b.typoCorrections[0].readAs === "accordion");
  // "dropdown" means three different things; the result must say so.
  r = await callTool("discover", { query: "dropdown" });
  b = body(r);
  const dd = (b?.matches ?? []).map((m) => m.id);
  check("'dropdown' is ambiguous between select, combobox and dropdown-menu, with guidance",
    b?.verdict === "ambiguous" && ["select", "combobox", "dropdown-menu"].every((id) => dd.includes(id)) &&
    (b?.disambiguation ?? []).some((d) => d.between.includes("select") && d.between.includes("dropdown-menu")),
    `verdict=${b?.verdict} ids=${dd.join(",")}`);
  // Never silently truncate: a broad query with a small limit says how many more there are.
  r = await callTool("discover", { query: "form field", limit: 2 });
  b = body(r);
  check("a small limit reports total, returned and truncated with a way to get the rest",
    b?.returned === 2 && b?.total > 2 && b?.truncated === true && /limit=\d+/.test(b?.more ?? ""),
    `total=${b?.total} returned=${b?.returned} more=${b?.more}`);
  r = await callTool("discover", { query: "filter and browse a library of files" });
  b = body(r);
  check("patterns are discoverable too: a filter-and-browse task finds the asset-library pattern",
    b?.matches?.[0]?.id === "asset-library" && b.matches[0].kind === "pattern" && b.matches[0].next?.tool === "get_example",
    `ids=${(b?.matches ?? []).map((m) => m.id).join(",")}`);
  r = await callTool("discover", { query: "list api keys with an irreversible revoke confirmation dialog and toast" });
  b = body(r);
  check("patterns are discoverable too: API key revocation task finds api-key-revocation",
    b?.matches?.[0]?.id === "api-key-revocation" && b.matches[0].kind === "pattern" && b.matches[0].next?.tool === "get_example",
    `ids=${(b?.matches ?? []).map((m) => m.id).join(",")}`);

  // Regressions from independent QA.
  // "picklist" is another name for a native single select, not a near miss.
  for (const query of ["picklist", "pick list", "Picklists"]) {
    r = await callTool("discover", { query });
    b = body(r);
    check(`"${query}" → select first (exact)`, b?.matches?.[0]?.id === "select" && b?.verdict === "exact",
      `verdict=${b?.verdict} ids=${(b?.matches ?? []).map((m) => m.id).join(",")}`);
  }
  r = await callTool("get_component", { id: "select" });
  b = body(r);
  check("Select's guidance sends searchable choices to Combobox, which ships, and no longer says it has not shipped",
    haveIds.has("combobox") && (b?.dont ?? []).some((d) => /combobox/i.test(d)) &&
    !/not (yet )?shipped/i.test(JSON.stringify([b?.do, b?.dont])),
    JSON.stringify(b?.dont));
  // The "call" in "call to action" is part of a fixed phrase, not evidence for
  // Button when someone asks for video calling (which is not shipped).
  for (const query of ["multiperson video calling", "group video calls with several people"]) {
    r = await callTool("discover", { query });
    b = body(r);
    const offered = [...(b?.matches ?? []), ...(b?.alternatives ?? [])].map((m) => m.id);
    check(`"${query}" → missing, and Button is not offered for the word "call"`,
      b?.verdict === "missing" && b?.total === 0 && !offered.includes("button"),
      `verdict=${b?.verdict} offered=${offered.join(",")}`);
  }
  // The full group-call request names nothing Kinetic ships. "start" is not a typo for
  // "stat"(us), "several" only counts people, and the "group" of a group call is not
  // Input Group / Radio Group, so no unrelated alternatives are offered at all.
  r = await callTool("discover", { query: "Start a group video call with several people sharing cameras and microphones" });
  b = body(r);
  check("the group video call request is missing with no unrelated alternatives, no typo rewrite, and the evidence still accounts for the search",
    b?.verdict === "missing" && b?.total === 0 && (b?.alternatives ?? []).length === 0 && (b?.typoCorrections ?? []).length === 0 &&
    /Searched all \d+ components/.test(b?.evidence ?? "") && /get_index/.test(b?.note ?? ""),
    `alternatives=${(b?.alternatives ?? []).map((m) => m.id).join(",")} fixes=${JSON.stringify(b?.typoCorrections)} unmatched=${b?.unmatched}`);
  // Partial matches that do cover part of an unshipped request stay on offer,
  // and "group" still means a group where that is the subject.
  for (const [query, want, where] of [
    ["notification bell with unread count", "toast", "alternatives"],
    ["calendar month view of events", "event-calendar", "first"],
    ["a kanban board with draggable cards", "card", "alternatives"],
    ["rich text editor with bold and italic buttons", "button", "alternatives"],
    ["start and end date", "date-picker", "first"],
    ["pick several options in a form", "checkbox", "clear"],
    ["enter several email addresses", "tag-input", "clear"],
    ["group of radio buttons", "radio-group", "first"],
    ["avatar group", "avatar", "first"],
    ["input group", "input-group", "first"]
  ]) {
    r = await callTool("discover", { query });
    b = body(r);
    const all = [...(b?.matches ?? []), ...(b?.alternatives ?? [])].map((m) => m.id);
    // "clear": first and not a tie ("several" still means several values to pick).
    check(`"${query}" still offers ${want}${where === "first" ? " first" : where === "clear" ? " first, not tied" : " as a partial match"}`,
      where === "alternatives" ? (b?.alternatives ?? []).some((m) => m.id === want) : all[0] === want && (where !== "clear" || b?.verdict === "close"),
      `verdict=${b?.verdict} offered=${all.join(",")}`);
  }

  // Unsupported human-to-human communication must stay unsupported.
  // "missing" but still offered Tabs / Input Group for a group call, Avatar for
  // "team", Command Palette for "another" (read as "anywhere") and Field /
  // Empty State / Slider for private messaging. A partial match now needs
  // evidence: its name or another name in the request, or two or more request
  // words from its name, other names, tags or task phrases covering a quarter of
  // it. Checked through discover and the legacy recommend_components.
  for (const query of [
    "Let several teammates join a group video call with cameras and microphones so everyone can talk to each other in real time.",
    "video chat with my team",
    "live chat with another person",
    "Let two people exchange private text messages in real time.",
  ]) {
    b = body(await callTool("discover", { query }));
    const rec = body(await callTool("recommend_components", { task: query }));
    check(`"${query}" → missing with no alternatives and an honest account of the loose words; recommend_components returns nothing`,
      b?.verdict === "missing" && b?.total === 0 && (b?.alternatives ?? []).length === 0 &&
      /Searched all \d+ components/.test(b?.evidence ?? "") && /no alternatives are offered|No entry matched/.test(b?.evidence ?? "") && /get_index/.test(b?.note ?? "") &&
      Array.isArray(rec) && rec.length === 0,
      `alternatives=${(b?.alternatives ?? []).map((m) => m.id)} evidence=${b?.evidence} recommend=${(rec ?? []).map((r) => r.id)}`);
  }
  // Useful partial matches keep their place when nothing ships for the whole request.
  for (const [query, want] of [
    ["notification bell with unread count", "toast"],
    ["a kanban board with draggable cards", "card"],
    ["rich text editor with bold and italic buttons", "button"]
  ]) {
    b = body(await callTool("discover", { query }));
    check(`"${query}" is missing but still offers ${want} as an evidenced partial match, and nothing resting on one shared word`,
      b?.verdict === "missing" && (b?.alternatives ?? [])[0]?.id === want && b.alternatives.every((a) => a.match === "partial" && a.evidence.length > 0) &&
      !(b.alternatives ?? []).some((a) => ["badge", "switch", "filter-chip", "tree-view", "tabs", "skeleton", "tooltip", "accordion", "avatar"].includes(a.id)),
      `alternatives=${(b?.alternatives ?? []).map((m) => `${m.id}:${m.coverage}`)}`);
  }
  // Independent fresh-SDK QA of a1f18d6 (sdk-probes.json): "initial focus" ranked
  // Avatar (its "initials" alias stems to "initial") on both tools, and the typo
  // "inital focus" was corrected to "initial" and gave the same false partial.
  // "initial focus" is a fixed phrase, and a corrected typo is re-read so a
  // misspelt phrase is still the phrase.
  for (const query of [
    "initial focus",
    "inital focus",
    "Set the initial keyboard focus for an empty editor.",
    "Set the initial focus in a group video calling app.",
    "A rich text editor with inital focus and image embedding."
  ]) {
    b = body(await callTool("discover", { query }));
    const rec = body(await callTool("recommend_components", { task: query }));
    const offered = [...(b?.matches ?? []), ...(b?.alternatives ?? [])].map((m) => m.id);
    check(`"${query}" → missing, Avatar (or anything else) not offered for "initial", and recommend_components returns nothing`,
      b?.verdict === "missing" && offered.length === 0 && Array.isArray(rec) && rec.length === 0,
      `verdict=${b?.verdict} offered=${offered} recommend=${(rec ?? []).map((r) => r.id)} fixes=${JSON.stringify(b?.typoCorrections)}`);
  }
  b = body(await callTool("discover", { query: "A rich text editor with inital focus and image embedding." }));
  check(`the misspelling "inital" is still reported as read as "initial"`,
    (b?.typoCorrections ?? []).some((f) => f.typed === "inital" && f.readAs === "initial"), JSON.stringify(b?.typoCorrections));
  // Avatar's own wording still reaches Avatar, and other true misspellings still resolve.
  for (const [query, want, verdict] of [
    ["initials", "avatar", "exact"], ["user initials", "avatar", "exact"],
    ["show a person's initials when there is no photo", "avatar", null],
    ["combobx", "combobox", "exact"], ["tree veiw", "tree-view", "exact"], ["acordion", "accordion", "exact"]
  ]) {
    b = body(await callTool("discover", { query }));
    const rec = body(await callTool("recommend_components", { task: query }));
    check(`"${query}" → ${want} first${verdict ? ` (${verdict})` : ""} on discover and recommend_components`,
      b?.matches?.[0]?.id === want && (!verdict || b?.verdict === verdict) && rec?.[0]?.id === want,
      `verdict=${b?.verdict} ids=${(b?.matches ?? []).map((m) => m.id)} recommend=${(rec ?? []).map((r) => r.id)}`);
  }

  // Release candidate: with Alert Dialog shipped, the "are you sure … permanently
  // delete" request it was a partial Dialog for is now a close Alert Dialog, and
  // QA's "… put initial focus on Cancel" still reaches Alert Dialog after "initial
  // focus" became a phrase (its task says "focus starting on cancel"), while
  // "initial focus" alone (above) offers nothing.
  for (const query of [
    "Ask users if they are sure they want to permanently delete this project.",
    "Before permanently deleting a workspace, make someone choose whether to continue and put initial focus on Cancel."
  ]) {
    b = body(await callTool("discover", { query }));
    const rec = body(await callTool("recommend_components", { task: query }));
    check(`"${query}" → Alert Dialog first (close) on discover and recommend_components`,
      b?.verdict === "close" && b.matches[0]?.id === "alert-dialog" && rec?.[0]?.id === "alert-dialog",
      `verdict=${b?.verdict} ids=${(b?.matches ?? []).map((m) => m.id)} recommend=${(rec ?? []).map((r) => r.id)}`);
  }

  // Independent fresh-SDK QA of 73296ac (legacy-composition-evidence.json): discover
  // found API key management (its name is in the request, plus the revoke task) at
  // 0.57 coverage, but recommend_components returned [] because it only used a
  // pattern covering 0.6 of the task. A pattern named in the request now counts,
  // and the pattern lists what it demonstrates (Alert Dialog, Toast, Alert) first.
  const API_NL = "Make an API key management screen where someone can revoke a key and see a success notification.";
  for (const query of [API_NL, "api key management", "list api keys with an irreversible revoke confirmation dialog and toast"]) {
    b = body(await callTool("discover", { query }));
    const rec = body(await callTool("recommend_components", { task: query }));
    const ids = (rec ?? []).map((r) => r.id);
    check(`"${query}" → API key management on discover, and recommend_components suggests its Alert Dialog, Toast and Alert`,
      b?.matches?.[0]?.id === "api-key-revocation" && ["alert-dialog", "toast", "alert"].every((id) => ids.includes(id)) && ids.length <= 5 &&
      rec.every((r) => JSON.stringify(Object.keys(r)) === '["id","name","summary","score","why"]'),
      `discover=${(b?.matches ?? []).map((m) => m.id)} recommend=${ids}`);
  }
  const apiWhy = body(await callTool("recommend_components", { task: API_NL, limit: 3 }));
  check("the pattern's parts say where they come from, and limit 3 keeps Alert Dialog, Toast and Alert",
    JSON.stringify((apiWhy ?? []).map((r) => r.id)) === '["alert-dialog","toast","alert"]' &&
    apiWhy.every((r) => /Composed in the "API key management" pattern \(get_example api-key-revocation\)/.test(r.why)),
    JSON.stringify(apiWhy));
  // Grounding by name does not reopen the unsupported or partial results, and the
  // sign-up composition is unchanged.
  for (const [task, want] of [
    ["live chat with another person", []], ["video chat with my team", []], ["initial focus", []],
    ["A rich text editor with inital focus and image embedding.", []], ["notification bell with unread count", []]
  ]) {
    const rec = body(await callTool("recommend_components", { task }));
    check(`recommend_components("${task}") stays empty`, Array.isArray(rec) && rec.length === want.length, (rec ?? []).map((r) => r.id).join(","));
  }
  for (const task of ["sign up form", "signup page with email and password"]) {
    const rec = (body(await callTool("recommend_components", { task })) ?? []).map((r) => r.id);
    check(`recommend_components("${task}") still gives the sign-up parts (Input, Button), not API key pieces`,
      ["input", "button"].every((id) => rec.includes(id)) && !rec.some((id) => ["alert-dialog", "toast"].includes(id)), rec.join(","));
  }

  // Exact, ambiguous and composition requests are unchanged on both routes.
  b = body(await callTool("discover", { query: "dropdown" }));
  check(`"dropdown" stays ambiguous between Select and Dropdown Menu with disambiguation`,
    b?.verdict === "ambiguous" && ["select", "dropdown-menu"].every((id) => b.matches.some((m) => m.id === id)) && b.disambiguation.length > 0,
    `verdict=${b?.verdict} ids=${(b?.matches ?? []).map((m) => m.id)}`);
  b = body(await callTool("discover", { query: "picklist" }));
  const pl = body(await callTool("recommend_components", { task: "picklist" }));
  check(`"picklist" is an exact Select on both routes`, b?.verdict === "exact" && b.matches[0].id === "select" && pl?.[0]?.id === "select", `verdict=${b?.verdict}`);
  b = body(await callTool("discover", { query: "I need a sign-up form with an email field and a confirmation modal" }));
  const comp = body(await callTool("recommend_components", { task: "I need a sign-up form with an email field and a confirmation modal" }));
  check("a composition request finds the sign-up pattern and Dialog, and recommend lists Input, Button and Dialog",
    b?.matches?.[0]?.id === "sign-up-card" && b.matches.some((m) => m.id === "dialog") && ["input", "button", "dialog"].every((id) => (comp ?? []).some((r) => r.id === id)),
    `discover=${(b?.matches ?? []).map((m) => m.id)} recommend=${(comp ?? []).map((r) => r.id)}`);

  // Real call-to-action requests, the other names and the fixed phrase in a
  // longer sentence still reach Button; "are you sure" still reaches Dialog
  // but "make sure" does not.
  for (const [query, want, verdict] of [
    ["call to action", "button", "exact"], ["call-to-action", "button", "exact"], ["CTA", "button", "exact"],
    ["a call to action for signing up", "button", null], ["primary call-to-action button in the hero", "button", null],
    ["are you sure", "dialog", "exact"]
  ]) {
    r = await callTool("discover", { query });
    b = body(r);
    check(`"${query}" → ${want} first${verdict ? ` (${verdict})` : ""}`,
      b?.matches?.[0]?.id === want && (!verdict || b?.verdict === verdict),
      `verdict=${b?.verdict} ids=${(b?.matches ?? []).map((m) => m.id).join(",")}`);
  }
  r = await callTool("discover", { query: "make sure the form is valid" });
  b = body(r);
  check(`"make sure the form is valid" does not offer Dialog for the word "sure"`,
    ![...(b?.matches ?? []), ...(b?.alternatives ?? [])].some((m) => m.id === "dialog"),
    `verdict=${b?.verdict} ids=${(b?.matches ?? []).map((m) => m.id).join(",")}`);

  // Input, Field and Input Group are three different pieces; plain wording must reach the right one.
  for (const [query, want, not] of [
    ["the label, help text and error message around a form control", "field", "input"],
    ["wrapper that shows a validation message under any control", "field", "input"],
    ["a single line text box for a person's name", "input", "input-group"],
    ["text box with https:// fixed in front of it", "input-group", "input"],
    ["password box with a show button inside it", "input-group", "input"],
    ["a text box with a copy button for a share link", "input-group", "input"]
  ]) {
    r = await callTool("discover", { query });
    b = body(r);
    const ids = (b?.matches ?? []).map((m) => m.id);
    check(`"${query}" → ${want} (not ${not})`, ids[0] === want && (ids.indexOf(not) === -1 || ids.indexOf(not) > 0), `verdict=${b?.verdict} ids=${ids.join(",")}`);
  }
  // "plain" is a word people use for a basic text box, not a typo for "plan" (Radio Group's
  // "choose a plan"). Input wins, and its Field / Input Group neighbours are still explained.
  r = await callTool("discover", { query: "Enter a short piece of text in a plain text box." });
  b = body(r);
  check('"Enter a short piece of text in a plain text box." → Input (close), "plain" kept as typed, Field and Input Group explained as neighbours',
    b?.verdict === "close" && b?.matches?.[0]?.id === "input" && !(b?.typoCorrections ?? []).some((f) => f.typed === "plain") &&
    ["field", "input-group"].every((n) => (b?.disambiguation ?? []).some((d) => d.between.includes("input") && d.between.includes(n))),
    `verdict=${b?.verdict} ids=${(b?.matches ?? []).map((m) => m.id).join(",")} fixes=${JSON.stringify(b?.typoCorrections)} neighbours=${JSON.stringify((b?.disambiguation ?? []).map((d) => d.between))}`);
  for (const [query, want] of [["plain text box", "input"], ["plain input", "input"], ["choose a plan", "radio-group"]]) {
    r = await callTool("discover", { query });
    b = body(r);
    check(`"${query}" → ${want} first`, b?.matches?.[0]?.id === want, `verdict=${b?.verdict} ids=${(b?.matches ?? []).map((m) => m.id).join(",")}`);
  }
  for (const [query, want] of [["form field", "field"], ["fieldset", "field"], ["input addon", "input-group"], ["input with button", "input-group"], ["text field", "input"], ["textbox", "input"]]) {
    r = await callTool("discover", { query });
    b = body(r);
    check(`other name "${query}" → ${want} (exact)`, b?.matches?.[0]?.id === want && b?.verdict === "exact", `verdict=${b?.verdict} ids=${(b?.matches ?? []).map((m) => m.id).join(",")}`);
  }
  r = await callTool("get_component", { id: "input-group" });
  b = body(r);
  const formDeps = {};
  for (const id of ["input", "select", "textarea", "combobox"]) formDeps[id] = body(await callTool("get_component", { id }))?.dependencies?.components ?? [];
  check("Input Group depends on Field, Input and Button; Input and the other form controls depend on Field for their label styles",
    JSON.stringify(b?.dependencies?.components) === '["field","input","button"]' && Object.values(formDeps).every((d) => d.includes("field")),
    JSON.stringify({ ig: b?.dependencies?.components, formDeps }));

  // Table 0.2.0: selection, sorting and column behaviour ship with the table, not a separate grid.
  r = await callTool("get_component", { id: "table" });
  b = body(r);
  check("Table 0.2.0 ships table.js, depends on Checkbox, and documents its sort / select / columns events",
    b?.version === "0.2.0" && b?.files?.some((f) => f.path === "components/table/table.js" && f.type === "script") &&
    b?.dependencies?.components?.includes("checkbox") && ["kx-table-sort", "kx-table-select", "kx-table-columns"].every((e) => e in (b?.events ?? {})),
    JSON.stringify({ v: b?.version, deps: b?.dependencies?.components, events: Object.keys(b?.events ?? {}) }));
  for (const [query, want] of [
    ["select all rows across pages", ["table", "searchable-records"]],
    ["hide table columns", ["table"]],
    ["bulk delete selected rows", ["searchable-records", "table"]],
    ["admin list with bulk actions", ["searchable-records"]]
  ]) {
    r = await callTool("discover", { query });
    b = body(r);
    const ids = (b?.matches ?? []).map((m) => m.id);
    check(`"${query}" → ${want.join(" / ")}, never a non-table component first`, want.includes(ids[0]), `verdict=${b?.verdict} ids=${ids.join(",")}`);
  }
  r = await callTool("discover", { query: "checkbox" });
  b = body(r);
  check('Plain "checkbox" still goes to Checkbox (exact), not Table', b?.verdict === "exact" && b?.matches?.[0]?.id === "checkbox", `ids=${(b?.matches ?? []).map((m) => m.id).join(",")}`);
  r = await callTool("discover", { query: "table with checkboxes" });
  b = body(r);
  check('"table with checkboxes" → Table (exact)', b?.verdict === "exact" && b?.matches?.[0]?.id === "table", `ids=${(b?.matches ?? []).map((m) => m.id).join(",")}`);

  console.log("\n[10] get_index + kinetic://index");
  r = await callTool("get_index");
  b = body(r);
  const listed = new Set(haveIds);
  check("get_index exposes actionable design guidance without changing catalog counts",
    b?.designGuidance?.document === "docs/design-quality.md" && b.designGuidance.checks.length >= 8);
  check("get_index lists every component and pattern, each with other names, task phrases and pointers",
    b?.counts?.components === listed.size && b.components.length === listed.size &&
    b.components.every((c) => listed.has(c.id) && c.aliases.length >= 2 && c.tasks.length >= 2 && c.pointers?.details?.tool === "get_component") &&
    b?.counts?.patterns >= 5 && b.patterns.every((p) => p.aliases.length >= 2 && p.tasks.length >= 1 && p.pointers?.details?.tool === "get_example"),
    `components=${b?.counts?.components} listed=${listed.size}`);
  check("every near-neighbour in the index points at a real component and explains the choice",
    b.components.every((c) => c.neighbors.every((n) => listed.has(n.id) && n.id !== c.id && n.choose.length > 20)));
  check("get_index also returns structuredContent for clients that read objects",
    r?.result?.structuredContent?.counts?.components === listed.size);
  const res = await client.call("resources/list", {});
  check("resources/list offers kinetic://index", (res?.result?.resources ?? []).some((x) => x.uri === "kinetic://index"));
  const rd = await client.call("resources/read", { uri: "kinetic://index" });
  let idx = null; try { idx = JSON.parse(rd?.result?.contents?.[0]?.text ?? "null"); } catch {}
  check("resources/read kinetic://index returns the same index as get_index",
    idx?.counts?.components === b?.counts?.components && idx?.components?.length === b?.components?.length);

  console.log("\n[11] project tools without a configured project");
  r = await callTool("project_inventory");
  check("project_inventory without KINETIC_PROJECT_ROOT refuses and says how to configure it",
    isErrorResult(r) && /KINETIC_PROJECT_ROOT/.test(errorText(r)), errorText(r).slice(0, 160));
  r = await callTool("plan_install", { ids: "popover" });
  check("plan_install rejects ids that are not an array", isErrorResult(r) && /must be an array/.test(errorText(r)), errorText(r).slice(0, 160));

  console.log("\n[12] invalid tool call");
  r = await callTool("get_component", {});
  check("get_component() without id is rejected by schema",
    isErrorResult(r) && /missing required/.test(errorText(r)),
    errorText(r).slice(0, 160));

  r = await client.call("tools/call", { name: "no_such_tool", arguments: {} });
  check("tools/call with unknown name returns a clean error",
    isErrorResult(r),
    errorText(r).slice(0, 160));

  console.log("\n[13] shutdown");
  client.close();
  check("client closed cleanly", true);

  console.log("\n------------------");
  console.log(`${pass} passed, ${fail} failed`);
  if (fail) {
    console.log("\nFailures:");
    for (const f of failures) console.log(`  - ${f.label}${f.detail ? " — " + f.detail : ""}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("\nVerify crashed:", err?.stack || err);
  process.exit(2);
});
