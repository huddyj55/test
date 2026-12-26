// The Understudy: a cut-string marionette with a blank porcelain face.
// It hunts by sight and sound, and copies whatever your head and hands just did.
import * as THREE from './vendor/three.module.min.js';
import { Builder, T, dynMat, U } from './gfx.js';
import { cc, CS, COLS, ROWS } from './world.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const _a = V(), _b = V(), _c = V(), _d = V(), _q = Q(), _q2 = Q(), _po = V(), DOWN = V(0, -1, 0);
const L = { hip: 1.28, th: .62, sh: .64, ua: .66, fa: .68 };
const N = { hips: 0, chest: 1, neck: 2, head: 3, jaw: 4, uaL: 5, faL: 6, haL: 7, uaR: 8, faR: 9, haR: 10, thL: 11, shL: 12, thR: 13, shR: 14, clA: 15, clB: 16, jawR: 17, lung: 18 };
// parent, rest position in the parent's space
const RIG = [[-1, 0, L.hip, 0], [0, 0, .12, 0], [1, 0, .54, .02], [2, 0, .17, .03], [3, 0, -.045, .03], [1, .25, .42, 0], [5, 0, -L.ua, 0], [6, 0, -L.fa, 0], [1, -.25, .42, 0], [8, 0, -L.ua, 0], [9, 0, -L.fa, 0], [0, .1, 0, 0], [11, 0, -L.th, 0], [0, -.1, 0, 0], [13, 0, -L.th, 0], [1, 0, .46, -.1], [15, 0, -.62, -.02], [3, 0, -.045, .03], [1, 0, .24, 0]];

export class Monster {
  constructor(world, scene, sfx) {
    this.w = world; this.sfx = sfx; this.pos = V(); this.yaw = 0; this.state = 'hang'; this.t = 0; this.path = null; this.repath = 0; this.phase = 0; this.spd = 0; this.level = 0; this.seenT = 0; this.last = V(); this.stepSide = 0; this.poseClock = 0; this.jaw = 0; this.look = V(); this.lookOn = 0; this.armMode = 'swing'; this.crouch = 0; this.hunch = .12; this.roll = 0; this.cool = 0; this.reach = 0; this.lostT = 0; this.hold = 0; this.rest = 0; this.fear = 0;
    this.build(scene); this.events = {};
  }
  build(scene) {
    this.k = { peer: 1.05, sight: 13, hear: 1, speed: 1, step: 'knock', cry: 1 }; const bonesRef = [], b = new Builder(), rest = [], bones = RIG.map(([p, x, y, z], i) => { const o = new THREE.Bone(); o.position.set(x, y, z); if (p >= 0) { bonesRef[p].add(o); rest[i] = rest[p].clone().add(o.position); } else rest[i] = o.position.clone(); bonesRef[i] = o; return o; });
    const at = (n, x, y, z) => { b.bone = n; const r = rest[n]; return [r.x + x, r.y + y, r.z + z]; }, wood = [.25, .24, .26], bone = [.93, .89, .79], spindle = [.36, .4, .43], brass = [.62, .46, .24], cloth = [.115, .018, .024], dark = [.008, .006, .006];
    const cyl = (n, x, y, z, r0, r1, h, s, ...o) => b.cyl(...at(n, x, y, z), r0, r1, h, s, ...o), ball = (n, x, y, z, r, ...o) => b.ball(...at(n, x, y, z), r, ...o), box = (n, x, y, z, w, h, d, ...o) => b.box(...at(n, x, y, z), w, h, d, ...o);
    // pelvis and dress-form torso
    ball(N.hips, 0, 0, 0, .12, T.lathe, wood, .4, [1.25, .75, .9]); cyl(N.hips, 0, .1, 0, .05, .05, .12, 8, T.metal, brass, .7);
    cyl(N.chest, 0, .25, -.09, .026, .022, .56, 8, T.lathe, wood, .4); [[.05, .115], [.14, .15], [.23, .18], [.32, .2], [.41, .195]].forEach(([y, r], i) => { b.bone = N.chest; const c = at(N.chest, 0, y, -.005); b.geo(new THREE.TorusGeometry(r, .0125, 5, 20, Math.PI * 1.72), Builder.M(c[0], c[1], c[2], Math.PI / 2 + .12, 0, Math.PI / 2 + .44 + (i % 2) * .05, 1, .68, 1), T.lathe, i % 2 ? wood : bone.map(k => k * .55), .4); });
    ball(N.chest, 0, .47, -.02, .1, T.lathe, wood, .4, [2.25, .5, .8], 12); for (let i = 0; i < 9; i++) cyl(N.lung, 0, (i - 4) * .036, 0, i % 2 ? .115 : .075, i % 2 ? .075 : .115, .036, 10, T.cloth, [.2, .09, .06], .25);
    cyl(N.neck, 0, .08, 0, .032, .028, .2, 8, T.lathe, wood, .4); for (let i = 0; i < 3; i++) ball(N.neck, 0, .02 + i * .06, 0, .044, T.lathe, wood, .4, [1, .6, 1], 8);
    // head: long porcelain oval, jaw is a separate lower piece
    // head: two half-casts from different moulds that never lined up; the jaw is split down the same seam
    const cut = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = f(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, q[0], q[1], q[2]); } g.computeVertexNormals(); return g; }, h = at(N.head, 0, .14, 0), grime = (x, y, z) => .5 + .5 * Math.min(1, Math.max(0, .55 + .6 * Math.sin(x * 37 + y * 19) * Math.cos(y * 29 - z * 23) + (y - h[1]) * 1.5));
    for (const s of [1, -1]) { const off = s > 0 ? [.004, .022, .006, .148, .262, .162] : [-.004, -.006, -.004, .139, .246, .154], sh = (x, y, z) => { const k = grime(x, y, z) * (s > 0 ? 1 : .8); return [bone[0] * k, bone[1] * k, bone[2] * k]; };
      b.bone = N.head; b.geo(cut(new THREE.SphereGeometry(1, 26, 20), (x, y, z) => [s * Math.max(0, x * s), Math.max(y, -.52), z]), Builder.M(h[0] + off[0], h[1] + off[1], h[2] + off[2], 0, 0, 0, off[3], off[4], off[5]), T.porcelain, bone, .8, { scale: .9, shade: sh });
      const jn = s > 0 ? N.jaw : N.jawR; b.bone = jn; b.geo(cut(new THREE.SphereGeometry(1, 24, 18), (x, y, z) => [s * Math.max(0, x * s), Math.min(y, -.57), z]), Builder.M(h[0] + off[0], h[1] + off[1], h[2] + off[2], 0, 0, 0, off[3] * .98, off[4] * 1.08, off[5] * .98), T.porcelain, bone, .8, { scale: .9, shade: sh }); }
    b.bone = N.head; b.geo(new THREE.SphereGeometry(1, 12, 8), Builder.M(h[0], h[1] - .15, h[2] - .02, 0, 0, 0, .1, .09, .105), T.cloth, [.09, .008, .01]);
    for (const [x, y, r, z] of [[-.052, .012, .021, .141], [.058, .05, .029, .161]]) { ball(N.head, x, .14 + y, z - r * .3, r, T.plain, dark, 0, [1, 1.25, .45], 10); ball(N.head, x + .003, .14 + y, z + .0105 + r * .02, .0042, T.plain, [1, .8, .55], -3.4, [1, 1, 1], 6); }
    for (let i = 0; i < 12; i++) { const a = (i - 5.5) * .235, x = Math.sin(a) * .1, z = Math.cos(a) * .115, l = .028 + ((i * 7) % 5) * .009, tw = ((i * 5) % 3 - 1) * .16; b.geo(new THREE.CylinderGeometry(.009, .0035, l, 5, 1), Builder.M(...at(N.head, x, .005 - l / 2, z), 0, a, tw), T.porcelain, [.62, .5, .3], .7); const jn = x > 0 ? N.jaw : N.jawR; b.geo(new THREE.CylinderGeometry(.0035, .009, l, 5, 1), Builder.M(...at(jn, x, .03 + l / 2, z - .035), 0, a, tw), T.porcelain, [.55, .43, .25], .7); }
    // limbs: turned wood, ball joints, brass pins
    const limb = (n, len, r) => { ball(n, 0, 0, 0, r * 1.45, T.lathe, wood, .5, [1, 1, 1], 9); cyl(n, 0, -len * .27, 0, r * 1.05, r * .72, len * .42, 9, T.lathe, spindle, .35); cyl(n, 0, -len * .7, 0, r * .66, r * 1.02, len * .44, 9, T.lathe, spindle, .35); cyl(n, 0, -len * .49, 0, r * 1.2, r * 1.2, .022, 9, T.metal, brass, .8); };
    for (const s of ['L', 'R']) {
      limb(N['ua' + s], L.ua, .03); limb(N['fa' + s], L.fa, .025); limb(N['th' + s], L.th, .042); limb(N['sh' + s], L.sh, .034); const k = s === 'L' ? 1 : -1;
      box(N['sh' + s], 0, -L.sh + .03, .06, .085, .05, .25, T.lathe, [.4, .28, .22], .4);
      const ha = N['ha' + s]; box(ha, 0, -.05, 0, .034, .1, .085, T.metal, brass, .8); for (let i = 0; i < 5; i++) { const z = -.036 + i * .018, ln = [.09, .15, .165, .15, .12][i]; if (i === 4) { cyl(ha, k * -.03, -.08, .045, .005, .008, .12, 5, T.metal, brass, .8, [-.7, 0, k * -.3]); continue; } cyl(ha, k * -.004, -.1 - ln / 2, z, .006, .0085, ln, 5, T.metal, brass, .8, [z * -3, 0, 0]); cyl(ha, k * -.03, -.1 - ln - .055, z * 1.6, .0015, .006, .13, 5, T.metal, brass, .9, [z * -3, 0, k * -.45]); }
    }
    // torn stage curtain over the shoulders
    const strip = (n, x, y, z, w0, w1, l, ry, rz, t) => { b.bone = n; b.geo(new THREE.CylinderGeometry(w0, w1, l, 5, 2), Builder.M(...at(n, x, y - l / 2, z), 0, ry, rz, 1, 1, .16), T.cloth, t, 0, { shade: (_x, yy) => .55 + .45 * Math.min(1, Math.max(0, (yy - .9) * 1.2)) }); };
    for (let i = 0; i < 19; i++) { const a = -2.75 + i * .305, x = Math.sin(a) * .27, z = -Math.cos(a) * .13 - .02, k = (i * 7) % 5; strip(N.chest, x, .53, z, .05 + k * .005, .012 + (k % 3) * .02, .16 + k * .075 + (Math.abs(a) < 1.5 ? .22 : 0), a, -x * .55 + (k - 2) * .05, k % 2 ? cloth : [.07, .014, .018]); }
    for (let i = 0; i < 9; i++) { const x = -.28 + i * .07, k = (i * 3) % 5; strip(N.clA, x, .05, (i % 2) * .025, .058, .05, .7, 0, (k - 2) * .02, i % 2 ? cloth : [.07, .014, .018]); strip(N.clB, x, .06, (i % 2) * .025, .052, .008, .28 + k * .13, 0, (k - 2) * .04, i % 2 ? [.09, .016, .02] : [.05, .012, .015]); }
    const g = b.build({ skin: true }); this.mat = dynMat(); this.mesh = new THREE.SkinnedMesh(g, this.mat); this.mesh.add(bones[0]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(bones)); this.mesh.frustumCulled = false; this.mesh.layers.enable(6); this.bones = bones; scene.add(this.mesh); this.tris = g.index.count / 3;
    // charcoal face it draws on itself, one more feature for every cylinder you take
    const c = this.faceC = document.createElement('canvas'); c.width = c.height = 256; this.faceT = new THREE.CanvasTexture(c); this.faceT.colorSpace = THREE.SRGBColorSpace; const fg = new THREE.SphereGeometry(1, 16, 14, Math.PI * .18, Math.PI * .64, Math.PI * .1, Math.PI * .6); { const p = fg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.max(p.getY(i), -.53)); }
    this.face = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: this.faceT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); this.face.scale.set(.1505, .2655, .1655); this.face.position.set(0, .151, .003); bones[N.head].add(this.face); this.drawFace(0);
    this.strings = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0022, .0022, 1, 3, 1), new THREE.MeshBasicMaterial({ color: 0x2a2723 }), 5); this.strings.frustumCulled = false; scene.add(this.strings);
  }
  drawFace(n) {
    const g = this.faceC.getContext('2d'); g.clearRect(0, 0, 256, 256); g.strokeStyle = 'rgba(14,10,9,.86)'; g.lineCap = 'round'; const j = k => (Math.random() - .5) * k;
    const scrib = (x, y, r, m) => { g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i < m; i++) { const a = i * .9 + j(.6), q = r * (.55 + Math.random() * .55); g.lineTo(x + Math.cos(a) * q + j(3), y + Math.sin(a) * q * 1.15 + j(3)); } g.stroke(); };
    // it is trying to draw your face, and keeps putting the parts in the wrong place
    const eye = (x, y, r, bad) => { g.lineWidth = 2.2; for (let k = 0; k < 3; k++) { g.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.283; g.lineTo(x + Math.cos(a) * r * 1.5 + j(3), y + Math.sin(a) * r * (.8 + .1 * k) + j(3)); } g.stroke(); } scrib(x + j(r * .5), y, r * .42, 18); if (bad) { g.lineWidth = 4; for (const d of [1, -1]) { g.beginPath(); g.moveTo(x - r * 1.7, y - r * d + j(6)); g.lineTo(x + r * 1.7, y + r * d + j(6)); g.stroke(); } } };
    if (n >= 1) eye(178, 40, 19, false); if (n >= 2) { eye(74, 152, 16, true); eye(128, 30, 13, true); eye(196, 142, 14, false); }
    if (n >= 3) { for (const q of [[60, 62, 11], [96, 180, 10], [142, 128, 9], [160, 184, 12], [44, 112, 9], [214, 84, 10]]) eye(...q, Math.random() < .4); for (let k = 0; k < 4; k++) { g.lineWidth = 2.5; g.beginPath(); for (let i = 0; i <= 12; i++) g.lineTo(118 + Math.sin(i / 2) * 5 + j(5), 62 + i * 11 + j(4)); g.stroke(); } for (let i = 0; i < 9; i++) { g.lineWidth = 2.4; g.beginPath(); g.moveTo(104 + j(5), 70 + i * 14); g.lineTo(134 + j(5), 68 + i * 14 + j(6)); g.stroke(); } }
    this.faceT.needsUpdate = true;
  }
  /* ---------- posing ---------- */
  ik(up, lo, tgt, l1, l2, pole) {
    _a.subVectors(tgt, up.position); const d = Math.min(Math.max(_a.length(), .12), l1 + l2 - .004); _a.normalize(); _q.setFromUnitVectors(DOWN, _a);
    const ax = _b.crossVectors(_a, pole); if (ax.lengthSq() < 1e-5) ax.set(1, 0, 0); ax.normalize(); const A = Math.acos(THREE.MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), B = Math.acos(THREE.MathUtils.clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
    _q2.setFromAxisAngle(ax, A); up.quaternion.copy(_q2).multiply(_q); _c.copy(ax).applyQuaternion(_q2.copy(up.quaternion).invert()); lo.quaternion.setFromAxisAngle(_c, -(Math.PI - B));
  }
  pose(dt, echo) {
    const st = Math.min(.1, dt);
    const b = this.bones, now = performance.now() / 1000, k = 1 - Math.exp(-st * 9), man = this.state === 'pose', hang = this.state === 'hang', run = Math.min(1, this.spd / 2.6), mv = Math.min(1, this.spd / .8);
    const wantC = man ? .52 : this.state === 'hunt' ? .16 : .05, wantH = man ? .05 : this.state === 'hunt' ? .5 : this.state === 'check' ? .42 : this.state === 'mimic' ? .02 : .2; this.crouch += (wantC - this.crouch) * k; this.hunch += (wantH - this.hunch) * k;
    const hipY = L.hip - .04 - this.crouch * .62 - Math.abs(Math.sin(this.phase)) * .03 * mv; b[0].position.set(0, hang ? L.hip + .24 : hipY, 0); b[0].rotation.set(0, Math.sin(this.phase) * .12 * mv, Math.cos(this.phase) * .05 * mv);
    b[N.chest].rotation.set(this.hunch + (hang ? .1 : 0), -Math.sin(this.phase) * .16 * mv, hang ? .12 : 0);
    for (const [s, n0, n1, off] of [[1, N.thL, N.shL, 0], [-1, N.thR, N.shR, Math.PI]]) { const p = this.phase + off; if (hang) { _d.set(s * .1, -1.2, .02 + .02 * Math.sin(now + off)); } else _d.set(s * (.1 + (man ? .03 : 0)), -hipY + .05 + Math.max(0, Math.cos(p)) * (.12 + .1 * run) * mv, Math.sin(p) * (.24 + .3 * run) * mv + .02); this.ik(b[n0], b[n1], _d, L.th, L.sh, _po.set(s * .2, 0, 1)); }
    b[0].updateMatrixWorld(true);
    // arms
    const inv = this._inv ||= new THREE.Matrix4(); inv.copy(b[N.chest].matrixWorld).invert();
    for (const [s, u, f, h, off] of [[1, N.uaL, N.faL, N.haL, Math.PI], [-1, N.uaR, N.faR, N.haR, 0]]) {
      const p = this.phase + off; _d.set(s * .3, -.72 + .03 * Math.sin(now * 1.3 + s), .12 + Math.sin(p) * .22 * mv);
      if (hang) _d.set(s * .3, -.76, .02); if (man) _d.set(s * .3, -.58, .16);
      if (this.state === 'stun') _d.set(s * .09, .68 + .03 * Math.sin(now * 23), .3);
      if (this.state === 'mimic' && echo) { const e = s > 0 ? echo.r : echo.l; _d.set(e.x * 1.5, .3 + (e.y - 1.35) * 1.45, .06 + Math.max(.02, -e.z) * 1.5); } // a mirror: its left hand follows your right
      if (this.reach > .01) { _a.copy(this.look).applyMatrix4(inv); _a.x += s * .15; _a.y -= .03; _d.lerp(_a, this.reach); }
      const T0 = s > 0 ? (this.tl ||= _d.clone()) : (this.tr ||= _d.clone()); T0.lerp(_d, Math.min(1, k * 1.4)); this.ik(b[u], b[f], T0, L.ua, L.fa, _po.set(s * .9, -.3, -.7)); b[h].rotation.set(-.15 - this.reach * .5, 0, s * (.1 + .16 * Math.sin(now * 2 + s)));
    }
    // head
    let hy = 0, hp = .1, hr = this.roll; if (this.lookOn) { _a.copy(this.look).applyMatrix4(inv); hy = THREE.MathUtils.clamp(Math.atan2(_a.x, _a.z), -1.5, 1.5); hp = THREE.MathUtils.clamp(-Math.atan2(_a.y - .85, Math.hypot(_a.x, _a.z)), -.9, .9); }
    if (this.state === 'mimic' && echo) { hr = echo.roll; hp -= echo.pitch; hy -= echo.yaw; } if (hang) { hp = .7; hr = .35; } if (man) { hy = this.lookOn ? hy : 0; hp = 0; hr = 0; } if (this.state === 'stun') { hr = Math.sin(now * 31) * .5; hp = -.5; hy = Math.sin(now * 23) * .7; }
    if (Math.random() < st * .45 && this.state !== 'pose') this.roll = (Math.random() - .5) * .9; const H = b[N.head]; H.rotation.order = 'YXZ'; const hk = this.state === 'mimic' ? 1 : Math.min(1, k * 1.3); H.rotation.x += (hp - H.rotation.x) * hk; H.rotation.y += (hy - H.rotation.y) * hk; H.rotation.z += (hr - H.rotation.z) * hk;
    for (const [n, s] of [[N.jaw, 1], [N.jawR, -1]]) { b[n].position.set(s * this.jaw * .035, RIG[n][2] - this.jaw * (.12 + s * .015), .03); b[n].rotation.set(this.jaw * .3, s * this.jaw * .35, s * this.jaw * .5); } const br = Math.sin(now * 3) * .5 + .5; b[N.lung].scale.set(1 + br * .12, .82 + br * .42, 1 + br * .12); b[N.clA].rotation.x = .1 + run * .5 + .05 * Math.sin(now * 2); b[N.clB].rotation.x = run * .5 + .08 * Math.sin(now * 2 - 1);
    // strings go straight up into the dark
    this.mesh.updateMatrixWorld(true); const top = hang ? 3.05 : this.pos.y + 5.3, m = this._m ||= new THREE.Matrix4(); [N.head, N.haL, N.haR, N.faL, N.faR].forEach((n, i) => { _a.setFromMatrixPosition(b[n].matrixWorld); if (i === 0) _a.y += .3; const h = Math.max(.05, top - _a.y); m.makeScale(1, h, 1).setPosition(_a.x, _a.y + h / 2, _a.z); this.strings.setMatrixAt(i, m); }); this.strings.instanceMatrix.needsUpdate = true;
  }
  place(x, z, yaw = this.yaw) { this.pos.set(x, 0, z); this.yaw = yaw; this.path = null; this.sync(); this.poseClock = 1; }
  sync() { this.mesh.position.copy(this.pos); this.mesh.rotation.y = this.yaw; }
  show(v) { this.shown = v; this.cull(false); }
  cull(c) { this.culled = c; const v = this.shown !== false && !c; this.mesh.visible = v; if (this.strings) this.strings.visible = v; }
  get inert() { return ['hang', 'stage', 'mimic', 'stun', 'catch', 'off', 'glimpse'].includes(this.state); }
  get roaming() { return !['hang', 'stage', 'mimic', 'catch', 'off', 'glimpse'].includes(this.state); }
  head(out) { return out.setFromMatrixPosition(this.bones[N.head].matrixWorld); }
  /* ---------- thinking ---------- */
  set(s, t = 0) { if (this.state === s && s === 'hunt') return; if (s === 'patrol') this.certain = this.checked = false; const was = this.state; this.state = s; this.t = t; this.path = null; this.repath = 0; this.reach = 0; this.lookOn = 0; this.jaw = s === 'hunt' ? .45 : 0; this.events.state?.(s, was); }
  goto(x, z) { this.dest ||= V(); this.dest.set(x, 0, z); this.path = this.w.path(this.pos.x, this.pos.z, x, z); this.pi = 0; return !!this.path; }
  hear(x, z, rad) { // rad = walking distance in metres the noise carries
    if (this.inert || this.state === 'check') return; rad *= this.k.hear; const d = this.w.dist(this.pos.x, this.pos.z, x, z); if (d > rad) return; if (this.state === 'hunt') { if (this.lostT > .5) this.last.set(x, 0, z); return; }
    if (this.state === 'pose' && d > 5) return; const e = 1.2 * Math.random(); this.set('investigate', 1.4 + e); this.goto(x + (Math.random() - .5) * 2, z + (Math.random() - .5) * 2); this.last.set(x, 0, z); this.sfx.play(this.k.notice || 'creak0', this.pos, { hrtf: true, vol: .8, ref: 2.4 });
  }
  sees(P) { if (P.hidden) return false; const dx = P.x - this.pos.x, dz = P.z - this.pos.z, d = Math.hypot(dx, dz), full = this.k.light ? 3.6 + 13 * P.light : this.k.sight, far = P.crouch ? full * .5 : P.light > .15 ? full : full * .7; if (d > far) return false; const f = (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / (d + .001); if (d > 1.5 && f < (this.state === 'hunt' ? -.2 : .35)) return false; return this.w.see(this.pos.x, this.pos.z, P.x, P.z, !P.crouch ? d > 3 : true, P.crouch); }
  turn(x, z, dt, r = 6) { let a = Math.atan2(x - this.pos.x, z - this.pos.z) - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); this.yaw += a * Math.min(1, dt * r); return Math.abs(a); }
  follow(dt, v) { // returns true on arrival
    if (!this.path) { this.spd = 0; return true; } let tx, tz; if (this.pi < this.path.length) { const k = this.path[this.pi], p = cc(k % COLS, (k / COLS) | 0); tx = p.x; tz = p.z; } else { this.spd = 0; return true; }
    if (this.stepTo(tx, tz, dt, v)) return ++this.pi >= this.path.length ? (this.spd = 0, true) : false; if (this.pi < this.path.length - 1 && Math.hypot(tx - this.pos.x, tz - this.pos.z) < .75) this.pi++; return false; // round the corners off
  }
  stepTo(tx, tz, dt, v) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz), a = this.turn(tx, tz, dt, 7); v *= a > 1 ? .35 : 1; this.spd += (v - this.spd) * Math.min(1, dt * 5); const s = Math.min(d, this.spd * dt); if (d > .001) { this.pos.x += dx / d * s; this.pos.z += dz / d * s; }
    const p0 = this.phase; this.phase += s / (.36 + .13 * Math.min(1, this.spd / 2.6)) * 1.25; if (Math.floor(p0 / Math.PI) !== Math.floor(this.phase / Math.PI)) { const m = this.muffle; this.sfx.play(this.k.step + (Math.random() * (this.k.steps || 3) | 0), this.pos, { hrtf: true, vol: .55 + Math.min(1, this.spd / 3) * .7, rate: .85 + Math.random() * .2, muffle: m, ref: 1.8 }); if (Math.random() < .3) this.sfx.play(this.k.rattle || 'creak' + (Math.random() * 2 | 0), this.pos, { hrtf: true, vol: .32, rate: .8 + Math.random() * .5, muffle: m }); }
    return d < .28;
  }
  patrolPoint(P) { // stays loosely near the player; keeps away after a chase
    const w = this.w; let best = null, bs = -1e9; for (let i = 0; i < 14; i++) { const c = 1 + Math.random() * (COLS - 2) | 0, r = 1 + Math.random() * (ROWS - 2) | 0; if (!w.walk(c, r)) continue; const p = cc(c, r), d = Math.hypot(p.x - P.x, p.z - P.z), want = this.rest > 0 ? 26 : 13 - this.level * 2.2; const s = -Math.abs(d - want) + Math.random() * 6 - (this.rest > 0 && d < 12 ? 30 : 0); if (s > bs && w.path(this.pos.x, this.pos.z, p.x, p.z)) { bs = s; best = p; } } return best;
  }
  update(dt, P, echo) {
    const w = this.w, dx = P.x - this.pos.x, dz = P.z - this.pos.z, d = Math.hypot(dx, dz), fast = (1 + this.level * .06) * this.k.speed; this.t -= dt; this.rest = Math.max(0, this.rest - dt); this.cool = Math.max(0, this.cool - dt); this.muffle = w.see(this.pos.x, this.pos.z, P.x, P.z, false) ? 0 : 750; this.d = d;
    if (this.k.shy && this.roaming && this.state !== 'stun' && !P.hidden && P.watching(this)) { if (!this.froze) { this.froze = true; this.sfx.play('creak1', this.pos, { hrtf: true, vol: .5, rate: 1.4 }); } this.spd = 0; this.sync(); this.light(dt); this.fear = Math.max(0, 1 - d / 13); return; } this.froze = false; // caught moving: stands like a toy
    const seen = !this.inert && !['check', 'pose'].includes(this.state) && this.sees(P);
    if (seen && this.state !== 'hunt') { this.seenT += dt * (d < 4 ? 4 : d < 8 ? 1.9 : 1); this.lookOn = 1; this.look.set(P.x, P.y, P.z); this.spd *= .8; if (this.seenT > .75) { this.seenT = 0; this.set('hunt'); this.last.set(P.x, 0, P.z); this.lostT = 0; } } else if (!seen) this.seenT = Math.max(0, this.seenT - dt);
    switch (this.state) {
      case 'patrol': if (this.t > 0) { this.spd = 0; break; } if (!this.path) { const p = (this.k.trail && this.rest <= 0 && Math.random() < .6 && P.trail) || (this.k.light && P.light > .5 && this.rest <= 0 && Math.random() < .5 && w.dist(this.pos.x, this.pos.z, P.x, P.z) < 24 && P) || this.patrolPoint(P); if (p) this.goto(p.x, p.z); else this.t = .5; } if (this.path && this.follow(dt, .95 * fast)) { this.path = null; this.t = .8 + Math.random() * 2.4; const z = w.zoneAt(this.pos.x, this.pos.z); if (this.level > 0 && this.cool <= 0 && z === 'C' && d > 4 && Math.random() < .7 && !w.see(this.pos.x, this.pos.z, P.x, P.z)) { this.cool = 70; this.set('pose', 26); } } break;
      case 'pose': this.spd = 0; if (d < 6 && P.away) { this.turn(P.x, P.z, dt, 2.5); this.lookOn = 1; this.look.set(P.x, P.y, P.z); } if (d < 2.1 && !P.hidden && w.see(this.pos.x, this.pos.z, P.x, P.z)) { this.set('hunt'); this.lostT = 0; this.last.set(P.x, 0, P.z); this.events.burst?.(); } else if (this.t < 0) this.set('patrol', .2); break;
      case 'investigate': if (this.t > 0) { this.spd = 0; this.turn(this.last.x, this.last.z, dt, 3); break; } if (this.follow(dt, 1.75 * fast)) this.set('search', 5); break;
      case 'search': { this.spd = 0; this.yaw += Math.sin(performance.now() / 700) * dt * 1.3; if (this.t < 2.6 && !this.checked) { this.checked = true; const h = Math.random() < (this.k.nosy ? 1 : .7) && this.pickHide(P); if (h) { this.target = h; this.set('approach'); this.goto(h.out.x, h.out.z); break; } } if (this.t < 0) { this.checked = false; this.set('patrol', .4); } break; }
      case 'approach': { const h = this.target; if (this.follow(dt, 1.3 * fast)) { const cx = h.x + h.f[0] * this.k.peer, cz = h.z + h.f[1] * this.k.peer; if (this.stepTo(cx, cz, dt, 1)) { this.set('check', 5.2 + this.level * .7); this.hold = 0; } } break; }
      case 'check': { const h = this.target; this.spd = 0; this.turn(h.x, h.z, dt, 5); this.lookOn = 1; this.look.set(h.x, 1.5, h.z); const mine = P.hidden === h; if (mine) { this.look.y = P.y; if (this.t < 4.4 + this.level * .7) { if (P.motion > 1) this.hold += dt * Math.min(3, P.motion); else this.hold = Math.max(0, this.hold - dt * .25); } if (this.certain || this.hold > .55) { this.certain = false; this.events.catch?.(); return; } } if (this.t < 0) { this.checked = false; this.set('patrol', .1); this.rest = 16; } break; }
      case 'hunt': {
        this.lookOn = 1; if (P.hidden) { if (this.lostT < .7 && !this.certain) this.certain = true; this.lostT += dt; if (this.certain) { this.target = P.hidden; this.set('approach'); this.goto(P.hidden.out.x, P.hidden.out.z); this.events.found?.(); break; } } else if (seen) { this.lostT = 0; this.last.set(P.x, 0, P.z); } else { this.lostT += dt; if (this.lostT < .9) this.last.set(P.x, 0, P.z); }
        this.look.set(P.x, P.y, P.z); this.reach += ((d < 2.6 ? 1 : .25) - this.reach) * Math.min(1, dt * 4); this.jaw += ((d < 3 ? 1 : .45) - this.jaw) * Math.min(1, dt * 5); const v = (2.5 + this.level * .12) * this.k.speed * (P.hidden ? .8 : 1);
        if (!P.hidden && d < .95) { this.events.catch?.(); return; }
        if (seen && d < 3.2 && w.see(this.pos.x, this.pos.z, P.x, P.z)) { this.stepTo(P.x, P.z, dt, v); w.collide(this.pos, .24); this.path = null; this.repath = 0; }
        else { this.repath -= dt; if (this.repath <= 0 || !this.path) { this.repath = .35; this.goto(this.last.x, this.last.z); } if (this.follow(dt, v) && this.lostT > .6) { this.checked = false; this.set('search', 6); } }
        if (this.lostT > 7) { this.checked = false; this.set('search', 6); } break;
      }
      case 'stun': this.spd = 0; this.jaw = .7; if (this.t < 0) { this.rest = 14; this.cool = 30; this.set('patrol'); const p = this.patrolPoint(P); if (p) this.goto(p.x, p.z); } break;
      case 'glimpse': this.spd = 0; this.lookOn = 1; this.look.set(P.x, P.y, P.z); break;
      case 'mimic': this.spd = 0; this.turn(P.x, P.z, dt, 4); this.lookOn = 1; this.look.set(P.x, P.y, P.z); break;
      case 'stage': this.spd = 0; this.lookOn = P.away ? 1 : this.lookOn; if (P.away) this.look.set(P.x, P.y, P.z); break; // eyes follow you, but never while you watch
      default: this.spd = 0;
    }
    this.sync(); if (!this.culled) { this.pose(dt, echo); this.light(dt); }
    const near = this.state === 'hang' || this.state === 'off' || this.state === 'stage' ? 0 : Math.max(0, 1 - d / 13); this.fear = Math.max(near, this.state === 'hunt' ? 1 : 0);
  }
  light(dt) {
    this.tick = (this.tick || 0) + dt; if (this.tick < .08) return; this.tick = 0; const m = this.mat, fl = U.uFl.value[11], sp = U.uFl.value[9];
    if (this.state === 'mimic' && sp > .05) { m.amb.setRGB(.012 * sp, .014 * sp, .015 * sp); m.key.setRGB(.95 * sp, 1.05 * sp, 1.1 * sp); m.keyD.set(-.3, .95, 0); m.rim.setRGB(.5 * sp, .55 * sp, .6 * sp); }
    else if (this.pos.x > 38.6 && this.w.zoneAt(this.pos.x, this.pos.z) === 'S' && fl > .02 && ['stage', 'mimic'].includes(this.state)) { m.amb.setRGB(.02 * fl, .007 * fl, .013 * fl); m.key.setRGB(.34 * fl, .19 * fl, .1 * fl); m.keyD.set(-.68, -.62, .1).normalize(); m.rim.setRGB(1.9 * fl, .5 * fl, 1.15 * fl); } // footlights from below, pink from behind
    else { this.w.ambient(this.pos.x, 1.5, this.pos.z, m.amb, m.key, m.keyD); m.rim.copy(m.key).multiplyScalar(.25); }
    if (this.state === 'check' && this.target) { m.key.setRGB(.3, .21, .13); m.keyD.set(-this.target.f[0], -.7, -this.target.f[1]).normalize(); } // your own light, coming back through the slats
    if (this.strings) { const k = Math.min(1, .2 + m.key.g + U.uLI.value * .3); this.strings.material.color.setRGB(.05 * k, .046 * k, .04 * k); }
  }
  pickHide(P) { let b = null, bd = 13; for (const h of this.w.hides) { const d = this.w.dist(this.last.x, this.last.z, h.out.x, h.out.z) - (P.hidden === h ? (4 + this.level * 1.2) * (this.k.nosy || 1) : 0); if (d < bd) { bd = d; b = h; } } return b; }
}

