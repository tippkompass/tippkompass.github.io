// Nachbearbeitung: Umgebungsverdeckung (AO), Staub/Nebel im Raum, Sonnenstrahlen.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const V = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}';
const HEAD = `varying vec2 u;uniform sampler2D tD;uniform mat4 pi;uniform vec2 px;
float dz(vec2 q){return texture2D(tD,q).x;}
vec3 vp(vec2 q,float d){vec4 p=pi*vec4(vec3(q,d)*2.-1.,1.);return p.xyz/p.w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
export class Atmo extends Pass {
  constructor() {
    super(); const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.a = new THREE.WebGLRenderTarget(4, 4, o); this.b = new THREE.WebGLRenderTarget(4, 4, o); this.q = new FullScreenQuad(); this.cam = null; this.ao = true;
    const s = () => ({ tD: { value: null }, pi: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() } }), M = (u, f) => new THREE.ShaderMaterial({ uniforms: { ...s(), ...u }, vertexShader: V, fragmentShader: HEAD + f, depthTest: false, depthWrite: false });
    this.mAo = M({ foc: { value: 1 } }, `uniform float foc;void main(){float d=dz(u);if(d>.99995){gl_FragColor=vec4(1.);return;}vec3 p=vp(u,d);if(-p.z>70.){gl_FragColor=vec4(1.);return;}
vec3 a=vp(u+vec2(px.x,0.),dz(u+vec2(px.x,0.)))-p,b=p-vp(u-vec2(px.x,0.),dz(u-vec2(px.x,0.))),c=vp(u+vec2(0.,px.y),dz(u+vec2(0.,px.y)))-p,e=p-vp(u-vec2(0.,px.y),dz(u-vec2(0.,px.y)));
vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));float R=.75,r=clamp(R*foc/-p.z,.004,.16),t=ign(gl_FragCoord.xy)*6.283,o=0.;
for(int i=0;i<12;i++){float k=(float(i)+.5)/12.,w=t+float(i)*2.4;vec2 q=u+vec2(cos(w)*px.x/px.y,sin(w))*r*k;vec3 v=vp(q,dz(q))-p;float l=dot(v,v);o+=max(0.,dot(n,v)/sqrt(l+.0004)-.12)*smoothstep(R*R*1.6,0.,l);}
gl_FragColor=vec4(vec3(clamp(1.-o/12.*2.3,0.,1.)),1.);}`);
    this.mFog = M({ cw: { value: new THREE.Matrix4() }, cp: { value: new THREE.Vector3() }, sd: { value: new THREE.Vector3() }, fc: { value: new THREE.Vector3() }, sc: { value: new THREE.Vector3() }, vol: { value: .5 }, t: { value: 0 } }, `uniform mat4 cw;uniform vec3 cp,sd,fc,sc;uniform float vol,t;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 w=(cw*vec4(vp(u,min(dz(u),.99999)),1.)).xyz-cp;float L=length(w);vec3 r=w/L;L=min(L,190.);float T=1.,s=max(dot(r,sd),0.),ph=.16+.85*pow(s,5.)+1.6*pow(s,40.);vec3 c=vec3(0.);float j=ign(gl_FragCoord.xy);
for(int i=0;i<10;i++){float a=(float(i)+j)/10.;float x=a*a*L,dx=(2.*a+.1)/10.*L;vec3 p=cp+r*x;float d=vol*.017*exp(-max(p.y,0.)*.10)*(.25+1.5*smoothstep(.25,.85,n3(p*.045+vec3(t*.10,0.,t*.05))));float k=exp(-d*dx);c+=T*(1.-k)*(fc*.75+sc*ph*.55);T*=k;}
gl_FragColor=vec4(c,T);}`);
    this.mMix = M({ tC: { value: null }, tA: { value: null }, tF: { value: null }, sp: { value: new THREE.Vector3() }, sc: { value: new THREE.Vector3() }, ray: { value: .5 }, hp: { value: new THREE.Vector2() }, on: { value: 1 }, spd: { value: 0 }, sat: { value: 1.08 }, con: { value: 1 } }, `uniform sampler2D tC,tA,tF;uniform vec3 sp,sc;uniform float ray,on,spd,sat,con;uniform vec2 hp;
vec3 S(vec2 q){return texture2D(tC,q).rgb;}
void main(){vec4 c=texture2D(tC,u);{vec3 n=S(u+vec2(px.x,0.)),s=S(u-vec2(px.x,0.)),e=S(u+vec2(0.,px.y)),w=S(u-vec2(0.,px.y));vec3 bl=(n+s+e+w)*.25;c.rgb=max(min(n,min(s,min(e,w)))*.85,min(c.rgb+(c.rgb-bl)*.38,max(n,max(s,max(e,w)))*1.15));}
vec2 bd=u-vec2(.5,.56);float ed=smoothstep(.22,.62,length(bd))*spd;if(ed>.01){vec3 a=c.rgb;float jt=ign(gl_FragCoord.xy);for(int i=1;i<7;i++)a+=S(u-bd*(float(i)-jt)*.006*ed);c.rgb=a/7.;}float d=dz(u),z=vp(u,d).z,W=0.,o=0.;vec4 f=vec4(0.);
for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 q=u+(vec2(i,j)+.25)*hp*1.25;float w=1./(.04+abs(vp(q,dz(q)).z-z)/max(1.,-z*.12));o+=texture2D(tA,q).r*w;f+=texture2D(tF,q)*w;W+=w;}
o=mix(1.,o/W,on);f/=W;float lum=dot(c.rgb,vec3(.3,.6,.1));c.rgb*=mix(o,1.,clamp(lum*.35,0.,.7));c.rgb=c.rgb*f.a+f.rgb;
if(sp.z>0.&&ray>0.){vec2 s=(sp.xy-u)/18.,q=u+s*ign(gl_FragCoord.xy);float g=0.,k=1.;for(int i=0;i<18;i++){g+=step(.99995,dz(clamp(q,.001,.999)))*k;k*=.945;q+=s;}float r=length((u-sp.xy)*vec2(hp.y/hp.x,1.));c.rgb+=sc*g/18.*ray*sp.z*(.32*exp(-r*2.1));}
float g2=dot(c.rgb,vec3(.25,.65,.10));c.rgb=max(vec3(0.),mix(vec3(g2),c.rgb,sat));c.rgb*=pow(max(g2,.0005)/.22,con-1.);c.rgb*=mix(vec3(.96,.99,1.05),vec3(1.03,1.,.97),smoothstep(.02,.9,g2));vec2 v=u-.5;c.rgb*=1.-dot(v,v)*.38;gl_FragColor=c;}`);
  }
  // Sparsam: Dunst als Formel statt in zehn Schritten, Schatten in Ecken mit weniger Proben, weniger Abtastungen
  leicht(on) { if (on === !!this.li) return; this.li = on; if (on && !this.mAoL) { const c = (m, f) => { const o = m.clone(); o.uniforms = m.uniforms; o.fragmentShader = f(m.fragmentShader); return o; };
      this.mAoL = c(this.mAo, f => f.replace('i<12', 'i<7').replace('/12.,w=', '/7.,w=').replace('o/12.*2.3', 'o/7.*2.3').replace('-p.z>70.', '-p.z>45.'));
      this.mMixL = c(this.mMix, f => f.replace('uniform vec2 hp;', 'uniform vec2 hp;uniform mat4 cw;uniform vec3 cp,sd,fc,fs;uniform float vol;')
        .replace('for(int i=1;i<7;i++)a+=S', 'for(int i=1;i<5;i++)a+=S').replace('(float(i)-jt)*.006*ed);c.rgb=a/7.;', '(float(i)-jt)*.009*ed);c.rgb=a/5.;')
        .replace(/for\(int i=-1;i<2;i\+\+\)for\(int j=-1;j<2;j\+\+\)\{vec2 q=u\+\(vec2\(i,j\)\+\.25\)\*hp\*1\.25;(.*?)f\+=texture2D\(tF,q\)\*w;W\+=w;\}/s, 'for(int i=0;i<2;i++)for(int j=0;j<2;j++){vec2 q=u+(vec2(i,j)-.5)*hp*1.1;$1W+=w;}')
        .replace('f/=W;', '{vec3 w=(cw*vec4(vp(u,min(d,.99999)),1.)).xyz-cp;float L=length(w);vec3 r=w/L;L=min(L,190.);float s=max(dot(r,sd),0.),ph=.16+.85*pow(s,5.)+1.6*pow(s,40.),k=.10*r.y;float ta=vol*.017*.74*exp(-max(cp.y,0.)*.10)*(abs(k)<1e-3?L:(1.-exp(-clamp(k*L,-3.,40.)))/k);float T=exp(-ta);f=vec4((1.-T)*(fc*.75+fs*ph*.55),T);}')
        .replace('/18.,q=u', '/9.,q=u').replace('i<18', 'i<9').replace('k*=.945', 'k*=.893').replace('sc*g/18.', 'sc*g/9.'));
      const F = this.mFog.uniforms, M = this.mMix.uniforms; for (const k of ['cw', 'cp', 'sd', 'fc', 'vol']) M[k] = F[k]; M.fs = F.sc; this.mMixL.uniforms = M; } if (this.gw) this.setSize(this.gw, this.gh); }
  setSize(w, h) { this.gw = w; this.gh = h; const te = this.li ? 3 : 2, x = Math.max(2, w / te | 0), y = Math.max(2, h / te | 0); this.a.setSize(x, y); this.b.setSize(x, y); for (const m of [this.mAo, this.mFog]) m.uniforms.px.value.set(1 / x, 1 / y); this.mMix.uniforms.hp.value.set(1 / x, 1 / y); this.mMix.uniforms.px.value.set(1 / w, 1 / h); }
  // T: Stimmung der Strecke
  mood(T, on) { this.T = T; const u = this.mFog.uniforms, nt = T.night && !T.dusk, k = nt ? .6 : 1; u.vol.value = T.vol ?? .4; u.fc.value.set(...T.fog).multiplyScalar(k); u.sc.value.set(...T.sun).multiplyScalar(nt ? .10 : 1); u.sd.value.set(...T.sunDir).normalize(); this.mMix.uniforms.sc.value.set(...T.sun); this.mMix.uniforms.ray.value = nt || T.dull ? 0 : T.ray ?? 1; this.mMix.uniforms.sat.value = T.sat || 1.08; this.mMix.uniforms.con.value = T.con || 1; this.mMix.uniforms.on.value = on ? 1 : 0; }
  render(R, write, read) {
    const c = this.cam, d = read.depthTexture; for (const m of [this.mAo, this.mFog, this.mMix]) { m.uniforms.tD.value = d; m.uniforms.pi.value.copy(c.projectionMatrixInverse); }
    const go = (m, t) => { this.q.material = m; R.setRenderTarget(t); this.q.render(R); }; this.mAo.uniforms.foc.value = .5 / Math.tan(c.fov * Math.PI / 360); const F = this.mFog.uniforms; F.cw.value.copy(c.matrixWorld); F.cp.value.setFromMatrixPosition(c.matrixWorld);
    go(this.li ? this.mAoL : this.mAo, this.b); if (!this.li) go(this.mFog, this.a); const p = F.sd.value.clone().multiplyScalar(500).add(F.cp.value), v = p.clone().applyMatrix4(c.matrixWorldInverse); p.project(c); this.mMix.uniforms.sp.value.set(p.x * .5 + .5, p.y * .5 + .5, v.z < 0 ? Math.max(0, 1 - Math.max(0, Math.max(Math.abs(p.x), Math.abs(p.y)) - 1) * 1.4) : 0);
    this.mMix.uniforms.tC.value = read.texture; this.mMix.uniforms.tA.value = this.b.texture; this.mMix.uniforms.tF.value = this.a.texture; go(this.li ? this.mMixL : this.mMix, this.renderToScreen ? null : write);
  }
}
// Echte Spiegelung der Szene auf nasser Strasse
export class Spiegel {
  constructor() { this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); this.cam = new THREE.PerspectiveCamera(); this.m = { value: new THREE.Matrix4() }; this.tex = { value: this.rt.texture }; }
  setSize(w, h) { const t = this.teil || 2; this.rt.setSize(Math.max(2, w / t | 0), Math.max(2, h / t | 0)); }
  // Material der Strasse: Pfuetzen spiegeln klar, der Rest nur matt
  patch(mat, amount, pf = 0, mx = 6) {
    mat.onBeforeCompile = s => { s.uniforms.rT = this.tex; s.uniforms.rM = this.m; s.vertexShader = 'uniform mat4 rM;varying vec4 rU;varying vec3 rW;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nrW=(modelMatrix*vec4(transformed,1.)).xyz;rU=rM*vec4(rW,1.);');
      s.fragmentShader = `uniform sampler2D rT;varying vec4 rU;varying vec3 rW;
float rh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float rn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+vec2(1,1)),f.x),f.y);}
float pud(){return smoothstep(${(.50 + pf).toFixed(3)},${(.62 + pf).toFixed(3)},rn(rW.xz*.16)*.65+rn(rW.xz*.47)*.35);}\n` + s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat pu=pud();roughnessFactor=mix(roughnessFactor,XPF,pu);diffuseColor.rgb*=mix(1.,.55,pu);').replace('#include <opaque_fragment>', `{vec3 V=normalize(cameraPosition-rW);float fr=.05+.95*pow(1.-max(V.y,0.),4.);vec2 q=rU.xy/rU.w,g=vec2(rn(rW.xz*5.)-.5,rn(rW.zx*5.+9.)-.5)*mix(.012,.003,pu);vec3 r=vec3(0.);float st=mix(.022,.002,pu);for(int i=-2;i<3;i++)r+=min(texture2D(rT,clamp(q+g+vec2(0.,float(i)*st),.002,.998)).rgb,vec3(${mx.toFixed(1)}));outgoingLight+=r/5.*fr*mix(${(amount * .55).toFixed(3)},${amount.toFixed(3)},pu);}\n#include <opaque_fragment>`); };
    const alt = mat.onBeforeCompile; mat.onBeforeCompile = q => { alt(q); q.fragmentShader = q.fragmentShader.replace('XPF', pf ? '.24' : '.05'); if (pf) q.fragmentShader = q.fragmentShader.replace('{vec3 V=normalize(cameraPosition-rW)', 'outgoingLight=min(outgoingLight,vec3(.62));{vec3 V=normalize(cameraPosition-rW)'); }; mat.customProgramCacheKey = () => 'nass' + amount + '_' + pf;
  }
  render(R, scene, cam, hide, y0 = 0) {
    const c = this.cam, d = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); c.position.set(cam.position.x, 2 * y0 - cam.position.y, cam.position.z); c.up.set(up.x, -up.y, up.z).negate().multiplyScalar(-1); c.lookAt(c.position.x + d.x, c.position.y - d.y, c.position.z + d.z); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.updateMatrixWorld();
    this.m.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); const v = hide.map(o => o.visible), au = R.shadowMap.autoUpdate; hide.forEach(o => o.visible = false); R.shadowMap.autoUpdate = false; R.setRenderTarget(this.rt); R.clear(); R.render(scene, c); R.setRenderTarget(null); R.shadowMap.autoUpdate = au; hide.forEach((o, i) => o.visible = v[i]);
  }
}
