// Karriere: Autos, Tuning, Rennen und die Fahrweise der Gegner. Ohne Grafik.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const cfg = o => ({ finish: 'glanz', roof: 'paint', rim: '#c9ccd0', rimStyle: 2, caliper: '#d8210f', stripe: '', smoke: '#ffffff', glow: '', ...o });
export const CARS = {
  rost: { name: 'Rostlaube', text: 'Schrott, aber deiner.', price: 0, f: 1, power: .74, grip: .87, tone: 1.2, cfg: cfg({ paint: '#d3c29a', finish: 'matt', rim: '#6f7276', rimStyle: 3, caliper: '#111214' }) },
  kiste: { name: 'Blechkiste', text: 'Eckig, laut, fährt geradeaus.', price: 2200, f: 1.3, power: .80, grip: .90, tone: 1.15, cfg: cfg({ paint: '#8b7a55', finish: 'matt', rim: '#6f7276', rimStyle: 3, caliper: '#111214' }) },
  rund: { name: 'Rundling 70', text: 'Heckmotor, runde Augen, viel Chrom.', price: 5000, f: 1.6, power: .86, grip: .93, tone: 1.1, cfg: cfg({ paint: '#3f7d6b' }) },
  rund80: { name: 'Rundling Turbo', text: 'Dickere Backen, giftiger Turbo.', price: 15000, f: 2.3, power: .97, grip: .97, tone: 1.04, cfg: cfg({ paint: '#c9c4b8', rim: '#8d9094' }) },
  rundgt: { name: 'Rundling GT', text: 'Der moderne Enkel, tief und breit.', price: 34000, f: 3.4, power: 1.06, grip: 1.01, tone: .98, cfg: cfg({ paint: '#1f6fd6', finish: 'metallic', rim: '#1b1c1e', rimStyle: 0 }) },
  falke: { name: 'Falke V8', text: 'Der Traumwagen.', price: 70000, f: 5, power: 1.13, grip: 1.04, tone: .92, cfg: cfg({ paint: '#d8210f', finish: 'metallic', roof: '#0b0b0c', rim: '#8d9094', rimStyle: 0, caliper: '#f2b705' }) },
};
// Tuning: Stufen mit Namen, Wirkung pro Stufe
export const PARTS = {
  motor: { name: 'Motor', steps: ['Serie', 'Offener Luftfilter', 'Turbo', 'Rennmotor'], power: .07 },
  reifen: { name: 'Reifen', steps: ['Serie', 'Sport', 'Semi-Slick', 'Slick'], grip: .032 },
  fahrwerk: { name: 'Tieferlegung', steps: ['Serie', 'Sportfedern', 'Gewindefahrwerk', 'Rennfahrwerk'], grip: .008, angle: .05 },
  auspuff: { name: 'Auspuff', steps: ['Serie', 'Doppelrohr', 'Vier Rohre, offen'], power: .025 },
  breitbau: { name: 'Breitbau', steps: ['Serie', 'Angeschraubte Backen'], grip: .025, cost: 2 },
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
  liga('Schrottliga', 'hafen', 'Reto', 'Mit der Schüssel? Viel Glück.', ['kiste', 'rost', 'rost', 'kiste', 'rost'], 'rund', .668, .03, 1000, 2),
  liga('Bergliga', 'pass', 'Nadja', 'Hier oben kenne ich jede Kurve.', ['rund', 'kiste', 'rund', 'kiste', 'rost'], 'rund', .737, .025, 2000, 1),
  liga('Nachtliga', 'stadt', 'Kenji', 'Bei Regen fahre ich am liebsten.', ['rund80', 'rund', 'rund', 'rund', 'kiste'], 'rund80', .775, .03, 3600, 1),
  liga('Canyonliga', 'wueste', 'Rosa', 'Schluck Staub, Kleiner.', ['rund80', 'rund80', 'rund', 'rund80', 'rund'], 'rundgt', .795, .035, 6000, 1),
  liga('Eisliga', 'winter', 'Aino', 'Eis verzeiht nichts. Ich auch nicht.', ['rundgt', 'rund80', 'rundgt', 'rund80', 'rund80'], 'rundgt', .85, .04, 9500, 1),
  liga('Königsliga', 'finale', 'Der Falke', 'Bis hierher hat es noch keiner geschafft.', ['falke', 'rundgt', 'falke', 'rundgt', 'rundgt'], 'falke', .895, .065, 16000, 2),
];
export const EVENTS = LIGEN.flatMap((l, i) => l.events.map((e, k) => Object.assign(e, { liga: i, k })));

// Tempo-Profil: wie schnell die Strecke an jeder Stelle geht (pace 1 = sehr stark)
export function profile(tr, pace, grip) {
  const lat = 15.5 * pace * pace * Math.min(1, grip * 1.04), brk = 9 * grip, n = tr.N, v = new Float32Array(n);
  for (let i = 0; i < n; i++) { let k = 0; for (let j = -2; j <= 2; j++) k += Math.abs(tr.P[(i + j + n) % n].k) / 5; v[i] = Math.min(50 * pace, Math.sqrt(lat / Math.max(k * .86, .002))); }
  for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 2 * brk * tr.ds));
  return v;
}
export class Rival {
  constructor(tr, pace, grip, start, lane) { Object.assign(this, { tr, pace, prof: profile(tr, pace, grip), s: start, v: 0, off: lane, bias: lane * .45, ov: 0, wheelF: 0, wheelR: 0, steer: 0, ax: 0, ay: 0, slip: 0, x: 0, z: 0, h: 0, time: 0, done: false }); this.place(); }
  place() { const { tr } = this, n = tr.N, s = ((this.s % n) + n) % n, i = Math.floor(s), f = s - i, a = tr.P[i], b = tr.P[(i + 1) % n], nx = a.nx + (b.nx - a.nx) * f, nz = a.nz + (b.nz - a.nz) * f; this.x = a.x + (b.x - a.x) * f + nx * this.off; this.z = a.z + (b.z - a.z) * f + nz * this.off; const dh = Math.atan2(Math.sin(b.h - a.h), Math.cos(b.h - a.h)); this.h = a.h + dh * f + this.slip; this.k = a.k; this.t = a; }
  step(dt, others, playerS, goal) {
    const { tr } = this, n = tr.N, i = ((Math.floor(this.s) % n) + n) % n; let km = 0; for (let j = 0; j < 16; j++) km += tr.P[(i + j) % n].k / 16;
    // Gummiband, damit es spannend bleibt
    const gap = (this.s - playerS) * tr.ds, rb = clamp(1 - gap * .0007, .94, 1.05); let want = this.prof[i] * rb; if (this.done) want = 12;
    let lane = clamp(km * 130, -(tr.hw - 2.4), tr.hw - 2.4) * .8 + this.bias;
    for (const o of others) { if (o === this) continue; const d = (o.s - this.s) * tr.ds; if (d > -3 && d < 11 && Math.abs(o.off - this.off) < 2.3) { lane = o.off + (o.off > 0 ? -2.9 : 2.9); if (d > 0 && d < 5.5) want = Math.min(want, o.v * .97); } }
    lane = clamp(lane, -(tr.hw - 1.4), tr.hw - 1.4);
    const a = this.v < want ? Math.min(7.6 * this.pace, 270 * this.pace / Math.max(this.v, 6)) : Math.max(-10, (want - this.v) * 5); this.v = Math.max(0, this.v + a * dt); this.ax = a;
    this.ov += (clamp((lane - this.off) * 1.1, -4.5, 4.5) * Math.min(1, this.v / 8) - this.ov) * Math.min(1, dt * 3); this.off = clamp(this.off + this.ov * dt, -(tr.hw + 1.4), tr.hw + 1.4);
    this.s += this.v * dt / (tr.ds * Math.max(.6, 1 - this.k * this.off)); const sl = clamp(this.k * 9, -.42, .42) * clamp(this.v / 14, 0, 1) + this.ov / Math.max(this.v, 8) * .6; this.slip += (sl - this.slip) * Math.min(1, dt * 4);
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
