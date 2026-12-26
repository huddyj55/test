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
function cracks(u, v, n, s) { // distance to the edge of a tileable voronoi cell
  let f1 = 9, f2 = 9; const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = xi + i, cy = yi + j, mx = ((cx % n) + n) % n, my = ((cy % n) + n) % n, d = Math.hypot(cx + hash(mx, my, s) - x, cy + hash(mx, my, s + 9) - y); if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; } return f2 - f1;
}
const TS = 512; // texture size: 2 m of wall
const tile = (fx, fy, s, o) => { const d = new Float32Array(TS * TS); let i = 0; for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { let r = 0, a = .5, p = fx, q = fy; for (let k = 0; k < o; k++) { r += a * noise(x / TS * p, y / TS * q, p, q, s + k); p *= 2; q *= 2; a *= .5; } d[i++] = r / (1 - Math.pow(.5, o)); } return d; };
/* ---------- materials ----------
   Each one is painted the way the real thing ages: paint chips low down, water runs downwards,
   boards wear in the middle, dirt sits in the joints. No all-over blotches. */
export const T = { plaster: 0, planks: 1, concrete: 2, tile: 3, metal: 4, cloth: 5, porcelain: 6, brick: 7, paper: 8, plain: 9, rust: 10, lathe: 11, linen: 12, hide: 13, paint: 14 };
function strokes(n, len, wid, ang, seed, bristle = 1) { // overlapping dabs of paint that tile
  const d = new Float32Array(TS * TS).fill(.5), r = rng(seed), M = TS - 1; for (let i = 0; i < n; i++) { const x = r() * TS, y = r() * TS, a = ang + (r() - .5) * 1.5, L = len * (.5 + r()), W = wid * (.5 + r()), t = r(), c = Math.cos(a), s = Math.sin(a), bend = (r() - .5) * .02, ph = r() * 9; for (let u = -L; u <= L; u++) { const e = 1 - Math.pow(Math.abs(u) / L, 4), w = W * (.35 + .65 * Math.sqrt(e)), q = bend * u * u * .25; for (let v = -w; v <= w; v++) { const b = Math.sin(v * 1.9 + ph) * .5 + .5, dry = bristle && u > L * .35 && b > .62 + .3 * (1 - (u - L * .35) / (L * .65)); if (dry) continue; const px = (x + c * u - s * (v + q)) & M, py = (y + s * u + c * (v + q)) & M, k = py * TS + px, edge = Math.abs(v) > w - 1.2 ? -.12 : 0; d[k] += (t * .86 + (bristle ? b * .14 + edge : .07) - d[k]) * (bristle ? .82 : .4 * (1 - Math.abs(v) / (w + 1))); } } } return d;
}
export function makeTextureArray() {
  const dab = strokes(1500, 46, 9, 1.45, 77), wash = strokes(420, 90, 34, .3, 99, 0);
  const S = TS, M = S - 1, big = tile(3, 3, 1, 5), mid = tile(9, 9, 11, 4), fine = tile(64, 64, 21, 3), run = tile(40, 2, 31, 3), grain = tile(5, 90, 41, 3), pile = tile(90, 34, 51, 2), g = (t, x, y) => t[((y & M) * S) + (x & M)], st = (a, b, v) => smooth(clamp01((v - a) / (b - a)));
  const wood = (x, y, id) => .5 + .5 * (g(grain, y * 2 + id * 97, x * 2 + id * 53) - .5) * 1.5 + .16 * Math.sin((x + 26 * g(big, x + id * 71, (y >> 1) + id * 31)) * .55); // grain runs along v
  const P = [
    (x, y) => { const f = g(fine, x, y), m = g(mid, x, y), w = g(run, x, y), peel = st(.655, .672, g(big, x + 140, y) + .06 * (f - .5)), lip = st(.632, .655, g(big, x + 140, y) + .06 * (f - .5)) - peel; const k = .8 + .06 * (m - .5) + .05 * (f - .5) - .16 * st(.56, .8, w) * st(.2, .9, g(big, x, y >> 2)); return peel > .5 ? [.5 + .16 * f, .47 + .15 * f, .41 + .14 * f, .3 + .2 * f] : [k + lip * .1, k * .985 + lip * .1, k * .94 + lip * .1, .62 + .1 * f + lip * .2]; },
    (x, y) => { const n = 12, w = S / n, p = Math.floor(x / w), e = (x - p * w) / w, cut = (hash(p, 3, 7) * S) | 0, dy = Math.min((y - cut) & M, (cut - y) & M), gap = Math.min(e, 1 - e) * w < 1.3 || dy < 1.2, nail = Math.hypot(((y - cut + 9) & M) < 18 ? ((y - cut + 9) & M) - (((y - cut + 9) & M) < 9 ? 3 : 15) : 99, Math.min(Math.abs(e - .22), Math.abs(e - .78)) * w) < 1.7; let k = (.5 + .34 * (wood(x, y, p) - .5)) * (.84 + .3 * hash(p, 1, 2)) * (.86 + .22 * Math.sin(e * Math.PI)); if (nail) k *= .35; if (gap) k *= .22; return [k, k * .86, k * .7, gap ? .05 : .55 + .3 * wood(x, y, p) * .6]; },
    (x, y) => { const f = g(fine, x, y), m = g(mid, x, y), j = Math.min(x, S - x, y, S - y) < 2.2, k = (.56 + .12 * (m - .5) + .15 * (f - .5) - .1 * st(.55, .75, g(big, x, y))) * (j ? .5 : 1); return [k, k * .99, k * .955, j ? .1 : .45 + .4 * f]; },
    (x, y) => { const n = 6, w = S / n, i = Math.floor(x / w), j = Math.floor(y / w), e = Math.min(x - i * w, (i + 1) * w - x, y - j * w, (j + 1) * w - y), h = hash(i, j, 7), f = g(fine, x, y), chip = e < 9 * Math.max(0, h - .62) * (1 + f) * 2; if (e < 1.5 || chip) return [.2 + .08 * f, .19 + .08 * f, .17 + .07 * f, .08]; const d = (i + j) & 1, m = g(mid, x + i * 37, y + j * 91), sc = st(.62, .78, g(grain, x + j * 60, y * 3)); let k = d ? .62 + .1 * (m - .5) + .06 * (h - .5) - .1 * sc : .15 + .05 * (m - .5) + .07 * sc; return [k, k * .975, k * .885, .72 + .05 * h]; },
    (x, y) => { const s1 = g(grain, x, y), f = g(fine, x, y), sc = st(.72, .8, g(grain, x * 3 + 90, y + 40)), k = .6 + .12 * (s1 - .5) + .05 * (f - .5) + .14 * sc; return [k, k * .995, k * .98, .55 + .1 * s1 - .1 * sc]; },
    (x, y) => { const q = x / S * Math.PI * 14, f = .5 + .5 * Math.sin(q + 1.6 * g(big, x, y >> 1) * 3), wv = ((x ^ y) & 1) * .05, k = .46 + .3 * f + .1 * (g(fine, x, y) - .5) + wv; return [k, k, k, .2 + .7 * f]; },
    (x, y) => { const c = cracks(x / S, y / S, 9, 61) < .012 ? .8 : 1, k = (.88 + .08 * (g(mid, x, y) - .5) - .1 * st(.58, .8, g(big, x, y))) * c; return [k, k * .975, k * .91, .5 * c]; },
    (x, y) => { const rh = S / 24, j = Math.floor(y / rh), bw = S / 8, xx = (x + (j & 1) * bw / 2) % S, i = Math.floor(xx / bw), e = Math.min(xx - i * bw, (i + 1) * bw - xx), q = Math.min(y - j * rh, (j + 1) * rh - y), f = g(fine, x, y), h = hash(i, j, 71), r = 1.5 + f * 1.3; if (e < r || q < r) { const k = .43 + .13 * f; return [k, k * .97, k * .9, .1 + .1 * f]; } const k = (.43 + .16 * h) * (.88 + .28 * f), b = hash(i, j, 72) > .9 ? .62 : 1; return [k * b, k * .7 * b, k * .59 * b, .62 + .24 * f + .1 * h]; },
    (x, y) => { const w = S / 8, a = (x % w) / w - .5, c = Math.floor(x / w), b = ((y + (c & 1) * w * .75) % (w * 1.5)) / (w * 1.5) - .5, r = Math.hypot(a * 1.1, b * 1.6), t = Math.atan2(b * 1.6, a), m = (r < .3 + .07 * Math.cos(t * 4) && r > .2) || r < .08 + .03 * Math.cos(t * 6), ln = Math.abs(a) > .47, sun = g(big, x, y), k = (.44 + (m ? .09 : 0) - (ln ? .07 : 0)) * (1 - .24 * st(.5, .8, sun)) * (.94 + .12 * g(run, x, y)); return [k, k, k, .5 + (m ? .06 : 0)]; },
    (x, y) => { const k = .9 + .05 * (g(fine, x, y) - .5) + .04 * (g(mid, x, y) - .5); return [k, k, k, .5]; },
    (x, y) => { const m = g(mid, x, y), f = g(fine, x, y), w = g(run, x, y), r = st(.54, .8, w * .6 + m * .3 + f * .2), k = .3 + .06 * (m - .5) + .1 * (f - .5); return [k + .07 * r, k * (1 - .16 * r), k * (.97 - .36 * r), .4 + .3 * f]; },
    (x, y) => { const k = .55 + .4 * (wood(x * 2, y, 3) - .5); return [k, k * .85, k * .68, .5 + .2 * k]; },
    (x, y) => { const a = (x >> 1) & 1, b = (y >> 1) & 1, k = .66 + .07 * (a ^ b) + .1 * (g(fine, x, y) - .5) - .12 * st(.6, .8, g(big, x, y)); return [k, k * .95, k * .84, (a ^ b) * .5 + .3]; },
    (x, y) => { const p = g(dab, x, y), f = g(fine, x, y), m = g(big, x, y), cool = (p - .5) * .16, k = .56 + .4 * (p - .45) + .1 * (f - .5) - .14 * st(.55, .75, m); return [k * (1 - cool * .5), k * (.985), k * (.97 + cool), p]; }, // matted fur, laid on in brush strokes
    (x, y) => { const f = g(fine, x, y), m = g(big, x + 60, y + 200), chip = st(.7, .712, m + .09 * (f - .5) + .1 * (1 - y / S) * 0), k = .74 + .05 * (g(mid, x, y) - .5) + .03 * (f - .5) - .07 * st(.6, .85, g(run, x, y)); return chip > .5 ? [.42 + .15 * f, .39 + .14 * f, .34 + .12 * f, .2] : [k, k, k, .6]; }];
  const L = P.length, d = new Uint8Array(S * S * 4 * L); let o = 0; for (let l = 0; l < L; l++) { const f = P[l]; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = f(x, y), w = l === 13 ? 1 :   .87 + .26 * wash[y * S + x], q = l === 13 ? c[3] : c[3] * .92 + .08 * wash[y * S + x]; d[o++] = clamp01(c[0] * w) * 255; d[o++] = clamp01(c[1] * w) * 255; d[o++] = clamp01(c[2] * w) * 255; d[o++] = clamp01(q) * 255; } }
  const t = new THREE.DataArrayTexture(d, S, S, L);
  t.format = THREE.RGBAFormat; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/* ---------- shared shader ----------
   Room light is baked into the vertices, so the only light worked out per pixel
   is the player's lantern (plus its shadow). That is what keeps it light in VR. */
export const U = {
  uTex: { value: null }, uAtlas: { value: null },
  uLP: { value: new THREE.Vector3() }, uLD: { value: new THREE.Vector3(0, 0, -1) }, uLC: { value: new THREE.Color(1, .86, .66) }, uLI: { value: 1 },
  uCone: { value: new THREE.Vector2(.8, .95) }, uFl: { value: new Array(14).fill(1) }, uFog: { value: .072 }, uFogC: { value: new THREE.Color(.004, .005, .005) }, uDecal: { value: null }, uRimD: { value: new THREE.Vector3(.86, .5, 0) },
  uShadow: { value: null }, uSM: { value: new THREE.Matrix4() }, uShOn: { value: 0 }, uBump: { value: 1 }, uTime: { value: 0 }, uFlash: { value: 0 }, uExpo: { value: 1.7 }
};
const VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec3 tint; attribute vec2 mat;
#ifdef BAKED
attribute vec4 bake; attribute float spot;
#endif
#ifdef INST
attribute vec4 iAmb;
#endif
#ifdef DYN
uniform vec3 uAmb,uKeyC,uKeyD;
#endif
#ifdef TRI
varying vec3 vR; varying vec3 vRn;
#endif
uniform float uFl[14];
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec3 vT; varying vec3 vB; varying vec3 vE; varying float vG; flat varying float vL;
void main(){
  vec3 objectNormal = normal; vec3 transformed = position;
  #ifdef TRI
  vR = position*1.7; vRn = normal;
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
  g = uFl[int(bake.a+.5)]; vB = bake.rgb*g + vec3(.8,.93,1.)*spot*uFl[9];
  #endif
  #ifdef INST
  vB = iAmb.rgb*uFl[int(iAmb.a+.5)]*(.65+.35*normalize(vN).y);
  #endif
  #ifdef DYN
  { vec3 n = normalize(vN); float k = dot(n,uKeyD)*.6+.4; vB = uAmb*(.8+.2*n.y) + uKeyC*max(k,0.)*max(k,0.); }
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
uniform vec3 uRim,uRimD;
#endif
#ifdef DECAL
uniform sampler2D uDecal;
#endif
void main(){
  #ifdef DECAL
  vec4 t = texture2D(uDecal,vUv); float da = t.a; if(da<.02) discard; t.a=.5;
  #elif defined(ATLAS)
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
  #if !defined(ATLAS) && !defined(DECAL)
  if(uBump>.5 && vd<8.){
    vec3 px=dFdx(vW),py=dFdy(vW); vec3 r1=cross(py,N),r2=cross(N,px); float det=dot(px,r1);
    vec3 g=sign(det)*(dFdx(t.a)*r1+dFdy(t.a)*r2)*.016*(1.-vd/8.);
    
    #ifdef TRI
    g*=.35;
    #endif
    N=normalize(abs(det)*N-g+1e-9*N);
  }
  #endif
  vec3 L = uLP-vW; float d=length(L); L/=d;
  float c = dot(-L,uLD), cone = smoothstep(uCone.x,uCone.y,c); cone *= .5+.42*smoothstep(.9,.99,c)+.12*smoothstep(.972,.976,c)*(1.-smoothstep(.986,.992,c));
  float sh = 1.;
  if(uShOn>.5 && cone>.001){ vec4 s=uSM*vec4(vW+normalize(vN)*.03,1.); vec3 q=s.xyz/s.w*.5+.5; sh=texture(uShadow,vec3(q.xy,q.z-.0009)); }
  float att = uLI/(1.+.16*d*d);
  float nl = max(dot(N,L),0.);
  float spill = uLI*.05*max(0.,1.-d*.45)*(.5+.5*nl);
  float sp = pow(max(dot(N,normalize(L+V)),0.),36.)*vG*(.35+t.a);
  #ifdef TRI
  float ds = t.a-.5; nl = clamp(nl+ds*.55*smoothstep(0.,.25,nl)*(1.-nl*.5),0.,1.); vec3 VB = vB*(1.+ds*1.1); // light breaks up along the brush strokes
  #else
  vec3 VB = vB*(.88+.24*t.a);
  #endif
  vec3 A = t.rgb*vT;
  vec3 col = A*(VB + uLC*(att*cone*nl*sh+spill) + uFlash*nl*.8/(1.+.05*d*d)) + uLC*sp*att*cone*sh;
  #ifdef ATLAS
  col += vE*t.rgb;
  #else
  col += vE;
  #endif
  #ifdef DYN
  float rm = 1.-max(dot(N,V),0.); col += uRim*rm*rm*smoothstep(-.1,.95,dot(N,uRimD))*(.08+A);
  #endif
  col = mix(uFogC, col, exp(-uFog*uFog*vd*vd));
  col = 1.-exp(-col*uExpo);
  gl_FragColor = vec4(col,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)*.007; // hides banding in the dark
  #ifdef DECAL
  gl_FragColor.a = da;
  #endif
}`;
export function mkMat(defs = {}, extra = {}, opts = {}) {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: defs, uniforms: { ...U, ...extra }, ...opts });
}
export const dynMat = (opts) => { const amb = { value: new THREE.Color(.02, .02, .02) }, rim = { value: new THREE.Color(0, 0, 0) }, kc = { value: new THREE.Color(0, 0, 0) }, kd = { value: new THREE.Vector3(0, 1, 0) }, { tri, ...o } = opts || {}; const m = mkMat(tri ? { DYN: 1, TRI: 1 } : { DYN: 1 }, { uAmb: amb, uRim: rim, uKeyC: kc, uKeyD: kd }, o); m.amb = amb.value; m.key = kc.value; m.keyD = kd.value; m.rim = rim.value; return m; };

/* ---------- geometry builder ---------- */
function chamfer(w, h, d, c) { // a box with its 12 edges and 8 corners shaved off (44 triangles)
  const x = w / 2, y = h / 2, z = d / 2, p = [], q = (...v) => { const [a, b, e, f] = v, n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(e, a)), o = new THREE.Vector3().add(a).add(b).add(e); if (n.dot(o) < 0) f ? p.push(a, e, b, a, f, e) : p.push(a, e, b); else f ? p.push(a, b, e, a, e, f) : p.push(a, b, e); }, V = (a, b, e) => new THREE.Vector3(a, b, e);
  for (const s of [-1, 1]) { q(V(s * x, -y + c, -z + c), V(s * x, y - c, -z + c), V(s * x, y - c, z - c), V(s * x, -y + c, z - c)); q(V(-x + c, s * y, -z + c), V(x - c, s * y, -z + c), V(x - c, s * y, z - c), V(-x + c, s * y, z - c)); q(V(-x + c, -y + c, s * z), V(x - c, -y + c, s * z), V(x - c, y - c, s * z), V(-x + c, y - c, s * z)); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { q(V(a * x, b * (y - c), -z + c), V(a * x, b * (y - c), z - c), V(a * (x - c), b * y, z - c), V(a * (x - c), b * y, -z + c)); q(V(a * x, -y + c, b * (z - c)), V(a * x, y - c, b * (z - c)), V(a * (x - c), y - c, b * z), V(a * (x - c), -y + c, b * z)); q(V(-x + c, a * y, b * (z - c)), V(x - c, a * y, b * (z - c)), V(x - c, a * (y - c), b * z), V(-x + c, a * (y - c), b * z)); for (const e of [-1, 1]) q(V(a * x, b * (y - c), e * (z - c)), V(a * (x - c), b * y, e * (z - c)), V(a * (x - c), b * (y - c), e * z)); }
  const g = new THREE.BufferGeometry().setFromPoints(p); g.computeVertexNormals(); return g;
}
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m3 = new THREE.Matrix3();
export class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.t = []; this.m = []; this.g = []; this.b = []; this.b2 = []; this.w1 = []; this.i = []; this.bone = 0; this.bone2 = 0; this.w = 1; this.grp = 0; this.ox = this.oy = this.oz = 0; this.tx = this.tz = 0; }
  get count() { return this.p.length / 3; }
  vert(x, y, z, nx, ny, nz, u, v, tint, layer, gloss) {
    this.p.push(x + this.tx, y, z + this.tz); this.n.push(nx, ny, nz); this.u.push(u, v); this.t.push(tint[0], tint[1], tint[2]); this.m.push(layer, gloss); this.g.push(this.grp); this.b.push(this.bone); this.b2.push(this.bone2); this.w1.push(this.w);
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
  box(x, y, z, w, h, d, layer, tint, gloss = 0, r = [0, 0, 0], o) { const mn = Math.min(w, h, d), mx = Math.max(w, h, d); this.geo(mn > .1 && mx > .28 && gloss >= 0 ? chamfer(w, h, d, Math.min(.022, mn * .09)) : new THREE.BoxGeometry(w, h, d), Builder.M(x, y, z, ...r), layer, tint, gloss, o); }
  cyl(x, y, z, r0, r1, h, seg, layer, tint, gloss = 0, r = [0, 0, 0], o) { this.geo(new THREE.CylinderGeometry(r1, r0, h, seg, 1), Builder.M(x, y, z, ...r), layer, tint, gloss, o); }
  ball(x, y, z, r, layer, tint, gloss = 0, s = [1, 1, 1], seg = 10, o) { this.geo(new THREE.SphereGeometry(r, seg, Math.max(5, seg * .7 | 0)), Builder.M(x, y, z, 0, 0, 0, ...s), layer, tint, gloss, o); }
  torus(x, y, z, R, r, layer, tint, gloss = 0, rot = [0, 0, 0], seg = 16) { this.geo(new THREE.TorusGeometry(R, r, 5, seg), Builder.M(x, y, z, ...rot), layer, tint, gloss); }
  build({ skin = false, bake = null } = {}) {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('uv', F(this.u, 2)); g.setAttribute('tint', F(this.t, 3)); g.setAttribute('mat', F(this.m, 2));
    if (bake) { g.setAttribute('bake', new THREE.BufferAttribute(bake, 4)); g.setAttribute('spot', new THREE.BufferAttribute(bake.spot, 1)); }
    if (skin) { const c = this.count, si = new Uint16Array(c * 4), sw = new Float32Array(c * 4); for (let i = 0; i < c; i++) { si[i * 4] = this.b[i]; si[i * 4 + 1] = this.b2[i]; sw[i * 4] = this.w1[i]; sw[i * 4 + 1] = 1 - this.w1[i]; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
    g.setIndex(this.count > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g;
  }
}

/* ---------- lantern shadow ---------- */
export class LanternShadow {
  constructor(size = 768) {
    this.cam = new THREE.PerspectiveCamera(70, 1, .12, 11); this.cam.layers.set(6);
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
    r.xr.enabled = false; scene.overrideMaterial = this.mat; U.uShadow.value = null; for (const m of this.partial || []) m.geometry.setDrawRange(m.userData.shell, Infinity); r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); for (const m of this.partial || []) m.geometry.setDrawRange(0, Infinity);
    scene.overrideMaterial = null; r.setRenderTarget(rt); r.xr.enabled = xr; U.uShadow.value = hold; this.primed = true;
    U.uSM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.uShOn.value = this.on ? 1 : 0;
  }
}
