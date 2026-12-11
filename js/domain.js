// Domain logic shared by screens and the PDF: summaries, statistics, simple pattern finding.
import { hhmm, dayKey, DAY, num, liters, duration, startOfDay } from "./util.js";
import { STRESS, SLOTS } from "./conditions.js";

export const durMs = e => (e.end != null ? e.end - e.start : null);

// what was logged while the episode ran, as short readable lines
export function logParts(e) {
  const l = e.log || [], out = [];
  const meds = l.filter(x => x.type === "med").map(x => `${x.text} (${hhmm(x.t)})`);
  const ints = l.filter(x => x.type === "intensity").map(x => x.v);
  const steps = l.filter(x => x.type === "step").map(x => x.text);
  const pf = l.filter(x => x.type === "measure" && x.key === "peakflow").map(x => `${x.v} (${hhmm(x.t)})`);
  const gl = l.filter(x => x.type === "measure" && x.key === "glucose").map(x => `${x.v} mg/dl (${hhmm(x.t)})`);
  const tools = l.filter(x => x.type === "tool").map(x => x.text);
  if (meds.length) out.push("Medikamente: " + meds.join(", "));
  if (ints.length > 1) out.push("Verlauf der Stärke: " + ints.join(" → "));
  if (pf.length) out.push("Peak-Flow: " + pf.join(", ") + " l/min");
  if (gl.length) out.push("Blutzucker: " + gl.join(", "));
  if (steps.length) out.push("Erledigt: " + steps.join(", "));
  if (tools.length) out.push(tools.join(", "));
  return out;
}

export function stats(list) {
  const avg = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
  const ints = list.map(e => e.intensity).filter(Number.isFinite);
  const durs = list.map(durMs).filter(Number.isFinite);
  const starts = list.map(e => e.start).sort((a, b) => a - b);
  const gaps = starts.slice(1).map((s, i) => (s - starts[i]) / DAY);
  return { count: list.length, intensity: avg(ints), duration: avg(durs), gap: avg(gaps), longest: durs.length ? Math.max(...durs) : null };
}

export function topCounts(list, field, max = 6) {
  const c = {};
  list.forEach(e => (e[field] || []).forEach(v => (c[v] = (c[v] || 0) + 1)));
  return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, max);
}

// whole days since the last episode of this condition ended (or started)
export function freeDays(list) {
  if (!list.length) return null;
  const last = Math.max(...list.map(e => e.end ?? e.start));
  return Math.floor((startOfDay(Date.now()) - startOfDay(last)) / DAY);
}

// share of daily-med slots taken in the last n days (today counts only up to now)
export function adherence(p, days = 30) {
  if (!p.meds.length) return null;
  let due = 0, taken = 0;
  for (let i = 1; i <= days; i++) {
    const k = dayKey(Date.now() - i * DAY), d = p.daily[k];
    if (startOfDay(Date.now() - i * DAY) < startOfDay(p.createdAt)) break;
    p.meds.forEach(m => (m.slots || []).forEach(s => { due++; if (d?.meds?.[m.id + "@" + s]) taken++; }));
  }
  return due ? { pct: Math.round((taken / due) * 100), due, taken } : null;
}

// ---------- patterns ("Muster") ----------
// Compare a daily value on the day before episodes with all other days. Only says something when
// there is enough data, and always as a hint, never as a cause.
function compare(p, list, field, valueOf, lagDays = 1) {
  const keys = Object.keys(p.daily).filter(k => valueOf(p.daily[k]) != null);
  if (keys.length < 10 || list.length < 3) return null;
  const before = new Set(list.map(e => dayKey(e.start - lagDays * DAY)));
  const a = [], b = [];
  keys.forEach(k => (before.has(k) ? a : b).push(valueOf(p.daily[k])));
  if (a.length < 3 || b.length < 5) return null;
  const avg = x => x.reduce((s, v) => s + v, 0) / x.length;
  return { before: avg(a), other: avg(b), n: a.length };
}

export function patterns(p, list, cond) {
  const out = [];
  const tracks = new Set(p.trackers);
  if (tracks.has("water")) {
    const r = compare(p, list, "water", d => d.water ?? null);
    if (r && r.other - r.before >= 1) out.push({ icon: "drop", text: `Am Tag vor einer ${cond.word} hast du im Schnitt ${liters(r.before * 250)} l getrunken, an anderen Tagen ${liters(r.other * 250)} l.` });
  }
  if (tracks.has("sleep")) {
    const r = compare(p, list, "sleep", d => d.sleep ?? null, 0);
    if (r && r.other - r.before >= 0.75) out.push({ icon: "moon", text: `Vor einer ${cond.word} hast du im Schnitt ${num(r.before)} h geschlafen, sonst ${num(r.other)} h.` });
  }
  if (tracks.has("stress")) {
    const r = compare(p, list, "stress", d => d.stress ?? null);
    if (r && r.before - r.other >= 0.7) out.push({ icon: "wave", text: `Am Tag davor war dein Stress meist „${STRESS[Math.round(r.before) - 1]}“ – an anderen Tagen eher „${STRESS[Math.round(r.other) - 1]}“.` });
  }
  if (tracks.has("cycle") && list.length >= 3) {
    const on = list.filter(e => p.daily[dayKey(e.start)]?.cycle).length;
    if (on / list.length >= 0.5) out.push({ icon: "calendar", text: `${on} von ${list.length} Einträgen fielen in deine Periode.` });
  }
  const trig = topCounts(list, "triggers", 1)[0];
  if (trig && list.length >= 3 && trig[1] / list.length >= 0.4) out.push({ icon: "target", text: `Bei ${trig[1]} von ${list.length} Einträgen hast du „${trig[0]}“ als möglichen Auslöser angegeben.` });
  if (list.length >= 4) {
    const parts = [["nachts", 0, 6], ["morgens", 6, 12], ["nachmittags", 12, 18], ["abends", 18, 24]];
    const c = parts.map(([n, a, b]) => [n, list.filter(e => { const h = new Date(e.start).getHours(); return h >= a && h < b; }).length]);
    const best = c.sort((x, y) => y[1] - x[1])[0];
    if (best[1] / list.length >= 0.5) out.push({ icon: "clock", text: `Die meisten Einträge beginnen ${best[0]} (${best[1]} von ${list.length}).` });
  }
  return out;
}

export function csvRows(p, getCond) {
  const rows = [["Anfallsart", "Datum", "Uhrzeit", "Dauer (h)", "Stärke (1-10)", "Ort", "Beschwerden", "Auslöser", "Geholfen", "Notiz", "Während des Anfalls"]];
  Object.values(p.episodes).sort((a, b) => b.start - a.start).forEach(e => {
    const d = new Date(e.start), dm = durMs(e);
    rows.push([getCond(e.cond).name, d.toLocaleDateString("de-AT"), hhmm(e.start), dm == null ? "" : num(dm / 36e5),
      e.intensity ?? "", e.location, (e.symptoms || []).join(", "), (e.triggers || []).join(", "), e.helped, e.note, logParts(e).join(" | ")]);
  });
  return rows;
}
export const csvCell = v => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

export { duration, SLOTS };
