// Notenretter: schickt am Vorabend einer Prüfung eine Push-Nachricht mit der nötigen Note.
// Läuft auf GitHub (Workflow notenretter-push.yml), nur wenn die Secrets FIREBASE_SA und NOTENRETTER_VAPID_PRIVATE gesetzt sind.
// Die App schreibt nach notenabos/{zufällige ID}: sub (Push-Adresse) und pruef (Liste {d, f, t}).
// Nur dieses Skript liest notenabos und schreibt notengesendet (Admin-Zugang umgeht die Regeln).

export const VAPID_PUBLIC = "BG_Dczw-UWGLEpkABQ5fliA7DDVEoMXqSN308C-K-bWAEngGt6sw5bOMArK9qpaIYhtrazhypqXV3er4YAIQhb0";
const TAG = 864e5;

// Datum und Stunde in der Schweiz
export function zuerich(now) {
  const t = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date(now));
  const g = (n) => t.find((x) => x.type === n).value;
  return { datum: `${g("year")}-${g("month")}-${g("day")}`, stunde: Number(g("hour")) };
}
export function plusTag(datum) {
  const [y, m, d] = datum.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}
const schluessel = (s) => String(s).normalize("NFKD").replace(/[^A-Za-z0-9]/g, "").slice(0, 30) || "x";

export function nachricht(p, morgen) {
  const fach = String(p.f || "").replace(/\s+/g, " ").trim().slice(0, 24);
  const text = String(p.t || "").trim().slice(0, 160);
  return {
    title: fach ? `Morgen: Prüfung in ${fach}` : "Morgen hast du eine Prüfung",
    body: text || "Viel Erfolg!",
    tag: `pruef-${morgen}-${schluessel(fach)}`,
    url: "./#kanti",
  };
}

// db: Firestore (Admin), senden(sub, payloadText): Promise
export async function lauf(db, { now = Date.now(), senden, sofort = false, log = console.log } = {}) {
  const { datum, stunde } = zuerich(now);
  if (!sofort && (stunde < 17 || stunde > 21)) {
    log(`Notenretter: ${stunde} Uhr in Zürich, gesendet wird zwischen 17 und 21 Uhr`);
    return { gesendet: 0, entfernt: 0, fehler: 0, uebersprungen: true };
  }
  const morgen = plusTag(datum);
  const abos = await db.collection("notenabos").get();
  let gesendet = 0, entfernt = 0, fehler = 0;
  for (const doc of abos.docs) {
    let sub, pruef;
    try { sub = JSON.parse(doc.data().sub); pruef = JSON.parse(doc.data().pruef || "[]"); } catch { continue; }
    if (!sub || typeof sub.endpoint !== "string" || !Array.isArray(pruef)) continue;
    for (const p of pruef) {
      if (!p || p.d !== morgen) continue;
      const msg = nachricht(p, morgen);
      const ref = db.collection("notengesendet").doc(`${doc.id}_${morgen}_${schluessel(p.f)}`);
      if ((await ref.get()).exists) continue;
      try {
        await senden(sub, JSON.stringify(msg));
        await ref.set({ at: now });
        gesendet++;
      } catch (e) {
        const code = e && e.statusCode;
        if (code === 404 || code === 410) { await doc.ref.delete(); entfernt++; break; } // App deinstalliert / abgemeldet
        fehler++;
        log(`Senden fehlgeschlagen (${code || (e && e.message) || "?"})`);
      }
    }
  }
  // Aufräumen: Merker älter als 14 Tage
  const alt = await db.collection("notengesendet").where("at", "<", now - 14 * TAG).limit(300).get();
  for (const d of alt.docs) await d.ref.delete();
  log(`Notenretter: ${abos.size} Abos, ${gesendet} Erinnerungen für ${morgen} gesendet, ${entfernt} abgemeldete entfernt, ${fehler} Fehler`);
  return { gesendet, entfernt, fehler, uebersprungen: false };
}

// Direkt aufgerufen (GitHub)
if (typeof process !== "undefined" && import.meta.url === `file://${process.argv[1]}`) {
  const sa = process.env.FIREBASE_SA, priv = process.env.VAPID_PRIVATE_KEY;
  if (!sa || !priv) { console.log("Notenretter: Secrets fehlen (FIREBASE_SA / NOTENRETTER_VAPID_PRIVATE), übersprungen"); process.exit(0); }
  const { initializeApp, cert } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  const webpush = (await import("web-push")).default;
  initializeApp({ credential: cert(JSON.parse(sa)) });
  webpush.setVapidDetails("https://tippkompass.github.io/notenretter/", VAPID_PUBLIC, priv.trim());
  const r = await lauf(getFirestore(), {
    sofort: process.env.SOFORT === "true",
    senden: (sub, text) => webpush.sendNotification(sub, text, { TTL: 6 * 3600, urgency: "high" }),
  });
  if (r.fehler && !r.gesendet) process.exitCode = 1;
}
