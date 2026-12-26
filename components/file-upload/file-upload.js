/**
 * Kinetic — File Upload behavior.
 * A native <input type="file"> inside a drop zone, client-side checks for
 * type / size / count, and a file list with per-file progress. It does not
 * send anything: listen for "kx-files-added", upload each file yourself and
 * report back with setFileProgress() / setFileStatus().
 * Idempotent: safe to re-run after rendering stories.
 *
 * Markup contract:
 *   .kx-file-upload[data-kx-file-upload][data-max-size=<bytes>]?[data-max-files=<n>]?
 *     > label.kx-file-upload-dropzone > input.kx-file-upload-input[type=file][accept]?[multiple]?
 *     > p.kx-file-upload-error[role=alert][hidden]
 *     > ul.kx-file-upload-list
 *     > p.kx-file-upload-status[aria-live=polite]   (visually hidden announcements)
 *
 * Events (bubble from the root):
 *   kx-files-added    detail.entries = [{ file, item }]
 *   kx-file-removed   detail.file
 *   kx-file-retry     detail = { file, item }
 */
const files = new WeakMap(); // <li> -> File

export function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

function accepts(file, accept) {
  if (!accept) return true;
  const name = file.name.toLowerCase();
  const type = (file.type || "").toLowerCase();
  return accept.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).some((rule) =>
    rule.startsWith(".") ? name.endsWith(rule)
      : rule.endsWith("/*") ? type.startsWith(rule.slice(0, -1))
      : type === rule);
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Update one file's progress bar (0–100) and mark it uploading. */
export function setFileProgress(item, percent) {
  const pct = Math.max(0, Math.min(100, Math.round(percent)));
  item.dataset.status = "uploading";
  const track = item.querySelector(".kx-progress-track");
  if (track) {
    track.setAttribute("aria-valuenow", String(pct));
    track.style.setProperty("--kx-progress-value", String(pct));
  }
  const meta = item.querySelector(".kx-file-upload-meta");
  if (meta) meta.textContent = `Uploading… ${pct}%`;
}

/** Finish a file: status "done" or "error" (with a message shown in place of progress). */
export function setFileStatus(item, status, message = "") {
  item.dataset.status = status;
  const meta = item.querySelector(".kx-file-upload-meta");
  const name = files.get(item)?.name ?? "File";
  if (status === "done") {
    setTrack(item, 100);
    if (meta) meta.textContent = message || "Uploaded";
  } else if (status === "error") {
    if (meta) meta.textContent = message || "Upload failed";
    if (!item.querySelector("[data-retry]")) {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "kx-btn";
      retry.dataset.intent = "secondary";
      retry.dataset.size = "sm";
      retry.dataset.retry = "";
      retry.setAttribute("aria-label", `Retry ${name}`);
      retry.textContent = "Retry";
      item.querySelector(".kx-file-upload-actions")?.prepend(retry);
    }
  }
  const root = item.closest(".kx-file-upload");
  announce(root, status === "done" ? `${name} uploaded.` : status === "error" ? `${name}: ${message || "upload failed"}.` : "");
}

function setTrack(item, pct) {
  const track = item.querySelector(".kx-progress-track");
  track?.setAttribute("aria-valuenow", String(pct));
  track?.style.setProperty("--kx-progress-value", String(pct));
}

function announce(root, msg) {
  const status = root?.querySelector(".kx-file-upload-status");
  if (status && msg) { status.textContent = ""; requestAnimationFrame(() => { status.textContent = msg; }); }
}

/** Files currently in the list (removed ones excluded). */
export function getFiles(root) {
  return Array.from(root.querySelectorAll(".kx-file-upload-item")).map((li) => files.get(li)).filter(Boolean);
}

export function initFileUploads(root = document) {
  for (const box of root.querySelectorAll(".kx-file-upload[data-kx-file-upload]")) {
    if (box.dataset.kxWired === "true") continue;
    box.dataset.kxWired = "true";

    const input = box.querySelector(".kx-file-upload-input");
    const zone  = box.querySelector(".kx-file-upload-dropzone");
    const list  = box.querySelector(".kx-file-upload-list");
    const error = box.querySelector(".kx-file-upload-error");
    if (!input || !zone || !list) continue;

    const maxSize  = Number(box.dataset.maxSize) || Infinity;
    const maxFiles = Number(box.dataset.maxFiles) || (input.multiple ? Infinity : 1);
    const accept   = input.getAttribute("accept") ?? "";
    let seq = 0;

    function showErrors(msgs) {
      if (!error) return;
      error.textContent = msgs.join(" ");
      error.hidden = msgs.length === 0;
      if (msgs.length) box.dataset.state = "error"; else delete box.dataset.state;
    }

    function addFiles(incoming) {
      const msgs = [];
      const entries = [];
      // A single-file upload replaces its file instead of refusing the new one.
      let room = maxFiles === 1 ? 1 : maxFiles - list.children.length;
      for (const file of incoming) {
        if (!accepts(file, accept)) { msgs.push(`${file.name} isn't an accepted file type.`); continue; }
        if (file.size > maxSize) { msgs.push(`${file.name} is larger than ${formatBytes(maxSize)}.`); continue; }
        if (room <= 0) { msgs.push(`${file.name} wasn't added: ${maxFiles === 1 ? "only one file is allowed" : `up to ${maxFiles} files`}.`); continue; }
        if (maxFiles === 1) list.replaceChildren();
        room--;
        const id = `${input.id || "fu"}-file-${++seq}`;
        const li = document.createElement("li");
        li.className = "kx-file-upload-item";
        li.dataset.status = "queued";
        li.innerHTML = `
          <div class="kx-file-upload-row">
            <span class="kx-file-upload-name" id="${id}">${esc(file.name)}</span>
            <span class="kx-file-upload-size">${formatBytes(file.size)}</span>
            <span class="kx-file-upload-actions">
              <button type="button" class="kx-btn" data-intent="ghost" data-size="sm" data-remove aria-label="Remove ${esc(file.name)}">Remove</button>
            </span>
          </div>
          <div class="kx-progress" data-size="sm">
            <div class="kx-progress-track" role="progressbar" aria-labelledby="${id}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" style="--kx-progress-value: 0"><div class="kx-progress-bar"></div></div>
          </div>
          <span class="kx-file-upload-meta">Waiting to upload</span>`;
        files.set(li, file);
        list.appendChild(li);
        entries.push({ file, item: li });
      }
      showErrors(msgs);
      if (entries.length) {
        announce(box, `${entries.length} ${entries.length === 1 ? "file" : "files"} added.`);
        box.dispatchEvent(new CustomEvent("kx-files-added", { bubbles: true, detail: { entries } }));
      }
      // Let the same file be picked again after removal.
      input.value = "";
    }

    input.addEventListener("change", () => addFiles(Array.from(input.files ?? [])));

    zone.addEventListener("dragover", (e) => {
      if (input.disabled) return;
      e.preventDefault();
      box.dataset.dragging = "true";
    });
    zone.addEventListener("dragleave", (e) => { if (!zone.contains(e.relatedTarget)) delete box.dataset.dragging; });
    zone.addEventListener("drop", (e) => {
      e.preventDefault();
      delete box.dataset.dragging;
      if (input.disabled) return;
      addFiles(Array.from(e.dataTransfer?.files ?? []));
    });

    list.addEventListener("click", (e) => {
      const li = e.target.closest(".kx-file-upload-item");
      if (!li) return;
      if (e.target.closest("[data-remove]")) {
        const file = files.get(li);
        const next = li.nextElementSibling ?? li.previousElementSibling;
        li.remove();
        (next?.querySelector("[data-remove]") ?? input).focus();
        announce(box, `${file?.name ?? "File"} removed.`);
        if (!list.children.length) showErrors([]);
        box.dispatchEvent(new CustomEvent("kx-file-removed", { bubbles: true, detail: { file } }));
      } else if (e.target.closest("[data-retry]")) {
        e.target.closest("[data-retry]").remove();
        li.dataset.status = "queued";
        setTrack(li, 0);
        const meta = li.querySelector(".kx-file-upload-meta");
        if (meta) meta.textContent = "Waiting to upload";
        li.querySelector("[data-remove]")?.focus();
        box.dispatchEvent(new CustomEvent("kx-file-retry", { bubbles: true, detail: { file: files.get(li), item: li } }));
      }
    });
  }
}

if (typeof window !== "undefined" && window.document) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initFileUploads());
  } else {
    initFileUploads();
  }
}
