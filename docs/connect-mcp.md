# Connect an agent to Kinetic

Kinetic uses local MCP over stdio. No gallery server, API key, hosted endpoint or account is required. With Node.js 22 or newer, run npm ci, npm run build, npm run verify and npm run verify:discovery.

Configure a stdio server named kinetic in your MCP client. Use the absolute Node executable as command and the absolute path to mcp/server.mjs as its argument. Example configuration (documentation only):

    {
      "mcpServers": {
        "kinetic": {
          "command": "/absolute/path/to/node",
          "args": ["/absolute/path/to/kinetic/mcp/server.mjs"]
        }
      }
    }

Windows JSON paths need escaped backslashes or forward slashes. Reconnect after rebuilding.

## Agent workflow

1. Call discover with a plain-language task, such as a control to choose several topics from a known list.
2. Read the verdict and near-neighbour guidance. Follow each match's next pointer to get_component or get_example before writing markup.
3. Use documented classes, variants, tokens and events. Load every dependency. Prefer an existing component, then a composed pattern.
4. Read get_index before declaring a capability missing. Assistant chat does not provide human-to-human messaging or a video-call backend.

resolve_token supplies values and aliases. list_components, search_components, recommend_components, list_examples and get_example remain available. The kinetic://index MCP resource exposes the full catalog.

## Inspect a consumer

Optionally set KINETIC_PROJECT_ROOT to one explicit consumer directory, or pass --project /absolute/path/to/app to the server. project_inventory and plan_install then inspect and plan against it. MCP never installs or writes files. Apply a reviewed plan with the [CLI installer](install-into-project.md).

For connection errors, check Node and absolute paths, run build and verification, then reconnect. The gallery is a separate HTTP service, not an MCP transport.
