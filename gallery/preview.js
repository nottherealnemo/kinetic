import { initLinkCards } from "/components/link-card/link-card.js";
import { initImageViewers } from "/components/image-viewer/image-viewer.js";
import { initEmojiPickers } from "/components/emoji-picker/emoji-picker.js";
import { initChatPanels } from "/components/chat-panel/chat-panel.js";
import { initPromptComposers } from "/components/prompt-composer/prompt-composer.js";
/**
 * Preview frame runtime.
 * Reads ?component= or ?pattern= and ?story= and ?theme= from the URL,
 * renders the matching HTML into #stage, then reports #stage's intrinsic
 * height to the parent whenever it changes. The parent sizes the iframe to
 * that exact value, which never feeds back into the stage's own layout.
 */
import { COMPONENT_STORIES, PATTERN_STORIES } from "/gallery/stories.js";
import { initDialogs }    from "/components/dialog/dialog.js";
import { initAlertDialogs } from "/components/alert-dialog/alert-dialog.js";
import { initTabs }       from "/components/tabs/tabs.js";
import { initComboboxes } from "/components/combobox/combobox.js";
import { initNumberInputs } from "/components/number-input/number-input.js";
import { initCodeInputs } from "/components/code-input/code-input.js";
import { initMultiSelects } from "/components/multi-select/multi-select.js";
import { initErrorSummaries } from "/components/error-summary/error-summary.js";
import { initMenus }      from "/components/dropdown-menu/dropdown-menu.js";
import { initContextMenus } from "/components/context-menu/context-menu.js";
import { initMenubars } from "/components/menubar/menubar.js";
import { initHoverCards } from "/components/hover-card/hover-card.js";
import { initNavigationMenus } from "/components/navigation-menu/navigation-menu.js";
import { initTooltips }   from "/components/tooltip/tooltip.js";
import { initToasts }     from "/components/toast/toast.js";
import { initSheets }     from "/components/sheet/sheet.js";
import { initSidebars }   from "/components/sidebar/sidebar.js";
import { initDatePickers }      from "/components/date-picker/date-picker.js";
import { initCommandPalettes } from "/components/command-palette/command-palette.js";
import { initFileUploads }     from "/components/file-upload/file-upload.js";
import { initSteppers }        from "/components/stepper/stepper.js";
import { initAccordions }      from "/components/accordion/accordion.js";
import { initPopovers }        from "/components/popover/popover.js";
import { initSliders }         from "/components/slider/slider.js";
import { initFilterChips }     from "/components/filter-chip/filter-chip.js";
import { initTagInputs }       from "/components/tag-input/tag-input.js";
import { initTrees }           from "/components/tree-view/tree-view.js";
import { initInputGroups }     from "/components/input-group/input-group.js";
import { initTables }          from "/components/table/table.js";
import { initCalendars }       from "/components/event-calendar/event-calendar.js";
import { initFields }          from "/components/field/field.js";

const params = new URLSearchParams(location.search);

const stage = document.getElementById("stage");

let lastReported = -1;
let drawn = false;

function reportSize() {
  // The first report tells the gallery this preview can be shown, so never send
  // the height of the "Loading…" text or of a page whose script has yet to run.
  if (!drawn) return;
  // Intrinsic content height — includes stage padding exactly once,
  // excludes the iframe viewport so there is no feedback loop.
  const h = Math.ceil(stage.getBoundingClientRect().height);
  if (h === lastReported) return;
  lastReported = h;
  try {
    parent.postMessage({ type: "kinetic:preview-size", height: h, key: window.name || "" }, "*");
  } catch { /* ignore */ }
}

function render(html, { minHeight } = {}) {
  const notice = '<p data-demo-notice style="margin:0 0 var(--kx-space-4);font:var(--kx-font-size-caption)/1.5 var(--kx-font-family-sans);color:var(--kx-color-fg-muted)">Interactive demo. All records, metrics and service states are fictional sample data.</p>';
  const dataExamples = new Set(['line-chart','bar-chart','donut-chart','stat-card','news-card','product-card','table','editable-table','list','description-list','timeline','event-calendar','source-card','transcript']);
  const needsNotice = dataExamples.has(params.get('component')) && !html.includes('data-demo-notice');
  stage.innerHTML = (needsNotice ? notice : '') + html;
  stage.style.minHeight = minHeight ? `${minHeight}px` : "";
  // Re-run inline scripts in the story HTML (innerHTML drops <script> execution).
  for (const oldScript of stage.querySelectorAll("script")) {
    const s = document.createElement("script");
    for (const a of oldScript.attributes) s.setAttribute(a.name, a.value);
    s.textContent = oldScript.textContent;
    s.async = false; // run in order, so the marker below really is last
    oldScript.replaceWith(s);
  }
  initPromptComposers(stage);
  initChatPanels(stage);
  initEmojiPickers(stage);
  initImageViewers(stage);
  initLinkCards(stage);
  initDialogs(stage);
  initAlertDialogs(stage);
  initTabs(stage);
  initComboboxes(stage);
  initNumberInputs(stage);
  initCodeInputs(stage);
  initMultiSelects(stage);
  initErrorSummaries(stage);
  initMenus(stage);
  initContextMenus(stage);
  initMenubars(stage);
  initHoverCards(stage);
  initNavigationMenus(stage);
  initTooltips(stage);
  initToasts(stage);
  initSheets(stage);
  initSidebars(stage);
  initDatePickers(stage);
  initCommandPalettes(stage);
  initFileUploads(stage);
  initSteppers(stage);
  initAccordions(stage);
  initPopovers(stage);
  initSliders(stage);
  initFilterChips(stage);
  initTagInputs(stage);
  initTrees(stage);
  // Last: Field reads what the other components put in the field (addons, errors).
  initInputGroups(stage);
  initFields(stage);
  initTables(stage);
  initCalendars(stage);
  // Module scripts run a moment later, and some pages draw their rows in one.
  // An inline module has no load event, so queue an empty file behind them.
  const marker = document.createElement("script");
  marker.type = "module";
  marker.async = false;
  marker.src = "data:text/javascript,";
  marker.onload = marker.onerror = () => { marker.remove(); drawn = true; requestAnimationFrame(reportSize); };
  document.head.append(marker);
  // Readiness flag for tests and tooling: the story is in the DOM and wired.
  document.documentElement.dataset.preview = "ready";
}

// Observe the stage itself, not the viewport-sized body.
new ResizeObserver(reportSize).observe(stage);

// A one-shot report after document load catches late font / CSS changes.
window.addEventListener("load", () => requestAnimationFrame(reportSize), { once: true });

async function boot() {
  const componentId = params.get("component");
  const patternId   = params.get("pattern");
  const storyId     = params.get("story");

  if (componentId) {
    const stories = COMPONENT_STORIES[componentId];
    if (!stories) { fail(`Unknown component: ${componentId}`); return; }
    const story = stories.find((s) => s.id === storyId) ?? stories[0];
    // Give previews that contain a <dialog> room to show the opened modal
    // without the iframe clipping it. Static value, not viewport-coupled.
    const hasDialog = /<dialog\b/i.test(story.html);
    render(story.html, { minHeight: hasDialog ? 360 : 0 });
    return;
  }

  if (patternId) {
    const pat = PATTERN_STORIES[patternId];
    if (!pat) { fail(`Unknown pattern: ${patternId}`); return; }
    try {
      const res = await fetch(pat.examplePath);
      if (!res.ok) throw new Error(`${pat.examplePath} → ${res.status}`);
      const ex = await res.json();
      render(ex.snippet);
    } catch (e) {
      fail(`Pattern failed to load: ${e.message}`);
    }
    return;
  }

  fail("No component or pattern specified.");
}

function fail(message) {
  stage.textContent = message;
  document.documentElement.dataset.preview = "error";
  drawn = true;
  reportSize();
}

boot();
