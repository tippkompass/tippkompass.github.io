// Schaden: acht Zonen rund ums Auto, jede startet bei 100.
import { outline } from './car.js';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
// Reihenfolge im Kreis: vorne, vorne links, links, hinten links, hinten, hinten rechts, rechts, vorne rechts
export class Damage {
  constructor() { this.reset(); }
  reset() { this.z = Array(8).fill(100); this.flash = Array(8).fill(0); this.dirty = true; this.told = false; }
  // f, l: Richtung zum Hindernis im Auto-System (vorne, links); v: Wucht in m/s
  hit(f, l, v) {
    const n = Math.hypot(f, l) || 1; f /= n; l /= n; const d = clamp((v - 1.2) * 2.3, 0, 38); if (d < .4) return 0;
    // Das Auto ist laenger als breit, darum trifft es seitlich meist eine Ecke oder die ganze Flanke
    const i = Math.abs(l) > .95 ? (l > 0 ? 2 : 6) : Math.abs(f) > .95 ? (f > 0 ? 0 : 4) : l > 0 ? (f > 0 ? 1 : 3) : (f > 0 ? 7 : 5);
    for (const [k, w] of [[i, 1], [(i + 1) % 8, .32], [(i + 7) % 8, .32]]) { this.z[k] = Math.max(0, this.z[k] - d * w); this.flash[k] = Math.max(this.flash[k], w); } this.dirty = true; return d;
  }
  side(k) { const z = this.z; return z[k] * .5 + z[(k + 1) % 8] * .25 + z[(k + 7) % 8] * .25; }
  get front() { return this.side(0); } get left() { return this.side(2); } get rear() { return this.side(4); } get right() { return this.side(6); }
  // Was der Schaden mit dem Fahren macht
  effect() {
    const F = 1 - this.front / 100, B = 1 - this.rear / 100, Li = 1 - this.left / 100, Re = 1 - this.right / 100, all = (F + B + Li + Re) / 4;
    return { power: 1 - F * .34 - B * .08, angle: 1 - F * .24 - Math.max(Li, Re) * .08, grip: 1 - all * .23, rear: 1 - B * .10, pull: (Li - Re) * .20, wobble: Math.max(0, all - .12) * .11, smoke: clamp((F - .35) / .5), all };
  }
  draw(x, id, dt) {
    let live = this.dirty || this.id !== id; for (let i = 0; i < 8; i++) if (this.flash[i] > 0) { this.flash[i] = Math.max(0, this.flash[i] - dt * 1.6); live = true; } if (!live) return; this.dirty = false;
    if (this.id !== id) { this.id = id; this.o = outline(id); } const o = this.o, w = x.w, h = x.h, k = h * .63 / (o.front - o.rear), cx = w / 2, cy = h / 2, X = v => cx - v * k, Y = z => cy - (z - (o.front + o.rear) / 2) * k; x.clearRect(0, 0, w, h);
    const col = (v, f = 0) => `hsl(${v >= 60 ? 45 + (v - 60) * 2.3 : v * .75} ${84}% ${52 + f * 38}%)`;
    const path = (p, r = 1) => { x.beginPath(); p.forEach(([z, m]) => x.lineTo(X(m * r), Y(z))); [...p].reverse().forEach(([z, m]) => x.lineTo(X(-m * r), Y(z))); x.closePath(); };
    // Raeder
    x.fillStyle = '#0c0d0f'; for (const [z, t] of [[1.38, o.tf], [-1.32, o.tr]]) for (const s of [-1, 1]) x.fillRect(X(s * t) - .17 * k, Y(z + .35), .34 * k, .70 * k);
    x.save(); path(o.half); x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 4; x.fillStyle = '#0c0d0f'; x.fill(); x.shadowBlur = 0; x.clip();
    const R = (i, x0, x1, z0, z1) => { x.fillStyle = col(this.z[i], this.flash[i]); x.fillRect(X(x1), Y(z1), (x1 - x0) * k, (z1 - z0) * k); }, a = .42, zf = .92, zr = -.92, g = .035;
    R(0, -a + g, a - g, zf + g, 3); R(1, a + g, 2, zf + g, 3); R(7, -2, -a - g, zf + g, 3); R(2, g, 2, zr + g, zf - g); R(6, -2, -g, zr + g, zf - g); R(4, -a + g, a - g, -3, zr - g); R(3, a + g, 2, -3, zr - g); R(5, -2, -a - g, -3, zr - g); x.restore();
    // Kabine: Scheiben dunkel, Dach hell
    path(o.cab, .76); x.fillStyle = '#14181d'; x.fill(); path(o.cab.filter(([z]) => z < o.ws + .06 && z > o.rg[1] - .06), .64); x.fillStyle = 'rgba(238,236,228,.92)'; x.fill();
    // Risse in stark beschaedigten Zonen
    x.strokeStyle = 'rgba(10,10,12,.9)'; x.lineWidth = 1; const C = [[0, 1.62], [.66, 1.5], [.78, 0], [.7, -1.5], [0, -1.7], [-.7, -1.5], [-.78, 0], [-.66, 1.5]]; C.forEach(([u, z], i) => { const m = this.z[i] < 25 ? 3 : this.z[i] < 50 ? 2 : this.z[i] < 72 ? 1 : 0; for (let c = 0; c < m; c++) { const q = z + (c - (m - 1) / 2) * .3; x.beginPath(); x.moveTo(X(u - .17), Y(q + .1)); x.lineTo(X(u - .03), Y(q - .05)); x.lineTo(X(u + .04), Y(q + .07)); x.lineTo(X(u + .17), Y(q - .1)); x.stroke(); } });
    x.font = `italic 800 ${Math.round(h * .155)}px "Barlow Condensed",sans-serif`; x.textBaseline = 'middle'; x.shadowColor = 'rgba(0,0,0,.85)'; x.shadowBlur = 3; const T = (v, px, py, al) => { x.textAlign = al; x.fillStyle = col(v); x.fillText(Math.round(v), px, py); x.fillText(Math.round(v), px, py); };
    const mw = Math.max(...o.half.map(q => q[1]), o.tr + .17) * k + 3; T(this.front, cx, h * .085, 'center'); T(this.rear, cx, h * .925, 'center'); T(this.left, cx - mw, cy, 'right'); T(this.right, cx + mw, cy, 'left'); x.shadowBlur = 0;
  }
}
