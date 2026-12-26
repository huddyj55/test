// Textures, the one shared shader, and the geometry builder.
// Everything is generated in code: no image, model or sound files to download.
import * as THREE from './vendor/three.module.min.js';

/* ---------- small seeded helpers ---------- */
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 974711) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mix = (a, b, t) => a + (b - a) * t;
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const smooth = t => t * t * (3 - 2 * t);
function noise(x, y, px, py, s) { // tileable value noise, period px,py
  const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi);
  const m = (a, p) => ((a % p) + p) % p;
  const a = hash(m(xi, px), m(yi, py), s), b = hash(m(xi + 1, px), m(yi, py), s), c = hash(m(xi, px), m(yi + 1, py), s), d = hash(m(xi + 1, px), m(yi + 1, py), s);
  return mix(mix(a, b, fx), mix(c, d, fx), fy);
}
const fbm = (u, v, fx, fy, s, o = 4) => { let r = 0, a = .5; for (let i = 0; i < o; i++) { r += a * noise(u * fx, v * fy, fx, fy, s + i); fx *= 2; fy *= 2; a *= .5; } return r / (1 - Math.pow(.5, o)); };
function cracks(u, v, n, s) { // distance to the edge of a tileable voronoi cell
  let f1 = 9, f2 = 9; const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y);
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const cx = xi + i, cy = yi + j, mx = ((cx % n) + n) % n, my = ((cy % n) + n) % n;
    const d = Math.hypot(cx + hash(mx, my, s) - x, cy + hash(mx, my, s + 9) - y);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  return f2 - f1;
}

/* ---------- texture array: one texture bind for the whole game ---------- */
export const T = { plaster: 0, planks: 1, concrete: 2, tile: 3, metal: 4, cloth: 5, porcelain: 6, brick: 7, paper: 8, plain: 9, rust: 10, lathe: 11, linen: 12, hide: 13 };
const paint = [
  (u, v) => { const n = fbm(u, v, 4, 4, 1), f = fbm(u, v, 32, 32, 5, 2), st = fbm(u, v, 6, 2, 8); const c = fbm(u, v, 3, 3, 14) > .64 && cracks(u, v, 8, 3) < .03 ? .55 : 1; const k = (.6 + .32 * n + .12 * f) * c * (1 - .45 * smooth(clamp01((st - .5) * 6))); return [k, k * .98, k * .92, .5 * f + .5 * c]; },
  (u, v) => { const p = Math.floor(u * 6), e = u * 6 - p, g = Math.min(e, 1 - e) < .035 || Math.abs(((v + hash(p, 0, 4)) % 1) - .5) < .004 ? .25 : 1; const n = fbm(u, v, 48, 3, 11 + p, 3), k = (.42 + .45 * n) * (0.8 + .3 * hash(p, 1, 2)) * g; return [k, k * .76, k * .54, g * .7 + .3 * n]; },
  (u, v) => { const n = fbm(u, v, 5, 5, 21), f = fbm(u, v, 64, 64, 25, 2), c = fbm(u, v, 3, 3, 28) > .62 && cracks(u, v, 6, 23) < .025 ? .5 : 1, k = (.42 + .3 * n + .2 * f) * c; return [k, k * .99, k * .95, f * .6 + .4 * c]; },
  (u, v) => { const a = u * 4, b = v * 4, x = Math.floor(a), y = Math.floor(b), e = Math.min(a - x, 1 - a + x, b - y, 1 - b + y); const d = (x + y) & 1, n = fbm(u, v, 6, 6, 31), w = hash(x, y, 7); const g = e < .025; const k = g ? .16 : (d ? .74 : .2) * (.6 + .5 * n) * (.8 + .3 * w); return [k, k * .97, k * .86, g ? 0 : .8 + .2 * w]; },
  (u, v) => { const n = fbm(u, v, 3, 90, 41, 3), r = fbm(u, v, 6, 6, 44); const k = .45 + .3 * n; const q = smooth(clamp01((r - .52) * 7)); return [mix(k, .34, q), mix(k, .2, q), mix(k * 1.0, .12, q), .6 + .3 * n - .3 * q]; },
  (u, v) => { const f = .5 + .5 * Math.sin(u * Math.PI * 16 + 2 * fbm(u, v, 3, 3, 51)), n = fbm(u, v, 80, 80, 52, 2), k = .3 + .5 * f + .2 * n; return [k, k, k, f]; },
  (u, v) => { const c = cracks(u, v, 9, 61), n = fbm(u, v, 5, 5, 63), l = c < .022 && n > .42 ? .38 : 1, k = (.62 + .42 * n) * l; return [k, k * .97, k * .9, l]; },
  (u, v) => { const y = Math.floor(v * 8), a = u * 4 + (y & 1) * .5, x = Math.floor(a), ex = Math.min(a - x, 1 - a + x) * 2, ey = Math.min(v * 8 - y, 1 - v * 8 + y); const m = ex < .06 || ey < .09, w = hash(((x % 4) + 4) % 4, y, 71), n = fbm(u, v, 24, 24, 72, 3); if (m) { const k = .36 + .2 * n; return [k, k * .97, k * .9, 0]; } const k = (.4 + .3 * w) * (.6 + .6 * n); return [k, k * .6, k * .48, .7 + .3 * n]; },
  (u, v) => { const s = Math.abs(((u * 8) % 1) - .5) < .06 ? .72 : 1; const a = (u * 4) % 1 - .5, b = (v * 4 + (Math.floor(u * 4) & 1) * .5) % 1 - .5, r = Math.hypot(a, b * .8), t = Math.atan2(b, a); const m = r < .2 + .08 * Math.cos(t * 6) && r > .07 ? 1.35 : 1; const st = fbm(u, v, 3, 3, 83), k = .5 * s * m * (st > .56 ? .55 : 1) * (.8 + .35 * fbm(u, v, 20, 20, 82, 2)); return [k, k, k, .7]; },
  (u, v) => { const k = .82 + .18 * fbm(u, v, 24, 24, 91, 3); return [k, k, k, k]; },
  (u, v) => { const n = fbm(u, v, 6, 6, 101), f = fbm(u, v, 40, 40, 105, 2), k = .3 + .5 * n * f * 2; return [k, k * .55, k * .33, f]; },
  (u, v) => { const n = fbm(u, v, 3, 60, 111, 3), k = .4 + .5 * n; return [k, k * .7, k * .46, n]; },
  (u, v) => { const w = .5 + .25 * Math.sin(u * 402) + .25 * Math.sin(v * 402), n = fbm(u, v, 5, 5, 121), k = (.55 + .25 * w) * (.6 + .5 * n); return [k, k * .92, k * .76, w]; },
  (u, v) => { const n = fbm(u, v, 4, 4, 131), f = fbm(u, v, 48, 48, 135, 2), c = Math.min(1, cracks(u, v, 13, 137) * 4), w = 1 - Math.abs(2 * fbm(u, v, 7, 11, 139, 3) - 1), d = smooth(clamp01((n - .52) * 6)); const k = (.72 + .28 * f) * (.88 + .12 * c) * (1 - .42 * d) * (1.05 - .2 * w * w); return [k, k * (1 - .06 * d), k * (1 - .1 * d), .45 * f + .3 * c + .35 * (1 - w * w)]; } // worn rubber and flock
];
export function makeTextureArray() {
  const S = 256, L = paint.length, d = new Uint8Array(S * S * 4 * L); let o = 0;
  for (let l = 0; l < L; l++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const c = paint[l](x / S, y / S); for (let k = 0; k < 4; k++) d[o++] = clamp01(c[k]) * 255;
  }
  const t = new THREE.DataArrayTexture(d, S, S, L);
  t.format = THREE.RGBAFormat; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
  return t;
}

/* ---------- shared shader ----------
   Room light is baked into the vertices, so the only light worked out per pixel
   is the player's lantern (plus its shadow). That is what keeps it light in VR. */
export const U = {
  uTex: { value: null }, uAtlas: { value: null },
  uLP: { value: new THREE.Vector3() }, uLD: { value: new THREE.Vector3(0, 0, -1) }, uLC: { value: new THREE.Color(1, .86, .66) }, uLI: { value: 1 },
  uCone: { value: new THREE.Vector2(.8, .95) }, uFl: { value: new Array(14).fill(1) }, uFog: { value: .085 }, uFogC: { value: new THREE.Color(.004, .007, .007) },
  uShadow: { value: null }, uSM: { value: new THREE.Matrix4() }, uShOn: { value: 0 }, uBump: { value: 1 }, uTime: { value: 0 }, uFlash: { value: 0 }, uExpo: { value: 1.7 }
};
const VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec3 tint; attribute vec2 mat;
#ifdef BAKED
attribute vec4 bake;
#endif
#ifdef INST
attribute vec4 iAmb;
#endif
#ifdef DYN
uniform vec3 uAmb;
#endif
#ifdef TRI
varying vec3 vR; varying vec3 vRn;
#endif
uniform float uFl[14];
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec3 vT; varying vec3 vB; varying vec3 vE; varying float vG; flat varying float vL;
void main(){
  vec3 objectNormal = normal; vec3 transformed = position;
  #ifdef TRI
  vR = position*2.3; vRn = normal;
  #endif
  #ifdef USE_SKINNING
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  #endif
  vec4 w = vec4(transformed,1.);
  #ifdef USE_INSTANCING
  w = instanceMatrix*w; objectNormal = mat3(instanceMatrix)*objectNormal;
  #endif
  w = modelMatrix*w; vW = w.xyz; vN = mat3(modelMatrix)*objectNormal; vUv = uv; vL = mat.x; vG = max(mat.y,0.);
  float g = 1.; vB = vec3(0.);
  #ifdef BAKED
  g = uFl[int(bake.a+.5)]; vB = bake.rgb*g;
  #endif
  #ifdef INST
  vB = iAmb.rgb*uFl[int(iAmb.a+.5)]*(.65+.35*normalize(vN).y);
  #endif
  #ifdef DYN
  vB = uAmb*(.65+.35*normalize(vN).y);
  #endif
  vT = tint; vE = mat.y<0. ? tint*(-mat.y)*g : vec3(0.);
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
const FRAG = /* glsl */`
precision highp sampler2DArray; precision highp sampler2DShadow;
uniform sampler2DArray uTex; uniform sampler2D uAtlas; uniform sampler2DShadow uShadow; uniform mat4 uSM; uniform float uShOn,uBump,uLI,uFog,uFlash,uExpo;
uniform vec3 uLP,uLD,uLC,uFogC; uniform vec2 uCone;
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec3 vT; varying vec3 vB; varying vec3 vE; varying float vG; flat varying float vL;
#ifdef TRI
varying vec3 vR; varying vec3 vRn;
#endif
#ifdef DYN
uniform vec3 uRim;
#endif
void main(){
  #ifdef ATLAS
  vec4 t = texture2D(uAtlas,vUv); if(t.a<.4) discard; t.a=.5;
  #elif defined(TRI)
  vec3 bw = abs(vRn); bw*=bw; bw*=bw; bw/=bw.x+bw.y+bw.z;
  vec4 t = texture(uTex,vec3(vR.zy,vL))*bw.x + texture(uTex,vec3(vR.xz,vL))*bw.y + texture(uTex,vec3(vR.xy,vL))*bw.z;
  #else
  vec4 t = texture(uTex,vec3(vUv,vL));
  #endif
  vec3 N = normalize(vN);
  if(!gl_FrontFacing) N=-N;
  vec3 V = cameraPosition-vW; float vd = length(V); V/=vd;
  #ifndef ATLAS
  if(uBump>.5 && vd<7.){
    vec3 px=dFdx(vW),py=dFdy(vW); vec3 r1=cross(py,N),r2=cross(N,px); float det=dot(px,r1);
    vec3 g=sign(det)*(dFdx(t.a)*r1+dFdy(t.a)*r2)*.02*(1.-vd/7.);
    
    #ifdef TRI
    g*=.3;
    #endif
    N=normalize(abs(det)*N-g+1e-9*N);
  }
  #endif
  vec3 L = uLP-vW; float d=length(L); L/=d;
  float c = dot(-L,uLD), cone = smoothstep(uCone.x,uCone.y,c); cone *= .72+.28*smoothstep(.965,.985,c);
  float sh = 1.;
  if(uShOn>.5 && cone>.001){ vec4 s=uSM*vec4(vW+normalize(vN)*.03,1.); vec3 q=s.xyz/s.w*.5+.5; sh=texture(uShadow,vec3(q.xy,q.z-.0009)); }
  float att = uLI/(1.+.16*d*d);
  float nl = max(dot(N,L),0.);
  float spill = uLI*.05*max(0.,1.-d*.45)*(.5+.5*nl);
  float sp = pow(max(dot(N,normalize(L+V)),0.),36.)*vG;
  vec3 A = t.rgb*vT;
  vec3 col = A*(vB + uLC*(att*cone*nl*sh+spill) + uFlash*nl*.8/(1.+.05*d*d)) + uLC*sp*att*cone*sh;
  #ifdef ATLAS
  col += vE*t.rgb;
  #else
  col += vE;
  #endif
  #ifdef DYN
  float rm = 1.-max(dot(N,V),0.); col += uRim*rm*rm*rm*(.55+.45*N.y)*(.25+A);
  #endif
  col = mix(uFogC, col, exp(-uFog*uFog*vd*vd));
  col = 1.-exp(-col*uExpo);
  gl_FragColor = vec4(col,1.);
  #include <colorspace_fragment>
}`;
export function mkMat(defs = {}, extra = {}, opts = {}) {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: defs, uniforms: { ...U, ...extra }, ...opts });
}
export const dynMat = (opts) => { const amb = { value: new THREE.Color(.02, .02, .02) }, rim = { value: new THREE.Color(0, 0, 0) }, { tri, ...o } = opts || {}; const m = mkMat(tri ? { DYN: 1, TRI: 1 } : { DYN: 1 }, { uAmb: amb, uRim: rim }, o); m.amb = amb.value; m.rim = rim.value; return m; };

/* ---------- geometry builder ---------- */
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m3 = new THREE.Matrix3();
export class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.t = []; this.m = []; this.g = []; this.b = []; this.b2 = []; this.w1 = []; this.i = []; this.bone = 0; this.bone2 = 0; this.w = 1; this.grp = 0; this.offset = null; }
  get count() { return this.p.length / 3; }
  vert(x, y, z, nx, ny, nz, u, v, tint, layer, gloss) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.t.push(tint[0], tint[1], tint[2]); this.m.push(layer, gloss); this.g.push(this.grp); this.b.push(this.bone); this.b2.push(this.bone2); this.w1.push(this.w);
  }
  // flat patch o + u*[0..1] + v*[0..1]; normal = u x v
  grid(o, u, v, nu, nv, layer, tint, gloss = 0, { uv = null, shade = null, scale = .5 } = {}) {
    const n = _n.set(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]).normalize(); const nx = n.x, ny = n.y, nz = n.z, b = this.count;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = i / nu, c = j / nv, x = o[0] + u[0] * a + v[0] * c, y = o[1] + u[1] * a + v[1] * c, z = o[2] + u[2] * a + v[2] * c;
      let U0, V0; if (uv) { U0 = mix(uv[0], uv[2], a); V0 = mix(uv[1], uv[3], c); } else if (Math.abs(ny) > .5) { U0 = x * scale; V0 = z * scale; } else if (Math.abs(nx) > .5) { U0 = z * scale; V0 = y * scale; } else { U0 = x * scale; V0 = y * scale; }
      const k = shade ? shade(x, y, z) : 1; this.vert(x, y, z, nx, ny, nz, U0, V0, [tint[0] * k, tint[1] * k, tint[2] * k], layer, gloss);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = b + j * (nu + 1) + i, r = q + nu + 1; this.i.push(q, q + 1, r + 1, q, r + 1, r); }
  }
  geo(g, mtx, layer, tint, gloss = 0, { scale = .8, shade = null } = {}) {
    const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position, N = q.attributes.normal, b = this.count; if (mtx) _m3.getNormalMatrix(mtx); else _m3.identity();
    const f = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (let i = 0; i < P.count; i += 3) {
      A.fromBufferAttribute(P, i); B.fromBufferAttribute(P, i + 1); C.fromBufferAttribute(P, i + 2);
      f.crossVectors(e1.subVectors(B, A), e2.subVectors(C, A)); const ax = Math.abs(f.x), ay = Math.abs(f.y), az = Math.abs(f.z), sel = ax > ay && ax > az ? 0 : ay > az ? 1 : 2;
      for (let k = 0; k < 3; k++) {
        const s = k === 0 ? A : k === 1 ? B : C, sx = s.x, sy = s.y, sz = s.z; const u0 = (sel === 0 ? sz : sx) * scale, v0 = (sel === 1 ? sz : sy) * scale;
        _v.set(sx, sy, sz); if (mtx) _v.applyMatrix4(mtx); _n.fromBufferAttribute(N, i + k).applyMatrix3(_m3).normalize();
        const h = shade ? shade(_v.x, _v.y, _v.z) : 1, tt = Array.isArray(h) ? h : [tint[0] * h, tint[1] * h, tint[2] * h];
        this.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, u0, v0, tt, layer, gloss); this.i.push(b + i + k);
      }
    }
  }
  merge(o, m) { const b = this.count, v = new THREE.Vector3(), n = new THREE.Vector3(), k = new THREE.Matrix3().getNormalMatrix(m); for (let i = 0; i < o.count; i++) { v.fromArray(o.p, i * 3).applyMatrix4(m); n.fromArray(o.n, i * 3).applyMatrix3(k).normalize(); this.vert(v.x, v.y, v.z, n.x, n.y, n.z, o.u[i * 2], o.u[i * 2 + 1], o.t.slice(i * 3, i * 3 + 3), o.m[i * 2], o.m[i * 2 + 1]); } for (const i of o.i) this.i.push(b + i); }
  static M(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz)); }
  box(x, y, z, w, h, d, layer, tint, gloss = 0, r = [0, 0, 0], o) { this.geo(new THREE.BoxGeometry(w, h, d), Builder.M(x, y, z, ...r), layer, tint, gloss, o); }
  cyl(x, y, z, r0, r1, h, seg, layer, tint, gloss = 0, r = [0, 0, 0], o) { this.geo(new THREE.CylinderGeometry(r1, r0, h, seg, 1), Builder.M(x, y, z, ...r), layer, tint, gloss, o); }
  ball(x, y, z, r, layer, tint, gloss = 0, s = [1, 1, 1], seg = 10, o) { this.geo(new THREE.SphereGeometry(r, seg, Math.max(5, seg * .7 | 0)), Builder.M(x, y, z, 0, 0, 0, ...s), layer, tint, gloss, o); }
  torus(x, y, z, R, r, layer, tint, gloss = 0, rot = [0, 0, 0], seg = 16) { this.geo(new THREE.TorusGeometry(R, r, 5, seg), Builder.M(x, y, z, ...rot), layer, tint, gloss); }
  build({ skin = false, bake = null } = {}) {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('uv', F(this.u, 2)); g.setAttribute('tint', F(this.t, 3)); g.setAttribute('mat', F(this.m, 2));
    if (bake) g.setAttribute('bake', new THREE.BufferAttribute(bake, 4));
    if (skin) { const c = this.count, si = new Uint16Array(c * 4), sw = new Float32Array(c * 4); for (let i = 0; i < c; i++) { si[i * 4] = this.b[i]; si[i * 4 + 1] = this.b2[i]; sw[i * 4] = this.w1[i]; sw[i * 4 + 1] = 1 - this.w1[i]; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
    g.setIndex(this.count > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g;
  }
}

/* ---------- lantern shadow ---------- */
export class LanternShadow {
  constructor(size = 768) {
    this.cam = new THREE.PerspectiveCamera(74, 1, .12, 16); this.cam.layers.set(2);
    this.mat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }); this.on = true; this.make(size); this.bias = new THREE.Matrix4();
  }
  make(size) {
    this.rt?.dispose(); const dt = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); dt.compareFunction = THREE.LessEqualCompare; dt.minFilter = dt.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(size, size, { depthTexture: dt, depthBuffer: true }); U.uShadow.value = dt; this.primed = false;
  }
  render(r, scene) {
    if (!this.on && this.primed) { U.uShOn.value = 0; return; }
    const c = this.cam, xr = r.xr.enabled, rt = r.getRenderTarget(), hold = U.uShadow.value;
    c.position.copy(U.uLP.value); c.up.set(0, 1, 0); if (Math.abs(U.uLD.value.y) > .98) c.up.set(1, 0, 0); c.lookAt(_v.copy(c.position).add(U.uLD.value)); c.updateMatrixWorld();
    r.xr.enabled = false; scene.overrideMaterial = this.mat; U.uShadow.value = null; r.setRenderTarget(this.rt); r.clear(); r.render(scene, c);
    scene.overrideMaterial = null; r.setRenderTarget(rt); r.xr.enabled = xr; U.uShadow.value = hold; this.primed = true;
    U.uSM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.uShOn.value = this.on ? 1 : 0;
  }
}
