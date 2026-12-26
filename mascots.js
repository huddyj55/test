// The Halfpenny Band: four stage mascots that share the hunter's brain in monster.js,
// each with one sense you can learn and beat.
import * as THREE from './vendor/three.module.min.js';
import { Builder, dynMat } from './gfx.js';
import { Monster, V } from './monster.js';
import { CAST, sculptHead, sculptBody, sculptHand } from './sculpt.js';

export { CAST };
const TRAITS = [ // walrus, goat, moth, badger
  { sight: 6.5, hear: 1.8, speed: .92, step: 'stomp', steps: 2, rattle: 'wheeze', notice: 'wheeze', cry: 'roar0' },
  { sight: 13, hear: .8, speed: 1.22, step: 'hoof', steps: 2, rattle: 'jingle', notice: 'jingle', cry: 'roar1', shy: true },
  { sight: 12, hear: .9, speed: 1.06, step: 'cloth', steps: 1, rattle: 'flutter', notice: 'flutter', cry: 'roar2', light: true },
  { sight: 12, hear: 1, speed: 1, step: 'stomp', steps: 2, rattle: 'creak0', notice: 'cymbal', cry: 'roar3', nosy: 2.5, trail: true }];
const B = { hips: 0, chest: 1, neck: 2, head: 3, jaw: 4, uaL: 5, faL: 6, haL: 7, uaR: 8, faR: 9, haR: 10, thL: 11, shL: 12, thR: 13, shR: 14, xA: 15, xB: 16 };
const L = { hip: .84, th: .4, sh: .4, ua: .34, fa: .33 }, _a = V(), _d = V(), _p = V(), _t = V();
export class Mascot extends Monster {
  constructor(world, scene, sfx, who) { super(world, scene, sfx, who); }
  static next = 0;
  build(scene) {
    const who = this.who = Mascot.next++, c = CAST[who]; this.k = TRAITS[who]; this.name = c.name; const w = .27 * c.sh, P = [[-1, 0, L.hip, 0], [0, 0, .2, 0], [1, 0, .4, 0], [2, 0, .1, .015], [3, 0, .06, .02], [1, w, .32, 0], [5, 0, -L.ua, 0], [6, 0, -L.fa, 0], [1, -w, .32, 0], [8, 0, -L.ua, 0], [9, 0, -L.fa, 0], [0, .125, -.02, 0], [11, 0, -L.th, 0], [0, -.125, -.02, 0], [13, 0, -L.th, 0], [1, .05, .3, -.14], [1, -.05, .3, -.14]];
    const bones = this.bones = P.map(p => { const o = new THREE.Bone(); o.position.set(p[1], p[2], p[3]); return o; }); P.forEach((p, i) => { if (p[0] >= 0) bones[p[0]].add(bones[i]); });
    // sculpted with arms and legs held apart, so nothing melts together
    for (const [u, f, t, s] of [[B.uaL, B.faL, B.thL, 1], [B.uaR, B.faR, B.thR, -1]]) { bones[u].rotation.z = s * .95; bones[f].rotation.z = s * -.12; bones[t].rotation.z = s * .1; } bones[0].updateMatrixWorld(true); const at = n => { _a.setFromMatrixPosition(bones[n].matrixWorld); return [_a.x, _a.y, _a.z]; };
    const an = new THREE.Object3D(); an.position.set(0, -L.sh, 0); bones[B.shL].add(an); an.updateMatrixWorld(true); const ap = _a.setFromMatrixPosition(an.matrixWorld).toArray(); bones[B.shL].remove(an);
    const J = { hips: at(0), hipsT: [0, L.hip + .06, 0], chest: at(1), neck: at(2), neckT: at(3), sh: at(B.uaL), el: at(B.faL), wr: at(B.haL), th: at(B.thL), kn: at(B.shL), an: ap, hand: s => at(s > 0 ? B.haL : B.haR) };
    const g = [[.62, .57, .48], [.16, .13, .11], [.24, .19, .2], [.58, .54, .47]][who], bake = near => { // near = the detailed suit, far = a light stand-in for distance and shadows
      const b = new Builder(); sculptBody(b, who, J, B, near ? .045 : .075); sculptHead(b, who, at(3), B.head, B.jaw, near ? .0245 : .044, near);
      for (const [n, s] of [[B.haL, 1], [B.haR, -1]]) { const h = new Builder(); sculptHand(h, [0, 0, 0], n, s, g, near ? .019 : .032); const q = bones[n].matrixWorld, m3 = new THREE.Matrix3().getNormalMatrix(q), base = b.count; for (let i = 0; i < h.count; i++) { _a.fromArray(h.p, i * 3).applyMatrix4(q); _d.fromArray(h.n, i * 3).applyMatrix3(m3).normalize(); b.bone = n; b.vert(_a.x, _a.y, _a.z, _d.x, _d.y, _d.z, h.u[i * 2], h.u[i * 2 + 1], h.t.slice(i * 3, i * 3 + 3), h.m[i * 2], h.m[i * 2 + 1]); } for (const i of h.i) b.i.push(base + i); }
      return b.build({ skin: true }); };
    this.mat = dynMat({ tri: true }); const make = near => { const geo = bake(near), m = new THREE.SkinnedMesh(geo, this.mat); m.boundingSphere = geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 1.7); return m; }; this.mesh = make(true); this.far = make(false); this.mesh.add(bones[0]); this.mesh.add(this.far); this.mesh.updateMatrixWorld(true); const sk = new THREE.Skeleton(bones); this.mesh.bind(sk); this.far.bind(sk, this.mesh.bindMatrix); this.far.layers.set(6); bones[B.head].scale.setScalar(1.2); scene.add(this.mesh); this.tris = [this.mesh, this.far].map(m => m.geometry.index.count / 3); this.sing = 0;
  }
  detail(d) { const f = d > (this.lod ? 7.5 : 8.5); if (f === this.lod) return; this.lod = f; if (f) { this.mesh.layers.set(5); this.far.layers.enable(0); } else { this.mesh.layers.set(0); this.far.layers.set(6); } }
  drawFace() { }
  pose(dt) {
    const hot = this.state === 'hunt' || this.state === 'catch', st = Math.min(.1, dt);
    const b = this.bones, w = this.who, now = performance.now() / 1000 + w * 7, k = 1 - Math.exp(-st * 9), stage = this.state === 'stage', still = stage || this.state === 'pose', mv = Math.min(1, this.spd / .7), run = Math.min(1, this.spd / 2.4), ph = this.phase, beat = stage && this.sing ? Math.sin(now * 7.5) : 0;
    this.crouch += ((this.state === 'check' ? .3 : hot ? .22 : 0) - this.crouch) * k; this.hunch += ((this.state === 'check' ? .4 : hot ? .34 : still ? .02 : .12) - this.hunch) * k; const hip = L.hip - .02 - this.crouch * .3 - Math.abs(Math.sin(ph)) * .035 * mv + Math.abs(beat) * .008;
    b[0].position.set(Math.cos(ph) * .03 * mv, hip, 0); b[0].rotation.set(0, Math.sin(ph) * .16 * mv, Math.cos(ph) * .1 * mv); b[B.chest].rotation.set(this.hunch + .012 * Math.sin(now * 1.5), -Math.sin(ph) * .22 * mv, -Math.cos(ph) * .08 * mv + beat * .03);
    for (const [s, a, c, o] of [[1, B.thL, B.shL, 0], [-1, B.thR, B.shR, Math.PI]]) { const p = ph + o; _d.set(s * .15, -hip + .06 + Math.max(0, Math.cos(p)) * (.09 + .09 * run) * mv, Math.sin(p) * (.17 + .2 * run) * mv + .01); this.ik(b[a], b[c], _d, L.th, L.sh, _p.set(s * .25, 0, 1)); }
    b[0].updateMatrixWorld(true); const inv = this._inv ||= new THREE.Matrix4(); inv.copy(b[B.chest].matrixWorld).invert();
    for (const [s, u, f, h, o] of [[1, B.uaL, B.faL, B.haL, Math.PI], [-1, B.uaR, B.faR, B.haR, 0]]) {
      const sw = Math.sin(ph + o) * .16 * mv, idle = [[s * .23, -.05 + (stage ? .03 * Math.max(0, beat * s) : 0), .37], s > 0 ? [.36, .5, .24] : [-.4, -.26, .1], [s * .07, .04, .31], [s * (stage ? .24 - .05 * beat : .36), .02, .32]][w]; _d.fromArray(idle); if (!still) { _d.lerp(_a.set(s * .42, -.27, .1), w === 3 || w === 0 ? .55 : .9); _d.z += sw; }
      if (this.state === 'stun') _d.set(s * .12, .56 + .03 * Math.sin(now * 23), .3); if (this.reach > .01) { _a.copy(this.look).applyMatrix4(inv); _a.x += s * (w === 3 ? .5 : .16); _a.y -= w === 3 ? .2 : .05; _d.lerp(_a, this.reach); }
      const T0 = s > 0 ? (this.tl ||= _d.clone()) : (this.tr ||= _d.clone()); T0.lerp(_d, Math.min(1, k * 1.5)); this.ik(b[u], b[f], T0, L.ua, L.fa, _p.set(s, -.35, -.5)); b[h].rotation.set(-.2 - this.reach * .5 + (w === 1 && stage && s > 0 ? .5 : 0), 0, s * (.12 + .08 * Math.sin(now * 2 + s)));
    }
    let hy = 0, hp = 0, hr = this.roll * .6; if (this.lookOn) { _a.copy(this.look).applyMatrix4(inv); hy = THREE.MathUtils.clamp(Math.atan2(_a.x, _a.z), -1.3, 1.3); hp = THREE.MathUtils.clamp(-Math.atan2(_a.y - .78, Math.hypot(_a.x, _a.z)), -.6, .7); } if (this.state === 'stun') { hr = Math.sin(now * 29) * .4; hp = .4; } if (stage && !this.lookOn) hr = beat * .06;
    if (Math.random() < st * .35 && this.state !== 'pose') this.roll = (Math.random() - .5) * .7; const H = b[B.head], hk = Math.min(1, k * (stage ? .5 : 1.3)); H.rotation.order = 'YXZ'; H.rotation.x += (hp - H.rotation.x) * hk; H.rotation.y += (hy - H.rotation.y) * hk; H.rotation.z += (hr - H.rotation.z) * hk;
    const jaw = Math.max(this.jaw, stage && this.sing ? .3 + .3 * Math.sin(now * 7.5 + w) : 0, hot ? .25 + .2 * Math.abs(Math.sin(now * 9)) : .08); b[B.jaw].rotation.x = jaw * [.5, .3, .36, .44][w]; b[B.jaw].position.y = .06 - jaw * .012; const fl = this.spd > .3 || hot ? .35 * Math.sin(now * 26) : .06 * Math.sin(now * 1.2); b[B.xA].rotation.set(.12, fl + .1, 0); b[B.xB].rotation.set(.12, -fl - .1, 0); this.mesh.updateMatrixWorld(true);
  }
}
