// Araçlar, engeller, karakter ve toz/duman: yalnızca görünüm. Boyutlar game.js'teki çarpışma kutularına göre hazırlanmıştır.
import * as THREE from 'three';
import { U } from './core.js';
import { wetify } from './city.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
// far konumları: [x, y, z], teker dönüşü model düğümlerinden
const CAR = {
  kiri: { head: [0.62, 0.62, 1.98], plate: 0.36 }, ace: { head: [0.68, 0.7, 1.8], plate: 0.3 }, urban: { head: [0.66, 0.74, 1.95], plate: 0.45 }, sigil: { head: [0.66, 0.62, 1.9], plate: 0.3 },
  shvan: { head: [0.78, 0.86, 2.36], plate: 0.45 }, lct07: { head: [0.92, 0.82, 3.72], plate: 0.42 }, lct95: { head: [0.9, 0.74, 3.74], plate: 0.45 },
};
const softTex = (stops, S = 128) => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); stops.forEach(([o, col]) => g.addColorStop(o, col)); x.fillStyle = g; x.fillRect(0, 0, S, S); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
function plateTex() {
  const L = 'ABCDEFGHJKLMNPRSTUVYZ', r = () => L[Math.floor(Math.random() * L.length)]; const c = document.createElement('canvas'); c.width = 256; c.height = 56; const x = c.getContext('2d');
  x.fillStyle = '#e9e9e4'; x.fillRect(0, 0, 256, 56); x.fillStyle = '#1b3f8f'; x.fillRect(0, 0, 24, 56); x.strokeStyle = '#111'; x.lineWidth = 4; x.strokeRect(2, 2, 252, 52); x.fillStyle = '#111'; x.font = '700 42px Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(`${pick(['34', '06', '35', '16', '07', '61'])} ${r()}${r()}${r()} ${Math.floor(rand(100, 999))}`, 140, 31, 216); x.fillStyle = 'rgba(70,55,35,.18)'; for (let i = 0; i < 60; i++) x.fillRect(rand(0, 256), rand(0, 56), rand(1, 5), rand(1, 4)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createActors({ cars, props, man, core, lite }) {
  cars.updateMatrixWorld(true); props.updateMatrixWorld(true);
  const src = {}; for (const c of [...cars.children, ...props.children]) src[c.name] = c;
  const plates = Array.from({ length: 6 }, () => new THREE.MeshStandardMaterial({ map: plateTex(), roughness: 0.45 }));
  const plateGeo = new THREE.PlaneGeometry(0.5, 0.11);
  const blob = new THREE.MeshBasicMaterial({ map: softTex([[0, 'rgba(0,0,0,.9)'], [0.45, 'rgba(0,0,0,.72)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false, opacity: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const glow = new THREE.SpriteMaterial({ map: softTex([[0, 'rgba(255,250,238,1)'], [0.06, 'rgba(255,240,215,.6)'], [0.14, 'rgba(255,228,190,.2)'], [0.32, 'rgba(255,222,175,.055)'], [0.62, 'rgba(255,218,165,.012)'], [1, 'rgba(255,215,160,0)']]), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: new THREE.Color(1.5, 1.42, 1.25), fog: false });
  const beam = new THREE.MeshBasicMaterial({ map: softTex([[0, 'rgba(255,240,210,.9)'], [0.35, 'rgba(255,230,190,.35)'], [1, 'rgba(255,220,170,0)']]), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 6.6, 5.8) }), lampGeo = new THREE.SphereGeometry(0.055, 10, 8).scale(1.5, 1, 0.5);

  /* ---- Malzeme iyileştirme (paylaşılan) ---- */
  const seen = new Set();
  const paintBase = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.1 });
  const fix = (o) => {
    const m = o.material; if (seen.has(m)) return; seen.add(m); const n = m.name;
    if (n === 'glass') { m.color.setHex(0x090c0e); m.opacity = 0.62; m.transparent = true; m.roughness = 0.03; m.metalness = 0; m.envMapIntensity = 1.6; m.depthWrite = false; }
    else if (/headlight|LIGHTS?_?|lights/i.test(n)) { m.metalness = Math.min(m.metalness, 0.6); m.roughness = Math.max(0.08, m.roughness); m.envMapIntensity = 1.4; }
    if (/bottom|tier|TIRE|void/i.test(n)) m.roughness = Math.max(m.roughness, 0.55);
    if (m.map) m.map.anisotropy = 4;
  };
  const ready = (n) => src[n].traverse((o) => { if (o.isMesh) { fix(o); o.castShadow = true; o.receiveShadow = true; } });
  Object.keys(src).forEach(ready);
  for (const c of props.children) c.traverse((o) => { if (o.isMesh && !/lamp|poplar/.test(c.name) && !o.material.userData.w) { o.material.userData.w = 1; wetify(o.material, 0.6); } });

  const turn = {}; const cycle = (k, list) => { turn[k] = ((turn[k] ?? Math.floor(Math.random() * list.length)) + 1) % list.length; return list[turn[k]]; };
  function vehicle(name, hue) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const inst = src[name].clone(true); inst.position.set(0, 0, 0); body.add(inst);
    const paint = paintBase.clone(); let skin = null, lod = null, hi = null; const wheels = [];
    inst.traverse((o) => {
      if (o.name === `${name}_body`) hi = o; if (o.name === `${name}_lod`) lod = o;
      const w = o.name.match(/_w(\d)$/); if (w) wheels.push(o);
      if (o.isMesh) { if (o.material.name === 'paint') o.material = paint; else if (/MODERNHATCH_body/.test(o.material.name)) { if (!skin) { skin = o.material.clone(); skin.metalness = 0.5; } o.material = skin; } else if (o.material.name === 'plate') o.visible = false; }
    });
    const spin = wheels.map((w) => { const p = new THREE.Group(); p.position.copy(w.position); w.parent.add(p); w.position.set(0, 0, 0); p.add(w); return p; });
    const bb = new THREE.Box3().setFromObject(src[name].getObjectByName(`${name}_body`)), sz = bb.getSize(new THREE.Vector3());
    const c = CAR[name], pl = new THREE.Mesh(plateGeo, pick(plates)); pl.position.set(0, c.plate, bb.max.z + 0.012); body.add(pl);
    const sh = new THREE.Mesh(blobGeo, blob); sh.scale.set(sz.x * 1.32, 1, sz.z * 1.16); sh.position.y = 0.03; sh.renderOrder = 1; g.add(sh);
    const lights = new THREE.Group(); for (const s of [-1, 1]) { const q = new THREE.Sprite(glow); q.scale.setScalar(name.startsWith('lct') ? 1.5 : 1.2); q.position.set(s * c.head[0], c.head[1], c.head[2] + 0.16); lights.add(q); const b = new THREE.Mesh(lampGeo, lamp); b.position.set(s * c.head[0], c.head[1], c.head[2] - 0.02); lights.add(b); } body.add(lights);
    const bm = new THREE.Mesh(blobGeo, beam); bm.scale.set(3.2, 1, 8); bm.position.set(0, 0.035, c.head[2] + 3.6); bm.renderOrder = 2; g.add(bm);
    const R = spin[0] ? Math.max(0.28, spin[0].position.y) : 0.33, ph = rand(0, 9), LODZ = lite ? -20 : -48; let roll = 0;
    g.userData = {
      recolor: (h) => { paint.color.setHex(h); const metal = h !== 0xf1f0ea && Math.random() < 0.6; paint.metalness = metal ? 0.55 : 0.05; paint.roughness = metal ? 0.38 : 0.5; skin?.color.setHex(h); },
      tick: (o, dt) => {
        const t = U.time.value * 9 + ph, big = name.startsWith('lct'), far = o.z < LODZ; if (lod) { lod.visible = far; hi.visible = !far; spin.forEach((s) => { s.visible = !far; }); }
        for (const s of spin) s.rotation.x += (o.v * dt) / R;
        roll += ((o.weave ? -g.rotation.y * 0.16 : 0) - roll) * Math.min(1, dt * 6);
        body.position.y = Math.sin(t) * 0.009 + Math.sin(t * 2.31) * 0.006; body.rotation.x = Math.sin(t * 0.83) * 0.004; body.rotation.z = roll + Math.sin(t * 0.61) * (big ? 0.007 : 0.004);
      },
    }; return g;
  }
  function prop(name, { blobS = null } = {}) { const g = new THREE.Group(), m = src[name].clone(true); m.position.copy(src[name].position); g.add(m); if (blobS) { const s = new THREE.Mesh(blobGeo, blob); s.scale.set(blobS[0], 1, blobS[1]); s.position.y = 0.02; s.renderOrder = 1; g.add(s); } return g; }
  const twist = (g, a) => { g.children[0].rotation.y = rand(-a, a); return g; };
  const build = {
    car: () => vehicle(cycle('car', ['kiri', 'ace', 'urban', 'sigil'])), van: () => vehicle('shvan'), truck: () => vehicle(cycle('tr', ['lct07', 'lct95'])),
    cone: () => twist(prop('cone', { blobS: [1.0, 1.0] }), 0.5), box: () => twist(prop('carton', { blobS: [1.5, 1.5] }), 0.25), bigbox: () => twist(prop('stack', { blobS: [2.5, 2.4] }), 0.12),
    bin: () => { const n = cycle('bin', ['bins', 'can0', 'bins', 'can1']); return n === 'bins' ? prop(n, { blobS: [1.6, 1.4] }) : twist(prop(n, { blobS: [1.4, 1.4] }), 3); },
    barrel: () => twist(prop(cycle('ba', ['barrel0', 'barrel2', 'barrel1']), { blobS: [1.4, 1.4] }), 3),
    roll: () => { const g = new THREE.Group(), spin = new THREE.Group(), b = src[cycle('ro', ['barrel0', 'barrel2'])].clone(true), q = new THREE.Group(); spin.position.y = 0.46; q.rotation.z = Math.PI / 2; b.position.y -= 0.59; q.add(b); spin.add(q); g.add(spin); const s = new THREE.Mesh(blobGeo, blob); s.scale.set(1.6, 1, 1.2); s.position.y = 0.02; g.add(s); g.userData.spin = spin; return g; },
    pot: () => prop('pot'), ac: () => prop(cycle('ac', ['ac0', 'ac1'])), case: () => prop(cycle('cs', ['case1', 'case2'])), fbox: () => twist(prop('carton'), 0.25),
  };

  /* ---- Karakter: iskelet animasyonlu model ---- */
  // ceket ve pantolona yolda seçilebilen bir renk ver (ten, gömlek ve saç korunur)
  const dress = (m) => { const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vBY;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vBY = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBY;').replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), l = dot(c, vec3(0.333)); float k = smoothstep(0.55, 0.35, (mx - mn) / max(mx, 0.001) * step(c.b, c.r)) * smoothstep(0.42, 0.25, l) * smoothstep(1.60, 1.56, vBY) * step(0.09, vBY);
        vec3 cloth = vBY > 0.845 ? vec3(0.52, 0.135, 0.04) : vec3(0.10, 0.12, 0.17); diffuseColor.rgb = mix(c, cloth * (0.35 + l * 6.0), k); }`); };
    m.customProgramCacheKey = () => 'dress'; };
  const root = new THREE.Group(), model = man.scene; root.add(model);
  model.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (!o.material.userData.w) { o.material.userData.w = 1; o.material.roughness = 0.78; wetify(o.material, 0.4); dress(o.material); } } });
  const mixer = new THREE.AnimationMixer(model), act = {}; for (const c of man.animations) act[/run/.test(c.name) ? 'run' : 'idle'] = mixer.clipAction(c);
  act.run.play(); mixer.update(0.1); model.updateMatrixWorld(true);
  { const b = new THREE.Box3(), v = new THREE.Vector3(); model.traverse((o) => { if (o.isSkinnedMesh) { o.skeleton.update(); const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i += 3) { o.getVertexPosition(i, v); b.expandByPoint(v.applyMatrix4(o.matrixWorld)); } } }); const s = 1.82 / (b.max.y - b.min.y); model.scale.multiplyScalar(s); model.position.y -= b.min.y * s; root.userData.size = b.getSize(new THREE.Vector3()).toArray(); }
  model.rotation.y = Math.PI; let cur = 'run';
  const hero = {
    root, mixer,
    update(dt, mode, speed) { const w = mode === 'idle' ? 'idle' : 'run'; if (w !== cur) { act[w].reset().play(); act[cur].crossFadeTo(act[w], 0.25, false); cur = w; } act.run.timeScale = mode === 'dead' ? 0.35 : 0.95 + speed * 0.012; mixer.update(dt); },
  };

  /* ---- Toz / duman ve enkaz ---- */
  const smoke = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 70; i++) { const a = rand(0, 6.28), d = rand(0, 34), X = 64 + Math.cos(a) * d, Y = 64 + Math.sin(a) * d, r = rand(12, 28), g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, 'rgba(255,255,255,.075)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); })();
  const debrisGeo = [new THREE.BoxGeometry(1, 0.25, 1.4), new THREE.TetrahedronGeometry(0.9), new THREE.BoxGeometry(0.4, 0.4, 1.6)];
  const particle = (solid) => solid ? Object.assign(new THREE.Mesh(pick(debrisGeo), new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.3, transparent: true })), { castShadow: true }) : new THREE.Sprite(new THREE.SpriteMaterial({ map: smoke, transparent: true, depthWrite: false, rotation: rand(0, 6) }));

  return { build, hero, particle, onWeather(w) { beam.opacity = 0.1 + w * 0.42; glow.color.setRGB(1.5, 1.42, 1.25).multiplyScalar(1 + w * 0.6); }, setCoat(on) { paintBase.clearcoat = on ? 1 : 0; } };
}
