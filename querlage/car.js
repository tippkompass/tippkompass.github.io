// Der Sportwagen: eigene Form, komplett aus Kurven berechnet.
import * as THREE from 'three';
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

export const ZF = 1.38, ZR = -1.32, WR = 0.345, FRONT = 2.32, REAR = -2.24, ARCH = 0.405;
const W = curve([[-2.24, .93], [-1.9, .985], [-1.32, 1.01], [-.7, .955], [0, .90], [.7, .905], [1.38, .965], [1.85, .93], [2.32, .80]]);
const S = curve([[-2.24, .90], [-1.9, .945], [-1.32, .955], [-.7, .86], [0, .765], [.7, .755], [1.38, .80], [1.85, .69], [2.32, .50]]);
const H = curve([[-2.24, .89], [-1.9, .92], [-1.3, .90], [-.5, .82], [.5, .80], [.95, .765], [1.4, .69], [1.85, .585], [2.32, .46]]);
const B = curve([[-2.24, .33], [-1.95, .24], [-1.6, .16], [0, .15], [1.6, .15], [2.32, .19]]);

function body(z, u) {
  const w = W(z), s = S(z), h = H(z), b = B(z), d = s - b;
  // Einzug vor dem Hinterrad: dort sitzt der Lufteinlass
  const scoop = .085 * Math.exp(-(((z + .62) / .34) ** 2));
  let [x, y] = spline([[w * .90, b], [w * .985 - scoop * .8, b + d * .30], [w * .955 - scoop, b + d * .58], [w * .975 - scoop * .3, b + d * .82], [w * .875, s], [w * .66, mix(s, h, .72) - .012], [w * .34, h + .004], [0, h + .012]], u);
  if (u >= 1) x = 0;
  const f = clamp((z - (FRONT - .30)) / .30), r = clamp(((REAR + .13) - z) / .13);
  if (f > 0) { const k = 1 - Math.sqrt(1 - f * f); x *= 1 - k * .13; y = mix(y, .34, k * .34); }
  if (r > 0) { const k = 1 - Math.sqrt(1 - r * r); x *= 1 - k * .05; y = mix(y, .62, k * .16); }
  return [x, y, z];
}
const ROOF = curve([[-1.95, .90], [-1.4, 1.035], [-.8, 1.145], [-.2, 1.195], [.15, 1.175], [.5, 1.02], [1.0, .755]]);
const CB = curve([[-1.95, .50], [-1.4, .66], [-.7, .775], [0, .80], [.5, .77], [1.0, .60]]);
function cabin(z, u) {
  const t = ROOF(z), bw = CB(z), y0 = Math.min(H(z) - .05, t - .01), h = t - y0, tw = bw - .24 * clamp(h / .38);
  const [x, y] = spline([[bw, y0], [mix(bw, tw, .38), y0 + h * .52], [tw, t - h * .10], [tw * .56, t - h * .012], [0, t]], u);
  const cx = 1 - (x / .82) ** 2;
  return [u >= 1 ? 0 : x, y, z + .13 * cx * sm(.0, .8, z) - .05 * cx * sm(-.8, -1.7, z)];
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
  patch(fn, mat, zf, uf, nz, nu, off = .004) {
    const V = (i, j) => { const u = uf(i / nz, j / nu), z = zf(i / nz, j / nu), p = fn(z, u), n = normal(fn, z, u); return [p.map((v, k) => v + n[k] * off), n]; };
    for (let i = 0; i < nz; i++) for (let j = 0; j < nu; j++) {
      const q = [V(i, j), V(i + 1, j), V(i + 1, j + 1), V(i, j + 1)]; this.quad(mat, q.map(a => a[0]), q.map(a => a[1]));
    }
  }
  line(fn, mat, pts, w = .006) {
    for (let k = 0; k < pts.length - 1; k++) {
      const [z0, u0] = pts[k], [z1, u1] = pts[k + 1], n = Math.max(2, Math.ceil((Math.abs(z1 - z0) + Math.abs(u1 - u0) * 2) / .05));
      for (let i = 0; i < n; i++) {
        const pt = t => { const z = mix(z0, z1, t), u = mix(u0, u1, t); return [fn(z, u), normal(fn, z, u)]; };
        const [a, na] = pt(i / n), [b, nb] = pt((i + 1) / n), d = b.map((v, j) => v - a[j]), l = Math.hypot(...d) || 1;
        const sd = n => [(d[1] * n[2] - d[2] * n[1]) / l * w, (d[2] * n[0] - d[0] * n[2]) / l * w, (d[0] * n[1] - d[1] * n[0]) / l * w];
        const s1 = sd(na), s2 = sd(nb), o = .003, P = (p, n, s, q) => p.map((v, j) => v + n[j] * o + s[j] * q);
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

function buildShell(mats) {
  const b = new Builder(), zs = [];
  const add = (a, c, n) => { for (let i = 0; i < n; i++) zs.push(mix(a, c, i / n)); };
  const arch = zw => { for (let i = 0; i <= 28; i++) zs.push(zw - Math.cos(i / 28 * Math.PI) * ARCH * .99999); };
  for (let i = 0; i < 10; i++) zs.push(REAR + .13 * (1 - Math.cos(i / 10 * Math.PI / 2)));
  add(REAR + .13, ZR - ARCH - .002, 8); arch(ZR); add(ZR + ARCH + .002, ZF - ARCH - .002, 34); arch(ZF); add(ZF + ARCH + .002, FRONT - .30, 5);
  for (let i = 0; i <= 14; i++) zs.push(FRONT - .30 + .30 * Math.sin(i / 14 * Math.PI / 2));
  zs.sort((a, c) => a - c);
  const NU = 46, cols = zs.map(z => {
    const um = archU(z), c = [];
    for (let j = 0; j <= NU; j++) { const u = Math.max(j / NU, um); c.push([body(z, u), normal(body, z, u)]); }
    const e = c[0][0]; c.lip = [[e[0] - .05, e[1] + .005, z], [e[0] - .30, e[1] + .02, z]]; return c;
  });
  for (let i = 0; i < cols.length - 1; i++) {
    const a = cols[i], c = cols[i + 1]; if (zs[i + 1] - zs[i] < 1e-5) continue;
    for (let j = 0; j < NU; j++) b.quad(j < 4 && !archU(zs[i]) ? 'trim' : 'paint', [a[j][0], c[j][0], c[j + 1][0], a[j + 1][0]], [a[j][1], c[j][1], c[j + 1][1], a[j + 1][1]]);
    const dn = [0, -1, 0];
    b.quad('well', [a[0][0], c[0][0], c.lip[0], a.lip[0]], [dn, dn, dn, dn]);
    b.quad('dark', [a.lip[0], c.lip[0], c.lip[1], a.lip[1]], [dn, dn, dn, dn]);
  }
  // Stirnflaechen vorn und hinten
  for (const [c, nz] of [[cols[0], -1], [cols[cols.length - 1], 1]]) for (let j = 0; j < NU; j++) {
    const p = c[j][0], q = c[j + 1][0], n = [0, 0, nz], z = p[2];
    b.quad(nz < 0 ? 'trim' : 'dark', [p, q, [0, q[1], z], [0, p[1], z]], [n, n, n, n]);
  }
  // Kabine
  const cz = []; for (let i = 0; i <= 72; i++) cz.push(mix(-1.95, 1.0, i / 72)); const CU = 32;
  const cc = cz.map(z => Array.from({ length: CU + 1 }, (_, j) => [cabin(z, j / CU), normal(cabin, z, j / CU)]));
  for (let i = 0; i < 72; i++) for (let j = 0; j < CU; j++) {
    const z = (cz[i] + cz[i + 1]) / 2, u = (j + .5) / CU; let m = 'paint';
    if (u < .45 && u > .05 && z > -.62 && z < .80) m = 'glass';
    if (u > .53 && z > .20) m = 'glass';
    if (u > .50 && z < -.70 && z > -1.62) m = 'glass';
    if (u > .53 && z <= .20 && z >= -.70) m = 'roof';
    const q = [cc[i][j], cc[i + 1][j], cc[i + 1][j + 1], cc[i][j + 1]]; b.quad(m, q.map(a => a[0]), q.map(a => a[1]));
  }
  const P = (m, z0, z1, u0, u1, nz = 10, nu = 4, off) => b.patch(body, m, t => mix(z0, z1, t), (t, s) => mix(u0, u1, s), nz, nu, off);
  // Scheinwerfer: schmaler Keil mit LED-Linie
  b.patch(body, 'lens', (t, s) => mix(1.70, 2.17, t) - s * .05, (t, s) => mix(mix(.50, .515, t), mix(.60, .66, t), s), 14, 8, .004);
  b.patch(body, 'led', (t, s) => mix(1.72, 2.15, t), (t, s) => mix(.507, .522, t) + s * .013, 14, 1, .008);
  b.patch(body, 'led', (t, s) => 2.085 + s * .05, (t, s) => mix(.53, .635, t), 6, 1, .008);
  // Lufteinlaesse
  b.patch(body, 'dark', (t, s) => mix(-.90, -.42, t) + s * .10, (t, s) => mix(mix(.12, .20, t), mix(.40, .33, t), s), 12, 8, .003);
  b.patch(body, 'trim', (t, s) => mix(-.44, -.40, t) + s * .10, (t, s) => mix(mix(.195, .19, t), mix(.335, .345, t), s), 3, 8, .012);
  P('dark', 1.98, 2.20, .10, .30, 8, 5, .003);
  // Haube: zwei Luftschlitze und Fugen
  b.patch(body, 'dark', (t, s) => mix(1.16, 1.42, t) - s * .07, (t, s) => mix(.80, .90, s), 6, 6, .003);
  for (let i = 0; i < 4; i++) b.patch(body, 'trim', (t, s) => 1.185 + i * .06 + t * .022 - s * .07, (t, s) => mix(.80, .90, s), 1, 5, .010);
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
const box = (w, h, d, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; return o; };

function wheel(style, mats) {
  const g = new THREE.Group(), w = .30, r = WR, V = (a, c) => new THREE.Vector2(a, c);
  const lathe = (p, m) => { const o = new THREE.Mesh(new THREE.LatheGeometry(p, 48), m); o.rotation.z = -Math.PI / 2; o.castShadow = true; g.add(o); return o; };
  lathe([V(.245, -w / 2), V(.30, -w / 2 - .006), V(r - .012, -w / 2 + .012), V(r, -w / 2 + .035), V(r, -.05), V(r - .006, -.045), V(r - .006, -.03), V(r, -.025), V(r, .025), V(r - .006, .03), V(r - .006, .045), V(r, .05), V(r, w / 2 - .035), V(r - .012, w / 2 - .012), V(.30, w / 2 + .006), V(.245, w / 2)], mats.tyre);
  const br = lathe([V(.255, w / 2 + .002), V(.243, w / 2 + .006), V(.232, w / 2 - .02), V(.222, .02), V(.222, -w / 2)], mats.rim); br.material.side = THREE.DoubleSide;
  const spoke = (x0, w0, x1, w1, d0, d1, th = .022) => {
    const s = new THREE.Shape(); s.moveTo(x0, -w0); s.lineTo(x1, -w1); s.lineTo(x1, w1); s.lineTo(x0, w0);
    const e = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: .004, bevelThickness: .005, bevelSegments: 1 });
    const p = e.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + mix(d0, d1, (p.getX(i) - x0) / (x1 - x0))); e.computeVertexNormals(); return e;
  };
  const put = (geo, a, off = 0) => { const o = new THREE.Mesh(geo, mats.rim), h = new THREE.Group(); o.position.y = off; h.add(o); h.rotation.z = a; const q = new THREE.Group(); q.rotation.y = Math.PI / 2; q.add(h); g.add(q); o.castShadow = true; };
  if (style === 0) { const a = spoke(.03, .020, .238, .013, .085, .122); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) put(a, i / 5 * Math.PI * 2 + s * .17, s * .006); }
  if (style === 1) { const a = spoke(.03, .012, .238, .010, .070, .120, .018); for (let i = 0; i < 12; i++) put(a, i / 12 * Math.PI * 2); }
  if (style === 2) { const a = spoke(.03, .030, .238, .058, .060, .110, .026); for (let i = 0; i < 6; i++) put(a, i / 6 * Math.PI * 2); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.042, .055, .05, 24), mats.trim); hub.rotation.z = Math.PI / 2; hub.position.x = .105; g.add(hub);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.195, .195, .022, 40), mats.disc); disc.rotation.z = Math.PI / 2; disc.position.x = .02; g.add(disc);
  return g;
}

export const RIMS = ['Fünf Doppelspeichen', 'Zwölf Speichen', 'Turbine'];
export const FINISH = { glanz: 'Glanz', metallic: 'Metallic', perl: 'Perleffekt', matt: 'Matt', chrom: 'Chrom' };
export const DEFAULT = { paint: '#d8210f', finish: 'metallic', roof: '#0b0b0c', rim: '#8d9094', rimStyle: 0, caliper: '#f2b705', stripe: '', smoke: '#ffffff', glow: '', wing: true };

export function createCar(cfg) {
  const std = o => new THREE.MeshStandardMaterial(o), phy = o => new THREE.MeshPhysicalMaterial(o);
  const M = {
    paint: phy({ clearcoat: 1, clearcoatRoughness: .03 }), roof: phy({ clearcoat: 1, clearcoatRoughness: .04, roughness: .4 }), stripe: phy({ clearcoat: 1, clearcoatRoughness: .04, roughness: .4 }),
    glass: phy({ color: 0x05070a, roughness: .03, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.3 }),
    trim: std({ color: 0x0c0d0e, roughness: .42, metalness: .25 }), dark: std({ color: 0x030304, roughness: .85 }), seam: std({ color: 0x020202, roughness: 1 }),
    well: std({ color: 0x030304, roughness: 1, side: THREE.DoubleSide, envMapIntensity: .2 }),
    lens: phy({ color: 0x15181c, roughness: .08, metalness: .4, clearcoat: 1 }), led: std({ color: 0xffffff, emissive: 0xeaf3ff, emissiveIntensity: 3 }), tail: std({ color: 0x400000, emissive: 0xff1408, emissiveIntensity: 1.6 }),
    tyre: std({ color: 0x101011, roughness: .92 }), rim: std({ metalness: .9, roughness: .28 }), disc: std({ color: 0x8b8d90, metalness: .9, roughness: .38 }), caliper: std({ roughness: .4 }), exhaust: std({ color: 0xb9bbbf, metalness: 1, roughness: .2, side: THREE.DoubleSide }),
  };
  const root = new THREE.Group(), shell = new THREE.Group(); root.add(shell);
  const b = buildShell(M);
  shell.add(...b.meshes(M));
  const sb = new Builder();
  const st = (fn, z0, z1, u0, u1, n) => sb.patch(fn, 'stripe', t => mix(z0, z1, t), (t, s) => mix(u0, u1, s), n, 3, .0055);
  st(body, .86, 2.27, .925, .985, 26); st(body, -2.2, -1.72, .925, .985, 10); st(cabin, -.70, .20, .80, .95, 16);
  const stripes = new THREE.Group(); stripes.add(...sb.meshes(M)); shell.add(stripes);

  // Anbauteile
  shell.add(box(1.5, .10, 3.9, M.dark, 0, .20, 0), box(1.30, .5, 1.0, M.dark, 0, .5, .2));
  const slab = (pts, y, th, m) => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1])); [...pts].reverse().forEach(p => s.lineTo(-p[0], -p[1])); const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1 }), m); o.rotation.x = -Math.PI / 2; o.position.y = y; o.castShadow = true; return o; };
  shell.add(slab([[.0, 2.42], [.45, 2.40], [.76, 2.27], [.90, 1.95], [.93, 1.80], [.6, 1.7]], .115, .018, M.trim));
  shell.add(slab([[.0, -2.33], [.62, -2.31], [.86, -2.16], [.9, -1.85], [.5, -1.7]], .20, .018, M.trim));
  for (const x of [-.45, -.27, -.09, .09, .27, .45]) shell.add(box(.014, .13, .42, M.trim, x, .27, -2.10));
  // Radhaeuser, damit man nicht durchs Auto sieht
  for (const s of [-1, 1]) for (const z of [ZF, ZR]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(ARCH + .012, ARCH + .012, .27, 32, 1, true, -Math.PI / 2, Math.PI), M.well); h.rotation.z = Math.PI / 2; h.position.set(s * .815, WR, z); if (z > 0) h.scale.x = .93;
    const w = new THREE.Mesh(new THREE.CircleGeometry(ARCH + .012, 32), M.well); w.rotation.y = Math.PI / 2; w.position.set(s * .68, WR, z); if (z > 0) w.scale.y = .93; shell.add(h, w);
  }
  // Kuehlergrill
  for (let i = 0; i < 4; i++) shell.add(box(1.24, .012, .02, M.trim, 0, .24 + i * .05, 2.325));
  for (const s of [-1, 1]) {
    shell.add(box(.10, .035, 1.86, M.trim, s * .87, .135, .03), box(.012, .15, .22, M.trim, s * .90, .24, 1.93, 0, s * .12));
    // Spiegel
    const mir = new THREE.Mesh(new THREE.SphereGeometry(.1, 24, 14), M.roof); mir.scale.set(1.05, .55, .62); mir.position.set(s * .985, .92, .60); mir.castShadow = true;
    shell.add(mir, box(.17, .02, .05, M.trim, s * .87, .865, .60, 0, 0, s * .35), box(.15, .075, .006, M.disc, s * .985, .92, .537));
    // Endrohre
    for (const x of [.11, .24]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(.052, .05, .2, 24, 1, true), M.exhaust); e.rotation.x = Math.PI / 2; e.position.set(s * x, .45, -2.24); const i = new THREE.Mesh(new THREE.CircleGeometry(.05, 24), M.dark); i.position.set(s * x, .45, -2.30); i.rotation.y = Math.PI; shell.add(e, i); }
  }
  shell.add(box(.42, .11, .006, std({ color: 0xe9e9e4, roughness: .5 }), 0, .69, -2.262));
  const wing = new THREE.Group(), af = new THREE.Shape(); af.moveTo(-.15, .025); af.quadraticCurveTo(0, .005, .15, .0); af.quadraticCurveTo(.02, -.035, -.15, .012);
  const wg = new THREE.Mesh(new THREE.ExtrudeGeometry(af, { depth: 1.62, bevelEnabled: false }), M.trim); wg.rotation.y = -Math.PI / 2; wg.position.set(.81, 1.17, -2.05); wg.castShadow = true; wing.add(wg);
  for (const s of [-1, 1]) wing.add(box(.016, .28, .13, M.trim, s * .46, 1.03, -2.03, .15), box(.012, .10, .30, M.trim, s * .815, 1.165, -2.05));
  shell.add(wing);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(1.55, .02, .13), M.trim); lip.position.set(0, .925, -2.19); lip.rotation.x = .28; lip.castShadow = true; shell.add(lip);
  // Raeder
  const wheels = [];
  const build = style => {
    wheels.forEach(w => root.remove(w.pivot)); wheels.length = 0;
    for (const [s, z, f] of [[1, ZF, 1], [-1, ZF, 1], [1, ZR, 0], [-1, ZR, 0]]) {
      const pivot = new THREE.Group(), flip = new THREE.Group(), w = wheel(style, M); pivot.position.set(s * (f ? .80 : .835), WR, z); if (s < 0) flip.rotation.y = Math.PI;
      const cal = new THREE.Mesh(new THREE.TorusGeometry(.168, .034, 8, 14, 1.15), M.caliper); cal.rotation.set(0, Math.PI / 2, 0); cal.scale.z = 1.3; cal.position.x = s * .045; if (f) cal.rotation.x = 0; else cal.rotation.x = 0;
      flip.add(w); pivot.add(flip, cal); root.add(pivot); wheels.push({ pivot, w, s, f });
    }
  };
  // Kontaktschatten
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const x = cv.getContext('2d'); x.filter = 'blur(13px)'; x.fillStyle = '#000'; x.fillRect(26, 28, 76, 200); x.fillRect(26, 28, 76, 200);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 5.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); sh.rotation.x = -Math.PI / 2; sh.position.y = .022; sh.renderOrder = 3; root.add(sh);
  // Unterboden-Licht
  const gc = document.createElement('canvas'); gc.width = 128; gc.height = 256; const gx = gc.getContext('2d'); gx.filter = 'blur(16px)'; gx.strokeStyle = '#fff'; gx.lineWidth = 16; gx.strokeRect(34, 36, 60, 184);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 6.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 })); glow.rotation.x = -Math.PI / 2; glow.position.y = .026; glow.renderOrder = 4; root.add(glow);

  const car = {
    root, shell, wheels, mats: M, glow, shadow: sh, style: -1,
    apply(c) {
      const p = M.paint, col = new THREE.Color(c.paint); p.color.copy(col); p.iridescence = 0; p.clearcoat = 1; p.sheen = 0;
      const F = { glanz: [0, .38], metallic: [.55, .34], perl: [.35, .32], matt: [.15, .62], chrom: [1, .06] }[c.finish] || [.5, .3];
      p.metalness = F[0]; p.roughness = F[1]; if (c.finish === 'matt') p.clearcoat = 0;
      if (c.finish === 'perl') { p.iridescence = 1; p.iridescenceIOR = 1.9; p.iridescenceThicknessRange = [180, 420]; }
      p.needsUpdate = true; M.roof.color.set(c.roof === 'paint' ? c.paint : c.roof); M.rim.color.set(c.rim); M.caliper.color.set(c.caliper);
      stripes.visible = !!c.stripe; if (c.stripe) M.stripe.color.set(c.stripe);
      glow.visible = !!c.glow; if (c.glow) glow.material.color.set(c.glow);
      wing.visible = !!c.wing; lip.visible = !c.wing;
      if (this.style !== c.rimStyle) { this.style = c.rimStyle; build(c.rimStyle); }
    },
    // Federung: Wanken, Nicken und Heben als gedaempfte Federn
    sus: { r: 0, rv: 0, p: 0, pv: 0, y: 0, yv: 0, w: [0, 0, 0, 0], ay: 0, ax: 0 }, soft: 1,
    kick(r, p, y) { this.sus.rv += r; this.sus.pv += p; this.sus.yv += y; },
    suspend(ph, dt, road) {
      const s = this.sus, k = this.soft; let left = Math.min(dt, .05);
      while (left > 0) {
        const h = Math.min(left, 1 / 120); left -= h; s.ay += (clamp(ph.ay, -19, 19) - s.ay) * Math.min(1, h * 16); s.ax += (clamp(ph.ax, -13, 10) - s.ax) * Math.min(1, h * 16);
        const w = road, tr = s.ay * .0052 * k + (w[0] + w[2] - w[1] - w[3]) / 3.2, tp = -s.ax * .0052 * k + (w[2] + w[3] - w[0] - w[1]) / 5.4, ty = (w[0] + w[1] + w[2] + w[3]) / 4 - .012 * Math.min(1, Math.abs(s.ay) / 15);
        const f = 1 / Math.sqrt(k); s.rv += ((tr - s.r) * 128 * f * f - s.rv * 4.6 * f) * h; s.pv += ((tp - s.p) * 150 * f * f - s.pv * 5.4 * f) * h; s.yv += ((ty - s.y) * 230 * f * f - s.yv * 7.5 * f) * h;
        s.r = clamp(s.r + s.rv * h, -.15, .15); s.p = clamp(s.p + s.pv * h, -.085, .085); s.y = clamp(s.y + s.yv * h, -.07, .09);
        for (let i = 0; i < 4; i++) s.w[i] += (w[i] - s.w[i]) * Math.min(1, h * 45);
      }
    },
    settle() { Object.assign(this.sus, { r: 0, rv: 0, p: 0, pv: 0, y: 0, yv: 0, w: [0, 0, 0, 0], ay: 0, ax: 0 }); },
    pose(ph, shake, braking) {
      const s = this.sus; root.position.set(ph.x, 0, ph.z); root.rotation.y = ph.h;
      shell.rotation.z = s.r + shake * .0035; shell.rotation.x = s.p + shake * .0012; shell.position.set(-s.r * .32, s.y + shake * .0014, 0); wing.rotation.x = clamp(s.pv * .02, -.03, .03);
      wheels.forEach((w, i) => { w.pivot.position.y = WR + s.w[i]; w.pivot.rotation.z = clamp(-s.r * .35, -.05, .05); });
      for (const w of wheels) { w.pivot.rotation.y = w.f ? ph.steer : 0; w.w.rotation.x = (w.f ? ph.wheelF : ph.wheelR) * w.s; }
      M.tail.emissiveIntensity = braking ? 6 : 1.6;
    }
  };
  car.apply(cfg); return car;
}
