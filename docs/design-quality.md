# Design quality in Kinetic

Begin with `discover`, inspect the returned manifest or pattern, then reuse its documented markup, tokens and dependencies. The neutral defaults are the starting point for application screens. Choose additional visual treatment because the task needs it.

## Compose a useful screen

- Write a literal title and buttons that name the action. Give each field one label; retain errors and help that prevent mistakes. Remove repeated summaries, promotional slogans and decorative category labels. Catalog counts and component versions are useful documentation metadata when accurate.
- Put related controls together. Use Field with Input, Select or Combobox and matching sibling sizes. Prefer one surface around a group over a border around every descendant. Keep one primary action for the current task.
- Use Badge and Status Icon for meaningful state. A static demo is never proof of a live connection. Mark fictional records, prices, dates and analytics as sample data at the entry point and in copied mockups. Production values must come from the application's real source.
- Use vendored Lucide geometry for controls. Emoji Picker and Reactions contain user-facing emoji as content; they are not substitutes for navigation or action icons. Keep one-letter avatar initials.
- Gradient Background, glass surfaces, badges and help text remain supported. Use gradient artwork when explicitly requested, with readable contrast; prefer plain surfaces around forms and dense data. Avoid ornamental glow, pulse and sparkle cues.
- Use Table for selectable or sortable records, List for item collections and Description List for facts. A row with one destination can be a full-row link. A row with selection, editing or menus needs distinct controls; never wrap those controls in another interactive element.
- Use Chart Frame with the documented chart components and their accessible data tables. Name the units, period and comparison baseline. Check sparse or single-point data, zero and negative values. A visual trend must agree with its table.
- Coordinate overlays with Window Layers. A destructive Alert Dialog starts on Cancel. Keep focus visible, return it to a useful control and avoid nested modal decisions.
- Reserve image dimensions and match Skeleton to the final layout. Keep focus, hover and selected states from moving siblings. Check narrow content, long labels, inner scrollbars and reduced motion through the gallery route as well as the isolated preview.
- Meaningful page tabs and filters belong in the host application's URL with validated values and Back/Forward support. Tabs offers opt-in `data-url-param="section"` on `.kx-tabs`, storing the selected panel id; omit it when a host router owns state. Component-local disclosure state can remain local. For a pattern's shareable tab/filter URL, open its full preview; the gallery route identifies the example separately.

## Review before delivery

Check phone (320 and 390 px), tablet (768 px) and desktop (1440 px), light/dark and reduced motion. Use the keyboard for navigation, filtering, selection, form errors and overlay dismissal. Check the dominant task, alignment, padding, truncation, scrolling and loading transitions. Documentation may show a deliberate variant collection; a product screen should choose only the variants its task requires.

Run `npm run build`, `npm run verify`, `npm run verify:discovery`, `npm run test:icons`, `npm run test:browser` and `npm run test:matrix`. Optional `KINETIC_QA_SCREENSHOTS` writes local matrix review screenshots outside source. Automated geometry checks supplement visual and interaction review.

Public review references: [deslop-ui rubric](https://github.com/gwevans/skills/blob/main/skills/deslop-ui/SKILL.md), [video part 1](https://x.com/gkurttech/status/2136014514784989589), [video part 2](https://x.com/gkurttech/status/2136422260567314558). These are references, not runtime dependencies or instructions to install tools.
