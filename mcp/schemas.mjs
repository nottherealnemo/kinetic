/**
 * Input-schema definitions for each tool, plus a tiny JSON-Schema validator.
 * Zero dependencies so the server runs without an install.
 */

export const toolSchemas = {
  list_components: {
    description: "List every component in the Kinetic catalog. Returns an array of compact records (id, name, category, summary, tags, dependencies). Optionally filter by category. To find the right component for a task without knowing Kinetic's names, call discover first.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        category: { type: "string" }
      }
    }
  },
  search_components: {
    description: "Case-insensitive keyword search over id, name, summary, tags, other names (aliases) and category. Every word must appear. Returns ranked matches as an array. For everyday phrasing, typos and near-neighbour guidance, use discover instead.",
    inputSchema: {
      type: "object",
      required: ["query"],
      additionalProperties: false,
      properties: {
        query: { type: "string", minLength: 1 },
        limit: { type: "integer", minimum: 1, maximum: 50 }
      }
    }
  },
  get_component: {
    description: "Return the full manifest for one component: variants, props, dependencies, token usage, examples, do/don't and accessibility notes.",
    inputSchema: {
      type: "object",
      required: ["id"],
      additionalProperties: false,
      properties: { id: { type: "string" } }
    }
  },
  list_tokens: {
    description: "Return all primitive, semantic (light + dark) and component tokens as a single map. Pass layer to restrict to one group.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        layer: { type: "string", enum: ["primitive", "semantic", "component", "all"] }
      }
    }
  },
  resolve_token: {
    description: "Resolve one token path to its value, CSS custom-property name and layer. For semantic tokens, returns both light and dark values.",
    inputSchema: {
      type: "object",
      required: ["path"],
      additionalProperties: false,
      properties: { path: { type: "string", minLength: 1 } }
    }
  },
  recommend_components: {
    description: "Given a short task description, return the best-fit Kinetic components ranked, with a reason each. Never invents components. discover gives a verdict (exact / close / ambiguous / missing) with evidence, covers patterns too, and is the recommended first call.",
    inputSchema: {
      type: "object",
      required: ["task"],
      additionalProperties: false,
      properties: {
        task:  { type: "string", minLength: 1 },
        limit: { type: "integer", minimum: 1, maximum: 10 }
      }
    }
  },
  list_examples: {
    description: "List composed examples that show multiple components used together.",
    inputSchema: { type: "object", additionalProperties: false, properties: {} }
  },
  discover: {
    description: "START HERE. Describe what you need in plain words (\"a button that opens a list of actions\", \"collapsible FAQ\", \"datepicker\"); no Kinetic names needed. Searches every component and composed pattern by id, name, other names, everyday task phrases and summary, folding plurals, hyphens, spacing and common typos. Returns a verdict — exact, close, ambiguous or missing — with ranked matches, the evidence for each, how to choose between near neighbours, the tool call that fetches full details, and counts of what was searched and whether anything was left out. A missing verdict lists the nearest partial matches; check get_index before building something new.",
    inputSchema: {
      type: "object",
      required: ["query"],
      additionalProperties: false,
      properties: {
        query: { type: "string", minLength: 1 },
        kind:  { type: "string", enum: ["all", "component", "pattern"] },
        limit: { type: "integer", minimum: 1, maximum: 50 }
      }
    }
  },
  get_index: {
    description: "Return the complete discovery index: every component and pattern with other names, task phrases, near-neighbour guidance, variants, props, dependencies, patterns that use it, and pointers to details, files and gallery. Never truncated. Read it before declaring that Kinetic has no component for a need. Same data as the kinetic://index resource.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: { kind: { type: "string", enum: ["all", "components", "patterns"] } }
    }
  },
  project_inventory: {
    description: "Read-only. What Kinetic has installed in the configured project (KINETIC_PROJECT_ROOT): components, versions, whether each installed file is unchanged, modified or missing, from kinetic.lock.json. Check this before planning an install so you reuse what is there.",
    inputSchema: { type: "object", additionalProperties: false, properties: {} }
  },
  plan_install: {
    description: "Read-only dry run of installing components into the configured project: dependency order, versions, every target path with its action (create / present / modified-kept / conflict) and any errors. Writes nothing. Kinetic never overwrites files; if ok is true, the person applies it with the CLI command in `next`. Find ids with discover first.",
    inputSchema: {
      type: "object",
      required: ["ids"],
      additionalProperties: false,
      properties: { ids: { type: "array", items: { type: "string", minLength: 1 }, minItems: 1, maxItems: 40 } }
    }
  },
  get_example: {
    description: "Return a single composed example by id — its HTML snippet and the components it uses.",
    inputSchema: {
      type: "object",
      required: ["id"],
      additionalProperties: false,
      properties: { id: { type: "string" } }
    }
  }
};

/**
 * Minimal JSON-Schema validator for the subset we use.
 * Returns { ok: true } or { ok: false, error: string }.
 */
export function validate(schema, value) {
  return validateOne("args", schema, value);
}

function validateOne(at, schema, value) {
  if (schema.type === "object") {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      return err(at, `must be an object, got ${describe(value)}`);
    }
    for (const r of schema.required ?? []) {
      if (!(r in value)) return err(at, `missing required property "${r}"`);
    }
    if (schema.additionalProperties === false) {
      for (const k of Object.keys(value)) {
        if (!(schema.properties ?? {})[k]) return err(at, `unknown property "${k}"`);
      }
    }
    for (const [k, sub] of Object.entries(schema.properties ?? {})) {
      if (value[k] === undefined) continue;
      const r = validateOne(`${at}.${k}`, sub, value[k]);
      if (!r.ok) return r;
    }
    return { ok: true };
  }
  if (schema.type === "string") {
    if (typeof value !== "string") return err(at, `must be a string, got ${describe(value)}`);
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      return err(at, `must be at least ${schema.minLength} characters`);
    }
    if (schema.enum && !schema.enum.includes(value)) {
      return err(at, `must be one of ${JSON.stringify(schema.enum)}`);
    }
  } else if (schema.type === "array") {
    if (!Array.isArray(value)) return err(at, `must be an array, got ${describe(value)}`);
    if (schema.minItems !== undefined && value.length < schema.minItems) return err(at, `must have at least ${schema.minItems} item(s)`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) return err(at, `must have at most ${schema.maxItems} items`);
    for (let i = 0; i < value.length; i++) {
      const r = validateOne(`${at}[${i}]`, schema.items ?? {}, value[i]);
      if (!r.ok) return r;
    }
  } else if (schema.type === "integer") {
    if (!Number.isInteger(value)) return err(at, `must be an integer, got ${describe(value)}`);
    if (schema.minimum !== undefined && value < schema.minimum) return err(at, `must be >= ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) return err(at, `must be <= ${schema.maximum}`);
  }
  return { ok: true };
}

const describe = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);
const err = (at, msg) => ({ ok: false, error: `${at} ${msg}` });
