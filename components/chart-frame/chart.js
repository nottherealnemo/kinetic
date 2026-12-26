/* Chart UI from a semantic HTML table. No charting dependency. */
const NS = "http://www.w3.org/2000/svg";
const colors = ["var(--chart-main)", "var(--chart-secondary)", "var(--chart-channel-3)", "var(--chart-channel-4)"];
const svgEl = (name, attrs, content) => {
  const node = document.createElementNS(NS, name);
  for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, String(val));
  if (content != null) node.textContent = content;
  return node;
};
const el = (name, text, className) => {
  const node = document.createElement(name);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
};
function getData(table, kind) {
  const labels = [...(table.tHead?.rows[0]?.cells ?? [])].slice(1).map(cell => cell.textContent.trim());
  const rows = [...table.tBodies].flatMap(body => [...body.rows]).map(row => ({
    label: row.cells[0]?.dataset.label || row.cells[0]?.textContent.trim(),
    values: [...row.cells].slice(1).map(c => {
      const number = c.dataset.value;
      return number?.trim() ? Number(number) : NaN;
    })
  }));
  if (labels.length < 1 || labels.length > (kind === "donut" ? 1 : 2) || labels.some(s => !s) ||
      !rows.length || rows.length > (kind === "donut" ? 4 : 8) ||
      (kind === "line" && rows.length < 2) ||
      rows.some(r => !r.label || r.values.length !== labels.length || r.values.some(n => !Number.isFinite(n) || n < 0))) return null;
  return { labels, rows };
}
function legend(labels, comparison) {
  const list = el("ul", null, "kx-chart-legend");
  labels.forEach((label, i) => {
    const li = el("li"), mark = el("span", null, "kx-chart-key");
    mark.setAttribute("aria-hidden", "true");
    mark.dataset.key = i === 1 ? comparison : "primary";
    li.append(mark, document.createTextNode(label));
    list.append(li);
  });
  return list;
}
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const share = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 });
const shorter = (s, max) => [...s].length <= max ? s : [...s].slice(0, max - 1).join("") + "…";
function format(n, prefix, suffix) {
  return `${prefix}${suffix ? whole.format(n) : compact.format(n)}${suffix}`;
}
function upperBound(high, min = 0) {
  const step = (high - min) / 4;
  if (step <= 0) return high || 4;
  const power = 10 ** Math.floor(Math.log10(step));
  const rounded = min + Math.ceil(step / power) * power * 4;
  return Number.isFinite(rounded) && rounded >= high ? rounded : high;
}
let nextPlot = 0;
function renderLine(svg, { rows, labels }, width, config) {
  const data = rows.flatMap(row => row.values);
  const minRequest = Number(config.axisMin);
  const floor = Number.isFinite(minRequest) && minRequest >= 0 && minRequest < Math.min(...data) ? minRequest : 0;
  const high = upperBound(Math.max(...data), floor);
  const formatAxis = n => format(n, config.axisPrefix ?? "", config.axisSuffix ?? "");
  const left = Math.max(32, formatAxis(high).length * 6.8 + 8), right = width - 12;
  const top = 12, baseline = 151, bottom = 180;
  const x = i => left + (i / (rows.length - 1)) * (right - left);
  const y = value => baseline - ((value - floor) / (high - floor)) * (baseline - top);
  svg.setAttribute("viewBox", `0 0 ${width} ${bottom}`);
  for (let i = 0; i <= 4; i++) {
    const v = floor + (high - floor) * (i / 4);
    svg.append(svgEl("line", { x1: left, x2: right, y1: y(v), y2: y(v), class: "kx-chart-grid" }));
    svg.append(svgEl("text", { x: left - 8, y: y(v) + 4, "text-anchor": "end" }, formatAxis(v)));
  }
  const tickIndexes = new Set([0, Math.floor((rows.length - 1) / 2), rows.length - 1]);
  for (const j of tickIndexes) {
    svg.append(svgEl("text", { x: x(j), y: baseline + 20, "text-anchor": j === 0 ? "start" : j === rows.length - 1 ? "end" : "middle" }, shorter(rows[j].label, width < 350 ? 10 : 15)));
  }
  const mainPoints = rows.map((row, j) => `${x(j)},${y(row.values[0])}`);
  const id = `kx-chart-fill-${++nextPlot}`;
  const defs = svgEl("defs", {});
  const gradient = svgEl("linearGradient", { id, x1: "0%", y1: "0%", x2: "0%", y2: "100%" });
  gradient.append(svgEl("stop", { offset: "0%", "stop-color": colors[0], "stop-opacity": ".19" }),
    svgEl("stop", { offset: "100%", "stop-color": colors[0], "stop-opacity": ".015" }));
  defs.append(gradient);
  svg.append(defs, svgEl("polygon", { points: `${x(0)},${baseline} ${mainPoints.join(" ")} ${x(rows.length - 1)},${baseline}`, fill: `url(#${id})` }));
  if (labels.length > 1) svg.append(svgEl("polyline", { points: rows.map((row, j) => `${x(j)},${y(row.values[1])}`).join(" "),
    fill: "none", stroke: colors[1], "stroke-width": 1.6, "stroke-dasharray": "4 5", "stroke-linecap": "round", "stroke-linejoin": "round" }));
  svg.append(svgEl("polyline", { points: mainPoints.join(" "), fill: "none", stroke: colors[0], "stroke-width": 2.75, "stroke-linecap": "round", "stroke-linejoin": "round" }));
  const last = rows.length - 1;
  for (const [j, row] of rows.entries()) svg.append(svgEl("circle", { cx: x(j), cy: y(row.values[0]), r: j === last ? 4 : 2.5, fill: colors[0], stroke: "var(--kx-color-bg-default)", "stroke-width": 1.2 }));
}
function renderBar(svg, { rows }, width, config) {
  const high = upperBound(Math.max(...rows.flatMap(row => row.values)));
  const h = 12 + rows.length * 48, x = n => 3 + n / high * (width - 6);
  const valueText = n => format(n, config.axisPrefix ?? "", config.axisSuffix ?? "");
  svg.setAttribute("viewBox", `0 0 ${width} ${h}`);
  for (const [i, row] of rows.entries()) {
    const y = 12 + i * 48;
    svg.append(svgEl("text", { x: 3, y, class: "kx-chart-value kx-chart-row-label" }, shorter(row.label, width < 340 ? 18 : 28)));
    const values = svgEl("text", { x: width - 3, y, "text-anchor": "end" });
    values.append(svgEl("tspan", { class: "kx-chart-value" }, valueText(row.values[0])));
    if (row.values.length === 2) values.append(svgEl("tspan", {}, ` / ${valueText(row.values[1])} target`));
    svg.append(values);
    svg.append(svgEl("rect", { x: 3, y: y + 10, width: width - 6, height: 8, rx: 4, fill: "var(--chart-track)" }));
    if (row.values[0] > 0) svg.append(svgEl("rect", { x: 3, y: y + 10, width: x(row.values[0]) - 3, height: 8, rx: 4, fill: colors[0] }));
    if (row.values.length === 2) svg.append(svgEl("rect", { "data-chart-target": "", x: x(row.values[1]) - 1, y: y + 6, width: 2, height: 16, rx: 1, fill: "var(--kx-color-fg-default)" }));
  }
}
function renderDonut(svg, { rows }, total, width, config) {
  svg.setAttribute("viewBox", "0 0 200 200");
  svg.setAttribute("class", "kx-chart-ring");
  svg.append(svgEl("circle", { cx: 100, cy: 100, r: 77, fill: "none", stroke: "var(--chart-track)", "stroke-width": 20 }));
  let offset = 0;
  const positive = rows.filter(r => r.values[0] > 0).length;
  const list = el("dl", null, "kx-chart-sources");
  rows.forEach((row, i) => {
    const part = row.values[0] / total;
    const pct = part * 100;
    if (pct > 0) {
      const gap = positive > 1 ? Math.min(1.45, pct * .3) : 0;
      svg.append(svgEl("circle", { cx: 100, cy: 100, r: 77, fill: "none", stroke: colors[i],
        "stroke-width": 20, pathLength: 100, "stroke-dasharray": `${pct - gap} ${100 - pct + gap}`,
        "stroke-dashoffset": -offset, transform: "rotate(-90 100 100)" }));
    }
    offset += pct;
    const entry = el("div"), dt = el("dt"), mark = el("span", null, "kx-chart-source-mark");
    mark.setAttribute("aria-hidden", "true");
    mark.style.setProperty("--series-swatch", colors[i]);
    dt.append(mark, el("span", row.label));
    entry.append(dt, el("dd", share.format(part)));
    list.append(entry);
  });
  const t = whole.format(total);
  svg.append(svgEl("text", { x: 100, y: 100, "text-anchor": "middle", class: "kx-chart-value kx-chart-total" }, t.length <= 9 ? t : compact.format(total)),
    svgEl("text", { x: 100, y: 121, "text-anchor": "middle", class: "kx-chart-total-label" }, shorter(config.totalLabel || "Total", 15)));
  const wrap = el("div", null, "kx-chart-breakdown");
  if (width >= 358) wrap.setAttribute("data-side", "");
  wrap.append(svg, list);
  return wrap;
}
export class KineticChart extends HTMLElement {
  connectedCallback() {
    requestAnimationFrame(() => {
      if (!this.isConnected) return;
      this.render();
      const plot = this.querySelector("[data-chart-plot]");
      if (!plot) return;
      this.resize?.disconnect();
      this.resize = new ResizeObserver(([entry]) => {
        if (Math.abs(entry.contentRect.width - this.lastWidth) >= 1) this.render();
      });
      this.resize.observe(plot);
    });
  }
  disconnectedCallback() { this.resize?.disconnect(); }
  render() {
    const table = this.querySelector("table"), plot = this.querySelector("[data-chart-plot]");
    if (!plot || !table) return;
    this.lastWidth = plot.clientWidth || this.clientWidth;
    const width = Math.min(760, Math.max(180, Math.round(this.lastWidth)));
    const kind = this.dataset.kind, heading = this.querySelector("h3");
    const data = ["line", "bar", "donut"].includes(kind) && getData(table, kind);
    const total = data ? data.rows.reduce((sum, r) => sum + r.values[0], 0) : 0;
    if (!data || !Number.isFinite(total) || (kind === "donut" && total === 0)) {
      plot.replaceChildren(el("p", "No chart data available.", "kx-chart-message"));
      return;
    }
    const svg = svgEl("svg", { class: "kx-chart-plot-svg", role: "img",
      "aria-label": [heading?.textContent, this.dataset.description].filter(Boolean).join(". ") || "Data chart" });
    if (kind === "line") { renderLine(svg, data, width, this.dataset); plot.replaceChildren(legend(data.labels, "comparison"), svg); }
    if (kind === "bar") { renderBar(svg, data, width, this.dataset); plot.replaceChildren(legend(data.labels, "target"), svg); }
    if (kind === "donut") plot.replaceChildren(renderDonut(svg, data, total, width, this.dataset));
    if (!this.hasAttribute("data-chart-ready")) {
      const details = table.closest("details");
      if (details) details.open = false;
      this.setAttribute("data-chart-ready", "");
    }
  }
}
if (!customElements.get("kx-chart")) customElements.define("kx-chart", KineticChart);
