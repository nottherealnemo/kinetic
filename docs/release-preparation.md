# Source releases

The public repository is [nottherealnemo/kinetic](https://github.com/nottherealnemo/kinetic). It contains the complete 0.2.0-rc.1 library: 75 components and 13 patterns, tokens, fonts, icons, installer, MCP server, gallery, docs and tests. Calendar enhancement remains compatible alongside the additive view API.

## License and distribution

Kinetic and its original artwork use the root MIT LICENSE, copyright (c) 2026 nottherealnemo. Preserve all distinct Lucide ISC/Feather MIT and Hanken Grotesk OFL notices, plus dependency notices. The package remains private solely to prevent accidental npm registry publication. Source publication does not publish an npm package.

## Validate a clean clone

    git -c core.autocrlf=false clone https://github.com/nottherealnemo/kinetic.git
    cd kinetic
    npm ci
    npm run build
    npm run verify
    npm run verify:discovery
    npm run test:installer
    npm run test:icons
    npm run test:browser
    npm run test:matrix
    npm run release:scan

The browser suite uses a signed-out disposable Chromium profile, real key/pointer/touch input and 1920px coverage. The matrix loads every story and pattern at 320/390/768/1440, both themes and motion preferences. Set KINETIC_QA_OUTPUT for an explicit JSON evidence path. Keep logs outside the source distribution.

## Create a source archive

Commit reviewed source, then run npm run release:export -- /absolute/path/to/clean-export. The explicit allowlist copies public source and LICENSE, excluding Git metadata/history, local configuration, notes, logs, caches, dependencies and generated output. PUBLIC_RELEASE.json records repository, license, version, counts and SHA-256 file inventory. Validate the resulting clean export and compare its inventory before publishing an archive.

Any source-only publication or update belongs in nottherealnemo/kinetic. Verify its exact commit, license, full inventory and unauthenticated availability after publication. Do not include unrelated applications or local configuration. npm registry publishing is a separate process and is not part of this source release.

## Verification limits

Automated tests do not certify screen-reader speech, WebKit/Firefox, physical mobile keyboards, exhaustive forced-color/zoom/RTL/localization combinations, sustained performance, production backends or external embedded-media availability. Do not infer broader support or accessibility conformance without checking the relevant environments.
