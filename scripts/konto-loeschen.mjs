// Einmalig: löscht die Tippkompass-Konten mit einer bestimmten E-Mail (nur als SHA-256 gespeichert) samt ihren Daten.
import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { createHash } from "node:crypto";

const ZIEL = "d44e6b95484d26943fb012a72cfb1f7539f3f6839c6f9752e0a010facd8ce249";
const sa = process.env.FIREBASE_SA;
if (!sa) { console.log("Secret FIREBASE_SA fehlt"); process.exit(1); }
initializeApp({ credential: cert(JSON.parse(sa)) });
const auth = getAuth(), db = getFirestore();
const hash = (m) => createHash("sha256").update(String(m || "").trim().toLowerCase()).digest("hex");

const uids = [];
let token;
do {
  const s = await auth.listUsers(1000, token);
  for (const u of s.users) {
    const mails = [u.email, ...u.providerData.map((p) => p.email)];
    if (mails.some((m) => m && hash(m) === ZIEL)) uids.push(u.uid);
  }
  token = s.pageToken;
} while (token);
console.log("Gefundene Konten:", uids.length);

let n = { spielstaende: 0, mitglieder: 0, welt: 0, rang: 0, wetten: 0, gruppen: 0, ausGruppeGenommen: 0 };
for (const uid of uids) {
  const gruppen = (await db.collection("groups").where("by", "==", uid).get()).docs.map((d) => d.id);
  for (const code of gruppen) {
    for (const col of ["members", "players"]) {
      const q = await db.collection(col).where("gruppe", "==", code).get();
      for (const d of q.docs) if (d.id !== uid) { await d.ref.update({ gruppe: null }); if (col === "members") n.ausGruppeGenommen++; }
    }
    await db.collection("groups").doc(code).delete(); n.gruppen++;
  }
  const weg = async (col, key) => { const r = db.collection(col).doc(uid); if ((await r.get()).exists) { await r.delete(); n[key]++; } };
  await weg("players", "spielstaende"); await weg("members", "mitglieder"); await weg("welt", "welt"); await weg("rang", "rang");
  const bets = await db.collection("bets").where("uid", "==", uid).get();
  for (const d of bets.docs) { await d.ref.delete(); n.wetten++; }
  await auth.deleteUser(uid);
}
console.log("Gelöscht: Konten", uids.length, JSON.stringify(n));
