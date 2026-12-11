// End-to-end encryption for each profile, entirely in the browser (Web Crypto API).
//   PIN --PBKDF2-SHA-256, 600 000 rounds (OWASP 2023), random 16-byte salt--> AES-256-GCM key
//   profile JSON --AES-GCM, random 12-byte IV, profile id as additional data--> ciphertext
// Wrong PIN = the GCM tag does not verify = decrypt throws. Nothing readable is ever stored.

export const ITERATIONS = 600000;
const enc = new TextEncoder(), dec = new TextDecoder();

export function b64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const randomBytes = n => crypto.getRandomValues(new Uint8Array(n));

export async function deriveKey(pin, salt, iterations = ITERATIONS) {
  const base = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveKey"]);
  // non-extractable: the raw key can never be read back out, only used
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, base,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function encryptJSON(key, obj, aad) {
  const iv = randomBytes(12);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(aad) }, key, enc.encode(JSON.stringify(obj)));
  return { iv: b64(iv), ct: b64(new Uint8Array(ct)) };
}

export async function decryptJSON(key, { iv, ct }, aad) {
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv), additionalData: enc.encode(aad) }, key, unb64(ct));
  return JSON.parse(dec.decode(pt));
}

// "Angemeldet bleiben": the CryptoKey object itself goes into IndexedDB (structured clone keeps it
// non-extractable), so the app can open without the PIN on this one device.
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("lindra", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("keys");
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function tx(mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => {
    const t = db.transaction("keys", mode), st = t.objectStore("keys"), r = fn(st);
    t.oncomplete = () => { db.close(); res(r?.result); }; t.onerror = () => { db.close(); rej(t.error); };
  });
}
export const rememberKey = (id, key) => tx("readwrite", s => s.put(key, id)).catch(() => {});
export const forgetKey = id => tx("readwrite", s => s.delete(id)).catch(() => {});
// never let a slow or blocked IndexedDB stop the app from starting: fall back to the PIN after 1.5 s
export const recallKey = id => Promise.race([tx("readonly", s => s.get(id)).catch(() => null), new Promise(r => setTimeout(() => r(null), 1500))]);
