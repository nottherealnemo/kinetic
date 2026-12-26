# Installation

Clone https://github.com/nottherealnemo/kinetic or use its complete source distribution, not a demo-only folder. Requires Node.js 22 or newer and npm. Keep package-lock.json with the distribution.

    npm ci
    npm run build
    npm run gallery

Browse http://localhost:4173. The gallery binds to loopback and serves local files read-only. Stop it with Ctrl+C. It is a development preview, not a production web server.

Build resolves tokens, bundles licensed fonts, validates 75 manifests and checks all 13 patterns and gallery stories. Generated output is in dist/. Use the [project installer](install-into-project.md) to inspect, plan and apply a complete dependency closure. It copies styles, modules, assets, font files and notices, and refuses conflicting overwrites. Serve consumers with a local web server instead of opening JavaScript modules through file://.

MCP runs separately from the gallery; see [MCP setup](connect-mcp.md). Run npm run verify, npm run verify:discovery, npm run test:installer, npm run test:icons and npm run test:browser to verify a source distribution. Browser tests require local Edge or Chromium; set KINETIC_BROWSER to its executable if detection cannot find it.

Kinetic and its original artwork are licensed under MIT; see the root LICENSE. Third-party licenses remain applicable to their respective files.
