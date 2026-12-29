import * as THREE from 'three';

/* =========================================================================
   YOKUŞ: SONUNA KADAR — sonsuz yokuş hayatta kalma oyunu
   ========================================================================= */

const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) { /* yok say */ } },
};
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
function fmt(t) {
  const ms = Math.max(0, Math.floor(t * 1000));
  const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60, r = ms % 1000;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(r).padStart(3, '0')}`;
}
function weighted(obj) {
  let sum = 0; for (const k in obj) sum += obj[k];
  let r = Math.random() * sum;
  for (const k in obj) { r -= obj[k]; if (r <= 0) return k; }
  return Object.keys(obj)[0];
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp(((n >> 8) & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

// Tabela dokuları çizilmeden önce Türkçe karakterli fontun yüklenmesini bekle
try {
  await Promise.race([
    Promise.all(['800 72px "Baloo 2"', '700 20px "Baloo 2"'].map((f) => document.fonts.load(f, 'İŞĞÇÖÜ'))),
    new Promise((r) => setTimeout(r, 3000)),
  ]);
} catch (e) { /* font yüklenemezse yedek font kullanılır */ }

const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const LOW = IS_TOUCH || Math.min(screen.width, screen.height) < 700;

/* ---------------- Dünya sabitleri ---------------- */
const LANES = 5, LANE_W = 2.4, ROAD_HALF = LANES * LANE_W / 2; // 6
const CURB = 0.3, SIDE_W = 3.3, FRONT = ROAD_HALF + CURB + SIDE_W; // bina cephesi 9.6
const SLOPE = 0.12, TH = Math.atan(SLOPE);
const SPAWN_Z = -125, DESPAWN_Z = 18;
const P_XMAX = ROAD_HALF - 0.5, P_ZMIN = -7, P_ZMAX = 3.5;
const P_HW = 0.32, P_HD = 0.3, P_H = 1.85;
const SPAN = 336;
const h = (z) => -z * SLOPE;
const laneX = (i) => (i - (LANES - 1) / 2) * LANE_W;
const laneOf = (x) => clamp(Math.round(x / LANE_W + (LANES - 1) / 2), 0, LANES - 1);

/* ---------------- Renderer / sahne ---------------- */
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOW ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
const MAX_ANI = Math.min(8, renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
const HAZE = new THREE.Color(0xf6dcc0);
scene.fog = new THREE.Fog(HAZE, 50, 150);
scene.background = HAZE;
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 700);

// Gökyüzü
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
    top: { value: new THREE.Color(0x2f86e0) },
    hor: { value: HAZE.clone() },
    sunDir: { value: new THREE.Vector3(-0.45, 0.32, -1).normalize() },
  },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; varying vec3 vP;
    void main(){
      vec3 d = normalize(vP);
      float y = clamp(d.y, 0.0, 1.0);
      vec3 c = mix(hor, top, pow(y, 0.55));
      float s = max(dot(d, sunDir), 0.0);
      c += vec3(1.0,0.9,0.7) * pow(s, 600.0) * 2.0 + vec3(1.0,0.75,0.45) * pow(s, 10.0) * 0.35;
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), skyMat);
sky.renderOrder = -10;
scene.add(sky);

// Işıklar
const hemi = new THREE.HemisphereLight(0xd6ebff, 0x9a7a5c, 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d6, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
const sc = sun.shadow.camera;
sc.left = -30; sc.right = 30; sc.top = 46; sc.bottom = -46; sc.near = 1; sc.far = 160;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
scene.add(sun); scene.add(sun.target);
const SUN_OFF = new THREE.Vector3(-22, 40, 16);
function placeSun() {
  sun.target.position.set(0, h(-30), -30);
  sun.position.copy(sun.target.position).add(SUN_OFF);
}
placeSun();

/* ---------------- Doku yardımcıları ---------------- */
function canvasTex(w, hgt, draw, repeat = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = hgt;
  const x = c.getContext('2d');
  draw(x, w, hgt);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = MAX_ANI;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
function noise(x, w, hgt, n, cols, size = 2) {
  for (let i = 0; i < n; i++) { x.fillStyle = pick(cols); x.fillRect(Math.random() * w, Math.random() * hgt, size, size); }
}

const roadTex = canvasTex(256, 1024, (x, w, hh) => {
  x.fillStyle = '#4a4d57'; x.fillRect(0, 0, w, hh);
  noise(x, w, hh, 9000, ['#42454e', '#53565f', '#3c3f48', '#5a5d66'], 2);
  x.globalAlpha = 0.18;
  for (let i = 0; i < 7; i++) { x.fillStyle = pick(['#2e3038', '#5e6069']); x.beginPath(); x.ellipse(rand(20, 236), rand(0, hh), rand(10, 40), rand(20, 70), 0, 0, 7); x.fill(); }
  x.globalAlpha = 0.5; x.strokeStyle = '#30323a'; x.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) { x.beginPath(); let px = rand(20, 236), py = rand(0, hh); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += rand(-10, 10); py += rand(4, 16); x.lineTo(px, py); } x.stroke(); }
  x.globalAlpha = 1;
  x.fillStyle = '#f4efe0';
  x.fillRect(5, 0, 5, hh); x.fillRect(w - 10, 0, 5, hh);
  for (let k = 1; k < LANES; k++) {
    const lx = (w * k) / LANES - 2;
    for (let d = 0; d < 4; d++) x.fillRect(lx, d * 256 + 40, 4, 110);
  }
}, true);
const ROAD_TILE = 24;
roadTex.repeat.set(1, 420 / ROAD_TILE);

const paveTex = canvasTex(128, 128, (x) => {
  x.fillStyle = '#b9aa95'; x.fillRect(0, 0, 128, 128);
  const cols = ['#d8cbb6', '#d2c3ab', '#ddd2bf', '#cdbea7'];
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    x.fillStyle = pick(cols); x.fillRect(i * 64 + 3, j * 64 + 3, 58, 58);
    noise(x, 0, 0, 0, cols);
  }
  noise(x, 128, 128, 500, ['#c4b59e', '#e2d8c6', '#b8a990'], 1);
}, true);
const PAVE_TILE = 1.2;
paveTex.repeat.set(SIDE_W / PAVE_TILE, 420 / PAVE_TILE);

const WALLS = ['#e98f6f', '#f1c76c', '#8ec7b8', '#dcd3c3', '#b7a4d8', '#f0a7a0', '#9dbbe0', '#efe6d2', '#c98d5d', '#a7c97a'];
const FACADES = WALLS.map((wall) => canvasTex(512, 512, (x) => {
  x.fillStyle = wall; x.fillRect(0, 0, 512, 512);
  noise(x, 512, 512, 2500, [shade(wall, -8), shade(wall, 8)], 2);
  const style = Math.random();
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const x0 = c * 128, y0 = r * 128;
    x.fillStyle = shade(wall, -45); x.fillRect(x0 + 26, y0 + 16, 76, 94);
    const g = x.createLinearGradient(0, y0 + 20, 0, y0 + 106);
    g.addColorStop(0, '#d3ecfb'); g.addColorStop(0.5, '#7fa9cc'); g.addColorStop(1, '#3f6188');
    x.fillStyle = g; x.fillRect(x0 + 30, y0 + 20, 68, 86);
    x.fillStyle = 'rgba(255,255,255,.28)';
    x.beginPath(); x.moveTo(x0 + 30, y0 + 70); x.lineTo(x0 + 70, y0 + 20); x.lineTo(x0 + 86, y0 + 20); x.lineTo(x0 + 30, y0 + 90); x.fill();
    if (Math.random() < 0.35) { x.fillStyle = pick(['#f3e3b3', '#e8b4a0', '#fff6e0', '#c9e2c4']); x.fillRect(x0 + 30, y0 + 20, 68, rand(18, 50)); }
    x.fillStyle = '#f7f3ea';
    x.fillRect(x0 + 62, y0 + 20, 4, 86);
    if (style > 0.5) x.fillRect(x0 + 30, y0 + 48, 68, 4);
    x.fillStyle = shade(wall, 35); x.fillRect(x0 + 22, y0 + 106, 84, 8);
    if (style < 0.3) { x.fillStyle = shade(wall, -30); x.fillRect(x0 + 18, y0 + 12, 92, 6); }
  }
  x.fillStyle = shade(wall, -22);
  for (let r = 0; r < 4; r++) x.fillRect(0, r * 128 + 124, 512, 4);
}, true));
const FAC_W = 12.8, FAC_H = 13.6;

const SHOPS = ['FIRIN', 'KAFE', 'ECZANE', 'BAKKAL', 'BERBER', 'KİTAPÇI', 'ÇİÇEKÇİ', 'MARKET', 'DÖNER', 'SİMİT', 'LOKANTA', 'TERZİ', 'ÇAY EVİ', 'KUAFÖR', 'OPTİK', 'BÜFE', 'PASTANE', 'MANAV'];
const SIGN_COLS = ['#e63946', '#1d3557', '#2a9d8f', '#f4a261', '#6a4c93', '#ff5a2c', '#118ab2', '#2b2d42', '#06d6a0', '#d62828'];
const signTex = SHOPS.map((name, i) => canvasTex(512, 128, (x) => {
  const bg = SIGN_COLS[i % SIGN_COLS.length];
  x.fillStyle = bg; x.fillRect(0, 0, 512, 128);
  x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(8, 8, 496, 112);
  x.fillStyle = '#fff'; x.font = '800 72px "Baloo 2", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(name, 256, 68, 470);
}));
const bladeTex = SHOPS.map((name, i) => canvasTex(256, 160, (x) => {
  const bg = SIGN_COLS[(i + 3) % SIGN_COLS.length];
  x.fillStyle = '#fffaf0'; x.fillRect(0, 0, 256, 160);
  x.fillStyle = bg; x.fillRect(8, 8, 240, 144);
  x.fillStyle = '#fff'; x.font = '800 52px "Baloo 2", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(name, 128, 84, 226);
}));
const awnTex = ['#e63946', '#2a9d8f', '#f4a261', '#118ab2', '#6a4c93', '#2b9348'].map((c) => canvasTex(64, 64, (x) => {
  x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64); x.fillStyle = c;
  for (let i = 0; i < 4; i++) x.fillRect(i * 16, 0, 8, 64);
}, true));
const shopTex = canvasTex(256, 160, (x) => {
  x.fillStyle = '#2b2d36'; x.fillRect(0, 0, 256, 160);
  const g = x.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, '#a8d4ef'); g.addColorStop(1, '#3b5d7c');
  x.fillStyle = g; x.fillRect(10, 14, 92, 136); x.fillRect(154, 14, 92, 136);
  x.fillStyle = '#5b3a24'; x.fillRect(110, 20, 38, 140);
  x.fillStyle = '#ffd23f'; x.fillRect(140, 86, 4, 8);
  for (let i = 0; i < 14; i++) { x.fillStyle = pick(['#ff6b6b', '#ffd93d', '#6bcB77', '#4d96ff', '#fff']); x.beginPath(); x.arc(rand(16, 96) + (i % 2 ? 144 : 0), rand(110, 140), rand(4, 9), 0, 7); x.fill(); }
  x.fillStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.moveTo(10, 90); x.lineTo(70, 14); x.lineTo(90, 14); x.lineTo(10, 120); x.fill();
}, true);
const cardTex = canvasTex(128, 128, (x) => {
  x.fillStyle = '#c99a5b'; x.fillRect(0, 0, 128, 128);
  noise(x, 128, 128, 600, ['#bf8f50', '#d4a768', '#b78545'], 2);
  x.fillStyle = '#e6d3a8'; x.fillRect(54, 0, 20, 128);
  x.strokeStyle = '#3b2a17'; x.lineWidth = 4;
  x.beginPath(); x.moveTo(18, 40); x.lineTo(18, 18); x.moveTo(10, 26); x.lineTo(18, 16); x.lineTo(26, 26); x.stroke();
  x.beginPath(); x.moveTo(36, 40); x.lineTo(36, 18); x.moveTo(28, 26); x.lineTo(36, 16); x.lineTo(44, 26); x.stroke();
  x.fillStyle = '#fff'; x.fillRect(82, 86, 38, 26); x.fillStyle = '#333'; for (let i = 0; i < 4; i++) x.fillRect(86, 90 + i * 5, 30, 2);
});
const cargoTex = canvasTex(512, 256, (x) => {
  x.fillStyle = '#f2f2ee'; x.fillRect(0, 0, 512, 256);
  x.fillStyle = '#dcdcd6'; for (let i = 0; i < 16; i++) x.fillRect(i * 32, 0, 3, 256);
  x.fillStyle = '#ff5a2c'; x.fillRect(0, 196, 512, 26);
  x.font = '800 88px "Baloo 2", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#1d1f2b'; x.fillText('HIZLI KARGO', 256, 100, 480);
});

/* ---------------- Malzeme / geometri ---------------- */
const MS = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.65, metalness: 0.04 }, o));
const MAT = {
  tire: MS(0x1b1b1f, { roughness: 0.9 }),
  rim: MS(0xcfd3d8, { metalness: 0.6, roughness: 0.3 }),
  glass: MS(0x22344a, { roughness: 0.12, metalness: 0.6 }),
  head: MS(0xfff4c4, { emissive: 0xfff1b0, emissiveIntensity: 0.9 }),
  tail: MS(0xd62828, { emissive: 0xaa1010, emissiveIntensity: 0.6 }),
  dark: MS(0x2a2c33),
  grey: MS(0x9aa0a8, { metalness: 0.3, roughness: 0.4 }),
  white: MS(0xf5f5f0),
  orange: MS(0xff6a1a),
  orangeD: MS(0xc9450a),
  card: MS(0xffffff, { map: cardTex, roughness: 0.9 }),
  cargo: MS(0xffffff, { map: cargoTex, roughness: 0.7 }),
  binG: MS(0x2f8f4e), binGD: MS(0x1f6a37),
  can: MS(0x8d949c, { metalness: 0.5, roughness: 0.35 }),
  ring: MS(0x33363d, { metalness: 0.3 }),
  terra: MS(0xc2643a), leaf: MS(0x3fa34d, { flatShading: true }), leaf2: MS(0x2e7d46, { flatShading: true }),
  road: MS(0xffffff, { map: roadTex, roughness: 0.92 }),
  pave: MS(0xffffff, { map: paveTex, roughness: 0.95 }),
  curb: MS(0xd9d6cf, { roughness: 0.9 }),
  roof: MS(0x77737a, { roughness: 0.95 }),
  cornice: MS(0xf3eee4, { roughness: 0.8 }),
  shopSide: MS(0x34363f),
  pole: MS(0x2f4a40, { metalness: 0.4, roughness: 0.5 }),
  lamp: MS(0xfff3c2, { emissive: 0xffe9a0, emissiveIntensity: 0.6 }),
  brick: MS(0xa4553a, { roughness: 0.95 }),
  trunk: MS(0x6b4a2f),
  hydrant: MS(0xd62828, { roughness: 0.4 }),
  metal: MS(0xb8bec6, { metalness: 0.7, roughness: 0.3 }),
  tank: MS(0x5d6670, { metalness: 0.4 }),
  ac: MS(0xe8e8e2),
};
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 18),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
  cone: new THREE.ConeGeometry(0.3, 0.8, 16),
  stripe: new THREE.CylinderGeometry(0.125, 0.17, 0.14, 16),
  sphere: new THREE.SphereGeometry(1, 16, 12),
  ico: new THREE.IcosahedronGeometry(1, 1),
};
function mk(geo, mat, sx, sy, sz, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true;
  return m;
}
function wheel(g, r, w, x, y, z) {
  const t = mk(G.cyl, MAT.tire, r, w, r, x, y, z); t.rotation.z = Math.PI / 2; g.add(t);
  const hub = mk(G.cyl8, MAT.rim, r * 0.55, w + 0.02, r * 0.55, x, y, z, false); hub.rotation.z = Math.PI / 2; g.add(hub);
}

/* ---------------- Yol ve kaldırımlar ---------------- */
const slopeG = new THREE.Group();
slopeG.rotation.x = TH;
scene.add(slopeG);
{
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 420), MAT.road);
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -150); road.receiveShadow = true;
  slopeG.add(road);
  for (const s of [-1, 1]) {
    const curb = mk(G.box, MAT.curb, CURB, 0.3, 420, s * (ROAD_HALF + CURB / 2), 0.15, -150, false);
    slopeG.add(curb);
    const pv = new THREE.Mesh(new THREE.BoxGeometry(SIDE_W, 0.26, 420), MAT.pave);
    pv.position.set(s * (ROAD_HALF + CURB + SIDE_W / 2), 0.13, -150); pv.receiveShadow = true;
    slopeG.add(pv);
    const under = mk(G.box, MAT.roof, 30, 1, 420, s * (FRONT + 15), -0.4, -150, false);
    slopeG.add(under);
  }
}

// Uzak siluet
{
  const t = canvasTex(1024, 256, (x) => {
    x.clearRect(0, 0, 1024, 256);
    const layers = [['rgba(160,175,205,.55)', 60, 200], ['rgba(130,150,190,.7)', 40, 150]];
    for (const [col, minH, maxH] of layers) {
      x.fillStyle = col; let px = 0;
      while (px < 1024) { const w = rand(30, 80), hh = rand(minH, maxH); x.fillRect(px, 256 - hh, w - 4, hh); if (Math.random() < 0.3) x.fillRect(px + w / 2 - 3, 256 - hh - 30, 6, 30); px += w; }
    }
    x.fillStyle = 'rgba(120,140,180,.8)'; x.fillRect(0, 236, 1024, 20);
  });
  const sk = new THREE.Mesh(new THREE.PlaneGeometry(520, 130), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false }));
  sk.position.set(0, h(-300) + 22, -320);
  sk.renderOrder = -5;
  scene.add(sk);
}

/* ---------------- Binalar ---------------- */
const buildings = [];
const movers = []; // kaldırım dekorları vb.
function makeBuilding(side, forceD) {
  const W = rand(9, 13), D = forceD || rand(10, 17);
  let H = rand(13, 34); if (Math.random() < 0.18) H = rand(38, 55);
  const g = new THREE.Group();
  const fi = randi(0, FACADES.length - 1);
  const tf = FACADES[fi].clone(); tf.needsUpdate = true; tf.repeat.set(D / FAC_W, (H + 6) / FAC_H);
  const ts = FACADES[fi].clone(); ts.needsUpdate = true; ts.repeat.set(W / FAC_W, (H + 6) / FAC_H);
  const mf = MS(0xffffff, { map: tf, roughness: 0.85 }), msd = MS(0xffffff, { map: ts, roughness: 0.85 });
  const mats = side > 0 ? [msd, mf, MAT.roof, MAT.roof, msd, msd] : [mf, msd, MAT.roof, MAT.roof, msd, msd];
  const main = new THREE.Mesh(G.box, mats);
  main.scale.set(W, H + 6, D); main.position.set(side * (W / 2), (H + 6) / 2 - 6, 0);
  main.castShadow = true; main.receiveShadow = true;
  g.add(main);
  // korniş
  g.add(mk(G.box, MAT.cornice, W + 0.5, 0.5, D + 0.5, side * (W / 2), H + 0.1, 0));
  // dükkan
  const shopH = 3.9;
  const st = shopTex.clone(); st.needsUpdate = true; st.repeat.set(Math.max(1, Math.round((D - 1.4) / 5)), 1); st.offset.y = 0; st.wrapT = THREE.ClampToEdgeWrapping; st.repeat.y = (shopH + 2) / shopH; st.offset.y = -2 / shopH;
  const shopMat = MS(0xffffff, { map: st, roughness: 0.3, metalness: 0.2 });
  const smats = side > 0 ? [MAT.shopSide, shopMat, MAT.shopSide, MAT.shopSide, MAT.shopSide, MAT.shopSide] : [shopMat, MAT.shopSide, MAT.shopSide, MAT.shopSide, MAT.shopSide, MAT.shopSide];
  const shop = new THREE.Mesh(G.box, smats);
  shop.scale.set(0.5, shopH + 2, D - 1.4); shop.position.set(-side * 0.2, (shopH - 2) / 2, 0); shop.receiveShadow = true;
  g.add(shop);
  const si = randi(0, SHOPS.length - 1);
  // tente
  const at = awnTex[randi(0, awnTex.length - 1)].clone(); at.needsUpdate = true; at.repeat.set((D - 1.8) / 1.2, 1);
  const awn = mk(G.box, MS(0xffffff, { map: at }), 1.25, 0.1, D - 1.8, -side * 0.6, shopH + 0.05, 0);
  awn.rotation.z = side * 0.38; g.add(awn);
  // düz tabela: alt kenarı tentenin duvardaki üst kenarından (shopH + 0.33) yukarıda başlar
  const sm = MS(0xffffff, { map: signTex[si], roughness: 0.5 });
  const smats2 = side > 0 ? [MAT.dark, sm, MAT.dark, MAT.dark, MAT.dark, MAT.dark] : [sm, MAT.dark, MAT.dark, MAT.dark, MAT.dark, MAT.dark];
  const sw = Math.min(D - 2.4, 7.5);
  const sign = new THREE.Mesh(G.box, smats2); sign.scale.set(0.16, sw / 4, sw); sign.position.set(-side * 0.12, shopH + 0.45 + sw / 8, 0);
  g.add(sign);
  // bayrak tabela (kameraya bakar): düz tabelanın üstünde, balkonların yanında ve hep binanın
  // yokuş aşağı ucunda durur; böylece komşu binanın tabelasıyla da yan yana gelmez
  if (Math.random() < 0.75) {
    const bm = MS(0xffffff, { map: bladeTex[randi(0, SHOPS.length - 1)], roughness: 0.5 });
    const blade = new THREE.Mesh(G.box, [MAT.dark, MAT.dark, MAT.dark, MAT.dark, bm, bm]);
    blade.scale.set(1.7, 1.06, 0.12); blade.position.set(-side * 1.15, shopH + rand(3.1, 3.9), rand(D * 0.275 + 0.4, D / 2 - 0.7));
    blade.castShadow = true; g.add(blade);
    g.add(mk(G.box, MAT.pole, 0.5, 0.06, 0.06, -side * 0.2, blade.position.y + 0.56, blade.position.z, false));
  }
  // balkonlar
  if (!LOW && Math.random() < 0.45 && H < 36) {
    const floors = Math.floor((H - 6) / 3.4);
    const bmat = MS(pick(['#f3eee4', '#d9d2c5', '#ffffff']));
    for (let k = 0; k < floors; k += 2) {
      const y = 7.2 + k * 3.4;
      g.add(mk(G.box, bmat, 1.0, 0.16, D * 0.55, -side * 0.5, y, 0));
      g.add(mk(G.box, MAT.dark, 0.05, 0.85, D * 0.55, -side * 0.98, y + 0.5, 0, false));
    }
  }
  // çatı detayları
  if (Math.random() < 0.7) {
    g.add(mk(G.cyl, MAT.tank, 1.0, 1.8, 1.0, side * rand(2, W - 2), H + 1.25, rand(-D / 4, D / 4)));
  }
  for (let i = 0; i < randi(0, 3); i++) g.add(mk(G.box, MAT.ac, rand(0.8, 1.6), 0.8, rand(0.8, 1.4), side * rand(1.5, W - 1.5), H + 0.75, rand(-D / 3, D / 3)));
  g.position.x = side * FRONT;
  g.userData = { D, side };
  scene.add(g);
  return g;
}
for (const side of [-1, 1]) {
  let z = 30;
  while (z > 30 - SPAN) {
    const remain = z - (30 - SPAN);
    let D = rand(10, 17);
    if (remain - D < 10) D = remain;
    const b = makeBuilding(side, D);
    b.position.z = z - D / 2;
    b.userData.z = b.position.z;
    buildings.push(b);
    z -= D + 0.0;
  }
}

/* ---------------- Kaldırım dekorları ---------------- */
function makeLamp(side) {
  const g = new THREE.Group();
  g.add(mk(G.cyl8, MAT.pole, 0.1, 6, 0.1, 0, 3.0, 0));
  g.add(mk(G.cyl8, MAT.pole, 0.2, 0.5, 0.2, 0, 0.25, 0));
  g.add(mk(G.box, MAT.pole, 1.5, 0.09, 0.09, -side * 0.72, 5.95, 0));
  g.add(mk(G.box, MAT.pole, 0.55, 0.16, 0.34, -side * 1.38, 5.86, 0));
  g.add(mk(G.box, MAT.lamp, 0.45, 0.05, 0.26, -side * 1.38, 5.76, 0, false));
  if (Math.random() < 0.5) {
    const fl = mk(G.box, MS(pick(['#e63946', '#ffd23f', '#2a9d8f'])), 0.04, 1.4, 0.7, -side * 0.1, 4.2, 0.36, true);
    g.add(fl);
  }
  return g;
}
function makeTree() {
  const g = new THREE.Group();
  g.add(mk(G.box, MAT.brick, 1.2, 0.55, 1.2, 0, 0.27, 0));
  g.add(mk(G.cyl8, MAT.trunk, 0.13, 2.4, 0.13, 0, 1.6, 0));
  const s = rand(0.8, 1.0); // taç, dükkân tentelerine değmeyecek genişlikte
  g.add(mk(G.ico, Math.random() < 0.5 ? MAT.leaf : MAT.leaf2, 1.3 * s, 1.15 * s, 1.3 * s, 0, 3.3, 0));
  g.add(mk(G.ico, MAT.leaf, 0.85 * s, 0.8 * s, 0.85 * s, 0.4, 4.1, 0.2));
  return g;
}
function makeHydrant() {
  const g = new THREE.Group();
  g.add(mk(G.cyl8, MAT.hydrant, 0.16, 0.6, 0.16, 0, 0.3, 0));
  g.add(mk(G.sphere, MAT.hydrant, 0.17, 0.14, 0.17, 0, 0.62, 0));
  g.add(mk(G.cyl8, MAT.hydrant, 0.07, 0.34, 0.07, 0, 0.4, 0, false)).rotation.z = Math.PI / 2;
  return g;
}
function makeBench(side) {
  const g = new THREE.Group();
  const wood = MS(0x9c6b3e);
  g.add(mk(G.box, wood, 0.5, 0.08, 1.8, 0, 0.48, 0));
  g.add(mk(G.box, wood, 0.08, 0.45, 1.8, side * 0.25, 0.78, 0));
  g.add(mk(G.box, MAT.dark, 0.45, 0.45, 0.08, 0, 0.23, -0.75));
  g.add(mk(G.box, MAT.dark, 0.45, 0.45, 0.08, 0, 0.23, 0.75));
  return g;
}
function makeKiosk() {
  const g = new THREE.Group();
  g.add(mk(G.box, MS(0x2a9d8f), 1.2, 2.0, 1.2, 0, 1.0, 0));
  g.add(mk(G.box, MS(0xffd23f), 1.4, 0.15, 1.4, 0, 2.1, 0));
  return g;
}
for (const side of [-1, 1]) {
  for (let z = 20, i = 0; z > 20 - SPAN; z -= 8, i++) {
    let o = null, x = side * (ROAD_HALF + CURB + 0.55);
    if (i % 3 === 0) o = makeLamp(side);
    else if (i % 3 === 1) { o = makeTree(); x = side * (ROAD_HALF + CURB + 0.65); }
    else {
      const r = Math.random();
      if (r < 0.3) { o = makeHydrant(); }
      else if (r < 0.6) { o = makeBench(side); x = side * (FRONT - 1.2); }
      else if (r < 0.75) { o = makeKiosk(); x = side * (FRONT - 1.3); }
    }
    if (!o) continue;
    o.position.set(x, 0, z + (side > 0 ? 4 : 0));
    o.userData.z = o.position.z;
    o.userData.yOff = 0.26;
    scene.add(o); movers.push(o);
  }
}
// Bayrak süsleri (caddenin üstünde)
function makeBunting() {
  const g = new THREE.Group();
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-FRONT, 13.5, 0), new THREE.Vector3(0, 11.2, 0), new THREE.Vector3(FRONT, 13.5, 0));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.03, 4), MAT.dark));
  const pos = [], col = [];
  const cols = [new THREE.Color(0xe63946), new THREE.Color(0xffd23f), new THREE.Color(0x2a9d8f), new THREE.Color(0xffffff), new THREE.Color(0x118ab2), new THREE.Color(0xff5a2c)];
  const N = 22;
  for (let i = 1; i < N; i++) {
    const p = curve.getPoint(i / N), q = curve.getPoint((i + 0.7) / N);
    pos.push(p.x, p.y, 0, q.x, q.y, 0, (p.x + q.x) / 2, (p.y + q.y) / 2 - 0.75, 0);
    const c = cols[i % cols.length]; for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const flags = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  flags.castShadow = true;
  g.add(flags);
  return g;
}
for (let i = 0; i < 3; i++) {
  const b = makeBunting(); b.position.z = -30 - i * (SPAN / 3); b.userData.z = b.position.z; b.userData.yOff = 0;
  scene.add(b); movers.push(b);
}

let dist = 0;
function updateScenery(d) {
  dist += d;
  roadTex.offset.y = (dist / ROAD_TILE) % 1;
  paveTex.offset.y = (dist / PAVE_TILE) % 1;
  for (const b of buildings) {
    b.userData.z += d;
    if (b.userData.z - b.userData.D / 2 > 32) b.userData.z -= SPAN;
    b.position.z = b.userData.z; b.position.y = h(b.userData.z);
  }
  for (const o of movers) {
    o.userData.z += d;
    if (o.userData.z > 24) o.userData.z -= SPAN;
    o.position.z = o.userData.z; o.position.y = h(o.userData.z) + o.userData.yOff;
  }
}

/* ---------------- Oyuncu ---------------- */
const player = (() => {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const skin = MS(0xf1c27d), hood = MS(0xff5a2c), pants = MS(0x2f4b8a), shoe = MS(0xffffff), cap = MS(0xffd23f), pack = MS(0x2ec27e);
  const cap1 = new THREE.CapsuleGeometry(1, 1, 4, 10);
  const torso = mk(cap1, hood, 0.27, 0.24, 0.22, 0, 1.33, 0); body.add(torso);
  body.add(mk(G.sphere, skin, 0.21, 0.23, 0.21, 0, 1.86, 0));
  body.add(mk(G.sphere, cap, 0.225, 0.14, 0.225, 0, 1.95, 0));
  body.add(mk(G.box, cap, 0.3, 0.04, 0.22, 0, 1.92, -0.25));
  body.add(mk(G.box, pack, 0.42, 0.5, 0.2, 0, 1.4, 0.27));
  body.add(mk(G.box, MS(0x1f8a56), 0.3, 0.18, 0.06, 0, 1.28, 0.38));
  const limbs = {};
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * 0.13, 0.95, 0); body.add(leg);
    leg.add(mk(cap1, pants, 0.1, 0.28, 0.1, 0, -0.4, 0));
    leg.add(mk(G.box, shoe, 0.17, 0.12, 0.3, 0, -0.84, -0.05));
    const arm = new THREE.Group(); arm.position.set(s * 0.37, 1.58, 0); body.add(arm);
    arm.add(mk(cap1, hood, 0.08, 0.2, 0.08, 0, -0.27, 0));
    arm.add(mk(G.sphere, skin, 0.08, 0.08, 0.08, 0, -0.56, 0));
    limbs[s] = { leg, arm };
  }
  scene.add(g);
  return { g, body, limbs, x: 0, z: 0, vx: 0, vz: 0, phase: 0, y: 0, vy: 0, spin: 0, dead: false };
})();

/* ---------------- Engeller ---------------- */
const CAR_COLS = [0xe63946, 0x1d6fd6, 0xf4f1de, 0x2a9d8f, 0xffb703, 0x8338ec, 0x222831, 0xfb8500, 0x8ecae6, 0x06d6a0];
function buildCar() {
  const g = new THREE.Group();
  const body = MS(pick(CAR_COLS), { roughness: 0.3, metalness: 0.35 });
  g.add(mk(G.box, body, 1.9, 0.62, 4.0, 0, 0.66, 0));
  g.add(mk(G.box, MAT.glass, 1.66, 0.56, 2.0, 0, 1.24, -0.2));
  g.add(mk(G.box, body, 1.7, 0.1, 1.75, 0, 1.55, -0.25));
  for (const sx of [-1, 1]) for (const sz of [-1.3, 1.3]) wheel(g, 0.36, 0.28, sx * 0.88, 0.36, sz);
  for (const s of [-1, 1]) {
    g.add(mk(G.box, MAT.head, 0.42, 0.16, 0.06, s * 0.6, 0.78, 2.01, false));
    g.add(mk(G.box, MAT.tail, 0.38, 0.14, 0.06, s * 0.62, 0.8, -2.01, false));
  }
  g.add(mk(G.box, MAT.dark, 0.8, 0.18, 0.05, 0, 0.72, 2.01, false));
  g.add(mk(G.box, MAT.grey, 1.94, 0.16, 0.22, 0, 0.36, 2.02, false));
  g.add(mk(G.box, MAT.white, 0.5, 0.13, 0.04, 0, 0.47, 2.14, false));
  g.userData.recolor = (c) => body.color.setHex(c);
  return g;
}
function buildVan() {
  const g = new THREE.Group();
  const body = MS(0xffc93c, { roughness: 0.35, metalness: 0.25 });
  g.add(mk(G.box, body, 2.0, 1.85, 4.8, 0, 1.25, 0));
  g.add(mk(G.box, MAT.glass, 2.03, 0.6, 3.4, 0, 1.68, -0.35, false));
  g.add(mk(G.box, MAT.glass, 1.8, 0.72, 0.05, 0, 1.62, 2.41, false));
  const stripe = MS(0x1d1f2b);
  g.add(mk(G.box, stripe, 2.04, 0.16, 4.82, 0, 1.05, 0, false));
  for (const sx of [-1, 1]) for (const sz of [-1.6, 1.6]) wheel(g, 0.4, 0.3, sx * 0.92, 0.4, sz);
  for (const s of [-1, 1]) g.add(mk(G.box, MAT.head, 0.42, 0.2, 0.06, s * 0.65, 0.75, 2.41, false));
  g.add(mk(G.box, MAT.grey, 2.04, 0.2, 0.22, 0, 0.42, 2.42, false));
  g.add(mk(G.box, MAT.dark, 0.8, 0.12, 2.4, 0, 2.23, -0.3));
  g.userData.recolor = (c) => body.color.setHex(c);
  return g;
}
function buildTruck() {
  const g = new THREE.Group();
  const cab = MS(pick([0xd62828, 0x1d6fd6, 0x2a9d8f, 0xf4f1de]), { roughness: 0.35, metalness: 0.3 });
  g.add(mk(G.box, MAT.dark, 2.0, 0.4, 7.4, 0, 0.62, 0));
  g.add(mk(G.box, cab, 2.3, 2.1, 2.0, 0, 1.55, 2.7));
  g.add(mk(G.box, MAT.glass, 2.0, 0.8, 0.05, 0, 1.95, 3.71, false));
  const cargo = new THREE.Mesh(G.box, [MAT.cargo, MAT.cargo, MAT.white, MAT.white, MAT.white, MAT.white]);
  cargo.scale.set(2.4, 2.9, 5.4); cargo.position.set(0, 2.25, -1.0); cargo.castShadow = true; cargo.receiveShadow = true;
  g.add(cargo);
  for (const sx of [-1, 1]) for (const sz of [2.6, -0.8, -2.8]) wheel(g, 0.5, 0.34, sx * 1.0, 0.5, sz);
  for (const s of [-1, 1]) g.add(mk(G.box, MAT.head, 0.4, 0.2, 0.06, s * 0.78, 0.95, 3.71, false));
  g.add(mk(G.box, MAT.grey, 2.36, 0.25, 0.25, 0, 0.55, 3.72, false));
  g.userData.recolor = (c) => cab.color.setHex(c);
  return g;
}
function buildCone() {
  const g = new THREE.Group();
  g.add(mk(G.box, MAT.orangeD, 0.7, 0.08, 0.7, 0, 0.04, 0));
  g.add(mk(G.cone, MAT.orange, 1, 1, 1, 0, 0.48, 0));
  g.add(mk(G.stripe, MAT.white, 1.04, 1, 1.04, 0, 0.5, 0, false));
  return g;
}
function buildCardboard(s) {
  const g = new THREE.Group();
  const b = mk(G.box, MAT.card, s[0], s[1], s[2], 0, s[1] / 2, 0); b.rotation.y = rand(-0.25, 0.25);
  g.add(b);
  return g;
}
function buildBin() {
  const g = new THREE.Group();
  if (Math.random() < 0.55) {
    g.add(mk(G.box, MAT.binG, 0.9, 1.08, 0.85, 0, 0.62, 0));
    g.add(mk(G.box, MAT.binGD, 0.98, 0.1, 0.95, 0, 1.2, 0));
    wheel(g, 0.1, 0.08, -0.4, 0.1, 0.35); wheel(g, 0.1, 0.08, 0.4, 0.1, 0.35);
  } else {
    g.add(mk(G.cyl, MAT.can, 0.43, 1.05, 0.43, 0, 0.53, 0));
    g.add(mk(G.sphere, MAT.can, 0.45, 0.14, 0.45, 0, 1.06, 0));
    g.add(mk(G.box, MAT.dark, 0.3, 0.06, 0.06, 0, 1.2, 0, false));
  }
  return g;
}
const BARREL_COLS = [0xd62828, 0x1d6fd6, 0xffb703, 0x2a9d8f];
function barrelMesh() {
  const g = new THREE.Group();
  const m = MS(pick(BARREL_COLS), { roughness: 0.4, metalness: 0.3 });
  g.add(mk(G.cyl, m, 0.45, 1.15, 0.45, 0, 0, 0));
  g.add(mk(G.cyl, MAT.ring, 0.465, 0.06, 0.465, 0, -0.28, 0, false));
  g.add(mk(G.cyl, MAT.ring, 0.465, 0.06, 0.465, 0, 0.28, 0, false));
  g.add(mk(G.box, MS(0xffd23f), 0.3, 0.3, 0.04, 0, 0.0, 0.45, false));
  g.userData.recolor = (c) => m.color.setHex(c);
  return g;
}
function buildBarrel() { const g = new THREE.Group(); const b = barrelMesh(); b.position.y = 0.58; g.add(b); g.userData.recolor = b.userData.recolor; return g; }
function buildRoll() {
  const g = new THREE.Group(); const spin = new THREE.Group(); spin.position.y = 0.46; g.add(spin);
  const b = barrelMesh(); b.rotation.z = Math.PI / 2; spin.add(b);
  g.userData.spin = spin; g.userData.recolor = b.userData.recolor; return g;
}
function buildPot() {
  const g = new THREE.Group();
  g.add(mk(new THREE.CylinderGeometry(0.42, 0.3, 0.7, 14), MAT.terra, 1, 1, 1, 0, 0.35, 0));
  g.add(mk(G.ico, MAT.leaf, 0.55, 0.5, 0.55, 0, 0.9, 0));
  g.add(mk(G.sphere, MS(0xff6b9d), 0.12, 0.12, 0.12, 0.25, 1.2, 0.1, false));
  return g;
}
function buildAC() {
  const g = new THREE.Group();
  g.add(mk(G.box, MAT.ac, 1.1, 0.75, 0.55, 0, 0.375, 0));
  const fan = mk(G.cyl, MAT.dark, 0.26, 0.05, 0.26, 0.18, 0.4, 0.28, false); fan.rotation.x = Math.PI / 2; g.add(fan);
  return g;
}
function buildSuitcase() {
  const g = new THREE.Group();
  g.add(mk(G.box, MS(pick([0x8338ec, 0xe63946, 0x118ab2])), 0.95, 0.7, 0.4, 0, 0.35, 0));
  g.add(mk(G.box, MAT.dark, 0.35, 0.12, 0.08, 0, 0.76, 0, false));
  return g;
}

const TYPES = {
  cone:   { kind: 'static', w: 0.7, l: 0.7, h: 0.9, build: buildCone },
  box:    { kind: 'static', w: 1.05, l: 1.05, h: 0.9, build: () => buildCardboard([1.0, 0.9, 1.0]) },
  bigbox: { kind: 'static', w: 1.85, l: 1.7, h: 1.6, build: () => buildCardboard([1.8, 1.6, 1.6]) },
  bin:    { kind: 'static', w: 1.0, l: 0.95, h: 1.25, build: buildBin },
  barrel: { kind: 'static', w: 0.9, l: 0.9, h: 1.2, build: buildBarrel, colors: BARREL_COLS },
  roll:   { kind: 'roll', w: 1.25, l: 0.92, h: 0.92, rel: [6, 10], build: buildRoll, colors: BARREL_COLS },
  car:    { kind: 'vehicle', w: 1.9, l: 4.1, h: 1.6, rel: [7, 13], build: buildCar, colors: CAR_COLS },
  weave:  { kind: 'vehicle', w: 1.9, l: 4.1, h: 1.6, rel: [6, 10], build: buildCar, colors: CAR_COLS, pool: 'car' },
  van:    { kind: 'vehicle', w: 2.0, l: 4.9, h: 2.3, rel: [5, 10], build: buildVan, colors: [0xffc93c, 0xf4f4f4, 0x3a7bd5, 0xffc93c] },
  truck:  { kind: 'vehicle', w: 2.4, l: 7.6, h: 3.7, rel: [3, 7], build: buildTruck, colors: [0xd62828, 0x1d6fd6, 0x2a9d8f, 0xf4f1de] },
  fbox:   { kind: 'fall', w: 1.05, l: 1.05, h: 0.9, build: () => buildCardboard([1.0, 0.9, 1.0]) },
  pot:    { kind: 'fall', w: 0.9, l: 0.9, h: 1.2, build: buildPot },
  ac:     { kind: 'fall', w: 1.15, l: 0.7, h: 0.8, build: buildAC },
  case:   { kind: 'fall', w: 1.0, l: 0.6, h: 0.85, build: buildSuitcase },
};
const pools = {};
function acquire(key) {
  const def = TYPES[key]; const pk = def.pool || key;
  const p = pools[pk] || (pools[pk] = []);
  let m = p.pop();
  if (!m) { m = def.build(); m.userData.poolKey = pk; }
  if (def.colors && m.userData.recolor) m.userData.recolor(pick(def.colors));
  m.visible = true; m.rotation.set(0, 0, 0);
  scene.add(m);
  return m;
}
function release(m) { scene.remove(m); (pools[m.userData.poolKey] || (pools[m.userData.poolKey] = [])).push(m); }

// Düşme uyarı halkası
const markerGeo = new THREE.RingGeometry(0.55, 0.78, 28);
const markerFill = new THREE.CircleGeometry(0.55, 24);
const markerPool = [];
function getMarker() {
  let m = markerPool.pop();
  if (!m) {
    m = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.9, depthWrite: false });
    const fillMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.25, depthWrite: false });
    const r = new THREE.Mesh(markerGeo, ringMat), f = new THREE.Mesh(markerFill, fillMat);
    m.add(r, f); m.rotation.x = -Math.PI / 2 + TH; m.userData.mats = [ringMat, fillMat];
  }
  scene.add(m); return m;
}
function dropMarker(m) { scene.remove(m); markerPool.push(m); }

let obstacles = [];

/* ---------- Adil üretim: zaman-şerit doluluk ızgarası ---------- */
const SL = 0.3, NS = 60; // 18 sn ufuk
const LANE_ALL = (1 << LANES) - 1;
function laneMaskFor(o) {
  let m = 0;
  const x = o.weave ? o.weave.xb : o.x;
  for (let i = 0; i < LANES; i++) if (Math.abs(x - laneX(i)) < o.w / 2 + P_HW + 0.15) m |= 1 << i;
  return m;
}
function addOcc(occ, o) {
  const zf = o.z + o.l / 2, zr = o.z - o.l / 2, mg = P_HD + 0.35;
  const t2 = (mg - zr) / o.v; if (t2 < 0) return;
  const t1 = Math.max(0, (-mg - zf) / o.v);
  const k1 = Math.floor(t1 / SL), k2 = Math.min(NS - 1, Math.floor(t2 / SL));
  const mask = laneMaskFor(o);
  for (let k = k1; k <= k2; k++) occ[k] |= mask;
}
function solvable(cands) {
  const occ = new Uint8Array(NS);
  for (const o of obstacles) if (!o.done) addOcc(occ, o);
  for (const c of cands) addOcc(occ, c);
  let R = (1 << laneOf(player.x)) & ~occ[0];
  if (!R) R = LANE_ALL & ~occ[0];
  if (!R) R = LANE_ALL;
  for (let k = 1; k < NS; k++) {
    // Şeritte kalmak: şerit k'da da boş olmalı. Komşuya geçmek: hedef şerit hem k-1 hem k'da,
    // çıkılan şerit de k'da boş olmalı (geçiş anında iki şeridi birden kullanır).
    const free = LANE_ALL & ~occ[k], prevFree = LANE_ALL & ~occ[k - 1];
    const base = R & free;
    R = base | (((base << 1) | (base >> 1)) & free & prevFree);
    if (!R) return false;
  }
  return true;
}
function lanesTouched(o) {
  const xs = o.weave ? [o.weave.xa, o.weave.xb] : [o.x];
  let m = 0;
  for (const x of xs) for (let i = 0; i < LANES; i++) if (Math.abs(x - laneX(i)) < o.w / 2 + 0.6) m |= 1 << i;
  return m;
}
function noOverlap(c, others) {
  const mc = lanesTouched(c);
  for (const o of others) {
    if (o.done || !(lanesTouched(o) & mc)) continue;
    const [a, b] = c.z < o.z ? [c, o] : [o, c]; // a arkada (daha uzakta)
    const gap = (b.z - b.l / 2) - (a.z + a.l / 2) - 1.2;
    if (gap < 0) return false;
    if (a.v > b.v) {
      const tc = gap / (a.v - b.v);
      if (b.z + b.v * tc < DESPAWN_Z + 4) return false;
    }
  }
  return true;
}

/* ---------------- Zorluk ---------------- */
function levelAt(t) { return t < 10 ? 1 : t < 30 ? 2 : t < 60 ? 3 : t < 90 ? 4 : 5; }
function groundSpeed(t) { return Math.min(50, 16 + Math.min(t, 90) * 0.25 + Math.max(0, t - 90) * 0.06); }
function spawnInterval(t) {
  if (t < 10) return 1.25;
  if (t < 30) return lerp(1.0, 0.8, (t - 10) / 20);
  if (t < 60) return lerp(0.75, 0.62, (t - 30) / 30);
  if (t < 90) return lerp(0.58, 0.48, (t - 60) / 30);
  return Math.max(0.3, 0.45 - (t - 90) * 0.0015);
}
const COUNTS = { 1: [1, 1], 2: [1, 2], 3: [1, 2], 4: [2, 3], 5: [2, 3] };
const WEIGHTS = {
  1: { cone: 3, box: 3, bin: 2, barrel: 1.5, car: 2.2 },
  2: { cone: 2, box: 2, bigbox: 2, bin: 1.5, barrel: 2, car: 3.5, van: 1.5 },
  3: { cone: 1.4, box: 1.4, bigbox: 1.8, bin: 1.2, barrel: 1.4, car: 3.5, van: 2, truck: 2, roll: 2, fall: 2.3 },
  4: { cone: 1, box: 1.1, bigbox: 1.4, bin: 1, barrel: 1.1, car: 3.5, van: 2, truck: 2.5, roll: 2.2, fall: 2.5, weave: 2.4 },
  5: { cone: 1, box: 1, bigbox: 1.4, bin: 0.8, barrel: 1, car: 4, van: 2.5, truck: 3, roll: 2.8, fall: 3, weave: 3 },
};
const PATTERN_CHANCE = { 1: 0, 2: 0, 3: 0.12, 4: 0.35, 5: 0.45 };

/* ---------------- Oyun durumu ---------------- */
const G_ = {
  state: 'loading', t: 0, S: 16, flow: 1, spawnT: 0, level: 1, shake: 0, timeScale: 1,
  best: parseFloat(store.get('yokus_best', '0')) || 0,
  last: parseFloat(store.get('yokus_last', '-1')),
  games: parseInt(store.get('yokus_games', '0'), 10) || 0,
  recFlag: false, crashT: 0, overAt: 0, menuT: 0, hintT: 0,
};

function makeCand(key, lane, zOff = 0) {
  const def = TYPES[key];
  const t = G_.t, S = G_.S;
  const relMul = 1 + Math.min(t, 150) / 100;
  const c = { key, kind: def.kind, w: def.w, l: def.l, h: def.h, lane, x: laneX(lane), y: 0, z: SPAWN_Z - def.l / 2 + zOff, v: S, weave: null };
  if (def.kind === 'static') { c.x += rand(-0.18, 0.18); c.z += rand(-3, 3); }
  if (def.rel) c.v = S + rand(def.rel[0], def.rel[1]) * relMul;
  if (key === 'weave') {
    const to = lane + (lane === 0 ? 1 : lane === LANES - 1 ? -1 : pick([-1, 1]));
    c.weave = { xa: laneX(lane), xb: laneX(to), zc: rand(-62, -40) };
    c.lane = to;
  }
  return c;
}
function makeFallCand(lane) {
  const key = pick(['fbox', 'pot', 'ac', 'case']);
  const def = TYPES[key];
  const S = G_.S, drop = 20, g = 34;
  const tf = Math.sqrt((2 * drop) / g);
  const landZ = -rand(26, 48);
  return { key, kind: 'fall', w: def.w, l: def.l, h: def.h, lane, x: laneX(lane) + rand(-0.15, 0.15), y: drop, z: landZ - S * tf, v: S, weave: null, vy: 0, g, tf };
}
function commit(c) {
  const o = c; o.mesh = acquire(c.key); o.passed = false; o.done = false; o.bounces = 0;
  if (o.kind === 'fall') { o.marker = getMarker(); o.falling = true; o.fallT = 0; Sfx.fall(o.tf); }
  if (o.weave) o.x = o.weave.xa;
  obstacles.push(o);
  syncObstacle(o, 0);
}
function tryCands(cands) {
  for (const c of cands) if (c.lane < 0 || c.lane >= LANES) return false;
  const all = obstacles.slice();
  for (const c of cands) { if (!noOverlap(c, all)) return false; all.push(c); }
  if (G_.state === 'playing' && !solvable(cands)) return false;
  cands.forEach(commit);
  return true;
}
function shuffledLanes(exclude) {
  const a = []; for (let i = 0; i < LANES; i++) if (!exclude || !exclude.includes(i)) a.push(i);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function spawnOne(key, excludeLanes) {
  for (const lane of shuffledLanes(excludeLanes)) {
    const c = key === 'fall' ? makeFallCand(lane) : makeCand(key, lane);
    if (tryCands([c])) return true;
  }
  return false;
}
const PATTERNS = [
  // üç kutudan duvar (bir boşluk her zaman kalır)
  (b) => [0, 1, 2].map((i) => makeCand(pick(['box', 'cone', 'barrel', 'bin']), b + i)),
  // konvoy: aynı şeritte iki araba
  (b) => { const a = makeCand('car', b); const c2 = makeCand('car', b, -9); c2.v = a.v; return [a, c2]; },
  // kamyon ve yanında koniler
  (b) => [makeCand('truck', b), makeCand('cone', b - 1, -6), makeCand('cone', b + 1, -6)],
  // zikzak
  (b) => [makeCand('box', 0), makeCand('barrel', 2), makeCand('bin', 4), makeCand('cone', 1, -15), makeCand('cone', 3, -15)],
  // varil yağmuru
  (b) => { const a = makeCand('roll', b), c2 = makeCand('roll', (b + 2) % LANES, -10); c2.v = a.v; return [a, c2]; },
  // yan yana arabalar
  (b) => { const a = makeCand('car', b), c2 = makeCand('van', b + 2); c2.v = a.v; return [a, c2]; },
];
function spawnTick() {
  const lvl = G_.level;
  if (obstacles.length > 46) return;
  if (G_.state === 'playing' && Math.random() < PATTERN_CHANCE[lvl]) {
    for (let tries = 0; tries < 3; tries++) {
      const p = pick(PATTERNS); const base = randi(0, LANES - 1);
      if (tryCands(p(base))) return;
    }
  }
  const [mn, mx] = COUNTS[lvl];
  const n = randi(mn, mx);
  for (let i = 0; i < n; i++) {
    const key = weighted(WEIGHTS[lvl]);
    spawnOne(key, G_.state === 'menu' ? [2] : null);
  }
}

function syncObstacle(o, dt) {
  const m = o.mesh;
  let pitch = TH, yaw = 0;
  if (o.weave) {
    const s = clamp((o.z - (o.weave.zc - 10)) / 20, 0, 1);
    o.x = lerp(o.weave.xa, o.weave.xb, smooth(s));
    yaw = Math.sign(o.weave.xb - o.weave.xa) * Math.sin(s * Math.PI) * 0.3;
  }
  m.position.set(o.x, h(o.z) + o.y, o.z);
  m.rotation.set(pitch, yaw, 0);
  if (o.kind === 'roll' && m.userData.spin) m.userData.spin.rotation.x += (o.v * dt) / 0.46;
  if (o.kind === 'fall' && o.falling) { m.rotation.y = o.fallT * 4; m.rotation.z = Math.sin(o.fallT * 9) * 0.25; }
  if (o.marker) {
    const k = o.falling ? clamp(o.fallT / o.tf, 0, 1) : 1;
    o.marker.position.set(o.x, h(o.z) + 0.04, o.z);
    const s = lerp(1.9, 1.0, k) * (o.w / 1.0);
    o.marker.scale.set(s, s, s);
    o.marker.userData.mats[0].opacity = 0.55 + 0.4 * Math.abs(Math.sin(o.fallT * 12));
  }
}

function updateObstacles(dt) {
  const f = G_.flow;
  for (const o of obstacles) {
    o.z += o.v * dt * f;
    if (o.kind === 'fall' && o.falling) {
      o.fallT += dt * f;
      o.vy -= o.g * dt * f; o.y += o.vy * dt * f;
      if (o.y <= 0) {
        o.y = 0; o.falling = false;
        if (o.marker) { dropMarker(o.marker); o.marker = null; }
        const d = Math.hypot(o.x - player.x, o.z - player.z);
        Sfx.thud(clamp(1 - d / 60, 0.15, 1));
        dust(o.x, o.z, 8, 0xd9c6a5);
        addShake(clamp(0.5 - d / 80, 0.05, 0.45));
        o.vy = 4.5; o.bounce = true;
      }
    } else if (o.kind === 'fall' && o.bounce) {
      o.vy -= o.g * dt * f; o.y += o.vy * dt * f;
      if (o.y <= 0) { o.y = 0; o.bounce = false; o.vy = 0; }
    }
    syncObstacle(o, dt * f);
    if (!o.passed && o.z - o.l / 2 > player.z && G_.state === 'playing') {
      o.passed = true;
      const dx = Math.abs(o.x - player.x);
      if (o.kind === 'vehicle' || o.kind === 'roll') {
        if (dx < 4.5) Sfx.whoosh(clamp(1 - dx / 5, 0.2, 1) * (o.key === 'truck' ? 1.3 : 1));
        if (o.key === 'truck' && dx < 4) addShake(0.18);
      }
    }
    if (o.z - o.l / 2 > DESPAWN_Z) o.done = true;
  }
  if (obstacles.some((o) => o.done)) {
    obstacles = obstacles.filter((o) => {
      if (o.done) { release(o.mesh); if (o.marker) dropMarker(o.marker); }
      return !o.done;
    });
  }
}

function checkCollision() {
  for (const o of obstacles) {
    if (o.y > P_H - 0.15) continue;
    const hw = (o.w / 2) * 0.86, hd = (o.l / 2) * 0.9;
    if (Math.abs(o.x - player.x) < hw + P_HW && Math.abs(o.z - player.z) < hd + P_HD) return o;
  }
  return null;
}

/* ---------------- Parçacıklar ---------------- */
const parts = [];
const dustGeo = new THREE.IcosahedronGeometry(1, 0);
function dust(x, z, n, color, power = 1) {
  for (let i = 0; i < n; i++) {
    let p = parts.find((q) => !q.alive);
    if (!p) {
      if (parts.length > 90) return;
      const m = new THREE.Mesh(dustGeo, new THREE.MeshStandardMaterial({ color, transparent: true, roughness: 1, flatShading: true }));
      p = { m }; parts.push(p);
    }
    p.alive = true; p.m.material.color.setHex(color); p.m.material.opacity = 0.9;
    p.x = x + rand(-0.5, 0.5); p.z = z + rand(-0.5, 0.5); p.y = rand(0.1, 0.6);
    p.vx = rand(-3, 3) * power; p.vz = rand(-2, 4) * power; p.vy = rand(2, 6) * power;
    p.life = p.max = rand(0.5, 1.0); p.s = rand(0.15, 0.35) * (power > 1 ? 0.8 : 1.3);
    p.solid = power > 1;
    scene.add(p.m);
  }
}
function updateParts(dt) {
  for (const p of parts) {
    if (!p.alive) continue;
    p.life -= dt;
    if (p.life <= 0) { p.alive = false; scene.remove(p.m); continue; }
    p.vy -= (p.solid ? 18 : 4) * dt; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += (p.vz + G_.S * G_.flow * 0.6) * dt;
    const k = p.life / p.max;
    p.m.position.set(p.x, h(p.z) + p.y, p.z);
    const s = p.solid ? p.s : p.s * (1 + (1 - k) * 2.2);
    p.m.scale.set(s, s, s);
    p.m.rotation.x += dt * 5; p.m.rotation.y += dt * 3;
    p.m.material.opacity = p.solid ? Math.min(1, k * 2) : 0.75 * k;
  }
}
function clearParts() { for (const p of parts) { if (p.alive) { p.alive = false; scene.remove(p.m); } } }

/* ---------------- Ses ---------------- */
const Sfx = (() => {
  let ctx = null, master, sfx, amb, mus, noiseBuf, engG, engO1, engO2, engF, musTimer = null, step = 0, nextT = 0;
  let soundOn = store.get('yokus_sound', '1') === '1';
  let musicOn = store.get('yokus_music', '1') === '1';
  let ambT = 3, birdT = 2;
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.85;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);
    sfx = ctx.createGain(); sfx.connect(master);
    amb = ctx.createGain(); amb.connect(master);
    mus = ctx.createGain(); mus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; d[i] = w; }
    // şehir uğultusu (kahverengi gürültü)
    const brown = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const bd = brown.getChannelData(0);
    for (let i = 0; i < bd.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.2; }
    const src = ctx.createBufferSource(); src.buffer = brown; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    const ag = ctx.createGain(); ag.gain.value = 0.5;
    src.connect(lp); lp.connect(ag); ag.connect(amb); src.start();
    // motor
    engO1 = ctx.createOscillator(); engO1.type = 'sawtooth'; engO1.frequency.value = 55;
    engO2 = ctx.createOscillator(); engO2.type = 'square'; engO2.frequency.value = 27.7;
    engF = ctx.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 320; engF.Q.value = 2;
    engG = ctx.createGain(); engG.gain.value = 0;
    const o2g = ctx.createGain(); o2g.gain.value = 0.5;
    engO1.connect(engF); engO2.connect(o2g); o2g.connect(engF); engF.connect(engG); engG.connect(sfx);
    engO1.start(); engO2.start();
    apply();
    musTimer = setInterval(schedule, 25);
  }
  function apply() {
    if (!ctx) return;
    const t = ctx.currentTime;
    sfx.gain.setTargetAtTime(soundOn ? 1 : 0, t, 0.05);
    amb.gain.setTargetAtTime(soundOn ? 0.55 : 0, t, 0.1);
    mus.gain.setTargetAtTime(soundOn && musicOn ? 0.3 : 0, t, 0.1);
  }
  function env(g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function tone(type, f0, f1, dur, vol, dest, delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, 0.008, vol, dur);
    o.connect(g); g.connect(dest || sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  function nz(dur, vol, ftype, f0, f1, q = 1, dest, delay = 0, attack = 0.005) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = ftype; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); env(g, t, attack, vol, dur);
    s.connect(f); f.connect(g); g.connect(dest || sfx);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  // müzik (basit 16 adımlı döngü)
  const BPM = 116, STEP = 60 / BPM / 4;
  const ROOTS = [57, 53, 48, 55]; // A F C G
  const BASS = [0, -1, 0, -1, 12, -1, 0, 7, 0, -1, 0, -1, 12, -1, 7, 10];
  const ARP = [0, 7, 12, 16, 12, 7, 3, 7];
  const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);
  function schedule() {
    if (!ctx || !(soundOn && musicOn)) { if (ctx) nextT = ctx.currentTime + 0.05; return; }
    if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.05;
    while (nextT < ctx.currentTime + 0.15) {
      const bar = Math.floor(step / 16) % 4, s = step % 16, root = ROOTS[bar] - 24;
      const d = nextT - ctx.currentTime;
      if (s % 4 === 0) tone('sine', 150, 42, 0.22, 0.55, mus, d);
      if (s === 4 || s === 12) nz(0.14, 0.22, 'bandpass', 1800, 1200, 0.8, mus, d);
      if (s % 2 === 1) nz(0.04, 0.08, 'highpass', 7000, 9000, 1, mus, d);
      if (BASS[s] >= 0) tone('triangle', mtof(root + BASS[s]), mtof(root + BASS[s]), STEP * 1.6, 0.28, mus, d);
      if (s % 2 === 0 && bar % 2 === 1) {
        const minor = bar === 0 ? 3 : 4;
        let n = ARP[(s / 2) % 8]; if (n === 16) n = 12 + minor + 0; if (n === 3) n = minor;
        tone('square', mtof(ROOTS[bar] + 12 + n), mtof(ROOTS[bar] + 12 + n), STEP * 0.9, 0.035, mus, d);
      }
      nextT += STEP; step++;
    }
  }
  return {
    init, apply,
    get soundOn() { return soundOn; }, get musicOn() { return musicOn; },
    toggleSound() { soundOn = !soundOn; store.set('yokus_sound', soundOn ? '1' : '0'); apply(); },
    toggleMusic() { musicOn = !musicOn; store.set('yokus_music', musicOn ? '1' : '0'); apply(); },
    click() { tone('square', 620, 940, 0.07, 0.12); },
    whoosh(v) { nz(0.5, 0.35 * v, 'bandpass', 350, 2400, 1.4, null, 0, 0.18); },
    thud(v) { tone('sine', 140, 40, 0.35, 0.7 * v); nz(0.2, 0.4 * v, 'lowpass', 1200, 200, 1); },
    fall(dur) { tone('sine', 1500, 420, dur, 0.06); },
    crash() {
      nz(1.1, 1.0, 'lowpass', 4000, 200, 0.7);
      tone('sine', 110, 28, 0.8, 1.0);
      [523, 741, 1046, 1397, 1870].forEach((f, i) => tone('square', f, f * 0.93, 0.45 + i * 0.08, 0.05, null, i * 0.02));
      nz(0.6, 0.25, 'highpass', 5000, 9000, 1, null, 0.05);
    },
    level() { tone('triangle', 660, 660, 0.12, 0.25); tone('triangle', 990, 990, 0.25, 0.25, null, 0.12); },
    recordPing() { [880, 1175, 1568].forEach((f, i) => tone('triangle', f, f, 0.18, 0.22, null, i * 0.08)); },
    fanfare() {
      const notes = [72, 76, 79, 84, 79, 84, 88];
      notes.forEach((n, i) => { tone('triangle', mtof(n), mtof(n), i === notes.length - 1 ? 0.9 : 0.16, 0.3, null, i * 0.12); tone('square', mtof(n - 12), mtof(n - 12), 0.14, 0.06, null, i * 0.12); });
    },
    engine(target, freq) {
      if (!ctx) return;
      const t = ctx.currentTime;
      engG.gain.setTargetAtTime(target, t, 0.12);
      engO1.frequency.setTargetAtTime(freq, t, 0.1);
      engO2.frequency.setTargetAtTime(freq / 2.02, t, 0.1);
      engF.frequency.setTargetAtTime(220 + freq * 3, t, 0.1);
    },
    ambience(dt) {
      if (!ctx || !soundOn) return;
      ambT -= dt; birdT -= dt;
      if (ambT <= 0) {
        ambT = rand(6, 14);
        const f = rand(360, 440), v = rand(0.02, 0.05);
        tone('square', f, f, 0.22, v, amb); tone('square', f * 1.26, f * 1.26, 0.22, v * 0.8, amb);
        if (Math.random() < 0.5) { tone('square', f, f, 0.3, v, amb, 0.3); tone('square', f * 1.26, f * 1.26, 0.3, v * 0.8, amb, 0.3); }
      }
      if (birdT <= 0) {
        birdT = rand(3, 8);
        for (let i = 0; i < randi(2, 4); i++) tone('sine', rand(2600, 3200), rand(3400, 4200), 0.08, 0.025, amb, i * 0.13);
      }
    },
  };
})();

/* ---------------- Girdi ---------------- */
const keys = new Set();
const joy = { on: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
const KEYMAP = { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd' };
window.addEventListener('keydown', (e) => {
  if (KEYMAP[e.code]) { keys.add(KEYMAP[e.code]); if (G_.state === 'playing') e.preventDefault(); }
  if (e.repeat) return;
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (G_.state === 'playing') pauseGame(); else if (G_.state === 'paused') resumeGame();
  }
  if (e.code === 'Enter' || e.code === 'Space') {
    if (G_.state === 'menu' && document.activeElement?.tagName !== 'BUTTON' && document.activeElement?.tagName !== 'SUMMARY') { e.preventDefault(); startGame(); }
    else if (G_.state === 'over' && performance.now() - G_.overAt > 700 && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); startGame(); }
  }
});
window.addEventListener('keyup', (e) => { if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]); });
window.addEventListener('blur', () => { keys.clear(); if (G_.state === 'playing') pauseGame(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G_.state === 'playing') pauseGame(); });

const joyEl = $('joy'), knob = joyEl.querySelector('i');
const JR = 55;
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' || joy.on || G_.state !== 'playing') return;
  joy.on = true; joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0;
  joyEl.style.left = e.clientX + 'px'; joyEl.style.top = e.clientY + 'px'; joyEl.style.display = 'block';
  knob.style.transform = 'translate(0,0)';
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* yok say */ }
});
canvas.addEventListener('pointermove', (e) => {
  if (!joy.on || e.pointerId !== joy.id) return;
  let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const l = Math.hypot(dx, dy);
  if (l > JR) { dx *= JR / l; dy *= JR / l; }
  joy.x = dx / JR; joy.y = dy / JR;
  knob.style.transform = `translate(${dx}px,${dy}px)`;
});
function joyEnd(e) { if (e.pointerId !== joy.id) return; joy.on = false; joy.id = null; joy.x = joy.y = 0; joyEl.style.display = 'none'; }
canvas.addEventListener('pointerup', joyEnd);
canvas.addEventListener('pointercancel', joyEnd);
function resetInput() { keys.clear(); joy.on = false; joy.id = null; joy.x = joy.y = 0; joyEl.style.display = 'none'; }

/* ---------------- Oyuncu güncelleme ---------------- */
function updatePlayer(dt) {
  const p = player;
  if (G_.state === 'playing') {
    let ix = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0);
    let iz = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0);
    if (joy.on) {
      const dz = 0.15;
      ix = Math.abs(joy.x) > dz ? joy.x : ix; iz = Math.abs(joy.y) > dz ? joy.y : iz;
    }
    const k = 1 - Math.exp(-dt * 16);
    p.vx += (clamp(ix, -1, 1) * 13.5 - p.vx) * k;
    p.vz += (clamp(iz, -1, 1) * 9 - p.vz) * k;
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (p.x < -P_XMAX) { p.x = -P_XMAX; p.vx = 0; } if (p.x > P_XMAX) { p.x = P_XMAX; p.vx = 0; }
    if (p.z < P_ZMIN) { p.z = P_ZMIN; p.vz = 0; } if (p.z > P_ZMAX) { p.z = P_ZMAX; p.vz = 0; }
  } else if (G_.state === 'menu') {
    p.x = lerp(p.x, Math.sin(G_.menuT * 0.5) * 0.5, 1 - Math.exp(-dt * 2)); p.z = 0; p.vx = 0; p.vz = 0;
  }
  if (p.dead) {
    p.vy -= 22 * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.x += p.vx * dt;
    if (p.y <= 0) { p.y = 0; if (Math.abs(p.vy) > 3) { p.vy = -p.vy * 0.3; dust(p.x, p.z, 4, 0xd9c6a5); } else p.vy = 0; p.vz *= 0.6; p.vx *= 0.6; }
    p.spin += dt * (p.y > 0 ? 9 : 0);
    p.g.position.set(p.x, h(p.z) + p.y, p.z);
    p.body.rotation.set(-Math.min(p.spin, Math.PI / 2 + 0.1), 0, Math.min(p.spin * 0.3, 0.6));
    p.body.position.y = 0.25;
    return;
  }
  const run = G_.state === 'over' ? 0 : 1;
  p.phase += dt * (9 + G_.S * 0.12) * run;
  const sw = Math.sin(p.phase);
  for (const s of [-1, 1]) {
    p.limbs[s].leg.rotation.x = sw * 0.85 * s * run;
    p.limbs[s].arm.rotation.x = -sw * 0.75 * s * run;
  }
  p.body.position.y = Math.abs(Math.cos(p.phase)) * 0.09 * run;
  p.body.rotation.set(-0.14 + p.vz * 0.015, 0, -p.vx * 0.022);
  p.g.position.set(p.x, h(p.z) + 0.02, p.z);
  p.g.rotation.set(0, -p.vx * 0.02, 0);
}

/* ---------------- Kamera ---------------- */
const camPos = new THREE.Vector3(0, 7, 12), camLook = new THREE.Vector3(0, 2, -24), tmp = new THREE.Vector3(), tmpL = new THREE.Vector3();
function addShake(a) { G_.shake = Math.min(1.6, G_.shake + a); }
function updateCamera(dt, time) {
  const asp = camera.aspect;
  const back = asp < 1 ? (1 - asp) * 9 : 0;
  const px = player.dead ? player.x * 0.6 : player.x, pz = player.dead ? 0 : player.z;
  let ox = 0;
  if (G_.state === 'menu') ox = Math.sin(time * 0.15) * 2.5;
  tmp.set(px * 0.45 + ox, 0, 11 + back + pz * 0.4);
  tmp.y = h(tmp.z) + 6.6 + back * 0.55;
  camPos.lerp(tmp, 1 - Math.exp(-dt * 5));
  tmpL.set(px * 0.25 + ox * 0.3, 0, -24 + pz * 0.3);
  tmpL.y = h(tmpL.z) + 1.0;
  camLook.lerp(tmpL, 1 - Math.exp(-dt * 5));
  const s = G_.shake * G_.shake;
  camera.position.set(camPos.x + (Math.random() - 0.5) * s, camPos.y + (Math.random() - 0.5) * s + Math.sin(time * 1.7) * 0.04, camPos.z);
  camera.lookAt(camLook.x + (Math.random() - 0.5) * s * 0.5, camLook.y + (Math.random() - 0.5) * s * 0.5, camLook.z);
  G_.shake = Math.max(0, G_.shake - dt * 1.6);
  sky.position.copy(camera.position);
}
function resize() {
  const w = window.innerWidth, hh = window.innerHeight;
  renderer.setSize(w, hh, false);
  camera.aspect = w / hh;
  camera.fov = camera.aspect < 1 ? Math.min(78, 2 * Math.atan(Math.tan((34 * Math.PI) / 180) / camera.aspect) * 180 / Math.PI) : 58;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

/* ---------------- Arayüz ---------------- */
const ui = {
  menu: $('menu'), pause: $('pause'), over: $('over'), hud: $('hud'),
  hTime: $('hTime'), hBest: $('hBest'), hLvl: $('hLvl'), hLvlBar: $('hLvlBar'), hint: $('hint'), toast: $('toast'),
};
function show(el, on) { el.classList.toggle('on', on); }
function refreshMenu() {
  $('mBest').textContent = G_.best > 0 ? fmt(G_.best) : '—';
  $('mLast').textContent = G_.last >= 0 ? fmt(G_.last) : '—';
  $('mGames').textContent = String(G_.games);
  ui.hBest.textContent = fmt(G_.best);
  const s = Sfx.soundOn, m = Sfx.musicOn;
  for (const id of ['sndBtn', 'sndBtn2']) { const b = $(id); b.textContent = 'Ses: ' + (s ? 'Açık' : 'Kapalı'); b.setAttribute('aria-pressed', String(s)); }
  for (const id of ['musBtn', 'musBtn2']) { const b = $(id); b.textContent = 'Müzik: ' + (m ? 'Açık' : 'Kapalı'); b.setAttribute('aria-pressed', String(m)); }
}
function toast(big, small) {
  ui.toast.innerHTML = '';
  ui.toast.append(document.createTextNode(big));
  if (small) { const s = document.createElement('small'); s.textContent = small; ui.toast.append(s); }
  ui.toast.classList.remove('show'); void ui.toast.offsetWidth; ui.toast.classList.add('show');
}
let flashEl = document.createElement('div');
flashEl.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:8;transition:opacity .5s';
document.body.appendChild(flashEl);
function flash(color = '#fff') { flashEl.style.transition = 'none'; flashEl.style.background = color; flashEl.style.opacity = '0.75'; void flashEl.offsetWidth; flashEl.style.transition = 'opacity .6s'; flashEl.style.opacity = '0'; }

function btn(id, fn) { $(id).addEventListener('click', (e) => { Sfx.init(); Sfx.click(); fn(e); e.currentTarget.blur(); }); }
btn('playBtn', () => startGame());
btn('againBtn', () => startGame());
btn('oMenuBtn', () => toMenu());
btn('pMenuBtn', () => toMenu());
btn('resumeBtn', () => resumeGame());
btn('pauseBtn', () => { if (G_.state === 'playing') pauseGame(); });
for (const id of ['sndBtn', 'sndBtn2']) btn(id, () => { Sfx.toggleSound(); refreshMenu(); });
for (const id of ['musBtn', 'musBtn2']) btn(id, () => { Sfx.toggleMusic(); refreshMenu(); });
$('howBox').addEventListener('toggle', () => Sfx.click());
// ilk etkileşimde sesi başlat (tarayıcı kuralı)
window.addEventListener('pointerdown', () => Sfx.init(), { once: true });
window.addEventListener('keydown', () => Sfx.init(), { once: true });

/* ---------------- Durum geçişleri ---------------- */
function clearObstacles() {
  for (const o of obstacles) { release(o.mesh); if (o.marker) dropMarker(o.marker); }
  obstacles = [];
}
function resetPlayer() {
  Object.assign(player, { x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, spin: 0, dead: false, phase: 0 });
  player.body.rotation.set(0, 0, 0); player.body.position.set(0, 0, 0);
  player.g.position.set(0, 0, 0);
}
function startGame() {
  Sfx.init();
  clearObstacles(); clearParts(); resetPlayer(); resetInput();
  Object.assign(G_, { state: 'playing', t: 0, S: groundSpeed(0), flow: 1, spawnT: 0.6, level: 1, shake: 0, timeScale: 1, recFlag: false, crashT: 0, hintT: 0 });
  // başlangıçta yolda birkaç engel olsun
  for (const [key, z] of [['cone', -48], ['box', -72], ['car', -95]]) {
    for (const lane of shuffledLanes([2])) { const c = makeCand(key, lane); c.z = z; if (tryCands([c])) break; }
  }
  show(ui.menu, false); show(ui.over, false); show(ui.pause, false); show(ui.hud, true);
  ui.hTime.classList.remove('rec');
  ui.hint.style.opacity = '1';
  ui.hint.textContent = IS_TOUCH ? 'Ekrana dokun ve sürükle: joystick ile kaç!' : '';
  if (!IS_TOUCH) ui.hint.innerHTML = 'Hareket: <kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd> · İleri-geri: <kbd>W</kbd><kbd>S</kbd> · Duraklat: <kbd>P</kbd>';
  ui.hBest.textContent = fmt(G_.best);
  toast('BAŞLA!', 'Sonuna kadar dayan');
  refreshHUD();
}
function toMenu() {
  clearObstacles(); clearParts(); resetPlayer(); resetInput();
  Object.assign(G_, { state: 'menu', t: 0, S: 13, flow: 1, spawnT: 1, level: 1, shake: 0, timeScale: 1 });
  show(ui.over, false); show(ui.pause, false); show(ui.hud, false); show(ui.menu, true);
  refreshMenu();
  Sfx.engine(0, 50);
}
function pauseGame() {
  G_.state = 'paused'; resetInput();
  $('pTime').textContent = fmt(G_.t);
  show(ui.pause, true);
  Sfx.engine(0, 50);
}
function resumeGame() {
  if (G_.state !== 'paused') return;
  G_.state = 'playing'; resetInput(); show(ui.pause, false);
}
function crash(o) {
  G_.state = 'crashing'; G_.crashT = 0;
  const p = player; p.dead = true;
  p.vy = 8.5; p.vz = Math.min(o.v * 0.35, 14); p.vx = (p.x - o.x) * 2.5 + rand(-1, 1);
  addShake(1.4); flash('#ffffff');
  Sfx.crash(); Sfx.engine(0, 50);
  dust(p.x, p.z, 10, 0xd9c6a5);
  dust(p.x, p.z, 14, 0xff5a2c, 1.6);
  dust(p.x, p.z, 8, 0x2a2c33, 1.4);
  resetInput();
}
function gameOver() {
  G_.state = 'over'; G_.overAt = performance.now();
  const t = G_.t;
  G_.games += 1; G_.last = t;
  const isNew = t > G_.best;
  if (isNew) G_.best = t;
  store.set('yokus_games', G_.games); store.set('yokus_last', t.toFixed(3)); store.set('yokus_best', G_.best.toFixed(3));
  $('oTime').textContent = fmt(t);
  $('oBest').textContent = fmt(G_.best);
  $('oLvl').textContent = String(G_.level);
  $('oGames').textContent = String(G_.games);
  $('newRec').classList.toggle('on', isNew);
  show(ui.hud, false); show(ui.over, true);
  if (isNew) { Sfx.fanfare(); confetti(); setTimeout(confetti, 700); setTimeout(confetti, 1400); }
  setTimeout(() => $('againBtn').focus({ preventScroll: true }), 50);
}
const LEVEL_MSG = { 2: 'Trafik artıyor!', 3: 'Kamyonlar ve düşen eşyalar!', 4: 'Yoğun trafik!', 5: 'SONUNA KADAR!' };
function refreshHUD() {
  ui.hTime.textContent = fmt(G_.t);
  ui.hLvl.textContent = String(G_.level);
  const t = G_.t, L = G_.level;
  const pr = L === 1 ? t / 10 : L === 2 ? (t - 10) / 20 : L === 3 ? (t - 30) / 30 : L === 4 ? (t - 60) / 30 : 1;
  ui.hLvlBar.style.width = `${clamp(pr, 0, 1) * 100}%`;
}

/* ---------------- Konfeti ---------------- */
const cf = $('confetti'), cx = cf.getContext('2d');
let conf = [], confRun = false;
function confetti() {
  cf.width = window.innerWidth; cf.height = window.innerHeight;
  const cols = ['#ff5a2c', '#ffd23f', '#2ec27e', '#118ab2', '#ffffff', '#e63946', '#8338ec'];
  for (let i = 0; i < 160; i++) conf.push({ x: cf.width / 2 + rand(-80, 80), y: cf.height * 0.32, vx: rand(-10, 10), vy: rand(-15, -4), r: rand(5, 10), c: pick(cols), a: rand(0, 6), va: rand(-0.3, 0.3), life: rand(2.5, 4) });
  if (!confRun) { confRun = true; let last = performance.now(); const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    cx.clearRect(0, 0, cf.width, cf.height);
    conf = conf.filter((p) => (p.life -= dt) > 0 && p.y < cf.height + 20);
    for (const p of conf) {
      p.vy += 22 * dt; p.vx *= 0.99; p.x += p.vx * 60 * dt; p.y += p.vy * 60 * dt * 0.5; p.a += p.va;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.fillStyle = p.c; cx.globalAlpha = Math.min(1, p.life);
      cx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); cx.restore();
    }
    if (conf.length) requestAnimationFrame(loop); else { confRun = false; cx.clearRect(0, 0, cf.width, cf.height); }
  }; requestAnimationFrame(loop); }
}

/* ---------------- Ana döngü ---------------- */
function step(dt) {
  const st = G_.state;
  if (st === 'playing') {
    G_.t += dt;
    G_.S = groundSpeed(G_.t);
    const L = levelAt(G_.t);
    if (L !== G_.level) { G_.level = L; toast(`SEVİYE ${L}`, LEVEL_MSG[L]); Sfx.level(); }
    if (!G_.recFlag && G_.best > 0 && G_.t > G_.best) { G_.recFlag = true; ui.hTime.classList.add('rec'); toast('REKOR!', 'Yeni rekora koşuyorsun'); Sfx.recordPing(); }
    G_.spawnT -= dt;
    if (G_.spawnT <= 0) { spawnTick(); G_.spawnT = spawnInterval(G_.t) * rand(0.85, 1.15); }
  } else if (st === 'menu') {
    G_.menuT += dt;
    G_.spawnT -= dt;
    if (G_.spawnT <= 0) { spawnOne(pick(['car', 'car', 'van', 'truck', 'cone', 'box']), [1, 2, 3]); G_.spawnT = rand(1.2, 2.2); }
  } else if (st === 'crashing' || st === 'over') {
    G_.flow = Math.max(0, G_.flow - dt * 1.2);
  }
  updateScenery(G_.S * G_.flow * dt);
  updateObstacles(dt);
  updatePlayer(dt);
  updateParts(dt);
  if (st === 'playing') {
    const hit = checkCollision();
    if (hit) crash(hit);
  }
}
function engineAudio() {
  if (G_.state !== 'playing' && G_.state !== 'menu') return;
  let best = 0, bf = 50;
  for (const o of obstacles) {
    if (o.kind !== 'vehicle') continue;
    const d = Math.hypot((o.x - player.x) * 1.5, o.z - player.z);
    const v = clamp(1 - d / 45, 0, 1);
    if (v > best) { best = v; bf = 38 + (o.v - G_.S) * 2.5 + (o.key === 'truck' ? -10 : 0) + v * 25; }
  }
  Sfx.engine(best * best * (G_.state === 'menu' ? 0.08 : 0.22), bf);
}
let lastT = performance.now(), clock = 0, hudAcc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min((now - lastT) / 1000, 0.1); lastT = now;
  clock += real;
  if (G_.state !== 'paused' && G_.state !== 'loading') {
    if (G_.state === 'crashing') {
      G_.crashT += real;
      G_.timeScale = G_.crashT < 0.6 ? 0.3 : Math.min(1, G_.timeScale + real * 2);
      if (G_.crashT > 1.5) gameOver();
    } else G_.timeScale = 1;
    let rem = real * G_.timeScale;
    while (rem > 1e-6) { const d = Math.min(rem, 1 / 60); step(d); rem -= d; }
    engineAudio();
    Sfx.ambience(real);
    if (G_.state === 'playing') {
      hudAcc += real; if (hudAcc > 0.03) { hudAcc = 0; refreshHUD(); }
      G_.hintT += real; if (G_.hintT > 6) ui.hint.style.opacity = '0';
    }
  }
  updateCamera(real, clock);
  renderer.render(scene, camera);
}

// Başlat
refreshMenu();
toMenu();
G_.spawnT = 0.2;
for (let i = 0; i < 4; i++) step(0.5);
$('loading').style.display = 'none';
requestAnimationFrame((t) => { lastT = t; frame(t); });
