// Login: pick a profile, enter the PIN (= decrypt). Also: emergency pass, restore a backup, new profile.
import { h, mount, toast } from "../util.js";
import { icon } from "../icons.js";
import * as store from "../store.js";
import { login, go } from "../state.js";
import { pinPad, avatar } from "../ui.js";

let chosen = null, restoring = null, picking = false; // picking = the person asked for the profile list
// used by the welcome screen on a new phone: restore before any profile exists
export function startRestore(backup) { restoring = backup; go("login"); }

export function render(root) {
  const list = store.profiles();
  if (!list.length && !restoring) { go("start"); return; }
  if (chosen && !list.find(p => p.id === chosen)) chosen = null;
  if (!chosen && !picking) chosen = list.length === 1 ? list[0].id : list.find(p => p.id === store.lastId())?.id || null;
  root.className = "wrap bare";
  mount(root, restoring ? restoreView() : chosen ? pinView(list.find(p => p.id === chosen), list.length > 1) : chooser(list));
}

function chooser(list) {
  return h("div", { class: "login" },
    h("div", { class: "logo" }, icon("leaf")),
    h("h1", { text: "Wer bist du?" }),
    h("div", { class: "who" }, list.map(p => h("button", { type: "button", onclick: () => { chosen = p.id; picking = false; render(document.getElementById("app")); } }, avatar(p, true), p.name))),
    footer());
}

function pinView(p, canSwitch) {
  const lock = store.lockState(p.id);
  const waitMs = lock.until - Date.now();
  return h("div", { class: "login" },
    avatar(p, true),
    h("div", null, h("h1", { text: `Hallo ${p.name}` }), h("p", { class: "lead muted", text: "Gib deine PIN ein" })),
    waitMs > 0 ? lockedView(waitMs) : pinPad({
      onSubmit: async pin => {
        const l = store.lockState(p.id);
        if (l.until > Date.now()) return `Bitte warte noch ${Math.ceil((l.until - Date.now()) / 1000)} Sekunden`;
        try {
          const { key, data } = await store.unlock(p.id, pin);
          store.clearFails(p.id);
          login({ id: p.id, key, data });
          if (await askRemember()) await store.setRemember(p.id, key, true);
          chosen = null; go("heute"); return true;
        } catch {
          const s = store.registerFail(p.id);
          if (s.until > Date.now()) { setTimeout(() => render(document.getElementById("app")), 50); return "Zu viele Versuche"; }
          return `Falsche PIN${s.n >= 3 ? ` – noch ${5 - s.n} ${5 - s.n === 1 ? "Versuch" : "Versuche"}, dann kurze Pause` : ""}`;
        }
      },
    }),
    canSwitch ? h("button", { class: "btn ghost", onclick: () => { chosen = null; picking = true; render(document.getElementById("app")); } }, "Anderes Profil") : null,
    footer());
}

// remember the choice made last time on this device (default: stay logged in)
const askRemember = async () => localStorage.getItem("lindra.remember") !== "0";

function lockedView(ms) {
  const el = h("p", { class: "warn", text: `Zu viele falsche Versuche. Bitte warte ${Math.ceil(ms / 1000)} Sekunden.` });
  setTimeout(() => render(document.getElementById("app")), Math.min(ms + 100, 31000));
  return el;
}

function footer() {
  const sos = store.allSos();
  const file = h("input", { type: "file", accept: ".json,application/json", hidden: true, onchange: async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try { const o = JSON.parse(await f.text()); if (!store.isBackup(o)) throw 0; restoring = o; render(document.getElementById("app")); }
    catch { toast("Das ist keine Lindra-Sicherung"); }
  } });
  return h("div", { class: "stack", style: "width:100%;max-width:340px;margin-top:8px" },
    sos.length ? h("a", { class: "btn danger wide", href: "#/notfall" }, icon("sos"), "Notfallpass – ohne PIN") : null,
    h("div", { class: "row", style: "justify-content:center" },
      h("a", { class: "btn ghost small", href: "#/start/neu" }, icon("plus"), "Neues Profil"),
      h("button", { class: "btn ghost small", type: "button", onclick: () => file.click() }, icon("upload"), "Sicherung laden"), file));
}

function restoreView() {
  const o = restoring;
  const exists = store.profiles().some(p => p.id === o.profile.id);
  return h("div", { class: "login" },
    avatar({ name: o.profile.name, color: o.profile.color || "#2f7fa6" }, true),
    h("div", null, h("h1", { text: `Sicherung von ${o.profile.name}` }),
      h("p", { class: "lead muted", text: `vom ${new Date(o.exportedAt).toLocaleDateString("de-AT")} – gib die PIN ein, die beim Speichern galt` })),
    exists ? h("p", { class: "warn", text: "Dieses Profil gibt es auf dem Gerät schon. Es wird durch die Sicherung ersetzt." }) : null,
    pinPad({
      okLabel: "Laden",
      onSubmit: async pin => {
        try {
          const { key, data } = await store.openBackup(o, pin);
          const id = await store.installBackup(o, key, data, true);
          login({ id, key, data }); restoring = null; toast("Sicherung wiederhergestellt"); go("heute"); return true;
        } catch { return "PIN passt nicht zu dieser Sicherung"; }
      },
    }),
    h("button", { class: "btn ghost", onclick: () => { restoring = null; render(document.getElementById("app")); } }, "Abbrechen"));
}
