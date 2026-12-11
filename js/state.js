// Session state of the logged-in profile + helpers every screen uses.
import * as store from "./store.js";
import { toast, dayKey } from "./util.js";

export const S = { id: null, key: null, p: null };   // p = decrypted profile data, lives only in memory

let rerenderFn = () => {};
export const setRerender = f => (rerenderFn = f);
export const rerender = () => rerenderFn();

// "#/a/b" navigation; navigating to the current route just redraws it
export function go(path) {
  const target = "#/" + path;
  if (location.hash === target) rerender(); else location.hash = target;
}

// Every change goes through commit(): mutate, encrypt + store, redraw.
let saving = null, again = false;
export function commit(fn, { render = true } = {}) {
  fn(S.p);
  persist();
  if (render) rerender();
}
export async function persist() {
  if (!S.p || !S.key) return;
  if (saving) { again = true; return saving; }
  saving = (async () => {
    try {
      do { again = false; await store.saveProfile(S.id, S.key, S.p); } while (again);
    } catch (e) {
      toast(e?.name === "QuotaExceededError" ? "Speicher voll – bitte eine Sicherung machen und alte Einträge löschen" : "Konnte nicht speichern");
    }
  })();
  try { await saving; } finally { saving = null; }
}

export function login({ id, key, data }) { S.id = id; S.key = key; S.p = migrate(data); }
export async function logout() { await persist(); await store.logout(S.id); S.id = S.key = S.p = null; }

// forward-compatible defaults for profiles saved by older versions
function migrate(p) {
  p.custom ||= []; p.trackers ||= []; p.plans ||= {}; p.meds ||= []; p.goals ||= { waterMl: 2500, peakflowBest: null };
  p.episodes ||= {}; p.daily ||= {}; p.questions ||= {};
  p.sos ||= { enabled: false, showName: true, info: "", contactName: "", contactPhone: "" };
  return p;
}

export const today = () => dayKey(Date.now());
export const day = (key = today()) => (S.p.daily[key] ||= {});
export const episodes = cond => Object.values(S.p.episodes).filter(e => !cond || e.cond === cond).sort((a, b) => b.start - a.start);
