// Huegel fuer alle Strecken: eine glatte Hoehenfunktion, die nachtraeglich auf die ganze gebaute Welt wirkt.
import * as THREE from 'three';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export function hoehenfeld(tr, L) {
  if (!L.berg) return null; const A = L.berg, w = 6.28318 / (L.welle || 300), n = tr.N, P = tr.P; let s0 = 0; for (const c of L.var || L.id) s0 = (s0 * 31 + c.charCodeAt(0)) % 997; const f = s0 / 997 * 6.283, c1 = Math.cos(f), s1 = Math.sin(f);
  const welle = (x, z) => { const u = x * c1 + z * s1, v = z * c1 - x * s1; return Math.sin(u * w + f) * .62 + Math.sin(v * w * 1.13 + f * 2.3) * .55 + Math.sin((u * .8 + v * .6) * w * 1.72 + f * 4.1) * .20; };
  const p0 = P[0], flach = L.theme === 'stadium' ? 92 : 46, tief = L.theme === 'stadium' ? 78 : 44, start = welle(p0.x, p0.z);
  // Kuppen: Kamm quer zur Strasse, nur wo es lange genug gerade ist
  const K = [], want = L.kuppe ? L.kuppe[0] : 0, h = L.kuppe ? L.kuppe[1] : 0; { const kr = P.map((_, i) => { let m = 0; for (let j = -9; j <= 16; j++) m = Math.max(m, Math.abs(P[((i + j) % n + n) % n].k)); return m; }), ord = kr.map((v, i) => [v, i]).filter(([, i]) => i > n * .09 && i < n * .93).sort((a, b) => a[0] - b[0]); for (const [v, i] of ord) { if (K.length >= want) break; if (v > .02) break; const p = P[i]; if (K.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 110) || Math.hypot(p.x - p0.x, p.z - p0.z) < flach + 40) continue; K.push({ x: p.x, z: p.z, tx: p.tx, tz: p.tz, i, h }); } }
  const E = (x, z) => { const dx = x - p0.x, dz = z - p0.z, a = (dx * p0.tx + dz * p0.tz) / flach, b = (dx * p0.nx + dz * p0.nz) / tief, q = a * a + b * b, eb = 1 / (1 + Math.pow(q, 1.5) * .35), R = Math.hypot(x, z), fern = 1 / (1 + Math.pow(Math.max(0, R - 250) / 130, 2)); let y = A * ((welle(x, z) - start) * (1 - eb)) * fern; for (const k of K) { const u = ((x - k.x) * k.tx + (z - k.z) * k.tz) / 13, v = ((x - k.x) * k.tz - (z - k.z) * k.tx) / 26; if (u * u < 12 && v * v < 9) y += k.h * Math.exp(-u * u - v * v); } return y; };
  E.kuppen = K; return E;
}
const D = .4, V = new THREE.Vector3(), M = new THREE.Matrix4(), I = new THREE.Matrix4(), S = new THREE.Matrix4(), nm = new THREE.Matrix3(), ni = new THREE.Matrix3();
// Grosse Dreiecke teilen, damit sie dem Huegel folgen koennen. Geteilt wird nur nach Kantenlaenge, so entstehen keine Risse.
function teilen(g, mw, max) {
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, at = Object.keys(g.attributes), W = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(mw); W[i * 3] = V.x; W[i * 3 + 1] = V.y; W[i * 3 + 2] = V.z; }
  const m2 = max * max, d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[2] - b[2]) ** 2; let gross = 0; const vi = k => ix ? ix.getX(k) : k; for (let t = 0; t < n; t += 3) { const [a, b, c] = [0, 1, 2].map(k => { const i = vi(t + k); return [W[i * 3], 0, W[i * 3 + 2]]; }); if (Math.max(d2(a, b), d2(b, c), d2(c, a)) > m2) { gross++; } } if (!gross || gross > 9000) return g;
  const src = at.map(k => g.attributes[k]), out = at.map(() => []), gr = g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }], ng = []; let cnt = 0;
  const lese = i => ({ w: [W[i * 3], W[i * 3 + 1], W[i * 3 + 2]], a: src.map(s => { const r = []; for (let c = 0; c < s.itemSize; c++) r.push(s.array[i * s.itemSize + c]); return r; }) }), halb = (a, b) => ({ w: a.w.map((v, i) => (v + b.w[i]) / 2), a: a.a.map((r, i) => r.map((v, j) => (v + b.a[i][j]) / 2)) });
  const tri = (a, b, c, t) => { const x = d2(a.w, b.w), y = d2(b.w, c.w), z = d2(c.w, a.w), m = Math.max(x, y, z); if (m <= m2 || t > 22) { for (const q of [a, b, c]) q.a.forEach((r, i) => out[i].push(...r)); cnt += 3; return; } if (m === x) { const h = halb(a, b); tri(a, h, c, t + 1); tri(h, b, c, t + 1); } else if (m === y) { const h = halb(b, c); tri(a, b, h, t + 1); tri(a, h, c, t + 1); } else { const h = halb(c, a); tri(a, b, h, t + 1); tri(h, b, c, t + 1); } };
  for (const q of gr) { const s = cnt, e = Math.min(n, q.start + (q.count === Infinity ? n : q.count)); for (let t = q.start; t < e; t += 3) tri(lese(vi(t)), lese(vi(t + 1)), lese(vi(t + 2)), 0); ng.push([s, cnt - s, q.materialIndex]); }
  const o = new THREE.BufferGeometry(); at.forEach((k, i) => { const s = src[i], T = s.normalized ? s.array.constructor : Float32Array; o.setAttribute(k, new THREE.BufferAttribute(new T(out[i]), s.itemSize, s.normalized)); }); if (g.groups.length) ng.forEach(q => o.addGroup(...q)); return o;
}
export function verforme(g, E) {
  g.updateMatrixWorld(true); const done = new Map(), Ex = (x, z) => (E(x + D, z) - E(x - D, z)) / (2 * D), Ez = (x, z) => (E(x, z + D) - E(x, z - D)) / (2 * D);
  g.traverse(o => {
    if (o.userData.fest || o.isPoints || o.isSprite || o.isLight) return; if (o.isInstancedMesh) {
      I.copy(o.matrixWorld).invert(); const eins = o.matrixWorld.equals(I); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); if (!eins) M.premultiply(o.matrixWorld); const x = M.elements[12], z = M.elements[14], a = Ex(x, z), b = Ez(x, z); S.set(1, 0, 0, 0, a, 1, b, E(x, z) - a * x - b * z, 0, 0, 1, 0, 0, 0, 0, 1); M.premultiply(S); if (!eins) M.premultiply(I); o.setMatrixAt(i, M); } o.instanceMatrix.needsUpdate = true; if (o.boundingSphere) o.computeBoundingSphere(); return;
    }
    if (!o.isMesh && !o.isLine) return; let G = o.geometry; if (!G?.attributes.position) return; G = o.isMesh ? teilen(G, o.matrixWorld, 13) : G; if (G === o.geometry) { if (done.has(G)) G = G.clone(); done.set(o.geometry, 1); }
    const p = G.attributes.position; if (p.isInterleavedBufferAttribute) return; const nn = G.attributes.normal, P2 = new Float32Array(p.array), N2 = nn && !nn.isInterleavedBufferAttribute ? new Float32Array(nn.array) : null; I.copy(o.matrixWorld).invert(); nm.setFromMatrix4(o.matrixWorld); ni.setFromMatrix4(I); const gn = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const x = V.x, z = V.z; V.y += E(x, z); V.applyMatrix4(I); P2[i * 3] = V.x; P2[i * 3 + 1] = V.y; P2[i * 3 + 2] = V.z; if (N2) { gn.fromBufferAttribute(nn, i).applyMatrix3(nm); const y = gn.y; if (y > .05 || y < -.05) { gn.x -= Ex(x, z) * y; gn.z -= Ez(x, z) * y; gn.applyMatrix3(ni).normalize(); N2[i * 3] = gn.x; N2[i * 3 + 1] = gn.y; N2[i * 3 + 2] = gn.z; } } }
    G.setAttribute('position', new THREE.BufferAttribute(P2, 3)); if (N2) G.setAttribute('normal', new THREE.BufferAttribute(N2, 3)); G.boundingSphere = G.boundingBox = null; o.geometry = G;
  });
}
