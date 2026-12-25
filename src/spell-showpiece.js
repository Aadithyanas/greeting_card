import * as THREE from 'three';

/**
 * Arcane Scrolls · showpieces — one bold, world-changing set piece per ultimate:
 *   frost    — Diamond Stardust: tiny ice crystals rise glittering over the frozen snowflake floor
 *   starfall — Constellation Sleigh: a constellation sleigh pulled by star reindeer gallops across the sky
 *   phoenix  — Golden Flame Ribbons: two silk ribbons of golden flame spiral up the tree, feathers of light drift down
 *   galaxy   — Milky Way Ring: a ribbon of the Milky Way wraps around the valley and slowly turns
 *   heart    — Gift Ribbon: a satin ribbon wraps the tree into a gift, ties a bow, and a rose-petal storm blows through
 */
const TAU = Math.PI * 2;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const backOut = (x) => { const c = 2.2; const t = Math.min(1, Math.max(0, x)) - 1; return 1 + (c + 1) * t * t * t + c * t * t; };
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false };
const nc = (o) => { o.frustumCulled = false; return o; };
const rand = (() => { let s = 1234567; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
const treeR = (y) => 4.6 * Math.pow(1 - Math.min(1, Math.max(0, (y - 0.75) / 11.25)), 0.85) + 0.035;
const END = (t) => 1 - smooth(11.4, 12.9, t);

/* ---------------------------------------------------------------- frost */
function diamondDust(root) {
  // Diamond Stardust: thousands of tiny ice crystals rise glittering from the frozen snowflake, like breath in Elsa's palace
  const N = 1400; const aU = new Float32Array(N * 4);
  for (let i = 0; i < N; i += 1) aU.set([rand(), rand(), rand(), rand()], i * 4);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('aU', new THREE.BufferAttribute(aU, 4));
  const mat = new THREE.ShaderMaterial({
    ...ADD, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uPR: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aU; uniform float uT, uPR; varying float vTw; varying float vRot;
      void main() {
        float life = fract(aU.x + uT * (0.05 + aU.w * 0.04));
        float r = 4.0 + sqrt(aU.y) * 60.0;
        float a = aU.z * 6.2832 + uT * 0.08 + life * 1.5;
        vec3 p = vec3(cos(a) * r, life * (14.0 + aU.w * 26.0), sin(a) * r * 0.8 - 6.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vTw = pow(0.5 + 0.5 * sin(uT * (2.0 + aU.w * 5.0) + aU.x * 40.0), 3.0) * smoothstep(0.0, 0.15, life) * (1.0 - smoothstep(0.75, 1.0, life));
        vRot = aU.y * 6.0 + uT * 0.6;
        gl_PointSize = (0.6 + aU.w * 0.9) * 120.0 * uPR / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uA; varying float vTw; varying float vRot;
      void main() {
        vec2 p = gl_PointCoord - 0.5; float c = cos(vRot), s = sin(vRot); p = mat2(c, -s, s, c) * p;
        float ang = atan(p.y, p.x); float d = length(p);
        float flake = pow(abs(cos(ang * 3.0)), 24.0) * smoothstep(0.5, 0.05, d) + exp(-d * 18.0);
        gl_FragColor = vec4(vec3(0.75, 0.92, 1.0) * flake * vTw * uA, 1.0);
      }`,
  });
  const pts = nc(new THREE.Points(geo, mat)); pts.renderOrder = 12; pts.visible = false;
  root.add(pts);
  return ({ t, ti, pixelRatio = 1 }) => {
    const on = ti > 0.2 && t < 13.2; pts.visible = on; if (!on) return;
    mat.uniforms.uT.value = t; mat.uniforms.uPR.value = pixelRatio;
    mat.uniforms.uA.value = smooth(0.2, 1.6, ti) * END(t) * 0.9;
  };
}

/** screen-space thick glowing segments — plain GL lines are 1px and vanish after downsampling */
function fatLines(n, color) {
  const aA = new Float32Array(n * 4 * 3); const aB = new Float32Array(n * 4 * 3); const aC = new Float32Array(n * 4 * 2); const idx = [];
  for (let i = 0; i < n; i += 1) {
    aC.set([0, -1, 0, 1, 1, -1, 1, 1], i * 8);
    const b = i * 4; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 4 * 3), 3));
  geo.setAttribute('aA', new THREE.BufferAttribute(aA, 3)); geo.setAttribute('aB', new THREE.BufferAttribute(aB, 3)); geo.setAttribute('aC', new THREE.BufferAttribute(aC, 2));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    ...ADD, side: THREE.DoubleSide,
    uniforms: { uA: { value: 0 }, uPR: { value: 1 }, uW: { value: 5.0 }, uC: { value: new THREE.Color(color) } },
    vertexShader: /* glsl */`
      attribute vec3 aA, aB; attribute vec2 aC; uniform float uPR, uW; varying float vS;
      void main() {
        vec4 ca = projectionMatrix * modelViewMatrix * vec4(aA, 1.0);
        vec4 cb = projectionMatrix * modelViewMatrix * vec4(aB, 1.0);
        vec2 res = vec2(1280.0, 720.0);
        vec2 sa = ca.xy / ca.w * res, sb = cb.xy / cb.w * res;
        vec2 dir = normalize(sb - sa + 1e-5); vec2 nrm = vec2(-dir.y, dir.x);
        vec4 c = mix(ca, cb, aC.x);
        c.xy += nrm * aC.y * uW * uPR / res * c.w;
        vS = aC.y; gl_Position = c;
      }`,
    fragmentShader: 'uniform float uA; uniform vec3 uC; varying float vS; void main(){ float d = abs(vS); float a = exp(-d * d * 6.0) * 0.55 + smoothstep(0.35, 0.0, d) * 0.9; gl_FragColor = vec4(uC * a * uA, 1.0); }',
  });
  const mesh = nc(new THREE.Mesh(geo, mat));
  mesh.userData.set = (i, a, b) => { for (let k = 0; k < 4; k += 1) { aA.set([a.x, a.y, a.z], (i * 4 + k) * 3); aB.set([b.x, b.y, b.z], (i * 4 + k) * 3); } };
  mesh.userData.commit = () => { geo.attributes.aA.needsUpdate = true; geo.attributes.aB.needsUpdate = true; };
  return mesh;
}

/* ---------------------------------------------------------------- starfall */
// stylised constellation figures (x forward, y up)
const REINDEER = [
  [[-1.5, 0], [1.5, 0]], [[-1.5, 0], [-2.3, -1.9]], [[-1.5, 0], [-1.0, -1.9]], [[1.5, 0], [2.4, -1.8]], [[1.5, 0], [1.1, -1.9]],
  [[1.5, 0], [2.4, 1.5]], [[2.4, 1.5], [3.4, 1.2]], [[2.4, 1.5], [2.0, 2.8]], [[2.0, 2.8], [1.4, 3.4]], [[2.0, 2.8], [2.6, 3.5]], [[-1.5, 0], [-2.1, 0.6]],
];
const SLEIGH = [
  [[-3.5, -1.6], [3.2, -1.6]], [[3.2, -1.6], [4.0, -0.6]], [[4.0, -0.6], [3.6, 0.2]], [[-3.5, -1.6], [-3.9, -0.9]],
  [[-2.8, -1.6], [-2.8, 1.6]], [[-2.8, 1.6], [-1.6, 1.2]], [[-1.6, 1.2], [2.2, 0.2]], [[2.2, 0.2], [2.2, -1.6]],
  [[-1.2, 1.25], [-1.0, 2.9]], [[-1.0, 2.9], [0.2, 3.2]], [[-1.4, 3.6], [-0.2, 3.6]], [[-0.8, 3.6], [-0.8, 4.3]],   // santa + hat
  [[-2.6, 1.6], [-3.6, 3.0]], [[-3.6, 3.0], [-2.2, 3.4]], [[-2.2, 3.4], [-2.6, 1.6]],                                // the gift sack
];
function starSleigh(root, glowTex) {
  const team = [];
  const segs = [];
  // four reindeer in pairs ahead of the sleigh, linked by reins
  [[16, 0.6], [16, -0.6], [9.5, 0.6], [9.5, -0.6]].forEach(([ox, oz], k) => REINDEER.forEach(([a, b]) => segs.push({ a: [a[0] + ox, a[1] + (k % 2) * 0.3, oz], b: [b[0] + ox, b[1] + (k % 2) * 0.3, oz], leg: Math.abs(a[1]) < 0.01 && b[1] < -1, deer: k })));
  SLEIGH.forEach(([a, b]) => segs.push({ a: [a[0], a[1], 0], b: [b[0], b[1], 0], leg: false, deer: -1 }));
  segs.push({ a: [3.6, 0.2, 0], b: [8.3, 0.2, 0], leg: false, deer: -1 }, { a: [8.3, 0.2, 0], b: [14.6, 0.4, 0], leg: false, deer: -1 });
  team.push(...segs);
  const nS = team.length;
  const lines = fatLines(nS, 0xffe3a6);
  const pos = lines.userData.set;
  // stars on every vertex
  const DOTS = 9; const PER = 2 + DOTS;
  const sPos = new Float32Array(nS * PER * 3); const sSize = new Float32Array(nS * PER);
  for (let i = 0; i < nS * PER; i += 1) sSize[i] = (i % PER) < 2 ? 1.4 + rand() * 1.6 : 0.45;
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); starGeo.setAttribute('aS', new THREE.BufferAttribute(sSize, 1));
  const starMat = new THREE.ShaderMaterial({
    ...ADD, uniforms: { uA: { value: 0 }, uT: { value: 0 }, uPR: { value: 1 } },
    vertexShader: 'attribute float aS; uniform float uT, uPR; varying float vTw; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vTw = 0.6 + 0.4 * sin(uT * 6.0 + position.x * 3.1 + position.y * 1.7); gl_PointSize = aS * 520.0 * uPR / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uA; varying float vTw; void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); float s = exp(-d * 14.0) * 1.4 + max(0.0, 1.0 - abs(p.x) * 30.0) * max(0.0, 1.0 - abs(p.y) * 2.2) * 0.6 + max(0.0, 1.0 - abs(p.y) * 30.0) * max(0.0, 1.0 - abs(p.x) * 2.2) * 0.6; gl_FragColor = vec4(vec3(1.0, 0.9, 0.65) * s * uA * vTw, 1.0); }',
  });
  const stars = nc(new THREE.Points(starGeo, starMat));
  // glitter trail
  const TN = 900; const tPos = new Float32Array(TN * 3); const tAge = new Float32Array(TN).fill(99);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3)); trailGeo.setAttribute('aAge', new THREE.BufferAttribute(tAge, 1));
  const trailMat = new THREE.ShaderMaterial({
    ...ADD, uniforms: { uA: { value: 0 }, uPR: { value: 1 } },
    vertexShader: 'attribute float aAge; uniform float uPR; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vA = exp(-aAge * 1.1); gl_PointSize = (1.0 + vA * 2.0) * 260.0 * uPR / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uA; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(mix(vec3(0.7,0.5,1.0), vec3(1.0,0.85,0.5), vA) * exp(-d * 9.0) * vA * uA * 1.5, 1.0); }',
  });
  const trail = nc(new THREE.Points(trailGeo, trailMat));
  const lead = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff6040, ...ADD, opacity: 0 }));   // Rudolph's nose
  const group = new THREE.Group(); group.add(lines, stars, lead);
  root.add(group, trail);
  [group, trail].forEach((o) => { o.renderOrder = 15; o.visible = false; });
  const S = 4.0; let tw = 0;
  const path = (u) => new THREE.Vector3(-120 + u * 240, 74 + Math.sin(u * Math.PI) * 10 + Math.sin(u * 9) * 2.5, -78 + Math.sin(u * Math.PI) * 14);
  const _a = new THREE.Vector3(); const _b = new THREE.Vector3();
  return ({ t, ti, pixelRatio = 1 }) => {
    const on = ti > 0.4 && t < 13.2;
    group.visible = trail.visible = on;
    if (!on) return;
    const u = smooth(4.9, 12.6, t) * 0.92 + 0.04;
    const p = path(u); const p2 = path(u + 0.01);
    group.position.copy(p); group.scale.setScalar(S);
    group.rotation.set(0, 0, Math.atan2(p2.y - p.y, p2.x - p.x) * 0.9);
    const draw = smooth(0.4, 2.2, ti);
    const A = smooth(0.4, 1.0, ti) * END(t);
    // draw the figures in progressively, legs gallop
    team.forEach((s, i) => {
      const k = Math.min(1, Math.max(0, draw * nS * 1.4 - i * 0.4 * (draw < 1 ? 1 : 0)));
      let bx = s.b[0]; let by = s.b[1];
      if (s.leg) { const g = Math.sin(t * 11 + s.deer * 1.3 + s.a[0]); bx += g * 0.7; by += Math.abs(g) * 0.3; }
      const bob = s.deer >= 0 ? Math.sin(t * 11 + s.deer * 1.3) * 0.25 : 0;
      _a.set(s.a[0], s.a[1] + bob, s.a[2]); _b.set(bx, by + bob, s.b[2]); _b.lerp(_a, 1 - k).lerp(_a, 0);
      pos(i, _a, _b);
      sPos.set([_a.x, _a.y, _a.z, _b.x, _b.y, _b.z], i * PER * 3);
      for (let q = 0; q < DOTS; q += 1) { const f = (q + 1) / (DOTS + 1); sPos.set([_a.x + (_b.x - _a.x) * f, _a.y + (_b.y - _a.y) * f, _a.z + (_b.z - _a.z) * f], (i * PER + 2 + q) * 3); }
    });
    lines.userData.commit(); starGeo.attributes.position.needsUpdate = true;
    lines.material.uniforms.uA.value = A; lines.material.uniforms.uPR.value = pixelRatio; starMat.uniforms.uA.value = A; starMat.uniforms.uT.value = t; starMat.uniforms.uPR.value = pixelRatio;
    lead.position.set(19.5, 1.5, 0.6); lead.scale.setScalar(2.2 + Math.sin(t * 8) * 0.4); lead.material.opacity = A;
    // glitter spills from behind the sleigh
    const dt = 1 / 60; for (let i = 0; i < TN; i += 1) tAge[i] += dt;
    const spawn = 10;
    for (let n = 0; n < spawn; n += 1) {
      const i = (tw = (tw + 1) % TN);
      _a.set(-3.5 + rand() * 2, -1.5 + rand() * 4, 0).multiplyScalar(S).applyEuler(group.rotation).add(p);
      tPos.set([_a.x + (rand() - 0.5) * 3, _a.y + (rand() - 0.5) * 3, _a.z], i * 3); tAge[i] = rand() * 0.3;
    }
    for (let i = 0; i < TN; i += 1) tPos[i * 3 + 1] -= dt * 3;
    trailGeo.attributes.position.needsUpdate = true; trailGeo.attributes.aAge.needsUpdate = true;
    trailMat.uniforms.uA.value = A; trailMat.uniforms.uPR.value = pixelRatio;
  };
}

/* ---------------------------------------------------------------- phoenix */
function flameRibbons(root) {
  // Golden Flame Ribbons: two silk ribbons of golden flame spiral up around the tree and trail into the sky
  const SEG = 360; const W = 0.7;
  const mk = (phase) => {
    const pos = []; const uv = []; const idx = [];
    for (let i = 0; i <= SEG; i += 1) {
      const u = i / SEG; const y = 0.5 + u * 18.5; const a = phase + u * 2.6 * TAU;
      const r = (y < 12 ? treeR(y) + 1.4 : 1.4 + (y - 12) * 0.9) + Math.sin(u * 9) * 0.4;
      const nx = Math.cos(a); const nz = Math.sin(a);
      pos.push(nx * r, y - W, nz * r, nx * r, y + W, nz * r); uv.push(u, 0, u, 1);
      if (i < SEG) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    return geo;
  };
  const mat = new THREE.ShaderMaterial({
    ...ADD, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uA: { value: 0 }, uGrow: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      uniform float uT, uA, uGrow; varying vec2 vUv;
      void main() {
        if (vUv.x > uGrow) discard;
        float across = 1.0 - abs(vUv.y - 0.5) * 2.0;
        float silk = smoothstep(0.0, 0.5, across) * (0.75 + 0.25 * sin(vUv.x * 90.0 - uT * 6.0));
        float tip = smoothstep(uGrow, uGrow - 0.06, vUv.x);
        vec3 c = mix(vec3(1.0, 0.5, 0.15), vec3(1.0, 0.9, 0.6), smoothstep(0.3, 1.0, across));
        c = mix(c, vec3(1.0, 0.3, 0.1), smoothstep(0.6, 1.0, vUv.x));
        float fade = smoothstep(1.0, 0.7, vUv.x) * smoothstep(0.0, 0.03, vUv.x);
        gl_FragColor = vec4(c * silk * fade * (0.6 + 0.4 * tip) * uA, 1.0);
      }`,
  });
  const ribbons = [mk(0), mk(Math.PI)].map((g) => { const m = nc(new THREE.Mesh(g, mat)); m.renderOrder = 12; m.visible = false; root.add(m); return m; });
  // drifting golden feathers of light
  const N = 220; const aU = new Float32Array(N * 4);
  for (let i = 0; i < N; i += 1) aU.set([rand(), rand(), rand(), rand()], i * 4);
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); fGeo.setAttribute('aU', new THREE.BufferAttribute(aU, 4));
  const fMat = new THREE.ShaderMaterial({
    ...ADD, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uPR: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aU; uniform float uT, uPR; varying float vRot; varying float vA;
      void main() {
        float k = fract(aU.x + uT * 0.035);
        float a = aU.y * 6.2832 + k * 2.0;
        float r = 8.0 + aU.z * 40.0;
        vec3 p = vec3(cos(a) * r + sin(uT * 0.7 + aU.w * 9.0) * 3.0, 42.0 - k * 40.0, sin(a) * r * 0.7 - 4.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vRot = sin(uT * 1.3 + aU.w * 20.0) * 0.9 + aU.y * 3.0; vA = smoothstep(0.0, 0.12, k) * smoothstep(1.0, 0.8, k);
        gl_PointSize = (1.0 + aU.w * 0.8) * 150.0 * uPR / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uA; varying float vRot; varying float vA;
      void main() {
        vec2 p = gl_PointCoord - 0.5; float c = cos(vRot), s = sin(vRot); p = mat2(c, -s, s, c) * p;
        float d = length(p * vec2(2.6, 1.0));
        float vane = smoothstep(0.5, 0.3, d) * (0.6 + 0.4 * sin(p.y * 60.0 + sign(p.x) * 1.2));
        float shaft = smoothstep(0.03, 0.0, abs(p.x)) * smoothstep(0.5, 0.2, abs(p.y));
        vec3 col = mix(vec3(1.0, 0.55, 0.15), vec3(1.0, 0.9, 0.6), smoothstep(-0.4, 0.4, p.y));
        gl_FragColor = vec4(col * (vane * 0.7 + shaft) * vA * uA, 1.0);
      }`,
  });
  const feathers = nc(new THREE.Points(fGeo, fMat)); feathers.renderOrder = 12; feathers.visible = false; root.add(feathers);
  return ({ t, ti, pixelRatio = 1 }) => {
    const on = ti > 0.2 && t < 13.2;
    ribbons.forEach((m) => { m.visible = on; }); feathers.visible = on;
    if (!on) return;
    mat.uniforms.uT.value = t; mat.uniforms.uGrow.value = easeOut((ti - 0.2) / 2.6) * 1.02;
    mat.uniforms.uA.value = smooth(0.2, 0.8, ti) * END(t) * (1 - 0.35 * smooth(5.4, 6.6, t));
    fMat.uniforms.uT.value = t; fMat.uniforms.uPR.value = pixelRatio; fMat.uniforms.uA.value = smooth(0.5, 2.0, ti) * END(t) * 0.85;
  };
}

/* ---------------------------------------------------------------- galaxy */
function starRiver(root) {
  // Milky Way Ring: a ribbon of the Milky Way wraps around the valley, slowly turning, studded with tiny planets of light
  const N = 4200; const aU = new Float32Array(N * 4);
  for (let i = 0; i < N; i += 1) aU.set([rand(), rand(), rand(), rand()], i * 4);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('aU', new THREE.BufferAttribute(aU, 4));
  const mat = new THREE.ShaderMaterial({
    ...ADD, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uOpen: { value: 0 }, uPR: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aU; uniform float uT, uOpen, uPR; varying vec3 vC; varying float vA;
      void main() {
        float a = aU.x * 6.2832 * uOpen + uT * 0.06;
        float band = (aU.y - 0.5); band = band * abs(band) * 4.0;          // dense centre, soft edges
        float r = 46.0 + band * 7.0;
        vec3 p = vec3(cos(a) * r, 24.0 + band * 3.0 + sin(a * 2.0) * 2.0, sin(a) * r);
        // tilt the river so it arcs high behind the tree and dips low in front
        float tl = 0.32; p = vec3(p.x, p.y * cos(tl) - p.z * sin(tl), p.y * sin(tl) + p.z * cos(tl)) + vec3(0.0, -2.0, -18.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vC = mix(vec3(0.62, 0.5, 1.0), vec3(0.55, 0.92, 1.0), aU.z); if (aU.w > 0.97) vC = vec3(1.0, 0.85, 0.95);
        vA = (1.0 - abs(band) * 0.9) * (0.55 + 0.45 * sin(uT * 3.0 + aU.w * 50.0));
        gl_PointSize = (aU.w > 0.97 ? 3.2 : 0.7 + aU.w * 0.9) * 110.0 * uPR / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: 'uniform float uA; varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC * (exp(-d * 9.0) * 1.2) * vA * uA, 1.0); }',
  });
  const pts = nc(new THREE.Points(geo, mat)); pts.renderOrder = 6; pts.visible = false; root.add(pts);
  return ({ t, ti, pixelRatio = 1 }) => {
    const on = ti > 0.2 && t < 13.2; pts.visible = on; if (!on) return;
    mat.uniforms.uT.value = t; mat.uniforms.uPR.value = pixelRatio;
    mat.uniforms.uOpen.value = easeOut((ti - 0.2) / 2.8);
    mat.uniforms.uA.value = smooth(0.2, 1.2, ti) * END(t) * 0.85;
  };
}

/* ---------------------------------------------------------------- heart */
function giftRibbon(root) {
  // a satin band spiralling up the tree's silhouette
  const turns = 4.2; const SEG = 520; const W = 0.55;
  const pos = []; const uv = []; const idx = [];
  for (let i = 0; i <= SEG; i += 1) {
    const u = i / SEG; const y = 0.6 + u * 11.0; const a = u * turns * TAU; const r = treeR(y) + 0.45;
    const nx = Math.cos(a); const nz = Math.sin(a);
    pos.push(nx * r, y - W, nz * r, nx * r, y + W, nz * r); uv.push(u, 0, u, 1);
    if (i < SEG) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  geo.computeVertexNormals();
  const satin = /* glsl */`
    uniform float uGrow, uA, uT; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    void main() {
      if (vUv.x > uGrow) discard;
      float sheen = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.5);
      float stripe = smoothstep(0.08, 0.0, abs(vUv.y - 0.5) - 0.32);
      float shine = pow(max(0.0, sin(vUv.x * 60.0 - uT * 4.0)), 18.0);
      vec3 base = mix(vec3(0.75, 0.06, 0.22), vec3(1.0, 0.45, 0.62), sheen);
      vec3 c = base * (0.75 + stripe * 0.35) + vec3(1.0, 0.85, 0.6) * (1.0 - stripe) * 0.9 + vec3(1.0, 0.8, 0.9) * shine * 0.5;
      c += vec3(1.0, 0.9, 0.95) * smoothstep(uGrow - 0.015, uGrow, vUv.x) * 2.0;     // the glowing leading edge
      gl_FragColor = vec4(c, uA);
    }`;
  const vs = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }';
  const mat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, toneMapped: false, fog: false, uniforms: { uGrow: { value: 0 }, uA: { value: 0 }, uT: { value: 0 } }, vertexShader: vs, fragmentShader: satin });
  const band = nc(new THREE.Mesh(geo, mat)); band.renderOrder = 7; band.visible = false;
  // the bow: two loops (a lemniscate tube) and two tails
  class Bow extends THREE.Curve { getPoint(u, o = new THREE.Vector3()) { const a = u * TAU; const s = 1 + Math.sin(a) ** 2; return o.set(2.4 * Math.cos(a) / s, 0.9 * Math.sin(2 * a) / s + Math.abs(Math.cos(a)) * 0.5, 0); } }
  const bowMat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, toneMapped: false, fog: false, uniforms: { uGrow: { value: 1 }, uA: { value: 0 }, uT: { value: 0 } }, vertexShader: vs, fragmentShader: satin });
  const bow = new THREE.Group();
  bow.add(new THREE.Mesh(new THREE.TubeGeometry(new Bow(), 120, 0.28, 10, true), bowMat));
  [-1, 1].forEach((sx) => { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(sx * 0.6, -1.0, 0.1), new THREE.Vector3(sx * 0.4, -2.0, -0.1), new THREE.Vector3(sx * 1.0, -3.0, 0)]); bow.add(new THREE.Mesh(new THREE.TubeGeometry(c, 30, 0.22, 8), bowMat)); });
  bow.add(new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), bowMat));
  bow.position.set(0, 10.4, 1.9); bow.visible = false; nc(bow); bow.traverse((c) => { c.frustumCulled = false; c.renderOrder = 8; });
  // rose-petal storm across the whole valley
  const PN = 2600; const aU = new Float32Array(PN * 4);
  for (let i = 0; i < PN; i += 1) aU.set([rand(), rand(), rand(), rand()], i * 4);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PN * 3), 3)); pGeo.setAttribute('aU', new THREE.BufferAttribute(aU, 4));
  const pMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, fog: false,
    uniforms: { uT: { value: 0 }, uA: { value: 0 }, uPR: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aU; uniform float uT, uPR; varying float vRot; varying float vC; varying float vFlip;
      void main() {
        float k = fract(aU.x + uT * 0.045);
        float a = aU.y * 6.2832 + k * 4.0;
        float r = 6.0 + aU.z * 90.0;
        vec3 p = vec3(-110.0 + k * 220.0 + sin(a) * 18.0, 2.0 + aU.w * 40.0 + sin(uT * 1.3 + aU.y * 20.0) * 5.0 - k * 10.0, -r * 0.9 + 25.0 + cos(a) * 12.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vRot = uT * (1.0 + aU.z * 3.0) + aU.y * 10.0; vC = aU.w; vFlip = abs(sin(uT * 3.0 + aU.x * 30.0));
        gl_PointSize = (0.9 + aU.z * 0.8) * 90.0 * uPR / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uA; varying float vRot; varying float vC; varying float vFlip;
      void main() {
        vec2 p = gl_PointCoord - 0.5; float c = cos(vRot), s = sin(vRot);
        p = mat2(c, -s, s, c) * p; p.x /= max(0.25, vFlip);
        float d = length(p * vec2(1.0, 1.7)) + p.y * 0.25;            // teardrop petal
        float m = smoothstep(0.32, 0.26, d);
        vec3 col = mix(vec3(0.85, 0.05, 0.18), vec3(1.0, 0.55, 0.7), vC) * (0.6 + 0.6 * (1.0 - d * 2.0));
        gl_FragColor = vec4(col, m * uA);
      }`,
  });
  const petals = nc(new THREE.Points(pGeo, pMat)); petals.renderOrder = 16; petals.visible = false;
  root.add(band, bow, petals);
  return ({ t, ti, pixelRatio = 1 }) => {
    const on = ti > 0.3 && t < 13.2;
    band.visible = bow.visible = petals.visible = on;
    if (!on) return;
    const A = END(t);
    mat.uniforms.uGrow.value = easeOut((ti - 0.4) / 2.6); mat.uniforms.uA.value = A; mat.uniforms.uT.value = t;
    const b = backOut((ti - 2.9) / 0.9);
    bow.scale.setScalar(Math.max(0.001, b) * (1 + Math.max(0, Math.sin(t * 7.0)) * 0.06));
    bowMat.uniforms.uA.value = A; bowMat.uniforms.uT.value = t;
    pMat.uniforms.uT.value = t; pMat.uniforms.uA.value = smooth(0.5, 2.0, ti) * A; pMat.uniforms.uPR.value = pixelRatio;
  };
}

export function createShowpiece(kind, { root, glowTex }) {
  if (kind === 'frost') return diamondDust(root);
  if (kind === 'starfall') return starSleigh(root, glowTex);
  if (kind === 'phoenix') return flameRibbons(root);
  if (kind === 'galaxy') return starRiver(root);
  if (kind === 'heart') return giftRibbon(root);
  return null;
}
