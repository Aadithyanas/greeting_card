import * as THREE from 'three';

/**
 * Arcane Scrolls · map-scale set pieces — each ultimate transforms the whole world on impact:
 *   frost    — a colossal faceted ice dome freezes over the entire valley
 *   starfall — a zodiac wheel the size of the sky unfolds overhead and turns
 *   phoenix  — a wall of fire rises around the whole map
 *   galaxy   — two giant ringed planets rise over the mountains
 *   heart    — a colossal heart of light is drawn across the sky behind the valley
 */
const TAU = Math.PI * 2;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false };
const nc = (o) => { o.frustumCulled = false; o.traverse?.((c) => { c.frustumCulled = false; }); return o; };

function iceDome(root) {
  const geo = new THREE.IcosahedronGeometry(1, 3);
  const mat = new THREE.ShaderMaterial({
    ...ADD, side: THREE.DoubleSide,
    uniforms: { uA: { value: 0 }, uGrow: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vP = position; vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: /* glsl */`
      uniform float uA, uGrow, uT; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main() {
        float h = vP.y;                               // 0 at the rim, 1 at the zenith
        if (h < 0.0 || h > uGrow) discard;            // the dome freezes upward from the horizon
        float f = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.0);
        float front = exp(-pow((h - uGrow) * 25.0, 2.0));
        float glints = pow(max(0.0, sin(vP.x * 40.0 + uT) * sin(vP.z * 40.0 - uT * 0.7)), 30.0);
        vec3 c = vec3(0.35, 0.65, 1.0) * f * f * 0.3 + vec3(0.8, 0.95, 1.0) * front * 0.45 + vec3(0.7, 0.9, 1.0) * glints * 0.4;
        gl_FragColor = vec4(min(c * uA, vec3(0.9)), 1.0);
      }`,
  });
  const dome = nc(new THREE.Mesh(geo, mat));
  dome.scale.set(170, 120, 170); dome.renderOrder = 4; dome.visible = false;
  const wire = nc(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), new THREE.LineBasicMaterial({ ...ADD, color: 0x8fd0ff, opacity: 0 })));
  wire.scale.copy(dome.scale); wire.renderOrder = 4; wire.visible = false;
  root.add(dome, wire);
  return ({ t, ti }) => {
    const g = ti > 0 ? easeOut((ti - 0.3) / 2.2) : 0;
    const a = ti > 0.3 ? smooth(0.3, 0.8, ti) * (1 - smooth(11.2, 12.9, t)) : 0;
    dome.visible = wire.visible = a > 0.002;
    const settle = 1 - smooth(2.4, 4.4, ti) * 0.6;                        // once frozen, the dome thins so the valley reads clearly
    mat.uniforms.uA.value = a * settle; mat.uniforms.uGrow.value = g * 1.02; mat.uniforms.uT.value = t;
    wire.material.opacity = a * 0.22 * g * (1 - smooth(2.2, 4.0, ti) * 0.8);
    dome.rotation.y = wire.rotation.y = t * 0.01;
  };
}

function zodiacWheel(root) {
  const c = document.createElement('canvas'); c.width = c.height = 2048;
  const g = c.getContext('2d'); g.translate(1024, 1024); const R = 1000;
  g.strokeStyle = '#ffe2a0'; g.fillStyle = '#ffe2a0'; g.shadowColor = '#ffc860'; g.shadowBlur = 20;
  [[0.98, 8], [0.93, 3], [0.74, 5], [0.7, 2], [0.42, 4], [0.38, 2], [0.12, 3]].forEach(([r, w]) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, R * r, 0, TAU); g.stroke(); });
  for (let k = 0; k < 12; k += 1) {                      // twelve houses
    const a = (k / 12) * TAU;
    g.lineWidth = 3; g.beginPath(); g.moveTo(Math.cos(a) * R * 0.42, Math.sin(a) * R * 0.42); g.lineTo(Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93); g.stroke();
    // a little constellation in each house
    const cx = Math.cos(a + 0.26) * R * 0.83; const cy = Math.sin(a + 0.26) * R * 0.83;
    let px = cx; let py = cy;
    g.lineWidth = 2;
    for (let s = 0; s < 4; s += 1) {
      const nx = cx + (Math.sin(k * 7 + s * 3) * 0.06) * R; const ny = cy + (Math.cos(k * 5 + s * 2) * 0.06) * R;
      g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
      g.beginPath(); g.arc(nx, ny, 7, 0, TAU); g.fill();
      px = nx; py = ny;
    }
  }
  for (let k = 0; k < 360; k += 1) { const a = (k / 360) * TAU; const l = k % 5 ? 0.015 : 0.035; g.lineWidth = 1.5; g.beginPath(); g.moveTo(Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93); g.lineTo(Math.cos(a) * R * (0.93 + l), Math.sin(a) * R * (0.93 + l)); g.stroke(); }
  for (let k = 0; k < 5; k += 1) {                       // the great star in the middle
    const a1 = (k / 5) * TAU - Math.PI / 2; const a2 = ((k + 2) / 5) * TAU - Math.PI / 2;
    g.lineWidth = 4; g.beginPath(); g.moveTo(Math.cos(a1) * R * 0.38, Math.sin(a1) * R * 0.38); g.lineTo(Math.cos(a2) * R * 0.38, Math.sin(a2) * R * 0.38); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ ...ADD, map: tex, color: 0xffd890, opacity: 0, side: THREE.DoubleSide });
  const wheel = nc(new THREE.Mesh(new THREE.PlaneGeometry(320, 320), mat));
  wheel.rotation.x = Math.PI / 2; wheel.position.set(0, 95, -40); wheel.renderOrder = 3; wheel.visible = false;
  root.add(wheel);
  return ({ t, ti }) => {
    const a = ti > 0 ? smooth(0.1, 1.2, ti) * (1 - smooth(11.2, 12.9, t)) : smooth(1.5, 4.3, t) * 0.25;
    wheel.visible = a > 0.002;
    mat.opacity = a * 0.5;
    wheel.rotation.z = t * 0.05;
    wheel.scale.setScalar(0.5 + 0.5 * easeOut((ti + 0.6) / 2.0));
  };
}

function fireWall(root) {
  const mat = new THREE.ShaderMaterial({
    ...ADD, side: THREE.DoubleSide,
    uniforms: { uA: { value: 0 }, uH: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      uniform float uA, uH, uT; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
      float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.1 + 1.3; a *= 0.5; } return s; }
      void main() {
        vec2 p = vec2(vUv.x * 60.0, vUv.y * 3.0 - uT * 1.6);
        float n = fbm(p);
        float flame = smoothstep(0.0, 0.9, (n * 1.3 - vUv.y * 1.15 / max(uH, 0.05)) + 0.25);
        vec3 c = mix(vec3(0.9, 0.12, 0.04), vec3(1.0, 0.75, 0.25), smoothstep(0.3, 1.0, flame));
        c = mix(c, vec3(1.0, 0.95, 0.7), smoothstep(0.85, 1.0, flame) * (1.0 - vUv.y));
        gl_FragColor = vec4(c * flame * uA, 1.0);
      }`,
  });
  const wall = nc(new THREE.Mesh(new THREE.CylinderGeometry(125, 125, 75, 160, 1, true), mat));
  wall.geometry.translate(0, 37.5, 0);
  wall.renderOrder = 4; wall.visible = false;
  root.add(wall);
  return ({ t, ti }) => {
    const a = ti > 1.0 ? smooth(1.0, 1.8, ti) * (1 - smooth(11.0, 12.8, t)) : 0;
    wall.visible = a > 0.002;
    mat.uniforms.uA.value = a * 0.9; mat.uniforms.uH.value = easeOut((ti - 1.0) / 1.6); mat.uniforms.uT.value = t;
  };
}

function planets(root, glowTex) {
  const mk = (r, c1, c2, ringCol, pos, tilt) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 }, uC1: { value: new THREE.Color(c1) }, uC2: { value: new THREE.Color(c2) }, uT: { value: 0 } },
      transparent: true, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vV; void main(){ vP = position; vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }',
      fragmentShader: /* glsl */`
        uniform float uA, uT; uniform vec3 uC1, uC2; varying vec3 vN; varying vec3 vP; varying vec3 vV;
        void main() {
          vec3 n = normalize(vN);
          float lit = clamp(dot(n, normalize(vec3(-0.6, 0.4, 0.7))) * 0.8 + 0.25, 0.05, 1.0);
          float bands = 0.5 + 0.5 * sin(vP.y * 9.0 + sin(vP.x * 3.0 + uT * 0.1) * 1.5);
          vec3 c = mix(uC1, uC2, bands) * lit;
          float rim = pow(clamp(1.0 - dot(n, normalize(vV)), 0.0, 1.0), 3.0);
          c += mix(uC2, vec3(1.0), 0.4) * rim * 0.8;
          gl_FragColor = vec4(c, uA);
        }`,
    });
    const sphere = nc(new THREE.Mesh(new THREE.SphereGeometry(r, 64, 32), mat));
    const ringMat = new THREE.MeshBasicMaterial({ ...ADD, color: ringCol, opacity: 0, side: THREE.DoubleSide });
    const ring = nc(new THREE.Mesh(new THREE.RingGeometry(r * 1.35, r * 2.1, 128, 4), ringMat));
    ring.rotation.x = Math.PI / 2 - tilt;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ ...ADD, map: glowTex, color: c2, opacity: 0 }));
    halo.scale.setScalar(r * 4.2);
    const g = new THREE.Group(); g.add(halo, sphere, ring); g.position.copy(pos); g.rotation.z = tilt * 0.4; g.visible = false;
    g.renderOrder = 2;
    root.add(nc(g));
    return { g, mat, ringMat, halo, rest: pos.clone() };
  };
  const P = [
    mk(38, 0x2a3a9a, 0x7ac8ff, 0xb8d0ff, new THREE.Vector3(-150, 70, -260), 0.45),
    mk(22, 0x7a2a8a, 0xff9ad8, 0xffc8e8, new THREE.Vector3(170, 95, -230), -0.3),
  ];
  return ({ t, ti }) => {
    P.forEach((p, i) => {
      const rise = ti > 0 ? easeOut((ti - 0.4 - i * 0.5) / 3.0) : 0;
      const a = rise > 0 ? Math.min(1, rise * 2) * (1 - smooth(11.2, 12.9, t)) : 0;
      p.g.visible = a > 0.002;
      p.g.position.copy(p.rest); p.g.position.y -= (1 - rise) * 120;
      p.mat.uniforms.uA.value = a; p.mat.uniforms.uT.value = t;
      p.ringMat.opacity = a * 0.45;
      p.halo.material.opacity = a * 0.35;
      p.g.children[1].rotation.y = t * 0.05;
    });
  };
}

function heartArch(root) {
  const pts = [];
  for (let k = 0; k <= 240; k += 1) {
    const tt = (k / 240) * TAU;
    const x = 16 * Math.pow(Math.sin(tt), 3);
    const y = 13 * Math.cos(tt) - 5 * Math.cos(2 * tt) - 2 * Math.cos(3 * tt) - Math.cos(4 * tt);
    pts.push(new THREE.Vector3(x * 9, (y + 17) * 7.5, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const geo = new THREE.TubeGeometry(curve, 480, 3.2, 8, true);
  const mat = new THREE.ShaderMaterial({
    ...ADD,
    uniforms: { uA: { value: 0 }, uDraw: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      uniform float uA, uDraw, uT; varying vec2 vUv;
      void main() {
        // drawn from the bottom tip both ways round
        float u = vUv.x; float d = min(u, 1.0 - u) * 2.0;
        if (d > uDraw) discard;
        float head = exp(-pow((d - uDraw) * 40.0, 2.0));
        float pulse = 0.65 + 0.35 * sin(u * 80.0 - uT * 6.0);
        vec3 c = mix(vec3(1.0, 0.3, 0.55), vec3(1.0, 0.8, 0.9), head) * (pulse + head * 2.0);
        gl_FragColor = vec4(c * uA * 1.3, 1.0);
      }`,
  });
  const arch = nc(new THREE.Mesh(geo, mat));
  arch.position.set(0, -30, -190); arch.renderOrder = 3; arch.visible = false;
  // the tube's u starts at the top centre of the heart; rotate the curve so its start is the bottom tip
  arch.rotation.z = 0;
  root.add(arch);
  return ({ t, ti }) => {
    const a = ti > 0.2 ? smooth(0.2, 0.6, ti) * (1 - smooth(11.2, 12.9, t)) : 0;
    arch.visible = a > 0.002;
    mat.uniforms.uA.value = a; mat.uniforms.uDraw.value = easeOut((ti - 0.2) / 2.4) * 1.02; mat.uniforms.uT.value = t;
    const beat = Math.exp(-Math.pow(((t * 1.15) % 1 - 0.1) * 14, 2));
    arch.scale.setScalar(1 + beat * 0.025);
  };
}

export function createWorldPiece(kind, { root, glowTex }) {
  if (kind === 'frost') return iceDome(root);
  if (kind === 'starfall') return zodiacWheel(root);
  if (kind === 'phoenix') return fireWall(root);
  if (kind === 'galaxy') return planets(root, glowTex);
  if (kind === 'heart') return heartArch(root);
  return null;
}

// =====================================================================================================
// per-mode impact moment — replaces the shared shock dome: every ultimate lands with its own shape
//   frost    — a hexagonal crystal shell bursts outward and shatters
//   starfall — a five-pointed star of light flares and spins out
//   phoenix  — a fireball blooms and rises into a mushroom of flame
//   galaxy   — space implodes to a point, then gravitational ripples run out in rings
//   heart    — a heart of light flares out on a double heartbeat
// =====================================================================================================
const TOPV = new THREE.Vector3(0, 12.2, 0);
function shapeTex(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.translate(256, 256); draw(g, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function flareSprite(tex, color) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ ...ADD, map: tex, color, opacity: 0 }));
  s.frustumCulled = false; s.renderOrder = 15; s.visible = false; s.position.copy(TOPV); return s;
}
export function createImpact(kind, { root, glowTex }) {
  if (kind === 'frost') {
    const geo = new THREE.CylinderGeometry(1, 1, 1.6, 6, 1, true);
    const mat = new THREE.ShaderMaterial({
      ...ADD, side: THREE.DoubleSide,
      uniforms: { uA: { value: 0 } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vY = position.y; vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }',
      fragmentShader: 'uniform float uA; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ float f = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 1.5); vec3 c = mix(vec3(0.3, 0.6, 1.0), vec3(0.9, 0.98, 1.0), f) * f * f; c *= smoothstep(0.8, 0.2, abs(vY)); gl_FragColor = vec4(min(c * uA, vec3(1.0)), 1.0); }',
    });
    const shell = nc(new THREE.Mesh(geo, mat)); shell.position.copy(TOPV); shell.renderOrder = 14; shell.visible = false;
    const edges = nc(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ ...ADD, color: 0xcff0ff, opacity: 0 })));
    edges.position.copy(TOPV); edges.visible = false;
    const tex = shapeTex((g, R) => { g.strokeStyle = '#fff'; g.shadowColor = '#9fdcff'; g.shadowBlur = 24; g.lineWidth = 10; g.beginPath(); for (let k = 0; k <= 6; k += 1) { const a = (k / 6) * TAU; g[k ? 'lineTo' : 'moveTo'](Math.sin(a) * R * 0.8, -Math.cos(a) * R * 0.8); } g.stroke(); });
    const hex = flareSprite(tex, 0xbfe8ff);
    root.add(shell, edges, hex);
    return ({ ti }) => {
      const on = ti > 0 && ti < 1.6;
      shell.visible = edges.visible = hex.visible = on;
      if (!on) return;
      const s = 4 + easeOut(ti / 1.1) * 60;
      shell.scale.set(s, s * 0.6, s); edges.scale.copy(shell.scale);
      shell.rotation.y = edges.rotation.y = ti * 0.6;
      mat.uniforms.uA.value = (1 - smooth(0.2, 1.1, ti)) * 0.45;
      edges.material.opacity = (1 - smooth(0.1, 1.2, ti)) * 0.8;
      hex.scale.setScalar(10 + easeOut(ti / 0.5) * 50); hex.material.opacity = Math.exp(-ti * 3.5) * 0.9; hex.material.rotation = ti * 0.8;
    };
  }
  if (kind === 'starfall') {
    const tex = shapeTex((g, R) => {
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, R); grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.3, 'rgba(255,230,170,0.9)'); grad.addColorStop(1, 'rgba(255,200,100,0)');
      g.fillStyle = grad; g.beginPath();
      for (let k = 0; k <= 10; k += 1) { const a = (k / 10) * TAU; const r = k % 2 ? R * 0.28 : R * 0.98; g[k ? 'lineTo' : 'moveTo'](Math.sin(a) * r, -Math.cos(a) * r); }
      g.fill();
    });
    const star = flareSprite(tex, 0xffe6b0);
    const star2 = flareSprite(tex, 0xa0b8ff);
    root.add(star, star2);
    return ({ ti }) => {
      const on = ti > 0 && ti < 1.8;
      star.visible = star2.visible = on;
      if (!on) return;
      star.scale.setScalar(8 + easeOut(ti / 0.6) * 70); star.material.rotation = ti * 1.4; star.material.opacity = Math.exp(-ti * 2.6) * 0.95;
      star2.scale.setScalar(6 + easeOut(ti / 0.9) * 110); star2.material.rotation = -ti * 0.9 + 0.31; star2.material.opacity = Math.exp(-ti * 2.2) * 0.5;
    };
  }
  if (kind === 'phoenix') {
    const mat = new THREE.ShaderMaterial({
      ...ADD,
      uniforms: { uA: { value: 0 }, uT: { value: 0 } },
      vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }',
      fragmentShader: /* glsl */`
        uniform float uA, uT; varying vec3 vP; varying vec3 vN; varying vec3 vV;
        float hash(vec3 p) { return fract(sin(dot(p, vec3(17.1, 31.7, 11.3))) * 43758.5); }
        float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
        void main() {
          float n = noise(vP * 3.0 + vec3(0.0, -uT * 2.0, 0.0)) * 0.6 + noise(vP * 7.0 - uT) * 0.4;
          float f = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
          float rim = 1.0 - f;
          float heat = n * 1.1 - 0.15 + rim * 0.35;
          float cells = smoothstep(0.42, 0.75, n);
          vec3 c = mix(vec3(0.45, 0.03, 0.01), vec3(1.0, 0.45, 0.08), smoothstep(0.3, 0.75, heat));
          c = mix(c, vec3(1.0, 0.85, 0.5), smoothstep(0.85, 1.05, heat) * 0.6);
          gl_FragColor = vec4(c * (0.25 + cells * 0.75) * smoothstep(0.2, 0.55, heat) * uA, 1.0);
        }`,
    });
    const ball = nc(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat)); ball.position.copy(TOPV); ball.renderOrder = 14; ball.visible = false;
    const stem = nc(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1, 1, 24, 1, true), mat)); stem.renderOrder = 14; stem.visible = false;
    root.add(ball, stem);
    return ({ t, ti }) => {
      const on = ti > 0 && ti < 2.1;
      ball.visible = stem.visible = on;
      if (!on) return;
      mat.uniforms.uT.value = t;
      mat.uniforms.uA.value = (1 - smooth(0.7, 2.0, ti)) * 0.5;
      const s = 3 + easeOut(ti / 1.2) * 12;
      ball.scale.set(s * 1.25, s * 0.8, s * 1.25);
      ball.position.set(0, TOPV.y + easeOut(ti / 2.0) * 22, 0);
      stem.position.set(0, (TOPV.y + ball.position.y) * 0.5, 0);
      stem.scale.set(s * 0.35, Math.max(0.1, ball.position.y - TOPV.y), s * 0.35);
    };
  }
  if (kind === 'galaxy') {
    const mat = new THREE.ShaderMaterial({
      ...ADD, side: THREE.DoubleSide,
      uniforms: { uR: { value: 0 }, uA: { value: 0 } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform float uR, uA; varying vec2 vP; void main(){ float d = length(vP); float w = 0.0; for (int i = 0; i < 4; i++) { float r = uR - float(i) * 9.0; if (r > 0.0) w += exp(-pow((d - r) * 0.5, 2.0)) * (1.0 - float(i) * 0.2); } vec3 c = mix(vec3(0.6, 0.5, 1.0), vec3(0.4, 0.9, 1.0), smoothstep(0.0, 120.0, d)); gl_FragColor = vec4(c * w * uA * smoothstep(160.0, 60.0, d), 1.0); }',
    });
    const ripple = nc(new THREE.Mesh(new THREE.PlaneGeometry(340, 340), mat));
    ripple.position.copy(TOPV); ripple.rotation.x = -Math.PI / 2 + 0.25; ripple.renderOrder = 14; ripple.visible = false;
    const pinch = flareSprite(glowTex, 0xe0d8ff);
    root.add(ripple, pinch);
    return ({ t, ti }) => {
      // implosion just before the hit
      const pre = t > 4.1 && ti < 0 ? smooth(4.1, 4.5, t) : 0;
      pinch.visible = pre > 0 || (ti > 0 && ti < 0.8);
      pinch.scale.setScalar(ti < 0 ? 40 * (1 - pre) + 2 : 4 + easeOut(ti / 0.4) * 50);
      pinch.material.opacity = ti < 0 ? pre * 0.8 : Math.exp(-ti * 5) * 0.9;
      const on = ti > 0 && ti < 3;
      ripple.visible = on;
      mat.uniforms.uR.value = easeOut(ti / 2.4) * 150;
      mat.uniforms.uA.value = on ? 1 - smooth(1.2, 2.9, ti) : 0;
    };
  }
  if (kind === 'heart') {
    const tex = shapeTex((g, R) => {
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, R); grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.4, 'rgba(255,170,200,0.9)'); grad.addColorStop(1, 'rgba(255,90,150,0)');
      g.fillStyle = grad; g.beginPath();
      for (let k = 0; k <= 120; k += 1) { const tt = (k / 120) * TAU; const x = 16 * Math.pow(Math.sin(tt), 3); const y = 13 * Math.cos(tt) - 5 * Math.cos(2 * tt) - 2 * Math.cos(3 * tt) - Math.cos(4 * tt); g[k ? 'lineTo' : 'moveTo'](x * R / 17, -(y + 2) * R / 17); }
      g.fill();
    });
    const h1 = flareSprite(tex, 0xffc0d8); const h2 = flareSprite(tex, 0xff6aa0);
    root.add(h1, h2);
    return ({ ti }) => {
      const on = ti > 0 && ti < 1.6;
      h1.visible = h2.visible = on;
      if (!on) return;
      h1.scale.setScalar(8 + easeOut(ti / 0.5) * 46); h1.material.opacity = Math.exp(-ti * 3) * 0.9;
      const b = ti - 0.28;                                // the "dub" of the double beat
      h2.visible = b > 0; h2.scale.setScalar(10 + easeOut(b / 0.6) * 80); h2.material.opacity = b > 0 ? Math.exp(-b * 2.5) * 0.6 : 0;
    };
  }
  return null;
}
