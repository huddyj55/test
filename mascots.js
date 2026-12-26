// The Halfpenny Band: four stage mascots that share the hunter's brain in monster.js,
// each with one sense you can learn and beat.
import * as THREE from './vendor/three.module.min.js';
import { Builder, dynMat } from './gfx.js';
import { Monster, V } from './monster.js';
import { CAST, sculptHead, sculptBody, sculptHand } from './sculpt.js';

export { CAST };
const TRAITS = [ // walrus, goat, moth, badger
  { peer: 1.26, sight: 6.5, hear: 1.8, speed: .92, step: 'stomp', steps: 2, rattle: 'wheeze', notice: 'wheeze', cry: 'roar0' },
  { peer: 1.26, sight: 13, hear: .8, speed: 1.22, step: 'hoof', steps: 2, rattle: 'jingle', notice: 'jingle', cry: 'roar1', shy: true },
  { peer: 1.26, sight: 12, hear: .9, speed: 1.06, step: 'cloth', steps: 1, rattle: 'flutter', notice: 'flutter', cry: 'roar2', light: true },
  { peer: 1.26, sight: 12, hear: 1, speed: 1, step: 'stomp', steps: 2, rattle: 'creak0', notice: 'cymbal', cry: 'roar3', nosy: 2.5, trail: true }];
const B = { hips: 0, chest: 1, neck: 2, head: 3, jaw: 4, uaL: 5, faL: 6, haL: 7, uaR: 8, faR: 9, haR: 10, thL: 11, shL: 12, thR: 13, shR: 14, xA: 15, xB: 16 };
const L = { hip: .98, th: .46, sh: .46, ua: .45, fa: .46 }, _a = V(), _d = V(), _p = V();
export class Mascot extends Monster {
  constructor(world, scene, sfx, who) { super(world, scene, sfx, who); }
  static next = 0;
  build(scene) {
    const who = this.who = Mascot.next++, c = CAST[who]; this.k = TRAITS[who]; this.name = c.name; const w = .385 * c.sh, P = [[-1, 0, L.hip, 0], [0, 0, .3, 0], [1, 0, .47, .03], [2, 0, .1, .06], [3, 0, .07, .01], [1, w, .35, 0], [5, 0, -L.ua, 0], [6, 0, -L.fa, 0], [1, -w, .35, 0], [8, 0, -L.ua, 0], [9, 0, -L.fa, 0], [0, .165, -.04, 0], [11, 0, -L.th, 0], [0, -.165, -.04, 0], [13, 0, -L.th, 0], [1, .05, .3, -.2], [1, -.05, .3, -.2]];
    const bones = this.bones = P.map(p => { const o = new THREE.Bone(); o.position.set(p[1], p[2], p[3]); return o; }); P.forEach((p, i) => { if (p[0] >= 0) bones[p[0]].add(bones[i]); }); bones[0].updateMatrixWorld(true); const at = n => { _a.setFromMatrixPosition(bones[n].matrixWorld); return [_a.x, _a.y, _a.z]; };
    const kn = at(B.shL), J = { hips: at(0), chest: at(1), neck: at(2), sh: at(B.uaL), el: at(B.faL), wr: at(B.haL), th: at(B.thL), kn, an: [kn[0], kn[1] - L.sh, 0] }, g = [[.3, .2, .16], [.36, .3, .22], [.17, .2, .19], [.12, .11, .11]][who];
    const bake = near => { const b = new Builder(); sculptBody(b, who, J, B, near); sculptHead(b, who, at(3), B.head, B.jaw, near ? .03 : .05, near); for (const [n, s] of [[B.haL, 1], [B.haR, -1]]) sculptHand(b, at(n), n, s, g, near ? .026 : .042); return b.build({ skin: true }); }; // near = the detailed suit, far = a light stand-in for distance and shadows
    this.mat = dynMat({ tri: true }); const make = near => { const geo = bake(near), m = new THREE.SkinnedMesh(geo, this.mat); m.boundingSphere = geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), 2.1); return m; }; this.mesh = make(true); this.far = make(false); this.mesh.add(bones[0]); this.mesh.add(this.far); this.mesh.updateMatrixWorld(true); const sk = new THREE.Skeleton(bones); this.mesh.bind(sk); this.far.bind(sk, this.mesh.bindMatrix); this.far.layers.set(6); bones[B.head].scale.setScalar([1.3, 1.24, 1.24, 1.32][who]); scene.add(this.mesh); this.tris = [this.mesh, this.far].map(m => m.geometry.index.count / 3); this.sing = 0; this.run = 0; this.lean = 0; this.twitch = 0;
  }
  detail(d) { const f = d > (this.lod ? 6 : 6.8); if (f === this.lod) return; this.lod = f; if (f) { this.mesh.layers.set(5); this.far.layers.enable(0); } else { this.mesh.layers.set(0); this.far.layers.set(6); } }
  drawFace() { }
  pose(dt) {
    const hot = this.state === 'hunt' || this.state === 'catch', st = Math.min(.1, dt), b = this.bones, w = this.who, now = (this.clock = (this.clock || w * 7) + st), k = 1 - Math.exp(-st * 8), stage = this.state === 'stage', still = stage || this.state === 'pose', mv = Math.min(1, this.spd / .7), ph = this.phase, check = this.state === 'check';
    this.run += ((this.state === 'hunt' ? Math.min(1, this.spd / 1.6) : 0) - this.run) * k; const R = this.run; // 0 = upright shamble, 1 = down on its knuckles
    if ((this.twitch -= st) < -rnd2(2.5, 7)) { this.twitch = .16 + Math.random() * .2; this.tw = [(Math.random() - .5) * .9, (Math.random() - .5) * .7, (Math.random() - .5) * .5]; } const T = this.twitch > 0 && !stage ? 1 : 0;
    const wantC = check ? .3 : hot ? .1 : this.lean * .16, wantH = check ? .62 : stage ? .2 + this.lean * .42 : this.state === 'catch' ? .25 : .34; this.crouch += (wantC - this.crouch) * k; this.hunch += (wantH - this.hunch) * k;
    const gal = Math.sin(ph) * R, hip = L.hip - .03 - this.crouch * .42 - R * .16 - Math.abs(Math.sin(ph)) * (.04 + .06 * R) * mv; b[0].position.set(Math.cos(ph) * .045 * mv * (1 - R), hip, 0); b[0].rotation.set(R * .32 + gal * .12, Math.sin(ph) * .13 * mv, Math.cos(ph) * .13 * mv * (1 - R * .6));
    b[B.chest].rotation.set(this.hunch + R * .62 + gal * .1 + .02 * Math.sin(now * 1.4), -Math.sin(ph) * .2 * mv, -Math.cos(ph) * .1 * mv + (still ? .05 * Math.sin(now * .5 + w) : 0)); b[0].updateMatrixWorld(true);
    const inv0 = this._inv0 ||= new THREE.Matrix4(), root = this.mesh.matrixWorld; inv0.copy(b[0].matrixWorld).invert(); for (const [s, a, c, o] of [[1, B.thL, B.shL, 0], [-1, B.thR, B.shR, Math.PI]]) { const p = ph + o; _d.set(s * (.19 + .05 * R), .06 + Math.max(0, Math.cos(p)) * (.1 + .13 * R) * mv, Math.sin(p) * (.2 + .26 * R) * mv - .06 * R).applyMatrix4(root).applyMatrix4(inv0); this.ik(b[a], b[c], _d, L.th, L.sh, _p.set(s * .3, 0, 1)); }
    b[0].updateMatrixWorld(true); const inv = this._inv ||= new THREE.Matrix4(); inv.copy(b[B.chest].matrixWorld).invert();
    for (const [s, u, f, h, o] of [[1, B.uaL, B.faL, B.haL, Math.PI], [-1, B.uaR, B.faR, B.haR, 0]]) {
      const p = ph + o + .5; _d.set(s * (.5 + .03 * Math.sin(now * .8 + s)), .5 - this.lean * .1, .14 + Math.sin(p) * .2 * mv); if (R > .01) { _a.set(s * .46, .24 + Math.max(0, Math.cos(p)) * .3, .72 + Math.sin(p) * .4); _d.lerp(_a, R); } // arms hang to the knees, or take the weight
      _d.applyMatrix4(root).applyMatrix4(inv); if (stage && this.lean < .2 && w === 1 && s > 0) _d.set(.5, .52, .36); if (stage && this.lean < .2 && w === 2) _d.set(s * .1, -.02, .44);
      if (this.state === 'stun') _d.set(s * .14, .62 + .04 * Math.sin(now * 21), .34); if (check) _d.lerp(_a.set(s * .3, .52, .5), .9); if (this.reach > .01) { _a.copy(this.look).applyMatrix4(inv); _a.x += s * .24; _a.y -= .08; _d.lerp(_a, this.reach * (1 - R * .75)); }
      const T0 = s > 0 ? (this.tl ||= _d.clone()) : (this.tr ||= _d.clone()); T0.lerp(_d, Math.min(1, k * 2)); this.ik(b[u], b[f], T0, L.ua, L.fa, _p.set(s, -.2, -.7)); b[h].rotation.set(-.1 - this.reach * .6 - R * .9 + .05 * Math.sin(now * 1.7 + s), 0, s * (.1 + .07 * Math.sin(now * 1.3 + s)));
    }
    let hy = 0, hp = 0, hr = this.roll * (.7 - .35 * R); if (this.lookOn) { _a.copy(this.look).applyMatrix4(inv); hy = THREE.MathUtils.clamp(Math.atan2(_a.x, _a.z), -1.35, 1.35); hp = THREE.MathUtils.clamp(-Math.atan2(_a.y - .8, Math.hypot(_a.x, _a.z)), -1.25, .8); } else hp = -this.hunch * .7; if (this.state === 'stun') { hr = Math.sin(now * 27) * .4; hp = .5; } if (T) { hy += this.tw[0]; hr += this.tw[1]; hp += this.tw[2]; }
    if (Math.random() < st * .3 && this.state !== 'pose') this.roll = (Math.random() - .5) * 1.1; const H = b[B.head], hk = T ? .8 : Math.min(1, k * (stage ? .35 : 1.3)); H.rotation.order = 'YXZ'; H.rotation.x += (hp - H.rotation.x) * hk; H.rotation.y += (hy - H.rotation.y) * hk; H.rotation.z += (hr - H.rotation.z) * hk;
    const jaw = Math.max(this.jaw, stage && this.sing ? .3 + .3 * Math.sin(now * 7.5 + w) : 0, hot ? .35 + .3 * Math.abs(Math.sin(now * 11)) : .06 + .05 * Math.sin(now * 1.1)); b[B.jaw].rotation.x = jaw * [.62, .44, .56, .6][w]; b[B.jaw].position.y = .07 - jaw * .02; const fl = this.spd > .3 || hot ? .4 * Math.sin(now * 26) : .06 * Math.sin(now * 1.2); b[B.xA].rotation.set(.15, fl + .1, 0); b[B.xB].rotation.set(.15, -fl - .1, 0); this.mesh.updateMatrixWorld(true);
  }
}
const rnd2 = (a, b) => a + Math.random() * (b - a);
