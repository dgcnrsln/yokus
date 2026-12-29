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
        // jant kolları kare hızıyla çakışıp titremesin diye görünen dönüş sınırlanır; hızlanınca bulanık jant diski belirir
        const om = o.v / R, vis = Math.min(om, 13 + om * 0.05); for (const s of spin) s.rotation.x = (s.rotation.x + vis * dt) % (Math.PI * 2);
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
  const cloth = { uTop: { value: new THREE.Color(0.52, 0.135, 0.04) }, uBot: { value: new THREE.Color(0.10, 0.12, 0.17) }, uAcc: { value: new THREE.Color(1, 1, 1) }, uPat: { value: 0 } };
  const dress = (m) => { const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); Object.assign(s.uniforms, cloth); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vBY;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vBY = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBY; uniform vec3 uTop, uBot, uAcc; uniform float uPat;').replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), l = dot(c, vec3(0.333)); float k = smoothstep(0.55, 0.35, (mx - mn) / max(mx, 0.001) * step(c.b, c.r)) * smoothstep(0.42, 0.25, l) * smoothstep(1.60, 1.56, vBY) * step(0.09, vBY);
        vec3 top = uTop; if (uPat > 1.5) top = mix(top, uAcc, step(abs(vBY - 1.08), 0.03) + step(abs(vBY - 1.24), 0.03)); else if (uPat > 0.5) top = mix(top, uAcc, smoothstep(0.42, 0.5, abs(fract(vBY * 11.0) - 0.5) * 2.0 - 0.1));
        vec3 cloth = vBY > 0.845 ? top : uBot; diffuseColor.rgb = mix(c, cloth * (0.35 + l * 6.0), k); }`); };
    m.customProgramCacheKey = () => 'dress'; };
  const root = new THREE.Group(), model = man.scene; root.add(model);
  model.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (!o.material.userData.w) { o.material.userData.w = 1; o.material.roughness = 0.78; wetify(o.material, 0.4); dress(o.material); } } });
  const mixer = new THREE.AnimationMixer(model), act = {}; for (const c of man.animations) act[/run/.test(c.name) ? 'run' : 'idle'] = mixer.clipAction(c);
  act.run.play(); mixer.update(0.1); model.updateMatrixWorld(true); act.idle?.stop();
  { const b = new THREE.Box3(), v = new THREE.Vector3(); model.traverse((o) => { if (o.isSkinnedMesh) { o.skeleton.update(); const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i += 3) { o.getVertexPosition(i, v); b.expandByPoint(v.applyMatrix4(o.matrixWorld)); } } }); const s = 1.82 / (b.max.y - b.min.y); model.scale.multiplyScalar(s); model.position.y -= b.min.y * s; root.userData.size = b.getSize(new THREE.Vector3()).toArray(); }
  model.rotation.y = Math.PI;
  /* Bacaklar animasyon klibinden gelir; kollar, gövde, baş, sıçrama ve yön değiştirme eğilmesi
     her karede kemiklere işlenir. Modelin kendi ekseninde ön = +z, sol = +x. */
  const bone = {}; model.traverse((o) => { if (o.isBone) bone[o.name.replace(/_0*\d+$/, '').replace(/\s/g, '_')] = o; });
  const all = Object.values(bone), rest = all.map((b) => b.quaternion.clone());
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qR = new THREE.Quaternion(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), vD = new THREE.Vector3();
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  // kemiği model eksenlerinde q kadar döndür
  function turnWorld(b, q) { b.parent.getWorldQuaternion(qB); b.quaternion.premultiply(qA.copy(qB).invert().multiply(q).multiply(qB)); b.updateWorldMatrix(false, true); }
  function rot(b, axis, a) { model.getWorldQuaternion(qR); turnWorld(b, new THREE.Quaternion().setFromAxisAngle(vD.copy(axis).applyQuaternion(qR), a)); }
  const dirOf = (b, c, out) => { b.getWorldPosition(vA); c.getWorldPosition(out); out.sub(vA).normalize().applyQuaternion(model.getWorldQuaternion(qR).invert()); return out; };
  // kemiği, çocuğu verilen model yönünü gösterecek şekilde çevir (k: karışım)
  function aim(b, c, x, y, z, k = 1) { dirOf(b, c, vB); vD.set(x, y, z).normalize(); if (k < 1) vD.lerpVectors(vB, vD, k).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(vB, vD); model.getWorldQuaternion(qR); turnWorld(b, qR.clone().multiply(q).multiply(qR.clone().invert())); }
  const st = { yaw: 0, yv: 0, roll: 0, rv: 0, pitch: 0, limp: 0, t: 0, d: 0, look: 0 };
  const spring = (p, v, goal, dt, w = 13, z = 0.72) => { const h = Math.min(dt, 0.033); st[v] += ((goal - st[p]) * w * w - 2 * z * w * st[v]) * h; st[p] += st[v] * h; };
  const thigh = { L: [bone.Upper_Leg_L, bone.Lower_Leg_L], R: [bone.Upper_Leg_R, bone.Lower_Leg_R] }, tv = new THREE.Vector3();
  const hero = {
    root, mixer, bone, st,
    wear(o) { if (o.raw) { cloth.uTop.value.setRGB(0.52, 0.135, 0.04); cloth.uBot.value.setRGB(0.10, 0.12, 0.17); } else { cloth.uTop.value.set(o.top); cloth.uBot.value.set(o.bot); } cloth.uAcc.value.set(o.acc); cloth.uPat.value = o.pat; },
    update(dt, mode, speed, pl) {
      if (dt <= 0) return; st.t += dt;
      all.forEach((b, n) => b.quaternion.copy(rest[n])); // işlenen katmanı geri al, klip temiz uygulansın
      const dead = mode === 'dead'; st.limp += ((dead ? 1 : 0) - st.limp) * Math.min(1, dt * (dead ? 9 : 30));
      if (!dead) st.limp = st.limp < 0.02 ? 0 : st.limp;
      const effort = Math.min(1, (speed - 13) / 30);
      act.run.timeScale = dead ? 0.05 : Math.max(0.8, 0.98 + effort * 0.32 - pl.vz * 0.018 + Math.abs(pl.vx) * 0.008);
      mixer.update(dt); all.forEach((b, n) => rest[n].copy(b.quaternion));
      // gidilen yöne dönme ve ağırlık aktarma: yaylı, hafif gecikmeli
      spring('yaw', 'yv', dead ? 0 : -pl.vx * 0.034, dt); spring('roll', 'rv', dead ? 0 : -pl.vx * 0.012, dt, 10, 0.6); st.pitch += ((dead ? 0 : 0.1 + effort * 0.07 - pl.vz * 0.014) - st.pitch) * Math.min(1, dt * 8);
      root.rotation.set(0, st.yaw, st.roll); root.updateWorldMatrix(true, true);
      const f = (s) => dirOf(thigh[s][0], thigh[s][1], tv).z, lz = f('L'), rz = f('R'), d = lz - rz, run = 1 - st.limp; st.d = d;
      const spread = Math.min(1, Math.abs(d) / 1.05);
      root.position.y = (0.085 + effort * 0.03) * spread * spread * run; // iki ayak yerden kesilince uçuş evresi
      if (run > 0.02) {
        for (const s of ['L', 'R']) { const fw = s === 'L' ? lz : rz; rot(thigh[s][0], X, -Math.max(0, fw) * (0.22 + effort * 0.2) * run); if (fw > 0) rot(thigh[s][1], X, fw * 0.25 * run); }
        rot(bone.Hips, Z, d * 0.035 * run);
        rot(bone.Spine, X, st.pitch * 0.6 * run); rot(bone.Spine, Y, d * 0.09 * run); rot(bone.Spine_1, X, st.pitch * 0.4 * run); rot(bone.Chest, Y, (d * 0.13 - st.yaw * 0.35) * run); rot(bone.Chest, Z, -d * 0.03 * run);
        st.look += (-pl.vx * 0.02 - st.look) * Math.min(1, dt * 10);
        rot(bone.Neck, Y, (-d * 0.1 - st.yaw * 0.25) * run); rot(bone.Head, Y, (-d * 0.1 + st.look) * run); rot(bone.Head, X, -st.pitch * 0.75 * run);
        for (const [s, sd] of [['L', 1], ['R', -1]]) { // kol, karşı bacakla birlikte öne gelir
          const a = -sd * d * (0.62 + effort * 0.2) - 0.16, el = 1.42 + 0.32 * -sd * d + Math.sin(st.t * 1.7 + sd) * 0.04, k = 0.94 * run;
          rot(bone['Clavicle_' + s], Y, -d * 0.08 * run);
          aim(bone['Upper_Arm_' + s], bone['Lower_Arm_' + s], sd * (0.2 + 0.07 * Math.abs(a)), -Math.cos(a), Math.sin(a), k);
          aim(bone['Lower_Arm_' + s], bone['Hand_' + s], sd * (0.05 - 0.3 * Math.max(0, a)), -Math.cos(a + el), Math.sin(a + el), k);
        }
      }
      if (st.limp > 0.02) { // çarpma: havada savrulan, yere inince gevşeyen gövde
        const air = Math.min(1, pl.y * 1.6 + Math.abs(pl.vy) * 0.08), w = st.limp, n = (o, q) => Math.sin(st.t * q + o) * air;
        rot(bone.Spine, X, (0.25 * n(0, 7) - 0.12 * air) * w); rot(bone.Chest, Y, 0.35 * n(1, 6) * w); rot(bone.Head, X, (-0.25 * air + 0.2 * n(2, 9)) * w); rot(bone.Head, Y, 0.55 * (1 - air) * w);
        for (const [s, sd] of [['L', 1], ['R', -1]]) {
          aim(bone['Upper_Arm_' + s], bone['Lower_Arm_' + s], sd * (0.9 + 0.2 * n(sd, 8)), (sd > 0 ? 0.75 : 0.1) * (1 - air) + 0.5 * air + 0.6 * n(sd * 2, 10), 0.1 + 0.6 * n(sd * 3, 9), 0.9 * w);
          aim(bone['Lower_Arm_' + s], bone['Hand_' + s], sd * (0.35 + 0.3 * air), (sd > 0 ? 0.9 : -0.5) + 0.5 * n(sd + 4, 11), 0.25 + 0.6 * n(sd + 2, 12), 0.9 * w);
          aim(thigh[s][0], thigh[s][1], sd * (0.2 + 0.15 * air), -0.95, (sd > 0 ? 0.3 : -0.05) + 0.7 * n(sd * 1.7, 9), 0.9 * w);
          aim(thigh[s][1], bone['Foot_' + s], sd * 0.1, -0.85, -(sd > 0 ? 0.55 : 0.12) - 0.5 * air - 0.3 * n(sd * 2.2, 10), 0.9 * w);
        }
      }
    },
  };

  /* ---- Toz / duman ve enkaz ---- */
  const smoke = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 70; i++) { const a = rand(0, 6.28), d = rand(0, 34), X = 64 + Math.cos(a) * d, Y = 64 + Math.sin(a) * d, r = rand(12, 28), g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, 'rgba(255,255,255,.075)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); })();
  const debrisGeo = [new THREE.BoxGeometry(1, 0.25, 1.4), new THREE.TetrahedronGeometry(0.9), new THREE.BoxGeometry(0.4, 0.4, 1.6)];
  const particle = (solid) => solid ? Object.assign(new THREE.Mesh(pick(debrisGeo), new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.3, transparent: true })), { castShadow: true }) : new THREE.Sprite(new THREE.SpriteMaterial({ map: smoke, transparent: true, depthWrite: false, rotation: rand(0, 6) }));

  return { build, hero, particle, onWeather(w) { beam.opacity = 0.1 + w * 0.42; glow.color.setRGB(1.5, 1.42, 1.25).multiplyScalar(1 + w * 0.6); }, setCoat(on) { paintBase.clearcoat = on ? 1 : 0; } };
}
