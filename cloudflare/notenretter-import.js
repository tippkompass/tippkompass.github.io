// Notenretter: Screenshot-Import mit KI (Cloudflare Worker)
//
// Nimmt einen verkleinerten NESA-Screenshot vom Notenretter entgegen, lässt ihn von Claude Haiku 5.5
// auslesen und gibt die Noten als festes JSON zurück.
//
// Einrichtung (Cloudflare-Dashboard):
//   - Secret ANTHROPIC_API_KEY  (Settings > Variables and Secrets, Typ "Secret")
//   - KV-Namespace gebunden als LIMITS (Bindings > KV namespace, Variable name: LIMITS)
//
// Datenschutz: Das Bild wird nur an Anthropic weitergereicht. Es wird hier weder gespeichert
// noch geloggt. Im Speicher LIMITS liegen nur Zähler (Geräte-ID und ein gekürzter Hash der IP, 48 h).

const ERLAUBTE_HERKUNFT = ["https://tippkompass.github.io"];
const MODELL = "claude-haiku-5-5";
const PRO_GERAET_UND_TAG = 20;   // Screenshots pro Gerät und Tag
const PRO_IP_UND_TAG = 60;       // Schutz, falls jemand die Geräte-ID wechselt (Schulnetz: viele Geräte, eine IP)
const GESAMT_PRO_TAG = 250;      // Notbremse für die Kosten (und das Gratis-Limit von Cloudflare KV)
const MAX_BILD_ZEICHEN = 1_200_000; // Base64, entspricht etwa 900 KB JPEG
const BILDTYPEN = ["image/jpeg", "image/png", "image/webp"];

// Festes Antwort-Schema (Structured Output): Claude muss genau so antworten.
export const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["ist_noten_uebersicht", "bildqualitaet", "faecher", "hinweis"],
  properties: {
    ist_noten_uebersicht: {
      type: "boolean",
      description: "true, wenn das Bild eine Notenübersicht aus NESA / schulNetz (oder einer ähnlichen Schulplattform) zeigt.",
    },
    bildqualitaet: {
      type: "string",
      enum: ["gut", "teilweise_unleserlich", "unscharf"],
      description: "Wie gut die Noten lesbar sind.",
    },
    hinweis: {
      type: "string",
      description: "Kurzer Hinweis auf Deutsch, falls etwas unklar ist (sonst leerer String).",
    },
    faecher: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["fach", "fach_original", "schnitt_angezeigt", "noten"],
        properties: {
          fach: { type: "string", description: "Ausgeschriebener Fachname auf Deutsch, z. B. 'Mathematik' für 'M' oder 'MAT-3a'." },
          fach_original: { type: "string", description: "Fachbezeichnung genau wie auf dem Bild." },
          schnitt_angezeigt: {
            anyOf: [{ type: "number" }, { type: "null" }],
            description: "Der auf dem Bild angezeigte Schnitt dieses Fachs, sonst null.",
          },
          noten: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["datum", "titel", "note", "gewichtung", "gewichtung_art", "unsicher"],
              properties: {
                datum: { type: "string", description: "Datum der Prüfung als JJJJ-MM-TT. Leerer String, wenn nicht lesbar oder ohne Jahr." },
                titel: { type: "string", description: "Thema / Bezeichnung der Prüfung, sonst leerer String." },
                note: { anyOf: [{ type: "number" }, { type: "null" }], description: "Die Note (1 bis 6, auch mit Dezimalstellen). null, wenn nicht lesbar." },
                gewichtung: { anyOf: [{ type: "number" }, { type: "null" }], description: "Die Gewichtung genau wie angezeigt (z. B. 1, 0.5, 2 oder 25 für 25 %). null, wenn keine angezeigt wird." },
                gewichtung_art: { type: "string", enum: ["faktor", "prozent", "keine"], description: "faktor = Zahl wie 1 oder 0.5; prozent = Prozentwert; keine = keine Gewichtung sichtbar." },
                unsicher: {
                  type: "array",
                  items: { type: "string", enum: ["fach", "datum", "note", "gewichtung"] },
                  description: "Felder, die schlecht lesbar oder geraten sind.",
                },
              },
            },
          },
        },
      },
    },
  },
};

export const ANWEISUNG = [
  "Du liest Noten aus Screenshots der Schweizer Schulplattform NESA (schulNetz) einer Kantonsschule.",
  "Gib jede einzelne Prüfungsnote genau einmal zurück, gruppiert nach Fach.",
  "Regeln:",
  "- Nur Werte übernehmen, die auf dem Bild stehen. Nichts erfinden, nichts ergänzen.",
  "- Schweizer Noten gehen von 1 bis 6 (6 ist die beste). Dezimalstellen übernehmen, wie sie dastehen (z. B. 4.75).",
  "- Zeilen wie Schnitt, Durchschnitt, Zeugnisnote oder Total sind keine Prüfungen. Den Schnitt eines Fachs nur in schnitt_angezeigt eintragen.",
  "- Datumsangaben wie 12.03.2025 als 2025-03-12 schreiben. Fehlt das Jahr oder ist es unleserlich: leerer String und 'datum' in unsicher.",
  "- Gewichtung so übernehmen, wie sie angezeigt wird, und die Art angeben (Faktor wie 1 oder 0.5, oder Prozent).",
  "- Alles, was abgeschnitten, verdeckt, unscharf oder geraten ist, in unsicher eintragen. Lieber einmal zu viel als zu wenig.",
  "- Zeigt das Bild keine Notenübersicht: ist_noten_uebersicht = false und faecher leer.",
  "- Namen von Personen und Schulen nie in die Antwort schreiben.",
].join("\n");

export default {
  async fetch(request, env) {
    const herkunft = request.headers.get("Origin") || "";
    const cors = ERLAUBTE_HERKUNFT.includes(herkunft)
      ? {
          "Access-Control-Allow-Origin": herkunft,
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, X-Geraet, X-Bildtyp",
          "Access-Control-Max-Age": "86400",
          Vary: "Origin",
        }
      : null;
    const antwort = (status, daten) =>
      new Response(JSON.stringify(daten), {
        status,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...(cors || {}) },
      });
    const fehler = (status, code, meldung, extra) => antwort(status, { ok: false, fehler: code, meldung, ...(extra || {}) });

    if (!cors) return fehler(403, "herkunft", "Der Import funktioniert nur im Notenretter.");
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return fehler(405, "methode", "Nur POST ist erlaubt.");
    if (!env.ANTHROPIC_API_KEY || !env.LIMITS) return fehler(503, "einrichtung", "Der Import ist noch nicht fertig eingerichtet.");

    const geraet = request.headers.get("X-Geraet") || "";
    const typ = request.headers.get("X-Bildtyp") || "";
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(geraet)) return fehler(400, "anfrage", "Ungültige Anfrage.");
    if (!BILDTYPEN.includes(typ)) return fehler(415, "format", "Dieses Bildformat kann ich nicht lesen.");
    const laenge = Number(request.headers.get("Content-Length") || 0);
    if (laenge > MAX_BILD_ZEICHEN) return fehler(413, "zu_gross", "Das Bild ist zu gross.");

    // Limits prüfen, bevor das Bild gelesen wird
    const tag = new Date().toISOString().slice(0, 10);
    const ipHash = await kurzHash((request.headers.get("CF-Connecting-IP") || "?") + "|" + tag);
    const schluessel = [`g:${tag}:${geraet}`, `i:${tag}:${ipHash}`, `t:${tag}`];
    const [nGeraet, nIp, nTotal] = await Promise.all(schluessel.map((k) => env.LIMITS.get(k).then((v) => Number(v) || 0)));
    if (nGeraet >= PRO_GERAET_UND_TAG || nIp >= PRO_IP_UND_TAG)
      return fehler(429, "limit", `Du hast heute schon ${PRO_GERAET_UND_TAG} Screenshots auswerten lassen. Morgen geht es wieder.`, { rest: 0 });
    if (nTotal >= GESAMT_PRO_TAG)
      return fehler(429, "limit_gesamt", "Heute wurden schon sehr viele Screenshots ausgewertet. Morgen geht es wieder.", { rest: 0 });

    const bild = await request.text();
    if (bild.length > MAX_BILD_ZEICHEN) return fehler(413, "zu_gross", "Das Bild ist zu gross.");
    if (bild.length < 100 || !/^[A-Za-z0-9+/]+={0,2}$/.test(bild)) return fehler(400, "bild", "Das Bild ist beschädigt. Versuch es nochmals.");

    const ablauf = { expirationTtl: 48 * 3600 };
    const zaehlen = (plus) =>
      Promise.all([
        env.LIMITS.put(schluessel[0], String(nGeraet + plus), ablauf),
        env.LIMITS.put(schluessel[1], String(nIp + plus), ablauf),
        env.LIMITS.put(schluessel[2], String(nTotal + plus), ablauf),
      ]);
    await zaehlen(1);

    // Anfrage an Claude. Das Bild (nur Base64-Zeichen, oben geprüft) wird ohne erneutes JSON-Umwandeln eingesetzt.
    const vorlage = JSON.stringify({
      model: MODELL,
      max_tokens: 16000,
      system: ANWEISUNG,
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: typ, data: "@@BILD@@" } },
            { type: "text", text: "Lies alle Noten aus diesem Screenshot aus." },
          ],
        },
      ],
    });
    const [vor, nach] = vorlage.split('"@@BILD@@"');

    let r;
    try {
      r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2026-10-21" },
        body: vor + '"' + bild + '"' + nach,
      });
    } catch {
      await zaehlen(0);
      return fehler(503, "ki_nicht_erreichbar", "Die Auswertung ist gerade nicht erreichbar. Versuch es später nochmals.");
    }
    if (!r.ok) {
      if (r.status === 401 || r.status === 403) { await zaehlen(0); return fehler(503, "einrichtung", "Der Import ist falsch eingerichtet (API-Schlüssel)."); }
      if (r.status === 429 || r.status === 529 || r.status >= 500) { await zaehlen(0); return fehler(503, "ki_ueberlastet", "Die Auswertung ist gerade überlastet. Versuch es in ein paar Minuten nochmals."); }
      if (r.status === 400 || r.status === 413) return fehler(422, "bild", "Dieses Bild konnte nicht ausgewertet werden. Mach einen neuen Screenshot.");
      return fehler(502, "ki_fehler", "Bei der Auswertung ist etwas schiefgelaufen. Versuch es nochmals.");
    }
    let m;
    try { m = await r.json(); } catch { return fehler(502, "ki_fehler", "Bei der Auswertung ist etwas schiefgelaufen. Versuch es nochmals."); }
    if (m.stop_reason === "refusal") return fehler(422, "abgelehnt", "Dieses Bild kann nicht ausgewertet werden.");
    if (m.stop_reason === "max_tokens") return fehler(422, "zu_viel", "Auf dem Bild sind sehr viele Noten. Mach lieber mehrere kleinere Screenshots.");
    const text = (m.content || []).find((b) => b.type === "text");
    let daten;
    try { daten = JSON.parse(text.text); } catch { return fehler(502, "ki_fehler", "Die Antwort der Auswertung war unvollständig. Versuch es nochmals."); }
    return antwort(200, { ok: true, rest: Math.max(0, PRO_GERAET_UND_TAG - nGeraet - 1), ...daten });
  },
};

async function kurzHash(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 8).map((x) => x.toString(16).padStart(2, "0")).join("");
}
