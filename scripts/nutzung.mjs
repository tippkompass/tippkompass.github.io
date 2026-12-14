// Zählt, wie viele Leute Tippkompass und Notenretter benutzen. Nur Zahlen, keine Namen oder E-Mails.
// Läuft täglich im Workflow nutzung.yml und schreibt flynn-hq/nutzung.json (für das Dashboard FLYNN HQ).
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
let konten = 0, neu7 = 0, aktiv7 = 0, aktiv1 = 0, aktiv30 = 0, token;
do {
  const seite = await auth.listUsers(1000, token);
  for (const u of seite.users) {
    konten++;
    const m = u.metadata, zuletzt = Math.max(zeit(m.lastRefreshTime), zeit(m.lastSignInTime));
    if (jetzt - zeit(m.creationTime) < 7 * TAG) neu7++;
    if (jetzt - zuletzt < TAG) aktiv1++;
    if (jetzt - zuletzt < 7 * TAG) aktiv7++;
    if (jetzt - zuletzt < 30 * TAG) aktiv30++;
  }
  token = seite.pageToken;
} while (token);

const anzahl = async (name, filter) => {
  try { let q = db.collection(name); if (filter) q = q.where(...filter); return (await q.count().get()).data().count; }
  catch (e) { console.log("Zählen fehlgeschlagen:", name, e.message); return null; }
};
const heute = new Date(jetzt).toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" });
const werte = {
  tippkompass: { konten, neu7, aktivHeute: aktiv1, aktiv7, aktiv30, spielstaende: await anzahl("players"), gruppen: await anzahl("groups") },
  notenretter: { erinnerungen: await anzahl("notenabos"), teilen: await anzahl("notenfreunde", ["aus", "==", false]) },
};

const datei = "flynn-hq/nutzung.json";
let alt = {};
try { alt = JSON.parse(readFileSync(datei, "utf8")); } catch {}
const verlauf = (alt.verlauf || []).filter((x) => x.d !== heute);
verlauf.push({ d: heute, konten, aktiv7, aktivHeute: aktiv1 });
const neu = { stand: new Date(jetzt).toISOString(), ...werte, verlauf: verlauf.slice(-90) };
writeFileSync(datei, JSON.stringify(neu, null, 1) + "\n");
console.log("Nutzung:", JSON.stringify(werte));
