// "Heute": start buttons for the person's own conditions + the daily trackers they chose.
import { h, mount, toast, greeting, fmtDay, liters, num, mmss, fmtDate, plural, dayKey } from "../util.js";
import { icon } from "../icons.js";
import { TRACKERS, STRESS, SLOTS, getCondition, activeConditions, condStyle } from "../conditions.js";
import { S, commit, go, today, episodes } from "../state.js";
import { topBar, bottomNav, liveBar, profileButton, redFlags } from "../ui.js";
import { freeDays } from "../domain.js";
import * as store from "../store.js";

export function startEpisode(cond) {
  if (S.p.active) { toast("Es läuft bereits ein Eintrag"); go("anfall"); return; }
  commit(p => { p.active = { cond, start: Date.now(), location: "", symptoms: [], triggers: [], log: [] }; }, { render: false });
  go("anfall");
}

export function render(root) {
  const p = S.p, conds = activeConditions(p);
  root.className = "wrap";
  mount(root, 
    topBar({ title: `${greeting()}, ${p.name}`, sub: fmtDay(Date.now()), right: profileButton() }),
    liveBar(),
    p.demo ? h("div", { class: "info" }, h("b", { text: "Beispielprofil: " }), "Alle Einträge sind erfunden. Löschen unter Verwaltung → Profil & Sicherheit.") : null,
    pendingCard(),
    h("section", { class: "stack", "aria-label": "Anfall starten" },
      h("span", { class: "label", text: p.active ? "Deine Anfallsarten" : "Geht es los? Antippen zum Starten" }),
      h("div", { class: "starts" }, conds.map(startCard))),
    p.trackers.length ? h("section", { class: "trackers", "aria-label": "Heute festhalten" },
      h("span", { class: "label", text: "Heute festhalten" }),
      ...p.trackers.map(k => TRACKER_VIEWS[k]?.()).filter(Boolean)) : null,
    help(conds),
    bottomNav("heute"));
}

function startCard(c) {
  const list = episodes(c.id), free = freeDays(list), running = S.p.active?.cond === c.id;
  const sub = running ? "Läuft gerade" : free == null ? "Noch kein Eintrag" : free === 0 ? "Letzter Eintrag heute" : `Seit ${plural(free, "Tag", "Tagen")} ohne ${c.word}`;
  return h("button", { class: "start", style: condStyle(c), onclick: () => (running ? go("anfall") : startEpisode(c.id)) },
    h("span", { class: "si" }, icon(c.icon)),
    h("span", null, h("b", { text: c.name }), h("span", { text: sub })),
    h("span", { class: "go", text: running ? "Öffnen" : "Starten" }));
}

// records a helper made with the emergency pass while nobody was logged in
function pendingCard() {
  const rec = store.pending(S.id);
  if (!rec.length) return null;
  return h("div", { class: "card tint", style: condStyle(getCondition(S.p, rec[0].cond)) },
    h("h2", { text: rec.length === 1 ? "Ein Anfall wurde für dich aufgezeichnet" : `${rec.length} Anfälle wurden für dich aufgezeichnet` }),
    h("p", { class: "note", text: "Jemand hat über deinen Notfallpass den Anfall-Timer benutzt:" }),
    h("ul", { style: "margin:0;padding-left:20px" }, rec.map(r => h("li", { text: `${fmtDate(r.start)} – Dauer ${mmss(r.end - r.start)} min` }))),
    h("div", { class: "row" },
      h("button", { class: "btn cond", onclick: () => {
        commit(p => rec.forEach(r => {
          const id = "e-" + r.start;
          p.episodes[id] = { id, cond: r.cond, start: r.start, end: r.end, intensity: null, location: "", symptoms: r.symptoms || [], triggers: [], helped: "", note: "Vom Notfallpass aufgezeichnet" + (r.note ? ": " + r.note : ""), log: r.log || [] };
        }));
        store.clearPending(S.id); toast("Ins Tagebuch übernommen");
      } }, "Ins Tagebuch übernehmen"),
      h("button", { class: "btn ghost", onclick: () => { store.clearPending(S.id); go("heute"); } }, "Verwerfen")));
}

const d = () => S.p.daily[today()] || {};
const setDay = fn => commit(p => fn((p.daily[today()] ||= {})));

const TRACKER_VIEWS = {
  water() {
    const g = d().water || 0, goal = S.p.goals.waterMl || 2500, goalG = Math.ceil(goal / 250);
    return h("div", { class: "card", style: "--c:var(--water)" },
      h("div", { class: "tk-head" }, h("span", { class: "label", text: "Getrunken" }), h("span", { class: "note", text: g >= goalG ? "Ziel erreicht – super!" : `noch ${liters((goalG - g) * 250)} l` })),
      h("div", { class: "big-num" }, liters(g * 250), h("small", { text: ` von ${liters(goal).replace(/0$/, "")} Liter` })),
      h("div", { class: "glasses", "aria-hidden": "true" }, Array.from({ length: Math.max(g, goalG) }, (_, i) => h("i", { class: "glass " + (i < g ? "full" : "goal") }))),
      h("div", { class: "row" },
        h("button", { class: "btn primary grow", onclick: () => setDay(x => (x.water = Math.min(40, (x.water || 0) + 1))) }, "+ 1 Glas (250 ml)"),
        h("button", { class: "btn", "aria-label": "Ein Glas abziehen", onclick: () => setDay(x => (x.water = Math.max(0, (x.water || 0) - 1))) }, "− 1")));
  },
  sleep() {
    const v = d().sleep;
    const set = n => setDay(x => (x.sleep = Math.max(0, Math.min(14, n))));
    return h("div", { class: "card" },
      h("div", { class: "tk-head" }, h("span", { class: "label", text: "Schlaf letzte Nacht" }), v == null ? h("span", { class: "note", text: "noch nicht eingetragen" }) : h("span", { class: "note", text: "gespeichert" })),
      h("div", { class: "stepper" },
        h("button", { type: "button", "aria-label": "Weniger", onclick: () => set((v ?? 7) - 0.5) }, "−"),
        h("output", { text: v == null ? "– h" : num(v) + " h" }),
        h("button", { type: "button", "aria-label": "Mehr", onclick: () => set((v ?? 6.5) + 0.5) }, "+"),
        v == null ? h("button", { class: "btn small", onclick: () => set(7) }, "7 h") : null));
  },
  stress() {
    const v = d().stress;
    return h("div", { class: "card" },
      h("span", { class: "label", text: "Stress heute" }),
      h("div", { class: "scale" }, STRESS.map((w, i) => h("button", { type: "button", "aria-pressed": String(v === i + 1), onclick: () => setDay(x => (x.stress = x.stress === i + 1 ? undefined : i + 1)) }, h("b", { text: i + 1 }), w))));
  },
  peakflow() {
    const v = d().peakflow, best = S.p.goals.peakflowBest;
    const inp = h("input", { type: "number", inputmode: "numeric", min: 50, max: 900, placeholder: "z. B. 420", "aria-label": "Peak-Flow in l/min", value: v ?? "" });
    return h("div", { class: "card" },
      h("div", { class: "tk-head" }, h("span", { class: "label", text: "Peak-Flow heute" }), best ? h("span", { class: "note", text: `Bestwert ${best}` }) : h("a", { class: "note", href: "#/einstellungen/eintraege", text: "Bestwert eintragen" })),
      h("form", { class: "addrow", novalidate: true, onsubmit: e => { e.preventDefault(); const n = Math.round(Number(inp.value.replace(",", "."))); if (!(n >= 50 && n <= 900)) { toast("Bitte einen Wert zwischen 50 und 900 eingeben"); return; } setDay(x => (x.peakflow = n)); toast("Peak-Flow gespeichert"); } },
        inp, h("button", { class: "btn" }, "Speichern")),
      v && best ? zone(v, best) : null);
  },
  cycle() {
    const v = !!d().cycle;
    return h("div", { class: "card" },
      h("label", { class: "switch" }, h("span", null, "Heute Periode", h("small", { text: "Hilft, Zusammenhänge mit deinem Zyklus zu sehen" })),
        h("input", { type: "checkbox", role: "switch", checked: v, onchange: e => setDay(x => (x.cycle = e.target.checked || undefined)) })));
  },
  meds() {
    const meds = S.p.meds;
    if (!meds.length) return h("div", { class: "card" }, h("span", { class: "label", text: "Tabletten heute" }),
      h("p", { class: "note", text: "Trag deine Dauermedikation ein, dann kannst du hier jeden Tag abhaken." }),
      h("a", { class: "btn", href: "#/einstellungen/medikamente" }, icon("plus"), "Dauermedikation eintragen"));
    const taken = d().meds || {};
    const slots = SLOTS.filter(s => meds.some(m => m.slots?.includes(s)));
    return h("div", { class: "card" },
      h("div", { class: "tk-head" }, h("span", { class: "label", text: "Tabletten heute" }),
        h("span", { class: "note", text: `${Object.keys(taken).length} von ${meds.reduce((n, m) => n + (m.slots?.length || 0), 0)}` })),
      h("div", { class: "stack" }, slots.flatMap(s => meds.filter(m => m.slots?.includes(s)).map(m => {
        const k = m.id + "@" + s, t = taken[k];
        return h("button", { type: "button", class: "medslot", "aria-pressed": String(!!t), onclick: () => setDay(x => { x.meds ||= {}; if (x.meds[k]) delete x.meds[k]; else x.meds[k] = Date.now(); }) },
          h("i", { text: t ? "✓" : "" }), h("span", null, h("b", { text: m.name }), h("br"), h("small", { text: s + (m.note ? " · " + m.note : "") })),
          h("small", { text: t ? new Date(t).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" }) : "" }));
      }))));
  },
};

// traffic light relative to the personal best (as in common asthma action plans: ≥80 % / 50–79 % / <50 %)
export function zone(v, best) {
  const pct = Math.round((v / best) * 100);
  const z = pct >= 80 ? ["g", "Grüner Bereich"] : pct >= 50 ? ["y", "Gelber Bereich – Notfallplan beachten"] : ["r", "Roter Bereich – Notfallplan, im Zweifel 144"];
  return h("div", { class: "zone " + z[0], text: `${pct} % deines Bestwerts · ${z[1]}` });
}

function help(conds) {
  const withFlags = conds.filter(c => c.redFlags.length);
  if (!withFlags.length) return null;
  return h("details", { class: "card", style: "gap:10px" },
    h("summary", { text: "Wann sofort Hilfe holen?" }),
    ...withFlags.map(c => h("div", { style: condStyle(c), class: "stack" }, h("b", { style: "color:var(--c)", text: c.name }), redFlags(c))));
}
