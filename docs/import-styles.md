# Styles, modules and fonts

Install the complete dependency closure using the [project installer](install-into-project.md). Link installed tokens.css first, then every stylesheet in the manifests. Load JavaScript with type="module" and preserve its relative directory layout. For Dialog, install Button and Window Layers as listed by the plan; importing dialog.js resolves its module dependency automatically.

Set data-theme="light" or data-theme="dark" on the root for an explicit choice. Otherwise tokens follow the operating-system preference. Semantic roles propagate to components.

The neutral interface uses bundled Hanken Grotesk with Latin, extended Latin and Vietnamese subsets plus system fallbacks. Code uses the configured monospace stack; no proprietary code font is bundled. Build checks recorded font hashes and copies the font license. The installer keeps fonts/ beside tokens.css, matching its relative @font-face URLs. No runtime CDN is needed.

Use one-letter avatar initials with a complete accessible name, or a decorative hidden avatar beside a visible name. Keep Lucide paths identical to the vendored source. Icon-only controls need a name, focus ring and adequate tap area. See [third-party notices](../THIRD_PARTY_NOTICES.md).
