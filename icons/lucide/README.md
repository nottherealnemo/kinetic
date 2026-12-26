# Lucide icons (vendored)

Kinetic's icons are [Lucide](https://lucide.dev) icons, copied here so components work offline and installs never fetch anything.

| | |
| --- | --- |
| Source package | `lucide-react` **1.74.0** (`dist/esm/icons/<name>.mjs`, icon element data only) |
| npm integrity | `sha512-A1doIs/1fj1WnPbtIT7WRiM6Kvw5NUg+BtkoOh3Shpr4obwSDVt6WxCEcNH56EWprzuCoKle1OF0RqIkojwL1A==` |
| Licence | ISC, Copyright (c) 2026 Lucide Icons and Contributors. Icons listed in `LICENSE` as derived from Feather (here: arrow-left, arrow-right, calendar, check, chevron-left, chevron-right, minus, plus, search, target, upload, x) are also MIT, Copyright (c) 2013-present Cole Bemis. Full text: [`LICENSE`](LICENSE), verbatim from the package. |
| Icons | activity, archive, arrow-left, arrow-right, calendar, chart-line, chart-no-axes-column, chart-no-axes-combined, check, chevron-left, chevron-right, copy, ellipsis, file-text, folder, image, layout-grid, list-checks, message-square, messages-square, minus, package, plus, search, target, triangle-exclamation-point, upload, video, x |

`<name>.svg` files are the official SVGs in lucide-static's layout; `lucide.json` holds the same element data plus each file's sha256 and the licence hash. Regenerate or add icons with `node scripts/vendor-lucide.mjs <path to a local lucide package> --integrity <sha512>` (no network); `npm run test:icons` fails if a file drifts from its recorded hash or an inline icon differs from these elements.

Components that draw Lucide geometry in their shipped CSS or JS (Toast, Tag Input, Date Picker, Stepper, Event Calendar, Multi-select) carry `LICENSE-lucide.txt`, a byte-identical copy of `LICENSE` that the installer copies alongside them.
