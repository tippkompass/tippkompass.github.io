// Veröffentlicht firestore.rules in Firebase (Projekt aus dem Service-Account FIREBASE_SA).
// Läuft im Workflow firestore-regeln.yml, wenn sich firestore.rules ändert.
import { initializeApp, cert } from "firebase-admin/app";
import { getSecurityRules } from "firebase-admin/security-rules";
import { readFileSync } from "node:fs";

const sa = process.env.FIREBASE_SA;
if (!sa) { console.log("Secret FIREBASE_SA fehlt, nichts veröffentlicht"); process.exit(0); }
initializeApp({ credential: cert(JSON.parse(sa)) });
const quelle = readFileSync("firestore.rules", "utf8");
const r = await getSecurityRules().releaseFirestoreRulesetFromSource(quelle);
console.log("Firestore-Regeln veröffentlicht:", r.name, r.createTime);
