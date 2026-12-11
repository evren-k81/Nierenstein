// Tiny charts without a library: calendar heatmap (12 weeks) and monthly bars (6 months).
import { h, svg, dayKey, DAY, startOfDay } from "./util.js";

const level = v => (v == null ? 2 : v <= 3 ? 1 : v <= 6 ? 2 : v <= 8 ? 3 : 4);

export function heatmap(list) {
  const byDay = {};
  list.forEach(e => { const k = dayKey(e.start); byDay[k] = Math.max(byDay[k] ?? 0, e.intensity ?? 5); });
  const today = startOfDay(Date.now());
  const monday = new Date(today); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) - 11 * 7);
  const cells = [];
  for (let i = 0; i < 84; i++) {
    const t = monday.getTime() + i * DAY, k = dayKey(t), v = byDay[k];
    const label = new Date(t).toLocaleDateString("de-AT", { day: "numeric", month: "short" }) + (v != null ? `: Eintrag (Stärke ${v})` : "");
    cells.push(h("i", { class: [v != null ? "l" + level(v) : "", t === today ? "today" : ""].join(" ").trim() || null, title: label, style: t > today ? "visibility:hidden" : null }));
  }
  return h("div", { class: "stack" },
    h("div", { class: "heat", role: "img", "aria-label": `Kalender der letzten 12 Wochen, ${list.length} Einträge` }, cells),
    h("div", { class: "between note" }, h("span", { text: "vor 12 Wochen" }),
      h("span", { class: "legend" }, "leicht", ...[1, 2, 3, 4].map(l => h("i", { class: "l" + l, style: `background:${["", "color-mix(in srgb,var(--c) 30%,#fff)", "color-mix(in srgb,var(--c) 55%,#fff)", "color-mix(in srgb,var(--c) 80%,#fff)", "var(--c)"][l]}` })), "stark"),
      h("span", { text: "heute" })));
}

export function monthBars(list) {
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push({ y: d.getFullYear(), m: d.getMonth(), n: 0 }); }
  list.forEach(e => { const d = new Date(e.start); const mo = months.find(x => x.y === d.getFullYear() && x.m === d.getMonth()); if (mo) mo.n++; });
  const max = Math.max(1, ...months.map(m => m.n));
  const W = 300, H = 130, bw = 32, gap = (W - 6 * bw) / 6;
  const kids = [];
  months.forEach((mo, i) => {
    const x = gap / 2 + i * (bw + gap), bh = mo.n ? Math.max(6, (mo.n / max) * 80) : 3;
    kids.push(svg("rect", { x, y: 100 - bh, width: bw, height: bh, rx: 7, fill: mo.n ? "var(--c)" : "var(--line)" }));
    if (mo.n) kids.push(svg("text", { x: x + bw / 2, y: 100 - bh - 6, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: "var(--ink)" }, document.createTextNode(mo.n)));
    kids.push(svg("text", { x: x + bw / 2, y: 120, "text-anchor": "middle", "font-size": 11, fill: "var(--muted)" },
      document.createTextNode(new Date(mo.y, mo.m, 1).toLocaleDateString("de-AT", { month: "short" }).replace(".", ""))));
  });
  return h("div", { class: "chart" }, svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Einträge pro Monat: " + months.map(m => m.n).join(", ") }, kids));
}
