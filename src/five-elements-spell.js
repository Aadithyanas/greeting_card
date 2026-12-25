import * as THREE from 'three';
import { makeGlowTexture } from './utils.js';
import { getSpellMode, drawEmblem, createSignature } from './spell-modes.js';

/**
 * Five Elements · Five Elements Heaven-Fall — a game-style ultimate-skill easter egg.
 *
 *  0.0s  cast: the world dims, five elemental comets shoot up from the snow around the tree
 *  0.9s  a colossal Five-Elements magic circle (Ø ~64 m) inscribes itself across the sky, layer by layer
 *  3.4s  the circle charges — runes blaze, the core condenses into a star
 *  4.1s  a pillar of light slams down onto the Christmas tree (a visible falling front + shock rings)
 *  4.6s  impact: white flash, dome shockwave, ground ring, five-colour spark explosion, firework crown
 *  5.6s  the sparks fly back together into a giant shimmering "Merry Christmas · Merry Christmas"
 * 12.5s  everything dissolves; the camera glides home
 */
const TAU = Math.PI * 2;
const CIRCLE_Y = 46;
const CIRCLE_R = 32;
const TREE_TOP = 12.2;
export const SPELL_DURATION = 13.2;

// : fire (south/top), earth, metal, water, wood — clockwise = the generating cycle Wood->Fire->Earth->Metal->Water
// the active mode's elements / sigil text (set at the start of createFiveElementsSpell, used by the canvas art)
let CORE_KIND = 'yinyang';
let ELEMENTS = [
  { ch: 'FIRE', color: '#ff5a48', hex: 0xff5a48 },
  { ch: 'EARTH', color: '#ffb64a', hex: 0xffb64a },
  { ch: 'GOLD', color: '#ffe48a', hex: 0xffe48a },
  { ch: 'WATER', color: '#5cc8ff', hex: 0x5cc8ff },
  { ch: 'WOOD', color: '#6dff9e', hex: 0x6dff9e },
];
let RUNE_TEXT = 'FIVE ELEMENTS · WOOD · FIRE · EARTH · GOLD · WATER · ';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

// ------------------------------------------------------------------ canvas art
function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  draw(g, size / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}
function ringText(g, text, r, size, color, flip = false) {
  g.save();
  g.fillStyle = color;
  g.font = `600 ${size}px "Cormorant Garamond","Manrope",Georgia,serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const chars = [...text];
  const step = TAU / chars.length;
  chars.forEach((ch, i) => {
    g.save();
    g.rotate(i * step);
    g.translate(0, -r);
    if (flip) g.rotate(Math.PI);
    g.fillText(ch, 0, 0);
    g.restore();
  });
  g.restore();
}
function trigram(g, lines, w) {
  // lines: array of 3 booleans (true = solid yang, false = broken yin)
  lines.forEach((solid, k) => {
    const y = (k - 1) * w * 0.32;
    if (solid) { g.beginPath(); g.moveTo(-w / 2, y); g.lineTo(w / 2, y); g.stroke(); } else {
      g.beginPath(); g.moveTo(-w / 2, y); g.lineTo(-w * 0.08, y); g.moveTo(w * 0.08, y); g.lineTo(w / 2, y); g.stroke();
    }
  });
}

function drawOuter(g, R) {
  const gold = '#ffe3a0';
  g.strokeStyle = gold;
  g.shadowColor = '#ffd27a';
  g.shadowBlur = R * 0.012;
  const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); };
  ring(R * 0.985, R * 0.012);
  ring(R * 0.955, R * 0.004);
  ring(R * 0.83, R * 0.006);
  ring(R * 0.805, R * 0.003);
  // tick band
  for (let i = 0; i < 180; i += 1) {
    const a = (i / 180) * TAU;
    const long = i % 5 === 0;
    g.lineWidth = long ? R * 0.006 : R * 0.0028;
    g.beginPath();
    g.moveTo(Math.cos(a) * R * 0.955, Math.sin(a) * R * 0.955);
    g.lineTo(Math.cos(a) * R * (long ? 0.915 : 0.935), Math.sin(a) * R * (long ? 0.915 : 0.935));
    g.stroke();
  }
  // rune text band
  ringText(g, RUNE_TEXT + RUNE_TEXT, R * 0.875, R * 0.05, '#fff0c8');
  // eight trigrams on the inner band
  const TRI = [[1, 1, 1], [0, 1, 1], [1, 0, 1], [0, 0, 1], [1, 1, 0], [0, 1, 0], [1, 0, 0], [0, 0, 0]];
  g.lineWidth = R * 0.008;
  TRI.forEach((t, i) => {
    g.save();
    g.rotate((i / 8) * TAU + TAU / 16);
    g.translate(0, -R * 0.75);
    if (CORE_KIND === 'yinyang') trigram(g, t.map(Boolean), R * 0.075);
    else drawEmblem(g, CORE_KIND, R * 0.052, gold);
    g.restore();
  });
  ring(R * 0.69, R * 0.005);
  // little diamonds between trigrams
  g.fillStyle = gold;
  for (let i = 0; i < 8; i += 1) {
    g.save();
    g.rotate((i / 8) * TAU);
    g.translate(0, -R * 0.75);
    g.beginPath();
    g.moveTo(0, -R * 0.018); g.lineTo(R * 0.01, 0); g.lineTo(0, R * 0.018); g.lineTo(-R * 0.01, 0);
    g.closePath();
    g.fill();
    g.restore();
  }
}

function drawPentacle(g, R) {
  const nodeR = R * 0.82;
  const pts = ELEMENTS.map((_, i) => {
    const a = -Math.PI / 2 + (i / 5) * TAU;
    return [Math.cos(a) * nodeR, Math.sin(a) * nodeR];
  });
  g.shadowBlur = R * 0.02;
  g.shadowColor = '#ffffff';
  // Generating generating circle through the nodes
  g.strokeStyle = '#fff3d0';
  g.lineWidth = R * 0.012;
  g.beginPath(); g.arc(0, 0, nodeR, 0, TAU); g.stroke();
  // arrows along the generating cycle
  for (let i = 0; i < 5; i += 1) {
    const a = -Math.PI / 2 + ((i + 0.5) / 5) * TAU;
    g.save();
    g.translate(Math.cos(a) * nodeR, Math.sin(a) * nodeR);
    g.rotate(a + Math.PI / 2);
    g.fillStyle = '#fff3d0';
    g.beginPath(); g.moveTo(R * 0.035, 0); g.lineTo(-R * 0.02, -R * 0.025); g.lineTo(-R * 0.02, R * 0.025); g.closePath(); g.fill();
    g.restore();
  }
  // Overcoming overcoming star (pentagram), each edge coloured by the element it starts from
  for (let i = 0; i < 5; i += 1) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 2) % 5];
    const grad = g.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, ELEMENTS[i].color);
    grad.addColorStop(1, ELEMENTS[(i + 2) % 5].color);
    g.strokeStyle = grad;
    g.lineWidth = R * 0.016;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
  // inner pentagon + inner circle
  g.strokeStyle = '#ffe3a0';
  g.lineWidth = R * 0.006;
  const inner = R * 0.82 * Math.cos(TAU / 5) / Math.cos(TAU / 10);
  g.beginPath();
  for (let i = 0; i <= 5; i += 1) {
    const a = Math.PI / 2 + (i / 5) * TAU;
    const x = Math.cos(a) * inner * 0.98;
    const y = Math.sin(a) * inner * 0.98;
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.stroke();
  g.beginPath(); g.arc(0, 0, inner * 0.78, 0, TAU); g.stroke();
  // element medallions
  pts.forEach(([x, y], i) => {
    const e = ELEMENTS[i];
    g.save();
    g.translate(x, y);
    g.shadowColor = e.color;
    g.shadowBlur = R * 0.05;
    g.fillStyle = 'rgba(0,0,0,0.0)';
    g.strokeStyle = e.color;
    g.lineWidth = R * 0.014;
    g.beginPath(); g.arc(0, 0, R * 0.12, 0, TAU); g.stroke();
    g.lineWidth = R * 0.005;
    g.beginPath(); g.arc(0, 0, R * 0.098, 0, TAU); g.stroke();
    for (let k = 0; k < 12; k += 1) {
      const a = (k / 12) * TAU;
      g.beginPath();
      g.moveTo(Math.cos(a) * R * 0.12, Math.sin(a) * R * 0.12);
      g.lineTo(Math.cos(a) * R * 0.145, Math.sin(a) * R * 0.145);
      g.stroke();
    }
    g.fillStyle = e.color;
    const labelFs = R * (e.ch.length > 3 ? 0.052 : e.ch.length > 1 ? 0.078 : 0.13);
    g.font = `700 ${labelFs}px "Manrope","Cormorant Garamond",sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(e.ch, 0, R * 0.004);
    g.restore();
  });
}

function drawCore(g, R) {
  g.strokeStyle = '#fff6dc';
  g.shadowColor = '#fff2c0';
  g.shadowBlur = R * 0.03;
  const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); };
  ring(R * 0.96, R * 0.02);
  ring(R * 0.88, R * 0.008);
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * TAU;
    g.lineWidth = R * (i % 3 === 0 ? 0.014 : 0.006);
    g.beginPath();
    g.moveTo(Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62);
    g.lineTo(Math.cos(a) * R * 0.88, Math.sin(a) * R * 0.88);
    g.stroke();
  }
  ring(R * 0.6, R * 0.012);
  if (CORE_KIND !== 'yinyang') { g.shadowBlur = R * 0.02; drawEmblem(g, CORE_KIND, R * 0.46); return; }
  // Taiji yin-yang at the heart of the five elements
  const r = R * 0.46;
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(255,246,220,0.95)';
  g.beginPath();
  g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
  g.arc(0, r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true);
  g.arc(0, -r / 2, r / 2, Math.PI / 2, -Math.PI / 2, false);
  g.fill();
  g.lineWidth = R * 0.016;
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
  g.fillStyle = 'rgba(255,246,220,0.95)';
  g.beginPath(); g.arc(0, r / 2, r * 0.13, 0, TAU); g.fill();
  g.strokeStyle = '#fff6dc';
  g.beginPath(); g.arc(0, -r / 2, r * 0.13, 0, TAU); g.stroke();
}

function circleMaterial(map, tint, layer) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    fog: false,
    uniforms: {
      uMap: { value: map },
      uReveal: { value: 0 },
      uIntensity: { value: 0 },
      uTime: { value: 0 },
      uTint: { value: new THREE.Color(tint) },
      uLayer: { value: layer },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uMap;
      uniform float uReveal, uIntensity, uTime, uLayer;
      uniform vec3 uTint;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5;
        float r = length(p) * 2.0;
        float ang = fract(atan(p.x, -p.y) / 6.28318 + 0.5 + uLayer * 0.13);
        // the circle inscribes itself: an angular sweep with a hot "pen" at its leading edge
        float shown = step(ang, uReveal * 1.02) ;
        float pen = exp(-pow((ang - uReveal) * 60.0, 2.0)) * step(uReveal, 0.999);
        vec4 tex = texture2D(uMap, vUv);
        float a = tex.a * max(shown, pen * 1.0);
        // energy ripples running outward through the lines
        float wave = 0.75 + 0.25 * sin(r * 26.0 - uTime * 5.0);
        vec3 col = tex.rgb * uTint * wave + pen * tex.a * vec3(1.0, 0.95, 0.8) * 2.0;
        float edgeFade = smoothstep(1.0, 0.96, r);
        gl_FragColor = vec4(col * a * uIntensity * edgeFade, a * edgeFade);
      }
    `,
  });
}

// ------------------------------------------------------------------ text targets
function textTargets(lines = ['Merry Christmas', 'WINTER WONDERLAND']) {
  const cw = 1600;
  const ch = 560;
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // auto-fit each line to the canvas width
  const fit = (font, px, text) => { let size = px; do { g.font = font.replace('{px}', size); size -= 6; } while (g.measureText(text).width > cw * 0.94 && size > 60); };
  fit('italic 700 {px}px "Cormorant Garamond","Playfair Display","Times New Roman",Georgia,serif', 210, lines[0]);
  g.fillText(lines[0], cw / 2, 190);
  fit('700 {px}px "Manrope","Cormorant Garamond",sans-serif', 112, lines[1]);
  g.fillText(lines[1], cw / 2, 430);
  const data = g.getImageData(0, 0, cw, ch).data;
  const pts = [];
  const step = 6;
  for (let y = 0; y < ch; y += step) {
    for (let x = 0; x < cw; x += step) {
      if (data[(y * cw + x) * 4 + 3] > 150) pts.push([(x / cw - 0.5), (0.5 - y / ch) * (ch / cw), y < 300 ? 0 : 1]);
    }
  }
  return pts;
}

// ------------------------------------------------------------------ main
// photo textures survive mode switches (each mode is its own spell instance)
const PHOTO_TEX = new Map();

export function createFiveElementsSpell(scene, { fireworks, audio, mode } = {}) {
  const M = mode && typeof mode === 'object' ? mode : getSpellMode(mode);
  ELEMENTS = M.elements;
  RUNE_TEXT = M.runeText;
  CORE_KIND = M.core;
  const EL = M.elements;
  const root = new THREE.Group();
  root.visible = false;
  root.userData.noBatch = true;
  root.userData.noCull = true;
  scene.add(root);
  const glowTex = makeGlowTexture();
  const noCull = (o) => { o.frustumCulled = false; o.userData.noCull = true; return o; };

  // ---------- magic circle (3 counter-rotating layers + halo) ----------
  const circle = new THREE.Group();
  circle.position.set(0, CIRCLE_Y, 0);
  circle.rotation.x = Math.PI / 2; // face down at the tree
  root.add(circle);
  const texOuter = canvasTex(2048, drawOuter);
  const texPent = canvasTex(2048, drawPentacle);
  const texCore = canvasTex(1024, drawCore);
  const layers = [
    { tex: texOuter, size: CIRCLE_R * 2, tint: M.tints.outer, spin: 0.05, delay: 0.0, dur: 1.5, z: 0 },
    { tex: texPent, size: CIRCLE_R * 1.42, tint: M.tints.pent, spin: -0.09, delay: 0.35, dur: 1.4, z: -0.4 },
    { tex: texCore, size: CIRCLE_R * 0.56, tint: M.tints.core, spin: 0.22, delay: 0.85, dur: 1.0, z: -0.8 },
  ].map((L, i) => {
    const mat = circleMaterial(L.tex, L.tint, i);
    const mesh = noCull(new THREE.Mesh(new THREE.PlaneGeometry(L.size, L.size), mat));
    mesh.position.z = L.z;
    mesh.renderOrder = 9;
    circle.add(mesh);
    return { ...L, mesh, mat };
  });
  // soft sky halo behind the circle
  const haloMat = new THREE.SpriteMaterial({ map: glowTex, color: M.tints.halo, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const halo = noCull(new THREE.Sprite(haloMat));
  halo.position.set(0, CIRCLE_Y + 2, 0);
  halo.scale.set(110, 110, 1);
  halo.renderOrder = 8;
  root.add(halo);
  // five element orbs + short pillars hanging under the circle nodes
  const nodeR = CIRCLE_R * 0.71 * 0.82 * 1.0;
  const orbs = ELEMENTS.map((e, i) => {
    const a = -Math.PI / 2 + (i / 5) * TAU;
    const mat = new THREE.SpriteMaterial({ map: glowTex, color: e.hex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    const s = noCull(new THREE.Sprite(mat));
    // circle local (x, y) → world (x, -?, z): rotation.x = +90° maps local y → world z
    s.position.set(Math.cos(-a) * nodeR, CIRCLE_Y - 0.6, Math.sin(-a) * nodeR);
    s.renderOrder = 10;
    root.add(s);
    const pmat = new THREE.MeshBasicMaterial({ color: e.hex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    const pillar = noCull(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.9, 14, 12, 1, true), pmat));
    pillar.position.set(s.position.x, CIRCLE_Y - 7, s.position.z);
    pillar.renderOrder = 9;
    root.add(pillar);
    return { s, mat, pillar, pmat, a };
  });

  // ---------- rising elemental comets (cast) ----------
  const COMET_PTS = 36;
  const cometPos = new Float32Array(5 * COMET_PTS * 3);
  const cometCol = new Float32Array(5 * COMET_PTS * 3);
  const cometA = new Float32Array(5 * COMET_PTS);
  const cometGeo = new THREE.BufferGeometry();
  cometGeo.setAttribute('position', new THREE.BufferAttribute(cometPos, 3).setUsage(THREE.DynamicDrawUsage));
  cometGeo.setAttribute('aColor', new THREE.BufferAttribute(cometCol, 3));
  cometGeo.setAttribute('aAlpha', new THREE.BufferAttribute(cometA, 1).setUsage(THREE.DynamicDrawUsage));
  ELEMENTS.forEach((e, i) => {
    const c = new THREE.Color(e.hex);
    for (let k = 0; k < COMET_PTS; k += 1) { const j = (i * COMET_PTS + k) * 3; cometCol[j] = c.r; cometCol[j + 1] = c.g; cometCol[j + 2] = c.b; }
  });
  const pointMat = (extraUniforms = {}) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    uniforms: { uPixelRatio: { value: 1 }, uSize: { value: 1 }, ...extraUniforms },
    vertexShader: /* glsl */`
      attribute vec3 aColor; attribute float aAlpha;
      uniform float uPixelRatio, uSize;
      varying vec3 vCol; varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uSize * uPixelRatio * 300.0 / max(1.0, -mv.z) * (0.35 + aAlpha * 0.65), 0.0, 48.0);
        vCol = aColor; vA = aAlpha;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vCol; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float core = smoothstep(0.5, 0.0, d);
        float hot = exp(-d * 14.0);
        if (vA < 0.004) discard;
        gl_FragColor = vec4((vCol * core + vec3(hot)) * vA * 1.6, core * vA);
      }`,
  });
  const cometMat = pointMat();
  cometMat.uniforms.uSize.value = 1.6;
  const comets = noCull(new THREE.Points(cometGeo, cometMat));
  comets.renderOrder = 10;
  root.add(comets);

  // ---------- beam ----------
  const beam = new THREE.Group();
  root.add(beam);
  const beamMat = (radiusK, color, strength) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uLen: { value: 1 } },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uAlpha, uStrength, uLen;
      uniform vec3 uColor;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main() {
        float facing = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
        float core = pow(facing, ${radiusK.toFixed(2)});
        // downward-rushing energy streaks
        float y = vUv.y * uLen * 0.25;
        float streak = 0.55 + 0.45 * sin(vUv.x * 6.28318 * 7.0 + y * 2.0 + uTime * 30.0);
        streak *= 0.7 + 0.3 * sin(y * 9.0 + uTime * 46.0);
        float n = h(floor(vec2(vUv.x * 40.0, y * 6.0 + uTime * 40.0)));
        float sparks = step(0.94, n);
        float a = (core * (0.65 + 0.35 * streak) + sparks * 0.5 * core) * uAlpha;
        // soften the very top and the impact end
        a *= smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.985, vUv.y);
        gl_FragColor = vec4(uColor * a * uStrength + vec3(1.0) * pow(core, 4.0) * a * 0.35 * uStrength, a);
      }`,
  });
  // cylinders are built with their top at y = 0, so scale.y sets the length downward
  const cyl = (r) => { const geo = new THREE.CylinderGeometry(r, r, 1, 48, 1, true); geo.translate(0, -0.5, 0); return geo; };
  const beamCore = noCull(new THREE.Mesh(cyl(1.5), beamMat(2.4, M.tints.beam[0], 0.6)));
  const beamGlow = noCull(new THREE.Mesh(cyl(3.2), beamMat(3.4, M.tints.beam[1], 0.32)));
  const beamOuter = noCull(new THREE.Mesh(cyl(6.0), beamMat(4.5, M.tints.beam[2], 0.14)));
  [beamOuter, beamGlow, beamCore].forEach((m, i) => { m.renderOrder = 11 + i; beam.add(m); });
  beam.position.set(0, CIRCLE_Y - 0.5, 0);
  // five-colour helix strands winding down the beam
  const HELIX = 5 * 140;
  const hPos = new Float32Array(HELIX * 3);
  const hCol = new Float32Array(HELIX * 3);
  const hA = new Float32Array(HELIX);
  const hGeo = new THREE.BufferGeometry();
  hGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3).setUsage(THREE.DynamicDrawUsage));
  hGeo.setAttribute('aColor', new THREE.BufferAttribute(hCol, 3));
  hGeo.setAttribute('aAlpha', new THREE.BufferAttribute(hA, 1).setUsage(THREE.DynamicDrawUsage));
  ELEMENTS.forEach((e, i) => {
    const c = new THREE.Color(e.hex);
    for (let k = 0; k < 140; k += 1) { const j = (i * 140 + k) * 3; hCol[j] = c.r; hCol[j + 1] = c.g; hCol[j + 2] = c.b; }
  });
  const helixMat = pointMat();
  helixMat.uniforms.uSize.value = 1.25;
  const helix = noCull(new THREE.Points(hGeo, helixMat));
  helix.renderOrder = 14;
  root.add(helix);
  // shock rings sliding down the beam
  const ringMat = () => new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
  const slideRings = [0, 1, 2, 3].map(() => {
    const m = noCull(new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 96), ringMat()));
    m.rotation.x = Math.PI / 2;
    m.renderOrder = 12;
    root.add(m);
    return m;
  });

  // ---------- impact ----------
  const flashMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xfff4dc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const flash = noCull(new THREE.Sprite(flashMat));
  flash.position.set(0, TREE_TOP, 0);
  flash.renderOrder = 15;
  root.add(flash);
  const domeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    uniforms: { uAlpha: { value: 0 }, uColor: { value: new THREE.Color(0xffd9a0) } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: 'uniform float uAlpha; uniform vec3 uColor; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.4); gl_FragColor = vec4(uColor * f * uAlpha * 1.8, f * uAlpha); }',
  });
  const dome = noCull(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), domeMat));
  dome.position.set(0, TREE_TOP * 0.5, 0);
  dome.renderOrder = 13;
  root.add(dome);
  const groundRingMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, side: THREE.DoubleSide,
    uniforms: { uR: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      uniform float uR, uAlpha; varying vec2 vP;
      void main() {
        float d = length(vP);
        float ring = exp(-pow((d - uR) * 0.55, 2.0)) + exp(-pow((d - uR * 0.72) * 1.2, 2.0)) * 0.5;
        float inner = smoothstep(uR, 0.0, d) * 0.12;
        vec3 col = mix(vec3(1.0, 0.85, 0.55), vec3(0.6, 0.9, 1.0), smoothstep(0.0, 70.0, d));
        float a = (ring + inner) * uAlpha;
        gl_FragColor = vec4(col * a * 1.6, a);
      }`,
  });
  const groundRing = noCull(new THREE.Mesh(new THREE.PlaneGeometry(160, 160), groundRingMat));
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.2;
  groundRing.renderOrder = 12;
  root.add(groundRing);

  // ---------- explosion sparks that become "Merry Christmas" ----------
  const targets = textTargets(M.text);
  const N = targets.length;
  const TEXT_W = 36;
  const textGroup = new THREE.Group();
  textGroup.position.set(0, 22.5, 6);
  root.add(textGroup);
  const sTarget = new Float32Array(N * 3);
  const sVel = new Float32Array(N * 3);
  const sSeed = new Float32Array(N * 2);
  const sColor = new Float32Array(N * 3);
  const palette = [...ELEMENTS.map((e) => new THREE.Color(e.hex)), new THREE.Color(0xfff2d0), new THREE.Color(0xfff2d0)];
  for (let i = 0; i < N; i += 1) {
    const [x, y, line] = targets[i];
    sTarget[i * 3] = x * TEXT_W;
    sTarget[i * 3 + 1] = y * TEXT_W + (line ? -0.6 : 0.4);
    sTarget[i * 3 + 2] = (Math.random() - 0.5) * 0.35;
    // explosion: a fat sphere with a ring-shaped equatorial burst
    const th = Math.random() * TAU;
    const cp = Math.random() * 2 - 1;
    const sp = Math.sqrt(1 - cp * cp);
    const ringy = Math.random() < 0.35;
    const speed = ringy ? 22 + Math.random() * 10 : 8 + Math.random() * 20;
    sVel[i * 3] = Math.cos(th) * (ringy ? 1 : sp) * speed;
    sVel[i * 3 + 1] = (ringy ? (Math.random() - 0.5) * 0.15 : cp) * speed * 0.8 + 4;
    sVel[i * 3 + 2] = Math.sin(th) * (ringy ? 1 : sp) * speed;
    sSeed[i * 2] = Math.random();
    sSeed[i * 2 + 1] = line;
    const c = palette[(Math.random() * palette.length) | 0];
    sColor[i * 3] = c.r; sColor[i * 3 + 1] = c.g; sColor[i * 3 + 2] = c.b;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sTarget, 3));
  sparkGeo.setAttribute('aVel', new THREE.BufferAttribute(sVel, 3));
  sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 2));
  sparkGeo.setAttribute('aColor', new THREE.BufferAttribute(sColor, 3));
  const sparkUniforms = {
    uT: { value: -1 }, uPixelRatio: { value: 1 }, uAlpha: { value: 0 },
    uOrigin: { value: new THREE.Vector3(0, TREE_TOP, 0) },
    uGold: { value: new THREE.Color(0xffd98a) }, uIce: { value: new THREE.Color(0xa8eeff) },
    uStyle: { value: ({ frost: 1, starfall: 2, phoenix: 3, galaxy: 4, heart: 5 })[M.signature] || 0 },
    uTxA: { value: new THREE.Vector3(...M.textCols[0]) }, uTxB: { value: new THREE.Vector3(...M.textCols[1]) }, uTxC: { value: new THREE.Vector3(...M.textCols[2]) },
  };
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    uniforms: sparkUniforms,
    vertexShader: /* glsl */`
      attribute vec3 aVel; attribute vec2 aSeed; attribute vec3 aColor;
      uniform float uT, uPixelRatio, uStyle;
      uniform vec3 uOrigin, uTxA, uTxB, uTxC;
      varying vec3 vCol; varying float vA; varying float vShine; varying float vRot;
      void main() {
        int st = int(uStyle + 0.5);
        vRot = aSeed.x * 6.28 + uT * (st == 1 ? 0.6 : 1.5);
        // world-space explosion (origin at the tree top), brought into the text group's local frame
        float te = max(0.0, uT);
        float drag = (1.0 - exp(-te * 1.6)) / 1.6;
        vec3 boom = uOrigin + aVel * drag - vec3(0.0, 2.2 * te * te, 0.0);
        vec3 boomLocal = (inverse(modelMatrix) * vec4(boom, 1.0)).xyz;
        // after ~1s the sparks are called back into the letters, staggered for a sweeping assembly
        float k = smoothstep(0.0, 1.0, clamp((uT - 1.0 - aSeed.x * 0.9 - aSeed.y * 0.35) / 1.25, 0.0, 1.0));
        // a little magnetic swirl on the way in
        vec3 swirl = vec3(sin(aSeed.x * 40.0 + uT * 3.0), cos(aSeed.x * 31.0 + uT * 2.6), 0.0) * (1.0 - k) * k * 6.0;
        vec3 p = mix(boomLocal, position, k) + swirl;
        // ---- per-mode ways for the words to form ----
        if (st == 1) {
          // frost: snow drifts down from above and freezes into the letters, left to right
          float kk = smoothstep(0.0, 1.0, clamp((uT - 0.9 - (position.x + 35.0) / 70.0 * 1.4 - aSeed.x * 0.3) / 0.8, 0.0, 1.0));
          vec3 src = position + vec3(sin(aSeed.x * 50.0 + uT) * 6.0, 22.0 + aSeed.x * 14.0 - uT * 6.0, sin(aSeed.x * 23.0) * 4.0);
          p = mix(src, position, kk); k = kk; swirl = vec3(0.0);
        } else if (st == 2) {
          // starfall: a shooting star writes the words; each spark drops in just behind the pen
          float pen = (uT - 1.0) * 26.0 - 35.0;
          float kk = smoothstep(0.0, 1.0, clamp((pen - position.x - aSeed.y * 6.0) / 7.0, 0.0, 1.0));
          vec3 src = position + vec3(9.0, 7.0, 0.0) * (1.0 + aSeed.x);
          p = mix(src, position, kk); k = kk;
        } else if (st == 3) {
          // phoenix: embers rise from below and catch into burning letters that keep flickering
          float kk = smoothstep(0.0, 1.0, clamp((uT - 0.8 - aSeed.x * 1.2) / 1.1, 0.0, 1.0));
          vec3 src = position + vec3(sin(aSeed.x * 40.0) * 10.0, -28.0 - aSeed.x * 10.0 + uT * 8.0, cos(aSeed.x * 33.0) * 4.0);
          p = mix(src, position, kk); k = kk;
          p.y += max(0.0, sin(uT * 9.0 + position.x * 1.7 + aSeed.x * 20.0)) * 0.25 * kk * aSeed.x;
        } else if (st == 4) {
          // galaxy: the sparks orbit in an accretion disk and spiral into the words
          float kk = smoothstep(0.0, 1.0, clamp((uT - 0.8 - aSeed.x * 1.1) / 1.6, 0.0, 1.0));
          float r = (12.0 + aSeed.x * 26.0) * (1.0 - kk);
          float a = aSeed.x * 80.0 + uT * (1.0 + 6.0 / (r + 2.0)) + kk * 6.0;
          vec3 src = vec3(cos(a) * r, sin(a) * r * 0.35, sin(a) * r * 0.6);
          p = mix(src, position, kk * kk); k = kk;
        } else if (st == 5) {
          // heart: the sparks gather on a big heart outline, then flow into the words; the words beat
          float kk = smoothstep(0.0, 1.0, clamp((uT - 1.4 - aSeed.x * 0.9) / 1.2, 0.0, 1.0));
          float tt = aSeed.x * 6.28318;
          vec3 hp = vec3(16.0 * pow(sin(tt), 3.0), 13.0 * cos(tt) - 5.0 * cos(2.0 * tt) - 2.0 * cos(3.0 * tt) - cos(4.0 * tt), 0.0) * 1.15;
          vec3 src = mix(boomLocal, hp, smoothstep(0.2, 1.2, uT));
          p = mix(src, position, kk); k = kk;
          float beat = exp(-pow((mod(uT * 1.15, 1.0) - 0.1) * 14.0, 2.0)) + 0.6 * exp(-pow((mod(uT * 1.15, 1.0) - 0.3) * 14.0, 2.0));
          p.xy *= 1.0 + beat * 0.035 * kk;
        }
        p.y += sin(uT * 1.4 + position.x * 0.3) * 0.12 * k;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vShine = exp(-pow((position.x - (mod(uT * 14.0, 70.0) - 35.0)) * 0.3, 2.0)) * k;
        float tw = 0.7 + 0.3 * sin(uT * 7.0 + aSeed.x * 80.0);
        float size = mix(2.2, 0.95 + vShine * 0.8, k) * tw;
        gl_PointSize = clamp(size * uPixelRatio * 300.0 / max(1.0, -mv.z), 0.0, 40.0);
        vec3 textCol = mix(uTxA, uTxB, smoothstep(-16.0, 16.0, position.x + sin(aSeed.x * 12.0) * 3.0));
        textCol = mix(textCol, uTxC, aSeed.y * 0.55);
        vCol = mix(aColor, textCol, k) + vShine * 0.9;
        vA = uT < 0.0 ? 0.0 : mix(1.0 - smoothstep(0.6, 1.4, uT) * 0.4, 1.0, k);
        // all sparks start on one pixel: fade them in as they spread so the additive pile-up can't blow out the bloom
        vA *= mix(smoothstep(0.03, 0.45, uT) * 0.6, 1.0, k);
        if (st == 2) vA *= smoothstep(-0.5, 0.2, k - 0.0) * (k > 0.001 ? 1.0 : 0.0) + exp(-pow((position.x - ((uT - 1.0) * 26.0 - 35.0)) * 0.25, 2.0)) * 2.0 * step(k, 0.99);
        if (st == 3) vCol = mix(vCol, vec3(1.0, 0.35, 0.08), (1.0 - k) * 0.8);
        if (st == 1) vCol = mix(vCol, vec3(0.85, 0.95, 1.0), (1.0 - k) * 0.7);
      }`,
    fragmentShader: /* glsl */`
      uniform float uAlpha, uStyle;
      varying vec3 vCol; varying float vA; varying float vShine; varying float vRot;
      float heartSdf(vec2 p) { p.x = abs(p.x); p.y += 0.62;
        if (p.y + p.x > 1.0) return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
        return sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y); }
      void main() {
        int st = int(uStyle + 0.5);
        vec2 c = gl_PointCoord - 0.5;
        float cs = cos(vRot), sn = sin(vRot);
        vec2 r = mat2(cs, -sn, sn, cs) * c;
        float d = length(c);
        float core = smoothstep(0.5, 0.0, d);
        // per-mode spark shapes: ice crystal, 4-point twinkle, flame, round star, little heart
        if (st == 1) { float ang = atan(r.y, r.x); float arm = pow(abs(cos(ang * 3.0)), 18.0); core = max(smoothstep(0.5, 0.0, d) * 0.35, arm * smoothstep(0.5, 0.05, d)) + exp(-d * 16.0); }
        else if (st == 2) { core = max(exp(-abs(c.x) * 30.0) * exp(-abs(c.y) * 4.0), exp(-abs(c.y) * 30.0) * exp(-abs(c.x) * 4.0)) + exp(-d * 14.0); }
        else if (st == 3) { vec2 f = c; f.y += 0.1; core = smoothstep(0.5, 0.0, length(f * vec2(1.6, 0.9 + f.y))) ; }
        else if (st == 5) { float hs = heartSdf(vec2(c.x, -c.y) * 2.6); core = smoothstep(0.08, -0.12, hs); }
        float hot = exp(-d * 12.0);
        float a = core * vA * uAlpha;
        if (a < 0.004) discard;
        gl_FragColor = vec4((vCol * core * 1.5 + vec3(hot) * (0.6 + vShine)) * vA * uAlpha, a);
      }`,
  });
  const sparks = noCull(new THREE.Points(sparkGeo, sparkMat));
  sparks.renderOrder = 16;
  // signature ultimates: the blessing is the hero of the frame — it draws over the orbiting photos, never behind them
  if (M.signature) { sparkMat.depthTest = false; sparks.renderOrder = 30; }
  textGroup.add(sparks);
  // a soft golden glow card behind the words
  const textGlowMat = new THREE.SpriteMaterial({ map: glowTex, color: M.tints.text, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const textGlow = noCull(new THREE.Sprite(textGlowMat));
  textGlow.scale.set(58, 26, 1);
  textGlow.position.z = -1.5;
  textGlow.renderOrder = 15;
  textGroup.add(textGlow);
  // signature modes: a soft shadow plate behind the words — additive letters need a darker stage to read
  // crisply against a bright sky, like a title over a graded band
  const textShadeMat = new THREE.SpriteMaterial({ map: glowTex, color: 0x05030c, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, toneMapped: false, fog: false });
  const textShade = noCull(new THREE.Sprite(textShadeMat));
  textShade.scale.set(64, 24, 1);
  textShade.position.set(0, -0.6, -2.0);
  textShade.renderOrder = 14;
  textShade.visible = false;
  textGroup.add(textShade);


  // ---------- sky storm vortex: the heavens tear open around the circle ----------
  const stormMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uAlpha: { value: 0 }, uCharge: { value: 0 }, uBolt: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      uniform float uT, uAlpha, uCharge, uBolt;
      varying vec2 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main() {
        float r = length(vP) / 150.0;
        float a = atan(vP.y, vP.x);
        // log-spiral swirl that tightens while charging
        float sw = a + log(max(r, 0.02)) * (2.2 + uCharge * 1.6) - uT * (0.35 + uCharge * 1.3);
        vec2 q = vec2(cos(sw), sin(sw)) * r * 6.0;
        float c = n(q * 1.3 + uT * 0.1) * 0.55 + n(q * 3.1 - uT * 0.2) * 0.3 + n(q * 7.0) * 0.15;
        float arms = 0.5 + 0.5 * sin(sw * 3.0 + c * 3.0);
        float cloud = smoothstep(0.3, 0.85, c * 0.75 + arms * 0.35);
        float eye = smoothstep(0.16, 0.34, r);          // the clear eye where the circle burns
        float edge = 1.0 - smoothstep(0.42, 0.8, r);
        vec3 dark = vec3(0.0);
        vec3 lit = mix(vec3(0.95, 0.55, 0.25), vec3(0.45, 0.6, 1.0), smoothstep(0.2, 0.8, r));
        float rim = exp(-pow((r - 0.27) * 9.0, 2.0)) * (0.3 + uCharge * 0.2);
        vec3 col = mix(dark, lit, clamp(cloud * (0.22 + uCharge * 0.3 + uBolt * 0.45), 0.0, 0.85)) + lit * rim * 0.6;
        col = min(col, vec3(0.7)); // stay below the bloom threshold: the sky must not flood the frame
        // additive glowing nebula (never darkens the frame, so no black patches in the sky)
        vec3 neb = mix(vec3(0.55, 0.25, 0.95), vec3(1.0, 0.6, 0.25), arms) * cloud;
        vec3 outc = (col * 0.55 + neb * 0.35) * eye * edge * uAlpha;
        gl_FragColor = vec4(min(outc, vec3(0.6)), 1.0);
      }`,
  });
  const storm = noCull(new THREE.Mesh(new THREE.RingGeometry(22, 150, 96, 1), stormMat));
  storm.rotation.x = Math.PI / 2;
  storm.position.y = CIRCLE_Y + 7;
  storm.renderOrder = 7;
  root.add(storm);

  // ---------- ground circle: the snow answers the sky ----------
  const groundCircleMat = circleMaterial(texOuter, M.tints.ground, 0);
  const groundCircle = noCull(new THREE.Mesh(new THREE.PlaneGeometry(76, 76), groundCircleMat));
  groundCircle.rotation.x = -Math.PI / 2;
  groundCircle.position.y = 0.3;
  groundCircle.renderOrder = 8;
  root.add(groundCircle);
  const groundPentMat = circleMaterial(texPent, 0xffd9a0, 1);
  const groundPent = noCull(new THREE.Mesh(new THREE.PlaneGeometry(52, 52), groundPentMat));
  groundPent.rotation.x = -Math.PI / 2;
  groundPent.position.y = 0.35;
  groundPent.renderOrder = 8;
  root.add(groundPent);

  // ---------- lightning ----------
  const BOLTS = 7;
  const BP = 90;
  const lPos = new Float32Array(BOLTS * BP * 3);
  const lCol = new Float32Array(BOLTS * BP * 3);
  const lA = new Float32Array(BOLTS * BP);
  const lGeo = new THREE.BufferGeometry();
  lGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3).setUsage(THREE.DynamicDrawUsage));
  lGeo.setAttribute('aColor', new THREE.BufferAttribute(lCol, 3).setUsage(THREE.DynamicDrawUsage));
  lGeo.setAttribute('aAlpha', new THREE.BufferAttribute(lA, 1).setUsage(THREE.DynamicDrawUsage));
  const lightningMat = pointMat();
  lightningMat.uniforms.uSize.value = 1.15;
  const lightning = noCull(new THREE.Points(lGeo, lightningMat));
  lightning.renderOrder = 14;
  root.add(lightning);
  const boltLife = new Float32Array(BOLTS);
  const jag = new Float32Array(BP * 3);
  let boltFlicker = 0;
  let nextBolt = 0;
  const boltCol = new THREE.Color();
  function spawnBolt(b, ax, ay, az, bx, by, bz, hex) {
    // midpoint-displaced polyline, sampled densely so the points read as one hot filament
    jag.fill(0);
    const segs = [[0, BP - 1]];
    const span = Math.hypot(bx - ax, by - ay, bz - az);
    while (segs.length) {
      const [i0, i1] = segs.pop();
      if (i1 - i0 < 2) continue;
      const m = (i0 + i1) >> 1;
      const amp = ((i1 - i0) / BP) * span * 0.16;
      for (let c = 0; c < 3; c += 1) jag[m * 3 + c] = (jag[i0 * 3 + c] + jag[i1 * 3 + c]) * 0.5 + (Math.random() - 0.5) * amp;
      segs.push([i0, m], [m, i1]);
    }
    boltCol.set(hex);
    for (let k = 0; k < BP; k += 1) {
      const u = k / (BP - 1);
      const j = (b * BP + k) * 3;
      lPos[j] = ax + (bx - ax) * u + jag[k * 3];
      lPos[j + 1] = ay + (by - ay) * u + jag[k * 3 + 1] * 0.4;
      lPos[j + 2] = az + (bz - az) * u + jag[k * 3 + 2];
      lCol[j] = 0.55 + boltCol.r * 0.45; lCol[j + 1] = 0.55 + boltCol.g * 0.45; lCol[j + 2] = 0.6 + boltCol.b * 0.4;
    }
    boltLife[b] = 0.16 + Math.random() * 0.12;
    boltFlicker = 1;
  }

  // ---------- elemental eruption pillars around the tree ----------
  const eruptions = ELEMENTS.map((e, i) => {
    // an arc behind the tree (the cinematic camera sits at +z), so no pillar ever erupts in the lens
    const a = Math.PI + 0.35 + (i / 4) * (Math.PI - 0.7);
    const m = noCull(new THREE.Mesh(cyl(2.4), beamMat(2.2, e.hex, 0.6)));
    m.rotation.x = Math.PI; // grow upward from the ground
    m.position.set(Math.cos(a) * 30, 0, Math.sin(a) * 30);
    m.renderOrder = 11;
    m.visible = false;
    root.add(m);
    return m;
  });

  // ---------- debris: snow and starlight sucked into the sky, then blasted out ----------
  const DEB = 900;
  const dPos = new Float32Array(DEB * 3);
  const dCol = new Float32Array(DEB * 3);
  const dA = new Float32Array(DEB);
  const dSeed = new Float32Array(DEB * 3);
  for (let i = 0; i < DEB; i += 1) {
    dSeed[i * 3] = Math.random() * TAU;
    dSeed[i * 3 + 1] = 6 + Math.pow(Math.random(), 0.7) * 44;
    dSeed[i * 3 + 2] = Math.random();
    const c = Math.random() < 0.55 ? new THREE.Color(0xdff2ff) : new THREE.Color(ELEMENTS[i % 5].hex);
    dCol[i * 3] = c.r; dCol[i * 3 + 1] = c.g; dCol[i * 3 + 2] = c.b;
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3).setUsage(THREE.DynamicDrawUsage));
  dGeo.setAttribute('aColor', new THREE.BufferAttribute(dCol, 3));
  dGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dA, 1).setUsage(THREE.DynamicDrawUsage));
  const debrisMat = pointMat();
  debrisMat.uniforms.uSize.value = 0.55;
  const debris = noCull(new THREE.Points(dGeo, debrisMat));
  debris.renderOrder = 10;
  root.add(debris);


  // ---------- giant elemental runes: hover over the medallions, then slam into the core ----------
  const RUNE_CH = M.runeChars || EL.map((e) => e.ch);
  const runes = ELEMENTS.map((e, i) => {
    const tex = canvasTex(256, (g, R) => {
      const c = new THREE.Color(e.hex);
      const css = `rgb(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0})`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const runeText = String(RUNE_CH[i]);
      const runeFs = R * (runeText.length > 3 ? 0.36 : runeText.length > 1 ? 0.56 : 1.15);
      g.font = `700 ${runeFs}px "Manrope","Cormorant Garamond",serif`;
      g.shadowColor = css; g.shadowBlur = 26;
      g.fillStyle = css; g.fillText(runeText, 0, R * 0.04);
      g.shadowBlur = 8; g.fillStyle = '#fffaf0'; g.fillText(runeText, 0, R * 0.04);
      g.lineWidth = 3; g.strokeStyle = css; g.beginPath(); g.arc(0, 0, R * 0.9, 0, TAU); g.stroke();
    });
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    const sp = noCull(new THREE.Sprite(mat));
    sp.renderOrder = 12;
    root.add(sp);
    return { sp, mat };
  });

  // ---------- five elemental dragons spiral up round the tree after the impact ----------
  const DRAG = 5;
  const DP = 110;
  const dgPos = new Float32Array(DRAG * DP * 3);
  const dgCol = new Float32Array(DRAG * DP * 3);
  const dgA = new Float32Array(DRAG * DP);
  ELEMENTS.forEach((e, i) => {
    const c = new THREE.Color(e.hex);
    for (let k = 0; k < DP; k += 1) {
      const w = k < 4 ? 1 : 0; // white-hot heads
      const j = (i * DP + k) * 3;
      dgCol[j] = c.r + (1 - c.r) * w; dgCol[j + 1] = c.g + (1 - c.g) * w; dgCol[j + 2] = c.b + (1 - c.b) * w;
    }
  });
  const dgGeo = new THREE.BufferGeometry();
  dgGeo.setAttribute('position', new THREE.BufferAttribute(dgPos, 3).setUsage(THREE.DynamicDrawUsage));
  dgGeo.setAttribute('aColor', new THREE.BufferAttribute(dgCol, 3));
  dgGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dgA, 1).setUsage(THREE.DynamicDrawUsage));
  const dragonMat = pointMat();
  dragonMat.uniforms.uSize.value = 2.1;
  const dragons = noCull(new THREE.Points(dgGeo, dragonMat));
  dragons.renderOrder = 15;
  root.add(dragons);
  const DRAGON_START = 0.35;
  const DRAGON_LEN = 2.7;
  function dragonPoint(i, u, out) {
    const a = (i / 5) * TAU + u * TAU * 2.1;
    const r = 7 + u * 10 + Math.sin(u * 18 + i * 1.7) * 1.6;
    out.set(Math.cos(a) * r, 1 + u * 40 + Math.sin(u * 23 + i) * 1.2, Math.sin(a) * r);
    return out;
  }
  const dragonEnds = ELEMENTS.map((_, i) => dragonPoint(i, 1, new THREE.Vector3()));

  // ---------- golden glitter rain over the whole valley ----------
  const GL = 2600;
  const glPos = new Float32Array(GL * 3);
  const glSeed = new Float32Array(GL * 2);
  for (let i = 0; i < GL; i += 1) {
    const a = Math.random() * TAU; const r = Math.sqrt(Math.random()) * 75;
    glPos[i * 3] = Math.cos(a) * r; glPos[i * 3 + 1] = Math.random(); glPos[i * 3 + 2] = Math.sin(a) * r;
    glSeed[i * 2] = Math.random(); glSeed[i * 2 + 1] = Math.random();
  }
  const glGeo = new THREE.BufferGeometry();
  glGeo.setAttribute('position', new THREE.BufferAttribute(glPos, 3));
  glGeo.setAttribute('aSeed', new THREE.BufferAttribute(glSeed, 2));
  const glitterMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    uniforms: { uT: { value: 0 }, uAlpha: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec2 aSeed;
      uniform float uT, uPixelRatio;
      varying float vTw; varying vec3 vCol;
      void main() {
        float H = 52.0;
        float y = H - mod(position.y * H + uT * (2.2 + aSeed.x * 3.0), H);
        vec3 p = vec3(position.x + sin(uT * 0.9 + aSeed.y * 30.0) * 1.4, y, position.z + cos(uT * 0.7 + aSeed.x * 30.0) * 1.4);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vTw = pow(0.5 + 0.5 * sin(uT * (5.0 + aSeed.y * 9.0) + aSeed.x * 60.0), 3.0);
        vCol = mix(vec3(1.0, 0.82, 0.45), vec3(0.75, 0.9, 1.0), step(0.72, aSeed.y));
        gl_PointSize = clamp((0.5 + vTw * 0.8) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.0, 14.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uAlpha;
      varying float vTw; varying vec3 vCol;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        float star = max(exp(-abs(c.x) * 26.0) * exp(-abs(c.y) * 5.0), exp(-abs(c.y) * 26.0) * exp(-abs(c.x) * 5.0));
        float a = (smoothstep(0.5, 0.0, d) * 0.6 + star * vTw) * uAlpha * (0.35 + vTw * 0.65);
        if (a < 0.004) discard;
        gl_FragColor = vec4(vCol * a * 2.2, a);
      }`,
  });
  const glitter = noCull(new THREE.Points(glGeo, glitterMat));
  glitter.renderOrder = 9;
  root.add(glitter);

  // lens-system hooks (god rays from the circle and the impact, anamorphic streak boost)
  const lens = { p0: new THREE.Vector3(0, CIRCLE_Y, 0), i0: 0, r0: 30, p1: new THREE.Vector3(0, TREE_TOP, 0), i1: 0, r1: 8, streak: 1 };


  // ---------- valley-wide answer: a ring of sky pillars around the whole valley ----------
  const VALLEY = 14;
  const valleyBeams = Array.from({ length: VALLEY }, (_, i) => {
    const e = ELEMENTS[i % 5];
    const a = (i / VALLEY) * TAU + 0.11;
    const r = 64 + (i % 3) * 7;
    const m = noCull(new THREE.Mesh(cyl(1.3), beamMat(2.0, e.hex, 0.55)));
    m.rotation.x = Math.PI;
    m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    m.renderOrder = 10;
    m.visible = false;
    root.add(m);
    // a glowing seal on the ground at each pillar's foot
    const fm = new THREE.SpriteMaterial({ map: glowTex, color: e.hex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    const foot = noCull(new THREE.Sprite(fm));
    foot.position.set(m.position.x, 1.2, m.position.z);
    foot.scale.set(10, 10, 1);
    foot.renderOrder = 10;
    root.add(foot);
    return { m, foot, fm, a, order: (i % 2 ? i : VALLEY - i) };
  });

  // ---------- heaven gate: a colossal second circle high in the sky ----------
  const gateMat = circleMaterial(texOuter, M.tints.gate, 2);
  const gate = noCull(new THREE.Mesh(new THREE.PlaneGeometry(210, 210), gateMat));
  gate.rotation.x = Math.PI / 2;
  gate.position.y = CIRCLE_Y + 48;
  gate.renderOrder = 6;
  root.add(gate);

  // ---------- valley shockwaves: rings racing over the snow to the mountains ----------
  const valleyRingMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, side: THREE.DoubleSide,
    uniforms: { uR: { value: 0 }, uAlpha: { value: 0 }, uR2: { value: 0 }, uA2: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      uniform float uR, uAlpha, uR2, uA2; varying vec2 vP;
      void main() {
        float d = length(vP);
        float a1 = exp(-pow((d - uR) * 0.35, 2.0)) * uAlpha;
        float a2 = exp(-pow((d - uR2) * 0.5, 2.0)) * uA2;
        vec3 c1 = mix(vec3(1.0, 0.78, 0.4), vec3(0.5, 0.85, 1.0), smoothstep(30.0, 160.0, d));
        vec3 c2 = vec3(0.75, 0.55, 1.0);
        vec3 col = c1 * a1 + c2 * a2;
        gl_FragColor = vec4(min(col * 0.9, vec3(0.8)), 1.0);
      }`,
  });
  const valleyRing = noCull(new THREE.Mesh(new THREE.RingGeometry(4, 190, 160, 1), valleyRingMat));
  valleyRing.rotation.x = -Math.PI / 2;
  valleyRing.position.y = 0.4;
  valleyRing.renderOrder = 7;
  root.add(valleyRing);

  // sky palettes the environment blends toward
  const SKY_SUMMON = M.summon;
  const SKY_DAWN = M.dawn;
  const skyOut = { k: 0, boost: 0, finale: 0, top: new THREE.Color(), horizon: new THREE.Color(), low: new THREE.Color(), mid: new THREE.Color(), high: new THREE.Color() };


  // ---------- the valley floor wakes: rune circuitry spreads out from the tree over the whole snowfield ----------
  const floorMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    uniforms: { uR: { value: 0 }, uA: { value: 0 }, uT: { value: 0 }, uHot: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      uniform float uR, uA, uT, uHot; varying vec2 vP;
      const float TAU = 6.2831853;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5); }
      void main() {
        float d = length(vP);
        float ang = atan(vP.y, vP.x);
        // concentric rune rings
        float dr = abs(fract(d / 11.0 + 0.5) - 0.5) * 11.0;
        float rings = exp(-dr * dr * 5.0);
        // radial spokes, broken into alternating segments like circuitry
        float seg = floor(d / 11.0);
        float nSp = 24.0 + seg * 8.0;
        float sa = abs(fract(ang / TAU * nSp + 0.5) - 0.5) * TAU / nSp * d;
        float spokes = exp(-sa * sa * 5.0) * step(0.45, h(vec2(floor(ang / TAU * nSp + 0.5), seg)));
        // glyph beads sitting on the rings
        float bead = exp(-dr * dr * 0.6) * exp(-pow(abs(fract(ang / TAU * (nSp * 0.5) + uT * 0.05) - 0.5) * TAU / (nSp * 0.5) * d, 2.0) * 0.8);
        float lines = max(max(rings, spokes * 0.8), bead * 0.9);
        float inside = smoothstep(uR + 2.0, uR - 18.0, d);
        float front = exp(-pow((d - uR) * 0.22, 2.0));
        float flow = 0.65 + 0.35 * sin(d * 0.35 - uT * 6.0);
        vec3 gold = vec3(1.0, 0.74, 0.32), ice = vec3(0.45, 0.85, 1.0), rose = vec3(1.0, 0.45, 0.75);
        vec3 col = mix(gold, ice, smoothstep(10.0, 120.0, d));
        col = mix(col, rose, 0.3 * (0.5 + 0.5 * sin(ang * 5.0 + uT)));
        float e = lines * (inside * flow * (0.55 + uHot * 0.6) + front * 1.6) + front * 0.12;
        float fade = 1.0 - smoothstep(150.0, 200.0, d);
        vec3 o = col * e * uA * fade;
        gl_FragColor = vec4(min(o, vec3(0.85)), 1.0);
      }`,
  });
  const floor = noCull(new THREE.Mesh(new THREE.CircleGeometry(200, 128), floorMat));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.32;
  floor.renderOrder = 7;
  root.add(floor);

  // ---------- heaven's rain: streaks of light pour down over the valley after the impact ----------
  const RAIN = 1400;
  const rPos = new Float32Array(RAIN * 2 * 3);
  const rSeed = new Float32Array(RAIN * 2 * 4);
  for (let i = 0; i < RAIN; i += 1) {
    const a = Math.random() * TAU; const r = 6 + Math.sqrt(Math.random()) * 110;
    const ph = Math.random(); const sp = 0.7 + Math.random() * 0.6; const tint = Math.random();
    for (let e = 0; e < 2; e += 1) {
      const j = i * 2 + e;
      rPos[j * 3] = Math.cos(a) * r; rPos[j * 3 + 1] = 0; rPos[j * 3 + 2] = Math.sin(a) * r;
      rSeed[j * 4] = ph; rSeed[j * 4 + 1] = sp; rSeed[j * 4 + 2] = e; rSeed[j * 4 + 3] = tint;
    }
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  rainGeo.setAttribute('aSeed', new THREE.BufferAttribute(rSeed, 4));
  const rainMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    uniforms: { uT: { value: 0 }, uA: { value: 0 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uT; varying float vA; varying vec3 vC;
      void main() {
        float H = 105.0;
        float y = H - mod(aSeed.x * H + uT * 46.0 * aSeed.y, H);
        float len = 5.0 + aSeed.y * 6.0;
        vec3 p = vec3(position.x, y + aSeed.z * len, position.z);
        vA = (1.0 - aSeed.z) * smoothstep(0.0, 8.0, y) * smoothstep(H, H - 20.0, y);
        vC = mix(vec3(1.0, 0.8, 0.45), aSeed.w > 0.7 ? vec3(0.6, 0.85, 1.0) : vec3(1.0, 0.95, 0.8), aSeed.w);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: 'uniform float uA; varying float vA; varying vec3 vC; void main(){ float a = vA * uA; gl_FragColor = vec4(vC * a * 0.9, 1.0); }',
  });
  const rain = noCull(new THREE.LineSegments(rainGeo, rainMat));
  rain.renderOrder = 9;
  root.add(rain);

  // ---------- elemental shard nova: a sphere of five-colour light streaks bursts out of the tree top ----------
  const SH = 1500;
  const ELEM_RGB = M.id === 'five'
    ? [[0.36, 1.0, 0.55], [1.0, 0.36, 0.24], [1.0, 0.76, 0.3], [0.95, 0.94, 1.0], [0.3, 0.72, 1.0]]
    : EL.map((e) => { const c = new THREE.Color(e.hex); return [c.r, c.g, c.b]; });
  const shPos = new Float32Array(SH * 2 * 3);
  const shDir = new Float32Array(SH * 2 * 4);
  const shCol = new Float32Array(SH * 2 * 4);
  for (let i = 0; i < SH; i += 1) {
    // bias toward a flattened equatorial burst (reads as a ring + sphere from the cinematic camera)
    let x = Math.random() * 2 - 1, y = (Math.random() * 2 - 1) * (Math.random() < 0.55 ? 0.28 : 1), z = Math.random() * 2 - 1;
    const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    const sp = 22 + Math.pow(Math.random(), 0.6) * 58;
    const c = ELEM_RGB[i % 5];
    const hot = Math.random() < 0.18 ? 1 : 0;
    for (let e = 0; e < 2; e += 1) {
      const j = i * 2 + e;
      shPos[j * 3] = 0; shPos[j * 3 + 1] = TREE_TOP; shPos[j * 3 + 2] = 0;
      shDir[j * 4] = x; shDir[j * 4 + 1] = y; shDir[j * 4 + 2] = z; shDir[j * 4 + 3] = sp;
      shCol[j * 4] = c[0]; shCol[j * 4 + 1] = c[1]; shCol[j * 4 + 2] = c[2]; shCol[j * 4 + 3] = e + hot * 2;
    }
  }
  const shGeo = new THREE.BufferGeometry();
  shGeo.setAttribute('position', new THREE.BufferAttribute(shPos, 3));
  shGeo.setAttribute('aDir', new THREE.BufferAttribute(shDir, 4));
  shGeo.setAttribute('aCol', new THREE.BufferAttribute(shCol, 4));
  const shardMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    uniforms: { uTi: { value: 0 }, uA: { value: 0 } },
    vertexShader: /* glsl */`
      attribute vec4 aDir; attribute vec4 aCol; uniform float uTi; varying float vA; varying vec3 vC;
      float travel(float t) { return (1.0 - exp(-t * 2.6)) / 2.6; }
      void main() {
        float tail = mod(aCol.w, 2.0);
        float hot = step(1.5, aCol.w);
        float t = max(0.0, uTi - tail * (0.07 + hot * 0.05));
        vec3 p = position + aDir.xyz * aDir.w * travel(t);
        p.y -= 2.2 * t * t;                       // embers sag as they slow
        vA = (1.0 - tail) * exp(-uTi * (1.5 - hot * 0.6)) * smoothstep(0.0, 0.04, uTi);
        vC = mix(vec3(aCol.xyz), vec3(1.0, 0.96, 0.86), hot * 0.5);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: 'uniform float uA; varying float vA; varying vec3 vC; void main(){ float a = vA * uA; gl_FragColor = vec4(min(vC * a * 2.4, vec3(1.6)), 1.0); }',
  });
  const shards = noCull(new THREE.LineSegments(shGeo, shardMat));
  shards.renderOrder = 10;
  root.add(shards);

  // ---------- giant snowflake crystals flung out of the blast, spinning ----------
  const flakeTex = (() => {
    const S = 256; const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d'); g.translate(S / 2, S / 2);
    g.strokeStyle = '#fff'; g.lineCap = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 10;
    for (let k = 0; k < 6; k += 1) {
      g.save(); g.rotate((k * TAU) / 6);
      g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -112); g.stroke();
      g.lineWidth = 5;
      [[-38, 26], [-66, 30], [-90, 20]].forEach(([y, w]) => {
        g.beginPath(); g.moveTo(0, y); g.lineTo(-w, y - w * 0.9); g.moveTo(0, y); g.lineTo(w, y - w * 0.9); g.stroke();
      });
      g.lineWidth = 4; g.beginPath(); g.moveTo(-9, -104); g.lineTo(0, -118); g.lineTo(9, -104); g.stroke();
      g.restore();
    }
    g.lineWidth = 5; g.beginPath();
    for (let k = 0; k <= 6; k += 1) { const a = (k * TAU) / 6; g[k ? 'lineTo' : 'moveTo'](Math.sin(a) * 22, -Math.cos(a) * 22); }
    g.stroke();
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return tx;
  })();
  const FLAKES = 12;
  const FLAKE_HEX = M.id === 'five' ? [0x9dffc0, 0xffb090, 0xffe0a0, 0xf6f2ff, 0x9fd6ff, 0xffe6b8] : [...EL.map((e) => e.hex), 0xfff6ee];
  const flakes = [];
  for (let i = 0; i < FLAKES; i += 1) {
    const m = new THREE.SpriteMaterial({ map: flakeTex, color: FLAKE_HEX[i % FLAKE_HEX.length], transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    const sp = noCull(new THREE.Sprite(m));
    sp.renderOrder = 11;
    const a = (i / FLAKES) * TAU + 0.26;
    sp.userData = { a, dist: 15 + (i % 3) * 7, spin: (i % 2 ? 1 : -1) * (0.6 + (i % 4) * 0.25), size: 6.5 + (i % 3) * 2.2, delay: (i % 4) * 0.05 };
    root.add(sp);
    flakes.push(sp);
  }

  // ---------- sky shock-ring: the circle's burst races out across the clouds ----------
  const skyRingMat = valleyRingMat.clone();
  const skyRing = noCull(new THREE.Mesh(new THREE.RingGeometry(18, 250, 160, 1), skyRingMat));
  skyRing.rotation.x = -Math.PI / 2;
  skyRing.position.y = CIRCLE_Y - 3;
  skyRing.renderOrder = 6;
  root.add(skyRing);

  // ---------- sky lanterns: hundreds of warm wishes rise from the whole valley afterwards ----------
  const LAN = 260;
  const lnPos = new Float32Array(LAN * 3);
  const lnSeed = new Float32Array(LAN * 3);
  for (let i = 0; i < LAN; i += 1) {
    const a = Math.random() * TAU; const r = 20 + Math.sqrt(Math.random()) * 85;
    lnPos[i * 3] = Math.cos(a) * r; lnPos[i * 3 + 1] = 0.5 + Math.random() * 3; lnPos[i * 3 + 2] = Math.sin(a) * r;
    lnSeed[i * 3] = Math.random(); lnSeed[i * 3 + 1] = Math.random(); lnSeed[i * 3 + 2] = Math.random();
  }
  const lnGeo = new THREE.BufferGeometry();
  lnGeo.setAttribute('position', new THREE.BufferAttribute(lnPos, 3));
  lnGeo.setAttribute('aSeed', new THREE.BufferAttribute(lnSeed, 3));
  const lanternMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    uniforms: { uT: { value: 0 }, uA: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec3 aSeed; uniform float uT, uPixelRatio; varying float vA; varying float vF;
      void main() {
        float lt = max(0.0, uT - aSeed.x * 1.6);
        vec3 p = position;
        p.y += lt * (2.0 + aSeed.y * 2.2) + lt * lt * 0.08;
        p.x += sin(lt * 0.6 + aSeed.z * 20.0) * 1.6;
        p.z += cos(lt * 0.5 + aSeed.y * 20.0) * 1.6;
        vA = smoothstep(0.0, 0.8, lt);
        vF = 0.8 + 0.2 * sin(uT * (7.0 + aSeed.z * 6.0) + aSeed.x * 40.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((2.4 + aSeed.y * 1.2) * uPixelRatio * 300.0 / max(1.0, -mv.z), 2.0, 26.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uA; varying float vA; varying float vF;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float body = smoothstep(0.2, 0.0, length(c * vec2(1.5, 1.0)));      // the paper lantern
        float halo = exp(-dot(c, c) * 14.0) * 0.45;                          // its warm glow
        float a = (body * vF + halo) * vA * uA;
        if (a < 0.004) discard;
        vec3 col = mix(vec3(1.0, 0.45, 0.16), vec3(1.0, 0.82, 0.5), body);
        gl_FragColor = vec4(col * a * 1.3, a);
      }`,
  });
  const lanterns = noCull(new THREE.Points(lnGeo, lanternMat));
  lanterns.renderOrder = 8;
  root.add(lanterns);

  // ---------- memory carousel: every photo orbits the tree in two golden rings during "Merry Christmas" ----------
  //  inner ring: big gold-framed cards on a tilted orbit (dips in front of the tree, rises behind the words)
  //  crown ring: smaller cards counter-rotating above the words; both burst out of the star and spiral back into it
  const photoLoader = new THREE.TextureLoader();
  const photoTex = PHOTO_TEX;          // src -> texture, shared by every mode
  let photoList = [];
  let maxAniso = 4;
  const CARD_A = 0.75;                 // card aspect (w / h)
  const coverFit = (tex) => {
    const img = tex.image; if (!img || !img.width) return;
    const ia = img.width / img.height;
    tex.repeat.set(1, 1); tex.offset.set(0, 0);
    if (ia > CARD_A) { tex.repeat.x = CARD_A / ia; tex.offset.x = (1 - tex.repeat.x) / 2; }
    else { tex.repeat.y = ia / CARD_A; tex.offset.y = (1 - tex.repeat.y) / 2; }
  };
  const frameTex = (() => {
    const W = 192, H = 256; const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#fff3c4'); grad.addColorStop(0.35, '#e0a84a'); grad.addColorStop(0.6, '#fff0b8'); grad.addColorStop(1, '#b97a2a');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2; g.strokeRect(5, 5, W - 10, H - 10);
    // tiny corner snowflake-diamonds
    g.fillStyle = '#fffbe8';
    [[10, 10], [W - 10, 10], [10, H - 10], [W - 10, H - 10]].forEach(([x, y]) => { g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.fill(); });
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return tx;
  })();
  const cardGeo = new THREE.PlaneGeometry(1, 1);
  const carousel = new THREE.Group();
  carousel.renderOrder = 12;
  root.add(carousel);
  const RINGS = [
    { n: 10, r: 19, cy: 11.2, tilt: 0.38, h: 6.2, speed: 0.32, dir: 1, delay: 0.0, glow: 0.42 },
    { n: 12, r: 23, cy: 28.5, tilt: -0.22, h: 3.6, speed: 0.22, dir: -1, delay: 0.35, glow: 0.3 },
  ];
  const cards = [];
  RINGS.forEach((ring, ri) => {
    for (let i = 0; i < ring.n; i += 1) {
      const grp = new THREE.Group();
      const glowM = new THREE.SpriteMaterial({ map: glowTex, color: ri ? 0xc8b4ff : 0xffcf86, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
      const glow = new THREE.Sprite(glowM);
      glow.scale.set(ring.h * 1.9, ring.h * 2.1, 1);
      glow.position.z = -0.08;
      const frameM = new THREE.MeshBasicMaterial({ map: frameTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const frame = new THREE.Mesh(cardGeo, frameM);
      frame.scale.set(ring.h * CARD_A + ring.h * 0.12, ring.h * 1.09, 1);
      frame.position.z = -0.02;
      const photoM = new THREE.MeshBasicMaterial({ color: 0xe8e2da, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const photo = new THREE.Mesh(cardGeo, photoM);
      photo.scale.set(ring.h * CARD_A, ring.h, 1);
      grp.add(glow, frame, photo);
      grp.visible = false;
      noCull(grp); grp.traverse((o) => { o.frustumCulled = false; });
      carousel.add(grp);
      cards.push({ grp, glow, frame, photo, ring, ri, i, phase: (i / ring.n) * TAU + ri * 0.2, wob: Math.random() * TAU });
    }
  });
  // golden orbit trails tracing each ring
  const orbitLines = RINGS.map((ring, ri) => {
    const N = 256; const pts = new Float32Array(N * 3);
    for (let k = 0; k < N; k += 1) {
      const a = (k / N) * TAU;
      pts[k * 3] = Math.sin(a) * ring.r; pts[k * 3 + 1] = -Math.cos(a) * ring.r * Math.sin(ring.tilt); pts[k * 3 + 2] = Math.cos(a) * ring.r * Math.cos(ring.tilt);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const m = new THREE.LineBasicMaterial({ color: ri ? 0xcdb8ff : 0xffd38a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    const l = noCull(new THREE.LineLoop(g, m));
    l.position.y = ring.cy;
    carousel.add(l);
    return l;
  });
  // sparkle dust streaming behind every card
  const DUST = 900;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(DUST * 3);
  const dustA = new Float32Array(DUST);
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dustA, 1));
  const dustCol = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i += 1) {
    const c = new THREE.Color().setHSL(Math.random() < 0.7 ? 0.11 : 0.75, 0.9, 0.72);
    dustCol[i * 3] = c.r; dustCol[i * 3 + 1] = c.g; dustCol[i * 3 + 2] = c.b;
  }
  dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dustCol, 3));
  const dustMat = pointMat();
  dustMat.uniforms.uSize.value = 0.55;
  const dust = noCull(new THREE.Points(dustGeo, dustMat));
  dust.renderOrder = 12;
  carousel.add(dust);
  const dustSeed = Array.from({ length: DUST }, () => [Math.floor(Math.random() * 1e6), Math.random(), Math.random()]);
  function texFor(item) {
    let tex = photoTex.get(item.src);
    if (!tex) {
      tex = photoLoader.load(item.src, (t) => { coverFit(t); t.needsUpdate = true; });
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      tex.userData.shared = true;
      photoTex.set(item.src, tex);
    }
    return tex;
  }
  function assignCardPhotos() {
    cards.forEach((c, k) => {
      if (!photoList.length) { c.photo.material.map = null; c.photo.material.needsUpdate = true; return; }
      // offset the crown ring so neighbours in the two rings never show the same picture
      const item = photoList[(c.i + c.ri * 3) % photoList.length];
      let tex = photoTex.get(item.src);
      if (!tex) {
        tex = photoLoader.load(item.src, (t) => { coverFit(t); t.needsUpdate = true; });
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        tex.userData.shared = true;
        photoTex.set(item.src, tex);
      }
      c.photo.material.map = tex;
      c.photo.material.color.set(0xe8e2da);
      c.photo.material.needsUpdate = true;
    });
  }
  const cardPos = new THREE.Vector3();
  function updateCarousel(t, camPos, pixelRatio) {
    const vis = t > 5.7 && t < 12.9;
    carousel.visible = vis && photoList.length > 0;
    if (!carousel.visible) return;
    const out = 1 - smooth(10.9, 12.6, t);                 // spiral back into the star with the seal
    orbitLines.forEach((l, ri) => {
      const ring = RINGS[ri];
      l.material.opacity = 0.32 * smooth(6.6 + ring.delay, 7.8 + ring.delay, t) * out;
      l.scale.setScalar(0.25 + 0.75 * out);
    });
    let di = 0;
    for (const c of cards) {
      const ring = c.ring;
      const lt = t - 5.8 - ring.delay - c.i * 0.045;           // staggered launch
      if (lt <= 0) { c.grp.visible = false; continue; }
      c.grp.visible = true;
      const fly = easeOut(Math.min(1, lt / 1.5));               // burst from the star to the orbit
      const spinUp = Math.min(1, lt / 2.5);
      const a = c.phase + ring.dir * (lt * ring.speed * (0.6 + 0.4 * spinUp) + (1 - fly) * 2.4);
      const r = ring.r * (0.35 + 0.65 * out);
      const bob = Math.sin(t * 1.3 + c.wob) * 0.45;
      cardPos.set(Math.sin(a) * r, ring.cy - Math.cos(a) * r * Math.sin(ring.tilt) + bob, Math.cos(a) * r * Math.cos(ring.tilt));
      // burst out of the star top, and get pulled back into it with the seal
      v.set(0, TREE_TOP, 0);
      cardPos.lerp(v, 1 - fly);
      cardPos.lerp(v, (1 - out) * 0.85);
      c.grp.position.copy(cardPos);
      c.grp.lookAt(camPos);
      c.grp.rotateZ(Math.sin(t * 0.9 + c.wob) * 0.06 + (1 - fly) * ring.dir * 2.5);
      const sc = (0.15 + 0.85 * fly) * (0.2 + 0.8 * out) * (1 + 0.03 * Math.sin(t * 2.1 + c.wob));
      c.grp.scale.setScalar(sc);
      // cards on the far side of the orbit dim a little: reads as depth
      const facing = 0.62 + 0.38 * (0.5 + 0.5 * Math.cos(a));
      const op = smooth(0, 0.35, lt) * out;
      // back of the inner orbit passes behind the words: let it turn to a ghost so the text stays legible
      const ghost = c.ri === 0 ? 0.4 + 0.6 * smooth(-0.6, 0.2, Math.cos(a)) : 1;
      c.photo.material.opacity = op * ghost * (c.photo.material.map ? 1 : 0);
      c.photo.material.color.setScalar(0.92 * facing);
      c.frame.material.opacity = op * ghost;
      c.frame.material.color.setScalar(0.85 + 0.25 * facing);
      // a hot flare as each card arrives in orbit, then a soft halo
      const arrive = Math.exp(-Math.pow((lt - 1.4) * 3.0, 2));
      c.glow.material.opacity = op * (ring.glow * (0.5 + 0.5 * facing) + arrive * 0.5);
      // dust trail
      const per = Math.floor(DUST / cards.length);
      for (let k = 0; k < per && di < DUST; k += 1, di += 1) {
        const sd = dustSeed[di];
        const back = (k / per) * 0.55;                              // trail length in radians
        const aa = a - ring.dir * back;
        const rr = r * fly + (sd[1] - 0.5) * 1.4;
        dustPos[di * 3] = Math.sin(aa) * rr;
        dustPos[di * 3 + 1] = ring.cy - Math.cos(aa) * rr * Math.sin(ring.tilt) + (sd[2] - 0.5) * 1.6 + Math.sin(t * 2 + sd[0]) * 0.2;
        dustPos[di * 3 + 2] = Math.cos(aa) * rr * Math.cos(ring.tilt);
        dustA[di] = op * fly * (1 - k / per) * (0.35 + 0.65 * Math.abs(Math.sin(t * 6 + sd[0])));
      }
    }
    for (; di < DUST; di += 1) dustA[di] = 0;
    dustGeo.attributes.position.needsUpdate = true;
    dustGeo.attributes.aAlpha.needsUpdate = true;
    dustMat.uniforms.uPixelRatio.value = pixelRatio;
  }

  // the mode's signature set-piece (ice crown, meteor storm, phoenix, galaxy, heart…)
  const photos = { count: () => photoList.length, tex: (i) => (photoList[i] ? texFor(photoList[i]) : null) };
  const signature = createSignature(M.signature, { root, glowTex, elements: EL, TREE_TOP, CIRCLE_Y, photos });
  const sigOrigin = new THREE.Vector3(0, TREE_TOP, 0);
  const modeScreen = { kind: 0, k: 0, entry: 1, charge: 0, wave: -1, grade: 0, focus: sigOrigin, lensR: 0 };
  // signature modes replace the five-elements choreography: everything not on their keep-list stays hidden
  const GENERIC = {
    circle: [circle], halo: [halo], orbs: orbs.flatMap((o) => [o.s, o.pillar]), comets: [comets], beam: [beam], helix: [helix],
    slideRings, flash: [flash], dome: [dome], groundRing: [groundRing], storm: [storm], groundCircle: [groundCircle],
    groundPent: [groundPent], lightning: [lightning], eruptions, debris: [debris], runes: runes.map((r) => r.sp), dragons: [dragons],
    glitter: [glitter], valleyBeams: valleyBeams.flatMap((b) => [b.m, b.foot]), gate: [gate], valleyRing: [valleyRing], floor: [floor],
    rain: [rain], shards: [shards], flakes, skyRing: [skyRing], lanterns: [lanterns],
  };
  const HIDDEN = signature ? Object.entries(GENERIC).filter(([k]) => !signature.keep.includes(k)).flatMap(([, v]) => v).filter(Boolean) : [];
  if (signature) domeMat.uniforms.uColor.value.setHex(M.tints.halo);

  // screen-space / atmosphere outputs the scene feeds into post-processing and lighting
  const screenFx = { on: 0, shockR: 0, shockAmp: 0, zoomBlur: 0, aberr: 0, desat: 0, flash: 0, invert: 0, speedLines: 0 };
  const atmos = { exposure: 1, bloom: 0, wind: 0, contrast: 1, saturation: 1, env: 0, sky: null };

  // ---------- state ----------
  let castT = -1e9;
  let active = false;
  let fired = {};
  let shake = 0;
  const shot = { pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 60, punch: 0, roll: 0 };
  const tmp = new THREE.Vector3();
  const v = new THREE.Vector3();

  const SHOT_WIDE_A = new THREE.Vector3(5, 7, 48);
  const SHOT_WIDE_B = new THREE.Vector3(4, 8, 42);
  const TARGET_WIDE = new THREE.Vector3(0, 21, 0);
  const SHOT_TEXT = new THREE.Vector3(0, 13, 47);
  const TARGET_TEXT = new THREE.Vector3(0, 18.5, 4);

  function once(key, t, at, fn) {
    if (t >= at && !fired[key]) { fired[key] = true; fn(); }
  }

  return {
    SPELL_DURATION,
    isActive: () => active,
    cast(now) {
      castT = now;
      active = true;
      fired = {};
      nextBolt = 0;
      boltLife.fill(0);
      root.visible = true;
      textGroup.lookAt(SHOT_TEXT);
    },
    stop() { active = false; root.visible = false; screenFx.on = 0; Object.assign(atmos, { exposure: 1, bloom: 0, wind: 0, contrast: 1, saturation: 1, env: 0, sky: null }); },
    /** free every GPU resource of this mode (called when another mode is selected) */
    dispose() {
      active = false;
      scene.remove(root);
      const seen = new Set();
      root.traverse((o) => {
        if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((m) => {
          if (seen.has(m)) return; seen.add(m);
          Object.values(m.uniforms || {}).forEach((u) => { if (u.value && u.value.isTexture && !seen.has(u.value)) { seen.add(u.value); u.value.dispose(); } });
          if (m.map && !seen.has(m.map) && !m.map.userData.shared) { seen.add(m.map); m.map.dispose(); }
          m.dispose();
        });
      });
    },
    /** compile every shader and upload every texture of this mode up front, so the cast never hitches */
    warmup(renderer, camera, scene) {
      const flipped = [];
      root.traverse((o) => { if (!o.visible) { flipped.push(o); o.visible = true; } });
      const wasVisible = root.visible; root.visible = true;
      try {
        renderer.compile(root, camera, scene);
        const seen = new Set();
        root.traverse((o) => {
          const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
          mats.forEach((m) => {
            [m.map, ...Object.values(m.uniforms || {}).map((u) => u && u.value)].forEach((tx) => {
              if (tx && tx.isTexture && !seen.has(tx) && (tx.image || tx.isCanvasTexture)) { seen.add(tx); try { renderer.initTexture(tx); } catch { /* not ready yet */ } }
            });
          });
        });
      } finally {
        flipped.forEach((o) => { o.visible = false; });
        root.visible = wasVisible;
      }
    },
    getShake: () => shake,
    getScreenFx: () => screenFx,
    /** per-mode screen treatment (entrance, lens, full-map wave) — null for the classic five-elements mode */
    getModeScreen: () => (active && signature ? modeScreen : null),
    getAtmosphere: () => atmos,
    getLens: () => (active ? lens : null),
    getDragonEnd: (i) => dragonEnds[i],
    /** hit-stop: time nearly freezes for a beat right as the beam lands */
    getTimeScale(now) {
      if (!active) return 1;
      const ti = now - castT - 4.5;
      return !signature && ti > 0.0 && ti < 0.035 ? 0.14 : 1;   // no hit-stop in the romantic modes: the time stays silky
    },
    /** desired camera for the cinematic, or null when idle */
    getShot(now) {
      if (!active) return null;
      const t = now - castT;
      // shot 1 (0 → 1.5s): low hero angle beside the tree, looking up as the comets rise
      // shot 2 (1.5 → 3.4s): crane up and arc round while the circle inscribes itself
      // shot 3 (3.4 → 4.5s): the wide beam shot, dollying in while it charges
      // shot 4: impact punch, then shot 5 (5.2s →): the "Merry Christmas" frame, and the seal
      const crane = smooth(1.2, 3.5, t);
      const ang = THREE.MathUtils.lerp(0.62, 0.12, crane);
      const rad = THREE.MathUtils.lerp(27, 42, crane);
      shot.pos.set(Math.sin(ang) * rad, THREE.MathUtils.lerp(2.4, 7.5, crane), Math.cos(ang) * rad);
      shot.target.set(0, THREE.MathUtils.lerp(27, 22, crane), 0);
      shot.fov = THREE.MathUtils.lerp(70, 72, crane);
      const toBeam = smooth(3.0, 4.2, t);
      if (toBeam > 0) {
        shot.pos.lerp(SHOT_WIDE_B, toBeam);
        shot.target.lerp(TARGET_WIDE, toBeam);
      }
      const toText = smooth(5.2, 7.4, t);
      if (toText > 0) {
        shot.pos.lerp(SHOT_TEXT, toText);
        shot.target.lerp(TARGET_TEXT, toText);
        shot.fov = THREE.MathUtils.lerp(72, 58, toText);
      }
      // the seal: tilt down to watch the circle sink into the star
      const seal = smooth(9.6, 11.8, t);
      if (seal > 0) {
        shot.target.y -= seal * 3.5;
        shot.pos.z -= seal * 4;
        shot.fov -= seal * 4;
      }
      // dolly-in while charging, then a hard wide punch on impact
      const chargeK = smooth(3.3, 4.4, t) * (1 - smooth(4.5, 4.7, t));
      const tiK = t - 4.5;
      shot.fov += -7 * chargeK;
      shot.punch = signature ? 0 : (tiK > 0 ? 12 * Math.exp(-tiK * 3.2) * Math.min(1, tiK * 30) : 0);   // signature ultimates glide, never jolt
      // slow handheld drift keeps every shot alive
      shot.pos.x += Math.sin(t * 0.35) * 2.2 * (1 - toText * 0.5);
      shot.pos.y += Math.sin(t * 0.5 + 1.1) * 0.35;
      shot.roll = 0;
      if (signature && signature.shot) signature.shot(t, shot);
      return shot;
    },
    update(now, dt, { pixelRatio = 1, camera = null } = {}) {
      if (!active) return null;
      const t = now - castT;
      const events = [];
      [cometMat, helixMat].forEach((m) => { m.uniforms.uPixelRatio.value = pixelRatio; });
      sparkUniforms.uPixelRatio.value = pixelRatio;

      // ---- 1. elemental comets rising from the snow (0 → 1.1s)
      const cometK = smooth(0.05, 1.15, t);
      for (let i = 0; i < 5; i += 1) {
        const o = orbs[i];
        const aT = layers[1].mesh.rotation.z - o.a;
        const a0 = aT + 0.9;
        const start = tmp.set(Math.cos(a0) * 16, 0.5, Math.sin(a0) * 16);
        for (let k = 0; k < COMET_PTS; k += 1) {
          const lag = k * 0.012;
          const u = Math.max(0, Math.min(1, (cometK - lag) / (1 - lag * 0.5)));
          const e = easeOut(u);
          // curved, twisting ascent
          const ang = a0 + (aT - a0) * e + Math.sin(e * Math.PI) * 0.6;
          const r = 16 + (nodeR - 16) * e;
          const j = (i * COMET_PTS + k) * 3;
          cometPos[j] = Math.cos(ang) * r;
          cometPos[j + 1] = start.y + (CIRCLE_Y - 0.6 - start.y) * e + Math.sin(e * Math.PI) * 4;
          cometPos[j + 2] = Math.sin(ang) * r;
          cometA[i * COMET_PTS + k] = (t < 1.4 ? 1 : Math.max(0, 1 - (t - 1.4) * 3)) * (1 - k / COMET_PTS) * (u > 0 ? 1 : 0);
        }
      }
      cometGeo.attributes.position.needsUpdate = true;
      cometGeo.attributes.aAlpha.needsUpdate = true;
      comets.visible = t < 1.8;

      // ---- 2. magic circle inscription (0.9 → 3.4s), charge (3.4 → 4.1), long glow, fade (10.5 → 12.6)
      const fadeOut = 1 - smooth(11.7, 12.7, t);
      const seal = smooth(10.0, 12.2, t);
      const orbFade = 1 - smooth(9.8, 10.6, t);
      // signature modes: the giant sigil steps back so the set-piece owns the sky (it returns for the seal)
      const sigDim = M.signature ? smooth(5.2, 6.8, t) * (1 - smooth(9.6, 10.6, t)) * 0.72 : 0;
      const charge = smooth(3.3, 4.1, t) * (1 - smooth(4.6, 6.0, t));
      const appear = smooth(0.85, 1.6, t);
      // on impact the circle blasts outward until it spans the whole sky, then settles larger than before
      const tiB = t - 4.5;
      const burst = tiB > 0 ? 1 + 1.5 * easeOut(tiB / 0.45) * (0.3 + 0.7 * Math.exp(-Math.max(0, tiB - 0.45) * 0.9)) : 1;
      circle.scale.setScalar((0.72 + 0.28 * easeOut((t - 0.85) / 1.6) + charge * 0.04) * burst * (1 - 0.9 * seal * seal));
      circle.position.y = CIRCLE_Y - (CIRCLE_Y - TREE_TOP - 1.2) * seal * seal * (3 - 2 * seal);
      halo.position.y = circle.position.y + 2;
      lens.p0.y = circle.position.y;
      layers.forEach((L, i) => {
        const r = easeOut((t - 0.9 - L.delay) / L.dur);
        L.mat.uniforms.uReveal.value = r;
        L.mat.uniforms.uIntensity.value = (1.3 + charge * 0.45 + (i === 2 ? charge * 0.35 : 0)) * appear * fadeOut * (1 - sigDim);
        L.mat.uniforms.uTime.value = t;
        L.mesh.rotation.z += dt * L.spin * (1 + charge * 4);
      });
      haloMat.opacity = (0.08 * appear + charge * 0.06 + seal * 0.15) * fadeOut * (1 - sigDim);
      halo.scale.setScalar((110 + charge * 30) * (1 - 0.8 * seal));
      orbs.forEach((o, i) => {
        const lit = smooth(1.0 + i * 0.12, 1.4 + i * 0.12, t);
        const pulse = 0.85 + 0.15 * Math.sin(t * 6 + i);
        o.mat.opacity = lit * pulse * orbFade;
        const sc = (7 + charge * 6) * lit;
        o.s.scale.set(sc, sc, 1);
        o.pmat.opacity = lit * 0.45 * orbFade * (0.6 + charge);
        o.pillar.scale.y = 0.4 + lit * 0.6 + charge * 0.8;
        o.pillar.position.y = CIRCLE_Y - 7 * o.pillar.scale.y;
        // orbs ride on the pentacle's medallions (canvas y is flipped into world z), and drift toward the
        // centre while charging, feeding the core
        const pull = charge * 0.35;
        const ang = layers[1].mesh.rotation.z - o.a;
        o.s.position.set(Math.cos(ang) * nodeR * (1 - pull) * burst, CIRCLE_Y - 0.6, Math.sin(ang) * nodeR * (1 - pull) * burst);
        o.pillar.position.x = o.s.position.x;
        o.pillar.position.z = o.s.position.z;
      });
      once('circle', t, 0.9, () => events.push('circle'));
      once('charge', t, 3.3, () => events.push('charge'));

      // ---- 3. the beam (falls 4.05 → 4.5s, holds, thins out by 6.3s)
      const fall = easeOut((t - 4.05) / 0.45);
      const beamOn = t > 4.0 && t < 6.6;
      beam.visible = beamOn;
      helix.visible = beamOn;
      if (beamOn) {
        const bottom = CIRCLE_Y - 0.5 - (CIRCLE_Y - 0.5) * fall; // to the ground
        const len = Math.max(0.01, CIRCLE_Y - 0.5 - bottom);
        const thin = 1 - smooth(4.5, 5.5, t);
        const surge = 1 + Math.exp(-Math.max(0, t - 4.5) * 5) * 0.35;
        [beamCore, beamGlow, beamOuter].forEach((m, i) => {
          m.scale.set(thin * surge * (i === 2 ? 1.2 : 1), len, thin * surge * (i === 2 ? 1.2 : 1));
          m.material.uniforms.uTime.value = t;
          m.material.uniforms.uLen.value = len;
          m.material.uniforms.uAlpha.value = (0.1 + 0.9 * thin) * smooth(4.0, 4.12, t) * (i === 2 ? thin : 1) * 0.6;
        });
        // helix strands spiralling down
        for (let i = 0; i < 5; i += 1) {
          for (let k = 0; k < 140; k += 1) {
            const u = k / 140;
            const y = CIRCLE_Y - 0.5 - u * len;
            const ang = (i / 5) * TAU + u * 22 - t * 9;
            const r = (2.6 + Math.sin(u * 40 + t * 8) * 0.4) * thin * surge;
            const j = (i * 140 + k) * 3;
            hPos[j] = Math.cos(ang) * r;
            hPos[j + 1] = y;
            hPos[j + 2] = Math.sin(ang) * r;
            hA[i * 140 + k] = thin * (0.6 + 0.4 * Math.sin(u * 30 - t * 20));
          }
        }
        hGeo.attributes.position.needsUpdate = true;
        hGeo.attributes.aAlpha.needsUpdate = true;
      }
      slideRings.forEach((m, i) => {
        const local = (t - 4.05 - i * 0.11) / 0.5;
        const on = local > 0 && local < 1.0;
        m.visible = on;
        if (!on) return;
        m.position.set(0, CIRCLE_Y - 1 - (CIRCLE_Y - TREE_TOP) * easeOut(local), 0);
        const s = 3 + local * 9 + i * 1.5;
        m.scale.set(s, s, s * 0.3);
        m.material.opacity = (1 - local) * 0.6;
      });

      // ---- 4. impact (4.5s)
      const ti = t - 4.5;
      once('impact', t, 4.5, () => events.push('impact'));
      flash.visible = ti > -0.05 && ti < 1.4;
      if (flash.visible) {
        const f = Math.max(0, ti);
        flashMat.opacity = Math.exp(-f * 6) * 0.12;
        const s = 8 + easeOut(f / 0.5) * 26;
        flash.scale.set(s, s, 1);
      }
      dome.visible = ti > 0 && ti < 1.8;
      if (dome.visible) {
        const s = 2 + easeOut(ti / 1.6) * 28;
        dome.scale.set(s, s * 0.75, s);
        domeMat.uniforms.uAlpha.value = (1 - smooth(0.2, 1.8, ti)) * 0.25;
      }
      groundRing.visible = ti > 0 && ti < 2.6;
      if (groundRing.visible) {
        groundRingMat.uniforms.uR.value = easeOut(ti / 2.2) * 75;
        groundRingMat.uniforms.uAlpha.value = 1 - smooth(0.6, 2.6, ti);
      }
      shake = signature ? 0 : (ti > 0 ? Math.exp(-ti * 3.0) * 1.5 : (t > 4.05 ? 0.35 : charge * 0.12));

      // ---- 5. sparks → "Merry Christmas" (explode 4.5s, letters by ~7s, hold, fade 11 → 12.8)
      sparkUniforms.uT.value = ti;
      sparkUniforms.uAlpha.value = ti > 0 ? 1 - smooth(11.0 - 4.5, 12.8 - 4.5, ti) : 0;
      sparks.visible = ti > 0;
      textGlowMat.opacity = smooth(2.2, 3.4, ti) * (1 - smooth(6.2, 8.2, ti)) * (signature ? 0.0 : 0.16);   // signature modes: no milky card behind the words
      textShadeMat.opacity = signature ? smooth(1.4, 2.6, ti) * (1 - smooth(6.4, 8.3, ti)) * 0.62 : 0;
      textShade.visible = textShadeMat.opacity > 0.003;
      once('text', t, 6.4, () => events.push('text'));
      once('finale', t, 7.6, () => events.push('finale'));
      once('end', t, SPELL_DURATION, () => events.push('end'));

      // ---- 6. storm, ground circle, lightning, eruptions, debris
      const stormA = smooth(0.2, 1.6, t) * (1 - smooth(5.6, 8.0, t));
      storm.visible = stormA > 0.001;
      stormMat.uniforms.uT.value = t;
      stormMat.uniforms.uAlpha.value = stormA;
      stormMat.uniforms.uCharge.value = Math.max(charge, Math.exp(-Math.max(0, ti) * 2.5) * (ti > 0 ? 0.6 : 0));
      storm.rotation.z += dt * (0.05 + charge * 0.6);

      const gReveal = easeOut((t - 2.0) / 1.6);
      const gBoost = ti > 0 ? 1 + Math.exp(-ti * 2.2) * 1.4 : 1 + charge * 0.8;
      const gFade = 1 - smooth(10.0, 12.6, t);
      groundCircle.visible = t > 1.95 && gFade > 0;
      groundPent.visible = groundCircle.visible;
      groundCircleMat.uniforms.uReveal.value = gReveal;
      groundCircleMat.uniforms.uIntensity.value = 0.9 * gBoost * gFade;
      groundCircleMat.uniforms.uTime.value = t;
      groundPentMat.uniforms.uReveal.value = easeOut((t - 2.5) / 1.4);
      groundPentMat.uniforms.uIntensity.value = 0.8 * gBoost * gFade;
      groundPentMat.uniforms.uTime.value = t;
      groundCircle.rotation.z -= dt * (0.04 + charge * 0.3);
      groundPent.rotation.z += dt * (0.07 + charge * 0.5);
      const gs = 1 + (ti > 0 ? easeOut(ti / 0.5) * 0.18 : 0);
      groundCircle.scale.setScalar(gs);

      // lightning: crackles round the rim while charging, forks out from the tree after impact
      lightningMat.uniforms.uPixelRatio.value = pixelRatio;
      const stormy = (t > 1.8 && t < 4.5) || (ti > 0 && ti < 2.6);
      if (stormy && t >= nextBolt) {
        const rate = t < 3.3 ? 0.32 : t < 4.5 ? 0.07 : 0.1 + ti * 0.08;
        nextBolt = t + rate * (0.6 + Math.random() * 0.8);
        const n = t > 3.3 && t < 4.5 ? 2 : 1;
        for (let q = 0; q < n; q += 1) {
          let b = 0;
          for (let k = 1; k < BOLTS; k += 1) if (boltLife[k] < boltLife[b]) b = k;
          const el = EL[(Math.random() * 5) | 0].hex;
          if (ti > 0) {
            const a = Math.random() * TAU; const r = 18 + Math.random() * 26;
            spawnBolt(b, 0, TREE_TOP + 1, 0, Math.cos(a) * r, 0.3, Math.sin(a) * r, el);
          } else if (t > 2.4 && Math.random() < 0.35) {
            // the sky itself cracks: bolts arc in from the far horizon to the circle's rim
            const a = Math.random() * TAU;
            spawnBolt(b, Math.cos(a) * 140, 26 + Math.random() * 34, Math.sin(a) * 140, Math.cos(a) * CIRCLE_R, CIRCLE_Y, Math.sin(a) * CIRCLE_R, el);
          } else if (t < 3.3 || Math.random() < 0.5) {
            const a = Math.random() * TAU; const a2 = a + (Math.random() - 0.5) * 1.4;
            spawnBolt(b, Math.cos(a) * CIRCLE_R, CIRCLE_Y, Math.sin(a) * CIRCLE_R, Math.cos(a2) * CIRCLE_R * 1.6, CIRCLE_Y + 4 + Math.random() * 6, Math.sin(a2) * CIRCLE_R * 1.6, el);
          } else {
            const a = Math.random() * TAU; const r = 10 + Math.random() * 30;
            spawnBolt(b, Math.cos(a) * CIRCLE_R * 0.9, CIRCLE_Y - 1, Math.sin(a) * CIRCLE_R * 0.9, Math.cos(a) * r, 0.3, Math.sin(a) * r, el);
          }
        }
      }
      let anyBolt = false;
      for (let b = 0; b < BOLTS; b += 1) {
        boltLife[b] = Math.max(0, boltLife[b] - dt);
        const life = boltLife[b];
        const fl = life > 0 ? (0.55 + 0.45 * Math.sin(t * 90 + b * 7)) * Math.min(1, life * 8) : 0;
        if (fl > 0) anyBolt = true;
        for (let k = 0; k < BP; k += 1) lA[b * BP + k] = fl;
      }
      lightning.visible = anyBolt;
      if (anyBolt) {
        lGeo.attributes.position.needsUpdate = true;
        lGeo.attributes.aColor.needsUpdate = true;
        lGeo.attributes.aAlpha.needsUpdate = true;
      }
      boltFlicker = Math.max(0, boltFlicker - dt * 9);
      stormMat.uniforms.uBolt.value = boltFlicker;

      // eruption pillars blast out of the snow right after the impact
      eruptions.forEach((m, i) => {
        const lt = ti - 0.12 - i * 0.07;
        m.visible = lt > 0 && lt < 2.8;
        if (!m.visible) return;
        const h = easeOut(lt / 0.35) * 70;
        const w = (0.8 + Math.exp(-lt * 4) * 0.8) * (1 - smooth(1.6, 2.8, lt));
        m.scale.set(w, h, w);
        m.material.uniforms.uTime.value = t;
        m.material.uniforms.uLen.value = h;
        m.material.uniforms.uAlpha.value = 1 - smooth(1.2, 2.8, lt);
      });

      // debris: spirals up into the eye of the storm while charging, then is hurled outward
      debrisMat.uniforms.uPixelRatio.value = pixelRatio;
      const lift = smooth(1.2, 4.4, t);
      const blast = ti > 0 ? easeOut(ti / 1.6) : 0;
      const dFade = (1 - smooth(6.5, 8.5, t)) * smooth(1.0, 1.8, t);
      debris.visible = dFade > 0.001;
      if (debris.visible) {
        for (let i = 0; i < DEB; i += 1) {
          const a0 = dSeed[i * 3]; const r0 = dSeed[i * 3 + 1]; const sd = dSeed[i * 3 + 2];
          const myLift = Math.min(1, Math.max(0, lift * 1.4 - sd * 0.4));
          const ang = a0 + t * (0.25 + myLift * 1.8) * (r0 < 20 ? 1.4 : 1);
          let r = r0 * (1 - myLift * 0.55) + blast * (30 + sd * 60);
          let y = 0.3 + myLift * (6 + sd * (CIRCLE_Y - 14)) + Math.sin(t * 3 + sd * 20) * myLift;
          y += blast * (sd - 0.3) * 18 - blast * blast * 8;
          r = Math.max(0.5, r);
          dPos[i * 3] = Math.cos(ang) * r;
          dPos[i * 3 + 1] = Math.max(0.2, y);
          dPos[i * 3 + 2] = Math.sin(ang) * r;
          dA[i] = dFade * (0.35 + myLift * 0.65);
        }
        dGeo.attributes.position.needsUpdate = true;
        dGeo.attributes.aAlpha.needsUpdate = true;
      }


      // ---- 8. runes, dragons, glitter, seal, lens
      runes.forEach((R, i) => {
        const o = orbs[i];
        const lit = smooth(1.1 + i * 0.14, 1.6 + i * 0.14, t);
        const dive = smooth(3.35 + i * 0.05, 4.0 + i * 0.05, t); // fly into the core on charge
        const bob = Math.sin(t * 2.2 + i * 1.3) * 0.8;
        const guard = smooth(4.9, 5.7, t) * (1 - smooth(9.4, 10.6, t)); // reborn from the impact as giant guardians
        if (guard > 0.001) {
          const ga = (i / 5) * TAU + (t - 4.9) * 0.32 + Math.PI * 0.5;
          const gr = 44 * (0.4 + 0.6 * easeOut((t - 4.9) / 1.2));
          R.sp.position.set(Math.cos(ga) * gr, 30 + Math.sin(t * 1.3 + i * 1.7) * 2.5, Math.sin(ga) * gr - 6);
          const gs = 17 * (0.5 + 0.5 * easeOut((t - 4.9) / 0.9)) * (1 + Math.sin(t * 4 + i) * 0.04);
          R.sp.scale.set(gs, gs, 1);
          R.mat.opacity = guard * 0.75;
        } else {
          R.sp.position.set(o.s.position.x * (1 - dive), CIRCLE_Y - 7 + bob + dive * 6.4, o.s.position.z * (1 - dive));
          const sc = (7.5 + Math.sin(t * 3 + i) * 0.4) * (1 - dive * 0.85) * (0.6 + 0.4 * lit);
          R.sp.scale.set(sc, sc, 1);
          R.mat.opacity = lit * (1 - smooth(3.9, 4.1, t)) * 0.95;
        }
        R.sp.visible = R.mat.opacity > 0.002;
      });
      if (!signature) once('runes', t, 4.0, () => events.push('runes'));

      dragonMat.uniforms.uPixelRatio.value = pixelRatio;
      let anyDragon = false;
      for (let i = 0; i < DRAG; i += 1) {
        const h = ti - DRAGON_START - i * 0.08;
        const fade = 1 - smooth(DRAGON_LEN, DRAGON_LEN + 0.35, h);
        for (let k = 0; k < DP; k += 1) {
          const u = Math.min(1, Math.max(0, (h - k * 0.011) / DRAGON_LEN));
          const e = u * u * (3 - 2 * u);
          dragonPoint(i, e, v);
          const j = (i * DP + k) * 3;
          dgPos[j] = v.x; dgPos[j + 1] = v.y; dgPos[j + 2] = v.z;
          const on = h - k * 0.011 > 0 ? 1 : 0;
          dgA[i * DP + k] = on * fade * Math.pow(1 - k / DP, 1.3) * (0.75 + 0.25 * Math.sin(t * 30 + k));
        }
        if (h > 0 && fade > 0) anyDragon = true;
        if (!signature) once(`dragon${i}`, t, 4.5 + DRAGON_START + i * 0.08 + DRAGON_LEN, () => events.push(`dragon${i}`));
      }
      dragons.visible = anyDragon;
      if (anyDragon) { dgGeo.attributes.position.needsUpdate = true; dgGeo.attributes.aAlpha.needsUpdate = true; }

      if (!signature) updateCarousel(t, camera ? camera.position : shot.pos, pixelRatio);
      else carousel.visible = false;
      if (signature) {
        const strikes = signature.update({ t, ti, dt, pixelRatio, origin: sigOrigin, camera });
        if (strikes) { if (!signature) shake = Math.max(shake, 0.35); events.push('strike'); }
      }
      glitterMat.uniforms.uT.value = t;
      glitterMat.uniforms.uPixelRatio.value = pixelRatio;
      glitterMat.uniforms.uAlpha.value = smooth(5.2, 6.6, t) * (1 - smooth(11.8, 13.0, t));
      glitter.visible = glitterMat.uniforms.uAlpha.value > 0.002;
      once('seal', t, 12.15, () => events.push('seal'));

      lens.i0 = appear * (0.55 + charge * 0.6) * (ti > 0 ? Math.max(0.1, Math.exp(-ti * 1.3)) : 1) * fadeOut * (1 - sigDim) + seal * 0.35;
      lens.r0 = 30 * (1 - 0.7 * seal);
      lens.i1 = (ti > 0 ? Math.exp(-ti * 1.6) * 0.9 : (t > 4.1 ? 0.5 : 0)) + seal * seal * 1.2 * fadeOut;
      lens.streak = 1 + charge * 0.5 + (ti > 0 ? Math.exp(-ti * 1.6) * 1.4 : 0) + boltFlicker * 0.5;
      atmos.contrast = 1 + smooth(0.5, 3.6, t) * 0.1 * (ti > 0 ? Math.exp(-ti) : 1);
      atmos.saturation = ti > 1.5 ? 1 + smooth(1.5, 3.5, ti) * 0.12 * (1 - smooth(10, 12.5, t)) : 1;

      // ---- 9. the whole valley and sky answer the spell
      valleyBeams.forEach((B, i) => {
        const rise = 1.6 + (B.order / VALLEY) * 1.6; // a summoning wave around the valley while the circle is drawn
        const lt = t - rise;
        const fade = 1 - smooth(9.6, 11.6, t);
        B.m.visible = lt > 0 && fade > 0;
        const kick = ti > 0 ? 1 + Math.exp(-ti * 2.5) * 1.2 : 1 + charge * 0.6;
        B.fm.opacity = lt > 0 ? Math.min(1, lt * 2) * 0.7 * fade * kick * 0.6 : 0;
        if (!B.m.visible) return;
        const h = easeOut(lt / 0.6) * 140;
        const w = (0.7 + Math.exp(-lt * 5) * 1.4) * (ti > 0 ? 1 + Math.exp(-ti * 3) * 0.8 : 1);
        B.m.scale.set(w, h, w);
        B.m.material.uniforms.uTime.value = t;
        B.m.material.uniforms.uLen.value = h;
        B.m.material.uniforms.uAlpha.value = Math.min(1, lt * 3) * fade * (0.55 + 0.45 * Math.min(1, kick - 0.4));
      });
      const gateA = smooth(2.2, 3.6, t) * (1 - smooth(10.0, 12.0, t));
      gate.visible = gateA > 0.001;
      gateMat.uniforms.uReveal.value = easeOut((t - 2.2) / 1.8);
      gateMat.uniforms.uIntensity.value = (1 - sigDim) * gateA * (0.5 + charge * 0.2 + (ti > 0 ? Math.exp(-ti * 1.5) * 0.35 : 0));
      gateMat.uniforms.uTime.value = t;
      gate.rotation.z -= dt * (0.02 + charge * 0.12);
      const vr1 = ti > 0 ? easeOut(ti / 2.6) * 185 : 0;
      const vr2 = t > 6.4 ? easeOut((t - 6.4) / 2.6) * 185 : 0;
      valleyRingMat.uniforms.uR.value = vr1;
      valleyRingMat.uniforms.uAlpha.value = ti > 0 ? 1 - smooth(0.6, 2.8, ti) : 0;
      valleyRingMat.uniforms.uR2.value = vr2;
      valleyRingMat.uniforms.uA2.value = t > 6.4 ? 0.8 * (1 - smooth(6.9, 9.2, t)) : 0;
      valleyRing.visible = (ti > 0 && ti < 2.9) || (t > 6.4 && t < 9.3);
      // ---- 11. shard nova, snowflake crystals, sky shock-ring, lanterns
      shardMat.uniforms.uTi.value = Math.max(0, ti);
      shardMat.uniforms.uA.value = ti > 0 ? 1 - smooth(1.8, 3.0, ti) : 0;
      shards.visible = ti > 0 && ti < 3.0;
      for (const f of flakes) {
        const u = f.userData;
        const ft = ti - u.delay;
        f.visible = ft > 0 && ft < 3.6;
        if (!f.visible) continue;
        const k = easeOut(Math.min(1, ft / 2.2));
        const d = 4 + u.dist * k;
        f.position.set(Math.cos(u.a) * d, TREE_TOP + Math.sin(u.a) * d * 0.75 + 1.5, Math.sin(u.a * 2.0) * 3);
        f.scale.setScalar(u.size * (0.3 + 0.7 * k) * (1 + 0.08 * Math.sin(ft * 9)));
        f.material.rotation = u.a + ft * u.spin;
        f.material.opacity = 0.85 * smooth(0.0, 0.18, ft) * (1 - smooth(1.8, 3.5, ft));
      }
      skyRingMat.uniforms.uR.value = ti > 0 ? CIRCLE_R + easeOut(ti / 2.4) * 200 : 0;
      skyRingMat.uniforms.uAlpha.value = ti > 0 ? 0.75 * smooth(0.0, 0.12, ti) * (1 - smooth(0.8, 2.6, ti)) : 0;
      skyRingMat.uniforms.uR2.value = ti > 0.25 ? CIRCLE_R + easeOut((ti - 0.25) / 2.8) * 150 : 0;
      skyRingMat.uniforms.uA2.value = ti > 0.25 ? 0.5 * (1 - smooth(0.9, 3.0, ti)) : 0;
      skyRing.visible = ti > 0 && ti < 3.1;
      lanternMat.uniforms.uT.value = Math.max(0, t - 5.0);
      lanternMat.uniforms.uPixelRatio.value = pixelRatio;
      lanternMat.uniforms.uA.value = smooth(5.0, 6.0, t) * (1 - smooth(11.6, 13.0, t));
      lanterns.visible = lanternMat.uniforms.uA.value > 0.002;
      once('meteors', t, 6.6, () => events.push('meteors'));

      const summon = smooth(0.3, 2.8, t);
      const dawn = smooth(4.5, 6.2, t);
      const skyK = Math.max(summon, dawn) * (1 - smooth(10.2, 12.8, t));
      skyOut.k = skyK * 0.9;
      skyOut.top.copy(SKY_SUMMON.top).lerp(SKY_DAWN.top, dawn);
      skyOut.horizon.copy(SKY_SUMMON.horizon).lerp(SKY_DAWN.horizon, dawn);
      skyOut.low.copy(SKY_SUMMON.low).lerp(SKY_DAWN.low, dawn);
      skyOut.mid.copy(SKY_SUMMON.mid).lerp(SKY_DAWN.mid, dawn);
      skyOut.high.copy(SKY_SUMMON.high).lerp(SKY_DAWN.high, dawn);
      skyOut.boost = skyK * (1.0 + charge * 1.4 + (ti > 0 ? Math.exp(-ti * 1.2) * 1.2 : 0) - dawn * 0.25);
      skyOut.finale = skyK * Math.max(charge * 0.6, ti > 0 ? Math.exp(-ti * 1.0) * 0.8 : 0);
      atmos.sky = skyOut;
      atmos.env = Math.max(summon * 0.45 + charge * 0.6, ti > 0 ? 0.7 + Math.exp(-ti * 1.5) * 0.3 : 0) * (1 - smooth(10.5, 12.8, t));

      // ---- 10. valley floor circuitry + heaven's rain
      const floorR = t < 4.5 ? smooth(2.0, 4.4, t) * 34 : 34 + easeOut(ti / 3.2) * 170;
      floorMat.uniforms.uR.value = floorR;
      floorMat.uniforms.uT.value = t;
      floorMat.uniforms.uHot.value = ti > 0 ? Math.exp(-ti * 1.2) : charge;
      floorMat.uniforms.uA.value = smooth(2.0, 2.8, t) * (1 - smooth(10.2, 12.4, t));
      floor.visible = floorMat.uniforms.uA.value > 0.002;
      rainMat.uniforms.uT.value = t;
      rainMat.uniforms.uA.value = smooth(4.7, 5.4, t) * (1 - smooth(9.0, 11.0, t));
      rain.visible = rainMat.uniforms.uA.value > 0.002;
      // ---- 7. screen-space punch + atmosphere
      const second = t - 6.4; // smaller ripple when the words lock in
      screenFx.on = t < SPELL_DURATION - 0.2 ? 1 : 0;
      screenFx.desat = smooth(0.5, 3.6, t) * 0.18 * (ti > 0 ? Math.exp(-ti * 3) : 1);
      screenFx.speedLines = smooth(3.2, 4.0, t) * (ti > 0 ? Math.exp(-ti * 5) : 1);
      screenFx.zoomBlur = charge * 0.08 + (t > 4.05 && ti < 0 ? 0.18 : 0) + (ti > 0 ? Math.exp(-ti * 5) * 0.4 : 0);
      // lightning flashes punch the dark charge phase, but stay polite on top of the already-bright impact
      const boltK = boltFlicker * (ti > 0 && ti < 1.8 ? 0.3 : 1);
      screenFx.aberr = charge * 0.004 + (ti > 0 ? Math.exp(-ti * 3) * 0.02 : 0) + boltK * 0.004;
      screenFx.shockR = ti > 0 ? easeOut(ti / 1.3) * 1.7 : (second > 0 ? easeOut(second / 1.1) * 1.4 : 0);
      screenFx.shockAmp = ti > 0 && ti < 1.5 ? 0.045 * (1 - smooth(0.1, 1.4, ti)) : (second > 0 && second < 1.2 ? 0.018 * (1 - smooth(0.1, 1.1, second)) : 0);
      screenFx.flash = (ti > 0 ? Math.exp(-ti * 8) * 0.12 : 0) + boltK * 0.1 + (second > 0 ? Math.exp(-second * 6) * 0.07 : 0);
      screenFx.invert = ti > 0 && ti < 0.012 ? 0.5 : 0;
      if (signature) {
        // romantic modes: no speed lines, zoom smear, negative flash or heavy chroma — just a soft glow on impact
        screenFx.speedLines = 0; screenFx.zoomBlur = 0; screenFx.invert = 0; screenFx.desat = 0;
        screenFx.aberr *= 0.15; screenFx.shockAmp *= 0.25; screenFx.flash *= 0.45;
      }
      atmos.exposure = 1 - smooth(0.5, 3.6, t) * 0.14 * (ti > 0 ? Math.exp(-ti * 2.5) : 1) + boltK * 0.22 + (ti > 0 ? Math.exp(-ti * 3) * 0.08 : 0);
      atmos.bloom = -charge * 0.25 - (ti > 0 ? Math.exp(-ti * 1.8) * 0.55 : 0);
      atmos.wind = smooth(1.0, 3.5, t) * (1 - smooth(6, 9, t)) * 1.2;

      if (t > SPELL_DURATION) {
        active = false;
        root.visible = false;
        shake = 0;
        screenFx.on = 0;
        atmos.exposure = 1; atmos.bloom = 0; atmos.wind = 0; atmos.contrast = 1; atmos.saturation = 1; atmos.env = 0; atmos.sky = null;
      }
      if (signature) {
        for (const o of HIDDEN) o.visible = false;
        if (signature.fx) signature.fx({ t, ti, lens, screenFx, atmos });
        signature.screen(t, ti, modeScreen);
      }
      return events;
    },
    // world positions handy for the scene's fireworks choreography
    circleY: CIRCLE_Y,
    treeTop: TREE_TOP,
    getTextAnchor: () => textGroup.position,
    /** photos for the finale carousel (gallery items with a src) */
    setPhotos(items, { anisotropy } = {}) {
      if (anisotropy) maxAniso = anisotropy;
      photoList = (items || []).filter((it) => it && it.src).slice(0, 24);
      assignCardPhotos();
    },
    elements: EL,
    mode: M,
    getPalette: () => EL.map((e) => e.hex),
    /** interactive: tap while the ultimate plays (signature modes bloom their own icons) */
    tap: (point) => { if (active && signature && signature.tap) signature.tap(point); },
    audio,
    fireworks,
  };
}
