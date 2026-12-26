# Install into a project

Kinetic can copy components into another vanilla HTML / CSS / JS project and keep track of what it copied. The installer is local and conservative:

- **Local and trusted only.** Files come from this Kinetic checkout (`components/<id>/` and the built `dist/tokens.css`). There is no network access, no registry URL option and no install script.
- **Explicit.** You name the project with `--project`. Kinetic writes only inside it, and only when you run `apply`.
- **Never overwrites.** It only creates missing files. A different file already at a target path is a conflict, and nothing is written. Files you edit after installing are kept.
- **Checked before writing.** Unknown or malformed ids, dependency cycles, paths outside the project, symlinks or junctions on the install path, and conflicts all stop the command before anything is written.
- **Safe to re-run.** If everything requested is already installed, `apply` writes nothing, not even the lockfile.

Run `npm run build` in the Kinetic checkout first; the installer copies the built `dist/tokens.css`.

## The workflow: discover → inspect → plan → apply → use

Replace `<kinetic>` with the path to this checkout and `<app>` with your project.

### 1. Discover

Find the right component without knowing Kinetic's names: in MCP, call `discover` with the task in plain words (see [AGENTS.md](../AGENTS.md)). Example: "a keyboard shortcut to search and run commands" → `command-palette`.

### 2. Inspect: what is installed already?

```bash
node <kinetic>/scripts/kinetic.mjs inspect --project <app>
```

```text
Project: <app>
No kinetic.lock.json: nothing installed by Kinetic yet. Use plan to see what an install would do.
```

### 3. Plan: a dry run with exact paths

```bash
node <kinetic>/scripts/kinetic.mjs plan --project <app> command-palette
```

```text
Install order (dependencies first):
  button@0.1.1 — dependency of dialog
  dialog@0.1.1 — dependency of command-palette
  command-palette@0.1.0 — requested
Files:
  create        kinetic/tokens.css
  create        kinetic/components/button/button.css
  create        kinetic/components/dialog/dialog.css
  create        kinetic/components/dialog/dialog.js
  create        kinetic/components/command-palette/command-palette.css
  create        kinetic/components/command-palette/command-palette.js
3 component(s) in dependency order; 6 file(s) to create, 0 already present, 0 modified and kept, 0 conflict(s).
```

Each file has one of four actions:

- `create`: the file is missing and will be written.
- `present`: an identical file is already there.
- `modified-kept`: you edited an installed file; it is kept.
- `conflict`: a different file is in the way. Nothing will be written until you resolve it by hand.

Add `--json` for the same plan as data. `--dir <folder>` picks a different install folder for the first install; later installs reuse the folder recorded in the lockfile.

### 4. Apply: the explicit write step

```bash
node <kinetic>/scripts/kinetic.mjs apply --project <app> command-palette
```

```text
Wrote 6 file(s) and updated kinetic.lock.json.
```

Running it again:

```text
Nothing to do: everything requested is already installed.
Wrote 0 file(s).
```

A conflict stops it (exit code 2) before anything is written:

```text
Files:
  present       kinetic/tokens.css
  create        kinetic/components/field/field.css
  create        kinetic/components/field/field.js
  create        kinetic/components/input/input.css
  conflict      kinetic/components/tag-input/tag-input.css  (a different file already exists here and Kinetic never overwrites)
  create        kinetic/components/tag-input/tag-input.js
Resolve the conflicts or errors by hand (Kinetic never overwrites); then plan again.
```

### 5. Use

Link the installed files from your page in the lockfile's order: tokens first, then each component's CSS, then its scripts as modules.

```html
<link rel="stylesheet" href="kinetic/tokens.css">
<link rel="stylesheet" href="kinetic/components/button/button.css">
<link rel="stylesheet" href="kinetic/components/dialog/dialog.css">
<link rel="stylesheet" href="kinetic/components/command-palette/command-palette.css">
<script type="module" src="kinetic/components/dialog/dialog.js"></script>
<script type="module" src="kinetic/components/command-palette/command-palette.js"></script>
```

Copy the markup from `get_component` (MCP) or the component's page in the gallery. Fonts are not copied; see [Import Styles and Fonts](import-styles.md).

## The lockfile: `kinetic.lock.json`

This is the project's inventory. Agents read it, through MCP `project_inventory` or the file itself, to learn what is already installed before adding more.

```json
{
  "lockfileVersion": 1,
  "kinetic": "0.1.0",
  "dir": "kinetic",
  "tokens": { "path": "kinetic/tokens.css", "sha256": "…" },
  "components": {
    "button": { "version": "0.1.1", "requested": false, "dependencies": [], "files": [{ "path": "kinetic/components/button/button.css", "sha256": "…" }] },
    "command-palette": { "version": "0.1.0", "requested": true, "dependencies": ["dialog"], "files": [ … ] },
    "dialog": { "version": "0.1.0", "requested": false, "dependencies": ["button"], "files": [ … ] }
  }
}
```

`requested` separates what you asked for from what came in as a dependency. The hashes let `inspect` report each file as `unchanged`, `modified` or `missing`. The lockfile has no timestamps, so a re-run that changes nothing leaves it byte-identical.

## From an agent (MCP, read-only)

Start the MCP server with the project it may read:

```json
{
  "mcpServers": {
    "kinetic": {
      "command": "node",
      "args": ["<kinetic>/mcp/server.mjs"],
      "env": { "KINETIC_PROJECT_ROOT": "<app>" }
    }
  }
}
```

- `project_inventory`: what is installed in that project, with each file's state.
- `plan_install { "ids": ["command-palette"] }`: the same dry run as the CLI `plan`, with the exact `apply` command in `next`.

There is no MCP tool that installs or writes. Applying stays a CLI step that the person runs, or approves the agent running. Without `KINETIC_PROJECT_ROOT`, both tools refuse and explain how to configure it.

## Not in this installer

Upgrading an installed component to a newer version is not supported. A changed registry file shows as a conflict, so nothing is overwritten. There is no uninstall command; delete the files and their lockfile entry by hand. Button Group / Toggle Group and a dashboard pattern are on the [roadmap](../README.md#roadmap).

## Redistribution notices

When redistributing copied Kinetic components, retain the root MIT LICENSE (copyright (c) 2026 nottherealnemo) with the copied source. Preserve every distinct upstream font/icon license copied by the installer; the project MIT license does not replace them. Public source and license: https://github.com/nottherealnemo/kinetic.
