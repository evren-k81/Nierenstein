// Emergency pass: readable WITHOUT login, for helpers. Shows what to do per condition, numbers to call,
// and for epilepsy a seizure timer whose recording waits for the person's next login.
import { h, mount, toast, mmss } from "../util.js";
import { icon } from "../icons.js";
import { CONDITIONS, condStyle, EMERGENCY } from "../conditions.js";
import { S, go } from "../state.js";
import * as store from "../store.js";

const HELPER = "lindra.helper"; // running helper timer survives a reload

export function render(root, id, extra) {
  root.className = "wrap bare"; root.style.cssText = "";
  const all = store.allSos();
  if (!id) {
    if (all.length === 1) { go("notfall/" + all[0].id); return; }
    return mount(root, h("div", { class: "sos" },
      h("a", { class: "back", href: S.p ? "#/einstellungen" : "#/login" }, icon("arrowLeft"), "Zurück"),
      h("h1", { text: "Notfallpass" }),
      all.length ? h("div", { class: "menu" }, all.map(x => h("a", { href: "#/notfall/" + x.id }, h("span", { class: "mi", style: "background:var(--alert-soft);color:var(--alert)" }, icon("sos")),
        h("span", null, h("b", { text: x.sos.name || "Notfallpass" }), h("span", { text: x.sos.conditions.map(c => c.name).join(", ") })), h("span", { class: "chev", text: "›" }))))
        : h("p", { class: "note", text: "Auf diesem Gerät ist kein Notfallpass eingeschaltet." }),
      callBox()));
  }
  const entry = all.find(x => x.id === id);
  if (!entry) { go("notfall"); return; }
  mount(root, extra === "timer" ? timer(id, entry.sos) : pass(id, entry.sos));
}

const callBox = () => h("a", { class: "call144", href: "tel:" + EMERGENCY.ambulance, style: "background:var(--alert);color:#fff" }, icon("phone"), "Rettung 144 anrufen");

function pass(id, s) {
  const conds = s.conditions.map(c => ({ ...c, def: CONDITIONS[c.id] }));
  const hasSeizure = conds.some(c => c.def?.tool === "seizure");
  return h("div", { class: "sos" },
    h("a", { class: "back", href: S.p ? "#/einstellungen/notfallpass" : "#/login" }, icon("arrowLeft"), S.p ? "Zurück" : "Zur Anmeldung"),
    h("section", { class: "head" },
      h("div", { class: "row" }, icon("sos"), h("b", { text: "NOTFALLPASS" })),
      h("h1", { text: s.name ? s.name : "Notfallinformationen" }),
      h("p", { text: "Bekannte Anfallsarten: " + conds.map(c => c.name).join(", ") }),
      h("a", { class: "call144", href: "tel:" + EMERGENCY.ambulance }, icon("phone"), "Rettung 144 anrufen")),
    hasSeizure ? h("a", { class: "btn big", style: condStyle({ color: CONDITIONS.epilepsy.color, soft: CONDITIONS.epilepsy.soft }) + ";background:var(--c);color:#fff", href: `#/notfall/${id}/timer` }, icon("clock"), "Anfall-Timer starten") : null,
    s.contactPhone ? h("div", { class: "card" }, h("span", { class: "label", text: "Notfallkontakt" }),
      h("div", { class: "between" }, h("b", { text: s.contactName || s.contactPhone }),
        h("a", { class: "btn primary", href: "tel:" + s.contactPhone.replace(/[^\d+]/g, "") }, icon("phone"), "Anrufen"))) : null,
    s.info ? h("div", { class: "card" }, h("span", { class: "label", text: "Wichtige Infos" }), h("p", { style: "white-space:pre-wrap", text: s.info })) : null,
    ...conds.filter(c => c.def?.helper?.length).map(c => h("div", { class: "card", style: condStyle(c.def) },
      h("div", { class: "row" }, h("span", { class: "ti", style: "color:var(--c)" }, icon(c.def.icon)), h("h2", { text: "So hilfst du bei: " + c.name })),
      h("ol", { class: "steps" }, c.def.helper.map(t => h("li", { text: t }))))),
    h("p", { class: "note center", text: "Gesundheitsberatung 1450 · erstellt mit Lindra" }));
}

function timer(id, s) {
  let run = null; try { run = JSON.parse(localStorage.getItem(HELPER)); } catch {}
  if (!run || run.id !== id) { run = { id, start: Date.now() }; localStorage.setItem(HELPER, JSON.stringify(run)); }
  const steps = CONDITIONS.epilepsy.helper;
  const done = new Set();
  return h("div", { class: "sos", style: condStyle(CONDITIONS.epilepsy) },
    h("section", { class: "card seizure", "data-seizure": run.start },
      h("span", { class: "label", text: "Anfall läuft seit" }),
      h("div", { class: "clock", "data-mmss": run.start, text: mmss(Date.now() - run.start) }),
      h("p", { class: "note center", text: "Länger als 5 Minuten: sofort 144 anrufen." }),
      h("a", { class: "btn danger big", href: "tel:" + EMERGENCY.ambulance }, icon("phone"), "144 anrufen")),
    h("div", { class: "card" }, h("h2", { text: "Was du jetzt tust" }),
      h("div", { class: "stack" }, steps.map(t => h("button", { class: "check", type: "button", "aria-pressed": "false",
        onclick: e => { done.has(t) ? done.delete(t) : done.add(t); e.currentTarget.setAttribute("aria-pressed", String(done.has(t))); e.currentTarget.firstChild.textContent = done.has(t) ? "✓" : ""; } },
        h("i"), h("span", { text: t }))))),
    h("button", { class: "btn ok big", onclick: () => {
      const end = Date.now();
      store.addPending(id, { cond: "epilepsy", start: run.start, end, note: `Krampfphase ${mmss(end - run.start)} min, aufgezeichnet von einer Helferin/einem Helfer`, log: [{ t: end, type: "tool", key: "seizure-end", text: `Krampfphase vorbei nach ${mmss(end - run.start)} min` }] });
      localStorage.removeItem(HELPER);
      toast(`Gespeichert: ${mmss(end - run.start)} min. ${s.name || "Die Person"} sieht es beim nächsten Anmelden.`, 4000);
      go("notfall/" + id);
    } }, icon("check"), "Anfall ist vorbei"),
    h("button", { class: "btn ghost", onclick: () => { localStorage.removeItem(HELPER); go("notfall/" + id); } }, "Abbrechen"));
}
