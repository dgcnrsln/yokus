// Şehir: 48 m'lik 7 cadde parçası. Her parça yol + kaldırım + binalar + sokak eşyasıyla birlikte
// malzemeye göre birleştirilmiş geometridir; yokuş boyunca kayar ve arkada kalınca öne taşınır.
import * as THREE from 'three';
import { U } from './core.js';
import { SHOPS, signTextures, uvOf, N_OFFICE, N_VINYL, N_TRAFFIC } from './signs.js';

const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const C = (hex) => new THREE.Color(hex);

export const CHUNK = 48, NCH = 7;

/* ---------------- Dokular ---------------- */
function canvas(w, h, draw, srgb = true, aniso = 8, k = 1, free = false) {
  const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.scale(k, k); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); if (free) t.onUpdate = () => { c.width = c.height = 1; }; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; return t;
}

// Üst kat camlarının arkası: 16 daire penceresi (dükkân içleri ayrı: shop_in / shop_cut dokuları)
function interiorAtlas(lite) {
  return canvas(2048, 512, (x) => {
    const cell = (X, Y, S, f) => { x.save(); x.beginPath(); x.rect(X, Y, S, S); x.clip(); x.translate(X, Y); f(S); x.restore(); };
    for (let k = 0; k < 16; k++) cell((k % 8) * 256, Math.floor(k / 8) * 256, 256, (S) => {
      const lit = k % 5 === 1; x.filter = 'blur(1.5px)'; x.fillStyle = lit ? '#8a6238' : '#15181b'; x.fillRect(0, 0, S, S);
      if (lit) { const q = x.createRadialGradient(128, 70, 4, 128, 90, 150); q.addColorStop(0, '#ffdca0'); q.addColorStop(1, 'rgba(120,70,30,0)'); x.fillStyle = q; x.fillRect(0, 0, S, S); }
      const m = k % 4;
      if (m < 2) { const col = pick([[178, 172, 160], [150, 140, 122], [186, 182, 176], [120, 108, 98]]), W = m ? 120 : 62; for (const sd of [0, 1]) for (let i = 0; i < W; i += 4) { const l = 0.32 + 0.22 * Math.sin(i * 0.45) + Math.random() * 0.05; x.fillStyle = `rgb(${col.map((c) => c * l | 0)})`; x.fillRect(sd ? S - i - 4 : i, 0, 4, S); } }
      else if (m === 2) { const H = rand(70, 200); for (let y = 0; y < H; y += 9) { x.fillStyle = y % 18 ? '#6d6a64' : '#55524d'; x.fillRect(0, y, S, 9); } }
      else { x.fillStyle = '#0d0f11'; x.fillRect(0, 150, S, 106); x.fillStyle = '#2a2d2c'; x.fillRect(30, 120, 60, 90); x.fillStyle = '#1f2a1c'; x.beginPath(); x.arc(200, 180, 34, 0, 7); x.fill(); }
      const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(0.3, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S);
    });
  }, true, 4, lite ? 0.5 : 1, lite);
}

// Yol katmanı: R = çizgi boyası (aşınmış), G = lastik izi / yağ / yama koyuluğu, B = ziftli çatlak
function roadOverlay(hi, seed) {
  const W = hi ? 1024 : 512, H = W * 4, px = W / 12;
  return canvas(W, H, (x) => {
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d'); };
    const R = mk(), Gc = mk(), B = mk();
    R.fillStyle = '#fff'; const ln = (X, w, y, h) => { for (let i = 0; i < h; i += 3) R.fillRect(X * px - w * px / 2 + rand(-0.6, 0.6), y + i, w * px, 3.5); };
    ln(0.32, 0.13, 0, H); ln(11.68, 0.13, 0, H);
    for (let k = 1; k < 5; k++) for (let d = 0; d < 8; d++) ln(k * 2.4, 0.12, d * 6 * px + 1.2 * px, 3 * px);
    R.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 26000; i++) { R.fillStyle = `rgba(0,0,0,${rand(0.2, 0.9)})`; const s = rand(0.5, 3.2); R.fillRect(Math.random() * W, Math.random() * H, s, s * rand(0.6, 2.5)); }
    for (let i = 0; i < 90; i++) { R.fillStyle = `rgba(0,0,0,${rand(0.2, 0.6)})`; R.beginPath(); R.ellipse(Math.random() * W, Math.random() * H, rand(4, 26), rand(20, 120), 0, 0, 7); R.fill(); }
    for (let l = 0; l < 5; l++) for (const o of [-0.72, 0.72]) { const X = (1.2 + l * 2.4 + o) * px; for (let k = 0; k < 5; k++) { const w = rand(0.16, 0.42) * px, g = Gc.createLinearGradient(X - w, 0, X + w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.085)'); g.addColorStop(1, 'rgba(255,255,255,0)'); Gc.fillStyle = g; Gc.fillRect(X - w, 0, w * 2, H); } }
    for (let i = 0; i < 9; i++) { const X = (1.2 + randi(0, 4) * 2.4 + pick([-0.72, 0.72])) * px, y0 = rand(0, H * 0.8), L = rand(3, 9) * px, b = rand(-0.4, 0.4) * px; Gc.strokeStyle = `rgba(255,255,255,${rand(0.18, 0.42)})`; Gc.lineWidth = 0.17 * px; for (const dx of [0, 0.0]) { Gc.beginPath(); Gc.moveTo(X + dx, y0); Gc.quadraticCurveTo(X + dx, y0 + L * 0.5, X + dx + b, y0 + L); Gc.stroke(); } }
    for (let i = 0; i < 46; i++) { const X = (1.2 + randi(0, 4) * 2.4 + rand(-0.35, 0.35)) * px, Y = rand(0, H), r = rand(0.05, 0.42) * px, g = Gc.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(0.7, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); Gc.fillStyle = g; Gc.fillRect(X - r, Y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 4; i++) { const w = rand(0.8, 2.3) * px, h = rand(1.2, 5) * px, X = rand(0.5, 9.5) * px, Y = rand(0.05, 0.85) * H; Gc.fillStyle = `rgba(255,255,255,${rand(0.28, 0.5)})`; Gc.fillRect(X, Y, w, h); B.strokeStyle = 'rgba(255,255,255,.75)'; B.lineWidth = 0.045 * px; B.strokeRect(X, Y, w, h); }
    Gc.fillStyle = 'rgba(255,255,255,.22)'; Gc.fillRect(0, 0, 0.2 * px, H); Gc.fillRect(W - 0.2 * px, 0, 0.2 * px, H);
    B.lineJoin = 'round';
    for (let i = 0; i < 16; i++) { let X = rand(0.4, 11.6) * px, Y = rand(0.02, 0.9) * H, a = pick([0, Math.PI / 2, Math.PI / 2]) + rand(-0.4, 0.4); B.strokeStyle = `rgba(255,255,255,${rand(0.5, 1)})`; B.lineWidth = rand(0.008, 0.05) * px; B.beginPath(); B.moveTo(X, Y); for (let k = 0; k < randi(10, 34); k++) { a += rand(-0.5, 0.5); X += Math.cos(a) * 0.16 * px; Y += Math.sin(a) * 0.16 * px; if (Y > H - 4 || Y < 4) break; B.lineTo(X, Y); } B.stroke(); }
    const r = R.getImageData(0, 0, W, H), g = Gc.getImageData(0, 0, W, H).data, b = B.getImageData(0, 0, W, H).data; const d = r.data;
    for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 3]; d[i + 1] = g[i + 3]; d[i + 2] = b[i + 3]; d[i + 3] = 255; } x.putImageData(r, 0, 0);
  }, false, 12);
}

/* ---------------- Birleştirilmiş geometri üreticisi ---------------- */
class Builder {
  constructor() { this.b = {}; this.M = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.nm = new THREE.Matrix3(); }
  at(m) { this.M.copy(m); this.nm.getNormalMatrix(m); return this; }
  bin(k) { return this.b[k] ??= { p: [], n: [], u: [], c: [], i: [] }; }
  // köşeler dıştan bakınca saat yönünün tersine; uv dünya ölçeğinde
  quad(k, a, b, c, d, uv, col, n = null) {
    const t = this.bin(k), s = t.p.length / 3, v = this.v;
    if (!n) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2]; n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx]; }
    v.set(n[0], n[1], n[2]).applyMatrix3(this.nm).normalize(); const N = [v.x, v.y, v.z];
    for (const p of [a, b, c, d]) { v.set(p[0], p[1], p[2]).applyMatrix4(this.M); t.p.push(v.x, v.y, v.z); t.n.push(...N); t.c.push(col.r, col.g, col.b); }
    t.u.push(...uv); t.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  wall(k, u0, u1, v0, v1, w, col, o = 0) { if (u1 - u0 < 1e-3 || v1 - v0 < 1e-3) return; this.quad(k, [u0, v0, w], [u1, v0, w], [u1, v1, w], [u0, v1, w], [u0 + o, v0, u1 + o, v0, u1 + o, v1, u0 + o, v1], col); }
  // f: çizilecek yüzler (F ön, B arka, L, R, T üst, D alt)
  box(k, x0, x1, y0, y1, z0, z1, col, f = 'FLRTD') {
    if (f.includes('F')) this.quad(k, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, x1, y0, x1, y1, x0, y1], col);
    if (f.includes('B')) this.quad(k, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, x0, y0, x0, y1, x1, y1], col);
    if (f.includes('L')) this.quad(k, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [z0, y0, z1, y0, z1, y1, z0, y1], col);
    if (f.includes('R')) this.quad(k, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [z1, y0, z0, y0, z0, y1, z1, y1], col);
    if (f.includes('T')) this.quad(k, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [x0, z1, x1, z1, x1, z0, x0, z0], col);
    if (f.includes('D')) this.quad(k, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, z0, x1, z0, x1, z1, x0, z1], col);
  }
  tube(k, a, b, r, col, seg = 6) { // düz boru
    const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), z = D.clone().normalize(), x = new THREE.Vector3(Math.abs(z.y) > 0.9 ? 1 : 0, Math.abs(z.y) > 0.9 ? 0 : 1, 0).cross(z).normalize(), y = z.clone().cross(x);
    const pt = (i, e) => { const t = i / seg * Math.PI * 2; return A.clone().addScaledVector(D, e).addScaledVector(x, Math.cos(t) * r).addScaledVector(y, Math.sin(t) * r).toArray(); };
    for (let i = 0; i < seg; i++) this.quad(k, pt(i, 0), pt(i + 1, 0), pt(i + 1, 1), pt(i, 1), [i / seg, 0, (i + 1) / seg, 0, (i + 1) / seg, 1, i / seg, 1], col);
  }
  geo(mesh, k, m, col) {
    const g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, t = this.bin(k), s = t.p.length / 3, v = this.v;
    const M = new THREE.Matrix4().multiplyMatrices(this.M, m).multiply(mesh.matrixWorld), n = new THREE.Matrix3().getNormalMatrix(M);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); t.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(n).normalize(); t.n.push(v.x, v.y, v.z); t.u.push(UV ? UV.getX(i) : 0, UV ? UV.getY(i) : 0); t.c.push(col.r, col.g, col.b); }
    const I = g.index; for (let i = 0; i < I.count; i++) t.i.push(s + I.getX(i));
  }
  build(mats, group, cast = true, free = false) {
    for (const k in this.b) {
      const t = this.b[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3));
      const n = new Int16Array(t.n.length); for (let i = 0; i < n.length; i++) n[i] = t.n[i] * 32767; g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true));
      const c = new Uint8Array(t.c.length); for (let i = 0; i < c.length; i++) c[i] = clamp(Math.sqrt(t.c[i]), 0, 1) * 255; g.setAttribute('color', new THREE.BufferAttribute(c, 3, true));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(t.u, 2)); g.setIndex(t.i); g.computeBoundingSphere();
      if (free) for (const a of [...Object.values(g.attributes), g.index]) a.onUpload(function () { this.array = null; }); // GPU'ya geçtikten sonra bellekteki kopya bırakılır
      const m = new THREE.Mesh(g, mats[k]); m.castShadow = cast && !mats[k].userData.noCast; m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m);
    } this.b = {};
  }
}
// köşe renkleri karekök kodlanır (8 bitte bantlanma olmasın), gölgelendiricide geri açılır
THREE.ShaderChunk.color_vertex = THREE.ShaderChunk.color_vertex.replace('vColor *= color;', 'vColor *= color * color;');

/* ---------------- Malzemeler ---------------- */
const NOISE = `float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
 float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }`;
export function wetify(m, k = 0.6, extra = null) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uWet = U.wet; s.uniforms.uTime = U.time; if (extra) extra(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet, uTime;\n' + (extra ? NOISE : ''));
    if (!extra) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, roughnessFactor * ${(1 - k * 0.75).toFixed(2)}, uWet); diffuseColor.rgb *= 1.0 - uWet * ${(k * 0.45).toFixed(2)};`);
  };
  m.customProgramCacheKey = () => 'wet' + k + (extra ? extra.key : ''); return m;
}
/* ---------------- Dükkân camı ----------------
   Camın arkasında gerçek bir oda varmış gibi: bakış ışını oda kutusuyla kesiştirilir (arka/yan duvar, zemin, tavan),
   araya vitrin (0,5 m) ve tezgâh (2 m) katmanları girer; koşarken katmanlar birbirine göre kayar.
   uv = dükkân içinde metre; renk: r = dükkân türü, g = genişlik / 8, b = kapı sağda mı */
const FLOORS = [0x9a7a56, 0x6a4a32, 0xd9dcda, 0xb9b4a8, 0x8a8780, 0x7a5638, 0xa8a08e, 0xc4c2ba, 0xb4aea2, 0x8a5a38, 0x8f6a44, 0x8a6a4a, 0x6e4a30, 0xd2c6c0, 0xd4d8da, 0xb4b8bc, 0xdccdd0, 0x9a9484];
export function shopGlass(tin, tcut) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.045, metalness: 0, envMapIntensity: 1.15 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tIn: { value: tin }, tCut: { value: tcut }, uWet: U.wet, uFloor: { value: FLOORS.map((c) => new THREE.Color(c)) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSh; varying vec3 vWp; varying float vSd;').replace('#include <project_vertex>', '#include <project_vertex>\n vSh = uv; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vSd = -sign(normal.x);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vSh; varying vec3 vWp; varying float vSd; uniform sampler2D tIn, tCut; uniform vec3 uFloor[${FLOORS.length}]; uniform float uWet;
      vec4 cellAt(sampler2D t, float i, float rows, vec2 u, vec2 gx, vec2 gy) { vec2 k = vec2(0.25, 1.0 / rows); u = clamp(u, 0.006, 0.994); return textureGrad(t, vec2(mod(i, 4.0) + u.x, rows - 1.0 - floor(i / 4.0 + 0.001) + u.y) * k, gx * k, gy * k); }
      vec3 shopRoom(vec3 info) {
        float id = floor(info.r * 32.0), W = info.g * 8.0, H = 2.95, D = 3.8;
        vec3 V = vWp - cameraPosition, d = vec3(V.z * vSd, V.y, V.x * vSd); d.xy /= max(d.z, 0.03);
        vec2 p = vSh; float tx = d.x > 0.0 ? (W - p.x) / max(d.x, 1e-3) : p.x / max(-d.x, 1e-3), ty = d.y > 0.0 ? (H - p.y) / max(d.y, 1e-3) : p.y / max(-d.y, 1e-3);
        vec2 qb = p + d.xy * D, uB = vec2(qb.x / W, qb.y / H), uS = vec2(0.06 + 0.88 * tx / D, (p.y + d.y * tx) / H); vec2 gf = vec2(p.x + d.x * ty, ty);
        vec2 bx_ = dFdx(uB), by_ = dFdy(uB), sx = dFdx(uS), sy = dFdy(uS), fw = fwidth(gf); vec3 c; float dep;
        if (ty < min(tx, D)) { dep = ty;
          if (d.y < 0.0) { vec2 g = abs(fract(gf / 0.6) - 0.5); float ln = smoothstep(0.485, 0.497, max(g.x, g.y)) * (1.0 - smoothstep(0.05, 0.25, max(fw.x, fw.y))); c = uFloor[int(id)] * (0.62 - 0.3 * ln); c += vec3(0.16, 0.15, 0.13) * exp(-ty * 1.1); }
          else { vec2 g = abs(fract(vec2(gf.x / (W / 2.0), gf.y / 1.27)) - 0.5); c = mix(vec3(0.42, 0.4, 0.37), vec3(2.3, 2.1, 1.8), (1.0 - smoothstep(0.16, 0.18, g.x)) * (1.0 - smoothstep(0.1, 0.13, g.y))); } }
        else if (tx < D) { dep = tx; c = cellAt(tIn, id, 5.0, uS, sx, sy).rgb * 0.62; }
        else { dep = D; c = cellAt(tIn, id, 5.0, uB, bx_, by_).rgb * 0.95; }
        c *= mix(1.0, 0.72, clamp(dep / D, 0.0, 1.0));
        vec2 qm = p + d.xy * 2.0, uM = vec2(qm.x / W, qm.y / (W * 0.5)), mx = dFdx(uM), my = dFdy(uM);
        if (min(tx, ty) > 2.0 && uM.y < 1.0) { vec4 m = cellAt(tCut, id + 18.0, 11.0, uM, mx, my); c = c * (1.0 - m.a) + m.rgb * 0.72; }
        float g0 = info.b > 0.5 ? 0.0 : 1.16, gw = W - 1.16; vec2 qf = p + d.xy * 0.42, uF = vec2((qf.x - g0) / gw, (qf.y - 0.27) / (gw * 0.5)), fx = dFdx(uF), fy = dFdy(uF);
        if (uF.x > 0.0 && uF.x < 1.0 && uF.y < 1.0) { vec4 f = cellAt(tCut, id, 11.0, uF, fx, fy); if (uF.y < 0.0) f = vec4(f.rgb * 0.5, f.a); c = c * (1.0 - f.a) + f.rgb * 1.08; }
        return mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.86) * vec3(1.05, 1.0, 0.93);
      }`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vec3(0.012);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += shopRoom(sqrt(vColor)) * mix(0.5, 0.62, uWet);');
  };
  m.customProgramCacheKey = () => 'shopglass'; m.userData.noCast = true; return m;
}
// kesilmiş ürün görselleri (kaldırım tezgâhı, çiçek kovası): doku çarpılmış alfa taşır, burada geri bölünür
const goodsMat = (t) => { const m = wetify(new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.55, alphaTest: 0.5, side: THREE.DoubleSide }), 0.4), f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb /= max(diffuseColor.a, 0.05);'); }; m.customProgramCacheKey = () => 'goods'; return m; };
export async function loadCityTextures(base, aniso, onFile) {
  const L = new THREE.TextureLoader(), T = {};
  const one = async (n, srgb, rep = true) => { const t = await L.loadAsync(`${base}${n}.webp`); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; T[n] = t; onFile?.(); };
  const shop = (n) => one(n, true, false).then(() => { T[n].premultiplyAlpha = n === 'shop_cut'; });
  await Promise.all([shop('shop_in'), shop('shop_cut'), ...['asphalt', 'pave', 'plaster', 'brick', 'brickd', 'stone', 'concrete', 'shutter'].flatMap((n) => [one(n + '_c', true), one(n + '_n', false), one(n + '_r', false)])]);
  return T;
}

export function createCity({ scene, tex: T, props, facade, S, lite, aniso, wires = true }) {
  const { SLOPE, ROAD_HALF, CURB, SIDE_W, FRONT } = S, TH = Math.atan(SLOPE), h = (z) => -z * SLOPE, SPAN = CHUNK * NCH;
  const pbr = (n, tile, o = {}, wet = 0.6) => {
    const map = (k) => { const t = T[`${n}_${k}`].clone(); t.repeat.set(1 / tile, 1 / tile); return t; }; const r = map('r');
    const m = new THREE.MeshStandardMaterial({ map: map('c'), normalMap: map('n'), roughnessMap: r, aoMap: r, roughness: 1, metalness: 0, vertexColors: true, ...o }); return wetify(m, wet);
  };
  const flat = (o, wet = 0.4) => wetify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, ...o }), wet);
  const inter = interiorAtlas(lite), signs = signTextures(aniso, lite);
  const fm = (n) => facade.getObjectByName(n), mods = {};
  facade.updateMatrixWorld(true);
  for (const n of ['win_s1', 'win_s2', 'win_l2', 'win_d2', 'win_s3', 'door_l', 'crown', 'cornice', 'dado', 'base', 'pier']) { const L = []; fm(n)?.traverse((o) => { if (o.isMesh) L.push([o, /glass/.test(o.material.name) ? 'mglass' : /objects/.test(o.material.name) ? 'mobj' : /trim_01/.test(o.material.name) ? 'mtrim1' : 'mtrim2']); }); mods[n] = L; }
  const srcMat = {}; for (const n in mods) for (const [o, k] of mods[n]) srcMat[k] ??= o.material;
  const reuse = (k, o = {}) => { const m = srcMat[k].clone(); m.vertexColors = true; Object.assign(m, o); return wetify(m, 0.5); };
  props.updateMatrixWorld(true);
  const pm = {}; for (const c of props.children) { const L = []; c.traverse((o) => { if (o.isMesh) L.push(o); }); pm[c.name] = L; }
  const acTex = pm.ac0_lo[0].material;

  const MAT = {
    plaster: pbr('plaster', 3.2), brick: pbr('brick', 2.6), brickd: pbr('brickd', 1.9), stone: pbr('stone', 2.4), concrete: pbr('concrete', 3.4, {}, 0.7), shutter: pbr('shutter', 1.6, { roughness: 0.7, metalness: 0.25 }),
    pave: pbr('pave', 2.0, {}, 0.95), kerb: pbr('concrete', 2.2, {}, 0.95),
    glass: flat({ map: inter, emissiveMap: inter, emissive: C(0xffffff), emissiveIntensity: 0.4, roughness: 0.045, metalness: 0.0, envMapIntensity: 1.5 }, 0),
    metal: flat({ roughness: 0.42, metalness: 0.35 }), cloth: flat({ roughness: 0.93, side: THREE.DoubleSide }), sign: flat({ map: signs.solid, emissiveMap: signs.solid, emissive: C(0xffffff), emissiveIntensity: 0.07, roughness: 0.5 }),
    signlit: flat({ map: signs.solid, emissiveMap: signs.solid, emissive: C(0xffffff), emissiveIntensity: 0.42, roughness: 0.3 }), signcut: flat({ map: signs.cut, emissiveMap: signs.cut, emissive: C(0xffffff), emissiveIntensity: 0.22, roughness: 0.35, alphaTest: 0.42, side: THREE.DoubleSide }),
    shop: shopGlass(T.shop_in, T.shop_cut), goods: goodsMat(T.shop_cut),
    railglass: flat({ color: 0x9fb4b8, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.1, depthWrite: false }, 0),
    mobj: reuse('mobj'), mglass: flat({ map: inter, emissiveMap: inter, emissive: C(0xffffff), emissiveIntensity: 0.3, roughness: 0.05, envMapIntensity: 1.5 }, 0), mtrim1: reuse('mtrim1'), mtrim2: reuse('mtrim2'), ac: Object.assign(wetify(acTex.clone()), { vertexColors: true }),
  };
  MAT.railglass.userData.noCast = MAT.glass.userData.noCast = MAT.mglass.userData.noCast = true;

  /* ---- Asfalt: iki ölçekte döndürülmüş örnekleme (tekrar görünmez) + çizgi/yama/çatlak katmanı + ıslaklık ---- */
  const roadMat = (ov) => {
    const m = new THREE.MeshStandardMaterial({ map: T.asphalt_c, normalMap: T.asphalt_n, roughnessMap: T.asphalt_r, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(0.9, 0.9) });
    const ex = (s) => {
      s.uniforms.ov = { value: ov };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vR = uv;');
      s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n uniform sampler2D ov; varying vec2 vR; float gPud, gMix, gPaint; vec2 gA, gB;')
        .replace('#include <map_fragment>', `vec2 rp = vec2(vR.x * 12.0, vR.y * 48.0); gA = rp / 3.1; gB = vec2(rp.y, -rp.x) / 4.3 + 0.37; gMix = smoothstep(0.35, 0.65, vn(rp * 0.42) * 0.65 + vn(rp * 1.7) * 0.35);
          vec3 ac = mix(texture2D(map, gA).rgb, texture2D(map, gB).rgb, gMix); vec3 o = texture2D(ov, vR).rgb; gPaint = o.r;
          float mac = vn(rp * vec2(0.5, 0.16)) * 0.6 + vn(rp * 2.3) * 0.4; ac = mix(vec3(dot(ac, vec3(0.333))), ac, 0.35) * vec3(1.05, 1.0, 0.95) * mix(0.95, 1.75, mac);
          ac *= 1.0 - o.g * 0.62; ac = mix(ac, vec3(0.012), o.b * 0.85); ac = mix(ac, vec3(0.62, 0.60, 0.55) * mix(0.75, 1.0, mac), o.r * 0.9);
          gPud = smoothstep(0.52, 0.72, vn(rp * vec2(0.55, 0.22) + 7.0) * 0.7 + vn(rp * 1.3) * 0.3) * uWet; ac *= 1.0 - uWet * (0.42 + 0.25 * gPud); diffuseColor.rgb *= ac;`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness * mix(texture2D(roughnessMap, gA).g, texture2D(roughnessMap, gB).g, gMix); roughnessFactor = mix(roughnessFactor, 0.55, gPaint * 0.6); roughnessFactor = clamp(roughnessFactor - o.g * 0.18 - o.b * 0.3, 0.2, 1.0); roughnessFactor = mix(roughnessFactor, mix(0.3, 0.045, gPud), uWet);`)
        .replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', `vec3 nB = texture2D(normalMap, gB).xyz * 2.0 - 1.0; vec3 mapN = mix(texture2D(normalMap, gA).xyz * 2.0 - 1.0, vec3(-nB.y, nB.x, nB.z), gMix); mapN.xy *= 1.0 - gPud * 0.92 - gPaint * 0.35;
          if (gPud > 0.05) { vec2 q = rp * 3.0; vec2 c = floor(q); float ph = fract(uTime * 1.6 + h21(c) * 7.0); vec2 d = fract(q) - 0.5; float l = length(d); float w = sin((l - ph * 0.55) * 60.0) * smoothstep(0.09, 0.0, abs(l - ph * 0.5)) * (1.0 - ph); mapN.xy += d / max(l, 0.01) * w * 0.12 * gPud * smoothstep(30.0, 6.0, length(vViewPosition)); } mapN.xy *= 1.0 - uWet * 0.55;`)
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectSpecular *= 1.0 + uWet * (0.8 + 1.5 * gPud);');
    }; ex.key = 'road'; return wetify(m, 1, ex);
  };
  const roadMats = [0, 1].map((i) => roadMat(roadOverlay(!lite, i)));
  const tint = (hex, j = 0.05) => { const c = C(hex); const k = 1 + rand(-j, j); c.multiplyScalar(k); return c; };
  const WHITE = C(0xffffff), DARKM = C(0x1b1d1f);
  const I4 = new THREE.Matrix4(), mt = (x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));

  /* ---- Bina parçaları (yerel eksen: u = cephe boyunca, v = yukarı, w = sokağa doğru) ---- */
  function glassQuad(B, k, u0, u1, v0, v1, w, cell) { const [x, y, s] = cell; const e = 0.006; B.quad(k, [u0, v0, w], [u1, v0, w], [u1, v1, w], [u0, v1, w], [x + e, y + e, x + s[0] - e, y + e, x + s[0] - e, y + s[1] - e, x + e, y + s[1] - e], WHITE); }
  const winCell = () => { const k = Math.random() < 0.82 ? pick([0, 2, 3, 4, 5, 7, 8, 9, 10, 12, 13, 14, 15]) : pick([1, 6, 11]); return [(k % 8) / 8, k < 8 ? 0.5 : 0, [1 / 8, 0.5]]; };
  // dükkân camı: konum metre cinsinden uv'ye, tür/genişlik/kapı yönü köşe rengine yazılır
  const shopQuad = (B, si, W, right, a, y, u0, u1, v0, v1, w) => { const q = (v) => v * v; B.quad('shop', [u0, v0, w], [u1, v0, w], [u1, v1, w], [u0, v1, w], [u0 - a, v0 - y, u1 - a, v0 - y, u1 - a, v1 - y, u0 - a, v1 - y], new THREE.Color().setRGB(q((si + 0.5) / 32), q(W / 8), q(right ? 0.8 : 0.2))); };
  const cutUV = (j, x0 = 0, x1 = 1, e = 0.004) => { const c = j % 4, r = j >> 2; return [(c + x0) / 4 + e / 4, 1 - (r + 1 - e) / 11, (c + x1) / 4 - e / 4, 1 - (r + e) / 11]; };
  function reveal(B, k, u0, u1, v0, v1, d, col) {
    B.quad(k, [u0, v0, 0], [u0, v0, -d], [u0, v1, -d], [u0, v1, 0], [0, v0, d, v0, d, v1, 0, v1], col, [1, 0, 0]); B.quad(k, [u1, v0, -d], [u1, v0, 0], [u1, v1, 0], [u1, v1, -d], [0, v0, d, v0, d, v1, 0, v1], col, [-1, 0, 0]);
    B.quad(k, [u0, v1, -d], [u1, v1, -d], [u1, v1, 0], [u0, v1, 0], [u0, 0, u1, 0, u1, d, u0, d], col, [0, -1, 0]); B.quad(k, [u0, v0, 0], [u1, v0, 0], [u1, v0, -d], [u0, v0, -d], [u0, 0, u1, 0, u1, d, u0, d], col, [0, 1, 0]);
  }
  function frame(B, u0, u1, v0, v1, w, col, { t = 0.07, mull = 1, trans = 0 } = {}) {
    const d = 0.05, bar = (a, b, c, e, f) => B.box('metal', a, b, c, e, w, w + d, col, f);
    bar(u0, u0 + t, v0, v1, 'FR'); bar(u1 - t, u1, v0, v1, 'FL'); bar(u0, u1, v0, v0 + t, 'FT'); bar(u0, u1, v1 - t, v1, 'FD');
    for (let i = 1; i <= mull; i++) { const x = u0 + (u1 - u0) * i / (mull + 1); bar(x - t * 0.45, x + t * 0.45, v0, v1, 'FLR'); }
    if (trans) { const y = v0 + (v1 - v0) * trans; bar(u0, u1, y - t * 0.4, y + t * 0.4, 'FT'); }
  }
  // pencereli kat şeridi: wall -> yüzey, açıklıklar gerçek girintili
  function floorStrip(B, k, u0, u1, v0, v1, ops, col, d, o) {
    let x = u0; for (const [a, b, c, e] of ops) { B.wall(k, x, a, v0, v1, 0, col, o); B.wall(k, a, b, v0, c, 0, col, o); B.wall(k, a, b, e, v1, 0, col, o); reveal(B, k, a, b, c, e, d, col); x = b; } B.wall(k, x, u1, v0, v1, 0, col, o);
  }
  const putMod = (B, n, m, col = WHITE) => { for (const [o, k] of mods[n]) B.geo(o, k, m, col); };
  function railing(B, D, u0, u1, y, w, style, col) {
    if (style === 2) { B.wall('railglass', u0, u1, y + 0.08, y + 0.98, w, WHITE); B.box('metal', u0, u1, y + 0.98, y + 1.04, w - 0.05, w + 0.03, col, 'FTD'); return; }
    B.box('metal', u0, u1, y + 0.98, y + 1.04, w - 0.05, w + 0.01, col, 'FTDLR'); B.box('metal', u0, u1, y + 0.06, y + 0.1, w - 0.04, w, col, 'FTD');
    if (style === 1) { for (let k = 0; k < 4; k++) B.box('metal', u0, u1, y + 0.24 + k * 0.17, y + 0.275 + k * 0.17, w - 0.035, w, col, 'FTD'); }
    else { const n = Math.floor((u1 - u0) / 0.14); for (let i = 0; i <= n; i++) { const x = u0 + (u1 - u0) * i / n; D.box('metal', x - 0.011, x + 0.011, y + 0.1, y + 0.98, w - 0.032, w - 0.01, col, 'FLR'); } }
    for (const x of [u0, u1]) { const s = x === u0 ? 1 : -1; B.box('metal', Math.min(x, x + s * 0.05), Math.max(x, x + s * 0.05), y + 0.98, y + 1.04, 0, w, col, 'LRTD'); if (style === 0) for (let i = 1; i < 6; i++) D.box('metal', x - 0.011, x + 0.011, y, y + 0.98, w * i / 6 - 0.011, w * i / 6 + 0.011, col, 'FLR'); }
  }

  const PLASTER = [0xe8dcc2, 0xd9c3a0, 0xcf9f7a, 0xd8d4cc, 0xb9c0b2, 0xc9a99a, 0xaebbc4, 0xe6d3a6, 0xc4826a, 0xefe8da];
  const doorNo = [0, 0]; let shopBag = []; const nextShop = () => { if (!shopBag.length) shopBag = SHOPS.map((_, i) => i).sort(() => Math.random() - 0.5); return shopBag.pop(); };

  const face = (B, k, x0, x1, y0, y1, w, q, col = WHITE) => B.quad(k, [x0, y0, w], [x1, y0, w], [x1, y1, w], [x0, y1, w], [q[0], q[1], q[2], q[1], q[2], q[3], q[0], q[3]], col);
  const ALU = C(0xb9bcbd);
  function shopSign(B, D, s, u0, u1, y, top, GH, si) {
    const S_ = SHOPS[si], uc = (u0 + u1) / 2, sh = Math.min((u1 - u0 - 0.24) / 6.4, 0.74), sw = sh * 6.4, x0 = uc - sw / 2, x1 = uc + sw / 2, sy = top + 0.07, y1 = sy + sh;
    const lit = S_.t === 'box', P = lit ? 0.2 : S_.t === 'ch' ? 0.1 : 0.06, fr = lit ? ALU : S_.t === 'wood' ? C(0x2a1a10) : DARKM, m = 0.035;
    // gövde + öne taşan profil çerçeve
    B.box('metal', x0 - m, x1 + m, sy - m, y1 + m, 0, P, fr, 'LRTD');
    B.box('metal', x0 - m, x1 + m, y1, y1 + m, P - 0.02, P + 0.02, fr, 'FTD'); B.box('metal', x0 - m, x1 + m, sy - m, sy, P - 0.02, P + 0.02, fr, 'FTD'); B.box('metal', x0 - m, x0, sy, y1, P - 0.02, P + 0.02, fr, 'FR'); B.box('metal', x1, x1 + m, sy, y1, P - 0.02, P + 0.02, fr, 'FL');
    face(B, lit ? 'signlit' : 'sign', x0, x1, sy, y1, P, uvOf('fascia', si));
    if (S_.li != null) { // kutu harfler: üst üste kesilmiş katmanlar gerçek kalınlık verir
      const q = uvOf('letter', S_.li), side = C(S_.fg).multiplyScalar(0.2);
      for (let k = 1; k <= 4; k++) face(D, 'signcut', x0, x1, sy, y1, P + k * 0.0075, q, side);
      face(B, 'signcut', x0, x1, sy, y1, P + 0.036, q);
    } else if (!lit) for (const q of [-0.32, 0, 0.32]) { const x = uc + q * sw; // kuğu boynu lambalar
      D.tube('metal', [x, y1 + 0.03, 0.03], [x, y1 + 0.17, 0.16], 0.012, DARKM, 5); D.tube('metal', [x, y1 + 0.17, 0.16], [x, y1 + 0.15, 0.4], 0.012, DARKM, 5); D.tube('metal', [x, y1 + 0.16, 0.4], [x, y1 + 0.06, 0.43], 0.055, DARKM, 7); }
    // bayrak tabela: yalnızca tabelanın üstünde boş duvar kaldıysa
    const H2 = 0.64, by = y1 + 0.24; if (by + H2 > GH - 0.17 || Math.random() > (S_.ic === 'E' ? 1 : 0.8)) return;
    const bx = s > 0 ? u1 - 0.12 : u0 + 0.12, q = uvOf('blade', si), wA = 0.2, wB = wA + H2;
    const bl = (G, x, f, col) => { const a = f > 0 ? wB : wA, b = f > 0 ? wA : wB; G.quad('signcut', [x, by, a], [x, by, b], [x, by + H2, b], [x, by + H2, a], [q[0], q[1], q[2], q[1], q[2], q[3], q[0], q[3]], col, [f, 0, 0]); };
    for (const f of [1, -1]) bl(B, bx + f * 0.05, f, WHITE);
    const rim = S_.t === 'box' || S_.ic === 'E' ? ALU : DARKM, e = H2 * 0.034; if (S_.r) B.tube('metal', [bx - 0.047, by + H2 / 2, wA + H2 / 2], [bx + 0.047, by + H2 / 2, wA + H2 / 2], H2 * 0.468, rim, 20); else B.box('metal', bx - 0.047, bx + 0.047, by + e, by + H2 - e, wA + e, wB - e, rim, 'FBTD');
    for (const t of S_.r ? [0.5] : [0.25, 0.75]) D.tube('metal', [bx, by + H2 * t, 0], [bx, by + H2 * t, wA + 0.03], 0.016, DARKM, 5);
    D.box('metal', bx - 0.05, bx + 0.05, by + H2 * 0.2, by + H2 * 0.8, 0, 0.015, DARKM, 'FLRT');
  }

  /* ---- Kaldırıma taşan eşya: manav tezgâhı, çiçek kovaları, masa-sandalye, menü panosu, berber direği ---- */
  const WOOD = C(0x8a6238), busy = [];
  function frontage(B, D, s, si, ga, gb, da, db, right) {
    const ic = SHOPS[si].ic, gy = (u) => h(s * u) + 0.17, mark = (u) => busy.push([s, B.zc + s * u]), dc = (da + db) / 2, side = right ? da - 0.35 : db + 0.35;
    if (ic === 'apple' || (ic === 'basket' && Math.random() < 0.7)) {
      let fr = randi(0, 5); const n = Math.max(1, Math.floor((gb - ga) / 1.22)), o = (gb - ga - n * 1.2) / 2;
      for (let i = 0; i < n; i++) { const p = ga + o + i * 1.2, q = p + 1.18, g = gy((p + q) / 2); mark((p + q) / 2);
        for (const [w0, w1, y0, y1] of [[0.5, 1.0, 0.42, 0.56], [0.06, 0.52, 0.76, 0.92]]) {
          const t = cutUV(36 + (fr++ % 6)); B.quad('goods', [p, g + y0, w1], [q, g + y0, w1], [q, g + y1, w0], [p, g + y1, w0], [t[0], t[1], t[2], t[1], t[2], t[3], t[0], t[3]], WHITE);
          D.box('metal', p, q, g + y0 - 0.1, g + y0 + 0.012, w1 - 0.02, w1 + 0.005, WOOD, 'FT'); D.box('metal', p, q, g - 0.2, g + y0 - 0.1, w1 - 0.09, w1 - 0.05, C(0x2f5a35), 'F'); for (const x of [p, q - 0.02]) { D.quad('metal', [x, g - 0.2, w0], [x, g - 0.2, w1], [x, g + y0, w1], [x, g + y1, w0], [0, 0, 1, 0, 1, 1, 0, 1], WOOD, [x === p ? -1 : 1, 0, 0]); D.quad('metal', [x + 0.02, g - 0.2, w1], [x + 0.02, g - 0.2, w0], [x + 0.02, g + y1, w0], [x + 0.02, g + y0, w1], [0, 0, 1, 0, 1, 1, 0, 1], WOOD, [x === p ? -1 : 1, 0, 0]); }
          for (const x of [p + 0.3, p + 0.88]) D.box('metal', x - 0.07, x + 0.07, g + y0 - 0.06, g + y0 + 0.05, w1 + 0.006, w1 + 0.012, C(x > p + 0.5 ? 0xf6e27a : 0xf4f1e6), 'FLRT'); } }
    } else if (ic === 'flower') {
      for (let r = 0; r < 2; r++) for (let u = ga + 0.3 + r * 0.25, i = 0; u < gb - 0.2; u += 0.52, i++) { const g = gy(u) - 0.02, w = 0.28 + r * 0.42, j = 42 + randi(0, 1), hf = randi(0, 1), t = cutUV(j, hf / 2, hf / 2 + 0.5), z = r ? 0.62 : 0.8; if (!r) mark(u);
        for (const a of [0, 1.05, -1.05]) { const cx = Math.cos(a) * z / 2, sx = Math.sin(a) * z / 2; D.quad('goods', [u - cx, g, w + sx], [u + cx, g, w - sx], [u + cx, g + z, w - sx], [u - cx, g + z, w + sx], [t[0], t[1], t[2], t[1], t[2], t[3], t[0], t[3]], WHITE, [0, 0.45, 0.9]); } }
    } else if (['cup', 'tea', 'cake'].includes(ic)) {
      const col = pick([DARKM, C(0x6b1f1c), C(0x24473c)]), top = pick([WOOD, C(0xd9d4c8)]);
      for (const u of gb - ga > 2.6 ? [ga + 0.75, gb - 0.65] : [(ga + gb) / 2]) { const g = gy(u), w = 0.72; mark(u);
        B.tube('metal', [u, g + 0.7, w], [u, g + 0.735, w], 0.33, col, 16); { const n = 16; for (let i = 0; i < n; i += 2) { const P = (k) => [u + Math.cos(k / n * 6.2832) * 0.325, g + 0.736, w - Math.sin(k / n * 6.2832) * 0.325]; B.quad('metal', [u, g + 0.736, w], P(i), P(i + 1), P(i + 2), [0, 0, 1, 0, 1, 1, 0, 1], top, [0, 1, 0]); } }
        D.tube('metal', [u, g, w], [u, g + 0.7, w], 0.025, col, 6); D.box('metal', u - 0.2, u + 0.2, g, g + 0.02, w - 0.03, w + 0.03, col, 'FLRT'); D.box('metal', u - 0.03, u + 0.03, g, g + 0.02, w - 0.2, w + 0.2, col, 'FLRT');
        for (const e of [-1, 1]) { const cu = u + e * 0.56, c0 = cu - 0.19, c1 = cu + 0.19, yy = gy(cu); D.box('metal', c0, c1, yy + 0.43, yy + 0.46, w - 0.19, w + 0.19, top, 'FLRTD'); for (const lu of [c0 + 0.015, c1 - 0.015]) for (const lw of [w - 0.17, w + 0.17]) { const bk = (lu > cu) === (e > 0); D.tube('metal', [lu, yy, lw], [lu, yy + (bk ? 0.86 : 0.43), lw], 0.012, col, 4); } const bu = e > 0 ? c1 - 0.025 : c0 + 0.005; for (const v of [0.6, 0.76]) D.box('metal', bu, bu + 0.02, yy + v, yy + v + 0.09, w - 0.18, w + 0.18, top, 'FLRTDB'); }
        for (const [a, b] of [[-0.1, 0.08], [0.12, -0.06]]) { D.tube('metal', [u + a, g + 0.736, w + b], [u + a, g + 0.8, w + b], 0.032, C(ic === 'tea' ? 0x8f2a08 : 0xf1eee6), 7); } }
    }
    if (['doner', 'fork', 'toast', 'ring', 'cup'].includes(ic)) { // ayaklı menü panosu, sokağa dik durur
      const u = side, g = gy(u), w = 0.95; if (ic !== 'cup' || gb - ga < 2.6) { mark(u); const q = uvOf('vinyl', N_VINYL - 1), k = (q[2] - q[0]) / 512, t = [q[0] + 150 * k, q[2] - 150 * k];
        for (const f of [-1, 1]) { const x0 = u + f * 0.2, x1 = u + f * 0.03, e = f * 0.008, P = (o, wA, wB) => [[x0 + o, g + 0.12, wA], [x0 + o, g + 0.12, wB], [x1 + o, g + 0.98, wB], [x1 + o, g + 0.98, wA]], n = [f, 0.2, 0]; const a = f > 0 ? w + 0.29 : w - 0.29, b = f > 0 ? w - 0.29 : w + 0.29; B.quad('metal', ...P(0, a, b), [0, 0, 1, 0, 1, 1, 0, 1], C(0x3a2618), n); B.quad('metal', ...P(-e, b, a), [0, 0, 1, 0, 1, 1, 0, 1], C(0x2a1a10), [-f, 0, 0]); const m = f > 0 ? -0.04 : 0.04; B.quad('signcut', ...P(e, a + m, b - m), [t[0], q[1], t[1], q[1], t[1], q[3], t[0], q[3]], WHITE, n); for (const c of [a, b]) D.tube('metal', [x0, g, c], [x1, g + 1.0, c], 0.014, WOOD, 4); } }
    }
    if (si === 4) { const u = right ? da - 0.05 : db + 0.05, g = gy(u) + 1.35, w = 0.16, n = 9, R = 0.055, cs = [C(0xf4f2ec), C(0xb3171f), C(0xf4f2ec), C(0x1f3f8f), C(0xf4f2ec), C(0xb3171f), C(0xf4f2ec), C(0x1f3f8f), C(0xf4f2ec)]; // berber direği
      for (let r = 0; r < 12; r++) for (let i = 0; i < n; i++) { const P = (k, y) => { const a = (k + y * 0.75) / n * 6.2832; return [u + Math.sin(a) * R, g + y * 0.05, w + Math.cos(a) * R]; }; D.quad('metal', P(i, r), P(i + 1, r), P(i + 1, r + 1), P(i, r + 1), [0, 0, 1, 0, 1, 1, 0, 1], cs[i]); }
      for (const y of [g - 0.06, g + 0.6]) { B.tube('metal', [u, y, w], [u, y + 0.06, w], 0.068, ALU, 10); D.box('metal', u - 0.02, u + 0.02, y, y + 0.05, 0, w, ALU, 'LRTD'); } }
  }

  // Zemin kat: yokuşu izleyen, her biri kendi kotunda dükkânlar
  function groundFloor(B, D, w, GH, s, style, wk, wc, o) {
    const n = Math.max(2, Math.round(w / 4.8)), uw = w / n, pk = style === 'neo' ? 'stone' : pick(['stone', 'concrete', wk]), pc = pk === wk ? wc : tint(pick([0xffffff, 0xb8b2a8, 0x8f8c88]));
    for (let i = 0; i < n; i++) {
      const u0 = -w / 2 + i * uw, u1 = u0 + uw, uc = (u0 + u1) / 2, y = h(s * uc); // z = s*u
      const a = u0 + 0.32, b = u1 - 0.32, top = y + 3.05, d = 0.38, low = y - 0.9;
      B.wall(pk, u0, a, low, top, 0, pc, o); B.wall(pk, b, u1, low, top, 0, pc, o); B.wall(pk, u0, u1, top, GH, 0, pc, o);
      const fc = pick([DARKM, C(0x3a2a1e), C(0x55585c), C(0x26332d), C(0x6b1f1c)]);
      if (Math.random() < 0.16) { reveal(B, pk, a, b, low, top, 0.18, pc); B.wall('shutter', a, b, low, top, -0.16, tint(pick([0xffffff, 0x9fb0b8, 0xa9b89c, 0xc8a58a])), o); }
      else {
        reveal(B, pk, a, b, low, top, d + 0.06, pc); const dw = 1.0, right = Math.random() < 0.5, da = right ? b - dw - 0.06 : a + 0.06, db = da + dw, ga = right ? a : db + 0.1, gb = right ? da - 0.1 : b;
        B.wall('metal', a, b, top - 0.32, top, -d + 0.06, fc); B.wall('metal', a, b, low, top, -d - 0.04, fc); // üst kasa, arka dolgu
        B.box('stone', ga, gb, low, y + 0.42, -d, -d + 0.14, tint(0x8c8882), 'FT');
        const si = nextShop(), S_ = SHOPS[si], W = b - a;
        if (Math.random() < 0.6) { const cc = C(S_.bg).multiplyScalar(0.72), P = 0.03; for (const [p, q] of [[u0 + 0.02, a], [b, u1 - 0.02]]) { B.box('metal', p, q, low, top, 0, P, cc, 'FLR'); B.box('stone', p - 0.005, q + 0.005, low, y + 0.44, 0, P + 0.02, tint(0x6f6b66), 'FLRT'); } B.box('metal', u0 + 0.02, u1 - 0.02, top - 0.02, top + 0.05, 0, P + 0.02, cc, 'FD'); } // dükkân renginde cephe kaplaması
        B.box('metal', a, b, top - 0.34, top, -d + 0.05, -0.06, fc, 'FD'); for (let q = 1; q < 5; q++) B.box('metal', a, b, top - 0.34 + q * 0.066, top - 0.334 + q * 0.066, -0.06, -0.055, DARKM, 'F'); // kepenk kutusu
        shopQuad(B, si, W, right, a, y + 0.17, ga, gb, y + 0.42, top - 0.32, -d + 0.03); frame(B, ga, gb, y + 0.42, top - 0.32, -d + 0.04, fc, { t: 0.06, mull: gb - ga > 2.4 ? 1 : 0, trans: 0.8 });
        shopQuad(B, si, W, right, a, y + 0.17, da, db, y + 0.12, top - 0.32, -d - 0.02); frame(B, da, db, y + 0.02, top - 0.32, -d - 0.01, fc, { t: 0.1, mull: 0, trans: 0.42 }); B.box('metal', right ? da + 0.14 : db - 0.17, right ? da + 0.17 : db - 0.14, y + 0.9, y + 1.35, -d + 0.05, -d + 0.09, C(0xc9c4b8), 'FLR');
        B.box('concrete', da - 0.1, db + 0.1, low, y + 0.02, -d, 0.02, C(0xb9b4aa), 'FT');
        if (Math.random() < 0.55) { // tente
          const base = C(S_.bg), pale = base.r + base.g + base.b > 1.5, own = pale ? C(S_.fg) : base, ac = pick([[own, C(0xe9e2d2)], [own, own], [own, C(0xe9e2d2)]]), t0 = top - 0.05, P = 1.15, dr = 0.52, m = Math.round((b - a) / 0.34);
          for (let q = 0; q < m; q++) { const x0 = a + (b - a) * q / m, x1 = a + (b - a) * (q + 1) / m, col = ac[q % 2]; B.quad('cloth', [x0, t0 - dr, P], [x1, t0 - dr, P], [x1, t0, 0.02], [x0, t0, 0.02], [0, 0, 1, 0, 1, 1, 0, 1], col); B.quad('cloth', [x0, t0 - dr - 0.2, P + 0.01], [x1, t0 - dr - 0.2, P + 0.01], [x1, t0 - dr, P], [x0, t0 - dr, P], [0, 0, 1, 0, 1, 1, 0, 1], col); }
          for (const x of [a + 0.03, b - 0.03]) B.tube('metal', [x, t0 - dr - 0.02, 0.02], [x, t0 - dr, P], 0.014, DARKM, 4);
        }
        if (Math.random() < 0.62) { // cama yapıştırılmış yazı
          const vw = Math.min(gb - ga - 0.3, 1.15); if (vw > 0.6) { const vi = pick(/cup|doner|ring|fork|toast/.test(S_.ic) ? [0, 2, 3, 4, 5, 6, 7] : [0, 1, 3, 4, 5, 6]), vx = (ga + gb) / 2 + (gb - ga > 2.4 ? (Math.random() < 0.5 ? -1 : 1) * (gb - ga) / 4 : 0), cw = Math.min(vw, (gb - ga > 2.4 ? (gb - ga) / 2 : gb - ga) - 0.16); face(D, 'signcut', vx - cw / 2, vx + cw / 2, y + 1.15, y + 1.15 + cw / 2, -d + 0.055, uvOf('vinyl', vi)); }
        }
        shopSign(B, D, s, u0, u1, y, top, GH, si); frontage(B, D, s, si, ga, gb, da, db, right);
      }
      { const nu = u0 + 0.16, ny = h(s * nu) + 1.9; D.box('metal', nu - 0.105, nu + 0.105, ny - 0.005, ny + 0.205, 0, 0.012, DARKM, 'LRTD'); face(D, 'sign', nu - 0.1, nu + 0.1, ny, ny + 0.2, 0.014, uvOf('num', (s > 0 ? 0 : 8) + (doorNo[s > 0 ? 0 : 1]++ % 8))); } // kapı numarası
    }
  }

  function building(B, D, s, zc, w) {
    const r = Math.random(), style = r < 0.4 ? 'apt' : r < 0.6 ? 'neo' : r < 0.82 ? 'brick' : 'office';
    const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, s), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-s, 0, 0)).setPosition(s * FRONT, h(zc), zc); B.at(M); D.at(M); B.zc = zc;
    const o = rand(0, 20), GH = 3.95 + w / 2 * SLOPE + 0.12, dep = 13;
    const fh = style === 'office' ? 3.5 : style === 'neo' ? 3.3 : 3.05, nf = style === 'office' ? randi(7, 13) : randi(3, style === 'neo' ? 4 : 6), H = GH + nf * fh;
    const wk = style === 'brick' ? pick(['brick', 'brick', 'brickd']) : style === 'office' ? pick(['concrete', 'stone']) : 'plaster';
    const wc = wk === 'plaster' ? tint(pick(PLASTER)) : wk === 'brickd' ? tint(0xffffff).multiplyScalar(1.35) : tint(pick([0xffffff, 0xe8ddd0]));
    const white = C(0xe9e6df), fc = style === 'office' ? C(0x2c3033) : pick([white, white, C(0x4a3626), C(0x33383b)]);
    groundFloor(B, D, w, GH, s, style, wk, wc, o);
    if (Math.random() < 0.6) { const x = -w / 2, y = h(s * x) + 2.4; B.box('metal', x - 0.29, x + 0.29, y - 0.01, y + 0.36, 0, 0.018, ALU, 'LRTD'); face(B, 'sign', x - 0.28, x + 0.28, y, y + 0.35, 0.02, uvOf('street', Math.random() < 0.7 ? 0 : randi(1, 3))); } // sokak levhası
    const trim = style === 'brick' ? 'stone' : 'plaster', tc = style === 'brick' ? C(0xd9d2c4) : C(0xefebe2);
    // kat silmesi
    B.box(trim, -w / 2, w / 2, GH - 0.14, GH + 0.1, 0, 0.1, tc, 'FTD');
    let plate = false;
    const nb = Math.max(2, Math.round(w / (style === 'office' ? 3.0 : 3.1))), bw = w / nb;
    if (style === 'office') {
      for (let f = 0; f < nf; f++) { const y = GH + f * fh; B.wall(wk, -w / 2, w / 2, y, y + 0.95, 0.06, wc, o); B.quad(wk, [-w / 2, y + 0.95, 0.06], [w / 2, y + 0.95, 0.06], [w / 2, y + 0.95, -0.2], [-w / 2, y + 0.95, -0.2], [0, 0, w, 0, w, 0.26, 0, 0.26], wc);
        for (let i = 0; i < nb; i++) { const a = -w / 2 + i * bw, b = a + bw; glassQuad(B, 'glass', a, b, y + 0.95, y + fh, -0.18, winCell()); frame(B, a, b, y + 0.95, y + fh, -0.17, fc, { t: 0.08, mull: 1, trans: 0.72 }); } }
      for (let i = 0; i <= nb; i++) { const x = clamp(-w / 2 + i * bw, -w / 2 + 0.17, w / 2 - 0.17); B.box(wk, x - 0.17, x + 0.17, GH, H, -0.2, 0.26, wc, 'FLR'); }
    } else for (let f = 0; f < nf; f++) {
      const y = GH + f * fh, ops = [], balc = [];
      for (let i = 0; i < nb; i++) {
        const c = -w / 2 + (i + 0.5) * bw;
        if (style === 'neo') { const big = i === (nb >> 1) && nb % 2; const ww = big ? 1.72 : 0.84, y0 = y + 0.72; ops.push([c - ww / 2, c + ww / 2, y0 + 0.1, y0 + 1.86, c, big]); }
        else if (style === 'apt' && balc_(i, nb)) { ops.push([c - 1.0, c + 1.0, y + 0.1, y + 2.35, c, 'door']); balc.push(c); }
        else { const ww = style === 'brick' ? 1.15 : bw > 2.9 ? 1.6 : 1.3; ops.push([c - ww / 2, c + ww / 2, y + 0.88, y + 2.4, c, 0]); }
      }
      floorStrip(B, wk, -w / 2, w / 2, y, y + fh, ops, wc, 0.2, o);
      for (const [a, b, c, e, m, t] of ops) {
        glassQuad(B, 'glass', a, b, c, e, -0.18, winCell()); frame(B, a, b, c, e, -0.17, fc, { t: 0.065, mull: t === 'door' ? 2 : style === 'neo' && !t ? 1 : 1, trans: style === 'neo' ? 0.7 : 0 });
        if (style === 'neo') { if (!lite) putMod(D, t ? 'win_l2' : 'win_s2', mt(m, c - 0.1, 0.0)); else B.box('plaster', a - 0.14, b + 0.14, e, e + 0.16, 0, 0.12, tc, 'FTDLR'); }
        else if (t !== 'door') {
          B.box(style === 'brick' ? 'stone' : 'concrete', a - 0.1, b + 0.1, c - 0.09, c, -0.02, 0.1, tc, 'FTDLR'); if (style === 'brick') B.box('stone', a - 0.12, b + 0.12, e, e + 0.24, 0, 0.035, tc, 'FTDLR');
          if (f === 0 && !plate && Math.random() < 0.3 && !balc.some((q) => Math.abs(q - m) < bw + 0.6)) { plate = true; const pw = Math.min(1.7, bw - 0.3), ph = pw / 3.2, py = y + 0.16; B.box('metal', m - pw / 2 - 0.02, m + pw / 2 + 0.02, py - 0.02, py + ph + 0.02, 0, 0.055, DARKM, 'FLRTD'); face(B, 'sign', m - pw / 2, m + pw / 2, py, py + ph, 0.058, uvOf('office', randi(0, N_OFFICE - 1))); }
          else if (Math.random() < 0.3 && !balc.some((q) => Math.abs(q - m) < bw + 0.6)) { const ax = m + (Math.random() < 0.5 ? -1 : 1) * 0.12; D.geo(pm.ac0_lo[0], 'ac', mt(ax, c - 0.84, 0.24), C(pick([0xffffff, 0xe8e2d4, 0xcfcabf]))); D.box('metal', ax - 0.38, ax + 0.38, c - 0.88, c - 0.84, 0, 0.44, C(0x8d8d88), 'FLRD'); D.tube('metal', [ax + 0.5, c - 0.6, 0.03], [ax + 0.5, y - 0.2 - (f ? fh * 0.5 : 0), 0.03], 0.018, C(0xd9d5ca), 4); }
        }
      }
      for (const c of balc) { const hw = Math.min(bw / 2 - 0.12, 1.45), P = 1.05; B.box('concrete', c - hw, c + hw, y - 0.1, y + 0.07, 0, P, tc, 'FTDLR'); railing(B, D, c - hw + 0.03, c + hw - 0.03, y + 0.05, P - 0.05, B.rs, B.rs === 2 ? C(0x9a9da0) : DARKM);
        if (!plate && Math.random() < 0.1) { plate = true; const pw = Math.min(1.9, hw * 1.5), ph = pw / 3.2; face(B, 'sign', c - pw / 2, c + pw / 2, y + 0.3, y + 0.3 + ph, P - 0.02, uvOf('rent', randi(0, 1))); }
        if (Math.random() < 0.35) for (let q = 0; q < 3; q++) D.box('metal', c - hw + 0.2 + q * 0.42, c - hw + 0.5 + q * 0.42, y + 0.07, y + 0.3, P - 0.36, P - 0.12, C(0x8c4b30), 'FLRT');
        if (Math.random() < 0.3) { const hy = y + 1.55; D.box('metal', c - hw + 0.1, c + hw - 0.1, hy, hy + 0.015, P - 0.3, P - 0.285, white, 'FT'); let q = c - hw + 0.2; while (q < c + hw - 0.6) { const cw = rand(0.28, 0.55); D.wall('cloth', q, q + cw, hy - rand(0.4, 0.8), hy, P - 0.29, C(pick([0xe9e6e0, 0x8fa3b8, 0xb06a5a, 0xd9c79a, 0x5b6b7a]))); q += cw + rand(0.05, 0.2); } } }
      if (f && style !== 'brick') B.box(trim, -w / 2, w / 2, y - 0.07, y + 0.05, 0, 0.05, style === 'neo' ? tc : wc, 'FTD');
    }
    // korniş, parapet, çatı
    if (style === 'neo' && !lite) { const n = Math.round(w / 3); for (let i = 0; i < n; i++) putMod(B, 'crown', mt(-w / 2 + (i + 0.5) * w / n, H - 0.35, 0, w / n / 3, 1, 1), tc); }
    else { B.box(trim, -w / 2, w / 2, H - 0.1, H + 0.18, 0, 0.28, tc, 'FTD'); B.box(trim, -w / 2, w / 2, H - 0.32, H - 0.1, 0, 0.14, tc, 'FD'); }
    const pt = H + (style === 'office' ? 1.2 : 0.9), sc = wk === 'plaster' ? wc.clone().multiplyScalar(0.86) : C(0xb5aea4), sk = wk === 'plaster' ? 'plaster' : 'concrete';
    B.box(wk, -w / 2, w / 2, H, pt, -0.25, 0, wc, 'F'); B.box('concrete', -w / 2 - 0.03, w / 2 + 0.03, pt, pt + 0.09, -0.3, 0.05, C(0xc9c4ba), 'FTLRB');
    B.box(sk, -w / 2, w / 2, -3, pt, -dep, -0.0, sc, 'LR'); B.box('concrete', -w / 2, w / 2, H - 0.1, H, -dep, 0, C(0x6f6b66), 'T');
    // sağır duvarda bacalar / iniş boruları / çatı gereçleri
    for (const e of [-1, 1]) if (Math.random() < 0.7) { const x = e * (w / 2 - 0.16); D.tube('metal', [x, GH - 0.1, 0.09], [x, H - 0.1, 0.09], 0.05, C(pick([0x8b8d8c, 0xb9b3a6, 0x4b4e50])), 6); }
    for (let i = 0; i < randi(1, 3); i++) { const x = rand(-w / 2 + 1, w / 2 - 1), z = -rand(1.4, 6); B.box(pick(['brick', 'concrete', 'plaster']), x - 0.35, x + 0.35, H, H + rand(1.5, 2.6), z - 0.35, z + 0.35, C(0xc9c0b4), 'FLRTB'); }
    if (Math.random() < 0.6) { const x = rand(-w / 2 + 1.5, w / 2 - 1.5); B.box('metal', x - 0.9, x + 0.9, H + 0.6, H + 1.9, -3.6, -2.2, C(pick([0x9aa3a8, 0x6d7f8c, 0xb8b4a8])), 'FLRT'); for (const q of [-0.8, 0.8]) B.box('metal', x + q - 0.04, x + q + 0.04, H, H + 0.6, -2.4, -2.3, DARKM, 'FLR'); }
    if (Math.random() < 0.7) { const x = rand(-w / 2 + 0.6, w / 2 - 0.6); B.tube('metal', [x, H, -0.8], [x, H + rand(2.4, 4), -0.8], 0.025, DARKM, 4); for (let q = 0; q < 4; q++) B.box('metal', x - 0.45 + q * 0.06, x + 0.45 - q * 0.06, H + 1.7 + q * 0.2, H + 1.72 + q * 0.2, -0.81, -0.79, DARKM, 'FTD'); }
    function balc_(i, n) { return B.bp === 0 ? i === 0 || i === n - 1 : B.bp === 1 ? i % 2 === 1 : B.bp === 2 ? i > 0 && i < n - 1 : false; }
  }

  /* ---- Bir cadde parçası ---- */
  const sway = (m) => { const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.uniforms.uT2 = U.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT2;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
       float sw = uT2 * 1.6 + instanceMatrix[3].z * 0.7 + instanceMatrix[3].x; float hh = max(position.y, 0.0); transformed.x += (sin(sw) * 0.02 + sin(sw * 2.7 + position.z * 3.0) * 0.012) * hh * 0.6; transformed.z += cos(sw * 0.8) * 0.012 * hh * 0.6;
      #endif`); }; const k = m.customProgramCacheKey; m.customProgramCacheKey = () => k() + 'sway'; return m; };
  const instMat = {}; const getInst = (n) => instMat[n.replace('_lo', '')] ??= pm[n].map((o) => { const m = o.material.clone(); if (n.startsWith('poplar')) { m.side = THREE.DoubleSide; if (m.transparent || m.alphaTest || /lea/i.test(m.name)) { m.transparent = false; m.alphaTest = 0.45; m.depthWrite = true; } wetify(m, 0.3); sway(m); } else wetify(m, 0.7); return m; });
  function instances(g, n, list, cast = true) { if (!list.length) return; pm[n].forEach((o, i) => { const im = new THREE.InstancedMesh(o.geometry, getInst(n)[i], list.length); list.forEach((m, k) => im.setMatrixAt(k, new THREE.Matrix4().multiplyMatrices(m, o.matrixWorld))); im.castShadow = cast; im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); }); }

  const chunks = [];
  function makeChunk(ci) {
    const g = new THREE.Group(), det = new THREE.Group(), B = new Builder(), D = new Builder(), Q = CHUNK / 2;
    // yol
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute([-ROAD_HALF, h(Q), Q, ROAD_HALF, h(Q), Q, ROAD_HALF, h(-Q), -Q, -ROAD_HALF, h(-Q), -Q], 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); rg.setIndex([0, 1, 2, 0, 2, 3]); rg.computeVertexNormals();
    const road = new THREE.Mesh(rg, roadMats[ci % 2]); road.receiveShadow = true; g.add(road);
    // bordür + kaldırım (yokuşla aynı eğimde)
    const kh = 0.17;
    for (const s of [-1, 1]) {
      const X = (d) => s * (ROAD_HALF + d), q = (k, a, ya, b, yb, z0, z1, col) => { const A = [X(a), h(z0) + ya, z0], Bb = [X(b), h(z0) + yb, z0], Cc = [X(b), h(z1) + yb, z1], Dd = [X(a), h(z1) + ya, z1], u = [ya + Math.abs(a), -z0, yb + Math.abs(b), -z0, yb + Math.abs(b), -z1, ya + Math.abs(a), -z1]; if (s > 0) B.quad(k, A, Bb, Cc, Dd, u, col); else B.quad(k, Bb, A, Dd, Cc, [u[2], u[3], u[0], u[1], u[6], u[7], u[4], u[5]], col); };
      B.at(I4);
      for (let i = 0; i < CHUNK; i++) { const z0 = Q - i - 0.008, z1 = Q - i - 0.992, c = C(0xd6d0c4).multiplyScalar(rand(0.72, 1.02)); q('kerb', 0, -0.02, 0, kh - 0.03, z0, z1, c); q('kerb', 0, kh - 0.03, 0.035, kh, z0, z1, c); q('kerb', 0.035, kh, CURB, kh, z0, z1, c); }
      q('kerb', 0, -0.03, 0.02, kh - 0.05, Q, -Q, C(0x1a1815)); q('kerb', 0.02, kh - 0.05, CURB, kh - 0.012, Q, -Q, C(0x1a1815));
      for (let i = 0; i < 6; i++) q('pave', CURB, kh, CURB + SIDE_W + 0.6, kh, Q - i * 8, Q - (i + 1) * 8, C(0xffffff).multiplyScalar(rand(0.86, 1.05)));
      // binalar
      const n = Math.random() < 0.55 ? 4 : 3; let ws = Array.from({ length: n }, () => rand(1, 1.35)); const sum = ws.reduce((a, b) => a + b, 0); ws = ws.map((v) => v / sum * CHUNK); let z = Q;
      for (const w of ws) { B.bp = randi(0, 3); B.rs = randi(0, 2); building(B, D, s, z - w / 2, w); z -= w; }
    }
    // sokak eşyası
    const free = (s, z, r) => !busy.some(([S, Z]) => S === s && Math.abs(Z - z) < r);
    const L = { lamp: [], poplar: [], bench: [], hydrant: [], planter: [], utility: [], manhole: [], can0: [], carton: [], pot: [] };
    const pt = (n, x, z, ry = 0, sc = 1, y = kh) => L[n].push(mt(x, h(z) + y, z, sc, sc, sc, ry));
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      const z = Q - 4 - i * 8 + (s > 0 ? 2 : -1), x = s * (ROAD_HALF + CURB + 0.55);
      if (i % 2 === 0) pt('lamp', x - s * 0.05, z, s > 0 ? 0 : Math.PI);
      else { pt('poplar', x + s * 0.15, z, rand(0, 6.28), rand(0.72, 0.95), kh - 0.05); for (const [a, b, c, e] of [[-0.55, 0.55, 0.47, 0.55], [-0.55, 0.55, -0.55, -0.47], [0.47, 0.55, -0.55, 0.55], [-0.55, -0.47, -0.55, 0.55]]) { B.at(mt(x + s * 0.15, h(z) + kh, z)); B.box('kerb', a, b, -0.1, 0.07, c, e, C(0x9d978c), 'FLRTB'); } B.quad('pave', [-0.47, 0.03, 0.47], [0.47, 0.03, 0.47], [0.47, 0.03, -0.47], [-0.47, 0.03, -0.47], [0, 0, 0.9, 0, 0.9, 0.9, 0, 0.9], C(0x3b2d20)); }
      const zz = z - 4, xw = s * (FRONT - 0.42), r = Math.random();
      if (r < 0.18) pt('bench', s * (ROAD_HALF + CURB + 0.7), zz, s > 0 ? -Math.PI / 2 : Math.PI / 2); else if (r < 0.3) pt('hydrant', x, zz, rand(0, 6)); else if (r < 0.48) pt('planter', x + s * 0.1, zz, Math.PI / 2); else if (r < 0.6) pt('can0', x, zz, rand(0, 6), 0.8); else if (r < 0.7) pt('utility', x + s * 0.1, zz, -s * Math.PI / 2);
      if (free(s, zz + 2.5, 1.5)) if (Math.random() < 0.3) { pt('pot', xw + s * 0.02, zz + 2, rand(0, 6), 0.75); if (Math.random() < 0.6) pt('pot', xw + s * 0.02, zz + 2.7, rand(0, 6), 0.65); } else if (Math.random() < 0.2) { pt('carton', xw - s * 0.05, zz + 2.4, rand(-0.3, 0.3), 0.55); pt('carton', xw - s * 0.02, zz + 3.0, rand(-0.3, 0.3), 0.48); }
    }
    busy.length = 0;
    // trafik işaretleri: kaldırım kenarında, lamba ile ağaç arasında
    for (const [s, slot] of [[1, randi(0, 2)], [-1, randi(3, 5)]]) { const z = Q - 4 - slot * 8 + (s > 0 ? 2 : -1) - 2, x = s * (ROAD_HALF + CURB + 0.3), yb = h(z) + kh; B.at(mt(x, yb, z)); const POLE = C(0x9a9d9e), q = uvOf('traffic', randi(0, N_TRAFFIC - 1));
      B.tube('metal', [0, -0.1, 0], [0, 2.85, 0], 0.03, POLE, 7); face(B, 'signcut', -0.3, 0.3, 2.2, 2.8, 0.045, q); B.quad('signcut', [0.3, 2.2, 0.038], [-0.3, 2.2, 0.038], [-0.3, 2.8, 0.038], [0.3, 2.8, 0.038], [q[2], q[1], q[0], q[1], q[0], q[3], q[2], q[3]], C(0x000000)); for (const y of [2.38, 2.6]) D.at(mt(x, yb, z)), D.box('metal', -0.05, 0.05, y, y + 0.03, -0.035, 0.036, POLE, 'BLRTD'); }
    for (let i = 0; i < 2; i++) { const x = (randi(0, 4) - 2) * 2.4 + rand(-0.5, 0.5), z = rand(-Q + 2, Q - 2); L.manhole.push(new THREE.Matrix4().compose(new THREE.Vector3(x, h(z) - 0.012, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(TH, 0, 0)), new THREE.Vector3(1, 1, 1))); }
    const near = new THREE.Group(), away = new THREE.Group(); g.add(near, away);
    for (const n of ['lamp', 'poplar']) { if (!lite) instances(near, n, L[n]); instances(away, n + '_lo', L[n]); delete L[n]; }
    for (const n in L) instances(['bench', 'carton', 'pot', 'hydrant', 'utility', 'planter', 'can0'].includes(n) ? det : g, n, L[n], n !== 'manhole');
    // cadde üstü teller ve asılı armatür
    if (wires) { B.at(I4); for (const z of [rand(6, 16), rand(-18, -6)]) { let p = null; const y = h(z) + rand(8.4, 9.4), dz = rand(-1.5, 1.5); for (let i = 0; i <= 14; i++) { const t = i / 14 * 2 - 1, c = [t * FRONT, y - 1.1 * (1 - t * t), z + dz * t]; if (p) D.tube('metal', p, c, 0.014, DARKM, 3); p = c; } } }
    B.build(MAT, g, true, lite); D.build(MAT, det, true, lite); g.add(det);
    if (lite) det.traverse((o) => { o.castShadow = false; });
    g.userData = { z: Q + 30 - CHUNK * (ci + 1), det, near, away }; scene.add(g); chunks.push(g);
  }
  function place(g) { g.position.set(0, h(g.userData.z), g.userData.z); }

  /* ---- Uzak şehir silüeti ---- */
  const far = new THREE.Group(); { const B = new Builder(); B.at(I4); for (let i = 0; i < 70; i++) { const x = rand(-190, 190), d = rand(0, 60), w = rand(10, 26), H = rand(12, 46) + (Math.random() < 0.15 ? 40 : 0) - Math.abs(x) * 0.05; B.box('concrete', x - w / 2, x + w / 2, -60, H, -d - 10, -d, C(pick([0xb8ab98, 0x9a9a98, 0xc7b8a0])), 'FLRT'); } B.build(MAT, far, false); far.position.set(0, h(-300) - 4, -318); far.traverse((o) => { o.receiveShadow = false; }); scene.add(far); }

  let detail = 170;
  return {
    MAT, chunks, make: (i) => { makeChunk(i); place(chunks[chunks.length - 1]); }, count: NCH,
    scroll(d) { for (const g of chunks) { const u = g.userData; u.z += d; if (u.z - CHUNK / 2 > 30) u.z -= SPAN; place(g); const e = -(u.z + CHUNK / 2); u.det.visible = e < detail; u.near.visible = !lite && e < Math.min(detail, 60); u.away.visible = !u.near.visible; } },
    setDetail(v) { detail = v; },
  };
}
