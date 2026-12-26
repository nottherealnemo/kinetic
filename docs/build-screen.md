# Build a screen

Use the [Kinetic design-quality checks](design-quality.md) while composing. The examples below use fictional sample data; replace it with an authorized application source before shipping a product.

A practical walkthrough of composing Kinetic components into a working Settings page. The finished result is already live at [`#/patterns/settings-page`](#/patterns/settings-page); this guide shows how an agent would assemble it from the MCP catalog alone.

## 1. Ask the catalog what fits

Instead of guessing a component tree, start with a task and let the catalog surface candidates.

```
discover { "query": "settings page with tabbed sections, grouped fields, a save confirmation and a destructive confirm", "limit": 8 }
```

Read the discovery verdict and follow each match's exact `get_component` or `get_example` call. Start with the Settings page pattern and inspect its declared parts, including Tabs, Field, Input, Select, Switch, Radio Group, Textarea, Button, Card, Alert and Dialog. Choose by behavior and use the full index before declaring a gap.

## 2. Pull each component's manifest

For every candidate, call `get_component`. The manifest tells you:

- **variants**: the only values the component actually understands (`intent`, `size`, `tone` …).
- **props**: types, defaults, required flags.
- **dependencies**: both other components and the specific tokens the component uses.
- **selectors**: class names you must use so the component CSS matches.
- **do / dont**: when to use and not use the component.

Never invent a variant. If a component doesn't expose the shape you need, say so instead of making one up.

## 3. Shell: Card + Tabs

The outer surface is a `Card`, padded `lg` for marketing-page density. Inside, a `Tabs` component groups three sections: Profile, Notifications, Danger zone.

```html
<section class="kx-card" data-padding="lg">
  <header class="kx-card-header">
    <h2 class="kx-card-title">Workspace settings</h2>
    <span class="kx-badge" data-tone="accent">kinetic-01</span>
  </header>

  <div class="kx-tabs">
    <div class="kx-tabs-list" role="tablist" aria-label="Settings sections">
      <button class="kx-tabs-tab" role="tab" id="t1" aria-controls="p1" aria-selected="true"  tabindex="0">Profile</button>
      <button class="kx-tabs-tab" role="tab" id="t2" aria-controls="p2" aria-selected="false" tabindex="-1">Notifications</button>
      <button class="kx-tabs-tab" role="tab" id="t3" aria-controls="p3" aria-selected="false" tabindex="-1">Danger zone</button>
    </div>
    <!-- panels below -->
  </div>
</section>
```

Four rules worth repeating:

- The `role="tablist"` / `role="tab"` / `role="tabpanel"` triple is required.
- Only the active tab has `tabindex="0"`; the rest have `tabindex="-1"` (roving tabindex).
- Panels you aren't showing get `hidden`, not `display:none` from a utility.
- Include `components/tabs/tabs.js` so arrow keys work.

## 4. Profile panel: grouped fields

Each field is a `Input`, `Select` or `Textarea` wrapped by a `.kx-field` label with a hint. Put the submit action in a right-aligned footer.

```html
<section class="kx-tabs-panel" role="tabpanel" id="p1" aria-labelledby="t1">
  <form novalidate>
    <label class="kx-field">
      <span class="kx-field-label">Display name</span>
      <input class="kx-input" type="text" value="Casey E." required />
    </label>
    <label class="kx-field">
      <span class="kx-field-label">Role</span>
      <select class="kx-select">
        <option>Admin</option>
        <option selected>Editor</option>
        <option>Viewer</option>
      </select>
    </label>
    <label class="kx-field">
      <span class="kx-field-label">Bio</span>
      <textarea class="kx-textarea" rows="3"></textarea>
    </label>
    <footer>
      <button class="kx-btn" data-intent="ghost">Cancel</button>
      <button class="kx-btn" data-intent="primary">Save changes</button>
    </footer>
  </form>
</section>
```

Two rules: never use a placeholder as the label (every `kx-field` has a visible `.kx-field-label`), and keep a single primary action per view.

## 5. Notifications: switches and a radio group

Switches apply immediately; use them for settings that take effect without Save. Radio groups cover mutually-exclusive choices that *do* need Save.

```html
<label class="kx-switch">
  <input type="checkbox" role="switch" class="kx-switch-input" checked />
  <span class="kx-switch-track"><span class="kx-switch-thumb"></span></span>
  <span class="kx-switch-label">Email notifications</span>
</label>

<fieldset class="kx-radio-group" role="radiogroup" aria-labelledby="freq">
  <legend id="freq" class="kx-radio-legend">Digest frequency</legend>
  <!-- three kx-radio options -->
</fieldset>
```

## 6. Danger zone: Alert + Dialog

An `Alert` carries the warning *context*; a `Dialog` carries the destructive *confirmation*. Never mix the two — a warning should not block, a confirmation should.

```html
<div class="kx-alert" data-tone="warning" role="status">
  <div>
    <h3 class="kx-alert-title">Irreversible actions</h3>
    <p class="kx-alert-body">Removing the workspace deletes every environment and revokes every token.</p>
  </div>
</div>
<button class="kx-btn" data-intent="danger" data-opens="#del">Delete workspace</button>
<dialog id="del" class="kx-dialog" data-size="sm" aria-labelledby="dt" aria-describedby="db">
  <form method="dialog" class="kx-dialog-panel">
    <h2 id="dt" class="kx-dialog-title">Delete "kinetic-01"?</h2>
    <p  id="db" class="kx-dialog-body">This removes every environment and cannot be undone.</p>
    <footer class="kx-dialog-footer">
      <button class="kx-btn" data-intent="ghost"  type="submit" value="cancel">Cancel</button>
      <button class="kx-btn" data-intent="danger" type="submit" value="confirm">Delete</button>
    </footer>
  </form>
</dialog>
```

## 7. Save confirmation

Handle the form's `submit` event yourself (`preventDefault()`, then send the request) so saving never reloads the page. If a required field is empty or invalid, set `aria-invalid="true"`, fill its `.kx-field-error` (linked with `aria-describedby`) and focus the first one. When the save succeeds, put an inline `Alert` with `data-tone="success"` into an empty `role="status"` region that was on the page from the start, so screen readers announce it, and keep the form so people can keep editing. Don't use a dialog or a toast — this is passive, inline feedback.

## 8. Verify in the gallery

Open the pattern page at [`#/patterns/settings-page`](#/patterns/settings-page) and switch the device switch to 390 and 320. Everything should fit without horizontal overflow. Toggle Light / Dark from the sidebar — nothing should lose contrast.

If your agent output doesn't match visually, the agent is drifting; have it re-fetch the component manifests and the `settings-page` example.
