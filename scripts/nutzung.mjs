// Zählt, wie viele Leute Tippkompass und Notenretter benutzen, und sammelt Sicherheits-Hinweise.
// Nur Zahlen, keine Namen, E-Mails oder IDs: die Datei ist öffentlich.
// Läuft täglich im Workflow nutzung.yml (vor dem Abendbericht) und schreibt flynn-hq/nutzung.json.
import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { readFileSync, writeFileSync } from "node:fs";

const sa = process.env.FIREBASE_SA;
if (!sa) { console.log("Secret FIREBASE_SA fehlt, nichts gezählt"); process.exit(0); }
initializeApp({ credential: cert(JSON.parse(sa)) });
const auth = getAuth(), db = getFirestore();

const jetzt = Date.now(), TAG = 864e5;
const zeit = (t) => (t ? new Date(t).getTime() : 0);
const datum = (ms) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" });
const heute = datum(jetzt);

// --- Konten (Tippkompass)
let konten = 0, neu1 = 0, neu7 = 0, aktiv7 = 0, aktiv1 = 0, aktiv30 = 0, ohneBestaetigung = 0, token;
do {
  const seite = await auth.listUsers(1000, token);
  for (const u of seite.users) {
    konten++;
    const m = u.metadata, erstellt = zeit(m.creationTime), zuletzt = Math.max(zeit(m.lastRefreshTime), zeit(m.lastSignInTime));
    if (jetzt - erstellt < TAG) neu1++;
    if (jetzt - erstellt < 7 * TAG) neu7++;
    if (jetzt - zuletzt < TAG) aktiv1++;
    if (jetzt - zuletzt < 7 * TAG) aktiv7++;
    if (jetzt - zuletzt < 30 * TAG) aktiv30++;
    if (u.email && !u.emailVerified && u.providerData.every((p) => p.providerId === "password")) ohneBestaetigung++;
  }
  token = seite.pageToken;
} while (token);

const anzahl = async (name, filter) => {
  try { let q = db.collection(name); if (filter) q = q.where(...filter); return (await q.count().get()).data().count; }
  catch (e) { console.log("Zählen fehlgeschlagen:", name, e.message); return null; }
};

// --- Anonyme Besucher (Sammlung zaehler, Dokumente <seite>-<YYYY-MM-DD>)
async function besucher(seite) {
  const tage = [];
  for (let i = 0; i < 30; i++) tage.push(datum(jetzt - i * TAG));
  const refs = tage.map((d) => db.collection("zaehler").doc(`${seite}-${d}`));
  const snaps = await db.getAll(...refs);
  const proTag = tage.map((d, i) => { const x = snaps[i].exists ? snaps[i].data() : {}; return { d, besuche: x.besuche || 0, neu: x.neu || 0 }; });
  const summe = (n, k) => proTag.slice(0, n).reduce((s, x) => s + x[k], 0);
  return { heute: proTag[0].besuche, neuHeute: proTag[0].neu, woche: summe(7, "besuche"), neuWoche: summe(7, "neu"), monat: summe(30, "besuche"), neuMonat: summe(30, "neu"), proTag: proTag.reverse() };
}

// --- Auffälligkeiten im Spielstand (nur Anzahl, keine IDs)
let komisch = 0;
try {
  const ps = await db.collection("players").select("wetten", "solo", "xpBank").get();
  for (const d of ps.docs) {
    const x = d.data();
    const viel = (x.wetten || []).length > 900 || (x.solo || []).length > 900;
    const xp = typeof x.xpBank === "number" && (x.xpBank < 0 || x.xpBank > 1e7);
    if (viel || xp) komisch++;
  }
} catch (e) { console.log("Spielstände prüfen fehlgeschlagen:", e.message); komisch = null; }

const datei = "flynn-hq/nutzung.json";
let alt = {};
try { alt = JSON.parse(readFileSync(datei, "utf8")); } catch {}
const gestern = (alt.verlauf || []).filter((x) => x.d !== heute).slice(-1)[0];
const gegangen = gestern && typeof gestern.konten === "number" ? Math.max(0, gestern.konten + neu1 - konten) : 0;

const tk = await besucher("tippkompass"), nr = await besucher("notenretter");
const werte = {
  tippkompass: {
    konten, neuHeute: neu1, neu7, gegangen, aktivHeute: aktiv1, aktiv7, aktiv30,
    spielstaende: await anzahl("players"), gruppen: await anzahl("groups"),
    besucherHeute: tk.heute, besucherWoche: tk.woche, neueBesucherHeute: tk.neuHeute, neueBesucherWoche: tk.neuWoche, besucherMonat: tk.monat,
  },
  notenretter: {
    besucherHeute: nr.heute, besucherWoche: nr.woche, neueBesucherHeute: nr.neuHeute, neueBesucherWoche: nr.neuWoche, besucherMonat: nr.monat,
    erinnerungen: await anzahl("notenabos"), teilen: await anzahl("notenfreunde", ["aus", "==", false]), verbunden: await anzahl("notensync"),
  },
  sicherheit: {
    neueKontenHeute: neu1, kontenOhneBestaetigung: ohneBestaetigung, auffaelligeSpielstaende: komisch,
    hinweise: [
      ...(neu1 >= 10 ? [`Ungewöhnlich viele neue Konten in 24 Stunden: ${neu1}`] : []),
      ...(komisch ? [`${komisch} Spielstand/Spielstände mit unmöglichen Werten`] : []),
      ...(gegangen >= 3 ? [`${gegangen} Konten seit gestern verschwunden`] : []),
    ],
  },
};

const verlauf = (alt.verlauf || []).filter((x) => x.d !== heute);
verlauf.push({ d: heute, konten, aktiv7, aktivHeute: aktiv1, neu: neu1, gegangen, tkBesucher: tk.heute, nrBesucher: nr.heute });
const neu = { stand: new Date(jetzt).toISOString(), ...werte, besucherTage: { tippkompass: tk.proTag, notenretter: nr.proTag }, verlauf: verlauf.slice(-90) };
writeFileSync(datei, JSON.stringify(neu, null, 1) + "\n");
console.log("Nutzung:", JSON.stringify(werte));
