// "Verwaltung": everything you set up once. Each sub page is its own route (#/einstellungen/<page>).
import { h, mount, toast, uid, confirmTap, download, dayKey, plural } from "../util.js";
import { icon } from "../icons.js";
import { CONDITIONS, TRACKERS, SLOTS, getCondition, activeConditions, condStyle, planFor, suggestedTrackers } from "../conditions.js";
import { S, commit, go, logout, persist } from "../state.js";
import { topBar, avatar, chips, sw, pinPad } from "../ui.js";
import * as store from "../store.js";
import { csvRows, csvCell } from "../domain.js";

export function render(root, sub, extra) {
  root.className = "wrap bare"; root.style.cssText = "";
  const page = PAGES[sub] || index;
  mount(root, ...[page(extra)].flat().filter(Boolean));
}

const item = (href, ic, title, text) => h("a", { href }, h("span", { class: "mi" }, icon(ic)), h("span", null, h("b", { text: title }), h("span", { text })), h("span", { class: "chev", text: "›" }));
const back = (to = "#/einstellungen") => to;

function index() {
  const conds = activeConditions(S.p);
  return [
    topBar({ title: "Verwaltung", back: "#/heute" }),
    h("div", { class: "card", style: "grid-template-columns:auto 1fr;align-items:center" }, avatar(S.p, true),
      h("div", null, h("h2", { text: S.p.name }), h("p", { class: "note", text: conds.map(c => c.name).join(" · ") }))),
    h("nav", { class: "menu" },
      item("#/einstellungen/anfallsarten", "spark", "Meine Anfallsarten", "Was Lindra dir anzeigt"),
      item("#/einstellungen/plaene", "check", "Pläne & Akut-Medikamente", "Was du im Anfall abhaken willst"),
      item("#/einstellungen/medikamente", "pill", "Dauermedikation", S.p.meds.length ? plural(S.p.meds.length, "Medikament", "Medikamente") : "Täglich abhaken"),
      item("#/einstellungen/eintraege", "drop", "Tägliche Einträge & Ziele", S.p.trackers.map(k => TRACKERS[k]?.name).filter(Boolean).join(", ") || "Keine"),
      item("#/einstellungen/notfallpass", "sos", "Notfallpass", S.p.sos.enabled ? "Eingeschaltet" : "Aus"),
      item("#/einstellungen/profil", "lock", "Profil & Sicherheit", "Name, PIN, angemeldet bleiben"),
      item("#/einstellungen/daten", "download", "Daten & Sicherung", "Sichern, wiederherstellen, exportieren"),
      item("#/einstellungen/ueber", "info", "Über Lindra", "Datenschutz und Hinweise")),
    h("button", { class: "btn white wide", onclick: async () => { await logout(); go("login"); } }, icon("logout"), "Abmelden"),
  ];
}

const PAGES = {
  anfallsarten() {
    const tile = (id, c) => h("button", { type: "button", class: "tile", style: condStyle(c), "aria-pressed": String(S.p.conditions.includes(id)),
      onclick: () => {
        if (S.p.conditions.includes(id) && S.p.conditions.length === 1) { toast("Mindestens eine Anfallsart bleibt aktiv"); return; }
        if (S.p.active?.cond === id) { toast("Läuft gerade – zuerst beenden"); return; }
        commit(p => {
          p.conditions = p.conditions.includes(id) ? p.conditions.filter(x => x !== id) : [...p.conditions, id];
          suggestedTrackers([id], p).forEach(t => { if (p.conditions.includes(id) && !p.trackers.includes(t)) p.trackers.push(t); });
        });
      } }, h("span", { class: "tick" }, icon("check")), h("span", { class: "ti" }, icon(c.icon)), h("b", { text: c.name }), h("span", { text: c.hint }));
    const add = h("form", { class: "addrow", onsubmit: e => {
      e.preventDefault(); const name = e.currentTarget.elements[0].value.trim(); if (!name) return;
      const id = "c-" + uid(); commit(p => { p.custom.push({ id, name }); p.conditions.push(id); });
    } }, h("input", { type: "text", maxlength: 40, placeholder: "z. B. Gallenkolik", "aria-label": "Eigene Anfallsart" }), h("button", { class: "btn" }, "Hinzufügen"));
    return [
      topBar({ title: "Meine Anfallsarten", back: back() }),
      h("p", { class: "note", text: "Antippen zum Ein- oder Ausschalten. Ausgeschaltete Arten verschwinden vom Startbildschirm – deine Einträge bleiben erhalten." }),
      h("div", { class: "tiles" },
        Object.entries(CONDITIONS).map(([id, c]) => tile(id, { id, ...c })),
        S.p.custom.map(c => tile(c.id, getCondition(S.p, c.id)))),
      h("div", { class: "card" }, h("h2", { text: "Eigene Anfallsart" }), add),
    ];
  },
  plaene() {
    return [
      topBar({ title: "Pläne & Akut-Medikamente", back: back() }),
      h("p", { class: "note", text: "Pro Anfallsart: die Schritte zum Abhaken und die Medikamente, die du im Anfall per Knopf eintragen willst." }),
      h("div", { class: "starts" }, activeConditions(S.p).map(c => {
        const pl = planFor(S.p, c.id);
        return h("a", { class: "start", style: condStyle(c), href: "#/einstellungen/plan/" + c.id },
          h("span", { class: "si" }, icon(c.icon)), h("span", null, h("b", { text: c.name }), h("span", { text: `${plural(pl.steps.length, "Schritt", "Schritte")} · ${plural(pl.meds.length, "Medikament", "Medikamente")}` })), h("span", { class: "chev", text: "›" }));
      })),
    ];
  },
  plan(cid) {
    const c = getCondition(S.p, cid);
    if (!S.p.conditions.includes(cid) && !CONDITIONS[cid] && !S.p.custom.some(x => x.id === cid)) return index();
    const pl = planFor(S.p, cid);
    const save = fn => commit(p => { const cur = planFor(p, cid); const next = { steps: [...cur.steps], meds: [...cur.meds] }; fn(next); p.plans[cid] = next; });
    const stepInp = h("input", { type: "text", maxlength: 120, placeholder: "Neuer Schritt", "aria-label": "Neuer Schritt" });
    const medName = h("input", { type: "text", maxlength: 80, placeholder: "Name des Medikaments", "aria-label": "Name des Medikaments" });
    const medNote = h("input", { type: "text", maxlength: 160, placeholder: "Notiz, z. B. was der Arzt gesagt hat (optional)", "aria-label": "Notiz" });
    return h("div", { class: "panel", style: condStyle(c) },
      topBar({ title: c.name, sub: "Plan & Akut-Medikamente", back: "#/einstellungen/plaene" }),
      h("div", { class: "card" },
        h("h2", { text: "Mein Plan" }),
        h("p", { class: "note", text: "Wird während eines Anfalls zum Abhaken angezeigt. Am besten mit dem Arzt besprechen." }),
        h("ol", { class: "editlist" }, pl.steps.length ? pl.steps.map((s, i) => h("li", null, h("span", { text: s.text }),
          h("button", { class: "del", type: "button", "aria-label": "Nach oben", disabled: i === 0, onclick: () => save(n => { [n.steps[i - 1], n.steps[i]] = [n.steps[i], n.steps[i - 1]]; }) }, "↑"),
          h("button", { class: "del", type: "button", "aria-label": "Entfernen", onclick: () => save(n => n.steps.splice(i, 1)) }, "×"))) : h("li", null, h("span", { class: "note", text: "Noch keine Schritte." }))),
        h("form", { class: "addrow", onsubmit: e => { e.preventDefault(); const t = stepInp.value.trim(); if (t) save(n => n.steps.push({ id: uid(), text: t })); } }, stepInp, h("button", { class: "btn" }, "Hinzufügen")),
        S.p.plans[cid] && c.plan.length ? h("button", { class: "btn ghost small", onclick: e => confirmTap(e.currentTarget, "Wirklich zurücksetzen?", () => commit(p => delete p.plans[cid])) }, "Auf Vorschlag zurücksetzen") : null),
      h("div", { class: "card" },
        h("h2", { text: "Akut-Medikamente" }),
        h("p", { class: "note", text: "Erscheinen im Anfall als Knopf „genommen“ – mit Uhrzeit. Die App gibt keine Dosierungen vor." }),
        h("ul", { class: "editlist" }, pl.meds.length ? pl.meds.map((m, i) => h("li", null, h("span", null, m.name, m.note ? h("small", { text: m.note }) : null), h("span"),
          h("button", { class: "del", type: "button", "aria-label": "Entfernen", onclick: () => save(n => n.meds.splice(i, 1)) }, "×"))) : h("li", null, h("span", { class: "note", text: "Noch keine Medikamente." }))),
        h("form", { class: "stack", onsubmit: e => { e.preventDefault(); const n = medName.value.trim(); if (!n) { medName.focus(); return; } save(x => x.meds.push({ id: uid(), name: n, note: medNote.value.trim() })); toast("Gespeichert"); } },
          medName, medNote, h("button", { class: "btn" }, "Medikament hinzufügen"))));
  },
  medikamente() {
    let slots = ["morgens"];
    const name = h("input", { type: "text", maxlength: 80, placeholder: "Name", "aria-label": "Name" });
    const note = h("input", { type: "text", maxlength: 160, placeholder: "Notiz (optional)", "aria-label": "Notiz" });
    return [
      topBar({ title: "Dauermedikation", back: back() }),
      h("p", { class: "note", text: "Tabletten, die du regelmäßig nimmst. Auf „Heute“ kannst du sie abhaken – Lindra zeigt dir und deinem Arzt, wie regelmäßig das klappt." }),
      h("div", { class: "card" },
        h("ul", { class: "editlist" }, S.p.meds.length ? S.p.meds.map((m, i) => h("li", null,
          h("span", null, m.name, h("small", { text: (m.slots || []).join(", ") + (m.note ? " · " + m.note : "") })), h("span"),
          h("button", { class: "del", type: "button", "aria-label": "Entfernen", onclick: () => { commit(p => p.meds.splice(i, 1)); toast("Entfernt"); } }, "×"))) : h("li", null, h("span", { class: "note", text: "Noch nichts eingetragen." })))),
      h("form", { class: "card", onsubmit: e => {
        e.preventDefault(); const n = name.value.trim(); if (!n) { name.focus(); return; }
        if (!slots.length) { toast("Wann nimmst du es? Mindestens eine Zeit wählen"); return; }
        commit(p => { p.meds.push({ id: uid(), name: n, note: note.value.trim(), slots: SLOTS.filter(s => slots.includes(s)) }); if (!p.trackers.includes("meds")) p.trackers.push("meds"); });
        toast("Gespeichert");
      } },
        h("h2", { text: "Hinzufügen" }), name, note,
        h("div", { class: "field" }, h("span", { text: "Wann?" }), chips(SLOTS, slots, { onChange: v => (slots = v) })),
        h("button", { class: "btn primary" }, "Hinzufügen")),
    ];
  },
  eintraege() {
    const pf = h("input", { type: "number", inputmode: "numeric", min: 50, max: 900, value: S.p.goals.peakflowBest ?? "", placeholder: "z. B. 450", "aria-label": "Persönlicher Bestwert" });
    return [
      topBar({ title: "Tägliche Einträge & Ziele", back: back() }),
      h("div", { class: "card", style: "gap:4px" }, Object.entries(TRACKERS).map(([k, t]) => sw({
        label: t.name, hint: t.hint, checked: S.p.trackers.includes(k),
        onChange: on => commit(p => (p.trackers = on ? [...p.trackers, k] : p.trackers.filter(x => x !== k))),
      }))),
      S.p.trackers.includes("water") ? h("div", { class: "card" }, h("h2", { text: "Trinkziel pro Tag" }),
        h("div", { class: "seg" }, [2000, 2500, 3000, 3500].map(ml => h("button", { class: "chip", "aria-pressed": String(S.p.goals.waterMl === ml), onclick: () => commit(p => (p.goals.waterMl = ml)) }, (ml / 1000).toLocaleString("de-AT", { minimumFractionDigits: 1 }) + " l"))),
        h("p", { class: "note", text: "Bitte mit dem Arzt absprechen – bei manchen Herz- oder Nierenerkrankungen gelten andere Mengen." })) : null,
      S.p.trackers.includes("peakflow") || S.p.conditions.includes("asthma") ? h("form", { class: "card", novalidate: true, onsubmit: e => {
        e.preventDefault(); const n = pf.value === "" ? null : Math.round(Number(pf.value.replace(",", ".")));
        if (n != null && !(n >= 50 && n <= 900)) { toast("Bitte einen Wert zwischen 50 und 900 eingeben"); return; }
        commit(p => (p.goals.peakflowBest = n)); toast("Gespeichert");
      } }, h("h2", { text: "Peak-Flow-Bestwert" }),
        h("p", { class: "note", text: "Dein persönlicher Bestwert laut Asthma-Notfallplan. Damit zeigt Lindra die Ampel: grün ab 80 %, gelb ab 50 %, darunter rot." }),
        h("div", { class: "addrow" }, pf, h("button", { class: "btn" }, "Speichern"))) : null,
    ];
  },
  notfallpass() {
    const s = { ...S.p.sos };
    const f = {};
    const field = (k, label, attrs) => h("label", { class: "field" }, h("span", { text: label }), (f[k] = h(attrs.tag || "input", { ...attrs, tag: null, value: s[k] || "" })));
    return [
      topBar({ title: "Notfallpass", back: back() }),
      h("p", { class: "note", text: "Der Notfallpass ist auf dem Anmeldebildschirm ohne PIN erreichbar. Helfer:innen sehen dort deine Notfallnummern, was zu tun ist und – bei Epilepsie – einen Anfall-Timer." }),
      h("form", { class: "card", onsubmit: e => {
        e.preventDefault();
        commit(p => (p.sos = { enabled: s.enabled, showName: s.showName, contactName: f.contactName.value.trim(), contactPhone: f.contactPhone.value.trim(), info: f.info.value.trim() }), { render: false });
        toast(s.enabled ? "Notfallpass gespeichert" : "Notfallpass ist ausgeschaltet"); go("einstellungen");
      } },
        sw({ label: "Notfallpass einschalten", hint: "Ohne PIN lesbar", checked: s.enabled, onChange: v => (s.enabled = v) }),
        sw({ label: "Meinen Namen zeigen", checked: s.showName !== false, onChange: v => (s.showName = v) }),
        field("contactName", "Notfallkontakt", { type: "text", maxlength: 60, placeholder: "z. B. Max (Sohn)" }),
        field("contactPhone", "Telefonnummer", { type: "tel", maxlength: 30, inputmode: "tel", placeholder: "+43 …" }),
        field("info", "Wichtige Infos", { tag: "textarea", maxlength: 400, placeholder: "z. B. Allergien, Blutgruppe, Notfallmedikament" }),
        h("p", { class: "note", text: "Diese Angaben liegen absichtlich unverschlüsselt auf dem Gerät, damit sie im Notfall lesbar sind. Deine Einträge bleiben verschlüsselt." }),
        h("button", { class: "btn primary" }, "Speichern")),
      S.p.sos.enabled ? h("a", { class: "btn danger wide", href: "#/notfall/" + S.id }, icon("sos"), "Vorschau ansehen") : null,
    ];
  },
  profil() {
    let color = S.p.color, step = null, newPin = null;
    const name = h("input", { type: "text", maxlength: 40, value: S.p.name, "aria-label": "Name" });
    const rememberBox = h("div");
    store.isRemembered(S.id).then(on => rememberBox.replaceChildren(sw({
      label: "Auf diesem Gerät angemeldet bleiben", hint: "Sonst fragt Lindra bei jedem Öffnen nach der PIN", checked: on,
      onChange: async v => { await store.setRemember(S.id, S.key, v); localStorage.setItem("lindra.remember", v ? "1" : "0"); toast(v ? "Du bleibst angemeldet" : "Ab jetzt wird nach der PIN gefragt"); },
    })));
    const pinBox = h("div", { class: "stack", style: "justify-items:center" });
    const drawPin = () => {
      if (!step) { pinBox.replaceChildren(h("button", { class: "btn wide", onclick: () => { step = "old"; drawPin(); } }, icon("key"), "PIN ändern")); return; }
      const title = { old: "Aktuelle PIN", new: "Neue PIN", repeat: "Neue PIN wiederholen" }[step];
      pinBox.replaceChildren(h("b", { text: title }), pinPad({ okLabel: "OK", onSubmit: async pin => {
        if (step === "old") { try { await store.unlock(S.id, pin); step = "new"; drawPin(); return true; } catch { return "Falsche PIN"; } }
        if (step === "new") { newPin = pin; step = "repeat"; drawPin(); return true; }
        if (pin !== newPin) { step = "new"; setTimeout(drawPin, 900); return "Stimmt nicht überein – nochmal"; }
        S.key = await store.changePin(S.id, S.p, pin, await store.isRemembered(S.id));
        step = null; drawPin(); toast("PIN geändert"); return true;
      } }), h("button", { class: "btn ghost small", onclick: () => { step = null; drawPin(); } }, "Abbrechen"));
    };
    drawPin();
    const confirmName = h("input", { type: "text", placeholder: S.p.name, "aria-label": "Name zur Bestätigung" });
    return [
      topBar({ title: "Profil & Sicherheit", back: back() }),
      h("form", { class: "card", onsubmit: e => { e.preventDefault(); const n = name.value.trim(); if (!n) return; commit(p => { p.name = n; p.color = color; }, { render: false }); toast("Gespeichert"); go("einstellungen"); } },
        h("label", { class: "field" }, h("span", { text: "Name" }), name),
        h("div", { class: "colors" }, ["#2f7fa6", "#7457b8", "#c75b3f", "#1f7f86", "#b8466f", "#3f5bb5", "#a8661a", "#4f7d4f"].map(c => h("button", { type: "button", style: `--av:${c}`, "aria-label": "Farbe", "aria-pressed": String(c === color),
          onclick: e => { color = c; e.currentTarget.parentNode.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === e.currentTarget))); } }))),
        h("button", { class: "btn primary" }, "Speichern")),
      h("div", { class: "card" }, h("h2", { text: "Sicherheit" }), rememberBox, pinBox,
        h("p", { class: "note", text: "Deine Einträge sind mit AES-256-GCM verschlüsselt. Der Schlüssel entsteht aus deiner PIN (PBKDF2, 600 000 Durchläufe) und verlässt nie das Gerät." })),
      h("details", { class: "card" }, h("summary", { text: "Profil löschen" }),
        h("p", { class: "warn", text: "Löscht alle Einträge dieses Profils auf diesem Gerät endgültig. Mach vorher eine Sicherung, wenn du sie behalten willst." }),
        h("label", { class: "field" }, h("span", { text: `Zum Bestätigen „${S.p.name}“ eintippen` }), confirmName),
        h("button", { class: "btn danger wide", onclick: async () => {
          if (confirmName.value.trim() !== S.p.name) { toast("Name stimmt nicht"); return; }
          const id = S.id; await logout(); await store.deleteProfile(id); toast("Profil gelöscht"); go(store.profiles().length ? "login" : "start/neu");
        } }, icon("trash"), "Endgültig löschen")),
    ];
  },
  daten() {
    const legacy = store.readLegacy();
    const file = h("input", { type: "file", accept: ".json,application/json", hidden: true, onchange: async e => {
      const f = e.target.files[0]; e.target.value = ""; if (!f) return;
      let o; try { o = JSON.parse(await f.text()); } catch { toast("Die Datei konnte nicht gelesen werden"); return; }
      const L = o?.app === "nierenstein-tagebuch" ? store.legacyFromDocs(o.docs, o.questions) : store.legacyFromDocs(o);
      if (!L) { toast(store.isBackup(o) ? "Lindra-Sicherungen lädst du auf dem Anmeldebildschirm" : "Keine Einträge gefunden"); return; }
      let r; commit(p => (r = store.applyLegacy(p, L))); toast(`${plural(r.attacks, "Eintrag", "Einträge")} übernommen`);
    } });
    return [
      topBar({ title: "Daten & Sicherung", back: back() }),
      h("div", { class: "card" },
        h("h2", { text: "Sicherung" }),
        h("p", { class: "note", text: "Speichert dein ganzes Profil als Datei – verschlüsselt. Zum Wiederherstellen (z. B. auf einem neuen Handy) brauchst du die PIN, die jetzt gilt." }),
        h("button", { class: "btn primary", onclick: async () => {
          await persist();
          download(`lindra-sicherung-${S.p.name.replace(/[^\wäöüÄÖÜß-]+/g, "-")}-${dayKey(Date.now())}.json`, await store.exportBackup(S.id, S.key, S.p), "application/json");
          toast("Sicherung gespeichert");
        } }, icon("download"), "Sicherung speichern"),
        h("p", { class: "note", text: "Wiederherstellen: auf dem Anmeldebildschirm „Sicherung laden“." })),
      h("div", { class: "card" },
        h("h2", { text: "Tabelle" }),
        h("p", { class: "note", text: "Alle Einträge als CSV, z. B. für Excel. Achtung: diese Datei ist nicht verschlüsselt." }),
        h("button", { class: "btn", onclick: () => {
          const rows = csvRows(S.p, id => getCondition(S.p, id));
          if (rows.length < 2) { toast("Noch keine Einträge"); return; }
          download(`lindra-eintraege-${dayKey(Date.now())}.csv`, "﻿" + rows.map(r => r.map(csvCell).join(";")).join("\r\n"), "text/csv;charset=utf-8");
        } }, icon("file"), "Als CSV exportieren")),
      h("div", { class: "card" },
        h("h2", { text: "Altes Nierenstein-Tagebuch" }),
        legacy ? h("button", { class: "btn primary", onclick: () => {
          let r; commit(p => (r = store.applyLegacy(p, legacy)), { render: false }); store.clearLegacy();
          toast(`${plural(r.attacks, "Eintrag", "Einträge")} übernommen`); go("verlauf");
        } }, "Gefundene Daten übernehmen") : null,
        h("p", { class: "note", text: "Eine Sicherungsdatei aus dem alten Nierenstein-Tagebuch (.json) in dieses Profil übernehmen." }),
        h("button", { class: "btn", onclick: () => file.click() }, icon("upload"), "Datei auswählen"), file),
    ];
  },
  ueber() {
    return [
      topBar({ title: "Über Lindra", back: back() }),
      h("div", { class: "card" },
        h("div", { class: "row" }, h("div", { class: "logo", style: "width:52px;height:52px;border-radius:16px" }, icon("leaf")), h("div", null, h("h2", { text: "Lindra" }), h("p", { class: "note", text: "Version 2.0 · Prototyp" }))),
        h("p", { text: "Lindra hilft, Anfälle und Schübe festzuhalten, im akuten Moment den eigenen Plan griffbereit zu haben und dem Arzt einen klaren Überblick zu geben." })),
      h("div", { class: "card" }, h("h2", { text: "Deine Daten" }),
        h("ul", { style: "margin:0;padding-left:20px;display:grid;gap:6px" },
          ["Kein Konto, kein Server: alles bleibt auf diesem Gerät.", "Verschlüsselt mit AES-256-GCM, Schlüssel aus deiner PIN (PBKDF2-SHA-256, 600 000 Runden).", "Nur der Notfallpass ist ohne PIN lesbar – und nur, wenn du ihn einschaltest.", "Berichte und Sicherungen verlassen das Gerät nur, wenn du sie teilst."].map(t => h("li", { text: t })))),
      h("div", { class: "card" }, h("h2", { text: "Wichtig" }),
        h("p", { text: "Lindra ist ein Tagebuch und ersetzt keine ärztliche Beratung, Diagnose oder Behandlung. Die App gibt keine Dosierungen vor. Im Notfall: 144 (Rettung), Gesundheitsberatung 1450, Telefonseelsorge 142." })),
    ];
  },
};
