// Wochen-Rangliste fuer Gruppen. Wer den Code kennt, sieht Spitznamen und Punkte der Gruppe.
// Schutz: Jeder Eintrag gehoert dem Geraet, das ihn angelegt hat (Hash-Kette wie beim Notenretter).
const BASE = 'https://firestore.googleapis.com/v1/projects/tipkompass/databases/(default)/documents', KEY = '?key=AIzaSyB1s_gUsDwx5kgW8cxbJEX-ReOm6tec5kk';
export const ONLINE = false; // erst einschalten, wenn die Datenbank-Regel fuer querlage veroeffentlicht ist
export const week = (t = Date.now()) => Math.floor((t - 345600000) / 604800000); // Montag 00:00 UTC
export const weekLeft = () => { const ms = (week() + 1) * 604800000 + 345600000 - Date.now(), d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24; return d ? `${d} ${d === 1 ? 'Tag' : 'Tage'} ${h} Std.` : `${h} Std.`; };
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', rnd = (n, abc) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => abc[b % abc.length]).join('');
export const newCode = () => rnd(8, ABC), newId = () => rnd(20, 'abcdefghijklmnopqrstuvwxyz0123456789'), okCode = c => /^[A-Z2-9]{8}$/.test(c);
const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join(''), b64 = b => btoa(String.fromCharCode(...b));
const secret = async (me, code, w, k) => hex(await sha(`${me.key}|${code}|${w}|${k}`));
const call = (u, o = {}) => fetch(u, { ...o, credentials: 'omit', referrerPolicy: 'no-referrer' });
export async function list(code, w) {
  const r = await call(`${BASE}/querlage/${code}/${w}${KEY}&pageSize=100`); if (!r.ok) throw new Error('lesen ' + r.status); const j = await r.json();
  return (j.documents || []).map(d => ({ id: d.name.split('/').pop(), n: d.fields.n.stringValue, p: +d.fields.p.integerValue })).sort((a, b) => b.p - a.p);
}
export async function submit(me, code, w, points) {
  const path = `/querlage/${code}/${w}/${me.id}`, g = await call(BASE + path + KEY); let k = 0, old = null; if (g.ok) { old = (await g.json()).fields; k = +old.k.integerValue + 1; if (+old.p.integerValue >= points && old.n.stringValue === me.nick) return; points = Math.max(points, +old.p.integerValue); } else if (g.status !== 404) throw new Error('lesen ' + g.status);
  const f = { n: { stringValue: me.nick }, p: { integerValue: String(Math.round(points)) }, k: { integerValue: String(k) }, h: { bytesValue: b64(await sha(await secret(me, code, w, k))) } }; if (k) f.s = { stringValue: await secret(me, code, w, k - 1) };
  const r = await call(`${BASE}:commit${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ writes: [{ update: { name: 'projects/tipkompass/databases/(default)/documents' + path, fields: f }, currentDocument: { exists: !!k } }] }) }); if (!r.ok) throw new Error('speichern ' + r.status);
}
