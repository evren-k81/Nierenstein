// Doctor's report as a real PDF, built by hand: no library, works offline, nothing leaves the phone
// unless the person shares it. Helvetica + WinAnsiEncoding are built into every PDF reader and cover
// German text (ä ö ü ß – „ “ Ø × °); anything else becomes "?".
import { shortDate, fmtDate, dayKey, DAY, liters, num, duration } from "./util.js";
import { logParts, stats, topCounts, adherence, durMs } from "./domain.js";
import { STRESS } from "./conditions.js";

const HELV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const HELVB = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
const HEXTRA = { "ä":[556,556],"ö":[556,611],"ü":[556,611],"Ä":[667,722],"Ö":[778,778],"Ü":[722,722],"ß":[611,611],"é":[556,556],
  "–":[556,556],"—":[1000,1000],"•":[350,350],"„":[333,500],"“":[333,500],"”":[333,500],"’":[222,278],"…":[1000,1000],"×":[584,584],"Ø":[778,778],"°":[400,400],"·":[278,278] };
const WIN = { "€":128,"‚":130,"„":132,"…":133,"‘":145,"’":146,"“":147,"”":148,"•":149,"–":150,"—":151 };
const clean = s => String(s).replace(/→/g, "->").replace(/✓/g, "x").replace(/\s+/g, " ").trim();

function tw(s, bold, size) {
  let w = 0;
  for (const ch of s) { const c = ch.codePointAt(0); w += c >= 32 && c <= 126 ? (bold ? HELVB : HELV)[c - 32] : (HEXTRA[ch]?.[bold ? 1 : 0] ?? 556); }
  return (w * size) / 1000;
}
function wrap(s, maxW, bold, size) {
  const out = []; let line = "";
  for (let word of clean(s).split(" ").filter(Boolean)) {
    while (tw(word, bold, size) > maxW) {
      let i = word.length - 1; while (i > 1 && tw(word.slice(0, i), bold, size) > maxW) i--;
      if (line) { out.push(line); line = ""; }
      out.push(word.slice(0, i)); word = word.slice(i);
    }
    const t = line ? line + " " + word : word;
    if (tw(t, bold, size) <= maxW) line = t; else { out.push(line); line = word; }
  }
  if (line) out.push(line);
  return out;
}
function pdfStr(s) {
  let o = "";
  for (const ch of clean(s)) {
    let c = WIN[ch] ?? ch.codePointAt(0); if (c > 255) c = 63;
    const b = String.fromCharCode(c); o += b === "(" || b === ")" || b === "\\" ? "\\" + b : b;
  }
  return "(" + o + ")";
}
function buildPdf(pages, title) {
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    `<< /Title ${pdfStr(title)} /Producer (Lindra) >>`];
  const kids = [];
  pages.forEach(c => {
    objs.push(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`);
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${objs.length} 0 R >>`);
    kids.push(objs.length);
  });
  objs[1] = `<< /Type /Pages /Kids [${kids.map(k => k + " 0 R").join(" ")}] /Count ${kids.length} >>`;
  let out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n"; const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(out, ch => ch.charCodeAt(0));
}
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => (v / 255).toFixed(3)).join(" "); };

// p = profile, c = condition, list = episodes in range (newest first)
export function reportPdf({ p, c, list, since, rangeLabel, questions }) {
  const W = 595, H = 842, M = 50, CW = W - 2 * M, pages = [];
  let s = "", y = H - M, pageNo = 1;
  const COL = { ink: "0.15 0.15 0.17", muted: "0.42 0.42 0.45", accent: rgb(c.color), line: "0.86 0.85 0.83", soft: "0.95 0.94 0.92" };
  const f = n => n.toFixed(1);
  const text = (t, x, base, size, bold, color) => { s += `BT /${bold ? "F2" : "F1"} ${size} Tf ${COL[color || "ink"]} rg ${f(x)} ${f(base)} Td ${pdfStr(t)} Tj ET\n`; };
  const rect = (x, yy, w, hh, color) => { s += `${COL[color]} rg ${f(x)} ${f(yy)} ${f(w)} ${f(hh)} re f\n`; };
  const hline = (yy, x1 = M, x2 = W - M, width = 0.6) => { s += `${COL.line} RG ${width} w ${f(x1)} ${f(yy)} m ${f(x2)} ${f(yy)} l S\n`; };
  const footer = () => text(`Lindra · ${c.name} · Seite ${pageNo}`, M, 28, 8, false, "muted");
  const ensure = need => { if (y - need < M + 10) { footer(); pages.push(s); s = ""; y = H - M; pageNo++; } };
  const atTop = () => y >= H - M - 1;
  const para = (t, { size = 10.5, bold = false, color = "ink", lh = 1.4 } = {}) => {
    for (const part of String(t).split("\n")) for (const line of wrap(part, CW, bold, size)) { ensure(size * lh); text(line, M, y - size, size, bold, color); y -= size * lh; }
  };
  const heading = (t, keep = 60) => { ensure(keep); y -= 16; text(t, M, y - 13, 13, true); y -= 20; hline(y, M, W - M, 1); y -= 10; };

  // title
  rect(M, y - 25, 5, 24, "accent");
  text("Lindra", M + 14, y - 19, 20, true); y -= 34;
  text(`${c.name} – Übersicht für den Arzt`, M, y - 12, 12, false, "accent"); y -= 20;
  text(`${p.name ? "Für: " + p.name + " · " : ""}Zeitraum: ${rangeLabel} (${shortDate(since)} – ${shortDate(Date.now())}) · erstellt am ${shortDate(Date.now())}`, M, y - 9.5, 9.5, false, "muted");
  y -= 26;

  // key figures
  const st = stats(list), bw = (CW - 3 * 8) / 4;
  const boxes = [
    [String(st.count), st.count === 1 ? "Eintrag" : "Einträge"],
    [st.intensity == null ? "–" : num(st.intensity) + " / 10", c.intensity ? "Ø " + c.intensity.label : "Stärke"],
    [st.duration == null ? "–" : duration(st.duration), "Ø Dauer"],
    [st.gap == null ? "–" : num(st.gap, 0) + " Tage", "Ø Abstand"],
  ];
  boxes.forEach(([v, l], i) => { const x = M + i * (bw + 8); rect(x, y - 54, bw, 54, "soft"); text(v, x + 10, y - 24, 16, true); text(l, x + 10, y - 42, 8.5, false, "muted"); });
  y -= 68;
  const sy = topCounts(list, "symptoms", 8), tr = topCounts(list, "triggers", 6);
  if (sy.length) para("Häufigste Beschwerden: " + sy.map(([k, n]) => `${k} (${n}×)`).join(", "), { size: 10 });
  if (tr.length) para("Mögliche Auslöser: " + tr.map(([k, n]) => `${k} (${n}×)`).join(", "), { size: 10 });

  heading("Einzelne Einträge");
  if (!list.length) para("Keine Einträge in diesem Zeitraum.", { color: "muted" });
  list.forEach((e, i) => {
    ensure(48);
    if (i && !atTop()) hline(y + 6);
    para(fmtDate(e.start) + (e.intensity != null ? `  ·  ${c.intensity?.label || "Stärke"} ${e.intensity}/10` : ""), { size: 11, bold: true });
    const meta = [durMs(e) != null && "Dauer " + duration(durMs(e)), e.location && "Ort: " + e.location].filter(Boolean).join("  ·  ");
    if (meta) para(meta, { size: 10, color: "muted" });
    if (e.symptoms?.length) para("Beschwerden: " + e.symptoms.join(", "), { size: 10 });
    if (e.triggers?.length) para("Mögliche Auslöser: " + e.triggers.join(", "), { size: 10 });
    if (e.helped) para("Geholfen: " + e.helped, { size: 10 });
    if (e.note) para("Notiz: " + e.note, { size: 10 });
    logParts(e).forEach(t => para(t, { size: 10 }));
    y -= 10;
  });

  // daily values of the last 14 days, one row per tracker the person uses
  const rows = [];
  const val = (k, d) => {
    if (!d) return null;
    if (k === "water") return d.water != null ? liters(d.water * 250) + " l" : null;
    if (k === "sleep") return d.sleep != null ? num(d.sleep) + " h" : null;
    if (k === "stress") return d.stress ? STRESS[d.stress - 1] : null;
    if (k === "peakflow") return d.peakflow != null ? d.peakflow + "" : null;
    if (k === "cycle") return d.cycle ? "Periode" : null;
    return null;
  };
  const names = { water: "Trinken", sleep: "Schlaf", stress: "Stress", peakflow: "Peak-Flow (l/min)", cycle: "Periode" };
  // only rows that actually have values in these 14 days
  p.trackers.filter(k => names[k]).forEach(k => {
    for (let i = 1; i <= 14; i++) if (val(k, p.daily[dayKey(Date.now() - i * DAY)])) { rows.push(k); return; }
  });
  if (rows.length) {
    heading("Tägliche Werte der letzten 14 Tage", 40 + rows.length * 50);
    const dw = (CW - 6 * 6) / 7;
    rows.forEach(k => {
      ensure(70); text(names[k], M, y - 10, 10, true); y -= 16;
      for (let r = 0; r < 2; r++) {
        for (let i = 0; i < 7; i++) {
          const t = Date.now() - (14 - r * 7 - i) * DAY, d = p.daily[dayKey(t)], v = val(k, d), x = M + i * (dw + 6);
          rect(x, y - 30, dw, 30, "soft");
          text(new Date(t).toLocaleDateString("de-AT", { weekday: "short", day: "numeric", month: "numeric" }), x + 5, y - 11, 7.5, false, "muted");
          text(v || "–", x + 5, y - 24, 9, true, v ? "accent" : "muted");
        }
        y -= 34;
      }
      y -= 6;
    });
  }

  if (p.meds.length) {
    heading("Dauermedikation");
    const a = adherence(p, 30);
    p.meds.forEach(m => para(`${m.name}${m.note ? " – " + m.note : ""}${m.slots?.length ? " (" + m.slots.join(", ") + ")" : ""}`, { size: 10 }));
    if (a) para(`Als genommen abgehakt in den letzten 30 Tagen: ${a.pct} % (${a.taken} von ${a.due})`, { size: 10, color: "muted" });
  }
  if (questions) { heading("Meine Fragen"); para(questions); }
  heading("Notizen vom Arztgespräch", 200);
  for (let i = 0; i < 5; i++) { y -= 26; hline(y); }
  y -= 14;
  para("Selbst geführtes Tagebuch, erstellt mit Lindra. Ersetzt keine ärztliche Untersuchung oder Diagnose.", { size: 8.5, color: "muted" });
  footer(); pages.push(s);
  return buildPdf(pages, `Lindra – ${c.name}`);
}
