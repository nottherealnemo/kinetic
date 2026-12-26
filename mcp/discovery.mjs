/**
 * Discovery — one index over every shipped component and composed pattern,
 * built from the canonical manifests (components/<id>/manifest.json) and
 * examples (examples/<id>.json), plus a matcher that takes everyday phrasing.
 *
 * Used by the MCP server (discover, get_index, kinetic://index) and by the
 * build (dist/discovery-index.json, docs/component-index.md, parity checks).
 * Pure functions, no I/O.
 *
 * Matching rules:
 *  - text is lower-cased; hyphens, underscores, slashes and punctuation become
 *    spaces; simple plurals are folded (menus → menu, categories → category);
 *  - "date picker", "date-picker" and "datepicker" are the same (spacing is
 *    ignored when a whole name or alias is compared);
 *  - a few fixed phrases ("call to action", "are you sure") count as one word,
 *    so their parts do not match unrelated requests ("video calling");
 *  - a word that is not in the index vocabulary is read as the closest word
 *    within 1 edit (2 for words of 7+ letters), and that is reported;
 *  - every entry is scored; nothing above the cut-off is dropped silently —
 *    the result says how many matched, how many were returned and how to get
 *    the rest.
 */

export const INDEX_VERSION = "1";
import { DESIGN_GUIDANCE } from "./design-guidance.mjs";

const STOP = new Set([
  "a", "an", "the", "to", "and", "or", "of", "for", "with", "on", "in", "into", "at", "by", "from", "my", "our", "your",
  "please", "let", "lets", "me", "i", "we", "you", "they", "want", "need", "needs", "build", "make", "start", "have", "like", "this",
  "that", "these", "those", "it", "its", "be", "is", "are", "as", "so", "can", "could", "should", "would", "will", "some",
  "something", "thing", "things", "way", "use", "using", "people", "person", "user", "users", "someone", "component", "components",
  "ui", "element", "widget", "page", "screen", "app", "kinetic", "how", "do", "does", "what", "which", "where", "when",
  "show", "shows", "showing", "display", "add", "create", "get", "give", "also", "very", "just", "one", "there", "their", "them"
]);

/**
 * Fixed phrases whose words mean something else on their own. Each is read as
 * one word, so "video calling" does not match the "call" in "call to action",
 * the "group" of a group call is not Input Group or Radio Group, "several people"
 * is a head count rather than several values to pick, and "make sure" does not
 * match the "sure" in "are you sure".
 */
const FIXED_PHRASES = [
  // Peer messaging is distinct from the assistant conversation components.
  [/\blive chat with (?:another|a|other) person\b/g, "peermessaging", 3],
  // [pattern, the one word it becomes, how many meaningful words it stands for]
  [/\bcalls? to actions?\b/g, "calltoaction", 2],
  [/\b(?:group )?video (?:calls?|calling|chats?)\b|\bgroup (?:calls?|calling)\b/g, "videocall", 2],
  [/\b(?:several|many|multiple) (?:people|persons|participants)\b/g, "people", 1], // "people" is a stop word
  [/\bare you sure\b/g, "areyousure", 1],
  // Where focus lands first (dialogs, editors), not a person's "initials" (Avatar).
  [/\binitial (?:keyboard )?focus\b/g, "initialfocus", 2]
];

/** Lower-case, turn separators and punctuation into spaces, collapse runs. */
export function normalize(text) {
  let out = String(text ?? "")
    .toLowerCase()
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[⌘]/g, " cmd ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  for (const [re, word] of FIXED_PHRASES) out = out.replace(re, word);
  return out;
}

/**
 * Fold plurals and common verb endings so "menus" matches "menu" and
 * "typing" / "typed" / "types" match "type". Both the index and the query go
 * through the same function, so stems only need to agree, not be words.
 */
export function stem(word) {
  if (word.length <= 3) return word;
  let w = word;
  if (/ies$/.test(w) && w.length > 4) w = w.slice(0, -3) + "y";
  else if (/(ches|shes|sses|xes|zzes)$/.test(w)) w = w.slice(0, -2);
  else if (/s$/.test(w) && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  if (w.length > 5 && /ing$/.test(w)) w = w.slice(0, -3);
  else if (w.length > 5 && /tion$/.test(w)) w = w.slice(0, -3); // deletion → delet, as delete / deleting
  else if (w.length > 4 && /ed$/.test(w)) w = w.slice(0, -2);
  if (w.length > 3 && /e$/.test(w)) w = w.slice(0, -1);
  if (w.length > 3 && /(.)\1$/.test(w) && !/(ll|ss|ff|zz)$/.test(w)) w = w.slice(0, -1); // dropp(ed) → drop
  return w;
}

const words = (text) => normalize(text).split(" ").filter(Boolean).map(stem);
const meaningful = (text) => normalize(text).split(" ").filter((w) => w && !STOP.has(w)).map(stem);
const joined = (text) => normalize(text).replace(/ /g, "");
/** Spacing- and plural-insensitive form: "Date Pickers" → "datpicker", same as "date-picker". */
const folded = (text) => words(text).join("");

/** Damerau–Levenshtein distance, stopping early past `max`. */
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      rowMin = Math.min(rowMin, d[i][j]);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length][b.length];
}

/* ------------------------------------------------------------------ */
/* Index                                                               */
/* ------------------------------------------------------------------ */

/**
 * Build the discovery index from raw manifests and examples.
 * Every entry keeps pointers to where the full details live.
 */
export function buildIndex(manifests, examples) {
  const components = Object.values(manifests).sort((a, b) => a.id.localeCompare(b.id)).map((m) => ({
    kind: "component",
    id: m.id,
    name: m.name,
    category: m.category,
    summary: m.summary,
    aliases: m.discovery?.aliases ?? [],
    tasks: m.discovery?.tasks ?? [],
    tags: m.tags ?? [],
    neighbors: m.discovery?.neighbors ?? [],
    variants: Object.fromEntries(Object.entries(m.variants ?? {}).map(([k, v]) => [k, { values: v.values ?? [], default: v.default ?? null }])),
    props: Object.keys(m.props ?? {}),
    events: Object.keys(m.events ?? {}),
    dependencies: m.dependencies?.components ?? [],
    recommendedWith: m.recommendedWith ?? [],
    usedInPatterns: Object.values(examples).filter((e) => (e.uses ?? []).includes(m.id)).map((e) => e.id).sort(),
    examples: (m.examples ?? []).map((e) => e.title),
    pointers: {
      details: { tool: "get_component", arguments: { id: m.id } },
      files: (m.files ?? []).map((f) => f.path),
      gallery: `/gallery/#/components/${m.id}`
    }
  }));
  const patterns = Object.values(examples).sort((a, b) => a.id.localeCompare(b.id)).map((e) => ({
    kind: "pattern",
    id: e.id,
    name: e.title,
    summary: e.summary,
    aliases: e.discovery?.aliases ?? [],
    tasks: e.discovery?.tasks ?? [],
    uses: e.uses ?? [],
    pointers: {
      details: { tool: "get_example", arguments: { id: e.id } },
      files: [`examples/${e.id}.json`],
      gallery: `/gallery/#/patterns/${e.id}`
    }
  }));
  return {
    name: "kinetic",
    indexVersion: INDEX_VERSION,
    description: "Every shipped Kinetic component and composed pattern, with other names people use, everyday task phrases, how to choose between near neighbours, variants, dependencies and where to fetch full details. Generated from the canonical manifests.",
    counts: { components: components.length, patterns: patterns.length },
    workflow: WORKFLOW,
    designGuidance: DESIGN_GUIDANCE,
    components,
    patterns
  };
}

export const WORKFLOW = [
  "1. Describe the task in plain words and call discover (it searches every component and pattern, including other names and typos).",
  "2. Read the verdict: exact or close → fetch details; ambiguous → read the disambiguation and pick; missing → read the evidence and alternatives.",
  "3. Fetch exact details with get_component / get_example (the pointer in each match) before writing markup.",
  "4. Prefer using a component as-is, then composing existing ones (see patterns and recommendedWith).",
  "5. Before declaring a gap, check the full index (get_index or the kinetic://index resource); only then build something new."
];

/* ------------------------------------------------------------------ */
/* Matcher                                                             */
/* ------------------------------------------------------------------ */

function prepare(index) {
  if (index.__prepared) return index.__prepared;
  const entries = [...index.components, ...index.patterns].map((e) => {
    const names = [e.id, e.name, ...e.aliases];
    return {
      e,
      names,
      nameJoined: names.map(folded),
      idName: new Set([...words(e.id), ...words(e.name)]),
      alias: new Set(e.aliases.flatMap(words)),
      tag: new Set((e.tags ?? []).flatMap(words)),
      tasks: e.tasks.map((t) => new Set(meaningful(t))),
      taskWords: new Set(e.tasks.flatMap(meaningful)),
      summary: new Set(words(e.summary))
    };
  });
  const vocab = new Set();
  for (const x of entries) for (const set of [x.idName, x.alias, x.tag, ...x.tasks]) for (const w of set) vocab.add(w);
  // Rare words tell entries apart; words most entries share ("button", "list") count less.
  const df = new Map();
  for (const x of entries) {
    const bag = new Set([...x.idName, ...x.alias, ...x.tag, ...x.tasks.flatMap((t) => [...t]), ...x.summary]);
    for (const w of bag) df.set(w, (df.get(w) ?? 0) + 1);
  }
  // A fixed phrase weighs as much as the meaningful words it stands for.
  const phraseWords = new Map(FIXED_PHRASES.map(([, word, n]) => [stem(word), n]));
  const weight = (w) => (1 + Math.log(entries.length / (df.get(w) ?? 0.5))) * (phraseWords.get(w) ?? 1);
  const prepared = { entries, vocab, weight };
  Object.defineProperty(index, "__prepared", { value: prepared, enumerable: false });
  return prepared;
}

/** Map each query word to itself or its closest index word (typos). */
function correct(tokens, vocab) {
  const fixes = [];
  const out = tokens.map((w) => {
    if (vocab.has(w) || w.length < 4 || /^\d+$/.test(w)) return w;
    // Conservative: same first letter; 4-letter words only for swapped letters
    // ("veiw"), 1 edit up to 6 letters, 2 edits from 7. Real words like "star"
    // or "draw" are left alone rather than turned into index words.
    const max = w.length >= 7 ? 2 : 1;
    let best = null, bestD = max + 1;
    for (const v of vocab) {
      if (v[0] !== w[0] || Math.abs(v.length - w.length) > max) continue;
      if (w.length === 4 && [...v].sort().join("") !== [...w].sort().join("")) continue;
      const d = distance(w, v, max);
      if (d < bestD || (d === bestD && best && v < best)) { best = v; bestD = d; }
    }
    if (best && bestD <= max) { fixes.push({ typed: w, readAs: best }); return best; }
    return w;
  });
  return { tokens: out, fixes };
}

function scoreEntry(x, q) {
  let score = 0;
  const evidence = [];
  const matched = new Set();
  // Whole names and aliases, ignoring spacing and hyphens ("date picker" = "datepicker").
  let exact = false;
  for (let i = 0; i < x.names.length; i++) {
    const n = x.nameJoined[i];
    if (!n) continue;
    if (n === q.joined) { exact = true; evidence.unshift(`${i === 0 ? "id" : i === 1 ? "name" : "alias"} "${x.names[i]}" equals the query`); score += 40; break; }
  }
  if (!exact) {
    let phraseHits = 0;
    for (let i = 0; i < x.names.length; i++) {
      const n = x.nameJoined[i];
      const len = words(x.names[i]).length;
      if (n.length >= 4 && len >= 1 && q.runs.has(n)) {
        phraseHits++; score += len > 1 ? 9 : 6;
        evidence.push(`${i === 0 ? "id" : i === 1 ? "name" : "alias"} "${x.names[i]}" appears in the query`);
        for (const w of words(x.names[i])) matched.add(w);
        if (phraseHits >= 2) break;
      }
    }
  }
  const wt = q.weight;
  for (const w of q.tokens) {
    if (x.idName.has(w)) { score += 4 * wt(w); matched.add(w); }
    else if (x.alias.has(w)) { score += 3 * wt(w); matched.add(w); }
    else if (x.tag.has(w) || x.taskWords.has(w)) { score += 2 * wt(w); matched.add(w); }
    else if (x.summary.has(w)) { score += 1 * wt(w); matched.add(w); }
  }
  // Task phrases: weighted share of the query found in the best-matching phrase.
  const total = q.tokens.reduce((s, w) => s + wt(w), 0);
  let bestTask = 0, bestTaskIdx = -1;
  x.tasks.forEach((t, i) => {
    const ratio = total ? q.tokens.filter((w) => t.has(w)).reduce((s, w) => s + wt(w), 0) / total : 0;
    if (ratio > bestTask) { bestTask = ratio; bestTaskIdx = i; }
  });
  if (bestTaskIdx >= 0 && bestTask > 0) {
    score += bestTask * 16;
    for (const w of q.tokens) if (x.tasks[bestTaskIdx].has(w)) matched.add(w);
    if (bestTask >= 0.3) evidence.push(`task "${x.e.tasks[bestTaskIdx]}"`);
  }
  // Every query word appears in the id or name ("dropdown" in Dropdown Menu).
  // or the whole query, run together, starts or ends a name ("drop down" → Dropdown Menu).
  const nameHit = (q.tokens.length > 0 && q.tokens.every((w) => x.idName.has(w))) ||
    (q.joined.length >= 4 && x.nameJoined.slice(0, 2).some((n) => n !== q.joined && (n.startsWith(q.joined) || n.endsWith(q.joined))));
  if (nameHit && !exact) { score += 12; evidence.push(`the query is part of the name "${x.e.name}"`); }
  const coverage = total ? q.tokens.filter((w) => matched.has(w)).reduce((s, w) => s + wt(w), 0) / total : 0;
  const wordHits = q.tokens.filter((w) => matched.has(w));
  if (wordHits.length) evidence.push(`matched words: ${[...new Set(wordHits)].join(", ")}`);
  return { matched, score: Math.round(score), exact, exactKind: exact ? evidence[0].split(" ")[0] : null, nameHit, named: exact || evidence.some((e) => e.endsWith("appears in the query")), coverage, evidence };
}

/**
 * Score every entry (or every entry of one kind) against a query, best first.
 * discover() decides verdicts from this; recommend_components reuses it.
 */
export function rank(index, query, kind = "all") {
  const { entries, vocab, weight } = prepare(index);
  const first = correct(meaningful(query), vocab);
  // A misspelt fixed phrase is still that phrase: respell the corrected words
  // and read the query again, so "inital focus" is "initial focus", never the
  // lone word "initial" (Avatar's "initials").
  const typo = new Map(first.fixes.map((f) => [f.typed, f.readAs]));
  const respelled = normalize(query).split(" ").map((w) => typo.get(stem(w)) ?? w).join(" ");
  const phrased = typo.size > 0 && normalize(respelled) !== respelled;
  const { tokens, fixes } = phrased ? { tokens: correct(meaningful(respelled), vocab).tokens, fixes: first.fixes } : first;
  // Every run of consecutive query words, joined, so a name or other name
  // "appears in the query" only on word boundaries ("card" is not in "discard"),
  // with or without spaces ("drop down" / "dropdown"), stop words included
  // ("are you sure").
  const fixed = new Map(fixes.map((f) => [f.typed, f.readAs]));
  const all = words(phrased ? respelled : query).map((w) => fixed.get(w) ?? w);
  const runs = new Set();
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j <= Math.min(all.length, i + 6); j++) runs.add(all.slice(i, j).join(""));
  const q = { tokens: [...new Set(tokens)], joined: folded(query), joinedTokens: tokens.join(""), runs, weight };
  // Also compare the corrected whole query, so "acordion" is an exact hit.
  const correctedJoined = tokens.join("");

  const pool = entries.filter((x) => kind === "all" || x.e.kind === kind);
  const scored = [];
  for (const x of pool) {
    let r = scoreEntry(x, q);
    if (!r.exact && correctedJoined && correctedJoined !== q.joined) {
      const r2 = scoreEntry(x, { ...q, joined: correctedJoined });
      if (r2.exact) r = r2;
    }
    // A pattern is a whole screen; for a building-block task the component should
    // come first, so patterns need a clearly better match to outrank one.
    if (x.e.kind === "pattern" && !r.exact) r = { ...r, score: Math.round(r.score * 0.8) };
    scored.push({ x, ...r });
  }
  scored.sort((a, b) => b.score - a.score || b.coverage - a.coverage || a.x.e.id.localeCompare(b.x.e.id));

  return { q, fixes, scored };
}

/**
 * Search every component and pattern for a task or name.
 * Returns a verdict (exact | close | ambiguous | missing), ranked matches with
 * evidence and the tool call to fetch details, near-neighbour guidance, and
 * full accounting of what was searched and what was left out.
 */
export function discover(index, query, { limit = 8, kind = "all" } = {}) {
  const { q, fixes, scored } = rank(index, query, kind);
  const searched = { components: index.counts.components, patterns: index.counts.patterns, fields: ["id", "name", "aliases", "tags", "task phrases", "summary"] };

  const top = scored[0];
  // Relevant: a whole-name hit, or most of the request covered with a real score.
  const relevant = scored.filter((s) => s.exact || s.nameHit ||
    (s.coverage >= 0.5 && s.score >= 10) || (s.coverage >= 0.3 && s.score >= 28) || (top && s.coverage >= 0.4 && s.score >= Math.max(10, top.score * 0.6)));
  // When nothing is relevant, offer a partial match only on evidence: its id, name
  // or another name appears in the request, or two or more request words found in
  // its name, other names, tags or task phrases cover at least a quarter of the
  // request. One shared word ("team", "live", "view"), or words found only in a
  // summary, say nothing about whether it helps.
  const total = q.tokens.reduce((n, w) => n + q.weight(w), 0);
  const described = (s) => q.tokens.filter((w) => s.matched.has(w) && (s.x.idName.has(w) || s.x.alias.has(w) || s.x.tag.has(w) || s.x.taskWords.has(w)));
  const evidenced = (s) => {
    if (s.named) return true;
    const d = described(s);
    return d.length >= 2 && total > 0 && d.reduce((n, w) => n + q.weight(w), 0) / total >= 0.25;
  };
  const loose = scored.filter((s) => !relevant.includes(s) && s.score >= 3);
  const weak = loose.filter(evidenced).slice(0, 5);

  const asMatch = (s) => ({
    kind: s.x.e.kind,
    id: s.x.e.id,
    name: s.x.e.name,
    match: s.exact ? "exact" : "close",
    score: s.score,
    coverage: Number(s.coverage.toFixed(2)),
    summary: s.x.e.summary,
    evidence: s.evidence,
    next: s.x.e.pointers.details
  });

  let verdict;
  const disambiguation = [];
  const [a, b] = relevant;
  if (!a) verdict = "missing";
  else if (a.exact && (a.exactKind !== "alias" || !relevant.some((s) => s !== a && (s.nameHit || s.exact)))) verdict = "exact";
  else if (a.exact) verdict = "ambiguous"; // an alias of one entry is the name of another ("dropdown")
  else verdict = b && b.x.e.kind === a.x.e.kind && b.score >= a.score * 0.85 ? "ambiguous" : "close";
  // Near-neighbour guidance among the returned components (always included when present).
  const shown = relevant.slice(0, limit);
  const shownIds = new Set(shown.map((s) => s.x.e.id));
  for (const s of shown) {
    for (const n of s.x.e.neighbors ?? []) {
      if (!shownIds.has(n.id) && s !== shown[0]) continue;
      const key = [s.x.e.id, n.id].sort().join("|");
      if (disambiguation.some((d) => d.key === key)) continue;
      disambiguation.push({ key, between: [s.x.e.id, n.id], choose: n.choose });
    }
  }

  const result = {
    query,
    understoodAs: q.tokens,
    unmatched: q.tokens.filter((w) => !scored.some((s) => s.matched?.has(w))),
    typoCorrections: fixes,
    verdict,
    searched,
    total: relevant.length,
    returned: shown.length,
    truncated: relevant.length > shown.length,
    matches: shown.map(asMatch),
    disambiguation: disambiguation.map(({ key, ...d }) => d)
  };
  if (result.truncated) result.more = `${relevant.length - shown.length} more matched; call discover again with limit=${relevant.length} or read get_index for the full list.`;
  if (verdict === "ambiguous") result.note = "Several entries fit about equally. Read disambiguation and pick by behaviour, not name.";
  if (verdict === "missing") {
    result.evidence = `Searched all ${searched.components} components and ${searched.patterns} patterns (${searched.fields.join(", ")}). ` +
      (weak.length ? `Nothing covered enough of the request; the nearest partial matches are listed under alternatives.`
        : loose.length ? `Only scattered words matched (${[...new Set(loose.flatMap((s) => q.tokens.filter((w) => s.matched.has(w))))].join(", ")}); no entry is named in the request or covers enough of it, so no alternatives are offered.`
        : `No entry matched any of: ${q.tokens.join(", ") || "(no meaningful words)"}.`);
    result.alternatives = weak.map((s) => ({ ...asMatch(s), match: "partial" }));
    result.note = "Not shipped. Before building something new, check get_index, then compose existing components where they cover part of the need.";
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* Markdown page for docs/component-index.md                           */
/* ------------------------------------------------------------------ */

export function indexMarkdown(index) {
  const lines = [
    "# Component and pattern index",
    "",
    "<!-- Generated by scripts/build-discovery.mjs from the component manifests and examples. Do not edit by hand; run npm run build. -->",
    "",
    `Every shipped component (${index.counts.components}) and composed pattern (${index.counts.patterns}), with the other names people use for them and how to choose between near neighbours. Agents can read the same data as JSON with the MCP \`get_index\` tool or the \`kinetic://index\` resource, and search it with \`discover\`.`,
    "",
    "## How to find the right piece",
    "",
    ...index.workflow.map((s) => s),
    "",
    "## Components",
    "",
    ...index.components.map((c) => `- **${c.name}** (\`${c.id}\`). Also called: ${c.aliases.join(", ")}. Use it to: ${c.tasks.join("; ")}. Not the same as: ${c.neighbors.map((n) => n.id).join(", ")}.`),
    "",
    "## Patterns",
    "",
    ...index.patterns.map((p) => `- **${p.name}** (\`${p.id}\`). Also called: ${p.aliases.join(", ")}. Use it to: ${p.tasks.join("; ")}. Composes: ${p.uses.join(", ")}.`),
    "",
    "## Choosing between neighbours",
    "",
    ...index.components.flatMap((c) => c.neighbors.map((n) => `- **${c.name} vs ${index.components.find((x) => x.id === n.id)?.name ?? n.id}:** ${n.choose}`)),
    ""
  ];
  return lines.join("\n");
}
