// Small helpers shared by every screen: DOM building, dates, formatting, toast.

export const $ = (s, root = document) => root.querySelector(s);

// h("button", {class:"btn", onclick}, "Text", child, [more]) — text always goes in as text, never as HTML
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const k in props || {}) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style") el.style.cssText = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "value" || k === "checked" || k === "disabled" || k === "selected") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}

const SVGNS = "http://www.w3.org/2000/svg";
export function svg(tag, attrs, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  for (const k in attrs || {}) if (attrs[k] != null) el.setAttribute(k, attrs[k]);
  for (const c of kids.flat()) if (c) el.append(c);
  return el;
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const pad = n => String(n).padStart(2, "0");
export const dayKey = d => { d = new Date(d); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
export const hhmm = ms => { const d = new Date(ms); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
export const localISO = ms => dayKey(ms) + "T" + hhmm(ms);
export const DAY = 864e5;
export const startOfDay = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const daysAgo = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };

export const fmtDate = ms => new Date(ms).toLocaleDateString("de-AT", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) + ", " + hhmm(ms) + " Uhr";
export const fmtDay = ms => new Date(ms).toLocaleDateString("de-AT", { weekday: "long", day: "numeric", month: "long" });
export const shortDate = ms => new Date(ms).toLocaleDateString("de-AT", { day: "2-digit", month: "2-digit", year: "numeric" });
export const monthLabel = ms => new Date(ms).toLocaleDateString("de-AT", { month: "long", year: "numeric" });
export const num = (v, d = 1) => Number(v).toLocaleString("de-AT", { maximumFractionDigits: d });
export const liters = ml => (ml / 1000).toLocaleString("de-AT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// "1:23 h" for running episodes, "4,5 h" / "35 min" for finished ones
export const clock = ms => { const m = Math.max(0, Math.floor(ms / 60000)); return Math.floor(m / 60) + ":" + pad(m % 60) + " h"; };
export const mmss = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ":" + pad(s % 60); };
export const duration = ms => { if (ms == null) return "–"; const m = Math.round(ms / 60000); return m < 60 ? m + " min" : num(m / 60) + " h"; };
export const ago = ms => {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return "gerade eben";
  if (m < 60) return `vor ${m} min`;
  if (m < 24 * 60) return `vor ${Math.floor(m / 60)} h ${m % 60} min`;
  const d = Math.round(m / 1440); return d === 1 ? "gestern" : `vor ${d} Tagen`;
};
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const initials = name => (name || "?").trim().split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();

let toastTimer;
export function toast(msg, ms = 2400) {
  let t = $("#toast");
  if (!t) { t = h("div", { id: "toast", class: "toast", role: "status" }); document.body.append(t); }
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), ms);
}

// two taps for anything that throws data away
export function confirmTap(btn, label, action) {
  if (btn.dataset.sure) { delete btn.dataset.sure; action(); return; }
  const orig = btn.textContent; btn.dataset.sure = "1"; btn.textContent = label; btn.classList.add("danger");
  setTimeout(() => { if (btn.dataset.sure) { delete btn.dataset.sure; btn.textContent = orig; btn.classList.remove("danger"); } }, 4000);
}

export function download(name, data, type) {
  const a = h("a", { href: URL.createObjectURL(new Blob([data], { type })), download: name });
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

// share via the phone's share sheet; falls back to copying text or downloading the file
export async function share({ text, file }) {
  try {
    if (file && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: file.name }); return "shared"; }
    if (text && navigator.share) { await navigator.share({ text }); return "shared"; }
  } catch (e) { if (e.name === "AbortError") return "cancelled"; }
  if (file) { download(file.name, file, file.type); toast("Teilen geht hier nicht – Datei wurde gespeichert"); return "downloaded"; }
  try { await navigator.clipboard.writeText(text); toast("Text kopiert – jetzt einfügen"); return "copied"; }
  catch { toast("Teilen hat nicht geklappt"); return "failed"; }
}

export const greeting = () => { const hr = new Date().getHours(); return hr < 5 ? "Gute Nacht" : hr < 11 ? "Guten Morgen" : hr < 18 ? "Hallo" : "Guten Abend"; };

// fill a container; skips null/false and flattens nested arrays (replaceChildren would print "null")
export const mount = (root, ...kids) => root.replaceChildren(...kids.flat(Infinity).filter(k => k != null && k !== false));
