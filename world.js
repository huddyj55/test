// The basement of the Vesper Puppet Works: layout, props, baked light, navigation.
import * as THREE from './vendor/three.module.min.js';
import { Builder, T, U, mkMat, dynMat, rng } from './gfx.js';

/* One character = one 2 m square.  # wall   . corridor   = shutter   a alcove with a wardrobe
   W workshop  C costume store  B boiler room  S stage  R voice booth  L lift bay */
export const MAP = [
  '########################',
  '#RRRR#SSSSSSSSS#WWWWWW##',
  '#RRRR#SSSSSSSSS#WWWWWW##',
  '#RRRR.SSSSSSSSS#WWWWWW##',
  '#RRRR#SSSSSSSSS#WWWWWW##',
  '##=###SSSSSSSSS###.#####',
  '##.#####.######a##.#####',
  '##.#####=###.......#####',
  '##...........#####.#####',
  '####.##a###.######.#####',
  '#BBBBB##CCCCCCCC##.#####',
  '#BBBBB##CCCCCCCC##LLLL##',
  '#BBBBB..CCCCCCCC..LLLL##',
  '#BBBBB##CCCCCCCC##LLLL##',
  '#BBBBB##CCCCCCCC###.####',
  '###.########.######.####',
  '###.................####',
  '#########a##############',
  '########################'];
export const COLS = 24, ROWS = MAP.length, CS = 2;
export const cc = (c, r) => ({ x: c * CS + 1, z: r * CS + 1 });
export const ch = (c, r) => (MAP[r] && MAP[r][c]) || '#';
const G = { teal: [.46, .6, .55], bone: [.9, .86, .74], ox: [.62, .13, .11], wood: [.8, .7, .6], dark: [.35, .33, .32], white: [1, 1, 1], brass: [.95, .72, .34], iron: [.55, .55, .55] };
const ZONES = {
  '.': { h: 2.8, floor: [T.tile, [.85, .88, .8], .35], ceil: [T.plaster, [.4, .42, .38]], low: [T.plaster, [.2, .36, .32]], high: [T.plaster, [.66, .68, .58]], split: 1.2 },
  L: { h: 3, floor: [T.concrete, [.8, .8, .76], .15], ceil: [T.concrete, [.5, .5, .5]], low: [T.brick, [.85, .85, .85]], high: [T.brick, [.85, .85, .85]], split: 1.2 },
  W: { h: 3.3, floor: [T.planks, [.75, .72, .68], .1], ceil: [T.planks, [.4, .38, .36]], low: [T.brick, [1, .95, .9]], high: [T.brick, [1, .95, .9]], split: 1.2 },
  C: { h: 3, floor: [T.planks, [.7, .55, .48], .15], ceil: [T.plaster, [.35, .3, .28]], low: [T.planks, [.42, .3, .26]], high: [T.paper, [.95, .26, .2]], split: 1.1 },
  B: { h: 3.8, floor: [T.concrete, [.6, .56, .52], .3], ceil: [T.concrete, [.35, .32, .3]], low: [T.brick, [.7, .62, .58]], high: [T.brick, [.7, .62, .58]], split: 1.2 },
  S: { h: 5.4, floor: [T.planks, [.55, .46, .42], .25], ceil: [T.plain, [.05, .05, .05]], low: [T.planks, [.3, .2, .18]], high: [T.cloth, [.42, .07, .06]], split: 1 },
  R: { h: 2.8, floor: [T.cloth, [.3, .1, .09], 0], ceil: [T.linen, [.4, .38, .32]], low: [T.planks, [.6, .48, .4]], high: [T.linen, [.75, .68, .5]], split: 1 }
};
export const zoneOf = (c, r) => { const k = ch(c, r); return k === '=' || k === 'a' ? '.' : k; };

export class World {
  constructor(scene) {
    this.scene = scene; this.aabbs = []; this.dyn = []; this.shut = true; this.nav = new Uint8Array(COLS * ROWS); this.tall = new Uint8Array(COLS * ROWS);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) this.nav[r * COLS + c] = ch(c, r) !== '#' && ch(c, r) !== 'a' ? 1 : 0;
    this.lamps = []; this.hides = []; this.chunks = new Map(); this.heads = []; this.stand = []; this.sit = []; this.r = rng(77);
    this.matBaked = mkMat({ BAKED: 1 }); this.matAtlas = mkMat({ BAKED: 1, ATLAS: 1 }, {}, { side: THREE.DoubleSide });
    this.shell(); this.lights(); this.props(); this.atlas(); this.finish();
  }
  /* ----- queries ----- */
  solid(c, r) { const k = ch(c, r); return k === '#' || (k === '=' && this.shut); }
  walk(c, r) { return this.nav[r * COLS + c] === 1 && !this.solid(c, r); }
  zoneAt(x, z) { return zoneOf(Math.floor(x / CS), Math.floor(z / CS)); }
  see(x0, z0, x1, z1, tall = true) { // grid line of sight
    const dx = x1 - x0, dz = z1 - z0, n = Math.ceil(Math.hypot(dx, dz) / .25);
    for (let i = 1; i < n; i++) { const c = Math.floor((x0 + dx * i / n) / CS), r = Math.floor((z0 + dz * i / n) / CS); if (this.solid(c, r) || (tall && this.tall[r * COLS + c])) return false; }
    return true;
  }
  path(x0, z0, x1, z1) { // breadth-first search over a 24 x 19 grid: microseconds
    const s = Math.floor(z0 / CS) * COLS + Math.floor(x0 / CS), e = this.nearest(x1, z1); if (e < 0) return null; if (s === e) return [];
    const from = this._from ||= new Int16Array(COLS * ROWS), q = this._q ||= new Int16Array(COLS * ROWS); from.fill(-1); let a = 0, b = 0; q[b++] = e; from[e] = e;
    while (a < b) { const k = q[a++]; if (k === s) break; const c = k % COLS, r = (k / COLS) | 0; for (let i = 0; i < 4; i++) { const cc2 = c + (i === 0) - (i === 1), r2 = r + (i === 2) - (i === 3), n = r2 * COLS + cc2; if (from[n] === -1 && (this.walk(cc2, r2) || n === s)) { from[n] = k; q[b++] = n; } } }
    if (from[s] === -1) return null; const out = []; let k = s; while (k !== e) { k = from[k]; out.push(k); } return out;
  }
  nearest(x, z) { const c = Math.floor(x / CS), r = Math.floor(z / CS); if (this.walk(c, r)) return r * COLS + c; let best = -1, bd = 1e9; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (this.walk(c + i, r + j)) { const p = cc(c + i, r + j), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = (r + j) * COLS + c + i; } } return best; }
  dist(x0, z0, x1, z1) { const p = this.path(x0, z0, x1, z1); return p ? p.length * CS : 999; }
  collide(p, rad = .27) { // push a point out of walls and furniture
    for (let it = 0; it < 2; it++) {
      const c = Math.floor(p.x / CS), r = Math.floor(p.z / CS);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (this.solid(c + i, r + j)) this.push(p, (c + i) * CS, (r + j) * CS, (c + i + 1) * CS, (r + j + 1) * CS, rad);
      for (const b of this.aabbs) if (!b.off && p.x > b.x0 - rad && p.x < b.x1 + rad && p.z > b.z0 - rad && p.z < b.z1 + rad) this.push(p, b.x0, b.z0, b.x1, b.z1, rad);
    }
  }
  push(p, x0, z0, x1, z1, rad) {
    const nx = Math.max(x0, Math.min(p.x, x1)), nz = Math.max(z0, Math.min(p.z, z1)); let dx = p.x - nx, dz = p.z - nz; const d = Math.hypot(dx, dz);
    if (d >= rad) return; if (d > 1e-5) { p.x = nx + dx / d * rad; p.z = nz + dz / d * rad; return; }
    const l = p.x - x0, rr = x1 - p.x, t = p.z - z0, bb = z1 - p.z, m = Math.min(l, rr, t, bb); if (m === l) p.x = x0 - rad; else if (m === rr) p.x = x1 + rad; else if (m === t) p.z = z0 - rad; else p.z = z1 + rad;
  }
  ambient(x, y, z, out) { // baked light at a point, for things that move
    let R = .006, Gg = .009, Bb = .009; for (const l of this.lamps) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l.rad * l.rad || !this.see(x, z, l.x, l.z, false)) continue; const k = l.i * .5 * (1 - Math.sqrt(d2) / l.rad) ** 2 * U.uFl.value[l.g]; R += l.c[0] * k; Gg += l.c[1] * k; Bb += l.c[2] * k; }
    return out.setRGB(R, Gg, Bb);
  }
  /* ----- building ----- */
  chunk(x, z) { const k = Math.floor(x / 16) + ',' + Math.floor(z / 14); if (!this.chunks.has(k)) this.chunks.set(k, new Builder()); return this.chunks.get(k); }
  solidBox(x0, z0, x1, z1, nav = true) { const b = { x0, z0, x1, z1 }; this.aabbs.push(b); if (nav) for (let r = Math.floor(z0 / CS); r <= Math.floor((z1 - .01) / CS); r++) for (let c = Math.floor(x0 / CS); c <= Math.floor((x1 - .01) / CS); c++) { const p = cc(c, r); if (p.x > x0 - .35 && p.x < x1 + .35 && p.z > z0 - .35 && p.z < z1 + .35) this.nav[r * COLS + c] = 0; } return b; }
  shell() {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]], dirt = (x, y, z) => .72 + .28 * Math.sin(x * 1.7 + Math.sin(z * 2.1) * 1.3) * Math.cos(z * 1.3 + x * .4);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (ch(c, r) === '#') continue; const Z = ZONES[zoneOf(c, r)], x = c * CS, z = r * CS, b = this.chunk(x, z), h = Z.h;
      const near = (px, pz) => { let k = 0; for (const [i, j] of [[.3, .3], [-.3, .3], [.3, -.3], [-.3, -.3]]) k += ch(Math.floor((px + i) / CS), Math.floor((pz + j) / CS)) !== '#' ? 1 : 0; return .5 + .125 * k; };
      b.grid([x, 0, z + CS], [CS, 0, 0], [0, 0, -CS], 3, 3, Z.floor[0], Z.floor[1], Z.floor[2], { shade: (a, y, d) => near(a, d) * dirt(a, y, d) });
      b.grid([x, h, z], [CS, 0, 0], [0, 0, CS], 3, 3, Z.ceil[0], Z.ceil[1], 0, { shade: (a, y, d) => near(a, d) });
      for (const [dx, dz] of dirs) {
        const k = ch(c + dx, r + dz), nx = -dx, nz = -dz, u = [nz * CS, 0, -nx * CS]; // u = up x n
        const ox = x + 1 + dx - u[0] / 2, oz = z + 1 + dz - u[2] / 2;
        const strip = (y0, y1, m, nv) => { if (y1 - y0 > .02) b.grid([ox, y0, oz], u, [0, y1 - y0, 0], 3, nv, m[0], m[1], .06, { shade: (a, y, d) => (y < .25 ? .6 : 1) * dirt(a + y, 0, d) }); };
        if (k === '#') { strip(0, Z.split, Z.low, 2); strip(Z.split, h, Z.high, h > 4 ? 5 : 3); b.box(ox + u[0] / 2 + nx * .025, Z.split, oz + u[2] / 2 + nz * .025, nx ? .05 : CS, .07, nz ? .05 : CS, T.planks, [.35, .28, .24], .2); b.box(ox + u[0] / 2 + nx * .02, .08, oz + u[2] / 2 + nz * .02, nx ? .04 : CS, .16, nz ? .04 : CS, T.planks, [.22, .18, .16]); }
        else { const nh = ZONES[zoneOf(c + dx, r + dz)].h; if (nh < h) strip(nh, h, Z.high, h - nh > 1.5 ? 3 : 1); }
      }
      if ('.='.includes(ch(c, r)) && ((c * 7 + r * 3) % 4 === 0)) { const v = ch(c, r - 1) !== '#' && ch(c, r + 1) !== '#'; for (const s of [-.55, -.38]) b.cyl(x + 1 + (v ? s : 0), 2.62, z + 1 + (v ? 0 : s), .05, .05, 2, 6, T.rust, [.8, .8, .8], .2, v ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2]); }
    }
    // door frames where a corridor meets a room
    for (const [c, r, ax] of [[18, 5, 'z'], [16, 12, 'x'], [7, 12, 'x'], [11, 9, 'z'], [12, 15, 'z'], [4, 9, 'z'], [3, 15, 'z'], [8, 6, 'z'], [5, 3, 'x'], [2, 6, 'z'], [18, 10, 'z'], [19, 14, 'z'], [8, 7, 'z'], [2, 5, 'z']]) {
      const p = cc(c, r), b = this.chunk(p.x, p.z), m = [T.planks, [.3, .24, .2], .15]; for (const s of [-.93, .93]) b.box(p.x + (ax === 'z' ? s : 0), 1.25, p.z + (ax === 'z' ? 0 : s), .14, 2.5, .14, ...m); b.box(p.x, 2.55, p.z, ax === 'z' ? 2 : .16, .5, ax === 'z' ? .16 : 2, ...m);
    }
  }
  lamp(c, r, y, col, i, rad, g, style = 'shade', dx = 0, dz = 0) {
    const p = cc(c, r); p.x += dx; p.z += dz; const l = { x: p.x, y, z: p.z, c: col, i, rad, g }; this.lamps.push(l); const b = this.chunk(p.x, p.z), h = ZONES[zoneOf(c, r)].h; b.grp = g;
    if (style === 'shade') { b.cyl(p.x, (y + h) / 2 + .1, p.z, .012, .012, h - y, 4, T.metal, G.dark); b.cyl(p.x, y + .12, p.z, .2, .05, .16, 10, T.metal, G.teal, .3); b.ball(p.x, y + .03, p.z, .055, T.plain, [col[0], col[1], col[2]], -5, [1, 1, 1], 6); }
    if (style === 'tube') { b.box(p.x, h - .05, p.z, .9, .07, .16, T.metal, G.iron, .2); b.box(p.x, h - .1, p.z, .8, .04, .05, T.plain, col, -3); }
    b.grp = 0;
  }
  lights() {
    const sick = [.62, 1, .76], warm = [1, .66, .36], red = [1, .16, .08], cold = [.75, .92, 1];
    this.lamp(19, 12, 2.4, warm, 1.5, 7, 1); this.lamp(21, 11, 2.2, warm, .7, 3.5, 1, 'none');
    this.lamp(18, 8, 2.7, sick, .9, 6, 2, 'tube'); this.lamp(14, 7, 2.7, sick, .75, 6, 2, 'tube'); this.lamp(9, 8, 2.7, sick, .7, 6, 3, 'tube'); this.lamp(3, 8, 2.7, sick, .6, 6, 3, 'tube');
    this.lamp(18, 16, 2.7, sick, .55, 6, 4, 'tube'); this.lamp(10, 16, 2.7, sick, .5, 6, 4, 'tube'); this.lamp(4, 16, 2.7, sick, .4, 5, 4, 'tube');
    this.lamp(18, 1, 1.75, warm, 1.7, 7, 5, 'shade', .5, .6); this.lamp(20, 4, 2.3, warm, .8, 6, 5);
    this.lamp(11, 12, 2.3, warm, .7, 6, 6); this.lamp(15, 10, 2.3, red, .35, 4, 6);
    this.lamp(1, 12, .6, red, 2.4, 7, 7, 'none', 1.6, 0); this.lamp(4, 10, 2.6, warm, .5, 5, 7);
    this.lamp(12, 3, 4.6, cold, 2.6, 7, 9, 'none', 1.2, 0); this.lamp(7, 1, 2.4, red, .4, 5, 8, 'none'); this.lamp(8, 5, 2.4, sick, .35, 5, 8, 'none');
    this.lamp(1, 2, 2.2, red, .9, 5, 10); this.lamp(3, 2, 1.7, warm, .9, 5, 10); this.lamp(2, 6, 2.7, sick, .4, 5, 3, 'tube');
  }
  wardrobe(x, z, f) { // f = facing [dx,dz]
    const b = this.chunk(x, z), ry = Math.atan2(f[0], f[1]), M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z), tint = [.42, .28, .2], bx = (px, py, pz, w, h, d, t = tint, rx = 0) => b.geo(new THREE.BoxGeometry(w, h, d), M.clone().multiply(Builder.M(px, py, pz, rx)), T.planks, t, .2);
    bx(0, 1.05, -.42, 1.1, 2.1, .04); bx(-.55, 1.05, 0, .05, 2.1, .88); bx(.55, 1.05, 0, .05, 2.1, .88); bx(0, 2.12, 0, 1.2, .06, .96); bx(0, .03, 0, 1.1, .06, .88); bx(0, 2.2, .03, 1.26, .12, 1);
    for (const s of [-.27, .27]) { bx(s, .5, .43, .5, .9, .04); bx(s, 1.99, .43, .5, .2, .04); for (const e of [-.235, .235]) bx(s + e, 1.42, .43, .05, .95, .04); for (let i = 0; i < 9; i++) bx(s, 1 + i * .105, .43, .44, .055, .015, [.5, .34, .25], .7); b.geo(new THREE.SphereGeometry(.03, 6, 5), M.clone().multiply(Builder.M(s * .2, 1.0, .47)), T.metal, G.brass, .8); }
    this.solidBox(x - .56, z - .56, x + .56, z + .56, false); this.hides.push({ x, z, f, yaw: Math.atan2(-f[0], -f[1]), out: { x: x + f[0] * 1.05, z: z + f[1] * 1.05 } });
  }
  rack(x0, x1, z) { // coat rack that blocks sight
    for (let x = x0; x < x1; x += 2) { const r = Math.floor(z / CS), c = Math.floor(x / CS); this.tall[r * COLS + c] = 1; this.nav[r * COLS + c] = 0; } const b = this.chunk((x0 + x1) / 2, z); b.cyl((x0 + x1) / 2, 1.95, z, .02, .02, x1 - x0, 6, T.metal, G.iron, .5, [0, 0, Math.PI / 2]);
    for (const x of [x0 + .05, x1 - .05]) { b.cyl(x, .97, z, .025, .025, 1.95, 6, T.metal, G.iron, .4); b.box(x, .03, z, .06, .06, .8, T.metal, G.iron); }
    const cols = [[.5, .08, .07], [.16, .26, .24], [.62, .55, .42], [.2, .17, .16], [.42, .3, .12]]; let x = x0 + .16; while (x < x1 - .12) { const w = .1 + this.r() * .1, l = 1.1 + this.r() * .45, t = cols[this.r() * 5 | 0]; b.geo(new THREE.CylinderGeometry(.13, .3, l, 6, 1), Builder.M(x, 1.86 - l / 2, z + (this.r() - .5) * .08, 0, 0, (this.r() - .5) * .08, w / .4, 1, 1), T.cloth, t); x += w * 1.25; }
    this.solidBox(x0, z - .33, x1, z + .33, false);
  }
  mannequin(x, z, yaw, h = 1) { this.stand.push([x, 0, z, yaw, h]); this.heads.push({ x, y: 1.62 * h, z, yaw, base: yaw, s: h, kind: 0 }); this.solidBox(x - .2, z - .2, x + .2, z + .2, false); }
  props() {
    const r = this.r; let b;
    const crate = (x, z, s, ry = 0, y = 0) => { const q = this.chunk(x, z); q.box(x, y + s / 2, z, s, s, s, T.planks, [.75, .62, .5], .05, [0, ry, 0]); for (const k of [-.5, .5]) q.box(x, y + s / 2 + k * (s - .08), z, s + .03, .08, s + .03, T.planks, [.5, .4, .32], 0, [0, ry, 0]); if (!y) this.solidBox(x - s / 2, z - s / 2, x + s / 2, z + s / 2, s > .9); };
    /* lift bay */
    b = this.chunk(43, 25); const I = [T.metal, [.45, .5, .47], .5];
    b.box(43, .02, 25, 2, .05, 1.96, ...I); b.box(43, 2.5, 25, 2, .06, 1.96, ...I); for (const s of [-.97, .97]) { for (let i = 0; i < 9; i++) b.box(42.05 + i * .24, 1.25, 25 + s, .025, 2.5, .025, ...I); for (const y of [.5, 1.3, 2.1]) b.box(43, y, 25 + s, 2, .05, .035, ...I); } b.box(42, 2.62, 25, .16, .26, 2.1, T.metal, G.ox, .3);
    this.solidBox(42, 23.94, 44, 24.06, false); this.solidBox(42, 25.94, 44, 26.06, false); this.gateBox = this.solidBox(41.94, 24, 42.06, 26, false); this.nav[12 * COLS + 21] = 0;
    b.box(43.6, .5, 23, .7, 1, 1.5, T.metal, G.teal, .3); b.box(43.55, 1.06, 23, .75, .08, 1.55, T.metal, [.3, .36, .34], .4, [0, 0, .25]); this.solidBox(43.2, 22.2, 44, 23.8);
    crate(43.2, 27.2, 1.1, .1); crate(43.3, 27.3, .7, .5, 1.1); crate(36.6, 27.4, .9, .3);
    /* workshop */
    b = this.chunk(38, 4); b.box(38, .88, 2.45, 8, .08, .85, T.planks, [.8, .66, .5], .15); for (let x = 34.2; x < 42; x += 1.9) b.box(x, .43, 2.45, .1, .86, .75, T.planks, [.45, .36, .3]); b.box(38, .3, 2.5, 7.8, .05, .7, T.planks, [.5, .4, .33]); this.solidBox(34, 2, 42, 2.9);
    for (let i = 0; i < 10; i++) { const x = 34.4 + i * .8 + r() * .2; if (Math.abs(x - 38) < .9) continue; const k = i % 4; if (k === 0) b.ball(x, 1.06, 2.35, .13, T.porcelain, G.bone, .5, [.8, 1.05, .85]); else if (k === 1) b.cyl(x, .97, 2.4, .035, .05, .55, 7, T.lathe, G.wood, .3, [0, r() * 3, 1.57]); else if (k === 2) { b.box(x, .97, 2.3, .3, .1, .2, T.metal, G.iron, .3, [0, r(), 0]); } else for (let j = 0; j < 4; j++) b.cyl(x + j * .05, .95, 2.35 + j * .05, .012, .018, .2, 5, T.lathe, G.bone, .2, [1.5, j * .4, 0]); }
    b.box(38, 1.9, 2.06, 6, 1.1, .05, T.planks, [.35, .28, .23]); for (let i = 0; i < 16; i++) b.box(35.2 + i * .37, 1.95 + (r() - .5) * .4, 2.12, .04 + r() * .05, .3 + r() * .25, .03, T.metal, G.iron, .5);
    b.box(38.75, 1.02, 2.5, .5, .2, .4, T.metal, G.iron, .4); b.box(34, .85, 6.4, 1.5, .08, 1, T.planks, [.7, .58, .46], .15); for (const q of [[-.65, -.4], [.65, -.4], [-.65, .4], [.65, .4]]) b.box(34 + q[0], .42, 6.4 + q[1], .08, .84, .08, T.planks, G.dark); this.solidBox(33.2, 5.9, 34.8, 6.9); b.ball(33.8, 1.03, 6.3, .14, T.porcelain, G.bone, .5, [.8, 1.05, .85]); b.ball(34.2, .99, 6.55, .1, T.porcelain, [.7, .66, .58], .5);
    b.box(43.7, 1.2, 6, .5, 2.4, 3.2, T.planks, [.4, .32, .27], .1); for (let i = 0; i < 12; i++) b.ball(43.42, .55 + (i / 4 | 0) * .7, 4.8 + (i % 4) * .75, .13, T.porcelain, G.bone, .4, [.8, 1.05, .85]); this.solidBox(43.4, 4.4, 44, 7.6);
    b.cyl(38, 3.02, 6.2, .03, .03, 9.6, 6, T.metal, G.iron, .4, [0, 0, 1.57]); this.hooks = []; for (let i = 0; i < 6; i++) this.hooks.push({ x: 35 + i * 1.35, z: 6.2 }); this.monsterHook = this.hooks[4];
    this.hooks.forEach((h, i) => { b.cyl(h.x, 2.85, h.z, .012, .012, .35, 4, T.metal, G.iron, .4); if (i === 4) return; const t = [[.45, .08, .07], [.2, .3, .27], [.6, .52, .4], [.3, .24, .2], [.5, .36, .14]][i % 5]; b.cyl(h.x, 1.72, h.z, .2, .11, .75, 8, T.cloth, t); b.ball(h.x, 2.26, h.z, .13, T.porcelain, G.bone, .5, [.85, 1.1, .9]); for (const s of [-1, 1]) { b.cyl(h.x + s * .19, 1.62, h.z, .03, .035, .75, 6, T.lathe, G.wood, .2, [0, 0, s * .1]); b.cyl(h.x + s * .09, 1.02, h.z, .035, .045, .72, 6, T.lathe, G.wood, .2); b.box(h.x + s * .12, 2.6, h.z, .006, .8, .006, T.linen, G.bone); } });
    this.wardrobe(32.6, 8.8, [1, 0]);
    /* costume store */
    this.rack(18, 22, 23); this.rack(26, 30, 23); this.rack(18, 22, 27); this.rack(26, 30, 27); this.wardrobe(16.6, 29.2, [1, 0]); this.wardrobe(31.4, 20.8, [-1, 0]);
    for (const [x, z, y] of [[17.1, 20.5, .6], [19.2, 20.4, .1], [21.4, 20.45, -.3], [25.2, 20.4, .2], [27.4, 20.4, 0], [29.4, 20.45, -.4], [23, 23.6, 2.8], [25.2, 26.4, -1], [22.8, 27.6, 1.2], [18.6, 29.6, 3.1], [20.8, 29.6, 2.9], [27.4, 29.6, 3.3], [29.2, 29.6, 3.0], [31.5, 27.6, -1.7], [31.5, 23.2, -1.4], [16.5, 22.8, 1.5]]) this.mannequin(x, z, y, .95 + r() * .08);
    /* boiler room */
    b = this.chunk(4, 25); b.cyl(3.15, 1.65, 25, 1.05, 1.05, 5.4, 18, T.rust, [.95, .9, .9], .3, [Math.PI / 2, 0, 0]); for (const z of [22.6, 24.2, 25.8, 27.4]) b.torus(3.15, 1.65, z, 1.07, .05, T.metal, G.dark, .4, [0, 0, 0], 18); for (const z of [23, 27]) b.box(3.15, .32, z, 1.9, .65, .4, T.brick, [.7, .6, .6]); b.grp = 7; b.box(4.0, .55, 25, .5, .5, .9, T.metal, G.dark, .3); for (let i = 0; i < 4; i++) b.box(4.26, .55, 24.7 + i * .2, .02, .32, .09, T.plain, [1, .22, .05], -2.2); b.grp = 0; this.solidBox(2, 22.2, 4.4, 27.8);
    for (const z of [23.2, 25, 26.8]) { b.cyl(4.35, 1.3, z, .05, .05, .5, 8, T.rust, G.white, .3, [0, 0, 1.57]); b.cyl(4.3, 2.4, z, .06, .06, 2.7, 8, T.rust, G.white, .3); b.cyl(4.42, 1.78, z, .17, .17, .1, 14, T.metal, G.brass, .6, [0, 0, 1.57]); }
    b.cyl(4.3, 3.6, 25, .08, .08, 9, 8, T.rust, G.white, .3, [Math.PI / 2, 0, 0]); b.cyl(7, 3.4, 20.5, .1, .1, 9, 8, T.rust, G.white, .3, [0, 0, 1.57]); b.box(8, .4, 29.4, 2.2, .8, .9, T.rust, [.7, .6, .6]); for (let i = 0; i < 18; i++) b.ball(7.2 + r() * 1.7, .82 + r() * .12, 29.2 + r() * .4, .1 + r() * .08, T.concrete, [.13, .12, .12], .1, [1, .8, 1], 5); this.solidBox(6.9, 28.9, 9.1, 30);
    b.box(6.2, .45, 20.45, 1, .9, .7, T.metal, G.teal, .3); this.solidBox(5.7, 20, 6.7, 20.8, false); this.wardrobe(11.4, 29.2, [-1, 0]); crate(11.4, 20.7, .85, .2);
    /* stage */
    const seat = (x, z) => { const q = this.chunk(x, z), t = [.4, .07, .06]; q.box(x + .05, .42, z, .45, .1, .5, T.cloth, t); q.box(x - .2, .72, z, .09, .62, .5, T.cloth, t, 0, [0, 0, .14]); for (const s of [-.28, .28]) q.box(x, .34, z + s, .46, .68, .04, T.planks, [.25, .18, .15], .2); };
    for (let i = 0; i < 6; i++) { const x = 14.4 + i * 1.6; for (let j = 0; j < 5; j++) { seat(x, 2.7 + j * .6); if (r() < .36) this.sitter(x, 2.7 + j * .6); } for (let j = 0; j < 2; j++) { seat(x, 8.6 + j * .6); if (r() < .5) this.sitter(x, 8.6 + j * .6); } this.solidBox(x - .28, 2.35, x + .3, 5.45, false); this.solidBox(x - .28, 8.3, x + .3, 9.5, false); }
    for (let c = 7; c < 12; c++) for (const q of [1, 4]) this.nav[q * COLS + c] = 0;
    b = this.chunk(26, 6); for (const [z, w] of [[2.75, 1.5], [11.25, 1.5]]) for (let i = 0; i < 6; i++) b.cyl(25.4, 2.6, z - w / 2 + (i + .5) * w / 6, .16, .13, 5.2, 7, T.cloth, [.6, .07, .06]); for (let i = 0; i < 28; i++) b.cyl(25.4, 4.9, 2.2 + i * .36, .1, .2, 1, 6, T.cloth, [.6, .08, .06]); this.solidBox(25.1, 2, 25.7, 3.5, false); this.solidBox(25.1, 10.5, 25.7, 12, false);
    b.grp = 9; b.cyl(24.6, 4.9, 7, .16, .22, .4, 10, T.metal, G.dark, .3, [0, 0, 1.1]); b.ball(24.75, 4.8, 7, .1, T.plain, [.8, .95, 1], -4, [1, 1, 1], 6); b.grp = 0; b.box(29.7, 2.2, 7, .1, 4.2, 6, T.linen, [.3, .36, .33]); crate(28.9, 3, 1, .4); crate(29, 11, .9, .2);
    /* voice booth */
    b = this.chunk(5, 5); b.box(2.55, 1.95, 5.9, .1, .1, 4.8, T.planks, [.5, .36, .28], .3); for (const z of [3.55, 8.25]) b.box(2.55, 1, z, .1, 2, .1, T.planks, [.5, .36, .28], .3); this.solidBox(2, 3.5, 2.7, 8.3, false); for (let r2 = 2; r2 < 4; r2++) this.nav[r2 * COLS + 1] = 0;
    b.box(6.6, .45, 5.1, 1.5, .9, .8, T.planks, [.55, .42, .33], .25); b.box(6.6, .95, 5.1, 1.3, .12, .6, T.metal, G.dark, .4); for (let i = 0; i < 14; i++) b.cyl(6.05 + (i % 7) * .18, 1.03, 4.95 + (i / 7 | 0) * .25, .025, .03, .05, 6, T.metal, G.brass, .5); this.solidBox(5.8, 4.65, 7.4, 5.55); b.cyl(6.6, 1.35, 4.9, .012, .012, .7, 4, T.metal, G.iron, .5); b.ball(6.6, 1.72, 4.9, .055, T.metal, G.iron, .6, [1, 1.5, 1]);
    b.box(6, .5, 2.35, .9, 1, .6, T.planks, [.5, .36, .28], .25); this.solidBox(5.5, 2, 6.5, 2.7, false); this.wardrobe(9.3, 9.2, [-1, 0]);
    /* corridors */
    this.wardrobe(31, 13.1, [0, 1]); this.wardrobe(15, 19.4, [0, -1]); this.wardrobe(19, 34.6, [0, -1]);
    crate(5.45, 16.5, .8, .3);
  }
  sitter(x, z) { this.sit.push([x, 0, z, Math.PI / 2, 1]); this.heads.push({ x: x - .02, y: 1.22, z, yaw: Math.PI / 2, base: Math.PI / 2, s: .92, kind: 1 }); }
  atlas() {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), r = rng(5); g.textAlign = 'center'; g.textBaseline = 'middle';
    const names = ['WORKSHOP', 'COSTUME STORE', 'BOILER ROOM', 'STAGE', 'VOICE BOOTH', 'LIFT', 'NO EXIT', 'QUIET']; names.forEach((n, i) => { const y = i * 96; g.fillStyle = i === 5 ? '#7a1812' : '#1d2b27'; g.fillRect(0, y, 512, 96); g.strokeStyle = '#cfc6a8'; g.lineWidth = 4; g.strokeRect(8, y + 8, 496, 80); g.fillStyle = '#e6dcbd'; g.font = '700 50px "Barlow Condensed","Arial Narrow",sans-serif'; g.fillText(n, 256, y + 51); });
    const poster = (x, y, bg, ink, title, lines, art) => { g.save(); g.translate(x, y); g.fillStyle = bg; g.fillRect(0, 0, 256, 384); g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(9, 9, 238, 366); art(g); g.fillStyle = ink; let s = 40; const F = 'Gloock,Georgia,serif'; g.font = s + 'px ' + F; while (g.measureText(title).width > 216) g.font = (--s) + 'px ' + F; g.fillText(title, 128, 46); g.font = '600 19px "Barlow Condensed","Arial Narrow",sans-serif'; lines.forEach((l, i) => g.fillText(l, 128, 384 - 24 * (lines.length - i) - 6)); g.restore(); };
    const mask = (g, x, y, s, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, 44 * s, 60 * s, 0, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(x - 15 * s, y - 10 * s, 4 * s, 0, 7); g.arc(x + 18 * s, y - 14 * s, 4 * s, 0, 7); g.fill(); g.fillRect(x - 40 * s, y + 26 * s, 80 * s, 2.5 * s); };
    poster(512, 0, '#6c1712', '#eadfc0', 'The Vesper Players', ['TWICE NIGHTLY', 'NO LIVING CAST'], g => { mask(g, 128, 185, 1.25, '#e8dfc8'); g.strokeStyle = '#eadfc0'; g.lineWidth = 1; for (const x of [60, 100, 156, 196]) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x * .4 + 77, 150); g.stroke(); } });
    poster(768, 0, '#d9cfae', '#1c1a17', 'It learns by watching', ['Do not wave at Unit U.', 'Do not sing near Unit U.', 'Do not let it see you twice.'], g => { g.fillStyle = '#1c1a17'; for (const [x, s] of [[80, 1], [176, 1.35]]) { g.beginPath(); g.ellipse(x, 150 - s * 20, 15 * s, 20 * s, 0, 0, 7); g.fill(); g.fillRect(x - 13 * s, 152, 26 * s, 58 * s); g.fillRect(x - 38 * s, 138, 28 * s, 8 * s); g.fillRect(x - 38 * s, 105, 7 * s, 40 * s); } });
    poster(512, 384, '#1f3a34', '#e6dcbd', 'In the wardrobe', ['Keep your head still.', 'Keep your hands still.', 'It hears cloth.'], g => { g.strokeStyle = '#e6dcbd'; g.lineWidth = 4; g.strokeRect(78, 90, 100, 170); for (let i = 0; i < 8; i++) g.fillStyle = '#e6dcbd', g.fillRect(88, 104 + i * 12, 80, 4); g.fillStyle = '#c8291d'; g.beginPath(); g.arc(114, 128, 5, 0, 7); g.arc(140, 126, 5, 0, 7); g.fill(); });
    g.save(); g.translate(896, 512); g.fillStyle = '#e3dac0'; g.beginPath(); g.arc(0, 0, 122, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 5; g.stroke(); g.lineWidth = 26; g.strokeStyle = '#b3201a'; g.beginPath(); g.arc(0, 0, 88, -Math.PI * .25, Math.PI * .02); g.stroke(); g.strokeStyle = '#222'; g.lineWidth = 4; for (let i = 0; i <= 10; i++) { const a = Math.PI * (.75 + i * .15); g.beginPath(); g.moveTo(Math.cos(a) * 74, Math.sin(a) * 74); g.lineTo(Math.cos(a) * 104, Math.sin(a) * 104); g.stroke(); } g.fillStyle = '#222'; g.font = '700 26px "Barlow Condensed",sans-serif'; g.fillText('PSI', 0, 62); g.restore();
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < .5 ? '20,14,8' : '90,70,40'},${r() * .16})`; const s = r() * 26; g.globalCompositeOperation = 'source-atop'; g.fillRect(r() * 1024, r() * 1024, s, s * r()); } g.globalCompositeOperation = 'source-over';
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; U.uAtlas.value = t;
    const A = this.A = new Builder(), uvS = i => [0, 1 - (i + 1) * 96 / 1024, .5, 1 - i * 96 / 1024], sign = (x, z, ax, i, y = 2.36) => { const w = 1.3, h = .25; for (const s of [1, -1]) if (ax === 'z') A.grid([x - s * w / 2, y - h / 2, z + s * .1], [s * w, 0, 0], [0, h, 0], 1, 1, 0, G.white, 0, { uv: uvS(i) }); else A.grid([x + s * .1, y - h / 2, z + s * w / 2], [0, 0, -s * w], [0, h, 0], 1, 1, 0, G.white, 0, { uv: uvS(i) }); };
    sign(37, 11.0, 'z', 0, 2.55); sign(33, 25, 'x', 1, 2.55); sign(15, 25, 'x', 1, 2.55); sign(23, 19, 'z', 1, 2.55); sign(25, 31, 'z', 1, 2.55); sign(9, 19, 'z', 2, 2.55); sign(7, 31, 'z', 2, 2.55); sign(17, 13, 'z', 3, 2.55); sign(11, 7, 'x', 4, 2.55); sign(5, 13, 'z', 4, 2.55); sign(37, 21, 'z', 5, 2.55); sign(39, 29, 'z', 5, 2.55);
    const uvP = [[.5, .625, .75, 1], [.75, .625, 1, 1], [.5, .25, .75, .625]], pos = (x, y, z, n, i, s = 1) => { const w = .62 * s, h = .93 * s, u = [n[1] * w, 0, -n[0] * w]; A.grid([x - u[0] / 2 + n[0] * .02, y - h / 2, z - u[2] / 2 + n[1] * .02], u, [0, h, 0], 1, 1, 0, G.white, 0, { uv: uvP[i] }); };
    pos(39, 1.75, 22, [0, 1], 1); pos(41, 1.75, 28, [0, -1], 2); pos(36, 1.7, 17, [1, 0], 0); pos(27, 1.7, 14, [0, 1], 1); pos(33.6, 1.7, 14, [0, 1], 0); pos(20, 1.7, 18, [0, -1], 2); pos(12, 1.7, 16, [0, 1], 0); pos(20, 1.7, 16, [0, 1], 1); pos(6, 1.7, 13, [-1, 0], 0); pos(29, 1.7, 32, [0, 1], 0); pos(13, 1.7, 32, [0, 1], 1); pos(34, 1.7, 34, [0, -1], 2); pos(9.98, 1.6, 4, [-1, 0], 2);
    for (const z of [23.2, 25, 26.8]) A.grid([4.475, 1.63, z + .15], [0, 0, -.3], [0, .3, 0], 1, 1, 0, G.white, 0, { uv: [.752, .377, .998, .623] });
  }
  bakeFor(b) { // light every vertex once, at load
    const n = b.count, out = new Float32Array(n * 4), P = b.p, N = b.n;
    for (let i = 0; i < n; i++) {
      const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], x = P[i * 3] + nx * .06, y = P[i * 3 + 1] + ny * .06, z = P[i * 3 + 2] + nz * .06; let R = .0035, Gg = .0055, Bb = .0055, bg = 0, bk = 0;
      if (b.m[i * 2 + 1] < 0) { out[i * 4 + 3] = b.g[i]; continue; }
      for (const l of this.lamps) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l.rad * l.rad) continue; const d = Math.sqrt(d2) + .001; let nl = (nx * dx + ny * dy + nz * dz) / d; nl = nl * .8 + .2; if (nl <= 0) continue; const k = l.i * .78 * nl * (1 - d / l.rad) ** 2 / (1 + d2 * .06); if (k < .002 || !this.see(x, z, l.x, l.z, false)) continue; R += l.c[0] * k; Gg += l.c[1] * k; Bb += l.c[2] * k; if (k > bk) { bk = k; bg = l.g; } }
      out[i * 4] = R; out[i * 4 + 1] = Gg; out[i * 4 + 2] = Bb; out[i * 4 + 3] = bg;
    }
    return out;
  }
  groupAt(x, z) { let g = 0, bk = 0; for (const l of this.lamps) { const d = Math.hypot(l.x - x, l.z - z); if (d < l.rad && this.see(x, z, l.x, l.z, false)) { const k = l.i * (1 - d / l.rad) ** 2; if (k > bk) { bk = k; g = l.g; } } } return g; }
  finish() {
    const add = m => { m.layers.enable(2); m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m); return m; }; this.meshes = [];
    for (const b of this.chunks.values()) this.meshes.push(add(new THREE.Mesh(b.build({ bake: this.bakeFor(b) }), this.matBaked)));
    this.meshes.push(add(new THREE.Mesh(this.A.build({ bake: this.bakeFor(this.A) }), this.matAtlas)));
    const inst = (b, list) => { const g = b.build(), m = new THREE.InstancedMesh(g, mkMat({ INST: 1 }), list.length), a = new Float32Array(list.length * 4), col = new THREE.Color(); list.forEach((q, i) => { const s = Array.isArray(q) ? q : [q.x, q.y, q.z, q.yaw, q.s]; m.setMatrixAt(i, Builder.M(s[0], s[1], s[2], 0, s[3], 0, s[4])); this.ambient(s[0], 1.2, s[2], col); a.set([col.r, col.g, col.b, this.groupAt(s[0], s[2])], i * 4); }); g.setAttribute('iAmb', new THREE.InstancedBufferAttribute(a, 4)); m.computeBoundingSphere(); m.layers.enable(2); this.scene.add(m); this.meshes.push(m); return m; };
    const prof = [[.001, .86], [.17, .87], [.2, 1], [.14, 1.16], [.2, 1.36], [.19, 1.44], [.07, 1.5], [.05, 1.58], [.001, 1.59]].map(p => new THREE.Vector2(p[0], p[1]));
    let b = new Builder(); b.geo(new THREE.LatheGeometry(prof, 12), Builder.M(0, 0, 0, 0, 0, 0, 1, 1, .72), T.linen, [.85, .78, .66]); b.cyl(0, .45, 0, .02, .02, .86, 6, T.metal, G.dark, .4); b.cyl(0, .02, 0, .2, .18, .04, 12, T.metal, G.dark, .4); for (const s of [-1, 1]) { b.ball(s * .22, 1.4, 0, .06, T.lathe, G.wood, .3, [1, 1, 1], 7); b.cyl(s * .25, 1.12, 0, .028, .038, .5, 6, T.lathe, G.wood, .2, [0, 0, s * .1]); b.cyl(s * .28, .68, .04, .02, .028, .42, 6, T.lathe, G.wood, .2, [-.12, 0, 0]); } inst(b, this.stand);
    b = new Builder(); b.geo(new THREE.LatheGeometry([[.001, .46], [.16, .47], [.17, .6], [.14, .8], [.19, .98], [.07, 1.1], [.045, 1.16], [.001, 1.17]].map(p => new THREE.Vector2(p[0], p[1])), 10), Builder.M(0, 0, 0, 0, 0, 0, 1, 1, .75), T.cloth, [.32, .3, .26]); for (const s of [-1, 1]) { b.cyl(s * .09, .5, .22, .05, .06, .45, 6, T.cloth, [.2, .18, .16], 0, [1.5, 0, 0]); b.cyl(s * .09, .25, .43, .04, .05, .48, 6, T.lathe, G.wood, .2); b.cyl(s * .21, .82, .06, .03, .04, .4, 6, T.lathe, G.wood, .2, [-.3, 0, s * .1]); } inst(b, this.sit);
    b = new Builder(); b.geo(new THREE.SphereGeometry(.13, 12, 9), Builder.M(0, .1, 0, 0, 0, 0, .8, 1.12, .92), T.porcelain, G.bone, .5); b.ball(-.038, .125, .112, .013, T.plain, [.02, .02, .02], 0, [1, 1, .5], 6); b.ball(.04, .12, .112, .013, T.plain, [.02, .02, .02], 0, [1, 1, .5], 6); b.box(0, .03, .1, .07, .005, .03, T.plain, [.05, .03, .03]); b.cyl(0, -.05, 0, .035, .04, .08, 7, T.lathe, G.wood, .2); this.headMesh = inst(b, this.heads);
    delete this.A; this.chunks.clear();
  }
  setHead(i, yaw, pitch = 0) { const h = this.heads[i]; h.yaw = yaw; this.headMesh.setMatrixAt(i, Builder.M(h.x, h.y, h.z, pitch, yaw, 0, h.s)); this.headMesh.instanceMatrix.needsUpdate = true; }
  prop(build, x, y, z, opts) { // a movable piece with its own light sample
    const b = new Builder(); build(b); const m = new THREE.Mesh(b.build(), dynMat(opts)); m.position.set(x, y, z); m.layers.enable(2); this.ambient(x, y, z, m.material.amb); this.scene.add(m); this.dyn.push(m); return m;
  }
  vanish(v) { for (const m of this.meshes) m.visible = !v; for (const m of this.dyn) { if (v) { m.userData.was = m.visible; m.visible = false; } else if ('was' in m.userData) m.visible = m.userData.was; } }
}
