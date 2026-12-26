/**
 * Stories for the form components added together: Number Input, Code Input,
 * Multi-select and Error Summary. Same shape as gallery/stories.js, which
 * spreads them into COMPONENT_STORIES.
 */

export const FORM_STORIES = {
  "number-input": [
    {
      id: "basic",
      title: "Quantity with limits",
      summary: "Press or hold − and +, use the arrow keys, or type. The buttons stop at 1 and 8. Type 12 and leave: the number stays and the error says what is allowed.",
      html: `
<div class="demo-col" style="max-width:440px;gap:16px">
  <div class="kx-field" data-validate data-error-required="Enter how many seats." data-error-range="Choose 1 to 8 seats.">
    <label class="kx-field-label" for="ni1-seats">Seats</label>
    <div class="kx-number-input" data-kx-number-input>
      <button type="button" class="kx-number-input-step" data-step="down" aria-label="Fewer seats"><svg data-lucide="minus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/></svg></button>
      <input class="kx-input" id="ni1-seats" type="number" inputmode="numeric" min="1" max="8" step="1" value="2" required />
      <button type="button" class="kx-number-input-step" data-step="up" aria-label="More seats"><svg data-lucide="plus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="M12 5v14"/></svg></button>
    </div>
    <span class="kx-field-hint">Up to 8 per booking.</span>
    <span class="kx-field-error" hidden></span>
  </div>
  <div class="kx-field" data-validate data-error-range="Enter 0 to 40 hours, in half hours.">
    <label class="kx-field-label" for="ni1-hours">Hours per week</label>
    <div class="kx-number-input" data-kx-number-input>
      <button type="button" class="kx-number-input-step" data-step="down" aria-label="Less time"><svg data-lucide="minus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/></svg></button>
      <input class="kx-input" id="ni1-hours" type="number" inputmode="decimal" min="0" max="40" step="0.5" value="7.5" />
      <button type="button" class="kx-number-input-step" data-step="up" aria-label="More time"><svg data-lucide="plus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="M12 5v14"/></svg></button>
    </div>
    <span class="kx-field-hint">In half hours.</span>
    <span class="kx-field-error" hidden></span>
  </div>
</div>`
    },
    {
      id: "states",
      title: "Limit, error and disabled",
      summary: "At a limit the button greys out but keeps focus. An error turns the whole box red. Disabled mutes the box and both buttons.",
      html: `
<div class="demo-col" style="max-width:440px;gap:16px">
  <div class="kx-field">
    <label class="kx-field-label" for="ni2-min">Copies, at the minimum</label>
    <div class="kx-number-input" data-kx-number-input>
      <button type="button" class="kx-number-input-step" data-step="down" aria-label="Fewer copies"><svg data-lucide="minus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/></svg></button>
      <input class="kx-input" id="ni2-min" type="number" min="1" max="20" value="1" />
      <button type="button" class="kx-number-input-step" data-step="up" aria-label="More copies"><svg data-lucide="plus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="M12 5v14"/></svg></button>
    </div>
  </div>
  <div class="kx-field" data-state="error">
    <label class="kx-field-label" for="ni2-err">Rooms</label>
    <div class="kx-number-input" data-kx-number-input>
      <button type="button" class="kx-number-input-step" data-step="down" aria-label="Fewer rooms"><svg data-lucide="minus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/></svg></button>
      <input class="kx-input" id="ni2-err" type="number" min="1" max="4" value="6" />
      <button type="button" class="kx-number-input-step" data-step="up" aria-label="More rooms"><svg data-lucide="plus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="M12 5v14"/></svg></button>
    </div>
    <span class="kx-field-error">Only 4 rooms are left for these dates.</span>
  </div>
  <div class="kx-field">
    <label class="kx-field-label" for="ni2-off">Licences</label>
    <div class="kx-number-input" data-kx-number-input>
      <button type="button" class="kx-number-input-step" data-step="down" aria-label="Fewer licences"><svg data-lucide="minus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/></svg></button>
      <input class="kx-input" id="ni2-off" type="number" value="25" disabled />
      <button type="button" class="kx-number-input-step" data-step="up" aria-label="More licences"><svg data-lucide="plus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="M12 5v14"/></svg></button>
    </div>
    <span class="kx-field-hint">Ask an admin to change your plan.</span>
  </div>
</div>`
    },
    {
      id: "mobile",
      title: "Mobile order",
      summary: "Buttons are 44 × 44px on touch, so a count can be changed without the keyboard opening.",
      mobile: true,
      html: `
<div class="demo-col" style="gap:16px">
  <div class="kx-field">
    <label class="kx-field-label" for="ni3-adults">Adults</label>
    <div class="kx-number-input" data-kx-number-input>
      <button type="button" class="kx-number-input-step" data-step="down" aria-label="Fewer adults"><svg data-lucide="minus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/></svg></button>
      <input class="kx-input" id="ni3-adults" type="number" inputmode="numeric" min="1" max="9" value="2" />
      <button type="button" class="kx-number-input-step" data-step="up" aria-label="More adults"><svg data-lucide="plus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="M12 5v14"/></svg></button>
    </div>
  </div>
  <div class="kx-field">
    <label class="kx-field-label" for="ni3-children">Children</label>
    <div class="kx-number-input" data-kx-number-input>
      <button type="button" class="kx-number-input-step" data-step="down" aria-label="Fewer children"><svg data-lucide="minus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/></svg></button>
      <input class="kx-input" id="ni3-children" type="number" inputmode="numeric" min="0" max="9" value="0" />
      <button type="button" class="kx-number-input-step" data-step="up" aria-label="More children"><svg data-lucide="plus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="M12 5v14"/></svg></button>
    </div>
    <span class="kx-field-hint">Aged 2 to 11.</span>
  </div>
</div>`
    }
  ],

  "code-input": [
    {
      id: "verify",
      title: "Verification code",
      summary: "Type, or paste “123 456”: spaces are dropped and every cell fills. Click a cell to replace one digit. This demo accepts 123456 and refuses anything else, keeping what was typed.",
      html: `
<form class="kx-fieldset" id="ci1" style="max-width:440px" novalidate>
  <div class="kx-field" id="ci1-field" data-validate data-error-required="Enter the 6-digit code." data-error-pattern="The code has 6 digits.">
    <label class="kx-field-label" for="ci1-code">Verification code</label>
    <div class="kx-code-input" data-kx-code-input data-group="3">
      <input class="kx-code-input-field" id="ci1-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required />
    </div>
    <span class="kx-field-hint">We sent it to sam@company.com. In this demo it is 123456.</span>
    <span class="kx-field-error" hidden></span>
  </div>
  <div class="demo-row"><button class="kx-btn" data-intent="primary" type="submit">Verify</button></div>
  <p id="ci1-out" role="status" style="margin:0;font:14px var(--kx-font-family-sans);color:var(--kx-color-fg-muted)"></p>
  <script type="module">
    import { setFieldError } from "/components/field/field.js";
    const code = document.getElementById("ci1-code"), out = document.getElementById("ci1-out");
    document.getElementById("ci1").addEventListener("submit", (e) => {
      e.preventDefault();
      const ok = code.value === "123456";
      out.textContent = ok ? "Verified. You are signed in." : "";
      if (!ok) { setFieldError(document.getElementById("ci1-field"), "That code didn't match. Check the latest email."); code.focus(); }
    });
    code.addEventListener("input", () => { out.textContent = ""; });
  </script>
</form>`
    },
    {
      id: "states",
      title: "Letters, error and disabled",
      summary: "data-kind=\"alphanumeric\" takes letters too and upper-cases them. An error outlines every cell; its message is linked to the one input.",
      html: `
<div class="demo-col" style="max-width:440px;gap:16px">
  <div class="kx-field">
    <label class="kx-field-label" for="ci2-invite">Invite code</label>
    <div class="kx-code-input" data-kx-code-input data-kind="alphanumeric">
      <input class="kx-code-input-field" id="ci2-invite" type="text" autocapitalize="characters" autocomplete="off" maxlength="5" value="K7Q" />
    </div>
    <span class="kx-field-hint">5 letters or digits.</span>
  </div>
  <div class="kx-field" data-state="error">
    <label class="kx-field-label" for="ci2-err">Verification code</label>
    <div class="kx-code-input" data-kx-code-input data-group="3">
      <input class="kx-code-input-field" id="ci2-err" type="text" inputmode="numeric" maxlength="6" value="402913" />
    </div>
    <span class="kx-field-error">This code expired. Send a new one.</span>
  </div>
  <div class="kx-field">
    <label class="kx-field-label" for="ci2-off">PIN</label>
    <div class="kx-code-input" data-kx-code-input>
      <input class="kx-code-input-field" id="ci2-off" type="text" inputmode="numeric" maxlength="4" value="2041" disabled />
    </div>
    <span class="kx-field-hint">Locked for 5 minutes.</span>
  </div>
</div>`
    },
    {
      id: "mobile",
      title: "Mobile sign-in",
      summary: "Six cells fit a 320px phone. autocomplete=\"one-time-code\" lets the phone offer the code from a text message.",
      mobile: true,
      html: `
<div class="demo-col" style="gap:16px">
  <div class="kx-field">
    <label class="kx-field-label" for="ci3-code">Code from your text message</label>
    <div class="kx-code-input" data-kx-code-input data-group="3">
      <input class="kx-code-input-field" id="ci3-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" />
    </div>
    <span class="kx-field-hint">Sent to the number ending 41.</span>
  </div>
</div>`
    }
  ],

  "multi-select": [
    {
      id: "topics",
      title: "Choose up to three",
      summary: "Click or press Down to open, type to filter, Enter to tick. The list stays open for the next choice. At three the rest grey out and the list says why. Remove every tag and leave: at least one is required.",
      html: `
<div style="min-height:390px;max-width:440px">
  <div class="kx-field" data-validate data-error-required="Choose at least one topic.">
    <label class="kx-field-label" for="ms1">Topics</label>
    <div class="kx-multi-select" data-kx-multi-select data-name="topics" data-max="3">
      <div class="kx-tag-input">
        <ul class="kx-tag-list" aria-label="Chosen topics"></ul>
        <input class="kx-tag-input-field" id="ms1" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="ms1-menu" autocomplete="off" placeholder="Choose topics" required />
      </div>
      <ul class="kx-combobox-menu kx-multi-select-menu" id="ms1-menu" role="listbox" aria-multiselectable="true" aria-label="Topics" hidden>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="tokens" aria-selected="true">Design tokens</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="a11y">Accessibility</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="motion">Motion</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="docs">Documentation</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="research">User research</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="testing">Testing</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="content">Content design</li>
      </ul>
    </div>
    <span class="kx-field-hint">Up to 3.</span>
    <span class="kx-field-error" hidden></span>
  </div>
</div>`
    },
    {
      id: "states",
      title: "Empty, error and disabled",
      summary: "An error outlines the box and is linked to the field. Disabled keeps the choices readable.",
      html: `
<div class="demo-col" style="max-width:440px;gap:16px;min-height:390px">
  <div class="kx-field" data-state="error">
    <label class="kx-field-label" for="ms2-a">Reviewers</label>
    <div class="kx-multi-select" data-kx-multi-select data-name="reviewers">
      <div class="kx-tag-input">
        <ul class="kx-tag-list" aria-label="Chosen reviewers"></ul>
        <input class="kx-tag-input-field" id="ms2-a" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="ms2-a-menu" autocomplete="off" placeholder="Choose reviewers" />
      </div>
      <ul class="kx-combobox-menu kx-multi-select-menu" id="ms2-a-menu" role="listbox" aria-multiselectable="true" aria-label="Reviewers" hidden>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="lan">Lan Hoang</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="minh">Minh Tran</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="sam">Sam Lee</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="priya">Priya Nair</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="alex">Alexandra Featherstonehaugh</li>
      </ul>
    </div>
    <span class="kx-field-error">Choose someone to review this.</span>
  </div>
  <div class="kx-field">
    <label class="kx-field-label" for="ms2-b">Watchers</label>
    <div class="kx-multi-select" data-kx-multi-select data-name="watchers">
      <div class="kx-tag-input">
        <ul class="kx-tag-list" aria-label="Chosen watchers"></ul>
        <input class="kx-tag-input-field" id="ms2-b" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="ms2-b-menu" autocomplete="off" placeholder="" disabled />
      </div>
      <ul class="kx-combobox-menu kx-multi-select-menu" id="ms2-b-menu" role="listbox" aria-multiselectable="true" aria-label="Watchers" hidden>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="lan" aria-selected="true">Lan Hoang</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="minh" aria-selected="true">Minh Tran</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="sam">Sam Lee</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="priya">Priya Nair</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="alex">Alexandra Featherstonehaugh</li>
      </ul>
    </div>
    <span class="kx-field-hint">Only the owner can change watchers.</span>
  </div>
</div>`
    },
    {
      id: "mobile",
      title: "Mobile",
      summary: "Tags wrap, long names are cut with an ellipsis, and options are 44px tall on touch.",
      mobile: true,
      html: `
<div style="min-height:380px">
  <div class="kx-field">
    <label class="kx-field-label" for="ms3">Assign to</label>
    <div class="kx-multi-select" data-kx-multi-select data-name="people">
      <div class="kx-tag-input">
        <ul class="kx-tag-list" aria-label="Chosen people"></ul>
        <input class="kx-tag-input-field" id="ms3" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="ms3-menu" autocomplete="off" placeholder="Choose people" />
      </div>
      <ul class="kx-combobox-menu kx-multi-select-menu" id="ms3-menu" role="listbox" aria-multiselectable="true" aria-label="People" hidden>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="lan" aria-selected="true">Lan Hoang</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="minh">Minh Tran</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="sam">Sam Lee</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="priya">Priya Nair</li>
        <li class="kx-combobox-option kx-multi-select-option" role="option" data-value="alex" aria-selected="true">Alexandra Featherstonehaugh</li>
      </ul>
    </div>
  </div>
</div>`
    }
  ],

  "error-summary": [
    {
      id: "form",
      title: "Every problem, once",
      summary: "Submit the empty form: the summary lists each problem and takes focus. Follow a link to its field. As you fix fields their entries are struck through and the title counts down, without moving the form. With only one problem, focus goes straight to that field.",
      html: `
<form class="kx-fieldset" id="es1" style="max-width:480px" novalidate>
  <div class="kx-alert kx-error-summary" data-tone="danger" data-kx-error-summary hidden></div>
  <div class="kx-field" data-validate data-error-required="Enter your full name.">
    <label class="kx-field-label" for="es1-name">Full name</label>
    <input class="kx-input" id="es1-name" required autocomplete="name" />
    <span class="kx-field-error" hidden></span>
  </div>
  <div class="kx-field" data-validate data-error-required="Enter your work email." data-error-type="Enter an email address like name@company.com.">
    <label class="kx-field-label" for="es1-email">Work email</label>
    <input class="kx-input" id="es1-email" type="email" required autocomplete="email" />
    <span class="kx-field-error" hidden></span>
  </div>
  <div class="kx-field" data-validate data-error-required="Choose a team.">
    <label class="kx-field-label" for="es1-team">Team</label>
    <select class="kx-select" id="es1-team" required><option value="">Choose a team</option><option>Design</option><option>Engineering</option></select>
    <span class="kx-field-error" hidden></span>
  </div>
  <div class="demo-row"><button class="kx-btn" data-intent="primary" type="submit">Request access</button></div>
  <p id="es1-out" role="status" style="margin:0;font:14px var(--kx-font-family-sans);color:var(--kx-color-fg-muted)"></p>
  <script type="module">
    document.getElementById("es1").addEventListener("submit", (e) => {
      e.preventDefault();
      document.getElementById("es1-out").textContent = "Request sent.";
    });
  </script>
</form>`
    },
    {
      id: "server",
      title: "Errors from the server",
      summary: "The browser can't know a name is taken. After the answer comes back, mark each field with setFieldError and call showErrorSummary(form).",
      mobile: true,
      html: `
<form class="kx-fieldset" id="es2" novalidate>
  <div class="kx-alert kx-error-summary" data-tone="danger" data-kx-error-summary hidden></div>
  <div class="kx-field" id="es2-name-field" data-validate data-error-required="Name your workspace.">
    <label class="kx-field-label" for="es2-name">Workspace name</label>
    <input class="kx-input" id="es2-name" value="Acme" required />
    <span class="kx-field-error" hidden></span>
  </div>
  <div class="kx-field" id="es2-owner-field" data-validate data-error-required="Enter the owner's email." data-error-type="Enter an email address like name@company.com.">
    <label class="kx-field-label" for="es2-owner">Owner email</label>
    <input class="kx-input" id="es2-owner" type="email" value="sam@old-company.com" required />
    <span class="kx-field-error" hidden></span>
  </div>
  <button class="kx-btn" data-intent="primary" type="submit">Create workspace</button>
  <p id="es2-out" role="status" style="margin:0;font:14px var(--kx-font-family-sans);color:var(--kx-color-fg-muted)"></p>
  <script type="module">
    import { setFieldError } from "/components/field/field.js";
    import { showErrorSummary } from "/components/error-summary/error-summary.js";
    const form = document.getElementById("es2");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      // As if the server had answered.
      const taken = document.getElementById("es2-name").value.trim().toLowerCase() === "acme";
      const left = document.getElementById("es2-owner").value.endsWith("@old-company.com");
      if (taken) setFieldError(document.getElementById("es2-name-field"), "Acme is taken. Try Acme Studio.");
      if (left) setFieldError(document.getElementById("es2-owner-field"), "This person left the company.");
      showErrorSummary(form);
      if (taken !== left) document.getElementById(taken ? "es2-name" : "es2-owner").focus();
      document.getElementById("es2-out").textContent = taken || left ? "" : "Workspace created.";
    });
  </script>
</form>`
    }
  ]
};
