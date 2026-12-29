// Koşucunun hareketi. Koşu, hazır bir klip değil her karede hesaplanır:
//  - Yere basan ayak zemine sabitlenir ve zeminle birlikte geriye gider (kaymaz); diz ve kalça ters kinematikle bulunur.
//  - Adım sıklığı, temas süresi ve sıçrama yüksekliği gerçek hızdan çıkar (uçuş evresi serbest düşme parabolüdür).
//  - Gövde ivmeye yatar: yöne dönüşte içe, frende arkaya. Çarpmada iskelet fizik benzetimine geçer.
// Dünya eksenleri: ileri = -z, sağ = +x, yukarı = +y. Yalnızca görünümdür; konum ve çarpışma game.js'tedir.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), FWD = V(0, 0, -1), TAU = Math.PI * 2, GAP = 0.02; // GAP: kök zeminin 2 cm üstünde durur
// Havadaki bacak: [zaman, ayak bileği ileri, yükseklik, topuk kalkışı]; ilk ve son satır yere basıştan gelir
const SWING = [[0, 0, 0, 0], [0.16, -0.60, 0.40, 1.15], [0.33, -0.44, 0.60, 1.05], [0.5, -0.06, 0.58, 0.72], [0.66, 0.27, 0.45, 0.3], [0.83, 0.46, 0.27, -0.1], [1, 0, 0, 0]];

export function createMotion(root, model, clips, bone, SLOPE) {
  const mixer = new THREE.AnimationMixer(model), idle = mixer.clipAction(clips.idle); idle.play(); mixer.update(0); model.updateWorldMatrix(true, true);
  const all = Object.values(bone), hipsPos = bone.Hips.position, pose = all.map(() => Q()), last = all.map(() => Q()), hipIdle = V(), hipLast = V(), BANK = -Math.atan(SLOPE);
  const at = (b, o) => { b.updateWorldMatrix(true, false); return o.setFromMatrixPosition(b.matrixWorld); };
  const m4 = new THREE.Matrix4(), bx = V(), by = V(), bz = V();
  const basis = (d, k, o) => { bx.copy(d).normalize(); bz.crossVectors(bx, k).normalize(); by.crossVectors(bz, bx); return o.setFromRotationMatrix(m4.makeBasis(bx, by, bz)); };

  /* ---- Dinlenme duruşundan başvuru ölçüleri ---- */
  const ref = {}, p0 = {}; for (const k in bone) { ref[k] = bone[k].getWorldQuaternion(Q()); p0[k] = at(bone[k], V()); }
  let floor = 9; { const v = V(); model.traverse((o) => { if (!o.isSkinnedMesh) return; o.skeleton.update(); const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { o.getVertexPosition(i, v); floor = Math.min(floor, v.applyMatrix4(o.matrixWorld).y); } }); }
  const limb = (b, c, k = FWD) => { const d = p0[c].clone().sub(p0[b]); return { b: bone[b], len: d.length(), fix: basis(d, k, Q()).invert().multiply(ref[b]) }; };
  const S = ['L', 'R'], sgn = { L: -1, R: 1 }, leg = {}, arm = {};
  for (const s of S) {
    const f = p0['Toes_' + s].clone().sub(p0['Foot_' + s]), yaw = Math.atan2(f.x, -f.z), un = Q().setFromAxisAngle(Y, yaw);
    leg[s] = { up: limb('Upper_Leg_' + s, 'Lower_Leg_' + s), lo: limb('Lower_Leg_' + s, 'Foot_' + s), foot: un.clone().multiply(ref['Foot_' + s]), toe: un.clone().multiply(ref['Toes_' + s]), f0: Math.hypot(f.x, f.z), hA: p0['Foot_' + s].y - floor, hB: p0['Toes_' + s].y - floor,
      down: false, ball: V(), lift: [0, 0, 0], ank: V(), pitch: 0, x: 0 };
    arm[s] = { up: limb('Upper_Arm_' + s, 'Lower_Arm_' + s), lo: limb('Lower_Arm_' + s, 'Hand_' + s) };
  }
  const hipMid0 = p0.Upper_Leg_L.clone().add(p0.Upper_Leg_R).multiplyScalar(0.5), hipOff = p0.Hips.clone().sub(hipMid0), LEG = leg.L.up.len + leg.L.lo.len;
  const HIP = Math.min(hipMid0.y - floor, LEG + leg.L.hA - 0.012), hw = Math.abs(p0.Upper_Leg_R.x - p0.Upper_Leg_L.x) / 2;

  /* ---- Kemik yardımcıları (hepsi dünya eksenlerinde) ---- */
  const qP = Q(), qT = Q(), qD = Q(), q1 = Q(), vH = V(), vK = V(), vD = V(), vP = V(), vT = V(), org = V();
  const setW = (b, q) => { b.parent.getWorldQuaternion(qP); b.quaternion.copy(qP.invert().multiply(q)); };
  const euler = (yaw, pitch, roll, o) => o.setFromAxisAngle(Z, roll).multiply(q1.setFromAxisAngle(Y, yaw)).multiply(q1.setFromAxisAngle(X, pitch));
  const body = (n, yaw, pitch, roll) => setW(bone[n], euler(yaw, pitch, roll, qD).multiply(ref[n]));
  const seg = (l, d, k) => setW(l.b, basis(d, k, qT).multiply(l.fix));
  function hipsTo(p, q) { setW(bone.Hips, qT.copy(q).multiply(ref.Hips)); vT.copy(hipOff).applyQuaternion(q).add(p); bone.Hips.parent.updateWorldMatrix(true, false); hipsPos.copy(bone.Hips.parent.worldToLocal(vT)); }
  // iki kemikli ters kinematik: ayak bileği hedefe, diz kutup yönüne
  function legTo(s, ank, pole) {
    const l = leg[s], a = l.up.len, b = l.lo.len; at(l.up.b, vH); vD.subVectors(ank, vH); const L = clamp(vD.length(), Math.abs(a - b) + 0.05, (a + b) * 0.997); vD.normalize();
    const c = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), sn = Math.sqrt(1 - c * c); vP.copy(pole).addScaledVector(vD, -pole.dot(vD)).normalize();
    vK.copy(vD).multiplyScalar(c).addScaledVector(vP, sn); const kn = vT.copy(vD).multiplyScalar(L).addScaledVector(vK, -a).normalize().clone();
    seg(l.up, vK, pole); seg(l.lo, kn, vP.addScaledVector(vD, 0.001));
  }
  const footTo = (s, yaw, pitch, toeFlat) => { const l = leg[s]; q1.setFromAxisAngle(Y, yaw); qD.copy(q1).multiply(qT.setFromAxisAngle(X, -pitch)); const t = qD.clone().multiply(l.foot); setW(bone['Foot_' + s], t); qD.setFromAxisAngle(Y, yaw).multiply(qT.setFromAxisAngle(X, lerp(-pitch, -BANK, toeFlat))); setW(bone['Toes_' + s], qD.clone().multiply(l.toe)); };

  /* ---- Durum ---- */
  const st = { t: 0, ph: 0, go: 0, steps: 0, yaw: 0, yv: 0, roll: 0, rv: 0, pitch: 0.1, pv: 0, sx: 0, sz: 0, vm: 0, dead: false, hip: 0, hv: 0 };
  const spring = (p, v, goal, dt, w, z) => { const h = Math.min(dt, 0.034) / 2; for (let i = 0; i < 2; i++) { st[v] += ((goal - st[p]) * w * w - 2 * z * w * st[v]) * h; st[p] += st[v] * h; } };
  const key = (t, l, end) => { // zamana göre Catmull-Rom
    let i = 0; while (i < SWING.length - 2 && t > SWING[i + 1][0]) i++;
    const P = (n) => (n <= 0 ? l.lift : n >= SWING.length - 1 ? end : null), T = (n) => SWING[clamp(n, 0, SWING.length - 1)][0], h = T(i + 1) - T(i), u = (t - T(i)) / h, out = [0, 0, 0];
    for (let c = 0; c < 3; c++) { const g = (n) => { n = clamp(n, 0, SWING.length - 1); return P(n) ? P(n)[c] : SWING[n][c + 1] * (c < 2 ? LEG / 0.86 : 1); }; const m = (n) => (T(n + 1) === T(n - 1) ? 0 : (g(n + 1) - g(n - 1)) / (T(n + 1) - T(n - 1))) * h; const a = g(i), b = g(i + 1), u2 = u * u, u3 = u2 * u; out[c] = (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m(i) + (3 * u2 - 2 * u3) * b + (u3 - u2) * m(i + 1); }
    return out;
  };
  const ankleOf = (l, th) => [-l.f0 * Math.cos(th) + (l.hA - l.hB) * Math.sin(th), l.f0 * Math.sin(th) + (l.hA - l.hB) * Math.cos(th)]; // parmak kökünden bileğe (ileri, yukarı)

  function run(dt, gs, pl) {
    const w = Math.max(0.5, gs - pl.vz), vx = pl.vx, sp = Math.hypot(w, vx), dx = vx / sp, dz = -w / sp; st.vm += (sp - st.vm) * Math.min(1, dt * 7);
    const eff = clamp((st.vm - 12) / 34, 0, 1), f = clamp(1.42 + st.vm * 0.0185, 1.35, 2.3), L = 0.74 * LEG / 0.86, tc = Math.min(L / Math.max(sp, 1), 0.36 / f), duty = tc * f;
    st.ph += dt * f;
    // ağırlık: hızın yavaş izleyicisiyle farkı ivmenin yönünü verir
    st.sx += (vx - st.sx) * Math.min(1, dt * 5.5); st.sz += (pl.vz - st.sz) * Math.min(1, dt * 4.5); const ax = vx - st.sx, az = pl.vz - st.sz;
    spring('yaw', 'yv', clamp(-Math.atan2(vx, w), -0.85, 0.85), dt, 15, 0.85); spring('roll', 'rv', clamp(-ax * 0.03 - vx * 0.006, -0.42, 0.42), dt, 13, 0.75);
    spring('pitch', 'pv', clamp(0.19 + eff * 0.09 - az * 0.034 - pl.vz * 0.012, -0.2, 0.5), dt, 12, 0.8);
    const c = Math.cos(TAU * (st.ph - 0.03)), hop = (st.ph * 2) % 1, d2 = duty * 2, tf = Math.max(0, 0.5 / f - tc), H = Math.min(0.085, 1.2 * tf * tf) * smooth(st.go), brake = clamp(az / 9 + pl.vz / 22, 0, 1), turn = clamp(Math.abs(ax) / 12, 0, 1);
    const dip = -0.08 - 0.03 * brake - 0.025 * turn, y = hop < d2 ? dip - 0.028 * Math.sin(Math.PI * hop / d2) : dip + 4 * H * ((hop - d2) / (1 - d2)) * (1 - (hop - d2) / (1 - d2));
    root.updateWorldMatrix(true, false); org.setFromMatrixPosition(root.matrixWorld); const gy = (z) => org.y - GAP - z * SLOPE;
    // leğen kemiği, omurga, baş
    const yaw = st.yaw, ro = st.roll, pi = -st.pitch;
    vH.set(org.x - Math.sin(ro) * 0.5 - c * 0.012, org.y - GAP + HIP + y, org.z + Math.sin(pi) * 0.12 + brake * 0.05); hipsTo(vH.clone(), euler(yaw * 0.8 - c * 0.15, pi * 0.55 - 0.05, ro * 0.55 - c * 0.045, qD).clone());
    body('Spine', yaw * 0.72 - c * 0.06, pi * 0.75, ro * 0.7 - c * 0.01); body('Spine_1', yaw * 0.64 + c * 0.05, pi * 0.95, ro * 0.85 + c * 0.015);
    const cy = yaw * 0.55 + c * (0.17 + eff * 0.05), cr = ro * 0.95 + c * 0.03; body('Chest', cy, pi * 1.08, cr); const qC = euler(cy, pi * 0.7, cr, Q());
    const sway = Math.sin(st.t * 0.9) * 0.03; body('Neck', yaw * 0.4 + c * 0.05 + sway * 0.5, pi * 0.75, ro * 0.6); body('Head', yaw * 0.3 + sway, pi * 0.22 - 0.03 - y * 0.25, ro * 0.3);
    // bacaklar
    for (const s of S) {
      const l = leg[s], p = (((st.ph + (s === 'L' ? 0 : 0.5)) % 1) + 1) % 1, stance = p < duty, fy = -Math.atan2(dx, -dz) * 0.85 - sgn[s] * 0.07, lane = sgn[s] * hw * 0.55;
      const land = 0.43 * L; let pit, flat = 1; const ty = (z) => gy(z) + l.hB;
      if (stance) {
        const u = p / duty;
        if (!l.down) { l.down = true; if (st.go > 0.5) st.steps++; const e = u * tc; l.ball.set(lane * -dz + dx * land - vx * e, 0, lane * dx + dz * land + w * e); }
        else { l.ball.x -= vx * dt; l.ball.z += w * dt; }
        pit = 0.95 * Math.pow(clamp((u - 0.3) / 0.7, 0, 1), 1.4); const [aa, ah] = ankleOf(l, pit + 0); l.ank.set(l.ball.x + dx * aa, ty(l.ball.z) + ah - aa * dz * SLOPE, l.ball.z + dz * aa); pit += BANK;
      } else {
        if (l.down) { l.down = false; const fw = l.ank.x * dx + l.ank.z * dz; l.lift = [fw, l.ank.y - gy(l.ank.z), l.pitch]; l.x = l.ank.x * -dz + l.ank.z * dx; }
        const t = (p - duty) / (1 - duty), [ea, eh] = ankleOf(l, 0), [a, hh, th] = key(t, l, [land + ea, l.hB + eh, BANK]), lx = lerp(l.x, lane, smooth(t * 1.6)), up = 1 + (eff - 0.4) * 0.16 * Math.sin(Math.PI * t) - brake * 0.12 * Math.sin(Math.PI * t);
        pit = th; const tilt = th - BANK, min = tilt > 0 ? l.hB + ankleOf(l, tilt)[1] : l.hA + 0.07 * Math.sin(-tilt); // burun ya da topuk zemine girmesin
        l.ank.set(lx * -dz + dx * a, gy(lx * dx + dz * a) + Math.max(hh * up, min), lx * dx + dz * a); flat = smooth((0.12 - t) / 0.12);
        if (t > 0.9) flat = 0;
      }
      l.pitch = pit; vT.set(Math.sin(-yaw * 0.85) + sgn[s] * 0.1, 0.05, -Math.cos(yaw * 0.85)); const pole = vT.clone(); legTo(s, vD.copy(l.ank).add(vP.set(org.x, 0, org.z)).clone(), pole); footTo(s, fy, pit, flat);
    }
    // kollar: karşı bacakla birlikte, dirsek önde kapanır arkada açılır; dönüşte dengelemek için açılır
    for (const s of S) {
      const k = sgn[s], c2 = Math.cos(TAU * (st.ph - 0.055)) * k, a = (c2 > 0 ? 0.62 : 0.82) * (0.86 + eff * 0.28) * c2 - 0.12 + Math.sin(st.t * 1.3 + k) * 0.03, el = 1.52 + 0.34 * c2 + 0.12 * Math.sin(TAU * st.ph * 2), open = 0.17 + 0.1 * Math.max(0, -c2) + turn * (Math.sign(ax) === k ? 0.18 : 0.5) + brake * 0.3;
      const inn = 0.06 + 0.3 * Math.max(0, a); q1.setFromAxisAngle(Y, 0);
      vD.set(k * open, -Math.cos(a), -Math.sin(a)).applyQuaternion(qC); vP.set(0, Math.sin(a), -Math.cos(a)).applyQuaternion(qC); seg(arm[s].up, vD.clone(), vP.clone());
      const e2 = a + el * (1 - 0.25 * turn * 0.6 - brake * 0.15); vD.set(k * (open * 0.5 - inn), -Math.cos(e2), -Math.sin(e2)).applyQuaternion(qC); vP.set(0, Math.sin(e2), -Math.cos(e2)).applyQuaternion(qC); seg(arm[s].lo, vD.clone(), vP.clone());
    }
  }

  /* ---- Bekleme: klip + yokuşa oturan ayaklar + ağırlık değiştirme ---- */
  function stand(dt) {
    mixer.update(dt); root.updateWorldMatrix(true, true); org.setFromMatrixPosition(root.matrixWorld);
    const sh = Math.sin(st.t * 0.55) * 0.022, A = {}; for (const s of S) A[s] = at(bone['Foot_' + s], V());
    at(bone.Hips, vH); vH.x += sh; let up = 9; // kalça, uzun kalan bacak neredeyse düz olacak yükseklikte
    for (const s of S) { const g = A[s]; g.y = org.y - GAP + leg[s].hA - (g.z - org.z) * SLOPE; at(leg[s].up.b, vK); up = Math.min(up, g.y + Math.sqrt(Math.max(0, (LEG * 0.994) ** 2 - (vK.x + sh - g.x) ** 2 - (vK.z - g.z) ** 2)) - vK.y); }
    vH.y += up; bone.Hips.parent.updateWorldMatrix(true, false); hipsPos.copy(bone.Hips.parent.worldToLocal(vH));
    for (const s of S) { legTo(s, A[s], V(sgn[s] * 0.18, 0, -1)); footTo(s, -sgn[s] * 0.2, BANK, 1); }
    const look = Math.sin(st.t * 0.37) * Math.sin(st.t * 0.83) * 0.45; bone.Head.getWorldQuaternion(qT); setW(bone.Head, q1.setFromAxisAngle(Y, look).multiply(qT).clone());
  }

  /* ---- Çarpma: eklemler nokta kütle, kemikler sabit uzunluk (Verlet) ---- */
  const NODES = ['Head', 'Neck', 'Upper_Arm_L', 'Upper_Arm_R', 'Lower_Arm_L', 'Lower_Arm_R', 'Hand_L', 'Hand_R', 'Upper_Leg_L', 'Upper_Leg_R', 'Lower_Leg_L', 'Lower_Leg_R', 'Foot_L', 'Foot_R'];
  const RAD = { Head: 0.12, Neck: 0.1, Upper_Arm: 0.1, Lower_Arm: 0.055, Hand: 0.045, Upper_Leg: 0.12, Lower_Leg: 0.07, Foot: 0.07 };
  const pts = {}; for (const n of NODES) pts[n] = { p: V(), o: V(), r: RAD[n.replace(/_[LR]$/, '')], m: /Hand|Lower_Arm|Foot/.test(n) ? 2.2 : /Upper_Leg/.test(n) ? 0.6 : 1 };
  const D = (a, b) => p0[a].distanceTo(p0[b]), rigid = [], minD = [];
  { const T = ['Neck', 'Upper_Arm_L', 'Upper_Arm_R', 'Upper_Leg_L', 'Upper_Leg_R']; T.forEach((a, i) => T.slice(i + 1).forEach((b) => rigid.push([a, b, D(a, b)]))); rigid.push(['Head', 'Neck', D('Head', 'Neck')]);
    for (const s of S) { rigid.push(['Upper_Arm_' + s, 'Lower_Arm_' + s, arm[s].up.len], ['Lower_Arm_' + s, 'Hand_' + s, arm[s].lo.len], ['Upper_Leg_' + s, 'Lower_Leg_' + s, leg[s].up.len], ['Lower_Leg_' + s, 'Foot_' + s, leg[s].lo.len]);
      minD.push(['Upper_Leg_' + s, 'Foot_' + s, LEG * 0.66], ['Upper_Arm_' + s, 'Hand_' + s, 0.3], ['Upper_Arm_' + s, 'Lower_Leg_' + s, 0.6], ['Head', 'Upper_Arm_' + s, D('Head', 'Upper_Arm_' + s) * 0.86], ['Lower_Arm_' + s, 'Upper_Leg_' + s, 0.2], ['Hand_' + s, 'Upper_Leg_' + s, 0.16]); }
    minD.push(['Lower_Leg_L', 'Lower_Leg_R', 0.17], ['Foot_L', 'Foot_R', 0.15], ['Head', 'Upper_Leg_L', 0.55], ['Head', 'Upper_Leg_R', 0.55]); }
  const f1 = V(), f2 = V(), f3 = V(), up = V(), rt = V(), fr = V(), mid = V(); let rest = 0, fade = 0;
  const frame = (l, r, top) => { rt.subVectors(pts[r].p, pts[l].p); up.copy(top); fr.crossVectors(up, rt).normalize(); }; // fr: gövdenin önü
  function link([a, b, L], soft) { const A = pts[a], B = pts[b]; f1.subVectors(B.p, A.p); const d = f1.length() || 1e-4; if (soft && d >= L) return; f1.multiplyScalar((d - L) / d / (A.m + B.m) * (soft ? 0.5 : 1)); A.p.addScaledVector(f1, A.m); B.p.addScaledVector(f1, -B.m); }
  function fall(pl) {
    const twist = (Math.random() - 0.5) * 5, sub = 1 / 240; for (const n of NODES) { const q = pts[n]; at(bone[n], q.p); const hh = q.p.y - org.y - 1.0, side = q.p.x - org.x; f1.set(pl.vx + hh * pl.vx * 0.25, pl.vy * 0.82 - side * pl.vx * 0.2, pl.vz * 0.03 - hh * 5.2 + side * twist).add(f2.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)); q.o.copy(q.p).addScaledVector(f1, -sub); }
    rest = 0; fade = 0; st.dead = true; all.forEach((b, i) => last[i].copy(b.quaternion)); hipLast.copy(hipsPos); st.acc = 0;
  }
  function tumble(dt, gs) {
    const sub = 1 / 240; st.acc = Math.min(st.acc + dt, 0.1); let n = Math.floor(st.acc / sub); st.acc -= n * sub; if (rest > 1.2) n = 0;
    while (n-- > 0) {
      let mv = 0; for (const k of NODES) { const q = pts[k]; f1.subVectors(q.p, q.o).multiplyScalar(0.9985); mv = Math.max(mv, f1.lengthSq()); q.o.copy(q.p); q.p.add(f1); q.p.y -= 20 * sub * sub; }
      frame('Upper_Leg_L', 'Upper_Leg_R', f2.addVectors(pts.Upper_Arm_L.p, pts.Upper_Arm_R.p).sub(pts.Upper_Leg_L.p).sub(pts.Upper_Leg_R.p).clone());
      for (const s of S) { // diz öne, dirsek arkaya bükülür
        for (const [a, b, c, sg, th] of [['Upper_Leg_', 'Lower_Leg_', 'Foot_', 1, 0.03], ['Upper_Arm_', 'Lower_Arm_', 'Hand_', -1, 0.03]]) { const B = pts[b + s]; mid.addVectors(pts[a + s].p, pts[c + s].p).multiplyScalar(0.5); const e = f1.subVectors(B.p, mid).dot(fr) * sg; if (e < th) { B.p.addScaledVector(fr, (th - e) * sg * 0.3); pts[c + s].p.addScaledVector(fr, -(th - e) * sg * 0.15); pts[a + s].p.addScaledVector(fr, -(th - e) * sg * 0.15); } }
      }
      for (let i = 0; i < 7; i++) { for (const r of rigid) link(r); for (const r of minD) link(r, true);
        for (const k of NODES) { const q = pts[k], g = -q.p.z * SLOPE + q.r; if (q.p.y < g) { const pen = g - q.p.y; q.p.y = g; if (i === 6 || pen > 0.002) { q.o.y = lerp(q.o.y, q.p.y + (q.p.y - q.o.y) * 0.12, 0.8); q.o.x = lerp(q.o.x, q.p.x, 0.07); q.o.z = lerp(q.o.z, q.p.z - gs * 0.05 * sub, 0.07); } } } }
      rest = mv < 1.2e-6 ? rest + sub : 0;
    }
    // noktalardan iskelete
    const P = (k) => pts[k].p; mid.addVectors(P('Upper_Leg_L'), P('Upper_Leg_R')).multiplyScalar(0.5); f3.addVectors(P('Upper_Arm_L'), P('Upper_Arm_R')).multiplyScalar(0.5).sub(mid);
    const turnOf = (r0, u0, r, u, o) => { basis(u, r, o); return o.multiply(basis(u0, r0, Q()).invert()); };
    const u0 = p0.Upper_Arm_L.clone().add(p0.Upper_Arm_R).multiplyScalar(0.5).sub(hipMid0), qa = turnOf(p0.Upper_Leg_R.clone().sub(p0.Upper_Leg_L), u0, f1.subVectors(P('Upper_Leg_R'), P('Upper_Leg_L')), f3, Q()), qb = turnOf(p0.Upper_Arm_R.clone().sub(p0.Upper_Arm_L), u0, f1.subVectors(P('Upper_Arm_R'), P('Upper_Arm_L')), f3, Q());
    hipsTo(mid.clone(), qa); setW(bone.Spine, qT.slerpQuaternions(qa, qb, 0.33).clone().multiply(ref.Spine)); setW(bone.Spine_1, qT.slerpQuaternions(qa, qb, 0.66).clone().multiply(ref.Spine_1)); setW(bone.Chest, qb.clone().multiply(ref.Chest));
    const qh = turnOf(X, p0.Head.clone().sub(p0.Neck), f1.subVectors(P('Upper_Arm_R'), P('Upper_Arm_L')), f2.subVectors(P('Head'), P('Neck')), Q()); setW(bone.Neck, qT.slerpQuaternions(qb, qh, 0.5).clone().multiply(ref.Neck)); setW(bone.Head, qh.multiply(ref.Head));
    const fa = FWD.clone().applyQuaternion(qa), fb = FWD.clone().applyQuaternion(qb);
    for (const s of S) {
      const chain = (l, a, b, c, face, sg) => { const d1 = P(b).clone().sub(P(a)), d2 = P(c).clone().sub(P(b)); const k = d1.clone().normalize().sub(d2.clone().normalize()).multiplyScalar(sg).addScaledVector(face, 0.12); seg(l.up, d1, k); seg(l.lo, d2, k); };
      chain(leg[s], 'Upper_Leg_' + s, 'Lower_Leg_' + s, 'Foot_' + s, fa, 1); chain(arm[s], 'Upper_Arm_' + s, 'Lower_Arm_' + s, 'Hand_' + s, fb, -1);
      bone['Foot_' + s].quaternion.copy(footLoc[s]); bone['Toes_' + s].quaternion.copy(toeLoc[s]);
    }
    fade = Math.min(1, fade + dt / 0.07); if (fade < 1) { const k = smooth(fade); all.forEach((b, i) => { qT.copy(b.quaternion); b.quaternion.slerpQuaternions(last[i], qT, k); }); }
  }
  const footLoc = {}, toeLoc = {}; for (const s of S) { footLoc[s] = bone['Foot_' + s].quaternion.clone(); toeLoc[s] = bone['Toes_' + s].quaternion.clone(); }

  const base = all.map((b) => b.quaternion.clone()), hipBase = hipsPos.clone();
  return {
    st, pts, leg, hip: HIP,
    // mode: 'idle' | 'run' | 'dead'; gs: zeminin akış hızı (m/sn)
    update(dt, mode, gs, pl) {
      if (dt <= 0) return; st.t += dt;
      if (mode === 'dead') { if (!st.dead) fall(pl); tumble(dt, gs); return; }
      if (st.dead) { st.dead = false; Object.assign(st, { go: 0, yaw: 0, yv: 0, roll: 0, rv: 0, sx: 0, sz: 0, vm: 0 }); }
      all.forEach((b, i) => b.quaternion.copy(base[i])); hipsPos.copy(hipBase);
      const was = st.go; st.go = clamp(st.go + (mode === 'run' ? dt / 0.38 : -dt / 0.45), 0, 1); if (was === 0 && st.go > 0) { st.ph = 0.97; for (const s of S) { leg[s].down = false; leg[s].lift = [-0.1, leg[s].hA, BANK]; leg[s].x = sgn[s] * hw; } }
      const k = smooth(st.go);
      if (k < 1) { stand(dt); if (k > 0) { all.forEach((b, i) => pose[i].copy(b.quaternion)); hipIdle.copy(hipsPos); all.forEach((b, i) => b.quaternion.copy(base[i])); hipsPos.copy(hipBase); } }
      if (k > 0) { run(dt, gs, pl); if (k < 1) { all.forEach((b, i) => { qT.copy(b.quaternion); b.quaternion.slerpQuaternions(pose[i], qT, k); }); hipsPos.lerpVectors(hipIdle, hipsPos, k); } }
    },
  };
}
