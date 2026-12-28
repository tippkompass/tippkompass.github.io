// Karriere: Autos, Tuning, Rennen und die Fahrweise der Gegner. Ohne Grafik.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const cfg = o => ({ finish: 'glanz', roof: 'paint', rim: '#c9ccd0', rimStyle: 2, caliper: '#d8210f', stripe: '', smoke: '#ffffff', glow: '', ...o });
const auto = (name, jahr, text, price, f, power, grip, tone, o) => ({ name, jahr, text, price, f, power, grip, tone, cfg: cfg(o) });
export const CARS = {
  rost: auto('Rostlaube', '1956', 'Eine Tür klemmt, ein Licht fehlt.', 0, 1, .74, .87, 1.2, { paint: '#d3c29a', finish: 'matt', rim: '#6f7276', rimStyle: 3, caliper: '#111214' }),
  kiste: auto('Blechkiste', '1979', 'Eckig, laut, fährt geradeaus.', 2200, 1.3, .80, .90, 1.15, { paint: '#8b7a55', finish: 'matt', rim: '#6f7276', rimStyle: 3, caliper: '#111214' }),
  keil84: auto('Keil 84', '1984', 'Motor vorn, Klappaugen, gut ausbalanciert.', 4500, 1.5, .84, .93, 1.12, { paint: '#b01c14' }),
  rund: auto('Rundling 80', '1980', 'Heckmotor, runde Augen, viel Chrom.', 8000, 1.7, .88, .94, 1.1, { paint: '#0c3f2a', rimStyle: 4 }),
  rund80: auto('Rundling Turbo', '1988', 'Dicke Backen, giftiger Turbo.', 15000, 2.2, .96, .965, 1.04, { paint: '#c9c4b8', rim: '#8d9094' }),
  rund94: auto('Rundling 94', '1994', 'Glatt gebügelt und handlich.', 22000, 2.6, .99, .985, 1.02, { paint: '#5b2a86', finish: 'metallic' }),
  mitte98: auto('Mittling 98', '1998', 'Motor in der Mitte, dreht sofort ein.', 28000, 2.9, .98, 1.01, 1.05, { paint: '#e0a818', rimStyle: 0 }),
  rundgt: auto('Rundling GT', '2006', 'Tief, breit, vier LED-Augen.', 38000, 3.4, 1.05, 1.015, .98, { paint: '#1f6fd6', finish: 'metallic', rim: '#1b1c1e', rimStyle: 0 }),
  strom20: auto('Stromer 20', '2020', 'Viertürer mit Strom, zieht wie verrückt.', 52000, 3.9, 1.14, .995, .55, { paint: '#eceae4', finish: 'perl', rim: '#1b1c1e' }),
  rundrs24: auto('Rundling RS', '2024', 'Rennwagen mit Nummernschild.', 75000, 4.6, 1.12, 1.045, .95, { paint: '#2f8f4e', rim: '#b88a2c', rimStyle: 1 }),
  falke: auto('Falke V8', '2023', 'Der Traumwagen.', 95000, 5, 1.16, 1.04, .92, { paint: '#d8210f', finish: 'metallic', roof: '#0b0b0c', rim: '#8d9094', rimStyle: 0, caliper: '#f2b705' }),
  vision26: auto('Vision 26', '2026', 'Studie aus der Zukunft, tausend PS.', 160000, 6, 1.24, 1.06, .5, { paint: '#a9b4b8', finish: 'metallic', roof: '#0b0b0c', rim: '#1b1c1e', caliper: '#54ff9b', glow: '#ffffff' }),
};
// Tuning: Stufen mit Namen, Wirkung pro Stufe
export const PARTS = {
  motor: { name: 'Motor', steps: ['Serie', 'Offener Luftfilter', 'Turbo', 'Rennmotor'], power: .07 },
  reifen: { name: 'Reifen', steps: ['Serie', 'Sport', 'Semi-Slick', 'Slick'], grip: .032 },
  fahrwerk: { name: 'Tieferlegung', steps: ['Serie', 'Sportfedern', 'Gewindefahrwerk', 'Rennfahrwerk'], grip: .008, angle: .05 },
  auspuff: { name: 'Auspuff', steps: ['Serie', 'Doppelrohr', 'Vier Rohre, offen'], power: .025 },
  breitbau: { name: 'Breitbau', steps: ['Serie', 'Verbreiterte Kotflügel'], grip: .025, cost: 2 },
  innen: { name: 'Innenraum', steps: ['Serie', 'Schalensitze und Sportlenkrad', 'Leder und Alcantara', 'Rennausbau mit Käfig'], angle: .015, grip: .004 },
  fluegel: { name: 'Heckflügel', steps: ['Ohne', 'Bürzel', 'Doppelflügel'], grip: .012 },
};
export const partPrice = (car, part, step) => Math.round([400, 900, 1900][step] * (PARTS[part].cost || 1) * CARS[car].f / 50) * 50;
export const tuneOf = (car, up = {}) => { const o = { power: CARS[car].power, grip: CARS[car].grip, angle: 1 }; for (const k in PARTS) for (const w of ['power', 'grip', 'angle']) o[w] += (up[k] || 0) * (PARTS[k][w] || 0); return o; };
export const PAY = [1, .5, .28, .12, .08, .05];

// Jede Liga: Rennen gegen drei, Grosser Preis gegen fuenf, Duell gegen den Chef. pace = Tempo der Gegner.
const liga = (name, track, boss, spruch, cars, bossCar, pace, plus, prize, laps) => ({ name, track, boss, events: [
  { id: track + '-r', art: 'race', track, laps, pace, cars: cars.slice(0, 3), prize, name: 'Rennen' },
  { id: track + '-g', art: 'gp', track, laps, pace: pace + .008, cars, prize: prize * 1.5, name: 'Grosser Preis' },
  { id: track + '-x', art: 'duell', track, laps, pace: pace + plus, cars: [bossCar], boss, spruch, prize: prize * 2.2, name: 'Duell gegen ' + boss } ] });
export const LIGEN = [
  liga('Schrottliga', 'hafen', 'Reto', 'Mit der Schüssel? Viel Glück.', ['kiste', 'rost', 'rost', 'kiste', 'rost'], 'keil84', .668, .03, 1000, 2),
  liga('Bergliga', 'pass', 'Nadja', 'Hier oben kenne ich jede Kurve.', ['keil84', 'kiste', 'rund', 'kiste', 'rost'], 'rund', .737, .025, 2000, 1),
  liga('Stadtliga', 'stadt', 'Kenji', 'Hier kenne ich jede Ampel.', ['rund80', 'rund', 'keil84', 'rund', 'kiste'], 'rund80', .775, .03, 3600, 1),
  liga('Canyonliga', 'wueste', 'Rosa', 'Schluck Staub, Kleiner.', ['rund94', 'rund80', 'mitte98', 'rund80', 'rund'], 'rundgt', .795, .035, 6500, 1),
  liga('Eisliga', 'winter', 'Aino', 'Eis verzeiht nichts. Ich auch nicht.', ['rundgt', 'mitte98', 'strom20', 'rund94', 'rund80'], 'rundrs24', .855, .045, 11000, 1),
  liga('Königsliga', 'finale', 'Der Falke', 'Bis hierher hat es noch keiner geschafft.', ['falke', 'rundrs24', 'strom20', 'rundgt', 'rundrs24'], 'vision26', .905, .085, 18000, 2),
];
export const EVENTS = LIGEN.flatMap((l, i) => l.events.map((e, k) => Object.assign(e, { liga: i, k })));

// Tempo-Profil: wie schnell die Strecke an jeder Stelle geht (pace 1 = sehr stark)
export function profile(tr, pace, grip) {
  const lat = 15.5 * pace * pace * Math.min(1, grip * 1.04), brk = 9 * grip, n = tr.N, v = new Float32Array(n);
  for (let i = 0; i < n; i++) { let k = 0; for (let j = -2; j <= 2; j++) k += Math.abs(tr.P[(i + j + n) % n].k) / 5; v[i] = Math.min(50 * pace, Math.sqrt(lat / Math.max(k * .86, .002))); }
  for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 2 * brk * tr.ds));
  return v;
}
// Fahrer mit Charakter: Namen, Mut, Konstanz und Linie sind bei jedem Rennen anders
const VORN = ['Lena', 'Marco', 'Nina', 'Jonas', 'Elif', 'Luca', 'Mia', 'Noah', 'Sara', 'Timo', 'Alina', 'Dario', 'Jana', 'Fabio', 'Leonie', 'Nico', 'Ayla', 'Sven', 'Chiara', 'Remo'];
export const fahrer = (n, boss) => { const v = [...VORN].sort(() => Math.random() - .5); return Array.from({ length: n }, (_, i) => ({ name: boss || v[i], mut: boss ? .9 : .25 + Math.random() * .7, ruhe: boss ? .93 : .55 + Math.random() * .4, linie: (Math.random() - .5) * .8, spaet: Math.random() })); };
export class Rival {
  constructor(tr, pace, grip, start, lane, ch = null) { this.ch = ch || { name: '', mut: .5, ruhe: .8, linie: 0, spaet: .5 }; this.form = 1; this.formZ = 1; this.formT = 0; this.fehler = 0; this.fs = 0; this.druck = 0; Object.assign(this, { tr, pace, prof: profile(tr, pace, grip), s: start, v: 0, off: lane, bias: lane * .45, ov: 0, wheelF: 0, wheelR: 0, steer: 0, ax: 0, ay: 0, slip: 0, x: 0, z: 0, h: 0, time: 0, done: false }); this.place(); }
  place() { const { tr } = this, n = tr.N, s = ((this.s % n) + n) % n, i = Math.floor(s), f = s - i, a = tr.P[i], b = tr.P[(i + 1) % n], nx = a.nx + (b.nx - a.nx) * f, nz = a.nz + (b.nz - a.nz) * f; this.x = a.x + (b.x - a.x) * f + nx * this.off; this.z = a.z + (b.z - a.z) * f + nz * this.off; const dh = Math.atan2(Math.sin(b.h - a.h), Math.cos(b.h - a.h)); this.h = a.h + dh * f + this.slip; this.k = a.k; this.t = a; }
  step(dt, others, playerS, goal) {
    const { tr } = this, n = tr.N, i = ((Math.floor(this.s) % n) + n) % n; let km = 0; for (let j = 0; j < 16; j++) km += tr.P[(i + j) % n].k / 16;
    // Gummiband, damit es spannend bleibt
    const gap = (this.s - playerS) * tr.ds, rb = clamp(1 - gap * .0007, .94, 1.05), ch = this.ch;
    // Tagesform schwankt langsam, wie bei einem Menschen
    this.formT -= dt; if (this.formT < 0) { this.formT = 3 + Math.random() * 5; this.formZ = 1 + (Math.random() - .5) * (1 - ch.ruhe) * .07; } this.form += (this.formZ - this.form) * Math.min(1, dt * .5);
    let want = this.prof[i] * rb * this.form; if (this.done) want = 12;
    // Fehler: in Kurven verbremst oder zu weit raus, dann wieder einfangen
    if (!this.done && this.fehler <= 0 && Math.abs(km) > .006 && this.v > 12 && Math.random() < dt * (1 - ch.ruhe) * .09) { this.fehler = .9 + Math.random() * 1.1; this.fs = Math.sign(km) || 1; }
    if (this.fehler > 0) { this.fehler -= dt; want *= .86; }
    let lane = clamp(km * 130 * (1 + ch.linie * .3), -(tr.hw - 2.4), tr.hw - 2.4) * .8 + this.bias + (this.fehler > 0 ? -this.fs * 2.6 * Math.min(1, this.fehler) : 0);
    const gerade = Math.abs(km) < .004; let hinter = false;
    for (const o of others) { if (o === this) continue; const d = (o.s - this.s) * tr.ds, mensch = !o.tr;
      // Windschatten auf der Geraden
      if (gerade && d > 2 && d < 16 && Math.abs(o.off - this.off) < 1.6) want *= 1 + .035 * (1 - d / 16);
      if (d > -3 && d < 11 && Math.abs(o.off - this.off) < 2.3) { hinter = d > 0; const seite = this.druck || (o.off > 0 ? -1 : 1); lane = o.off + seite * 2.9; if (d > 0 && d < 5.5) want = Math.min(want, o.v * (.96 + ch.mut * .05)); }
      // Verteidigen: mutige Fahrer machen die Tuer zu, wenn du dicht dran bist
      if (mensch && gerade && d < -2 && d > -14 && ch.mut > .45 && this.fehler <= 0) lane += clamp(o.off - lane, -1.6, 1.6) * (ch.mut - .4) * .9; }
    // Beim Ueberholen fuer eine Seite entscheiden und dranbleiben
    if (hinter) { if (!this.druck) this.druck = Math.random() < .5 ? -1 : 1; want *= 1 + ch.mut * .03; } else if (Math.random() < dt * .5) this.druck = 0;
    lane = clamp(lane, -(tr.hw - 1.4), tr.hw - 1.4);
    const a = this.v < want ? Math.min(7.6 * this.pace, 270 * this.pace / Math.max(this.v, 6)) : Math.max(-10, (want - this.v) * 5); this.v = Math.max(0, this.v + a * dt); this.ax = a;
    this.ov += (clamp((lane - this.off) * (1.1 + (this.fehler > 0 ? .5 : 0)), -4.5, 4.5) * Math.min(1, this.v / 8) - this.ov) * Math.min(1, dt * 3); this.off = clamp(this.off + this.ov * dt, -(tr.hw + 1.4), tr.hw + 1.4);
    this.s += this.v * dt / (tr.ds * Math.max(.6, 1 - this.k * this.off)); const sl = clamp(this.k * 9, -.42, .42) * clamp(this.v / 14, 0, 1) + this.ov / Math.max(this.v, 8) * .6 + (this.fehler > 0 ? this.fs * .22 * Math.sin(this.fehler * 7) : 0); this.slip += (sl - this.slip) * Math.min(1, dt * 4);
    this.ay = this.v * this.v * this.k; this.steer = clamp(this.k * 2.7 - this.slip * .7, -.5, .5); this.wheelF += this.v / .345 * dt; this.wheelR = this.wheelF; if (!this.done) { this.time += dt; if (this.s >= goal) this.done = true; } this.place();
  }
}
// Rempler zwischen zwei Autos (je zwei Kreise). Gibt die Wucht zurueck.
export function bump(ph, r) {
  let best = 0; const S = Math.sin(ph.h), C = Math.cos(ph.h), s = Math.sin(r.h), c = Math.cos(r.h); if (Math.hypot(ph.x - r.x, ph.z - r.z) > 5) return 0;
  for (const a of [1.15, -1.15]) for (const b of [1.15, -1.15]) {
    const dx = ph.x + S * a - r.x - s * b, dz = ph.z + C * a - r.z - c * b, d = Math.hypot(dx, dz) || .01, ov = 2.02 - d; if (ov <= 0) continue; const nx = dx / d, nz = dz / d;
    ph.x += nx * ov * .55; ph.z += nz * ov * .55; r.off = clamp(r.off - (nx * r.t.nx + nz * r.t.nz) * ov * .45, -r.tr.hw - 1.4, r.tr.hw + 1.4); r.s -= (nx * r.t.tx + nz * r.t.tz) * ov * .45 / r.tr.ds;
    let wx = S * ph.vx + C * ph.vy, wz = C * ph.vx - S * ph.vy; const vn = (wx - r.t.tx * r.v - r.t.nx * r.ov) * nx + (wz - r.t.tz * r.v - r.t.nz * r.ov) * nz; if (vn >= 0) continue;
    const j = -vn * .62; wx += nx * j; wz += nz * j; ph.vx = S * wx + C * wz; ph.vy = C * wx - S * wz; ph.r += (nx * C - nz * S) * a * j * .10; r.v = Math.max(0, r.v - (nx * r.t.tx + nz * r.t.tz) * j * .8); r.ov -= (nx * r.t.nx + nz * r.t.nz) * j; best = Math.max(best, -vn);
  }
  return best;
}
