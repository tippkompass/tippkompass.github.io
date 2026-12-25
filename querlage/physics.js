// Fahrphysik und Strecken: reine Mathematik, ohne Grafik.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class CarPhysics {
  constructor() { this.grip = 1; this.tune = { power: 1, angle: 1, rear: 1 }; this.reset(0, 0, 0); }
  reset(x, z, h) {
    Object.assign(this, { x, z, h, vx: 0, vy: 0, r: 0, steer: 0, slip: 0, spin: 0, wheelF: 0, wheelR: 0, ax: 0, ay: 0, sliding: 0, rg: 1, cut: 0 });
  }
  get speed() { return Math.hypot(this.vx, this.vy); }
  // vx = vorwaerts, vy = nach links, h = Fahrtrichtung (0 = +z)
  step(dt, inp) {
    const T = this.tune, g = 9.81, A = 1.35, B = 1.35, I = 1.9;
    const sp = this.speed;
    const beta = this.vx > 2 ? Math.atan2(this.vy, this.vx) : 0;
    this.slip = beta;
    // Lenkung: Eingabe plus automatisches Gegenlenken
    const max = (0.62 - 0.27 * clamp(sp / 40, 0, 1)) * T.angle;
    const assist = sp > 5 ? clamp(beta * 0.8, -0.6, 0.6) : 0;
    const target = clamp(inp.steer * max + assist, -0.78 * T.angle, 0.78 * T.angle);
    this.steer += (target - this.steer) * Math.min(1, dt * 9);

    // Gewichtsverlagerung: Bremsen entlastet das Heck, Gas entlastet die Front
    const N = g * 0.5, lt = clamp(this.ax * 0.15, -1.35, 0.3), limF = 1.95 * (N - lt * 0.7) * this.grip, limR0 = 1.85 * (N + lt) * this.grip * T.rear;
    const slideAmt = clamp((Math.abs(beta) - 0.1) / 0.25, 0, 1);
    this.sliding += (slideAmt - this.sliding) * Math.min(1, dt * 8);
    let latR = 1 - inp.throttle * 0.30 * Math.max(this.sliding, Math.abs(inp.steer) * clamp((sp - 6) / 8, 0, 1));
    if (inp.handbrake) latR *= 0.42;
    // Haftung reisst schnell ab, kommt aber nur allmaehlich zurueck
    this.rg += (latR - this.rg) * Math.min(1, dt * (latR < this.rg ? 16 : 5));
    const limR = limR0 * this.rg;
    this.cut = Math.max(0, this.cut - dt);

    // Antrieb und Bremse
    let fx = 0;
    if (inp.throttle > 0) fx += inp.throttle * Math.min(9.2, 330 / Math.max(sp, 6)) * T.power * (this.cut > 0 ? 0.25 : 1) * (0.35 + 0.65 * Math.min(1, this.grip * 1.1));
    if (inp.brake > 0) fx += this.vx > 0.6 ? -inp.brake * 11 * this.grip : -inp.brake * 4.5 * clamp(1 + this.vx / 9, 0, 1);
    if (inp.handbrake && sp > 0.5) fx -= Math.sign(this.vx) * 4.2 * this.grip;
    fx -= this.vx * 0.045 + Math.sign(this.vx) * Math.min(0.35, Math.abs(this.vx)) + this.vx * Math.abs(this.vx) * 0.0016;
    if (inp.offroad) fx -= this.vx * 0.28;

    const avx = Math.max(Math.abs(this.vx), 1.5), dir = this.vx < -0.3 ? -1 : 1;
    const af = this.steer * dir - Math.atan2(this.vy + A * this.r, avx);
    const ar = -Math.atan2(this.vy - B * this.r, avx);
    const tyre = (a) => Math.sin(1.45 * Math.atan(8.5 * a));
    const fyF = limF * tyre(af), fyR = limR * tyre(ar);

    const c = Math.cos(this.steer), s = Math.sin(this.steer);
    const ax = fx - fyF * s * 0.55, ay = fyF * c + fyR;
    this.vx += (ax + this.r * this.vy) * dt;
    this.vy += (ay - this.r * this.vx) * dt;
    let rd = (A * fyF * c - B * fyR) / I;
    // Dreher abfangen: ab ca. 40 Grad kommt ein Rueckstellmoment dazu
    const over = Math.max(0, Math.abs(beta) - 0.68);
    rd += Math.sign(beta) * over * 16 - this.r * (0.9 + over * 6);
    this.r = clamp(this.r + rd * dt, -3.2, 3.2);

    // Im Drift bleibt mit Gas mehr Schwung erhalten
    if (inp.throttle > 0 && this.sliding > 0.2 && sp > 5 && sp < 32) {
      const k = 3.4 * T.power * inp.throttle * this.sliding * dt * this.grip;
      this.vx += this.vx / sp * k; this.vy += this.vy / sp * k;
    }
    // Rangieren bei wenig Tempo
    if (sp < 4) {
      const k = Math.min(1, dt * 10) * (1 - sp / 4), kr = this.vx * Math.tan(this.steer) / (A + B);
      if (!(inp.throttle && inp.handbrake)) { this.r += (kr - this.r) * k; this.vy -= this.vy * k; }
      if (!inp.throttle && !inp.brake && sp < 0.25) this.vx = this.vy = 0;
    }
    const sh = Math.sin(this.h), ch = Math.cos(this.h);
    this.x += (sh * this.vx + ch * this.vy) * dt;
    this.z += (ch * this.vx - sh * this.vy) * dt;
    this.h += this.r * dt;
    this.ax += (ax - this.ax) * Math.min(1, dt * 7);
    this.ay += (ay - this.ay) * Math.min(1, dt * 7);
    this.spin = inp.throttle * Math.max(this.sliding, clamp(1 - sp / 7, 0, 1) * 0.8);
    this.wheelF += this.vx / 0.345 * dt;
    this.wheelR += (inp.handbrake ? 0 : this.vx / 0.345 + this.spin * 28) * dt;
  }
  // Aufprall an einer Wand mit Normale (nx,nz), die von der Wand wegzeigt
  hit(nx, nz, depth) {
    this.x += nx * depth; this.z += nz * depth;
    const sh = Math.sin(this.h), ch = Math.cos(this.h);
    let wx = sh * this.vx + ch * this.vy, wz = ch * this.vx - sh * this.vy;
    const vn = wx * nx + wz * nz;
    if (vn >= 0) return 0;
    wx -= nx * vn * 1.35; wz -= nz * vn * 1.35;
    const keep = 1 - Math.min(0.35, -vn * 0.02);
    wx *= keep; wz *= keep;
    this.vx = sh * wx + ch * wz; this.vy = ch * wx - sh * wz;
    // Nase entlang der Wand ausrichten
    const tx = -nz, tz = nx, side = Math.sign(sh * tx + ch * tz) || 1;
    const want = Math.atan2(tx * side, tz * side);
    const d = Math.atan2(Math.sin(want - this.h), Math.cos(want - this.h));
    this.r = this.r * 0.4 + clamp(d * 2.2, -1.5, 1.5) * Math.min(1, -vn / 6);
    return -vn;
  }
}

// Geschlossene Strecke aus Kontrollpunkten, alle 2 m abgetastet
export function buildTrack(points, halfWidth, offen = false) {
  const pts = points.map(p => [p[0] * 1.2, p[1] * 1.2]);
  const n = pts.length, raw = [];
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const wi = (i, m) => offen ? Math.max(0, Math.min(m - 1, i)) : ((i % m) + m) % m;
  for (let i = 0; i < (offen ? n - 1 : n); i++) for (let k = 0; k < 60; k++) {
    const p = [pts[wi(i - 1, n)], pts[i], pts[wi(i + 1, n)], pts[wi(i + 2, n)]], t = k / 60;
    raw.push([cr(p[0][0], p[1][0], p[2][0], p[3][0], t), cr(p[0][1], p[1][1], p[2][1], p[3][1], t)]);
  }
  const cum = [0];
  if (offen) raw.push([...pts[n - 1]]); for (let i = 1; i <= raw.length - (offen ? 1 : 0); i++) { const a = raw[i - 1], b = raw[i % raw.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const len = cum[cum.length - 1], N = Math.round(len / 2), P = [];
  let j = 0;
  for (let i = 0; i < N; i++) {
    const s = i * len / (offen ? N - 1 : N); while (cum[j + 1] < s && j < cum.length - 2) j++;
    const t = (s - cum[j]) / (cum[j + 1] - cum[j]), a = raw[j], b = raw[(j + 1) % raw.length];
    P.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t });
  }
  // glaetten, damit Kurven rund laufen
  for (let k = 0; k < 6; k++) { const q = P.map(p => ({ ...p })); for (let i = 0; i < N; i++) { const a = q[wi(i - 1, N)], b = q[wi(i + 1, N)]; P[i].x = (a.x + b.x + 2 * q[i].x) / 4; P[i].z = (a.z + b.z + 2 * q[i].z) / 4; } }
  for (let i = 0; i < N; i++) {
    const a = P[wi(i - 1, N)], b = P[wi(i + 1, N)], l = Math.hypot(b.x - a.x, b.z - a.z), p = P[i];
    p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; p.nx = p.tz; p.nz = -p.tx; // n zeigt nach links
    p.h = Math.atan2(p.tx, p.tz);
  }
  for (let i = 0; i < N; i++) { const a = P[wi(i - 2, N)].h, b = P[wi(i + 2, N)].h; P[i].k = Math.atan2(Math.sin(b - a), Math.cos(b - a)) / (4 * len / N); }
  // Drift-Zonen: dort, wo es eng wird
  const zones = []; let cur = null;
  for (let i = 0; i < N; i++) {
    const k = P[i].k;
    if (Math.abs(k) > 0.013) { if (!cur || cur.side !== Math.sign(k)) { cur = { a: i, b: i, side: Math.sign(k) }; zones.push(cur); } cur.b = i; } else cur = null;
  }
  return {
    P, N, len, offen, ds: len / N, hw: halfWidth, zones: zones.filter(z => z.b - z.a > 7),
    nearest(x, z) {
      let bi = 0, bd = 1e12;
      for (let i = 0; i < N; i++) { const p = P[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = i; } }
      const p = P[bi];
      return { i: bi, p, d: Math.sqrt(bd), off: (x - p.x) * p.nx + (z - p.z) * p.nz };
    }
  };
}
