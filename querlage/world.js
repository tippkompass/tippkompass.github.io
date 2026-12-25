// Strecken-Welten: Himmel, Boden, Strasse, Kulisse.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildTrack } from './physics.js';
import { herbst } from './herbst.js';
import { alpen } from './alpen.js';
import { winterwald, hafen } from './kulissen.js';
import { stadt } from './stadt.js';
import { canyon, piste } from './canyon.js';
import { rennstrecke } from './gp.js';
import { hoehenfeld, verforme } from './gelaende.js';
import { LICHT } from './herbst.js';
import { gras } from './gras.js';
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mix(mix(h2(i, j), h2(i + 1, j), f), mix(h2(i, j + 1), h2(i + 1, j + 1), f), g); };
const fbm = (x, y) => vn(x, y) * .5 + vn(x * 2.1, y * 2.1) * .27 + vn(x * 4.3, y * 4.3) * .15 + vn(x * 8.7, y * 8.7) * .08;

// Farben sind linear gemeint und duerfen ueber 1 gehen
export const THEMES = {
  harbor: { vol: .26, top: [.16, .27, .50], hor: [1.0, .62, .36], sun: [1, .60, .30], sunDir: [-.72, .26, .55], sunI: 4.2, amb: .75, fog: [.72, .52, .40], fogD: .0022, cloud: .55, ground: [.23, .225, .22], g2: [.17, .17, .172], hills: 0, exp: .85 },
  alps: { vol: 0.38, top: [.13, .31, .70], hor: [.62, .77, .95], sun: [1, .95, .84], sunDir: [.5, .62, -.42], sunI: 4.6, amb: .9, fog: [.55, .68, .84], fogD: .0009, cloud: .5, ground: [.14, .22, .055], g2: [.20, .24, .08], hills: 1, exp: .8 },
  autumn: { con: 1.16, vol: .16, top: [.40, .46, .51], hor: [.66, .71, .74], sun: [.85, .88, .88], sunDir: [.42, .74, -.38], sunI: 1.0, amb: .95, fog: [.43, .48, .50], fogD: .0032, cloud: .75, ground: [.10, .07, .03], g2: [.07, .07, .03], hills: 1, wet: 1, dull: 1, sat: 1.04, exp: .95 },
  passo: { vol: .10, top: [.07, .20, .56], hor: [.46, .68, .96], sun: [1, .93, .80], sunDir: [-.55, .50, .45], sunI: 4.3, amb: .9, fog: [.40, .57, .84], fogD: .00080, cloud: .62, ground: [.14, .19, .07], g2: [.14, .19, .07], hills: 0, exp: .82 },
  city: { vol: .07, ray: .16, top: [.050, .060, .085], hor: [.62, .42, .30], sun: [1, .72, .50], sunDir: [.80, .21, .20], sunI: 2.1, amb: .9, fog: [.33, .29, .28], fogD: .0019, cloud: .6, sturm: 1, ground: [.075, .072, .07], g2: [.06, .06, .06], hills: 0, night: .5, dusk: 1, wet: 1, con: 1.04, sat: 1.08, exp: 1.28 },
  desert: { vol: .05, ray: .30, sturm: 2, top: [.20, .17, .42], hor: [1.0, .50, .24], sun: [1, .60, .34], sunDir: [.62, .24, .62], sunI: 4.4, amb: .9, fog: [.60, .37, .36], fogD: .00135, cloud: .45, ground: [.44, .24, .14], g2: [.40, .20, .11], hills: 0, sat: 1.10, con: 1.06, exp: .95 },
  snow: { vol: 0.5, top: [.30, .42, .62], hor: [.80, .80, .86], sun: [1, .86, .74], sunDir: [-.5, .36, -.5], sunI: 2.8, amb: .9, fog: [.70, .74, .82], fogD: .0040, cloud: .8, ground: [.80, .84, .90], g2: [.70, .76, .86], hills: .8, exp: .72 },
  stadium: { vol: .06, ray: .35, top: [.10, .26, .62], hor: [.62, .74, .90], sun: [1, .92, .78], sunDir: [-.52, .46, -.42], sunI: 4.3, amb: .9, fog: [.55, .67, .80], fogD: .0011, cloud: .58, ground: [.15, .165, .12], g2: [.15, .165, .12], hills: 0, sat: 1.06, exp: .82 },
  airfield: { vol: 0.25, top: [.15, .33, .68], hor: [.80, .82, .85], sun: [1, .90, .74], sunDir: [-.55, .42, .5], sunI: 4.4, amb: .85, fog: [.68, .74, .82], fogD: .0013, cloud: .6, ground: [.20, .24, .09], g2: [.26, .26, .12], hills: .5, exp: .8 },
};

export function makeSky(T) {
  const d = new THREE.Vector3(...T.sunDir).normalize();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Vector3(...T.top) }, hor: { value: new THREE.Vector3(...T.hor) }, sun: { value: new THREE.Vector3(...T.sun).multiplyScalar(T.dull ? .08 : 1) }, st: { value: T.sturm || 0 }, d: { value: d }, cl: { value: T.cloud }, night: { value: T.night || 0 }, fg: { value: new THREE.Vector3(...T.fog) }, time: { value: 0 } },
    vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: `varying vec3 v;uniform vec3 top,hor,sun,d,fg;uniform float cl,night,time,st;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float f(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.07+3.1;a*=.5;}return s;}
void main(){vec3 r=normalize(v);float y=max(r.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.75,y),.55));
float s=max(dot(r,d),0.);float day=1.-night;c+=sun*(pow(s,7.)*.32+pow(s,60.)*.5)*day;c+=sun*smoothstep(.99935,.9997,s)*mix(1.5,26.,day)*(1.-min(st,1.)*.8);
if(r.y>.01){vec2 p=r.xz/(r.y+.16)*1.25+time*.004;float a=f(p),b=f(p+d.xz*.22);float k=smoothstep(.62-cl*.32,.86-cl*.2,a);
vec3 lit=mix(hor*.55+top*.3,sun*1.25+hor*.25,clamp(.55+(a-b)*3.2,0.,1.));lit=mix(lit,hor*1.2,night);c=mix(c,lit,k*smoothstep(.01,.2,r.y)*.85);
if(night>0.&&st<.5){vec2 q=floor(r.xz/(r.y+.4)*190.);c+=step(.9965,h(q))*h(q+7.)*(1.-k)*night*.9;}}
if(st>1.5){vec2 az=normalize(r.xz),p=r.xz/(r.y+.10);float w=pow(max(dot(az,normalize(d.xz)),0.),1.6),e=smoothstep(0.,.10,y),e2=smoothstep(.05,.45,y);
c=mix(mix(vec3(1.05,.42,.20),vec3(1.9,.98,.30),w),mix(vec3(.62,.24,.34),vec3(1.25,.48,.26),w),e);c=mix(c,mix(vec3(.13,.13,.36),vec3(.30,.24,.46),w),e2);c+=sun*(pow(s,14.)*.42+pow(s,140.)*2.4);
vec2 q=p*vec2(.34,.95)+vec2(time*.004,0.);float g=f(q*.7),a=f(q+g*.9),b=f(q+d.xz*.22+g*.9),h1=f(q*3.3+a*2.);float k=smoothstep(.36,.62,a+(h1-.5)*.24);float ed=clamp((a-b)*5.+.42+(h1-.5)*.6,0.,1.);
vec3 un=mix(vec3(.26,.13,.34),vec3(.50,.17,.26),smoothstep(.45,.03,y)),li=mix(mix(vec3(.95,.34,.36),vec3(1.9,.72,.24),w),vec3(.72,.42,.72),e2*.75);c=mix(c,mix(un,li,ed),k*smoothstep(.012,.09,r.y)*.90);}
else if(st>.5){vec2 az=normalize(r.xz),p=r.xz/(r.y+.13);float w=pow(max(dot(az,normalize(d.xz)),0.),2.);c=mix(mix(vec3(.30,.31,.36),vec3(.98,.70,.50),.12+.88*w),mix(vec3(.11,.15,.23),vec3(.32,.32,.36),w),smoothstep(.02,.42,y));c+=sun*(pow(s,12.)*.34+pow(s,120.)*1.5);
vec2 q=p*vec2(.85,1.15)+time*.006;float a=f(q+f(q*.8)*.9),b=f(q+d.xz*.35+f(q*.8)*.9),e=f(q*3.1+a*2.),k=smoothstep(.34,.62,a+(e-.5)*.16+smoothstep(.10,.6,y)*.16),dk=smoothstep(.36,.66,a+(e-.5)*.12+smoothstep(.12,.5,y)*.10);
vec3 un=mix(vec3(.17,.16,.18),vec3(.030,.034,.044),dk),li=mix(vec3(.38,.37,.40),vec3(1.2,.80,.56),w);float ed=clamp((a-b)*4.5+.12,0.,1.)*(1.-dk*.75);c=mix(c,mix(un,li,ed*(1.-smoothstep(.15,.75,y)*.7)),k*smoothstep(.015,.14,r.y)*.96);}
c=mix(fg,c,smoothstep(-.02,mix(.13,st>1.5?.012:.05,min(st,1.)),r.y));gl_FragColor=vec4(c,1.);}`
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
    x.strokeStyle = 'rgba(18,18,20,.75)'; for (let i = 0; i < (kind === 'alp' ? 2 : 9); i++) { let X = r() * w, Y = 60 + r() * (h - 420); x.lineWidth = 1 + r() * 2.5; x.beginPath(); x.moveTo(X, Y); for (let k = 0; k < 14; k++) x.lineTo(X += (r() - .5) * 38, Y += r() * 24); x.stroke(); }
    x.globalAlpha = .82; x.fillStyle = '#dcdad2'; x.fillRect(w * .035, 0, w * .012, h); x.fillRect(w * .953, 0, w * .012, h); if (kind === 'dash' || kind === 'alp') { x.fillRect(w * .4945, 0, w * .011, h * .28); x.fillRect(w * .4945, h * .5, w * .011, h * .28); } x.globalAlpha = 1;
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
// Ast mit Nadeln bzw. Blattbueschel fuer die nahen Baeume
const boughTex = snow => tex('bough' + snow, 512, 256, (x, w, h) => {
  const r = rng(snow ? 31 : 30), twig = (x0, y0, a, len, d) => { const n = Math.ceil(len / 5); let X = x0, Y = y0; for (let i = 0; i < n; i++) { const t = i / n, nx = X + Math.cos(a) * 5, ny = Y + Math.sin(a) * 5; x.strokeStyle = '#3d2c1c'; x.lineWidth = d === 0 ? 5 * (1 - t) + 1 : 1.6; x.beginPath(); x.moveTo(X, Y); x.lineTo(nx, ny); x.stroke();
    for (let q = 0; q < 7; q++) { const s = r() > .5 ? 1 : -1, b = a + s * (.55 + r() * .75), L = (d ? 13 : 17) * (.7 + r() * .6) * (1 - t * .35), g = 58 + r() * 62, top = s < 0; x.strokeStyle = snow && (top ? r() > .22 : r() > .72) ? `rgb(${222 + r() * 33},${230 + r() * 25},${244 + r() * 11})` : `rgb(${g * .46},${g},${g * .40})`; x.lineWidth = snow && top ? 2.6 : 1.5; x.beginPath(); x.moveTo(nx, ny); x.lineTo(nx + Math.cos(b) * L, ny + Math.sin(b) * L); x.stroke(); }
    if (d < 1 && i % 5 === 3) for (const s of [-1, 1]) twig(nx, ny, a + s * (.75 + r() * .2), (len - i * 5) * .42 + 14, 1); X = nx; Y = ny; a += (r() - .5) * .04; } };
  twig(4, h * .5, 0, w * .9, 0);
});
const leafTex = k => tex('leaf' + k, 256, 256, (x, w, h) => { const r = rng(50 + k); for (let i = 0; i < 260; i++) { const a = r() * 6.283, R = Math.sqrt(r()) * 104, X = w / 2 + Math.cos(a) * R, Y = h / 2 + Math.sin(a) * R, g = 70 + r() * 95, S = 6 + r() * 8; x.save(); x.translate(X, Y); x.rotate(r() * 6.283); x.fillStyle = k ? `rgb(${g * 1.25},${g * .95},${g * .25})` : `rgb(${g * .62},${g},${g * .26})`; x.beginPath(); x.ellipse(0, 0, S, S * .55, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(20,40,10,.35)'; x.beginPath(); x.moveTo(-S, 0); x.lineTo(S, 0); x.stroke(); x.restore(); } });
const barkTex = () => tex('bark', 128, 256, (x, w, h) => { const r = rng(60); grain(x, w, h, [92, 72, 54], 34, r); for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(${r() > .6 ? '150,125,98' : '34,24,17'},.55)`; x.lineWidth = 1 + r() * 4; let X = r() * w, Y = r() * h; x.beginPath(); x.moveTo(X, Y); for (let k = 0; k < 6; k++) x.lineTo(X += (r() - .5) * 9, Y += 14); x.stroke(); } });
const winTex = k => tex('win' + k, 512, 512, (x, w, h) => { const r = rng(20 + k); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); const n = 16; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (r() < .58) continue; const c = r(); x.fillStyle = c < .6 ? `rgba(255,${190 + r() * 40 | 0},120,${.35 + r() * .65})` : c < .85 ? `rgba(190,215,255,${.3 + r() * .6})` : 'rgba(255,120,160,.6)'; const s = w / n; x.fillRect(i * s + 5, j * s + 7, s - 10, s - 13); if (r() > .5) { x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(i * s + 5, j * s + 7, s - 10, (s - 13) * r() * .7); } } });
const facTex = k => tex('fac' + k, 512, 512, (x, w, h) => { const r = rng(40 + k); grain(x, w, h, [[74, 72, 74], [58, 62, 70], [82, 70, 62]][k], 12, r); const s = w / 16; for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { x.fillStyle = '#14171c'; x.fillRect(i * s + 5, j * s + 7, s - 10, s - 13); } });
const poolTex = () => tex('pool', 128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
const contTex = () => tex('cont', 512, 256, (x, w, h) => { const r = rng(2); for (let i = 0; i < 32; i++) { const g = x.createLinearGradient(i * 16, 0, i * 16 + 16, 0); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#f4f4f4'); g.addColorStop(.5, '#8f8f8f'); g.addColorStop(.85, '#a5a5a5'); g.addColorStop(1, '#fff'); x.fillStyle = g; x.fillRect(i * 16, 0, 16, h); } x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, w, 9); x.fillRect(0, h - 11, w, 11); x.fillRect(0, 0, 9, h); x.fillRect(w - 9, 0, 9, h); for (let i = 0; i < 130; i++) { x.fillStyle = `rgba(${70 + r() * 40},${35 + r() * 15},20,${r() * .35})`; x.fillRect(r() * w, r() * h, 1 + r() * 5, r() * 40); } });
const crowdTex = () => tex('crowd', 1024, 256, (x, w, h) => { const r = rng(6); x.fillStyle = '#15171c'; x.fillRect(0, 0, w, h); for (let j = 0; j < 9; j++) for (let i = 0; i < 74; i++) { if (r() < .12) continue; const X = i * 14 + r() * 5, Y = j * 28 + 9 + r() * 4; x.fillStyle = `hsl(${r() * 360},${20 + r() * 55}%,${28 + r() * 45}%)`; x.fillRect(X, Y + 8, 11, 15); x.fillStyle = ['#d9a889', '#8d5a3c', '#eac2a4', '#5a3a28'][r() * 4 | 0]; x.beginPath(); x.arc(X + 5.5, Y + 4, 4.4, 0, 7); x.fill(); } });
function signTex(i) { const S = [['NACHTBAR', '#ff3d7f'], ['RAMEN', '#ffb02e'], ['HOTEL', '#37d5ff'], ['KINO', '#ff5230'], ['24H', '#54ff9b'], ['REIFEN', '#ffe14a']][i]; return tex('sign' + i, 512, 160, (x, w, h) => { x.fillStyle = '#08080a'; x.fillRect(0, 0, w, h); x.strokeStyle = S[1]; x.lineWidth = 7; x.strokeRect(12, 12, w - 24, h - 24); x.font = '700 92px "Barlow Condensed",Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = S[1]; x.fillText(S[0], w / 2, h / 2 + 5); }); }
function boardTex(i) { const S = [['QUERLAGE', '#f2f0ea', '#c3241a'], ['VOLLGAS', '#1a1b1d', '#ffd23a'], ['REIFEN ROTH', '#14438a', '#ffffff'], ['ÖL + SÖHNE', '#ffd23a', '#17181a']][i]; return tex('board' + i, 512, 96, (x, w, h) => { x.fillStyle = S[1]; x.fillRect(0, 0, w, h); x.fillStyle = S[2]; x.font = 'italic 700 74px "Barlow Condensed",Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(S[0], w / 2, h / 2 + 5); }); }

// Normal Maps aus gerechneten Hoehen: Risse, Schichten, Rippel, Koernung
const fbmT = (x, y, P, o = 5) => { let a = .5, s = 0, f = P; for (let i = 0; i < o; i++) { const X = x * f, Y = y * f, i0 = Math.floor(X), j0 = Math.floor(Y); let u = X - i0, v = Y - j0; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const w = n => ((n % f) + f) % f, H = (p, q) => h2(w(p) + i * 17, w(q) + i * 31); s += a * mix(mix(H(i0, j0), H(i0 + 1, j0), u), mix(H(i0, j0 + 1), H(i0 + 1, j0 + 1), u), v); a *= .5; f *= 2; } return s; };
const HGT = {
  rock: (x, y) => { const w = fbmT(x, y, 4), st = Math.abs(((y * 9 + w * 1.6) % 1) - .5) * 2, c = Math.abs(fbmT(x, y, 6) - .47), d = Math.abs(fbmT(x + .37, y, 5) - .5); return w * .55 + Math.pow(st, .35) * .22 - Math.exp(-c * 60) * .42 - Math.exp(-d * 75) * .34 + fbmT(x, y, 24, 3) * .16; },
  dry: (x, y) => { let a = 9, c = 9; const n = 11, X = x * n, Y = y * n; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const I = Math.floor(X) + i, J = Math.floor(Y) + j, m = ((I % n) + n) % n, k = ((J % n) + n) % n, d = Math.hypot(I + h2(m, k) - X, J + h2(k + 40, m) - Y); if (d < a) { c = a; a = d; } else if (d < c) c = d; } return -Math.exp(-(c - a) * 16) * .55 + fbmT(x, y, 9) * .35 + fbmT(x, y, 64, 2) * .22; },
  road: (x, y) => fbmT(x, y, 96, 2) * .75 + fbmT(x, y, 8) * .2 - Math.exp(-Math.abs(fbmT(x, y, 4) - .5) * 130) * .25,
  snow: (x, y) => fbmT(x, y, 6) * .7 + fbmT(x, y, 48, 2) * .22, earth: (x, y) => fbmT(x, y, 10) * .6 + fbmT(x, y, 60, 2) * .4
};
const nTex = (k, str) => tex('n' + k, 512, 512, (x, w, h) => { const H = new Float32Array(w * h), d = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) H[j * w + i] = HGT[k](i / w, j / h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = (H[j * w + (i + 1) % w] - H[j * w + (i + w - 1) % w]) * str, Y = (H[((j + 1) % h) * w + i] - H[((j + h - 1) % h) * w + i]) * str, l = Math.hypot(X, Y, 1), q = (j * w + i) * 4; d.data[q] = (-X / l * .5 + .5) * 255; d.data[q + 1] = (Y / l * .5 + .5) * 255; d.data[q + 2] = (1 / l * .5 + .5) * 255; d.data[q + 3] = 255; } x.putImageData(d, 0, 0); }, false);
const rTex = () => tex('rough', 512, 512, (x, w, h) => { const d = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = clamp(.62 + (fbmT(i / w, j / h, 5) - .5) * 1.1 + (fbmT(i / w, j / h, 64, 2) - .4) * .3) * 255, q = (j * w + i) * 4; d.data[q] = d.data[q + 1] = d.data[q + 2] = v; d.data[q + 3] = 255; } x.putImageData(d, 0, 0); }, false);
const NS = v => new THREE.Vector2(v, v);

// ---------- Geometrie-Helfer ----------
function ribbon(tr, a, b, y0, y1, vScale, from = 0, to = tr.N, uSpan = 1) {
  const p = [], uv = [], id = [], n = []; const c = to - from;
  for (let k = 0; k <= c; k++) { const q = tr.P[(from + k) % tr.N], s = (from + k) * tr.ds / vScale; p.push(q.x + q.nx * a, y0, q.z + q.nz * a, q.x + q.nx * b, y1, q.z + q.nz * b); uv.push(0, s, uSpan, s); n.push(0, 1, 0, 0, 1, 0); if (k < c) { const i = k * 2; if (a < b) id.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); else id.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(id); return g;
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const mat4 = (x, y, z, ry, sx, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));
function inst(g, m, list, colors, shadow = true) { const o = new THREE.InstancedMesh(g, m, Math.max(1, list.length)); o.count = list.length; list.forEach((t, i) => { o.setMatrixAt(i, t); if (colors) o.setColorAt(i, colors[i]); }); o.castShadow = shadow; o.receiveShadow = true; o.frustumCulled = false; return o; }

// Karten (Rechtecke) zu Baeumen zusammensetzen; Normalen zeigen nach aussen, innen wird es dunkler
function cards(list) {
  const p = [], n = [], uv = [], c = [], id = []; for (const { o, a, b, nr, d0, d1 } of list) { const k = p.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push(o[0] + a[0] * u + b[0] * (v - .5), o[1] + a[1] * u + b[1] * (v - .5), o[2] + a[2] * u + b[2] * (v - .5)); n.push(...nr); uv.push(u, v); const q = mix(d0, d1, u); c.push(q, q, q); } id.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(id); return g;
}
function firGeo(seed, lv = 17, low = 0) { // Hoehe 1, low = einfacher fuer weiter weg
  const r = rng(seed), l = []; for (let k = 0; k < lv; k++) { const t = k / (lv - 1), y = .12 + t * .84, len = (1 - t) * .27 + .022, n = low ? 5 : t > .8 ? 4 : 6; for (let i = 0; i < n; i++) { const a = (i / n + k * .381) * 6.283 + (r() - .5) * .4, L = len * (.82 + r() * .32), dr = -.30 - (1 - t) * .22 + r() * .14, ca = Math.cos(a), sa = Math.sin(a), A = [ca * L, L * dr, sa * L], wd = L * (low ? 1.05 : .62), nr = new THREE.Vector3(ca * .75, .66, sa * .75).normalize().toArray(); l.push({ o: [0, y, 0], a: A, b: [-sa * wd, 0, ca * wd], nr, d0: .52, d1: 1.12 }, { o: [0, y, 0], a: A, b: [0, wd * .72, 0], nr, d0: .48, d1: 1.05 }); if (low) l.splice(-2, 1); } } return cards(l);
}
function leafyGeo(seed) { const r = rng(seed), l = [], blobs = []; for (let i = 0; i < 9; i++) blobs.push([(r() - .5) * .46, .56 + r() * .34, (r() - .5) * .46, .13 + r() * .07]); for (const b of blobs) for (let i = 0; i < 15; i++) { const u = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - u * u), d = [q * Math.cos(a), u, q * Math.sin(a)], c = [b[0] + d[0] * b[3], b[1] + d[1] * b[3], b[2] + d[2] * b[3]], S = .17 + r() * .07, t = r() * 6.283, X = new THREE.Vector3(...d), U = new THREE.Vector3(Math.cos(t), Math.sin(t), .3).cross(X).normalize().multiplyScalar(S), V = U.clone().cross(X).normalize().multiplyScalar(S), sh = clamp(.72 + u * .3 + (c[1] - .7) * .8, .45, 1.2); l.push({ o: [c[0] - U.x / 2, c[1] - U.y / 2, c[2] - U.z / 2], a: U.toArray(), b: V.toArray(), nr: X.setY(X.y + .45).normalize().toArray(), d0: sh, d1: sh }); } return cards(l); }
const windU = { value: 0 };
const sway = (m, k) => { m.onBeforeCompile = s => { s.uniforms.wT = windU; s.vertexShader = 'uniform float wT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat wp=instanceMatrix[3][0]*.21+instanceMatrix[3][2]*.17;float wa=position.y*position.y*${k.toFixed(4)};transformed.x+=(sin(wT*1.3+wp)+.5*sin(wT*3.1+wp*2.+position.z*9.))*wa;transformed.z+=cos(wT*1.1+wp*1.3)*wa*.7;\n#endif`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; m.customProgramCacheKey = () => 'laub' + k; return m; };

export function buildWorld(L, mirror = null, B = null, leicht = !mirror) {
  LICHT.li.value.setRGB(...(L.st?.licht || [1, 1, 1])); LICHT.lp.value.w = 0; LICHT.wind.value = L.st?.regen ? 1.9 : L.st?.schnee ? 2.2 : 1.2;
  const T = { ...THEMES[L.theme], ...(L.st || {}) }, g = new THREE.Group(), r = rng(L.id.length * 977 + L.name.charCodeAt(0)), upd = [], lamps = [], solids = [], cones = [];
  const std = o => new THREE.MeshStandardMaterial(o), add = o => (g.add(o), o);
  const tr = L.free ? null : buildTrack(L.pts, L.hw, L.offen), lim = L.free ? L.size : L.hw + 2.2;
  const hoch = { E: tr && L.theme !== 'passo' ? hoehenfeld(tr, L) : null };
  // Abstand zur Strecke
  const distTo = (x, z) => { if (!tr) return Math.max(Math.abs(x), Math.abs(z)) - L.size; let b = 1e9; for (let i = 0; i < tr.N; i += 2) { const p = tr.P[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) b = d; } return Math.sqrt(b); };
  const clearD = tr ? L.hw + 5 : 10;
  const height = (x, z, d) => { const f = clamp((d - clearD) / 60), far = clamp((d - 90) / 260); const st = L.theme === 'autumn' || L.theme === 'snow' ? (q => q * q * (3 - 2 * q) * 74 * (.30 + vn(x * .007 + 3, z * .007) * 1.1))(clamp((d - 26) / 170)) : 0; return st + T.hills * (f * f * (fbm(x * .018 + 9, z * .018) * 13 - 2) + far * far * fbm(x * .006, z * .006 + 4) * 150) - .06; };

  if (L.theme === 'passo') { const o = alpen({ L, T, tr, r, g, add, std, vn, fbm, mat4, inst, upd, roadTex, nTex, noiseTex, B, fast: leicht }), dim = []; g.traverse(q => { if (q.isInstancedMesh && q.count > 1200) dim.push(q); }); return { dim, ...o, group: g, track: tr, lim, theme: T, lamps, solids, zoneM: { visible: false }, update: (t, cam) => upd.forEach(f => f(t, cam)), dispose() { g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } }; }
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
  const gm = std({ normalMap: nTex(L.theme === 'desert' ? 'dry' : L.theme === 'snow' ? 'snow' : 'earth', L.theme === 'desert' ? 7 : 6), normalScale: NS(L.theme === 'desert' ? .8 : .6), vertexColors: true, map: noiseTex(), roughness: T.wet ? .55 : .97, metalness: 0 }); const ground = add(new THREE.Mesh(gg, gm)); ground.receiveShadow = true;

  // Gebirge am Horizont
  if (T.hills) {
    const n = 520, RG = 26, p = [], id = [], c = [], uv = [], snowy = L.theme !== 'desert', fall = L.theme === 'autumn', hi = L.theme === 'airfield' ? 80 : snowy ? 205 : 120; const rid = (x, y) => { let s = 0, a = .55, f = 1; for (let i = 0; i < 5; i++) { s += a * Math.pow(1 - Math.abs(vn(x * f + i * 13, y * f + i * 7) * 2 - 1), 1.7); a *= .48; f *= 2.05; } return s; };
    for (let k = 0; k < RG; k++) for (let i = 0; i <= n; i++) { const a = (i % n) / n * 6.28318, ca = Math.cos(a), sa = Math.sin(a), f = k / (RG - 1), R = 470 + f * 380, X = ca * R, Z = sa * R; let h = rid(X * .0052 + 20, Z * .0052 + 20) * (.35 + fbm(X * .0024 + 5, Z * .0024 + 9) * 1.5); if (!snowy) { const st = h * 5, q = Math.floor(st); h = (q + Math.pow(st - q, 5)) / 5; } p.push(X, Math.pow(f, .8) * hi * h - 14, Z); uv.push(i / n * 150, f * 15); if (k && i) { const q = k * (n + 1) + i; id.push(q, q - 1, q - n - 1, q - 1, q - n - 2, q - n - 1); } }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); mg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); mg.setIndex(id); mg.computeVertexNormals(); const nn = mg.attributes.normal;
    for (let i = 0; i < nn.count; i++) { const y = p[i * 3 + 1], ny = Math.abs(nn.getY(i)), v = vn(p[i * 3] * .05, p[i * 3 + 2] * .05), sn = snowy && !fall ? clamp((y - 62 + (v - .5) * 50) / 26) * clamp((ny - .42) / .26) : 0, gr = snowy ? clamp((58 - y + v * 26) / 34) * clamp((ny - .5) / .25) : 0, rk = snowy ? [.23, .225, .23] : [.44 + v * .1, .185, .10]; const gn = L.theme === 'snow' ? [.62, .67, .74] : [.075, .125, .055]; c.push(...rk.map((q, j) => mix(mix(q * (.75 + v * .5), gn[j], gr), .90, sn))); }
    mg.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); add(new THREE.Mesh(mg, std({ vertexColors: true, roughness: 1, normalMap: nTex('rock', 9), normalScale: NS(snowy ? .55 : 1.1), side: THREE.DoubleSide })));
  }

  const roadM = kind => { const t = roadTex(kind); const wetM = std({ map: t, normalMap: L.theme === 'snow' ? nTex('snow', 6) : nTex('road', 5), normalScale: NS(T.wet ? .05 : .10), roughnessMap: rTex(), roughness: L.theme === 'city' ? 1.15 : T.wet ? .42 : L.theme === 'snow' ? .8 : 1.15, metalness: 0, envMapIntensity: L.theme === 'city' ? .7 : L.theme === 'stadium' ? .55 : T.regen ? .75 : T.wet ? 1.2 : 1 }); if (mirror && (T.wet || L.theme === 'harbor')) L.theme === 'city' ? mirror.patch(wetM, .50, .12, 1.3) : mirror.patch(wetM, T.wet ? 1 : .8); return wetM; };
  const zoneM = new THREE.MeshBasicMaterial({ map: zoneTex(), transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  upd.push(t => { zoneM.opacity = .42 + Math.sin(t * 3) * .1; });
  const metal = std({ color: 0xa9adb0, metalness: .75, roughness: .45, side: THREE.DoubleSide });

  const shoulders = [];
  if (tr) {
    const rd = g.userData.road = add(new THREE.Mesh(ribbon(tr, L.hw, -L.hw, 0, 0, 16), roadM(L.theme === 'snow' ? 'ice' : ['alps', 'autumn', 'desert', 'city'].includes(L.theme) ? 'dash' : 'plain'))); rd.receiveShadow = true; if (L.theme === 'desert') { rd.geometry.dispose(); rd.geometry = ribbon(tr, L.hw + 1.4, -L.hw - 1.4, 0, 0, 19); rd.material = std({ map: piste(), transparent: true, depthWrite: false, roughness: 1, envMapIntensity: .8, normalMap: nTex('earth', 6), normalScale: NS(.16), polygonOffset: true, polygonOffsetFactor: -1 }); rd.renderOrder = -1; }
    // Randstreifen neben der Strasse
    const shM = std({ map: noiseTex(), color: { alps: 0x6d675a, autumn: 0x5a4a38, desert: 0x9b5a34, snow: 0xe8eef5, city: 0x4a4a50, harbor: 0x565452, stadium: 0x55575a }[L.theme], roughness: .95 });
    if (L.theme !== 'city' && L.theme !== 'desert' && L.theme !== 'stadium') for (const s of [1, -1]) { const a = s > 0 ? L.hw + 4.5 : -L.hw, b = s > 0 ? L.hw : -L.hw - 4.5; const m = add(new THREE.Mesh(ribbon(tr, a, b, -.012, -.012, 4, 0, tr.N, 1.2), shM)); m.receiveShadow = true; shoulders.push(m); }
    // Randsteine und Drift-Zonen
    for (const z of tr.zones) {
      const a = Math.max(0, z.a - 5), b = z.b + 6;
      if (L.theme !== 'autumn' && L.theme !== 'city' && L.theme !== 'desert' && L.theme !== 'stadium') for (const s of [z.side, -z.side]) { const m = add(new THREE.Mesh(s > 0 ? ribbon(tr, L.hw + 1.1, L.hw - .1, .012, .035, 2.6, a, b) : ribbon(tr, -L.hw + .1, -L.hw - 1.1, .035, .012, 2.6, a, b), std({ map: curbTex(), roughness: .7 }))); m.receiveShadow = true; }
      const s = -z.side, o = L.hw - .9, w = 3.4; add(new THREE.Mesh(s > 0 ? ribbon(tr, o, o - w, .014, .014, 3.4, z.a, z.b) : ribbon(tr, -o + w, -o, .014, .014, 3.4, z.a, z.b), zoneM)).renderOrder = 1; z.in = Math.min(s * o, s * (o - w)); z.out = Math.max(s * o, s * (o - w));
    }
    // Leitplanken bzw. Mauern
    const wall = L.theme === 'harbor', wd = L.hw + 3.1 + (L.aus || 0);
    for (const s of [1, -1]) {
      if (wall) {
        const wm = std({ color: L.theme === 'city' ? 0x77777c : 0xa8a59e, map: noiseTex(), roughness: .85, side: THREE.DoubleSide }), gs = [ribbon(tr, s * wd, s * (wd + .12), 0, .85, 4), ribbon(tr, s * (wd + .12), s * (wd + .36), .85, .85, 4), ribbon(tr, s * (wd + .36), s * (wd + .48), .85, 0, 4)]; gs.forEach(q => q.computeVertexNormals()); const m = add(new THREE.Mesh(mergeGeometries(gs), wm)); m.castShadow = m.receiveShadow = true;
      } else if (L.theme !== 'autumn' && L.theme !== 'city' && L.theme !== 'desert' && L.theme !== 'stadium') {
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
    const bands = [[], [], [], []]; for (let i = 14; i < tr.N; i += 23) { if (r() < .35 || L.theme === 'autumn' || L.theme === 'city' || L.theme === 'desert' || L.theme === 'stadium') continue; const p = tr.P[i], s = r() > .5 ? 1 : -1, o = wd + 1.6; bands[r() * 4 | 0].push(mat4(p.x + p.nx * s * o, .95, p.z + p.nz * s * o, p.h + (s > 0 ? -Math.PI / 2 : Math.PI / 2), 1)); }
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
    const m = sway(std({ map: pineTex(snow), alphaTest: .45, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 1.2 }), .002), l = [], c = []; for (let i = 0; i < n; i++) { const s = spot(min, max); if (!s) continue; const h = 5 + r() * 6.5; l.push(mat4(s[0], height(...s) - .2, s[1], r() * 6, h * .82, h * .6, h * .82)); c.push(new THREE.Color().setScalar(.7 + r() * .55)); } const o = add(inst(geo, m, l, c)); o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: .45 });
  };
  // Wald aus der Naehe: echte Aeste, Stamm, Schatten
  const forest = (n, snow, leafy = 0, mid = 0) => {
    if (mid) { const l = [], c = []; for (let i = 0; i < mid; i++) { const [x, z] = edge(r() * tr.N | 0, r() > .5 ? 1 : -1, L.hw + 40 + r() * 85), d = distTo(x, z); if (d < L.hw + 34 || vn(x * .022, z * .022) < .34) continue; const h = 8 + r() * 10; l.push(mat4(x, height(x, z, d) - .3, z, r() * 6.283, h, h, h)); c.push(new THREE.Color().setHSL(.30, .10 + r() * .1, .70 + r() * .25)); } const o = add(inst(firGeo(5, 13, 1), sway(std({ map: boughTex(snow), alphaTest: .3, vertexColors: true, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 1.5 }), .004), l, c, false)); o.userData.lod = 1; }
    const min = L.hw + 8.5, sets = [[], [], [], []], cols = [[], [], [], []], trunks = [], placed = [];
    for (let i = 0; i < n; i++) { let x, z, d, ok = 0; for (let k = 0; k < 12 && !ok; k++) { if (tr) { const [a, b] = edge(r() * tr.N | 0, r() > .5 ? 1 : -1, min + Math.pow(r(), 1.4) * 36); x = a; z = b; d = distTo(x, z); } else { const s = spot(14, 90); if (!s) break;[x, z, d] = s; } ok = d >= min - .3 && !placed.some(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < 7); } if (!ok) continue; placed.push([x, z]);
      const lf = r() < leafy, h = lf ? 6 + r() * 5 : 7 + r() * 9, y = height(x, z, d) - .15, j = lf ? 2 + (r() > .5 ? 1 : 0) : r() > .5 ? 1 : 0; sets[j].push(mat4(x, y, z, r() * 6.283, h * (.9 + r() * .3), h, h * (.9 + r() * .3))); cols[j].push(new THREE.Color().setHSL(lf ? .24 + r() * .06 : .30, .10 + r() * .12, .74 + r() * .26)); trunks.push(mat4(x, y, z, r() * 6, h * (lf ? 1.25 : 1), h * (lf ? .72 : .96), h * (lf ? 1.25 : 1))); }
    const fm = sway(std({ map: boughTex(snow), alphaTest: .38, vertexColors: true, side: THREE.DoubleSide, roughness: .95, envMapIntensity: 1.5 }), .012), lm = sway(std({ map: leafTex(0), alphaTest: .4, vertexColors: true, side: THREE.DoubleSide, roughness: .85, envMapIntensity: 1.5 }), .018), geo = [firGeo(1), firGeo(2), leafyGeo(3), leafyGeo(4)];
    sets.forEach((l, j) => { if (!l.length) return; const m = j < 2 ? fm : lm, o = add(inst(geo[j], m, l, cols[j])); o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: .4, side: THREE.DoubleSide }); });
    add(inst(new THREE.CylinderGeometry(.004, .021, 1, 9).translate(0, .5, 0), std({ map: barkTex(), roughness: 1 }), trunks)); upd.push(t => { windU.value = t; });
  };
  const bushes = (n, c1, c2) => { const l = [], c = []; for (let i = 0; i < n; i++) { const [x, z] = edge(r() * tr.N | 0, r() > .5 ? 1 : -1, L.hw + 5.4 + r() * r() * 20), d = distTo(x, z); if (d < L.hw + 5) continue; const s = 1.1 + r() * 1.7; l.push(mat4(x, height(x, z, d) - s * .52, z, r() * 6, s * 1.3, s, s * 1.3)); c.push(new THREE.Color(r() > .5 ? c1 : c2)); } add(inst(leafyGeo(9), sway(std({ map: leafTex(0), alphaTest: .4, vertexColors: true, side: THREE.DoubleSide, roughness: .9 }), .01), l, c)); };
  const rocks = (n, color, min, max, s0, s1) => { const geo = new THREE.IcosahedronGeometry(1, 5), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .62 + vn(x * 1.7 + 5, y * 1.7 + z * 2.3 + 5) * .5 + vn(x * 4.1 + 9, z * 4.1 + y * 5) * .2; p.setXYZ(i, x * k, y * k * .8, z * k); } geo.computeVertexNormals(); const l = [], c = []; for (let i = 0; i < n; i++) { const s = spot(min, max); if (!s) continue; const k = s0 + r() * r() * (s1 - s0); l.push(mat4(s[0], height(...s) + k * .15, s[1], r() * 6, k, k * (.7 + r() * .7), k)); c.push(new THREE.Color(color).multiplyScalar(.75 + r() * .5)); } const rm = std({ map: noiseTex(), normalMap: nTex('rock', 9), normalScale: NS(1.5), roughness: 1 }); add(inst(geo, rm, l, c)); };
  const lampRow = (step, color, hgt = 7.5, off = 4.6) => {
    const poles = [], heads = [], pools = []; for (let i = 6, s = 1; i < tr.N; i += step, s = -s) { const [x, z, h] = edge(i, s, L.hw + off), p = tr.P[i], dx = -p.nx * s, dz = -p.nz * s; poles.push(mat4(x, hgt / 2, z, h, 1)); const a = Math.atan2(dx, dz); heads.push(mat4(x + dx * 1.3, hgt, z + dz * 1.3, a, 1)); pools.push([x + dx * 5, z + dz * 5]); lamps.push({ x: x + dx * 3, z: z + dz * 3, y: hgt - .4, color }); }
    add(inst(new THREE.CylinderGeometry(.06, .11, hgt, 10), std({ color: 0x2a2c30, metalness: .6, roughness: .5 }), poles)); add(inst(new THREE.BoxGeometry(.3, .09, 2.7), std({ color: 0x2a2c30, emissive: color, emissiveIntensity: .02 }), heads)); add(inst(new THREE.BoxGeometry(.26, .05, .9).translate(0, -.06, .8), std({ color: 0, emissive: color, emissiveIntensity: 7 }), heads, null, false));
    const pm = new THREE.MeshBasicMaterial({ map: poolTex(), color, transparent: true, opacity: .17, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, fog: false }), pgm = new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2); add(inst(pgm, pm, pools.map(p => mat4(p[0], .02, p[1], 0, 1)), null, false)).receiveShadow = false;
  };

  // Schneewall am Strassenrand
  const berms = () => { for (const s of [1, -1]) { const p = [], id = [], uv = [], M = 9; for (let i = 0; i <= tr.N; i++) { const q = tr.P[i % tr.N], ii = i % tr.N; for (let j = 0; j <= M; j++) { const t = j / M, o = s * (L.hw + .35 + t * 4.1), n = vn(ii * .37 + j * .5, s * 9 + j * .7), y = Math.sin(Math.pow(t, .75) * Math.PI) * (.20 + n * .30) + (t === 0 || t === 1 ? -.05 : 0); p.push(q.x + q.nx * o, y, q.z + q.nz * o); uv.push(t * 2, i * .4); } } for (let i = 0; i < tr.N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; s > 0 ? id.push(a, b, a + 1, a + 1, b, b + 1) : id.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); const o = add(new THREE.Mesh(g, std({ color: 0xf0f5fc, map: noiseTex(), roughness: .8, side: THREE.DoubleSide }))); o.receiveShadow = o.castShadow = true; } };
  const laub = {}; let gr = null; if (L.theme === 'autumn') herbst({ laub, leicht, L, T, tr, r, add, std, height, distTo, edge, vn, mat4, inst, ribbon, upd, ground, shoulders });
  if (L.theme === 'alps') { forest(640, false, .22, 1500); pines(700, false, L.hw + 95, 260); bushes(330, 0xb6c890, 0x8fae72); rocks(130, 0x8b8a86, L.hw + 6, 80, .4, 2.6);
    const gt = tex('grass', 128, 128, x => { const q = rng(4); for (let i = 0; i < 60; i++) { const X = 20 + q() * 88, v = 70 + q() * 80; x.strokeStyle = `rgb(${v * .7},${v},${v * .3})`; x.lineWidth = 2; x.beginPath(); x.moveTo(X, 128); x.quadraticCurveTo(X, 70, X + (q() - .5) * 50, 20 + q() * 60); x.stroke(); } }); const q = new THREE.PlaneGeometry(1.2, .6).translate(0, .26, 0), ge = mergeGeometries([q, q.clone().rotateY(1.57)]); for (let i = 0; i < 8; i++) ge.attributes.normal.setXYZ(i, 0, 1, 0); const l = []; for (let i = 0; i < 6500; i++) { const [x, z] = edge(r() * tr.N | 0, r() > .5 ? 1 : -1, L.hw + 4.6 + r() * r() * 26); if (distTo(x, z) > L.hw + 4) l.push(mat4(x, height(x, z, distTo(x, z)) - .02, z, r() * 6, .7 + r() * .7)); } add(inst(ge, sway(std({ map: gt, alphaTest: .4, side: THREE.DoubleSide, roughness: 1 }), .12), l, null, false));
    const fl = [], fc = []; for (let i = 0; i < 1500; i++) { const [x, z] = edge(r() * tr.N | 0, r() > .5 ? 1 : -1, L.hw + 5 + r() * 18), d = distTo(x, z); if (d < L.hw + 4.5 || vn(x * .11, z * .11) < .5) continue; fl.push(mat4(x, height(x, z, d) + .22 + r() * .16, z, r() * 6, .05 + r() * .04)); fc.push(new THREE.Color([0xfff4d8, 0xf2c230, 0xc95ad0, 0xff6a5a][r() * 4 | 0])); } add(inst(new THREE.IcosahedronGeometry(1, 0), std({ roughness: .8 }), fl, fc, false)); }
  if (L.theme === 'snow') { winterwald({ L, T, tr, r, add, height, distTo, edge, vn, inst, upd }); berms(); rocks(50, 0xc4ccd6, L.hw + 6, 70, .4, 2);
    const n = 2600 * (T.schnee || 1) | 0, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random(); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(p, 3)); const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() } }, vertexShader: 'uniform float t;uniform vec3 c;varying float a;void main(){vec3 b=vec3(44.,18.,44.);vec3 p=position*b+vec3(t*1.6+sin(t+position.x*40.)*.4,-t*2.6,t*.7);p=mod(p-c,b)+c-b*.5;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(46./-m.z,9.);a=smoothstep(22.,10.,-m.z);}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.95),smoothstep(.5,.15,d)*.8*a);}' }); const s = add(new THREE.Points(sg, sm)); s.frustumCulled = false; upd.push((t, cam) => { sm.uniforms.t.value = t; sm.uniforms.c.value.copy(cam.position); }); }
  if (L.theme === 'desert') canyon({ L, T, tr, r, add, std, distTo, edge, mat4, inst, upd, ground, B, leicht });
  if (L.theme === 'harbor') { hafen({ L, T, tr, r, add, std, distTo, vn, mat4, inst, contTex, nTex, upd }); lampRow(22, 0xffb060, 9); }
  if (L.theme === 'city') stadt({ L, T, tr, r, add, std, distTo, mat4, inst, edge, vn, upd, lamps, nTex, poolTex, ground, hoch });
  if (L.theme === 'stadium') rennstrecke({ L, T, tr, r, add, std, distTo, edge, mat4, inst, upd, ground, boardTex, curbTex, nTex, vn, leicht, hoch });
  if (L.theme === 'airfield') { forest(170, false, .4); pines(380, false, 60, 230); }

  if (L.theme === 'stadium' || L.theme === 'autumn') { gr = gras({ L, T, tr, add, upd, E: hoch.E, leicht, verboten: hoch.kies, art: L.theme === 'autumn' ? 'herbst' : 'wiese' }); gr.licht(LICHT); }
  if (T.regen) { const n = leicht ? 2600 : 4200, p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = [Math.random(), Math.random(), Math.random()]; p.set(a, i * 6); p.set(a, i * 6 + 3); e[i * 2 + 1] = 1; } const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(p, 3)); rg.setAttribute('e', new THREE.BufferAttribute(e, 1));
    const rm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, k: { value: new THREE.Color(...T.hor).multiplyScalar(T.night ? 1.6 : .9).addScalar(T.night ? .06 : .12) } }, vertexShader: 'attribute float e;uniform float t;uniform vec3 c;varying float a;void main(){vec3 b=vec3(34.,15.,34.),v=vec3(2.6,-19.,1.4);vec3 p=position*b+v*t*(.85+.3*position.x);p=mod(p-c,b)+c-b*.5;p-=v*e*.030;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;a=smoothstep(17.,4.,-m.z)*smoothstep(.4,1.6,-m.z)*mix(.42,.05,e);}', fragmentShader: 'uniform vec3 k;varying float a;void main(){gl_FragColor=vec4(k,a);}' }); const o = add(new THREE.LineSegments(rg, rm)); o.frustumCulled = false; o.renderOrder = 9; o.userData.fest = 1; upd.push((t, cam) => { rm.uniforms.t.value = t % 600; if (cam) rm.uniforms.c.value.copy(cam.position); }); }
  if (hoch.E) { verforme(g, hoch.E); lamps.forEach(l => { l.y += hoch.E(l.x, l.z); }); }
  const dim = []; g.traverse(o => { if (o.isPoints || o.isLineSegments || o.isInstancedMesh && o.count > 1200) dim.push(o); });
  return { dim, laub, gras: gr, gy: hoch.E, road: g.userData.road, ground, group: g, track: tr, lim, theme: T, lamps, solids, cones, zoneM, update: (t, cam) => upd.forEach(f => f(t, cam)), dispose() { g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } };
}
