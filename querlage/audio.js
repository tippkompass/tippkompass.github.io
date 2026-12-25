// Motor, Reifen, Umgebung: alles live erzeugt, keine Tondateien.
// Ein V8-Motor wird als Folge einzelner Zuendungen berechnet, die durch den "Auspuff" (Resonatoren) laufen.
// Bauarten: Zuendungen pro Arbeitsspiel, Unregelmaessigkeit, Klangfarbe des Auspuffs
export const MOTOR = {
  v8: { amp: [1, .72, .93, .60, 1.05, .78, .88, .66], off: [0, .012, -.008, .016, 0, -.012, .010, -.006], res: [1, 1, 1], len: 1 },
  boxer6: { amp: [1, .84, .95, .80, 1.02, .88], off: [0, .010, 0, -.010, .006, -.004], res: [1.18, .9, 1.25], len: .9 },
  r6: { amp: [1, .95, .98, .96, 1, .94], off: [0, 0, 0, 0, 0, 0], res: [1.05, 1.15, 1.0], len: .95 },
  r4: { amp: [1, .80, .92, .70], off: [0, .008, -.006, .004], res: [.92, 1.2, .8], len: 1.25 },
  schrott: { amp: [1, .35, .85, .62], off: [0, .030, -.018, .024], res: [.85, 1.35, .7], len: 1.5 }
};
function stromLoop(sr, rpm) { const zy = Math.round(1.2 * rpm / 60), n = Math.round(sr * zy / (rpm / 60)), f0 = zy * sr / n, o = new Float32Array(n), T = [[8, .30], [16, .42], [24, .20], [48, .12], [11, .10], [96, .035]]; for (const [h, a] of T) { const w = 2 * Math.PI * h * f0 / sr; for (let i = 0; i < n; i++) o[i] += Math.sin(w * i + Math.sin(2 * Math.PI * f0 * i / sr) * .35) * a; } let q = 0; for (let i = 0; i < n; i++) q += o[i] ** 2; const k = .15 / Math.sqrt(q / n); for (let i = 0; i < n; i++) o[i] *= k; return o; }
export function engineLoop(sr, rpm, bright, seed = 1, art = 'v8') {
  if (art === 'strom') return stromLoop(sr, rpm); const MO = MOTOR[art] || MOTOR.v8, Z = MO.amp.length;
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cyc = 120 / rpm, cycles = Math.max(6, Math.round(1.1 / cyc)), n = Math.round(cyc * cycles * sr), x = new Float32Array(n);
  // ungleichmaessige Zuendfolge ergibt das Blubbern
  const amp = MO.amp, off = MO.off;
  for (let c = 0; c < cycles; c++) for (let k = 0; k < Z; k++) {
    const p = Math.round((c + (k + off[k]) / Z) * cyc * sr), a = amp[k] * (.92 + rnd() * .16), L = Math.round(sr * (.0016 + .0012 * (1 - bright)) * MO.len);
    for (let i = 0; i < L * 5; i++) { const t = i / L, e = Math.exp(-t * 1.5); x[(p + i + n) % n] += a * e * (Math.sin(Math.min(t, 2) * Math.PI) * 1.2 + (rnd() - .5) * (.35 + bright * .5)); }
  }
  const out = new Float32Array(n), res = [[62, 5, 1.0], [118, 5, .95], [205, 5, .62], [390, 4, .40], [760, 3.5, .16 + bright * .22], [1650, 3, .05 + bright * .16], [2900, 2.5, .02 + bright * .10]];
  for (const [f, q, g] of res) { // Bandpass, zwei Durchlaeufe, damit die Schleife nahtlos ist
    const w = 2 * Math.PI * f * MO.res[f < 150 ? 0 : f < 800 ? 1 : 2] / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const v = x[i], y = b * (v - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; if (r) out[i] += y * g * 3; }
  }
  let sq = 0; for (let i = 0; i < n; i++) { out[i] = Math.tanh(out[i] * 1.6); sq += out[i] ** 2; } const k = .24 / Math.sqrt(sq / n); for (let i = 0; i < n; i++) out[i] = Math.max(-1, Math.min(1, out[i] * k)); return out;
}

export class Sound {
  constructor() { this.on = true; this.lastThr = 0; this.popT = 0; }
  // Muss aus einem Tipp heraus aufgerufen werden
  start() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { } // iPhone: auch bei Stummschalter hoerbar
    if (this.c) { if (this.c.state !== 'running') this.c.resume?.().catch(() => { }); return; }
    try { this.build(new (window.AudioContext || window.webkitAudioContext)()); } catch (e) { this.c = null; }
  }
  build(c) {
    this.c = c; c.resume?.()?.catch?.(() => { }); const sr = c.sampleRate, G = v => { const g = c.createGain(); g.gain.value = v; return g; };
    this.out = G(this.on ? 1 : 0); const cp = c.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; cp.attack.value = .004; this.master = cp; this.out.connect(cp).connect(c.destination);
    const nb = this.nb = c.createBuffer(1, sr * 2, sr), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // kurzer Hall, damit es nach draussen klingt
    const ir = c.createBuffer(2, sr * .9, sr); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2) * (i < sr * .012 ? 0 : 1); }
    const rv = c.createConvolver(); rv.buffer = ir; this.wet = G(.22); this.wet.connect(rv).connect(this.out);
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = .8; this.eg = G(0); this.lp.connect(this.eg); this.eg.connect(this.out); this.eg.connect(this.wet);
    this.eng = [[1300, .1], [2900, .45], [5600, .95]].map(([r, b], i) => { const a = engineLoop(sr, r, b, i + 3), B = c.createBuffer(1, a.length, sr); B.copyToChannel(a, 0); const s = c.createBufferSource(); s.buffer = B; s.loop = true; const g = G(0); s.connect(g).connect(this.lp); s.start(); return { s, g, r }; });
    const ns = (type, f, q) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const F = c.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const g = G(0); s.connect(F).connect(g); g.connect(this.out); s.start(0, Math.random()); return { f: F, g, s }; };
    // Quietschen: schmale Rauschbaender plus ein rauer Ton
    this.sq = [[820, 14], [1240, 18], [2050, 12]].map(([f, q]) => { const n = ns('bandpass', f, q); n.b = f; n.g.connect(this.wet); return n; });
    this.scrub = ns('bandpass', 420, .8); this.wind = ns('lowpass', 500, .3); this.roll = ns('lowpass', 150, .7); this.air = ns('bandpass', 1700, .6);
    const o = this.so = c.createOscillator(), og = this.sog = G(0), of = c.createBiquadFilter(); o.type = 'sawtooth'; of.type = 'bandpass'; of.frequency.value = 1100; of.Q.value = 2; const fm = c.createBufferSource(), fg = G(55); fm.buffer = nb; fm.loop = true; fm.playbackRate.value = .02; fm.connect(fg).connect(o.frequency); fm.start(); o.connect(of).connect(og); og.connect(this.out); og.connect(this.wet); o.start();
    // Umgebung: Regen, Publikum, Wind
    this.amb = { rain: ns('highpass', 2600, .3), crowd: ns('bandpass', 650, .7), breeze: ns('lowpass', 320, .3) };
  }
  // Motorklang des gewaehlten Autos
  typ(art) { if (!this.c || this.art === art) return; this.art = art; const c = this.c; this.eng.forEach((e, i) => { const [r, b] = [[1300, .1], [2900, .45], [5600, .95]][i], a = engineLoop(c.sampleRate, r, b, i + 3, art), B = c.createBuffer(1, a.length, c.sampleRate); B.copyToChannel(a, 0); const s = c.createBufferSource(); s.buffer = B; s.loop = true; s.connect(e.g); s.start(); try { e.s.stop(); } catch (x) { } e.s = s; }); }
  set(on) { this.on = on; if (this.c) this.out.gain.setTargetAtTime(on ? 1 : 0, this.c.currentTime, .05); }
  scene(theme, T = {}) { this.luft0 = 0; if (!this.c) return; const t = this.c.currentTime, v = { city: [.003, 0, .07], stadium: [0, .085, .03], snow: [0, 0, .16], alps: [0, 0, .08], autumn: [.004, 0, .07], passo: [0, 0, .12], desert: [0, 0, .12], harbor: [0, 0, .10], airfield: [0, 0, .11] }[theme] || [0, 0, 0]; if (T.regen) { v[0] = .085; v[2] += .05; } if (T.schnee) v[2] += .12; this.luft0 = v[2]; ['rain', 'crowd', 'breeze'].forEach((k, i) => this.amb[k].g.gain.setTargetAtTime(v[i], t, .6)); }
  cheer() { if (!this.c || this.amb.crowd.g.gain.value < .02) return; const g = this.amb.crowd.g.gain, t = this.c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.32, t, .12); g.setTargetAtTime(.085, t + 1.1, .8); }
  // rpm, Gas 0-1, Rutschen 0-1, Tempo m/s, Rumpeln 0-1 (Randstein, Dreck), Belag
  update(rpm, thr, slide, sp, rumble, surf) {
    if (!this.c) return; const t = this.c.currentTime, w = x => Math.max(0, Math.min(1, x)), S = (p, v, k) => p.setTargetAtTime(v, t, k), wob = 1 + Math.sin(t * 31) * .0035 + Math.sin(t * 47.3) * .003;
    const h = w((rpm - 1700) / 1500), k = w((rpm - 3700) / 1800), mix = [1 - h, h * (1 - k), k * h];
    this.eng.forEach((e, i) => { S(e.s.playbackRate, Math.max(.35, rpm / e.r * wob * (this.tone || 1)), .02); S(e.g.gain, Math.sqrt(mix[i]), .03); });
    const inn = this.innen ? .38 : 1, el = this.art === 'strom'; S(this.lp.frequency, (520 + (el ? 5000 : thr * 5200) + rpm * .32) * inn, .05); S(this.eg.gain, (el ? .10 + thr * .55 + Math.min(.2, sp * .006) : .34 + thr * .52) * Math.min(1.35, this.loud || 1) * (this.innen ? .92 : 1), .045); S(this.air.g.gain, thr * w(rpm / 7000) * .035, .05); S(this.air.f.frequency, 900 + rpm * .22, .05);
    const dry = surf === 'snow' ? .05 : surf === 'wet' ? .45 : 1, q = slide * dry; this.sq.forEach((n, i) => { S(n.f.frequency, n.b * (.84 + sp * .009 + slide * .1), .09); S(n.g.gain, q * [.95, .75, .32][i], .06); }); S(this.so.frequency, 560 + sp * 9 + slide * 120, .1); S(this.sog.gain, q * q * .11, .07);
    S(this.scrub.g.gain, slide * (surf === 'snow' ? .5 : .24), .06); S(this.scrub.f.frequency, surf === 'snow' ? 900 : 380 + sp * 8, .1); S(this.wind.g.gain, Math.min(.30, sp * sp * .00022) * (this.innen ? .6 : 1), .1); S(this.roll.g.gain, Math.min(.35, sp * .010) + rumble * .9, .04); S(this.roll.f.frequency, 120 + sp * 5 + rumble * 90, .05);
    // Wind kommt in Boeen, im Wald und auf der Wiese rauscht es dazu
    if (this.luft0) { const b = Math.max(0, Math.sin(t * .42) * .6 + Math.sin(t * .97 + 1) * .4); S(this.amb.breeze.g.gain, this.luft0 * (.7 + b * 1.6), .4); S(this.amb.breeze.f.frequency, 300 + b * 900, .5); }
    // Auspuffknallen beim Gaswegnehmen
    if (!el && this.lastThr > .5 && thr < .2 && rpm > 3600) this.popT = t + .75; if (t < this.popT && thr < .3 && Math.random() < .16) this.pop(.25 + Math.random() * .4); this.lastThr = thr;
  }
  burst(type, f, q, v, d, wet = 1) { if (!this.c) return; const c = this.c, s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.nb; F.type = type; F.frequency.value = f; F.Q.value = q; g.gain.setValueAtTime(Math.max(.002, v), t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(F).connect(g); g.connect(this.out); if (wet) g.connect(this.wet); s.start(t, Math.random() * 1.5); s.stop(t + d + .02); }
  pop(v) { this.burst('bandpass', 260 + Math.random() * 500, .9, v * 1.5, .05 + Math.random() * .05); }
  shift() { this.pop(.5); this.burst('highpass', 2400, .4, .07, .09); }
  thud(v) { this.burst('lowpass', 260 + v * 50, .7, Math.min(1.4, v * .14), .32); if (v > 3) this.burst('bandpass', 1900, 2.5, Math.min(.5, v * .05), .22); }
  hush() { if (!this.c) return; const t = this.c.currentTime; for (const g of [this.eg, this.sog, ...[...this.sq, this.scrub, this.wind, this.roll, this.air].map(n => n.g)]) g.gain.setTargetAtTime(0, t, .08); }
  quiet() { this.hush(); if (this.c) for (const k in this.amb) this.amb[k].g.gain.setTargetAtTime(0, this.c.currentTime, .1); }
  beep(f, d = .15, v = .2) { if (!this.c) return; const c = this.c, o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(this.out); o.start(); o.stop(t + d); }
}
