# Kinetic

A vanilla HTML, CSS and JavaScript design system for people and coding agents. Neutral light/dark styling, bundled Hanken Grotesk, one-letter avatar initials, local Lucide icons and a read-only MCP catalog.

Release candidate 0.2.0-rc.1 includes 75 components and 13 composed patterns.

## Quick start

Requires Node.js 22 or newer.

```sh
git -c core.autocrlf=false clone https://github.com/nottherealnemo/kinetic.git
cd kinetic
npm ci
npm run build
npm run gallery
```

Open http://localhost:4173. Connect agents with `node /absolute/path/to/kinetic/mcp/server.mjs`. Start with `discover`, then follow its exact component/example call.

## Install into a project

```sh
node scripts/kinetic.mjs inspect --project /absolute/path/to/app
node scripts/kinetic.mjs plan --project /absolute/path/to/app button dialog
node scripts/kinetic.mjs apply --project /absolute/path/to/app button dialog
```

Inspect and plan are read-only. Apply copies dependencies in order and refuses to overwrite conflicting files. Link installed tokens first, then the component CSS and modules listed by the manifest.

See [installation](docs/installation.md), [project installer](docs/install-into-project.md), [MCP setup](docs/connect-mcp.md), [component index](docs/component-index.md), [design quality](docs/design-quality.md), [accessibility](docs/accessibility.md), [Calendar APIs](docs/calendar-compatibility.md), [third-party notices](THIRD_PARTY_NOTICES.md) and [changelog](CHANGELOG.md).

## Components

Access Notice, Accordion, Action Confirmation, Alert, Alert Dialog, Attachment, Avatar, Badge, Bar Chart, Breadcrumb, Button, Card, Chart Frame, Chat Message, Chat Panel, Checkbox, Code Input, Combobox, Command Palette, Context Menu, Conversation, Date Picker, Description List, Dialog, Donut Chart, Dropdown Menu, Editable Table, Emoji Picker, Empty State, Error Summary, Event Calendar, Field, File Upload, Filter Chip, Gradient Background, Hover Card, Image Viewer, Input, Input Group, Line Chart, Link Card, List, Menubar, Multi-select, Navigation Menu, News Card, Number Input, Pagination, Popover, Product Card, Progress, Prompt Composer, Prompt Suggestions, Radio Group, Reactions, Select, Sheet, Sidebar, Skeleton, Slider, Source Card, Stats Card, Status Icon, Stepper, Switch, Data Table, Tabs, Tag Input, Textarea, Timeline, Toast, Tooltip, Transcript, Tree View, Window Layers.

## Validation

`npm run build`, `npm run verify`, `npm run verify:discovery`, `npm run test:installer`, `npm run test:icons`, `npm run test:browser`, `npm run test:matrix`. Browser tests use a signed-out disposable Edge/Chromium profile; set KINETIC_BROWSER to its executable if needed.

## License

Kinetic and its original artwork are licensed under the [MIT License](LICENSE), copyright (c) 2026 nottherealnemo. Vendored icons, fonts and npm dependencies retain their distinct upstream licenses; see [third-party notices](THIRD_PARTY_NOTICES.md).

The public source repository is [nottherealnemo/kinetic](https://github.com/nottherealnemo/kinetic). The package remains marked private to prevent accidental npm registry publication; this does not restrict use under MIT.
