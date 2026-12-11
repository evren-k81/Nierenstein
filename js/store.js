// Storage layer. localStorage keys (all prefixed "lindra."):
//   profiles        [{id, name, color}]               – who can log in on this device (no health data)
//   v.<id>          {v, salt, iter, iv, ct}           – the encrypted profile ("vault")
//   sos.<id>        emergency pass, plain text, only if the person switched it on
//   pending.<id>    seizures a helper timed from the emergency pass, waiting to be imported
//   lock.<id>       wrong-PIN counter
//   last            profile that was used last
// The old single-user app ("nierenstein-v1") is read once and migrated into a profile.

import { ITERATIONS, b64, unb64, randomBytes, deriveKey, encryptJSON, decryptJSON, rememberKey, forgetKey, recallKey } from "./crypto.js";
import { uid } from "./util.js";
import { CONDITIONS } from "./conditions.js";

const K = {
  profiles: "lindra.profiles", last: "lindra.last",
  vault: id => "lindra.v." + id, sos: id => "lindra.sos." + id, pending: id => "lindra.pending." + id, lock: id => "lindra.lock." + id,
};
const read = (k, fb) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? fb; } catch { return fb; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));

export const profiles = () => read(K.profiles, []).filter(p => localStorage.getItem(K.vault(p.id)));
export const lastId = () => localStorage.getItem(K.last);
const upsertProfile = meta => write(K.profiles, [...read(K.profiles, []).filter(p => p.id !== meta.id), meta]);

export function newProfileData({ name, color, conditions, custom = [], trackers = [] }) {
  return {
    v: 1, name, color, createdAt: Date.now(),
    conditions, custom, trackers,
    plans: {}, meds: [], goals: { waterMl: 2500, peakflowBest: null },
    episodes: {}, active: null, daily: {}, questions: {},
    sos: { enabled: false, showName: true, info: "", contactName: "", contactPhone: "" },
  };
}

export async function createProfile(data, pin, remember) {
  const id = "p" + uid(), salt = randomBytes(16);
  const key = await deriveKey(pin, salt);
  write(K.vault(id), { v: 1, salt: b64(salt), iter: ITERATIONS, ...(await encryptJSON(key, data, id)) });
  upsertProfile({ id, name: data.name, color: data.color });
  localStorage.setItem(K.last, id);
  if (remember) await rememberKey(id, key);
  writeSos(id, data);
  return { id, key };
}

export async function unlock(id, pin) {
  const vault = read(K.vault(id), null);
  if (!vault) throw new Error("missing");
  const key = await deriveKey(pin, unb64(vault.salt), vault.iter);
  const data = await decryptJSON(key, vault, id); // throws on wrong PIN
  localStorage.setItem(K.last, id);
  return { key, data };
}

export async function autoLogin() {
  const id = lastId(); if (!id) return null;
  const vault = read(K.vault(id), null); if (!vault) return null;
  const key = await recallKey(id); if (!key) return null;
  try { return { id, key, data: await decryptJSON(key, vault, id) }; } catch { await forgetKey(id); return null; }
}

export async function saveProfile(id, key, data) {
  const vault = read(K.vault(id), null); if (!vault) return;
  write(K.vault(id), { ...vault, ...(await encryptJSON(key, data, id)) });
  upsertProfile({ id, name: data.name, color: data.color });
  writeSos(id, data);
}

export async function changePin(id, data, pin, remembered) {
  const salt = randomBytes(16), key = await deriveKey(pin, salt);
  write(K.vault(id), { v: 1, salt: b64(salt), iter: ITERATIONS, ...(await encryptJSON(key, data, id)) });
  if (remembered) await rememberKey(id, key); else await forgetKey(id);
  return key;
}

export const isRemembered = async id => !!(await recallKey(id));
export const setRemember = (id, key, on) => (on ? rememberKey(id, key) : forgetKey(id));
export const logout = id => forgetKey(id);

export async function deleteProfile(id) {
  [K.vault(id), K.sos(id), K.pending(id), K.lock(id)].forEach(k => localStorage.removeItem(k));
  write(K.profiles, read(K.profiles, []).filter(p => p.id !== id));
  if (lastId() === id) localStorage.removeItem(K.last);
  await forgetKey(id);
}

// wrong PIN: 5 tries, then 30 s pause per further try
export const lockState = id => read(K.lock(id), { n: 0, until: 0 });
export function registerFail(id) {
  const s = lockState(id); s.n++;
  if (s.n >= 5) s.until = Date.now() + 30000;
  write(K.lock(id), s); return s;
}
export const clearFails = id => localStorage.removeItem(K.lock(id));

// emergency pass: a deliberately readable copy of what helpers need — only when switched on
function writeSos(id, data) {
  const s = data.sos;
  if (!s?.enabled) { localStorage.removeItem(K.sos(id)); return; }
  write(K.sos(id), {
    name: s.showName ? data.name : "", color: data.color, info: s.info || "",
    contactName: s.contactName || "", contactPhone: s.contactPhone || "",
    conditions: data.conditions.map(c => ({ id: c, name: CONDITIONS[c]?.name || data.custom.find(x => x.id === c)?.name || "Anfall" })),
  });
}
export const allSos = () => profiles().map(p => ({ id: p.id, sos: read(K.sos(p.id), null) })).filter(x => x.sos);
export const pending = id => read(K.pending(id), []);
export const addPending = (id, rec) => write(K.pending(id), [...pending(id), rec].slice(-20));
export const clearPending = id => localStorage.removeItem(K.pending(id));

// ---------- backups (stay encrypted: restoring needs the PIN that was set when saving) ----------
export async function exportBackup(id, key, data) {
  const vault = read(K.vault(id), null);
  return JSON.stringify({
    app: "lindra", kind: "backup", v: 1, exportedAt: new Date().toISOString(),
    profile: { id, name: data.name, color: data.color },
    vault: { v: 1, salt: vault.salt, iter: vault.iter, ...(await encryptJSON(key, data, id)) },
  });
}
export const isBackup = o => o?.app === "lindra" && o.kind === "backup" && o.profile?.id && o.vault?.ct && o.vault?.salt;
export async function openBackup(o, pin) {
  const key = await deriveKey(pin, unb64(o.vault.salt), o.vault.iter || ITERATIONS);
  return { key, data: await decryptJSON(key, o.vault, o.profile.id) };
}
export async function installBackup(o, key, data, remember) {
  const id = String(o.profile.id).replace(/[^\w-]/g, "").slice(0, 40);
  write(K.vault(id), { v: 1, salt: o.vault.salt, iter: o.vault.iter || ITERATIONS, ...(await encryptJSON(key, data, id)) });
  upsertProfile({ id, name: data.name, color: data.color });
  localStorage.setItem(K.last, id);
  if (remember) await rememberKey(id, key);
  writeSos(id, data);
  return id;
}

// ---------- migration from the single-user "Nierenstein-Tagebuch" ----------
const LEGACY = "nierenstein-v1";
export function readLegacy() {
  const docs = read(LEGACY, null);
  return docs ? legacyFromDocs(docs, localStorage.getItem(LEGACY + "-q") || "") : null;
}
export function clearLegacy() { [LEGACY, LEGACY + "-q", LEGACY + "-tab"].forEach(k => localStorage.removeItem(k)); }

// also accepts the old app's backup file ({app:"nierenstein-tagebuch", docs, questions})
export function legacyFromDocs(docs, questions = "") {
  if (!docs || typeof docs !== "object") return null;
  const out = { attacks: [], water: {}, goalMl: null, plan: null, episode: null, questions: typeof questions === "string" ? questions : "" };
  for (const id in docs) {
    const d = docs[id]; if (!d || typeof d !== "object") continue;
    if (d.kind === "attack" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(d.start)) out.attacks.push({ id, ...d });
    else if (d.kind === "water" && /^w-\d{4}-\d{2}-\d{2}$/.test(id) && Number.isInteger(d.glasses)) out.water[id.slice(2)] = d.glasses;
    else if (d.kind === "settings") out.goalMl = d.goalMl;
    else if (d.kind === "plan") out.plan = d;
    else if (d.kind === "episode" && Number.isFinite(d.start)) out.episode = d;
  }
  return out.attacks.length || Object.keys(out.water).length || out.plan || out.episode ? out : null;
}

const str = (v, n = 2000) => (typeof v === "string" ? v.slice(0, n) : "");
const clampInt = (v, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : null);
const convertLog = l => Array.isArray(l) ? l.filter(e => e && Number.isFinite(e.t)).slice(0, 500).map(e =>
  e.type === "pain" ? { t: e.t, type: "intensity", v: clampInt(e.v, 1, 10) }
    : { t: e.t, type: ["med", "step", "sym", "note"].includes(e.type) ? e.type : "note", text: str(e.text, 300), ...(e.step ? { step: str(e.step, 40) } : {}) }) : [];

export function applyLegacy(p, L) {
  if (!p.conditions.includes("kidney")) p.conditions.unshift("kidney");
  if (!p.trackers.includes("water")) p.trackers.unshift("water");
  let n = 0;
  for (const a of L.attacks) {
    const start = new Date(a.start).getTime(); if (!Number.isFinite(start)) continue;
    const id = "e-" + String(a.id).replace(/[^\w-]/g, ""); if (p.episodes[id]) continue;
    p.episodes[id] = {
      id, cond: "kidney", start, end: Number.isFinite(a.hours) ? start + a.hours * 36e5 : null,
      intensity: clampInt(a.pain, 1, 10), location: str(a.side, 40),
      symptoms: Array.isArray(a.symptoms) ? a.symptoms.filter(s => typeof s === "string").slice(0, 20) : [],
      triggers: [], helped: str(a.helped), note: str(a.note), log: convertLog(a.log),
    };
    n++;
  }
  for (const day in L.water) { const d = (p.daily[day] ||= {}); d.water = Math.max(d.water || 0, Math.min(40, L.water[day])); }
  if ([2000, 2500, 3000, 3500].includes(L.goalMl)) p.goals.waterMl = L.goalMl;
  if (L.plan && !p.plans.kidney) p.plans.kidney = {
    steps: (L.plan.steps || []).filter(s => s?.text).map(s => ({ id: str(s.id, 40) || uid(), text: str(s.text, 120) })),
    meds: (L.plan.meds || []).filter(m => m?.name).map(m => ({ id: str(m.id, 40) || uid(), name: str(m.name, 80), note: str(m.note, 160) })),
  };
  if (L.episode && !p.active) p.active = {
    cond: "kidney", start: L.episode.start, location: str(L.episode.side, 40),
    symptoms: Array.isArray(L.episode.symptoms) ? L.episode.symptoms.slice(0, 20) : [], triggers: [], log: convertLog(L.episode.events),
  };
  if (L.questions && !p.questions.kidney) p.questions.kidney = str(L.questions);
  return { attacks: n, days: Object.keys(L.water).length };
}

