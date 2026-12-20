// Macht aus flynn-hq/nutzung.json die Datendateien für das private Übersichts-Dashboard.
// Aufruf: node scripts/uebersicht.mjs <ausgabe-ordner>
// Schreibt apps.json (eine Zeile pro App) und verlauf.json (eine Zeile pro Tag).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const aus = process.argv[2] || "uebersicht-daten";
mkdirSync(aus, { recursive: true });
const n = JSON.parse(readFileSync("flynn-hq/nutzung.json", "utf8"));
const t = n.tippkompass || {}, r = n.notenretter || {};
const v = n.verlauf || [];
const vorWoche = v.length > 7 ? v[v.length - 8] : null;
const apps = [
  { app: "Tippkompass", konten: t.konten ?? null, neuHeute: t.neuHeute ?? null, neuWoche: t.neu7 ?? null, gegangen: t.gegangen ?? 0,
    aktivHeute: t.aktivHeute ?? null, aktivWoche: t.aktiv7 ?? null, besucherHeute: t.besucherHeute ?? 0, besucherWoche: t.besucherWoche ?? 0,
    neueBesucherWoche: t.neueBesucherWoche ?? 0, gruppen: t.gruppen ?? null, kontenVorWoche: vorWoche ? vorWoche.konten : null,
    kommentare: "keine Kommentarfunktion", stand: n.stand },
  { app: "Notenretter", konten: null, neuHeute: r.neueBesucherHeute ?? 0, neuWoche: r.neueBesucherWoche ?? 0, gegangen: null,
    aktivHeute: r.besucherHeute ?? 0, aktivWoche: r.besucherWoche ?? 0, besucherHeute: r.besucherHeute ?? 0, besucherWoche: r.besucherWoche ?? 0,
    neueBesucherWoche: r.neueBesucherWoche ?? 0, teilen: r.teilen ?? null, verbunden: r.verbunden ?? null, erinnerungen: r.erinnerungen ?? null,
    kommentare: "keine Kommentarfunktion", stand: n.stand },
];
const bt = n.besucherTage || {};
const tage = new Map();
for (const x of v) tage.set(x.d, { tag: x.d, konten: x.konten, neueKonten: x.neu ?? null, gegangen: x.gegangen ?? null, tippkompass: x.tkBesucher ?? null, notenretter: x.nrBesucher ?? null });
for (const [k, liste] of [["tippkompass", bt.tippkompass || []], ["notenretter", bt.notenretter || []]])
  for (const x of liste) { const z = tages(x.d); z[k] = x.besuche; }
function tages(d) { if (!tages.m) tages.m = tage; if (!tage.has(d)) tage.set(d, { tag: d, konten: null, neueKonten: null, gegangen: null, tippkompass: null, notenretter: null }); return tage.get(d); }
const verlauf = [...tage.values()].sort((a, b) => (a.tag < b.tag ? -1 : 1)).slice(-30);
writeFileSync(`${aus}/apps.json`, JSON.stringify(apps, null, 1));
writeFileSync(`${aus}/verlauf.json`, JSON.stringify(verlauf, null, 1));
console.log("Übersicht-Daten geschrieben:", aus, apps.length, "Apps,", verlauf.length, "Tage");
