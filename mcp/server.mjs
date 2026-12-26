#!/usr/bin/env node
/**
 * Kinetic MCP server — stdio, read-only, zero network side-effects.
 *
 * Speaks MCP protocol 2024-11-05 directly as newline-delimited JSON-RPC 2.0.
 * No dependencies required. Any MCP-compliant client (including the
 * official @modelcontextprotocol/sdk client) can drive it.
 *
 * Tools: discover, get_index (discovery, start here), list_components,
 *        search_components, get_component, list_tokens, resolve_token,
 *        recommend_components, list_examples, get_example.
 *        project_inventory, plan_install (read-only, against the project
 *        root configured by KINETIC_PROJECT_ROOT or --project <dir>).
 * Resources: kinetic://index (the full discovery index, JSON).
 */
import { createInterface } from "node:readline";
import { stdin, stdout, stderr } from "node:process";
import { readFileSync } from "node:fs";

import * as cat from "./catalog.mjs";
import { DESIGN_GUIDANCE } from "./design-guidance.mjs";
import { InstallError, inspect as inspectProject, plan as planInstall } from "../installer/core.mjs";
import { toolSchemas, validate } from "./schemas.mjs";

const PROTOCOL_VERSION = "2024-11-05";
const RESOURCE = {
  uri: "kinetic://index",
  name: "Kinetic component and pattern index",
  description: "Every shipped component and pattern with other names, task phrases, near-neighbour guidance, variants, dependencies and pointers. Generated from the canonical manifests.",
  mimeType: "application/json"
};
const SERVER_INFO = { name: "kinetic", version: JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version };

// The only project these tools may read, fixed when the server starts. There is
// deliberately no tool that writes: installing is the CLI's explicit apply step.
const argProject = process.argv.indexOf("--project");
const PROJECT_ROOT = (argProject > 0 ? process.argv[argProject + 1] : process.env.KINETIC_PROJECT_ROOT) || null;
const needProject = () => {
  if (!PROJECT_ROOT) throw userError("No project configured. Start the server with KINETIC_PROJECT_ROOT=<project dir> (or --project <dir>) to read a project's installed Kinetic components.");
  return PROJECT_ROOT;
};
const installerCall = (fn) => { try { return fn(); } catch (e) { if (e instanceof InstallError) throw userError(e.message); throw e; } };

const impls = {
  list_components: (args = {}) => {
    const list = cat.listComponents();
    return args.category ? list.filter((c) => c.category === args.category) : list;
  },
  search_components: (args) => {
    const items = cat.searchComponents(args.query, { limit: args.limit });
    return items;
  },
  get_component: (args) => {
    const c = cat.getComponent(args.id);
    if (!c) throw userError(`Unknown component "${args.id}". Call list_components for valid ids.`);
    return c;
  },
  list_tokens: (args = {}) => {
    const all = cat.listTokens();
    if (!args.layer || args.layer === "all") return all;
    return { [args.layer]: all[args.layer] };
  },
  resolve_token: (args) => {
    const r = cat.resolveToken(args.path);
    if (!r) throw userError(`Unknown token path "${args.path}". Call list_tokens to discover paths.`);
    return r;
  },
  recommend_components: (args) => cat.recommendComponents(args.task, { limit: args.limit }),
  list_examples: () => cat.listExamples(),
  discover: (args) => cat.discover(args.query, { limit: args.limit, kind: args.kind }),
  get_index: (args = {}) => cat.getIndex(args.kind),
  project_inventory: () => installerCall(() => inspectProject(needProject())),
  plan_install: (args) => installerCall(() => planInstall(needProject(), args.ids)),
  get_example: (args) => {
    const e = cat.getExample(args.id);
    if (!e) throw userError(`Unknown example "${args.id}".`);
    return e;
  }
};

/* -------- JSON-RPC glue -------- */

const JSON_RPC_ERRORS = {
  PARSE_ERROR:      -32700,
  INVALID_REQUEST:  -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS:   -32602,
  INTERNAL_ERROR:   -32603
};

class UserError extends Error { constructor(m) { super(m); this.name = "UserError"; } }
const userError = (m) => new UserError(m);

function send(message) { stdout.write(JSON.stringify(message) + "\n"); }
function reply(id, result) { send({ jsonrpc: "2.0", id, result }); }
function fail(id, code, message, data) {
  send({ jsonrpc: "2.0", id, error: { code, message, ...(data ? { data } : {}) } });
}
function toolError(message) {
  return { isError: true, content: [{ type: "text", text: message }] };
}

function handle(req) {
  if (req.jsonrpc !== "2.0") return fail(req.id ?? null, JSON_RPC_ERRORS.INVALID_REQUEST, "jsonrpc must be '2.0'");
  const { id, method, params } = req;
  const isNotification = id === undefined || id === null;

  try {
    switch (method) {
      case "initialize":
        return reply(id, {
          protocolVersion: PROTOCOL_VERSION,
          serverInfo: SERVER_INFO,
          capabilities: { tools: { listChanged: false }, resources: { listChanged: false } },
          instructions:
            "Read-only access to the Kinetic design system (vanilla HTML/CSS/JS components and composed patterns). " +
            "Discover first, then reuse: " +
            "(1) describe the task in plain words and call discover — you do not need to know Kinetic's names; " +
            "(2) read its verdict: exact or close → fetch details; ambiguous → read disambiguation and choose by behaviour; " +
            "missing → read the evidence and alternatives; " +
            "(3) fetch exact details with get_component or get_example (each match carries the call) before writing markup; " +
            "(4) prefer using a component as-is, then composing existing components or a pattern; " +
            "(5) before declaring a gap, read the full index (get_index or resource kinetic://index). " +
            "resolve_token gives token values; list_components, search_components and recommend_components remain available. " +
            "To use components in a project: project_inventory shows what is installed there, plan_install is a dry run " +
            "(exact paths, dependency order, conflicts); the person then runs the CLI apply step it names. " +
            DESIGN_GUIDANCE.summary + " Read docs/design-quality.md and get_index.designGuidance for composition checks. " +
            "No network, no secrets, no writes."
        });
      case "resources/list":
        return reply(id, { resources: [RESOURCE] });
      case "resources/read": {
        if (params?.uri !== RESOURCE.uri) return fail(id, JSON_RPC_ERRORS.INVALID_PARAMS, `Unknown resource "${params?.uri}". Call resources/list.`);
        return reply(id, { contents: [{ uri: RESOURCE.uri, mimeType: RESOURCE.mimeType, text: JSON.stringify(cat.getIndex(), null, 2) }] });
      }
      case "notifications/initialized":
      case "initialized":
        return;
      case "ping":
        return reply(id, {});
      case "tools/list":
        return reply(id, {
          tools: Object.entries(toolSchemas).map(([name, def]) => ({
            name, description: def.description, inputSchema: def.inputSchema
          }))
        });
      case "tools/call": {
        const name = params?.name;
        const args = params?.arguments ?? {};
        const impl = impls[name];
        const schema = toolSchemas[name];
        if (!impl || !schema) {
          return reply(id, toolError(`Unknown tool "${name}". Call tools/list for valid names.`));
        }
        const v = validate(schema.inputSchema, args);
        if (!v.ok) return reply(id, toolError(`Invalid arguments: ${v.error}`));
        const result = impl(args);
        const out = { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
        // Newer clients can read objects directly; older ones use the text.
        if (result && typeof result === "object" && !Array.isArray(result)) out.structuredContent = result;
        return reply(id, out);
      }
      default:
        if (isNotification) return;
        return fail(id, JSON_RPC_ERRORS.METHOD_NOT_FOUND, `Unknown method "${method}".`);
    }
  } catch (e) {
    if (isNotification) {
      stderr.write(`[kinetic-mcp] notification handler threw: ${e?.stack ?? e}\n`);
      return;
    }
    if (e instanceof UserError) return reply(id, toolError(e.message));
    return fail(id, JSON_RPC_ERRORS.INTERNAL_ERROR, "Internal error", { detail: e?.message ?? String(e) });
  }
}

/* -------- stdio loop -------- */

const rl = createInterface({ input: stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  const s = line.trim();
  if (!s) return;
  let msg;
  try { msg = JSON.parse(s); }
  catch { return fail(null, JSON_RPC_ERRORS.PARSE_ERROR, "Invalid JSON"); }
  if (Array.isArray(msg)) for (const m of msg) handle(m);
  else handle(msg);
});
rl.on("close", () => process.exit(0));

stderr.write(`[kinetic-mcp] ready — stdio, protocol ${PROTOCOL_VERSION}\n`);
