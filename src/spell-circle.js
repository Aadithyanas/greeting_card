import * as THREE from 'three';

/**
 * Arcane Scrolls · magic circles — each romantic ultimate draws its own finely-inked sigil on the snow
 * (and a small halo crown above the tree). Drawn once to a 2048² canvas: crisp lines, no overdraw.
 *   frost    — a Frozen-style snowflake that blooms across the valley floor
 *   starfall — a golden astrolabe with an eight-point star and a crescent moon
 *   phoenix  — a sun of flame-feathers
 *   galaxy   — a spiral galaxy with orbiting planets
 *   heart    — rose lace: scalloped edge, a ring of hearts, vines and a heart at the centre
 */
const TAU = Math.PI * 2;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

function sigil(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 2048;
  const g = c.getContext('2d'); g.translate(1024, 1024);
  const R = 1000;
  const LW = 3.2;                                  // strokes thick enough to survive mipmapping at grazing angles
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  g.shadowColor = 'rgba(255,255,255,0.9)'; g.shadowBlur = 22;
  const ring = (r, w) => { g.lineWidth = LW * w; g.beginPath(); g.arc(0, 0, R * r, 0, TAU); g.stroke(); };
  const dots = (r, n, s) => { for (let k = 0; k < n; k += 1) { const a = (k / n) * TAU; g.beginPath(); g.arc(Math.cos(a) * R * r, Math.sin(a) * R * r, s * 2, 0, TAU); g.fill(); } };
  const line = (x1, y1, x2, y2, w) => { g.lineWidth = LW * w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  const polar = (r, a) => [Math.cos(a) * R * r, Math.sin(a) * R * r];
  const heart = (cx, cy, s, rot = 0, fill = false) => {
    g.save(); g.translate(cx, cy); g.rotate(rot); g.beginPath();
    for (let k = 0; k <= 64; k += 1) { const t = (k / 64) * TAU; const x = 16 * Math.pow(Math.sin(t), 3); const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); g[k ? 'lineTo' : 'moveTo'](x * s, -(y + 2) * s); }
    g.closePath(); if (fill) g.fill(); else g.stroke(); g.restore();
  };
  const star = (cx, cy, r, n = 4, inner = 0.3, rot = 0) => {
    g.beginPath();
    for (let k = 0; k <= n * 2; k += 1) { const a = rot + (k / (n * 2)) * TAU; const rr = k % 2 ? r * inner : r; g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  };

  if (kind === 'frost') {
    ring(0.985, 7); ring(0.955, 2); ring(0.62, 3); ring(0.585, 1.5); ring(0.2, 3); ring(0.17, 1.2);
    dots(0.86, 72, 3.2);
    [0.955, 0.585].forEach((r, j) => { g.lineWidth = LW * 2.5; g.beginPath(); for (let k = 0; k <= 6; k += 1) { const [x, y] = polar(r, (k / 6) * TAU + j * Math.PI / 6); g[k ? 'lineTo' : 'moveTo'](x, y); } g.stroke(); });
    // six dendrite arms
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * TAU; const ca = Math.cos(a); const sa = Math.sin(a);
      const P = (r, off = 0) => [ca * R * r - sa * off, sa * R * r + ca * off];
      line(...P(0.2), ...P(0.92), 6);
      [[0.3, 0.17], [0.45, 0.14], [0.68, 0.16], [0.8, 0.1]].forEach(([r, l]) => {
        for (const sgn of [-1, 1]) {
          const [x0, y0] = P(r); const b = a + sgn * Math.PI / 3;
          const x1 = x0 + Math.cos(b) * R * l; const y1 = y0 + Math.sin(b) * R * l;
          line(x0, y0, x1, y1, 4);
          const xm = x0 + Math.cos(b) * R * l * 0.55; const ym = y0 + Math.sin(b) * R * l * 0.55;
          line(xm, ym, xm + Math.cos(a) * R * l * 0.35, ym + Math.sin(a) * R * l * 0.35, 2.5);
        }
      });
      const [tx, ty] = P(0.93); star(tx, ty, 20, 4, 0.35, a);
    }
    // twelve little snowflakes in the outer band
    for (let k = 0; k < 12; k += 1) {
      const [x, y] = polar(0.77, (k / 12) * TAU + Math.PI / 12);
      for (let j = 0; j < 6; j += 1) { const b = (j / 6) * TAU; line(x, y, x + Math.cos(b) * 34, y + Math.sin(b) * 34, 2.5); }
    }
    star(0, 0, 120, 6, 0.42, Math.PI / 6);
  } else if (kind === 'starfall') {
    ring(0.985, 6); ring(0.955, 1.6); ring(0.8, 2.6); ring(0.5, 2); ring(0.2, 2.5);
    for (let k = 0; k < 96; k += 1) { const a = (k / 96) * TAU; const l = k % 8 === 0 ? 0.06 : 0.025; line(...polar(0.955, a), ...polar(0.955 - l, a), k % 8 === 0 ? 3 : 1.6); }
    // eight-point star from two squares
    for (const off of [0, Math.PI / 4]) { g.lineWidth = LW * 3; g.beginPath(); for (let k = 0; k <= 4; k += 1) { const [x, y] = polar(0.8, off + (k / 4) * TAU); g[k ? 'lineTo' : 'moveTo'](x, y); } g.stroke(); }
    for (let k = 0; k < 12; k += 1) { const [x, y] = polar(0.875, (k / 12) * TAU); star(x, y, 26, 4, 0.28); }
    // a few constellations in the middle band
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let c = 0; c < 6; c += 1) {
      const base = (c / 6) * TAU + 0.3; let prev = null;
      for (let k = 0; k < 4; k += 1) { const p = polar(0.56 + rnd() * 0.2, base + rnd() * 0.6); if (prev) line(...prev, ...p, 1.6); g.beginPath(); g.arc(p[0], p[1], 6, 0, TAU); g.fill(); prev = p; }
    }
    // crescent moon at the heart
    g.beginPath(); g.arc(0, 0, 150, 0, TAU); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(55, -35, 135, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over';
    star(-30, 40, 28, 4, 0.3);
  } else if (kind === 'phoenix') {
    ring(0.985, 6); ring(0.95, 2); ring(0.55, 3); ring(0.27, 3); ring(0.24, 1.2);
    // sixteen flame-feathers
    for (let k = 0; k < 16; k += 1) {
      const a = (k / 16) * TAU; g.save(); g.rotate(a);
      g.lineWidth = LW * 3.2; g.beginPath();
      g.moveTo(R * 0.57, 0);
      g.quadraticCurveTo(R * 0.72, R * 0.1, R * 0.92, R * 0.02);
      g.quadraticCurveTo(R * 0.78, -R * 0.02, R * 0.84, -R * 0.07);
      g.quadraticCurveTo(R * 0.7, -R * 0.08, R * 0.57, 0);
      g.stroke();
      line(R * 0.6, 0, R * 0.86, 0, 1.8);
      for (let j = 0; j < 4; j += 1) { const x = R * (0.64 + j * 0.055); line(x, 0, x + R * 0.03, R * 0.035, 1.4); line(x, 0, x + R * 0.03, -R * 0.03, 1.4); }
      g.restore();
    }
    // sun rays
    for (let k = 0; k < 32; k += 1) { const a = (k / 32) * TAU; line(...polar(0.29, a), ...polar(k % 2 ? 0.42 : 0.5, a), k % 2 ? 2 : 3.5); }
    g.beginPath(); g.arc(0, 0, R * 0.13, 0, TAU); g.fill();
  } else if (kind === 'galaxy') {
    ring(0.985, 5); ring(0.96, 1.2); dots(0.93, 120, 2.6);
    // four spiral arms
    for (let arm = 0; arm < 4; arm += 1) {
      for (let k = 0; k < 140; k += 1) {
        const u = k / 140; const r = 0.06 + u * 0.82; const a = arm * TAU / 4 + Math.log(r / 0.06) * 1.9;
        const [x, y] = polar(r, a); g.globalAlpha = 0.95 - u * 0.5;
        g.beginPath(); g.arc(x, y, 9 * (1 - u) + 2, 0, TAU); g.fill();
      }
    }
    g.globalAlpha = 1;
    // three planet orbits
    [[0.45, 0.3, 0.4], [0.68, 0.42, -0.6], [0.86, 0.55, 1.2]].forEach(([a, b, rot]) => {
      g.save(); g.rotate(rot); g.lineWidth = LW * 2; g.beginPath(); g.ellipse(0, 0, R * a, R * b, 0, 0, TAU); g.stroke();
      g.beginPath(); g.arc(R * a, 0, 16, 0, TAU); g.fill(); g.restore();
    });
    let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let k = 0; k < 220; k += 1) { const [x, y] = polar(Math.sqrt(rnd()) * 0.92, rnd() * TAU); g.beginPath(); g.arc(x, y, 1.5 + rnd() * 3, 0, TAU); g.fill(); }
    g.beginPath(); g.arc(0, 0, 60, 0, TAU); g.fill();
  } else {
    // heart — rose lace
    ring(0.93, 2); ring(0.6, 2.4); ring(0.57, 1.2);
    for (let k = 0; k < 48; k += 1) { const a = (k / 48) * TAU; const a2 = ((k + 1) / 48) * TAU; g.lineWidth = LW * 3; g.beginPath(); g.arc(...polar(0.93, (a + a2) / 2), R * 0.062, (a + a2) / 2 - Math.PI / 2, (a + a2) / 2 + Math.PI / 2); g.stroke(); }
    dots(0.965, 48, 4);
    for (let k = 0; k < 12; k += 1) { const a = (k / 12) * TAU; const [x, y] = polar(0.79, a); g.lineWidth = LW * 3; heart(x, y, 3.6, a + Math.PI / 2, k % 2 === 0); }
    // vine with leaves between the rings
    g.lineWidth = LW * 2.4; g.beginPath();
    for (let k = 0; k <= 360; k += 1) { const a = (k / 360) * TAU; const r = 0.66 + Math.sin(a * 24) * 0.025; const [x, y] = polar(r, a); g[k ? 'lineTo' : 'moveTo'](x, y); }
    g.stroke();
    for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU + 0.07; const [x, y] = polar(0.69, a); g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 18, 7, 0.6, 0, TAU); g.fill(); g.restore(); }
    g.lineWidth = LW * 6; heart(0, 20, 26);
    g.lineWidth = LW * 3; heart(0, 14, 17);
    heart(0, 8, 7, 0, true);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

const PAL = {
  frost: [[0.55, 0.85, 1.0], [0.92, 0.98, 1.0]],
  starfall: [[1.0, 0.78, 0.42], [1.0, 0.95, 0.8]],
  phoenix: [[1.0, 0.42, 0.12], [1.0, 0.86, 0.5]],
  galaxy: [[0.62, 0.45, 1.0], [0.5, 0.9, 1.0]],
  heart: [[1.0, 0.45, 0.66], [1.0, 0.86, 0.92]],
};

function circleMaterial(tex, kind) {
  const [c1, c2] = PAL[kind];
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, side: THREE.DoubleSide,
    uniforms: { map: { value: tex }, uA: { value: 0 }, uReveal: { value: 0 }, uT: { value: 0 }, uC1: { value: new THREE.Vector3(...c1) }, uC2: { value: new THREE.Vector3(...c2) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform float uA, uReveal, uT; uniform vec3 uC1, uC2; varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5; float r = length(p) * 2.0;
        float a01 = fract(atan(p.y, p.x) / 6.28318 + 0.25);
        // inked in: a sweep that spirals out from the centre
        float front = uReveal * 1.5 - r * 0.5;
        float m = smoothstep(a01 - 0.02, a01, front);
        float edge = exp(-pow((a01 - front) * 40.0, 2.0)) * step(r, 1.0) * (1.0 - smoothstep(0.98, 1.0, uReveal));
        float ink = texture2D(map, vUv).a;
        vec3 col = mix(uC1, uC2, smoothstep(0.9, 0.2, r));
        // a soft travelling sheen along the lines
        float sheen = 0.75 + 0.25 * sin(r * 22.0 - uT * 2.2 + a01 * 12.566);
        gl_FragColor = vec4(col * ink * (m * sheen + edge * 1.5) * uA * 1.6, 1.0);
      }`,
  });
}

export function createMagicCircle(kind, { root }) {
  if (!PAL[kind]) return null;
  const tex = sigil(kind);
  const mat = circleMaterial(tex, kind);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = 1.35;   // hovers just above the uneven snow ground.renderOrder = 4; ground.frustumCulled = false; ground.visible = false;
  // the halo crown above the tree shares the sigil, counter-rotating
  const crownMat = circleMaterial(tex, kind);
  const crown = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), crownMat);
  crown.rotation.x = -Math.PI / 2; crown.position.y = 13.6; crown.renderOrder = 9; crown.frustumCulled = false; crown.visible = false;
  root.add(ground, crown);
  const R0 = kind === 'frost' ? 24 : 22;          // stays on the flat plaza round the tree
  let spin = 0; let last = 0;
  return ({ t, ti }) => {
    const on = t > 0.3 && t < 13.2;
    ground.visible = crown.visible = on;
    if (!on) { last = t; spin = 0; return; }
    const dt = Math.min(0.05, Math.max(0, t - last)); last = t;
    spin += dt * (0.05 + (ti > 0 ? 0.08 * Math.exp(-ti * 0.8) : smooth(2, 4.4, t) * 0.08));
    const end = 1 - smooth(11.4, 12.9, t);
    const pulse = ti > 0 ? Math.exp(-ti * 1.6) * 0.8 : 0;
    // frost: the snowflake blooms out across the whole valley on impact — Elsa's floor
    const grow = kind === 'frost' && ti > 0 ? easeOut(ti / 2.4) * 0.9 : 0;
    ground.scale.setScalar(2 * R0 * (1 + grow));
    ground.position.y = 1.1 + grow * 1.6;            // lifts a little as it spreads over the rising snow
    ground.rotation.z = spin;
    mat.uniforms.uReveal.value = smooth(0.4, 3.4, t);
    mat.uniforms.uA.value = (smooth(0.4, 1.2, t) * (0.9 + pulse) * (ti > 2.5 ? 1 - smooth(2.5, 5, ti) * 0.35 : 1)) * end;
    mat.uniforms.uT.value = t;
    crown.scale.setScalar(13 + (ti > 0 ? easeOut(ti / 1.5) * 5 : 0));
    crown.rotation.z = -spin * 1.6;
    crownMat.uniforms.uReveal.value = smooth(1.2, 3.8, t);
    crownMat.uniforms.uA.value = smooth(1.2, 2.0, t) * (0.7 + pulse) * end;
    crownMat.uniforms.uT.value = t;
  };
}
