# Accessibility

Kinetic ships native HTML wherever a native element solves the problem. That means screen readers, keyboard support and forms work without JavaScript, and the design system's job is to style rather than re-implement.

## What's built in

- **Buttons** are native `<button>`. Enter and Space activate, Tab focuses, forms submit.
- **Inputs, Textarea, Select, Checkbox, Radio, Switch** are all native `<input>` / `<textarea>` / `<select>`. Browsers handle validation, focus order, VoiceOver / NVDA labels and mobile OS pickers.
- **Dialog** is the native `<dialog>` element. Focus is trapped in-browser, Escape closes, focus returns to the opener when the dialog is wired via `data-opens="#id"`.
- **Alert Dialog** builds on native `<dialog>` and `components/dialog/dialog.js` with `role="alertdialog"`, `aria-labelledby` and `aria-describedby`. Initial focus lands safely on Cancel (never on a destructive button), backdrop clicks do not dismiss, Escape cancels cleanly with `returnValue="cancel"`, and focus returns to the opener on close (`components/alert-dialog/alert-dialog.js`).
- **Tabs** uses `role="tablist" / tab / tabpanel`, roving tabindex, arrow-key / Home / End activation (via `components/tabs/tabs.js`).
- **Sheet** is a native `<dialog>` too, opened the same way as Dialog. `components/sheet/sheet.js` adds backdrop-click and × closing.
- **Dropdown Menu** follows the WAI-ARIA menu button pattern: arrow keys, Home / End, type-ahead, Escape returns focus to the trigger (`components/dropdown-menu/dropdown-menu.js`).
- **Context Menu** opens on right-click, long press, Shift+F10 or the Menu key, and always from a visible button on the same row or canvas. Focus returns to where it was (`components/context-menu/context-menu.js`).
- **Menubar** follows the WAI-ARIA menubar pattern: one Tab stop, Left / Right between menus, type-ahead, `aria-checked` on options (`components/menubar/menubar.js`).
- **Navigation Menu** is a `<nav>` of links with disclosure buttons, not `role="menu"`. Panels open on click, Escape returns focus to the button, and `aria-current="page"` marks the page.
- **Hover Card** shows on hover and keyboard focus, stays open while hovered, and Escape hides it (WCAG 1.4.13). Touch follows the link instead, so the linked page must hold the same information.
- **Tooltip** shows on hover and keyboard focus, stays open while hovered, and Escape hides it (WCAG 1.4.13). It describes a control; it never names one.
- **Toast** announces through one polite live region created on page load. Timers pause on hover and focus (WCAG 2.2.1); toasts never take focus.
- **Sidebar** is a `<nav>` of plain links with `aria-current="page"`; collapsible groups and the mobile Menu button are disclosure buttons.
- **Date Picker** keeps a typeable text field as the real control. The calendar is a non-modal dialog with a `role="grid"` of day buttons: arrows move by day and week, Home / End to the week's ends, Page Up / Down by month (Shift for year), Escape returns focus to the calendar button. Out-of-range days stay visible with `aria-disabled`; typed errors are linked with `aria-describedby`.
- **Command Palette** is a modal `<dialog>` with a combobox input and a listbox; the active option is tracked with `aria-activedescendant` so focus never leaves the input. Disabled commands are skipped, and "no results" is announced through `role="status"`. Focus returns to whatever had it before opening.
- **File Upload** keeps a native `<input type="file">` (so it works with keyboard, screen readers and phone pickers); drag and drop is an extra. Refused files are explained in a `role="alert"`, added files announced politely, each file has a labelled progress bar, and removing a file moves focus to the next Remove button or back to the input.
- **Accordion** headers are native `<button>`s inside headings with `aria-expanded` / `aria-controls`; panels are labelled regions and closed panels are `hidden`, so their links leave the Tab order. Up / Down / Home / End move between headers.
- **Popover** is a non-modal `role="dialog"` labelled by its heading. Opening moves focus inside; Escape and its close buttons return focus to the trigger; clicking or tabbing away closes it without pulling focus back.
- **Slider** is a native `<input type="range">` (keyboard, screen readers and touch work as the browser intends) with `aria-valuetext` carrying the unit. The range version uses two native inputs that can't cross.
- **Filter Chip** is a toggle `<button aria-pressed>` in a labelled group; counts include a hidden unit ("12 files"); a zero-count chip is `aria-disabled` but stays focusable so people learn it exists.
- **Field** points each label at its control, lists the hint (and the error while it is shown) in `aria-describedby`, sets `aria-invalid` only while an error is shown, keeps the required `*` decorative (the control's `required` is what is announced) and moves focus to the first invalid field on submit. A grouped control gets `role="group"` labelled by the field label.
- **Input Group** announces addon text ("https://", "USD") with its input through `aria-describedby`, gives each grouped input its own name, keeps inline buttons in the Tab order with their own focus ring, and announces Copy, Show / Hide and Clear in a polite status. Clear returns focus to the input; Escape clears too.
- **Number Input** is a native number input. Its − and + buttons are named, stay out of the Tab order (the arrow keys do the same), use `aria-disabled` at a limit so focus is not lost, and announce the new value in a polite status.
- **Code Input** is one real text input under `aria-hidden` cells, so its label, errors, paste and SMS autofill work and screen readers hear one field, not six.
- **Multi-select** is a combobox over an `aria-multiselectable` listbox: focus stays in the text field, the active option is tracked with `aria-activedescendant`, chosen options have a tick as well as `aria-selected`, and choices, removals and the limit are announced.
- **Error Summary** takes focus after a submit with two or more problems, is labelled by its count, and links to each field. Fixed entries are struck through and announced as "Fixed", and stay in place so the form does not move while someone types.
- **Data Table** (with `table.js`) names each row box after its row header, says how many rows the header box covers on this page and shows it mixed when some are picked, and keeps the selection scope in a status ("All 3 on this page" vs "All 26 selected") so bulk actions never act on a scope people can't see. Sorting updates `aria-sort` and announces the new order; hidden columns use `hidden`; a loading table sets `aria-busy`, and message rows span every visible column.
- **Event Calendar** is a `role="grid"` named by the month; each day is a button named with its date and events, so nothing depends on the coloured dots. There is one Tab stop; arrows move by day and week, Home / End to the week's ends, Page Up / Down by month (Shift for year), and the chosen day's events follow in the reading order.
- **List**, **Description List** and **Timeline** are native `<ul>`, `<dl>` and `<ol>` with no script. A linked List row marks the open one with `aria-current`; an empty value says "Not set"; Timeline markers are decorative and the words carry the state.
- **Tag Input** keeps a labelled text field; each tag's remove button is named "Remove <tag>"; additions and removals are announced in a polite status; duplicate and maximum errors are linked with `aria-describedby` and keep what was typed.
- **Tree View** follows the WAI-ARIA tree pattern: one Tab stop, arrows move / open / close, type-ahead, Enter or Space selects, `aria-selected` / `aria-expanded` / `aria-disabled` on items.
- **Stepper** marks the current step with `aria-current="step"` and adds a visually hidden status (completed / current / needs attention) to every step, since colour and icons alone don't say it. In a flow, Next validates the step, focuses the first invalid field and links its message; each move focuses the new step's heading.

## What you still have to do

- **Give every input a visible `<label>`.** Placeholder is not a label. Kinetic's `.kx-field` grouping expects one.
- **Pair tone with a word.** A green badge is useless for color-blind users. Our Alert and Badge stories always include a word next to the tone.
- **Use `aria-live="polite"` on status Alerts, `role="alert"` on errors that interrupt.** Success confirmations should not interrupt; failures should.
- **Keep focus visible.** Kinetic focus rings use the `--kx-shadow-focus` token and `--kx-color-border-focus`. Don't override them.
- **Return focus after closing a popover.** For `Dialog`, `Alert Dialog` and `Sheet`, `components/dialog/dialog.js` restores focus to the `data-opens` trigger; Dropdown Menu and Popover restore it to their trigger. If you build another overlay, restore focus yourself.

## Contrast

Kinetic's semantic pairs are deliberately paired for WCAG AA at normal text:

- `color.action.bg` / `color.action.fg` — black on white in light, white on black in dark.
- `color.accent.bg` / `color.accent.fg` — soft neutral paired with ink.
- `color.status.*.bg` / `color.status.*.fg` — each status color paired with a tested foreground.

Pair a neutral accent surface with its matching ink token; don't override that pair with white text.

## What's intentionally not shipped

- **Focus-visible polyfill** — not needed on Edge / Chrome / Safari / Firefox 2022+.

## Testing

- **Keyboard**: Tab through every interactive control. If anything is reachable but has no visible focus state, that's a bug.
- **Screen reader**: VoiceOver on macOS (Ctrl+Option+A), NVDA on Windows. Native elements should be announced with role and state.
- **Zoom**: pages should remain usable at 200% browser zoom. Our mobile preview widths (320 and 390) exercise the responsive layout; zoom is the same axis.
