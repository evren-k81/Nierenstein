// Catalog of attack types ("Anfallsarten"). Everything the app shows for a condition comes from here,
// so a new condition is one entry, no code. No doses, no diagnoses: red flags and helper steps are
// general first-aid / patient-information wording and always point to 144 / 1450 / the doctor.

export const EMERGENCY = { ambulance: "144", health: "1450", crisis: "142" }; // Österreich: Rettung, Gesundheitsberatung, Telefonseelsorge

export const CONDITIONS = {
  kidney: {
    name: "Nierenkolik", hint: "Nieren- oder Harnleitersteine", word: "Kolik", icon: "kidney", phrase: "eine Nierenkolik",
    color: "#c75b3f", soft: "#fbede8",
    intensity: { label: "Schmerz", question: "Wie stark ist der Schmerz jetzt?" },
    locations: ["links", "rechts", "beidseits", "Unterbauch/Leiste"],
    symptoms: ["Übelkeit", "Erbrechen", "Blut im Urin", "Brennen beim Wasserlassen", "häufiger Harndrang", "Fieber", "Schüttelfrost"],
    red: ["Fieber", "Schüttelfrost"],
    redWarn: "Fieber oder Schüttelfrost bei einer Kolik kann auf eine Infektion hinter dem Stein hindeuten. Bitte heute noch ärztlich abklären lassen oder 1450 anrufen, bei schlechtem Zustand 144.",
    triggers: ["Wenig getrunken", "Hitze, viel geschwitzt", "Salzreich gegessen", "Viel Fleisch", "Erschütterung (Sport, Fahrt)"],
    plan: ["Schmerzmittel nehmen, wie vom Arzt verordnet", "Wärme: Wärmflasche oder warmes Bad", "Wenn möglich bewegen, z. B. herumgehen", "Urin durch ein Sieb auffangen, Stein aufheben", "Fieber messen"],
    redFlags: ["Kolik zusammen mit Fieber oder Schüttelfrost", "Schmerzen, die trotz Schmerzmittel nicht nachlassen", "Anhaltendes Erbrechen, sodass nichts drinbleibt", "Kaum oder gar kein Urin mehr"],
    helper: ["Ruhig bleiben und die Person nicht allein lassen", "Bei Fieber, Schüttelfrost oder unerträglichen Schmerzen: 144", "Medikamente nur so, wie sie verordnet sind"],
    daily: ["water"], tool: null,
    questions: "z. B. Welche Steinart habe ich? Soll ich an der Ernährung etwas ändern? Brauche ich eine Steinanalyse?",
  },
  migraine: {
    name: "Migräne", hint: "Kopfschmerz-Attacken, mit oder ohne Aura", word: "Attacke", icon: "migraine", phrase: "eine Migräne-Attacke",
    color: "#7457b8", soft: "#f0ecf9",
    intensity: { label: "Schmerz", question: "Wie stark ist der Kopfschmerz jetzt?" },
    locations: ["links", "rechts", "beidseits", "Stirn", "Hinterkopf/Nacken"],
    symptoms: ["Aura (Sehstörung)", "Übelkeit", "Erbrechen", "lichtempfindlich", "lärmempfindlich", "geruchsempfindlich", "Kribbeln/Taubheit", "Schwindel", "Lähmung oder Sprachstörung"],
    red: ["Lähmung oder Sprachstörung"],
    redWarn: "Lähmungen, Sprach- oder Sehstörungen, die nicht wie deine bekannte Aura sind, können ein Notfall sein (z. B. Schlaganfall). Sofort 144 anrufen.",
    triggers: ["Stress", "Wenig Schlaf", "Ausgeschlafen/zu viel Schlaf", "Mahlzeit ausgelassen", "Alkohol", "Periode", "Wetterwechsel", "Bildschirmarbeit", "Wenig getrunken", "Koffein"],
    plan: ["Akutmedikament früh nehmen, wie verordnet", "Dunkler, ruhiger Raum", "Kühlen: Stirn oder Nacken", "Etwas trinken", "Hinlegen und schlafen, wenn möglich"],
    redFlags: ["Plötzlicher, extrem starker Kopfschmerz („wie noch nie“)", "Lähmung, Sprachstörung oder Verwirrtheit, anders als deine bekannte Aura", "Kopfschmerz mit Fieber und steifem Nacken", "Kopfschmerz nach einem Sturz oder Schlag auf den Kopf"],
    helper: ["Für Ruhe und Dunkelheit sorgen", "Bei plötzlichem stärkstem Kopfschmerz, Lähmung oder Sprachstörung: sofort 144"],
    daily: ["sleep", "stress"], tool: "dim",
    questions: "z. B. Brauche ich eine Prophylaxe? Wie oft darf ich mein Akutmittel nehmen?",
  },
  asthma: {
    name: "Asthma-Anfall", hint: "Atemnot, pfeifende Atmung", word: "Anfall", icon: "asthma", phrase: "einen Asthma-Anfall",
    color: "#1f7f86", soft: "#e4f3f3",
    intensity: { label: "Atemnot", question: "Wie stark ist die Atemnot jetzt?" },
    locations: null,
    symptoms: ["Atemnot", "pfeifende Atmung", "Husten", "Engegefühl in der Brust", "nachts aufgewacht", "Sprechen fällt schwer", "blaue Lippen"],
    red: ["Sprechen fällt schwer", "blaue Lippen"],
    redWarn: "Wenn Sprechen kaum möglich ist oder die Lippen bläulich werden: sofort 144 anrufen und das Notfallspray so verwenden, wie es im Notfallplan steht.",
    triggers: ["Infekt/Erkältung", "Pollen", "Tierhaare", "Staub/Milben", "Kälte", "Sport", "Rauch", "Stress", "Duftstoffe"],
    plan: ["Notfallspray verwenden, wie im Notfallplan verordnet", "Aufrecht sitzen, Arme abstützen (Kutschersitz)", "Lippenbremse: langsam durch leicht geschlossene Lippen ausatmen", "Ruhig bleiben, Auslöser meiden", "Peak-Flow messen"],
    redFlags: ["Sprechen nur noch in einzelnen Wörtern möglich", "Notfallspray hilft nicht oder nur ganz kurz", "Blaue Lippen oder Fingernägel", "Starke Erschöpfung, Benommenheit oder Verwirrtheit"],
    helper: ["Person aufrecht hinsetzen lassen und beruhigen", "Beim Notfallspray helfen", "Keine Besserung oder Sprechen kaum möglich: 144"],
    daily: ["peakflow"], tool: "peakflow",
    questions: "z. B. Ist mein Notfallplan noch aktuell? Was ist mein persönlicher Bestwert?",
  },
  epilepsy: {
    name: "Epileptischer Anfall", hint: "Epilepsie, Krampfanfälle", word: "Anfall", icon: "epilepsy", phrase: "einen epileptischen Anfall",
    color: "#3f5bb5", soft: "#e9edf9",
    intensity: null,
    locations: null,
    symptoms: ["Aura vorher", "Bewusstsein verloren", "Zuckungen am ganzen Körper", "Zuckungen an einer Stelle", "starr/steif", "abwesend (Absence)", "Zungenbiss", "eingenässt", "verletzt", "danach verwirrt/müde"],
    red: ["verletzt"],
    redWarn: "Nach einer Verletzung beim Anfall bitte ärztlich abklären lassen. Bei Kopfverletzung, Atemproblemen oder wenn die Person nicht wach wird: 144.",
    triggers: ["Wenig Schlaf", "Medikament vergessen", "Alkohol", "Stress", "Flackerlicht", "Fieber/Infekt", "Periode"],
    plan: ["Uhrzeit merken – der Timer läuft", "Gefährliche Gegenstände wegräumen", "Kopf weich polstern", "Nicht festhalten, nichts in den Mund", "Nach dem Anfall: stabile Seitenlage", "Dabeibleiben, bis die Person wieder ganz wach ist", "Notfallmedikament nur wie verordnet"],
    redFlags: ["Anfall dauert länger als 5 Minuten", "Mehrere Anfälle hintereinander, ohne dazwischen aufzuwachen", "Verletzung, Atemprobleme oder Anfall im Wasser", "Erster Anfall überhaupt oder die Person wird nicht wieder wach"],
    helper: ["Ruhe bewahren und auf die Uhr schauen – oder unten den Anfall-Timer starten", "Gefährliche Gegenstände wegräumen, Kopf weich polstern", "Nicht festhalten und nichts in den Mund stecken", "Nach dem Anfall in die stabile Seitenlage bringen und dabeibleiben", "Länger als 5 Minuten oder Verletzung: 144"],
    daily: ["meds", "sleep"], tool: "seizure",
    questions: "z. B. Muss die Dosis meiner Dauermedikation angepasst werden? Darf ich Auto fahren?",
  },
  panic: {
    name: "Panikattacke", hint: "Plötzliche starke Angst, Herzrasen", word: "Attacke", icon: "panic", phrase: "eine Panikattacke",
    color: "#3b7fa8", soft: "#e6f1f7",
    intensity: { label: "Angst", question: "Wie stark ist die Angst jetzt?" },
    locations: null,
    symptoms: ["Herzrasen", "Atemnot", "Schwindel", "Zittern", "Schwitzen", "Engegefühl in der Brust", "Kribbeln", "Übelkeit", "Angst, die Kontrolle zu verlieren"],
    red: ["Engegefühl in der Brust"],
    redWarn: "Brustschmerz oder Druck – vor allem zum ersten Mal oder mit Ausstrahlung in Arm oder Kiefer – bitte ärztlich abklären. Im Zweifel 144 anrufen.",
    triggers: ["Stress", "Menschenmenge", "Enge Räume", "Koffein", "Wenig Schlaf", "Alkohol", "Kein Auslöser erkennbar"],
    plan: ["Atem-Begleiter starten", "5-4-3-2-1: Was siehst, hörst, fühlst du gerade?", "Kaltes Wasser über die Hände", "Jemanden anrufen, dem du vertraust", "Dir sagen: Das geht vorbei"],
    redFlags: ["Brustschmerz oder Druck, der in Arm, Kiefer oder Rücken ausstrahlt", "Atemnot, die nicht besser wird", "Gedanken, dir etwas anzutun – Telefonseelsorge 142, rund um die Uhr"],
    helper: ["Ruhig sprechen und gemeinsam langsam atmen", "Nicht drängen, einfach dabeibleiben", "Bei Brustschmerz oder Bewusstlosigkeit: 144"],
    daily: ["stress", "sleep"], tool: "breathing",
    questions: "z. B. Welche Therapie passt zu mir? Gibt es Übungen für zwischendurch?",
  },
  gout: {
    name: "Gichtanfall", hint: "Plötzlich heißes, geschwollenes Gelenk", word: "Anfall", icon: "gout", phrase: "einen Gichtanfall",
    color: "#a8661a", soft: "#f8efe2",
    intensity: { label: "Schmerz", question: "Wie stark ist der Schmerz jetzt?" },
    locations: ["Großzehe", "Fuß/Sprunggelenk", "Knie", "Hand/Finger", "Ellbogen", "anderes Gelenk"],
    symptoms: ["Rötung", "Schwellung", "Überwärmung", "berührungsempfindlich", "Fieber"],
    red: ["Fieber"],
    redWarn: "Fieber zusammen mit einem heißen, geschwollenen Gelenk bitte noch heute ärztlich abklären lassen, um eine Gelenkentzündung durch Bakterien auszuschließen.",
    triggers: ["Alkohol", "Viel Fleisch/Innereien", "Meeresfrüchte", "Süße Getränke", "Wenig getrunken", "Fasten/Diät", "Neues Medikament"],
    plan: ["Medikament wie verordnet", "Gelenk hochlagern und schonen", "Kühlen (nicht direkt auf die Haut)", "Genug trinken, wenn erlaubt"],
    redFlags: ["Fieber oder Schüttelfrost zusammen mit dem Gelenk", "Mehrere Gelenke gleichzeitig betroffen", "Erster Anfall – bitte ärztlich abklären"],
    helper: ["Gelenk hochlagern und nicht berühren", "Bei Fieber: noch heute zum Arzt oder 1450"],
    daily: ["water"], tool: null,
    questions: "z. B. Wie hoch ist meine Harnsäure? Brauche ich eine Dauertherapie?",
  },
  period: {
    name: "Regelschmerzen", hint: "Starke Periodenschmerzen, Endometriose", word: "Schmerzphase", icon: "period", phrase: "starke Regelschmerzen",
    color: "#b8466f", soft: "#f9e9ef",
    intensity: { label: "Schmerz", question: "Wie stark ist der Schmerz jetzt?" },
    locations: ["Unterbauch", "Rücken", "Beine", "Darm/Blase"],
    symptoms: ["Krämpfe", "sehr starke Blutung", "Übelkeit", "Durchfall", "Kopfschmerzen", "Schwindel", "Schmerzen beim Stuhlgang/Wasserlassen"],
    red: ["sehr starke Blutung"],
    redWarn: "Sehr starke Blutung mit Schwindel oder Kreislaufproblemen bitte sofort ärztlich abklären – 1450, bei Bewusstlosigkeit 144.",
    triggers: ["Stress", "Wenig Schlaf", "Wenig Bewegung", "Kälte"],
    plan: ["Schmerzmittel wie verordnet", "Wärme: Wärmflasche oder Bad", "Sanfte Bewegung oder Dehnen", "Ausruhen"],
    redFlags: ["Plötzlicher, sehr starker einseitiger Unterbauchschmerz – vor allem, wenn eine Schwangerschaft möglich ist", "Fieber zusammen mit Unterbauchschmerzen", "Sehr starke Blutung mit Schwindel oder Ohnmacht"],
    helper: ["Wärme anbieten, Ruhe ermöglichen", "Bei Ohnmacht oder sehr starker Blutung: 144"],
    daily: ["cycle"], tool: null,
    questions: "z. B. Könnte es Endometriose sein? Welche Behandlung kommt infrage?",
  },
  hypo: {
    name: "Unterzucker", hint: "Hypoglykämie bei Diabetes", word: "Unterzucker", icon: "hypo", phrase: "Unterzucker",
    color: "#b5591a", soft: "#fbeee3",
    intensity: { label: "Beschwerden", question: "Wie schlecht fühlst du dich gerade?" },
    locations: null,
    symptoms: ["Zittern", "Schwitzen", "Heißhunger", "Herzrasen", "Konzentrationsprobleme", "Sehstörungen", "Verwirrtheit", "Bewusstlosigkeit"],
    red: ["Verwirrtheit", "Bewusstlosigkeit"],
    redWarn: "Bei Verwirrtheit oder Bewusstlosigkeit nichts in den Mund geben: stabile Seitenlage und sofort 144. Ein Notfallmedikament nur, wenn es verordnet ist.",
    triggers: ["Mahlzeit ausgelassen", "Sport", "Alkohol", "Insulin/Medikament", "Stress", "Krankheit"],
    plan: ["Schnelle Kohlenhydrate, wie in der Schulung besprochen", "Nach 15 Minuten erneut messen", "Wenn besser: etwas Kleines essen", "Kein Auto fahren"],
    redFlags: ["Bewusstlosigkeit oder Krampfanfall", "Wert steigt trotz Zucker nicht an", "Verwirrtheit, sodass nicht mehr sicher geschluckt werden kann"],
    helper: ["Ist die Person wach und kann schlucken: Traubenzucker oder ein süßes Getränk geben", "Bei Bewusstlosigkeit: nichts in den Mund, stabile Seitenlage, 144"],
    daily: ["meds"], tool: "glucose",
    questions: "z. B. Muss meine Therapie angepasst werden? Brauche ich ein Notfallset?",
  },
};

// A condition the person defines themselves: generic, no presets.
export function customCondition(c) {
  return {
    name: c.name, hint: "Eigene Anfallsart", word: "Anfall", icon: "custom", phrase: `„${c.name}“`,
    color: c.color || "#5b6472", soft: c.soft || "#eef0f3",
    intensity: { label: "Stärke", question: "Wie stark ist es jetzt?" },
    locations: null, symptoms: c.symptoms || [], red: [], redWarn: "", triggers: c.triggers || [],
    plan: [], redFlags: [], helper: [], daily: [], tool: null, questions: "",
  };
}

// Everything a profile can track once a day. Which ones show up depends on the chosen conditions.
export const TRACKERS = {
  water: { name: "Trinken", hint: "Gläser à 250 ml", icon: "drop" },
  sleep: { name: "Schlaf", hint: "Stunden letzte Nacht", icon: "moon" },
  stress: { name: "Stress", hint: "Wie angespannt war der Tag?", icon: "wave" },
  peakflow: { name: "Peak-Flow", hint: "Morgens messen, in l/min", icon: "gauge" },
  cycle: { name: "Periode", hint: "Heute Periode?", icon: "calendar" },
  meds: { name: "Tabletten", hint: "Dauermedikation abhaken", icon: "pill" },
};
export const STRESS = ["sehr wenig", "wenig", "mittel", "viel", "sehr viel"];
export const SLOTS = ["morgens", "mittags", "abends", "nachts"];

export function getCondition(profile, id) {
  if (CONDITIONS[id]) return { id, ...CONDITIONS[id] };
  const c = profile?.custom?.find(x => x.id === id);
  return c ? { id, ...customCondition(c) } : { id, ...customCondition({ name: "Unbekannt" }) };
}
export const activeConditions = p => (p?.conditions || []).map(id => getCondition(p, id));
export const condStyle = c => `--c:${c.color};--cs:${c.soft}`;

// default plan, unless the person changed it
export function planFor(profile, id) {
  const saved = profile.plans?.[id];
  if (saved) return saved;
  const c = getCondition(profile, id);
  return { steps: c.plan.map((text, i) => ({ id: "s" + i, text })), meds: [] };
}

// trackers suggested by a set of conditions (plus "meds" whenever daily meds exist)
export function suggestedTrackers(ids, profile) {
  const set = new Set();
  ids.forEach(id => getCondition(profile, id).daily.forEach(t => set.add(t)));
  return [...set];
}
