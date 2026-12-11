// Shared UI pieces: top bar, bottom navigation, live banner, red-flag box, chips, PIN pad.
import { h, clock, initials } from "./util.js";
import { icon } from "./icons.js";
import { S } from "./state.js";
import { getCondition, condStyle, EMERGENCY } from "./conditions.js";

export function topBar({ title, sub, back, right }) {
  return h("header", { class: "top" },
    h("div", { class: "row", style: "gap:10px;min-width:0;flex-wrap:nowrap" },
      back ? h("a", { class: "iconbtn", href: back, "aria-label": "Zurück" }, icon("arrowLeft")) : null,
      h("div", { class: "titles" }, h("h1", { text: title }), sub ? h("p", { class: "sub", text: sub }) : null)),
    right || null);
}

export const avatar = (p, big) => h("span", { class: "avatar" + (big ? " big" : ""), style: `--av:${p.color}`, "aria-hidden": "true", text: initials(p.name) });

export function profileButton() {
  return h("a", { class: "avatar", href: "#/einstellungen", style: `--av:${S.p.color}`, "aria-label": "Profil und Einstellungen", text: initials(S.p.name) });
}

export function bottomNav(active) {
  const item = (route, ic, label) => h("a", { href: "#/" + route, "aria-current": active === route ? "page" : null }, icon(ic), label);
  return h("nav", { class: "bottomnav", "aria-label": "Hauptbereiche" },
    h("div", null, item("heute", "home", "Heute"), item("verlauf", "list", "Verlauf"), item("auswertung", "chart", "Auswertung")));
}

export function liveBar() {
  const a = S.p?.active; if (!a) return null;
  const c = getCondition(S.p, a.cond);
  return h("a", { class: "livebar", href: "#/anfall", style: condStyle(c) },
    h("span", null, h("i", { class: "pulse" }), `${c.name} läuft seit `, h("span", { "data-clock": a.start, text: clock(Date.now() - a.start) })),
    h("span", { text: "Öffnen →" }));
}

export function callButtons(extra = []) {
  return h("div", { class: "calls" },
    h("a", { class: "callbtn", href: "tel:" + EMERGENCY.ambulance }, icon("phone"), "Rettung 144"),
    h("a", { class: "callbtn", href: "tel:" + EMERGENCY.health }, icon("phone"), "Gesundheitsnummer 1450"),
    ...extra);
}

export function redFlags(c) {
  if (!c.redFlags?.length) return null;
  return h("div", { class: "redflags" },
    h("h3", { text: "Sofort Hilfe holen bei" }),
    h("ul", null, c.redFlags.map(t => h("li", { text: t }))),
    callButtons(c.tool === "breathing" ? [h("a", { class: "callbtn", href: "tel:" + EMERGENCY.crisis }, icon("phone"), "Telefonseelsorge 142")] : []));
}

// chips: multi or single select; calls onChange(newValue)
export function chips(options, value, { multi = true, red = [], onChange }) {
  let sel = multi ? new Set(value || []) : value || "";
  const wrap = h("div", { class: "chips" });
  const draw = () => wrap.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(multi ? sel.has(b.dataset.v) : sel === b.dataset.v)));
  options.forEach(o => wrap.append(h("button", {
    type: "button", class: "chip" + (red.includes(o) ? " red" : ""), "data-v": o,
    onclick: () => {
      if (multi) { sel.has(o) ? sel.delete(o) : sel.add(o); draw(); onChange([...sel]); }
      else { sel = sel === o ? "" : o; draw(); onChange(sel); }
    },
  }, o)));
  draw();
  return wrap;
}

export function sw({ label, hint, checked, onChange }) {
  return h("label", { class: "switch" },
    h("span", null, label, hint ? h("small", { text: hint }) : null),
    h("input", { type: "checkbox", role: "switch", checked: !!checked, onchange: e => onChange(e.target.checked) }));
}

// PIN pad with dots. onSubmit(pin) returns true (done), or a message string to show (wrong PIN …).
export function pinPad({ onSubmit, okLabel = "OK", min = 4, max = 8 }) {
  let pin = "";
  const dots = h("div", { class: "dots", "aria-live": "polite" });
  const msg = h("p", { class: "note", style: "min-height:1.4em" });
  const draw = () => { dots.replaceChildren(...Array.from({ length: Math.max(min, pin.length) }, (_, i) => h("i", { class: i < pin.length ? "on" : "" }))); };
  let busy = false;
  const submit = async () => {
    if (busy) return;
    if (pin.length < min) { msg.textContent = `Mindestens ${min} Ziffern`; return; }
    busy = true; msg.textContent = "Einen Moment …";
    const r = await onSubmit(pin);
    busy = false;
    if (r !== true) { msg.textContent = r || ""; pin = ""; draw(); dots.classList.remove("shake"); void dots.offsetWidth; dots.classList.add("shake"); }
  };
  const press = d => { if (busy) return; msg.textContent = ""; if (pin.length < max) { pin += d; draw(); } };
  const key = (label, fn, cls, aria) => h("button", { type: "button", class: cls || null, onclick: fn, "aria-label": aria || null }, label);
  const pad = h("div", { class: "keypad" },
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => key(String(n), () => press(String(n)))),
    key("⌫", () => { pin = pin.slice(0, -1); draw(); }, "fn", "Löschen"),
    key("0", () => press("0")),
    key(okLabel, submit, "go", "Bestätigen"));
  // hardware keyboard support
  const onKey = e => {
    if (!pad.isConnected) { removeEventListener("keydown", onKey); return; }
    if (/^\d$/.test(e.key)) press(e.key);
    else if (e.key === "Backspace") { pin = pin.slice(0, -1); draw(); }
    else if (e.key === "Enter") submit();
  };
  addEventListener("keydown", onKey);
  draw();
  return h("div", { class: "stack", style: "justify-items:center;gap:16px" }, dots, msg, pad);
}

export function emptyState(ic, title, text) {
  return h("div", { class: "empty" }, icon(ic), h("b", { text: title }), text ? h("span", { text }) : null);
}
