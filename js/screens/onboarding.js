// First run / new profile: welcome → name → conditions → daily tracking → PIN → emergency pass → done.
import { h, toast, uid, plural } from "../util.js";
import { icon } from "../icons.js";
import { CONDITIONS, TRACKERS, getCondition, condStyle, suggestedTrackers } from "../conditions.js";
import * as store from "../store.js";
import { S, login, go, commit } from "../state.js";
import { pinPad, sw } from "../ui.js";
import { startRestore } from "./login.js";
import { createDemo, DEMO_PIN } from "../demo.js";

const COLORS = ["#2f7fa6", "#7457b8", "#c75b3f", "#1f7f86", "#b8466f", "#3f5bb5", "#a8661a", "#4f7d4f"];
let ob = null;

function fresh() {
  const legacy = store.profiles().length ? null : store.readLegacy();
  return {
    step: 0, name: "", color: COLORS[0], conditions: new Set(legacy ? ["kidney"] : []), custom: [],
    trackers: null, pin1: null, remember: true, legacy, migrated: null, creating: false,
  };
}

export function render(root, sub) {
  if (!ob || sub === "neu") { ob = fresh(); if (sub === "neu") { history.replaceState(null, "", "#/start"); } }
  const steps = [welcome, who, conditions, tracking, pin, sos, done];
  const total = steps.length - 1;
  root.className = "wrap bare";
  root.replaceChildren(h("div", { class: "ob" },
    ob.step > 0 && ob.step < total ? h("div", { class: "progress", "aria-hidden": "true" }, Array.from({ length: total - 1 }, (_, i) => h("i", { class: i < ob.step ? "on" : "" }))) : null,
    steps[ob.step]()));
  window.scrollTo(0, 0);
}
const next = () => { ob.step++; render(document.getElementById("app")); };
const prev = () => { ob.step--; render(document.getElementById("app")); };
const backBtn = () => h("button", { class: "back", type: "button", onclick: prev }, icon("arrowLeft"), "Zurück");

function welcome() {
  const hasProfiles = store.profiles().length > 0;
  return h("div", { class: "stack", style: "gap:22px" },
    h("div", { class: "hero" },
      h("div", { class: "logo" }, icon("leaf", "ico logo-ico"), ),
      h("div", { class: "wordmark", text: "Lindra" }),
      h("p", { class: "lead", text: "Dein ruhiger Begleiter bei Anfällen, Attacken und Schüben." })),
    ob.legacy ? h("div", { class: "info" },
      h("b", { text: "Dein Nierenstein-Tagebuch wurde gefunden. " }),
      `${plural(ob.legacy.attacks.length, "Eintrag", "Einträge")} und ${plural(Object.keys(ob.legacy.water).length, "Trinktag", "Trinktage")} werden in dein neues Profil übernommen.`) : null,
    h("div", { class: "points" },
      point("spark", "Nur das, was dich betrifft", "Du wählst deine Anfallsarten, Lindra passt sich an."),
      point("heart", "Hilfe im akuten Moment", "Timer, Plan, Medikamente und Notfallnummern mit einem Tipp."),
      point("file", "Bericht für den Arzt", "Muster erkennen und als PDF teilen.")),
    h("div", { class: "privacy" }, icon("shield"),
      h("span", null, h("b", { text: "Deine Daten bleiben bei dir. " }), "Alles wird mit deiner PIN verschlüsselt auf diesem Gerät gespeichert – ohne Konto, ohne Server.")),
    h("div", { class: "actions" },
      h("button", { class: "btn primary big", onclick: next }, "Los geht's"),
      restoreButton(),
      // hidden while an old diary waits to be taken over, so nobody skips that by accident
      ob.legacy ? null : h("button", { class: "btn ghost wide", type: "button", onclick: async e => {
        e.currentTarget.disabled = true; e.currentTarget.textContent = "Beispiel wird angelegt …";
        const r = await createDemo(); ob = null; login(r);
        toast(`Beispielprofil mit erfundenen Daten – PIN ${DEMO_PIN}`, 5000); go("heute");
      } }, icon("spark"), "Mit Beispieldaten ausprobieren"),
      hasProfiles ? h("a", { class: "btn ghost", href: "#/login" }, "Zurück zur Anmeldung") : null));
}

// new phone: bring back a profile from a backup file instead of starting fresh
function restoreButton() {
  const file = h("input", { type: "file", accept: ".json,application/json", hidden: true, onchange: async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try { const o = JSON.parse(await f.text()); if (!store.isBackup(o)) throw 0; ob = null; startRestore(o); }
    catch { toast("Das ist keine Lindra-Sicherung"); }
  } });
  return h("div", null, h("button", { class: "btn ghost wide", type: "button", onclick: () => file.click() }, icon("upload"), "Ich habe eine Sicherung"), file);
}
const point = (ic, t, s) => h("div", { class: "point" }, h("div", { class: "pi" }, icon(ic)), h("div", null, h("b", { text: t }), h("span", { text: s })));

function who() {
  const input = h("input", { type: "text", value: ob.name, maxlength: 40, placeholder: "Vorname oder Spitzname", autocomplete: "given-name", "aria-label": "Dein Name" });
  const go_ = () => { const v = input.value.trim(); if (!v) { input.focus(); toast("Wie dürfen wir dich nennen?"); return; } ob.name = v; next(); };
  input.addEventListener("keydown", e => { if (e.key === "Enter") go_(); });
  setTimeout(() => input.focus(), 50);
  const colors = h("div", { class: "colors", role: "group", "aria-label": "Farbe" }, COLORS.map(c =>
    h("button", { type: "button", style: `--av:${c}`, "aria-pressed": String(ob.color === c), "aria-label": "Farbe " + c,
      onclick: e => { ob.color = c; e.currentTarget.parentNode.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === e.currentTarget))); } })));
  return h("div", { class: "stack", style: "gap:22px" }, backBtn(),
    h("h1", { text: "Wie heißt du?" }),
    h("p", { class: "lead", text: "Nur für die Begrüßung und deinen Arztbericht. Auf einem Gerät können mehrere Personen ein eigenes Profil haben." }),
    input,
    h("div", { class: "stack" }, h("span", { class: "label", text: "Deine Farbe" }), colors),
    h("button", { class: "btn primary big", onclick: go_ }, "Weiter"));
}

function conditions() {
  const tile = (id, c) => h("button", {
    type: "button", class: "tile", style: condStyle(c), "aria-pressed": String(ob.conditions.has(id)),
    onclick: e => { ob.conditions.has(id) ? ob.conditions.delete(id) : ob.conditions.add(id); e.currentTarget.setAttribute("aria-pressed", String(ob.conditions.has(id))); ob.trackers = null; },
  }, h("span", { class: "tick" }, icon("check")), h("span", { class: "ti" }, icon(c.icon)), h("b", { text: c.name }), h("span", { text: c.hint }));
  const customs = h("div", { class: "tiles" });
  const drawCustoms = () => customs.replaceChildren(...ob.custom.map(c => tile(c.id, getCondition({ custom: ob.custom }, c.id))));
  drawCustoms();
  const add = h("form", { class: "addrow", onsubmit: e => {
    e.preventDefault(); const inp = e.currentTarget.elements[0]; const name = inp.value.trim(); if (!name) return;
    const c = { id: "c-" + uid(), name }; ob.custom.push(c); ob.conditions.add(c.id); inp.value = ""; drawCustoms(); ob.trackers = null;
  } }, h("input", { type: "text", maxlength: 40, placeholder: "Andere, z. B. Gallenkolik", "aria-label": "Eigene Anfallsart" }), h("button", { class: "btn" }, "Hinzufügen"));
  return h("div", { class: "stack", style: "gap:18px" }, backBtn(),
    h("h1", { text: "Welche Anfälle oder Beschwerden betreffen dich?" }),
    h("p", { class: "lead", text: "Wähle alles, was zutrifft. Lindra zeigt dir dann nur das, was du wirklich brauchst. Das lässt sich später jederzeit ändern." }),
    h("div", { class: "tiles" }, Object.entries(CONDITIONS).map(([id, c]) => tile(id, { id, ...c }))),
    customs,
    h("details", null, h("summary", { text: "Etwas anderes? Eigene Anfallsart anlegen" }), add),
    h("button", { class: "btn primary big", onclick: () => { if (!ob.conditions.size) { toast("Wähle mindestens eine Anfallsart"); return; } next(); } }, "Weiter"));
}

function tracking() {
  const p = { custom: ob.custom };
  if (!ob.trackers) ob.trackers = new Set(suggestedTrackers([...ob.conditions], p));
  const suggested = new Set(suggestedTrackers([...ob.conditions], p));
  const order = Object.keys(TRACKERS).sort((a, b) => suggested.has(b) - suggested.has(a));
  return h("div", { class: "stack", style: "gap:18px" }, backBtn(),
    h("h1", { text: "Was möchtest du täglich festhalten?" }),
    h("p", { class: "lead", text: "Ein paar Sekunden am Tag – daraus erkennt Lindra später Muster. Vorgeschlagen ist, was zu deinen Anfallsarten passt." }),
    h("div", { class: "card", style: "gap:4px" }, order.map(k => sw({
      label: h("span", null, TRACKERS[k].name, suggested.has(k) ? h("span", { class: "tag", style: "margin-left:8px", text: "empfohlen" }) : null),
      hint: TRACKERS[k].hint, checked: ob.trackers.has(k),
      onChange: on => (on ? ob.trackers.add(k) : ob.trackers.delete(k)),
    }))),
    h("button", { class: "btn primary big", onclick: next }, "Weiter"));
}

function pin() {
  const first = !ob.pin1;
  return h("div", { class: "stack", style: "gap:16px;justify-items:center;text-align:center" },
    h("div", { style: "justify-self:start" }, first ? backBtn() : h("button", { class: "back", type: "button", onclick: () => { ob.pin1 = null; render(document.getElementById("app")); } }, icon("arrowLeft"), "Andere PIN")),
    h("div", { class: "logo", style: "width:64px;height:64px;border-radius:20px" }, icon("lock")),
    h("h1", { text: first ? "Lege deine PIN fest" : "PIN wiederholen" }),
    h("p", { class: "lead", text: first ? "4 bis 8 Ziffern. Damit meldest du dich an – und damit werden deine Daten verschlüsselt." : "Zur Sicherheit noch einmal." }),
    pinPad({
      okLabel: first ? "Weiter" : "OK",
      onSubmit: async p => {
        if (first) { ob.pin1 = p; render(document.getElementById("app")); return true; }
        if (p !== ob.pin1) { ob.pin1 = null; setTimeout(() => render(document.getElementById("app")), 900); return "Die PINs stimmen nicht überein – bitte neu festlegen"; }
        await create(p); return true;
      },
    }),
    !first ? h("div", { class: "card", style: "width:100%;text-align:left;gap:6px" },
      sw({ label: "Auf diesem Gerät angemeldet bleiben", hint: "Empfohlen auf deinem eigenen Handy. Die PIN brauchst du dann erst nach dem Abmelden.", checked: ob.remember, onChange: v => (ob.remember = v) }),
      h("p", { class: "note", text: "Wichtig: Ohne PIN lassen sich die Daten nicht wiederherstellen. Merk sie dir gut oder mach regelmäßig eine Sicherung." })) : null);
}

async function create(pinCode) {
  const data = store.newProfileData({ name: ob.name, color: ob.color, conditions: [...ob.conditions], custom: ob.custom, trackers: [...ob.trackers] });
  if (ob.legacy) ob.migrated = store.applyLegacy(data, ob.legacy);
  const { id, key } = await store.createProfile(data, pinCode, ob.remember);
  // only remove the old plain-text diary once the encrypted copy can be read back
  if (ob.legacy) {
    try { const check = await store.unlock(id, pinCode); if (Object.keys(check.data.episodes).length >= ob.migrated.attacks) store.clearLegacy(); } catch { /* keep the old data */ }
  }
  login({ id, key, data });
  ob.step++; render(document.getElementById("app"));
}

function sos() {
  const s = S.p.sos;
  const f = {};
  const field = (k, label, attrs) => h("label", { class: "field" }, h("span", { text: label }), (f[k] = h(attrs.tag || "input", { ...attrs, tag: null, value: s[k] || "" })));
  return h("div", { class: "stack", style: "gap:18px" },
    h("div", { class: "logo", style: "width:64px;height:64px;border-radius:20px;background:var(--alert)" }, icon("sos")),
    h("h1", { text: "Notfallpass – damit andere helfen können" }),
    h("p", { class: "lead", text: "Wenn du selbst nicht reagieren kannst, sehen Helfer:innen hier ohne PIN, was zu tun ist – etwa bei einem Krampfanfall oder Unterzucker. Du entscheidest, was drinsteht." }),
    h("div", { class: "card" },
      field("contactName", "Notfallkontakt", { type: "text", maxlength: 60, placeholder: "z. B. Max (Sohn)" }),
      field("contactPhone", "Telefonnummer", { type: "tel", maxlength: 30, placeholder: "+43 …", inputmode: "tel" }),
      field("info", "Wichtige Infos", { tag: "textarea", maxlength: 400, placeholder: "z. B. Allergien, Blutgruppe, Notfallmedikament, Ärztin" }),
      h("p", { class: "note", text: "Diese Angaben liegen absichtlich unverschlüsselt auf dem Gerät, damit sie im Notfall lesbar sind. Deine Tagebuch-Einträge bleiben verschlüsselt." })),
    h("button", { class: "btn primary big", onclick: () => {
      commit(p => { p.sos = { enabled: true, showName: true, contactName: f.contactName.value.trim(), contactPhone: f.contactPhone.value.trim(), info: f.info.value.trim() }; }, { render: false });
      next();
    } }, "Notfallpass einschalten"),
    h("button", { class: "btn ghost", onclick: next }, "Später"));
}

function done() {
  const m = ob.migrated;
  const list = S.p.conditions.map(id => getCondition(S.p, id));
  return h("div", { class: "stack", style: "gap:20px" },
    h("div", { class: "hero" },
      h("div", { class: "logo", style: "background:var(--ok)" }, icon("check")),
      h("h1", { text: `Alles bereit, ${S.p.name}!` }),
      h("p", { class: "lead", text: "Lindra ist jetzt auf dich eingestellt." })),
    h("div", { class: "card", style: "gap:10px" },
      h("span", { class: "label", text: "Deine Anfallsarten" }),
      h("div", { class: "chips" }, list.map(c => h("span", { class: "tag", style: `${condStyle(c)};background:var(--cs);color:var(--c);font-size:.9rem;padding:6px 12px`, text: c.name })))),
    m ? h("div", { class: "info", text: `Aus dem Nierenstein-Tagebuch übernommen: ${plural(m.attacks, "Eintrag", "Einträge")} und ${plural(m.days, "Trinktag", "Trinktage")}.` }) : null,
    h("div", { class: "privacy" }, icon("lock"), h("span", { text: "Verschlüsselt gespeichert mit AES-256. Ohne deine PIN kann niemand die Einträge lesen." })),
    h("button", { class: "btn primary big", onclick: () => { ob = null; go("heute"); } }, "Zu meinem Tagebuch"));
}

export const reset = () => (ob = null);
