// Entry point: auto-login, hash router, one shared clock for every running timer.
import { S, setRerender, go, login, commit, rerender } from "./state.js";
import * as store from "./store.js";
import { clock, mmss, ago, toast } from "./util.js";
import * as onboarding from "./screens/onboarding.js";
import * as loginScreen from "./screens/login.js";
import * as home from "./screens/home.js";
import * as live from "./screens/live.js";
import * as historyScreen from "./screens/history.js";
import * as insights from "./screens/insights.js";
import * as settings from "./screens/settings.js";
import * as emergency from "./screens/emergency.js";

const root = document.getElementById("app");
const SCREENS = { heute: home, anfall: live, verlauf: historyScreen, auswertung: insights, einstellungen: settings, notfall: emergency, login: loginScreen, start: onboarding };
const PUBLIC = new Set(["start", "login", "notfall"]);
let lastHash = null;

function route() {
  const [name = "", sub, extra] = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  document.body.classList.remove("dimbody");
  root.style.cssText = "";
  if (!S.p && !PUBLIC.has(name)) { go(store.profiles().length ? "login" : "start"); return; }
  if (S.p && name === "login") { go("heute"); return; }
  (SCREENS[name] || home).render(root, sub, extra);
  if (location.hash !== lastHash) { window.scrollTo(0, 0); lastHash = location.hash; }
}
setRerender(route);
addEventListener("hashchange", route);

// one tick per second updates every running clock without redrawing the screen
let tickN = 0;
setInterval(() => {
  const now = Date.now(); tickN++;
  document.querySelectorAll("[data-clock]").forEach(el => (el.textContent = clock(now - +el.dataset.clock)));
  document.querySelectorAll("[data-mmss]").forEach(el => (el.textContent = mmss(now - +el.dataset.mmss)));
  if (tickN % 15 === 0) document.querySelectorAll("[data-ago]").forEach(el => (el.textContent = ago(+el.dataset.ago)));
  document.querySelectorAll("[data-seizure]").forEach(el => {
    if (now - +el.dataset.seizure < 5 * 60000 || el.classList.contains("over")) return;
    el.classList.add("over");
    navigator.vibrate?.([500, 200, 500, 200, 500]);
    toast("Länger als 5 Minuten – jetzt 144 anrufen!", 6000);
  });
  document.querySelectorAll("[data-countdown]").forEach(el => {
    const left = +el.dataset.countdown - now;
    if (left > 0) { el.textContent = mmss(left); return; }
    el.removeAttribute("data-countdown");
    navigator.vibrate?.([300, 150, 300]);
    toast("15 Minuten sind um – jetzt erneut messen", 6000);
    if (S.p?.active) commit(p => (p.active.recheckAt = null));
  });
}, 1000);
// back in the app: refresh "Heute" (new day, new values) – but never redraw a half-filled form
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.p && /^#\/(heute)?$/.test(location.hash || "#/")) rerender(); });

(async () => {
  try { const r = await store.autoLogin(); if (r) login(r); } catch {}
  if (!location.hash || location.hash === "#" || location.hash === "#/") {
    const target = S.p ? (S.p.active ? "anfall" : "heute") : store.profiles().length ? "login" : "start";
    history_replace("#/" + target);
  }
  route();
  document.documentElement.classList.add("ready");
})();
function history_replace(h) { window.history.replaceState(null, "", h); }

// offline support when served over https (or localhost)
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && isSecureContext)
  addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
