import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CarPhysics, buildTrack } from './physics.js';
import { LEVELS, FREE } from './levels.js';
import { preload } from './herbst.js';
import { PASS, laden } from './alpen.js';
import { createCar, DEFAULT, RIMS, FINISH, fein } from './car.js';
import { buildWorld, makeSky } from './world.js';
import { Damage } from './damage.js';
import { Atmo, Spiegel } from './atmo.js';
import { Sound } from './audio.js';
import { CARS, PARTS, LIGEN, EVENTS, PAY, partPrice, tuneOf, Rival, bump } from './career.js';

const $ = i => document.getElementById(i), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const fmt = n => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, '’');
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- Spielstand ----------
const KEY = 'querlage1', save = { car: { ...DEFAULT }, stars: {}, best: {}, sound: true, cam: 0, set: { gfx: 'auto', ctl: 'wheel', wheel1: true, power: '1.0', angle: '1.0', rear: '1.0', soft: '1.3' } };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { save.career = s.career;  Object.assign(save.car, s.car); Object.assign(save.stars, s.stars); Object.assign(save.best, s.best); Object.assign(save.set, { wheel1: false }, s.set); if (!save.set.wheel1) { save.set.ctl = 'wheel'; save.set.wheel1 = true; } save.sound = s.sound !== false; save.cam = s.cam | 0; } } catch (e) { }
const C = Object.assign({ money: 300, car: 'rost', own: { rost: { up: {}, cfg: { ...CARS.rost.cfg } } }, won: {}, intro: false }, save.career); save.career = C; if (C.own.rost?.cfg.paint === '#8b7a55') C.own.rost.cfg.paint = CARS.rost.cfg.paint;
let play = 'career'; // career, week oder free: bestimmt, welches Auto in der Halle steht
let gv = 'autos', pv = null, pt = null, inGa = false; // Garage: Ansicht, Auto in der Vorschau, Teil in der Vorschau
const prev = () => inGa && gv === 'autos' && pv && pv !== C.car, curId = () => prev() ? pv : C.car, own = id => C.own[id], curUp = () => { const u = own(curId())?.up || {}; if (inGa && gv === 'tuning' && pt && (u[pt] || 0) < PARTS[pt].steps.length - 1) return { ...u, [pt]: (u[pt] || 0) + 1 }; return u; }, curCfg = () => own(curId())?.cfg || CARS[curId()].cfg, fr = n => 'Fr. ' + fmt(n);
const evOpen = e => e.k === 2 ? !!(C.won[EVENTS[e.liga * 3].id] && C.won[EVENTS[e.liga * 3 + 1].id]) && ligaOpen(e.liga) : ligaOpen(e.liga), ligaOpen = i => i === 0 || !!C.won[LIGEN[i - 1].events[2].id];
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { } };
const starN = id => (save.stars[id] || []).filter(Boolean).length;
const open = i => i === 0 || starN(LEVELS[i - 1].id) > 0;

// ---------- Renderer ----------
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
const cam = new THREE.PerspectiveCamera(50, 1, .15, 2000);
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }), comp = new EffectComposer(R, rt);
const rp = new RenderPass(new THREE.Scene(), cam), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .55, 1.0);
const atmo = new Atmo(), mir = new Spiegel(); atmo.cam = cam;
comp.addPass(rp); comp.addPass(atmo); comp.addPass(bloom); comp.addPass(new OutputPass());
let ratio = Math.min(devicePixelRatio || 1, 1.75);
let SW = innerWidth, SH = innerHeight, rot = false;
function size() {
  const iw = innerWidth, ih = innerHeight, tch = document.body.classList.contains('touch'); rot = tch && ih > iw; SW = rot ? ih : iw; SH = rot ? iw : ih; const w = SW, h = SH, st = $('stage').style;
  st.width = w + 'px'; st.height = h + 'px'; st.transform = rot ? `translateX(${iw}px) rotate(90deg)` : ''; st.setProperty('--w', w + 'px'); const B = document.body.classList; B.toggle('rot', rot); B.toggle('narrow', w < 760 && h > w); B.toggle('small', h < 520);
  R.setPixelRatio(ratio); R.setSize(w, h, false); comp.setPixelRatio(ratio); comp.setSize(w, h); mir.setSize(w * ratio, h * ratio); cam.aspect = w / h; cam.updateProjectionMatrix(); sizeHud(); }
const pm = new THREE.PMREMGenerator(R);
let car = createCar(curCfg(), curId(), curUp()); let carKey = ''; const snd = new Sound(); snd.on = save.sound;

// ---------- Garage: helles Fotostudio ----------
const studio = new THREE.Scene(); {
  const e = new THREE.Scene(), b = (w, h, x, y, z, v) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .1), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v * .97) })); m.position.set(x, y, z); m.lookAt(0, .5, 0); e.add(m); };
  e.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float v=mix(.16,.42,smoothstep(-.1,.7,p.y));v*=smoothstep(-.6,.05,p.y)*.8+.2;gl_FragColor=vec4(vec3(1.,.985,.95)*v,1.);}' })));
  b(3.2, 12, 0, 9, 0, 7); b(9, 1.1, 9, 4.2, 3, 7); b(9, 1.1, -9, 4.2, -2, 6); b(7, .8, 1, 3, -11, 5); b(1.2, 6, 7, 3, 9, 5); b(1.0, 6, -7, 3, 9, 4);
  studio.environment = pm.fromScene(e, .015).texture; studio.background = new THREE.Color(.50, .48, .445); studio.fog = new THREE.Fog(studio.background, 11, 30);
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#8d8b86'; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 26000; i++) { const v = 105 + Math.random() * 70; x.fillStyle = `rgba(${v},${v},${v - 4},.28)`; x.fillRect(Math.random() * 1024, Math.random() * 1024, 1 + Math.random() * 3, 1 + Math.random() * 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 7); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const f = new THREE.Mesh(new THREE.CircleGeometry(34, 64), new THREE.MeshStandardMaterial({ map: t, roughness: .32, metalness: 0, transparent: true, opacity: .80, envMapIntensity: .55 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; f.renderOrder = 2; studio.add(f);
  const under = new THREE.Mesh(new THREE.CircleGeometry(34, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(.38, .365, .34) })); under.rotation.x = -Math.PI / 2; under.position.y = -3; studio.add(under);
  const l = new THREE.DirectionalLight(0xfff6e8, 1.5); l.position.set(3, 9, 4); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); l.shadow.bias = -.0004; l.shadow.normalBias = .02; l.shadow.radius = 6; studio.add(l);
}
// Auto fuer den gewaehlten Modus aufbauen (nur neu, wenn sich Form oder Teile aendern)
function myCar() { const k = curId() + JSON.stringify([curUp().breitbau, curUp().fahrwerk, curUp().auspuff, curUp().fluegel, curUp().motor === 3]); if (k !== carKey) { carKey = k; fein(save.set.gfx === 'fast' ? 1 : 2); const p = car.root.parent; car.root.removeFromParent(); car.root.traverse(o => o.geometry?.dispose()); car = createCar(curCfg(), curId(), curUp()); if (p) p.add(car.root); } else car.apply(curCfg()); car.soft = +save.set.soft * (1 - (curUp().fahrwerk || 0) * .1); }
// Waldwiese: gerechnetes 360-Grad-Bild, auf Boden und Horizont projiziert; daraus kommt auch das Licht
const wiese = new THREE.Scene(); let hall = studio; {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: null }, h: { value: 1.6 }, k: { value: 1 } }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;gl_Position.z=gl_Position.w*.99999;}', fragmentShader: `varying vec3 w;uniform sampler2D t;uniform float h,k;
void main(){vec3 d=normalize(w-cameraPosition),p=w;if(d.y<0.){vec3 q=cameraPosition-d*(cameraPosition.y/d.y);if(length(q.xz)<length(w.xz))p=q;}vec3 r=normalize(p-vec3(0.,h,0.));float lo=atan(r.x,-r.z);vec2 u=vec2(.5+lo/6.2831853,.5+asin(clamp(r.y,-1.,1.))/3.1415927);
vec2 gx=dFdx(u),gy=dFdy(u);gx.x-=floor(gx.x+.5);gy.x-=floor(gy.x+.5);vec3 c=textureGrad(t,u,gx*.6,gy*.6).rgb;c=pow(c,vec3(2.6));
// Boden weiter weg: scharfes Gras aus der Bildmitte wiederholen, Helligkeit vom echten Ort
float R=length(p.xz);if(d.y<0.&&p.y<.05&&R>2.){vec2 q=p.xz+.35*sin(p.zx*.9),m=abs(mod(q+1.7,6.8)-3.4)-1.7;vec3 f=normalize(vec3(m.x,-h,m.y));vec2 v=vec2(.5+atan(f.x,-f.z)/6.2831853,.5+asin(f.y)/3.1415927);float fw=length(fwidth(p.xz));vec3 a=pow(textureLod(t,v,clamp(log2(fw*260.),0.,6.)).rgb,vec3(2.6)),g=vec3(.0),b=pow(textureLod(t,u,3.5).rgb,vec3(2.6));for(int i=0;i<4;i++)g+=pow(textureLod(t,vec2(float(i)*.25+.1,.18),6.).rgb,vec3(2.6))*.25;c=mix(c,a*b/max(g,vec3(.001)),smoothstep(2.,3.4,R)*(1.-smoothstep(14.,28.,R)));}
gl_FragColor=vec4(c*6.*k,1.);}` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(48, 64, 40), mat); dome.renderOrder = -5; dome.frustumCulled = false;
  const sl = new THREE.DirectionalLight(0xffe2b8, 3.4); sl.position.set(-6.8, 5.6, 5); sl.castShadow = true; sl.shadow.mapSize.set(2048, 2048); Object.assign(sl.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: .5, far: 22 }); sl.shadow.bias = -.0004; sl.shadow.normalBias = .02; sl.shadow.radius = 5;
  const fl = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.ShadowMaterial({ opacity: .62 })); fl.rotation.x = -Math.PI / 2; fl.position.y = .004; fl.receiveShadow = true; wiese.add(sl, fl);
  new THREE.TextureLoader().load('./wiese.jpg', t => { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; mat.uniforms.t.value = t; const e = new THREE.Scene(); e.add(dome); wiese.environment = pm.fromScene(e, 0, .1, 100).texture; wiese.add(dome); hall = wiese; document.body.classList.add('wiese'); if (mode === 'menu') { hall.add(car.root); remirror(); } }, undefined, () => { });
}
let mirror = null;
function remirror() { if (mirror) studio.remove(mirror); mirror = null; if (hall === wiese) return; mirror = car.root.clone(); mirror.traverse(o => { o.castShadow = false; }); mirror.scale.y = -1; mirror.position.set(0, 0, 0); mirror.rotation.set(0, 0, 0); mirror.children.forEach(o => { if (o.renderOrder >= 3) o.visible = false; }); studio.add(mirror); }

// ---------- Rauch ----------
const SN = 420, smoke = (() => {
  const g = new THREE.BufferGeometry(), p = new Float32Array(SN * 3), a = new Float32Array(SN * 4), d = []; for (let i = 0; i < SN; i++) d.push({ l: 0 });
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 800 }, c: { value: new THREE.Color(1, 1, 1) }, lit: { value: new THREE.Color(1, 1, 1) } }, vertexShader: 'attribute vec4 a;uniform float h;varying vec4 v;void main(){v=a;vec4 m=viewMatrix*vec4(position+vec3(0.,a.x*.24,0.),1.);gl_Position=projectionMatrix*m;gl_PointSize=min(a.x*h/-m.z,900.);vec4 b=projectionMatrix*vec4(m.xy,min(m.z+a.x*1.1,-.4),1.);gl_Position.z=b.z/b.w*gl_Position.w;v.w=a.w;v.y=a.y*smoothstep(.6,3.,-m.z);}', fragmentShader: `uniform vec3 c,lit;varying vec4 v;
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(0.,1.,57.,58.)+i.x+i.y*57.)*43758.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
void main(){vec2 q=gl_PointCoord-.5;float s=sin(v.z),k=cos(v.z);q=mat2(k,-s,s,k)*q;float d=length(q);float w=n(q*5.+v.w*40.)*.6+n(q*11.+v.w*70.)*.4;float al=smoothstep(.5,.08,d+(w-.5)*.32)*v.y*(.55+w*.75)*smoothstep(1.,.62,gl_PointCoord.y);if(al<.003)discard;gl_FragColor=vec4(c*lit*(.72+w*.4-gl_PointCoord.y*.22),al);}` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 8; let ix = 0;
  return {
    o, m, clear() { d.forEach(q => q.l = 0); this.up(0); },
    emit(x, y, z, vx, vz, s, al) { const q = d[ix = (ix + 1) % SN]; Object.assign(q, { x, y: y + gy(x, z), z, vx, vz, vy: .5 + Math.random() * .7, s, al, l: 1, t: 1.5 + Math.random() * 1.3, r: Math.random() * 6, w: (Math.random() - .5) * 1.2, k: Math.random() }); },
    up(dt) { for (let i = 0; i < SN; i++) { const q = d[i]; if (q.l > 0) { q.l -= dt / q.t; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vx *= 1 - dt * 1.6; q.vz *= 1 - dt * 1.6; q.s += dt * 2.3; q.r += q.w * dt; } p[i * 3] = q.x || 0; p[i * 3 + 1] = q.y || 0; p[i * 3 + 2] = q.z || 0; const L = Math.max(0, q.l); a[i * 4] = q.s || 0; a[i * 4 + 1] = L > 0 ? q.al * Math.min(1, (1 - L) * 9) * Math.pow(L, 1.4) : 0; a[i * 4 + 2] = q.r || 0; a[i * 4 + 3] = q.k || 0; } g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true; }
  };
})();
// ---------- Reifenspuren ----------
const KN = 14000, skid = (() => {
  const g = new THREE.BufferGeometry(), p = new Float32Array(KN * 12), a = new Float32Array(KN * 4), e = new Float32Array(KN * 8), id = new Uint32Array(KN * 6); for (let i = 0; i < KN; i++) id.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1)); g.setAttribute('e', new THREE.BufferAttribute(e, 2)); g.setIndex(new THREE.BufferAttribute(id, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { c: { value: new THREE.Color(.012, .012, .013) }, snow: { value: 0 }, lit: { value: new THREE.Color(1, 1, 1) } }, vertexShader: 'attribute float a;attribute vec2 e;varying float v;varying vec2 u;void main(){v=a;u=e;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 c,lit;uniform float snow;varying float v;varying vec2 u;
float h(vec2 p){return fract(sin(dot(floor(p),vec2(127.1,311.7)))*43758.5453);}
void main(){float x=abs(u.x);if(snow>.5){float n=h(vec2(u.x*9.,u.y*22.));float tread=step(.5,fract(u.y*7.+x*1.6))*.5+.5;float groove=smoothstep(.70,.52,x);float ridge=smoothstep(.55,.74,x)*smoothstep(1.,.80,x);
vec3 k=mix(vec3(.30,.37,.50)*(.75+.35*tread),vec3(.40,.47,.60),smoothstep(.25,.6,x));float side=u.x>0.?1.15:.80;vec3 r=vec3(.93,.96,1.)*side*(.85+n*.25);vec3 o=mix(k,r,ridge/(ridge+groove+.001))*lit;gl_FragColor=vec4(o,max(groove*.85,ridge*(.55+n*.45))*v);}
else{float rib=.72+.28*step(.16,abs(fract(x*2.2)-.5));float n=.78+.22*h(vec2(u.x*14.,u.y*9.));gl_FragColor=vec4(c,v*smoothstep(1.,.78,x)*rib*n);}}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2; let ix = 0; const last = [];
  return { o, m, clear() { a.fill(0); g.attributes.a.needsUpdate = true; last.length = 0; }, lift(w) { last[w] = null; },
    add(w, x, z, al, W = .13) { const l = last[w]; if (!l) { last[w] = { x, z, al: 0, d: 0 }; return; } const dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz); if (d < (w > 3 ? .7 : .24)) return; if (d > 4) { last[w] = { x, z, al: 0, d: 0 }; return; } const nx = -dz / d * W, nz = dx / d * W, y = .018, Y0 = l.y ?? gy(l.x, l.z), Y1 = gy(x, z), i = ix = (ix + 1) % KN; const ax = l.nx ?? nx, az = l.nz ?? nz; p.set([l.x + ax, y + Y0, l.z + az, l.x - ax, y + Y0, l.z - az, x + nx, y + Y1, z + nz, x - nx, y + Y1, z - nz], i * 12); a.set([l.al, l.al, al, al], i * 4); const D = (l.d || 0) + d; e.set([1, l.d || 0, -1, l.d || 0, 1, D, -1, D], i * 8); last[w] = { x, z, al, nx, nz, y: Y1, d: D % 1000 }; g.attributes.e.needsUpdate = true; g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true; } };
})();

// ---------- Koerner: Schneebrocken, Kies, Funken ----------
const GN = 700, grit = (() => {
  const g = new THREE.BufferGeometry(), p = new Float32Array(GN * 3), a = new Float32Array(GN * 4), d = Array.from({ length: GN }, () => ({ l: 0 })); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 800 } }, vertexShader: 'attribute vec4 a;uniform float h;varying vec3 v;void main(){v=a.rgb;vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(a.a*h/-m.z,0.,40.);}', fragmentShader: 'varying vec3 v;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(v*(1.15-gl_PointCoord.y*.35),smoothstep(.5,.34,d));}' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 7; let ix = 0;
  return { o, m, emit(x, y, z, vx, vy, vz, s, c, t) { Object.assign(d[ix = (ix + 1) % GN], { x, y: y + gy(x, z), g: gy(x, z), z, vx, vy, vz, s, c, l: t }); }, clear() { d.forEach(q => q.l = 0); },
    up(dt) { for (let i = 0; i < GN; i++) { const q = d[i]; if (q.l > 0) { q.l -= dt; q.vy -= 9.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.g + .02) { q.y = q.g + .02; q.vy *= -.25; q.vx *= .5; q.vz *= .5; } p[i * 3] = q.x; p[i * 3 + 1] = q.y; p[i * 3 + 2] = q.z; a[i * 4] = q.c[0]; a[i * 4 + 1] = q.c[1]; a[i * 4 + 2] = q.c[2]; } a[i * 4 + 3] = q.l > 0 ? q.s * Math.min(1, q.l * 4) : 0; } g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true; } };
})();
// ---------- Rennen ----------
const ph = new CarPhysics(); let Bi = null; const gy = (x, z) => W && W.gy ? W.gy(x, z) : 0;
// Neigung der Strasse: Auto kippt mit, bergauf zieht es zurueck
function lean(k, p) { const R = k.root; if (mode === 'menu' || !W || !W.gy) { R.rotation.x = R.rotation.z = 0; return; } const s = Math.sin(p.h), c = Math.cos(p.h), f = gy(p.x + s * 1.35, p.z + c * 1.35), b = gy(p.x - s * 1.35, p.z - c * 1.35), l = gy(p.x + c * .8, p.z - s * .8), r = gy(p.x - c * .8, p.z + s * .8); R.rotation.order = 'YXZ'; R.position.y = (f + b) / 2; R.rotation.x = -Math.atan2(f - b, 2.7); R.rotation.z = Math.atan2(l - r, 1.6); }
let W = null, scene = null, sun, head, near = [], mode = 'menu', L = LEVELS[0], sky;
const G = {};
function load(level) {
  if (W) W.dispose(); L = level; W = buildWorld(level, save.set.gfx === 'fast' ? null : mir, Bi); const T = W.theme; scene = new THREE.Scene(); scene.add(W.group); if (save.set.gfx === 'fast') W.group.traverse(o => { if (o.isInstancedMesh && o.count > 300) o.count = o.count * .5 | 0; }); sky = makeSky(T); scene.add(sky);
  const es = new THREE.Scene(); es.add(makeSky(T)); const gr = new THREE.Mesh(new THREE.CircleGeometry(400, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(...T.ground).multiplyScalar(T.night ? .25 : .75) })); gr.rotation.x = -Math.PI / 2; gr.position.y = -2; es.add(gr);
  if (T.night) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, c = level.theme === 'city' ? [[1.0, .3, .5], [1, .65, .25], [.2, .75, 1]][i % 3] : [.9, .95, 1], b = new THREE.Mesh(new THREE.PlaneGeometry(26, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(5), side: THREE.DoubleSide })); b.position.set(Math.cos(a) * 60, 22, Math.sin(a) * 60); b.lookAt(0, 0, 0); es.add(b); }
  scene.environment = pm.fromScene(es, .01, 1, 1000).texture; R.toneMappingExposure = T.exp; scene.fog = new THREE.FogExp2(new THREE.Color(...T.fog), T.fogD);
  sun = new THREE.DirectionalLight(new THREE.Color(...T.sun), T.sunI); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 260 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .06; sun.shadow.radius = 2.4; atmo.mood(T, true); scene.add(sun, sun.target);
  head = null; near = [];
  if (T.night) { head = new THREE.SpotLight(0xe6f0ff, 260, 75, .52, .7, 1.5); scene.add(head, head.target); for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffffff, 0, 26, 1.6); near.push(l); scene.add(l); } }
  scene.add(smoke.o, skid.o, grit.o); skid.m.uniforms.snow.value = level.theme === 'snow' ? 1 : 0; skid.m.uniforms.lit.value.setRGB(.92, .92, .95); const day = T.night ? .35 : 1; smoke.m.uniforms.lit.value.setRGB(...T.hor.map((v, i) => T.night ? .30 : mix(v * .55, T.sun[i], .5) * .95));
  skid.m.uniforms.c.value.setRGB(...(level.theme === 'snow' ? [.22, .27, .34] : [.010, .010, .011])); bloom.strength = T.night ? .5 : .22; bloom.threshold = T.night ? .9 : 1.25;
  probe.reset(); mapBase = null; hideR = [W.road, W.ground, skid.o, car.glow].filter(Boolean); wetR = save.set.gfx !== 'fast' && (T.wet || level.theme === 'harbor');
}
// Umgebung laufend in einen Wuerfel aufnehmen, damit sie sich im Lack spiegelt
const probe = (() => { const rt = new THREE.WebGLCubeRenderTarget(save.set.gfx === 'high' ? 256 : 128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(.6, 700, rt); let f = 0, first = true; return { rt, reset() { f = 0; first = true; }, step(all) {
  if (!cc.coordinateSystem) { cc.coordinateSystem = R.coordinateSystem; cc.updateCoordinateSystem(); } const hid = [car.root, smoke.o, grit.o, skid.o, ...W.dim].filter(o => o.visible); hid.forEach(o => o.visible = false); const au = R.shadowMap.autoUpdate, tm = R.toneMapping; R.shadowMap.autoUpdate = false; R.toneMapping = THREE.NoToneMapping; if (f === 0 || all) { cc.position.set(ph.x, gy(ph.x, ph.z) + .95, ph.z); cc.updateMatrixWorld(true); }
  for (let k = 0; k < (all ? 6 : 1); k++) { rt.texture.generateMipmaps = f === 5; R.setRenderTarget(rt, f); R.clear(); R.render(scene, cc.children[f]); f = (f + 1) % 6; if (f === 0) { rt.texture.needsPMREMUpdate = true; if (first) { first = false; car.reflect(rt.texture); } } } R.setRenderTarget(null); R.shadowMap.autoUpdate = au; R.toneMapping = tm; hid.forEach(o => o.visible = true); } }; })(); let pf = 0;
const dmg = new Damage(); let dx = null;
// Anprall: Richtung ins Auto-System umrechnen, Schaden verbuchen, Fahrverhalten anpassen
function crash(wx, wz, v) { if (L.roam) return; const s = Math.sin(ph.h), c = Math.cos(ph.h), d = dmg.hit(wx * s + wz * c, wx * c - wz * s, v); if (d) limp(); if (d && !dmg.told && dmg.effect().all > .4) { dmg.told = true; say('Auto stark beschädigt', 1); } }
function limp() { const e = G.dm = dmg.effect(), b = G.base; ph.tune = { power: b.power * e.power, angle: b.angle * e.angle, rear: b.rear * e.rear }; ph.grip = b.grip * e.grip; }
let hideR = [], wetR = false, ev = null, opp = []; const COL = ['#1f6fd6', '#f2b705', '#36b34a', '#e84f9a', '#ff6a13'];
function rivalCar(id, i, e) { const boss = e.art === 'duell', c = { ...CARS[id].cfg, paint: boss ? '#101113' : COL[i], caliper: '#f2b705', glow: boss && W.theme.night ? '#ff2a1a' : '' }; const up = boss ? { breitbau: 1, fahrwerk: 2, fluegel: 2, auspuff: 2 } : i % 2 ? { fluegel: 1, fahrwerk: 1 } : {}; const k = createCar(c, id, up, true); k.soft = 1.2; return { car: k, id }; }
function restart() {
  pf = 0; probe.reset();
  skid.clear(); smoke.clear(); const tk = W.track, race = !!ev && ev.art, N = tk ? tk.N : 1, si = race ? (N - 4 - ev.cars.length * 4) : N - 3, p = tk ? tk.P[si % N] : { x: -110, z: -170, h: 0 }, side = race ? (ev.cars.length % 2 ? -2.3 : 2.3) : 0;
  grit.clear(); opp.forEach(o => { o.car.root.removeFromParent(); }); if (!race) opp = []; else if (!opp.length || opp.ev !== ev) { opp = ev.cars.map((id, i) => rivalCar(id, i, ev)); opp.ev = ev; } ph.reset(p.x + (p.nx || 0) * side, p.z + (p.nz || 0) * side, p.h);
  { const u = play === 'career' && (ev || L.roam) ? tuneOf(C.car, C.own[C.car].up) : null, s = save.set, wk = ev && ev.week; ph.grip = L.grip * (u ? u.grip : 1); ph.tune = u ? { power: u.power, angle: u.angle * +s.angle, rear: 1 } : wk ? { power: 1, angle: 1, rear: 1 } : { power: +s.power, angle: +s.angle, rear: +s.rear }; snd.tone = CARS[curId()].tone; snd.loud = 1 + (curUp().auspuff || 0) * .22; }
  dmg.reset(); G.base = { ...ph.tune, grip: ph.grip }; limp();
  opp.forEach((o, i) => { o.ai = new Rival(tk, ev.pace - (ev.art === 'duell' ? 0 : i * .013), L.grip, -4 - i * 4, i % 2 ? -2.3 : 2.3); o.car.settle(); scene.add(o.car.root); });
  Object.assign(G, { score: 0, chain: 0, mul: 1, idle: 0, best: 0, time: L.time || 0, prog: race ? si - N : 0, li: race ? si : 0, clock: 0, place: 1, laps: 0, count: L.free || L.roam ? 0 : 3.6, lastN: 9, over: false, zone: false, zoneT: 0, shake: 0, wrong: 0, stuck: 0, rpm: 900, gear: 1, hitT: 0, dir: 1, drifts: 0 });
  camInit = false; car.settle(); bumps.fill(0); scene.add(car.root); mode = 'race'; snd.scene(L.theme); $('menu').hidden = true; $('dlg').hidden = true; $('hud').hidden = false; $('combo').style.opacity = 0; W.zoneM.visible = !race; document.body.classList.toggle('race', !!race); const fr0 = !!(L.free || L.roam); $('time').hidden = $('bar').hidden = $('goal').hidden = fr0; $('dmg').hidden = !!L.roam; hud(true); if (fr0) say('Freie Fahrt', 1);
}
const say = (t, s) => { const m = $('msg'); m.textContent = t; m.className = 'it' + (s ? ' s' : ''); void m.offsetWidth; m.classList.add('on'); };

// ---------- Eingabe ----------
const K = {}, T = { l: 0, r: 0, g: 0, h: 0, b: 0 }; let steer = 0;
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && mode !== 'menu' && $('dlg').hidden) e.preventDefault();
  if (e.repeat) return; K[e.code] = 1; if (mode !== 'race' && mode !== 'pause') return;
  if (e.code === 'KeyC') camera(); if (e.code === 'KeyM') sound(); if (e.code === 'KeyR' && mode === 'race') respawn(); if (e.code === 'Escape' || e.code === 'KeyP') pause();
});
addEventListener('keyup', e => { K[e.code] = 0; }); addEventListener('blur', () => { for (const k in K) K[k] = 0; for (const k in T) T[k] = 0; if (mode === 'race' && !G.over) pause(); });
const touchOn = () => { document.body.classList.add('touch'); $('touch').hidden = false; $('keys').hidden = true; size(); };
for (const [id, k] of [['tl', 'l'], ['tr', 'r'], ['tg', 'g'], ['th', 'h'], ['tb', 'b']]) { const b = $(id); b.onpointerdown = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { } T[k] = 1; b.classList.add('on'); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { T[k] = 0; b.classList.remove('on'); }; b.oncontextmenu = e => e.preventDefault(); }
// Lenk-Schieber: Finger irgendwo links auflegen und seitwaerts ziehen
let padX = null, padId = null, pad0 = 0; { const p = $('pad'), kn = p.querySelector('b'), ax = e => rot ? e.clientY : e.clientX, mv = e => { padX = clamp((ax(e) - pad0) / 72, -1, 1); kn.style.transform = `translateX(${padX * 78}px)`; }, up = e => { if (e.pointerId !== padId) return; padId = null; padX = null; kn.style.transform = ''; };
  p.onpointerdown = e => { e.preventDefault(); padId = e.pointerId; try { p.setPointerCapture(padId); } catch (x) { } const r = p.querySelector('i').getBoundingClientRect(), m = rot ? (r.top + r.bottom) / 2 : (r.left + r.right) / 2; pad0 = Math.abs(ax(e) - m) < 110 ? m : ax(e); mv(e); }; p.onpointermove = e => { if (e.pointerId === padId) mv(e); }; p.onpointerup = p.onpointercancel = p.onlostpointercapture = up; }
// Lenkrad: Kranz fassen und drehen, 105 Grad sind voller Einschlag. Losgelassen folgt es den Raedern.
let whA = 0, whShow = 0; { const w = $('whl'); let last = 0, cx = 0, cy = 0; const an = e => Math.atan2(e.clientY - cy, e.clientX - cx), up = e => { if (e.pointerId !== padId) return; padId = null; padX = null; };
  w.onpointerdown = e => { e.preventDefault(); if (padId !== null) return; const r = w.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; padId = e.pointerId; try { w.setPointerCapture(padId); } catch (x) { } last = an(e); whA = clamp(whShow, -130, 130); padX = clamp(whA / 105, -1, 1); };
  w.onpointermove = e => { if (e.pointerId !== padId) return; const a = an(e); if (Math.hypot(e.clientX - cx, e.clientY - cy) > 16) whA = clamp(whA + wrap(a - last) * 57.3, -130, 130); last = a; padX = clamp(whA / 105, -1, 1); }; w.onpointerup = w.onpointercancel = w.onlostpointercapture = up; w.oncontextmenu = e => e.preventDefault(); }
function wheelTurn(dt) { if ($('whl').hidden) return; const t = padX !== null ? whA : clamp(-ph.steer / .6 * 105, -130, 130); whShow += (t - whShow) * (padX !== null ? 1 : Math.min(1, dt * 12)); $('whl').firstElementChild.style.transform = `rotate(${whShow.toFixed(1)}deg)`; }
let padWas = false;
function input(dt) {
  let s = (K.ArrowLeft || K.KeyA || T.l ? 1 : 0) - (K.ArrowRight || K.KeyD || T.r ? 1 : 0), g = K.ArrowUp || K.KeyW || T.g ? 1 : 0, b = K.ArrowDown || K.KeyS || T.b ? 1 : 0, h = !!(K.Space || T.h), an = false; if (padX !== null) { s = -Math.sign(padX) * Math.pow(Math.abs(padX), 1.25); an = true; }
  const p = [...(navigator.getGamepads?.() || [])].find(q => q && q.connected && q.mapping === 'standard'); if (p) { const x = p.axes[0]; if (Math.abs(x) > .12) { s = -Math.sign(x) * Math.pow((Math.abs(x) - .12) / .88, 1.4); an = true; } g = Math.max(g, p.buttons[7].value); b = Math.max(b, p.buttons[6].value); h = h || p.buttons[0].pressed || p.buttons[5].pressed; const st = p.buttons[9].pressed; if (st && !padWas) pause(); padWas = st; }
  steer += clamp(s - steer, -dt * (an ? 14 : s === 0 || s * steer < 0 ? 7.5 : 3.4), dt * (an ? 14 : s === 0 || s * steer < 0 ? 7.5 : 3.4));
  return { steer, throttle: g, brake: b, handbrake: h };
}
function respawn() { if (W.track) { const q = W.track.nearest(ph.x, ph.z); ph.reset(q.p.x, q.p.z, q.p.h); } else ph.reset(0, 0, 0); breakChain(1); camInit = false; }
function breakChain(f) { if (G.chain > 0) { const v = G.chain * f; G.score += v; if (f === 1) G.best = Math.max(G.best, v); if (v > 400 && !opp.length) say(f === 1 ? '+' + fmt(v) : 'Bande! Nur +' + fmt(v), 1); } G.chain = 0; G.mul = 1; G.idle = 0; }

// ---------- Simulation ----------
const DT = 1 / 120; let acc = 0; const inp = {};
function tick() {
  Object.assign(inp, G.over ? { steer: 0, throttle: 0, brake: 1, handbrake: false } : input(DT)); if (G.count > .6) { inp.brake = 0; const th = inp.throttle; G.count -= DT; G.rpm += ((th ? 6200 + Math.sin(G.count * 40) * 400 : 950) - G.rpm) * DT * 5; const n = Math.ceil(G.count - .6); if (n !== G.lastN) { G.lastN = n; if (n > 0) { say(n); snd.beep(440); } else { say('Los!'); snd.beep(880, .4); G.count = 0; } } return; }
  let q = null; if (W.track) { q = W.track.nearest(ph.x, ph.z); inp.offroad = Math.abs(q.off) > L.hw + .6 + (q.off > 0 ? q.p.eL || 0 : 0) && L.theme !== 'harbor' && L.theme !== 'city'; } else inp.offroad = false;
  if (!G.over && G.dm.all > 0) { const v = clamp(ph.speed / 12); inp.steer = clamp(inp.steer + G.dm.pull * v + Math.sin(performance.now() * .009) * G.dm.wobble * v, -1, 1); }
  if (G.over && ph.speed < .5) inp.brake = 0; ph.step(DT, inp); let hit = 0; if (W.gy) { const s = Math.sin(ph.h), c = Math.cos(ph.h), a = gy(ph.x + s, ph.z + c) - gy(ph.x - s, ph.z - c), b = gy(ph.x + c, ph.z - s) - gy(ph.x - c, ph.z + s); if (ph.speed > .3 || inp.throttle) { ph.vx -= a * 2.9 * DT; ph.vy -= b * 2.9 * DT; } if (W.cones.length) cones(); }
  if (q) { const s = Math.sign(q.off), rel = ph.h - q.p.h, ext = Math.abs(Math.sin(rel)) * 2.1 + Math.abs(Math.cos(rel)) * .95, over = Math.abs((ph.x - q.p.x) * q.p.nx + (ph.z - q.p.z) * q.p.nz) - (L.hw + 3.0 + (s > 0 ? q.p.eL || 0 : 0) - ext); if (over > 0) hit = ph.hit(-s * q.p.nx, -s * q.p.nz, over); }
  else {
    for (const [v, x, z] of [[ph.x - W.lim, -1, 0], [-ph.x - W.lim, 1, 0], [ph.z - W.lim, 0, -1], [-ph.z - W.lim, 0, 1]]) if (v > 0) hit = Math.max(hit, ph.hit(x, z, v));
    for (const b of W.solids) { const m = 1.5, x0 = b[0] - m, z0 = b[1] - m, x1 = b[2] + m, z1 = b[3] + m; if (ph.x > x0 && ph.x < x1 && ph.z > z0 && ph.z < z1) { const d = [ph.x - x0, x1 - ph.x, ph.z - z0, z1 - ph.z], i = d.indexOf(Math.min(...d)); hit = Math.max(hit, ph.hit(...[[-1, 0], [1, 0], [0, -1], [0, 1]][i], d[i])); } }
    cones();
  }
  G.hitT -= DT; if (hit > 1.5) { if (G.hitT < 0 && !G.over) { const s = q ? Math.sign(q.off) : 0; if (q) crash(q.p.nx * s, q.p.nz * s, hit); } if (G.hitT < 0) { car.kick((ph.slip > 0 ? 1 : -1) * Math.min(1.6, hit * .16), -Math.min(.7, hit * .06), Math.min(1.1, hit * .1)); if (hit > 3 && L.theme !== 'snow') for (let i = 0; i < 16; i++) spark(ph.x - (q ? q.p.nx * -Math.sign(q.off) : 0), ph.z - (q ? q.p.nz * -Math.sign(q.off) : 0)); if (hit > 3) navigator.vibrate?.(Math.min(120, hit * 12)); } G.shake = Math.min(1, hit * .08); if (G.hitT < 0) snd.thud(hit); if (hit > 4 && G.hitT < 0) breakChain(.5); G.hitT = .25; }
  if (opp.length) {
    G.clock += G.over ? 0 : DT; const goal = ev.laps * W.track.N, all = [...opp.map(o => o.ai), { s: G.prog, off: q.off, v: ph.speed }]; for (const o of opp) { o.ai.step(DT, all, G.prog, goal); const b = bump(ph, o.ai); if (b > .8) { G.shake = Math.min(1, b * .07); if (G.hitT < 0) { if (!G.over) { const rx = o.ai.x - ph.x, rz = o.ai.z - ph.z, back = rx * Math.sin(ph.h) + rz * Math.cos(ph.h) < 0; crash(rx, rz, b * (back ? .6 : .9)); } snd.thud(b); car.kick((Math.random() - .5) * b * .2, 0, b * .06); if (b > 3) for (let i = 0; i < 12; i++) spark((ph.x + o.ai.x) / 2, (ph.z + o.ai.z) / 2); } G.hitT = .25; } }
    if (!G.over) { G.place = 1 + opp.filter(o => o.ai.done || o.ai.s > G.prog).length; if (G.prog >= goal) finishRace(); }
  }
  if (G.over) return;
  // Punkte
  const sp = ph.speed, sa = Math.abs(ph.slip), fwd = ph.vx > 3; let prog = 1;
  if (q) { let di = q.i - G.li; const N = W.track.N; if (di < -N / 2) di += N; if (di > N / 2) di -= N; G.prog += di; G.li = q.i; const wx = Math.sin(ph.h) * ph.vx + Math.cos(ph.h) * ph.vy, wz = Math.cos(ph.h) * ph.vx - Math.sin(ph.h) * ph.vy; prog = (wx * q.p.tx + wz * q.p.tz) / (sp || 1); G.wrong = prog < -.3 && sp > 6 ? G.wrong + DT : 0; if (G.wrong > 1.4 && !L.roam) { say('Falsche Richtung', 1); G.wrong = -1.5; } if (G.prog >= (G.laps + 1) * N && !L.roam) { G.laps++; snd.cheer(); const b = 1000 * G.laps; if (opp.length) { if (G.laps < ev.laps) say(G.laps + 1 === ev.laps ? 'Letzte Runde' : 'Runde ' + (G.laps + 1), 1); } else { G.score += b; say(`Runde ${G.laps}  +${fmt(b)}`, 1); } snd.beep(660, .3); } }
  G.zone = !!q && W.track.zones.some(z => q.i >= z.a && q.i <= z.b && q.off > z.in - 1.1 && q.off < z.out + 1.1);
  G.near = false; if (q && sa > .3 && sp > 9) { const rel = ph.h - q.p.h, gap = L.hw + 3 + (q.off > 0 ? q.p.eL || 0 : 0) - Math.abs(q.off) - Math.abs(Math.sin(rel)) * 2.1 - Math.abs(Math.cos(rel)) * .95; G.near = gap < .95 && gap > .02; }
  if (fwd && sa > .17 && sp > 7 && prog > -.2) { const v = sp * Math.min(sa, 1) * 22 * DT * G.mul * (G.zone ? 2 : 1); G.chain += v * (G.near ? 1.5 : 1); G.mul = Math.min(5, G.mul + DT * (G.zone ? .6 : .35)); G.idle = 0; } else if (G.chain) { G.idle += DT; if (G.idle > 1.6) { breakChain(1); snd.beep(740, .18, .12); } }
  if (!L.free && !L.roam && !opp.length) { const o = G.time; G.time -= DT; if (G.time < 5 && Math.ceil(o) !== Math.ceil(G.time) && G.time > 0) snd.beep(520, .1); if (G.time <= 0) finish(); }
}
function cones() { const im = W.group.userData.cones; let ch = false; const s = Math.sin(ph.h), c = Math.cos(ph.h); for (const o of W.cones) { const dx = o.x - ph.x, dz = o.z - ph.z, f = dx * s + dz * c, l = dx * c - dz * s; if (Math.abs(f) < 2.45 && Math.abs(l) < 1.1 && o.y < .8) { const wx = s * ph.vx + c * ph.vy, wz = c * ph.vx - s * ph.vy; if (ph.speed > 1) { if (!o.on) { o.va = (Math.random() - .5) * 16; snd.thud(2.5); } o.on = true; o.vx = wx * 1.25 + (Math.random() - .5) * 3 + c * l * 2; o.vz = wz * 1.25 + (Math.random() - .5) * 3 - s * l * 2; o.vy = 2 + ph.speed * .12; } } if (o.on) { ch = true; o.vy -= 9.8 * DT; o.x += o.vx * DT; o.y += o.vy * DT; o.z += o.vz * DT; o.a += o.va * DT; if (o.y < 0) { o.y = 0; o.vy = Math.abs(o.vy) * .35; o.vx *= .8; o.vz *= .8; o.va *= .7; if (Math.hypot(o.vx, o.vz) < .4) { o.on = false; o.a = Math.PI / 2; } } o.m = true; } }
  if (ch) { const m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3(), S = new THREE.Vector3(1.25, 1.25, 1.25); for (const o of W.cones) if (o.m) { e.set(o.a, o.i, 0); im.setMatrixAt(o.i, m.compose(v.set(o.x, (o.g || 0) + o.y + Math.abs(Math.sin(o.a)) * .2, o.z), q.setFromEuler(e), S)); } im.instanceMatrix.needsUpdate = true; } }

const spark = (x, z) => grit.emit(x + (Math.random() - .5), .3 + Math.random() * .4, z + (Math.random() - .5), (Math.random() - .5) * 9, 1 + Math.random() * 4, (Math.random() - .5) * 9, .035, [6, 2.6 + Math.random() * 2, .6], .35 + Math.random() * .4);
const tm = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
function finishRace() {
  G.over = true; G.chain = 0; const pl = G.place, e = ev, first = pl === 1 && !C.won[e.id], pay = Math.round(e.prize * PAY[pl - 1] * (e.art === 'duell' && pl > 1 ? .25 : 1) * (pl === 1 && !first ? .6 : 1) / 10) * 10; C.money += pay; if (pl === 1) C.won[e.id] = 1; const bt = save.best['r' + e.id]; if (!bt || G.clock < bt) save.best['r' + e.id] = +G.clock.toFixed(2); store(); say(pl === 1 ? 'Sieg!' : pl + '. Platz'); snd.beep(pl === 1 ? 990 : 420, .6); if (pl === 1) snd.cheer();
  setTimeout(() => { if (mode !== 'race' || !G.over) return; mode = 'done'; snd.hush(); const duel = e.art === 'duell', fin = duel && pl === 1 && e.liga === LIGEN.length - 1, nx = first && duel && LIGEN[e.liga + 1];
    const txt = fin ? 'Du hast den Falken geschlagen. Mehr gibt es nicht zu gewinnen.' : nx ? `${e.boss} ist geschlagen. Die ${nx.name} ist offen.` : pl === 1 ? (first ? 'Erster Sieg in diesem Rennen, volle Prämie.' : 'Schon mal gewonnen, darum 60 % der Prämie.') : duel ? `${e.boss} war schneller. Tuning hilft.` : pl === 2 ? 'Knapp. Für den nächsten Schritt brauchst du den Sieg.' : 'Investier das Preisgeld ins Auto und versuch es nochmal.';
    dialog(`<h2 class="it">${pl === 1 ? (fin ? 'König!' : 'Sieg!') : pl + '. Platz'}</h2><div class="it big">+ ${fr(pay)}</div><p>${txt}</p><ul><li>Zeit<em>${tm(G.clock)}</em></li><li>Kontostand<em>${fr(C.money)}</em></li></ul><div class="row"><button class="btn main" data-a="${pl === 1 ? 'menu' : 'shop'}">${pl === 1 ? 'Weiter' : 'Zur Werkstatt'}</button><button class="btn" data-a="again">Nochmal</button>${pl === 1 ? '' : '<button class="btn" data-a="menu">Menü</button>'}</div>`); }, 1700);
}
function finish() { 
  breakChain(1); G.over = true; const st = [G.score >= L.goals[0], G.score >= L.goals[1], G.best >= L.combo], old = save.stars[L.id] || [], rec = G.score > (save.best[L.id] || 0); if (!st[0]) st[1] = st[2] = false;
  save.stars[L.id] = st.map((v, i) => v || !!old[i]); if (rec) save.best[L.id] = Math.round(G.score); store(); say('Zeit um!', 1); snd.beep(st[0] ? 990 : 300, .6);
  setTimeout(() => { if (mode !== 'race' || !G.over) return; mode = 'done'; snd.hush(); const i = LEVELS.indexOf(L), nx = LEVELS[i + 1], li = (ok, t, v) => `<li class="${ok ? 'ok' : ''}"><span>★</span>${t}<em>${v}</em></li>`;
    dialog(`<h2 class="it">${st[0] ? (nx ? 'Geschafft!' : 'Durchgespielt!') : 'Knapp daneben'}</h2><div class="it big">${fmt(G.score)}</div><p>${rec ? 'Neuer Rekord auf dieser Strecke.' : 'Dein Rekord: ' + fmt(save.best[L.id]) + '.'}</p><ul>${li(st[0], 'Level bestanden', fmt(L.goals[0]))}${li(st[1], 'Profi-Punktzahl', fmt(L.goals[1]))}${li(st[2], 'Bester Drift: ' + fmt(G.best), fmt(L.combo))}</ul><div class="row">${st[0] && nx ? '<button class="btn main" data-a="next">Nächstes Level</button>' : ''}<button class="btn ${st[0] && nx ? '' : 'main'}" data-a="again">Nochmal</button><button class="btn" data-a="menu">Menü</button></div>`); }, 1500);
}
function dialog(h) { $('dc').innerHTML = h; $('dlg').hidden = false; $('dc').querySelector('button')?.focus({ preventScroll: true }); }
$('dlg').onclick = e => { const a = e.target.dataset?.a; if (!a) return; if (a === 'resume') { $('dlg').hidden = true; mode = 'race'; last = 0; } if (a === 'again') restart(); if (a === 'menu') menu(); if (a === 'shop') { menu(); tab(1); gv = 'tuning'; show(); } if (a === 'los') { $('dlg').hidden = true; } if (a === 'duell') go(); if (a === 'next') { const n = LEVELS[LEVELS.indexOf(L) + 1]; drive(n); } };
function pause() { if (mode === 'pause') { $('dlg').hidden = true; mode = 'race'; return; } if (mode !== 'race' || G.over) return; mode = 'pause'; snd.hush(); dialog(`<h2 class="it">Pause</h2><p style="margin:8px 0 20px">${opp.length ? 'Geld gibt es nur für den Platz im Ziel, nicht fürs Driften. Eng durch die Kurve ist schneller als quer.' : L.free || L.roam ? 'Fahr einfach, wie du willst: keine Zeit, keine Gegner, kein Schaden. Oben auf dem Pass und unten im Tal hat es einen grossen Platz mit Pylonen.' : 'Drifte durch die gelben Zonen, dort zählt alles doppelt. Je länger der Drift, desto höher der Faktor.'}</p><div class="row"><button class="btn main" data-a="resume">Weiter</button><button class="btn" data-a="again">Neu starten</button><button class="btn" data-a="menu">Menü</button></div>`); }
const CAMS = ['Verfolger', 'Tief', 'Motorhaube']; function camera() { save.cam = (save.cam + 1) % 3; store(); say(CAMS[save.cam], 1); camInit = false; }
function sound() { save.sound = !save.sound; snd.set(save.sound); $('b-snd').textContent = save.sound ? 'Ton an' : 'Ton aus'; store(); }
$('b-cam').onclick = camera; $('b-snd').onclick = sound; $('b-pause').onclick = pause; $('b-snd').textContent = save.sound ? 'Ton an' : 'Ton aus';
for (const b of ['b-cam', 'b-snd']) $(b).addEventListener('click', e => e.currentTarget.blur());

// ---------- Kamera ----------
let camInit = false; const cp = new THREE.Vector3(), ct = new THREE.Vector3(); let ca = 0, fov = 58, camG = 0;
function chase(dt, t) {
  const sp = ph.speed, mv = ph.vx > 3 ? ph.h + ph.slip * .62 : ph.h, m = save.cam; if (!camInit) { ca = ph.h; fov = 58; } ca += wrap(mv - ca) * (camInit ? 1 - Math.exp(-dt * 5.5) : 1);
  const [D, Y, LY] = [[5.9, 2.0, .95], [4.7, 1.0, .72], [0, 0, 0]][m], tall = cam.aspect < .8 ? 1.35 : 1;
  if (m === 2) { const s = Math.sin(ph.h), c = Math.cos(ph.h); cam.position.set(ph.x + s * .55, 1.17, ph.z + c * .55); ct.set(ph.x + s * 12 + Math.sin(ca) * 3, .85, ph.z + c * 12 + Math.cos(ca) * 3); }
  else { const d = (D + sp * .022) * tall; cp.set(ph.x - Math.sin(ca) * d, Y * tall, ph.z - Math.cos(ca) * d); cam.position.copy(cp); ct.set(ph.x + Math.sin(ca) * 2.4, LY, ph.z + Math.cos(ca) * 2.4); }
  if (W.gy) { const s = Math.sin(ca), c = Math.cos(ca), g0 = gy(ph.x, ph.z), a = (gy(ph.x + s * 3, ph.z + c * 3) - gy(ph.x - s * 3, ph.z - c * 3)) / 6; camG = camInit ? camG + (a - camG) * Math.min(1, dt * 6) : a; const d = m === 2 ? .55 : -Math.hypot(cam.position.x - ph.x, cam.position.z - ph.z); cam.position.y += Math.max(g0 + camG * d * .85, m === 2 ? -1e9 : gy(cam.position.x, cam.position.z) - .9); ct.y += g0 + camG * (m === 2 ? 12 : 2.4); }
  fov += (56 + sp * .42 + (m === 2 ? 12 : 0) - fov) * (camInit ? Math.min(1, dt * 4) : 1); G.shake *= Math.exp(-dt * 6); const k = G.shake * .22 + sp * sp * .0000045; cam.position.x += Math.sin(t * 71) * k; cam.position.y += Math.sin(t * 93 + 1) * k; cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(ct); cam.rotateZ(clamp(car.sus.r * (m === 2 ? .75 : -.16), -.1, .1)); if (m === 2) { cam.rotateX(-car.sus.p * .8); cam.position.y += car.sus.y; } camInit = true;
}

// ---------- Anzeige ----------
let mx, sx, mapBase; const cvs = (id) => { const c = $(id), w = c.clientWidth || 170, h = c.clientHeight || 170, r = Math.min(2, devicePixelRatio || 1); c.width = w * r; c.height = h * r; const x = c.getContext('2d'); x.scale(r, r); x.w = w; x.h = h; return x; };
function sizeHud() { if ($('hud').hidden) return; dx = cvs('dmg'); dmg.dirty = true; mx = cvs('map'); sx = cvs('spd'); mapBase = null; }
const GR = [0, 13, 20, 28, 37, 47, 62];
function hud(force) {
  if (force) sizeHud(); $('score').textContent = fmt(G.score);
  if (!L.free && !L.roam) { const t = Math.max(0, G.time); $('time').textContent = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; $('time').className = 'it' + (t < 10 ? ' low' : ''); const tot = G.score + G.chain, g = L.goals, mxv = g[1]; $('bar').firstElementChild.style.width = clamp(tot / mxv) * 100 + '%'; if (force) { $('bar').querySelectorAll('s').forEach(e => e.remove()); const s = document.createElement('s'); s.style.left = g[0] / mxv * 100 + '%'; $('bar').append(s); } const n = tot < g[0] ? `Ziel: ${fmt(g[0])}` : tot < g[1] ? `Bestanden. Profi: ${fmt(g[1])}` : 'Profi erreicht'; if ($('goal').textContent !== n) $('goal').textContent = n; }
  if (opp.length) { const goal = ev.laps * W.track.N; $('score').innerHTML = `${G.place}.<small> von ${opp.length + 1}</small>`; $('time').textContent = tm(G.clock).slice(0, -1); $('time').className = 'it'; $('bar').firstElementChild.style.width = clamp(G.prog / goal) * 100 + '%'; $('bar').querySelectorAll('s').forEach(e => e.remove()); $('goal').textContent = ev.laps > 1 ? `Runde ${Math.min(ev.laps, Math.max(0, G.laps) + 1)} von ${ev.laps}` : ev.name; }
  const c = $('combo'); if (G.chain > 20 && !opp.length) { c.style.opacity = 1; $('cp').textContent = '+' + fmt(G.chain); $('cx').textContent = `×${G.mul.toFixed(1)}  ·  ${Math.round(Math.abs(ph.slip) * 57.3)}°${G.zone ? '  ·  Zone ×2' : ''}${G.near ? '  ·  Hauchdünn ×1.5' : ''}`; $('cu').style.transform = `scaleX(${1 - G.idle / 1.6})`; c.classList.toggle('zone', G.zone); } else c.style.opacity = 0;
  if (dx) dmg.draw(dx, curId(), .033);
  if (sx) { const x = sx, w = x.w, s = w / 210, cx = 105, cy = 104, a0 = 2.36, a1 = 6.98; x.save(); x.scale(s, s); x.clearRect(0, 0, 210, 180); x.lineCap = 'butt'; x.lineWidth = 13; x.strokeStyle = 'rgba(10,11,13,.5)'; x.beginPath(); x.arc(cx, cy, 88, a0, a1); x.stroke(); x.strokeStyle = 'rgba(230,60,35,.75)'; x.beginPath(); x.arc(cx, cy, 88, a0 + .86 * (a1 - a0), a1); x.stroke(); const f = clamp(G.rpm / 8000); x.strokeStyle = f > .86 ? '#ff6a4d' : '#fff'; x.beginPath(); x.arc(cx, cy, 88, a0, a0 + f * (a1 - a0)); x.stroke(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 5; x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = 'italic 800 70px "Barlow Condensed",sans-serif'; x.fillText(Math.round(ph.speed * 3.6), cx - 3, cy + 22); x.font = '600 19px "Barlow Condensed",sans-serif'; x.fillText('km/h', cx, cy + 45); x.font = '700 26px "Barlow Condensed",sans-serif'; x.fillText(ph.vx < -.5 ? 'R' : G.gear, cx, cy - 42); x.restore(); }
  if (mx) { const x = mx, w = x.w, h = x.h; if (!mapBase) { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const y = c.getContext('2d'); y.scale(2, 2); let b = [-L.size, -L.size, L.size, L.size]; if (W.track) { b = [1e9, 1e9, -1e9, -1e9]; for (const p of W.track.P) { b[0] = Math.min(b[0], p.x); b[1] = Math.min(b[1], p.z); b[2] = Math.max(b[2], p.x); b[3] = Math.max(b[3], p.z); } } const k = Math.min((w - 16) / (b[2] - b[0]), (h - 16) / (b[3] - b[1])), f = (px, pz) => [w / 2 - (px - (b[0] + b[2]) / 2) * k, h / 2 - (pz - (b[1] + b[3]) / 2) * k]; if (W.track) { const ln = (a, e, st, lw) => { y.strokeStyle = st; y.lineWidth = lw; y.beginPath(); for (let i = a; i <= e; i++) { const p = W.track.P[i % W.track.N]; y.lineTo(...f(p.x, p.z)); } y.stroke(); }; y.lineJoin = 'round'; ln(0, W.track.N, 'rgba(10,11,13,.6)', 9); ln(0, W.track.N, '#fff', 4); W.track.zones.forEach(z => ln(z.a, z.b, '#ffd23a', 4)); } else { y.fillStyle = 'rgba(10,11,13,.45)'; y.fillRect(4, 4, w - 8, h - 8); y.fillStyle = '#e8e5dc'; for (const s of W.solids) { const p = f(s[2], s[3]), q = f(s[0], s[1]); y.fillRect(p[0], p[1], q[0] - p[0], q[1] - p[1]); } } mapBase = { c, f }; } x.clearRect(0, 0, w, h); x.drawImage(mapBase.c, 0, 0, w, h); for (const o of opp) { const [a, b] = mapBase.f(o.ai.x, o.ai.z); x.fillStyle = ev.art === 'duell' ? '#17181a' : COL[opp.indexOf(o)]; x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.arc(a, b, 4.5, 0, 7); x.fill(); x.stroke(); } const [a, b] = mapBase.f(ph.x, ph.z); x.save(); x.translate(a, b); x.rotate(-ph.h); x.fillStyle = curCfg().paint; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -9); x.lineTo(6, 7); x.lineTo(-6, 7); x.closePath(); x.fill(); x.stroke(); x.restore(); }
}

// ---------- Bild fuer Bild ----------
const bumps = [0, 0, 0, 0], V = new THREE.Vector3(); let last = 0, em = 0, gm = 0, slow = 0, orbit = -.62, drag = null, idleO = 0, aim = null, gz = 0, hudT = 0;
function effects(dt, t) {
  const sp = ph.speed, s = Math.sin(ph.h), c = Math.cos(ph.h), sl = Math.max(ph.sliding * clamp(sp / 9), ph.spin * .8, inp.handbrake && sp > 4 ? .8 : 0), snowy = L.theme === 'snow';
  const at = (l, f) => [ph.x + s * f + c * l, ph.z + c * f - s * l];
  for (let i = 0; i < 4; i++) { const r = i < 2, l = i % 2 ? -.83 : .83, k = snowy ? (sp > .5 ? .72 + sl * .28 : 0) : r ? Math.max(sl, inp.brake && sp > 9 ? .45 : 0) : Math.max(clamp(ph.sliding * clamp(sp / 14) - .35) * .8, inp.brake && sp > 9 ? .4 : 0); if (k > .12) { const [x, z] = at(l, r ? -1.32 : 1.38); skid.add(i, x, z, snowy ? k : Math.min(.86, k * .95) * (W.theme.wet ? .5 : 1), snowy ? .23 + sl * .10 : r ? .16 : .125); } else skid.lift(i); }
  if (sl > .15) { em += dt * (30 + sl * 95) * (W.theme.wet ? .6 : 1); while (em > 1) { em--; const [x, z] = at(Math.random() > .5 ? .83 : -.83, -1.4 - Math.random() * .4), wx = (s * ph.vx + c * ph.vy) * .22, wz = (c * ph.vx - s * ph.vy) * .22; smoke.emit(x + (Math.random() - .5) * .3, .18, z + (Math.random() - .5) * .3, wx + (Math.random() - .5) * 1.6, wz + (Math.random() - .5) * 1.6, .5 + Math.random() * .5, .34 * Math.min(1, sl + .15)); } }
  // Schneefontaenen, Kies und Gischt
  const dirt = L.theme === 'desert' ? [.62, .30, .15] : [.30, .26, .16], loose = snowy || G.rum > .1 && L.theme !== 'city' && L.theme !== 'harbor' && L.theme !== 'stadium', wx = s * ph.vx + c * ph.vy, wz = c * ph.vx - s * ph.vy;
  if (loose && sp > 3) { gm += dt * (snowy ? 40 + sl * 260 + sp * 3 : 90 * clamp(sp / 14)); while (gm > 1) { gm--; const [x, z] = at(Math.random() > .5 ? .83 : -.83, Math.random() > .3 ? -1.5 : 1.2), out = 1 + sl * 3.5, sg = -Math.sign(ph.slip || 1); grit.emit(x, .08, z, wx * .35 + c * sg * Math.random() * out * 1.6 + (Math.random() - .5) * 2, 1 + Math.random() * (1.6 + sl * 3.4), wz * .35 - s * sg * Math.random() * out * 1.6 + (Math.random() - .5) * 2, snowy ? .03 + Math.random() * .075 : .02 + Math.random() * .04, snowy ? [.80, .85, .93] : dirt, .5 + Math.random() * .6); } }
  if (W.theme.wet && sp > 9) { em += dt * sp * 1.6; }
  if (G.dm.smoke > 0 && Math.random() < dt * (8 + G.dm.smoke * 34)) { const [x, z] = at((Math.random() - .5) * .8, 1.7); smoke.emit(x, .9, z, wx * .5, wz * .5, .28, .14 + G.dm.smoke * .20); }
  // Der Schrottkarre raucht der Motor
  if ((car.id === 'rost' || car.id === 'kiste') && play === 'career' && Math.random() < dt * 9) { const [x, z] = at((Math.random() - .5) * .5, 1.6); smoke.emit(x, .95, z, wx * .55, wz * .55, .22, .16); }
  opp.forEach((o, n) => { const a = o.ai, S = Math.sin(a.h), K = Math.cos(a.h), near = (a.x - ph.x) ** 2 + (a.z - ph.z) ** 2 < 6400; if (!near) { for (let i = 0; i < 2; i++) skid.lift(4 + n * 2 + i); return; } const sk = Math.abs(a.slip); for (let i = 0; i < 2; i++) { const l = i ? -.8 : .8, x = a.x - S * 1.32 + K * l, z = a.z - K * 1.32 - S * l; if (snowy || sk > .2) skid.add(4 + n * 2 + i, x, z, snowy ? .75 : clamp(sk * 1.6, 0, .6), snowy ? .24 : .15); else skid.lift(4 + n * 2 + i); if (a.v > 6 && Math.random() < dt * (snowy ? 22 : sk > .22 ? 14 : 0)) { smoke.emit(x, .18, z, S * a.v * .3, K * a.v * .3, .5, .22); if (snowy) grit.emit(x, .1, z, S * a.v * .4 + (Math.random() - .5) * 3, 1 + Math.random() * 2, K * a.v * .4 + (Math.random() - .5) * 3, .05, [.8, .85, .93], .6); } } });
  grit.up(dt); smoke.up(dt);
  const g = GR.findIndex(v => v > Math.abs(sp)); const ng = Math.max(1, g < 0 ? 6 : g); if (ng !== G.gear) { if (ng > G.gear && inp.throttle) { ph.cut = .13; snd.shift(); car.kick(0, .22, 0); } G.gear = ng; } const lo = GR[G.gear - 1], hi = GR[G.gear], tr = 1800 + (G.gear === 1 ? sp / hi : .45 + .55 * (sp - lo) / (hi - lo)) * 4900 + ph.spin * 1500 + (inp.throttle ? 250 : 0); if (!(G.count > .6)) G.rpm += (Math.min(7900, tr) - G.rpm) * Math.min(1, dt * 10);
  // Unebenheiten pro Rad: Belag, Randstein, Dreck
  const q = W.track ? W.track.nearest(ph.x, ph.z) : null; let rum = 0;
  for (let i = 0; i < 4; i++) { const [x, z] = at(i % 2 ? -.83 : .83, i < 2 ? 1.38 : -1.32), a = Math.abs(sp) > .4 ? 1 : 0; let y = (Math.sin(x * 1.9 + z * 1.3) + Math.sin(x * .83 - z * 2.3) * .8) * (snowy ? .013 : L.theme === 'desert' || L.free ? .0085 : .0055);
    if (q) { const o = Math.abs((x - q.p.x) * q.p.nx + (z - q.p.z) * q.p.nz) - L.hw, kerb = o > -.1 && o < 1.1 && W.track.zones.some(k => q.i >= k.a - 5 && q.i <= k.b + 6); if (kerb) { y += .024 + (Math.sin((q.i + ((x - q.p.x) * q.p.tx + (z - q.p.z) * q.p.tz) / 2) * 9.5) > 0 ? .016 : -.004); rum += .25; } else if (o > .9) { y += (Math.sin(x * 5.1) + Math.sin(z * 4.7)) * .013; rum += .14; } } bumps[i] = y * (.4 + .6 * a); }
  opp.forEach(o => o.car.suspend(o.ai, dt, [0, 1, 2, 3].map(i => (Math.sin(o.ai.x * 1.9 + i) + Math.sin(o.ai.z * 2.3 - i)) * .007)));
  car.suspend(ph, dt, bumps); G.rum = rum * clamp(sp / 8); if (rum) G.shake = Math.max(G.shake, .07 * rum);
  snd.update(G.rpm, inp.throttle || 0, sl, sp, G.rum, snowy ? 'snow' : W.theme.wet ? 'wet' : 'dry');
}
function frame(now) {
  requestAnimationFrame(frame); const t = now / 1000; let dt = last ? Math.min(.05, (now - last) / 1000) : .016; const raw = last ? now - last : 16; last = now;
  if (mode === 'menu') {
    if (drag === null) { if (aim !== null) orbit += wrap(aim - orbit) * Math.min(1, dt * 4); else { idleO += dt; if (idleO > 1.5) orbit -= dt * .12; } } atmo.enabled = false; R.toneMappingExposure = hall === wiese ? 1.22 : .92; bloom.strength = .1; bloom.threshold = 1.3;
    const tall = cam.aspect < .9, wide = !document.body.classList.contains('narrow'), d = (tall ? 11.5 : 7.4) + gz * (SH < 520 ? 1.5 : 1.0); gz += ((inGa ? 1 : 0) - gz) * Math.min(1, dt * 6); cam.fov = 34; { const f = hall === wiese; cam.position.set(Math.sin(orbit) * d, f ? 1.12 : 1.55, Math.cos(orbit) * d); cam.lookAt(0, f ? .62 : .5, 0); } if (wide) cam.setViewOffset(SW, SH, -Math.min(200, SW * .15), (SH < 520 ? SH * .04 : 0) + gz * SH * (SH < 520 ? .15 : .17), SW, SH); else cam.setViewOffset(SW, SH, 0, SH * .19, SW, SH); cam.updateProjectionMatrix(); rp.scene = hall; car.fahrer.visible = hall !== wiese; car.suspend(ph, dt, bumps); car.pose(ph, 0, false); car.wheels.forEach(w => { if (w.f) w.pivot.rotation.y = .38; });
  } else {
    car.fahrer.visible = true; if (cam.view) cam.clearViewOffset(); atmo.enabled = save.set.gfx !== 'fast'; atmo.mFog.uniforms.t.value = t; atmo.mMix.uniforms.spd.value = mode === 'race' ? clamp((ph.speed - 14) / 34) : 0; R.toneMappingExposure = W.theme.exp; bloom.strength = W.theme.night ? .5 : .22; bloom.threshold = W.theme.night ? .9 : 1.25;
    if (mode === 'race') { acc += dt; while (acc >= DT) { tick(); acc -= DT; if (mode !== 'race') break; } effects(dt, t); chase(dt, t); wheelTurn(dt); hudT += dt; if (hudT > .033) { hudT = 0; hud(); } }
    else if (mode === 'done') { const a = t * .25; cam.position.set(ph.x + Math.sin(a) * 6.4, 1.5, ph.z + Math.cos(a) * 6.4); cam.fov = 45; cam.updateProjectionMatrix(); cam.lookAt(ph.x, .6, ph.z); smoke.up(dt); }
    car.pose(ph, mode === 'race' ? Math.sin(t * 57) * (.45 + (G.rpm || 900) / 9000) : 0, inp.brake > 0 || inp.handbrake); lean(car, ph); opp.forEach(o => o.car.pose(o.ai, 0, o.ai.ax < -3)); if (frei) { cam.position.set(frei[0], frei[1] + (frei[1] < 20 ? gy(frei[0], frei[2]) : 0), frei[2]); cam.lookAt(frei[3], frei[4] + (frei[1] < 20 ? gy(frei[0], frei[2]) : 0), frei[5]); } sky.position.copy(cam.position); sky.material.uniforms.time.value = t; W.update(t, cam);
    const d = W.theme.sunDir; V.set(...d).normalize(); const gx = Math.round((ph.x + Math.sin(ca) * 22) / 2) * 2, gz = Math.round((ph.z + Math.cos(ca) * 22) / 2) * 2; const g0 = Math.round(gy(ph.x, ph.z)); sun.target.position.set(gx, g0, gz); sun.position.set(gx + V.x * 130, g0 + V.y * 130, gz + V.z * 130);
    if (head) { const s = Math.sin(ph.h), c = Math.cos(ph.h); head.position.set(ph.x + s * 2.3, .75, ph.z + c * 2.3); head.target.position.set(ph.x + s * 20, 0, ph.z + c * 20); const l = W.lamps.map(o => [(o.x - ph.x) ** 2 + (o.z - ph.z) ** 2, o]).sort((a, b) => a[0] - b[0]); near.forEach((p, i) => { const q = l[i]; if (!q) return; p.position.set(q[1].x, q[1].y, q[1].z); p.color.set(q[1].color); p.intensity = 130 * clamp(1 - Math.sqrt(q[0]) / 34); }); }
    rp.scene = scene; if (save.set.gfx !== 'fast' && ratio > .9 && mode !== 'pause') { cam.updateMatrixWorld(); if (pf++ === 0) { R.shadowMap.needsUpdate = true; probe.step(true); } else if (pf % 4 === 0) probe.step(false); } if (wetR) { cam.updateMatrixWorld(); const sh = car.shadow.visible; car.shadow.visible = false; mir.render(R, scene, cam, hideR); car.shadow.visible = sh; }
  }
  grit.m.uniforms.h.value = smoke.m.uniforms.h.value = SH * ratio / (2 * Math.tan(cam.fov * Math.PI / 360)); comp.render();
  // Bei schwacher Grafikkarte Aufloesung senken
  if (save.set.gfx === 'auto' && mode !== 'pause' && raw < 400) { slow = slow * .97 + raw * .03; if (slow > 27 && ratio > .7 && t - lastQ > 2.5 && !window.__noq) { if (wetR && ratio < 1.3 && L.theme === 'harbor') { wetR = false; mir.rt.clear?.(R, true, true, false); } ratio = Math.max(.7, ratio * .8); lastQ = t; size(); if (ratio < 1 && sun && sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; } } }
}
let lastQ = 0;

// ---------- Menue ----------
let inPa = false, evSel = EVENTS.find(e => evOpen(e) && !C.won[e.id]) || EVENTS[EVENTS.length - 1];
function career() {
  $('p-ca').innerHTML = LIGEN.map((g, i) => { const o = ligaOpen(i), l = levelOf(g.track); return `<div class="lh${o ? '' : ' off'}"><b class="it">${g.name}</b><span>${o ? l.name : `Erst ${LIGEN[i - 1].boss} schlagen`}</span></div>` + (o ? g.events.map(e => { const k = evOpen(e), w = C.won[e.id]; return `<button class="lv ev" data-e="${e.id}" ${k ? '' : 'disabled'} aria-pressed="${evSel === e}">${shape(l)}<span><b class="it">${e.name}</b><small>${k ? `${e.cars.length + 1} Autos, ${e.laps > 1 ? e.laps + ' Runden' : '1 Runde'}, Sieg ${fr(e.prize * (w ? .6 : 1))}` : 'Erst beide Rennen gewinnen'}</small></span><span class="st">${w ? '★' : '<i>★</i>'}</span></button>`; }).join('') : ''); }).join('');
}
const shape = l => { if (l.free) return '<svg viewBox="0 0 62 52" fill="none" stroke="currentColor" stroke-width="3.5"><path d="M10 10h42v32H10z"/><circle cx="31" cy="26" r="8"/></svg>'; const t = l._t ||= buildTrack(l.pts, l.hw), X = t.P.map(p => -p.x), Z = t.P.map(p => -p.z), a = Math.min(...X), b = Math.min(...Z), k = Math.min(56 / (Math.max(...X) - a), 46 / (Math.max(...Z) - b)); return `<svg viewBox="0 0 62 52" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"><path d="M${t.P.filter((_, i) => i % 3 === 0).map((p, i) => `${((-p.x - a) * k + 3).toFixed(1)} ${((-p.z - b) * k + 3).toFixed(1)}`).join('L')}Z"/></svg>`; };
$('p-ca').onclick = e => { const b = e.target.closest('.ev'); if (!b || b.disabled) return; evSel = EVENTS.find(x => x.id === b.dataset.e); const y = $('p-ca').scrollTop; career(); info(); $('p-ca').scrollTop = y; };
// Werkstatt: Autos kaufen und tunen
const ST = [['Leistung', 'power', .6, 1.5], ['Haftung', 'grip', .8, 1.26], ['Lenkung', 'angle', .9, 1.18]];
const bar = (n, v, w, a, b) => { const p = x => Math.round(clamp((x - a) / (b - a), .04) * 100), d = p(w) - p(v); return `<div class="br"><span>${n}</span><i><u style="width:${p(Math.min(v, w))}%"></u>${d ? `<u class="${d > 0 ? 'up' : 'dn'}" style="left:${p(Math.min(v, w))}%;width:${Math.abs(d)}%"></u>` : ''}</i><b>${p(w)}</b></div>`; };
const EFF = { motor: 'Mehr Leistung', reifen: 'Mehr Haftung', fahrwerk: 'Tiefer, straffer, lenkt weiter ein', auspuff: 'Lauter, etwas mehr Leistung', breitbau: 'Backen über den Rädern, breitere Spur', fluegel: 'Mehr Anpressdruck am Heck' }, VIEW = { motor: -2.6, reifen: -1.35, fahrwerk: -1.571, auspuff: -2.75, breitbau: -.75, fluegel: -2.45 };
function shop() {
  const nav = `<div class="gn">${[['autos', 'Autos'], ['tuning', 'Tuning'], ['lack', 'Lack']].map(([k, n]) => `<button data-gv="${k}" aria-pressed="${gv === k}">${n}</button>`).join('')}</div>`;
  if (gv === 'autos') return nav + Object.entries(CARS).map(([id, c]) => `<button class="ca" data-pv="${id}" aria-pressed="${curId() === id}"><i style="background:${(own(id)?.cfg || c.cfg).paint}"></i><span><b class="it">${c.name}</b><small>${c.jahr}</small></span><em>${C.car === id ? 'Fährst du' : own(id) ? 'Gehört dir' : fr(c.price)}</em></button>`).join('');
  if (gv === 'tuning') return nav + Object.entries(PARTS).filter(([k]) => k !== 'auspuff' || CARS[C.car].tone > .6).map(([k, p]) => { const n = own(C.car).up[k] || 0, mx = p.steps.length - 1; return `<button class="ca tu" data-pt="${k}" aria-pressed="${pt === k}"><span><b>${p.name}</b><small>${n < mx ? 'Als Nächstes: ' + p.steps[n + 1] : 'Fertig ausgebaut: ' + p.steps[n]}</small><q>${p.steps.slice(1).map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</q></span><em>${n < mx ? fr(partPrice(C.car, k, n)) : 'Voll'}</em></button>`; }).join('');
  return nav;
}
function buy() { const y = $('p-ga').scrollTop;
  if (gv === 'autos') { const id = curId(); if (own(id)) C.car = id; else { if (C.money < CARS[id].price) return; C.money -= CARS[id].price; C.own[id] = { up: {}, cfg: { ...CARS[id].cfg } }; C.car = id; snd.start(); snd.beep(990, .4); } pv = null; }
  else if (gv === 'tuning' && pt) { const o = own(C.car), n = o.up[pt] || 0, p = partPrice(C.car, pt, n); if (n >= PARTS[pt].steps.length - 1 || C.money < p) return; C.money -= p; o.up[pt] = n + 1; snd.start(); snd.pop(1); }
  store(); show(); $('p-ga').scrollTop = y; car.kick(.7, -.5, .8); }
// Beschriftung und Knopf unten rechts, je nach Ansicht
function info() {
  document.body.classList.toggle('ga', inGa);
  $('money').textContent = fr(C.money); const id = curId(), c = CARS[id], base = tuneOf(id, own(id)?.up || {}), now = tuneOf(id, curUp()), ref = prev() ? tuneOf(C.car, own(C.car).up) : base, go = $('go'), G = $('goals'); go.disabled = false; $('go').hidden = false; const head = `<div class="cn"><h2 class="it">${c.name}</h2><small>${c.jahr}</small></div>`;
  if (inPa) { G.innerHTML = head + '<p>Fahr mit deinem Auto, so lange du willst.</p>'; go.textContent = 'Auf den Pass'; $('p-pa').innerHTML = `<div class="lh"><b class="it">Bergpass</b><span>Freie Fahrt</span></div><div class="ps">${shape(PASS)}<p>Zehn Kehren hinauf, am Hotel vorbei, über die Passhöhe und wieder ins Tal.</p><p>Keine Zeit, keine Gegner, kein Schaden.</p></div>`; return; }
  if (!inGa) { const e = evSel, u = base, st = e.pace / Math.sqrt(u.grip) * (1 + Math.max(0, .95 - u.power) * .12), t = st < .73 ? 'gut machbar' : st < .79 ? 'offen' : st < .84 ? 'schwer' : st < .90 ? 'sehr schwer' : 'fast unmöglich'; G.innerHTML = head + `<p>Mit diesem Auto: ${t}</p>`; go.textContent = e.art === 'duell' ? 'Herausfordern' : 'Rennen fahren'; return; }
  const bars = `<div class="bs">${ST.map(([n, k, a, b]) => bar(n, ref[k], now[k], a, b)).join('')}</div>`;
  if (gv === 'autos') { G.innerHTML = head + `<p>${c.text}</p>` + bars; if (C.car === id) go.hidden = true; else if (own(id)) go.textContent = 'Nehmen'; else { go.textContent = C.money < c.price ? `Es fehlen ${fr(c.price - C.money)}` : `Kaufen für ${fr(c.price)}`; go.disabled = C.money < c.price; } }
  else if (gv === 'tuning') { const n = pt ? own(C.car).up[pt] || 0 : 0, full = pt && n >= PARTS[pt].steps.length - 1; G.innerHTML = (pt ? `<div class="cn"><h2 class="it">${full ? PARTS[pt].steps[n] : PARTS[pt].steps[n + 1]}</h2></div><p>${EFF[pt]}</p>` : head + '<p>Tipp ein Teil an, dann siehst du es am Auto.</p>') + bars; if (!pt) go.hidden = true; else if (full) { go.textContent = 'Fertig ausgebaut'; go.disabled = true; } else { const p = partPrice(C.car, pt, n); go.textContent = C.money < p ? `Es fehlen ${fr(p - C.money)}` : `Einbauen für ${fr(p)}`; go.disabled = C.money < p; } }
  else { G.innerHTML = head + '<p>Umlackieren kostet nichts.</p>'; go.hidden = true; }
}
// Halle neu einrichten
function show() { myCar(); look(); remirror(); garage(); career(); info(); }
const OPT = [
  ['paint', 'Lackierung', ['#d8210f', '#f2b705', '#ff6a13', '#1f6fd6', '#0b2a6b', '#0f7a4a', '#7a1fa8', '#e84f9a', '#eceae4', '#8c9094', '#101113'], 1], ['finish', 'Oberfläche', FINISH], ['roof', 'Dach und Spiegel', ['paint', '#0b0b0c', '#eceae4', '#d8210f', '#1f6fd6']], ['stripe', 'Rennstreifen', ['', '#ffffff', '#101113', '#f2b705', '#d8210f', '#1f6fd6'], 1],
  ['rimStyle', 'Felgen', RIMS], ['rim', 'Felgenfarbe', ['#c9ccd0', '#8d9094', '#1b1c1e', '#b88a2c', '#7a4a22', '#eceae4', '#d8210f'], 1], ['caliper', 'Bremssättel', ['#f2b705', '#d8210f', '#1f6fd6', '#36b34a', '#111214', '#eceae4']],
  ['smoke', 'Reifenrauch', ['#ffffff', '#ff5a4a', '#5aa0ff', '#ffc83a', '#6fe07a', '#d078ff'], 1], ['glow', 'Unterbodenlicht', ['', '#ffffff', '#ff2a1a', '#1f8bff', '#23e06a', '#b03cff'], 1], ['wing', 'Heckflügel', { true: 'Gross', false: 'Dezent' }]];
function garage() {
  $('p-ga').innerHTML = shop() + OPT.filter(([k]) => gv === 'lack' && k !== 'wing').map(([k, t, v, free]) => { const cur = curCfg()[k]; if (Array.isArray(v) && k !== 'rimStyle') return `<div class="opt"><h3>${t}</h3><div class="sw">${v.map(c => `<button data-k="${k}" data-v="${c}" aria-label="${c === '' ? 'Aus' : c === 'paint' ? 'Wie Lack' : c}" aria-pressed="${cur === c}" style="background:${c === '' ? '#e3e0d9' : c === 'paint' ? curCfg().paint : c}">${c === '' ? 'Aus' : ''}</button>`).join('')}${free ? `<label class="${v.includes(cur) ? '' : 'on'}" title="Eigene Farbe"><input type="color" id="own-${k}" aria-label="${t}: eigene Farbe" data-k="${k}" value="${cur || '#ffffff'}"></label>` : ''}</div></div>`; return `<div class="opt"><h3>${t}</h3><div class="ch">${Object.entries(v).map(([i, n]) => `<button data-k="${k}" data-v="${i}" aria-pressed="${String(cur) === i}">${n}</button>`).join('')}</div></div>`; }).join('');
}
function setCar(k, v, redraw = true) { curCfg()[k] = k === 'rimStyle' ? +v : k === 'wing' ? String(v) === 'true' : v; car.apply(curCfg()); look(); if (redraw) { const y = $('p-ga').scrollTop; garage(); $('p-ga').scrollTop = y; } if (['rimStyle', 'wing', 'stripe'].includes(k)) remirror(); store(); }
function look() { const c = new THREE.Color(curCfg().paint), l = c.r * .21 + c.g * .72 + c.b * .07, s = document.documentElement.style; s.setProperty('--acc', curCfg().paint); s.setProperty('--on', l > .26 ? '#17181a' : '#fff'); smoke.m.uniforms.c.value.set(curCfg().smoke); }
$('p-ga').onclick = e => { const b = e.target.closest('button'); if (!b) return; const D = b.dataset, y = $('p-ga').scrollTop; if (D.gv) { gv = D.gv; pv = pt = null; aim = null; show(); $('p-ga').scrollTop = 0; } else if (D.pv) { pv = D.pv; show(); $('p-ga').scrollTop = y; car.kick(.5, -.3, .5); } else if (D.pt) { pt = D.pt; aim = VIEW[pt]; show(); $('p-ga').scrollTop = y; car.kick(.3, -.2, .4); } else setCar(b.dataset.k, b.dataset.v); }; $('p-ga').oninput = e => { if (e.target.type === 'color') setCar(e.target.dataset.k, e.target.value, false); }; $('p-ga').onchange = e => { if (e.target.type === 'color') garage(); };
const SET = [['ctl', 'Lenkung am Handy', { wheel: 'Lenkrad', pad: 'Schieber', btn: 'Zwei Tasten' }], ['soft', 'Federung', { '.6': 'Hart', '1.0': 'Normal', '1.3': 'Weich', '1.7': 'Schaukelt' }], ['angle', 'Lenkeinschlag', { '.88': 'Klein', '1.0': 'Normal', '1.15': 'Gross' }], ['gfx', 'Grafik', { auto: 'Automatisch', high: 'Schön', fast: 'Flüssig' }]];
function settings() { $('p-se').innerHTML = SET.map(([k, t, v]) => `<div class="opt"><h3>${t}</h3><div class="ch">${Object.entries(v).map(([i, n]) => `<button data-k="${k}" data-v="${i}" aria-pressed="${save.set[k] === i}">${n}</button>`).join('')}</div></div>`).join(''); }
function applySet() { const s = save.set; car.soft = +s.soft * (1 - (curUp().fahrwerk || 0) * .1); padX = padId = null; $('whl').hidden = s.ctl !== 'wheel'; $('pad').hidden = s.ctl !== 'pad'; $('tl').hidden = $('tr').hidden = s.ctl !== 'btn'; document.body.classList.toggle('wh', s.ctl === 'wheel'); const r = Math.min(devicePixelRatio || 1, s.gfx === 'fast' ? 1 : s.gfx === 'high' ? 2 : 1.75); bloom.enabled = s.gfx !== 'fast'; if (r !== ratio) { ratio = r; size(); } }
$('p-se').onclick = e => { const b = e.target.closest('button'); if (!b) return; save.set[b.dataset.k] = b.dataset.v; applySet(); store(); const y = $('p-se').scrollTop; settings(); $('p-se').scrollTop = y; if (b.dataset.k === 'soft') car.kick(.9, -.3, .5); };
const tab = n => { n = +n || 0; inGa = n === 1; inPa = n === 3; pv = pt = aim = null; ['ca', 'ga', 'se', 'pa'].forEach((k, i) => { $('p-' + k).hidden = i !== n; $('t-' + k).setAttribute('aria-pressed', i === n); }); show(); };['ca', 'ga', 'se', 'pa'].forEach((k, i) => $('t-' + k).onclick = () => tab(i));
setTimeout(preload, 1800);
function menu() { bumps.fill(0); mode = 'menu'; car.reflect(null); snd.quiet(); $('hud').hidden = $('dlg').hidden = true; $('menu').hidden = false; ph.reset(0, 0, 0); car.settle(); inp.brake = 0; inp.handbrake = false; car.pose(ph, 0, false); car.wheels.forEach(w => { if (w.f) w.pivot.rotation.y = .38; }); hall.add(car.root); remirror(); if (!evOpen(evSel) || C.won[evSel.id]) evSel = EVENTS.find(e => evOpen(e) && !C.won[e.id]) || evSel; pv = pt = null; const pa = L.roam && W; tab(pa ? 3 : 0); settings(); }
// Handy: wo der Browser es erlaubt, Vollbild und Querformat fest
function wide() { if (!document.body.classList.contains('touch')) return; try { const p = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); p?.then(() => screen.orientation?.lock?.('landscape')).catch(() => { }); } catch (e) { } }
function drive(l, e = null) { ev = e; snd.start(); wide(); document.activeElement?.blur(); $('lt').textContent = `${l.name} wird aufgebaut …`; $('load').hidden = false; $('dlg').hidden = true; (l.theme === 'passo' ? laden().then(b => { Bi = b; }) : Promise.resolve()).then(() => new Promise(f => setTimeout(f, 60))).then(() => { load(l); restart(); R.compile(scene, cam); last = 0; acc = 0; setTimeout(() => { $('load').hidden = true; last = 0; }, 60); }).catch(e => { console.warn(e); $('load').hidden = true; menu(); dialog('<h2 class="it">Nicht geladen</h2><p style="margin:8px 0 18px">Die Strecke konnte nicht geladen werden. Prüf dein Internet und versuch es nochmal.</p><button class="btn main" data-a="los">Gut</button>'); }); }
const levelOf = id => LEVELS.find(l => l.id === id);
function go() { drive(levelOf(evSel.track), evSel); }
$('go').onclick = () => { if (inGa) return buy(); if (inPa) return drive(PASS); if (play === 'career' && evSel.art === 'duell') { dialog(`<h2 class="it">${evSel.boss}</h2><p style="font-size:24px;margin:10px 0 18px">«${evSel.spruch}»</p><div class="row"><button class="btn main" data-a="duell">Annehmen</button><button class="btn" data-a="los">Zurück</button></div>`); return; } go(); };
const cv = $('c'); cv.onpointerdown = e => { if (mode === 'menu') { aim = null; drag = rot ? e.clientY : e.clientX; try { cv.setPointerCapture(e.pointerId); } catch (x) { } } }; cv.onpointermove = e => { if (drag !== null && mode === 'menu') { const x = rot ? e.clientY : e.clientX; orbit -= (x - drag) * .008; drag = x; idleO = 0; } }; cv.onpointerup = cv.onpointercancel = () => { drag = null; idleO = 0; };
addEventListener('touchstart', touchOn, { once: true, passive: true }); if (matchMedia('(pointer:coarse)').matches) touchOn(); addEventListener('resize', () => { if (document.activeElement?.tagName !== 'INPUT') size(); }); addEventListener('focusout', () => setTimeout(size, 300)); addEventListener('pointerdown', () => { if (snd.c) snd.start(); }, true); document.addEventListener('visibilitychange', () => { if (snd.c) document.hidden ? snd.c.suspend() : snd.start(); });

look(); applySet(); size(); menu(); tab(0); if (!C.intro && play === 'career') { C.intro = true; store(); dialog(`<h2 class="it">Ganz unten</h2><p style="margin:10px 0 18px;font-size:20px">Du hast eine Schrottkarre und ${fr(C.money)}. Fahr Rennen, hol Preisgeld, kauf Teile und bessere Autos. Schlag in jeder Liga den Chef. Der letzte ist fast nicht zu schlagen.</p><button class="btn main" data-a="los">Los geht’s</button>`); } document.fonts?.load('italic 800 40px "Barlow Condensed"').catch(() => { }).finally(() => { $('load').hidden = true; });
requestAnimationFrame(frame);
let frei = null;
window.__q = { frei(v) { frei = v; }, snd, dmg, limp, crash, get car() { return car; }, get opp() { return opp; }, C, EVENTS, buy, show, set gv(v) { gv = v; show(); }, set pt(v) { pt = v; aim = VIEW[v]; show(); }, set pv(v) { pv = v; show(); }, bumps, size, ph, G, K, save, drive, LEVELS, FREE, PASS, gy, set play(p) { play = p; show(); }, tick, menu, tab, setCar, get W() { return W; }, get mode() { return mode; }, set orbit(v) { orbit = v; idleO = -1e9; }, chase, effects, hud };
