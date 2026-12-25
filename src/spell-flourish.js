import * as THREE from 'three';

/**
 * Arcane Scrolls · flourishes — a second, crisp layer of romance per ultimate, drawn as sharp billboards
 * (canvas-painted icons, never soft blobs, so they read clearly instead of hazing the frame):
 *   frost    — Giant Snowflakes: big six-armed snowflakes drift and turn slowly through the air
 *   starfall — Wish Lanterns: warm sky lanterns float up from the plaza carrying wishes
 *   phoenix  — Golden Butterflies: golden butterflies flutter up around the tree
 *   galaxy   — Meteor Shower: a meteor shower streaks across the sky
 *   heart    — Heart Lanterns: heart lanterns rise and sway, glinting pink and gold
 */
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rand = (() => { let s = 7654321; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();

function tex(draw, w = 256, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const DRAW = {
  frost: (g, w) => {
    const R = w * 0.44; g.translate(w / 2, w / 2);
    g.strokeStyle = '#ffffff'; g.lineCap = 'round'; g.shadowColor = '#8fd0ff'; g.shadowBlur = 10;
    for (let i = 0; i < 6; i += 1) {
      g.save(); g.rotate(i * Math.PI / 3);
      g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R); g.stroke();
      g.lineWidth = 5;
      for (const [d, l] of [[0.35, 0.28], [0.6, 0.22], [0.82, 0.13]]) {
        g.beginPath(); g.moveTo(0, -R * d); g.lineTo(R * l, -R * (d + l * 0.75)); g.moveTo(0, -R * d); g.lineTo(-R * l, -R * (d + l * 0.75)); g.stroke();
      }
      g.restore();
    }
    g.lineWidth = 5; g.beginPath();
    for (let i = 0; i <= 6; i += 1) { const a = i * Math.PI / 3; g.lineTo(Math.sin(a) * R * 0.2, -Math.cos(a) * R * 0.2); }
    g.stroke();
  },
  starfall: (g, w, h) => {
    // a paper sky lantern: warm body lit from inside, darker rim, a bright flame at the base
    const cx = w / 2;
    const body = g.createLinearGradient(0, h * 0.1, 0, h * 0.9);
    body.addColorStop(0, '#ff9a3a'); body.addColorStop(0.55, '#ffd27a'); body.addColorStop(1, '#fff1c4');
    g.fillStyle = body; g.shadowColor = '#ffb050'; g.shadowBlur = 18;
    g.beginPath(); g.moveTo(cx - w * 0.3, h * 0.12); g.quadraticCurveTo(cx - w * 0.36, h * 0.6, cx - w * 0.24, h * 0.86);
    g.lineTo(cx + w * 0.24, h * 0.86); g.quadraticCurveTo(cx + w * 0.36, h * 0.6, cx + w * 0.3, h * 0.12); g.closePath(); g.fill();
    g.shadowBlur = 0; g.strokeStyle = 'rgba(160,60,20,0.55)'; g.lineWidth = 3;
    for (const x of [-0.12, 0, 0.12]) { g.beginPath(); g.moveTo(cx + w * x, h * 0.13); g.lineTo(cx + w * x * 0.9, h * 0.85); g.stroke(); }
    const fl = g.createRadialGradient(cx, h * 0.8, 0, cx, h * 0.8, w * 0.16);
    fl.addColorStop(0, 'rgba(255,255,235,1)'); fl.addColorStop(1, 'rgba(255,200,90,0)');
    g.fillStyle = fl; g.beginPath(); g.arc(cx, h * 0.8, w * 0.16, 0, Math.PI * 2); g.fill();
  },
  phoenix: (g, w) => {
    // a butterfly: two pairs of golden wings with lace-like veins
    g.translate(w / 2, w / 2);
    for (const s of [-1, 1]) {
      g.save(); g.scale(s, 1);
      const gr = g.createRadialGradient(0, 0, 4, 0, 0, w * 0.46);
      gr.addColorStop(0, '#fff4c2'); gr.addColorStop(0.5, '#ffc04a'); gr.addColorStop(1, '#ff6a1a');
      g.fillStyle = gr; g.shadowColor = '#ffb040'; g.shadowBlur = 12;
      g.beginPath(); g.moveTo(0, -4); g.bezierCurveTo(w * 0.18, -w * 0.5, w * 0.5, -w * 0.4, w * 0.42, -w * 0.08); g.bezierCurveTo(w * 0.36, w * 0.02, w * 0.1, w * 0.02, 0, 0); g.fill();
      g.beginPath(); g.moveTo(0, 2); g.bezierCurveTo(w * 0.32, w * 0.06, w * 0.36, w * 0.36, w * 0.16, w * 0.36); g.bezierCurveTo(w * 0.06, w * 0.34, w * 0.02, w * 0.16, 0, 4); g.fill();
      g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,230,0.85)'; g.lineWidth = 2.5;
      for (const a of [-1.15, -0.7, -0.3]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * w * 0.38, Math.sin(a) * w * 0.38); g.stroke(); }
      g.restore();
    }
    g.fillStyle = '#fff6d8'; g.beginPath(); g.ellipse(0, 0, 4, w * 0.16, 0, 0, Math.PI * 2); g.fill();
  },
  galaxy: (g, w, h) => {
    // a meteor: a long tapering streak with a white-hot head (drawn along +x, head at the right)
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(120,90,255,0)'); gr.addColorStop(0.6, 'rgba(150,200,255,0.55)'); gr.addColorStop(0.93, 'rgba(240,250,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w * 0.94, h / 2 - h * 0.32); g.lineTo(w, h / 2); g.lineTo(w * 0.94, h / 2 + h * 0.32); g.closePath(); g.fill();
    const hd = g.createRadialGradient(w * 0.93, h / 2, 0, w * 0.93, h / 2, h * 0.5);
    hd.addColorStop(0, 'rgba(255,255,255,1)'); hd.addColorStop(1, 'rgba(160,200,255,0)');
    g.fillStyle = hd; g.fillRect(w * 0.8, 0, w * 0.2, h);
  },
  heart: (g, w) => {
    // a heart lantern: glowing rose heart with a bright gold rim and a highlight
    g.translate(w / 2, w * 0.54);
    const path = () => { g.beginPath(); g.moveTo(0, w * 0.3); g.bezierCurveTo(-w * 0.5, -w * 0.02, -w * 0.26, -w * 0.42, 0, -w * 0.16); g.bezierCurveTo(w * 0.26, -w * 0.42, w * 0.5, -w * 0.02, 0, w * 0.3); g.closePath(); };
    const gr = g.createRadialGradient(-w * 0.06, -w * 0.08, 4, 0, 0, w * 0.42);
    gr.addColorStop(0, '#ffe6f0'); gr.addColorStop(0.45, '#ff7aa8'); gr.addColorStop(1, '#d81e5b');
    g.fillStyle = gr; g.shadowColor = '#ff6aa0'; g.shadowBlur = 16; path(); g.fill();
    g.shadowBlur = 0; g.strokeStyle = '#ffd890'; g.lineWidth = 5; path(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(-w * 0.14, -w * 0.12, w * 0.05, w * 0.08, -0.6, 0, Math.PI * 2); g.fill();
  },
};

// per mode: count, aspect, size range, blending, and the motion (GLSL computing p, size, alpha, angle)
const CFG = {
  frost: {
    n: 110, aspect: 1, add: true, from: 4.4, motion: /* glsl */`
      float life = fract(aU.x + uT * (0.025 + aU.w * 0.02));
      float r = 9.0 + aU.y * 38.0; float a = aU.z * 6.2832 + uT * (0.05 + aU.w * 0.05);
      p = vec3(cos(a) * r, 40.0 - life * 40.0 + sin(uT * 0.7 + aU.x * 9.0) * 1.2, sin(a) * r * 0.75 - 4.0);
      size = 0.9 + aU.w * 1.9; ang = uT * (0.3 + aU.y * 0.5) * (aU.z > 0.5 ? 1.0 : -1.0);
      alpha = smoothstep(0.0, 0.1, life) * (1.0 - smoothstep(0.85, 1.0, life)) * (0.55 + 0.45 * sin(uT * 2.0 + aU.x * 30.0));`,
  },
  starfall: {
    n: 90, aspect: 0.8, add: false, from: 4.6, motion: /* glsl */`
      float st = aU.x * 3.5;                                       // staggered release
      float age = max(0.0, uTi - st);
      float r = 7.0 + aU.y * 34.0; float a = aU.z * 6.2832 + age * 0.04;
      p = vec3(cos(a) * r + sin(age * 0.8 + aU.w * 6.0) * 0.6, 1.5 + age * (2.0 + aU.w * 1.6), sin(a) * r * 0.7 - 2.0);
      size = 1.3 + aU.w * 0.9; ang = sin(age * 1.1 + aU.y * 6.0) * 0.12;
      alpha = smoothstep(0.0, 0.6, age) * (1.0 - smoothstep(30.0, 42.0, p.y)) * (0.88 + 0.12 * sin(uT * 9.0 + aU.x * 50.0));`,
  },
  phoenix: {
    n: 70, aspect: 1, add: true, from: 4.5, motion: /* glsl */`
      float age = max(0.0, uTi - aU.x * 1.5);
      float h = mod(aU.y * 26.0 + age * (1.4 + aU.w), 30.0);
      float r = 6.0 + aU.w * 12.0 + h * 0.2; float a = aU.z * 6.2832 + age * (0.5 + aU.w * 0.4);
      p = vec3(cos(a) * r, 2.0 + h + sin(age * 2.3 + aU.x * 20.0) * 0.8, sin(a) * r);
      size = 0.9 + aU.w * 0.8; ang = sin(age * 1.7 + aU.z * 9.0) * 0.4;
      flap = abs(sin(uT * (9.0 + aU.w * 6.0) + aU.x * 30.0)) * 0.75 + 0.25;
      alpha = smoothstep(0.0, 0.5, age) * smoothstep(0.0, 2.0, h) * (1.0 - smoothstep(26.0, 30.0, h));`,
  },
  galaxy: {
    n: 36, aspect: 7, add: true, from: 3.6, motion: /* glsl */`
      float period = 2.2 + aU.w * 2.6;
      float ph = fract((uT - aU.x * period) / period);
      vec3 s0 = vec3(-70.0 + aU.y * 120.0, 52.0 + aU.z * 28.0, -70.0 - aU.w * 30.0);
      dir = normalize(vec3(-0.75 - aU.z * 0.3, -0.42 - aU.y * 0.2, 0.08));
      p = s0 + dir * ph * (60.0 + aU.w * 30.0);
      size = 2.2 + aU.w * 2.0;
      alpha = smoothstep(0.0, 0.12, ph) * (1.0 - smoothstep(0.5, 0.85, ph)) * step(0.35, fract(aU.y * 7.3 + floor((uT - aU.x * period) / period) * 0.618));`,
  },
  heart: {
    n: 80, aspect: 1, add: false, from: 4.6, motion: /* glsl */`
      float age = max(0.0, uTi - aU.x * 3.0);
      float r = 7.0 + aU.y * 30.0; float a = aU.z * 6.2832 + age * 0.05;
      p = vec3(cos(a) * r + sin(age * 0.9 + aU.w * 7.0) * 0.8, 1.5 + age * (1.8 + aU.w * 1.4), sin(a) * r * 0.7 - 2.0);
      size = 0.8 + aU.w * 0.9; ang = sin(age * 1.4 + aU.y * 8.0) * 0.22;
      alpha = smoothstep(0.0, 0.6, age) * (1.0 - smoothstep(28.0, 38.0, p.y));`,
  },
};

export function createFlourish(kind, { root }) {
  const cfg = CFG[kind];
  if (!cfg) return null;
  const map = tex(DRAW[kind], kind === 'galaxy' ? 512 : 256, kind === 'galaxy' ? 64 : 256);
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.setAttribute('position', base.getAttribute('position')); geo.setAttribute('uv', base.getAttribute('uv'));
  const aU = new Float32Array(cfg.n * 4);
  for (let i = 0; i < cfg.n; i += 1) aU.set([rand(), rand(), rand(), rand()], i * 4);
  geo.setAttribute('aU', new THREE.InstancedBufferAttribute(aU, 4));
  geo.instanceCount = cfg.n;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, fog: false,
    blending: cfg.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uT: { value: 0 }, uTi: { value: 0 }, uA: { value: 0 }, uMap: { value: map } },
    vertexShader: /* glsl */`
      attribute vec4 aU; uniform float uT, uTi; varying vec2 vUv; varying float vA;
      void main() {
        vec3 p = vec3(0.0); vec3 dir = vec3(1.0, 0.0, 0.0);
        float size = 1.0, ang = 0.0, alpha = 1.0, flap = 1.0;
        ${cfg.motion}
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vec2 q = position.xy * vec2(${cfg.aspect.toFixed(2)} * flap, 1.0) * size;
        ${kind === 'galaxy'
    ? 'vec2 d = normalize((modelViewMatrix * vec4(dir, 0.0)).xy + 1e-4); ang = atan(d.y, d.x);'
    : ''}
        float c = cos(ang), s = sin(ang);
        mv.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y);
        vUv = uv; vA = alpha;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform float uA; varying vec2 vUv; varying float vA;
      void main() {
        vec4 c = texture2D(uMap, vUv, -0.5);
        float a = c.a * vA * uA;
        if (a < 0.004) discard;
        gl_FragColor = ${cfg.add ? 'vec4(c.rgb * a * 1.4, 1.0)' : 'vec4(c.rgb * 1.35, a)'};
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 11; mesh.visible = false;
  root.add(mesh);
  return ({ t, ti }) => {
    const a = smooth(cfg.from, cfg.from + 1.2, t) * (1 - smooth(11.4, 12.9, t));
    mat.uniforms.uA.value = a;
    mat.uniforms.uT.value = t;
    mat.uniforms.uTi.value = Math.max(0, ti);
    mesh.visible = a > 0.003;
  };
}

/* ---------------------------------------------------------------- tap bursts
 * Tapping the sky while an ultimate plays blooms a little burst of that ultimate's own icons right where you
 * touched: snowflakes, golden stars, butterflies, starlight, hearts. A pool of 8 bursts, all in one draw call. */
const STAR = (tint) => (g, w) => {
  g.translate(w / 2, w / 2);
  const R = w * 0.46;
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, tint); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath();
  for (let k = 0; k <= 8; k += 1) { const a = (k / 8) * Math.PI * 2; const r = k % 2 ? R * 0.16 : R; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); }
  g.fill();
};
const TAP_DRAW = { frost: DRAW.frost, starfall: STAR('#ffd27a'), phoenix: DRAW.phoenix, galaxy: STAR('#9fb8ff'), heart: DRAW.heart };
export function createTapBursts(kind, { root }) {
  const draw = TAP_DRAW[kind];
  if (!draw) return null;
  const SLOTS = 8; const PER = 44; const N = SLOTS * PER;
  const map = tex(draw);
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.setAttribute('position', base.getAttribute('position')); geo.setAttribute('uv', base.getAttribute('uv'));
  const aDir = new Float32Array(N * 4);
  for (let i = 0; i < N; i += 1) {
    const th = rand() * Math.PI * 2; const cp = rand() * 2 - 1; const sp = Math.sqrt(1 - cp * cp);
    aDir.set([Math.cos(th) * sp, cp * 0.8 + 0.25, Math.sin(th) * sp, Math.floor(i / PER) + rand() * 0.9], i * 4);
  }
  geo.setAttribute('aDir', new THREE.InstancedBufferAttribute(aDir, 4));
  geo.instanceCount = N;
  const origins = Array.from({ length: SLOTS }, () => new THREE.Vector3());
  const starts = new Array(SLOTS).fill(-100);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, fog: false,
    blending: kind === 'heart' || kind === 'phoenix' ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uO: { value: origins }, uS: { value: starts }, uMap: { value: map } },
    vertexShader: /* glsl */`
      attribute vec4 aDir; uniform float uT; uniform vec3 uO[${SLOTS}]; uniform float uS[${SLOTS}];
      varying vec2 vUv; varying float vA;
      void main() {
        int slot = int(aDir.w);
        float rnd = fract(aDir.w);
        float age = uT - uS[slot];
        vA = 0.0;
        vec3 p = vec3(0.0, -9999.0, 0.0);
        float size = 0.0;
        if (age >= 0.0 && age < 2.2) {
          float spd = 5.0 + rnd * 9.0;
          float ex = (1.0 - exp(-age * 2.6)) / 2.6;
          p = uO[slot] + aDir.xyz * spd * ex + vec3(sin(age * 3.0 + rnd * 40.0) * 0.4, -1.2 * age * age, 0.0);
          vA = smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(1.2, 2.2, age));
          size = (0.7 + rnd * 1.1) * (0.6 + 0.4 * smoothstep(0.0, 0.25, age));
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float ang = rnd * 30.0 + age * (rnd - 0.5) * 4.0;
        float c = cos(ang), s = sin(ang);
        vec2 q = position.xy * size;
        ${kind === 'phoenix' ? 'q.x *= 0.3 + 0.7 * abs(sin(age * 14.0 + rnd * 30.0));' : ''}
        mv.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y);
        vUv = uv;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; varying vec2 vUv; varying float vA;
      void main() {
        vec4 c = texture2D(uMap, vUv, -0.5);
        float a = c.a * vA;
        if (a < 0.004) discard;
        gl_FragColor = ${kind === 'heart' || kind === 'phoenix' ? 'vec4(c.rgb * 1.3, a)' : 'vec4(c.rgb * a * 1.5, 1.0)'};
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 17; mesh.visible = false;
  root.add(mesh);
  let next = 0; let lastT = -100;
  return {
    tap(point, t) {
      origins[next].copy(point); starts[next] = t; next = (next + 1) % SLOTS; lastT = t;
    },
    update({ t }) {
      mat.uniforms.uT.value = t;
      mesh.visible = t - lastT < 2.3 && t - lastT >= 0;
    },
  };
}
