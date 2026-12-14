// Acute mode: one screen for every condition, plus a special tool per condition
// (breathing guide, seizure timer, peak flow, glucose, dimmed screen for migraine).
import { h, mount, toast, hhmm, clock, mmss, ago, fmtDate, confirmTap, share } from "../util.js";
import { icon } from "../icons.js";
import { getCondition, condStyle, planFor } from "../conditions.js";
import { S, commit, go } from "../state.js";
import { chips, redFlags } from "../ui.js";
import { zone } from "./home.js";

const A = () => S.p.active;
const last = (a, pred) => a.log.filter(pred).at(-1);
// add an event; a second identical tap within 3 s is ignored
function log(ev, msg) {
  const a = A(), prev = a.log.at(-1);
  if (prev && prev.type === ev.type && prev.text === ev.text && prev.v === ev.v && Date.now() - prev.t < 3000) return false;
  commit(() => a.log.push({ t: Date.now(), ...ev }));
  if (msg) toast(msg);
  return true;
}

export function render(root) {
  const a = A();
  if (!a) { go("heute"); return; }
  const c = getCondition(S.p, a.cond);
  const dim = c.tool === "dim" && a.dim !== false;
  document.body.classList.toggle("dimbody", dim);
  root.className = "wrap live" + (dim ? " dim" : "");
  // the condition colour is set inline, so the dimmed tint has to be set inline too
  root.style.cssText = condStyle(c) + (dim ? ";--cs:#2e2840" : "");
  mount(root, 
    head(a, c, dim),
    TOOLS[c.tool]?.(a, c),
    c.intensity ? intensity(a, c) : null,
    meds(a, c),
    plan(a, c),
    details(a, c),
    c.triggers?.length ? h("div", { class: "card" }, h("h2", { text: "Was könnte ausgelöst haben?" }),
      h("p", { class: "note", text: "Nur wenn du magst – hilft später beim Erkennen von Mustern." }),
      chips(c.triggers, a.triggers, { onChange: v => commit(() => (a.triggers = v)) })) : null,
    note(),
    timeline(a, c),
    redFlags(c),
    h("button", { class: "btn ok big", onclick: () => finish(c) }, icon("check"), `${c.word} ist vorbei`),
    h("button", { class: "btn ghost", onclick: e => confirmTap(e.currentTarget, "Wirklich verwerfen?", () => { commit(p => (p.active = null), { render: false }); toast("Verworfen"); go("heute"); }) }, "Versehentlich gestartet – verwerfen"));
}

function head(a, c, dim) {
  return h("section", { class: "livehead" },
    h("div", { class: "lh-top" },
      h("a", { href: "#/heute", class: "btn small", "aria-label": "Zur Übersicht – läuft weiter" }, icon("arrowLeft"), "Übersicht"),
      h("span", { class: "lh-name" }, icon(c.icon), c.name)),
    h("div", null, h("div", { class: "note", style: "color:inherit;opacity:.85", text: `${c.word} läuft seit` }),
      h("div", { class: "elapsed", "data-clock": a.start, text: clock(Date.now() - a.start) })),
    h("div", { class: "since", text: "Beginn: " + fmtDate(a.start) }),
    h("div", { class: "row" },
      h("button", { class: "btn grow", onclick: () => share({ text: status(a, c) }) }, icon("share"), "Stand teilen"),
      c.tool === "dim" ? h("button", { class: "btn", onclick: () => commit(() => (a.dim = !dim)), "aria-pressed": String(dim) }, icon("moon"), dim ? "Hell" : "Dunkel") : null));
}

function intensity(a, c) {
  const lv = last(a, x => x.type === "intensity");
  return h("div", { class: "card" },
    h("h2", { text: c.intensity.question }),
    h("div", { class: "painpad" }, Array.from({ length: 10 }, (_, i) => h("button", {
      type: "button", "aria-pressed": String(lv?.v === i + 1), "aria-label": `${c.intensity.label} ${i + 1} von 10`,
      onclick: () => log({ type: "intensity", v: i + 1 }, `${c.intensity.label} ${i + 1} eingetragen`),
    }, i + 1))),
    h("p", { class: "note" }, lv ? [`Zuletzt ${lv.v}/10 um ${hhmm(lv.t)} (`, h("span", { "data-ago": lv.t, text: ago(lv.t) }), "). Neu antippen, wenn sich etwas ändert."] : "Antippen – und wieder, wenn sich etwas ändert."));
}

function meds(a, c) {
  const list = planFor(S.p, c.id).meds;
  const other = h("input", { type: "text", maxlength: 80, placeholder: "Etwas anderes genommen …", "aria-label": "Anderes Medikament" });
  return h("div", { class: "card" },
    h("h2", { text: "Medikament genommen" }),
    list.length ? h("div", { class: "stack" }, list.map(m => {
      const l = last(a, x => x.type === "med" && x.text === m.name);
      return h("button", { class: "medbtn", type: "button", onclick: () => log({ type: "med", text: m.name }, `${m.name} eingetragen, ${hhmm(Date.now())}`) },
        h("b", { text: m.name }), m.note ? h("span", { text: m.note }) : null,
        h("span", { class: "last" }, l ? ["Zuletzt um " + hhmm(l.t) + ", ", h("span", { "data-ago": l.t, text: ago(l.t) })] : "Bei diesem Anfall noch nicht genommen"));
    })) : h("p", { class: "note" }, "Noch keine Medikamente für diese Anfallsart hinterlegt (", h("a", { href: "#/einstellungen/plan/" + c.id, text: "einrichten" }), "). Jetzt einfach unten eintippen."),
    h("form", { class: "addrow", onsubmit: e => { e.preventDefault(); const t = other.value.trim(); if (!t) return; log({ type: "med", text: t }, t + " eingetragen"); } }, other, h("button", { class: "btn" }, "Eintragen")),
    h("p", { class: "note", text: "Nur so einnehmen, wie es mit dem Arzt besprochen ist." }));
}

function plan(a, c) {
  const steps = planFor(S.p, c.id).steps;
  if (!steps.length) return null;
  return h("div", { class: "card" },
    h("h2", { text: "Mein Plan" }),
    h("div", { class: "stack" }, steps.map(s => {
      const done = last(a, x => x.type === "step" && x.step === s.id);
      return h("button", { class: "check", type: "button", "aria-pressed": String(!!done),
        onclick: () => (done ? commit(() => a.log.splice(a.log.indexOf(done), 1)) : log({ type: "step", step: s.id, text: s.text })) },
        h("i", { text: done ? "✓" : "" }), h("span", null, s.text, done ? h("small", { text: "erledigt um " + hhmm(done.t) }) : null));
    })));
}

function details(a, c) {
  const redOn = (a.symptoms || []).some(s => c.red.includes(s));
  return h("div", { class: "card" },
    h("h2", { text: c.locations ? "Wo – und was kommt dazu?" : "Was kommt dazu?" }),
    c.locations ? chips(c.locations, a.location, { multi: false, onChange: v => commit(() => (a.location = v)) }) : null,
    chips(c.symptoms, a.symptoms, { red: c.red, onChange: v => commit(() => {
      v.filter(s => !a.symptoms.includes(s)).forEach(s => a.log.push({ t: Date.now(), type: "sym", text: s }));
      a.symptoms = v;
    }) }),
    redOn && c.redWarn ? h("div", { class: "warn" }, h("strong", { text: "Achtung: " }), c.redWarn) : null);
}

function note() {
  const inp = h("input", { type: "text", maxlength: 300, placeholder: "z. B. Stein abgegangen, erbrochen …", "aria-label": "Notiz" });
  return h("div", { class: "card" }, h("h2", { text: "Notiz" }),
    h("form", { class: "addrow", onsubmit: e => { e.preventDefault(); const t = inp.value.trim(); if (t) log({ type: "note", text: t }, "Notiz eingetragen"); } }, inp, h("button", { class: "btn" }, "Eintragen")));
}

function evText(e, c) {
  switch (e.type) {
    case "intensity": return `${c.intensity?.label || "Stärke"} ${e.v}/10`;
    case "med": return "Genommen: " + e.text;
    case "step": return "Erledigt: " + e.text;
    case "sym": return e.text + " dazugekommen";
    case "note": return "Notiz: " + e.text;
    case "measure": return e.key === "glucose" ? `Blutzucker ${e.v} mg/dl` : `Peak-Flow ${e.v} l/min`;
    default: return e.text || "";
  }
}

function timeline(a, c) {
  return h("div", { class: "card" }, h("h2", { text: "Verlauf" }),
    h("ol", { class: "timeline" },
      [...a.log].reverse().map(e => h("li", null, h("time", { text: hhmm(e.t) }), h("span", { text: evText(e, c) }),
        h("button", { class: "del", type: "button", "aria-label": "Eintrag entfernen", onclick: () => { commit(() => a.log.splice(a.log.indexOf(e), 1)); toast("Eintrag entfernt"); } }, "×"))),
      h("li", null, h("time", { text: hhmm(a.start) }), h("span", { text: `${c.word} begonnen` }), h("span"))));
}

const sinceText = ms => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? `${m} ${m === 1 ? "Minute" : "Minuten"}` : clock(ms); };

function status(a, c) {
  const lv = last(a, x => x.type === "intensity"), med = a.log.filter(x => x.type === "med");
  const m = last(a, x => x.type === "measure");
  const red = (a.symptoms || []).filter(s => c.red.includes(s));
  return [red.length ? `Achtung: ${red.join(" und ")}!` : "",
    `Ich habe seit ${sinceText(Date.now() - a.start)} ${c.phrase} (Beginn ${hhmm(a.start)} Uhr).`,
    lv ? `${c.intensity.label} zuletzt ${lv.v} von 10 (um ${hhmm(lv.t)} Uhr).` : "",
    m ? `Zuletzt gemessen: ${evText(m, c)} um ${hhmm(m.t)} Uhr.` : "",
    med.length ? `Genommen: ${med.map(x => `${x.text} um ${hhmm(x.t)}`).join(", ")}.` : "",
    a.location ? `Ort: ${a.location}.` : "",
    a.symptoms?.length ? `Dazu: ${a.symptoms.join(", ")}.` : "",
    "– gesendet mit Lindra"].filter(Boolean).join("\n");
}

function finish(c) {
  const a = A(), now = Date.now();
  const ints = a.log.filter(x => x.type === "intensity").map(x => x.v);
  const seizureEnd = a.log.find(x => x.type === "tool" && x.key === "seizure-end");
  const id = "e-" + now;
  const e = {
    id, cond: a.cond, start: a.start, end: seizureEnd ? seizureEnd.t : now,
    intensity: ints.length ? Math.max(...ints) : null, location: a.location || "", symptoms: a.symptoms || [], triggers: a.triggers || [],
    helped: "", note: a.log.filter(x => x.type === "note").map(x => x.text).join("; "), log: a.log,
  };
  commit(p => { p.episodes[id] = e; p.active = null; }, { render: false });
  document.body.classList.remove("dimbody");
  toast("Gute Besserung! Gespeichert");
  go(`verlauf/${id}/fertig`);
}

// ---------- special tools ----------
const breath = { running: false, rounds: 0, phase: 0, timer: null };
const roundsText = () => `${breath.rounds} ${breath.rounds === 1 ? "Runde" : "Runden"}`;
const TOOLS = {
  breathing(a) {
    // 4 s in, 4 s hold, 6 s out – a longer out-breath calms the body.
    // The exercise state lives outside the screen, so tapping something else (= redraw) doesn't stop it.
    const PH = [["Einatmen", 4000, 1], ["Halten", 4000, 1], ["Ausatmen", 6000, 0.55]];
    const orb = h("div", { class: "orb", style: `--s:${breath.running ? PH[breath.phase][2] : 0.55}` }, h("span", { text: breath.running ? PH[breath.phase][0] : "Bereit?" }));
    const count = h("div", { class: "count", text: breath.running ? roundsText() : "Folge dem Kreis: ein – halten – aus" });
    const step = i => {
      const o = document.querySelector(".breath .orb");
      if (!breath.running || !o) { breath.running = false; return; }
      const [label, ms, s] = PH[i];
      breath.phase = i;
      o.style.setProperty("--d", ms + "ms"); o.style.setProperty("--s", s); o.firstChild.textContent = label;
      if (i === 2) breath.rounds++;
      breath.timer = setTimeout(() => { const c = document.querySelector(".breath .count"); if (c) c.textContent = roundsText(); step((i + 1) % 3); }, ms);
    };
    const btn = h("button", { class: "btn cond wide", onclick: () => {
      if (!breath.running) { Object.assign(breath, { running: true, rounds: 0 }); btn.textContent = "Fertig"; step(0); }
      else {
        breath.running = false; clearTimeout(breath.timer); btn.textContent = "Nochmal starten";
        orb.style.setProperty("--s", .55); orb.firstChild.textContent = "Gut gemacht";
        if (breath.rounds) log({ type: "tool", text: `Atemübung: ${roundsText()}` });
      }
    } }, breath.running ? "Fertig" : "Atem-Begleiter starten");
    return h("div", { class: "card" }, h("h2", { text: "Atem-Begleiter" }),
      h("div", { class: "breath" }, orb, count), btn,
      h("details", null, h("summary", { text: "5-4-3-2-1: zurück ins Hier und Jetzt" }),
        h("ol", { class: "steps", style: "margin-top:8px" }, ["5 Dinge, die du siehst", "4 Dinge, die du spürst", "3 Dinge, die du hörst", "2 Dinge, die du riechst", "1 Sache, die du schmeckst"].map(t => h("li", { text: t })))));
  },
  seizure(a) {
    const end = a.log.find(x => x.type === "tool" && x.key === "seizure-end");
    const card = h("div", { class: "card seizure", "data-seizure": end ? null : a.start },
      h("h2", { text: end ? "Anfall vorbei" : "Anfall-Timer" }),
      end ? h("p", { text: end.text })
        : [h("div", { class: "clock", "data-mmss": a.start, text: mmss(Date.now() - a.start) }),
          h("p", { class: "note center", text: "Dauert der Anfall länger als 5 Minuten: sofort 144 anrufen." }),
          h("div", { class: "row" },
            h("button", { class: "btn ok grow", onclick: () => log({ type: "tool", key: "seizure-end", text: `Krampfphase vorbei nach ${mmss(Date.now() - a.start)} min` }) }, "Krampfen hat aufgehört"),
            h("a", { class: "btn danger", href: "tel:144" }, icon("phone"), "144"))]);
    return card;
  },
  peakflow(a) {
    const best = S.p.goals.peakflowBest;
    const l = last(a, x => x.type === "measure" && x.key === "peakflow");
    const inp = h("input", { type: "number", inputmode: "numeric", min: 50, max: 900, placeholder: "l/min", "aria-label": "Peak-Flow in l/min" });
    return h("div", { class: "card" }, h("h2", { text: "Peak-Flow messen" }),
      h("form", { class: "addrow", novalidate: true, onsubmit: e => { e.preventDefault(); const n = Math.round(Number(inp.value.replace(",", "."))); if (!(n >= 50 && n <= 900)) { toast("Bitte einen Wert zwischen 50 und 900 eingeben"); return; } log({ type: "measure", key: "peakflow", v: n }, "Peak-Flow gespeichert"); } },
        inp, h("button", { class: "btn" }, "Speichern")),
      l ? h("p", { class: "note", text: `Zuletzt ${l.v} l/min um ${hhmm(l.t)}` }) : null,
      l && best ? zone(l.v, best) : !best ? h("p", { class: "note" }, "Mit deinem Bestwert zeigt Lindra die Ampel deines Notfallplans (", h("a", { href: "#/einstellungen/eintraege", text: "eintragen" }), ").") : null);
  },
  glucose(a) {
    const l = last(a, x => x.type === "measure" && x.key === "glucose");
    const inp = h("input", { type: "number", inputmode: "numeric", min: 10, max: 600, placeholder: "mg/dl", "aria-label": "Blutzucker in mg/dl" });
    const level = v => v < 54 ? ["r", "Unter 54 mg/dl – deutlicher Unterzucker"] : v < 70 ? ["y", "Unter 70 mg/dl – Unterzucker"] : ["g", "70 mg/dl oder mehr – nicht mehr im Unterzucker-Bereich"];
    const recheck = a.recheckAt && a.recheckAt > Date.now();
    return h("div", { class: "card" }, h("h2", { text: "Blutzucker" }),
      h("form", { class: "addrow", novalidate: true, onsubmit: e => { e.preventDefault(); const n = Math.round(Number(inp.value.replace(",", "."))); if (!(n >= 10 && n <= 600)) { toast("Bitte einen Wert zwischen 10 und 600 eingeben"); return; } log({ type: "measure", key: "glucose", v: n }, "Wert gespeichert"); } },
        inp, h("button", { class: "btn" }, "Speichern")),
      l ? h("div", { class: "zone " + level(l.v)[0], text: `${l.v} mg/dl um ${hhmm(l.t)} · ${level(l.v)[1]}` }) : null,
      recheck ? h("div", { class: "info" }, "Erneut messen in ", h("b", { "data-countdown": a.recheckAt, text: mmss(a.recheckAt - Date.now()) }), " min")
        : h("button", { class: "btn wide", onclick: () => { commit(() => (a.recheckAt = Date.now() + 15 * 60000)); toast("Ich erinnere dich in 15 Minuten"); } }, icon("clock"), "In 15 Minuten erinnern"));
  },
};
