// Setzt die Version des Notenretters: Hash des Inhalts in index.html (APP_VERSION) und version.json.
// Die App vergleicht beides und lädt sich selbst neu, wenn es eine neuere Version gibt.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const datei = "notenretter/index.html";
const html = readFileSync(datei, "utf8");
const muster = /var APP_VERSION="[^"]*";/;
if (!muster.test(html)) { console.log("APP_VERSION nicht gefunden"); process.exit(1); }
const v = createHash("sha256").update(html.replace(muster, 'var APP_VERSION="";')).digest("hex").slice(0, 12);
const neu = html.replace(muster, `var APP_VERSION="${v}";`);
if (neu !== html) writeFileSync(datei, neu);
writeFileSync("notenretter/version.json", JSON.stringify({ v }) + "\n");
console.log("Notenretter-Version:", v);
