// "Verlauf": all episodes, filterable by condition; tap one to edit; add one afterwards.
import { h, mount, toast, fmtDate, localISO, monthLabel, duration, num, confirmTap } from "../util.js";
import { icon } from "../icons.js";
import { getCondition, activeConditions, condStyle } from "../conditions.js";
import { S, commit, go, episodes } from "../state.js";
import { topBar, bottomNav, liveBar, profileButton, chips, emptyState } from "../ui.js";
import { logParts, durMs } from "../domain.js";

let filter = "";

export function render(root, sub, extra) {
  root.className = "wrap"; root.style.cssText = "";
  if (sub === "neu" && extra) {
    // a new entry lives only in memory until it is saved
    const c = getCondition(S.p, extra), start = Date.now() - 2 * 36e5;
    return mount(root, ...form({ id: "e-" + Date.now(), cond: c.id, start, end: start + 36e5, intensity: c.intensity ? 5 : null, location: "", symptoms: [], triggers: [], helped: "", note: "", log: [] }, false, true));
  }
  if (sub === "neu") return mount(root, ...newEntry());
  if (sub) {
    const e = S.p.episodes[sub];
    if (!e) { go("verlauf"); return; }
    return mount(root, ...form(e, extra === "fertig"));
  }
  const conds = [...new Set([...S.p.conditions, ...Object.values(S.p.episodes).map(e => e.cond)])].map(id => getCondition(S.p, id));
  if (filter && !conds.find(c => c.id === filter)) filter = "";
  const list = episodes(filter);
  const groups = [];
  list.forEach(e => { const m = monthLabel(e.start); if (groups.at(-1)?.m !== m) groups.push({ m, items: [] }); groups.at(-1).items.push(e); });
  mount(root, 
    topBar({ title: "Verlauf", sub: `${list.length} ${list.length === 1 ? "Eintrag" : "Einträge"}`, right: profileButton() }),
    liveBar(),
    conds.length > 1 ? h("div", { class: "filter", role: "group", "aria-label": "Nach Anfallsart filtern" },
      h("button", { class: "chip", "aria-pressed": String(!filter), onclick: () => { filter = ""; go("verlauf"); } }, "Alle"),
      conds.map(c => h("button", { class: "chip", style: condStyle(c), "aria-pressed": String(filter === c.id), onclick: () => { filter = c.id; go("verlauf"); } }, c.name))) : null,
    h("a", { class: "btn white wide", href: "#/verlauf/neu" }, icon("plus"), "Eintrag nachtragen"),
    list.length ? groups.map(g => [h("div", { class: "month", text: g.m }), ...g.items.map(entry)])
      : emptyState("list", "Noch keine Einträge", "Starte im akuten Moment auf „Heute“ – oder trag einen vergangenen Anfall nach."),
    bottomNav("verlauf"));
}

function entry(e) {
  const c = getCondition(S.p, e.cond);
  const meta = [duration(durMs(e)) !== "–" && "Dauer " + duration(durMs(e)), e.location].filter(Boolean).join(" · ");
  return h("button", { class: "entry", style: condStyle(c), onclick: () => go("verlauf/" + e.id) },
    h("span", { class: "score", "aria-label": e.intensity != null ? `Stärke ${e.intensity} von 10` : c.name }, e.intensity != null ? String(e.intensity) : icon(c.icon)),
    h("span", { style: "min-width:0" },
      h("b", { text: fmtDate(e.start) }),
      h("span", { class: "meta", text: c.name + (meta ? " · " + meta : "") }),
      h("span", { style: "display:block" }, (e.symptoms || []).slice(0, 4).map(s => h("span", { class: "tag" + (c.red.includes(s) ? " red" : ""), text: s }))),
      logParts(e)[0] ? h("span", { class: "meta", style: "display:block;margin-top:4px", text: logParts(e)[0] }) : null));
}

function newEntry() {
  const conds = activeConditions(S.p);
  return [
    topBar({ title: "Nachtragen", sub: "Welche Anfallsart?", back: "#/verlauf" }),
    h("div", { class: "starts" }, conds.map(c => h("a", { class: "start", style: condStyle(c), href: "#/verlauf/neu/" + c.id },
      h("span", { class: "si" }, icon(c.icon)), h("span", null, h("b", { text: c.name }), h("span", { text: c.hint })), h("span", { class: "go", text: "Wählen" })))),
  ];
}

function form(e, justFinished, isNew = false) {
  const c = getCondition(S.p, e.cond);
  const d = { ...e, symptoms: [...(e.symptoms || [])], triggers: [...(e.triggers || [])] };
  const start = h("input", { type: "datetime-local", value: localISO(e.start), required: true });
  // duration in hours, up to 2 decimals, filled in automatically; checked by us, not by the browser
  const toHours = ms => (Math.round(ms / 36e3) / 100).toLocaleString("de-AT", { maximumFractionDigits: 2, useGrouping: false });
  const prefill = durMs(e) != null ? toHours(durMs(e)) : "";
  const hours = h("input", { type: "text", inputmode: "decimal", value: prefill, placeholder: "z. B. 1,5", "aria-label": "Dauer in Stunden" });
  const readHours = () => { const t = hours.value.trim().replace(",", "."); return t === "" ? null : Number(t); };
  // "= 1 h 30 min" under the field, so 0,52 h is easy to read
  const hint = h("span", { class: "note" });
  const showHint = () => {
    const v = readHours();
    if (v == null) { hint.textContent = ""; return; }
    if (!(Number.isFinite(v) && v >= 0)) { hint.textContent = "Bitte nur eine Zahl eingeben, z. B. 1,5"; return; }
    const m = Math.round(v * 60), hh = Math.floor(m / 60), mm = m % 60;
    hint.textContent = "= " + [hh && hh + " h", (mm || !hh) && mm + " min"].filter(Boolean).join(" ");
  };
  hours.addEventListener("input", showHint);
  showHint();
  const val = h("b", { text: e.intensity ?? 5 });
  const range = c.intensity ? h("input", { type: "range", min: 1, max: 10, value: e.intensity ?? 5, "aria-label": c.intensity.label, oninput: ev => (val.textContent = ev.target.value) }) : null;
  const helped = h("input", { type: "text", maxlength: 300, value: e.helped || "", placeholder: "z. B. Wärme, Medikament, Ruhe" });
  const note = h("textarea", { maxlength: 2000, value: e.note || "", placeholder: "Was war besonders?" });
  const redWarn = h("div", { class: "warn", hidden: !(d.symptoms.some(s => c.red.includes(s)) && c.redWarn) }, h("strong", { text: "Achtung: " }), c.redWarn);
  const cancel = () => go(isNew ? "verlauf/neu" : "verlauf");
  const parts = logParts(e);

  return [
    h("header", { class: "top" }, h("div", { class: "row", style: "gap:10px;flex-wrap:nowrap" },
      h("button", { class: "iconbtn", "aria-label": "Zurück", onclick: cancel }, icon("arrowLeft")),
      h("div", null, h("h1", { text: isNew ? "Nachtragen" : justFinished ? "Gespeichert" : "Eintrag bearbeiten" }), h("p", { class: "sub", text: c.name })))),
    justFinished ? h("div", { class: "info", style: condStyle(c) }, h("b", { text: "Gute Besserung! " }), "Magst du noch ergänzen, was geholfen hat? Alles andere ist schon gespeichert.") : null,
    h("form", { class: "card", style: condStyle(c), novalidate: true, onsubmit: ev => {
      ev.preventDefault();
      const s = new Date(start.value).getTime(); if (!Number.isFinite(s)) { toast("Bitte den Beginn angeben"); return; }
      const hv = readHours();
      if (hv != null && !(Number.isFinite(hv) && hv >= 0)) { toast("Bitte bei der Dauer nur eine Zahl eingeben, z. B. 1,5"); return; }
      if (hv != null && hv > 72) { toast("Die Dauer darf höchstens 72 Stunden sein"); return; }
      // the fields round to minutes / hundredths of an hour: if neither start nor duration was touched,
      // keep the exact times (e.g. a seizure timed to the second)
      const sameStart = start.value === localISO(e.start);
      const st = sameStart ? e.start : s;
      const end = hv == null ? null : hours.value.trim() === prefill && sameStart ? e.end : st + Math.round(hv * 60) * 60000;
      commit(p => {
        p.episodes[e.id] = { ...e, start: st, end, intensity: range ? Number(range.value) : e.intensity,
          location: d.location || "", symptoms: d.symptoms, triggers: d.triggers, helped: helped.value.trim(), note: note.value.trim() };
      }, { render: false });
      toast("Gespeichert"); go("verlauf");
    } },
      h("label", { class: "field" }, h("span", { text: "Beginn" }), start),
      h("label", { class: "field" }, h("span", { text: "Dauer in Stunden" }), hours, hint),
      range ? h("div", { class: "field" }, h("span", null, c.intensity.label + ": ", val, " / 10"), range) : null,
      c.locations ? h("div", { class: "field" }, h("span", { text: "Wo?" }), chips(c.locations, d.location, { multi: false, onChange: v => (d.location = v) })) : null,
      c.symptoms.length ? h("div", { class: "field" }, h("span", { text: "Was kam dazu?" }), chips(c.symptoms, d.symptoms, { red: c.red, onChange: v => { d.symptoms = v; redWarn.hidden = !(v.some(s => c.red.includes(s)) && c.redWarn); } })) : null,
      redWarn,
      c.triggers.length ? h("div", { class: "field" }, h("span", { text: "Mögliche Auslöser" }), chips(c.triggers, d.triggers, { onChange: v => (d.triggers = v) })) : null,
      h("label", { class: "field" }, h("span", { text: "Was hat geholfen?" }), helped),
      h("label", { class: "field" }, h("span", { text: "Notizen" }), note),
      parts.length ? h("div", { class: "info" }, h("b", { text: "Während des Anfalls festgehalten" }), h("ul", { style: "margin:6px 0 0;padding-left:20px" }, parts.map(t => h("li", { text: t })))) : null,
      h("div", { class: "row" }, h("button", { class: "btn cond grow" }, "Speichern"), h("button", { class: "btn ghost", type: "button", onclick: cancel }, "Abbrechen"))),
    isNew ? null : h("button", { class: "btn ghost", onclick: ev => confirmTap(ev.currentTarget, "Wirklich löschen?", () => { commit(p => delete p.episodes[e.id], { render: false }); toast("Gelöscht"); go("verlauf"); }) }, icon("trash"), "Eintrag löschen"),
  ];
}
