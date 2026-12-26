/**
 * Minimal markdown → HTML converter for Kinetic docs.
 * Handles: # h1..h4, paragraphs, blank-line breaks, bullet/number lists, blockquotes,
 * fenced ``` code blocks with language hint, inline `code`, **bold**, *italic*, and [link](url).
 * Doesn't try to match CommonMark — these docs are authored for this parser.
 * Outputs a TOC array ({ level, id, text }) for the contents rail.
 */

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function inline(text) {
  // Code first so we can mask its contents from the other patterns.
  const masks = [];
  text = text.replace(/`([^`]+)`/g, (_, code) => {
    masks.push(`<code>${esc(code)}</code>`);
    return `\u0000${masks.length - 1}\u0000`;
  });
  text = esc(text);
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) =>
    `<a href="${esc(href)}">${label}</a>`
  );
  text = text.replace(/\u0000(\d+)\u0000/g, (_, i) => masks[Number(i)]);
  return text;
}

export function renderMarkdown(md) {
  const out = [];
  const toc = [];
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  let i = 0;

  const flushList = (type, items) => {
    if (!items.length) return;
    out.push(`<${type}>${items.map(it => `<li>${inline(it)}</li>`).join("")}</${type}>`);
  };

  while (i < lines.length) {
    let line = lines[i];

    // Fenced code
    if (/^```/.test(line)) {
      const lang = line.replace(/^```/, "").trim();
      const body = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) {
        body.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      const code = esc(body.join("\n"));
      const langAttr = lang ? ` data-lang="${esc(lang)}"` : "";
      out.push(`<div class="doc-code"${langAttr}><button type="button" class="doc-code-copy" data-copy>Copy</button><pre><code>${code}</code></pre></div>`);
      continue;
    }

    // Heading
    const h = /^(#{1,4})\s+(.+)$/.exec(line);
    if (h) {
      const level = h[1].length;
      const text = h[2].trim();
      const id = slug(text);
      if (level === 2 || level === 3) toc.push({ level, id, text });
      out.push(`<h${level} id="${id}">${inline(text)}</h${level}>`);
      i++; continue;
    }

    // Blockquote
    if (/^>\s?/.test(line)) {
      const block = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { block.push(lines[i].replace(/^>\s?/, "")); i++; }
      out.push(`<blockquote>${inline(block.join(" "))}</blockquote>`);
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      flushList("ul", items);
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      flushList("ol", items);
      continue;
    }

    // Blank line → paragraph separator
    if (line.trim() === "") { i++; continue; }

    // Paragraph — collect until blank/structural line
    const para = [line];
    i++;
    while (i < lines.length && lines[i].trim() !== "" &&
           !/^#{1,4}\s+/.test(lines[i]) &&
           !/^```/.test(lines[i]) &&
           !/^\s*[-*]\s+/.test(lines[i]) &&
           !/^\s*\d+\.\s+/.test(lines[i]) &&
           !/^>\s?/.test(lines[i])) {
      para.push(lines[i]);
      i++;
    }
    out.push(`<p>${inline(para.join(" "))}</p>`);
  }

  return { html: out.join("\n"), toc };
}
