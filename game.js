import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createCore, createAutoQuality, TIERS, U } from './gfx/core.js';
import { createCity, loadCityTextures } from './gfx/city.js';
import { SIGN_FONTS } from './gfx/signs.js';
import { createActors } from './gfx/actors.js';
import { createQuests, OUTFITS } from './quests.js';
import { drawCard, shortTime } from './card.js';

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
// Tabela dokuları çizilmeden önce Türkçe karakterli fontun yüklenmesini bekle
try {
  await Promise.race([
    Promise.all(['800 72px "Baloo 2"', '700 20px "Baloo 2"', ...SIGN_FONTS].map((f) => document.fonts.load(f, 'İŞĞÇÖÜ'))),
    new Promise((r) => setTimeout(r, 4500)),
  ]);
} catch (e) { /* font yüklenemezse yedek font kullanılır */ }

const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const LOW = IS_TOUCH || Math.min(screen.width, screen.height) < 700;
/* Telefonda sekme bellek yetmediği için kapanırsa 'pagehide' olayı gelmez ve işaret yerinde kalır;
   sonraki açılışta oyun en hafif ayarla (güvenli mod) başlar. */
let SAFE = false;
if (LOW) {
  if (store.get('yokus_run', '0') === '1') { store.set('yokus_safe', '1'); store.set('yokus_gfx', 'auto'); }
  SAFE = store.get('yokus_safe', '0') === '1';
  const mark = () => store.set('yokus_run', document.hidden ? '0' : '1');
  mark(); document.addEventListener('visibilitychange', mark);
  window.addEventListener('pagehide', () => store.set('yokus_run', '0')); window.addEventListener('pageshow', mark);
}
const START_TIER = !LOW ? 2 : SAFE || (navigator.deviceMemory || 8) <= 4 ? 0 : 1;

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

/* ---------------- Grafik: sahne, şehir, modeller (ayrıntılar gfx/ klasöründe) ---------------- */
const canvas = $('game');
const core = createCore(canvas, { isTouch: IS_TOUCH, low: LOW });
canvas.addEventListener('webglcontextlost', (e) => { // ekran kartı belleği boşaltıldı: hafif modda yeniden aç
  e.preventDefault(); let n = 0; try { n = +sessionStorage.getItem('yokus_lost') || 0; sessionStorage.setItem('yokus_lost', n + 1); } catch (x) { n = 9; }
  if (LOW) store.set('yokus_safe', '1');
  if (n < 2) location.reload(); else { const L = $('loading'); L.classList.remove('ready'); L.style.display = ''; $('err').style.display = 'block'; $('err').textContent = 'Grafik belleği yetmedi. Diğer sekmeleri kapatıp sayfayı yenile.'; }
});
const { renderer, scene, camera } = core;
const MAX_ANI = Math.min(LOW ? 4 : 12, renderer.capabilities.getMaxAnisotropy());
core.placeSun(0, h(-30), -30);
core.setTier(TIERS[START_TIER]);

const loadBar = document.querySelector('#loading .bar i');
let loadDone = 0; const LOAD_N = 30;
function loadTick() { loadDone++; loadBar.style.width = `${Math.min(100, (loadDone / LOAD_N) * 100)}%`; }
const nextFrame = () => new Promise((r) => setTimeout(r, 0));
const ASSETS = LOW ? 'assets/m/' : 'assets/'; // m: telefon için küçültülmüş dokular
const gltf = new GLTFLoader();
const glb = (n) => gltf.loadAsync(`${ASSETS}${n}.glb`).then((g) => { loadTick(); return g; });
const texL = new THREE.TextureLoader();
const skyT = (n) => texL.loadAsync(`${ASSETS}${n}.webp`).then((t) => { t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; loadTick(); return t; });
const jobs = [() => glb('cars'), () => glb('props'), () => glb('facade'), () => glb('man'), () => skyT('sky'), () => skyT('rain'), () => loadCityTextures(ASSETS, MAX_ANI, loadTick)];
const got = []; if (LOW) for (const j of jobs) got.push(await j()); else got.push(...await Promise.all(jobs.map((j) => j()))); // telefonda sırayla: bellek tepe yapmasın
const [carsG, propsG, facadeG, manG, skyDay, skyRain, cityT] = got;
const modelTex = () => { const all = new Set(); for (const g of [carsG, propsG, facadeG, manG]) g.scene.traverse((o) => { for (const m of [o.material].flat()) if (m) for (const v of Object.values(m)) if (v?.isTexture && v.image) all.add(v); }); return all; };
if (SAFE) { // güvenli mod: bütün dokular yarı boyuta iner (bellek dörtte bir)
  const done = new Set();
  for (const t of [...modelTex(), skyDay, skyRain, ...Object.values(cityT)]) {
    const s = t.source, im = s.data; if (done.has(s) || !im || im.width < 128) continue; done.add(s);
    const c = document.createElement('canvas'); c.width = im.width >> 1; c.height = im.height >> 1; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); s.data = c; s.needsUpdate = true; im.close?.();
  }
}
core.skyMat.uniforms.day.value = skyDay; core.skyMat.uniforms.rain.value = skyRain;
const city = createCity({ scene, tex: cityT, props: propsG.scene, facade: facadeG.scene, lite: LOW, aniso: MAX_ANI, S: { SLOPE, ROAD_HALF, CURB, SIDE_W, FRONT } });
for (let i = 0; i < city.count; i++) { city.make(i); await nextFrame(); }
const actors = createActors({ cars: carsG.scene, props: propsG.scene, man: manG, core, lite: LOW });

let dist = 0;
function updateScenery(d) { dist += d; city.scroll(d); core.slide(d); }

/* ---------------- Oyuncu ---------------- */
const player = (() => {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  body.add(actors.hero.root);
  scene.add(g);
  return { g, body, x: 0, z: 0, vx: 0, vz: 0, phase: 0, y: 0, vy: 0, spin: 0, dead: false };
})();

/* ---------------- Engeller ---------------- */
const CAR_COLS = [0x8f1a1c, 0x1c3f73, 0xf1f0ea, 0x2f4a45, 0xa9adb0, 0x15181b, 0x5a6168, 0xb6a88f, 0x6e2a1f, 0xd8a62a];
const VAN_COLS = [0xe2a91f, 0xf1f0ea, 0x2b5c94, 0xe2a91f, 0xb9bdc0];
const TRUCK_COLS = [0x9c2320, 0x23508a, 0xf1f0ea, 0x2f5a4c, 0xf1f0ea];
const B = actors.build;

const TYPES = {
  cone:   { kind: 'static', w: 0.7, l: 0.7, h: 0.9, build: B.cone },
  box:    { kind: 'static', w: 1.05, l: 1.05, h: 0.9, build: B.box },
  bigbox: { kind: 'static', w: 1.85, l: 1.7, h: 1.6, build: B.bigbox },
  bin:    { kind: 'static', w: 1.0, l: 0.95, h: 1.25, build: B.bin },
  barrel: { kind: 'static', w: 0.9, l: 0.9, h: 1.2, build: B.barrel },
  roll:   { kind: 'roll', w: 1.25, l: 0.92, h: 0.92, rel: [6, 10], build: B.roll },
  car:    { kind: 'vehicle', w: 1.9, l: 4.1, h: 1.6, rel: [7, 13], build: B.car, colors: CAR_COLS },
  weave:  { kind: 'vehicle', w: 1.9, l: 4.1, h: 1.6, rel: [6, 10], build: B.car, colors: CAR_COLS, pool: 'car' },
  van:    { kind: 'vehicle', w: 2.0, l: 4.9, h: 2.3, rel: [5, 10], build: B.van, colors: VAN_COLS },
  truck:  { kind: 'vehicle', w: 2.4, l: 7.6, h: 3.7, rel: [3, 7], build: B.truck, colors: TRUCK_COLS },
  fbox:   { kind: 'fall', w: 1.05, l: 1.05, h: 0.9, build: B.fbox },
  pot:    { kind: 'fall', w: 0.9, l: 0.9, h: 1.2, build: B.pot },
  ac:     { kind: 'fall', w: 1.15, l: 0.7, h: 0.8, build: B.ac },
  case:   { kind: 'fall', w: 1.0, l: 0.6, h: 0.85, build: B.case },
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
  pts: 0, nears: 0, trucks: 0, combo: 0, maxCombo: 1, comboT: 0, slow: 0, slowCd: 0, wantShot: false,
  pbest: parseInt(store.get('yokus_pbest', '0'), 10) || 0,
};
const SITE = 'https://dgcnrsln.github.io/yokus/';
const quests = createQuests(store);
actors.hero.wear(quests.outfit);
// arkadaş bağlantısı: ?hedef=84.12 (saniye)
const target = (() => { const v = parseFloat(new URLSearchParams(location.search).get('hedef')); return v >= 1 && v <= 3600 ? v : 0; })();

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
  if (m.userData.tick) m.userData.tick(o, dt);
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

/* ---------------- Kıl payı geçiş ----------------
   Hareketli bir engel oyuncunun yanından geçerken yan boşluğun en küçüğü tutulur; araç tamamen
   geçtiğinde boşluk NEAR_GAP'ten azsa ya da son anda yolundan çekildiyse ödül verilir.
   Çarpışma kutularını ve rekor süresini etkilemez. */
const NEAR_GAP = 0.7, LAST_T = 0.3, COMBO_T = 6, COMBO_MAX = 5;
function trackNear(dt) {
  G_.comboT = Math.max(0, G_.comboT - dt); if (G_.comboT === 0) G_.combo = 0;
  for (const o of obstacles) {
    if (o.nearDone || (o.kind !== 'vehicle' && o.kind !== 'roll')) continue;
    const gap = Math.abs(o.x - player.x) - (o.w / 2) * 0.86 - P_HW, reach = (o.l / 2) * 0.9 + P_HD, dz = player.z - o.z;
    if (dz < -reach) { o.nearDone = true; if (o.late || o.gap < NEAR_GAP) nearMiss(o); continue; }
    if (dz <= reach) o.gap = Math.min(o.gap ?? 9, gap);
    else if (gap < 0 && (dz - reach) / o.v < LAST_T) o.late = true;
  }
}
function nearMiss(o) {
  G_.combo = Math.min(COMBO_MAX, G_.combo + 1); G_.maxCombo = Math.max(G_.maxCombo, G_.combo); G_.comboT = COMBO_T;
  const add = (o.late ? 150 : 100) * G_.combo;
  G_.pts += add; G_.nears++; if (o.key === 'truck') G_.trucks++;
  if (G_.slowCd <= 0) { G_.slow = 0.42; G_.slowCd = 2.5; }
  Sfx.near(G_.combo);
  popNear(o.late ? 'SON ANDA!' : 'KIL PAYI!', add, G_.combo);
}

/* ---------------- Parçacıklar ---------------- */
const parts = [];
const DEBRIS = new THREE.Color(0x3a3c3f);
function dust(x, z, n, color, power = 1) {
  const solid = power > 1;
  for (let i = 0; i < n; i++) {
    let p = parts.find((q) => !q.alive && q.solid === solid);
    if (!p) {
      if (parts.length > 90) return;
      p = { m: actors.particle(solid) }; parts.push(p);
    }
    p.alive = true; p.m.material.color.setHex(color); if (solid) p.m.material.color.lerp(DEBRIS, 0.8); else p.m.material.color.multiplyScalar(0.62); p.m.material.opacity = 0.9;
    p.x = x + rand(-0.5, 0.5); p.z = z + rand(-0.5, 0.5); p.y = rand(0.1, 0.6);
    p.vx = rand(-3, 3) * power; p.vz = rand(-2, 4) * power; p.vy = rand(2, 6) * power * (solid ? 1 : 0.35);
    p.life = p.max = solid ? rand(0.7, 1.3) : rand(0.8, 1.7); p.s = solid ? rand(0.05, 0.16) : rand(0.8, 1.5);
    p.solid = solid;
    scene.add(p.m);
  }
}
function updateParts(dt) {
  for (const p of parts) {
    if (!p.alive) continue;
    p.life -= dt;
    if (p.life <= 0) { p.alive = false; scene.remove(p.m); continue; }
    p.vy -= (p.solid ? 18 : 0.8) * dt; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += (p.vz + G_.S * G_.flow * 0.6) * dt;
    const k = p.life / p.max;
    p.m.position.set(p.x, h(p.z) + p.y, p.z);
    const s = p.solid ? p.s : p.s * (1 + (1 - k) * 2.2);
    p.m.scale.set(s, s, s);
    if (p.solid) { p.m.rotation.x += dt * 9; p.m.rotation.y += dt * 6; } else p.m.material.rotation += dt * 0.4;
    p.m.material.opacity = p.solid ? Math.min(1, k * 2) : 0.5 * k * Math.min(1, (1 - k) * 8);
  }
}
function clearParts() { for (const p of parts) { if (p.alive) { p.alive = false; scene.remove(p.m); } } }

/* ---------------- Ses ---------------- */
const Sfx = (() => {
  let ctx = null, master, sfx, amb, mus, noiseBuf, engG, engO1, engO2, engF, engP, tyreF, verb, street, near, musTimer = null, step = 0, nextT = 0;
  let soundOn = store.get('yokus_sound', '1') === '1';
  let musicOn = store.get('yokus_music', '1') === '1';
  let rainG = null, rainV = 0;
  const num = (k, d) => { const v = parseFloat(store.get(k, d)); return Number.isFinite(v) ? clamp(v, 0, 100) : d; };
  const vol = { all: num('yokus_v_all', 80), mus: num('yokus_v_mus', 70), sfx: num('yokus_v_sfx', 80), amb: num('yokus_v_amb', 70) };
  const cur = (v, ref) => Math.pow(v / ref, 1.6); // kulağa doğrusal gelen eğri; ref = önceki sabit düzey
  function wake() { if (ctx && ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); }
  function init() {
    if (ctx) { wake(); return; }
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
    buildStreet();
    // yaklaşan araç: motor (ateşleme sesi) + lastik hışırtısı, bulunduğu yönden
    engO1 = ctx.createOscillator(); engO1.type = 'sawtooth'; engO1.frequency.value = 70;
    engO2 = ctx.createOscillator(); engO2.type = 'sawtooth'; engO2.frequency.value = 141;
    engF = ctx.createBiquadFilter(); engF.type = 'bandpass'; engF.frequency.value = 420; engF.Q.value = 0.6;
    engG = ctx.createGain(); engG.gain.value = 0; engP = pan(0);
    const o2g = ctx.createGain(); o2g.gain.value = 0.45; const eg = ctx.createGain(); eg.gain.value = 0.32;
    engO1.connect(engF); engO2.connect(o2g); o2g.connect(engF); engF.connect(eg); eg.connect(engG);
    const ty = ctx.createBufferSource(); ty.buffer = noiseBuf; ty.loop = true; tyreF = ctx.createBiquadFilter(); tyreF.type = 'bandpass'; tyreF.frequency.value = 1100; tyreF.Q.value = 0.5;
    const tg = ctx.createGain(); tg.gain.value = 0.5; ty.connect(tyreF); tyreF.connect(tg); tg.connect(engG); ty.start();
    engG.connect(engP); engP.connect(sfx); const es = ctx.createGain(); es.gain.value = 0.25; engP.connect(es); es.connect(verb);
    engO1.start(); engO2.start();
    apply(); wake();
    musTimer = setInterval(schedule, 25);
    const rs = ctx.createBufferSource(); rs.buffer = noiseBuf; rs.loop = true; const rf = ctx.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 2600; rf.Q.value = 0.35;
    rainG = ctx.createGain(); rainG.gain.value = rainV * 0.042; rs.connect(rf); rf.connect(rainG); rainG.connect(amb); rs.start();
  }
  /* ---- Cadde: sürekli gürültü yerine tek tek sesler. Hepsi bina arası yankıdan geçer. ---- */
  const pan = (v) => { if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = v; return p; } return ctx.createGain(); };
  function buildStreet() {
    const R = ctx.sampleRate, n = Math.floor(R * 1.5), ir = ctx.createBuffer(2, n, R);
    for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / R; lp += ((Math.random() * 2 - 1) - lp) * (0.75 - 0.5 * Math.min(1, t)); b[i] = lp * Math.exp(-t * 4.6) * Math.min(1, t * 60) * 0.5; } for (const [t, g] of [[0.019, 0.7], [0.037, 0.5], [0.061, 0.4], [0.098, 0.28]]) b[Math.floor((t + c * 0.004) * R)] += g; }
    const cv = ctx.createConvolver(); cv.buffer = ir; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 220; // yankıda boğuk birikme olmasın
    verb = ctx.createGain(); verb.connect(hp); hp.connect(cv); cv.connect(amb);
    street = ctx.createBiquadFilter(); street.type = 'lowpass'; street.frequency.value = 3200; const dry = ctx.createGain(), snd = ctx.createGain(); dry.gain.value = 1; snd.gain.value = 0.55; street.connect(dry); dry.connect(amb); street.connect(snd); snd.connect(verb);
    near = ctx.createGain(); near.gain.value = 1.6; near.connect(amb); const ns = ctx.createGain(); ns.gain.value = 0.35; near.connect(ns); ns.connect(verb);
    makeCrowd(R).then((b) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(0.035, ctx.currentTime, 1.5); const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 600; const w = ctx.createGain(); w.gain.value = 0.12; s.connect(h); h.connect(g); g.connect(amb); g.connect(w); w.connect(verb); s.start(); }).catch(() => {});
  }
  // kaldırımdaki insan uğultusu: hece hece konuşan 14 ses (ünlü formantlarıyla), sözcükler seçilmez
  async function makeCrowd(R) {
    const L = 14, X = 1.5, off = new OfflineAudioContext(2, Math.floor((L + X) * R), R), V = [[730, 1090], [530, 1840], [400, 1920], [570, 840], [440, 1020], [300, 870]];
    for (let v = 0; v < 14; v++) {
      const male = v % 2, base = male ? rand(95, 135) : rand(175, 235), o = off.createOscillator(); o.type = 'sawtooth';
      const e = off.createGain(); e.gain.value = 0; const f1 = off.createBiquadFilter(), f2 = off.createBiquadFilter(), p = off.createStereoPanner ? off.createStereoPanner() : off.createGain(); if (p.pan) p.pan.value = rand(-0.9, 0.9);
      f1.type = f2.type = 'bandpass'; f1.Q.value = 5; f2.Q.value = 8; const g2 = off.createGain(); g2.gain.value = 0.55; o.connect(e); e.connect(f1); e.connect(f2); f1.connect(p); f2.connect(g2); g2.connect(p); p.connect(off.destination);
      let t = rand(0, 2); const lv = rand(0.25, 1); while (t < L + X) { const words = randi(4, 13); for (let k = 0; k < words && t < L + X; k++) { const d = rand(0.09, 0.2), q = pick(V), pk = lv * rand(0.4, 1); o.frequency.setTargetAtTime(base * rand(0.88, 1.2) * (1 - k / words * 0.14), t, 0.04); f1.frequency.setTargetAtTime(q[0], t, 0.02); f2.frequency.setTargetAtTime(q[1], t, 0.02); e.gain.setTargetAtTime(pk, t, 0.018); e.gain.setTargetAtTime(pk * 0.12, t + d * 0.65, 0.025); t += d; } e.gain.setTargetAtTime(0, t, 0.05); t += rand(0.6, 3.2); }
      o.start();
    }
    const r = await off.startRendering(), out = ctx.createBuffer(2, Math.floor(L * R), R), x = Math.floor(X * R);
    for (let c = 0; c < 2; c++) { const a = r.getChannelData(c), b = out.getChannelData(c); let m = 0; for (let i = 0; i < b.length; i++) b[i] = i < x ? a[i] * Math.sqrt(i / x) + a[b.length + i] * Math.sqrt(1 - i / x) : a[i]; for (const y of b) m += y * y; m = 0.2 / Math.sqrt(m / b.length + 1e-9); for (let i = 0; i < b.length; i++) b[i] *= m; }
    return out;
  }
  // yan sokaktan geçen araç; scooter ise ince motor sesi
  function passBy(scooter) {
    const t = ctx.currentTime, d = scooter ? rand(4, 6) : rand(3.5, 5.5), m = t + d * 0.45, dir = Math.random() < 0.5 ? -1 : 1, P = pan(-dir * 0.8), g = ctx.createGain();
    if (P.pan) P.pan.linearRampToValueAtTime(dir * 0.8, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(scooter ? 0.1 : 0.095, m); g.gain.exponentialRampToValueAtTime(0.0001, t + d); g.connect(P); P.connect(street);
    const o = ctx.createOscillator(), of = ctx.createBiquadFilter(), og = ctx.createGain(); o.type = 'sawtooth'; const f = scooter ? rand(105, 135) : rand(62, 85); o.frequency.setValueAtTime(f * 1.06, t); o.frequency.setValueAtTime(f * 1.06, m - 0.3); o.frequency.linearRampToValueAtTime(f * 0.93, m + 0.4);
    of.type = 'bandpass'; of.frequency.value = scooter ? 900 : 480; of.Q.value = 0.8; og.gain.value = scooter ? 0.9 : 0.4; o.connect(of); of.connect(og); og.connect(g); o.start(t); o.stop(t + d);
    const s = ctx.createBufferSource(), sf = ctx.createBiquadFilter(), sg = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; sf.type = 'bandpass'; sf.Q.value = 0.7; sf.frequency.setValueAtTime(700, t); sf.frequency.linearRampToValueAtTime(1500, m); sf.frequency.linearRampToValueAtTime(600, t + d); sg.gain.value = scooter ? 0.15 : 0.7; s.connect(sf); sf.connect(sg); sg.connect(g); s.start(t); s.stop(t + d);
  }
  const placed = (bus, v) => { const p = pan(v); p.connect(bus); setTimeout(() => p.disconnect(), 6000); return p; };
  const EVENTS = {
    horn() { const d = placed(street, rand(-0.8, 0.8)), f = pick([392, 415, 440]), v = rand(0.018, 0.035), n = pick([1, 1, 2, 2, 3]); let t = 0; for (let i = 0; i < n; i++) { const l = n === 1 ? rand(0.3, 0.6) : rand(0.1, 0.18); for (const [k, a] of [[1, 1], [1.26, 0.9], [2.01, 0.2]]) held('sawtooth', f * k, l, v * a, d, t); t += l + 0.11; } },
    sparrow() { const d = placed(near, rand(-0.9, 0.9)), n = randi(3, 8), b = rand(3300, 4300), v = rand(0.014, 0.032); let t = 0; for (let i = 0; i < n; i++) { const q = b * rand(0.92, 1.1); tone('sine', q * 0.82, q * 1.18, 0.045, v, d, t); tone('sine', q * 1.18, q * 0.86, 0.06, v * 0.8, d, t + 0.035); t += rand(0.12, 0.26); } },
    gull() { const d = placed(street, rand(-0.8, 0.8)), n = randi(2, 5); let t = 0; for (let i = 0; i < n; i++) { const q = rand(1050, 1250), l = rand(0.22, 0.4); tone('triangle', q * 1.25, q * 0.8, l, 0.028, d, t); tone('sawtooth', q * 2.5, q * 1.6, l, 0.006, d, t); t += l + 0.07; } },
    dog() { const d = placed(street, rand(-0.9, 0.9)), n = randi(2, 4), q = rand(330, 480); let t = 0; for (let i = 0; i < n; i++) { tone('sawtooth', q * 1.35, q * 0.75, 0.13, 0.12, d, t); nz(0.1, 0.12, 'bandpass', 1100, 700, 1.5, d, t); t += rand(0.24, 0.5); } },
    tea() { const d = placed(near, rand(-0.9, 0.9)), n = randi(3, 7); for (let i = 0; i < n; i++) { const q = rand(2900, 3200); tone('sine', q, q, 0.14, 0.024, d, i * 0.17); tone('sine', q * 2.31, q * 2.31, 0.07, 0.012, d, i * 0.17); } },
    bike() { const d = placed(near, rand(-0.9, 0.9)); for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) tone('sine', i % 2 ? 2480 : 2140, i % 2 ? 2480 : 2140, 0.22, 0.012, d, k * 0.42 + i * 0.045); },
    shutter() { const d = placed(street, rand(-0.9, 0.9)); for (let i = 0; i < 16; i++) nz(0.05, 0.05, 'bandpass', rand(900, 1700), 700, 2.5, d, i * rand(0.06, 0.075)); },
    car() { passBy(false); }, scooter() { passBy(true); },
  };
  function held(type, f, dur, v, dest, delay) { // düz süren ses (korna)
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.015); g.gain.setValueAtTime(v, t + dur - 0.02); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
  }
  const next = { horn: 4, sparrow: 1.5, gull: 9, dog: 14, tea: 6, bike: 11, shutter: 25, car: 2.5, scooter: 12 };
  const GAP = { horn: [8, 20], sparrow: [2, 6], gull: [14, 34], dog: [22, 50], tea: [12, 28], bike: [20, 45], shutter: [45, 90], car: [6, 13], scooter: [18, 40] };
  function apply() {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(soundOn ? 0.85 * cur(vol.all, 80) : 0, t, 0.04);
    sfx.gain.setTargetAtTime(cur(vol.sfx, 80), t, 0.04);
    amb.gain.setTargetAtTime(1.2 * cur(vol.amb, 70), t, 0.04);
    mus.gain.setTargetAtTime(musicOn ? 0.3 * cur(vol.mus, 70) : 0, t, 0.04);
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
    init, apply, wake, vol,
    get running() { return !!ctx && ctx.state === 'running'; },
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); },
    setVol(k, v) { vol[k] = v; store.set('yokus_v_' + k, v); if (k === 'mus' && v > 0 && !musicOn) { musicOn = true; store.set('yokus_music', '1'); } if (v > 0 && !soundOn) { soundOn = true; store.set('yokus_sound', '1'); } apply(); },
    get soundOn() { return soundOn; }, get musicOn() { return musicOn; },
    toggleSound() { soundOn = !soundOn; store.set('yokus_sound', soundOn ? '1' : '0'); apply(); },
    toggleMusic() { musicOn = !musicOn; store.set('yokus_music', musicOn ? '1' : '0'); apply(); },
    rain(v) { rainV = v; if (rainG) rainG.gain.setTargetAtTime(v * 0.042, ctx.currentTime, 0.4); },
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
    near(c) { const f = 620 * Math.pow(1.122, c - 1); tone('triangle', f, f * 1.5, 0.12, 0.2); tone('triangle', f * 1.5, f * 1.5, 0.2, 0.16, null, 0.08); },
    level() { tone('triangle', 660, 660, 0.12, 0.25); tone('triangle', 990, 990, 0.25, 0.25, null, 0.12); },
    recordPing() { [880, 1175, 1568].forEach((f, i) => tone('triangle', f, f, 0.18, 0.22, null, i * 0.08)); },
    fanfare() {
      const notes = [72, 76, 79, 84, 79, 84, 88];
      notes.forEach((n, i) => { tone('triangle', mtof(n), mtof(n), i === notes.length - 1 ? 0.9 : 0.16, 0.3, null, i * 0.12); tone('square', mtof(n - 12), mtof(n - 12), 0.14, 0.06, null, i * 0.12); });
    },
    engine(target, freq, side = 0) {
      if (!ctx) return;
      const t = ctx.currentTime;
      engG.gain.setTargetAtTime(target, t, 0.1);
      engO1.frequency.setTargetAtTime(freq, t, 0.1);
      engO2.frequency.setTargetAtTime(freq * 2.01, t, 0.1);
      engF.frequency.setTargetAtTime(300 + freq * 2.5, t, 0.1);
      tyreF.frequency.setTargetAtTime(800 + target * 4000, t, 0.1);
      engP.pan?.setTargetAtTime(side, t, 0.08);
    },
    step(v) { nz(0.05, 0.17 * v, 'bandpass', rand(1500, 2300), 900, 0.8); nz(0.07, 0.3 * v, 'lowpass', 320, 140, 0.7); },
    ambience(dt) {
      if (!ctx || !soundOn || ctx.state !== 'running') return;
      for (const k in next) if ((next[k] -= dt) <= 0) { next[k] = rand(...GAP[k]); if (rainV > 0.5 && (k === 'sparrow' || k === 'gull' || k === 'tea')) continue; EVENTS[k](); }
    },
  };
})();

/* ---------------- Girdi ---------------- */
const keys = new Set();
const joy = { on: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
const KEYMAP = { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd' };
window.addEventListener('keydown', (e) => {
  if (dlg) { if (e.code === 'Escape') { e.preventDefault(); closeDlg(); } return; }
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
  p.body.position.y = 0;
  p.body.rotation.set(0, 0, 0);
  p.g.position.set(p.x, h(p.z) + 0.02, p.z);
  p.g.rotation.set(0, 0, 0);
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
  tmp.set(px * 0.5 + ox, 0, 9.4 + back + pz * 0.4);
  tmp.y = h(tmp.z) + 5.3 + back * 0.6;
  camPos.lerp(tmp, 1 - Math.exp(-dt * 5));
  tmpL.set(px * 0.25 + ox * 0.3, 0, -24 + pz * 0.3);
  tmpL.y = h(tmpL.z) + 1.5;
  camLook.lerp(tmpL, 1 - Math.exp(-dt * 5));
  const s = G_.shake * G_.shake;
  camera.position.set(camPos.x + (Math.random() - 0.5) * s, camPos.y + (Math.random() - 0.5) * s + Math.sin(time * 1.7) * 0.04, camPos.z);
  camera.lookAt(camLook.x + (Math.random() - 0.5) * s * 0.5, camLook.y + (Math.random() - 0.5) * s * 0.5, camLook.z);
  G_.shake = Math.max(0, G_.shake - dt * 1.6);
  // hız hissi: süre ilerledikçe görüş açısı hafifçe genişler, yana kaçışta ufuk yatar
  camera.rotateZ(-player.vx * 0.0022 * (player.dead ? 0 : 1));
  const fov = baseFov + clamp((G_.S - 16) * 0.22, 0, 7) * G_.flow;
  if (Math.abs(fov - camera.fov) > 0.02) { camera.fov = lerp(camera.fov, fov, 1 - Math.exp(-dt * 2)); camera.updateProjectionMatrix(); }
}
let baseFov = 58;
function resize() {
  const w = window.innerWidth, hh = window.innerHeight;
  camera.aspect = w / hh;
  camera.fov = camera.aspect < 1 ? Math.min(78, 2 * Math.atan(Math.tan((34 * Math.PI) / 180) / camera.aspect) * 180 / Math.PI) : 58;
  baseFov = camera.fov; camera.updateProjectionMatrix();
  core.resize(w, hh);
}
window.addEventListener('resize', resize);
resize();

/* ---------------- Arayüz ---------------- */
const ui = {
  menu: $('menu'), pause: $('pause'), over: $('over'), hud: $('hud'),
  hTime: $('hTime'), hBest: $('hBest'), hLvl: $('hLvl'), hLvlBar: $('hLvlBar'), hint: $('hint'), toast: $('toast'),
};
function show(el, on) { el.classList.toggle('on', on); }
const volInputs = [...document.querySelectorAll('[data-vol]')];
function refreshMenu() {
  $('mBest').textContent = G_.best > 0 ? fmt(G_.best) : '—';
  $('mLast').textContent = G_.last >= 0 ? fmt(G_.last) : '—';
  $('mGames').textContent = String(G_.games);
  ui.hBest.textContent = fmt(G_.best);
  const s = Sfx.soundOn, m = Sfx.musicOn;
  $('sndBtn').textContent = 'Ses: ' + (s ? 'Açık' : 'Kapalı'); $('sndBtn').setAttribute('aria-pressed', String(s));
  $('musBtn').textContent = 'Müzik: ' + (m ? 'Açık' : 'Kapalı'); $('musBtn').setAttribute('aria-pressed', String(m));
  for (const r of volInputs) { r.value = Sfx.vol[r.dataset.vol]; r.style.setProperty('--v', r.value + '%'); r.parentElement.querySelector('output').textContent = '%' + Math.round(r.value); r.parentElement.classList.toggle('off', !s || (r.dataset.vol === 'mus' && !m)); }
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

/* ---------------- Kıl payı yazısı, görevler, paylaşım ---------------- */
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const nf = (n) => n.toLocaleString('tr-TR');
const popV = new THREE.Vector3();
function popNear(txt, add, combo) {
  popV.set(player.x, h(player.z) + 2.3, player.z).project(camera);
  const e = el('div', 'pop', txt); e.append(el('small', '', `+${nf(add)}${combo > 1 ? `  x${combo}` : ''}`));
  e.style.left = clamp((popV.x + 1) * 50, 16, 84) + '%'; e.style.top = clamp((1 - popV.y) * 50, 24, 80) + '%';
  for (const old of ui.hud.querySelectorAll('.pop')) old.remove();
  ui.hud.append(e); e.addEventListener('animationend', () => e.remove());
  const n = $('near'); n.classList.remove('go'); void n.offsetWidth; n.classList.add('go');
}
const banners = []; let bannerT = 0;
function banner(title, sub) { banners.push([title, sub]); }
function tickBanner(dt) {
  if ((bannerT -= dt) > 0) return; const b = $('banner');
  if (!banners.length) { b.classList.remove('on'); bannerT = 0; return; }
  const [t, s] = banners.shift(); b.replaceChildren(el('b', '', t), el('span', '', s)); b.classList.add('on'); bannerT = 2.8;
}
function checkQuests(extra) {
  for (const { q, outfit } of quests.update({ near: G_.nears, time: G_.t, combo: G_.maxCombo, pts: G_.pts, truck: G_.trucks, rain: wet === 1 ? G_.t : 0, ...extra })) {
    banner('★ Görev tamam', q.text); if (outfit) banner('Yeni kıyafet açıldı', outfit.name);
    if (G_.state === 'playing') Sfx.recordPing();
  }
}
function questRow(q) {
  const ok = quests.isDone(q), v = Math.floor(quests.value(q)), li = el('li', ok ? 'q ok' : 'q');
  const show2 = (n) => (q.sec && q.goal >= 60 ? fmt(n).slice(1, 5) : nf(n));
  const bar = el('i'); bar.style.width = `${clamp(v / q.goal, 0, 1) * 100}%`; const tr = el('div', 'qbar'); tr.append(bar);
  li.append(el('span', 'qt', q.text), el('b', '', ok ? '★ Tamam' : `${show2(v)}/${show2(q.goal)}`), tr); return li;
}
function refreshQuests() {
  const n = quests.stars;
  $('qBtn').textContent = `Görevler  ★ ${n}`;
  $('qStars').textContent = `★ ${n}`;
  const rows = quests.active.map(questRow); $('qList').replaceChildren(...(rows.length ? rows : [el('li', 'q ok', 'Bütün görevleri tamamladın!')]));
  $('oQuests').replaceChildren(...quests.active.map(questRow));
  $('fits').replaceChildren(...OUTFITS.map((o) => {
    const open = quests.unlocked(o), b = el('button', 'fit'); b.disabled = !open; b.setAttribute('aria-pressed', String(quests.outfit === o));
    const s = el('i', 'p' + o.pat); s.style.setProperty('--t', o.top); s.style.setProperty('--b', o.bot); s.style.setProperty('--a', o.acc);
    b.append(s, el('span', '', o.name), el('small', '', !open ? `${o.need} ★ gerekli` : quests.outfit === o ? 'Üstünde' : 'Giy'));
    b.addEventListener('click', () => { Sfx.click(); quests.wear(o.id); actors.hero.wear(o); refreshQuests(); $('fits').querySelector('[aria-pressed=true]').focus({ preventScroll: true }); }); return b;
  }));
}
// çarpmadan hemen sonraki kare: çizimden hemen sonra, aynı kare içinde kopyalanmalı
let shot = null, cardBlob = null, cardUrl = '';
function takeShot() {
  const w = canvas.width, hh = canvas.height, k = Math.min(1, 1350 / hh); shot ||= document.createElement('canvas');
  shot.width = Math.round(w * k); shot.height = Math.round(hh * k); shot.getContext('2d').drawImage(canvas, 0, 0, shot.width, shot.height);
}
const shareLink = () => `${SITE}?hedef=${(Math.floor(G_.last * 100) / 100).toFixed(2)}`;
const shareText = () => `YOKUŞ: SONUNA KADAR oyununda ${shortTime(G_.last)} dayandım. Geçebilir misin?`;
async function openShare() {
  const card = drawCard(shot, { t: G_.last, level: G_.level, pts: G_.pts, nears: G_.nears, isNew: G_.isNew, site: SITE });
  cardBlob = await new Promise((r) => card.toBlob(r, 'image/jpeg', 0.9)); if (G_.state !== 'over' || !cardBlob) return;
  if (cardUrl) URL.revokeObjectURL(cardUrl); cardUrl = URL.createObjectURL(cardBlob);
  $('shImg').src = $('shSave').href = cardUrl; $('shLink').value = shareLink(); $('shCopy').textContent = 'Bağlantıyı kopyala';
  $('shWa').href = `https://wa.me/?text=${encodeURIComponent(`${shareText()} ${shareLink()}`)}`;
  $('shNative').hidden = !navigator.share; openDlg('share', $('shareBtn'), $('shClose'));
}
function btn(id, fn) { $(id).addEventListener('click', (e) => { Sfx.init(); Sfx.click(); fn(e); e.currentTarget.blur(); }); }
btn('playBtn', () => startGame());
btn('againBtn', () => startGame());
btn('qBtn', () => { refreshQuests(); openDlg('quest', $('qBtn'), $('qClose')); });
btn('shareBtn', () => { openShare(); });
btn('shNative', async () => {
  const file = new File([cardBlob], 'yokus-skor.jpg', { type: 'image/jpeg' }), d = { text: shareText(), url: shareLink() };
  try { await navigator.share(navigator.canShare?.({ ...d, files: [file] }) ? { ...d, files: [file] } : d); } catch (e) { /* vazgeçildi */ }
});
btn('shCopy', async () => {
  const f = $('shLink'); let ok = false;
  try { await navigator.clipboard.writeText(f.value); ok = true; } catch (e) { f.select(); try { ok = document.execCommand('copy'); } catch (e2) { /* yok say */ } }
  $('shCopy').textContent = ok ? 'Kopyalandı' : 'Bağlantıyı elle kopyala';
});
btn('oMenuBtn', () => toMenu());
btn('pMenuBtn', () => toMenu());
btn('resumeBtn', () => resumeGame());
btn('pauseBtn', () => { if (G_.state === 'playing') pauseGame(); });
btn('sndBtn', () => { Sfx.toggleSound(); refreshMenu(); });
btn('musBtn', () => { Sfx.toggleMusic(); refreshMenu(); });
let dlg = null, dlgFrom = null;
function openDlg(id, from, focus) { dlg = $(id); dlgFrom = from; show(dlg, true); document.body.dataset.dlg = id; focus?.focus({ preventScroll: true }); }
function closeDlg() { if (!dlg) return; show(dlg, false); dlg = null; delete document.body.dataset.dlg; dlgFrom?.focus({ preventScroll: true }); dlgFrom = null; }
for (const id of ['audBtn', 'audBtn2']) $(id).addEventListener('click', () => { Sfx.init(); Sfx.click(); refreshMenu(); openDlg('audio', $(id), volInputs[0]); });
for (const id of ['audClose', 'qClose', 'shClose']) btn(id, closeDlg);
for (const id of ['audio', 'quest', 'share']) $(id).addEventListener('click', (e) => { if (e.target === $(id)) closeDlg(); });
for (const r of volInputs) {
  r.addEventListener('input', () => { Sfx.init(); Sfx.setVol(r.dataset.vol, +r.value); refreshMenu(); });
  r.addEventListener('change', () => { if (r.dataset.vol === 'sfx' || r.dataset.vol === 'all') Sfx.whoosh(1); });
}
$('howBox').addEventListener('toggle', () => Sfx.click());
// ilk etkileşimde sesi başlat (tarayıcı kuralı)
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, () => { if (!Sfx.running) Sfx.init(); }, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) Sfx.suspend(); else Sfx.wake(); });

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
  if (G_.state === 'over' || wxMode !== 'auto') rollWeather();
  Object.assign(G_, { state: 'playing', t: 0, S: groundSpeed(0), flow: 1, spawnT: 0.6, level: 1, shake: 0, timeScale: 1, recFlag: false, crashT: 0, hintT: 0,
    pts: 0, nears: 0, trucks: 0, combo: 0, maxCombo: 1, comboT: 0, slow: 0, slowCd: 0, tgtFlag: false, wantShot: false });
  quests.start(); banners.length = 0; bannerT = 0;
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
  toast('BAŞLA!', target ? `Hedef: ${fmt(target)}` : 'Sonuna kadar dayan');
  refreshHUD();
}
function toMenu() {
  quests.finish(); quests.refill(); banners.length = 0; bannerT = 0; $('banner').classList.remove('on');
  clearObstacles(); clearParts(); resetPlayer(); resetInput();
  Object.assign(G_, { state: 'menu', t: 0, S: 13, flow: 1, spawnT: 1, level: 1, shake: 0, timeScale: 1 });
  show(ui.over, false); show(ui.pause, false); show(ui.hud, false); show(ui.menu, true);
  refreshMenu(); refreshQuests();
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
  G_.state = 'crashing'; G_.crashT = 0; G_.wantShot = true; G_.slow = 0;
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
  const isNew = G_.isNew = t > G_.best;
  if (isNew) G_.best = t;
  checkQuests({ games: 1 }); quests.finish(); refreshQuests();
  const newP = G_.pts > G_.pbest; if (newP) { G_.pbest = G_.pts; store.set('yokus_pbest', G_.pbest); }
  $('oPts').textContent = nf(G_.pts); $('oPtsL').textContent = newP ? 'Puan (en iyi!)' : `Puan · ${G_.nears} kıl payı`;
  $('oTarget').textContent = !target ? '' : t > target ? 'Arkadaşını geçtin!' : `Arkadaşının süresi: ${fmt(target)}`;
  store.set('yokus_games', G_.games); store.set('yokus_last', t.toFixed(3)); store.set('yokus_best', G_.best.toFixed(3));
  $('oTime').textContent = fmt(t);
  $('oBest').textContent = fmt(G_.best);
  $('oLvl').textContent = String(G_.level);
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
  $('hPts').textContent = nf(G_.pts); $('hCombo').textContent = `x${Math.max(1, G_.combo)}`;
  $('score').classList.toggle('hot', G_.combo > 0); $('hComboBar').style.width = `${(G_.comboT / COMBO_T) * 100}%`;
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
    if (target && !G_.tgtFlag && G_.t > target) { G_.tgtFlag = true; toast('GEÇTİN!', 'Arkadaşının süresini aştın'); Sfx.recordPing(); }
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
    if (hit) crash(hit); else trackNear(dt);
  }
}
let stepD = 0, stepUp = false;
function engineAudio() {
  if (G_.state !== 'playing' && G_.state !== 'menu') return;
  let best = 0, bf = 70, side = 0;
  for (const o of obstacles) {
    if (o.kind !== 'vehicle') continue;
    const d = Math.hypot((o.x - player.x) * 1.5, o.z - player.z);
    const v = clamp(1 - d / 38, 0, 1);
    if (v > best) { best = v; bf = (o.key === 'truck' ? 48 : 68) + (o.v - G_.S) * 2 + (o.z < player.z ? 5 : -5); side = clamp((o.x - player.x) / 5, -0.85, 0.85); }
  }
  Sfx.engine(best * best * best * (G_.state === 'menu' ? 0.1 : 0.45), bf, side);
  // adım sesi: bacak açıklığı en büyük değerden dönünce ayak yere basar
  const sd = Math.abs(actors.hero.st.d), open = sd > stepD; if (!open && stepUp && sd > 0.3 && G_.state === 'playing') Sfx.step(rand(0.75, 1)); stepUp = open; stepD = sd;
}
let lastT = performance.now(), clock = 0, hudAcc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = clamp((now - lastT) / 1000, 0, 0.1); lastT = now;
  clock += real;
  if (G_.state !== 'paused' && G_.state !== 'loading') {
    if (G_.state === 'crashing') {
      G_.crashT += real;
      G_.timeScale = G_.crashT < 0.6 ? 0.3 : Math.min(1, G_.timeScale + real * 2);
      if (G_.crashT > 1.5) gameOver();
    } else { // kıl payı geçişte kısa ağır çekim; süre sayacı da birlikte yavaşlar
      G_.slow = Math.max(0, G_.slow - real); G_.slowCd -= real;
      G_.timeScale = G_.state === 'playing' ? lerp(1, 0.4, clamp(G_.slow / 0.18, 0, 1)) : 1;
    }
    let rem = real * G_.timeScale;
    while (rem > 1e-6) { const d = Math.min(rem, 1 / 60); step(d); rem -= d; }
    engineAudio();
    Sfx.ambience(real);
    if (G_.state === 'playing') {
      hudAcc += real; if (hudAcc > 0.03) { hudAcc = 0; refreshHUD(); checkQuests(); }
      G_.hintT += real; if (G_.hintT > 6) ui.hint.style.opacity = '0';
    }
  }
  if (G_.state !== 'paused') tickBanner(real);
  updateCamera(real, clock);
  render(real);
  if (G_.wantShot && G_.crashT > 0.3) { G_.wantShot = false; takeShot(); } // koşucu havadayken
}

/* ---------------- Görüntü ayarları: hava ve grafik kalitesi ---------------- */
const heroMode = () => (player.dead ? 'dead' : 'run');
function render(dt) {
  U.time.value += dt * (G_.state === 'paused' ? 0 : G_.timeScale);
  if (G_.state !== 'paused') actors.hero.update(dt * G_.timeScale, heroMode(), G_.S, player);
  auto.tick(dt);
  core.render();
}
const auto = createAutoQuality(core, { start: START_TIER });
core.onTier((q) => { city.setDetail(q.detail); });
const GFX = LOW ? ['auto', '2', '1', '0'] : ['auto', '3', '2', '1', '0'], WX = ['auto', 'sun', 'rain'];
let gfxMode = GFX.includes(store.get('yokus_gfx', 'auto')) ? store.get('yokus_gfx', 'auto') : 'auto';
let wxMode = WX.includes(store.get('yokus_hava', 'auto')) ? store.get('yokus_hava', 'auto') : 'auto';
let wet = -1;
function applyWeather(v) {
  if (v === wet) return; wet = v;
  core.setWeather(v); actors.onWeather(v); Sfx.rain(v);
  core.captureEnv([player.g, ...obstacles.map((o) => o.mesh)]);
}
function rollWeather() { applyWeather(wxMode === 'rain' ? 1 : wxMode === 'sun' ? 0 : wet < 0 ? 0 : Math.random() < 0.35 ? 1 : 0); }
function refreshGfxButtons() {
  for (const id of ['gfxBtn', 'gfxBtn2']) $(id).textContent = 'Grafik: ' + (gfxMode === 'auto' ? 'Otomatik' : TIERS[+gfxMode].name);
  $('wxBtn').textContent = 'Hava: ' + { auto: 'Değişken', sun: 'Güneşli', rain: 'Yağmurlu' }[wxMode];
}
for (const id of ['gfxBtn', 'gfxBtn2']) btn(id, () => { gfxMode = GFX[(GFX.indexOf(gfxMode) + 1) % GFX.length]; store.set('yokus_gfx', gfxMode); store.set('yokus_safe', '0'); auto.set(gfxMode); refreshGfxButtons(); });
btn('wxBtn', () => { wxMode = WX[(WX.indexOf(wxMode) + 1) % WX.length]; store.set('yokus_hava', wxMode); refreshGfxButtons(); rollWeather(); });

// Başlat
refreshGfxButtons();
auto.set(gfxMode);
// ilk karede takılma olmasın: her engel türünden birini hazırla ve gölgelendiricileri önceden derle
const warm = Object.keys(TYPES).filter((k) => !TYPES[k].pool).flatMap((k) => (k === 'car' ? [k, k, k, k] : k === 'truck' || k === 'bin' || k === 'barrel' ? [k, k] : [k])).map((k, i) => { const m = acquire(k); m.position.set((i % 5 - 2) * 2, h(-20 - i * 2), -20 - i * 2); return m; });
rollWeather();
if (target) { $('dare').textContent = `Arkadaşın ${fmt(target)} dayandı. Geçebilir misin?`; $('dare').hidden = false; }
toMenu();
updateCamera(1, 0);
core.render(); warm.forEach(release);
if (LOW) { // model dokuları GPU'ya geçti; çözülmüş kopyalarını bırak
  const all = modelTex();
  for (const t of all) renderer.initTexture(t); for (const t of all) t.image.close?.();
}
G_.spawnT = 0.2;
for (let i = 0; i < 4; i++) step(0.5);
// Tarayıcılar, sayfaya dokunulmadan ses çalınmasına izin vermez. İzin varsa müzik hemen başlar;
// yoksa ilk dokunuşu bu giriş ekranı alır, böylece menü müzikle birlikte açılır.
Sfx.init();
await new Promise((r) => setTimeout(r, 250));
requestAnimationFrame((t) => { lastT = t; frame(t); });
if (!Sfx.running && Sfx.soundOn) {
  const L = $('loading'); L.classList.add('ready'); $('enterBtn').focus({ preventScroll: true });
  await new Promise((done) => {
    const go = (e) => { if (e.type === 'keydown') { if (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Tab') return; e.preventDefault(); e.stopImmediatePropagation(); } Sfx.init(); L.removeEventListener('click', go); window.removeEventListener('keydown', go, true); done(); };
    L.addEventListener('click', go); window.addEventListener('keydown', go, true);
  });
}
$('loading').classList.remove('ready'); $('loading').style.display = 'none';
