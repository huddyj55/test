// The basement of the Vesper Toy Works: layout, props, baked light, navigation.
import * as THREE from './vendor/three.module.min.js';
import { Builder, T, U, mkMat, dynMat, rng } from './gfx.js';
import { miniHead, CAST } from './sculpt.js';

/* One character = one 2 m square.  # wall   . corridor   = shutter   a alcove with a wardrobe
   A assembly hall  W head room  C suit store  B boiler room  S showroom  R voice booth  L lift bay */
export const MAP = [
  '########################',
  '#RRRR#SSSSSSSSS#WWWWWW##',
  '#RRRR#SSSSSSSSS#WWWWWW##',
  '#RRRR=SSSSSSSSS#WWWWWW##',
  '#RRRR#SSSSSSSSS#WWWWWW##',
  '##=###SSSSSSSSS###.#####',
  '##.#####.######a##.#####',
  '##.#####.###.......#####',
  '##...........#####.#####',
  '####.##a###.######.#####',
  '#BBBBB##CCCCCCCC##.#####',
  '#BBBBB##CCCCCCCC##LLLL##',
  '#BBBBB..CCCCCCCC..LLLL##',
  '#BBBBB##CCCCCCCC##LLLL##',
  '#BBBBB##CCCCCCCC###.####',
  '###.########.######.####',
  '###.................####',
  '#####.########.#########',
  '##AAAAAAAAAAAAAAAA######',
  '##AAAAAAAAAAAAAAAA######',
  '##AAAAAAAAAAAAAAAA######',
  '##AAAAAAAAAAAAAAAA######',
  '##AAAAAAAAAAAAAAAA######',
  '########################'];
export const COLS = 24, ROWS = MAP.length, CS = 2;
export const cc = (c, r) => ({ x: c * CS + 1, z: r * CS + 1 });
export const ch = (c, r) => (MAP[r] && MAP[r][c]) || '#';
const G = { teal: [.46, .6, .55], bone: [.9, .86, .74], ox: [.62, .13, .11], wood: [.52, .47, .42], dark: [.35, .33, .32], white: [1, 1, 1], brass: [.95, .72, .34], iron: [.55, .55, .55] };
const ZONES = {
  '.': { h: 2.8, floor: [T.tile, [.85, .88, .8], .35], ceil: [T.plaster, [.4, .42, .38]], low: [T.plaster, [.2, .36, .32]], high: [T.plaster, [.66, .68, .58]], split: 1.2 },
  L: { h: 3, floor: [T.concrete, [.8, .8, .76], .15], ceil: [T.concrete, [.5, .5, .5]], low: [T.brick, [.85, .85, .85]], high: [T.brick, [.85, .85, .85]], split: 1.2 },
  W: { h: 3.3, floor: [T.planks, [.75, .72, .68], .1], ceil: [T.planks, [.4, .38, .36]], low: [T.brick, [1, .95, .9]], high: [T.brick, [1, .95, .9]], split: 1.2 },
  C: { h: 3, floor: [T.planks, [.7, .55, .48], .15], ceil: [T.plaster, [.35, .3, .28]], low: [T.planks, [.42, .3, .26]], high: [T.paper, [.95, .26, .2]], split: 1.1 },
  B: { h: 3.8, floor: [T.concrete, [.6, .56, .52], .3], ceil: [T.concrete, [.35, .32, .3]], low: [T.brick, [.7, .62, .58]], high: [T.brick, [.7, .62, .58]], split: 1.2 },
  S: { h: 5.4, floor: [T.planks, [.55, .46, .42], .25], ceil: [T.plain, [.05, .05, .05]], low: [T.planks, [.3, .2, .18]], high: [T.cloth, [.42, .07, .06]], split: 1 },
  A: { h: 5.6, floor: [T.concrete, [.62, .6, .62], .3], ceil: [T.planks, [.12, .1, .12]], low: [T.brick, [.5, .72, .66]], high: [T.brick, [.62, .5, .56]], split: 1.5 },
  R: { h: 2.8, floor: [T.cloth, [.3, .1, .09], 0], ceil: [T.linen, [.4, .38, .32]], low: [T.planks, [.6, .48, .4]], high: [T.linen, [.75, .68, .5]], split: 1 }
};
export const zoneOf = (c, r) => { const k = ch(c, r); return k === '=' || k === 'a' ? '.' : k; };

export class World {
  constructor(scene) {
    this.scene = scene; this.aabbs = []; this.groups = new Map(); this.shut = true; this.nav = new Uint8Array(COLS * ROWS); this.tall = new Uint8Array(COLS * ROWS); this.low = new Uint8Array(COLS * ROWS);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) this.nav[r * COLS + c] = ch(c, r) !== '#' && ch(c, r) !== 'a' ? 1 : 0;
    this.lamps = []; this.hides = []; this.chunks = new Map(); this.heads = []; this.stand = []; this.sit = []; this.r = rng(77);
    this.matBaked = mkMat({ BAKED: 1 }); this.matAtlas = mkMat({ BAKED: 1, ATLAS: 1 }, {}, { side: THREE.DoubleSide });
    this.shell(); this.lights(); this.props(); this.atlas(); this.finish();
  }
  /* ----- queries ----- */
  solid(c, r) { const k = ch(c, r); return k === '#' || (k === '=' && this.shut); }
  walk(c, r) { return this.nav[r * COLS + c] === 1 && !this.solid(c, r); }
  zoneAt(x, z) { return zoneOf(Math.floor(x / CS), Math.floor(z / CS)); }
  see(x0, z0, x1, z1, tall = true, low = false) { // grid line of sight
    const dx = x1 - x0, dz = z1 - z0, n = Math.ceil(Math.hypot(dx, dz) / .25);
    for (let i = 1; i < n; i++) { const c = Math.floor((x0 + dx * i / n) / CS), r = Math.floor((z0 + dz * i / n) / CS); if (this.solid(c, r) || (tall && this.tall[r * COLS + c]) || (low && this.low[r * COLS + c])) return false; }
    return true;
  }
  path(x0, z0, x1, z1) { // breadth-first search over a small grid: microseconds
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
  key(x, z) { return Math.floor(x / 8) + 8 * Math.floor(z / 8); }
  /* what can be seen from here: rays across the grid, worked out only when you change square */
  look(px, pz) {
    if (this.void) return; const c0 = Math.floor(px / CS), r0 = Math.floor(pz / CS), id = r0 * COLS + c0 + (this.shut ? 1000 : 0); if (id === this.lookId) return; this.lookId = id; const S = this.seen ||= new Uint8Array(COLS * ROWS); S.fill(0); const mark = (c, r) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (c + i >= 0 && c + i < COLS && r + j >= 0 && r + j < ROWS) S[(r + j) * COLS + c + i] = 1; }; mark(c0, r0);
    for (const [ox, oz] of [[1, 1], [.15, .15], [1.85, .15], [.15, 1.85], [1.85, 1.85]]) for (let a = 0; a < 96; a++) { const dx = Math.cos(a / 96 * 6.2832) * .5, dz = Math.sin(a / 96 * 6.2832) * .5; let x = c0 * CS + ox, z = r0 * CS + oz; for (let i = 0; i < 56; i++) { x += dx; z += dz; const c = Math.floor(x / CS), r = Math.floor(z / CS); if (this.solid(c, r)) break; mark(c, r); } }
    const K = new Set(), Z = new Set(); for (let i = 0; i < S.length; i++) if (S[i]) { const c = i % COLS, r = (i / COLS) | 0; K.add(this.key(c * CS + 1, r * CS + 1)); Z.add(ch(c, r)); } for (const m of this.meshes) m.visible = m.userData.key === undefined ? !m.userData.zone || Z.has(m.userData.zone) : K.has(m.userData.key); for (const [k, g] of this.groups) g.visible = K.has(k); this.hallSeen = Z.has('A');
  }
  inView(x, z) { return !this.seen || this.seen[Math.floor(z / CS) * COLS + Math.floor(x / CS)] === 1; }
  /* ----- building ----- */
  chunk(x, z) { const k = this.key(x, z); if (!this.chunks.has(k)) this.chunks.set(k, new Builder()); return this.chunks.get(k); }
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
    for (const [c, r, ax] of [[18, 5, 'z'], [16, 12, 'x'], [7, 12, 'x'], [11, 9, 'z'], [12, 15, 'z'], [4, 9, 'z'], [3, 15, 'z'], [8, 6, 'z'], [5, 3, 'x'], [2, 6, 'z'], [18, 10, 'z'], [19, 14, 'z'], [8, 7, 'z'], [2, 5, 'z'], [5, 17, 'z'], [14, 17, 'z']]) {
      const p = cc(c, r), b = this.chunk(p.x, p.z), m = [T.planks, [.3, .24, .2], .15]; for (const s of [-.93, .93]) b.box(p.x + (ax === 'z' ? s : 0), 1.25, p.z + (ax === 'z' ? 0 : s), .14, 2.5, .14, ...m); b.box(p.x, 2.55, p.z, ax === 'z' ? 2 : .16, .5, ax === 'z' ? .16 : 2, ...m);
    }
  }
  lamp(c, r, y, col, i, rad, g, style = 'shade', dx = 0, dz = 0) {
    const p = cc(c, r); p.x += dx; p.z += dz; const l = { x: p.x, y, z: p.z, c: col, i, rad, g }; this.lamps.push(l); const b = this.chunk(p.x, p.z), h = ZONES[zoneOf(c, r)].h; b.grp = g;
    if (style === 'shade') { b.cyl(p.x, (y + h) / 2 + .1, p.z, .012, .012, h - y, 4, T.metal, G.dark); b.cyl(p.x, y + .12, p.z, .2, .05, .16, 10, T.metal, G.teal, .3); b.ball(p.x, y + .03, p.z, .055, T.plain, [col[0], col[1], col[2]], -5, [1, 1, 1], 6); }
    if (style === 'tube') { b.box(p.x, h - .05, p.z, .9, .07, .16, T.metal, G.iron, .2); b.box(p.x, h - .1, p.z, .8, .04, .05, T.plain, col, -3); }
    if (style === 'neon') { b.box(p.x, y + .07, p.z, 2.3, .07, .2, T.metal, G.dark, .3); b.box(p.x, y, p.z, 2.1, .045, .045, T.plain, col, -3.4); for (const s of [-1, 1]) b.cyl(p.x + s, (y + h) / 2, p.z, .008, .008, h - y, 4, T.metal, G.dark); }
    b.grp = 0;
  }
  lights() {
    const sick = [.62, 1, .76], warm = [1, .66, .36], red = [1, .16, .08], cold = [.75, .92, 1], mag = [1, .16, .78], vio = [.62, .3, 1], mint = [.3, 1, .72];
    this.lamp(19, 12, 2.4, warm, 1.5, 7, 1); this.lamp(21, 11, 2.2, warm, .7, 3.5, 1, 'none');
    this.lamp(18, 8, 2.7, sick, .9, 6, 2, 'tube'); this.lamp(14, 7, 2.7, sick, .75, 6, 2, 'tube'); this.lamp(9, 8, 2.7, sick, .7, 6, 3, 'tube'); this.lamp(3, 8, 2.7, sick, .6, 6, 3, 'tube');
    this.lamp(18, 16, 2.7, sick, .55, 6, 4, 'tube'); this.lamp(10, 16, 2.7, sick, .5, 6, 4, 'tube'); this.lamp(4, 16, 2.7, sick, .4, 5, 4, 'tube');
    this.lamp(18, 1, 1.75, warm, 1.7, 7, 5, 'shade', .5, .6); this.lamp(20, 4, 2.3, warm, .8, 6, 5);
    this.lamp(11, 12, 2.3, vio, .95, 6.5, 6); this.lamp(15, 10, 2.3, mag, .45, 4.5, 6);
    for (const [c, r] of [[4, 20], [10, 20], [15, 20]]) this.lamp(c, r, 3.9, mag, 1.9, 9.5, 12, 'neon'); this.lamp(7, 18, 3.2, mint, 1.3, 7.5, 13, 'neon'); this.lamp(13, 22, 3.2, mint, 1.2, 7.5, 13, 'neon'); this.lamp(17, 20, 2.1, warm, .9, 4.5, 0, 'shade', -.6, 0);
    this.lamp(14, 2, .5, mag, 2.6, 9, 11, 'none', .4, -.6); this.lamp(14, 4, .5, mag, 2.6, 9, 11, 'none', .4, .8); this.lamp(14, 3, 4.4, vio, 2.2, 8, 11, 'none', -.4, 0); this.lamp(11, 2, 2.6, warm, .55, 3.4, 11, 'shade', .8, .1);
    this.lamp(1, 12, .6, red, 2.4, 7, 7, 'none', 1.6, 0); this.lamp(4, 10, 2.6, warm, .5, 5, 7);
    this.lamp(12, 3, 4.6, cold, 2.6, 7, 9, 'none', 1.2, 0); this.lamp(7, 1, 2.4, vio, .4, 5, 8, 'none'); this.lamp(8, 5, 2.4, sick, .4, 5, 8, 'none');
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
    const r = this.r; let b; this.mini = CAST.map((_, i) => miniHead(i, .06));
    const crate = (x, z, s, ry = 0, y = 0) => { const q = this.chunk(x, z); q.box(x, y + s / 2, z, s, s, s, T.planks, [.75, .62, .5], .05, [0, ry, 0]); for (const k of [-.5, .5]) q.box(x, y + s / 2 + k * (s - .08), z, s + .03, .08, s + .03, T.planks, [.5, .4, .32], 0, [0, ry, 0]); if (!y) this.solidBox(x - s / 2, z - s / 2, x + s / 2, z + s / 2, s > .9); };
    /* lift bay */
    b = this.chunk(43, 25); const I = [T.metal, [.45, .5, .47], .5];
    b.box(43, .02, 25, 2, .05, 1.96, ...I); b.box(43, 2.5, 25, 2, .06, 1.96, ...I); for (const s of [-.97, .97]) { for (let i = 0; i < 9; i++) b.box(42.05 + i * .24, 1.25, 25 + s, .025, 2.5, .025, ...I); for (const y of [.5, 1.3, 2.1]) b.box(43, y, 25 + s, 2, .05, .035, ...I); } b.box(42, 2.62, 25, .16, .26, 2.1, T.metal, G.ox, .3);
    this.solidBox(42, 23.94, 44, 24.06, false); this.solidBox(42, 25.94, 44, 26.06, false); this.gateBox = this.solidBox(41.94, 24, 42.06, 26, false); this.nav[12 * COLS + 21] = 0;
    b.box(43.6, .5, 23, .7, 1, 1.5, T.metal, G.teal, .3); b.box(43.55, 1.06, 23, .75, .08, 1.55, T.metal, [.3, .36, .34], .4, [0, 0, .25]); this.solidBox(43.2, 22.2, 44, 23.8);
    crate(43.2, 27.2, 1.1, .1); crate(43.3, 27.3, .7, .5, 1.1); crate(36.6, 27.4, .9, .3);
    /* workshop */
    b = this.chunk(38, 4); b.box(38, .88, 2.45, 8, .08, .85, T.planks, [.8, .66, .5], .15); for (let x = 34.2; x < 42; x += 1.9) b.box(x, .43, 2.45, .1, .86, .75, T.planks, [.45, .36, .3]); b.box(38, .3, 2.5, 7.8, .05, .7, T.planks, [.5, .4, .33]); this.solidBox(34, 2, 42, 2.9);
    for (let i = 0; i < 10; i++) { const x = 34.4 + i * .8 + r() * .2; if (Math.abs(x - 38) < .9) continue; const k = i % 4; if (k === 0) b.merge(this.mini[i % 4], Builder.M(x, .98, 2.35, 0, (r() - .5), 0, .85)); else if (k === 1) b.cyl(x, .97, 2.4, .035, .05, .55, 7, T.lathe, G.wood, .3, [0, r() * 3, 1.57]); else if (k === 2) { b.box(x, .97, 2.3, .3, .1, .2, T.metal, G.iron, .3, [0, r(), 0]); } else for (let j = 0; j < 4; j++) b.cyl(x + j * .05, .95, 2.35 + j * .05, .012, .018, .2, 5, T.lathe, G.bone, .2, [1.5, j * .4, 0]); }
    b.box(38, 1.9, 2.06, 6, 1.1, .05, T.planks, [.35, .28, .23]); for (let i = 0; i < 16; i++) b.box(35.2 + i * .37, 1.95 + (r() - .5) * .4, 2.12, .04 + r() * .05, .3 + r() * .25, .03, T.metal, G.iron, .5);
    b.box(34, .85, 6.4, 1.5, .08, 1, T.planks, [.7, .58, .46], .15); for (const q of [[-.65, -.4], [.65, -.4], [-.65, .4], [.65, .4]]) b.box(34 + q[0], .42, 6.4 + q[1], .08, .84, .08, T.planks, G.dark); this.solidBox(33.2, 5.9, 34.8, 6.9); b.ball(33.8, 1.03, 6.3, .14, T.porcelain, G.bone, .5, [.8, 1.05, .85]); b.ball(34.2, .99, 6.55, .1, T.porcelain, [.7, .66, .58], .5);
    b.box(43.7, 1.2, 6, .5, 2.4, 3.2, T.planks, [.4, .32, .27], .1); for (let i = 0; i < 12; i++) b.merge(this.mini[(i * 3 + (i / 4 | 0)) % 4], Builder.M(43.3, .42 + (i / 4 | 0) * .72, 4.8 + (i % 4) * .75, 0, -Math.PI / 2 + (r() - .5) * .5, 0, .8)); this.solidBox(43.4, 4.4, 44, 7.6);
    b.cyl(38, 3.02, 6.2, .03, .03, 9.6, 6, T.metal, G.iron, .4, [0, 0, 1.57]); this.hooks = []; for (let i = 0; i < 6; i++) this.hooks.push({ x: 35 + i * 1.35, z: 6.2 }); this.monsterHook = this.hooks[4];
    this.hooks.forEach((h, i) => { b.cyl(h.x, 2.85, h.z, .012, .012, .35, 4, T.metal, G.iron, .4); if (i === 4) return; const t = [[.45, .08, .07], [.2, .3, .27], [.6, .52, .4], [.3, .24, .2], [.5, .36, .14]][i % 5]; b.cyl(h.x, 1.72, h.z, .2, .11, .75, 8, T.cloth, t); b.ball(h.x, 2.26, h.z, .13, T.porcelain, G.bone, .5, [.85, 1.1, .9]); for (const s of [-1, 1]) { b.cyl(h.x + s * .19, 1.62, h.z, .03, .035, .75, 6, T.lathe, G.wood, .2, [0, 0, s * .1]); b.cyl(h.x + s * .09, 1.02, h.z, .035, .045, .72, 6, T.lathe, G.wood, .2); b.box(h.x + s * .12, 2.6, h.z, .006, .8, .006, T.linen, G.bone); } });
    this.wardrobe(32.6, 8.8, [1, 0]); b.box(38, 1.0, 2.5, .5, .16, .4, T.metal, G.iron, .4);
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
    for (let i = 0; i < 5; i++) { const x = 14.4 + i * 1.6; for (let j = 0; j < 5; j++) { seat(x, 2.7 + j * .6); if (r() < .36) this.sitter(x, 2.7 + j * .6); } for (let j = 0; j < 2; j++) { seat(x, 8.6 + j * .6); if (r() < .5) this.sitter(x, 8.6 + j * .6); } this.solidBox(x - .28, 2.35, x + .3, 5.45, false); this.solidBox(x - .28, 8.3, x + .3, 9.5, false); }
    for (let c = 7; c < 12; c++) for (const q of [1, 4]) this.nav[q * COLS + c] = 0;
    b = this.chunk(26, 6); for (const [z, w] of [[2.75, 1.5], [11.25, 1.5]]) for (let i = 0; i < 6; i++) b.cyl(25.4, 2.6, z - w / 2 + (i + .5) * w / 6, .16, .13, 5.2, 7, T.cloth, [.6, .07, .06]); for (let i = 0; i < 28; i++) b.cyl(25.4, 4.9, 2.2 + i * .36, .1, .2, 1, 6, T.cloth, [.6, .08, .06]); this.solidBox(25.1, 2, 25.7, 3.5, false); this.solidBox(25.1, 10.5, 25.7, 12, false);
    b.grp = 9; b.cyl(24.6, 4.9, 7, .16, .22, .4, 10, T.metal, G.dark, .3, [0, 0, 1.1]); b.ball(24.75, 4.8, 7, .1, T.plain, [.8, .95, 1], -4, [1, 1, 1], 6); b.grp = 0; b.box(29.7, 2.2, 7, .1, 4.2, 6, T.linen, [.3, .36, .33]); crate(29, 2.7, .9, .4); crate(29.1, 11.3, .9, .2);
    b = this.chunk(23.8, 5.1); b.box(23.8, .5, 5.1, .62, 1, 1.15, T.planks, [.5, .12, .16], .3); b.box(23.8, 1, 5.1, .7, .05, 1.22, T.metal, G.brass, .6); this.solidBox(23.5, 4.5, 24.1, 5.7, false); b.grp = 11; for (let i = 0; i < 13; i++) if (i !== 6) { b.box(25.0, .07, 3.9 + i * .52, .16, .14, .2, T.metal, G.dark, .3); b.ball(25.0, .16, 3.9 + i * .52, .05, T.plain, [1, .62, .35], -3, [1, 1, 1], 6); } b.grp = 0;
    /* voice booth */
    b = this.chunk(5, 5); b.box(2.55, 1.95, 5.9, .1, .1, 4.8, T.planks, [.5, .36, .28], .3); for (const z of [3.55, 8.25]) b.box(2.55, 1, z, .1, 2, .1, T.planks, [.5, .36, .28], .3); this.solidBox(2, 3.5, 2.7, 8.3, false); for (let r2 = 2; r2 < 4; r2++) this.nav[r2 * COLS + 1] = 0;
    b.box(6.6, .45, 5.1, 1.5, .9, .8, T.planks, [.55, .42, .33], .25); b.box(6.6, .95, 5.1, 1.3, .12, .6, T.metal, G.dark, .4); for (let i = 0; i < 14; i++) b.cyl(6.05 + (i % 7) * .18, 1.03, 4.95 + (i / 7 | 0) * .25, .025, .03, .05, 6, T.metal, G.brass, .5); this.solidBox(5.8, 4.65, 7.4, 5.55); b.cyl(6.6, 1.35, 4.9, .012, .012, .7, 4, T.metal, G.iron, .5); b.ball(6.6, 1.72, 4.9, .055, T.metal, G.iron, .6, [1, 1.5, 1]);
    b.box(6, .5, 2.35, .9, 1, .6, T.planks, [.5, .36, .28], .25); this.solidBox(5.5, 2, 6.5, 2.7, false); this.wardrobe(9.3, 9.2, [-1, 0]);
    /* corridors */
    this.wardrobe(31, 13.1, [0, 1]); this.wardrobe(15, 19.4, [0, -1]); this.hall(crate);
    crate(5.45, 16.5, .8, .3);
  }
  hall(crate) { // the assembly hall
    const r = this.r, toy = [[.75, .12, .16], [.12, .5, .46], [.86, .6, .14], [.5, .2, .6], [.82, .78, .66], [.2, .3, .62]]; let b; this.belts = [{ x0: 8, x1: 26, z: 39, d: 1 }, { x0: 14, x1: 32, z: 43, d: -1 }];
    for (const q of this.belts) { for (let x = q.x0; x < q.x1; x += 2) { b = this.chunk(x + 1, q.z); b.box(x + 1, .74, q.z, 2, .05, .8, T.cloth, [.09, .08, .09], .15); for (const s of [-.44, .44]) { b.box(x + 1, .72, q.z + s, 2, .17, .06, T.metal, [.42, .52, .5], .4); b.box(x + .3, .32, q.z + s, .07, .64, .07, T.metal, G.dark, .2); } for (let i = 0; i < 4; i++) b.cyl(x + .25 + i * .5, .66, q.z, .04, .04, .84, 6, T.metal, G.iron, .4, [Math.PI / 2, 0, 0]); this.low[Math.floor(q.z / CS) * COLS + Math.floor((x + 1) / CS)] = 1; } this.solidBox(q.x0, q.z - .5, q.x1, q.z + .5); }
    this.rams = [[17, 39], [23, 43]].map(([x, z]) => { b = this.chunk(x, z); for (const s of [-.78, .78]) for (const e of [-.5, .5]) b.box(x + e, 1.5, z + s, .16, 3, .16, T.metal, [.75, .3, .1], .4); b.box(x, 3.05, z, 1.5, .55, 1.95, T.metal, [.7, .28, .1], .4); b.cyl(x, 3.7, z, .2, .2, .8, 10, T.metal, G.iron, .6); for (let i = 0; i < 7; i++) b.box(x - .76, 3.05, z - .84 + i * .28, .01, .4, .12, T.plain, i % 2 ? [.75, .6, .08] : [.03, .03, .03], .2); return { x, z }; });
    for (let i = 0; i < 9; i++) { const x = 6 + i * 1.9; b = this.chunk(x, 45.7); b.box(x, 1.4, 45.95, 1.9, 2.8, .06, T.planks, [.3, .24, .24]); for (const y of [.3, 1.0, 1.7, 2.4]) b.box(x, y, 45.72, 1.86, .04, .5, T.planks, [.5, .4, .36], .1); b.box(x - .93, 1.4, 45.72, .05, 2.8, .5, T.planks, [.4, .3, .28]);
      for (const y of [.32, 1.02, 1.72]) { let u = x - .8; while (u < x + .72) { const k = r(), t = toy[r() * 6 | 0], w = .18 + r() * .16; if (k < .55) { const hh = .25 + r() * .3; b.box(u + w / 2, y + hh / 2, 45.72, w, hh, .3, T.plain, t, .25); b.box(u + w / 2, y + hh * .55, 45.565, w * .7, hh * .5, .01, T.plain, toy[(r() * 6 | 0)], .3); } else if (k < .75) b.ball(u + w / 2, y + w / 2, 45.7, w / 2, T.plain, t, .5, [1, 1, 1], 9); else if (k < .86) b.merge(this.mini[r() * 4 | 0], Builder.M(u + w / 2, y + .05, 45.68, 0, Math.PI + (r() - .5) * .8, 0, .5)); u += w + .05 + r() * .07; } } } this.solidBox(5, 45.45, 22.2, 46, false);
    for (const [x, m] of [[15, 0], [18, 1], [22, 2], [25, 0]]) { b = this.chunk(x, 36.6); b.box(x, .4, 36.55, 1.5, .8, .95, T.planks, [.45, .5, .46], .1); for (let i = 0; i < 16; i++) { const a = x - .6 + r() * 1.2, c = 36.25 + r() * .6, y = .82 + r() * .2; if (m === 0) b.cyl(a, y, c, .035, .045, .42, 6, T.porcelain, [.8, .62, .55], .3, [r() * 3, r() * 3, 0]); else if (m === 1) b.ball(a, y, c, .1, T.plain, toy[i % 6], .5, [1, 1, 1], 7); else b.box(a, y, c, .16, .16, .16, T.plain, toy[i % 6], .2, [r(), r(), r()]); } this.solidBox(x - .78, 36, x + .78, 37.05, false); }
    b = this.chunk(5, 44.5); const cube = (x, y, z, s, t, ry) => { b.box(x, y + s / 2, z, s, s, s, T.plain, t, .25, [0, ry, 0]); for (const e of [-1, 1]) b.box(x, y + s / 2 + e * s * .46, z, s * 1.02, s * .09, s * 1.02, T.planks, [.8, .76, .62], .1, [0, ry, 0]); }; cube(4.8, 0, 44.9, 1.1, toy[0], .15); cube(4.75, 1.1, 44.85, .95, toy[1], -.2); cube(4.8, 2.05, 44.9, .8, toy[2], .3); cube(4.7, 0, 37.0, 1.1, toy[3], -.1); cube(4.7, 1.1, 37.0, .9, toy[0], .25); this.solidBox(4, 44.2, 5.5, 46, false); this.solidBox(4, 36, 5.4, 37.7, false);
    b = this.chunk(4.2, 41); b.torus(4.3, 3.3, 40.3, .62, .13, T.metal, G.brass, .8, [0, Math.PI / 2, 0], 20); b.torus(4.3, 3.3, 41.7, .62, .13, T.metal, G.brass, .8, [0, Math.PI / 2, 0], 20); b.cyl(4.3, 2.4, 41, .13, .13, 1.7, 12, T.metal, G.brass, .8); // a giant's wind-up key
    for (const [x, z, s, t] of [[33.4, 37.2, .95, toy[0]], [31.2, 45.1, .7, toy[1]]]) { b = this.chunk(x, z); b.geo(new THREE.LatheGeometry([[.001, 0], [.06, .1], [.62, .62], [.7, .78], [.6, .92], [.12, 1.05], [.06, 1.1], [.05, 1.5], [.1, 1.53], [.001, 1.56]].map(p => new THREE.Vector2(p[0], p[1])), 18), Builder.M(x, .02, z, 0, 0, .38, s), T.plain, t, .7, { shade: (_x, y) => Math.floor(y * 6) % 2 ? .45 : 1 }); this.solidBox(x - .5 * s, z - .5 * s, x + .5 * s, z + .5 * s, false); }
    b = this.chunk(35.6, 41); b.box(35.62, .5, 41, .76, 1, 4, T.metal, [.42, .56, .53], .35); b.box(35.6, 1.02, 41, .84, .06, 4.1, T.metal, G.dark, .4); b.box(35.92, 1.9, 41, .1, 1.7, 4, T.planks, [.4, .12, .2], .2); for (const z of [39.6, 42.5]) { b.cyl(35.55, 1.07, z, .24, .22, .06, 16, T.metal, G.brass, .7); b.cyl(35.55, 1.95, z, .24, .24, .02, 16, T.metal, G.brass, .7); for (const [i, j] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) b.cyl(35.55 + i * .85, 1.5, z + j * .85, .008, .008, .9, 4, T.metal, G.brass, .7); } b.box(35.52, 1.17, 41.62, .34, .26, .82, T.metal, [.3, .4, .38], .4); this.solidBox(35.2, 38.9, 36, 43.1, false); this.nav[20 * COLS + 17] = 1;
    this.wardrobe(4.6, 39.2, [1, 0]); this.wardrobe(35.4, 45.2, [-1, 0]); crate(26.6, 45.4, 1, .2); crate(28, 45.4, .8, -.3); crate(27.2, 45.4, .7, .5, 1); crate(34.6, 37.1, .8, .3);
  }
  animate(t, P) { // overhead chain and belts: only while you can see them
    if (!this.hallSeen) return; const per = 52, M = (x, y, z, ry, rz, s) => Builder.M(x, y, z, 0, ry, rz, s);
    this.movers.forEach((m, k) => { for (let i = 0; i < 9; i++) { if (i < 5) { let u = (t * .55 + (i * 4 + k) * per / 20) % per, x, z, ry; if (u < 20) { x = 8 + u; z = 38; ry = Math.PI / 2; } else if (u < 26) { x = 28; z = 38 + (u - 20); ry = 0; } else if (u < 46) { x = 28 - (u - 26); z = 44; ry = -Math.PI / 2; } else { x = 8; z = 44 - (u - 46); ry = Math.PI; } m.setMatrixAt(i, M(x, 2.72, z, ry, .1 * Math.sin(t * 1.7 + i * 2 + k), 1.25)); } else { const q = this.belts[i & 1], L = 18, u = (t * .4 + (i * 4 + k) * L / 8) % L; m.setMatrixAt(i, M(q.d > 0 ? q.x0 + u : q.x1 - u, .8, q.z, i + k * 2, 0, .8)); } } m.instanceMatrix.needsUpdate = true; });
    const ph = k => { const u = (t * .34 + k * .5) % 1; return u < .1 ? u / .1 : u < .3 ? 1 : u < .9 ? 1 - (u - .3) / .6 : 0; }; this.ramMesh.forEach((m, k) => { const v = ph(k); m.position.y = 2.35 - v * 1.05; if (v === 1 && !m.hit) { m.hit = true; this.onPress?.(m.position); } else if (v < .5) m.hit = false; });
  }
  sitter(x, z) { this.sit.push([x, 0, z, Math.PI / 2, 1]); this.heads.push({ x: x - .02, y: 1.22, z, yaw: Math.PI / 2, base: Math.PI / 2, s: .92, kind: 1 }); }
  atlas() { // every sign and poster in one picture
    const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = rng(5), uv = (x, y, w, h) => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H], COND = '"Barlow Condensed","Arial Narrow",sans-serif', TT = 'Gloock,Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const names = ['HEAD ROOM', 'SUIT STORE', 'BOILER ROOM', 'SHOWROOM', 'VOICE BOOTH', 'LIFT', 'ASSEMBLY', 'ORDER', 'YOUR TOY']; names.forEach((n, i) => { const y = i * 84; g.fillStyle = i === 5 ? '#7a1812' : i > 6 ? '#3a1030' : '#1d2b27'; g.fillRect(0, y, 512, 84); g.strokeStyle = '#cfc6a8'; g.lineWidth = 4; g.strokeRect(8, y + 7, 496, 70); g.fillStyle = '#e6dcbd'; g.font = '700 46px ' + COND; g.fillText(n, 256, y + 45); });
    const icon = [ // flat heads for the printed posters
      (g, k) => { g.fillStyle = k; g.beginPath(); g.ellipse(0, 0, 58, 56, 0, 0, 7); g.fill(); g.fillStyle = '#e9dfc4'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 12, 26); g.lineTo(s * 26, 26); g.lineTo(s * 20, 92); g.fill(); g.beginPath(); g.arc(s * 22, -14, 5, 0, 7); g.fill(); } g.beginPath(); g.ellipse(0, 6, 12, 8, 0, 0, 7); g.fill(); },
      (g, k) => { g.strokeStyle = k; g.lineWidth = 15; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 52, -22, 27, s > 0 ? Math.PI : 0, s > 0 ? Math.PI * 2.5 : -Math.PI * 1.5, s < 0); g.stroke(); } g.fillStyle = k; g.beginPath(); g.moveTo(-44, -44); g.lineTo(44, -44); g.lineTo(24, 48); g.lineTo(0, 88); g.lineTo(-24, 48); g.fill(); g.fillStyle = '#e9dfc4'; for (const s of [-1, 1]) g.fillRect(s * 21 - 9, -16, 18, 5); },
      (g, k) => { g.strokeStyle = k; g.lineWidth = 6; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 14, -40); g.quadraticCurveTo(s * 24, -88, s * 66, -92); g.stroke(); } g.fillStyle = k; g.beginPath(); g.ellipse(0, 4, 50, 58, 0, 0, 7); g.fill(); g.fillStyle = '#e9dfc4'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 26, -14, 21, 25, 0, 0, 7); g.fill(); } g.fillStyle = '#111'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 26, -12, 5, 0, 7); g.fill(); } },
      (g, k) => { g.fillStyle = k; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 40, -46, 16, 0, 7); g.fill(); } g.beginPath(); g.ellipse(0, 0, 60, 54, 0, 0, 7); g.fill(); g.fillStyle = '#e9dfc4'; g.beginPath(); g.moveTo(-9, -54); g.lineTo(9, -54); g.lineTo(18, 40); g.lineTo(-18, 40); g.fill(); g.beginPath(); g.arc(30, -10, 7, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = '#e9dfc4'; g.beginPath(); g.moveTo(-37, -17); g.lineTo(-23, -3); g.moveTo(-23, -17); g.lineTo(-37, -3); g.stroke(); }];
    const poster = (i, bg, ink, title, lines, art) => { g.save(); g.translate(1024 + (i % 4) * 256, (i / 4 | 0) * 384); g.beginPath(); g.rect(0, 0, 256, 384); g.clip(); g.fillStyle = bg; g.fillRect(0, 0, 256, 384); g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(9, 9, 238, 366); g.save(); g.translate(128, 176); art(g); g.restore(); g.fillStyle = ink; let s = 40; g.font = s + 'px ' + TT; while (g.measureText(title).width > 214) g.font = (--s) + 'px ' + TT; g.fillText(title, 128, 44); g.font = '600 21px ' + COND; lines.forEach((l, k) => g.fillText(l, 128, 384 - 25 * (lines.length - k) - 4, 222)); g.restore(); };
    poster(0, '#5a1230', '#f0dcc4', 'Colonel Brack', ['He hears everything.', 'Walk softly.'], g => icon[0](g, '#c98a6a')); poster(1, '#c9bc92', '#23180f', 'Tansy Crook', ['She is shy.', 'Do not look away.'], g => icon[1](g, '#5b4636')); poster(2, '#17383a', '#ecdcc0', 'Miss Flicker', ['She loves a light.', 'Cover yours.'], g => icon[2](g, '#6fa39c')); poster(3, '#8a5d10', '#160f08', 'Barrow', ['He opens cupboards.', 'Never use one twice.'], g => icon[3](g, '#17161a'));
    poster(4, '#3b0f3a', '#f3c9e2', 'The Halfpenny Band', ['LIVE IN THE SHOWROOM', 'New songs learned nightly'], g => { [[-66, -6, 0], [-22, 14, 1], [24, 14, 2], [68, -6, 3]].forEach(([x, y, k]) => { g.save(); g.translate(x, y); g.scale(.52, .52); icon[k](g, ['#c98a6a', '#cdbb96', '#6fa39c', '#0e0d10'][k]); g.restore(); }); });
    poster(5, '#d9cfae', '#1c1a17', 'It learns by watching', ['Do not wave at Unit U.', 'Do not let it see you twice.'], g => { g.fillStyle = '#1c1a17'; for (const [x, s] of [[-46, 1], [46, 1.35]]) { g.beginPath(); g.ellipse(x, -s * 40, 15 * s, 20 * s, 0, 0, 7); g.fill(); g.fillRect(x - 13 * s, -14, 26 * s, 62 * s); g.fillRect(x - 38 * s, -20, 28 * s, 8 * s); g.fillRect(x - 38 * s, -54, 7 * s, 40 * s); } });
    poster(6, '#1f3a34', '#e6dcbd', 'In the wardrobe', ['Keep your head still.', 'Keep your hands still.'], g => { g.strokeStyle = '#e6dcbd'; g.lineWidth = 4; g.strokeRect(-50, -86, 100, 172); for (let i = 0; i < 9; i++) g.fillStyle = '#e6dcbd', g.fillRect(-40, -72 + i * 12, 80, 4); g.fillStyle = '#c8291d'; g.beginPath(); g.arc(-14, -46, 5, 0, 7); g.arc(12, -48, 5, 0, 7); g.fill(); });
    g.save(); g.translate(1920, 512); g.fillStyle = '#e3dac0'; g.beginPath(); g.arc(0, 0, 122, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 5; g.stroke(); g.lineWidth = 26; g.strokeStyle = '#b3201a'; g.beginPath(); g.arc(0, 0, 88, -Math.PI * .25, Math.PI * .02); g.stroke(); g.strokeStyle = '#222'; g.lineWidth = 4; for (let i = 0; i <= 10; i++) { const a = Math.PI * (.75 + i * .15); g.beginPath(); g.moveTo(Math.cos(a) * 74, Math.sin(a) * 74); g.lineTo(Math.cos(a) * 104, Math.sin(a) * 104); g.stroke(); } g.fillStyle = '#222'; g.font = '700 26px ' + COND; g.fillText('PSI', 0, 62); g.restore();
    g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 3600; i++) { g.fillStyle = `rgba(${r() < .5 ? '20,14,8' : '90,70,40'},${r() * .16})`; const s = r() * 26; g.fillRect(r() * W, r() * H, s, s * r()); } g.globalCompositeOperation = 'source-over';
    const neon = (y, h, t, col, sz) => { g.fillStyle = '#050306'; g.fillRect(512, y, 512, h); g.font = sz + 'px ' + TT; g.lineJoin = 'round'; g.shadowColor = col; g.shadowBlur = 26; g.strokeStyle = col; g.lineWidth = 6; g.strokeText(t, 768, y + h / 2 + 4); g.strokeText(t, 768, y + h / 2 + 4); g.shadowBlur = 0; g.strokeStyle = '#ffe9f6'; g.lineWidth = 1.6; g.strokeText(t, 768, y + h / 2 + 4); }; neon(0, 128, 'Vesper Toys', '#ff2fae', 78); neon(136, 104, 'The Halfpenny Band', '#ff5a3c', 50);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; U.uAtlas.value = t;
    const A = this.A = new Builder(), uvS = i => uv(0, i * 84, 512, 84), sign = (x, z, ax, i, y = 2.55) => { const w = 1.3, h = .22; for (const s of [1, -1]) if (ax === 'z') A.grid([x - s * w / 2, y - h / 2, z + s * .1], [s * w, 0, 0], [0, h, 0], 1, 1, 0, G.white, 0, { uv: uvS(i) }); else A.grid([x + s * .1, y - h / 2, z + s * w / 2], [0, 0, -s * w], [0, h, 0], 1, 1, 0, G.white, 0, { uv: uvS(i) }); };
    sign(37, 11.0, 'z', 0); sign(33, 25, 'x', 1); sign(15, 25, 'x', 1); sign(23, 19, 'z', 1); sign(25, 31, 'z', 1); sign(9, 19, 'z', 2); sign(7, 31, 'z', 2); sign(17, 13, 'z', 3); sign(11, 7, 'x', 4); sign(5, 13, 'z', 4); sign(37, 21, 'z', 5); sign(39, 29, 'z', 5); sign(11, 35, 'z', 6); sign(29, 35, 'z', 6);
    const flat = (x, y, z, n, w, h, q, gl = 0) => { const u = [n[1] * w, 0, -n[0] * w]; A.grid([x - u[0] / 2 + n[0] * .02, y - h / 2, z - u[2] / 2 + n[1] * .02], u, [0, h, 0], gl ? 1 : 1, 1, 0, G.white, gl, { uv: q }); }, pos = (x, y, z, n, i) => flat(x, y, z, n, .64, .96, uv(1024 + (i % 4) * 256, (i / 4 | 0) * 384, 256, 384));
    pos(39, 1.75, 22, [0, 1], 4); pos(41, 1.75, 28, [0, -1], 6); pos(36, 1.7, 17, [1, 0], 0); pos(27, 1.7, 14, [0, 1], 1); pos(33.6, 1.7, 14, [0, 1], 4); pos(20, 1.7, 18, [0, -1], 2); pos(12, 1.7, 16, [0, 1], 3); pos(20.6, 1.7, 16, [0, 1], 0); pos(6, 1.7, 13, [-1, 0], 5); pos(29, 1.7, 32, [0, 1], 2); pos(13, 1.7, 32, [0, 1], 3); pos(34, 1.7, 34, [0, -1], 1); pos(9.98, 1.6, 4, [-1, 0], 6); pos(24, 1.7, 34, [0, -1], 5); pos(12, 1.7, 10, [1, 0], 4); pos(36, 1.9, 44, [-1, 0], 0);
    flat(35.86, 2.25, 39.6, [-1, 0], .9, .15, uvS(7)); flat(35.86, 2.25, 42.5, [-1, 0], .9, .15, uvS(8)); A.grp = 12; flat(20, 3.5, 36.02, [0, 1], 6, 1.5, uv(512, 0, 512, 128), -2.6); A.grp = 11; flat(24.85, 4.35, 7, [-1, 0], 4.2, .85, uv(512, 136, 512, 104), -2.4); A.grp = 0;
    for (const z of [23.2, 25, 26.8]) A.grid([4.475, 1.63, z + .15], [0, 0, -.3], [0, .3, 0], 1, 1, 0, G.white, 0, { uv: uv(1796, 388, 248, 248) });
  }
  bakeFor(b) { // light every vertex once, at load
    const n = b.count, out = new Float32Array(n * 4), P = b.p, N = b.n;
    for (let i = 0; i < n; i++) {
      const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], x = P[i * 3] + nx * .06, y = P[i * 3 + 1] + ny * .06, z = P[i * 3 + 2] + nz * .06; let R = .0035, Gg = .0055, Bb = .0055, bg = 0, bk = 0;
      if (b.m[i * 2 + 1] < 0) { out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = .004; out[i * 4 + 3] = b.g[i]; continue; }
      for (const l of this.lamps) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l.rad * l.rad) continue; const d = Math.sqrt(d2) + .001; let nl = (nx * dx + ny * dy + nz * dz) / d; nl = nl * .8 + .2; if (nl <= 0) continue; const k = l.i * .78 * nl * (1 - d / l.rad) ** 2 / (1 + d2 * .06); if (k < .002 || !this.see(x, z, l.x, l.z, false)) continue; R += l.c[0] * k; Gg += l.c[1] * k; Bb += l.c[2] * k; if (k > bk) { bk = k; bg = l.g; } }
      out[i * 4] = R; out[i * 4 + 1] = Gg; out[i * 4 + 2] = Bb; out[i * 4 + 3] = bg;
    }
    return out;
  }
  groupAt(x, z) { let g = 0, bk = 0; for (const l of this.lamps) { const d = Math.hypot(l.x - x, l.z - z); if (d < l.rad && this.see(x, z, l.x, l.z, false)) { const k = l.i * (1 - d / l.rad) ** 2; if (k > bk) { bk = k; g = l.g; } } } return g; }
  finish() {
    const add = m => { m.layers.enable(2); m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m); return m; }; this.meshes = [];
    for (const [k, b] of this.chunks) { const m = add(new THREE.Mesh(b.build({ bake: this.bakeFor(b) }), this.matBaked)); m.userData.key = k; this.meshes.push(m); }
    this.meshes.push(add(new THREE.Mesh(this.A.build({ bake: this.bakeFor(this.A) }), this.matAtlas)));
    const inst = (b, list, zone) => { const g = b.build(), m = new THREE.InstancedMesh(g, mkMat({ INST: 1 }), list.length), a = new Float32Array(list.length * 4), col = new THREE.Color(); list.forEach((q, i) => { const s = Array.isArray(q) ? q : [q.x, q.y, q.z, q.yaw, q.s]; m.setMatrixAt(i, Builder.M(s[0], s[1], s[2], 0, s[3], 0, s[4])); this.ambient(s[0], 1.2, s[2], col); a.set([col.r, col.g, col.b, this.groupAt(s[0], s[2])], i * 4); }); g.setAttribute('iAmb', new THREE.InstancedBufferAttribute(a, 4)); m.computeBoundingSphere(); m.userData.zone = zone; m.layers.enable(2); this.scene.add(m); this.meshes.push(m); return m; };
    const prof = [[.001, .86], [.17, .87], [.2, 1], [.14, 1.16], [.2, 1.36], [.19, 1.44], [.07, 1.5], [.05, 1.58], [.001, 1.59]].map(p => new THREE.Vector2(p[0], p[1]));
    let b = new Builder(); b.geo(new THREE.LatheGeometry(prof, 12), Builder.M(0, 0, 0, 0, 0, 0, 1, 1, .72), T.linen, [.85, .78, .66]); b.cyl(0, .45, 0, .02, .02, .86, 6, T.metal, G.dark, .4); b.cyl(0, .02, 0, .2, .18, .04, 12, T.metal, G.dark, .4); for (const s of [-1, 1]) { b.ball(s * .22, 1.4, 0, .06, T.lathe, G.wood, .3, [1, 1, 1], 7); b.cyl(s * .25, 1.12, 0, .028, .038, .5, 6, T.lathe, G.wood, .2, [0, 0, s * .1]); b.cyl(s * .28, .68, .04, .02, .028, .42, 6, T.lathe, G.wood, .2, [-.12, 0, 0]); } inst(b, this.stand, 'C');
    b = new Builder(); b.geo(new THREE.LatheGeometry([[.001, .46], [.16, .47], [.17, .6], [.14, .8], [.19, .98], [.07, 1.1], [.045, 1.16], [.001, 1.17]].map(p => new THREE.Vector2(p[0], p[1])), 10), Builder.M(0, 0, 0, 0, 0, 0, 1, 1, .75), T.cloth, [.32, .3, .26]); for (const s of [-1, 1]) { b.cyl(s * .09, .5, .22, .05, .06, .45, 6, T.cloth, [.2, .18, .16], 0, [1.5, 0, 0]); b.cyl(s * .09, .25, .43, .04, .05, .48, 6, T.lathe, G.wood, .2); b.cyl(s * .21, .82, .06, .03, .04, .4, 6, T.lathe, G.wood, .2, [-.3, 0, s * .1]); } inst(b, this.sit, 'S');
    b = new Builder(); b.geo(new THREE.SphereGeometry(.13, 12, 9), Builder.M(0, .1, 0, 0, 0, 0, .8, 1.12, .92), T.porcelain, G.bone, .5); b.ball(-.038, .125, .112, .013, T.plain, [.02, .02, .02], 0, [1, 1, .5], 6); b.ball(.04, .12, .112, .013, T.plain, [.02, .02, .02], 0, [1, 1, .5], 6); b.box(0, .03, .1, .07, .005, .03, T.plain, [.05, .03, .03]); b.cyl(0, -.05, 0, .035, .04, .08, 7, T.lathe, G.wood, .2); const put = (list, bb, zone) => { const m = inst(bb, list, zone); list.forEach((h, i) => { h.im = m; h.i = i; }); }; put(this.heads.filter(h => h.kind), b, 'S');
    const forms = this.heads.filter(h => !h.kind); forms.forEach(h => { h.y = 1.5 * h.s; }); for (let k = 0; k < 4; k++) put(forms.filter((_, i) => i % 4 === k), this.mini[k], 'C');
    this.movers = this.mini.map(q => { const l = Array.from({ length: 9 }, (_, i) => [20, -5, 41, 0, 1]), m = inst(q, l, 'A'), a = m.geometry.attributes.iAmb; for (let i = 0; i < 9; i++) a.setXYZW(i, .2, .05, .17, 12); m.frustumCulled = false; return m; });
    this.ramMesh = this.rams.map(q => this.prop(e => { e.box(0, .25, 0, 1.1, .5, 1.1, T.metal, [.5, .5, .52], .6); e.cyl(0, .8, 0, .12, .12, .9, 10, T.metal, [.7, .7, .7], .9); e.box(0, -.02, 0, .9, .05, .7, T.metal, [.2, .2, .2], .4); }, q.x, 2.35, q.z));
    delete this.A; this.chunks.clear();
  }
  setHead(i, yaw, pitch = 0) { const h = this.heads[i]; h.yaw = yaw; h.im.setMatrixAt(h.i, Builder.M(h.x, h.y, h.z, pitch, yaw, 0, h.s)); h.im.instanceMatrix.needsUpdate = true; }
  prop(build, x, y, z, opts) { // a movable piece with its own light sample
    const b = new Builder(); build(b); const m = new THREE.Mesh(b.build(), dynMat(opts)); m.position.set(x, y, z); m.layers.enable(2); this.ambient(x, y, z, m.material.amb); const k = this.key(x, z); if (!this.groups.has(k)) { const g = new THREE.Group(); this.groups.set(k, g); this.scene.add(g); } this.groups.get(k).add(m); return m;
  }
  vanish(v) { this.void = v; this.lookId = -1; if (v) { for (const m of this.meshes) m.visible = false; for (const g of this.groups.values()) g.visible = false; } }
}
