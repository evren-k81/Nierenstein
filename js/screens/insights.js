// "Auswertung": per condition – days without, key figures, heatmap, months, top symptoms/triggers,
// patterns, medication adherence and the doctor's report (PDF).
import { h, mount, num, duration, plural, fmtDate, DAY, share, download, dayKey } from "../util.js";
import { icon } from "../icons.js";
import { getCondition, condStyle } from "../conditions.js";
import { S, commit, go, episodes } from "../state.js";
import { topBar, bottomNav, liveBar, profileButton, emptyState } from "../ui.js";
import { stats, topCounts, freeDays, patterns, adherence } from "../domain.js";
import { heatmap, monthBars } from "../charts.js";
import { reportPdf } from "../pdf.js";

let range = 90;
const RANGES = { 30: "letzte 30 Tage", 90: "letzte 3 Monate", 365: "letzte 12 Monate" };

export function render(root, sub) {
  const ids = [...new Set([...S.p.conditions, ...Object.values(S.p.episodes).map(e => e.cond)])];
  const cid = ids.includes(sub) ? sub : ids.find(id => episodes(id).length) || ids[0];
  const c = getCondition(S.p, cid);
  const all = episodes(cid);
  const since = Date.now() - range * DAY;
  const list = all.filter(e => e.start >= since);
  const st = stats(list), free = freeDays(all);
  root.className = "wrap"; root.style.cssText = condStyle(c);
  mount(root, 
    topBar({ title: "Auswertung", sub: c.name, right: profileButton() }),
    liveBar(),
    ids.length > 1 ? h("div", { class: "filter", role: "group", "aria-label": "Anfallsart" }, ids.map(id => {
      const x = getCondition(S.p, id);
      return h("button", { class: "chip", style: condStyle(x), "aria-pressed": String(id === cid), onclick: () => go("auswertung/" + id) }, x.name);
    })) : null,
    all.length ? [
      h("div", { class: "card tint" },
        h("div", { class: "free" }, h("b", { text: free === 0 ? "Heute" : plural(free, "Tag", "Tage") }), h("span", { text: free === 0 ? `war zuletzt eine ${c.word}` : `ohne ${c.word}` })),
        h("p", { class: "note", text: "Letzter Eintrag: " + fmtDate(all[0].start) })),
      h("div", { class: "card" },
        h("div", { class: "between" }, h("h2", { text: "Überblick" }),
          h("div", { class: "seg" }, Object.keys(RANGES).map(r => h("button", { class: "chip", "aria-pressed": String(range === +r), onclick: () => { range = +r; go("auswertung/" + cid); } }, { 30: "30 T", 90: "3 M", 365: "1 J" }[r])))),
        h("div", { class: "stats" },
          stat(String(st.count), st.count === 1 ? "Eintrag" : "Einträge"),
          stat(st.intensity == null ? "–" : num(st.intensity), c.intensity ? "Ø " + c.intensity.label : "Ø Stärke"),
          stat(st.duration == null ? "–" : duration(st.duration), "Ø Dauer")),
        st.gap != null ? h("p", { class: "note", text: `Im Schnitt alle ${num(st.gap, 0)} Tage · ${RANGES[range]}` }) : null),
      h("div", { class: "card" }, h("h2", { text: "Die letzten 12 Wochen" }), heatmap(all)),
      h("div", { class: "card" }, h("h2", { text: "Pro Monat" }), monthBars(all)),
      tops(list, c),
      patternCard(all, c),
    ] : h("div", { class: "card" }, emptyState(c.icon, `Noch keine Einträge zu ${c.name}`, "Sobald du Einträge hast, siehst du hier Verlauf, Muster und deinen Arztbericht.")),
    medsCard(),
    report(c, list, since),
    bottomNav("auswertung"));
}

const stat = (v, l) => h("div", { class: "stat" }, h("b", { text: v }), h("span", { text: l }));

function tops(list, c) {
  const sy = topCounts(list, "symptoms", 5), tr = topCounts(list, "triggers", 5);
  if (!sy.length && !tr.length) return null;
  const bars = (title, rows) => rows.length ? [h("h3", { text: title }), h("div", { class: "barlist" }, rows.map(([k, n]) =>
    h("div", null, h("span", { text: k }), h("b", { text: n + "×" }), h("i", { style: `--w:${Math.round((n / list.length) * 100)}%` }))))] : null;
  return h("div", { class: "card" }, bars("Häufigste Beschwerden", sy), bars("Mögliche Auslöser", tr));
}

function patternCard(all, c) {
  const list = all.filter(e => e.start >= Date.now() - 180 * DAY);
  const found = patterns(S.p, list, c);
  return h("div", { class: "card" },
    h("div", { class: "row" }, icon("spark"), h("h2", { text: "Muster" })),
    found.length ? found.map(f => h("div", { class: "insight" }, h("span", { class: "ii" }, icon(f.icon)), h("span", { text: f.text })))
      : h("p", { class: "note", text: "Noch zu wenig Daten. Nach ein paar Wochen mit Einträgen und täglichen Werten zeigt Lindra hier, was auffällt." }),
    h("p", { class: "note", text: "Muster sind Hinweise, keine Beweise. Sprich mit deinem Arzt darüber." }));
}

function medsCard() {
  const a = adherence(S.p, 30);
  if (!a) return null;
  return h("div", { class: "card", style: "--c:var(--ok)" },
    h("h2", { text: "Dauermedikation" }),
    h("div", { class: "free" }, h("b", { text: a.pct + " %" }), h("span", { text: "abgehakt in den letzten 30 Tagen" })),
    h("div", { class: "barlist" }, h("div", null, h("i", { style: `--w:${a.pct}%` }))),
    h("p", { class: "note", text: `${a.taken} von ${a.due} Einnahmen als genommen markiert.` }));
}

function report(c, list, since) {
  const q = h("textarea", { maxlength: 2000, value: S.p.questions[c.id] || "", placeholder: c.questions || "Deine Fragen an den Arzt",
    oninput: e => commit(p => (p.questions[c.id] = e.target.value), { render: false }) });
  const make = () => new File([reportPdf({ p: S.p, c, list, since, rangeLabel: RANGES[range], questions: q.value.trim() })],
    `Lindra-${c.name.replace(/[^\wäöüÄÖÜß-]+/g, "-")}-${dayKey(Date.now())}.pdf`, { type: "application/pdf" });
  return h("div", { class: "card" },
    h("div", { class: "row" }, icon("file"), h("h2", { text: "Bericht für den Arzt" })),
    h("p", { class: "note", text: `${c.name}, ${RANGES[range]}: ${plural(list.length, "Eintrag", "Einträge")}, deine täglichen Werte und Fragen – als PDF.` }),
    h("label", { class: "field" }, h("span", { text: "Meine Fragen an den Arzt" }), q),
    h("button", { class: "btn cond big", onclick: () => share({ file: make() }) }, icon("share"), "Als PDF teilen"),
    h("button", { class: "btn", onclick: () => { const f = make(); download(f.name, f, f.type); } }, icon("download"), "PDF speichern"));
}
