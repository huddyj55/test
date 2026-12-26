// All sound is synthesised at load into short buffers, then played through 3D panners.
const SR = 28000;
const R = Math.random;
function buf(ctx, sec, fn, ch = 1, sr = SR) { const n = sec * sr | 0, b = ctx.createBuffer(ch, n, sr); for (let c = 0; c < ch; c++) { const d = b.getChannelData(c), f = fn(c); for (let i = 0; i < n; i++) d[i] = f(i / sr, i, n); } return b; }
const lp = (f) => { let y = 0; const a = 1 - Math.exp(-2 * Math.PI * f / SR); return x => (y += a * (x - y)); };
const hp = (f) => { const l = lp(f); return x => x - l(x); };
function bp(f0, q) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0, a1, a2; const set = f => { const w = 2 * Math.PI * f / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al; b0 = al / a0; a1 = -2 * Math.cos(w) / a0; a2 = (1 - al) / a0; }; set(f0); const g = x => { const y = b0 * x - b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; g.set = set; return g; }
const nz = () => R() * 2 - 1;
const loopify = (b, f = .5) => { const n = f * SR | 0; for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c), L = d.length; for (let i = 0; i < n; i++) { const t = i / n; d[i] = d[i] * Math.sqrt(t) + d[L - n + i] * Math.sqrt(1 - t); } } b.loopEnd = b.duration - f; return b; };

export const BELLS = [262, 311, 370, 494];
export class Sfx {
  constructor() { this.ok = false; this.b = {}; this.loops = {}; this.live = 0; }
  start() { try { this.boot(); } catch (e) { this.ok = false; console.warn('Sound is off:', e.message); } }
  boot() {
    if (this.ok) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const x = this.ctx = new C(); this.ok = true;
    const comp = x.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 7; comp.attack.value = .003; comp.release.value = .22;
    this.master = x.createGain(); this.master.gain.value = .9; this.master.connect(comp); comp.connect(x.destination);
    const rev = x.createConvolver(); rev.buffer = buf(x, 1.9, () => { const l = lp(2600); return t => l(nz()) * Math.exp(-t * 3.1) * (t < .012 ? 0 : 1); }, 2, x.sampleRate); // a convolver only takes the context's own rate
    this.wet = x.createGain(); this.wet.gain.value = .5; this.wet.connect(rev); rev.connect(this.master);
    this.bus = x.createGain(); this.bus.connect(this.master); this.prepare(1e4); x.resume();
  }
  /* sounds are made while the menu is up, a few milliseconds at a time */
  prepare(ms = 4) { if (this.ready) return; try { this.job ||= this.synth({ createBuffer: (c, n, r) => new AudioBuffer({ numberOfChannels: c, length: n, sampleRate: r }) }); const t = performance.now(); while (performance.now() - t < ms) if (this.job.next().done) { this.ready = true; return; } } catch { this.ready = true; } }
  *synth(x) { // hands control back after every sound, so the menu never stalls
    const B = this.b, E = Math.exp, S = Math.sin, P = 2 * Math.PI;
    const step = (f, h) => buf(x, .22, () => { const l = lp(f), k = h ? hp(h) : v => v; return t => (l(k(nz())) * 1.6 * E(-t * 38) + S(P * 74 * t) * .5 * E(-t * 42)) * Math.min(1, t * 900); }); yield;
    B.step0 = step(900); B.step1 = step(1200); B.step2 = step(700, 90); yield;
    const knock = (a, d) => buf(x, .5, () => { const l = lp(3000); return t => .55 * (S(P * a * t) * E(-t * 26) + .7 * S(P * a * 2.32 * t) * E(-t * 34) + .5 * S(P * a * 4.1 * t) * E(-t * 52)) + l(nz()) * .5 * E(-t * 120) + S(P * 58 * t) * d * E(-t * 14); }); yield;
    B.knock0 = knock(172, .5); B.knock1 = knock(151, .55); B.knock2 = knock(196, .45); yield;
    const creak = (s, f0, f1, g) => buf(x, s, () => { const r = [bp(g, 14), bp(g * 1.83, 16), bp(g * 3.1, 18)]; let ph = 0; return t => { const u = t / s; ph += (f0 + (f1 - f0) * u + 7 * S(t * 31) + 5 * nz()) / SR; let p = 0; if (ph > 1) { ph -= 1; p = .6 + R() * .8; } return (r[0](p) + .8 * r[1](p) + .5 * r[2](p)) * 5 * S(Math.PI * u); }; }); yield;
    B.creak0 = creak(.7, 40, 95, 620); B.creak1 = creak(1.1, 90, 34, 480); B.creak2 = creak(1.8, 22, 60, 390); yield;
    const metal = (s, f, d) => buf(x, s, () => { const m = [1, 1.47, 2.09, 2.56, 3.71, 4.95].map(k => [f * k * (1 + nz() * .01), R() * 6, d * (1 + k * .4)]); const l = lp(4000); return t => m.reduce((a, q) => a + S(P * q[0] * t + q[1]) * E(-t * q[2]), 0) * .17 + l(nz()) * .5 * E(-t * 90); }); yield;
    B.clank0 = metal(1.4, 212, 2.6); B.clank1 = metal(1.1, 331, 3.6); B.latch = metal(.35, 640, 11); B.gate = metal(1.6, 118, 2.2); yield;
    BELLS.forEach((f, i) => { B['bell' + i] = buf(x, 2.4, () => t => (S(P * f * t) * E(-t * 1.6) + .55 * S(P * f * 2.003 * t) * E(-t * 2.4) + .34 * S(P * f * 2.99 * t) * E(-t * 3.6) + .2 * S(P * f * 4.17 * t) * E(-t * 6) + .3 * S(P * f * .5 * t) * E(-t * 1.2)) * .33 * Math.min(1, t * 300)); }); yield;
    B.wrong = buf(x, 1.3, () => { const l = lp(1500); return t => l(Math.tanh(3 * (S(P * 98 * t) + S(P * 139 * t) + S(P * 104 * t)))) * .55 * E(-t * 2); }); yield;
    B.click = buf(x, .05, () => { const h = hp(900); return t => h(nz()) * E(-t * 150) * .8 + S(P * 1900 * t) * E(-t * 170) * .3; }); yield;
    B.scream = buf(x, 1.7, () => { const f = [bp(820, 3), bp(1450, 4), bp(2900, 5)], h = hp(300); let p1 = 0, p2 = 0, p3 = 0; return t => { const g = 420 + 430 * Math.min(1, t * 9) - 210 * t + 38 * S(t * 47) + 26 * nz(); p1 += g / SR; p2 += g * 1.057 / SR; p3 += g * .503 / SR; const s = ((p1 % 1) + (p2 % 1) + (p3 % 1)) * 1.3 - 2 + nz() * .55; return Math.tanh((f[0](s) * 3 + f[1](s) * 2.6 + f[2](s) * 2 + h(s) * .25) * 1.6) * .95 * Math.min(1, t * 160) * Math.min(1, (1.7 - t) * 3); }; }); yield;
    B.gasp = buf(x, .7, () => { const f = [bp(700, 3), bp(1500, 5)]; return t => { const u = t / .7; f[0].set(500 + 900 * u); f[1].set(1200 + 1600 * u); const n = nz(); return (f[0](n) + f[1](n)) * 1.6 * u * u * (u > .93 ? (1 - u) * 14 : 1); }; }); yield;
    const whisper = (seq) => buf(x, seq.length * .26 + .2, () => { const a = bp(700, 6), b = bp(1500, 8), h = hp(3000); let k = -1; return t => { const i = Math.min(seq.length - 1, t / .26 | 0), u = t / .26 - i, q = seq[i]; if (i !== k) { a.set(q[0]); b.set(q[1]); k = i; } const n = nz(), e = u < 1 ? Math.pow(S(Math.PI * Math.min(1, u)), .7) : 0; return (a(n) * 1.6 + b(n) * 1.3 + h(n) * q[2]) * e * q[3]; }; }); yield;
    B.whisper0 = whisper([[300, 2300, .5, .8], [700, 1200, .1, 1], [450, 900, .05, .6], [350, 2100, .4, .9]]); B.whisper1 = whisper([[600, 1700, .1, 1], [300, 2200, .6, .7], [800, 1200, .05, 1], [500, 900, .1, .5], [400, 2000, .3, .8]]); yield;
    B.thud = buf(x, 1.6, () => { const l = lp(260); return t => S(P * (62 - 18 * t) * t) * E(-t * 4) * .9 + l(nz()) * 1.7 * E(-t * 7); }); yield;
    B.sting = buf(x, 3, c => { const l = lp(5200), f = c ? 1 : 1.006; return t => (S(P * 41 * t) * E(-t * 1.1) * .8 + [466, 494, 523, 554, 740].reduce((a, q, i) => a + S(P * q * f * t + 2 * S(t * (5 + i))) * .1, 0) * E(-t * 1.2) + l(nz()) * .3 * E(-t * 5)) * Math.min(1, t * 200); }, 2); yield;
    B.power = buf(x, 2.2, () => { let p = 0; const l = lp(700); return t => { p += (58 * E(-t * 1.2) + 14) / SR; return l(((p % 1) * 2 - 1)) * .8 * E(-t * .9); }; }); yield;
    B.flash = buf(x, .9, () => { const h = hp(500); return t => h(nz()) * .9 * E(-t * 16) + S(P * 90 * t) * .8 * E(-t * 13) + S(P * (3200 + 1500 * t) * t) * .07 * E(-t * 3); }); yield;
    B.rumble = buf(x, 3.2, () => { const l = lp(170), m = lp(1400); return t => { const e = Math.min(1, t * 3) * Math.min(1, (3.2 - t) * 1.6); return (l(nz()) * 2.4 + m(((t * 23) % 1) < .16 ? nz() : 0) * .9 + S(P * 47 * t) * .22) * e; }; }); yield;
    B.steam = buf(x, 3.4, () => { const h = hp(1400), l = lp(6500); return t => l(h(nz())) * .8 * Math.min(1, t * 14) * E(-t * .95); }); yield;
    B.beat = buf(x, .5, () => t => (S(P * 48 * t) * E(-t * 20) + (t > .17 ? S(P * 42 * (t - .17)) * E(-(t - .17) * 22) * .7 : 0)) * 1.1); yield;
    B.chime = buf(x, 2, () => t => (S(P * 587 * t) * E(-t * 2) + S(P * 880 * t) * E(-t * 2.6) * .6 * (t > .12 ? 1 : 0)) * .28); yield;
    B.cloth = buf(x, .5, () => { const a = bp(2100, 1); return t => a(nz()) * 1.1 * S(Math.PI * t / .5) * (.5 + .5 * S(t * 60)); }); yield;
    // the band
    const stomp = f => buf(x, .5, () => { const l = lp(420), m = lp(1800); return t => S(P * (f - 30 * t) * t) * E(-t * 13) * 1.1 + l(nz()) * 1.5 * E(-t * 22) + m(nz()) * .35 * E(-Math.abs(t - .07) * 60); }); B.stomp0 = stomp(66); B.stomp1 = stomp(58); yield;
    const hoof = f => buf(x, .2, () => t => (S(P * f * t) * E(-t * 60) + S(P * f * 1.9 * t) * E(-t * 80) * .6 + nz() * .5 * E(-t * 200)) * .8); B.hoof0 = hoof(620); B.hoof1 = hoof(540); B.cloth0 = B.cloth; yield;
    B.jingle = buf(x, .9, () => { const q = [2100, 2730, 3410, 4120].map(f => [f, R() * .12]); return t => q.reduce((a, [f, d]) => a + (t > d ? S(P * f * (t - d)) * E(-(t - d) * 9) : 0) + (t > d + .16 ? S(P * f * 1.01 * (t - d - .16)) * E(-(t - d - .16) * 12) * .6 : 0), 0) * .16; }); yield;
    B.flutter = buf(x, .8, () => { const a = bp(900, 1.2); return t => a(nz()) * 2.2 * Math.pow(Math.abs(S(P * 12.5 * t + 3 * t * t)), 3) * S(Math.PI * t / .8); }); yield;
    B.wheeze = buf(x, 1.3, () => { const l = lp(1500), a = bp(700, 1.4); return t => { const e = S(Math.PI * Math.min(1, t / 1.3)), w = 1 + .012 * S(t * 34); let v = 0; for (const f of [146.8, 174.6, 207.7]) v += ((f * w * t) % 1) * 2 - 1; return (l(v) * .16 + a(nz()) * .5) * e; }; }); yield;
    B.cymbal = buf(x, 1.5, () => { const h = hp(2600), q = [811, 1173, 1737, 2411, 3089, 4273].map(f => [f, R() * 6]); return t => (h(nz()) * .7 + q.reduce((a, [f, p]) => a + S(P * f * t + p + 3 * S(P * f * .37 * t)), 0) * .1) * E(-t * 3.4); }); yield;
    const roar = (sec, f0, f1, trem, fm, dirt) => buf(x, sec, () => { const f = fm.map((q, i) => bp(q, 3 + i)); let a = 0, b = 0; return t => { const u = t / sec, g = f0 + (f1 - f0) * u + 14 * nz(); a += g / SR; b += g * 1.043 / SR; const s = ((a % 1) + (b % 1) - 1) * 1.7 + nz() * dirt, m = trem ? .45 + .55 * Math.abs(S(Math.PI * trem * t)) : 1; return Math.tanh(f.reduce((v, q, i) => v + q(s) * (3 - i * .7), 0) * 1.7) * m * Math.min(1, t * 90) * Math.min(1, (sec - t) * 4); }; }); yield;
    B.roar0 = roar(1.8, 128, 78, 0, [380, 820, 2100], .9); B.roar1 = roar(1.7, 390, 300, 13, [760, 1500, 2700], .4); B.roar2 = roar(1.7, 920, 1500, 24, [1800, 2900, 4200], .8); B.roar3 = roar(1.6, 210, 150, 0, [560, 1250, 2500], .8); yield;
    B.pluck = buf(x, 1.6, () => t => (S(P * 587.3 * t) * E(-t * 3) + S(P * 587.3 * 3.01 * t) * E(-t * 7) * .4 + S(P * 587.3 * 5.43 * t) * E(-t * 16) * .25 + nz() * .12 * E(-t * 260)) * .4); yield;
    B.press = buf(x, .9, () => { const l = lp(300), h = hp(1800); return t => S(P * 49 * t) * E(-t * 9) + l(nz()) * 1.6 * E(-t * 13) + h(nz()) * .22 * E(-Math.abs(t - .3) * 9); }); yield;
    B.drone = loopify(buf(x, 12, c => { const l = lp(120), w = bp(330, 5), d = c ? .3 : 0; return t => .24 * S(P * (41.2 + d) * t) + .2 * S(P * (43.65 - d) * t) + .1 * S(P * 61.7 * t + S(t * .5)) + l(nz()) * .85 + w(nz()) * .16 * (.5 + .5 * S(t * .52 + d * 9)); }, 2), 2); yield;
    B.tense = loopify(buf(x, 8, c => { const l = lp(2300); const f = [466.2, 493.9, 523.3, 698.5].map(q => q * (c ? 1.004 : .998)), p = f.map(R); return t => { let a = 0; for (let i = 0; i < 4; i++) { p[i] += (f[i] + 3 * S(t * (5.1 + i))) / SR; a += (p[i] % 1) * 2 - 1; } return l(a) * .1 * (.72 + .28 * S(t * 17 + c)); }; }, 2), 1); yield;
    B.breath = loopify(buf(x, 4.2, () => { const a = bp(420, 2), b = bp(1100, 3), l = lp(90); return t => { const u = (t % 2.1) / 2.1, i = u < .42 ? S(Math.PI * u / .42) : u > .5 ? S(Math.PI * (u - .5) / .5) * .8 : 0; b.set(u < .42 ? 1500 : 800); const n = nz(); return (a(n) * 1.5 + b(n) * .8 + l(n) * .6) * i; }; }), .1); yield;
    B.pant = loopify(buf(x, 3.6, () => { const a = bp(1500, 1.6), b = bp(720, 2); return t => { const u = (t % .9) / .9, i = u < .4 ? S(Math.PI * u / .4) : u > .47 && u < .95 ? S(Math.PI * (u - .47) / .48) * .7 : 0, n = nz(); a.set(u < .4 ? 1900 : 1250); return (a(n) * .9 + b(n) * .5) * i; }; }), .1); yield;
    B.motor = loopify(buf(x, 3, () => { const l = lp(260); return t => l(((t * 36) % 1) * 2 - 1) * .55 + l(nz()) * .8; }), .3); yield;
  }
  // pos null = in your head; near = plain stereo pan is good enough, so skip HRTF
  play(name, pos = null, { vol = 1, rate = 1, delay = 0, hrtf = false, wet = .5, ref = 1.6, muffle = 0 } = {}) {
    if (!this.ok || !this.b[name] || this.live > 26) return null; const x = this.ctx, s = x.createBufferSource(), g = x.createGain(); s.buffer = this.b[name]; s.playbackRate.value = rate; g.gain.value = vol; let n = s;
    if (muffle) { const f = x.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = muffle; n.connect(f); n = f; } n.connect(g); let end = g;
    if (pos) { const p = x.createPanner(); p.panningModel = hrtf ? 'HRTF' : 'equalpower'; p.distanceModel = 'exponential'; p.refDistance = ref; p.rolloffFactor = 1.35; p.maxDistance = 60; this.put(p, pos); g.connect(p); end = p; }
    end.connect(this.bus); if (wet) { const w = x.createGain(); w.gain.value = wet; end.connect(w); w.connect(this.wet); s._w = w; }
    this.live++; s.onended = () => { this.live--; end.disconnect(); g.disconnect(); s._w?.disconnect(); }; s.start(x.currentTime + delay); return s;
  }
  put(p, v) { if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); }
  loop(name, pos = null, hrtf = false) {
    if (!this.ok) return null; if (this.loops[name]) return this.loops[name]; const x = this.ctx, s = x.createBufferSource(), g = x.createGain(), f = x.createBiquadFilter(); s.buffer = this.b[name]; s.loop = true; if (this.b[name].loopEnd) s.loopEnd = this.b[name].loopEnd; f.type = 'lowpass'; f.frequency.value = 9000; g.gain.value = 0; s.connect(f); f.connect(g); let p = null;
    if (pos) { p = x.createPanner(); p.panningModel = hrtf ? 'HRTF' : 'equalpower'; p.distanceModel = 'exponential'; p.refDistance = 1.2; p.rolloffFactor = 1.5; this.put(p, pos); g.connect(p); p.connect(this.bus); } else g.connect(this.bus); s.start(); return this.loops[name] = { g, p, f };
  }
  level(name, v, t = .3) { const l = this.loops[name]; if (l) l.g.gain.setTargetAtTime(v, this.ctx.currentTime, t); }
  listener(m) { // camera world matrix
    if (!this.ok) return; const l = this.ctx.listener, e = m.elements; if (l.positionX) { l.positionX.value = e[12]; l.positionY.value = e[13]; l.positionZ.value = e[14]; l.forwardX.value = -e[8]; l.forwardY.value = -e[9]; l.forwardZ.value = -e[10]; l.upX.value = e[4]; l.upY.value = e[5]; l.upZ.value = e[6]; } else { l.setPosition(e[12], e[13], e[14]); l.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]); }
  }
}
