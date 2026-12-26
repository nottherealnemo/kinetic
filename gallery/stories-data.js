/**
 * Stories for the data-display pieces: List, Description List, Timeline,
 * Event Calendar and the Project record pattern. Spread into stories.js;
 * same shape as the stories there.
 */
const ICON = {
  doc: `<svg data-lucide="file-text" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>`,
  image: `<svg data-lucide="image" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>`,
  video: `<svg data-lucide="video" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/></svg>`,
  check: `<svg data-lucide="check" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 6 9 17l-5-5"/></svg>`,
  note: `<svg data-lucide="message-square" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/></svg>`,
  upload: `<svg data-lucide="upload" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/></svg>`,
  alert: `<svg data-lucide="triangle-exclamation-point" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`
};

const member = (initials, name, role, end) => `
  <li class="kx-list-item">
    <span class="kx-list-leading"><span class="kx-avatar" data-size="sm" aria-hidden="true">${initials.slice(0, 1)}</span></span>
    <div class="kx-list-content"><p class="kx-list-title">${name}</p><p class="kx-list-text">${role}</p></div>
    <div class="kx-list-trailing">${end}</div>
  </li>`;
const MEMBERS = [
  member("LV", "Lan Vu", "Product design", `<span class="kx-badge">Owner</span>`),
  member("MT", "Minh Tran", "Engineering", "Can edit"),
  member("SO", "Sam Ortiz", "Content", "Can edit"),
  member("AK", "Aiko Kato", "Client", "Can view")
].join("");

const fact = (term, value) => `
  <div class="kx-dl-item"><dt class="kx-dl-term">${term}</dt><dd class="kx-dl-value">${value}</dd></div>`;

const entry = (title, stamp, when, { icon = "", tone, body, attrs = "" } = {}) => `
  <li class="kx-timeline-item"${tone ? ` data-tone="${tone}"` : ""}${attrs}>
    <span class="kx-timeline-marker" aria-hidden="true">${icon}</span>
    <div class="kx-timeline-content">
      <p class="kx-timeline-title">${title}</p>
      <time class="kx-timeline-time" datetime="${stamp}">${when}</time>${body ? `
      <p class="kx-timeline-body">${body}</p>` : ""}
    </div>
  </li>`;

const EVENTS = `
    <li data-tone="info"><time datetime="2027-01-05T10:00">5 Jan, 10:00</time> <span class="kx-calendar-event-title">Kick-off</span> <span class="kx-calendar-event-meta">Room 2</span></li>
    <li data-tone="info"><time datetime="2027-01-12T09:30">12 Jan, 09:30</time> <span class="kx-calendar-event-title">Design review</span> <span class="kx-calendar-event-meta">Lan, Minh</span></li>
    <li data-tone="warning"><time datetime="2027-01-12">12 Jan</time> <span class="kx-calendar-event-title">Copy due</span> <span class="kx-calendar-event-meta">Sam</span></li>
    <li data-tone="info"><time datetime="2027-01-12T15:00">12 Jan, 15:00</time> <span class="kx-calendar-event-title">Client call</span> <span class="kx-calendar-event-meta">Video call</span></li>
    <li data-tone="accent" data-end="2027-01-20"><time datetime="2027-01-18">18 to 20 Jan</time> <span class="kx-calendar-event-title">Beta week</span> <span class="kx-calendar-event-meta">Everyone</span></li>
    <li data-tone="success"><time datetime="2027-01-28T10:00">28 Jan, 10:00</time> <span class="kx-calendar-event-title">Launch</span></li>
    <li data-tone="info"><time datetime="2027-02-09T09:30">9 Feb, 09:30</time> <span class="kx-calendar-event-title">Retrospective</span> <span class="kx-calendar-event-meta">Room 2</span></li>`;

export const DATA_COMPONENT_STORIES = {
  list: [
    {
      id: "people", title: "People",
      summary: "An avatar, a name, a line of detail and what the row is about at the end.",
      html: `<ul class="kx-list" role="list" aria-label="Project members" style="max-width:560px">${MEMBERS}</ul>`
    },
    {
      id: "detail", title: "Rows that open a detail",
      summary: "The whole row is the link. The open row is marked with aria-current and shares one frame with its detail.",
      html: `
<style>
  .ls-split { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); max-width: 760px; border: 1px solid var(--kx-color-border-default); border-radius: var(--kx-radius-md); overflow: hidden; }
  .ls-split .kx-list { border: 0; border-radius: 0; border-right: 1px solid var(--kx-color-border-default); }
  .ls-split .kx-list .kx-list-item { border-radius: 0; }
  .ls-detail { padding: 16px 20px; background: var(--kx-color-bg-muted); }
  .ls-detail h3 { margin: 0 0 4px; font: 600 16px/1.5 var(--kx-font-family-sans); }
  .ls-detail h3:focus { outline: none; }
  @media (max-width: 600px) { .ls-split { grid-template-columns: minmax(0, 1fr); } .ls-split .kx-list { border-right: 0; border-bottom: 1px solid var(--kx-color-border-default); } }
  @media (prefers-reduced-motion: no-preference) { .ls-detail > * { animation: ls-in var(--kx-duration-slow) var(--kx-easing-standard); } @keyframes ls-in { from { opacity: 0; transform: translateY(6px); } } }
</style>
<div class="ls-split">
  <ul class="kx-list" role="list" aria-label="Files" id="ls-files">
    ${[["brief", "doc", "Launch brief", "Document"], ["hero", "image", "Homepage hero", "Image"], ["teaser", "video", "Teaser film", "Video"]].map(([id, icon, name, kind], i) => `
    <li class="kx-list-item">
      <span class="kx-list-leading">${ICON[icon]}</span>
      <div class="kx-list-content"><p class="kx-list-title"><a class="kx-list-link" href="#ls-detail" data-file="${id}"${i ? "" : ` aria-current="true"`}>${name}</a></p><p class="kx-list-text">${kind}</p></div>
    </li>`).join("")}
  </ul>
  <section class="ls-detail" id="ls-detail" aria-labelledby="ls-title"></section>
</div>
<script type="module">
  const FILES = {
    brief:  ["Launch brief", [["Owner", "Lan Vu"], ["Size", "240 KB"], ["Updated", "12 Jan 2027"]]],
    hero:   ["Homepage hero", [["Owner", "Minh Tran"], ["Size", "3.1 MB"], ["Updated", "9 Jan 2027"]]],
    teaser: ["Teaser film", [["Owner", "Sam Ortiz"], ["Size", "84 MB"], ["Updated", "4 Jan 2027"]]]
  };
  const list = document.getElementById("ls-files"), detail = document.getElementById("ls-detail");
  function show(id) {
    const [name, facts] = FILES[id];
    detail.innerHTML = '<h3 id="ls-title" tabindex="-1">' + name + '</h3><dl class="kx-dl" data-density="compact">' +
      facts.map(([t, v]) => '<div class="kx-dl-item"><dt class="kx-dl-term">' + t + '</dt><dd class="kx-dl-value">' + v + '</dd></div>').join("") + '</dl>';
    for (const a of list.querySelectorAll("a")) a.dataset.file === id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
  }
  list.addEventListener("click", (e) => {
    const link = e.target.closest("a");
    if (!link) return;
    e.preventDefault();
    show(link.dataset.file);
    document.getElementById("ls-title").focus();
  });
  show("brief");
</script>`
    },
    {
      id: "filter", title: "Filter and sort",
      summary: "A search field and a sort choice over the same rows, with the count announced and an empty state that offers the way back.",
      html: `
<div style="max-width:560px; display:flex; flex-direction:column; gap:12px">
  <div style="display:flex; gap:12px; flex-wrap:wrap">
    <div class="kx-field" style="flex:2 1 200px"><label class="kx-field-label" for="lf-q">Find a file</label><input class="kx-input" id="lf-q" type="search" autocomplete="off" placeholder="Name or type" /></div>
    <div class="kx-field" style="flex:1 1 150px"><label class="kx-field-label" for="lf-sort">Sort by</label><select class="kx-select" id="lf-sort"><option value="name">Name</option><option value="size">Largest first</option></select></div>
  </div>
  <p id="lf-status" role="status" style="margin:0; font: 400 14px var(--kx-font-family-sans); color: var(--kx-color-fg-muted)">5 files</p>
  <ul class="kx-list" role="list" aria-label="Files" id="lf-list">
    ${[["image", "Brand logos", "Image", 2.4], ["image", "Homepage hero", "Image", 3.1], ["doc", "Launch brief", "Document", 0.2], ["doc", "Press release", "Document", 0.1], ["video", "Teaser film", "Video", 84]].map(([icon, name, kind, mb]) => `
    <li class="kx-list-item" data-size="${mb}">
      <span class="kx-list-leading">${ICON[icon]}</span>
      <div class="kx-list-content"><p class="kx-list-title">${name}</p><p class="kx-list-text">${kind}</p></div>
      <div class="kx-list-trailing">${mb} MB</div>
    </li>`).join("")}
  </ul>
  <div class="kx-empty-state" data-bordered id="lf-empty" hidden><h3 class="kx-empty-state-title">No files match</h3><p class="kx-empty-state-body">Try a shorter word, or show everything again.</p><div class="kx-empty-state-actions"><button class="kx-btn" data-intent="secondary" type="button" id="lf-clear">Clear search</button></div></div>
</div>
<script type="module">
  const $ = (id) => document.getElementById(id);
  const list = $("lf-list"), rows = [...list.children];
  function apply() {
    const q = $("lf-q").value.trim().toLowerCase();
    rows.sort((a, b) => $("lf-sort").value === "size" ? b.dataset.size - a.dataset.size : a.textContent.trim().localeCompare(b.textContent.trim()));
    list.append(...rows);
    for (const r of rows) r.hidden = !r.querySelector(".kx-list-content").textContent.toLowerCase().includes(q);
    const n = rows.filter((r) => !r.hidden).length;
    list.hidden = n === 0;
    $("lf-empty").hidden = n > 0;
    $("lf-status").textContent = n + (n === 1 ? " file" : " files");
  }
  $("lf-q").addEventListener("input", apply);
  $("lf-sort").addEventListener("change", apply);
  $("lf-clear").addEventListener("click", () => { $("lf-q").value = ""; apply(); $("lf-q").focus(); });
</script>`
    },
    {
      id: "mobile", title: "On a phone, long names", mobile: true,
      summary: "Long names wrap; the end of the row keeps its place.",
      html: `<ul class="kx-list" role="list" aria-label="Reviewers">${member("NH", "Nguyễn Hoàng Thị Phương Anh", "Partnerships and regional marketing, Ho Chi Minh City", "Can edit")}${member("SO", "Sam Ortiz", "Content", `<span class="kx-badge">Owner</span>`)}</ul>`
    }
  ],

  "description-list": [
    {
      id: "rows", title: "Details of a record",
      summary: "Term beside value. Narrow the frame and each term moves above its value.",
      html: `<dl class="kx-dl" style="max-width:560px">${fact("Owner", "Lan Vu")}${fact("Status", `<span class="kx-badge" data-tone="success">Live</span>`)}
  <div class="kx-dl-item"><dt class="kx-dl-term">Domains</dt><dd class="kx-dl-value">docs.example.com</dd><dd class="kx-dl-value">help.example.com</dd></div>${fact("Contact", `<a href="mailto:launch@example.com">launch@example.com</a>`)}
  <div class="kx-dl-item"><dt class="kx-dl-term">Budget code</dt><dd class="kx-dl-value kx-dl-empty">Not set</dd></div>
</dl>`
    },
    {
      id: "grid", title: "In columns",
      summary: "Short facts in as many columns as fit.",
      html: `<dl class="kx-dl" data-layout="grid">${fact("Client", "Northwind")}${fact("Start", "5 Jan 2027")}${fact("Launch", "28 Jan 2027")}${fact("Team", "4 people")}${fact("Budget", "$48,000")}${fact("Invoiced", "$21,500")}</dl>`
    },
    {
      id: "totals", title: "Amounts with a total", mobile: true,
      summary: "Amounts line up on the right and stay beside their label on a phone.",
      html: `
<section class="kx-card" style="max-width:360px">
  <h3 class="kx-card-title">Order summary</h3>
  <dl class="kx-dl" data-align="end" data-density="compact">${fact("Studio plan, 4 seats", "$96.00")}${fact("Extra storage", "$12.00")}${fact("Tax (10%)", "$10.80")}
  <div class="kx-dl-item" data-total><dt class="kx-dl-term">Total</dt><dd class="kx-dl-value">$118.80</dd></div>
  </dl>
</section>`
    }
  ],

  timeline: [
    {
      id: "activity", title: "Activity feed",
      summary: "Newest first, split by day. Show earlier activity adds the next day and moves focus to it.",
      html: `
<div style="max-width:560px" id="tl-feed">
  <h3 class="kx-timeline-group" id="tl-d1">Tuesday 12 January</h3>
  <ol class="kx-timeline" role="list" aria-labelledby="tl-d1">${entry("<strong>Lan Vu</strong> approved the homepage copy", "2027-01-12T14:20", "14:20", { icon: ICON.check, tone: "success" })}${entry("<strong>Minh Tran</strong> left a note", "2027-01-12T11:05", "11:05", { icon: ICON.note, body: "The pricing table still needs the yearly plan." })}${entry("<strong>Preview build</strong> failed on the pricing page", "2027-01-12T09:40", "09:40", { icon: ICON.alert, tone: "danger" })}
  </ol>
  <template id="tl-more">
    <h3 class="kx-timeline-group" id="tl-d2" tabindex="-1" style="outline:none">Monday 11 January</h3>
    <ol class="kx-timeline" role="list" aria-labelledby="tl-d2">${entry("<strong>Sam Ortiz</strong> uploaded the teaser film", "2027-01-11T16:30", "16:30", { icon: ICON.upload, attrs: " data-new" })}${entry("<strong>Lan Vu</strong> created the project", "2027-01-11T09:00", "09:00", { attrs: " data-new" })}
    </ol>
  </template>
  <p style="margin:24px 0 0"><button class="kx-btn" data-intent="secondary" data-size="sm" type="button" id="tl-earlier">Show earlier activity</button></p>
</div>
<script type="module">
  const btn = document.getElementById("tl-earlier");
  btn.addEventListener("click", () => {
    btn.parentElement.before(document.getElementById("tl-more").content.cloneNode(true));
    btn.parentElement.remove();
    document.getElementById("tl-d2").focus();
  });
</script>`
    },
    {
      id: "stages", title: "Stages of a delivery",
      summary: "Done, current and upcoming. The words carry the state; the marker repeats it.",
      html: `
<ol class="kx-timeline" role="list" aria-label="Order 1042" style="max-width:480px">
  ${[["done", "Order placed", "2027-01-11", "Done 11 Jan"], ["done", "Packed", "2027-01-12", "Done 12 Jan"], ["current", "On its way", "2027-01-13", "Now. Left the depot 13 Jan, 08:10"], ["upcoming", "Delivered", "2027-01-15", "Expected 15 Jan"]].map(([state, name, date, when]) => `
  <li class="kx-timeline-item" data-state="${state}"${state === "current" ? ` aria-current="step"` : ""}>
    <span class="kx-timeline-marker" aria-hidden="true"></span>
    <div class="kx-timeline-content"><p class="kx-timeline-title">${state === "current" ? `<strong>${name}</strong>` : name}</p><time class="kx-timeline-time" datetime="${date}">${when}</time></div>
  </li>`).join("")}
</ol>`
    },
    {
      id: "mobile", title: "On a phone, long entries", mobile: true,
      summary: "Text wraps beside the line and long addresses break.",
      html: `<ol class="kx-timeline" role="list" aria-label="Audit trail">${entry("<strong>Nguyễn Hoàng Thị Phương Anh</strong> changed the redirect address", "2027-01-12T14:20", "12 Jan, 14:20", { body: "https://www.example.com/campaigns/2027/launch/regional/ho-chi-minh-city/thank-you" })}${entry("<strong>Sam Ortiz</strong> turned on two-step sign-in for the workspace", "2027-01-11T10:00", "11 Jan, 10:00", { icon: ICON.check, tone: "success" })}</ol>`
    }
  ],

  "event-calendar": [
    {
      id: "month", title: "Month and day",
      summary: "Choose a day to read its events. Names show in the grid when there is room, dots when there isn't.",
      html: `<div class="kx-calendar" data-kx-calendar data-label="Launch calendar" data-value="2027-01-12" data-today="2027-01-14"><ul class="kx-calendar-source" aria-label="Launch events">${EVENTS}
  </ul></div>`
    },
    {
      id: "filter", title: "Filter by team",
      summary: "Filter Chips decide which events the calendar gets. The chosen day stays.",
      html: `
<div class="demo-col">
  <div class="kx-chip-group" role="group" aria-label="Teams" data-kx-filter-chips id="cal-teams">
    <button type="button" class="kx-chip" aria-pressed="false" data-value="design"><span class="kx-chip-label">Design</span></button>
    <button type="button" class="kx-chip" aria-pressed="false" data-value="engineering"><span class="kx-chip-label">Engineering</span></button>
    <button type="button" class="kx-chip" aria-pressed="false" data-value="marketing"><span class="kx-chip-label">Marketing</span></button>
    <button type="button" class="kx-chip-clear" data-chip-clear>Clear</button>
  </div>
  <p id="cal-status" role="status" style="margin:0; font: 400 14px var(--kx-font-family-sans); color: var(--kx-color-fg-muted)">Showing all teams, 6 events</p>
  <div class="kx-calendar" data-kx-calendar data-label="Team calendar" data-value="2027-01-13" data-today="2027-01-14" id="cal-team"></div>
</div>
<script type="module">
  import { setCalendarEvents } from "/components/event-calendar/event-calendar.js";
  const EVENTS = [
    { team: "design", tone: "info", date: "2027-01-07", time: "10:00", title: "Icon review", meta: "Design" },
    { team: "design", tone: "info", date: "2027-01-13", time: "09:30", title: "Homepage critique", meta: "Design" },
    { team: "engineering", tone: "success", date: "2027-01-13", time: "13:00", title: "Release 2.4", meta: "Engineering" },
    { team: "engineering", tone: "success", date: "2027-01-18", end: "2027-01-20", title: "Load tests", meta: "Engineering" },
    { team: "marketing", tone: "warning", date: "2027-01-13", title: "Press list due", meta: "Marketing" },
    { team: "marketing", tone: "warning", date: "2027-01-26", time: "11:00", title: "Newsletter", meta: "Marketing" }
  ];
  const cal = document.getElementById("cal-team");
  const apply = (teams) => {
    const shown = teams.length ? EVENTS.filter((e) => teams.includes(e.team)) : EVENTS;
    setCalendarEvents(cal, shown);
    document.getElementById("cal-status").textContent = "Showing " + (teams.length ? teams.join(" and ") : "all teams") + ", " + shown.length + " events";
  };
  document.getElementById("cal-teams").addEventListener("kx-chip-change", (e) => apply(e.detail.values));
  apply([]);
</script>`
    },
    {
      id: "mobile", title: "On a phone", mobile: true,
      summary: "Dots in the grid, the chosen day below it, finger-sized controls.",
      html: `<div class="kx-calendar" data-kx-calendar data-label="Launch calendar" data-value="2027-01-18" data-today="2027-01-14"><ul class="kx-calendar-source" aria-label="Launch events">${EVENTS}
  </ul></div>`
    }
  ]
};

export const DATA_PATTERN_STORIES = {
  "project-record": {
    id: "project-record",
    title: "Project record",
    summary: "One record in Tabs: its details, an activity Timeline you can add notes to, a schedule on Event Calendar, the team as a List, and common questions in an Accordion.",
    uses: ["breadcrumb", "badge", "tabs", "description-list", "timeline", "event-calendar", "list", "accordion", "avatar", "field", "input", "button"],
    examplePath: "/examples/project-record.json"
  }
};
