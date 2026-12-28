// Der Sportwagen: eigene Form, komplett aus Kurven berechnet.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { innen, INNEN, CARBON } from './innen.js';
import { kratzer } from './schaden.js';
const SITZ = { rost: 'braun', kiste: 'braun', keil84: 'cognac', rund: 'tabak', rund80: 'tabak', rund94: 'tabak', mitte98: 'cognac', rundgt: 'tabak', strom20: 'tabak', rundrs24: 'tabak', falke: 'cognac', vision26: 'beige' };
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
// weiche Kurve durch Stuetzpunkte [[z,wert],...]
function curve(k) {
  const m = k.map((p, i) => { const a = k[Math.max(0, i - 1)], b = k[Math.min(k.length - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  return z => {
    if (z <= k[0][0]) return k[0][1]; const L = k.length - 1; if (z >= k[L][0]) return k[L][1];
    let i = 0; while (z > k[i + 1][0]) i++;
    const h = k[i + 1][0] - k[i][0], t = (z - k[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * k[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * k[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}
function spline(p, u) {
  const n = p.length - 1, f = clamp(u) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
  const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)];
  const q = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
  return [q(0), q(1)];
}

export const ZF = 1.38, ZR = -1.32, WR = 0.345, ARCH = 0.405;
const add = (k, d) => k.map(([z, v]) => [z, v + d]);
// Schnitt durch die Karosserie: Breite, Tiefe, Hoehen -> Stuetzpunkte von unten bis zur Mitte
const secSport = (w, b, d, s, h, c) => [[w * .90, b], [w * .985 - c * .8, b + d * .30], [w * .955 - c, b + d * .58], [w * .975 - c * .3, b + d * .82], [w * .875, s], [w * .66, mix(s, h, .72) - .012], [w * .34, h + .004], [0, h + .012]];
const secBox = (w, b, d, s, h) => [[w * .955, b], [w * .985, b + d * .30], [w, b + d * .60], [w * .985, b + d * .86], [w * .93, s], [w * .72, mix(s, h, .8)], [w * .36, h], [0, h + .006]];
const secRound = (w, b, d, s, h) => [[w * .90, b], [w * .985, b + d * .28], [w, b + d * .52], [w * .965, b + d * .78], [w * .84, s], [w * .64, mix(s, h, .62)], [w * .34, h + .004], [0, h + .016]];
const RW = [[-2.12, .70], [-1.85, .82], [-1.32, .905], [-.7, .86], [0, .825], [.7, .83], [1.38, .865], [1.75, .825], [2.08, .70]];
const RS = [[-2.12, .60], [-1.85, .74], [-1.32, .885], [-.7, .875], [0, .845], [.7, .84], [1.38, .845], [1.75, .795], [2.08, .62]];
const RH = [[-2.12, .60], [-1.85, .735], [-1.3, .87], [-.5, .87], [.5, .82], [.95, .79], [1.4, .70], [1.8, .59], [2.08, .50]];
const RB = [[-2.12, .34], [-1.8, .24], [-1.5, .19], [0, .18], [1.6, .19], [2.08, .27]];
const RR = [[-1.80, .73], [-1.4, .93], [-.9, 1.125], [-.3, 1.27], [.08, 1.285], [.42, 1.17], [.90, .80]];
const RC = [[-1.80, .40], [-1.4, .55], [-.7, .70], [0, .725], [.45, .71], [.90, .58]];
const SPEC = {
  falke: { W: [[-2.24, .93], [-1.9, .985], [-1.32, 1.01], [-.7, .955], [0, .90], [.7, .905], [1.38, .965], [1.85, .93], [2.32, .80]], S: [[-2.24, .90], [-1.9, .945], [-1.32, .955], [-.7, .86], [0, .765], [.7, .755], [1.38, .80], [1.85, .69], [2.32, .50]], H: [[-2.24, .89], [-1.9, .92], [-1.3, .90], [-.5, .82], [.5, .80], [.95, .765], [1.4, .69], [1.85, .585], [2.32, .46]], B: [[-2.24, .33], [-1.95, .24], [-1.6, .16], [0, .15], [1.6, .15], [2.32, .19]], R: [[-1.95, .90], [-1.4, 1.035], [-.8, 1.145], [-.2, 1.195], [.15, 1.175], [.5, 1.02], [1.0, .755]], C: [[-1.95, .50], [-1.4, .66], [-.7, .775], [0, .80], [.5, .77], [1.0, .60]], sec: secSport, front: 2.32, rear: -2.24, scoop: .085, fx: .13, fy: .34, ny: .34, rx: .05, ry: .16, rmy: .62, tumble: .24, bow: 1, sw: [-.62, .80], ws: .20, rg: [-1.62, -.70], tf: .80, tr: .835, low: 0, trim: 4 },
  // rundes Kleinauto mit freistehenden Kotfluegeln, stark verrostet
  rost: { W: [[-2.06, .50], [-1.78, .63], [-1.2, .70], [-.5, .725], [.3, .715], [.8, .64], [1.25, .52], [1.7, .43], [1.96, .34]], S: [[-2.06, .62], [-1.8, .81], [-1.2, .92], [-.5, .965], [.3, .965], [.8, .95], [1.25, .93], [1.7, .88], [1.96, .76]], H: [[-2.06, .66], [-1.8, .87], [-1.2, .985], [-.5, 1.02], [.3, 1.02], [.8, 1.03], [1.25, 1.03], [1.7, .985], [1.96, .84]], B: [[-2.06, .36], [-1.5, .27], [0, .24], [1.5, .27], [1.96, .34]], R: [[-1.30, .96], [-1.16, 1.20], [-.94, 1.40], [-.4, 1.50], [.08, 1.50], [.36, 1.37], [.66, 1.02]], C: [[-1.30, .52], [-1.0, .60], [-.5, .655], [0, .66], [.3, .645], [.66, .56]], sec: secRound, front: 1.96, rear: -2.06, scoop: 0, fx: .22, fy: .10, ny: .58, rx: .30, ry: .30, rmy: .55, tumble: .12, bow: .4, sw: [-1.0, .42], ws: .12, rg: [-1.24, -.96], tf: .672, tr: .672, low: -.03, trim: 1 },
  kiste: { W: [[-2.2, .81], [-1.9, .835], [-1.32, .85], [0, .85], [1.38, .85], [1.8, .84], [2.12, .81]], S: [[-2.2, .86], [-1.9, .895], [-1.3, .91], [0, .90], [1.3, .875], [1.9, .845], [2.12, .81]], H: [[-2.2, .88], [-1.9, .915], [-1.2, .925], [0, .92], [.8, .915], [1.4, .895], [1.9, .86], [2.12, .82]], B: [[-2.2, .32], [-1.8, .27], [0, .22], [1.7, .25], [2.12, .30]], R: [[-1.52, .90], [-1.28, 1.17], [-1.05, 1.36], [-.6, 1.41], [0, 1.42], [.26, 1.375], [.62, 1.13], [.92, .885]], C: [[-1.52, .68], [-1.05, .765], [0, .785], [.4, .775], [.92, .70]], sec: secBox, front: 2.12, rear: -2.2, scoop: 0, fx: .035, fy: .05, ny: .55, rx: .03, ry: .05, rmy: .6, tumble: .15, bow: .35, sw: [-1.0, .64], ws: .26, rg: [-1.46, -1.08], tf: .695, tr: .695, low: -.035, trim: 2 },
  rund: { W: RW, S: RS, H: RH, B: RB, R: RR, C: RC, sec: secRound, front: 2.08, rear: -2.12, scoop: 0, fx: .42, fy: .55, ny: .42, rx: .30, ry: .45, rmy: .46, tumble: .19, bow: .8, sw: [-.98, .62], ws: .12, rg: [-1.55, -.82], tf: .695, tr: .735, low: 0, trim: 2 },
  rund80: { W: RW.map(([z, v]) => [z, v + (z < -1 && z > -2 ? .055 : z > 1 && z < 1.7 ? .035 : .012)]), S: add(RS, .004), H: RH, B: add(RB, -.015), R: RR, C: RC, sec: secRound, front: 2.12, rear: -2.16, scoop: 0, fx: .34, fy: .42, ny: .42, rx: .22, ry: .34, rmy: .46, tumble: .19, bow: .8, sw: [-.98, .62], ws: .12, rg: [-1.55, -.82], tf: .73, tr: .79, low: .015, trim: 3 },
  rundgt: { W: RW.map(([z, v]) => [z * 1.03, v + (z < -1 ? .10 : z > 1 ? .085 : .06)]), S: RS.map(([z, v]) => [z * 1.03, v - .01]), H: RH.map(([z, v]) => [z * 1.03, v - .015]), B: RB.map(([z, v]) => [z * 1.03, v - .035]), R: RR.map(([z, v]) => [z * 1.03, v - .03]), C: add(RC, .045), sec: secRound, front: 2.142, rear: -2.183, scoop: .05, fx: .30, fy: .40, ny: .40, rx: .16, ry: .30, rmy: .48, tumble: .22, bow: .9, sw: [-1.0, .66], ws: .13, rg: [-1.6, -.84], tf: .775, tr: .825, low: .03, trim: 3 },
};
const at = (k, f) => k.map(([z, v]) => f(z, v)), R0 = SPEC.rund, D = o => ({ ...R0, ...o });
Object.assign(SPEC, {
  // 84: Keil mit Frontmotor und Klappscheinwerfern
  keil84: { k: 'keil', W: [[-2.16, .80], [-1.85, .86], [-1.32, .895], [-.6, .855], [.4, .845], [1.38, .875], [1.9, .84], [2.22, .76]], S: [[-2.16, .82], [-1.8, .885], [-1.3, .895], [-.4, .855], [.5, .82], [1.38, .785], [1.9, .68], [2.22, .56]], H: [[-2.16, .83], [-1.8, .90], [-1.2, .90], [0, .87], [.9, .835], [1.4, .785], [1.9, .675], [2.22, .56]], B: [[-2.16, .33], [-1.8, .24], [0, .18], [1.7, .19], [2.22, .27]], R: [[-1.92, .90], [-1.5, 1.02], [-.9, 1.19], [-.35, 1.275], [0, 1.27], [.3, 1.16], [.92, .84]], C: [[-1.92, .60], [-1.2, .70], [-.4, .745], [.1, .74], [.92, .62]], sec: secSport, front: 2.22, rear: -2.16, scoop: 0, fx: .12, fy: .28, ny: .42, rx: .06, ry: .12, rmy: .58, tumble: .19, bow: .7, sw: [-1.0, .66], ws: .10, rg: [-1.80, -.62], tf: .715, tr: .735, low: 0, trim: 3 },
  // 94: glatter, Stossfaenger in Wagenfarbe
  rund94: D({ k: 'rund', y: 94, W: at(RW, (z, v) => [z * 1.02, v + (z < -1 ? .045 : z > 1 ? .045 : .02)]), S: at(RS, (z, v) => [z * 1.02, v - (z > 1.2 ? .045 : .012)]), H: at(RH, (z, v) => [z * 1.02, v - .008]), B: at(RB, (z, v) => [z * 1.02, v - .03]), R: at(RR, (z, v) => [z * 1.03, v - .012]), front: 2.122, rear: -2.162, fx: .32, fy: .40, rx: .20, ry: .30, tf: .735, tr: .775, low: .012, trim: 3 }),
  // 98: Mittelmotor, Kabine weit vorn
  mitte98: D({ k: 'mitte', W: at(RW, (z, v) => [z, v + .035]), S: [[-2.12, .66], [-1.85, .79], [-1.32, .865], [-.7, .845], [0, .80], [.7, .795], [1.38, .805], [1.75, .735], [2.08, .57]], H: [[-2.12, .67], [-1.85, .80], [-1.3, .84], [-.5, .83], [.5, .80], [.95, .755], [1.4, .665], [1.8, .565], [2.08, .48]], B: at(RB, (z, v) => [z, v - .035]), R: [[-1.30, .85], [-1.0, .99], [-.6, 1.145], [-.1, 1.225], [.25, 1.215], [.6, 1.06], [1.08, .755]], C: [[-1.30, .52], [-.9, .64], [-.3, .715], [.3, .715], [1.08, .58]], fx: .30, fy: .36, rx: .16, ry: .22, rmy: .52, sw: [-.62, .82], ws: .28, rg: [-1.2, -.66], scoop: .055, tf: .735, tr: .765, low: .02, trim: 3 }),
  // 20: elektrischer Viertuerer
  strom20: { k: 'limo', W: [[-2.3, .82], [-1.95, .91], [-1.32, .96], [-.5, .905], [.4, .90], [1.38, .945], [1.9, .90], [2.28, .78]], S: [[-2.3, .80], [-1.9, .875], [-1.3, .915], [-.4, .875], [.5, .84], [1.38, .845], [1.9, .725], [2.28, .55]], H: [[-2.3, .82], [-1.9, .885], [-1.2, .89], [0, .87], [.9, .83], [1.38, .745], [1.9, .62], [2.28, .50]], B: [[-2.3, .30], [-1.9, .19], [0, .16], [1.7, .16], [2.28, .22]], R: [[-2.0, .90], [-1.5, 1.055], [-.9, 1.215], [-.25, 1.30], [.2, 1.29], [.6, 1.14], [1.18, .795]], C: [[-2.0, .56], [-1.3, .70], [-.4, .765], [.3, .76], [1.18, .62]], sec: secRound, front: 2.28, rear: -2.3, scoop: .03, fx: .20, fy: .34, ny: .40, rx: .08, ry: .14, rmy: .58, tumble: .22, bow: .9, sw: [-1.35, .90], ws: .32, rg: [-1.88, -.98], tf: .765, tr: .79, low: .02, trim: 3 },
  // 24: Rennversion fuer die Strasse
  rundrs24: D({ k: 'rund', y: 24, W: at(RW, (z, v) => [z * 1.05, v + (z < -1 ? .125 : z > 1 ? .115 : .065)]), S: at(RS, (z, v) => [z * 1.05, v - (z > 1.2 ? .02 : .005)]), H: at(RH, (z, v) => [z * 1.05, v - .02]), B: at(RB, (z, v) => [z * 1.05, v - .05]), R: at(RR, (z, v) => [z * 1.04, v - .035]), C: at(RC, (z, v) => [z * 1.04, v + .05]), front: 2.184, rear: -2.226, scoop: .06, fx: .25, fy: .34, ny: .38, rx: .11, ry: .22, rmy: .50, tumble: .23, bow: .9, sw: [-1.02, .68], ws: .13, rg: [-1.62, -.86], tf: .80, tr: .845, low: .035, trim: 4 }),
  // 26: Elektro-Studie
  vision26: { ...SPEC.falke, k: 'hyper', W: at(SPEC.falke.W, (z, v) => [z, v + (Math.abs(z) > 1 ? .015 : -.03)]), S: at(SPEC.falke.S, (z, v) => [z, v + (z > 1 && z < 2 ? .03 : -.015)]), H: at(SPEC.falke.H, (z, v) => [z, v - (z < 0 ? .06 : .03)]), R: [[-1.95, .80], [-1.4, .95], [-.7, 1.075], [0, 1.135], [.4, 1.09], [.8, .93], [1.25, .70]], C: [[-1.95, .30], [-1.4, .46], [-.6, .64], [.1, .70], [.6, .66], [1.25, .44]], scoop: .12, bow: 1.2, sw: [-.70, 1.02], ws: .22, rg: [-1.75, -.80], tumble: .26, low: .02 },
});
// Die Scheibe endet vor dem Kopf des Fahrers, dahinter beginnt das Dach
for (const [k, v] of Object.entries({ rost: .20, kiste: .30, keil84: .25, rund: .28, rund80: .28, rund94: .285, mitte98: .42, rundgt: .285, strom20: .47, rundrs24: .285, falke: .35, vision26: .42 })) SPEC[k].ws = v;
// Dachlinie: das Dach bleibt flach bis zur Scheibe, dort kommt eine klare Kante und die Scheibe laeuft gerade zur Haube
for (const [k, fall] of Object.entries({ rost: .035, kiste: .020, keil84: .022, rund: .038, rund80: .038, rund94: .036, mitte98: .036, rundgt: .036, strom20: .040, rundrs24: .036, falke: .040, vision26: .040 })) { const q = SPEC[k], e = q.R[q.R.length - 1], w = q.ws, pk = Math.max(...q.R.map(p => p[1])), pz = Math.min(w - .30, q.R.find(p => p[1] === pk)[0]), L = t => [mix(w, e[0], t), mix(pk - fall, e[1], t) + .030 * Math.sin(Math.PI * t) * (1 - t * .3)]; q.R = [...q.R.filter(p => p[0] < pz - .12), [pz, pk], [w - .13, pk - fall * .38], [w - .02, pk - fall * .86], L(.07), L(.3), L(.55), L(.8), [...e]]; }
for (const [k, a, h] of [['rund', .004, .004], ['rund80', .005, .006], ['rund94', .007, .012], ['mitte98', .009, .014], ['rundgt', .009, .016], ['rundrs24', .010, .020], ['strom20', .010, .018], ['keil84', .009, .010], ['falke', .006, .010], ['vision26', .008, .012]]) Object.assign(SPEC[k], { sik: a, hohl: h });
// Vertiefte Lufteinlaesse: vier Ecken [z, u], Tiefe, Zahl der Lamellen
{ const seit = [[-.93, .295], [-.66, .305], [-.58, .425], [-.85, .445]], ecke = [[1.97, .095], [2.19, .115], [2.19, .285], [1.99, .305]]; SPEC.rundgt.loch = [{ q: seit, d: .075, n: 3 }, { q: [[1.84, .13], [2.03, .15], [2.03, .25], [1.86, .27]], d: .05, n: 2 }]; SPEC.rund94.loch = [{ q: [[1.86, .14], [2.02, .155], [2.02, .225], [1.87, .235]], d: .04, n: 1 }]; SPEC.rundrs24.loch = [{ q: seit, d: .085, n: 3 }, { q: [[1.84, .10], [2.06, .13], [2.06, .27], [1.88, .31]], d: .07, n: 3 }, { q: [[1.34, .70], [1.62, .70], [1.57, .80], [1.29, .80]], d: .05, n: 3 }, { q: [[1.34, .84], [1.62, .84], [1.57, .93], [1.29, .93]], d: .05, n: 3 }]; SPEC.mitte98.loch = [{ q: [[1.82, .13], [1.99, .15], [1.99, .23], [1.84, .25]], d: .045, n: 2 }, { q: [[-.86, .17], [-.50, .22], [-.43, .35], [-.79, .40]], d: .10, n: 3 }]; SPEC.falke.loch = [{ q: [[-.88, .125], [-.40, .20], [-.33, .335], [-.80, .40]], d: .13, n: 3 }, { q: ecke, d: .07, n: 3 }, { q: [[1.16, .80], [1.42, .80], [1.35, .90], [1.09, .90]], d: .045, n: 3 }]; SPEC.strom20.loch = [{ q: [[1.96, .135], [2.16, .165], [2.13, .285], [1.93, .335]], d: .055, n: 2 }]; SPEC.vision26.loch = [{ q: [[-.90, .125], [-.40, .20], [-.33, .335], [-.80, .40]], d: .15, n: 0 }, { q: ecke, d: .08, n: 2 }, { q: [[1.12, .78], [1.42, .78], [1.32, .92], [1.02, .92]], d: .05, n: 0 }]; }
SPEC.rund.k = 'rund'; SPEC.rund.y = 80; SPEC.rund80.k = 'rund'; SPEC.rund80.y = 88; SPEC.rundgt.k = 'rund'; SPEC.rundgt.y = 6;
let Qn = 1; // Feinheit: 2 fuer das eigene Auto, 1 fuer Gegner
let EIG = true, WB = 0, P, W, S, H, B, ROOF, CB, FRONT, REAR;
function use(id) { P = SPEC[id]; [W, S, H, B, ROOF, CB] = [P.W, P.S, P.H, P.B, P.R, P.C].map(curve); FRONT = P.front; REAR = P.rear; }

// Breite der Karosserie auf Hoehe y und Lage der Nase an (x, y): Anbauteile folgen damit genau dem Blech
function bwide(z, y) { let m = 0, lo = 9; for (let i = 0; i < 40; i++) { const a = body(z, i / 40), c = body(z, (i + 1) / 40), y0 = Math.min(a[1], c[1]), y1 = Math.max(a[1], c[1]); lo = Math.min(lo, y0); if (y >= y0 && y <= y1) m = Math.max(m, mix(a[0], c[0], y1 - y0 < 1e-5 ? 0 : (y - a[1]) / (c[1] - a[1]))); } return y < lo ? bwide(z, lo + .004) : m; }
const noseY = () => [body(FRONT, 0)[1], body(FRONT, 1)[1]];
// Woelbung der Nase: laeuft ohne Kante aus dem Blech heraus. t = Rand zur Mitte, h = unten nach oben
const nasG = (t, h) => { t = clamp(t * 1.5); return t * t * (3 - 2 * t) * Math.pow(Math.max(0, 1 - (h * 2 - 1) ** 2), .85); };
function noseZ(x, y) { x = Math.abs(x); const [yl, yh] = noseY(); y = clamp(y, yl + .006, yh - .01); const e = bwide(FRONT, y); if (x < e) { const t = 1 - x / Math.max(e, .01), h = clamp((y - yl) / Math.max(.05, yh - yl)); return FRONT + .066 * nasG(t, h); } let a = FRONT - .5, c = FRONT; for (let i = 0; i < 16; i++) { const m = (a + c) / 2; if (bwide(m, y) > x) a = m; else c = m; } return a; }

// Umriss von oben, fuer die Schadensanzeige
export function outline(id) { use(id); WB = 0; const n = 28, o = { half: [], cab: [], front: FRONT, rear: REAR, tf: P.tf, tr: P.tr, sw: P.sw, rg: P.rg, ws: P.ws }; for (let i = 0; i <= n; i++) { const z = REAR + (FRONT - REAR) * i / n; let m = 0; for (let k = 0; k <= 12; k++) m = Math.max(m, body(z, k / 20)[0]); if (id === 'rost') for (const c of [ZF, ZR]) { const d = Math.abs(z - c); if (d < .56) m = Math.max(m, .46 + .375 * Math.sqrt(1 - (d / .56) ** 4)); } o.half.push([z, m]); } const c0 = P.R[0][0] + .12, c1 = P.R[P.R.length - 1][0]; for (let i = 0; i <= 12; i++) { const z = c0 + (c1 - c0) * i / 12; o.cab.push([z, CB(z) * .94]); } return o; }

function body(z, u) {
  const w = W(z), s = S(z), h = H(z), b = B(z), d = s - b;
  // Einzug vor dem Hinterrad: dort sitzt der Lufteinlass
  const scoop = P.scoop * Math.exp(-(((z + .62) / .34) ** 2));
  let [x, y] = spline(P.sec(w, b, d, s, h, scoop), u);
  if (u >= 1) x = 0;
  // Breitbau: das Blech selber wird ueber den Raedern in einem weichen Bogen breiter
  if (WB) x += WB * Math.max(Math.exp(-(((z - ZF) / .56) ** 4)), Math.exp(-(((z - ZR) / .60) ** 4)) * 1.12) * (1 - sm(.36, .82, u)) * (1 - .22 * sm(.16, 0, u));
  if (P.sik) { const v = sm(-1.02, -.55, z) * sm(1.05, .62, z); x += P.sik * Math.exp(-(((u - .405) / .030) ** 2)) * sm(-2.0, -1.5, z) * sm(1.95, 1.5, z) - P.hohl * Math.exp(-(((u - .215) / .085) ** 2)) * v + P.sik * .9 * Math.exp(-(((u - .085) / .035) ** 2)) * v; }
  const f = clamp((z - (FRONT - .30)) / .30), r = clamp(((REAR + .13) - z) / .13);
  if (f > 0) { const k = 1 - Math.sqrt(1 - f * f); x *= 1 - k * P.fx; y = mix(y, P.ny, k * P.fy); }
  if (r > 0) { const k = 1 - Math.sqrt(1 - r * r); x *= 1 - k * P.rx; y = mix(y, P.rmy, k * P.ry); }
  return [x, y, z];
}
function cabin(z, u) {
  const t = ROOF(z), bw = CB(z), y0 = Math.min(H(z) - .05, t - .01), h = t - y0, tw = bw - P.tumble * clamp(h / .38);
  const [x, y] = spline([[bw, y0], [mix(bw, tw, .38), y0 + h * .52], [tw, t - h * .10], [tw * .56, t - h * .012], [0, t]], u);
  const cx = 1 - (x / .82) ** 2;
  return [u >= 1 ? 0 : x, y, z + (.13 * cx * sm(.0, .8, z) - .05 * cx * sm(-.8, -1.7, z)) * P.bow];
}
function normal(fn, z, u) {
  const e = .002, a = fn(z - e, u), b = fn(z + e, u), c = fn(z, Math.max(0, u - e)), d = fn(z, Math.min(1, u + e));
  const p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
  let n = [q[1] * p[2] - q[2] * p[1], q[2] * p[0] - q[0] * p[2], q[0] * p[1] - q[1] * p[0]];
  let l = Math.hypot(...n) || 1; if (n[0] + n[1] < 0) l = -l;
  n = n.map(v => v / l); if (u >= 1) { n[0] = 0; }
  return n;
}
// Radlauf: unterhalb des Bogens wird die Seitenwand auf den Bogen gehoben
function archU(z) {
  const zw = z > 0 ? ZF : ZR, d = Math.abs(z - zw); if (d >= ARCH) return 0;
  const y = WR + Math.sqrt(ARCH * ARCH - d * d); let a = 0, b = .55;
  for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (body(z, m)[1] < y) a = m; else b = m; }
  return b;
}
class Builder {
  constructor() { this.g = {}; }
  tri(mat, ps, ns) { const g = this.g[mat] ||= { p: [], n: [] }; for (let i = 0; i < 3; i++) { g.p.push(...ps[i]); g.n.push(...ns[i]); } }
  // Viereck a-b-c-d, wird fuer beide Wagenseiten angelegt
  quad(mat, P, N, both = true) {
    for (const s of both ? [1, -1] : [1]) {
      const p = P.map(v => [v[0] * s, v[1], v[2]]), n = N.map(v => [v[0] * s, v[1], v[2]]);
      const e1 = p[1].map((v, i) => v - p[0][i]), e2 = p[2].map((v, i) => v - p[0][i]), e3 = p[3].map((v, i) => v - p[0][i]);
      const c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const c1 = c(e1, e2), c2 = c(e2, e3), m = n[0].map((v, i) => v + n[2][i]);
      const f = (c1[0] + c2[0]) * m[0] + (c1[1] + c2[1]) * m[1] + (c1[2] + c2[2]) * m[2] > 0;
      for (const [i, j, k] of f ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) this.tri(mat, [p[i], p[j], p[k]], [n[i], n[j], n[k]]);
    }
  }
  // Flaeche, die exakt auf der Karosserie liegt (Lampen, Streifen, Fugen)
  patch(fn, mat, zf, uf, nz, nu, off0 = .004) { nz = Math.round(nz * Qn); if (nu > 1) nu = Math.round(nu * Qn);
    const V = (i, j) => { const u = uf(i / nz, j / nu), z = zf(i / nz, j / nu), p = fn(z, u), n = normal(fn, z, u), off = typeof off0 === 'function' ? off0(i / nz, j / nu) : off0; return [p.map((v, k) => v + n[k] * off), n]; };
    for (let i = 0; i < nz; i++) for (let j = 0; j < nu; j++) {
      const q = [V(i, j), V(i + 1, j), V(i + 1, j + 1), V(i, j + 1)]; this.quad(mat, q.map(a => a[0]), q.map(a => a[1]));
    }
  }
  line(fn, mat, pts, w = .006, o = .003) { if (mat === 'seam' && Qn > 1) w = .0032;
    for (let k = 0; k < pts.length - 1; k++) {
      const [z0, u0] = pts[k], [z1, u1] = pts[k + 1], n = Math.max(2, Math.ceil((Math.abs(z1 - z0) + Math.abs(u1 - u0) * 2) / (.05 / Qn / Qn)));
      for (let i = 0; i < n; i++) {
        const pt = t => { const z = mix(z0, z1, t), u = mix(u0, u1, t); return [fn(z, u), normal(fn, z, u)]; };
        const [a, na] = pt(i / n), [b, nb] = pt((i + 1) / n), d = b.map((v, j) => v - a[j]), l = Math.hypot(...d) || 1;
        const sd = n => [(d[1] * n[2] - d[2] * n[1]) / l * w, (d[2] * n[0] - d[0] * n[2]) / l * w, (d[0] * n[1] - d[1] * n[0]) / l * w];
        const s1 = sd(na), s2 = sd(nb), P = (p, n, s, q) => p.map((v, j) => v + n[j] * o + s[j] * q);
        this.quad(mat, [P(a, na, s1, 1), P(b, nb, s2, 1), P(b, nb, s2, -1), P(a, na, s1, -1)], [na, nb, nb, na]);
      }
    }
  }
  meshes(mats) {
    return Object.entries(this.g).map(([m, d]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3));
      const o = new THREE.Mesh(g, mats[m]); o.castShadow = m !== 'glass'; o.receiveShadow = true; return o;
    });
  }
}

const bil = (q, t, s, e = 0) => { const v = [0, 1].map(k => mix(mix(q[0][k], q[1][k], t), mix(q[3][k], q[2][k], t), s)); if (!e) return v; const c = [0, 1].map(k => (q[0][k] + q[1][k] + q[2][k] + q[3][k]) / 4), d = [v[0] - c[0], (v[1] - c[1]) * 1.5], l = Math.hypot(...d) || 1; return [v[0] + d[0] / l * e, v[1] + d[1] / l * e / 1.5]; };
const drinQ = (q, z, u, e) => { const p = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([t, s]) => bil(q, t, s, e)); let sg = 0; for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4], c = (b[0] - a[0]) * (u - a[1]) - (b[1] - a[1]) * (z - a[0]); if (sg && c * sg < 0) return false; sg = c || sg; } return true; };
function einlass(b, { q, d, n }) {
  if (!EIG) { b.patch(body, 'dark', (t, s) => bil(q, t, s)[0], (t, s) => bil(q, t, s)[1], 8, 6, .004); return; }
  const at = (t, s, e, o) => { const [z, u] = bil(q, t, s, e), p = body(z, u), m = normal(body, z, u); return [p.map((v, k) => v + m[k] * o), m]; }, rund = []; const K = 14; for (let i = 0; i < K; i++) rund.push([i / K, 0]); for (let i = 0; i < K; i++) rund.push([1, i / K]); for (let i = 0; i < K; i++) rund.push([1 - i / K, 1]); for (let i = 0; i < K; i++) rund.push([0, 1 - i / K]);
  const ringe = [[.034, .0005], [.030, .0055], [.006, .0075], [0, .003], [-.004, -d]]; for (let i = 0; i < rund.length; i++) { const A = rund[i], B = rund[(i + 1) % rund.length]; for (let k = 0; k < 4; k++) { const v = [[A, k], [B, k], [B, k + 1], [A, k + 1]].map(([c, j]) => at(c[0], c[1], ...ringe[j])), P0 = v.map(x => x[0]), e1 = P0[1].map((x, j) => x - P0[0][j]), e2 = P0[3].map((x, j) => x - P0[0][j]); let m = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...m) || 1, c = bil(q, .5, .5), cp = body(...c), out = v[0][1]; m = m.map(x => x / l); const ref = k < 2 ? out : P0[0].map((x, j) => cp[j] - x); if (m[0] * ref[0] + m[1] * ref[1] + m[2] * ref[2] < 0) m = m.map(x => -x); b.quad(k < 3 ? 'trim' : 'well', P0, [m, m, m, m]); } }
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { const v = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([x, y]) => at(x / 8, y / 6, 0, -d * .92)); b.quad('dark', v.map(x => x[0]), v.map(x => x[1])); }
  for (let i = 1; i <= n; i++) { const s0 = i / (n + 1), w = .035; for (let j = 0; j < 10; j++) { const v = [[j, 0], [j + 1, 0], [j + 1, 1], [j, 1]].map(([x, y]) => { const [p, m] = at(x / 10, s0 + (y - .5) * w * 2, -.004, y ? -.012 : -d * .5); return [p, m]; }); b.quad('trim', v.map(x => x[0]), v.map(x => x[1])); } }
}
function buildShell(mats, offen = false) { const q2 = n => Math.round(n * Qn);
  const b = new Builder(), zs = [];
  const add = (a, c, n) => { for (let i = 0; i < n; i++) zs.push(mix(a, c, i / n)); };
  const arch = zw => { for (let i = 0; i <= q2(28); i++) zs.push(zw - Math.cos(i / q2(28) * Math.PI) * ARCH * .99999); };
  for (let i = 0; i < q2(10); i++) zs.push(REAR + .13 * (1 - Math.cos(i / q2(10) * Math.PI / 2)));
  add(REAR + .13, ZR - ARCH - .002, q2(10)); arch(ZR); add(ZR + ARCH + .002, ZF - ARCH - .002, q2(36)); arch(ZF); add(ZF + ARCH + .002, FRONT - .30, q2(6));
  for (let i = 0; i <= q2(14); i++) zs.push(FRONT - .30 + .30 * Math.sin(i / q2(14) * Math.PI / 2));
  zs.sort((a, c) => a - c);
  const NU = q2(46), cols = zs.map(z => {
    const um = archU(z), c = [];
    for (let j = 0; j <= NU; j++) { const u = Math.max(j / NU, um); const p = body(z, u), m = normal(body, z, u); if (EIG && P.loch) for (const o of P.loch) if (drinQ(o.q, z, u, Qn > 1.5 ? .012 : .020)) { for (let k = 0; k < 3; k++) p[k] -= m[k] * (o.d + (Qn > 1.5 ? .015 : .05)); break; } c.push([p, m]); }
    const e = c[0][0]; const top = X => { for (let j = NU; j > 0; j--) if (c[j][0][0] <= X && c[j - 1][0][0] >= X) return mix(c[j][0][1], c[j - 1][0][1], (X - c[j][0][0]) / Math.max(1e-5, c[j - 1][0][0] - c[j][0][0])); return 9; }; c.lip = [[e[0] - .05, Math.min(e[1] + .005, top(e[0] - .05) - .02), z], [e[0] - .30, Math.min(e[1] + .02, top(e[0] - .30) - .035), z]]; return c;
  });
  for (let i = 0; i < cols.length - 1; i++) {
    const a = cols[i], c = cols[i + 1]; if (zs[i + 1] - zs[i] < 1e-5) continue;
    for (let j = 0; j < NU; j++) { const drin = j / NU > .6 && zs[i] > P.R[0][0] + .12 && zs[i] < P.R[P.R.length - 1][0] - (offen ? .06 : .27) && a[j][0][0] < CB(zs[i]) - (offen ? (zs[i] > P.sw[0] - .06 && zs[i] < P.sw[1] + .06 ? -.034 : .012) : .045); if (drin && offen) continue; if (offen && j / NU > .5 && zs[i] > P.sw[0] - .06 && zs[i] < P.sw[1] + .06) { const kl = (q, z) => { const m = CB(z) + .022; return q[0] < m ? [m, q[1], q[2]] : q; }; const v4 = [a[j], c[j], c[j + 1], a[j + 1]]; if (v4.every((q, k) => q[0][0] < CB(k === 0 || k === 3 ? zs[i] : zs[i + 1]) + .022)) continue; b.quad('paint', v4.map((q, k) => kl(q[0], k === 0 || k === 3 ? zs[i] : zs[i + 1])), v4.map(q => q[1])); continue; } b.quad(j < P.trim && !archU(zs[i]) ? 'trim' : drin ? 'inner' : 'paint', [a[j][0], c[j][0], c[j + 1][0], a[j + 1][0]], [a[j][1], c[j][1], c[j + 1][1], a[j + 1][1]]); }
    const dn = [0, -1, 0];
    b.quad('well', [a[0][0], c[0][0], c.lip[0], a.lip[0]], [dn, dn, dn, dn]);
    b.quad('dark', [a.lip[0], c.lip[0], c.lip[1], a.lip[1]], [dn, dn, dn, dn]);
  }
  // Stirnflaechen vorn und hinten
  for (const [c, nz] of [[cols[0], -1], [cols[cols.length - 1], 1]]) for (let j = 0; j < NU; j++) {
    const p = c[j][0], q = c[j + 1][0], n = [0, 0, nz], z = p[2];
    if (P === SPEC.falke) { b.quad(nz < 0 ? 'trim' : 'dark', [p, q, [0, q[1], z], [0, p[1], z]], [n, n, n, n]); continue; }
    // sanft gewoelbte Nase statt flacher Wand
    const yl = c[0][0][1], yh = c[NU][0][1], bg = P.sec === secBox ? .015 : nz > 0 ? .066 : .004, K = 10, f = (e, t) => { const x = e[0] * (1 - t), h = clamp((e[1] - yl) / Math.max(.05, yh - yl)), g = bg * nasG(t, h); return [x, e[1], z + nz * g]; }, nf = (e, t) => { const h = clamp((e[1] - yl) / Math.max(.05, yh - yl)) * 2 - 1, a = f(e, Math.max(.02, t - .03)), b2 = f(e, Math.min(1, t + .03)), sl = (b2[2] - a[2]) * nz / Math.max(.004, a[0] - b2[0]); const v = [Math.min(1.2, sl), -bg * (nasG(t, Math.min(1, h * .5 + .53)) - nasG(t, Math.max(0, h * .5 + .47))) / (.06 * Math.max(.1, yh - yl)) + h * Math.abs(h) * .28, nz], L = Math.hypot(...v); return v.map(k => k / L); };
    for (let k = 0; k < K; k++) { const a = k / K, d = (k + 1) / K; b.quad('paint', [f(p, a), f(q, a), f(q, d), f(p, d)], [nf(p, a), nf(q, a), nf(q, d), nf(p, d)]); }
  }
  // Kabine
  const boxy = P.sec === secBox || P === SPEC.rost, side = (z, u) => u < .45 && u > .05 && z > P.sw[0] && z < P.sw[1] && (boxy || (u < .30 + (P.sw[1] - z) / .20 * .15 && u < .28 + (z - P.sw[0]) / .20 * .17));
  const c0 = P.R[0][0], c1 = P.R[P.R.length - 1][0], split = (P.y || 100) < 90 || P === SPEC.rost, cz = []; for (let i = 0; i <= q2(72); i++) cz.push(mix(c0, c1, i / q2(72))); const CU = q2(40);
  const cc = cz.map(z => Array.from({ length: CU + 1 }, (_, j) => [cabin(z, j / CU), normal(cabin, z, j / CU)]));
  for (let i = 0; i < q2(72); i++) for (let j = 0; j < CU; j++) {
    const z = (cz[i] + cz[i + 1]) / 2, u = (j + .5) / CU; let m = 'paint';
    if (side(z, u) && !(split && Math.abs(z + .55) < .025)) m = 'glass';
    if (u > .53 && z > P.ws) m = 'glass';
    if (u > .50 && z < P.rg[1] && z > P.rg[0] && !(split && u > .96)) m = 'glass';
    if (EIG ? u > .575 && z <= P.ws - .062 && z >= P.rg[1] + .050 : u > .53 && z <= P.ws && z >= P.rg[1]) m = 'roof';
    const q = [cc[i][j], cc[i + 1][j], cc[i + 1][j + 1], cc[i][j + 1]]; b.quad(m, q.map(a => a[0]), q.map(a => a[1])); if (offen && m === 'glass') b.quad('regen', q.map(a => a[0].map((v, k) => v - a[1][k] * .005)), q.map(a => a[1].map(v => -v))); if (m !== 'glass') b.quad('inner', q.map(a => a[0].map((v, k) => v - a[1][k] * .018)), q.map(a => a[1].map(v => -v)));
  }
  { const w0 = P.sw[0], w1 = P.sw[1], fr = boxy ? [[w1, .05], [w1, .45], [w0, .45], [w0, .05], [w1, .05]] : [[w1, .05], [w1, .30], [w1 - .19, .45], [w0 + .19, .45], [w0, .28], [w0, .05], [w1, .05]], chr = P.y >= 80 && P.y < 90; b.line(cabin, 'trim', fr, chr ? .014 : .011, .004); if (chr) { b.line(cabin, 'chrome', fr, .0065, .0085); b.line(body, 'chrome', [[.92, .078], [-.86, .078]], .010, .005); }
    const wsz = P.R[P.R.length - 1][0] - .012; b.line(cabin, 'trim', [[P.ws, 1], [P.ws, .53], [wsz, .53], [wsz, 1]], .010, .0045); b.line(cabin, 'trim', [[P.rg[1], 1], [P.rg[1], .50], [P.rg[0], .50], [P.rg[0], 1]], .010, .0045); if (P.k === 'rund' || P.k === 'limo') b.line(cabin, chr ? 'chrome' : 'trim', [[P.k === 'limo' ? -.24 : -.55, .05], [P.k === 'limo' ? -.24 : -.55, .45]], .011, .007); }
  // Naht zwischen Stossstange und Kotfluegel, vorn und hinten
  if (EIG && P !== SPEC.rost && P !== SPEC.kiste && P.k !== 'keil') { b.line(body, 'seam', [[ZF + ARCH + .012, .33], [FRONT - .17, .41], [FRONT - .02, .47]]); b.line(body, 'seam', [[ZR - ARCH - .012, .33], [REAR + .17, .41], [REAR + .02, .47]]); }
  // schwarzer Keramikrand in der Scheibe
  if (EIG && (P.y || 0) < 80 && P !== SPEC.rost && P !== SPEC.kiste) { const e = P.R[P.R.length - 1][0] - .012, w = P.ws, K = (z0, z1, u0, u1, nz, nu) => b.patch(cabin, 'frit', (t, q) => mix(z0, z1, t), (t, q) => mix(u0, u1, q), nz, nu, .0016); K(w, w + .055, .53, 1, 1, 12); K(w, e, .53, .562, 14, 1); K(e - .035, e, .53, 1, 1, 12); K(P.rg[1] - .045, P.rg[1], .50, 1, 1, 12); K(P.rg[0], P.rg[0] + .035, .50, 1, 1, 12); K(P.rg[0], P.rg[1], .50, .53, 12, 1); }
  if (P.loch) P.loch.forEach(o => einlass(b, o));
  if (P !== SPEC.falke) { classic(b); return b; }
  const PA = (m, z0, z1, u0, u1, nz = 10, nu = 4, off) => b.patch(body, m, t => mix(z0, z1, t), (t, s) => mix(u0, u1, s), nz, nu, off);
  // Scheinwerfer: schmaler Keil mit LED-Linie
  b.patch(body, 'lens', (t, s) => mix(1.70, 2.17, t) - s * .05, (t, s) => mix(mix(.50, .515, t), mix(.60, .66, t), s), 14, 8, .004);
  b.patch(body, 'led', (t, s) => mix(1.72, 2.15, t), (t, s) => mix(.507, .522, t) + s * .013, 14, 1, .008);
  b.patch(body, 'led', (t, s) => 2.085 + s * .05, (t, s) => mix(.53, .635, t), 6, 1, .008);
  // Lufteinlaesse

  // Haube: zwei Luftschlitze und Fugen

  b.line(body, 'seam', [[1.02, .70], [1.30, .70], [1.70, .70], [2.05, .76], [2.08, 1]]);
  b.line(body, 'seam', [[.72, .60], [.74, .40], [.68, .12], [.0, .10], [-.30, .13], [-.36, .30], [-.40, .56]]);
  b.line(body, 'seam', [[-1.05, .70], [-1.75, .70], [-2.02, .74], [-2.05, 1]]);
  b.line(cabin, 'seam', [[-.62, .47], [.20, .47]]);
  b.patch(body, 'trim', (t, s) => mix(-.26, -.10, t), (t, s) => .505 + s * .018, 3, 1, .010);
  // Heckscheiben-Lamellen
  for (let i = 0; i < 5; i++) b.patch(cabin, 'trim', (t, s) => -.86 - i * .15 - t * .05, (t, s) => mix(.52, 1, s), 1, 8, .014);
  // Rueckleuchten: durchgehendes Band, aussen zwei Winkel
  const zR = REAR - .012, bx = (m, x0, x1, y0, y1, z = zR) => { const n = [0, 0, -1]; b.quad(m, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [n, n, n, n]); };
  bx('dark', 0, .845, .60, .80, REAR - .006); bx('tail', 0, .80, .755, .772); bx('tail', .50, .80, .64, .665); bx('tail', .775, .80, .64, .772); bx('tail', .50, .525, .64, .70);
  return b;
}
// Fugen und Flaechen fuer die Klassiker
function classic(b) {
  const L = (f, p) => b.line(f, 'seam', p), r = P.k === 'rund';
  if (P === SPEC.rost) {
    L(body, [[.76, .58], [1.2, .54], [1.80, .56]]); L(body, [[-1.40, 1], [-1.44, .64], [-1.92, .62], [-1.95, 1]]);
    // Tuer steht hinten einen Spalt offen, dahinter ist es dunkel
    b.patch(body, 'well', (t, s) => mix(-.52, .60, t), (t, s) => mix(.06, .585, s), 12, 12, .002); b.patch(body, 'paint', (t, s) => mix(-.50, .585, t), (t, s) => mix(.07, .575, s), 16, 14, (t, s) => .008 + Math.pow(1 - t, 1.6) * .085 - .022 * Math.exp(-(((t - .45) / .16) ** 2 + ((s - .38) / .2) ** 2)));
    b.patch(body, 'chrome', (t, s) => mix(-.42, -.28, t), (t, s) => .47 + s * .02, 3, 1, .088);
    // schmaler Grill mit senkrechten Staeben: das eigene Gesicht dieses Autos
    b.patch(body, 'paint', (t, s) => mix(.80, 1.86, t), (t, s) => mix(.95, 1, s), 14, 3, .016); for (let i = 0; i < 5; i++) for (const q of [0]) b.patch(body, 'dark', (t, s) => 1.0 + i * .13 + t * .03, (t, s) => mix(.34, .52, s), 1, 5, .006);
    return;
  }
  if (r) {
    L(body, [[.92, .60], [1.4, .60], [1.80, .64], [1.98, .78], [2.0, 1]]); L(body, [[.66, .58], [.70, .36], [.62, .12], [-.10, .10], [-.62, .13], [-.72, .32], [-.70, .56]]); L(body, [[-1.50, 1], [-1.52, .74], [-1.92, .72], [-1.98, 1]]);
    // eigene Merkmale: Mittelgrat auf der Haube, Luftschlitze am Heck, dunkler Mund vorn
    b.patch(body, 'paint', (t, s) => mix(.96, 1.90, t), (t, s) => mix(.955, 1, s), 14, 3, .010);
    for (let i = 0; i < 6; i++) b.patch(body, 'dark', (t, s) => -1.57 - i * .055 - t * .026, (t, s) => mix(.80, .97, s), 1, 6, .006);
    
    if (P.y === 24) {  for (let i = 0; i < 5; i++) b.patch(body, 'dark', (t, s) => 1.18 + i * .075 + t * .035, (t, s) => mix(.515, .60, s), 1, 4, .005); }
  } else if (P.k === 'keil') {
    L(body, [[.98, .60], [1.5, .60], [2.0, .60], [2.06, 1]]); L(body, [[.70, .56], [.72, .12], [-.52, .11], [-.66, .30], [-.66, .56]]); L(body, [[-1.95, 1], [-1.95, .60]]); L(body, [[1.95, .30], [1.0, .30], [.72, .30], [-.66, .30], [-1.9, .32]]);
    b.patch(body, 'trim', (t, s) => mix(-.58, -.42, t), (t, s) => .46 + s * .02, 3, 1, .012); b.patch(body, 'trim', (t, s) => mix(-.62, .70, t), (t, s) => .285 + s * .03, 16, 1, .010); b.patch(body, 'trim', (t, s) => mix(-1.88, -1.74, t), (t, s) => .285 + s * .03, 3, 1, .010);
    b.patch(body, 'paint', (t, s) => mix(1.05, 1.9, t), (t, s) => mix(.80, .84, s), 10, 2, .010);
  } else if (P.k === 'mitte') {
    L(body, [[1.12, .62], [1.6, .62], [1.95, .74], [1.97, 1]]); L(body, [[.86, .58], [.88, .12], [-.30, .11], [-.42, .32], [-.40, .56]]); L(body, [[-1.36, 1], [-1.38, .66], [-1.92, .64], [-1.95, 1]]);
    for (let i = 0; i < 7; i++) b.patch(body, 'dark', (t, s) => -1.40 - i * .06 - t * .03, (t, s) => mix(.76, .98, s), 1, 7, .006); b.patch(body, 'trim', (t, s) => mix(-.32, -.17, t), (t, s) => .49 + s * .018, 3, 1, .012);
  } else if (P.k === 'limo') {
    L(body, [[1.24, .62], [1.7, .62], [2.12, .72], [2.15, 1]]); L(body, [[.84, .58], [.86, .12], [-.12, .11], [-.14, .58]]); L(body, [[-.14, .11], [-.86, .12], [-1.02, .40], [-1.02, .58]]); L(body, [[-2.02, 1], [-2.04, .58]]);
    for (const z of [-.06, -.96]) b.patch(body, 'trim', (t, s) => mix(z, z + .15, t), (t, s) => .47 + s * .014, 3, 1, .006);
    b.patch(body, 'lens', (t, s) => mix(1.86, 2.16, t) - s * .04, (t, s) => mix(.50, mix(.60, .66, t), s), 10, 6, .005); b.patch(body, 'led', (t, s) => mix(1.88, 2.14, t), (t, s) => .508 + s * .012, 10, 1, .010); for (let i = 0; i < 4; i++) b.patch(body, 'led', (t, s) => 1.95 + i * .052 + t * .024, (t, s) => mix(.545, .575, s), 1, 1, .011);
    
  } else if (P.k === 'hyper') {
    L(body, [[.55, .58], [.60, .20], [-.20, .12], [-.40, .50]]); L(cabin, [[.95, .5], [.2, .52], [-.6, .47]]); L(body, [[1.36, .72], [1.8, .72], [2.1, 1]]);
     b.patch(body, 'trim', (t, s) => mix(-.9, .7, t), (t, s) => mix(.0, .10, s), 20, 3, .012);
    // Lichtsignatur: je vier senkrechte Stege
    b.patch(body, 'lens', (t, s) => mix(1.66, 2.02, t) - s * .06, (t, s) => mix(.49, .64, s), 10, 8, .004); for (let i = 0; i < 4; i++) b.patch(body, 'led', (t, s) => 1.70 + i * .08 + t * .030 - s * .06, (t, s) => mix(.505, .625, s), 1, 6, .009);
     
    for (let i = 0; i < 6; i++) b.patch(body, 'trim', (t, s) => -1.78 - i * .055 - t * .02, (t, s) => mix(.62, .98, s), 1, 10, .012);
  } else {
    L(body, [[.94, .56], [1.5, .56], [2.0, .58], [2.02, 1]]); L(body, [[.70, .56], [.72, .10], [-.42, .10], [-.44, .56]]); L(body, [[-1.56, 1], [-1.58, .58], [-2.1, .58]]);
    // Schrottkarre: fremde Tuer, fremder Kotfluegel, Rost
    b.patch(body, 'door', (t, s) => mix(-.42, .70, t), (t, s) => mix(.10, .555, s), 14, 14, .003);
    b.patch(body, 'trim', (t, s) => mix(-.38, -.22, t), (t, s) => .49 + s * .02, 3, 1, .012);
  }
}
// Aussenhaut auf Hoehe y (Seitenwand)
function sideX(z, y) { let a = 0, b = .56; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (body(z, m)[1] < y) a = m; else b = m; } return body(z, b)[0]; }
// Freistehende runde Kotfluegel
function fenders(b, wide) {
  for (const zw of [ZF, ZR]) { const N = 44, M = 14, G = [], f = zw > 0; for (let i = 0; i <= N; i++) { const a = mix(-.16, Math.PI + .16, i / N), c = Math.cos(a), sn = Math.sin(a), st = (c > 0) === f ? 1.06 : 1.0, tail = Math.max(0, f ? -c : c) , row = []; for (let j = 0; j <= M; j++) { const t = j / M, q = t * Math.PI / 2, x = .46 + (.375 + wide) * Math.pow(Math.sin(q), .9), R = ARCH + .012 + .125 * Math.pow(Math.cos(q), .75) * (1 + tail * .5); const dent = .018 * Math.exp(-(((a - 1.1) / .3) ** 2 + ((t - .5) / .25) ** 2)); row.push([x - dent, WR + sn * (R - dent), zw + c * R * (1 + tail * .16) * st]); } const e = row[M]; row.push([e[0] - .012, WR + (e[1] - WR) * .975, zw + (e[2] - zw) * .975], [e[0] - .2, WR + (e[1] - WR) * .97, zw + (e[2] - zw) * .97]); G.push(row); }
    const nr = (i, j) => { const A = G[Math.max(0, i - 1)][j], C = G[Math.min(N, i + 1)][j], D = G[i][Math.max(0, j - 1)], E = G[i][Math.min(M, j + 1)], p = A.map((v, k) => C[k] - v), q = D.map((v, k) => E[k] - v), n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], out = [G[i][j][0] - .5, G[i][j][1] - WR, G[i][j][2] - zw], l = (Math.hypot(...n) || 1) * (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? -1 : 1); return n.map(v => v / l); };
    for (let i = 0; i < N; i++) for (let j = 0; j < M + 2; j++) { const v = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; b.quad(j < M ? 'paint' : 'well', v.map(([a, c]) => G[a][c]), v.map(([a, c]) => j < M ? nr(a, c) : [0, -Math.sin(mix(-.16, Math.PI + .16, a / N)), -Math.cos(mix(-.16, Math.PI + .16, a / N))])); } }
}
// Regen auf der Scheibe: Tropfen sitzen fest, bei Tempo werden sie nach oben weggeblasen und ziehen Spuren
export const RU = { t: { value: 0 }, sp: { value: 0 }, col: { value: new THREE.Color(.55, .58, .62) }, wt: { value: 0 } };
function regenMat() { const m = new THREE.ShaderMaterial({ uniforms: { t: RU.t, sp: RU.sp, col: RU.col, wt: RU.wt, wp: { value: [new THREE.Vector3(), new THREE.Vector3()] }, we1: { value: new THREE.Vector3(1, 0, 0) }, we2: { value: new THREE.Vector3(0, 1, 0) }, wl: { value: .5 } }, transparent: true, depthWrite: false, visible: false,
  vertexShader: 'varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 vP,vN;uniform float t,sp,wt,wl;uniform vec3 col,wp[2],we1,we2;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n));}
vec3 lage(vec2 uv,float sc,float sd,float s){vec2 p=uv*sc;p.y+=t*s*(2.2+sd);vec2 id=floor(p),f=fract(p)-.5;vec2 r=h2(id+sd);float life=fract(t*(.06+.05*r.x)+r.y);float rad=(.10+.20*r.x)*smoothstep(0.,.08,life)*(1.-smoothstep(.9,1.,life))*step(.5,h1(id*1.7+sd));vec2 o=(r-.5)*.55;vec2 d=f-o;d.y/=1.+s*2.2;float L=length(d);float m=smoothstep(rad,rad*.72,L);float tr=s*smoothstep(.05,0.,abs(f.x-o.x))*step(f.y,o.y)*smoothstep(-.5,o.y,f.y)*step(.0001,rad)*.45;vec2 n=d/max(rad,.001);return vec3(max(m,tr),n);}
float alter(vec3 q){float best=9.;for(int i=0;i<2;i++){vec3 d=q-wp[i];float x=dot(d,we1),y=dot(d,we2),r=length(vec2(x,y));if(r>wl+.03)continue;float ph=atan(y,x)/1.6;if(ph<-.05||ph>1.05)continue;ph=clamp(ph,0.,1.);float p=fract(wt),p1=acos(clamp(1.-2.*ph,-1.,1.))/6.2832,p2=1.-p1,a=p>=p2?p-p2:(p>=p1?p-p1:p+1.-p2);best=min(best,a);}return best;}
void main(){float s=clamp(sp/28.,0.,1.);vec2 uv;float sk;float k=1.;if(vN.z<-.35){uv=vec2(vP.x,vP.y*.55-vP.z*.85);sk=s;if(wt>0.){float a=alter(vP);k=a<8.?smoothstep(.0,.9,a):1.;}}else if(vN.z>.35){uv=vec2(vP.x,-vP.y);sk=.12+s*.1;}else{uv=vec2(vP.y,-vP.z)*1.8;sk=.25+s*.9;}
vec3 a=lage(uv,46.,0.,sk),b=lage(uv,90.,3.7,sk),c=lage(uv,22.,9.1,sk);vec3 kk=a.x>b.x?a:b;kk=c.x>kk.x*.9?c:kk;float m=kk.x*k;vec2 n=kk.yz;
float hi=smoothstep(.2,.9,-n.y)*smoothstep(.9,.3,length(n+vec2(.15,.35)));float rim=smoothstep(.55,1.,length(n));vec3 cc=mix(col*.9,col*1.5+.3,hi)*(1.-rim*.35);gl_FragColor=vec4(cc,m*(.20+.42*hi+.16*rim)+.03*k);}` });
  return m; }
// Metallic-Flitter: winzige, verschieden gekippte Plaettchen im Lack
function flake(m) {
  m.userData.fl = { value: 0 }; m.onBeforeCompile = s => { s.uniforms.uF = m.userData.fl; s.vertexShader = 'varying vec3 rP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrP=position;');
    s.fragmentShader = 'varying vec3 rP;uniform float uF;vec3 fh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float px=length(fwidth(rP));float k=uF*smoothstep(.010,.0012,px);if(k>.001){vec3 q=fh(floor(rP*520.))-.5,q2=fh(floor(rP*210.)+7.)-.5;normal=normalize(normal+(q*.26+q2*.10)*k);}}`); }; m.customProgramCacheKey = () => 'flitter';
}
// Rost als Rauschen direkt auf dem Lack: Farbe, Rauheit und Oberflaeche
function rusty(m, amt, key) {
  m.onBeforeCompile = s => { s.vertexShader = 'varying vec3 rP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrP=position;');
    s.fragmentShader = `varying vec3 rP;float rsM=0.;
float rsh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float rsn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(rsh(i),rsh(i+vec3(1,0,0)),f.x),mix(rsh(i+vec3(0,1,0)),rsh(i+vec3(1,1,0)),f.x),f.y),mix(mix(rsh(i+vec3(0,0,1)),rsh(i+vec3(1,0,1)),f.x),mix(rsh(i+vec3(0,1,1)),rsh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float rsf(vec3 p){return rsn(p)*.5+rsn(p*2.3+7.)*.27+rsn(p*5.1)*.15+rsn(p*11.)*.08;}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
float rsA=rsf(rP*3.1+4.),rsD=rsf(vec3(rP.x*9.,rP.y*1.6,rP.z*9.));rsM=smoothstep(.0,.075,rsA*.72+rsD*.28+(.62-rP.y)*.13-${(1 - amt).toFixed(3)});float rsE=smoothstep(-.09,.0,rsA*.72+rsD*.28+(.62-rP.y)*.13-${(1 - amt).toFixed(3)})*(1.-rsM);
vec3 rsC=mix(vec3(.16,.050,.018),vec3(.36,.135,.045),rsf(rP*23.));diffuseColor.rgb*=.80+.28*rsf(rP*6.+2.);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.50,.34),max(rsE*.8,smoothstep(.55,.8,rsD)*.45));diffuseColor.rgb=mix(diffuseColor.rgb,rsC,rsM);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(max(roughnessFactor,.32+.35*rsf(rP*8.)),.96,rsM);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-rsM;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float hh=rsf(rP*34.)*.0045*rsM-rsM*.0022;vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 g=sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2);normal=normalize(abs(dt)*normal-g);}`).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=(1.-rsM)*.35;\n#endif'); };
  m.customProgramCacheKey = () => 'rost' + key + amt; return m;
}
const box = (w, h, d, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; return o; };

function wheel(style, mats) {
  const g = new THREE.Group(), w = .30, r = WR, V = (a, c) => new THREE.Vector2(a, c);
  const lathe = (p, m) => { const o = new THREE.Mesh(new THREE.LatheGeometry(p, 72), m); o.rotation.z = -Math.PI / 2; o.castShadow = true; g.add(o); return o; };
  const RI = style === 4 ? .208 : .245; if (style === 4) lathe([V(RI, -w * .36), V(.235, -w * .40), V(.285, -w * .43), V(.318, -w * .41), V(.336, -w * .37), V(r - .002, -w * .33), ...[-.24, -.12, 0, .12, .24].flatMap(q => [V(r, w * q - .008), V(r - .008, w * q - .004), V(r - .008, w * q + .004), V(r, w * q + .008)]), V(r - .002, w * .33), V(.336, w * .37), V(.318, w * .41), V(.300, w * .425), V(.297, w * .434), V(.289, w * .434), V(.286, w * .428), V(.262, w * .435), V(.240, w * .425), V(.226, w * .40), V(.216, w * .385), V(RI, w * .36)], mats.tyre); else lathe([V(.245, -w / 2), V(.30, -w / 2 - .006), V(r - .012, -w / 2 + .012), V(r, -w / 2 + .035), V(r, -.05), V(r - .006, -.045), V(r - .006, -.03), V(r, -.025), V(r, .025), V(r - .006, .03), V(r - .006, .045), V(r, .05), V(r, w / 2 - .035), V(r - .012, w / 2 - .012), V(.30, w / 2 + .006), V(.245, w / 2)], mats.tyre);
  if (style !== 4) { const br = lathe([V(.255, w / 2 + .002), V(.243, w / 2 + .006), V(.232, w / 2 - .02), V(.222, .02), V(.222, -w / 2)], mats.rim); br.material.side = THREE.DoubleSide; }
  const spoke = (x0, w0, x1, w1, d0, d1, th = .022) => {
    const s = new THREE.Shape(); s.moveTo(x0, -w0); s.lineTo(x1, -w1); s.lineTo(x1, w1); s.lineTo(x0, w0);
    const e = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: .004, bevelThickness: .005, bevelSegments: 1 });
    const p = e.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + mix(d0, d1, (p.getX(i) - x0) / (x1 - x0))); e.computeVertexNormals(); return e;
  };
  const put = (geo, a, off = 0) => { const o = new THREE.Mesh(geo, mats.rim), h = new THREE.Group(); o.position.y = off; h.add(o); h.rotation.z = a; const q = new THREE.Group(); q.rotation.y = Math.PI / 2; q.add(h); g.add(q); o.castShadow = true; };
  if (style === 0) { const a = spoke(.03, .020, .238, .013, .085, .122); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) put(a, i / 5 * Math.PI * 2 + s * .17, s * .006); }
  if (style === 1) { const a = spoke(.03, .012, .238, .010, .070, .120, .018); for (let i = 0; i < 12; i++) put(a, i / 12 * Math.PI * 2); }
  if (style === 2) { const a = spoke(.03, .030, .238, .058, .060, .110, .026); for (let i = 0; i < 6; i++) put(a, i / 6 * Math.PI * 2); }
  if (style === 4) { // polierte Schuessel mit zwoelf ovalen Fenstern und Radkappe
    const q = new THREE.Shape(Array.from({ length: 72 }, (_, k) => new THREE.Vector2(Math.cos(k / 72 * 6.28319) * .197, Math.sin(k / 72 * 6.28319) * .197))); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28319, pts = []; for (let k = 0; k < 16; k++) { const t = -k / 16 * 6.28319, x = .142 + Math.cos(t) * .030, y = Math.sin(t) * .0215; pts.push(new THREE.Vector2(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a))); } q.holes.push(new THREE.Path(pts)); }
    const o = new THREE.Mesh(new THREE.ExtrudeGeometry(q, { depth: .012, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 2 }), mats.rim); o.rotation.y = Math.PI / 2; o.position.x = .072; g.add(o);
    lathe([V(.196, .080), V(.203, .098), V(.206, .118), V(.212, .140), V(.2165, .1465), V(.213, .150), V(.207, .146), V(.200, .128), V(.196, .100), V(.196, -.13)], mats.chrome); lathe([V(.107, .090), V(.104, .100), V(.090, .116), V(.066, .128), V(.036, .1345), V(.0, .136)], mats.chrome); const inn = new THREE.Mesh(new THREE.CircleGeometry(.196, 40), mats.dark); inn.rotation.y = Math.PI / 2; inn.position.x = .035; g.add(inn); return g; }
  if (style === 3) { lathe([V(.236, .115), V(.20, .085), V(.15, .10), V(.09, .075), V(.0, .085)], mats.rim); for (let i = 0; i < 8; i++) { const h = new THREE.Mesh(new THREE.CircleGeometry(.018, 10), mats.dark); h.rotation.y = Math.PI / 2; h.position.set(.106, Math.cos(i * .785) * .172, Math.sin(i * .785) * .172); g.add(h); } }
  if (style !== 4) { const o = new THREE.Mesh(new THREE.RingGeometry(.262, .330, 64, 1), mats.side); const uv = o.geometry.attributes.uv, p = o.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - ((Math.atan2(p.getY(i), p.getX(i)) / 6.28318 + 1) % 1) * 2, (Math.hypot(p.getX(i), p.getY(i)) - .262) / .068); const ix = o.geometry.index; o.geometry = o.geometry.toNonIndexed(); const u2 = o.geometry.attributes.uv; for (let i = 0; i < u2.count; i += 3) { const m = Math.min(u2.getX(i), u2.getX(i + 1), u2.getX(i + 2)); for (let k = 0; k < 3; k++) if (u2.getX(i + k) - m > 1) u2.setX(i + k, u2.getX(i + k) - 2); } o.rotation.y = Math.PI / 2; o.position.x = .1585; g.add(o); }
  for (let i = 0; i < 5; i++) { const n = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .012, 6), mats.disc); n.rotation.z = Math.PI / 2; n.position.set(.128, Math.cos(i * 1.2566) * .036, Math.sin(i * 1.2566) * .036); g.add(n); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.042, .055, .05, 24), mats.trim); hub.rotation.z = Math.PI / 2; hub.position.x = .105; g.add(hub);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.195, .195, .022, 40), mats.disc); disc.rotation.z = Math.PI / 2; disc.position.x = .02; g.add(disc);
  return g;
}

let sT, dT;
const sideM = () => { if (!sT) { const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const x = c.getContext('2d'); x.font = 'italic 700 40px "Barlow Condensed",Impact,sans-serif'; x.fillStyle = 'rgba(150,149,145,.42)'; x.textBaseline = 'middle'; x.fillText('QUERLAGE', 60, 34); x.fillText('SEMI-SLICK', 560, 34); x.fillStyle = 'rgba(255,255,255,.10)'; x.fillRect(0, 3, 1024, 2); x.fillRect(0, 59, 1024, 2); sT = new THREE.CanvasTexture(c); sT.wrapS = THREE.RepeatWrapping; sT.colorSpace = THREE.SRGBColorSpace; sT.anisotropy = 8; } return new THREE.MeshStandardMaterial({ map: sT, transparent: true, roughness: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); };
const TX = {}, schildT = (k, w, h, f) => TX[k] ||= (() => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
const discT = () => { if (dT) return dT; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(60,60,64,${Math.random() * .25})`; x.beginPath(); x.arc(128, 128, 66 + Math.random() * 60, 0, 7); x.stroke(); } x.fillStyle = '#0a0a0b'; for (let i = 0; i < 24; i++) for (let k = 0; k < 3; k++) { const a = i * .2618 + k * .16, R = 80 + k * 17; x.beginPath(); x.arc(128 + Math.cos(a) * R, 128 + Math.sin(a) * R, 3.4, 0, 7); x.fill(); } x.beginPath(); x.arc(128, 128, 62, 0, 7); x.fill(); return dT = new THREE.CanvasTexture(c); };
export const RIMS = ['Fünf Doppelspeichen', 'Zwölf Speichen', 'Turbine', 'Stahlfelge', 'Klassik poliert'];
export const FINISH = { glanz: 'Glanz', metallic: 'Metallic', perl: 'Perleffekt', matt: 'Matt', chrom: 'Chrom' };
export const DEFAULT = { paint: '#d8210f', finish: 'metallic', roof: '#0b0b0c', rim: '#8d9094', rimStyle: 0, caliper: '#f2b705', stripe: '', smoke: '#ffffff', glow: '', wing: true };

// up: gekaufte Teile (fahrwerk 0-3, auspuff 0-2, breitbau 0-1, fluegel 0-2)
let FEIN = 2; export const fein = q => { FEIN = q; };
export const dbg = { get s() { return { S, W, H, body, P }; } };
export function createCar(cfg, id = 'falke', up = {}, rival = false) {
  Qn = rival ? 1 : FEIN; EIG = !rival; use(id); const wide = up.breitbau ? (id === 'rost' ? .06 : .115) : 0, lower = P.low + (up.fahrwerk || 0) * .019; WB = id === 'rost' ? 0 : wide;
  const std = o => new THREE.MeshStandardMaterial(o), phy = o => new THREE.MeshPhysicalMaterial(o);
  const M = {
    paint: phy({ clearcoat: 1, clearcoatRoughness: .03 }), roof: phy({ clearcoat: 1, clearcoatRoughness: .04, roughness: .4 }), stripe: phy({ clearcoat: 1, clearcoatRoughness: .04, roughness: .4 }),
    regen: regenMat(),
    glass: phy(rival ? { color: 0x05070a, roughness: .03, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.3 } : { color: 0x0b1210, roughness: .02, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.5, transparent: true, opacity: .46, depthWrite: false }),
    inner: std({ color: rival ? 0x0b0b0c : 0x232326, emissive: rival ? 0 : 0x08080a, roughness: .92, side: THREE.DoubleSide }), seat: std({ color: { rund: 0x6e3a1e, rund80: 0x6e3a1e, keil84: 0x3a2a20, rund94: 0x8c8478, mitte98: 0x5b1f18, rundgt: 0x2a2220, strom20: 0xb9b2a4, falke: 0x7a1a12 }[id] || 0x1c1b1b, roughness: .52 }), belt: std({ color: 0xa3150c, roughness: .8 }), helm: phy({ color: 0xe9e6de, roughness: .3, clearcoat: 1 }), suit: std({ color: 0x23262b, roughness: .85 }), clear: phy({ color: 0xffffff, transparent: true, opacity: .20, roughness: .02, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false }), bowl: std({ color: 0xdfe3e6, metalness: 1, roughness: .16, side: THREE.DoubleSide }), spglas: std({ color: 0x8c949b, metalness: 1, roughness: .32, envMapIntensity: .45 }),
    trim: std({ color: 0x0c0d0e, roughness: .42, metalness: .25 }), dark: std({ color: 0x030304, roughness: .85 }), seam: std({ color: 0x020202, roughness: 1 }),
    door: std({ color: 0x5f7480, roughness: .7, metalness: .1 }), rust: std({ color: 0x5a2c14, roughness: 1 }), chrome: std({ color: 0xe2e3e4, metalness: 1, roughness: .045, envMapIntensity: 1.15 }), amber: std({ color: 0xff8a1a, emissive: 0xff7a10, emissiveIntensity: .35, roughness: .3 }), glow: phy({ color: 0xf6f3e6, emissive: 0xfff0d0, emissiveIntensity: 3.2, roughness: .1, clearcoat: 1 }),
    side: sideM(), well: std({ color: 0x030304, roughness: 1, side: THREE.DoubleSide, envMapIntensity: .2 }),
    lens: phy({ color: 0x15181c, roughness: .08, metalness: .4, clearcoat: 1 }), led: std({ color: 0xffffff, emissive: 0xeaf3ff, emissiveIntensity: 5.5 }), rotglas: phy({ color: 0x4a0305, roughness: .10, metalness: .1, clearcoat: 1, clearcoatRoughness: .04, emissive: 0x2a0000, emissiveIntensity: .6 }), tail: std({ color: 0x400000, emissive: 0xff1408, emissiveIntensity: 2.6 }),
    frit: std({ color: 0x050506, roughness: .14, envMapIntensity: 1.2 }), gummi: std({ color: 0x0a0a0b, roughness: .55 }), tyre: std({ color: 0x131313, roughness: .78 }), rim: std({ metalness: .9, roughness: .28 }), disc: std({ color: 0x9a9c9f, metalness: .9, roughness: .34, map: discT() }), caliper: std({ roughness: .4 }), exhaust: std({ color: 0xb9bbbf, metalness: 1, roughness: .2, side: THREE.DoubleSide }),
  };
  const root = new THREE.Group(), shell = new THREE.Group(); root.add(shell);
  if (id === 'rost' || id === 'kiste') { const k = id === 'rost' ? .40 : .33; rusty(M.paint, k, 'p'); rusty(M.roof, k + .02, 'r'); rusty(M.door, k - .03, 'd'); rusty(M.chrome, .47, 'c'); rusty(M.rim, .50, 'f'); }
  if (id !== 'rost' && id !== 'kiste') flake(M.paint); if (!rival) for (const m of [M.paint, M.roof, M.door]) kratzer(m);
  const fahrer = new THREE.Group(); shell.add(fahrer);
  const b = buildShell(M, !rival); if (id === 'rost') fenders(b, wide);
  const haut = b.meshes(M); shell.add(...haut);
  // Breitbau sichtbar machen: Nieten entlang der verbreiterten Radlaeufe
  if (wide && id !== 'rost') { const pts = []; for (const zw of [ZF, ZR]) for (let i = 0; i <= 12; i++) { const a = mix(.10, Math.PI - .10, i / 12), R = ARCH + .032, z = zw + Math.cos(a) * R, y = WR + Math.sin(a) * R; if (y > S(z) - .03) continue; pts.push([bwide(z, y) + .002, y, z]); } const im = new THREE.InstancedMesh(new THREE.SphereGeometry(.0105, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.chrome, pts.length * 2), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3(1, 1, 1); pts.forEach((p, i) => { for (const sg of [1, -1]) { q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -sg * Math.PI / 2); mt.compose(new THREE.Vector3(sg * p[0], p[1], p[2]), q, e); im.setMatrixAt(i * 2 + (sg < 0 ? 1 : 0), mt); } }); im.userData.keep = true; im.castShadow = false; shell.add(im); }
  for (const o of haut) if (o.material === M.regen) { o.userData.keep = true; o.renderOrder = 3; o.castShadow = o.receiveShadow = false; }
  const sb = new Builder();
  const st = (fn, z0, z1, u0, u1, n) => sb.patch(fn, 'stripe', t => mix(z0, z1, t), (t, s) => mix(u0, u1, s), n, 3, .0055);
  const F = id === 'falke'; st(body, F ? .86 : 1.0, FRONT - .05, .915, F ? .985 : .95, 26); if (F) st(body, -2.2, -1.72, .925, .985, 10); st(cabin, P.rg[1], P.ws, .80, .95, 16);
  const stripes = new THREE.Group(); haut.push(...sb.meshes(M)); stripes.add(...haut.slice(-Object.keys(sb.g).length)); shell.add(stripes);

  // gebordelte Kante an den Radlaeufen
  if (!rival && id !== 'rost') for (const zw of [ZF, ZR]) { const pts = [[], []]; for (let i = 0; i <= 44; i++) { const z = zw - Math.cos(i / 44 * Math.PI) * ARCH * .9985, p = body(z, archU(z)); pts[0].push(new THREE.Vector3(p[0] - .001, p[1] + .001, p[2])); pts[1].push(new THREE.Vector3(-p[0] + .001, p[1] + .001, p[2])); } for (const l of pts) shell.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l), 88, .0085, 8), M.paint)); }
  // Anbauteile
  shell.add(box(P.W[3][1] * 1.55, .10, 3.6, M.dark, 0, .24, 0), ...(rival ? [box(1.24, .5, 1.0, M.dark, 0, .55, 0)] : []));
  // Radhaeuser, damit man nicht durchs Auto sieht
  for (const s of [-1, 1]) for (const z of [ZF, ZR]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(ARCH + .012, ARCH + .012, .27, 32, 1, true, 0, Math.PI), M.well); h.rotation.z = Math.PI / 2; h.position.set(s * ((z > 0 ? P.tf : P.tr) + (F ? 0 : .01)), WR, z); if (z > 0) h.scale.x = F ? .915 : .93; if (F && z > 0) { h.scale.y = .78; h.position.x += s * .03; }
    const w = new THREE.Mesh(new THREE.CircleGeometry(ARCH + .012, 32, 0, Math.PI), M.well); w.rotation.y = Math.PI / 2; w.position.set(s * ((z > 0 ? P.tf : P.tr) - .125), WR, z); if (z > 0) w.scale.y = F ? .915 : .93; if (F && z > 0) w.position.x += s * .05; shell.add(h, w);
  }
  let schein = null; const gtL = P.k === 'rund' && P.y < 60;
  // Umriss der Unterkante von Rad zu Rad ums Heck oder um die Nase
  function umriss(vorn) { const z0 = vorn ? ZF + ARCH + .012 : ZR - ARCH - .012, z1 = vorn ? FRONT : REAR, h = []; for (let i = 0; i <= 16; i++) { const p = body(mix(z0, z1, Math.sin(i / 16 * Math.PI / 2)), 0); h.push([p[0], p[1], p[2]]); } const e = h[h.length - 1], b0 = e[0]; for (let i = 1; i <= 12; i++) { const x = b0 * (1 - i / 12); h.push([x, e[1], vorn && P !== SPEC.falke ? Math.max(z1, noseZ(x, e[1] + .02)) : z1]); } return [...h, ...h.slice(0, -1).reverse().map(p => [-p[0], p[1], p[2]])]; }
  function zug(U, prof, m, k) { const p = [], ix = [], n = U.length, M2 = prof.length; for (let i = 0; i < n; i++) { const a = U[Math.max(0, i - 1)], c = U[Math.min(n - 1, i + 1)]; let nx = c[2] - a[2], nz = a[0] - c[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (nx * U[i][0] + nz * U[i][2] < 0) { nx = -nx; nz = -nz; } const f = k ? k(i / (n - 1)) : 1; for (const [o, y] of prof) p.push(U[i][0] + nx * o * (o > 0 ? f : 1), U[i][1] + y * (y < 0 ? .45 + .55 * f : 1), U[i][2] + nz * o * (o > 0 ? f : 1)); if (i) for (let j = 0; j < M2 - 1; j++) { const q = i * M2 + j; ix.push(q, q - M2, q + 1, q + 1, q - M2, q - M2 + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const g2 = toCreasedNormals(g, .7), mt = m.clone === undefined ? m : m; mt.side = THREE.DoubleSide; const o = new THREE.Mesh(g2, mt); o.castShadow = o.receiveShadow = true; shell.add(o); return o; }
  function lippe(vorn, gross = 1) { const U = umriss(vorn), an = t => { const q = Math.min(t, 1 - t) * 2; return .25 + .75 * clamp(q * 3.2); }, S2 = M.skirt ||= std({ color: 0x0c0c0e, roughness: .45, side: THREE.DoubleSide });
    if (vorn) { zug(U, [[-.004, .030], [.012, .012], [.020, -.004], [.016, -.014], [-.03, -.018]], S2, an); zug(U, [[-.02, -.012], [.030 + .022 * gross, -.022], [.036 + .024 * gross, -.028], [.030 + .022 * gross, -.034], [-.10, -.036]], S2, an); }
    else zug(U, [[-.004, .060], [.006, .045], [.010, .004], [.004, -.030], [-.07, -.055]], S2, an); }
  const slab = (pts, y, th, m) => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1])); [...pts].reverse().forEach(p => s.lineTo(-p[0], -p[1])); const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1 }), m); o.rotation.x = -Math.PI / 2; o.position.y = y; o.castShadow = true; return o; };
  const pipes = [];
  if (F) {
  lippe(1, 1.5); lippe(0);
  for (const x of [-.45, -.27, -.09, .09, .27, .45]) shell.add(box(.014, .13, .42, M.trim, x, .27, -2.10));
  // Kuehlergrill
  for (let i = 0; i < 4; i++) shell.add(box(1.24, .012, .02, M.trim, 0, .24 + i * .05, 2.325));
  for (const s of [-1, 1]) {
    shell.add(box(.10, .035, 1.86, M.trim, s * .87, .135, .03));
    spiegel(s, .985, .92, .62, M.roof, false);
    // Endrohre
    for (const x of [.11, .24]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(.052, .05, .2, 24, 1, true), M.exhaust); e.rotation.x = Math.PI / 2; e.position.set(s * x, .45, -2.24); const i = new THREE.Mesh(new THREE.CircleGeometry(.05, 24), M.dark); i.position.set(s * x, .45, -2.30); i.rotation.y = Math.PI; shell.add(e, i); }
  }
  } else details();
  if (F) { shell.add(box(.42, .11, .006, M.trim, 0, .69, -2.262)); details(1); }
  const wing = new THREE.Group(), cb = new THREE.MeshPhysicalMaterial({ map: (() => { const t = CARBON().clone(); t.repeat.set(9, 9); t.needsUpdate = true; return t; })(), roughness: .38, clearcoat: 1, clearcoatRoughness: .08 }); {
    const foil = (c, k) => { const f = new THREE.Shape(), n = 22, y = (t, o) => (o ? 1 : -.62) * k * (1.4845 * Math.sqrt(t) - .63 * t - 1.758 * t * t + 1.4215 * t ** 3 - .5075 * t ** 4) * c - .10 * c * Math.sin(Math.PI * Math.min(1, t * 1.05)) * 0; for (let i = 0; i <= n; i++) { const t = (i / n) ** 2, p = [c * (.5 - t), -y(t, 0) * -1 + Math.pow(t, 2.2) * c * .16]; i ? f.lineTo(...p) : f.moveTo(...p); } for (let i = n; i >= 0; i--) { const t = (i / n) ** 2; f.lineTo(c * (.5 - t), y(t, 1) * .75 + Math.pow(t, 2.2) * c * .16); } return f; }, blatt = (c, k, w, y, z, rx) => { const o = new THREE.Mesh(new THREE.ExtrudeGeometry(foil(c, k), { depth: w, bevelEnabled: false }), cb); o.rotation.set(0, -Math.PI / 2, 0); const g = new THREE.Group(); g.add(o); o.position.x = w / 2; g.position.set(0, y, z); g.rotation.x = rx; o.castShadow = true; wing.add(g); return g; };
    const doppel = up.fluegel === 2 || (!F && up.fluegel === undefined && cfg.wing); if (!F) wing.position.set(0, { kiste: .06, rost: .10, keil84: .02, strom20: .04, vision26: -.06 }[id] ?? -.04, { strom20: -.02, vision26: 0, keil84: .08 }[id] ?? .16); blatt(.30, .11, 1.60, 1.185, -2.05, .10); if (doppel) blatt(.13, .11, 1.60, 1.245, -2.235, .42);
    const ep = new THREE.Shape(); ep.moveTo(.17, -.10); ep.quadraticCurveTo(.20, -.10, .20, -.06); ep.lineTo(.17, .06); ep.quadraticCurveTo(.15, .10, .10, .105); ep.lineTo(-.22, .125); ep.quadraticCurveTo(-.27, .125, -.27, .08); ep.lineTo(-.24, -.05); ep.quadraticCurveTo(-.23, -.10, -.18, -.10); ep.closePath(); const sh2 = new THREE.Shape(); sh2.moveTo(.13, -.34); sh2.lineTo(-.02, -.34); sh2.bezierCurveTo(.02, -.12, .06, .02, .05, .055); sh2.bezierCurveTo(.04, .085, -.02, .075, -.05, .045); sh2.lineTo(-.08, .035); sh2.lineTo(-.075, .055); sh2.bezierCurveTo(-.03, .12, .08, .125, .105, .06); sh2.bezierCurveTo(.12, 0, .10, -.14, .13, -.34);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ExtrudeGeometry(ep, { depth: .007, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 2 }), cb); e.rotation.y = -Math.PI / 2; e.position.set(s * .803 + .0035, 1.185, -2.06); e.castShadow = true; const h = new THREE.Mesh(new THREE.ExtrudeGeometry(sh2, { depth: .010, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 2, curveSegments: 16 }), M.trim); h.rotation.y = -Math.PI / 2; h.position.set(s * .42 + .005, 1.175, -2.03); h.castShadow = true; if (!F) h.scale.y = 1.25; wing.add(e, h); } }
  wing.position.y -= .055; wing.position.z += .06; if (id === 'rost' || id === 'kiste' || id === 'keil84') wing.scale.x = id === 'rost' ? .80 : .92; shell.add(wing);
  // Heckbuerzel: waechst aus dem Blech und folgt seiner Rundung
  const lip = new THREE.Mesh((() => { const zl = { kiste: REAR + .10, rost: -1.80, keil84: -1.96, strom20: -2.10, vision26: -2.04, mitte98: -1.92, falke: -2.12 }[id] ?? REAR + .30, n = 40, p = [], ix = [], hh = { rost: .035, kiste: .04 }[id] ?? .058, u0 = P.sec === secBox ? .66 : .62; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, u = 1 - Math.abs(t) * (1 - u0), k = Math.pow(1 - Math.abs(t) ** 5, .8), sg = Math.sign(t), a = body(zl + .20, u), m = body(zl + .05, u), c = body(zl - .045, u), h2 = hh * k; for (const [q, dy, dz] of [[a, .0015, 0], [m, h2 * .42 + .0015, 0], [c, h2 + .002, 0], [c, h2 - .004, -.010], [c, -.012, .004]]) p.push(sg * q[0], q[1] + dy, q[2] + dz); } for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; ix.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); return g; })(), M.paint); lip.castShadow = true; shell.add(lip);
  // Aussenspiegel: Klassiker rund und verchromt, sonst Gehaeuse mit Fuss
  function spiegel(s, x, y, z, m, chr) {
    // Fuss sitzt auf dem Blech gleich neben der Scheibe
    const fz = z + .035, fp = (() => { let b = body(fz, .6); for (let i = 0; i <= 60; i++) { const p = body(fz, .95 - i * .009); b = p; if (p[0] >= CB(fz) + .032) break; } return b; })(); x = Math.min(x, fp[0] + .185); y = Math.max(y, fp[1] + .085); const V = (a, b2, d) => new THREE.Vector3(s * a, b2, d), sockel = mt => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10).scale(.030, .012, .046), mt); o.position.set(s * fp[0], fp[1] + .002, fz); shell.add(o); }, glasuv = (g, k) => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, .5 + s * .29 + k * p.getX(i) * 1.55, .52 + p.getY(i) * 4.2); }; root.userData.glas ||= [];
    if (chr) { const g = new THREE.SphereGeometry(.060, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2); g.rotateX(Math.PI / 2); g.scale(1.12, .92, .72); const o = new THREE.Mesh(g, m); o.position.set(s * x, y, z); const r = new THREE.Mesh(new THREE.TorusGeometry(.060, .0045, 10, 40).scale(1.12, .92, 1), m); r.position.copy(o.position); const gl = new THREE.Mesh(new THREE.CircleGeometry(.059, 32).rotateY(Math.PI).scale(1.12, .92, 1), M.spglas); gl.position.set(s * x, y, z - .001); const st = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x, y - .035, z + .02), V(mix(x, fp[0], .30), mix(y - .035, fp[1], .62), z + .024), V(mix(x, fp[0], .78), mix(y - .035, fp[1], .93), z + .032), V(fp[0], fp[1] - .004, fz)]), 14, .0075, 10), m); glasuv(gl.geometry, 1); gl.userData.keep = 1; root.userData.glas.push(gl); sockel(m); shell.add(o, r, gl, st); return; }
    const g = new THREE.SphereGeometry(1, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Yy = p.getY(i), Z = p.getZ(i), q = Math.sqrt(Math.max(0, 1 - Z * Z)), a = Math.atan2(Yy, X), c = Math.cos(a), d = Math.sin(a); p.setXYZ(i, Math.sign(c) * Math.abs(c) ** .62 * q * .102 * (1 + .10 * s * Math.sign(c)), Math.sign(d) * Math.abs(d) ** .70 * q * .060 - (1 - q) * .006, Z * .105); } g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.position.set(s * x, y, z); const f = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), v = [Math.sign(c) * Math.abs(c) ** .62 * .102 * (1 + .10 * s * Math.sign(c)), Math.sign(d) * Math.abs(d) ** .70 * .060]; i ? f.lineTo(...v) : f.moveTo(...v); } const bz = new THREE.Mesh(new THREE.ShapeGeometry(f).rotateY(Math.PI).scale(-1, 1, -1).rotateY(0), M.trim), gl = new THREE.Mesh(new THREE.ShapeGeometry(f).scale(.90, .88, 1), M.spglas); bz.geometry = new THREE.ShapeGeometry(f); bz.rotation.y = gl.rotation.y = Math.PI; bz.scale.x = gl.scale.x = 1; bz.position.set(s * x, y, z - .001); gl.position.set(s * x, y, z - .004);
    const fu = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x - .045, y - .035, z + .035), V(mix(x - .045, fp[0], .40), mix(y - .035, fp[1], .60), z + .037), V(mix(x - .045, fp[0], .80), mix(y - .035, fp[1], .92), z + .036), V(fp[0], fp[1] - .006, fz)]), 14, .013, 10).scale(1, 1, 1), M.trim); glasuv(gl.geometry, -1); gl.userData.keep = 1; root.userData.glas.push(gl); sockel(M.trim); shell.add(o, bz, gl, fu); const bl = new THREE.Mesh(new RoundedBoxGeometry(.05, .006, .012, 2, .003), M.amber); bl.position.set(s * (x + .055), y + .004, z + .072); bl.rotation.y = s * .75; shell.add(bl);
  }
  // Teile der Klassiker: Lampen, Stossstangen, Spiegel, Auspuff
  function details(nur) {
    const cyl = (r, l, m, x, y, z, rx = Math.PI / 2, seg = 28) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, seg), m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; return o; }, ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 26 * Math.min(2, Qn), 16 * Math.min(2, Qn)), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; return o; }, ring = (R, r, m, x, y, z, rx) => { const o = new THREE.Mesh(new THREE.TorusGeometry(R, r, 10, 34), m); o.position.set(x, y, z); o.rotation.x = rx; return o; };
    const pill = (len, r, m, x, y, z, bend = 0) => { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 6 - 1; pts.push(new THREE.Vector3(x + t * len / 2, y, z - Math.sign(z) * bend * t * t * t * t)); } const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 16), m); o.castShadow = true; return o; };
    const schild = (x, y, z, rz = 0) => { const t = schildT('ks' + id, 512, 128, (c, w, h) => { c.fillStyle = '#f3f2ec'; c.fillRect(0, 0, w, h); c.strokeStyle = '#16171a'; c.lineWidth = 6; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#c9211a'; c.beginPath(); c.moveTo(24, 30); c.lineTo(84, 30); c.lineTo(84, 74); c.quadraticCurveTo(82, 94, 54, 104); c.quadraticCurveTo(26, 94, 24, 74); c.fill(); c.fillStyle = '#fff'; c.fillRect(47, 42, 14, 42); c.fillRect(33, 56, 42, 14); c.fillStyle = '#141518'; c.font = '700 86px "Barlow Condensed",Impact,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('QL · ' + ({ rost: 1956, kiste: 1979, keil84: 1984, mitte98: 1998, strom20: 2020, falke: 2023, vision26: 2026, rund: 1980, rund80: 1988, rund94: 1994, rundgt: 2006, rundrs24: 2024 }[id]), 302, 68, 380); }); const o = new THREE.Mesh(new THREE.PlaneGeometry(.395, .097), std({ map: t, roughness: .45 })); o.position.set(x, y, z - .0042); o.rotation.set(0, Math.PI, -rz); o.userData.keep = 1; shell.add(o); };
    if (nur) return schild(0, .69, -2.266);
    const plate = std({ color: 0xe9e9e4, roughness: .5 }), n = FRONT, q = REAR, Y = P.y, gt = P.k === 'rund' && Y < 60, e8 = Y === 88, alt80 = Y >= 80 && Y < 90;
    // Scheinwerfer mit Reflektor, Linse und Glas
    // Lampe setzt sich selbst aufs Blech: Neigung suchen, bei der das Blech am flachsten hinter dem Ring liegt, dann so weit vor, dass nichts durch Glas oder Reflektor kommt
    const seat = (g, R, ov, tilt, yaw) => { const pts = [], c = g.position, X = Math.abs(c.x), E = R * 1.02; for (let i = 0; i <= 60; i++) for (let j = 0; j <= 80; j++) { const p = body(c.z - .32 + i / 60 * Math.min(.5, FRONT - c.z + .32), .2 + j / 100); if (Math.abs(p[0] - X) < .24 && Math.abs(p[1] - c.y) < .30) pts.push(new THREE.Vector3(p[0] - X, p[1] - c.y, p[2] - c.z)); }
      const v = new THREE.Vector3(), q = new THREE.Quaternion(), eu = new THREE.Euler(); let best = null; for (let a = tilt - .30; a <= tilt + .001; a += .05) for (let w = 0; w <= .36; w += .06) { q.setFromEuler(eu.set(a, w, 0)).invert(); let hi = -9, lo = 9; for (const p of pts) { v.copy(p).applyQuaternion(q); const d = Math.hypot(v.x, v.y / ov); if (d > E) continue; const z = v.z + R * .52 * Math.sqrt(Math.max(0, 1 - (d / (R * .95)) ** 2)); if (z > hi) hi = z; if (v.z < lo) lo = v.z; } const cost = hi - lo + (tilt - a) * .10 + w * .06; if (!best || cost < best[0]) best = [cost, a, w, hi - R * .1, lo]; }
      if (best && best[3] > -9) { g.rotation.set(best[1], best[2] * Math.sign(c.x), 0); g.translateZ(mix(best[3], best[4], .45)); g.updateMatrixWorld(true); mulde(g, R, ov); } };
    // Mulde: das Blech weicht hinter der Lampe zurueck und laeuft rund um den Ring sauber aus
    const mulde = (g, R, ov) => { const inv = g.matrixWorld.clone().invert(), v = new THREE.Vector3(), nn = new THREE.Vector3(), ax = new THREE.Vector3(), Q = g.quaternion, sx = Math.sign(g.position.x); for (const m of haut) { const p = m.geometry.attributes.position, no = m.geometry.attributes.normal; for (let i = 0; i < p.count; i++) { if (p.getX(i) * sx < .2 || p.getZ(i) < .8) continue; v.fromBufferAttribute(p, i).applyMatrix4(inv); const yy = v.y / ov, d = Math.hypot(v.x, yy); if (d > R * 1.9 || v.z < -R * 1.2) continue; const e = Math.max(0, d / R - 1.03), lim = d < R * 1.03 ? -R * .58 * clamp((1.03 - d / R) / .12) - .002 : R * 1.15 * Math.pow(e, 1.35); if (v.z <= lim) continue; v.z = lim; if (d >= R * 1.03) { const sl = 1.15 * 1.35 * Math.pow(e, .35); nn.set(-v.x / d * sl, -yy / d * sl, 1).normalize().applyQuaternion(Q); const k = clamp((1.9 - d / R) / .3); ax.fromBufferAttribute(no, i).lerp(nn, k).normalize(); no.setXYZ(i, ax.x, ax.y, ax.z); } v.applyMatrix4(g.matrixWorld); p.setXYZ(i, v.x, v.y, v.z); } } };
    const lamp = (x, y, z, R, tilt, o = {}) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.x = tilt; if (o.pod !== false) seat(g, R, o.oval || 1, tilt); const sc = o.oval ? [1, o.oval, 1] : [1, 1, 1], add = (m, X = 0, Yy = 0, Z = 0) => { m.position.set(X, Yy, Z); g.add(m); return m; };
      const bowl = add(new THREE.Mesh(new THREE.SphereGeometry(R * .93, 30, 14, 0, 6.2832, Math.PI / 2, Math.PI / 2), M.bowl)); bowl.rotation.x = Math.PI / 2; bowl.scale.set(1, .55, 1); add(new THREE.Mesh(new THREE.TorusGeometry(R, R * .10, 10, 40), o.ring || M.chrome));
      if (o.led) { for (let i = 0; i < 4; i++) add(new THREE.Mesh(new THREE.SphereGeometry(R * .15, 12, 8), M.glow), (i % 2 - .5) * R * .74, ((i >> 1) - .5) * R * .74, R * .05); add(new THREE.Mesh(new THREE.TorusGeometry(R * .84, R * .05, 8, 40), M.led), 0, 0, R * .10); } else add(new THREE.Mesh(new THREE.SphereGeometry(R * .30, 18, 12), M.glow), 0, 0, -R * .12);
      if (o.pod !== false) { const V2 = (a, c) => new THREE.Vector2(a, c), pd = add(new THREE.Mesh(new THREE.LatheGeometry([V2(0, -.40), V2(R * .5, -.37), V2(R * .86, -.27), V2(R * 1.05, -.14), V2(R * 1.09, -.03), V2(R * 1.06, .006)], 36), o.podM || M.paint)); pd.rotation.x = Math.PI / 2; }
      const gl = add(new THREE.Mesh(new THREE.SphereGeometry(R, 30, 10, 0, 6.2832, 0, Math.PI / 2), M.clear)); gl.rotation.x = Math.PI / 2; gl.scale.set(1, .42, 1); g.scale.set(...sc); g.updateMatrixWorld(true); g.children.slice().forEach(m => { m.applyMatrix4(g.matrix); shell.add(m); }); };
    if (id === 'rost') {
      for (const s of [-1, 1]) {
        // links leuchtet noch ein Scheinwerfer, rechts klafft ein Loch
        const lx = s * .53, ly = .80, lz = 1.80; shell.add(box(.16, .03, .05, M.trim, s * .44, .74, lz - .14, 0, 0, s * .3)); shell.add(ball(.108, M.paint, lx, ly, lz - .06, 1, 1, 1.35), ring(.102, .014, M.chrome, lx, ly + .012, lz + .022, -.16)); if (s > 0) shell.add(ball(.10, M.glow, lx, ly + .01, lz + .015, 1, 1, .42)); else shell.add(cyl(.096, .02, M.dark, lx, ly + .012, lz + .024, Math.PI / 2 - .16), cyl(.007, .16, M.trim, lx + .02, ly - .07, lz + .05, .5, 6));
        shell.add(box(.17, .035, 1.62, M.trim, s * .765, .255, .03, 0, 0, s * -.04)); // Trittbrett
        const tl = ball(.05, s > 0 ? M.tail : M.amber, s * .64, .60, -1.86, .8, 1.35, .6); shell.add(tl); if (s > 0) shell.add(ball(.062, M.chrome, .79, 1.10, .60, 1.05, .8, .5), cyl(.007, .14, M.trim, .73, 1.05, .59, .3, 6));
      }
      // hoher, schmaler Kuehlergrill
      shell.add(box(.40, .40, .02, M.dark, 0, .62, n + .002)); for (let i = 0; i < 9; i++) shell.add(box(.014, .40 - Math.abs(i - 4) * .018, .024, M.chrome, (i - 4) * .046, .62, n + .012)); shell.add(box(.46, .03, .04, M.chrome, 0, .835, n + .006), box(.46, .03, .04, M.chrome, 0, .41, n + .006));
      const fb = pill(1.40, .036, M.chrome, .02, .40, n + .10, .20); fb.rotation.z = -.055; const rb = pill(1.36, .036, M.chrome, -.03, .37, q - .10, .20); rb.rotation.z = .085; shell.add(fb, rb); for (const s of [-1, 1]) shell.add(cyl(.026, .2, M.chrome, s * .36, .42 - s * .02, n + .125, .12, 12), cyl(.026, .2, M.chrome, s * .36, .39 + s * .03, q - .125, 0, 12));
      shell.add((schild(.03, .56, q - .012, .09), box(.40, .10, .008, plate, .03, .56, q - .012, 0, 0, .09)), cyl(.004, .62, M.trim, -.58, 1.24, .66, -.5, 6));
    } else if (id === 'kiste') {
      shell.add(box(1.36, .22, .03, M.dark, 0, .665, n + .012)); for (let i = 0; i < 5; i++) shell.add(box(.92, .012, .02, M.chrome, 0, .585 + i * .04, n + .026));
      for (const s of [-1, 1]) { shell.add(box(.25, .17, .03, s > 0 ? M.glow : M.lens, s * .60, .665, n + .020), box(.27, .19, .02, M.chrome, s * .60, .665, n + .014), box(.05, .15, .05, M.amber, s * .77, .665, n - .012)); shell.add(box(.26, .19, .03, M.tail, s * .62, .68, q - .006), box(.09, .19, .034, M.amber, s * .44, .68, q - .006)); shell.add(box(.15, .10, .05, M.trim, s * .93, .985, .60), box(.13, .08, .006, M.disc, s * .93, .985, .572)); }
      shell.add(box(1.72, .10, .09, M.trim, 0, .43, n + .05, 0, 0, .025), box(1.70, .10, .09, M.trim, 0, .44, q - .05, 0, 0, -.018), (schild(.04, .55, q - .012, .05), box(.42, .11, .008, plate, .04, .55, q - .012, 0, 0, .05)), box(.42, .10, .008, plate, 0, .43, n + .10));
      const ant = cyl(.004, .7, M.trim, .70, 1.22, .86, .25, 6); shell.add(ant);
    } else {
      for (const s of [-1, 1]) {
        if (P.k === 'rund') { const big = Y === 94 || Y === 6, lx = s * (Y === 24 ? .70 : gt ? .672 : Y === 94 ? .635 : .615), ly = (gt ? .668 : Y === 94 ? .665 : .685) + .03, lz = n - (Y === 24 ? .30 : .27), R = big ? .124 : .118; lamp(lx, ly, lz + .035, R, Y === 94 ? -.62 : -.36, { led: Y < 60, ring: gt ? M.trim : Y === 94 ? M.paint : M.chrome, oval: Y === 94 ? 1.12 : 1 }); }
        if (P.k === 'mitte') { const lx = s * .655, lz = n - .30; lamp(lx, .672, lz + .05, .118, -.70, { oval: 1.28, ring: M.paint, yaw: .18 }); }
        if (P.k === 'keil') { shell.add(box(.27, .125, .16, M.paint, s * .56, .765, n - .40)); for (const o of [-.062, .062]) lamp(s * .56 + o, .768, n - .315, .048, -.04, { pod: false }); shell.add(box(.27, .008, .2, M.dark, s * .56, .700, n - .40)); shell.add(box(.24, .055, .02, M.amber, s * .60, .46, n + .078), ball(.045, M.glow, s * .36, .46, n + .080, 1.3, .8, .4)); }
        // Heckleuchten: stehende Kapseln
        if (P.k === 'rund' || P.k === 'mitte') { const tx = s * (P.k === 'mitte' ? .62 : Y === 24 ? .74 : gt ? .67 : Y === 94 ? .60 : .55); const ty = P.k === 'mitte' ? .64 : .575, tz = q + (gt ? .035 : .03), rz = s * (Y === 94 || P.k === 'mitte' ? -1.1 : -.18), T = new THREE.Group(); T.position.set(tx, ty, tz); T.rotation.z = rz; T.updateMatrix(); const an = (g, m, x = 0, y = 0, z = 0, sz = .6) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.z = sz; o.updateMatrix(); o.applyMatrix4(T.matrix); shell.add(o); }; an(new THREE.CapsuleGeometry(.054, .105, 10, 28), alt80 ? M.chrome : M.trim, 0, 0, .012); an(new THREE.CapsuleGeometry(.047, .10, 10, 28), M.rotglas, 0, 0, 0); if (alt80) { an(new THREE.SphereGeometry(.026, 20, 14), M.tail, 0, -.028, -.004); an(new THREE.SphereGeometry(.022, 20, 14), M.amber, 0, .048, -.006); } else for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * Math.PI * 2, R = .040 - k * .0125; pts.push(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R + Math.sign(Math.sin(a)) * .05, 0)); } an(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 50, .0032, 6, true), M.tail, 0, 0, -.026 - k * .0012, 1); } }
        if (P.k === 'keil') { shell.add(box(.44, .13, .02, M.tail, s * .50, .66, q - .004), box(.10, .13, .024, M.amber, s * .70, .66, q - .004)); for (let i = 0; i < 4; i++) shell.add(box(.56, .008, .03, M.trim, s * .48, .61 + i * .034, q - .008)); }
        if (P.k === 'rund' && Y > 60 && Y !== 94) { const am = new THREE.Mesh(new THREE.SphereGeometry(.036, 16, 10), M.amber); am.position.set(s * .45, .555, q + .018); shell.add(am); }
        { const mz = P.k === 'hyper' ? .72 : P.k === 'mitte' || P.k === 'limo' ? .78 : .56, my = S(mz) + .115, mx = W(mz) + .09, chr = Y > 60 && Y < 90; const mt = chr ? M.chrome : Y === 94 || Y < 60 ? M.paint : M.roof; spiegel(s, mx, my, mz, mt, chr); }
        if (P.k === 'rund' && Y > 60) shell.add(ball(.028, M.amber, s * .60, .43, n - .075));
      }
      const bm = e8 ? M.trim : M.chrome, rd = P.k === 'rund', im = Math.abs(1), low = (w, y, h) => { if (rd || P.k === 'mitte') y = noseY()[0] + h * .5 + .035; const band = (w, y, h, off, m) => { const g = new THREE.PlaneGeometry(w, h, 32, 6), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const X = a.getX(i), Yy = a.getY(i) + y; a.setXYZ(i, X, Yy, noseZ(X, Yy) + off); } g.computeVertexNormals(); shell.add(new THREE.Mesh(g, m)); }; if (P.sec === secBox || P.k === 'limo' || P.k === 'keil') { shell.add(box(w, h, .05, M.dark, 0, y, n - .012)); for (let i = 0; i < 3; i++) shell.add(box(w * .96, .008, .02, M.trim, 0, y - h * .3 + i * h * .3, n + .014)); return; } band(w, y, h, .006, M.dark); for (let i = 0; i < 3; i++) band(w * .97, y - h * .3 + i * h * .3, .010, .013, M.trim); };
      if (rd && Y > 60 && Y !== 94) { shell.add(pill(1.36, .034, bm, 0, .40, n + .035, .22), pill(1.36, .034, bm, 0, .42, q - .035, .22)); for (const s of [-1, 1]) for (const [y, z] of [[.41, n + .062], [.43, q - .062]]) { const o = new THREE.Mesh(new THREE.CapsuleGeometry(.021, .085, 8, 18), bm); o.position.set(s * .30, y, z); o.castShadow = true; shell.add(o); } }
      if (rd || P.k === 'mitte') low(gt ? 1.04 : .72, .315, gt ? .13 : .07); if (P.k === 'keil') { low(.86, .33, .08); shell.add(box(1.66, .15, .15, M.trim, 0, .46, n + .005), box(1.62, .16, .07, M.trim, 0, .46, q + .01)); } if (P.k === 'limo') low(1.12, .27, .10); if (P.k === 'hyper') low(1.10, .30, .16);
      const split = () => lippe(1, Y === 24 || P.k === 'hyper' ? 1.5 : 1);
      if (e8 || Y === 94) for (const s of [-1, 1]) lamp(s * .30, .33, n - .02, .045, 0, { ring: M.trim, pod: false }); if (e8 || gt || P.k === 'mitte' || P.k === 'limo') split(); if (P.k === 'hyper' || Y === 24) { if (P.k === 'hyper') split(); }
      if (gt || P.k === 'limo' || P.k === 'mitte') for (const s of [-1, 1]) { const pts = [], L0 = ZR + ARCH + .06, L1 = ZF - ARCH - .05, f = new THREE.Shape(); f.moveTo(0, .035); f.lineTo(.045, .012); f.lineTo(.075, .010); f.lineTo(.075, 0); f.lineTo(0, -.012); f.closePath(); const g = new THREE.ExtrudeGeometry(f, { depth: L1 - L0, steps: 24, bevelEnabled: false }), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = L0 + p.getZ(i), e = body(z, 0); p.setXYZ(i, s * (e[0] - .012 + p.getX(i) * (Y === 24 ? 1.15 : .8)), e[1] - .004 + p.getY(i), z); } g.computeVertexNormals(); const o = new THREE.Mesh(g, M.skirt ||= std({ color: 0x0c0c0e, roughness: .45, side: THREE.DoubleSide })); o.castShadow = true; shell.add(o); }
      if (gt || P.k === 'limo' || P.k === 'mitte' || P.k === 'hyper') { const bw = P.k === 'hyper' ? 1.5 : 1.10; lippe(0); shell.add(box(bw, .16, .06, M.dark, 0, .37, q + .02)); for (let i = -2; i < 3; i++) shell.add(box(.012, P.k === 'hyper' ? .17 : .11, P.k === 'hyper' ? .42 : .26, M.trim, i * bw * .165, .27, q + .06)); }
      if (gt || P.k === 'limo') shell.add(box(P.k === 'limo' ? 1.46 : 1.0, .016, .02, M.tail, 0, P.k === 'limo' ? .70 : .60, q - (P.k === 'limo' ? .006 : -.008)));
      if (P.k === 'hyper') { shell.add(box(1.72, .20, .02, M.dark, 0, .66, q - .004)); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) shell.add(box(.115, .012, .02, M.tail, s * .74, .60 + i * .04, q - .014)); shell.add(box(1.2, .010, .02, M.tail, 0, .72, q - .014)); for (const s of [-1, 1]) shell.add(box(.014, .10, .9, M.trim, s * .55, .87, -1.75)); }
      { const py = P.k === 'limo' || P.k === 'hyper' ? .50 : P.k === 'keil' ? .52 : gt ? .50 : .52, pz = q - (P.k === 'limo' || P.k === 'hyper' ? .008 : P.k === 'keil' ? .03 : .006); shell.add(box(.40, .10, .006, plate, 0, py, pz)); schild(0, py, pz); }
    }
    const ex = up.auspuff || 0, py = id === 'rost' || id === 'kiste' ? .27 : .30; const pipe = (x, r) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.06, r, .20, 24, 1, true), ex ? M.exhaust : M.trim); o.rotation.x = Math.PI / 2; o.position.set(x, py + .015, q + .045); const i = new THREE.Mesh(new THREE.CircleGeometry(r, 20), M.dark); i.rotation.y = Math.PI; i.position.set(x, py + .015, q - .03); shell.add(o, i); };
    if (P.k === 'limo' || P.k === 'hyper') return; if (Y === 24 || P.k === 'mitte') { const e2 = ex ? .062 : .048; pipe(-e2 * 1.15, e2); pipe(e2 * 1.15, e2); if (ex === 2) { pipe(-.36, .05); pipe(.36, .05); } return; }
    if (ex === 2) for (const x of [-.34, -.21, .21, .34]) pipe(x, .052); else if (ex === 1) for (const x of [.30, .43]) pipe(x, .048); else pipe(.42, .028);
  }
  // Scheibenrahmen: runde Gummidichtung, bei den Alten mit Chromleiste, dazu die Regenrinne am Dach
  { const alt = (P.y || 0) >= 80 || id === 'rost' || id === 'kiste', auf = (z, u, o) => { const p = cabin(z, u), n = normal(cabin, z, u); return p.map((v, k) => v + n[k] * o); }, ring = (z0, z1, u0, o, rad, m) => { const h = [], add = (a, b, k) => { for (let i = 0; i < k; i++) { const t = i / k; h.push(auf(mix(a[0], b[0], t), mix(a[1], b[1], t), o)); } }; const e = .022, du = .012; add([z0, 1], [z0, u0 + du], 14); add([z0 + Math.sign(z1 - z0) * e * .4, u0 + du * .3], [z0 + Math.sign(z1 - z0) * e, u0], 2); add([z0 + Math.sign(z1 - z0) * e, u0], [z1 - Math.sign(z1 - z0) * e, u0], rival ? 8 : 14); add([z1 - Math.sign(z1 - z0) * e * .4, u0 + du * .3], [z1, u0 + du], 2); add([z1, u0 + du], [z1, 1], 14); h.push(auf(z1, 1, o)); const l = [...h, ...h.slice(1, -1).reverse().map(p => [-p[0], p[1], p[2]])]; const q = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l.map(p => new THREE.Vector3(...p)), true, 'catmullrom', .2), rival ? 90 : 180, rad, rival ? 5 : 8, true), m); q.castShadow = false; shell.add(q); };
    const ez = P.R[P.R.length - 1][0] - .012; ring(P.ws, ez, .53, .003, .0085, M.gummi); ring(P.rg[1], P.rg[0], .50, .003, .0080, M.gummi); if (alt && id !== 'rost' && id !== 'kiste') { ring(P.ws + .004, ez - .004, .534, .0095, .0036, M.chrome); ring(P.rg[1] - .004, P.rg[0] + .004, .505, .009, .0034, M.chrome); }
    if (P.k === 'rund' || P.k === 'mitte' || alt) for (const s of [-1, 1]) { const l = [], a = ez - .06, c = Math.max(P.rg[0] + .25, P.R[0][0] + .2); for (let i = 0; i <= 26; i++) { const p = auf(mix(a, c, i / 26), .492, .006); l.push(new THREE.Vector3(p[0] * s, p[1], p[2])); } const q = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l), 60, .0058, 6), (P.y || 0) >= 80 && (P.y || 0) < 90 ? M.chrome : M.paint); q.castShadow = false; shell.add(q); } }
  // Lichter: Punkte fuer den Schein bei Nacht und Nebel
  { const vz = FRONT - .12, L2 = { rost: [[.53, .80, 1.86]], kiste: [[.60, .665, FRONT + .03]], falke: [[.70, .62, 2.02]], keil84: [[.56, .77, FRONT - .28]], strom20: [[.72, .62, 2.05]], vision26: [[.72, .66, 1.92]] }[id] || [[P.k === 'mitte' ? .655 : P.y === 24 ? .70 : gtL ? .672 : .62, .70, FRONT - .20]], H2 = { rost: [.64, .60], kiste: [.62, .68], falke: [.70, .72], strom20: [.62, .70], vision26: [.74, .66], keil84: [.62, .62] }[id] || [P.k === 'mitte' ? .62 : P.y === 24 ? .74 : .60, .575], p = [], c = [], z = []; for (const s of [-1, 1]) { for (const q of L2) if (!(id === 'rost' && s < 0)) { p.push(s * q[0], q[1], q[2]); c.push(1, .93, .80); z.push(1); } p.push(s * H2[0], H2[1], REAR - .03); c.push(1, .07, .03); z.push(-1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('c', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('v', new THREE.Float32BufferAttribute(z, 1)); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, b: { value: 1 }, h: { value: 700 } }, vertexShader: 'attribute vec3 c;attribute float v;uniform float k,b,h;varying vec3 q;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vec3 n=normalize(mat3(modelViewMatrix)*vec3(0.,0.,v));float f=max(0.,dot(n,normalize(-m.xyz)));float a=k*(v>0.?pow(f,1.6)*1.2:pow(f,1.2)*.8*b);q=c*a;gl_Position=projectionMatrix*m;gl_Position.z-=.0025*gl_Position.w;gl_PointSize=min((v>0.?1.5:.95)*h/-m.z,420.);if(a<.01)gl_Position=vec4(2.);}', fragmentShader: 'varying vec3 q;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float g=exp(-d*d*60.)*.9+exp(-d*11.)*.35;g+=exp(-abs(p.y)*90.)*exp(-abs(p.x)*9.)*.25;gl_FragColor=vec4(q*g*smoothstep(.5,.3,d),1.);}' }), o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 9; o.visible = false; shell.add(o); schein = { o, m, bremse(v) { m.uniforms.b.value = v ? 2.2 : 1; }, an(v, h) { o.visible = v > .01; m.uniforms.k.value = v; m.uniforms.h.value = h; } }; }
  // Innenraum aus eigenem Modul, dazu der Fahrer mit Helm
  let kabine = null; const wischer = []; let wN = null;
  if (!rival) { const Y = { rost: 56, kiste: 79, keil84: 84, mitte98: 98, strom20: 20, falke: 23, vision26: 26 }[id] || P.y || 80; const engeC = {}, enge = z => { if (!EIG || !P.loch) return 9; const k = Math.round(z * 100); if (k in engeC) return engeC[k]; let x = 9; for (const o of P.loch) { const zz = o.q.map(p => p[0]); if (zz[0] > 0 || z < Math.min(...zz) - .05 || z > Math.max(...zz) + .05) continue; const zc = clamp(z, Math.min(...zz), Math.max(...zz)); for (let i = 0; i <= 8; i++) { const u = mix(Math.min(...o.q.map(p => p[1])), Math.max(...o.q.map(p => p[1])), i / 8), p = body(zc, u), m = normal(body, zc, u); x = Math.min(x, p[0] - Math.abs(m[0]) * (o.d + .02)); } } return engeC[k] = x; };
    kabine = innen({ enge, P, id, H, ROOF, CB, cabin, stage: up.innen || 0, farbe: INNEN[cfg.innen] || INNEN[SITZ[id]], M, Y }); shell.add(kabine.g); const e = kabine.eye, rb = (w, h, d, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 5, Math.min(w, h, d) * .47), m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = false; return o; };
    const hd = new THREE.Mesh(new THREE.SphereGeometry(.128, 30, 22), M.helm); hd.position.set(e.x, e.y - .055, e.z - .06); hd.scale.set(.86, .93, 1.0); const vi = new THREE.Mesh(new THREE.SphereGeometry(.130, 26, 12, .55, 2.04, 1.12, .62), M.lens); vi.position.copy(hd.position); vi.scale.set(.88, .95, 1.02); fahrer.add(hd, vi, rb(.42, .40, .24, M.suit, e.x, e.y - .33, e.z - .04, -.16));
    // Scheibenwischer
    const wz = P.R[P.R.length - 1][0]; for (const x of [.30, -.16]) { const pts = []; for (let i = 0; i <= 8; i++) { const X = x + (i / 8 - .5) * .46; let a = .5, c = 1; for (let k = 0; k < 14; k++) { const m = (a + c) / 2; if (cabin(wz - .055 - i * .006, m)[0] > Math.abs(X)) a = m; else c = m; } const p = cabin(wz - .055 - i * .006, a); pts.push(new THREE.Vector3(X, p[1] + .012, p[2] + .010)); } const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, .0065, 6), M.trim); if (rival) { shell.add(tb); continue; } const pv = pts[0].clone(), gW = new THREE.Group(); gW.position.copy(pv); tb.geometry.translate(-pv.x, -pv.y, -pv.z); const arm = new THREE.Mesh(new THREE.BoxGeometry(.40, .006, .012), M.trim); arm.position.set(.20, .012, .004); const nb = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .02, 12), M.trim); gW.add(tb, arm, nb); gW.userData.keep = true; [tb, arm, nb].forEach(o => o.userData.keep = true); shell.add(gW); wischer.push({ g: gW, pv, rest: pts[8].clone().sub(pv) }); } }
  if (wischer.length) { const wz2 = P.R[P.R.length - 1][0], A = new THREE.Vector3(...cabin(wz2 - .06, 1)), B = new THREE.Vector3(...cabin(Math.max(P.ws + .05, wz2 - .7), 1)), e1 = wischer[0].rest.clone().normalize(), up2 = B.clone().sub(A).normalize(); let n = new THREE.Vector3().crossVectors(e1, up2).normalize(); const e2 = new THREE.Vector3().crossVectors(n, e1).normalize(); if (e2.dot(up2) < 0) { n.negate(); e2.negate(); } wN = n; const U = M.regen.uniforms; U.wp.value = wischer.map(w => w.pv); if (wischer.length < 2) U.wp.value.push(new THREE.Vector3(9, 9, 9)); U.we1.value.copy(e1); U.we2.value.copy(e2); U.wl.value = wischer[0].rest.length() + .02; }
  if (F && up.auspuff === 2) for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(.062, .058, .22, 24, 1, true), M.exhaust); o.rotation.x = Math.PI / 2; o.position.set(s * .40, .45, -2.25); shell.add(o); }
  if (!rival) { const hz = { limo: [-.02, -.92], keil: [-.52], mitte: [-.25], hyper: [] }[P.k] || (id === 'kiste' ? [-.30] : id === 'rost' ? [] : P.k === 'rund' ? [-.57] : [-.18]); for (const z of hz) for (const s of [-1, 1]) { let u = .50; const y = S(z) - .055, x = sideX(z, y), mt = (P.y || 0) >= 80 || P.k === 'keil' ? M.chrome : M.paint, pts = [[0, -.085], [.022, -.075], [.031, -.04], [.031, .02], [.022, .055], [0, .065]].map(([d, e]) => new THREE.Vector3(s * (x + d), y, z + e)); const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .0068, 10), mt), k = new THREE.Mesh(new THREE.CylinderGeometry(.0095, .0095, .012, 18), M.chrome); k.rotation.z = Math.PI / 2; k.position.set(s * (x + .004), y - .022, z - .10); shell.add(o, k); } }
  // Alles Feste pro Material zusammenfassen: viel weniger Zeichenaufrufe
  { const by = new Map(); for (const o of [...shell.children]) { if (!o.isMesh || o === lip || o.userData.keep) continue; if (o.matrixAutoUpdate) o.updateMatrix(); const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix); for (const k in g.attributes) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g); shell.remove(o); }
    for (const [m, l] of by) { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = m !== M.glass && m !== M.clear && m !== M.inner && !rival; if (m === M.glass || m === M.clear) o.renderOrder = 1; o.receiveShadow = !rival; shell.add(o); } }
  // Raeder
  const tf = P.tf + wide * .92, tr = P.tr + wide * 1.02, wheels = [];
  const build = style => {
    wheels.forEach(w => root.remove(w.pivot)); wheels.length = 0;
    for (const [s, z, f] of [[1, ZF, 1], [-1, ZF, 1], [1, ZR, 0], [-1, ZR, 0]]) {
      const pivot = new THREE.Group(), flip = new THREE.Group(), w = wheel(style, M); pivot.position.set(s * (f ? tf : tr), WR, z); if (s < 0) flip.rotation.y = Math.PI;
      const cal = new THREE.Mesh(new THREE.TorusGeometry(.168, .034, 8, 14, 1.15), M.caliper); cal.rotation.set(0, Math.PI / 2, 0); cal.scale.z = 1.3; cal.position.x = s * .045; if (f) cal.rotation.x = 0; else cal.rotation.x = 0;
      flip.add(w); pivot.add(flip, cal); root.add(pivot); wheels.push({ pivot, w, s, f });
    }
  };
  // Kontaktschatten
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const x = cv.getContext('2d'); x.filter = 'blur(13px)'; x.fillStyle = '#000'; x.fillRect(26, 28, 76, 200); x.fillRect(26, 28, 76, 200); x.filter = 'blur(5px)'; for (const [wx, wz] of [[tf, ZF], [tr, ZR]]) for (const sg of [-1, 1]) { x.beginPath(); x.ellipse(64 + sg * wx * 44.1, (.5 + wz / 5.6) * 256, 7, 15, 0, 0, 7); x.fill(); x.fill(); }
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 5.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); sh.rotation.x = -Math.PI / 2; sh.position.y = .022; sh.renderOrder = 3; root.add(sh);
  // Lichtkegel der Scheinwerfer und rotes Ruecklicht auf dem Boden (nachts)
  const lk = document.createElement('canvas'); lk.width = 128; lk.height = 256; { const y = lk.getContext('2d'); y.filter = 'blur(10px)'; const gr = y.createLinearGradient(0, 256, 0, 0); gr.addColorStop(0, 'rgba(255,240,215,1)'); gr.addColorStop(.35, 'rgba(255,236,205,.55)'); gr.addColorStop(1, 'rgba(255,230,200,0)'); y.fillStyle = gr; y.beginPath(); y.moveTo(50, 250); y.lineTo(78, 250); y.lineTo(124, 10); y.lineTo(4, 10); y.closePath(); y.fill(); }
  const kegel = new THREE.Mesh(new THREE.PlaneGeometry(7, 20), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lk), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 })); kegel.rotation.x = -Math.PI / 2; kegel.position.set(0, .03, FRONT + 10.3); kegel.renderOrder = 4; kegel.visible = false; root.add(kegel);
  const rk = document.createElement('canvas'); rk.width = 64; rk.height = 64; { const y = rk.getContext('2d'), gr = y.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,40,20,.9)'); gr.addColorStop(1, 'rgba(255,0,0,0)'); y.fillStyle = gr; y.fillRect(0, 0, 64, 64); }
  const rot = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(rk), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 })); rot.rotation.x = -Math.PI / 2; rot.position.set(0, .03, REAR - .7); rot.renderOrder = 4; rot.visible = false; root.add(rot);
  // Unterboden-Licht
  const gc = document.createElement('canvas'); gc.width = 128; gc.height = 256; const gx = gc.getContext('2d'); gx.filter = 'blur(11px)'; gx.strokeStyle = '#fff'; gx.lineWidth = 16; gx.strokeRect(43, 52, 42, 152);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 6.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 })); glow.rotation.x = -Math.PI / 2; glow.position.y = .026; glow.renderOrder = 4; root.add(glow);

  const tuer = (() => { const [z0, z1] = { rost: [-.50, .585], kiste: [-.42, .70], keil84: [-.66, .71], mitte98: [-.41, .87], strom20: [-.13, .85], vision26: [-.38, .58], falke: [-.38, .73] }[id] || [-.70, .67], yu = [], yo = [], cb = []; for (let i = 0; i <= 12; i++) { const z = mix(z0, z1, i / 12), e = Math.sin(i / 12 * Math.PI); yu.push(body(z, .11 + .16 * Math.pow(1 - e, 3))[1]); yo.push(H(z)); cb.push(CB(z)); } return { z0, z1, yu, yo, cb, front: FRONT, rear: REAR }; })();
  const car = {
    root, shell, wheels, fahrer, kabine, schein, tuer, id, up, tf, tr, mats: M, glow, shadow: sh, style: -1,
    apply(c) {
      const p = M.paint, col = new THREE.Color(c.paint); p.color.copy(col); p.iridescence = 0; p.clearcoat = 1; p.sheen = 0;
      const F = { glanz: [0, .30], metallic: [.62, .33], perl: [.40, .30], matt: [.15, .62], chrom: [1, .06] }[c.finish] || [.5, .3];
      p.envMapIntensity = 1.18; p.clearcoatRoughness = .018; p.metalness = F[0]; p.roughness = F[1]; if (c.finish === 'matt') p.clearcoat = 0;
      if (c.finish === 'perl') { p.iridescence = 1; p.iridescenceIOR = 1.9; p.iridescenceThicknessRange = [180, 420]; }
      if (p.userData.fl) p.userData.fl.value = { metallic: 1, perl: .8, glanz: .12 }[c.finish] || 0;
      p.needsUpdate = true; M.roof.color.set(c.roof === 'paint' ? c.paint : c.roof); M.rim.color.set(c.rim); M.caliper.color.set(c.caliper);
      stripes.visible = !!c.stripe; if (c.stripe) M.stripe.color.set(c.stripe);
      glow.visible = !!c.glow; if (c.glow) glow.material.color.set(c.glow);
      const fl = up.fluegel ?? (id === 'falke' ? (c.wing ? 2 : 1) : c.wing ? 2 : 0); wing.visible = fl === 2; lip.visible = fl === 1; M.door.visible = true;
      if (this.style !== c.rimStyle) { this.style = c.rimStyle; build(c.rimStyle); }
    },
    // Spiegelung: Umgebung der Strecke oder (null) die der Halle
    regen(on) { M.regen.visible = on; },
    nachtlicht(k, br = 0) { kegel.visible = rot.visible = k > 0; kegel.material.opacity = k * .42; rot.material.opacity = k * (.25 + br * .5); },
    wischen(p) { if (!wN) return; const th = p > 0 ? 1.6 * (1 - Math.cos(p % 1 * Math.PI * 2)) / 2 : 0; for (const w of wischer) w.g.quaternion.setFromAxisAngle(wN, th); },
    reflect(t) { for (const m of [M.paint, M.roof, M.stripe, M.glass, M.chrome, M.clear, M.rim, M.exhaust, M.bowl, M.lens]) { m.envMap = t; m.needsUpdate = true; } },
    // Federung: Wanken, Nicken und Heben als gedaempfte Federn
    sus: { r: 0, rv: 0, p: 0, pv: 0, y: 0, yv: 0, w: [0, 0, 0, 0], ay: 0, ax: 0 }, soft: 1,
    kick(r, p, y) { this.sus.rv += r; this.sus.pv += p; this.sus.yv += y; },
    suspend(ph, dt, road) {
      const s = this.sus, k = this.soft; let left = Math.min(dt, .05);
      while (left > 0) {
        const h = Math.min(left, 1 / 120); left -= h; s.ay += (clamp(ph.ay, -19, 19) - s.ay) * Math.min(1, h * 16); s.ax += (clamp(ph.ax, -13, 10) - s.ax) * Math.min(1, h * 16);
        const w = road, tr = s.ay * .0052 * k + (w[0] + w[2] - w[1] - w[3]) / 3.2, tp = -s.ax * .0052 * k + (w[2] + w[3] - w[0] - w[1]) / 5.4, ty = (w[0] + w[1] + w[2] + w[3]) / 4 - .012 * Math.min(1, Math.abs(s.ay) / 15);
        const f = 1 / Math.sqrt(k); s.rv += ((tr - s.r) * 128 * f * f - s.rv * 4.6 * f) * h; s.pv += ((tp - s.p) * 150 * f * f - s.pv * 5.4 * f) * h; s.yv += ((ty - s.y) * 230 * f * f - s.yv * 7.5 * f) * h;
        s.r = clamp(s.r + s.rv * h, -.15, .15); s.p = clamp(s.p + s.pv * h, -.085, .085); s.y = clamp(s.y + s.yv * h, -.07 + lower * .5, .09);
        for (let i = 0; i < 4; i++) s.w[i] += (w[i] - s.w[i]) * Math.min(1, h * 45);
      }
    },
    settle() { Object.assign(this.sus, { r: 0, rv: 0, p: 0, pv: 0, y: 0, yv: 0, w: [0, 0, 0, 0], ay: 0, ax: 0 }); },
    pose(ph, shake, braking) {
      const s = this.sus; root.position.set(ph.x, 0, ph.z); root.rotation.y = ph.h;
      shell.rotation.z = s.r + shake * .0035; shell.rotation.x = s.p + shake * .0012; shell.position.set(-s.r * .32, s.y - lower + shake * .0014, 0); wing.rotation.x = clamp(s.pv * .02, -.03, .03);
      wheels.forEach((w, i) => { w.pivot.position.y = WR + s.w[i]; w.pivot.rotation.z = clamp(-s.r * .35, -.05, .05); });
      for (const w of wheels) { w.pivot.rotation.y = w.f ? ph.steer : 0; w.w.rotation.x = (w.f ? ph.wheelF : ph.wheelR) * w.s; }
      M.tail.emissiveIntensity = braking ? 9 : 2.6; if (this.schein) this.schein.bremse(braking);
    }
  };
  car.apply(cfg); return car;
}
