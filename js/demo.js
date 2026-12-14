// Example profile for demos and presentations: fictional data over five months, clearly marked
// (p.demo = true), so heatmap, patterns and the PDF have something to show. PIN: DEMO_PIN.
import * as store from "./store.js";
import { CONDITIONS } from "./conditions.js";
import { dayKey, DAY } from "./util.js";

export const DEMO_PIN = "1234";

export async function createDemo() {
  const now = Date.now();
  let seed = 11; // fixed seed: the demo looks the same every time
  const rnd = () => ((seed = (seed * 16807) % 2147483647), (seed - 1) / 2147483646);
  const pick = a => a[Math.floor(rnd() * a.length)];
  const at = (daysAgo, h, m = 0) => { const d = new Date(now - daysAgo * DAY); d.setHours(h, m, 0, 0); return d.getTime(); };
  const steps = id => CONDITIONS[id].plan.map((text, i) => ({ id: "s" + i, text }));
  const ep = (cond, start, hours, intensity, o = {}) => ({
    id: "e-" + start, cond, start, end: start + hours * 36e5, intensity,
    location: o.location || "", symptoms: o.symptoms || [], triggers: o.triggers || [], helped: o.helped || "", note: o.note || "", log: o.log || [],
  });

  const p = store.newProfileData({ name: "Anna", color: "#7457b8", conditions: ["migraine", "kidney", "panic"], trackers: ["water", "sleep", "stress", "meds"] });
  p.demo = true;
  p.createdAt = now - 170 * DAY;
  p.meds = [{ id: "m1", name: "Prophylaxe", note: "laut Neurologin", slots: ["morgens"] }, { id: "m2", name: "Magnesium", note: "", slots: ["abends"] }];
  p.plans.migraine = { steps: steps("migraine"), meds: [{ id: "pm1", name: "Akutmedikament", note: "laut Neurologin – früh nehmen" }] };
  p.plans.kidney = { steps: steps("kidney"), meds: [{ id: "pk1", name: "Schmerzmittel", note: "laut Hausärztin" }] };
  p.sos = { enabled: true, showName: true, contactName: "Lukas (Partner)", contactPhone: "+43 660 0000000", info: "Beispielprofil – erfundene Angaben" };
  p.questions.migraine = "Brauche ich eine Prophylaxe?\nWie oft darf ich mein Akutmittel nehmen?";

  // migraine mostly in the morning, after short nights and stressful days
  const mig = [4, 11, 19, 23, 34, 41, 52, 58, 67, 79, 88, 97, 106, 121, 133, 149];
  const trig = ["Wenig Schlaf", "Stress", "Wenig Schlaf", "Periode", "Wenig Schlaf", "Stress", "Wetterwechsel", "Wenig Schlaf", "Stress", "Periode", "Wenig Schlaf", "Stress", "Wenig Schlaf", "Wetterwechsel", "Periode", "Wenig Schlaf"];
  mig.forEach((d, i) => {
    const s = at(d, 6 + Math.floor(rnd() * 4), Math.floor(rnd() * 60)), v = 5 + Math.floor(rnd() * 5);
    const sym = ["lichtempfindlich"];
    if (rnd() < 0.7) sym.push("Übelkeit");
    if (rnd() < 0.35) sym.unshift("Aura (Sehstörung)");
    const tr = [trig[i]]; if (rnd() < 0.3 && trig[i] !== "Stress") tr.push("Stress");
    p.episodes["e-" + s] = ep("migraine", s, 5 + Math.round(rnd() * 12), v, {
      location: pick(["links", "rechts", "links", "Stirn"]), symptoms: sym, triggers: tr, helped: pick(["Dunkler Raum, Schlaf", "Akutmedikament früh genommen", "Kühlen, Ruhe", ""]),
      log: [{ t: s, type: "intensity", v }, { t: s + 25 * 6e4, type: "med", text: "Akutmedikament" }, { t: s + 30 * 6e4, type: "step", step: "s1", text: "Dunkler, ruhiger Raum" }, { t: s + 3 * 36e5, type: "intensity", v: Math.max(2, v - 4) }],
    });
  });
  // kidney colics after days with little water
  const kid = [[9, 8, 4.5, "links"], [76, 9, 6, "links"], [142, 7, 3, "rechts"]];
  kid.forEach(([d, v, hrs, loc]) => {
    const s = at(d, 9, 40);
    p.episodes["e-" + s] = ep("kidney", s, hrs, v, {
      location: loc, symptoms: ["Übelkeit", "Blut im Urin"], triggers: ["Wenig getrunken"], helped: "Wärme, Bewegung",
      note: d === 9 ? "Kleiner Stein abgegangen, aufgehoben für die Analyse" : "",
      log: [{ t: s, type: "intensity", v }, { t: s + 20 * 6e4, type: "med", text: "Schmerzmittel" }, { t: s + 2 * 36e5, type: "intensity", v: v - 4 }],
    });
  });
  const pan = [[15, 7], [47, 6], [90, 8], [128, 6]];
  pan.forEach(([d, v]) => {
    const s = at(d, 17, 20);
    p.episodes["e-" + s] = ep("panic", s, 0.5, v, {
      symptoms: ["Herzrasen", "Atemnot", "Schwindel"], triggers: [pick(["Menschenmenge", "Stress"])], helped: "Atem-Begleiter",
      log: [{ t: s, type: "intensity", v }, { t: s + 6e5, type: "tool", text: "Atemübung: 4 Runden" }, { t: s + 15 * 6e4, type: "intensity", v: 3 }],
    });
  });

  const before = days => new Set(days.map(d => dayKey(now - (d + 1) * DAY)));
  const beforeMig = before(mig), beforeKid = before(kid.map(k => k[0])), beforePan = before(pan.map(x => x[0]));
  const nightBefore = new Set(mig.map(d => dayKey(now - d * DAY)));
  for (let i = 1; i <= 165; i++) {
    const k = dayKey(now - i * DAY);
    const day = {
      water: beforeKid.has(k) ? 5 : 8 + Math.floor(rnd() * 4),
      sleep: nightBefore.has(k) ? 4.5 + Math.floor(rnd() * 3) * 0.5 : 6.5 + Math.floor(rnd() * 5) * 0.5,
      stress: beforeMig.has(k) || beforePan.has(k) ? 4 + Math.floor(rnd() * 2) : 1 + Math.floor(rnd() * 3),
      meds: {},
    };
    if (rnd() < 0.93) day.meds["m1@morgens"] = at(i, 7, 30);
    if (rnd() < 0.9) day.meds["m2@abends"] = at(i, 21, 0);
    p.daily[k] = day;
  }
  p.daily[dayKey(now)] = { water: 5, sleep: 7.5, stress: 2, meds: { "m1@morgens": at(0, 7, 30) } };

  const { id, key } = await store.createProfile(p, DEMO_PIN, true);
  return { id, key, data: p };
}
