# Verify the Connection

Two independent checks: the server itself, then the agent that will consume it.

## 1. Verify the server directly

From the Kinetic project directory:

```powershell
cd "$HOME\Documents\Kinetic-Design-System"
npm run verify
```

This spawns `mcp/server.mjs` as a subprocess, speaks real JSON-RPC 2.0 over stdio (no SDK dependency), and exercises every tool including deliberately invalid inputs. Expected output ends with:

```
------------------
37 passed, 0 failed
```

Any failure here means the server itself is broken — stop and diagnose before touching the client. Common causes:

- `dist/registry.json` missing → run `npm run build`.
- Node version too old → `node --version` must be 22+.
- A newly added component manifest has an unknown token reference → build output will warn.

## 2. Verify the agent sees Kinetic

Start a fresh agent session in the project where you ran `claude mcp add --scope local kinetic -- …`. Then:

```
/mcp
```

Expected: a `kinetic` entry marked connected. If it's missing, you're in a different project from where it was registered, or you're on a different Claude profile — see [Connect MCP](#/getting-started/connect-mcp) for the local-scope caveat.

## 3. One-tool smoke prompt

Ask the agent:

> Use the Kinetic MCP to list components. Call `list_components` with no arguments and show me the raw list.

Expected: the agent returns a JSON array of at least fifty-eight objects, each with `id`, `name`, `category`, `version`. If the agent invents components or returns an error string, the connection is broken; re-run `npm run verify` and `claude mcp get kinetic`.

## 4. Composition smoke prompt

```
Use Kinetic MCP to build a settings page. Call recommend_components with the task "settings page with tabs and a destructive dialog", then get_component for each result and get_example for the "settings-page" pattern. Build the HTML strictly from documented variants and tokens — do not invent anything.
```

Expected tool chain: `recommend_components` → `get_component` (several) → `get_example`. The final HTML should only use `kx-*` classes and `data-intent` / `data-tone` / `data-size` values that appear in the manifests. If the agent writes a class or variant Kinetic doesn't define, it broke the contract — ask it to cite the component page and fix.

## 5. What a passing verify looks like in the gallery

Open `http://localhost:4173/#/patterns/settings-page`. The composed example renders the same HTML a well-behaved agent would produce from the manifests. If your agent's output doesn't visually match the pattern page, your agent is drifting from the catalog.
