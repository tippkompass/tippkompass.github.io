// Strecken-Welten: Himmel, Boden, Strasse, Kulisse.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildTrack } from './physics.js';
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mix(mix(h2(i, j), h2(i + 1, j), f), mix(h2(i, j + 1), h2(i + 1, j + 1), f), g); };
const fbm = (x, y) => vn(x, y) * .5 + vn(x * 2.1, y * 2.1) * .27 + vn(x * 4.3, y * 4.3) * .15 + vn(x * 8.7, y * 8.7) * .08;

// Farben sind linear gemeint und duerfen ueber 1 gehen
export const THEMES = {
  harbor: { top: [.16, .27, .50], hor: [1.0, .62, .36], sun: [1, .60, .30], sunDir: [-.72, .26, .55], sunI: 4.2, amb: .75, fog: [.72, .52, .40], fogD: .0022, cloud: .55, ground: [.23, .225, .22], g2: [.17, .17, .172], hills: 0, exp: .85 },
  alps: { top: [.13, .31, .70], hor: [.62, .77, .95], sun: [1, .95, .84], sunDir: [.5, .62, -.42], sunI: 4.6, amb: .9, fog: [.55, .68, .84], fogD: .0014, cloud: .5, ground: [.14, .22, .055], g2: [.20, .24, .08], hills: 1, exp: .8 },
  city: { top: [.008, .010, .022], hor: [.055, .040, .065], sun: [.45, .55, .85], sunDir: [.4, .7, .3], sunI: .35, amb: .8, fog: [.030, .026, .042], fogD: .0042, cloud: .3, ground: [.075, .075, .08], g2: [.06, .06, .065], hills: 0, night: 1, wet: 1, exp: 1.15 },
  desert: { top: [.20, .22, .42], hor: [1.15, .50, .24], sun: [1, .50, .22], sunDir: [.62, .20, .62], sunI: 4.6, amb: .75, fog: [.80, .42, .27], fogD: .0018, cloud: .45, ground: [.50, .24, .115], g2: [.42, .18, .085], hills: .8, exp: .85 },
  snow: { top: [.30, .42, .62], hor: [.80, .80, .86], sun: [1, .86, .74], sunDir: [-.5, .36, -.5], sunI: 2.8, amb: .9, fog: [.70, .74, .82], fogD: .0040, cloud: .8, ground: [.80, .84, .90], g2: [.70, .76, .86], hills: .8, exp: .72 },
  stadium: { top: [.010, .014, .035], hor: [.06, .07, .12], sun: [.85, .92, 1], sunDir: [.3, .85, .35], sunI: 1.7, amb: .7, fog: [.035, .045, .075], fogD: .0022, cloud: .2, ground: [.07, .13, .04], g2: [.06, .11, .035], hills: 0, night: .7, exp: 1.05 },
  airfield: { top: [.15, .33, .68], hor: [.80, .82, .85], sun: [1, .90, .74], sunDir: [-.55, .42, .5], sunI: 4.4, amb: .85, fog: [.68, .74, .82], fogD: .0013, cloud: .6, ground: [.20, .24, .09], g2: [.26, .26, .12], hills: .5, exp: .8 },
};

export function makeSky(T) {
  const d = new THREE.Vector3(...T.sunDir).normalize();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Vector3(...T.top) }, hor: { value: new THREE.Vector3(...T.hor) }, sun: { value: new THREE.Vector3(...T.sun) }, d: { value: d }, cl: { value: T.cloud }, night: { value: T.night || 0 }, fg: { value: new THREE.Vector3(...T.fog) }, time: { value: 0 } },
    vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: `varying vec3 v;uniform vec3 top,hor,sun,d,fg;uniform float cl,night,time;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float f(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.07+3.1;a*=.5;}return s;}
void main(){vec3 r=normalize(v);float y=max(r.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.75,y),.55));
float s=max(dot(r,d),0.);float day=1.-night;c+=sun*(pow(s,7.)*.32+pow(s,60.)*.5)*day;c+=sun*smoothstep(.99935,.9997,s)*mix(1.5,26.,day);
if(r.y>.01){vec2 p=r.xz/(r.y+.16)*1.25+time*.004;float a=f(p),b=f(p+d.xz*.22);float k=smoothstep(.62-cl*.32,.86-cl*.2,a);
vec3 lit=mix(hor*.55+top*.3,sun*1.25+hor*.25,clamp(.55+(a-b)*3.2,0.,1.));lit=mix(lit,hor*1.2,night);c=mix(c,lit,k*smoothstep(.01,.2,r.y)*.85);
if(night>0.){vec2 q=floor(r.xz/(r.y+.4)*190.);c+=step(.9965,h(q))*h(q+7.)*(1.-k)*night*.9;}}
c=mix(fg,c,smoothstep(-.02,.13,r.y));gl_FragColor=vec4(c,1.);}`
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); o.scale.setScalar(900); o.frustumCulled = false; o.renderOrder = -10; return o;
}

// ---------- Texturen ----------
const cache = {};
const tex = (k, w, h, fn, srgb = true) => cache[k] ||= (() => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; })();
const grain = (x, w, h, base, amp, r) => { const d = x.createImageData(w, h); for (let i = 0; i < w * h; i++) { const n = (r() - .5) * amp + (r() > .985 ? amp * .8 : 0); for (let k = 0; k < 3; k++) d.data[i * 4 + k] = base[k] + n; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); };
const roadTex = kind => tex('road' + kind, 1024, 1024, (x, w, h) => {
  const r = rng(7), ice = kind === 'ice'; grain(x, w, h, ice ? [196, 206, 218] : [66, 66, 68], ice ? 16 : 34, r);
  for (let i = 0; i < 90; i++) { const X = r() * w, Y = r() * h, R = 40 + r() * 130, g = x.createRadialGradient(X, Y, 0, X, Y, R), c = ice ? '120,140,165' : r() > .5 ? '20,20,22' : '105,104,102'; g.addColorStop(0, `rgba(${c},.13)`); g.addColorStop(1, `rgba(${c},0)`); for (const o of [-h, 0, h]) { x.setTransform(1, 0, 0, 1, 0, o); x.fillStyle = g; x.fillRect(X - R, Y - R, R * 2, R * 2); } x.setTransform(1, 0, 0, 1, 0, 0); }
  for (const c of [.24, .33, .67, .76]) { const g = x.createLinearGradient((c - .05) * w, 0, (c + .05) * w, 0), q = ice ? '96,112,136' : '16,16,18'; g.addColorStop(0, `rgba(${q},0)`); g.addColorStop(.5, `rgba(${q},.34)`); g.addColorStop(1, `rgba(${q},0)`); x.fillStyle = g; x.fillRect((c - .05) * w, 0, w * .1, h); }
  if (!ice) {
    x.strokeStyle = 'rgba(18,18,20,.75)'; for (let i = 0; i < 9; i++) { let X = r() * w, Y = 60 + r() * (h - 420); x.lineWidth = 1 + r() * 2.5; x.beginPath(); x.moveTo(X, Y); for (let k = 0; k < 14; k++) x.lineTo(X += (r() - .5) * 38, Y += r() * 24); x.stroke(); }
    x.globalAlpha = .82; x.fillStyle = '#dcdad2'; x.fillRect(w * .035, 0, w * .012, h); x.fillRect(w * .953, 0, w * .012, h); if (kind === 'dash') { x.fillRect(w * .4945, 0, w * .011, h * .28); x.fillRect(w * .4945, h * .5, w * .011, h * .28); } x.globalAlpha = 1;
    x.globalCompositeOperation = 'destination-out'; x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(60,60,62,.5)'; for (let i = 0; i < 1500; i++) x.fillRect((r() > .5 ? .033 : .951) * w + r() * 18, r() * h, 1 + r() * 4, 1 + r() * 3);
  }
});
const noiseTex = () => tex('noise', 512, 512, (x, w, h) => { const r = rng(3); grain(x, w, h, [205, 205, 205], 90, r); for (let i = 0; i < 240; i++) { const X = r() * w, Y = r() * h, R = 10 + r() * 45, g = x.createRadialGradient(X, Y, 0, X, Y, R), v = r() > .5 ? 255 : 90; g.addColorStop(0, `rgba(${v},${v},${v},.13)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); x.fillStyle = g; for (const a of [-w, 0, w]) for (const b of [-h, 0, h]) { x.setTransform(1, 0, 0, 1, a, b); x.fillRect(X - R, Y - R, R * 2, R * 2); } } x.setTransform(1, 0, 0, 1, 0, 0); });
const curbTex = () => tex('curb', 64, 256, (x, w, h) => { x.fillStyle = '#d9d6cf'; x.fillRect(0, 0, w, h); x.fillStyle = '#b3201a'; x.fillRect(0, 0, w, h / 2); const r = rng(5); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(20,20,20,${r() * .22})`; x.fillRect(r() * w, r() * h, 2, 5); } });
const zoneTex = () => tex('zone', 128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#ffd23a'; for (let i = -1; i < 2; i++) { x.beginPath(); x.moveTo(0, i * 128); x.lineTo(w / 2, i * 128 + 64); x.lineTo(w, i * 128); x.lineTo(w, i * 128 + 46); x.lineTo(w / 2, i * 128 + 110); x.lineTo(0, i * 128 + 46); x.fill(); } });
const pineTex = snow => tex('pine' + snow, 512, 1024, (x, w, h) => {
  const r = rng(snow ? 11 : 9); x.fillStyle = '#3a2a1d'; x.fillRect(w / 2 - 9, h * .1, 18, h * .9);
  for (let l = 0; l < 46; l++) { const t = l / 45, y = h * (.03 + t * .87), len = (10 + t * 225) * (.82 + r() * .3); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const dy = 26 + t * 46 + r() * 22; for (let q = 0; q < 34; q++) { const f = q / 34, X = w / 2 + s * len * f, Y = y + dy * f * f + f * 12, L = 15 + (1 - f) * 16, g = 44 + r() * 46; x.strokeStyle = snow && r() > .42 ? `rgb(${215 + r() * 40},${224 + r() * 30},238)` : `rgb(${g * .42},${g},${g * .48})`; x.lineWidth = 1.6 + r() * 2; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + s * L * (.3 + r() * .6), Y + L * (.4 + r() * .8)); x.stroke(); } } }
});
const winTex = k => tex('win' + k, 512, 512, (x, w, h) => { const r = rng(20 + k); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); const n = 16; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (r() < .58) continue; const c = r(); x.fillStyle = c < .6 ? `rgba(255,${190 + r() * 40 | 0},120,${.35 + r() * .65})` : c < .85 ? `rgba(190,215,255,${.3 + r() * .6})` : 'rgba(255,120,160,.6)'; const s = w / n; x.fillRect(i * s + 5, j * s + 7, s - 10, s - 13); if (r() > .5) { x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(i * s + 5, j * s + 7, s - 10, (s - 13) * r() * .7); } } });
const facTex = k => tex('fac' + k, 512, 512, (x, w, h) => { const r = rng(40 + k); grain(x, w, h, [[74, 72, 74], [58, 62, 70], [82, 70, 62]][k], 12, r); const s = w / 16; for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { x.fillStyle = '#14171c'; x.fillRect(i * s + 5, j * s + 7, s - 10, s - 13); } });
const poolTex = () => tex('pool', 128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
const contTex = () => tex('cont', 512, 256, (x, w, h) => { const r = rng(2); for (let i = 0; i < 32; i++) { const g = x.createLinearGradient(i * 16, 0, i * 16 + 16, 0); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#f4f4f4'); g.addColorStop(.5, '#8f8f8f'); g.addColorStop(.85, '#a5a5a5'); g.addColorStop(1, '#fff'); x.fillStyle = g; x.fillRect(i * 16, 0, 16, h); } x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, w, 9); x.fillRect(0, h - 11, w, 11); x.fillRect(0, 0, 9, h); x.fillRect(w - 9, 0, 9, h); for (let i = 0; i < 130; i++) { x.fillStyle = `rgba(${70 + r() * 40},${35 + r() * 15},20,${r() * .35})`; x.fillRect(r() * w, r() * h, 1 + r() * 5, r() * 40); } });
const crowdTex = () => tex('crowd', 1024, 256, (x, w, h) => { const r = rng(6); x.fillStyle = '#15171c'; x.fillRect(0, 0, w, h); for (let j = 0; j < 9; j++) for (let i = 0; i < 74; i++) { if (r() < .12) continue; const X = i * 14 + r() * 5, Y = j * 28 + 9 + r() * 4; x.fillStyle = `hsl(${r() * 360},${20 + r() * 55}%,${28 + r() * 45}%)`; x.fillRect(X, Y + 8, 11, 15); x.fillStyle = ['#d9a889', '#8d5a3c', '#eac2a4', '#5a3a28'][r() * 4 | 0]; x.beginPath(); x.arc(X + 5.5, Y + 4, 4.4, 0, 7); x.fill(); } });
function signTex(i) { const S = [['NACHTBAR', '#ff3d7f'], ['RAMEN', '#ffb02e'], ['HOTEL', '#37d5ff'], ['KINO', '#ff5230'], ['24H', '#54ff9b'], ['REIFEN', '#ffe14a']][i]; return tex('sign' + i, 512, 160, (x, w, h) => { x.fillStyle = '#08080a'; x.fillRect(0, 0, w, h); x.strokeStyle = S[1]; x.lineWidth = 7; x.strokeRect(12, 12, w - 24, h - 24); x.font = '700 92px "Barlow Condensed",Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = S[1]; x.fillText(S[0], w / 2, h / 2 + 5); }); }
function boardTex(i) { const S = [['QUERLAGE', '#f2f0ea', '#c3241a'], ['VOLLGAS', '#1a1b1d', '#ffd23a'], ['REIFEN ROTH', '#14438a', '#ffffff'], ['ÖL + SÖHNE', '#ffd23a', '#17181a']][i]; return tex('board' + i, 512, 96, (x, w, h) => { x.fillStyle = S[1]; x.fillRect(0, 0, w, h); x.fillStyle = S[2]; x.font = 'italic 700 74px "Barlow Condensed",Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(S[0], w / 2, h / 2 + 5); }); }

// ---------- Geometrie-Helfer ----------
function ribbon(tr, a, b, y0, y1, vScale, from = 0, to = tr.N, uSpan = 1) {
  const p = [], uv = [], id = [], n = []; const c = to - from;
  for (let k = 0; k <= c; k++) { const q = tr.P[(from + k) % tr.N], s = (from + k) * tr.ds / vScale; p.push(q.x + q.nx * a, y0, q.z + q.nz * a, q.x + q.nx * b, y1, q.z + q.nz * b); uv.push(0, s, uSpan, s); n.push(0, 1, 0, 0, 1, 0); if (k < c) { const i = k * 2; if (a < b) id.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); else id.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(id); return g;
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const mat4 = (x, y, z, ry, sx, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));
function inst(g, m, list, colors, shadow = true) { const o = new THREE.InstancedMesh(g, m, Math.max(1, list.length)); o.count = list.length; list.forEach((t, i) => { o.setMatrixAt(i, t); if (colors) o.setColorAt(i, colors[i]); }); o.castShadow = shadow; o.receiveShadow = true; o.frustumCulled = false; return o; }

export function buildWorld(L) {
  const T = THEMES[L.theme], g = new THREE.Group(), r = rng(L.id.length * 977 + L.name.charCodeAt(0)), upd = [], lamps = [], solids = [], cones = [];
  const std = o => new THREE.MeshStandardMaterial(o), add = o => (g.add(o), o);
  const tr = L.free ? null : buildTrack(L.pts, L.hw), lim = L.free ? L.size : L.hw + 2.2;
  // Abstand zur Strecke
  const distTo = (x, z) => { if (!tr) return Math.max(Math.abs(x), Math.abs(z)) - L.size; let b = 1e9; for (let i = 0; i < tr.N; i += 2) { const p = tr.P[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) b = d; } return Math.sqrt(b); };
  const clearD = tr ? L.hw + 5 : 10;
  const height = (x, z, d) => { const f = clamp((d - clearD) / 60), far = clamp((d - 90) / 260); return T.hills * (f * f * (fbm(x * .018 + 9, z * .018) * 13 - 2) + far * far * fbm(x * .006, z * .006 + 4) * 150) - .06; };

  // Boden
  const S = 1500, seg = 190, gg = new THREE.PlaneGeometry(S, S, seg, seg); gg.rotateX(-Math.PI / 2);
  const gp = gg.attributes.position, col = new Float32Array(gp.count * 3);
  for (let i = 0; i < gp.count; i++) { // innen dichter gerastert als aussen
    let x = gp.getX(i) / (S / 2), z = gp.getZ(i) / (S / 2); x = Math.sign(x) * (Math.abs(x) * .4 + Math.abs(x) ** 3 * .6) * S / 2; z = Math.sign(z) * (Math.abs(z) * .4 + Math.abs(z) ** 3 * .6) * S / 2;
    const d = distTo(x, z), y = height(x, z, d); gp.setXYZ(i, x, y, z);
    const k = clamp(fbm(x * .05, z * .05) * 1.6 - .3), c = T.ground.map((v, j) => mix(v, T.g2[j], k) * (.85 + fbm(x * .3, z * .3) * .3));
    if (L.theme === 'alps' && y > 34) { const q = clamp((y - 34) / 30 + (vn(x * .05, z * .05) - .5)); c[0] = mix(c[0], .27, q); c[1] = mix(c[1], .26, q); c[2] = mix(c[2], .25, q); const s = clamp((y - 74) / 18 + (vn(x * .03, z * .03) - .5)); for (let j = 0; j < 3; j++) c[j] = mix(c[j], .86, s); }
    col.set(c, i * 3); gg.attributes.uv.setXY(i, x / 9, z / 9);
  }
  gg.setAttribute('color', new THREE.BufferAttribute(col, 3)); gg.computeVertexNormals();
  const gm = std({ vertexColors: true, map: noiseTex(), roughness: T.wet ? .55 : .97, metalness: 0 }); const ground = add(new THREE.Mesh(gg, gm)); ground.receiveShadow = true;

  // Gebirge am Horizont
  if (T.hills) {
    const n = 220, p = [], id = [], c = [], snowy = L.theme !== 'desert';
    for (let ring = 0; ring < 7; ring++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), f = ring / 6, R = 560 + ring * 46; let ph = Math.pow(1 - Math.abs(vn(ca * 5 + 20, sa * 5 + 20) * 2 - 1), 1.3) * .6 + fbm(ca * 13 + 50, sa * 13 + 50) * .55; if (!snowy) ph = Math.min(.62, Math.pow(ph, 2) * 1.7); const y = f * (L.theme === 'airfield' ? 90 : 215) * ph * (1 + (vn(ca * 60 + f * 9, sa * 60) - .5) * .35 * (ring < 6 ? 1 : .4)) - 12; p.push(ca * R + (vn(a * 40, ring) - .5) * 40, y, sa * R); const sn = snowy ? clamp((y - 74 + (vn(a * 90, ring * 3) - .5) * 60) / 22) : 0, b = snowy ? [.17, .19, .22] : [.42, .17, .09]; c.push(...b.map((v, j) => mix(v * (.8 + vn(a * 70, ring * 5) * .5), .88, sn))); if (ring && i) { const q = ring * (n + 1) + i; id.push(q, q - 1, q - n - 1, q - 1, q - n - 2, q - n - 1); } }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); mg.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); mg.setIndex(id); const f2 = mg.toNonIndexed(); f2.computeVertexNormals(); add(new THREE.Mesh(f2, std({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })));
  }

  const roadM = kind => { const t = roadTex(kind); return std({ map: t, bumpMap: t, bumpScale: T.wet ? .4 : 1.2, roughness: T.wet ? .24 : L.theme === 'snow' ? .5 : .88, metalness: 0, envMapIntensity: T.wet ? 1.5 : 1 }); };
  const zoneM = new THREE.MeshBasicMaterial({ map: zoneTex(), transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  upd.push(t => { zoneM.opacity = .42 + Math.sin(t * 3) * .1; });
  const metal = std({ color: 0xa9adb0, metalness: .75, roughness: .45, side: THREE.DoubleSide });

  if (tr) {
    const rd = add(new THREE.Mesh(ribbon(tr, L.hw, -L.hw, 0, 0, 16), roadM(L.theme === 'snow' ? 'ice' : ['alps', 'desert', 'city'].includes(L.theme) ? 'dash' : 'plain'))); rd.receiveShadow = true;
    // Randstreifen neben der Strasse
    const shM = std({ map: noiseTex(), color: { alps: 0x6d675a, desert: 0x9b5a34, snow: 0xe8eef5, city: 0x4a4a50, harbor: 0x565452, stadium: 0x55575a }[L.theme], roughness: .95 });
    for (const s of [1, -1]) { const a = s > 0 ? L.hw + 4.5 : -L.hw, b = s > 0 ? L.hw : -L.hw - 4.5; const m = add(new THREE.Mesh(ribbon(tr, a, b, -.012, -.012, 4, 0, tr.N, 1.2), shM)); m.receiveShadow = true; }
    // Randsteine und Drift-Zonen
    for (const z of tr.zones) {
      const a = Math.max(0, z.a - 5), b = z.b + 6;
      for (const s of [z.side, -z.side]) { const m = add(new THREE.Mesh(s > 0 ? ribbon(tr, L.hw + 1.1, L.hw - .1, .012, .035, 2.6, a, b) : ribbon(tr, -L.hw + .1, -L.hw - 1.1, .035, .012, 2.6, a, b), std({ map: curbTex(), roughness: .7 }))); m.receiveShadow = true; }
      const s = -z.side, o = L.hw - .9, w = 3.4; add(new THREE.Mesh(s > 0 ? ribbon(tr, o, o - w, .014, .014, 3.4, z.a, z.b) : ribbon(tr, -o + w, -o, .014, .014, 3.4, z.a, z.b), zoneM)).renderOrder = 1; z.in = Math.min(s * o, s * (o - w)); z.out = Math.max(s * o, s * (o - w));
    }
    // Leitplanken bzw. Mauern
    const wall = ['harbor', 'city', 'stadium'].includes(L.theme), wd = L.hw + 3.1;
    for (const s of [1, -1]) {
      if (wall) {
        const wm = std({ color: L.theme === 'city' ? 0x77777c : 0xa8a59e, map: noiseTex(), roughness: .85, side: THREE.DoubleSide }), gs = [ribbon(tr, s * wd, s * (wd + .12), 0, .85, 4), ribbon(tr, s * (wd + .12), s * (wd + .36), .85, .85, 4), ribbon(tr, s * (wd + .36), s * (wd + .48), .85, 0, 4)]; gs.forEach(q => q.computeVertexNormals()); const m = add(new THREE.Mesh(mergeGeometries(gs), wm)); m.castShadow = m.receiveShadow = true;
      } else {
        const ys = [.38, .46, .54, .62, .70, .74], xs = [0, .05, 0, 0, .05, 0], gs = []; for (let i = 0; i < 5; i++) { const q = ribbon(tr, s * (wd - xs[i]), s * (wd - xs[i + 1]), ys[i], ys[i + 1], 4); q.computeVertexNormals(); gs.push(q); } const m = add(new THREE.Mesh(mergeGeometries(gs), metal)); m.castShadow = true;
        const ps = []; for (let i = 0; i < tr.N; i += 2) { const p = tr.P[i]; ps.push(mat4(p.x + p.nx * s * (wd + .1), .35, p.z + p.nz * s * (wd + .1), p.h, 1)); } add(inst(new THREE.BoxGeometry(.09, .74, .14), metal, ps));
      }
    }
    // Start-Ziel-Bogen
    const p = tr.P[0], arch = new THREE.Group(); arch.position.set(p.x, 0, p.z); arch.rotation.y = p.h; const am = std({ color: 0x1b1c1e, roughness: .5, metalness: .4 });
    for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.5, 6.6, .5), am); o.position.set(s * (wd + .9), 3.3, 0); o.castShadow = true; arch.add(o); }
    const bt = tex('gantry', 1024, 96, (x, w, h) => { x.fillStyle = '#f2f0ea'; x.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { x.fillStyle = '#17181a'; x.fillRect(i * 24, j * 24, 24, 24); x.fillRect(w - 24 - i * 24, j * 24, 24, 24); } x.fillStyle = '#c3241a'; x.font = 'italic 700 86px "Barlow Condensed",Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('QUERLAGE', w / 2, h / 2 + 5); });
    const bm = std({ map: bt, roughness: .6, emissive: 0xffffff, emissiveMap: bt, emissiveIntensity: T.night ? .5 : .05 }), bo = new THREE.Mesh(new THREE.BoxGeometry((wd + .9) * 2, 1.5, .4), [am, am, am, am, bm, bm]); bo.position.y = 6; bo.castShadow = true; arch.add(bo); add(arch);
    const ck = tex('check', 256, 32, (x, w, h) => { for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#1b1b1c' : '#e4e2da'; x.fillRect(i * 8, j * 8, 8, 8); } }); const cl = new THREE.Mesh(new THREE.PlaneGeometry(L.hw * 2, 2), std({ map: ck, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 })); cl.rotation.x = -Math.PI / 2; cl.position.y = .013; cl.receiveShadow = true; arch.add(cl);
    // Werbebanden
    const bands = [[], [], [], []]; for (let i = 14; i < tr.N; i += 23) { if (r() < .35) continue; const p = tr.P[i], s = r() > .5 ? 1 : -1, o = wd + 1.6; bands[r() * 4 | 0].push(mat4(p.x + p.nx * s * o, .95, p.z + p.nz * s * o, p.h + (s > 0 ? -Math.PI / 2 : Math.PI / 2), 1)); }
    bands.forEach((l, i) => l.length && add(inst(new THREE.BoxGeometry(6.5, 1.15, .1), std({ map: boardTex(i), roughness: .6 }), l)));
  } else {
    // Flugplatz
    const t = roadTex('plain').clone(); t.repeat.set(1, 1); const base = tex('apron', 1024, 1024, (x, w, h) => { const q = rng(8); grain(x, w, h, [92, 91, 89], 26, q); for (let i = 0; i < 70; i++) { const X = q() * w, Y = q() * h, R = 30 + q() * 120, gr = x.createRadialGradient(X, Y, 0, X, Y, R); gr.addColorStop(0, 'rgba(30,30,32,.2)'); gr.addColorStop(1, 'rgba(30,30,32,0)'); x.fillStyle = gr; x.fillRect(X - R, Y - R, 2 * R, 2 * R); } x.strokeStyle = 'rgba(25,25,26,.8)'; x.lineWidth = 4; for (let i = 0; i < 4; i++) { x.strokeRect(i * 256, -9, 256, 1100); x.strokeRect(-9, i * 256, 1100, 256); } });
    const pg = new THREE.PlaneGeometry(L.size * 2, L.size * 2); const uv = pg.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * L.size / 12, uv.getY(i) * L.size / 12); const pl = add(new THREE.Mesh(pg, std({ map: base, bumpMap: base, bumpScale: 1, roughness: .9 }))); pl.rotation.x = -Math.PI / 2; pl.receiveShadow = true;
    const wm = new THREE.MeshStandardMaterial({ color: 0xdedbd2, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 }), ym = wm.clone(); ym.color.set(0xe0a818);
    const flat = (geo, m, x, z, ry = 0) => { const o = add(new THREE.Mesh(geo, m)); o.rotation.set(-Math.PI / 2, 0, ry); o.position.set(x, .012, z); o.receiveShadow = true; };
    for (let i = -10; i < 10; i++) flat(new THREE.PlaneGeometry(.9, 12), wm, -110, i * 22 + 11); for (let i = 0; i < 10; i++) { flat(new THREE.PlaneGeometry(1.6, 22), wm, -110 + (i - 4.5) * 3.6, 200); flat(new THREE.PlaneGeometry(1.6, 22), wm, -110 + (i - 4.5) * 3.6, -200); }
    for (const [x, z, R] of [[30, 10, 14], [30, 10, 30], [120, 90, 18], [120, -100, 22], [60, -100, 22]]) flat(new THREE.RingGeometry(R - .18, R + .18, 96), ym, x, z);
    const cp = []; for (const [x, z, R, n] of [[30, 10, 12, 14], [120, 90, 16, 18], [120, -100, 8, 9], [60, -100, 8, 9]]) for (let i = 0; i < n; i++) cp.push([x + Math.cos(i / n * 6.283) * R, z + Math.sin(i / n * 6.283) * R]); for (let i = 0; i < 12; i++) cp.push([-60 + (i % 2) * 5, -120 + i * 17]);
    const cg = mergeGeometries([new THREE.ConeGeometry(.17, .62, 14).translate(0, .33, 0).toNonIndexed(), new THREE.BoxGeometry(.42, .04, .42).translate(0, .02, 0).toNonIndexed()]), ct = tex('cone', 16, 64, x => { x.fillStyle = '#ff5a14'; x.fillRect(0, 0, 16, 64); x.fillStyle = '#f4f2ea'; x.fillRect(0, 20, 16, 9); x.fillRect(0, 38, 16, 8); }); const im = add(inst(cg, std({ map: ct, roughness: .7 }), cp.map(p => mat4(p[0], 0, p[1], 0, 1.25)))); cp.forEach((p, i) => cones.push({ x: p[0], z: p[1], y: 0, vx: 0, vz: 0, vy: 0, a: 0, va: 0, i, on: false })); g.userData.cones = im;
    // Hangars und Container als Hindernisse
    const hm = std({ map: contTex(), color: 0xb9c0c4, roughness: .55, metalness: .3 }), dm = std({ color: 0x23262a, roughness: .7 });
    for (let i = 0; i < 4; i++) { const x = 205, z = -150 + i * 78, h = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 44, 40, 1, false, 0, Math.PI), hm); h.rotation.set(0, 0, Math.PI / 2); h.scale.set(.75, 1, 1.4); h.position.set(x, 0, z); h.castShadow = h.receiveShadow = true; add(h); const d = new THREE.Mesh(new THREE.BoxGeometry(.4, 9, 34), dm); d.position.set(x - 22.1, 4.5, z); add(d); solids.push([x - 22.5, z - 28, x + 22, z + 28]); }
    const L2 = [], C2 = []; for (const [x, z, n] of [[-20, 110, 5], [20, 160, 4], [-150, -60, 3], [-170, 120, 4], [70, -190, 5]]) for (let i = 0; i < n; i++) { L2.push(mat4(x + i * 2.7, 1.3, z, Math.PI / 2, 1)); if (i % 2) L2.push(mat4(x + i * 2.7, 3.9, z, Math.PI / 2, 1)); solids.push([x + i * 2.7 - 1.3, z - 3.1, x + i * 2.7 + 1.3, z + 3.1]); } L2.forEach(() => C2.push(new THREE.Color([0x9c3a22, 0x2a5a7c, 0xb9862a, 0x47614a, 0xaaa79f][r() * 5 | 0]))); add(inst(new THREE.BoxGeometry(6.1, 2.6, 2.44), std({ map: contTex(), roughness: .6, metalness: .2 }), L2, C2));
  }

  // Kulisse
  const spot = (min, max, tries = 30) => { for (let k = 0; k < tries; k++) { const x = (r() - .5) * 2 * (tr ? 330 : 520), z = (r() - .5) * 2 * (tr ? 330 : 520), d = distTo(x, z); if (d > min && d < max) return [x, z, d]; } return null; };
  const edge = (i, s, o) => { const p = tr.P[i % tr.N]; return [p.x + p.nx * s * o, p.z + p.nz * s * o, p.h]; };
  const pines = (n, snow, min, max) => {
    const q = new THREE.PlaneGeometry(1, 1.9), ps = [0, 1, 2].map(i => q.clone().translate(0, .93, 0).rotateY(i * Math.PI / 3)), geo = mergeGeometries(ps), nn = geo.attributes.normal, pp = geo.attributes.position; for (let i = 0; i < nn.count; i++) { const v = new THREE.Vector3(pp.getX(i), .55, pp.getZ(i)).normalize(); nn.setXYZ(i, v.x, v.y, v.z); }
    const m = std({ map: pineTex(snow), alphaTest: .45, side: THREE.DoubleSide, roughness: 1, envMapIntensity: .7 }), l = [], c = []; for (let i = 0; i < n; i++) { const s = spot(min, max); if (!s) continue; const h = 5 + r() * 6.5; l.push(mat4(s[0], height(...s) - .2, s[1], r() * 6, h * .82, h * .6, h * .82)); c.push(new THREE.Color().setScalar(.7 + r() * .55)); } const o = add(inst(geo, m, l, c)); o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: .45 });
  };
  const rocks = (n, color, min, max, s0, s1) => { const geo = new THREE.IcosahedronGeometry(1, 2), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .72 + vn(x * 1.7 + 5, y * 1.7 + z * 2.3 + 5) * .5; p.setXYZ(i, x * k, y * k * .8, z * k); } geo.computeVertexNormals(); const l = [], c = []; for (let i = 0; i < n; i++) { const s = spot(min, max); if (!s) continue; const k = s0 + r() * r() * (s1 - s0); l.push(mat4(s[0], height(...s) + k * .15, s[1], r() * 6, k, k * (.7 + r() * .7), k)); c.push(new THREE.Color(color).multiplyScalar(.75 + r() * .5)); } add(inst(geo, std({ map: noiseTex(), roughness: 1, flatShading: true }), l, c)); };
  const lampRow = (step, color, hgt = 7.5, off = 4.6) => {
    const poles = [], heads = [], pools = []; for (let i = 6, s = 1; i < tr.N; i += step, s = -s) { const [x, z, h] = edge(i, s, L.hw + off), p = tr.P[i], dx = -p.nx * s, dz = -p.nz * s; poles.push(mat4(x, hgt / 2, z, h, 1)); const a = Math.atan2(dx, dz); heads.push(mat4(x + dx * 1.3, hgt, z + dz * 1.3, a, 1)); pools.push([x + dx * 5, z + dz * 5]); lamps.push({ x: x + dx * 3, z: z + dz * 3, y: hgt - .4, color }); }
    add(inst(new THREE.CylinderGeometry(.06, .11, hgt, 10), std({ color: 0x2a2c30, metalness: .6, roughness: .5 }), poles)); add(inst(new THREE.BoxGeometry(.3, .09, 2.7), std({ color: 0x2a2c30, emissive: color, emissiveIntensity: .02 }), heads)); add(inst(new THREE.BoxGeometry(.26, .05, .9).translate(0, -.06, .8), std({ color: 0, emissive: color, emissiveIntensity: 7 }), heads, null, false));
    const pm = new THREE.MeshBasicMaterial({ map: poolTex(), color, transparent: true, opacity: .17, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, fog: false }), pgm = new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2); add(inst(pgm, pm, pools.map(p => mat4(p[0], .02, p[1], 0, 1)), null, false)).receiveShadow = false;
  };

  if (L.theme === 'alps') { pines(950, false, L.hw + 9, 190); rocks(90, 0x8b8a86, L.hw + 6, 80, .4, 2.6);
    const gt = tex('grass', 128, 128, x => { const q = rng(4); for (let i = 0; i < 60; i++) { const X = 20 + q() * 88, v = 70 + q() * 80; x.strokeStyle = `rgb(${v * .7},${v},${v * .3})`; x.lineWidth = 2; x.beginPath(); x.moveTo(X, 128); x.quadraticCurveTo(X, 70, X + (q() - .5) * 50, 20 + q() * 60); x.stroke(); } }); const q = new THREE.PlaneGeometry(1.2, .6).translate(0, .26, 0), ge = mergeGeometries([q, q.clone().rotateY(1.57)]); for (let i = 0; i < 8; i++) ge.attributes.normal.setXYZ(i, 0, 1, 0); const l = []; for (let i = 0; i < 2600; i++) { const [x, z] = edge(r() * tr.N | 0, r() > .5 ? 1 : -1, L.hw + 4.6 + r() * 12); if (distTo(x, z) > L.hw + 4) l.push(mat4(x, -.05, z, r() * 6, .7 + r() * .7)); } add(inst(ge, std({ map: gt, alphaTest: .4, side: THREE.DoubleSide, roughness: 1 }), l, null, false)); }
  if (L.theme === 'snow') { pines(1050, true, L.hw + 8, 170); rocks(50, 0xc4ccd6, L.hw + 6, 70, .4, 2);
    const n = 2600, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random(); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(p, 3)); const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() } }, vertexShader: 'uniform float t;uniform vec3 c;varying float a;void main(){vec3 b=vec3(44.,18.,44.);vec3 p=position*b+vec3(t*1.6+sin(t+position.x*40.)*.4,-t*2.6,t*.7);p=mod(p-c,b)+c-b*.5;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(46./-m.z,9.);a=smoothstep(22.,10.,-m.z);}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.95),smoothstep(.5,.15,d)*.8*a);}' }); const s = add(new THREE.Points(sg, sm)); s.frustumCulled = false; upd.push((t, cam) => { sm.uniforms.t.value = t; sm.uniforms.c.value.copy(cam.position); }); }
  if (L.theme === 'desert') { rocks(190, 0xb4562f, L.hw + 6, 150, .4, 5);
    for (let i = 0; i < 26; i++) { const s = spot(45, 260); if (!s) continue; const R = 10 + r() * 20, H = 16 + r() * 34, geo = new THREE.CylinderGeometry(R * .72, R * 1.25, H, 30, 18), p = geo.attributes.position, c = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(z, x), q = .78 + vn(Math.cos(a) * 3 + i * 7, Math.sin(a) * 3 + y * .03) * .5 + (vn(y * .5 + i, 3) - .5) * .13; p.setX(k, x * q); p.setZ(k, z * q); const b = .8 + (vn(y * .62 + i * 3, 1) - .5) * .8; c.set([.52 * b, .215 * b, .105 * b], k * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.computeVertexNormals(); const o = add(new THREE.Mesh(geo, std({ vertexColors: true, map: noiseTex(), roughness: 1 }))); o.position.set(s[0], H / 2 - 3, s[1]); o.castShadow = o.receiveShadow = true; }
    const cap = (R, h) => new THREE.CapsuleGeometry(R, h, 6, 12), cg = mergeGeometries([cap(.24, 2.6).translate(0, 1.4, 0), cap(.15, .8).translate(.62, 1.9, 0), cap(.14, .4).rotateZ(1.57).translate(.34, 1.4, 0), cap(.14, .6).translate(-.55, 2.2, 0), cap(.13, .35).rotateZ(1.57).translate(-.3, 1.8, 0)]), l = []; for (let i = 0; i < 90; i++) { const s = spot(L.hw + 6, 90); if (s) l.push(mat4(s[0], height(...s), s[1], r() * 6, .7 + r() * .8)); } add(inst(cg, std({ color: 0x4d6236, roughness: .9 }), l)); }
  if (L.theme === 'harbor') {
    const l = [], c = [], pal = [0x9c3a22, 0x255a80, 0xb8842a, 0x3f6548, 0xb3afa5, 0x7a2a2a, 0x2f3f55]; let k = 0; for (let i = 0; i < 1500 && k < 210; i++) { const x = Math.round((r() - .5) * 520 / 14) * 14, z = Math.round((r() - .5) * 520 / 9) * 9, d = distTo(x, z); if (d < L.hw + 10 || d > 120) continue; k++; const n = 1 + r() * 4 | 0; for (let y = 0; y < n; y++) { l.push(mat4(x, 1.45 + y * 2.9, z, 0, 1)); c.push(new THREE.Color(pal[r() * pal.length | 0])); } } add(inst(new THREE.BoxGeometry(12.2, 2.88, 2.44), std({ map: contTex(), roughness: .55, metalness: .25 }), l, c));
    const b = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cr = mergeGeometries([b(1.4, 42, 1.4, -9, 21, -8), b(1.4, 42, 1.4, 9, 21, -8), b(1.4, 42, 1.4, -9, 21, 8), b(1.4, 42, 1.4, 9, 21, 8), b(20, 1.6, 1.6, 0, 26, -8), b(20, 1.6, 1.6, 0, 26, 8), b(2, 2.4, 78, -4, 42, 14), b(2, 2.4, 78, 4, 42, 14), b(10, 5, 9, 0, 45, -8), b(1, 22, 1, 0, 53, 2), b(4, 3, 3, 0, 38, 26)]), q = []; for (let i = 0; i < 40 && q.length < 6; i++) { const s = spot(42, 150); if (s && !q.some(o => Math.hypot(o.elements[12] - s[0], o.elements[14] - s[1]) < 90)) q.push(mat4(s[0], 0, s[1], (r() * 4 | 0) * 1.5708, 1)); } add(inst(cr, std({ color: 0xc4441f, roughness: .6, metalness: .3 }), q)); lampRow(22, 0xffb060, 9); }
  if (L.theme === 'city') {
    for (let k = 0; k < 6; k++) { const w = 16 + (k % 3) * 5, h = 24 + k * 13, geo = new THREE.BoxGeometry(w, h, w), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) { const top = i >= 8 && i < 16; uv.setXY(i, top ? .01 : uv.getX(i) * w / 40, top ? .005 : uv.getY(i) * h / 48); } const l = []; for (let i = 0; i < 400 && l.length < 26; i++) { const x = Math.round((r() - .5) * 640 / 30) * 30 + k, z = Math.round((r() - .5) * 640 / 30) * 30, d = distTo(x, z); if (d < L.hw + 6 + w * .75 || d > 190 || h > 60 && d < 50) continue; l.push(mat4(x, h / 2 - .5, z, 0, 1, .85 + r() * .3, 1)); } add(inst(geo, std({ map: facTex(k % 3), emissive: 0xffffff, emissiveMap: winTex(k % 3), emissiveIntensity: 1.1, roughness: .45, metalness: .2 }), l, null, false)); }
    lampRow(13, 0xffc98a, 7.5);
    for (let k = 0; k < 6; k++) { const l = [], pl = [], sm = new THREE.MeshBasicMaterial({ map: signTex(k) }); sm.color.setScalar(2.3); for (let i = 0; i < 5; i++) { const s = r() > .5 ? 1 : -1, n = r() * tr.N | 0, [x, z, h] = edge(n, s, L.hw + 6.4); if (distTo(x, z) < L.hw + 5) continue; l.push(mat4(x, 4 + r() * 3.5, z, h + Math.PI / 2 * -s, 1)); const [a, b] = edge(n, s, L.hw - 1); pl.push(mat4(a, .022, b, h, 1)); } add(inst(new THREE.BoxGeometry(6, 1.9, .3), sm, l, null, false)); const c = [0xff3d7f, 0xffb02e, 0x37d5ff, 0xff5230, 0x54ff9b, 0xffe14a][k]; add(inst(new THREE.PlaneGeometry(13, 11).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolTex(), color: c, transparent: true, opacity: .26, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, fog: false }), pl, null, false)); }
    const n = 1500, p = new Float32Array(n * 6), a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const v = [Math.random(), Math.random(), Math.random()]; p.set([...v, ...v], i * 6); a[i * 2 + 1] = 1; } const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(p, 3)); rg.setAttribute('e', new THREE.BufferAttribute(a, 1)); const rm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() } }, vertexShader: 'uniform float t;uniform vec3 c;attribute float e;void main(){vec3 b=vec3(34.,16.,34.);vec3 p=position*b+vec3(0.,-t*17.,0.);p=mod(p-c,b)+c-b*.5;p.y+=e*.55;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(.6,.68,.8,.16);}' }); const o = add(new THREE.LineSegments(rg, rm)); o.frustumCulled = false; upd.push((t, cam) => { rm.uniforms.t.value = t; rm.uniforms.c.value.copy(cam.position); });
  }
  if (L.theme === 'stadium') {
    lampRow(16, 0xe8f0ff, 9); const st = [], roofs = []; for (let i = 8; i < tr.N; i += 17) for (const s of [1, -1]) { const [x, z, h] = edge(i, s, L.hw + 17); if (distTo(x, z) < L.hw + 15) continue; st.push(mat4(x, 0, z, h + (s > 0 ? -Math.PI / 2 : Math.PI / 2), 1)); }
    const sh = new THREE.BufferGeometry(), W = 13, D = 6; { const v = [[-W, 1.4, D], [W, 1.4, D], [W, 9, -D], [-W, 9, -D]], p = [], uv = []; for (const i of [0, 1, 2, 0, 2, 3]) { p.push(...v[i]); uv.push(i === 1 || i === 2 ? 1 : 0, i > 1 ? 2 : 0); } sh.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); sh.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sh.computeVertexNormals(); }
    const ct = crowdTex(); add(inst(sh, std({ map: ct, emissive: 0xffffff, emissiveMap: ct, emissiveIntensity: .35, roughness: 1, side: THREE.DoubleSide }), st)); const bx = (w, h, d, x, y, z, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z); add(inst(mergeGeometries([bx(26, 1.4, .3, 0, .7, 6), bx(26, 9, .3, 0, 4.5, -6.2), bx(.3, 5, 12, -13, 2.5, 0), bx(.3, 5, 12, 13, 2.5, 0), bx(26.5, .3, 11, 0, 14, -2, .1), bx(.4, 14, .4, -12, 7, -6), bx(.4, 14, .4, 12, 7, -6)]), std({ color: 0x8e9299, roughness: .7 }), st)); add(inst(bx(24, .12, .3, 0, 13.4, 3), std({ color: 0, emissive: 0xf2f6ff, emissiveIntensity: 5 }), st, null, false));
    // Feuerwerk
    const n = 700, p = new Float32Array(n * 3), v = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const b = i / 100 | 0, a = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u); p.set([q * Math.cos(a), u, q * Math.sin(a)], i * 3); v.set([(h2(b, 1) - .5) * 460, 75 + h2(b, 2) * 45, (h2(b, 3) - .5) * 460, b], i * 4); } const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(p, 3)); fg.setAttribute('o', new THREE.BufferAttribute(v, 4)); const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'uniform float t;attribute vec4 o;varying vec3 c;void main(){float k=mod(t*.42+o.w*.37,1.6);vec3 p=o.xyz+position*38.*(1.-exp(-k*4.));p.y-=k*k*13.;c=(.55+.45*cos(vec3(0.,2.1,4.2)+o.w*2.3))*3.*smoothstep(1.,.35,k);vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(900./-m.z,1.5,6.);}', fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*smoothstep(.5,0.,d),1.);}' }); const o = add(new THREE.Points(fg, fm)); o.frustumCulled = false; upd.push(t => { fm.uniforms.t.value = t; }); }
  if (L.theme === 'airfield') pines(420, false, 25, 230);

  return { group: g, track: tr, lim, theme: T, lamps, solids, cones, update: (t, cam) => upd.forEach(f => f(t, cam)), dispose() { g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } };
}
