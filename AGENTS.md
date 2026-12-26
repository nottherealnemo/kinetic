# Working with Kinetic as an agent

Read [Design quality in Kinetic](docs/design-quality.md) when composing or reviewing a screen. The registry and MCP index expose the same Kinetic-specific checks as `designGuidance`. Preserve documented variants; choose neutral defaults, semantic Lucide icons and truthful state. Label fictional sample data and verify the actual gallery route as well as full previews.

Kinetic is a vanilla HTML / CSS / JS design system served to agents by a read-only local MCP server (`mcp/server.mjs`, server name `kinetic`). You do not need to know Kinetic's component names to use it. Describe what you need and let the server tell you what exists.

## Discover first, then reuse

1. **Describe the task in plain words** and call `discover`:
   `discover { "query": "a button that opens a list of actions like rename or delete" }`.
   It searches every component and composed pattern by id, name, other names, task phrases and summary. It handles plurals, hyphens, spacing ("date picker" = "datepicker" = "Date-Pickers") and common typos. Any typo it corrected is reported in `typoCorrections`.
2. **Read the verdict:**
   - `exact`: the query is a component's name or other name. Use it.
   - `close`: the best matches for the task, each with `evidence`.
   - `ambiguous`: several entries fit about equally (e.g. "dropdown" can mean Select, Combobox or Dropdown Menu). Read `disambiguation` and choose by behaviour, not by name.
   - `missing`: nothing covers the request. `evidence` says what was searched and `alternatives` lists partial matches.
   - `total`, `returned` and `truncated` tell you whether anything was left out. If `truncated` is true, `more` says how to get the rest.
3. **Fetch exact details before writing markup.** Each match carries the call to make (`next`): `get_component { id }` for a component, `get_example { id }` for a pattern. Use only the classes, attributes, variants and tokens those return. Load every dependency the manifest lists (CSS and scripts).
4. **Prefer reuse, then composition.** Use a component as it is. If one doesn't cover the need, compose existing ones; check `recommendedWith` and the patterns (`kind: "pattern"`) for proven combinations.
5. **Check the full index before declaring a gap.** Read `get_index`, or the resource `kinetic://index`, which is never truncated. Only after that, say the piece is not in Kinetic and list the nearest alternatives. Never invent a `kx-*` class or variant.

`list_components`, `search_components` and `recommend_components` still work as before.

## Using components in a project: discover → inspect → plan → apply → use

1. **Discover** the component ids as above.
2. **Inspect** what the project already has: MCP `project_inventory` (when the server runs with `KINETIC_PROJECT_ROOT`), or `node <kinetic>/scripts/kinetic.mjs inspect --project <app>`. Reuse what is installed.
3. **Plan** a dry run: MCP `plan_install { "ids": [...] }` or the CLI `plan`. Read the dependency order, every target path and its action, and any conflicts. Nothing is written.
4. **Apply** with the CLI only: `node <kinetic>/scripts/kinetic.mjs apply --project <app> <ids>`. There is no MCP tool that writes. Run it only when the person has asked for the install (or approves it). It never overwrites a file; on a conflict it writes nothing and you resolve it by hand.
5. **Use**: link the installed CSS and scripts (tokens first) and copy the markup from `get_component`.

Details and sample output: [docs/install-into-project.md](docs/install-into-project.md).

## Near neighbours that are easy to confuse

`discover` returns a sentence for each of these. In short:

| If you want… | Use | Not |
| --- | --- | --- |
| to run an action (rename, delete) from a button | Dropdown Menu | Select |
| one value for a form field from a short fixed list | Select | Dropdown Menu |
| to type to find one value in a long list | Combobox | Select |
| several values from a known list | Multi-select | Combobox, Tag Input |
| a small exact count with − and + buttons | Number Input | Slider, Stepper |
| a one-time code or PIN, one cell per character | Code Input | Input |
| every form error listed at the top after submit | Error Summary | Alert alone |
| pressable filters that narrow a list | Filter Chip | Badge, Tag Input |
| several values the person types and can remove | Tag Input | Filter Chip |
| a label, help text and error message around a control | Field | Input |
| a plain one-line text box | Input | Field, Input Group |
| a text box with fixed text or an inline button (https://, $, Show, Copy) | Input Group | Input, Tag Input |
| rows to pick for a bulk action, sort or hide columns in a list of records | Table (`table.js`), composed in the searchable-records pattern | Checkbox alone, Tree View |
| rows that each read as one item (people, files) | List | Data Table |
| the labelled facts of one record | Description List | Data Table, List |
| what happened, or is expected, in order | Timeline | Stepper |
| to see what is on which day | Event Calendar | Date Picker |
| stacked sections, several open at once | Accordion | Tabs |
| one view at a time | Tabs | Accordion |
| how much of a task is done | Progress | Skeleton |
| a placeholder while content loads | Skeleton | Progress |
| a small panel by its button, page still usable | Popover | Dialog |
| to block the page until answered | Dialog | Popover |
| to interrupt for a destructive confirm/cancel with safe focus on Cancel | Alert Dialog | Dialog, Alert, Toast |
| the same actions on right-click or long press of a row or canvas | Context Menu | Dropdown Menu |
| File / Edit / View menus over an editor | Menubar | Navigation Menu |
| links across the top of a site, some opening a panel | Navigation Menu | Menubar, Sidebar |
| a preview of a link on hover | Hover Card | Tooltip, Popover |
| to browse and pick in nested data | Tree View | Sidebar |
| app navigation between pages | Sidebar | Tree View |

The full list is in [docs/component-index.md](docs/component-index.md), generated from the manifests.

## Icons

Kinetic draws every icon with [Lucide](https://lucide.dev), vendored and pinned in `icons/lucide/` (`lucide.json` records the package, version, integrity and each file's hash). Nothing is fetched at runtime and there is no CDN.

- **Copy the markup a component already uses** (`get_component` snippets carry it). For a new icon, take the elements from `icons/lucide/<name>.svg` verbatim and write:
  `<svg data-lucide="<name>" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">…</svg>`.
  Size with `width` / `height` (or CSS); colour comes from the control through `currentColor`. Never change the paths.
- **The control carries the name, the icon is hidden.** An icon-only button keeps its `aria-label` (or visible text), its focus ring and its tap area; the SVG is always `aria-hidden="true" focusable="false"`.
- **No stand-in glyphs.** Never use characters such as ⧉ ▤ ••• ⋯ × ‹ › ✓ as icons. Real text keeps its characters: a "W × H" separator, `<kbd>↑</kbd>` keycaps, arrows in prose.
- **New Lucide icon:** add its name to `ICONS` in `scripts/vendor-lucide.mjs` and run it against a Lucide package already on disk (`npm run vendor:lucide -- <path> --integrity <sha512>`). A component whose shipped CSS or JS contains Lucide geometry must also ship `LICENSE-lucide.txt` (a copy of `icons/lucide/LICENSE`, declared as `"type": "license"` so the installer copies it).
- `npm run test:icons` checks all of this offline; `npm run test:installer` checks a fresh install renders its icons with no network.

## Changing Kinetic itself

- Every component lives in `components/<id>/` (`manifest.json`, CSS, HTML and, where scripted, JS). Every manifest needs a `discovery` block with `aliases`, `tasks` and `neighbors`. Every example in `examples/` needs `aliases` and `tasks`.
- `npm run build` validates manifests, builds the token CSS, the registry and the discovery index. The build fails if a component can't be found by its own id, name, other names or task phrases, or if it is missing from the gallery or README.
- `npm run verify` checks the MCP server end to end, including the discovery matrix. `npm run test:browser` checks behaviour in headless Edge with a throwaway profile.
