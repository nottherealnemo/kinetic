# Troubleshooting

## Server-side

### `npm run verify` fails with "dist/tokens.json missing"

You haven't built yet, or the build was deleted. Run `npm run build` from the project root.

### `npm run build` fails with "token X is neither semantic, primitive nor component"

A component manifest references a token path that doesn't exist. Open `components/<id>/manifest.json`, look at `dependencies.tokens`, and either add the token to the appropriate file under `tokens/`, or fix the reference.

### Agent reports the MCP server "exited unexpectedly"

- **Node too old.** `node --version` must be 22+.
- **Node not on PATH for the MCP spawner.** When registering, pass an absolute path to `node.exe` instead of just `node`:

  ```powershell
  $node = (Get-Command node.exe).Source
  $server = (Resolve-Path "$HOME\Documents\Kinetic-Design-System\mcp\server.mjs").Path
  claude mcp add --transport stdio --scope local kinetic -- "$node" "$server"
  ```

### Agent says "server not found" under `/mcp`

You registered the server in a different project. `--scope local` ties it to the project directory you were in. `claude mcp get kinetic` confirms the current project's registration; if it prints nothing, re-add it in this project.

## Gallery

### Blank page on first load

Open DevTools → Network. If `dist/registry.json` returns 404, run `npm run build`. If `gallery.js` fails to parse, you edited the file and broke syntax — revert and retry.

### Preview iframes grow continuously

Fixed in this version. If it returns, the regression is in `gallery/preview.js` or `gallery/preview.html`: `preview.html`'s body must **not** have `min-height: 100vh`, and `preview.js` must measure `#stage`'s intrinsic height, not the viewport.

### Search input renders at a different size from Email / Password

Fixed. Cause: `<input type="search">` carries WebKit's native rounded-pill styling. The fix is `appearance: none; -webkit-appearance: none;` on `.kx-input`. If a new input type looks different, add `appearance: none` to that control.

### Dark theme stays stuck on Light

The theme is persisted in `localStorage` under `kinetic.theme`. Clear it in DevTools → Application → Local Storage, or append `?theme=dark` to the URL before the hash: `http://localhost:4173/?theme=dark#/components/button`.

### Deep link hash reloads to overview

The SPA parses `location.hash` on boot. If reload lands on overview, the hash was lost — most often because the URL has a trailing `?query` that your router isn't stripping. The current `parseRoute` strips query strings from the hash; if you forked it, replicate that step.

## Composition

### Agent invents a variant Kinetic doesn't have

Send it back to the component manifest: `get_component { "id": "<the component>" }`. The `variants` object is authoritative — anything not listed there isn't supported. Ask the agent to cite the manifest field it's reading.

### Agent uses `kx-field-label` without wrapping in `kx-field`

The label is a child of the wrapper and inherits layout from it. Every input, select, textarea story in the gallery demonstrates the required pairing.

### Agent writes unreadable text on accent surfaces

`color.accent.fg` is paired with `color.accent.bg` for a reason — the pair survives WCAG AA. Use the documented foreground/background token pair. Point the agent to the Button `accent` intent in `components/button/button.css`.

## Resetting

```powershell
cd "$HOME\Documents\Kinetic-Design-System"
rm -rf dist
npm run build
npm run verify
```

If `verify` passes but your agent is still misbehaving, the problem is downstream of Kinetic.
