import { ADDITION_STORIES } from "./stories-additions.js";
/**
 * Story definitions for the Kinetic gallery.
 * Shared by the gallery SPA (gallery.js) and the isolated preview frame
 * (preview.js). Keep every story reachable by a stable id — ids are part of
 * deep links like #/components/button/intents.
 *
 * Each story: { id, title, html, summary?, mobile? }
 * - mobile: when true, treat this story as the realistic small-screen story
 *   (default device = 390). Otherwise it defaults to Desktop.
 */

import { FORM_STORIES } from "./stories-forms.js";
import { DATA_COMPONENT_STORIES, DATA_PATTERN_STORIES } from "./stories-data.js";
import { OVERLAY_NAV_STORIES } from "./stories-overlays-nav.js";

export const COMPONENT_STORIES = {
  "gradient-background": [
  {
    "id": "colorways",
    "title": "Six artwork variants",
    "summary": "Raster art in six colorways with the same cover crop. All six files ship with the component.",
    "html": "<div class=\"kx-gradient-background-collection\"><figure><div class=\"kx-gradient-background\" data-art=\"champagne-folds\" data-ratio=\"cover\"></div><figcaption>Champagne Folds</figcaption></figure><figure><div class=\"kx-gradient-background\" data-art=\"milk-glass\" data-ratio=\"cover\"></div><figcaption>Milk Glass</figcaption></figure><figure><div class=\"kx-gradient-background\" data-art=\"rose-dusk\" data-ratio=\"cover\"></div><figcaption>Rose Dusk</figcaption></figure><figure><div class=\"kx-gradient-background\" data-art=\"sage-mist\" data-ratio=\"cover\"></div><figcaption>Sage Mist</figcaption></figure><figure><div class=\"kx-gradient-background\" data-art=\"lavender-dusk\" data-ratio=\"cover\"></div><figcaption>Lavender Dusk</figcaption></figure><figure><div class=\"kx-gradient-background\" data-art=\"smoked-bronze\" data-ratio=\"cover\"></div><figcaption>Smoked Bronze</figcaption></figure></div>"
  },
  {
    "id": "glass-overlay",
    "title": "Banner with glass overlay",
    "summary": "A short title on a glass Card over a responsive right-focused crop.",
    "mobile": true,
    "html": "<section class=\"kx-gradient-background kx-gradient-background-demo\" data-art=\"champagne-folds\" data-focal=\"right\" data-ratio=\"banner\">\n  <div class=\"kx-card\" data-surface=\"glass\">\n    <h3 class=\"kx-card-title\">A quieter first impression</h3>\n    <p class=\"kx-card-body\">A readable layer over the decorative image, even when blur is off.</p>\n  </div>\n</section>"
  }
],
"chart-frame": [
    {
      "id": "custom-visual",
      "title": "Custom visualization",
      "summary": "Only use the shell when an existing chart type does not fit.",
      "html": "<figure class=\"kx-chart\">\n  <figcaption><h3>Manual chart frame</h3><p class=\"kx-chart-period\">Points · Session 1</p></figcaption>\n  <p class=\"kx-chart-note\">Use this frame only when the chart type you need is not already available.</p>\n  <p class=\"kx-chart-annotation\" role=\"img\" aria-label=\"Scoring illustration: 20 points\"><strong aria-hidden=\"true\">20 points</strong></p>\n  <details><summary>View data table</summary><table><caption>Points by session</caption><thead><tr><th scope=\"col\">Session</th><th scope=\"col\">Points</th></tr></thead><tbody><tr><th scope=\"row\">Session 1</th><td>20</td></tr></tbody></table></details>\n</figure>"
    }
  ],
  "line-chart": [
    {
      "id": "dashboard",
      "title": "Revenue over time",
      "summary": "Use two to eight ordered observations. Keep the comparison interval and cadence aligned; a dashed line distinguishes the second series.",
      "html": "<kx-chart class=\"kx-chart\" data-kind=\"line\" data-axis-prefix=\"$\" data-axis-suffix=\"k\" data-axis-min=\"60\" data-description=\"Monthly revenue increased during both periods, with the current quarter ahead each month.\">\n  <h3>Revenue over time</h3>\n  <p class=\"kx-chart-period\">Monthly net revenue · USD</p>\n  <p class=\"kx-chart-note\">Revenue rose each month, finishing June at $92k.</p>\n  <div data-chart-plot></div>\n  <details open><summary>View data table</summary>\n    <table>\n      <caption>Monthly revenue in USD thousands, periods aligned by month of quarter</caption>\n      <thead><tr><th scope=\"col\">Month</th><th scope=\"col\">Apr–Jun 2026</th><th scope=\"col\">Jan–Mar 2026</th></tr></thead>\n      <tbody>\n        <tr><th scope=\"row\" data-label=\"Apr\">Apr / Jan</th><td data-value=\"79\">79</td><td data-value=\"72\">72</td></tr>\n        <tr><th scope=\"row\" data-label=\"May\">May / Feb</th><td data-value=\"85\">85</td><td data-value=\"78\">78</td></tr>\n        <tr><th scope=\"row\" data-label=\"Jun\">Jun / Mar</th><td data-value=\"92\">92</td><td data-value=\"80\">80</td></tr>\n      </tbody>\n    </table>\n  </details>\n</kx-chart>"
    },
    {
      "id": "mobile",
      "title": "Museum visits by week",
      "summary": "A non-dashboard example at a narrow viewport.",
      "mobile": true,
      "html": "<kx-chart class=\"kx-chart\" data-kind=\"line\" data-description=\"A single series shows lower attendance in week two and increases in weeks three and four.\">\n  <h3>Museum visits by week</h3>\n  <p class=\"kx-chart-period\">Visits · Four weeks in May</p>\n  <p class=\"kx-chart-note\">Attendance recovered after a quiet second week.</p>\n  <div data-chart-plot></div>\n  <details open><summary>View data table</summary>\n    <table>\n      <caption>Visits by week</caption>\n      <thead><tr><th scope=\"col\">Week</th><th scope=\"col\">Visits</th></tr></thead>\n      <tbody>\n        <tr><th scope=\"row\">May 4</th><td data-value=\"280\">280</td></tr>\n        <tr><th scope=\"row\">May 11</th><td data-value=\"210\">210</td></tr>\n        <tr><th scope=\"row\">May 18</th><td data-value=\"320\">320</td></tr>\n        <tr><th scope=\"row\">May 25</th><td data-value=\"380\">380</td></tr>\n      </tbody>\n    </table>\n  </details>\n</kx-chart>"
    }
  ],
  "bar-chart": [
    {
      "id": "dashboard",
      "title": "Team revenue vs target",
      "summary": "Use one to eight categories, start bars at zero, and show the optional target as a marker and a value.",
      "html": "<kx-chart class=\"kx-chart\" data-kind=\"bar\" data-axis-prefix=\"$\" data-axis-suffix=\"k\" data-description=\"Revenue compared with target by team. Solid bars show actual values; thin vertical markers show targets.\">\n  <h3>Team revenue vs target</h3>\n  <p class=\"kx-chart-period\">Net revenue · USD · Apr–Jun 2026</p>\n  <p class=\"kx-chart-note\">Enterprise and Self-serve exceeded target; Partnerships was $6k short.</p>\n  <div data-chart-plot></div>\n  <details open><summary>View data table</summary>\n    <table>\n      <caption>Actual and target revenue by team in USD thousands</caption>\n      <thead><tr><th scope=\"col\">Team</th><th scope=\"col\">Actual</th><th scope=\"col\">Target</th></tr></thead>\n      <tbody>\n        <tr><th scope=\"row\">Enterprise</th><td data-value=\"108\">108</td><td data-value=\"100\">100</td></tr>\n        <tr><th scope=\"row\">Self-serve</th><td data-value=\"92\">92</td><td data-value=\"85\">85</td></tr>\n        <tr><th scope=\"row\">Partnerships</th><td data-value=\"56\">56</td><td data-value=\"62\">62</td></tr>\n      </tbody>\n    </table>\n  </details>\n</kx-chart>"
    },
    {
      "id": "mobile",
      "title": "Event registrations",
      "summary": "A non-dashboard example at a narrow viewport.",
      "mobile": true,
      "html": "<kx-chart class=\"kx-chart\" data-kind=\"bar\" data-description=\"Registrations compared across three cities.\">\n  <h3>Event registrations</h3>\n  <p class=\"kx-chart-period\">People · June community workshops</p>\n  <p class=\"kx-chart-note\">Hanoi has the most registrations.</p>\n  <div data-chart-plot></div>\n  <details open><summary>View data table</summary>\n    <table>\n      <caption>Event registrations by city</caption>\n      <thead><tr><th scope=\"col\">City</th><th scope=\"col\">Registrations</th></tr></thead>\n      <tbody>\n        <tr><th scope=\"row\">Hanoi</th><td data-value=\"160\">160</td></tr>\n        <tr><th scope=\"row\">Da Nang</th><td data-value=\"86\">86</td></tr>\n        <tr><th scope=\"row\">Ho Chi Minh City</th><td data-value=\"124\">124</td></tr>\n      </tbody>\n    </table>\n  </details>\n</kx-chart>"
    }
  ],
  "donut-chart": [
    {
      "id": "dashboard",
      "title": "Traffic sources",
      "summary": "Use one to four mutually exclusive categories measured in the same unit. Keep source order stable so its numbers remain meaningful.",
      "html": "<kx-chart class=\"kx-chart\" data-kind=\"donut\" data-total-label=\"Sessions\" data-description=\"Share of sessions by source; Organic search is the largest source at 42 percent.\">\n  <h3>Traffic sources</h3>\n  <p class=\"kx-chart-period\">Site sessions · Apr–Jun 2026</p>\n  <p class=\"kx-chart-note\">Organic search accounted for 42% of sessions.</p>\n  <div data-chart-plot></div>\n  <details open><summary>View data table</summary>\n    <table>\n      <caption>Sessions by acquisition source</caption>\n      <thead><tr><th scope=\"col\">Source</th><th scope=\"col\">Sessions</th></tr></thead>\n      <tbody>\n        <tr><th scope=\"row\">Organic search</th><td data-value=\"5208\">5,208</td></tr>\n        <tr><th scope=\"row\">Direct</th><td data-value=\"3472\">3,472</td></tr>\n        <tr><th scope=\"row\">Referral</th><td data-value=\"2232\">2,232</td></tr>\n        <tr><th scope=\"row\">Paid</th><td data-value=\"1488\">1,488</td></tr>\n      </tbody>\n    </table>\n  </details>\n</kx-chart>"
    },
    {
      "id": "mobile",
      "title": "Workshop budget",
      "summary": "A non-dashboard example at a narrow viewport.",
      "mobile": true,
      "html": "<kx-chart class=\"kx-chart\" data-kind=\"donut\" data-description=\"Share of total workshop budget divided among venue, materials and catering.\">\n  <h3>Workshop budget</h3>\n  <p class=\"kx-chart-period\">USD · June 2026</p>\n  <p class=\"kx-chart-note\">Venue is the largest budget item.</p>\n  <div data-chart-plot></div>\n  <details open><summary>View data table</summary>\n    <table>\n      <caption>Workshop budget in USD</caption>\n      <thead><tr><th scope=\"col\">Category</th><th scope=\"col\">Budget</th></tr></thead>\n      <tbody>\n        <tr><th scope=\"row\">Venue</th><td data-value=\"4500\">4,500</td></tr>\n        <tr><th scope=\"row\">Materials</th><td data-value=\"2500\">2,500</td></tr>\n        <tr><th scope=\"row\">Catering</th><td data-value=\"3000\">3,000</td></tr>\n      </tbody>\n    </table>\n  </details>\n</kx-chart>"
    }
  ],
  "stat-card": [{"mobile":true,"html":"<article class=\"kx-card kx-stat-card\">\n  <h3 class=\"kx-card-title\">Net revenue</h3>\n  <p class=\"kx-stat-card-period\">October 2026</p>\n  <p class=\"kx-stat-card-value\">$84,260</p>\n  <p class=\"kx-stat-card-comparison\"><span class=\"kx-badge kx-stat-card-delta\" data-tone=\"success\">Up 12.4%</span> <span>vs September 2026</span></p>\n</article>\n<article class=\"kx-card kx-stat-card\">\n  <h3 class=\"kx-card-title\">Refund rate</h3>\n  <p class=\"kx-stat-card-period\">October 2026</p>\n  <p class=\"kx-stat-card-value\">2.8%</p>\n  <p class=\"kx-stat-card-comparison\"><span class=\"kx-badge kx-stat-card-delta\" data-tone=\"success\">Down 0.4 points</span> <span>vs September 2026</span></p>\n</article>\n<article class=\"kx-card kx-stat-card\">\n  <h3 class=\"kx-card-title\">Returning customers</h3>\n  <p class=\"kx-stat-card-period\">October 2026</p>\n  <p class=\"kx-stat-card-value\">No data</p>\n  <p class=\"kx-stat-card-comparison\">Comparison becomes available after the next monthly report.</p>\n</article>\r\n","summary":"A KPI tile for reporting, account summaries, and dashboards, with a value, period, and change against a named baseline.","id":"basic","title":"Stats Card"}],
  "news-card": [{"mobile":true,"html":"<article class=\"kx-card kx-news-card\">\n  <p class=\"kx-news-card-meta\"><span>Operations</span><time datetime=\"2026-10-28\">Oct 28, 2026</time></p>\n  <h3 class=\"kx-card-title\">Weekend delivery expands to three cities</h3>\n  <p class=\"kx-card-body\">The new delivery windows cover Hanoi, Da Nang, and Ho Chi Minh City starting next month.</p>\n  <a class=\"kx-news-card-link\" href=\"#weekend-delivery-story\">Read the weekend delivery update</a>\n</article>\n<section id=\"weekend-delivery-story\" class=\"kx-card\">\n  <h3 class=\"kx-card-title\">Weekend delivery details</h3>\n  <p class=\"kx-card-body\">Customers in the three launch cities can select a Saturday delivery slot beginning November 7.</p>\n</section>\r\n","summary":"An article preview for editorial feeds, announcements, and app updates, with a headline, category, date, summary, and link.","id":"basic","title":"News Card"}],
  "product-card": [{"mobile":true,"html":"<article class=\"kx-card kx-product-card\">\n  <div class=\"kx-product-card-placeholder\">Product photo unavailable</div>\n  <h3 class=\"kx-card-title\">Form Desk Lamp</h3>\n  <p class=\"kx-product-card-meta\">Lighting · SKU LT-024</p>\n  <p class=\"kx-product-card-facts\"><span class=\"kx-product-card-price\">$149.00</span><span class=\"kx-badge\" data-tone=\"success\">In stock</span></p>\n  <a class=\"kx-product-card-link\" href=\"#form-desk-lamp-details\">View Form Desk Lamp details</a>\n</article>\n<section id=\"form-desk-lamp-details\" class=\"kx-card\">\n  <h3 class=\"kx-card-title\">Form Desk Lamp details</h3>\n  <p class=\"kx-card-body\">Matte black shade, dimmable warm-white LED. 42 units available.</p>\n</section>\r\n","summary":"A product preview for storefront grids, catalog pages, and inventory views, with a thumbnail, price, availability, and product link.","id":"basic","title":"Product Card"}],
  ...DATA_COMPONENT_STORIES,
  ...OVERLAY_NAV_STORIES,
  button: [
    {
      id: "intents",
      title: "Intents",
      summary: "One primary per view; accent for marketing CTAs; danger for destructive.",
      html: `
<div class="demo-row">
  <button class="kx-btn" data-intent="primary">Primary</button>
  <button class="kx-btn" data-intent="accent">Accent</button>
  <button class="kx-btn" data-intent="secondary">Secondary</button>
  <button class="kx-btn" data-intent="ghost">Ghost</button>
  <button class="kx-btn" data-intent="danger">Danger</button>
</div>`
    },
    {
      id: "sizes",
      title: "Sizes",
      summary: "Three sizes share tokens so density stays consistent.",
      html: `
<div class="demo-row">
  <button class="kx-btn" data-intent="primary" data-size="sm">Small</button>
  <button class="kx-btn" data-intent="primary" data-size="md">Medium</button>
  <button class="kx-btn" data-intent="primary" data-size="lg">Large</button>
</div>`
    },
    {
      id: "states",
      title: "States",
      summary: "Hover and focus happen on interaction; loading and disabled are shown here.",
      html: `
<div class="demo-row">
  <button class="kx-btn" data-intent="primary">Default</button>
  <button class="kx-btn" data-intent="primary" aria-busy="true">Saving</button>
  <button class="kx-btn" data-intent="primary" disabled>Disabled</button>
  <button class="kx-btn" data-intent="danger" aria-busy="true">Deleting</button>
</div>`
    },
    {
      id: "mobile-actions",
      title: "Mobile form actions",
      summary: "Stacked, full-width, primary last — practical on phones.",
      mobile: true,
      html: `
<div class="demo-mobile-form">
  <button class="kx-btn" data-intent="primary" style="width:100%">Create account</button>
  <button class="kx-btn" data-intent="ghost"   style="width:100%">Cancel</button>
</div>`
    }
  ],

  input: [
    {
      id: "types",
      title: "Types at the same size",
      summary: "Every type at size=md produces the same bounding box.",
      html: `
<div class="demo-col" style="max-width:420px">
  <label class="kx-field">
    <span class="kx-field-label">Work email</span>
    <input class="kx-input" type="email" placeholder="you@company.com" />
  </label>
  <label class="kx-field">
    <span class="kx-field-label">Password</span>
    <input class="kx-input" type="password" placeholder="••••••••" />
  </label>
  <label class="kx-field">
    <span class="kx-field-label">Search</span>
    <input class="kx-input" type="search" placeholder="Search docs…" />
  </label>
</div>`
    },
    {
      id: "sizes",
      title: "Sizes",
      summary: "sm, md, lg heights come from input.height.* component tokens.",
      html: `
<div class="demo-col" style="max-width:420px">
  <label class="kx-field" data-size="sm"><span class="kx-field-label">Small</span><input class="kx-input" type="text" placeholder="sm" /></label>
  <label class="kx-field"                ><span class="kx-field-label">Medium</span><input class="kx-input" type="text" placeholder="md (default)" /></label>
  <label class="kx-field" data-size="lg"><span class="kx-field-label">Large</span><input class="kx-input" type="text" placeholder="lg" /></label>
</div>`
    },
    {
      id: "states",
      title: "Validation states",
      summary: "Error uses aria-invalid and a linked error message. Disabled gets a muted surface.",
      html: `
<div class="demo-col" style="max-width:420px">
  <label class="kx-field">
    <span class="kx-field-label">Email</span>
    <input class="kx-input" type="email" value="hello@kinetic.dev" />
    <span class="kx-field-hint">We only use this to sign you in.</span>
  </label>
  <label class="kx-field" data-state="error">
    <span class="kx-field-label">Password</span>
    <input class="kx-input" type="password" aria-invalid="true" value="short" aria-describedby="pw-err" />
    <span id="pw-err" class="kx-field-error">At least 10 characters.</span>
  </label>
  <label class="kx-field">
    <span class="kx-field-label">Team ID</span>
    <input class="kx-input" type="text" value="kinetic-01" disabled />
    <span class="kx-field-hint">Contact admin to change.</span>
  </label>
</div>`
    },
    {
      id: "mobile-stack",
      title: "Mobile stack",
      summary: "Full-width fields with practical label/hint spacing on phones.",
      mobile: true,
      html: `
<form class="demo-mobile-form" novalidate>
  <label class="kx-field">
    <span class="kx-field-label">Work email</span>
    <input class="kx-input" type="email" placeholder="you@company.com" autocomplete="email" />
  </label>
  <label class="kx-field">
    <span class="kx-field-label">Search</span>
    <input class="kx-input" type="search" placeholder="Search docs…" />
  </label>
  <button class="kx-btn" data-intent="primary" style="width:100%">Continue</button>
</form>`
    }
  ],

  card: [
    {"id":"glass","title":"Frosted glass","summary":"Translucent editorial overlay on a decorative backdrop; a solid surface replaces blur when unavailable or reduced.","mobile":true,"html":"<div class=\"demo-glass-scene\"><section class=\"kx-card\" data-surface=\"glass\">\n  <h3 class=\"kx-card-title\">A quieter overlay</h3>\n  <div class=\"kx-card-body\">Glass lets a decorative background show through. A solid surface takes over when blurring is unavailable.</div>\n</section></div>"},
    {
      id: "surfaces",
      title: "Surfaces",
      summary: "Default, subtle and inverse. See Frosted glass for the translucent variant. Inverse uses the paired fg token to keep AA.",
      html: `
<div class="demo-row" style="align-items:stretch">
  <section class="kx-card" style="max-width:280px">
    <header class="kx-card-header"><h3 class="kx-card-title">Default</h3></header>
    <div class="kx-card-body">Raised surface on bg.elevated with a warm one-pixel border.</div>
  </section>
  <section class="kx-card" data-surface="subtle" style="max-width:280px">
    <header class="kx-card-header"><h3 class="kx-card-title">Subtle</h3></header>
    <div class="kx-card-body">A whisper of elevation from bg.subtle.</div>
  </section>
  <section class="kx-card" data-surface="inverse" style="max-width:280px">
    <header class="kx-card-header"><h3 class="kx-card-title">Inverse</h3></header>
    <div class="kx-card-body">For hero promos and upgrade prompts.</div>
  </section>
</div>`
    },
    {
      id: "with-actions",
      title: "With header + actions",
      summary: "Card pairs with Badge for status and Button for the primary action.",
      html: `
<section class="kx-card" style="max-width:420px">
  <header class="kx-card-header">
    <h3 class="kx-card-title">Deployments</h3>
    <span class="kx-badge" data-tone="success">live</span>
  </header>
  <div class="kx-card-body">12 builds this week. Last deploy 4m ago on main.</div>
  <footer class="kx-card-footer">
    <button class="kx-btn" data-intent="ghost"   data-size="sm">Logs</button>
    <button class="kx-btn" data-intent="primary" data-size="sm">Deploy</button>
  </footer>
</section>`
    },
    {
      id: "mobile-card",
      title: "Mobile card",
      summary: "Width tracks the viewport; actions align at the end.",
      mobile: true,
      html: `
<section class="kx-card">
  <header class="kx-card-header">
    <h3 class="kx-card-title">Billing</h3>
    <span class="kx-badge" data-tone="warning">action</span>
  </header>
  <div class="kx-card-body">Your card expires next month. Update it before the Jan 4 renewal.</div>
  <footer class="kx-card-footer">
    <button class="kx-btn" data-intent="primary" data-size="sm">Update card</button>
  </footer>
</section>`
    }
  ],

  badge: [
    {
      id: "tones",
      title: "Tones",
      summary: "Neutral, accent, and four status tones. Always pair tone with a word.",
      html: `
<div class="demo-row">
  <span class="kx-badge">draft</span>
  <span class="kx-badge" data-tone="accent">new</span>
  <span class="kx-badge" data-tone="success">live</span>
  <span class="kx-badge" data-tone="warning">at risk</span>
  <span class="kx-badge" data-tone="danger">blocked</span>
  <span class="kx-badge" data-tone="info">beta</span>
</div>`
    },
    {
      id: "in-heading",
      title: "In a heading",
      summary: "Badge aligns to the heading's baseline when grouped with gap.",
      html: `
<div class="demo-col" style="max-width:420px">
  <h3 style="margin:0; display:inline-flex; gap:8px; align-items:center; font-family:var(--kx-font-family-sans)">
    Deployments <span class="kx-badge" data-tone="success">live</span>
  </h3>
  <h3 style="margin:0; display:inline-flex; gap:8px; align-items:center; font-family:var(--kx-font-family-sans)">
    Billing <span class="kx-badge" data-tone="warning">action</span>
  </h3>
</div>`
    },
    {
      id: "mobile-list",
      title: "Mobile list rows",
      summary: "Badge at row end — quick scannable status on a small screen.",
      mobile: true,
      html: `
<ul class="demo-list">
  <li><span>Production</span> <span class="kx-badge" data-tone="success">live</span></li>
  <li><span>Preview</span>    <span class="kx-badge" data-tone="info">beta</span></li>
  <li><span>Billing</span>    <span class="kx-badge" data-tone="warning">action</span></li>
  <li><span>Scheduled job</span> <span class="kx-badge" data-tone="danger">failed</span></li>
</ul>`
    }
  ],

  textarea: [
    {
      id: "notes",
      title: "Notes field",
      summary: "Multi-line input with a visible label and optional hint.",
      html: `
<label class="kx-field" style="max-width:420px">
  <span class="kx-field-label">Release notes</span>
  <textarea class="kx-textarea" rows="4" placeholder="What changed in this release?"></textarea>
  <span class="kx-field-hint">Markdown is supported. Visible on the public changelog.</span>
</label>`
    },
    {
      id: "error",
      title: "Validation error",
      summary: "aria-invalid plus a linked error message. Matches Input error visuals.",
      html: `
<label class="kx-field" data-state="error" style="max-width:420px">
  <span class="kx-field-label">Reason</span>
  <textarea class="kx-textarea" rows="3" aria-invalid="true" aria-describedby="r-err">no</textarea>
  <span id="r-err" class="kx-field-error">Please describe the reason in at least one sentence.</span>
</label>`
    },
    {
      id: "mobile-stack",
      title: "Mobile stack",
      summary: "Full-width textarea with a tight footer action.",
      mobile: true,
      html: `
<form class="demo-mobile-form">
  <label class="kx-field">
    <span class="kx-field-label">Feedback</span>
    <textarea class="kx-textarea" rows="5" placeholder="Tell us what's missing…"></textarea>
  </label>
  <button class="kx-btn" data-intent="primary" style="width:100%">Send feedback</button>
</form>`
    }
  ],

  checkbox: [
    {
      id: "states",
      title: "States",
      summary: "Unchecked, checked, indeterminate, disabled, error.",
      html: `
<div class="demo-col" style="gap:10px">
  <label class="kx-check"><input type="checkbox" class="kx-check-input" /><span class="kx-check-box" aria-hidden="true"></span><span class="kx-check-label">Unchecked</span></label>
  <label class="kx-check"><input type="checkbox" class="kx-check-input" checked /><span class="kx-check-box" aria-hidden="true"></span><span class="kx-check-label">Checked</span></label>
  <label class="kx-check"><input type="checkbox" class="kx-check-input" id="ind" /><span class="kx-check-box" aria-hidden="true"></span><span class="kx-check-label">Indeterminate (3 of 5 selected)</span></label>
  <label class="kx-check"><input type="checkbox" class="kx-check-input" disabled /><span class="kx-check-box" aria-hidden="true"></span><span class="kx-check-label">Disabled</span></label>
  <label class="kx-check" data-state="error"><input type="checkbox" class="kx-check-input" /><span class="kx-check-box" aria-hidden="true"></span><span class="kx-check-label">Error — accept to continue</span></label>
</div>
<script>document.getElementById('ind').indeterminate = true;<\/script>`
    },
    {
      id: "mobile-consent",
      title: "Mobile consent list",
      summary: "Tap targets include the whole row (label is the hit area).",
      mobile: true,
      html: `
<div class="demo-col" style="gap:12px">
  <label class="kx-check"><input type="checkbox" class="kx-check-input" checked /><span class="kx-check-box" aria-hidden="true"></span><span class="kx-check-label">Email product updates</span></label>
  <label class="kx-check"><input type="checkbox" class="kx-check-input" /><span class="kx-check-box" aria-hidden="true"></span><span class="kx-check-label">SMS security alerts</span></label>
  <label class="kx-check"><input type="checkbox" class="kx-check-input" checked /><span class="kx-check-box" aria-hidden="true"></span><span class="kx-check-label">In-app tips</span></label>
</div>`
    }
  ],

  "radio-group": [
    {
      id: "vertical",
      title: "Vertical group",
      summary: "Legend names the group; arrow keys move native selection.",
      html: `
<fieldset class="kx-radio-group" role="radiogroup" aria-labelledby="rg-v">
  <legend id="rg-v" class="kx-radio-legend">Billing cycle</legend>
  <label class="kx-radio"><input type="radio" name="rgv" value="m" class="kx-radio-input" checked /><span class="kx-radio-dot" aria-hidden="true"></span><span class="kx-radio-label">Monthly — $12/mo</span></label>
  <label class="kx-radio"><input type="radio" name="rgv" value="a" class="kx-radio-input" /><span class="kx-radio-dot" aria-hidden="true"></span><span class="kx-radio-label">Annual — $120/yr (save 2 months)</span></label>
</fieldset>`
    },
    {
      id: "horizontal",
      title: "Horizontal group",
      summary: "Use when labels are short and the group fits on one row.",
      html: `
<fieldset class="kx-radio-group" data-orientation="horizontal" role="radiogroup" aria-labelledby="rg-h">
  <legend id="rg-h" class="kx-radio-legend">Visibility</legend>
  <label class="kx-radio"><input type="radio" name="rgh" value="p" class="kx-radio-input" checked /><span class="kx-radio-dot" aria-hidden="true"></span><span class="kx-radio-label">Public</span></label>
  <label class="kx-radio"><input type="radio" name="rgh" value="t" class="kx-radio-input" /><span class="kx-radio-dot" aria-hidden="true"></span><span class="kx-radio-label">Team</span></label>
  <label class="kx-radio"><input type="radio" name="rgh" value="o" class="kx-radio-input" /><span class="kx-radio-dot" aria-hidden="true"></span><span class="kx-radio-label">Only me</span></label>
</fieldset>`
    },
    {
      id: "mobile-stack",
      title: "Mobile stack",
      summary: "Full-width hit area. Switch orientation to vertical on phones.",
      mobile: true,
      html: `
<fieldset class="kx-radio-group" role="radiogroup" aria-labelledby="rg-m">
  <legend id="rg-m" class="kx-radio-legend">Theme</legend>
  <label class="kx-radio"><input type="radio" name="rgm" value="s" class="kx-radio-input" checked /><span class="kx-radio-dot" aria-hidden="true"></span><span class="kx-radio-label">System</span></label>
  <label class="kx-radio"><input type="radio" name="rgm" value="l" class="kx-radio-input" /><span class="kx-radio-dot" aria-hidden="true"></span><span class="kx-radio-label">Light</span></label>
  <label class="kx-radio"><input type="radio" name="rgm" value="d" class="kx-radio-input" /><span class="kx-radio-dot" aria-hidden="true"></span><span class="kx-radio-label">Dark</span></label>
</fieldset>`
    }
  ],

  switch: [
    {
      id: "states",
      title: "States",
      summary: "Off, on, disabled. Switch applies immediately — no Save needed.",
      html: `
<div class="demo-col" style="gap:14px">
  <label class="kx-switch">
    <input type="checkbox" role="switch" class="kx-switch-input" />
    <span class="kx-switch-track" aria-hidden="true"><span class="kx-switch-thumb"></span></span>
    <span class="kx-switch-label">Email notifications</span>
  </label>
  <label class="kx-switch">
    <input type="checkbox" role="switch" class="kx-switch-input" checked />
    <span class="kx-switch-track" aria-hidden="true"><span class="kx-switch-thumb"></span></span>
    <span class="kx-switch-label">SMS security alerts<span class="kx-field-hint">We'll text when a new device signs in.</span></span>
  </label>
  <label class="kx-switch">
    <input type="checkbox" role="switch" class="kx-switch-input" disabled />
    <span class="kx-switch-track" aria-hidden="true"><span class="kx-switch-thumb"></span></span>
    <span class="kx-switch-label">Daily digest (requires email on)</span>
  </label>
</div>`
    },
    {
      id: "mobile-settings",
      title: "Mobile settings list",
      summary: "Switches sit on the right end with a hint under the label.",
      mobile: true,
      html: `
<div class="demo-col" style="gap:14px">
  <label class="kx-switch" style="justify-content:space-between; width:100%">
    <span class="kx-switch-label">Face ID<span class="kx-field-hint">Use biometric to unlock.</span></span>
    <input type="checkbox" role="switch" class="kx-switch-input" checked />
    <span class="kx-switch-track" aria-hidden="true"><span class="kx-switch-thumb"></span></span>
  </label>
  <label class="kx-switch" style="justify-content:space-between; width:100%">
    <span class="kx-switch-label">Sync over cellular<span class="kx-field-hint">Uses up to 20MB per day.</span></span>
    <input type="checkbox" role="switch" class="kx-switch-input" />
    <span class="kx-switch-track" aria-hidden="true"><span class="kx-switch-thumb"></span></span>
  </label>
</div>`
    }
  ],

  select: [
    {
      id: "basic",
      title: "Basic",
      summary: "Native <select> styled to match the Input baseline. OS-level picker on mobile.",
      html: `
<div class="demo-col" style="max-width:420px">
  <label class="kx-field">
    <span class="kx-field-label">Role</span>
    <select class="kx-select">
      <option>Admin</option>
      <option selected>Editor</option>
      <option>Viewer</option>
    </select>
    <span class="kx-field-hint">Editors can publish; Viewers can read only.</span>
  </label>
</div>`
    },
    {
      id: "sizes",
      title: "Sizes",
      summary: "sm / md / lg match input heights so they compose on the same row.",
      html: `
<div class="demo-col" style="max-width:420px">
  <label class="kx-field" data-size="sm"><span class="kx-field-label">Small</span><select class="kx-select"><option>sm</option></select></label>
  <label class="kx-field"                ><span class="kx-field-label">Medium</span><select class="kx-select"><option>md (default)</option></select></label>
  <label class="kx-field" data-size="lg"><span class="kx-field-label">Large</span><select class="kx-select"><option>lg</option></select></label>
</div>`
    },
    {
      id: "mobile-picker",
      title: "Mobile picker",
      summary: "The OS picker owns the popover; the trigger stays flush with the input baseline.",
      mobile: true,
      html: `
<label class="kx-field">
  <span class="kx-field-label">Country</span>
  <select class="kx-select">
    <option>Vietnam</option>
    <option>Japan</option>
    <option>United States</option>
    <option>Germany</option>
  </select>
</label>`
    }
  ],

  tabs: [
    {
      id: "basic",
      title: "Three sections",
      summary: "Arrow keys traverse the tablist; focus follows selection (roving tabindex).",
      html: `
<div class="kx-tabs">
  <div class="kx-tabs-list" role="tablist" aria-label="Settings">
    <button class="kx-tabs-tab" role="tab" id="st1" aria-controls="sp1" aria-selected="true"  tabindex="0">Profile</button>
    <button class="kx-tabs-tab" role="tab" id="st2" aria-controls="sp2" aria-selected="false" tabindex="-1">Notifications</button>
    <button class="kx-tabs-tab" role="tab" id="st3" aria-controls="sp3" aria-selected="false" tabindex="-1">Billing</button>
  </div>
  <section class="kx-tabs-panel" role="tabpanel" id="sp1" aria-labelledby="st1">
    <p style="margin:0; color:var(--kx-color-fg-muted); font-size:14px">Profile fields go here — name, avatar, time zone.</p>
  </section>
  <section class="kx-tabs-panel" role="tabpanel" id="sp2" aria-labelledby="st2" hidden>
    <p style="margin:0; color:var(--kx-color-fg-muted); font-size:14px">Notification preferences.</p>
  </section>
  <section class="kx-tabs-panel" role="tabpanel" id="sp3" aria-labelledby="st3" hidden>
    <p style="margin:0; color:var(--kx-color-fg-muted); font-size:14px">Billing details.</p>
  </section>
</div>`
    },
    {
      id: "mobile-scroll",
      title: "Mobile scrolling tablist",
      summary: "Tablist scrolls horizontally when labels don't fit — selection stays visible.",
      mobile: true,
      html: `
<div class="kx-tabs">
  <div class="kx-tabs-list" role="tablist" aria-label="Analytics">
    <button class="kx-tabs-tab" role="tab" aria-controls="mp1" aria-selected="true"  tabindex="0">Overview</button>
    <button class="kx-tabs-tab" role="tab" aria-controls="mp2" aria-selected="false" tabindex="-1">Traffic</button>
    <button class="kx-tabs-tab" role="tab" aria-controls="mp3" aria-selected="false" tabindex="-1">Conversions</button>
    <button class="kx-tabs-tab" role="tab" aria-controls="mp4" aria-selected="false" tabindex="-1">Retention</button>
    <button class="kx-tabs-tab" role="tab" aria-controls="mp5" aria-selected="false" tabindex="-1">Funnels</button>
  </div>
  <section class="kx-tabs-panel" role="tabpanel" id="mp1">
    <p style="margin:0; color:var(--kx-color-fg-muted); font-size:14px">Scroll the tablist horizontally — tab labels never truncate or wrap.</p>
  </section>
  <section class="kx-tabs-panel" role="tabpanel" id="mp2" hidden></section>
  <section class="kx-tabs-panel" role="tabpanel" id="mp3" hidden></section>
  <section class="kx-tabs-panel" role="tabpanel" id="mp4" hidden></section>
  <section class="kx-tabs-panel" role="tabpanel" id="mp5" hidden></section>
</div>`
    }
  ],

  alert: [
    {
      id: "tones",
      title: "Four tones",
      summary: "Each tone carries both color and icon so meaning survives color-blindness.",
      html: `
<div class="demo-col" style="gap:10px; max-width:520px">
  <div class="kx-alert" data-tone="info"    role="status"><div><h3 class="kx-alert-title">Heads up</h3><p class="kx-alert-body">A new version ships next Monday.</p></div></div>
  <div class="kx-alert" data-tone="success" role="status"><div><h3 class="kx-alert-title">Saved</h3><p class="kx-alert-body">Your settings have been updated.</p></div></div>
  <div class="kx-alert" data-tone="warning" role="status"><div><h3 class="kx-alert-title">Approaching limit</h3><p class="kx-alert-body">You've used 92% of this month's quota.</p></div></div>
  <div class="kx-alert" data-tone="danger"  role="alert"><div><h3 class="kx-alert-title">Payment failed</h3><p class="kx-alert-body">Update your card to avoid service interruption.</p></div></div>
</div>`
    },
    {
      id: "mobile-inline",
      title: "Inline on a form",
      summary: "Non-blocking confirmation for a form that was just saved.",
      mobile: true,
      html: `
<div class="demo-col" style="gap:12px; width:100%">
  <div class="kx-alert" data-tone="success" role="status"><div><h3 class="kx-alert-title">Profile saved</h3><p class="kx-alert-body">It may take a few minutes to appear on your public page.</p></div></div>
  <button class="kx-btn" data-intent="primary" style="width:100%">Done</button>
</div>`
    }
  ],

  combobox: [
    {
      id: "basic",
      title: "Filter as you type",
      summary: "Down opens the menu; typing filters; Enter selects; Escape closes.",
      html: `
<div style="min-height:320px; max-width:420px">
  <label class="kx-field">
    <span class="kx-field-label">Country</span>
    <div class="kx-combobox" data-kx-combobox>
      <input class="kx-combobox-input" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="cb1-menu" placeholder="Start typing…" />
      <ul id="cb1-menu" class="kx-combobox-menu" role="listbox" hidden>
        <li class="kx-combobox-option" role="option">Vietnam</li>
        <li class="kx-combobox-option" role="option">Japan</li>
        <li class="kx-combobox-option" role="option">Germany</li>
        <li class="kx-combobox-option" role="option">United States</li>
        <li class="kx-combobox-option" role="option">United Kingdom</li>
        <li class="kx-combobox-option" role="option">Australia</li>
      </ul>
    </div>
    <span class="kx-field-hint">Pick a country or type to filter.</span>
  </label>
</div>`
    },
    {
      id: "mobile-assignee",
      title: "Mobile assignee picker",
      summary: "Long list stays usable on a phone — menu scrolls inside its max-height.",
      mobile: true,
      html: `
<div style="min-height:340px; width:100%">
  <label class="kx-field">
    <span class="kx-field-label">Assign to</span>
    <div class="kx-combobox" data-kx-combobox>
      <input class="kx-combobox-input" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="cb2-menu" placeholder="Search teammates…" />
      <ul id="cb2-menu" class="kx-combobox-menu" role="listbox" hidden>
        <li class="kx-combobox-option" role="option">Casey Example</li>
        <li class="kx-combobox-option" role="option">Linh Phan</li>
        <li class="kx-combobox-option" role="option">Minh Tran</li>
        <li class="kx-combobox-option" role="option">Hoang Pham</li>
        <li class="kx-combobox-option" role="option">Tuan Le</li>
        <li class="kx-combobox-option" role="option">Anh Vu</li>
        <li class="kx-combobox-option" role="option">Quyen Do</li>
      </ul>
    </div>
  </label>
</div>`
    }
  ],

  pagination: [
    {
      id: "basic",
      title: "Page 3 of 12",
      summary: "Ellipsis truncates the middle; Prev and Next are always visible.",
      html: `
<nav class="kx-pagination" aria-label="Pagination">
  <a class="kx-pagination-item" rel="prev" href="#">Prev</a>
  <a class="kx-pagination-item" href="#">1</a>
  <a class="kx-pagination-item" href="#">2</a>
  <a class="kx-pagination-item" aria-current="page" href="#">3</a>
  <a class="kx-pagination-item" href="#">4</a>
  <span class="kx-pagination-ellipsis" aria-hidden="true">…</span>
  <a class="kx-pagination-item" href="#">12</a>
  <a class="kx-pagination-item" rel="next" href="#">Next</a>
</nav>`
    },
    {
      id: "boundaries",
      title: "First and last page",
      summary: "Prev is disabled on page 1; Next is disabled on the last page.",
      html: `
<div class="demo-col" style="gap:16px">
  <nav class="kx-pagination" aria-label="Pagination (first page)">
    <a class="kx-pagination-item" aria-disabled="true" rel="prev">Prev</a>
    <a class="kx-pagination-item" aria-current="page" href="#">1</a>
    <a class="kx-pagination-item" href="#">2</a>
    <a class="kx-pagination-item" href="#">3</a>
    <a class="kx-pagination-item" rel="next" href="#">Next</a>
  </nav>
  <nav class="kx-pagination" aria-label="Pagination (last page)">
    <a class="kx-pagination-item" rel="prev" href="#">Prev</a>
    <a class="kx-pagination-item" href="#">5</a>
    <a class="kx-pagination-item" href="#">6</a>
    <a class="kx-pagination-item" aria-current="page" href="#">7</a>
    <a class="kx-pagination-item" aria-disabled="true" rel="next">Next</a>
  </nav>
</div>`
    },
    {
      id: "mobile",
      title: "Mobile — compact",
      summary: "At 320–390px, the control still fits one row; labels stay touchable.",
      mobile: true,
      html: `
<nav class="kx-pagination" data-align="center" aria-label="Pagination">
  <a class="kx-pagination-item" rel="prev" href="#">Prev</a>
  <a class="kx-pagination-item" href="#">1</a>
  <a class="kx-pagination-item" aria-current="page" href="#">2</a>
  <a class="kx-pagination-item" href="#">3</a>
  <a class="kx-pagination-item" rel="next" href="#">Next</a>
</nav>`
    }
  ],

  table: [
    {
      id: "basic",
      title: "Projects table",
      summary: "Scope attributes keep rows and columns announced correctly. Hover highlights the row.",
      html: `
<div class="kx-table-wrap">
  <table class="kx-table">
    <caption class="kx-visually-hidden">Projects</caption>
    <thead>
      <tr>
        <th scope="col"><button class="kx-table-sort" type="button">Name</button></th>
        <th scope="col">Status</th>
        <th scope="col" aria-sort="descending"><button class="kx-table-sort" type="button">Updated</button></th>
        <th scope="col" class="kx-table-actions-head"><span class="kx-visually-hidden">Actions</span></th>
      </tr>
    </thead>
    <tbody>
      <tr><th scope="row">kinetic-01</th><td><span class="kx-badge" data-tone="success">live</span></td><td>4m ago</td><td class="kx-table-rowactions"><button class="kx-btn" data-intent="ghost" data-size="sm">View</button></td></tr>
      <tr><th scope="row">docs-site</th><td><span class="kx-badge" data-tone="warning">action</span></td><td>1h ago</td><td class="kx-table-rowactions"><button class="kx-btn" data-intent="ghost" data-size="sm">View</button></td></tr>
      <tr><th scope="row">billing-api</th><td><span class="kx-badge" data-tone="danger">failed</span></td><td>yesterday</td><td class="kx-table-rowactions"><button class="kx-btn" data-intent="ghost" data-size="sm">View</button></td></tr>
      <tr><th scope="row">preview-worker</th><td><span class="kx-badge" data-tone="info">beta</span></td><td>2d ago</td><td class="kx-table-rowactions"><button class="kx-btn" data-intent="ghost" data-size="sm">View</button></td></tr>
    </tbody>
  </table>
</div>`
    },
    {
      id: "compact",
      title: "Compact density",
      summary: "Smaller row padding for dense dashboards. Same cell structure.",
      html: `
<div class="kx-table-wrap">
  <table class="kx-table" data-density="compact">
    <caption class="kx-visually-hidden">Jobs</caption>
    <thead>
      <tr><th scope="col">Job</th><th scope="col">Run</th><th scope="col">Duration</th><th scope="col">Status</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">index-rebuild</th><td>#4821</td><td>12s</td><td><span class="kx-badge" data-tone="success">passed</span></td></tr>
      <tr><th scope="row">send-digest</th><td>#4820</td><td>3s</td><td><span class="kx-badge" data-tone="success">passed</span></td></tr>
      <tr><th scope="row">fx-sync</th><td>#4819</td><td>—</td><td><span class="kx-badge" data-tone="danger">failed</span></td></tr>
    </tbody>
  </table>
</div>`
    },
    {
      id: "mobile-scroll",
      title: "Mobile — horizontal scroll",
      summary: "Table keeps its 480px min-width and scrolls horizontally rather than stacking or truncating.",
      mobile: true,
      html: `
<div class="kx-table-wrap">
  <table class="kx-table" data-density="compact">
    <caption class="kx-visually-hidden">Invoices</caption>
    <thead>
      <tr><th scope="col">Invoice</th><th scope="col">Customer</th><th scope="col">Amount</th><th scope="col">Status</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">INV-2041</th><td>Acme Co.</td><td>$1,240</td><td><span class="kx-badge" data-tone="success">paid</span></td></tr>
      <tr><th scope="row">INV-2040</th><td>Globex</td><td>$480</td><td><span class="kx-badge" data-tone="warning">due</span></td></tr>
      <tr><th scope="row">INV-2039</th><td>Soylent</td><td>$96</td><td><span class="kx-badge" data-tone="danger">overdue</span></td></tr>
    </tbody>
  </table>
</div>`
    },
    {
      id: "selection",
      title: "Select, sort and choose columns",
      summary: "table.js: sort headers reorder the rows and announce it; Space on a row box selects it; the header box covers this page (mixed when partly selected). With every row here selected, the bar offers all 42 orders, and says which scope is active. Unticking Total in Columns hides that column.",
      html: `
<div class="demo-col" style="max-width:640px">
  <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between">
    <div class="kx-table-selection" data-for="tb-orders"></div>
    <fieldset data-kx-table-columns data-for="tb-orders" style="display:flex;gap:12px;align-items:center;border:0;margin:0;padding:0">
      <legend class="kx-visually-hidden">Columns</legend>
      <label class="kx-check"><input class="kx-check-input" type="checkbox" value="customer" checked /><span class="kx-check-box" aria-hidden="true"></span>Customer</label>
      <label class="kx-check"><input class="kx-check-input" type="checkbox" value="total" checked /><span class="kx-check-box" aria-hidden="true"></span>Total</label>
    </fieldset>
  </div>
  <div class="kx-table-wrap" id="tb-orders" data-kx-table data-total="42" data-items="orders">
    <table class="kx-table">
      <caption class="kx-visually-hidden">Orders</caption>
      <thead><tr>
        <th scope="col" class="kx-table-select-head"><label class="kx-check"><input class="kx-check-input kx-table-select-all" type="checkbox" /><span class="kx-check-box" aria-hidden="true"></span></label></th>
        <th scope="col" data-col="order"><button class="kx-table-sort" type="button">Order</button></th>
        <th scope="col" data-col="customer">Customer</th>
        <th scope="col" data-col="total"><button class="kx-table-sort" type="button">Total</button></th>
      </tr></thead>
      <tbody>
        <tr data-id="A-1003"><td class="kx-table-select-cell"><label class="kx-check"><input class="kx-check-input kx-table-select" type="checkbox" /><span class="kx-check-box" aria-hidden="true"></span></label></td><th scope="row">A-1003</th><td>Lan Vu</td><td data-sort-value="1200">$1,200</td></tr>
        <tr data-id="A-1001"><td class="kx-table-select-cell"><label class="kx-check"><input class="kx-check-input kx-table-select" type="checkbox" /><span class="kx-check-box" aria-hidden="true"></span></label></td><th scope="row">A-1001</th><td>Minh Tran</td><td data-sort-value="95">$95</td></tr>
        <tr data-id="A-1002"><td class="kx-table-select-cell"><label class="kx-check"><input class="kx-check-input kx-table-select" type="checkbox" /><span class="kx-check-box" aria-hidden="true"></span></label></td><th scope="row">A-1002</th><td>Sam Ortiz</td><td data-sort-value="310">$310</td></tr>
      </tbody>
    </table>
  </div>
</div>`
    },
    {
      id: "states",
      title: "Loading, empty and error rows",
      summary: "A message row spans every visible column. While new rows load the wrap has aria-busy and the old rows dim in place. Empty says what was searched and how to get rows back; an error offers Retry.",
      html: `
<div class="demo-col" style="max-width:640px">
  <div class="kx-table-wrap" data-kx-table aria-busy="true">
    <table class="kx-table">
      <caption class="kx-visually-hidden">Invoices, loading</caption>
      <thead><tr><th scope="col">Invoice</th><th scope="col">Client</th><th scope="col">Due</th></tr></thead>
      <tbody>
        <tr><th scope="row">INV-204</th><td>Acme</td><td>12 May</td></tr>
        <tr class="kx-table-message"><td><span role="status">Loading invoices…</span></td></tr>
      </tbody>
    </table>
  </div>
  <div class="kx-table-wrap" data-kx-table>
    <table class="kx-table">
      <caption class="kx-visually-hidden">Invoices</caption>
      <thead><tr><th scope="col">Invoice</th><th scope="col">Client</th><th scope="col">Due</th></tr></thead>
      <tbody>
        <tr class="kx-table-message"><td>
          <div class="kx-empty-state" style="padding:0;border:0">
            <h3 class="kx-empty-state-title">No invoices match “refund”</h3>
            <p class="kx-empty-state-body">Check the spelling or clear the search to see all 18 invoices.</p>
            <div class="kx-empty-state-actions"><button class="kx-btn" data-intent="secondary" data-size="sm" type="button">Clear search</button></div>
          </div>
        </td></tr>
      </tbody>
    </table>
  </div>
  <div class="kx-table-wrap" data-kx-table>
    <table class="kx-table">
      <caption class="kx-visually-hidden">Invoices, failed to load</caption>
      <thead><tr><th scope="col">Invoice</th><th scope="col">Client</th><th scope="col">Due</th></tr></thead>
      <tbody>
        <tr class="kx-table-message"><td><span role="alert">Couldn't load invoices. Check your connection.</span> <button class="kx-btn" data-intent="secondary" data-size="sm" type="button">Retry</button></td></tr>
      </tbody>
    </table>
  </div>
</div>`
    }
  ],

  dialog: [
    {
      id: "confirm",
      title: "Confirmation",
      summary: "Native <dialog> traps focus, Escape closes, focus returns to the opener.",
      html: `
<button class="kx-btn" data-intent="danger" data-opens="#dlg-confirm">Delete project</button>
<dialog id="dlg-confirm" class="kx-dialog" data-size="sm" aria-labelledby="dc-t" aria-describedby="dc-b">
  <form method="dialog" class="kx-dialog-panel">
    <h2 id="dc-t" class="kx-dialog-title">Delete "kinetic-01"?</h2>
    <p id="dc-b" class="kx-dialog-body">This removes every environment and cannot be undone.</p>
    <footer class="kx-dialog-footer">
      <button class="kx-btn" data-intent="ghost"  type="submit" value="cancel">Cancel</button>
      <button class="kx-btn" data-intent="danger" type="submit" value="confirm">Delete</button>
    </footer>
  </form>
</dialog>`
    },
    {
      id: "sizes",
      title: "Sizes",
      summary: "sm / md / lg caps the panel at 400 / 560 / 640 px respectively.",
      html: `
<div class="demo-row">
  <button class="kx-btn" data-intent="secondary" data-opens="#dlg-sm">Small</button>
  <button class="kx-btn" data-intent="secondary" data-opens="#dlg-md">Medium</button>
  <button class="kx-btn" data-intent="secondary" data-opens="#dlg-lg">Large</button>
</div>
<dialog id="dlg-sm" class="kx-dialog" data-size="sm" aria-labelledby="ds-t">
  <form method="dialog" class="kx-dialog-panel">
    <h2 id="ds-t" class="kx-dialog-title">Small dialog</h2>
    <p class="kx-dialog-body">For quick confirmations.</p>
    <footer class="kx-dialog-footer"><button class="kx-btn" data-intent="primary" type="submit">Close</button></footer>
  </form>
</dialog>
<dialog id="dlg-md" class="kx-dialog" data-size="md" aria-labelledby="dm-t">
  <form method="dialog" class="kx-dialog-panel">
    <h2 id="dm-t" class="kx-dialog-title">Medium dialog</h2>
    <p class="kx-dialog-body">A short form or a settings summary.</p>
    <footer class="kx-dialog-footer"><button class="kx-btn" data-intent="primary" type="submit">Close</button></footer>
  </form>
</dialog>
<dialog id="dlg-lg" class="kx-dialog" data-size="lg" aria-labelledby="dl-t">
  <form method="dialog" class="kx-dialog-panel">
    <h2 id="dl-t" class="kx-dialog-title">Large dialog</h2>
    <p class="kx-dialog-body">Longer content, multi-field forms, side-by-side comparison.</p>
    <footer class="kx-dialog-footer"><button class="kx-btn" data-intent="primary" type="submit">Close</button></footer>
  </form>
</dialog>`
    },
    {
      id: "mobile-sheet",
      title: "Mobile sheet",
      summary: "Panel fills the viewport width minus the safe inset; actions stay reachable.",
      mobile: true,
      html: `
<button class="kx-btn" data-intent="primary" style="width:100%" data-opens="#dlg-mob">Open sheet</button>
<dialog id="dlg-mob" class="kx-dialog" data-size="md" aria-labelledby="dmob-t" aria-describedby="dmob-b">
  <form method="dialog" class="kx-dialog-panel">
    <h2 id="dmob-t" class="kx-dialog-title">Confirm order</h2>
    <p id="dmob-b"  class="kx-dialog-body">This charges your card on file and starts the renewal cycle.</p>
    <footer class="kx-dialog-footer">
      <button class="kx-btn" data-intent="ghost"   type="submit" value="cancel">Cancel</button>
      <button class="kx-btn" data-intent="primary" type="submit" value="confirm">Confirm</button>
    </footer>
  </form>
</dialog>`
    }
  ],

  "alert-dialog": [
    {
      id: "destructive",
      title: "Destructive confirmation",
      summary: "Safe default focus lands on Cancel, never Delete. Clicking the backdrop does not dismiss; Escape cancels; focus returns to the opener.",
      html: `
<div class="demo-row">
  <button id="ad1-open" class="kx-btn" data-intent="danger" data-opens="#ad1">Revoke API key</button>
  <button id="ad1-bg" class="kx-btn" data-intent="secondary" type="button">Background action</button>
</div>
<p id="ad1-status" role="status" style="margin:0; font-size:14px; color:var(--kx-color-fg-muted)">Pending decision.</p>

<dialog id="ad1" class="kx-dialog kx-alert-dialog" data-tone="danger" role="alertdialog" aria-labelledby="ad1-t" aria-describedby="ad1-b">
  <form method="dialog" class="kx-dialog-panel">
    <header class="kx-alert-dialog-header">
      <div>
        <h2 id="ad1-t" class="kx-dialog-title">Revoke production API key?</h2>
        <p id="ad1-b" class="kx-dialog-body">Any service authenticating with this key will fail immediately. You will need to issue a new key.</p>
      </div>
    </header>
    <footer class="kx-dialog-footer kx-alert-dialog-footer">
      <button id="ad1-cancel" class="kx-btn" data-intent="ghost" type="submit" value="cancel" autofocus>Cancel</button>
      <button id="ad1-confirm" class="kx-btn" data-intent="danger" type="submit" value="confirm">Revoke key</button>
    </footer>
  </form>
</dialog>
<script type="module">
  const dlg = document.getElementById("ad1");
  const st = document.getElementById("ad1-status");
  dlg.addEventListener("kx-alert-dialog-cancel", () => { st.textContent = "Cancelled — API key stays active."; });
  dlg.addEventListener("kx-alert-dialog-confirm", () => { st.textContent = "Confirmed — API key revoked."; });
</script>`
    },
    {
      id: "tones",
      title: "Warning, neutral and safe focus order",
      summary: "Warning tone for unsaved changes, neutral tone for high-impact confirmation, and safe focus moves to Cancel even if the destructive button comes first in markup.",
      html: `
<div class="demo-row">
  <button id="ad2-open" class="kx-btn" data-intent="secondary" data-opens="#ad2">Discard draft</button>
  <button id="ad3-open" class="kx-btn" data-intent="primary" data-opens="#ad3">Publish release</button>
  <button id="ad4-open" class="kx-btn" data-intent="danger" data-opens="#ad4">Danger-first DOM</button>
</div>
<p id="ad2-status" role="status" style="margin:0; font-size:14px; color:var(--kx-color-fg-muted)">Choose an action.</p>

<dialog id="ad2" class="kx-dialog kx-alert-dialog" data-tone="warning" role="alertdialog" aria-labelledby="ad2-t" aria-describedby="ad2-b">
  <form method="dialog" class="kx-dialog-panel">
    <header class="kx-alert-dialog-header">
      <div>
        <h2 id="ad2-t" class="kx-dialog-title">Discard unsaved changes?</h2>
        <p id="ad2-b" class="kx-dialog-body">Your edits to this webhook configuration have not been saved and will be lost.</p>
      </div>
    </header>
    <footer class="kx-dialog-footer kx-alert-dialog-footer">
      <button id="ad2-cancel" class="kx-btn" data-intent="ghost" type="submit" value="cancel" autofocus>Keep editing</button>
      <button id="ad2-confirm" class="kx-btn" data-intent="primary" type="submit" value="confirm">Discard changes</button>
    </footer>
  </form>
</dialog>

<dialog id="ad3" class="kx-dialog kx-alert-dialog" data-tone="neutral" role="alertdialog" aria-labelledby="ad3-t" aria-describedby="ad3-b">
  <form method="dialog" class="kx-dialog-panel">
    <header class="kx-alert-dialog-header">
      <div>
        <h2 id="ad3-t" class="kx-dialog-title">Publish v2.4.0 to production?</h2>
        <p id="ad3-b" class="kx-dialog-body">All 14 regions will roll out immediately and trigger customer webhooks.</p>
      </div>
    </header>
    <footer class="kx-dialog-footer kx-alert-dialog-footer">
      <button id="ad3-cancel" class="kx-btn" data-intent="ghost" type="submit" value="cancel" autofocus>Cancel</button>
      <button id="ad3-confirm" class="kx-btn" data-intent="primary" type="submit" value="confirm">Publish release</button>
    </footer>
  </form>
</dialog>

<dialog id="ad4" class="kx-dialog kx-alert-dialog" data-tone="danger" role="alertdialog" aria-labelledby="ad4-t" aria-describedby="ad4-b">
  <form method="dialog" class="kx-dialog-panel">
    <header class="kx-alert-dialog-header">
      <div>
        <h2 id="ad4-t" class="kx-dialog-title">Delete environment?</h2>
        <p id="ad4-b" class="kx-dialog-body">Even with Delete first in the DOM, safe default focus lands on Cancel.</p>
      </div>
    </header>
    <footer class="kx-dialog-footer kx-alert-dialog-footer">
      <button id="ad4-confirm" class="kx-btn" data-intent="danger" type="submit" value="confirm">Delete</button>
      <button id="ad4-cancel" class="kx-btn" data-intent="ghost" type="submit" value="cancel">Cancel</button>
    </footer>
  </form>
</dialog>
<script type="module">
  const st = document.getElementById("ad2-status");
  for (const id of ["ad2", "ad3", "ad4"]) {
    const dlg = document.getElementById(id);
    dlg.addEventListener("kx-alert-dialog-close", (e) => {
      st.textContent = \`\${id}: \${e.detail.action}\`;
    });
  }
</script>`
    },
    {
      id: "mobile",
      title: "Mobile confirmation",
      summary: "At 320px and 390px the panel keeps safe viewport gutters and stacks full-width actions with Cancel at the bottom while keeping initial focus on Cancel.",
      mobile: true,
      html: `
<button id="ad-mob-open" class="kx-btn" data-intent="danger" style="width:100%" data-opens="#ad-mob">Delete workspace</button>
<p id="ad-mob-status" role="status" style="margin:0; font-size:14px; color:var(--kx-color-fg-muted)">Pending decision.</p>

<dialog id="ad-mob" class="kx-dialog kx-alert-dialog" data-tone="danger" role="alertdialog" aria-labelledby="ad-mob-t" aria-describedby="ad-mob-b">
  <form method="dialog" class="kx-dialog-panel">
    <header class="kx-alert-dialog-header">
      <div>
        <h2 id="ad-mob-t" class="kx-dialog-title">Delete "kinetic-01"?</h2>
        <p id="ad-mob-b" class="kx-dialog-body">This removes every environment, deployment log, and API token permanently.</p>
      </div>
    </header>
    <footer class="kx-dialog-footer kx-alert-dialog-footer">
      <button id="ad-mob-cancel" class="kx-btn" data-intent="ghost" type="submit" value="cancel" autofocus>Cancel</button>
      <button id="ad-mob-confirm" class="kx-btn" data-intent="danger" type="submit" value="confirm">Delete workspace</button>
    </footer>
  </form>
</dialog>
<script type="module">
  const dlg = document.getElementById("ad-mob");
  const st = document.getElementById("ad-mob-status");
  dlg.addEventListener("kx-alert-dialog-close", (e) => {
    st.textContent = e.detail.action === "confirm" ? "Confirmed deletion." : "Cancelled deletion.";
  });
</script>`
    }
  ],

  breadcrumb: [
    {
      id: "basic",
      title: "Three-level trail",
      summary: "Parents are links; the current page is plain text with aria-current.",
      html: `
<nav class="kx-breadcrumb" aria-label="Breadcrumb">
  <ol>
    <li><a href="#">Home</a></li>
    <li><a href="#">Projects</a></li>
    <li><span aria-current="page">kinetic-01</span></li>
  </ol>
</nav>`
    },
    {
      id: "mobile",
      title: "Mobile — long trail",
      summary: "Crumbs wrap and long names truncate with an ellipsis instead of overflowing.",
      mobile: true,
      html: `
<nav class="kx-breadcrumb" aria-label="Breadcrumb">
  <ol>
    <li><a href="#">Home</a></li>
    <li><a href="#">Workspaces</a></li>
    <li><a href="#">Design systems and component libraries</a></li>
    <li><a href="#">Kinetic</a></li>
    <li><span aria-current="page">Release notes for version 0.2.0</span></li>
  </ol>
</nav>`
    }
  ],

  avatar: [
    {
      id: "sizes",
      title: "Sizes and shapes",
      summary: "Initials are the fallback when there's no photo. Square suits teams and orgs.",
      html: `
<div class="demo-row">
  <span class="kx-avatar" data-size="sm" role="img" aria-label="Ada Lovelace">A</span>
  <span class="kx-avatar" role="img" aria-label="Ada Lovelace">A</span>
  <span class="kx-avatar" data-size="lg" role="img" aria-label="Ada Lovelace">A</span>
  <span class="kx-avatar" data-size="lg" data-shape="square" role="img" aria-label="Kinetic team">K</span>
  <span class="kx-avatar" data-size="lg"><img alt="Grace Hopper" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect width='48' height='48' fill='%23FFBF99'/%3E%3Ccircle cx='24' cy='19' r='9' fill='%23B93C09'/%3E%3Crect x='10' y='32' width='28' height='20' rx='14' fill='%23B93C09'/%3E%3C/svg%3E" /></span>
</div>`
    },
    {
      id: "group",
      title: "Member stack",
      summary: "Avatars overlap with a ring in the page colour; the +N chip carries the real count in its label.",
      html: `
<div class="kx-avatar-group" role="group" aria-label="Project members">
  <span class="kx-avatar" role="img" aria-label="Ada Lovelace">A</span>
  <span class="kx-avatar" role="img" aria-label="Grace Hopper">G</span>
  <span class="kx-avatar" role="img" aria-label="Alan Turing">A</span>
  <span class="kx-avatar" role="img" aria-label="4 more members">+4</span>
</div>`
    }
  ],

  skeleton: [
    {
      id: "profile",
      title: "Profile row",
      summary: "Shapes match the content that will replace them. The region carries aria-busy.",
      html: `
<div aria-busy="true" aria-label="Loading profile" style="display:flex;gap:12px;align-items:center;max-width:360px">
  <span class="kx-skeleton" data-shape="circle" style="width:40px;height:40px;flex:none"></span>
  <div class="kx-skeleton-group" style="flex:1">
    <span class="kx-skeleton" style="width:40%"></span>
    <span class="kx-skeleton"></span>
  </div>
</div>`
    },
    {
      id: "card",
      title: "Card loading",
      summary: "A block for media plus a paragraph; the last line is shorter.",
      mobile: true,
      html: `
<div class="kx-card" aria-busy="true" aria-label="Loading article" style="max-width:360px">
  <span class="kx-skeleton" data-shape="block" style="height:140px"></span>
  <div class="kx-skeleton-group">
    <span class="kx-skeleton" style="height:16px;width:70%"></span>
    <span class="kx-skeleton"></span>
    <span class="kx-skeleton"></span>
    <span class="kx-skeleton"></span>
  </div>
</div>`
    }
  ],

  progress: [
    {
      id: "determinate",
      title: "Determinate",
      summary: "Set --kx-progress-value and aria-valuenow together. The percentage is also shown as text.",
      html: `
<div class="demo-col" style="max-width:420px">
  <div class="kx-progress">
    <div class="kx-progress-label" id="pg1-l"><span>Uploading report.pdf</span><span>64%</span></div>
    <div class="kx-progress-track" role="progressbar" aria-labelledby="pg1-l" aria-valuemin="0" aria-valuemax="100" aria-valuenow="64" style="--kx-progress-value: 64"><div class="kx-progress-bar"></div></div>
  </div>
  <div class="kx-progress" data-size="sm">
    <div class="kx-progress-label" id="pg2-l"><span>Storage used</span><span>18 of 50 GB</span></div>
    <div class="kx-progress-track" role="progressbar" aria-labelledby="pg2-l" aria-valuemin="0" aria-valuemax="100" aria-valuenow="36" style="--kx-progress-value: 36"><div class="kx-progress-bar"></div></div>
  </div>
</div>`
    },
    {
      id: "tones",
      title: "Tones",
      summary: "Neutral by default. Status tones only when the state really is success, warning or failure.",
      html: `
<div class="demo-col" style="max-width:420px">
  <div class="kx-progress" data-tone="accent"><div class="kx-progress-track" role="progressbar" aria-label="Accent" aria-valuemin="0" aria-valuemax="100" aria-valuenow="45" style="--kx-progress-value: 45"><div class="kx-progress-bar"></div></div></div>
  <div class="kx-progress" data-tone="success"><div class="kx-progress-track" role="progressbar" aria-label="Complete" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" style="--kx-progress-value: 100"><div class="kx-progress-bar"></div></div></div>
  <div class="kx-progress" data-tone="warning"><div class="kx-progress-track" role="progressbar" aria-label="Quota nearly used" aria-valuemin="0" aria-valuemax="100" aria-valuenow="88" style="--kx-progress-value: 88"><div class="kx-progress-bar"></div></div></div>
  <div class="kx-progress" data-tone="danger"><div class="kx-progress-track" role="progressbar" aria-label="Upload failed" aria-valuemin="0" aria-valuemax="100" aria-valuenow="30" style="--kx-progress-value: 30"><div class="kx-progress-bar"></div></div></div>
</div>`
    },
    {
      id: "indeterminate",
      title: "Indeterminate",
      summary: "No aria-valuenow. Under reduced motion the segment holds still at half opacity.",
      html: `
<div class="kx-progress" style="max-width:420px">
  <div class="kx-progress-label" id="pg3-l"><span>Syncing workspace…</span></div>
  <div class="kx-progress-track" role="progressbar" aria-labelledby="pg3-l" data-indeterminate><div class="kx-progress-bar"></div></div>
</div>`
    }
  ],

  "empty-state": [
    {
      id: "first-run",
      title: "First run",
      summary: "Explain what will live here and offer one primary action.",
      html: `
<section class="kx-empty-state" data-bordered aria-labelledby="es1-t">
  <span class="kx-empty-state-icon" aria-hidden="true">
    <svg data-lucide="folder" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>
  </span>
  <h2 class="kx-empty-state-title" id="es1-t">No projects yet</h2>
  <p class="kx-empty-state-body">Projects group your components and tokens. Create one to get started.</p>
  <div class="kx-empty-state-actions">
    <button class="kx-btn" data-intent="primary">New project</button>
  </div>
</section>`
    },
    {
      id: "no-results",
      title: "No search results",
      summary: "Describe the state, suggest a fix, offer a way back.",
      mobile: true,
      html: `
<section class="kx-empty-state" aria-labelledby="es2-t">
  <span class="kx-empty-state-icon" aria-hidden="true">
    <svg data-lucide="search" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/></svg>
  </span>
  <h2 class="kx-empty-state-title" id="es2-t">No results for “billing”</h2>
  <p class="kx-empty-state-body">Check the spelling or try a broader term.</p>
  <div class="kx-empty-state-actions">
    <button class="kx-btn" data-intent="secondary">Clear search</button>
  </div>
</section>`
    }
  ],

  "dropdown-menu": [
    {
      id: "actions",
      title: "Row actions",
      summary: "Down Arrow or Enter opens and focuses the first item. Escape closes and returns focus. Disabled items are skipped.",
      html: `
<div style="min-height:240px">
  <div class="kx-menu" data-kx-menu>
    <button class="kx-btn kx-menu-trigger" data-intent="secondary" aria-haspopup="menu" aria-expanded="false" aria-controls="dm1-list">Actions</button>
    <ul class="kx-menu-list" id="dm1-list" role="menu" aria-label="Project actions" hidden>
      <li role="none"><button class="kx-menu-item" role="menuitem">Rename</button></li>
      <li role="none"><button class="kx-menu-item" role="menuitem">Duplicate</button></li>
      <li role="none"><button class="kx-menu-item" role="menuitem" aria-disabled="true">Move to team</button></li>
      <li class="kx-menu-separator" role="separator"></li>
      <li role="none"><button class="kx-menu-item" role="menuitem" data-intent="danger">Delete</button></li>
    </ul>
  </div>
</div>`
    },
    {
      id: "align-end",
      title: "Aligned to the right edge",
      summary: "data-align=\"end\" keeps the list on screen when the trigger sits at the right of a toolbar or table row.",
      mobile: true,
      html: `
<div style="min-height:200px; display:flex; justify-content:flex-end">
  <div class="kx-menu" data-kx-menu data-align="end">
    <button class="kx-btn kx-menu-trigger" data-intent="ghost" aria-haspopup="menu" aria-expanded="false" aria-controls="dm2-list" aria-label="More options"><svg data-lucide="ellipsis" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></button>
    <ul class="kx-menu-list" id="dm2-list" role="menu" aria-label="More options" hidden>
      <li role="none"><button class="kx-menu-item" role="menuitem">Share</button></li>
      <li role="none"><button class="kx-menu-item" role="menuitem">Download</button></li>
      <li role="none"><button class="kx-menu-item" role="menuitem">Archive</button></li>
    </ul>
  </div>
</div>`
    }
  ],

  tooltip: [
    {
      id: "basic",
      title: "Icon buttons",
      summary: "Hover, or Tab to a button, to show its tooltip. Escape hides it. The button keeps its own aria-label.",
      html: `
<div class="demo-row" style="padding-top:40px">
  <span class="kx-tooltip-wrap">
    <button class="kx-btn" data-intent="ghost" aria-label="Copy link" aria-describedby="tt1"><svg data-lucide="copy" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg></button>
    <span class="kx-tooltip" id="tt1" role="tooltip" hidden>Copy link to clipboard</span>
  </span>
  <span class="kx-tooltip-wrap">
    <button class="kx-btn" data-intent="ghost" aria-label="Archive" aria-describedby="tt2"><svg data-lucide="archive" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/></svg></button>
    <span class="kx-tooltip" id="tt2" role="tooltip" hidden>Move to archive. You can restore it for 30 days.</span>
  </span>
</div>`
    },
    {
      id: "bottom",
      title: "Placement bottom",
      summary: "For triggers near the top of the viewport. There's no automatic flipping, so choose the side.",
      html: `
<div class="demo-row" style="min-height:80px; align-items:flex-start">
  <span class="kx-tooltip-wrap" data-placement="bottom">
    <span class="kx-badge" data-tone="info" tabindex="0" aria-describedby="tt3">beta</span>
    <span class="kx-tooltip" id="tt3" role="tooltip" hidden>Beta features may change before release.</span>
  </span>
</div>`
    }
  ],

  toast: [
    {
      id: "tones",
      title: "Tones",
      summary: "Each button adds a toast to the corner. They hide after 5 seconds; hovering or focusing one pauses the timer.",
      html: `
<div class="demo-row" style="min-height:300px; align-items:flex-start">
  <button class="kx-btn" data-intent="secondary" data-toast-title="Link copied">Neutral</button>
  <button class="kx-btn" data-intent="secondary" data-toast-title="Changes saved" data-toast-body="Your profile is up to date." data-toast-tone="success">Success</button>
  <button class="kx-btn" data-intent="secondary" data-toast-title="Storage almost full" data-toast-body="You've used 90% of 50 GB." data-toast-tone="warning">Warning</button>
  <button class="kx-btn" data-intent="secondary" data-toast-title="Upload failed" data-toast-body="report.pdf couldn't be sent." data-toast-tone="danger">Danger</button>
  <button class="kx-btn" data-intent="secondary" data-toast-title="Export ready" data-toast-tone="info" data-toast-duration="0">Info (stays)</button>
</div>`
    },
    {
      id: "mobile",
      title: "Mobile",
      summary: "The stack shrinks to the screen width minus the inset.",
      mobile: true,
      html: `
<div style="min-height:320px">
  <button class="kx-btn" data-intent="primary" style="width:100%" data-toast-title="Message sent" data-toast-body="Ada will get it the next time she signs in." data-toast-tone="success">Send message</button>
</div>`
    }
  ],

  sheet: [
    {
      id: "right",
      title: "Filters (right)",
      summary: "Escape, the × button and clicking the backdrop all close it; focus returns to the opener.",
      html: `
<div style="min-height:420px">
  <button class="kx-btn" data-intent="secondary" data-opens="#sh1">Filters</button>
  <dialog id="sh1" class="kx-sheet" data-side="right" aria-labelledby="sh1-t">
    <form method="dialog" class="kx-sheet-panel">
      <header class="kx-sheet-header">
        <h2 class="kx-sheet-title" id="sh1-t">Filters</h2>
        <button class="kx-sheet-close" type="button" aria-label="Close"><svg data-lucide="x" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
      </header>
      <div class="kx-sheet-body">
        <label class="kx-field"><span class="kx-field-label">Owner</span><input class="kx-input" type="text" /></label>
        <p>Only projects updated in the last 30 days are shown.</p>
      </div>
      <footer class="kx-sheet-footer">
        <button class="kx-btn" data-intent="ghost" type="reset">Reset</button>
        <button class="kx-btn" data-intent="primary" value="apply">Apply</button>
      </footer>
    </form>
  </dialog>
</div>`
    },
    {
      id: "bottom",
      title: "Mobile — bottom sheet",
      summary: "Bottom sheets suit short choices on phones; the panel caps at 85% of the screen height.",
      mobile: true,
      html: `
<div style="min-height:420px">
  <button class="kx-btn" data-intent="primary" style="width:100%" data-opens="#sh2">Sort by</button>
  <dialog id="sh2" class="kx-sheet" data-side="bottom" aria-labelledby="sh2-t">
    <form method="dialog" class="kx-sheet-panel">
      <header class="kx-sheet-header">
        <h2 class="kx-sheet-title" id="sh2-t">Sort by</h2>
        <button class="kx-sheet-close" type="button" aria-label="Close"><svg data-lucide="x" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
      </header>
      <div class="kx-sheet-body demo-col">
        <button class="kx-btn" data-intent="secondary" value="recent">Most recent</button>
        <button class="kx-btn" data-intent="secondary" value="name">Name</button>
        <button class="kx-btn" data-intent="secondary" value="owner">Owner</button>
      </div>
    </form>
  </dialog>
</div>`
    }
  ],

  sidebar: [
    {
      id: "app",
      title: "App navigation",
      summary: "Plain groups and a collapsible group. One link is the current page. Without data-collapsible it stays visible at every width.",
      html: `
<nav class="kx-sidebar" id="sb1" aria-label="Main">
  <div class="kx-sidebar-group">
    <p class="kx-sidebar-group-label" id="sb1-ws">Workspace</p>
    <ul class="kx-sidebar-list" aria-labelledby="sb1-ws">
      <li><a class="kx-sidebar-item" href="#" aria-current="page">Overview</a></li>
      <li><a class="kx-sidebar-item" href="#">Projects</a></li>
      <li><a class="kx-sidebar-item" href="#">Members</a></li>
    </ul>
  </div>
  <div class="kx-sidebar-group">
    <button class="kx-sidebar-group-toggle" aria-expanded="true" aria-controls="sb1-settings">Settings</button>
    <ul class="kx-sidebar-list" id="sb1-settings">
      <li><a class="kx-sidebar-item" href="#">Profile</a></li>
      <li><a class="kx-sidebar-item" href="#">Billing</a></li>
    </ul>
  </div>
</nav>`
    },
    {
      id: "mobile",
      title: "Mobile — behind a Menu button",
      summary: "Below 768px the nav hides until Menu is pressed. Escape closes it and returns focus to Menu.",
      mobile: true,
      html: `
<button class="kx-btn kx-sidebar-toggle" data-intent="secondary" aria-expanded="false" aria-controls="sb2">Menu</button>
<nav class="kx-sidebar" id="sb2" aria-label="Main" data-collapsible>
  <div class="kx-sidebar-group">
    <ul class="kx-sidebar-list">
      <li><a class="kx-sidebar-item" href="#" aria-current="page">Overview</a></li>
      <li><a class="kx-sidebar-item" href="#">Projects</a></li>
      <li><a class="kx-sidebar-item" href="#">Members</a></li>
    </ul>
  </div>
</nav>`
    }
  ],

  "date-picker": [
    {
      id: "range",
      title: "Launch date with a range",
      summary: "Type a date or open the calendar. Days outside 4 Jan – 30 Jun 2027 are crossed out; arrows, Page Up / Down and Enter work in the grid.",
      html: `
<div style="min-height:420px; max-width:360px">
  <div class="kx-field">
    <label class="kx-field-label" for="dp1">Launch date</label>
    <div class="kx-date-picker" data-kx-date-picker data-min="2027-01-04" data-max="2027-06-30" data-today="2027-01-12">
      <input id="dp1" class="kx-input kx-date-picker-input" type="text" inputmode="numeric" autocomplete="off" placeholder="YYYY-MM-DD" aria-describedby="dp1-hint" />
      <button type="button" class="kx-date-picker-trigger" aria-label="Choose launch date" aria-haspopup="dialog" aria-expanded="false" aria-controls="dp1-cal">
        <svg data-lucide="calendar" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/></svg>
      </button>
      <div id="dp1-cal" class="kx-date-picker-popover" hidden></div>
    </div>
    <span id="dp1-hint" class="kx-field-hint">YYYY-MM-DD, between 4 Jan and 30 Jun 2027.</span>
  </div>
</div>`
    },
    {
      id: "states",
      title: "Filled, error and disabled",
      summary: "A chosen date, a typed date outside the range (the error explains the rule) and a locked field.",
      html: `
<div class="demo-col" style="max-width:360px">
  <div class="kx-field">
    <label class="kx-field-label" for="dp2">Contract start</label>
    <div class="kx-date-picker" data-kx-date-picker data-today="2027-01-12">
      <input id="dp2" class="kx-input kx-date-picker-input" type="text" inputmode="numeric" autocomplete="off" value="2027-02-01" />
      <button type="button" class="kx-date-picker-trigger" aria-label="Choose contract start" aria-haspopup="dialog" aria-expanded="false" aria-controls="dp2-cal">
        <svg data-lucide="calendar" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/></svg>
      </button>
      <div id="dp2-cal" class="kx-date-picker-popover" hidden></div>
    </div>
  </div>
  <div class="kx-field" data-state="error">
    <label class="kx-field-label" for="dp3">Due date</label>
    <div class="kx-date-picker" data-kx-date-picker data-min="2027-01-12" data-today="2027-01-12">
      <input id="dp3" class="kx-input kx-date-picker-input" type="text" inputmode="numeric" autocomplete="off" value="2026-12-24" aria-invalid="true" aria-describedby="dp3-err" />
      <button type="button" class="kx-date-picker-trigger" aria-label="Choose due date" aria-haspopup="dialog" aria-expanded="false" aria-controls="dp3-cal">
        <svg data-lucide="calendar" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/></svg>
      </button>
      <div id="dp3-cal" class="kx-date-picker-popover" hidden></div>
    </div>
    <span id="dp3-err" class="kx-field-error">Choose a date on or after 2027-01-12.</span>
  </div>
  <div class="kx-field">
    <label class="kx-field-label" for="dp4">Renewal date</label>
    <div class="kx-date-picker" data-kx-date-picker>
      <input id="dp4" class="kx-input kx-date-picker-input" type="text" value="2027-12-31" disabled />
      <button type="button" class="kx-date-picker-trigger" aria-label="Choose renewal date" aria-haspopup="dialog" aria-expanded="false" aria-controls="dp4-cal" disabled>
        <svg data-lucide="calendar" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/></svg>
      </button>
      <div id="dp4-cal" class="kx-date-picker-popover" hidden></div>
    </div>
    <span class="kx-field-hint">Set by your plan; contact billing to change it.</span>
  </div>
</div>`
    },
    {
      id: "mobile",
      title: "Mobile — full-width field",
      summary: "The calendar fits a 320px screen; each day stays a tap target of at least 36px where width allows.",
      mobile: true,
      html: `
<div style="min-height:440px; width:100%">
  <div class="kx-field">
    <label class="kx-field-label" for="dp5">Delivery day</label>
    <div class="kx-date-picker" data-kx-date-picker data-min="2027-01-13" data-today="2027-01-12">
      <input id="dp5" class="kx-input kx-date-picker-input" type="text" inputmode="numeric" autocomplete="off" placeholder="YYYY-MM-DD" />
      <button type="button" class="kx-date-picker-trigger" aria-label="Choose delivery day" aria-haspopup="dialog" aria-expanded="false" aria-controls="dp5-cal">
        <svg data-lucide="calendar" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/></svg>
      </button>
      <div id="dp5-cal" class="kx-date-picker-popover" hidden></div>
    </div>
    <span class="kx-field-hint">Earliest delivery is tomorrow.</span>
  </div>
</div>`
    }
  ],

  "command-palette": [
    {
      id: "basic",
      title: "Navigation and actions",
      summary: "Press Ctrl + K (⌘ + K) or the button. Type to filter, arrows to move, Enter to run. 'Export data' is disabled and skipped.",
      html: `
<div style="min-height:420px">
  <div class="demo-row">
    <button class="kx-btn" data-intent="secondary" data-opens="#cp1">Search commands <kbd class="kx-kbd">Ctrl K</kbd></button>
    <span id="cp1-out" class="kx-field-hint" role="status"></span>
  </div>
  <dialog id="cp1" class="kx-command-palette" data-kx-command-palette data-shortcut="k" aria-label="Command palette">
    <div class="kx-command-palette-panel">
      <input class="kx-command-palette-input" type="text" role="combobox" aria-expanded="true" aria-controls="cp1-list" aria-autocomplete="list" aria-label="Search commands" placeholder="Type a command or search…" autocomplete="off" autofocus />
      <div id="cp1-list" class="kx-command-palette-list" role="listbox" aria-label="Commands">
        <div class="kx-command-palette-group" role="group" aria-labelledby="cp1-g1">
          <div class="kx-command-palette-group-label" id="cp1-g1">Go to</div>
          <div class="kx-command-palette-item" role="option" data-command="go-projects" data-keywords="navigate open"><span class="kx-command-palette-item-label">Projects</span><span class="kx-command-palette-item-hint">G P</span></div>
          <div class="kx-command-palette-item" role="option" data-command="go-members" data-keywords="navigate people team"><span class="kx-command-palette-item-label">Members</span><span class="kx-command-palette-item-hint">G M</span></div>
          <div class="kx-command-palette-item" role="option" data-command="go-settings" data-keywords="navigate preferences"><span class="kx-command-palette-item-label">Settings</span><span class="kx-command-palette-item-hint">G S</span></div>
        </div>
        <div class="kx-command-palette-group" role="group" aria-labelledby="cp1-g2">
          <div class="kx-command-palette-group-label" id="cp1-g2">Actions</div>
          <div class="kx-command-palette-item" role="option" data-command="new-project" data-keywords="create add"><span class="kx-command-palette-item-label">New project</span><span class="kx-command-palette-item-hint">N</span></div>
          <div class="kx-command-palette-item" role="option" data-command="invite" data-keywords="team member people add"><span class="kx-command-palette-item-label">Invite teammate</span></div>
          <div class="kx-command-palette-item" role="option" data-command="export" aria-disabled="true"><span class="kx-command-palette-item-label">Export data</span><span class="kx-command-palette-item-hint">Admins only</span></div>
          <div class="kx-command-palette-item" role="option" data-command="theme" data-keywords="dark light appearance"><span class="kx-command-palette-item-label">Switch theme</span></div>
        </div>
      </div>
      <p class="kx-command-palette-empty" role="status" hidden>No commands match “<span data-query></span>”.</p>
      <p class="kx-command-palette-loading" role="status">Searching…</p>
      <div class="kx-command-palette-footer"><span><kbd class="kx-key-arrow" data-direction="up" aria-hidden="true"><svg data-lucide="arrow-right" xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></kbd> <kbd class="kx-key-arrow" data-direction="down" aria-hidden="true"><svg data-lucide="arrow-right" xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></kbd><span class="kx-command-palette-sr"> Arrow keys to </span> move</span><span><kbd>Enter</kbd> run</span><span><kbd>Esc</kbd> close</span></div>
    </div>
  </dialog>
  <script type="module">
    document.getElementById("cp1").addEventListener("kx-command", (e) => {
      document.getElementById("cp1-out").textContent = "Ran: " + e.detail.command;
    });
  </script>
</div>`
    },
    {
      id: "states",
      title: "Loading and no results",
      summary: "While results load, the list is replaced by a Searching… row. When nothing matches, a status message names the query.",
      html: `
<div style="min-height:300px">
  <div class="demo-row">
    <button class="kx-btn" data-intent="secondary" data-opens="#cp2">Search people (loading)</button>
    <button class="kx-btn" data-intent="secondary" data-opens="#cp3" id="cp3-open">Search with no matches</button>
  </div>
  <dialog id="cp2" class="kx-command-palette" data-kx-command-palette data-state="loading" aria-label="Search people">
    <div class="kx-command-palette-panel">
      <input class="kx-command-palette-input" type="text" role="combobox" aria-expanded="false" aria-controls="cp2-list" aria-autocomplete="list" aria-label="Search people" value="lin" autocomplete="off" autofocus />
      <div id="cp2-list" class="kx-command-palette-list" role="listbox" aria-label="People" aria-busy="true"></div>
      <p class="kx-command-palette-empty" role="status" hidden>No people match “<span data-query></span>”.</p>
      <p class="kx-command-palette-loading" role="status">Searching…</p>
    </div>
  </dialog>
  <dialog id="cp3" class="kx-command-palette" data-kx-command-palette aria-label="Command palette">
    <div class="kx-command-palette-panel">
      <input class="kx-command-palette-input" type="text" role="combobox" aria-expanded="true" aria-controls="cp3-list" aria-autocomplete="list" aria-label="Search commands" placeholder="Type a command or search…" autocomplete="off" autofocus />
      <div id="cp3-list" class="kx-command-palette-list" role="listbox" aria-label="Commands">
        <div class="kx-command-palette-group" role="group" aria-labelledby="cp3-g1">
          <div class="kx-command-palette-group-label" id="cp3-g1">Actions</div>
          <div class="kx-command-palette-item" role="option" data-command="new-project"><span class="kx-command-palette-item-label">New project</span></div>
          <div class="kx-command-palette-item" role="option" data-command="invite"><span class="kx-command-palette-item-label">Invite teammate</span></div>
        </div>
      </div>
      <p class="kx-command-palette-empty" role="status" hidden>No commands match “<span data-query></span>”.</p>
      <p class="kx-command-palette-loading" role="status">Searching…</p>
    </div>
  </dialog>
  <script type="module">
    // Demo only: pre-type a query that matches nothing, as if someone had typed it.
    document.getElementById("cp3-open").addEventListener("click", () => {
      const input = document.querySelector("#cp3 .kx-command-palette-input");
      input.value = "invoice";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  </script>
</div>`
    },
    {
      id: "mobile",
      title: "Mobile — tap to open",
      summary: "Phones have no Ctrl + K, so a visible button opens it. The panel keeps a 16px margin at 320px and the list scrolls inside it.",
      mobile: true,
      html: `
<div style="min-height:460px; width:100%">
  <button class="kx-btn" data-intent="secondary" style="width:100%" data-opens="#cp4">Search…</button>
  <dialog id="cp4" class="kx-command-palette" data-kx-command-palette aria-label="Search">
    <div class="kx-command-palette-panel">
      <input class="kx-command-palette-input" type="text" role="combobox" aria-expanded="true" aria-controls="cp4-list" aria-autocomplete="list" aria-label="Search" placeholder="Search projects and actions…" autocomplete="off" autofocus />
      <div id="cp4-list" class="kx-command-palette-list" role="listbox" aria-label="Results">
        <div class="kx-command-palette-group" role="group" aria-labelledby="cp4-g1">
          <div class="kx-command-palette-group-label" id="cp4-g1">Recent projects</div>
          <div class="kx-command-palette-item" role="option" data-command="open-kinetic-01"><span class="kx-command-palette-item-label">kinetic-01</span></div>
          <div class="kx-command-palette-item" role="option" data-command="open-docs-site"><span class="kx-command-palette-item-label">docs-site</span></div>
          <div class="kx-command-palette-item" role="option" data-command="open-billing-api"><span class="kx-command-palette-item-label">billing-api — production environment</span></div>
        </div>
        <div class="kx-command-palette-group" role="group" aria-labelledby="cp4-g2">
          <div class="kx-command-palette-group-label" id="cp4-g2">Actions</div>
          <div class="kx-command-palette-item" role="option" data-command="new-project"><span class="kx-command-palette-item-label">New project</span></div>
          <div class="kx-command-palette-item" role="option" data-command="invite"><span class="kx-command-palette-item-label">Invite teammate</span></div>
        </div>
      </div>
      <p class="kx-command-palette-empty" role="status" hidden>Nothing matches “<span data-query></span>”.</p>
      <p class="kx-command-palette-loading" role="status">Searching…</p>
    </div>
  </dialog>
</div>`
    }
  ],

  "file-upload": [
    {
      id: "upload",
      title: "Upload with progress",
      summary: "Pick or drop files. Each one uploads with its own progress (simulated here); a file with 'fail' in its name fails and offers Retry.",
      html: `
<div style="max-width:480px">
  <div class="kx-file-upload" id="fu1" data-kx-file-upload data-max-size="5242880" data-max-files="3">
    <span class="kx-field-label" id="fu1-label">Brand assets</span>
    <label class="kx-file-upload-dropzone">
      <input id="fu1-input" class="kx-file-upload-input" type="file" multiple accept=".png,.jpg,.jpeg,.svg,.pdf" aria-labelledby="fu1-label fu1-title" aria-describedby="fu1-hint" />
      <span class="kx-file-upload-icon" aria-hidden="true"><svg data-lucide="upload" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/></svg></span>
      <span class="kx-file-upload-title" id="fu1-title">Drop files here or <span class="kx-file-upload-browse">browse</span></span>
      <span class="kx-file-upload-hint" id="fu1-hint">PNG, JPG, SVG or PDF · up to 5 MB each · 3 files max</span>
    </label>
    <p class="kx-file-upload-error" role="alert" hidden></p>
    <ul class="kx-file-upload-list" aria-label="Selected files"></ul>
    <p class="kx-file-upload-status" aria-live="polite"></p>
  </div>
  <script type="module">
    import { setFileProgress, setFileStatus } from "/components/file-upload/file-upload.js";
    // Demo only: stands in for a real upload request.
    function fakeUpload(file, item) {
      let pct = 0;
      const timer = setInterval(() => {
        pct += 25;
        setFileProgress(item, pct);
        if (pct >= 100) {
          clearInterval(timer);
          if (/fail/i.test(file.name)) setFileStatus(item, "error", "The server refused this file. Try again.");
          else setFileStatus(item, "done");
        }
      }, 300);
    }
    const box = document.getElementById("fu1");
    box.addEventListener("kx-files-added", (e) => { for (const x of e.detail.entries) fakeUpload(x.file, x.item); });
    box.addEventListener("kx-file-retry", (e) => fakeUpload({ name: "retry" }, e.detail.item));
  </script>
</div>`
    },
    {
      id: "states",
      title: "Uploading, uploaded, failed and refused",
      summary: "Every file state at once: in progress, done, a server failure with Retry, and a refused file explained under the drop zone.",
      html: `
<div style="max-width:480px">
  <div class="kx-file-upload" data-kx-file-upload data-state="error" data-max-size="5242880">
    <span class="kx-field-label" id="fu2-label">Attachments</span>
    <label class="kx-file-upload-dropzone">
      <input class="kx-file-upload-input" type="file" multiple accept=".pdf,.png" aria-labelledby="fu2-label fu2-title" aria-describedby="fu2-hint" />
      <span class="kx-file-upload-title" id="fu2-title">Drop files here or <span class="kx-file-upload-browse">browse</span></span>
      <span class="kx-file-upload-hint" id="fu2-hint">PDF or PNG · up to 5 MB each</span>
    </label>
    <p class="kx-file-upload-error" role="alert">brand-video.mov isn't an accepted file type.</p>
    <ul class="kx-file-upload-list" aria-label="Selected files">
      <li class="kx-file-upload-item" data-status="uploading">
        <div class="kx-file-upload-row"><span class="kx-file-upload-name" id="fu2-a">quarterly-report-final-v3.pdf</span><span class="kx-file-upload-size">2.4 MB</span>
          <span class="kx-file-upload-actions"><button type="button" class="kx-btn" data-intent="ghost" data-size="sm" data-remove aria-label="Remove quarterly-report-final-v3.pdf">Remove</button></span></div>
        <div class="kx-progress" data-size="sm"><div class="kx-progress-track" role="progressbar" aria-labelledby="fu2-a" aria-valuemin="0" aria-valuemax="100" aria-valuenow="45" style="--kx-progress-value: 45"><div class="kx-progress-bar"></div></div></div>
        <span class="kx-file-upload-meta">Uploading… 45%</span>
      </li>
      <li class="kx-file-upload-item" data-status="done">
        <div class="kx-file-upload-row"><span class="kx-file-upload-name" id="fu2-b">logo.png</span><span class="kx-file-upload-size">84 KB</span>
          <span class="kx-file-upload-actions"><button type="button" class="kx-btn" data-intent="ghost" data-size="sm" data-remove aria-label="Remove logo.png">Remove</button></span></div>
        <div class="kx-progress" data-size="sm"><div class="kx-progress-track" role="progressbar" aria-labelledby="fu2-b" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" style="--kx-progress-value: 100"><div class="kx-progress-bar"></div></div></div>
        <span class="kx-file-upload-meta">Uploaded</span>
      </li>
      <li class="kx-file-upload-item" data-status="error">
        <div class="kx-file-upload-row"><span class="kx-file-upload-name" id="fu2-c">signed-contract.pdf</span><span class="kx-file-upload-size">1.1 MB</span>
          <span class="kx-file-upload-actions"><button type="button" class="kx-btn" data-intent="secondary" data-size="sm" data-retry aria-label="Retry signed-contract.pdf">Retry</button><button type="button" class="kx-btn" data-intent="ghost" data-size="sm" data-remove aria-label="Remove signed-contract.pdf">Remove</button></span></div>
        <div class="kx-progress" data-size="sm"><div class="kx-progress-track" role="progressbar" aria-labelledby="fu2-c" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" style="--kx-progress-value: 0"><div class="kx-progress-bar"></div></div></div>
        <span class="kx-file-upload-meta">Connection lost. Try again.</span>
      </li>
    </ul>
    <p class="kx-file-upload-status" aria-live="polite"></p>
  </div>
</div>`
    },
    {
      id: "single",
      title: "Single image, disabled",
      summary: "Without multiple, a new pick replaces the file. Disabled zones dim and ignore drops.",
      html: `
<div class="demo-col" style="max-width:480px">
  <div class="kx-file-upload" data-kx-file-upload data-max-size="1048576">
    <span class="kx-field-label" id="fu3-label">Profile photo</span>
    <label class="kx-file-upload-dropzone">
      <input class="kx-file-upload-input" type="file" accept="image/*" aria-labelledby="fu3-label fu3-title" aria-describedby="fu3-hint" />
      <span class="kx-file-upload-title" id="fu3-title">Choose an image</span>
      <span class="kx-file-upload-hint" id="fu3-hint">Any image · up to 1 MB</span>
    </label>
    <p class="kx-file-upload-error" role="alert" hidden></p>
    <ul class="kx-file-upload-list" aria-label="Selected file"></ul>
    <p class="kx-file-upload-status" aria-live="polite"></p>
  </div>
  <div class="kx-file-upload" data-kx-file-upload>
    <span class="kx-field-label" id="fu4-label">Tax documents</span>
    <label class="kx-file-upload-dropzone">
      <input class="kx-file-upload-input" type="file" disabled aria-labelledby="fu4-label fu4-title" aria-describedby="fu4-hint" />
      <span class="kx-file-upload-title" id="fu4-title">Uploads are closed</span>
      <span class="kx-file-upload-hint" id="fu4-hint">The filing period ended on 31 March.</span>
    </label>
    <ul class="kx-file-upload-list" aria-label="Selected files"></ul>
  </div>
</div>`
    },
    {
      id: "mobile",
      title: "Mobile — long file names",
      summary: "At 320px long names truncate with an ellipsis; size and actions never wrap off-screen. Tapping the zone opens the phone's picker.",
      mobile: true,
      html: `
<div class="kx-file-upload" data-kx-file-upload data-max-files="5">
  <span class="kx-field-label" id="fu5-label">Receipts</span>
  <label class="kx-file-upload-dropzone">
    <input class="kx-file-upload-input" type="file" multiple accept="image/*,.pdf" aria-labelledby="fu5-label fu5-title" aria-describedby="fu5-hint" />
    <span class="kx-file-upload-title" id="fu5-title">Tap to add receipts</span>
    <span class="kx-file-upload-hint" id="fu5-hint">Photos or PDF · 5 files max</span>
  </label>
  <p class="kx-file-upload-error" role="alert" hidden></p>
  <ul class="kx-file-upload-list" aria-label="Selected files">
    <li class="kx-file-upload-item" data-status="done">
      <div class="kx-file-upload-row"><span class="kx-file-upload-name" id="fu5-a">2027-01-08-taxi-airport-to-hotel-receipt.jpg</span><span class="kx-file-upload-size">1.8 MB</span>
        <span class="kx-file-upload-actions"><button type="button" class="kx-btn" data-intent="ghost" data-size="sm" data-remove aria-label="Remove 2027-01-08-taxi-airport-to-hotel-receipt.jpg">Remove</button></span></div>
      <div class="kx-progress" data-size="sm"><div class="kx-progress-track" role="progressbar" aria-labelledby="fu5-a" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" style="--kx-progress-value: 100"><div class="kx-progress-bar"></div></div></div>
      <span class="kx-file-upload-meta">Uploaded</span>
    </li>
  </ul>
  <p class="kx-file-upload-status" aria-live="polite"></p>
</div>`
    }
  ],

  stepper: [
    {
      id: "indicator",
      title: "Indicator states",
      summary: "Done, needs attention, current and not started. Status is also spoken: the check and ! marks are decorative.",
      html: `
<ol class="kx-stepper" aria-label="Setup progress">
  <li class="kx-stepper-step" data-status="complete"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Account</span><span class="kx-stepper-description">Email verified</span></span><span class="kx-stepper-sr">, completed</span></li>
  <li class="kx-stepper-step" data-status="error"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Billing</span><span class="kx-stepper-description">Card was declined</span></span><span class="kx-stepper-sr">, needs attention</span></li>
  <li class="kx-stepper-step" data-status="current" aria-current="step"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Team</span><span class="kx-stepper-description">Invite people</span></span><span class="kx-stepper-sr">, current step</span></li>
  <li class="kx-stepper-step" data-status="upcoming"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Launch</span><span class="kx-stepper-description">Go live</span></span><span class="kx-stepper-sr">, not started</span></li>
</ol>`
    },
    {
      id: "flow",
      title: "Multi-step form",
      summary: "Next checks the step first: leave Company name empty and press Next to see the error and the 'needs attention' marker. Back keeps what you typed.",
      html: `
<div class="kx-steps" data-kx-steps style="max-width:560px">
  <ol class="kx-stepper" aria-label="Account setup progress">
    <li class="kx-stepper-step"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Company</span></span></li>
    <li class="kx-stepper-step"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Contact</span></span></li>
    <li class="kx-stepper-step"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Review</span></span></li>
  </ol>
  <section class="kx-steps-panel" aria-labelledby="sf-h1">
    <h2 id="sf-h1" tabindex="-1" style="margin:0; font-size: var(--kx-font-size-heading-sm)">Company</h2>
    <label class="kx-field"><span class="kx-field-label">Company name</span><input id="sf-company" class="kx-input" required data-error-message="Enter your company name." /></label>
    <div class="kx-steps-actions"><span></span><button class="kx-btn" data-intent="primary" data-step-next>Next</button></div>
  </section>
  <section class="kx-steps-panel" aria-labelledby="sf-h2" hidden>
    <h2 id="sf-h2" tabindex="-1" style="margin:0; font-size: var(--kx-font-size-heading-sm)">Contact</h2>
    <label class="kx-field"><span class="kx-field-label">Work email</span><input id="sf-email" class="kx-input" type="email" required data-error-message="Enter an email like name@company.com." /></label>
    <div class="kx-steps-actions"><button class="kx-btn" data-intent="ghost" data-step-back>Back</button><button class="kx-btn" data-intent="primary" data-step-next>Next</button></div>
  </section>
  <section class="kx-steps-panel" aria-labelledby="sf-h3" hidden>
    <h2 id="sf-h3" tabindex="-1" style="margin:0; font-size: var(--kx-font-size-heading-sm)">Review</h2>
    <p style="margin:0; color: var(--kx-color-fg-muted)">We'll create the workspace and email your invite.</p>
    <div class="kx-steps-actions"><button class="kx-btn" data-intent="ghost" data-step-back>Back</button><button class="kx-btn" data-intent="primary" data-step-finish>Create workspace</button></div>
  </section>
  <div class="kx-steps-done" hidden>
    <h2 tabindex="-1" style="margin:0; font-size: var(--kx-font-size-heading-sm)">Workspace created</h2>
    <p style="margin:0; color: var(--kx-color-fg-muted)">Check your inbox for the invite.</p>
  </div>
</div>`
    },
    {
      id: "vertical",
      title: "Vertical",
      summary: "For side panels and longer step descriptions. The connector runs down the markers.",
      html: `
<ol class="kx-stepper" data-orientation="vertical" aria-label="Order status" style="max-width:360px">
  <li class="kx-stepper-step" data-status="complete"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Order placed</span><span class="kx-stepper-description">12 Jan, 09:14</span></span><span class="kx-stepper-sr">, completed</span></li>
  <li class="kx-stepper-step" data-status="complete"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Packed</span><span class="kx-stepper-description">12 Jan, 15:40</span></span><span class="kx-stepper-sr">, completed</span></li>
  <li class="kx-stepper-step" data-status="current" aria-current="step"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Out for delivery</span><span class="kx-stepper-description">Expected by 18:00 today</span></span><span class="kx-stepper-sr">, current step</span></li>
  <li class="kx-stepper-step" data-status="upcoming"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Delivered</span></span><span class="kx-stepper-sr">, not started</span></li>
</ol>`
    },
    {
      id: "mobile",
      title: "Mobile — compact",
      summary: "Under 520px a horizontal stepper keeps every marker but shows only the current step's name, so five steps fit at 320px.",
      mobile: true,
      html: `
<ol class="kx-stepper" aria-label="Checkout progress">
  <li class="kx-stepper-step" data-status="complete"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Cart</span></span><span class="kx-stepper-sr">, completed</span></li>
  <li class="kx-stepper-step" data-status="complete"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Address</span></span><span class="kx-stepper-sr">, completed</span></li>
  <li class="kx-stepper-step" data-status="current" aria-current="step"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Delivery speed</span><span class="kx-stepper-description">Step 3 of 5</span></span><span class="kx-stepper-sr">, current step</span></li>
  <li class="kx-stepper-step" data-status="upcoming"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Payment</span></span><span class="kx-stepper-sr">, not started</span></li>
  <li class="kx-stepper-step" data-status="upcoming"><span class="kx-stepper-marker" aria-hidden="true"></span><span class="kx-stepper-text"><span class="kx-stepper-label">Review</span></span><span class="kx-stepper-sr">, not started</span></li>
</ol>`
    }
  ],

  accordion: [
    {
      id: "faq",
      title: "FAQ, several open",
      summary: "Enter or Space opens and closes a section; Up / Down Arrow move between headers, Home / End jump. Billing is disabled: it stays focusable but won't open.",
      html: `
<div class="kx-accordion" data-kx-accordion style="max-width:640px">
  <div class="kx-accordion-item">
    <h3 class="kx-accordion-heading"><button type="button" class="kx-accordion-trigger" id="ac1-t1" aria-expanded="true" aria-controls="ac1-p1"><span class="kx-accordion-label">Who can see shared assets?</span></button></h3>
    <div class="kx-accordion-panel" id="ac1-p1" role="region" aria-labelledby="ac1-t1"><p>Everyone in the workspace. Guests only see the folders you invite them to.</p></div>
  </div>
  <div class="kx-accordion-item">
    <h3 class="kx-accordion-heading"><button type="button" class="kx-accordion-trigger" id="ac1-t2" aria-expanded="false" aria-controls="ac1-p2"><span class="kx-accordion-label">How long do deleted files stay in the trash?</span></button></h3>
    <div class="kx-accordion-panel" id="ac1-p2" role="region" aria-labelledby="ac1-t2" hidden><p>30 days. After that they are removed for good. <a href="#restore">How to restore a file</a></p></div>
  </div>
  <div class="kx-accordion-item">
    <h3 class="kx-accordion-heading"><button type="button" class="kx-accordion-trigger" id="ac1-t3" aria-expanded="false" aria-controls="ac1-p3" aria-disabled="true"><span class="kx-accordion-label">Billing</span><span class="kx-accordion-meta">Owners only</span></button></h3>
    <div class="kx-accordion-panel" id="ac1-p3" role="region" aria-labelledby="ac1-t3" hidden><p>Plan and invoices.</p></div>
  </div>
  <div class="kx-accordion-item">
    <h3 class="kx-accordion-heading"><button type="button" class="kx-accordion-trigger" id="ac1-t4" aria-expanded="false" aria-controls="ac1-p4"><span class="kx-accordion-label">Can I upload video?</span></button></h3>
    <div class="kx-accordion-panel" id="ac1-p4" role="region" aria-labelledby="ac1-t4" hidden><p>Yes, up to 2 GB per file. Longer videos are processed in the background.</p></div>
  </div>
</div>`
    },
    {
      id: "single",
      title: "One open at a time",
      summary: "data-single closes the open section when another opens — useful for filter groups in a narrow side panel. Counts sit in the header meta.",
      html: `
<div class="kx-accordion" data-kx-accordion data-single style="max-width:360px">
  <div class="kx-accordion-item">
    <h3 class="kx-accordion-heading"><button type="button" class="kx-accordion-trigger" id="ac2-t1" aria-expanded="true" aria-controls="ac2-p1"><span class="kx-accordion-label">File type</span><span class="kx-accordion-meta">2 on</span></button></h3>
    <div class="kx-accordion-panel" id="ac2-p1" role="region" aria-labelledby="ac2-t1"><p>Images and vectors are shown.</p></div>
  </div>
  <div class="kx-accordion-item">
    <h3 class="kx-accordion-heading"><button type="button" class="kx-accordion-trigger" id="ac2-t2" aria-expanded="false" aria-controls="ac2-p2"><span class="kx-accordion-label">Size</span><span class="kx-accordion-meta">Any</span></button></h3>
    <div class="kx-accordion-panel" id="ac2-p2" role="region" aria-labelledby="ac2-t2" hidden><p>No size limit set.</p></div>
  </div>
  <div class="kx-accordion-item">
    <h3 class="kx-accordion-heading"><button type="button" class="kx-accordion-trigger" id="ac2-t3" aria-expanded="false" aria-controls="ac2-p3"><span class="kx-accordion-label">Owner</span><span class="kx-accordion-meta">Anyone</span></button></h3>
    <div class="kx-accordion-panel" id="ac2-p3" role="region" aria-labelledby="ac2-t3" hidden><p>Showing files from everyone.</p></div>
  </div>
</div>`
    },
    {
      id: "mobile",
      title: "Mobile",
      summary: "Headers wrap instead of truncating; each header is at least 44px tall for touch.",
      mobile: true,
      html: `
<div class="kx-accordion" data-kx-accordion>
  <div class="kx-accordion-item">
    <h3 class="kx-accordion-heading"><button type="button" class="kx-accordion-trigger" id="ac3-t1" aria-expanded="false" aria-controls="ac3-p1"><span class="kx-accordion-label">What happens to my files when a teammate leaves the workspace?</span></button></h3>
    <div class="kx-accordion-panel" id="ac3-p1" role="region" aria-labelledby="ac3-t1" hidden><p>Their files stay. Ownership moves to the workspace owner, who can reassign them.</p></div>
  </div>
  <div class="kx-accordion-item">
    <h3 class="kx-accordion-heading"><button type="button" class="kx-accordion-trigger" id="ac3-t2" aria-expanded="false" aria-controls="ac3-p2"><span class="kx-accordion-label">Export everything</span></button></h3>
    <div class="kx-accordion-panel" id="ac3-p2" role="region" aria-labelledby="ac3-t2" hidden><p>Settings → Data → Export. You get a zip by email.</p></div>
  </div>
</div>`
    }
  ],

  popover: [
    {
      id: "form",
      title: "Quick rename",
      summary: "Opening moves focus to the field. Save with an empty name shows a linked error and keeps the popover open; a valid name closes it, returns focus to the button and confirms. Escape or Cancel close without saving.",
      html: `
<div style="min-height:280px">
  <div class="demo-row">
    <span id="pv1-name" style="font-weight:600">Q3 campaign</span>
    <div class="kx-popover-wrap">
      <button type="button" class="kx-btn kx-popover-trigger" data-intent="secondary" data-size="sm" aria-haspopup="dialog" aria-expanded="false" aria-controls="pv1">Rename</button>
      <div class="kx-popover" id="pv1" role="dialog" aria-labelledby="pv1-title" hidden>
        <h2 class="kx-popover-title" id="pv1-title">Rename folder</h2>
        <form id="pv1-form" class="kx-field" novalidate>
          <label class="kx-field-label" for="pv1-input">Folder name</label>
          <input class="kx-input" id="pv1-input" value="Q3 campaign" required aria-describedby="pv1-error" />
          <span class="kx-field-error" id="pv1-error" hidden></span>
          <div class="kx-popover-actions" style="margin-top:12px">
            <button type="button" class="kx-btn" data-intent="ghost" data-popover-close>Cancel</button>
            <button type="submit" class="kx-btn" data-intent="primary">Save</button>
          </div>
        </form>
      </div>
    </div>
  </div>
  <p id="pv1-status" role="status" style="margin:12px 0 0; font-size:14px"></p>
  <script type="module">
    import { closePopover } from "/components/popover/popover.js";
    const form = document.getElementById("pv1-form"), input = document.getElementById("pv1-input"), err = document.getElementById("pv1-error");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (!name) { err.textContent = "Enter a folder name."; err.hidden = false; input.setAttribute("aria-invalid", "true"); input.focus(); return; }
      err.hidden = true; err.textContent = ""; input.removeAttribute("aria-invalid");
      document.getElementById("pv1-name").textContent = name;
      closePopover(document.getElementById("pv1"));
      document.getElementById("pv1-status").textContent = "Renamed to " + name + ".";
    });
    input.addEventListener("input", () => { if (input.value.trim()) { err.hidden = true; err.textContent = ""; input.removeAttribute("aria-invalid"); } });
  </script>
</div>`
    },
    {
      id: "edges",
      title: "Near the edges",
      summary: "A popover with no room below flips above its button; one at the right edge lines up with the button's end (data-align=\"end\"). Both stay inside the frame at 320px.",
      html: `
<div style="min-height:300px; display:flex; flex-direction:column; justify-content:space-between">
  <div style="display:flex; justify-content:flex-end">
    <div class="kx-popover-wrap" data-align="end">
      <button type="button" class="kx-btn kx-popover-trigger" data-intent="secondary" aria-haspopup="dialog" aria-expanded="false" aria-controls="pv2">Details</button>
      <div class="kx-popover" id="pv2" role="dialog" aria-labelledby="pv2-title" hidden>
        <h2 class="kx-popover-title" id="pv2-title">logo-dark.svg</h2>
        <p class="kx-popover-body">Vector · 24 KB · Updated 3 days ago by Mai. Used in 4 projects.</p>
      </div>
    </div>
  </div>
  <div>
    <div class="kx-popover-wrap">
      <button type="button" class="kx-btn kx-popover-trigger" data-intent="secondary" aria-haspopup="dialog" aria-expanded="false" aria-controls="pv3">Storage</button>
      <div class="kx-popover" id="pv3" role="dialog" aria-labelledby="pv3-title" hidden>
        <h2 class="kx-popover-title" id="pv3-title">Storage</h2>
        <p class="kx-popover-body">41 GB of 50 GB used. Large videos use most of it.</p>
        <div class="kx-popover-actions"><button type="button" class="kx-btn" data-intent="ghost" data-popover-close>Close</button></div>
      </div>
    </div>
  </div>
</div>`
    },
    {
      id: "mobile",
      title: "Mobile",
      summary: "At 390 and 320 the panel is never wider than the screen and shifts sideways to stay inside it; tapping outside closes it.",
      mobile: true,
      html: `
<div style="min-height:260px; display:flex; justify-content:center">
  <div class="kx-popover-wrap">
    <button type="button" class="kx-btn kx-popover-trigger" data-intent="secondary" aria-haspopup="dialog" aria-expanded="false" aria-controls="pv4">Share</button>
    <div class="kx-popover" id="pv4" role="dialog" aria-labelledby="pv4-title" hidden>
      <h2 class="kx-popover-title" id="pv4-title">Share this folder</h2>
      <label class="kx-field"><span class="kx-field-label">Invite by email</span><input class="kx-input" type="email" autocomplete="off" /></label>
      <div class="kx-popover-actions"><button type="button" class="kx-btn" data-intent="ghost" data-popover-close>Cancel</button><button type="button" class="kx-btn" data-intent="primary" data-popover-close>Send invite</button></div>
    </div>
  </div>
</div>`
    }
  ],

  slider: [
    {
      id: "single",
      title: "Single value",
      summary: "Arrow keys move one step, Page Up / Down a bigger step, Home / End to the ends; the value is shown and spoken with its unit. The second slider is disabled.",
      html: `
<div class="demo-col" style="max-width:420px">
  <div class="kx-slider" data-kx-slider data-unit=" MB">
    <div class="kx-slider-head"><label class="kx-slider-label" for="sl1">Largest file</label><output class="kx-slider-value" for="sl1">50 MB</output></div>
    <div class="kx-slider-control"><input class="kx-slider-input" id="sl1" type="range" min="0" max="200" step="10" value="50" /></div>
    <div class="kx-slider-scale" aria-hidden="true"><span>0 MB</span><span>200 MB</span></div>
  </div>
  <div class="kx-slider" data-kx-slider data-unit="%">
    <div class="kx-slider-head"><label class="kx-slider-label" for="sl2">Image quality (set by your admin)</label><output class="kx-slider-value" for="sl2">80%</output></div>
    <div class="kx-slider-control"><input class="kx-slider-input" id="sl2" type="range" min="0" max="100" step="5" value="80" disabled /></div>
  </div>
</div>`
    },
    {
      id: "range",
      title: "Min–max range",
      summary: "Two native thumbs share one track. Each has its own label; they can't cross — the thumb you move gives way, keeping one step between them.",
      html: `
<div class="kx-slider" data-kx-slider data-range data-prefix="$" role="group" aria-labelledby="sl3-label" style="max-width:420px">
  <div class="kx-slider-head"><span class="kx-slider-label" id="sl3-label">Price</span><output class="kx-slider-value">$20 – $120</output></div>
  <div class="kx-slider-control">
    <input class="kx-slider-input" type="range" data-thumb="min" aria-label="Minimum price" min="0" max="200" step="10" value="20" />
    <input class="kx-slider-input" type="range" data-thumb="max" aria-label="Maximum price" min="0" max="200" step="10" value="120" />
  </div>
  <div class="kx-slider-scale" aria-hidden="true"><span>$0</span><span>$200</span></div>
</div>`
    },
    {
      id: "mobile",
      title: "Mobile",
      summary: "On touch screens the thumbs grow to 28px inside a 40px tall control; vertical page scrolling still works over the track.",
      mobile: true,
      html: `
<div class="kx-slider" data-kx-slider data-range data-unit=" km" role="group" aria-labelledby="sl4-label">
  <div class="kx-slider-head"><span class="kx-slider-label" id="sl4-label">Distance</span><output class="kx-slider-value">5 km – 40 km</output></div>
  <div class="kx-slider-control">
    <input class="kx-slider-input" type="range" data-thumb="min" aria-label="Minimum distance" min="0" max="100" step="5" value="5" />
    <input class="kx-slider-input" type="range" data-thumb="max" aria-label="Maximum distance" min="0" max="100" step="5" value="40" />
  </div>
  <div class="kx-slider-scale" aria-hidden="true"><span>0 km</span><span>100 km</span></div>
</div>`
    }
  ],

  "filter-chip": [
    {
      id: "counts",
      title: "With counts and Clear",
      summary: "Press chips to filter; the result line updates. Video has no files, so it is disabled but still focusable. Left / Right Arrow move between chips; Clear appears while anything is pressed.",
      html: `
<div class="demo-col">
  <div class="kx-chip-group" role="group" aria-label="File type" data-kx-filter-chips id="fc1">
    <button type="button" class="kx-chip" aria-pressed="true" data-value="image"><span class="kx-chip-label">Images</span><span class="kx-chip-count">12<span class="kx-chip-sr"> files</span></span></button>
    <button type="button" class="kx-chip" aria-pressed="false" data-value="vector"><span class="kx-chip-label">Vectors</span><span class="kx-chip-count">8<span class="kx-chip-sr"> files</span></span></button>
    <button type="button" class="kx-chip" aria-pressed="false" data-value="doc"><span class="kx-chip-label">Documents</span><span class="kx-chip-count">4<span class="kx-chip-sr"> files</span></span></button>
    <button type="button" class="kx-chip" aria-pressed="false" aria-disabled="true" data-value="video"><span class="kx-chip-label">Video</span><span class="kx-chip-count">0<span class="kx-chip-sr"> files</span></span></button>
    <button type="button" class="kx-chip-clear" data-chip-clear>Clear</button>
  </div>
  <p id="fc1-status" role="status" style="margin:0; font-size:14px">Showing 12 files: Images.</p>
  <script type="module">
    const COUNTS = { image: 12, vector: 8, doc: 4, video: 0 };
    const NAMES = { image: "Images", vector: "Vectors", doc: "Documents", video: "Video" };
    document.getElementById("fc1").addEventListener("kx-chip-change", (e) => {
      const v = e.detail.values;
      const n = (v.length ? v : Object.keys(COUNTS)).reduce((s, k) => s + COUNTS[k], 0);
      document.getElementById("fc1-status").textContent = v.length ? "Showing " + n + " files: " + v.map((k) => NAMES[k]).join(", ") + "." : "Showing all " + n + " files.";
    });
  </script>
</div>`
    },
    {
      id: "scroll",
      title: "One scrolling row",
      summary: "data-overflow=\"scroll\" keeps chips on one line that scrolls sideways on narrow screens instead of wrapping into a tall block. The focused chip scrolls into view.",
      mobile: true,
      html: `
<div class="kx-chip-group" role="group" aria-label="Status" data-kx-filter-chips data-overflow="scroll">
  <button type="button" class="kx-chip" aria-pressed="false" data-value="draft"><span class="kx-chip-label">Draft</span></button>
  <button type="button" class="kx-chip" aria-pressed="true" data-value="review"><span class="kx-chip-label">In review</span></button>
  <button type="button" class="kx-chip" aria-pressed="false" data-value="approved"><span class="kx-chip-label">Approved</span></button>
  <button type="button" class="kx-chip" aria-pressed="false" data-value="scheduled"><span class="kx-chip-label">Scheduled</span></button>
  <button type="button" class="kx-chip" aria-pressed="false" data-value="published"><span class="kx-chip-label">Published</span></button>
  <button type="button" class="kx-chip" aria-pressed="false" data-value="archived"><span class="kx-chip-label">Archived</span></button>
</div>`
    }
  ],

  field: [
    {
      id: "validation",
      title: "Labels, help and errors",
      summary: "Each label points at its control and each hint is announced with it. Leave Email empty or type “sam@” and move on: the error appears under it, is linked and marks the control invalid. Submit with problems moves focus to the first one. Fixing a value clears its error as you type.",
      html: `
<form class="kx-fieldset" id="fd1" style="max-width:440px" novalidate>
  <div class="kx-field" data-validate data-error-required="Enter your work email." data-error-type="Enter an email address like name@company.com.">
    <label class="kx-field-label" for="fd1-email">Work email</label>
    <input class="kx-input" id="fd1-email" type="email" required autocomplete="email" />
    <span class="kx-field-hint">We only use it to sign you in.</span>
    <span class="kx-field-error" hidden></span>
  </div>
  <div class="kx-field" data-validate data-error-required="Choose a password." data-error-length="Use at least 10 characters.">
    <label class="kx-field-label" for="fd1-pw">Password</label>
    <input class="kx-input" id="fd1-pw" type="password" required minlength="10" autocomplete="new-password" />
    <span class="kx-field-hint">At least 10 characters.</span>
    <span class="kx-field-error" hidden></span>
  </div>
  <div class="kx-field">
    <label class="kx-field-label" for="fd1-team">Team <span class="kx-field-optional">(optional)</span></label>
    <select class="kx-select" id="fd1-team"><option value="">No team yet</option><option>Design</option><option>Engineering</option></select>
  </div>
  <div class="demo-row"><button class="kx-btn" data-intent="primary" type="submit">Create account</button></div>
  <p id="fd1-out" role="status" style="margin:0;font:14px var(--kx-font-family-sans);color:var(--kx-color-fg-muted)"></p>
  <script type="module">
    document.getElementById("fd1").addEventListener("submit", (e) => {
      e.preventDefault();
      document.getElementById("fd1-out").textContent = "Account created for " + document.getElementById("fd1-email").value + ".";
    });
  </script>
</form>`
    },
    {
      id: "settings",
      title: "Settings rows and server errors",
      summary: "data-orientation=\"horizontal\" puts labels beside controls on wide screens and stacks them on narrow ones. The username error came back from the server (setFieldError); it clears once you change the value. The disabled field keeps its hint.",
      html: `
<fieldset class="kx-fieldset" style="max-width:640px">
  <legend class="kx-fieldset-legend">Profile</legend>
  <p class="kx-fieldset-description">Visible to everyone in your workspace.</p>
  <div class="kx-field" data-orientation="horizontal" id="fd2-user-field">
    <label class="kx-field-label" for="fd2-user">Username</label>
    <input class="kx-input" id="fd2-user" value="sam" autocomplete="username" />
    <span class="kx-field-hint">Letters, numbers and dashes.</span>
    <span class="kx-field-error" hidden></span>
  </div>
  <div class="kx-field" data-orientation="horizontal">
    <label class="kx-field-label" for="fd2-zone">Time zone</label>
    <select class="kx-select" id="fd2-zone"><option>Europe / London</option><option>Asia / Ho Chi Minh</option><option>America / New York</option></select>
  </div>
  <div class="kx-field" data-orientation="horizontal">
    <label class="kx-field-label" for="fd2-bio">Bio</label>
    <textarea class="kx-textarea" id="fd2-bio" rows="3"></textarea>
    <span class="kx-field-hint">A sentence or two. Shown on your profile card.</span>
  </div>
  <div class="kx-field" data-orientation="horizontal">
    <label class="kx-field-label" for="fd2-id">Workspace ID</label>
    <input class="kx-input" id="fd2-id" value="kinetic-01" disabled />
    <span class="kx-field-hint">Ask an admin to change it.</span>
  </div>
  <script type="module">
    import { setFieldError, clearFieldError } from "/components/field/field.js";
    const f = document.getElementById("fd2-user-field");
    // As if the server answered "taken" for the saved value.
    setFieldError(f, "That username is taken. Try sam-lee.");
    document.getElementById("fd2-user").addEventListener("input", () => clearFieldError(f), { once: true });
  </script>
</fieldset>`
    },
    {
      id: "mobile",
      title: "Mobile address",
      summary: "A fieldset with a legend groups the address. City and Postcode sit side by side when there is room and wrap at 320px. Postcode checks a pattern after you leave it.",
      mobile: true,
      html: `
<form class="kx-fieldset" novalidate>
  <legend class="kx-fieldset-legend">Delivery address</legend>
  <div class="kx-field">
    <label class="kx-field-label" for="fd3-street">Street and number</label>
    <input class="kx-input" id="fd3-street" required autocomplete="address-line1" />
  </div>
  <div class="kx-field-row">
    <div class="kx-field">
      <label class="kx-field-label" for="fd3-city">City</label>
      <input class="kx-input" id="fd3-city" required autocomplete="address-level2" />
    </div>
    <div class="kx-field" data-validate data-error-pattern="Use 5 digits, like 70000.">
      <label class="kx-field-label" for="fd3-zip">Postcode</label>
      <input class="kx-input" id="fd3-zip" inputmode="numeric" pattern="[0-9]{5}" autocomplete="postal-code" />
      <span class="kx-field-error" hidden></span>
    </div>
  </div>
</form>`
    }
  ],

  ...FORM_STORIES,

  "input-group": [
    {
      id: "addons",
      title: "Prefix and suffix text",
      summary: "Fixed text sits in the box so people don't type it, and is announced with the field. Pressing on the text focuses the input. Inline text (\"$\") drops the tinted panel.",
      html: `
<div class="demo-col" style="max-width:440px">
  <div class="kx-field">
    <label class="kx-field-label" for="ig1-site">Workspace address</label>
    <div class="kx-input-group" data-kx-input-group>
      <span class="kx-input-group-addon">https://</span>
      <input class="kx-input" id="ig1-site" value="acme" autocomplete="off" />
      <span class="kx-input-group-addon">.kinetic.app</span>
    </div>
    <span class="kx-field-hint">Lowercase letters and dashes.</span>
  </div>
  <div class="kx-field">
    <label class="kx-field-label" for="ig1-amount">Amount</label>
    <div class="kx-input-group" data-kx-input-group>
      <span class="kx-input-group-addon" data-inline aria-hidden="true">$</span>
      <input class="kx-input" id="ig1-amount" inputmode="decimal" placeholder="0.00" />
      <span class="kx-input-group-addon">USD</span>
    </div>
  </div>
  <div class="kx-field">
    <label class="kx-field-label" for="ig1-weight">Parcel weight</label>
    <div class="kx-input-group" data-kx-input-group style="max-width:200px">
      <input class="kx-input" id="ig1-weight" type="number" min="0" step="0.1" value="1.5" />
      <span class="kx-input-group-addon">kg</span>
    </div>
  </div>
</div>`
    },
    {
      id: "actions",
      title: "Inline buttons",
      summary: "Show / Hide reveals a password and says what it will do next. Copy copies the link and announces it. In search, × (or Escape) clears and returns focus to the box; Search submits. Every button is in the Tab order after the input.",
      html: `
<div class="demo-col" style="max-width:440px">
  <div class="kx-field">
    <label class="kx-field-label" for="ig2-pw">Password</label>
    <div class="kx-input-group" data-kx-input-group>
      <input class="kx-input" id="ig2-pw" type="password" value="correct horse" autocomplete="current-password" />
      <button class="kx-btn kx-input-group-action" data-intent="ghost" data-size="sm" data-kx-action="reveal">Show</button>
    </div>
  </div>
  <div class="kx-field">
    <label class="kx-field-label" for="ig2-link">Invite link</label>
    <div class="kx-input-group" data-kx-input-group>
      <input class="kx-input" id="ig2-link" readonly value="https://acme.kinetic.app/join/7Hq2" />
      <button class="kx-btn kx-input-group-action" data-intent="secondary" data-size="sm" data-kx-action="copy">Copy</button>
    </div>
    <span class="kx-field-hint">Anyone with the link can ask to join.</span>
  </div>
  <form class="kx-field" role="search" id="ig2-search">
    <label class="kx-field-label" for="ig2-q">Search files</label>
    <div class="kx-input-group" data-kx-input-group>
      <input class="kx-input" id="ig2-q" type="text" value="brand" autocomplete="off" />
      <button class="kx-btn kx-input-group-action" data-intent="ghost" data-size="sm" data-kx-action="clear" aria-label="Clear search"><svg data-lucide="x" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
      <button class="kx-btn kx-input-group-action" data-intent="primary" data-size="sm" type="submit">Search</button>
    </div>
    <p id="ig2-out" role="status" style="margin:0;font:14px var(--kx-font-family-sans);color:var(--kx-color-fg-muted)"></p>
    <script type="module">
      document.getElementById("ig2-search").addEventListener("submit", (e) => {
        e.preventDefault();
        const q = document.getElementById("ig2-q").value.trim();
        document.getElementById("ig2-out").textContent = q ? "Searching for “" + q + "”." : "Type something to search.";
      });
    </script>
  </form>
</div>`
    },
    {
      id: "grouped",
      title: "Several inputs, one value",
      summary: "A price range is one control: the label names the group and each input has its own name (Minimum / Maximum price). Field validates both: a negative number shows one error for the group.",
      html: `
<div class="demo-col" style="max-width:440px">
  <div class="kx-field" data-validate data-error-range="Prices start at 0.">
    <span class="kx-field-label">Price range</span>
    <div class="kx-input-group" data-kx-input-group>
      <span class="kx-input-group-addon" data-inline>$</span>
      <input class="kx-input" id="ig3-min" type="number" min="0" inputmode="numeric" aria-label="Minimum price" value="20" />
      <span class="kx-input-group-separator" aria-hidden="true">to</span>
      <input class="kx-input" id="ig3-max" type="number" min="0" inputmode="numeric" aria-label="Maximum price" value="80" />
    </div>
    <span class="kx-field-hint">Leave Maximum empty for no limit.</span>
    <span class="kx-field-error" hidden></span>
  </div>
  <div class="kx-field">
    <span class="kx-field-label">Banner size</span>
    <div class="kx-input-group" data-kx-input-group style="max-width:280px">
      <input class="kx-input" id="ig3-w" type="number" min="1" aria-label="Width" value="1200" />
      <span class="kx-input-group-separator" aria-hidden="true">×</span>
      <input class="kx-input" id="ig3-h" type="number" min="1" aria-label="Height" value="628" />
      <span class="kx-input-group-addon">px</span>
    </div>
  </div>
</div>`
    },
    {
      id: "states",
      title: "Sizes, error and disabled",
      summary: "data-size sets sm / md / lg on the whole group (all reach 44px on touch screens). An error turns the whole box red and links its message. A disabled input mutes the box and hides Clear.",
      html: `
<div class="demo-col" style="max-width:440px">
  <div class="kx-input-group" data-kx-input-group data-size="sm"><span class="kx-input-group-addon">@</span><input class="kx-input" aria-label="Handle, small" value="sam" /></div>
  <div class="kx-input-group" data-kx-input-group><span class="kx-input-group-addon">@</span><input class="kx-input" aria-label="Handle, medium" value="sam" /></div>
  <div class="kx-input-group" data-kx-input-group data-size="lg"><span class="kx-input-group-addon">@</span><input class="kx-input" aria-label="Handle, large" value="sam" /></div>
  <div class="kx-field" data-state="error">
    <label class="kx-field-label" for="ig4-code">Discount code</label>
    <div class="kx-input-group" data-kx-input-group>
      <input class="kx-input" id="ig4-code" value="SPRING10" />
      <button class="kx-btn kx-input-group-action" data-intent="secondary" data-size="sm" type="button">Apply</button>
    </div>
    <span class="kx-field-error">This code expired on 31 March.</span>
  </div>
  <div class="kx-field">
    <label class="kx-field-label" for="ig4-off">Search (disabled)</label>
    <div class="kx-input-group" data-kx-input-group>
      <input class="kx-input" id="ig4-off" value="archived" disabled />
      <button class="kx-btn kx-input-group-action" data-intent="ghost" data-size="sm" data-kx-action="clear" aria-label="Clear search"><svg data-lucide="x" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
    </div>
  </div>
</div>`
    },
    {
      id: "mobile",
      title: "Mobile",
      summary: "Inputs shrink before buttons do; long fixed text is cut with an ellipsis (its full text is still announced). Buttons stay at least 44px tall on touch.",
      mobile: true,
      html: `
<div class="demo-col">
  <div class="kx-field">
    <label class="kx-field-label" for="ig5-site">Workspace address</label>
    <div class="kx-input-group" data-kx-input-group>
      <span class="kx-input-group-addon">https://</span>
      <input class="kx-input" id="ig5-site" value="acme-design-studio" autocomplete="off" />
      <span class="kx-input-group-addon">.workspaces.kinetic.app</span>
    </div>
  </div>
  <form class="kx-field" role="search" onsubmit="event.preventDefault()">
    <label class="kx-field-label" for="ig5-q">Search</label>
    <div class="kx-input-group" data-kx-input-group>
      <input class="kx-input" id="ig5-q" type="text" value="quarterly report" autocomplete="off" />
      <button class="kx-btn kx-input-group-action" data-intent="ghost" data-size="sm" data-kx-action="clear" aria-label="Clear search"><svg data-lucide="x" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
      <button class="kx-btn kx-input-group-action" data-intent="primary" data-size="sm" type="submit">Search</button>
    </div>
  </form>
  <div class="kx-field">
    <label class="kx-field-label" for="ig5-pw">Password</label>
    <div class="kx-input-group" data-kx-input-group>
      <input class="kx-input" id="ig5-pw" type="password" value="hunter22" autocomplete="current-password" />
      <button class="kx-btn kx-input-group-action" data-intent="ghost" data-size="sm" data-kx-action="reveal">Show</button>
    </div>
  </div>
</div>`
    }
  ],

  "tag-input": [
    {
      id: "keywords",
      title: "Keywords",
      summary: "Type and press Enter or comma; paste \"a, b, c\" to add several. Adding “logo” again shows a linked error and keeps your text. Backspace in the empty field moves to the last tag; Backspace again removes it.",
      html: `
<div class="kx-field" style="max-width:480px">
  <label class="kx-field-label" for="ti1">Keywords</label>
  <div class="kx-tag-input" data-kx-tag-input data-max="6" data-name="keywords">
    <ul class="kx-tag-list" aria-label="Keywords added">
      <li class="kx-tag"><span class="kx-tag-label">logo</span><button type="button" class="kx-tag-remove" aria-label="Remove logo"><svg data-lucide="x" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></li>
      <li class="kx-tag"><span class="kx-tag-label">dark mode</span><button type="button" class="kx-tag-remove" aria-label="Remove dark mode"><svg data-lucide="x" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></li>
    </ul>
    <input class="kx-tag-input-field" id="ti1" aria-describedby="ti1-hint" autocomplete="off" />
  </div>
  <span class="kx-field-hint" id="ti1-hint">Press Enter or comma after each keyword. Up to 6.</span>
</div>`
    },
    {
      id: "states",
      title: "Empty, full and disabled",
      summary: "An empty field shows a placeholder. The second already has its maximum of 3, so adding shows “up to 3”. The third is disabled.",
      html: `
<div class="demo-col" style="max-width:480px">
  <div class="kx-field">
    <label class="kx-field-label" for="ti2">Recipients</label>
    <div class="kx-tag-input" data-kx-tag-input>
      <ul class="kx-tag-list" aria-label="Recipients added"></ul>
      <input class="kx-tag-input-field" id="ti2" type="email" placeholder="name@company.com" aria-describedby="ti2-hint" autocomplete="off" />
    </div>
    <span class="kx-field-hint" id="ti2-hint">Separate addresses with commas.</span>
  </div>
  <div class="kx-field">
    <label class="kx-field-label" for="ti3">Labels</label>
    <div class="kx-tag-input" data-kx-tag-input data-max="3">
      <ul class="kx-tag-list" aria-label="Labels added">
        <li class="kx-tag"><span class="kx-tag-label">urgent</span><button type="button" class="kx-tag-remove" aria-label="Remove urgent"><svg data-lucide="x" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></li>
        <li class="kx-tag"><span class="kx-tag-label">design</span><button type="button" class="kx-tag-remove" aria-label="Remove design"><svg data-lucide="x" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></li>
        <li class="kx-tag"><span class="kx-tag-label">Q3</span><button type="button" class="kx-tag-remove" aria-label="Remove Q3"><svg data-lucide="x" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></li>
      </ul>
      <input class="kx-tag-input-field" id="ti3" autocomplete="off" />
    </div>
  </div>
  <div class="kx-field">
    <label class="kx-field-label" for="ti4">Locked labels</label>
    <div class="kx-tag-input" data-kx-tag-input data-disabled>
      <ul class="kx-tag-list" aria-label="Locked labels"><li class="kx-tag"><span class="kx-tag-label">legal</span></li></ul>
      <input class="kx-tag-input-field" id="ti4" disabled />
    </div>
  </div>
</div>`
    },
    {
      id: "mobile",
      title: "Mobile",
      summary: "Tags wrap; long ones are cut with an ellipsis but keep their full text in the remove button's label. Remove buttons get a larger touch area.",
      mobile: true,
      html: `
<div class="kx-field">
  <label class="kx-field-label" for="ti5">Topics</label>
  <div class="kx-tag-input" data-kx-tag-input>
    <ul class="kx-tag-list" aria-label="Topics added">
      <li class="kx-tag"><span class="kx-tag-label">quarterly brand refresh guidelines</span><button type="button" class="kx-tag-remove" aria-label="Remove quarterly brand refresh guidelines"><svg data-lucide="x" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></li>
      <li class="kx-tag"><span class="kx-tag-label">icons</span><button type="button" class="kx-tag-remove" aria-label="Remove icons"><svg data-lucide="x" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></li>
      <li class="kx-tag"><span class="kx-tag-label">print</span><button type="button" class="kx-tag-remove" aria-label="Remove print"><svg data-lucide="x" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></li>
    </ul>
    <input class="kx-tag-input-field" id="ti5" autocomplete="off" />
  </div>
</div>`
    }
  ],

  "tree-view": [
    {
      id: "folders",
      title: "Folders",
      summary: "One Tab stop. Up / Down move, Right opens or goes in, Left closes or goes up, Home / End, type a letter to jump, Enter selects. Click a chevron to open; click a selected folder to open or close it.",
      html: `
<div class="demo-col" style="max-width:360px">
  <ul class="kx-tree" role="tree" aria-label="Folders" data-kx-tree id="tv1">
    <li role="treeitem" data-value="brand" aria-expanded="true">
      <span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Brand</span><span class="kx-tree-count">9</span></span>
      <ul role="group">
        <li role="treeitem" data-value="logos" aria-selected="true"><span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Logos</span><span class="kx-tree-count">5</span></span></li>
        <li role="treeitem" data-value="colors"><span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Colour swatches</span><span class="kx-tree-count">4</span></span></li>
      </ul>
    </li>
    <li role="treeitem" data-value="product" aria-expanded="false">
      <span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Product</span><span class="kx-tree-count">11</span></span>
      <ul role="group">
        <li role="treeitem" data-value="screens"><span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Screens</span><span class="kx-tree-count">7</span></span></li>
        <li role="treeitem" data-value="illustrations"><span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Illustrations</span><span class="kx-tree-count">4</span></span></li>
      </ul>
    </li>
    <li role="treeitem" data-value="marketing"><span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Marketing</span><span class="kx-tree-count">4</span></span></li>
  </ul>
  <p id="tv1-status" role="status" style="margin:0; font-size:14px">Selected: Brand › Logos</p>
  <script type="module">
    document.getElementById("tv1").addEventListener("kx-tree-select", (e) => {
      document.getElementById("tv1-status").textContent = "Selected: " + e.detail.path.join(" › ");
    });
  </script>
</div>`
    },
    {
      id: "states",
      title: "Deep, disabled and empty",
      summary: "Four levels deep, with a disabled folder you can focus but not select. The second tree has nothing in it yet, so it shows a message instead of an empty box.",
      html: `
<div class="demo-col" style="max-width:360px">
  <ul class="kx-tree" role="tree" aria-label="Locations" data-kx-tree>
    <li role="treeitem" data-value="eu" aria-expanded="true">
      <span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Europe</span></span>
      <ul role="group">
        <li role="treeitem" data-value="de" aria-expanded="true">
          <span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Germany</span></span>
          <ul role="group">
            <li role="treeitem" data-value="by" aria-expanded="true">
              <span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Bavaria</span></span>
              <ul role="group">
                <li role="treeitem" data-value="muc" aria-selected="true"><span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Munich office, Leopoldstraße building B</span></span></li>
              </ul>
            </li>
          </ul>
        </li>
        <li role="treeitem" data-value="fr" aria-disabled="true"><span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">France (no access)</span></span></li>
      </ul>
    </li>
  </ul>
  <div>
    <ul class="kx-tree" role="tree" aria-label="Shared with me" data-kx-tree hidden></ul>
    <p class="kx-tree-empty">Nothing has been shared with you yet.</p>
  </div>
</div>`
    },
    {
      id: "mobile",
      title: "Mobile",
      summary: "Rows are 44px tall on touch screens; long names are cut with an ellipsis and indentation is capped so deep levels still fit at 320px.",
      mobile: true,
      html: `
<ul class="kx-tree" role="tree" aria-label="Projects" data-kx-tree>
  <li role="treeitem" data-value="web" aria-expanded="true">
    <span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Website relaunch 2027</span><span class="kx-tree-count">32</span></span>
    <ul role="group">
      <li role="treeitem" data-value="home" aria-selected="true"><span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Homepage hero illustrations and alternates</span><span class="kx-tree-count">12</span></span></li>
      <li role="treeitem" data-value="pricing"><span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Pricing</span><span class="kx-tree-count">8</span></span></li>
    </ul>
  </li>
  <li role="treeitem" data-value="app" aria-expanded="false">
    <span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Mobile app</span><span class="kx-tree-count">20</span></span>
    <ul role="group"><li role="treeitem" data-value="onb"><span class="kx-tree-row"><span class="kx-tree-toggle" aria-hidden="true"></span><span class="kx-tree-label">Onboarding</span></span></li></ul>
  </li>
</ul>`
    }
  ]
};

/* -------- Foundations stories -------- */

export const FOUNDATION_STORIES = {
  colors: {
    id: "colors",
    title: "Colors",
    summary: "Semantic roles resolve differently per theme. These are the keys you compose with.",
    renderer: "colors"
  },
  typography: {
    id: "typography",
    title: "Typography",
    summary: "Hanken Grotesk for display and interface text, system mono for code. Scale: 64 / 48 / 32 / 24 / 20 / 18 / 16 / 14 / 12.",
    renderer: "typography"
  },
  spacing: {
    id: "spacing",
    title: "Spacing & radius",
    summary: "4-based space scale with pill for fully round. Radii scale for density.",
    renderer: "spacing"
  }
};

export const PATTERN_STORIES = {
  "analytics-dashboard": {
    "id": "analytics-dashboard",
    "title": "Commerce analytics dashboard",
    "summary": "Commerce dashboard with quarter-on-quarter KPIs, revenue trends, team targets, acquisition mix, and operational updates.",
    "uses": [
      "stat-card",
      "line-chart",
      "bar-chart",
      "donut-chart",
      "news-card",
      "product-card"
    ],
    "examplePath": "/examples/analytics-dashboard.json"
  },
  ...DATA_PATTERN_STORIES,
  "sign-up-card": {
    id: "sign-up-card",
    title: "Sign-up card",
    summary: "Card + Input + Button + Badge composed into a focused acquisition surface.",
    uses: ["card", "input", "button", "badge"],
    examplePath: "/examples/sign-up-card.json"
  },
  "settings-page": {
    id: "settings-page",
    title: "Settings page",
    summary: "Tabs over Card with grouped Input/Select/Switch/Radio/Textarea fields, a save confirmation Alert, and a destructive Dialog in the Danger zone.",
    uses: ["tabs", "input", "select", "switch", "radio-group", "textarea", "checkbox", "button", "card", "badge", "alert", "dialog"],
    examplePath: "/examples/settings-page.json"
  },
  "searchable-records": {
    id: "searchable-records",
    title: "Searchable records page",
    summary: "An admin list on Data Table: search, owner and status filters that really filter, sort headers, in-place Pagination, row selection with an explicit page / all scope, bulk Archive and Delete (confirmed, scope repeated), a Columns popover, loading and empty states.",
    uses: ["breadcrumb", "field", "input-group", "combobox", "table", "checkbox", "badge", "dropdown-menu", "pagination", "popover", "empty-state", "sheet", "dialog", "select", "radio-group", "button"],
    examplePath: "/examples/searchable-records.json"
  },
  "workshop-booking": {
    id: "workshop-booking",
    title: "Workshop booking form",
    summary: "A complete form with every validation state: checks after you leave a field, an Error Summary on submit, a code the server refuses, a busy button and a confirmation.",
    uses: ["card", "field", "input", "select", "number-input", "multi-select", "code-input", "switch", "error-summary", "alert", "button"],
    examplePath: "/examples/workshop-booking.json"
  },
  onboarding: {
    id: "onboarding",
    title: "Workspace onboarding",
    summary: "Three checked steps — name and launch date, logo upload, invites — with a Ctrl/⌘+K palette to jump back to any step already reached.",
    uses: ["stepper", "date-picker", "file-upload", "command-palette", "input", "card", "button", "alert"],
    examplePath: "/examples/onboarding.json"
  },
  "asset-library": {
    id: "asset-library",
    title: "Filter-and-browse workspace",
    summary: "An asset library: folder Tree View, Accordion filters with a size range Slider and keyword Tag Input, file-type Filter Chips with live counts, empty and load-error states, and a Save view Popover.",
    uses: ["tree-view", "accordion", "slider", "tag-input", "filter-chip", "popover", "empty-state", "alert", "badge", "card", "button"],
    examplePath: "/examples/asset-library.json"
  },
  "api-key-revocation": {
    id: "api-key-revocation",
    title: "API key management",
    summary: "Inline warning Alert for policy, Alert Dialog for irreversible key revocation with safe default focus on Cancel, and Toast for post-revoke confirmation.",
    uses: ["card", "badge", "button", "alert", "alert-dialog", "toast"],
    examplePath: "/examples/api-key-revocation.json"
  },
  "sign-in-page": {
    id: "sign-in-page",
    title: "Sign-in page",
    summary: "Email and password with Show, errors on submit, one refusal message, and the forgotten-password, email-link and signed-in steps.",
    uses: ["card", "field", "input", "input-group", "checkbox", "button", "alert"],
    examplePath: "/examples/sign-in-page.json"
  },
  "support-dashboard": {
    id: "support-dashboard",
    title: "Support dashboard",
    summary: "Sidebar queues with live counts, headline numbers that follow a period, and a ticket queue you assign and solve in place, with Undo.",
    uses: ["sidebar", "select", "field", "badge", "button", "avatar", "progress", "empty-state"],
    examplePath: "/examples/support-dashboard.json"
  },
  "team-members": {
    id: "team-members",
    title: "Team members page",
    summary: "Members and pending invites in Tabs, search and role filter, roles changed in place, an invite Dialog that checks seats, and a confirmed remove.",
    uses: ["tabs", "field", "input", "input-group", "select", "avatar", "button", "dialog", "empty-state"],
    examplePath: "/examples/team-members.json"
  },
  "billing-page": {
    id: "billing-page",
    title: "Plan and billing page",
    summary: "Plan, payment and seats with a live Summary, a confirmed change, usage against limits, and invoices to download.",
    uses: ["card", "radio-group", "slider", "progress", "table", "field", "input", "input-group", "button", "dialog", "alert"],
    examplePath: "/examples/billing-page.json"
  }
};

for (const [id, stories] of Object.entries(ADDITION_STORIES)) COMPONENT_STORIES[id] = [...(COMPONENT_STORIES[id] ?? []), ...stories];
