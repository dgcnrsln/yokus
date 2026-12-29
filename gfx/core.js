// Grafik çekirdeği: renderer, gökyüzü, ışık, atmosfer, son işlem zinciri ve kalite kademeleri.
// Oynanışa hiçbir etkisi yoktur; game.js yalnızca buradaki görsel işlevleri çağırır.
import * as THREE from 'three';

export const SUN_DIR = new THREE.Vector3(-0.17, 0.5, -0.86).normalize();
const V3 = (v) => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;

/* ---- Atmosferik sis: mesafeyle üstel artar, güneşe bakan yönde ışığı saçar.
   scene.fog.near = güneş saçılımı gücü, scene.fog.far = görüş mesafesi ölçeği ---- */
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogV;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogV = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
 uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying vec3 vFogV;
 vec3 hazeColor(vec3 d){ float s = max(dot(d, ${V3(SUN_DIR)}), 0.0); return fogColor * (1.0 + fogNear * (vec3(0.9,0.55,0.22) * pow(s, 5.0) + vec3(0.5,0.32,0.12) * pow(s, 24.0))); }
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 float fogD = length(vFogV); float fogF = 1.0 - exp(-pow(fogD / fogFar, 1.45));
 gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeColor(vFogV / max(fogD, 1e-3)), fogF);
#endif`;

export const U = { time: { value: 0 }, wet: { value: 0 } };

/* ---- Kalite kademeleri ---- */
export const TIERS = [
  { name: 'Düşük', pr: 1.0, samples: 0, shadow: 1024, ao: false, bloom: false, detail: 60, coat: false, rain: 700, dist: 0.8 },
  { name: 'Orta', pr: 1.25, samples: 2, shadow: 1536, ao: false, bloom: true, detail: 95, coat: true, rain: 1400, dist: 1 },
  { name: 'Yüksek', pr: 1.5, samples: 4, shadow: 3072, ao: true, bloom: true, detail: 170, coat: true, rain: 2600, dist: 1 },
  { name: 'Ultra', pr: 2.0, samples: 4, shadow: 4096, ao: true, bloom: true, detail: 330, coat: true, rain: 3600, dist: 1 },
];

export function createCore(canvas, { isTouch, low = false }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping; // ton eşleme son geçişte
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xb9b0a6, 1, 190);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.5, 900);

  /* ---- Gökyüzü (Poly Haven HDRI, sıkıştırılmış HDR: x = c/(1+c)) ---- */
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { day: { value: null }, rain: { value: null }, wet: U.wet, haze: { value: new THREE.Color() }, glow: { value: 1 }, rot: { value: 0.628 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); }',
    fragmentShader: `uniform sampler2D day, rain; uniform float wet, glow, rot; uniform vec3 haze; varying vec3 vP;
      vec3 dec(vec3 c){ c = pow(c, vec3(2.2)); return c / max(1.0 - c, 0.004); }
      void main(){ vec3 d = normalize(vP); float el = asin(clamp(d.y, 0.0, 1.0)) / 1.5707963;
        float u = fract(atan(d.x, -d.z) / 6.2831853 + rot); vec2 uv = vec2(u, clamp(el, 0.003, 0.997));
        vec3 c = mix(dec(textureLod(day, uv, 0.0).rgb) * vec3(1.02,1.0,0.98), dec(textureLod(rain, uv, 0.0).rgb) * 0.75, wet);
        float s = max(dot(d, ${V3(SUN_DIR)}), 0.0);
        c += (vec3(1.0,0.72,0.42) * pow(s, 7.0) * 0.55 + vec3(1.0,0.85,0.65) * pow(s, 90.0) * 2.5 + vec3(1.0,0.9,0.75) * smoothstep(0.99935, 0.9998, s) * 60.0) * (1.0 - wet) * glow;
        vec3 hz = haze * (1.0 + glow * (vec3(0.9,0.55,0.22) * pow(s, 5.0) + vec3(0.5,0.32,0.12) * pow(s, 24.0)));
        c = mix(hz, c, smoothstep(0.015, 0.3, d.y));
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), skyMat);
  sky.frustumCulled = false; sky.renderOrder = -100; scene.add(sky);

  /* ---- Işıklar ---- */
  const sun = new THREE.DirectionalLight(0xffd7a3, 5.2);
  sun.castShadow = true; scene.add(sun, sun.target);
  const sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 46; sc.bottom = -34; sc.near = 1; sc.far = 330;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.2;
  const fill = new THREE.HemisphereLight(0xbcd0ea, 0x6d5c4c, 0.55); scene.add(fill);

  /* ---- Çevre aydınlatması: önce gökyüzü HDRI'ı, sonra sokağın kendisi küp haritaya çekilir ---- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;
  function captureEnv(hide = []) {
    const vis = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; });
    const cubeRT = new THREE.WebGLCubeRenderTarget(low ? 128 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cc = new THREE.CubeCamera(0.5, 800, cubeRT); cc.position.set(0, 4.5, -18); scene.add(cc);
    const skyScene = new THREE.Scene(); const s2 = sky.clone(); skyScene.add(s2);
    const prev = scene.environment; const a = pmrem.fromScene(skyScene, 0, 0.1, 800); scene.environment = a.texture;
    const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.needsUpdate = true;
    cc.update(renderer, scene);
    const b = pmrem.fromCubemap(cubeRT.texture); scene.environment = b.texture;
    if (envRT) envRT.dispose(); envRT = b; a.dispose(); cubeRT.dispose(); scene.remove(cc);
    renderer.shadowMap.autoUpdate = au; hide.forEach((o, i) => { o.visible = vis[i]; });
    return prev;
  }

  /* ---- Hava: 0 = altın saat, 1 = yağmur ---- */
  const DAY = new THREE.Color(0.60, 0.545, 0.49), RAIN = new THREE.Color(0.30, 0.325, 0.35);
  let exposure = 1;
  function setWeather(w) {
    U.wet.value = w;
    scene.fog.color.copy(DAY).lerp(RAIN, w); scene.fog.near = 0.72 - w * 0.66; scene.fog.far = 200 - w * 75;
    skyMat.uniforms.haze.value.copy(scene.fog.color); skyMat.uniforms.glow.value = scene.fog.near;
    sun.intensity = 5.2 * (1 - w) + 0.35 * w; sun.color.set(0xffd7a3).lerp(new THREE.Color(0xcfdcea), w);
    fill.intensity = 1.0 + w * 0.5; exposure = 1.32 + w * 0.5;
  }

  /* ---- Yağmur ---- */
  const RN = TIERS[3].rain;
  const rg = new THREE.BufferGeometry(); { const p = new Float32Array(RN * 6), e = new Float32Array(RN * 2);
    for (let i = 0; i < RN; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x, y, z, x, y, z], i * 6); e[i * 2] = 0; e[i * 2 + 1] = 1; }
    rg.setAttribute('position', new THREE.BufferAttribute(p, 3)); rg.setAttribute('e', new THREE.BufferAttribute(e, 1)); }
  const rainMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { time: U.time, wet: U.wet, cam: { value: new THREE.Vector3() }, slide: { value: 0 } },
    vertexShader: `attribute float e; uniform float time, slide; uniform vec3 cam; varying float vA; void main(){ vec3 b = vec3(34.0, 22.0, 46.0); vec3 p = position * b; p.y -= time * 24.0; p.z += slide; p.x += time * 1.2;
      p = mod(p - cam, b) - b * vec3(0.5, 0.42, 0.86) + cam; p += e * vec3(-0.03, 0.62, -0.12); vec4 mv = viewMatrix * vec4(p, 1.0); vA = (1.0 - e) * smoothstep(0.8, 3.0, -mv.z) * (1.0 - smoothstep(18.0, 40.0, -mv.z)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'uniform float wet; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.72,0.78,0.85), vA * 0.24 * wet); }' });
  const rain = new THREE.LineSegments(rg, rainMat); rain.frustumCulled = false; rain.renderOrder = 50; scene.add(rain);

  /* ---- Havada asılı toz ---- */
  const MN = 260, mg = new THREE.BufferGeometry(); { const p = new Float32Array(MN * 3); for (let i = 0; i < MN * 3; i++) p[i] = Math.random(); mg.setAttribute('position', new THREE.BufferAttribute(p, 3)); }
  const moteMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: U.time, wet: U.wet, cam: rainMat.uniforms.cam, slide: rainMat.uniforms.slide, px: { value: 1 } },
    vertexShader: `uniform float time, slide, px; uniform vec3 cam; varying float vA; void main(){ vec3 b = vec3(22.0, 9.0, 34.0); vec3 p = position * b; p += vec3(sin(time * 0.5 + position.z * 40.0) * 0.6, sin(time * 0.33 + position.x * 50.0) * 0.5 - time * 0.12, slide);
      p = mod(p - cam, b) - b * vec3(0.5, 0.45, 0.95) + cam; vec4 mv = viewMatrix * vec4(p, 1.0); vA = smoothstep(1.0, 4.0, -mv.z) * (1.0 - smoothstep(14.0, 32.0, -mv.z)) * (0.5 + 0.5 * sin(time * 2.0 + position.y * 90.0)); gl_PointSize = px * (10.0 + position.x * 16.0) / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'uniform float wet; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0,0.82,0.58) * vA * smoothstep(0.5, 0.0, d) * 0.55 * (1.0 - wet), 1.0); }' });
  const motes = new THREE.Points(mg, moteMat); motes.frustumCulled = false; motes.renderOrder = 51; scene.add(motes);

  /* ---- Son işlem: ortam kapatması (AO) -> parlama -> ton eşleme + renk ---- */
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.BufferGeometry());
  quad.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3)); quad.frustumCulled = false;
  const pass = (fs, uniforms, defs = {}) => new THREE.ShaderMaterial({ uniforms, defines: defs, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 uv_; void main(){ uv_ = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 uv_;\n' + fs });
  const draw = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(quad, quadCam); };
  const hf = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
  let main = null, aoA = null, aoB = null, bl = [], q = TIERS[2], scale = 1, W = 1, H = 1;
  const aoMat = pass(`uniform sampler2D dep; uniform vec4 pj; uniform vec2 nf, px; 
    float lz(vec2 u){ float d = texture2D(dep, u).x; return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }
    vec3 vp(vec2 u){ float z = lz(u); return vec3((u * 2.0 - 1.0) * pj.xy * z, -z); }
    void main(){ vec3 p = vp(uv_); if (-p.z > 85.0) { gl_FragColor = vec4(1.0, 1.0, 0.0, 1.0); return; }
      vec3 r = vp(uv_ + vec2(px.x, 0.0)) - p, l = p - vp(uv_ - vec2(px.x, 0.0)), t = vp(uv_ + vec2(0.0, px.y)) - p, b = p - vp(uv_ - vec2(0.0, px.y));
      vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
      float rn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853, occ = 0.0;
      vec2 rad = vec2(0.85) / (pj.xy * -p.z) * 0.5; rad = min(rad, vec2(0.12));
      for (int i = 0; i < 12; i++) { float k = (float(i) + 0.5) / 12.0, a = rn + float(i) * 2.3999632; vec3 s = vp(uv_ + vec2(cos(a), sin(a)) * rad * k) - p; float d2 = dot(s, s); occ += max(0.0, dot(s, n) - 0.035 - 0.0045 * -p.z) / (d2 + 0.02) * smoothstep(1.4, 0.2, d2) * 0.45; }
      gl_FragColor = vec4(clamp(1.0 - occ / 12.0 * 3.4, 0.0, 1.0), -p.z / 100.0, 0.0, 1.0); }`, { dep: { value: null }, pj: { value: new THREE.Vector4() }, nf: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() } });
  const aoBlur = pass(`uniform sampler2D t; uniform vec2 d; void main(){ vec2 c = texture2D(t, uv_).xy; float s = c.x, w = 1.0; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 v = texture2D(t, uv_ + d * float(i)).xy; float k = exp(-abs(v.y - c.y) * 400.0 / (c.y * 10.0 + 0.4)) * exp(-float(i * i) * 0.12); s += v.x * k; w += k; } gl_FragColor = vec4(s / w, c.y, 0.0, 1.0); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
  const down = pass(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(float x, float y){ vec3 c = texture2D(t, uv_ + vec2(x, y) * px).rgb; return first > 0.5 ? min(c, vec3(24.0)) : c; }
    void main(){ vec3 c = s(0.0,0.0) * 0.25 + (s(-1.0,-1.0) + s(1.0,-1.0) + s(-1.0,1.0) + s(1.0,1.0)) * 0.125 + (s(-2.0,0.0) + s(2.0,0.0) + s(0.0,-2.0) + s(0.0,2.0)) * 0.0625; if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= max(l - 1.1, 0.0) / max(l, 1e-3); } gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
  const up = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.0); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(t, uv_ + vec2(float(x), float(y)) * px).rgb * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0); gl_FragColor = vec4(c / 16.0, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  up.blending = THREE.AdditiveBlending; up.transparent = true;
  const fin = pass(`uniform sampler2D t, ao, bloom; uniform float useAO, useBloom, exposure, time, wet, asp;
    vec3 aces(vec3 v){ const mat3 A = mat3(0.59719,0.07600,0.02840,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777); const mat3 B = mat3(1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602); v = A * v; vec3 a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.4329510) + 0.238081; return clamp(B * (a / b), 0.0, 1.0); }
    void main(){ vec3 c = texture2D(t, uv_).rgb;
      if (useAO > 0.5) { vec2 a = texture2D(ao, uv_).xy; float k = mix(a.x, 1.0, smoothstep(0.35, 0.85, a.y)); c *= mix(vec3(k), vec3(1.0), 0.12); }
      if (useBloom > 0.5) c += texture2D(bloom, uv_).rgb * 0.075;
      vec2 q = (uv_ - 0.5) * vec2(mix(1.0, asp, 0.35), 1.0); float vg = 1.0 - dot(q, q) * 0.62; c *= exposure * vg;
      c = aces(c * 1.25);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, mix(1.06, 0.86, wet));
      vec3 sh = mix(vec3(0.965, 1.0, 1.05), vec3(0.95, 1.0, 1.06), wet), hi = mix(vec3(1.045, 1.0, 0.94), vec3(0.985, 1.0, 1.02), wet);
      c *= mix(sh, hi, smoothstep(0.08, 0.75, l)); c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
      float g = fract(sin(dot(gl_FragCoord.xy + fract(time) * 91.7, vec2(12.9898, 78.233))) * 43758.5453) - 0.5; c += g * 0.018;
      gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, ao: { value: null }, bloom: { value: null }, useAO: { value: 0 }, useBloom: { value: 0 }, exposure: { value: 1 }, time: U.time, wet: U.wet, asp: { value: 1 } });

  function alloc() {
    for (const r of [main, aoA, aoB, ...bl]) r?.dispose();
    const pr = Math.min(window.devicePixelRatio || 1, q.pr) * scale; const w = Math.max(2, Math.round(W * pr)), h = Math.max(2, Math.round(H * pr));
    renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    main = new THREE.WebGLRenderTarget(w, h, { ...hf, depthBuffer: true, samples: q.samples });
    if (q.ao) { main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); aoA = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { ...hf }); aoB = aoA.clone(); } else aoA = aoB = null;
    bl = []; if (q.bloom) for (let i = 0, a = w >> 1, b = h >> 1; i < 5 && a > 8 && b > 8; i++, a >>= 1, b >>= 1) bl.push(new THREE.WebGLRenderTarget(a, b, { ...hf }));
    moteMat.uniforms.px.value = h / 700;
  }
  const listeners = [];
  function setTier(t, sc_ = 1) {
    q = t; scale = sc_; if (sun.shadow.mapSize.x !== q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    rg.setDrawRange(0, q.rain * 2); alloc(); listeners.forEach((f) => f(q));
  }
  function render() {
    rain.visible = U.wet.value > 0.02; motes.visible = U.wet.value < 0.9; rainMat.uniforms.cam.value.copy(camera.position);
    renderer.info.reset(); renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera);
    if (q.ao) {
      const u = aoMat.uniforms, t = Math.tan(camera.fov * Math.PI / 360); u.dep.value = main.depthTexture; u.pj.value.set(t * camera.aspect, t, 0, 0); u.nf.value.set(camera.near, camera.far); u.px.value.set(1 / main.width, 1 / main.height);
      draw(aoMat, aoA); aoBlur.uniforms.t.value = aoA.texture; aoBlur.uniforms.d.value.set(1 / aoA.width, 0); draw(aoBlur, aoB); aoBlur.uniforms.t.value = aoB.texture; aoBlur.uniforms.d.value.set(0, 1 / aoA.height); draw(aoBlur, aoA);
    }
    if (bl.length) {
      let src = main; bl.forEach((r, i) => { down.uniforms.t.value = src.texture; down.uniforms.px.value.set(1 / src.width, 1 / src.height); down.uniforms.first.value = i ? 0 : 1; draw(down, r); src = r; });
      const ac = renderer.autoClear; renderer.autoClear = false; for (let i = bl.length - 1; i > 0; i--) { up.uniforms.t.value = bl[i].texture; up.uniforms.px.value.set(1 / bl[i].width, 1 / bl[i].height); draw(up, bl[i - 1]); } renderer.autoClear = ac;
    }
    const f = fin.uniforms; f.t.value = main.texture; f.ao.value = aoA?.texture ?? null; f.bloom.value = bl[0]?.texture ?? null; f.useAO.value = q.ao ? 1 : 0; f.useBloom.value = bl.length ? 1 : 0; f.exposure.value = exposure; f.asp.value = camera.aspect; draw(fin, null);
  }
  return {
    renderer, scene, camera, sun, sky, skyMat, captureEnv, setWeather, setTier, render, onTier: (f) => listeners.push(f), get tier() { return q; }, get scale() { return scale; },
    resize(w, h) { W = w; H = h; alloc(); },
    slide(d) { rainMat.uniforms.slide.value = (rainMat.uniforms.slide.value + d) % 1564; },
    placeSun(x, y, z) { sun.target.position.set(x, y, z); sun.position.copy(SUN_DIR).multiplyScalar(170).add(sun.target.position); },
  };
}

/* ---- Otomatik kalite: kare hızı düşerse önce çözünürlüğü, sonra kademeyi indirir ---- */
export function createAutoQuality(core, { start, onChange }) {
  const steps = []; for (let t = TIERS.length - 1; t >= 0; t--) { steps.push([t, 1]); if (t < 3) steps.push([t, 0.82]); } steps.push([0, 0.66]);
  let i = steps.findIndex((s) => s[0] === start), acc = 0, n = 0, cool = 1.5, on = true;
  const apply = () => { core.setTier(TIERS[steps[i][0]], steps[i][1]); onChange?.(); };
  return {
    set(mode) { on = mode === 'auto'; i = steps.findIndex((s) => s[0] === (on ? start : +mode)); acc = n = 0; cool = 2; apply(); },
    get auto() { return on; }, get tier() { return steps[i][0]; },
    tick(dt) {
      if (!on || document.hidden || dt > 0.25) { acc = n = 0; return; }
      if ((cool -= dt) > 0) return; acc += dt; n++;
      if (acc > 2) { const fps = n / acc; acc = n = 0; if (fps < 50 && i < steps.length - 1) { i += fps < 30 ? 2 : 1; i = Math.min(i, steps.length - 1); cool = 1.5; apply(); } }
    },
  };
}
