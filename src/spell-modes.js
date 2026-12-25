import * as THREE from 'three';
import { createModeGallery } from './spell-gallery.js';
import { createWorldPiece, createImpact } from './spell-world.js';
import { createShowpiece } from './spell-showpiece.js';
import { createFlourish, createTapBursts } from './spell-flourish.js';
import { createMagicCircle } from './spell-circle.js';

/**
 * Arcane Scrolls · Skill modes for the heaven-fall ultimate.
 *
 * Every mode re-skins the whole cinematic (sigils, element colours, sky, beam, the words the sparks spell
 * out, the fireworks) and adds one signature set-piece that only that mode has:
 *
 *   five     Five Elements  — the original: five-element circle, five dragons
 *   frost    Frost Crown  — a Frozen-style snowflake blooms across the valley floor; a blizzard vortex feeds the circle
 *   starfall Starfall  — a meteor storm rains on the valley, each strike blooming on the snow
 *   phoenix  Fire Phoenix  — a colossal phoenix of fire forms over the tree and beats its wings, shedding embers
 *   galaxy   Galaxy Orbit  — a spiral galaxy is born in the sky and turns above the valley
 *   heart    Heart Vow  — a giant beating heart gathers from stardust while rose petals rain
 */
const TAU = Math.PI * 2;
const C = (hex) => new THREE.Color(hex);
const sky = (top, horizon, low, mid, high) => ({ top: C(top), horizon: C(horizon), low: C(low), mid: C(mid), high: C(high) });
const els = (list) => list.map(([ch, color]) => ({ ch, color, hex: parseInt(color.slice(1), 16) }));

export const SPELL_MODES = [
  {
    id: 'five', name: 'Five Elements', title: ['FIVE', 'ELEMENTS'], en: "FIVE ELEMENTS · HEAVEN'S CHRISTMAS",
    desc: 'Five-element magic circle descends from the sky with five circling dragons',
    elements: els([['FIRE', '#ff5a48'], ['EARTH', '#ffb64a'], ['GOLD', '#ffe48a'], ['WATER', '#5cc8ff'], ['WOOD', '#6dff9e']]),
    runeChars: ['WOOD', 'FIRE', 'EARTH', 'GOLD', 'WATER'],
    runeText: 'FIVE ELEMENTS · WOOD · FIRE · EARTH · GOLD · WATER · ',
    core: 'yinyang',
    tints: { outer: 0xffe2a6, pent: 0xffffff, core: 0xfff4d8, halo: 0xffcf8a, beam: [0xfff1d6, 0xffb860, 0x8fd8ff], gate: 0xbfa6ff, ground: 0x9fdcff, text: 0xffc878 },
    lens: [1.0, 0.82, 0.52],
    summon: sky(0x120630, 0x4a1a6e, 0xffb64a, 0xff5a48, 0x9a52ff),
    dawn: sky(0x0c1446, 0x7a3a6a, 0x3fd98a, 0x3a8fe0, 0xc0569a),
    text: ['Merry Christmas', 'WINTER WONDERLAND'],
    textCols: [[1.0, 0.84, 0.5], [0.62, 0.92, 1.0], [1.0, 0.55, 0.7]],
    signature: null,
  },
  {
    id: 'frost', name: 'Frost Crown', title: ['FROST', 'CROWN'], en: "FROST CROWN · WINTER'S EMBRACE",
    desc: 'A blizzard vortex feeds the circle as a crown of ice crystals rises from the snow',
    elements: els([['ICE', '#8fe6ff'], ['FROST', '#d8ecff'], ['SNOW', '#ffffff'], ['PRISM', '#b69cff'], ['CHILL', '#4f9dff']]),
    runeText: 'ETERNAL WINTER · CRYSTAL FROST · SILENT SNOW · ',
    core: 'snowflake',
    tints: { outer: 0xcdeeff, pent: 0xeef8ff, core: 0xe8f6ff, halo: 0x9fd8ff, beam: [0xf0fbff, 0x7fd0ff, 0xb49cff], gate: 0x9fc8ff, ground: 0xbfeaff, text: 0x9fdcff },
    lens: [0.7, 0.88, 1.0],
    summon: sky(0x050f2c, 0x163e6e, 0x8ae8ff, 0x4a8aff, 0xc8b8ff),
    dawn: sky(0x081840, 0x2e5c8e, 0x9ff0ff, 0x6ab0ff, 0xe0d8ff),
    text: ['Let It Snow', 'WINTER WONDER'],
    textCols: [[0.75, 0.93, 1.0], [0.85, 0.8, 1.0], [0.62, 0.86, 1.0]],
    signature: 'frost',
  },
  {
    id: 'starfall', name: 'Starfall Sky', title: ['STARFALL', 'SKY'], en: 'STARFALL · WISH UPON A STAR',
    desc: 'A meteor shower rains across the valley, blooming in gold across the snow',
    elements: els([['METEOR', '#ffb040'], ['STAR', '#fff0a0'], ['NOVA', '#ff7a3c'], ['ASTRAL', '#c58bff'], ['GLOW', '#ffe2c0']]),
    runeText: 'FALLING STARS · HEAVENLY LIGHT · WISH UPON A STAR · ',
    core: 'star',
    tints: { outer: 0xffe0a0, pent: 0xfff4d0, core: 0xfff2c0, halo: 0xffc070, beam: [0xfff6d0, 0xffa040, 0xc08aff], gate: 0xd0a0ff, ground: 0xffd8a0, text: 0xffcf7a },
    lens: [1.0, 0.78, 0.45],
    summon: sky(0x0a0620, 0x3a1a50, 0xffb040, 0xff6a3a, 0x8a5aff),
    dawn: sky(0x100a30, 0x5a2a5a, 0xffd070, 0xc070ff, 0xff8a5a),
    text: ['Wish Upon a Star', 'DREAMS COME TRUE'],
    textCols: [[1.0, 0.86, 0.45], [1.0, 0.62, 0.35], [0.82, 0.62, 1.0]],
    signature: 'starfall',
  },
  {
    id: 'phoenix', name: 'Flame Phoenix', title: ['FLAME', 'PHOENIX'], en: 'PHOENIX · REBORN IN FLAME',
    desc: 'A colossal phoenix of fire rises from the star and spreads blazing wings overhead',
    elements: els([['FLAME', '#ff4a2a'], ['BLAZE', '#ff8a2a'], ['PLUME', '#ffd060'], ['CREST', '#ff4a8a'], ['DAWN', '#fff0c0']]),
    runeText: 'REBORN IN FLAME · GOLDEN PLUMES · BLAZING SKY · ',
    core: 'sun',
    tints: { outer: 0xffc890, pent: 0xffe8d0, core: 0xfff0d0, halo: 0xff9a5a, beam: [0xfff0d0, 0xff6a2a, 0xff4a8a], gate: 0xff9ab0, ground: 0xffb080, text: 0xff9a5a },
    lens: [1.0, 0.6, 0.32],
    summon: sky(0x1a0410, 0x6a1a20, 0xff8a2a, 0xff3a2a, 0xff4a8a),
    dawn: sky(0x200a20, 0x8a3a3a, 0xffc060, 0xff6a4a, 0xff7ab0),
    text: ['Joy to the World', 'RISEN IN FLAME'],
    textCols: [[1.0, 0.96, 0.8], [1.0, 0.84, 0.52], [1.0, 0.9, 0.72]],   // white-hot gold so the words cut through the fire
    signature: 'phoenix',
  },
  {
    id: 'galaxy', name: 'Galaxy Orbit', title: ['GALAXY', 'ORBIT'], en: 'GALAXY · SILENT NIGHT',
    desc: 'A spiral galaxy is born overhead and slowly turns across the polar night',
    elements: els([['STAR', '#8ab8ff'], ['NEBULA', '#6af0e0'], ['MOON', '#e8e4ff'], ['ORBIT', '#c070ff'], ['COSMOS', '#ff8ad0']]),
    runeText: 'SPIRAL GALAXY · CELESTIAL ORBIT · SILENT NIGHT · ',
    core: 'spiral',
    tints: { outer: 0xc8d8ff, pent: 0xe8f0ff, core: 0xf0eaff, halo: 0x9ab0ff, beam: [0xf0f4ff, 0x6af0e0, 0xc070ff], gate: 0xc8a0ff, ground: 0xa8e8ff, text: 0xa8c0ff },
    lens: [0.72, 0.8, 1.0],
    summon: sky(0x020414, 0x0c1838, 0x2aa8a0, 0x3a4ad0, 0x8a3ad0),
    dawn: sky(0x02030f, 0x0e1236, 0x1e6a78, 0x2a3aa0, 0x7a2aa0),
    text: ['Silent Night', 'STARLIGHT ETERNAL'],
    textCols: [[0.72, 0.86, 1.0], [0.5, 1.0, 0.9], [0.9, 0.62, 1.0]],
    signature: 'galaxy',
  },
  {
    id: 'heart', name: 'Heart Oath', title: ['HEART', 'OATH'], en: 'HEART OATH · FOREVER YOURS',
    desc: 'Stardust gathers into a giant beating heart while rose petals drift through the air',
    elements: els([['LOVE', '#ff4f8a'], ['DEVOTION', '#ff8ab4'], ['HEART', '#ffd0e0'], ['VOW', '#ffc070'], ['FATE', '#c86aff']]),
    runeText: 'FOREVER YOURS · ONE HEART · ROSE PETALS · ETERNAL VOW · ',
    core: 'heart',
    tints: { outer: 0xffd0e0, pent: 0xfff0f4, core: 0xffe8ee, halo: 0xff8ab4, beam: [0xfff0f4, 0xff6a9a, 0xc86aff], gate: 0xff9ad0, ground: 0xffb8d8, text: 0xff8ab4 },
    lens: [1.0, 0.62, 0.78],
    summon: sky(0x1a0620, 0x5a1a4a, 0xff7ab0, 0xff4a7a, 0xc06aff),
    dawn: sky(0x1a0a30, 0x7a3a6a, 0xffa0c8, 0xff6a9a, 0xffc070),
    text: ['I Love You', 'FOREVER YOURS'],
    textCols: [[1.0, 0.62, 0.78], [1.0, 0.82, 0.6], [1.0, 0.42, 0.62]],
    signature: 'heart',
  },
];

export const getSpellMode = (id) => SPELL_MODES.find((m) => m.id === id) || SPELL_MODES[0];

// ------------------------------------------------------------------ emblem art for the circles' cores
export function drawEmblem(g, kind, r, fill = 'rgba(255,246,220,0.95)') {
  g.save();
  g.fillStyle = fill;
  g.strokeStyle = fill;
  if (kind === 'snowflake') {
    g.lineCap = 'round';
    for (let k = 0; k < 6; k += 1) {
      g.save(); g.rotate((k * TAU) / 6);
      g.lineWidth = r * 0.1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); g.stroke();
      g.lineWidth = r * 0.07;
      [[0.36, 0.26], [0.62, 0.22], [0.84, 0.14]].forEach(([y, w]) => {
        g.beginPath(); g.moveTo(0, -r * y); g.lineTo(-r * w, -r * (y + w * 0.9)); g.moveTo(0, -r * y); g.lineTo(r * w, -r * (y + w * 0.9)); g.stroke();
      });
      g.restore();
    }
    g.beginPath();
    for (let k = 0; k <= 6; k += 1) { const a = (k * TAU) / 6; g[k ? 'lineTo' : 'moveTo'](Math.sin(a) * r * 0.22, -Math.cos(a) * r * 0.22); }
    g.fill();
  } else if (kind === 'star') {
    g.beginPath();
    for (let k = 0; k < 10; k += 1) {
      const a = (k / 10) * TAU; const rr = k % 2 ? r * 0.42 : r;
      g[k ? 'lineTo' : 'moveTo'](Math.sin(a) * rr, -Math.cos(a) * rr);
    }
    g.closePath(); g.fill();
    // four thin glints between the points
    g.lineWidth = r * 0.03;
    for (let k = 0; k < 5; k += 1) { const a = ((k + 0.5) / 5) * TAU; g.beginPath(); g.moveTo(Math.sin(a) * r * 0.5, -Math.cos(a) * r * 0.5); g.lineTo(Math.sin(a) * r * 0.86, -Math.cos(a) * r * 0.86); g.stroke(); }
  } else if (kind === 'sun') {
    // a phoenix sun: a disc wreathed in curling flame tongues
    g.beginPath(); g.arc(0, 0, r * 0.42, 0, TAU); g.fill();
    for (let k = 0; k < 12; k += 1) {
      g.save(); g.rotate((k / 12) * TAU);
      g.beginPath();
      g.moveTo(-r * 0.12, -r * 0.48);
      g.quadraticCurveTo(-r * 0.2, -r * 0.8, r * 0.04, -r * (k % 2 ? 0.86 : 1.0));
      g.quadraticCurveTo(r * 0.02, -r * 0.7, r * 0.12, -r * 0.48);
      g.closePath(); g.fill();
      g.restore();
    }
  } else if (kind === 'spiral') {
    g.lineCap = 'round';
    for (let arm = 0; arm < 2; arm += 1) {
      g.lineWidth = r * 0.09;
      g.beginPath();
      for (let k = 0; k <= 80; k += 1) {
        const u = k / 80; const rr = r * 0.12 + u * r * 0.88; const a = arm * Math.PI + u * 3.6;
        g[k ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.stroke();
    }
    g.beginPath(); g.arc(0, 0, r * 0.2, 0, TAU); g.fill();
  } else if (kind === 'heart') {
    g.beginPath();
    for (let k = 0; k <= 120; k += 1) {
      const t = (k / 120) * TAU;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      g[k ? 'lineTo' : 'moveTo']((x / 17) * r, (-y / 17) * r + r * 0.08);
    }
    g.closePath(); g.fill();
  }
  g.restore();
}

// ------------------------------------------------------------------ signature choreographies
// Each non-classic mode replaces the whole five-elements build-up (comets, sky sigil, beam, dragons…)
// with its own: a different charge, a different thing that strikes the tree at 4.5s, a different aftermath
// and its own camera. Only the shared beats stay: the impact flash/dome, the words, and the photo carousel.
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const easeIn = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * u; };
const easeOutBack = (x) => { const c = 1.9; const u = Math.min(1, Math.max(0, x)) - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
const gauss = () => { let u = 0; for (let i = 0; i < 4; i += 1) u += Math.random(); return (u - 2) / 0.58; };
const BASE = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false };
const noCull = (o) => { o.frustumCulled = false; o.userData.noCull = true; return o; };
const IMPACT = 4.5;
const TOP = new THREE.Vector3(0, 12.2, 0);

function pointsMesh(n, attrs, material, order = 11) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(attrs.position || new Float32Array(n * 3), 3));
  Object.entries(attrs).forEach(([k, a]) => { if (k !== 'position') geo.setAttribute(k, new THREE.BufferAttribute(a.array, a.size)); });
  const p = noCull(new THREE.Points(geo, material));
  p.renderOrder = order;
  return p;
}
const sprite = (glowTex, color, order = 12, map = null) => {
  const s = noCull(new THREE.Sprite(new THREE.SpriteMaterial({ ...BASE, map: map || glowTex, color, opacity: 0 })));
  s.renderOrder = order; s.visible = false; return s;
};
const show = (s, a) => { s.material.opacity = a; s.visible = a > 0.002; };
function canvasSprite(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); g.translate(size / 2, size / 2); draw(g, size / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// camera helper: a custom pose before the impact that hands over smoothly to the shared "words" shot
const _p = new THREE.Vector3();
const _q = new THREE.Vector3();
function steer(shot, t, pos, target, fov, handover = [4.9, 6.6]) {
  const k = smooth(handover[0], handover[1], t);
  _p.copy(pos).lerp(shot.pos, k); _q.copy(target).lerp(shot.target, k);
  shot.pos.copy(_p); shot.target.copy(_q);
  shot.fov = THREE.MathUtils.lerp(fov, shot.fov, k);
}
// a ground ring shader (shock fronts, fire rings, heartbeats) with its own colours
function groundWave(colA, colB, { width = 0.45, flicker = 0 } = {}) {
  const mat = new THREE.ShaderMaterial({
    ...BASE, side: THREE.DoubleSide,
    uniforms: { uR: { value: 0 }, uA: { value: 0 }, uT: { value: 0 }, uA1: { value: new THREE.Color(colA) }, uB1: { value: new THREE.Color(colB) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      uniform float uR, uA, uT; uniform vec3 uA1, uB1; varying vec2 vP;
      void main() {
        float d = length(vP);
        float ang = atan(vP.y, vP.x);
        float fl = 1.0 + ${flicker.toFixed(2)} * (sin(ang * 23.0 + uT * 9.0) * 0.5 + sin(ang * 57.0 - uT * 13.0) * 0.5);
        float ring = exp(-pow((d - uR) * ${width.toFixed(2)}, 2.0)) * fl;
        float wake = smoothstep(uR, uR * 0.6, d) * smoothstep(uR * 0.3, uR * 0.6, d) * 0.25;
        vec3 col = mix(uA1, uB1, smoothstep(0.0, 1.0, d / max(uR, 1.0)));
        float a = (ring + wake) * uA;
        gl_FragColor = vec4(min(col * a * 1.3, vec3(1.0)), 1.0);
      }`,
  });
  const m = noCull(new THREE.Mesh(new THREE.RingGeometry(0.5, 200, 180, 1), mat));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.35; m.renderOrder = 7; m.visible = false;
  return { m, mat };
}

// =====================================================================================================
// ❄ Frost Crown — a blizzard condenses into a colossal ice crystal that shatters on the star:
//   frost races over the valley floor, a crown of ice spires bursts out of the snow
// =====================================================================================================
function frostSignature({ root, glowTex }) {
  const group = new THREE.Group();
  root.add(group);
  // --- blizzard vortex feeding the crystal
  const SN = 3200;
  const seed = new Float32Array(SN * 4);
  for (let i = 0; i < SN; i += 1) { seed[i * 4] = Math.random(); seed[i * 4 + 1] = Math.random(); seed[i * 4 + 2] = Math.random(); seed[i * 4 + 3] = Math.random(); }
  const snowMat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uT: { value: 0 }, uTi: { value: -1 }, uA: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uT, uTi, uPixelRatio; varying float vA;
      void main() {
        float pull = smoothstep(0.3, 4.2, uT);
        float h = mod(aSeed.z + uT * (0.08 + aSeed.w * 0.12) * (0.5 + pull), 1.0);
        float y = h * 34.0;
        // a funnel that narrows toward the crystal 26m up
        float r = mix(48.0 + aSeed.x * 40.0, 3.0 + aSeed.x * 7.0 + abs(y - 26.0) * 0.55, pull);
        if (uTi > 0.0) r += (1.0 - exp(-uTi * 1.6)) * (60.0 + aSeed.y * 60.0);
        float a = aSeed.y * 6.28318 + uT * (0.5 + 11.0 / (r + 3.0)) * (0.8 + aSeed.z * 0.4);
        vec4 mv = modelViewMatrix * vec4(cos(a) * r, y, sin(a) * r, 1.0);
        gl_Position = projectionMatrix * mv;
        vA = smoothstep(0.0, 0.1, h) * smoothstep(1.0, 0.85, h) * (0.4 + aSeed.w * 0.6);
        gl_PointSize = clamp((0.3 + aSeed.w * 0.45) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.0, 9.0);
      }`,
    fragmentShader: 'uniform float uA; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * uA; if (a < 0.004) discard; gl_FragColor = vec4(vec3(0.8, 0.93, 1.0) * a * 1.3, a); }',
  });
  const snow = pointsMesh(SN, { aSeed: { array: seed, size: 4 } }, snowMat, 9);
  group.add(snow);
  // --- the great crystal: a hexagonal bipyramid of ice with a light growing inside it
  const crystalGeo = new THREE.LatheGeometry([new THREE.Vector2(0, -1), new THREE.Vector2(0.62, -0.18), new THREE.Vector2(0.62, 0.18), new THREE.Vector2(0, 1)], 6);
  const crystalMat = new THREE.ShaderMaterial({
    ...BASE, side: THREE.DoubleSide,
    uniforms: { uA: { value: 0 }, uGlow: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); vY = position.y; gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: /* glsl */`
      uniform float uA, uGlow, uT; varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        float f = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 1.4);
        vec3 col = mix(vec3(0.08, 0.3, 0.7), vec3(0.7, 0.92, 1.0), f) * (0.35 + f * 0.9);
        col += vec3(0.75, 0.9, 1.0) * uGlow * (1.0 - abs(vY)) * 0.9;
        col += vec3(0.6, 0.85, 1.0) * exp(-pow((vY - sin(uT * 2.0) * 0.8) * 6.0, 2.0)) * 0.35;
        gl_FragColor = vec4(min(col * uA, vec3(1.2)), 1.0);
      }`,
  });
  const crystal = noCull(new THREE.Mesh(crystalGeo, crystalMat));
  crystal.renderOrder = 11; crystal.visible = false;
  group.add(crystal);
  const crystalHalo = sprite(glowTex, 0x9fdcff, 10);
  group.add(crystalHalo);
  // --- frost spreading over the snowfield after the shatter
  const frostMat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uR: { value: 0 }, uA: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      uniform float uR, uA, uT; varying vec2 vP;
      float h(float n) { return fract(sin(n * 91.7) * 43758.5); }
      void main() {
        float d = length(vP);
        if (d > uR + 3.0) discard;
        float ang = atan(vP.y, vP.x);
        // branching radial cracks + crystalline rings
        float k = 0.0;
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float n = 9.0 + fi * 8.0;
          float w = abs(fract(ang / 6.28318 * n + h(floor(d / (9.0 - fi * 2.0)) + fi * 7.0) * 0.35) - 0.5) * 6.28318 / n * d;
          k += exp(-w * w * (3.0 + fi * 2.0)) * (1.0 - fi * 0.25);
        }
        float rings = exp(-pow(fract(d / 11.0) - 0.5, 2.0) * 300.0) * 0.35;
        float front = exp(-pow((d - uR) * 0.35, 2.0));
        float body = smoothstep(uR, uR - 10.0, d) * smoothstep(190.0, 60.0, d);
        vec3 col = vec3(0.45, 0.78, 1.0) * (k * 0.7 + rings) * body + vec3(0.85, 0.96, 1.0) * front * 1.2 + vec3(0.12, 0.28, 0.5) * body * 0.35;
        gl_FragColor = vec4(min(col * uA, vec3(1.0)), 1.0);
      }`,
  });
  const frost = noCull(new THREE.Mesh(new THREE.CircleGeometry(200, 160), frostMat));
  frost.rotation.x = -Math.PI / 2; frost.position.y = 0.3; frost.renderOrder = 6; frost.visible = false;
  group.add(frost);
  const CRY = new THREE.Vector3(0, 27, 0);
  const cpos = new THREE.Vector3(0, 27, 0);
  return {
    focus: cpos,
    keep: ['shards', 'flakes', 'dome', 'flash', 'groundRing', 'valleyRing'],
    update({ t, ti, pixelRatio }) {
      snowMat.uniforms.uT.value = t; snowMat.uniforms.uTi.value = ti; snowMat.uniforms.uPixelRatio.value = pixelRatio;
      snowMat.uniforms.uA.value = smooth(0.2, 1.2, t) * (ti > 0 ? 1 - smooth(0.4, 1.6, ti) : 1);
      snow.visible = snowMat.uniforms.uA.value > 0.002;
      // crystal: forms 1.2→3.6, trembles and blazes 3.6→4.2, plunges into the star 4.2→4.5, shatters
      const grow = easeOutBack((t - 1.2) / 2.2);
      const charge = smooth(3.4, 4.3, t);
      const drop = easeIn((t - 4.15) / 0.35);
      crystal.visible = t > 1.2 && ti < 0;
      if (ti > 0) cpos.copy(TOP);
      if (crystal.visible) {
        cpos.copy(CRY).lerp(TOP, drop);
        cpos.x += (Math.random() - 0.5) * charge * 0.5; cpos.z += (Math.random() - 0.5) * charge * 0.5;
        crystal.position.copy(cpos);
        crystal.scale.set(5.6 * grow, 11.5 * grow * (1 - drop * 0.3), 5.6 * grow);
        crystal.rotation.y = t * (0.4 + charge * 3);
        crystalMat.uniforms.uA.value = smooth(1.2, 1.8, t);
        crystalMat.uniforms.uGlow.value = 0.15 + charge * 1.1;
        crystalMat.uniforms.uT.value = t;
      }
      crystalHalo.position.copy(cpos);
      crystalHalo.scale.setScalar(26 + charge * 26);
      show(crystalHalo, crystal.visible ? 0.12 + charge * 0.3 : 0);
      // frost floor
      frostMat.uniforms.uR.value = ti > 0 ? 6 + easeOut(ti / 2.6) * 175 : 0;
      frostMat.uniforms.uA.value = ti > 0 ? smooth(0, 0.15, ti) * (1 - smooth(11.2, 12.8, t)) * 0.55 : 0;
      frostMat.uniforms.uT.value = t;
      frost.visible = ti > 0 && frostMat.uniforms.uA.value > 0.002;
    },
    fx({ t, ti, lens }) {
      if (crystal.visible) { lens.p0.copy(cpos); lens.i0 = 0.25 + smooth(3.4, 4.3, t) * 0.6; } else lens.i0 = 0;
    },
    shot(t, shot) {
      // low among the snowdrifts, circling and looking up into the storm at the crystal
      const a = 0.95 - t * 0.17;
      const r = 27 + t * 1.5;
      steer(shot, t, _p.set(Math.sin(a) * r, 2.6 + t * 0.9, Math.cos(a) * r), _q.set(0, 17 + Math.min(t, 4) * 2, 0), 66);
    },
  };
}

// =====================================================================================================
// ☄ Starfall — a constellation is drawn star by star across the sky, collapses into one blazing meteor
//   that crashes onto the tree; then the whole sky falls in a meteor storm, each strike blooming on the snow
// =====================================================================================================
function starfallSignature({ root, glowTex, elements }) {
  const group = new THREE.Group();
  root.add(group);
  // --- the constellation: a great five-pointed star of ten stars, high over the valley
  const C = new THREE.Vector3(0, 50, -46);
  const R = 22;
  const starPts = Array.from({ length: 10 }, (_, k) => {
    const a = (k / 10) * TAU; const rr = k % 2 ? R * 0.42 : R;
    return new THREE.Vector3(C.x + Math.sin(a) * rr, C.y + Math.cos(a) * rr, C.z + (k % 2 ? 4 : 0));
  });
  const stars = starPts.map((p, k) => { const s = sprite(glowTex, k % 2 ? 0xffd890 : 0xfff6dc, 11); s.position.copy(p); group.add(s); return s; });
  const DOTS = 70;                                          // dotted, glowing strokes between the stars
  const lnPos = new Float32Array(10 * DOTS * 3);
  const lnA = new Float32Array(10 * DOTS);
  const lnCol = new Float32Array(10 * DOTS * 3).fill(1);
  for (let i = 0; i < 10 * DOTS; i += 1) { lnCol[i * 3 + 1] = 0.88; lnCol[i * 3 + 2] = 0.62; }
  // --- the great meteor: head + a fat particle tail
  const head = sprite(glowTex, 0xfff0c8, 14);
  const headCore = sprite(glowTex, 0xffffff, 15);
  group.add(head, headCore);
  const GT = 90;
  const gtPos = new Float32Array(GT * 3);
  const gtA = new Float32Array(GT);
  const gtCol = new Float32Array(GT * 3);
  for (let i = 0; i < GT; i += 1) { const c = new THREE.Color().setHSL(0.08 + (i / GT) * 0.06, 1, 0.65 - (i / GT) * 0.2); gtCol[i * 3] = c.r; gtCol[i * 3 + 1] = c.g; gtCol[i * 3 + 2] = c.b; }
  const trailMat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uPixelRatio: { value: 1 }, uSize: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec3 aColor; attribute float aAlpha; uniform float uPixelRatio, uSize; varying vec3 vC; varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        vC = aColor; vA = aAlpha;
        gl_PointSize = clamp((0.9 + aAlpha * 3.4) * uSize * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.0, 64.0);
      }`,
    fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; if (a < 0.004) discard; gl_FragColor = vec4(vC * a * 1.6 + vec3(exp(-d * 12.0)) * a * 0.5, a); }',
  });
  const lineMat = trailMat.clone();
  lineMat.uniforms.uSize.value = 0.55;
  const lines = pointsMesh(10 * DOTS, { position: lnPos, aColor: { array: lnCol, size: 3 }, aAlpha: { array: lnA, size: 1 } }, lineMat, 10);
  group.add(lines);
  const bigTrailMat = trailMat.clone();
  bigTrailMat.uniforms.uSize.value = 3.2;
  const bigTrail = pointsMesh(GT, { position: gtPos, aColor: { array: gtCol, size: 3 }, aAlpha: { array: gtA, size: 1 } }, bigTrailMat, 13);
  group.add(bigTrail);
  const meteorPath = (u, out) => {
    // from the constellation's heart, a long arc down onto the star at the tree top
    const e = easeIn(u);
    out.copy(C).lerp(TOP, e);
    out.x += Math.sin(u * Math.PI) * 26;
    out.y += Math.sin(u * Math.PI) * 6;
    return out;
  };
  // --- the meteor storm after the crash
  const M = 84;
  const meteors = [];
  for (let i = 0; i < M; i += 1) {
    const storm = i < 22;                                      // the first 22 fall together right after the crash
    const a = Math.PI + (Math.random() - 0.5) * 2.6;
    const ea = a + (Math.random() - 0.5) * 0.9;
    const er = 30 + Math.pow(Math.random(), 0.7) * 150;
    meteors.push({
      start: new THREE.Vector3(Math.sin(a) * 130 + (Math.random() - 0.5) * 60, 85 + Math.random() * 35, Math.cos(a) * 120),
      end: new THREE.Vector3(Math.sin(ea) * er, 0.4, Math.min(8, Math.cos(ea) * er)),
      t0: storm ? 4.7 + i * 0.045 : 5.6 + (i - 22) * 0.085 + Math.random() * 0.15,
      dur: storm ? 0.7 + Math.random() * 0.3 : 0.95 + Math.random() * 0.5,
      col: new THREE.Color(elements[i % 5].hex).lerp(new THREE.Color(0xffffff), 0.35),
    });
  }
  const TR = 30;
  const trPos = new Float32Array(M * TR * 3);
  const trCol = new Float32Array(M * TR * 3);
  const trA = new Float32Array(M * TR);
  const trails = pointsMesh(M * TR, { position: trPos, aColor: { array: trCol, size: 3 }, aAlpha: { array: trA, size: 1 } }, trailMat, 10);
  group.add(trails);
  const heads = meteors.map((m) => { const s = sprite(glowTex, m.col, 11); group.add(s); return s; });
  const blooms = meteors.map((m) => { const s = sprite(glowTex, m.col, 11); group.add(s); return s; });
  const ringGeo = new THREE.RingGeometry(0.86, 1, 64);
  const rings = meteors.map((m) => {
    const r = noCull(new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ ...BASE, color: m.col, opacity: 0, side: THREE.DoubleSide })));
    r.rotation.x = -Math.PI / 2; r.renderOrder = 7; r.visible = false; group.add(r); return r;
  });
  const crater = groundWave(0xffe0a0, 0xff7a3c, { width: 0.3 });
  group.add(crater.m);
  const hp = new THREE.Vector3();
  const fcs = new THREE.Vector3().copy(C);
  const tmp = new THREE.Vector3();
  const centre = new THREE.Vector3();
  return {
    focus: fcs,
    keep: ['glitter', 'dome', 'flash', 'groundRing', 'skyRing'],
    update({ t, ti, pixelRatio }) {
      trailMat.uniforms.uPixelRatio.value = pixelRatio;
      bigTrailMat.uniforms.uPixelRatio.value = pixelRatio;
      // constellation: stars ignite one by one, lines are drawn between them, then all collapse inward
      const collapse = easeIn((t - 2.9) / 0.6);
      const constA = t < 3.5 ? 1 : 0;
      centre.copy(C);
      starPts.forEach((p, k) => {
        const on = smooth(0.4 + k * 0.2, 0.6 + k * 0.2, t) * constA;
        tmp.copy(p).lerp(centre, collapse);
        stars[k].position.copy(tmp);
        stars[k].scale.setScalar((9 + (k % 2 ? 0 : 6)) * (1 + 0.25 * Math.sin(t * 7 + k)) * (1 + collapse * 1.2) * (1 + (1 - smooth(0.4 + k * 0.2, 0.7 + k * 0.2, t)) * 1.5));
        show(stars[k], on);
        const nxt = starPts[(k + 1) % 10];
        const draw = smooth(0.7 + k * 0.2, 1.2 + k * 0.2, t) * constA;
        _p.copy(nxt).lerp(centre, collapse);
        for (let d = 0; d < DOTS; d += 1) {
          const u = d / (DOTS - 1);
          _p2.copy(tmp).lerp(_p, u).toArray(lnPos, (k * DOTS + d) * 3);
          lnA[k * DOTS + d] = u <= draw ? (1 - collapse) * (0.55 + 0.45 * Math.sin(u * 30 - t * 6)) : 0;
        }
      });
      lines.geometry.attributes.position.needsUpdate = true;
      lines.geometry.attributes.aAlpha.needsUpdate = true;
      lines.visible = t < 3.5;
      lineMat.uniforms.uPixelRatio.value = pixelRatio;
      // the great meteor: 3.45 → 4.5
      const u = (t - 3.45) / 1.05;
      const falling = u > 0 && u < 1;
      if (falling) meteorPath(u, hp);
      fcs.copy(falling ? hp : (t < 3.45 ? C : TOP));
      head.position.copy(hp); headCore.position.copy(hp);
      head.scale.setScalar(24 + u * 30); headCore.scale.setScalar(9 + u * 8);
      show(head, falling ? 0.9 : 0); show(headCore, falling ? 0.9 : 0);
      for (let i = 0; i < GT; i += 1) {
        const uq = u - (i / GT) * 0.5;
        if (!falling || uq < 0) { gtA[i] = 0; continue; }
        meteorPath(uq, tmp);
        tmp.x += (Math.random() - 0.5) * 0.6 * (i / GT) * 3; tmp.y += (Math.random() - 0.5) * 0.6 * (i / GT) * 3;
        tmp.toArray(gtPos, i * 3);
        const f = 1 - i / GT;
        gtA[i] = f * f;
      }
      bigTrail.geometry.attributes.position.needsUpdate = true;
      bigTrail.geometry.attributes.aAlpha.needsUpdate = true;
      bigTrail.visible = falling;
      // crash crater wave
      crater.mat.uniforms.uR.value = ti > 0 ? easeOut(ti / 2.2) * 120 : 0;
      crater.mat.uniforms.uA.value = ti > 0 ? 1 - smooth(0.6, 2.4, ti) : 0;
      crater.m.visible = ti > 0 && ti < 2.5;
      // the storm
      let strikesNow = 0;
      const fade = 1 - smooth(11.8, 13.0, t);
      const e = (x) => x * x * (0.4 + 0.6 * x);
      meteors.forEach((m, i) => {
        const mu = (t - m.t0) / m.dur;
        const flying = mu > 0 && mu < 1;
        const k = Math.min(1, mu * 5) * fade;
        for (let q = 0; q < TR; q += 1) {
          const j = i * TR + q;
          const uq = mu - (q / TR) * 0.42;
          if (!flying || uq < 0) { trA[j] = 0; continue; }
          tmp.lerpVectors(m.start, m.end, e(uq)).toArray(trPos, j * 3);
          const f = 1 - q / TR;
          trA[j] = f * f * k;
          const w = q < 3 ? 1 : 0;
          trCol[j * 3] = m.col.r + (1 - m.col.r) * w; trCol[j * 3 + 1] = m.col.g + (1 - m.col.g) * w; trCol[j * 3 + 2] = m.col.b + (1 - m.col.b) * w;
        }
        if (flying) { heads[i].position.lerpVectors(m.start, m.end, e(mu)); heads[i].scale.setScalar(12 + mu * 8); }
        show(heads[i], flying ? 0.8 * k : 0);
        const b = t - (m.t0 + m.dur);
        const hit = b > 0 && b < 1.6;
        if (hit && b < 1 / 30) strikesNow += 1;
        blooms[i].position.set(m.end.x, 2.5, m.end.z);
        blooms[i].scale.setScalar(6 + easeOut(b / 0.5) * 22);
        show(blooms[i], hit ? 0.75 * Math.exp(-b * 3.2) * fade : 0);
        rings[i].visible = hit;
        if (hit) { rings[i].position.set(m.end.x, 0.5, m.end.z); rings[i].scale.setScalar(1 + easeOut(b / 1.4) * 16); rings[i].material.opacity = 0.6 * (1 - smooth(0.2, 1.5, b)) * fade; }
      });
      trails.geometry.attributes.position.needsUpdate = true;
      trails.geometry.attributes.aColor.needsUpdate = true;
      trails.geometry.attributes.aAlpha.needsUpdate = true;
      return strikesNow;
    },
    fx({ t, lens }) {
      if (t < 3.45) { lens.p0.copy(C); lens.i0 = smooth(0.5, 2.5, t) * 0.5; } else if (t < 4.5) { lens.p0.copy(hp); lens.i0 = 0.9; } else lens.i0 = 0;
    },
    shot(t, shot) {
      // gaze up at the constellation, then ride the meteor down onto the tree
      const follow = smooth(3.4, 4.4, t);
      _p.set(8 - t * 1.2, 4 + follow * 3, 46 - follow * 4);
      _q.set(0, 40, -30).lerp(_p2.copy(hp.lengthSq() ? hp : C), follow * 0.85);
      steer(shot, t, _p, _q, 70 - follow * 6);
    },
  };
}
const _p2 = new THREE.Vector3();

// =====================================================================================================
// 🔥 Fire Phoenix — a fire tornado spirals up round the tree and feeds a newborn sun; the sun plunges into the
//   star, a ring of flame races over the snow, and a colossal phoenix unfolds from the blaze
// =====================================================================================================
function phoenixSignature({ root, glowTex }) {
  // --- fire tornado
  const FN = 3600;
  const fs = new Float32Array(FN * 4);
  for (let i = 0; i < FN; i += 1) { fs[i * 4] = Math.random(); fs[i * 4 + 1] = Math.random(); fs[i * 4 + 2] = Math.random(); fs[i * 4 + 3] = Math.random(); }
  const fireMat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uT: { value: 0 }, uTi: { value: -1 }, uA: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uT, uTi, uPixelRatio; varying float vA; varying vec3 vC;
      void main() {
        float h = mod(aSeed.x + uT * (0.35 + aSeed.y * 0.25), 1.0);
        float y = h * 32.0;
        float r = 2.5 + h * 10.0 + aSeed.z * 2.5;
        if (uTi > 0.0) r += (1.0 - exp(-uTi * 2.0)) * (40.0 + aSeed.w * 40.0);
        float a = aSeed.w * 6.28318 + uT * (4.0 + aSeed.z * 2.0) - h * 7.0;
        vec4 mv = modelViewMatrix * vec4(cos(a) * r, y, sin(a) * r, 1.0);
        gl_Position = projectionMatrix * mv;
        vC = mix(vec3(1.0, 0.92, 0.6), mix(vec3(1.0, 0.45, 0.12), vec3(0.9, 0.12, 0.2), smoothstep(0.5, 1.0, h)), smoothstep(0.0, 0.45, h));
        vA = smoothstep(0.0, 0.08, h) * smoothstep(1.0, 0.6, h) * (0.6 + 0.4 * sin(uT * 20.0 + aSeed.x * 60.0));
        gl_PointSize = clamp((0.7 + aSeed.z * 0.9) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.0, 18.0);
      }`,
    fragmentShader: 'uniform float uA; varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * uA; if (a < 0.004) discard; gl_FragColor = vec4(vC * a * 1.5, a); }',
  });
  const tornado = pointsMesh(FN, { aSeed: { array: fs, size: 4 } }, fireMat, 10);
  root.add(tornado);
  // --- the newborn sun
  const sunTex = canvasSprite(512, (g, R) => {
    const grad = g.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 0.95);
    grad.addColorStop(0, '#fff6d8'); grad.addColorStop(0.45, '#ffb040'); grad.addColorStop(1, 'rgba(255,60,20,0)');
    drawEmblem(g, 'sun', R * 0.9, grad);
  });
  const sun = sprite(glowTex, 0xffffff, 13, sunTex);
  const sunGlow = sprite(glowTex, 0xff7a2a, 12);
  root.add(sun, sunGlow);
  const SUN = new THREE.Vector3(0, 30, 0);
  const sp = new THREE.Vector3();
  // --- ring of flame on the snow
  const fireRing = groundWave(0xffe08a, 0xff3a1a, { width: 0.32, flicker: 0.45 });
  const fireRing2 = groundWave(0xffb060, 0xff2a4a, { width: 0.5, flicker: 0.6 });
  root.add(fireRing.m, fireRing2.m);
  // --- the phoenix
  const pts = [];
  const push = (x, y, z, part, u, b) => pts.push([x, y, z, part, u, b]);
  for (let i = 0; i < 700; i += 1) {
    const v = Math.random(); const y = -7 + v * 16;
    const rad = (v < 0.75 ? 1.9 * Math.sin((v / 0.75) * Math.PI) + 0.4 : 0.9) * Math.sqrt(Math.random());
    const a = Math.random() * TAU;
    push(Math.cos(a) * rad, y + (v > 0.75 ? Math.sin((v - 0.75) * 6) * 1.5 : 0), Math.sin(a) * rad * 0.7 + (v > 0.8 ? (v - 0.8) * 6 : 0), 0, v, 0);
  }
  for (let c = 0; c < 3; c += 1) for (let i = 0; i < 90; i += 1) { const u = i / 90; push((c - 1) * u * 2.2, 9 + u * 5 + Math.sin(u * 3) * 1.2, -u * 4 - c * 0.4, 0, 1, 0); }
  for (const s of [-1, 1]) {
    const F = 24;
    for (let f = 0; f < F; f += 1) {
      const b = f / (F - 1);
      const bx = s * (1.8 + b * 36); const by = 4 + Math.sin(b * Math.PI * 0.75) * 12 - b * b * 4;
      const len = 5 + Math.sin(b * Math.PI * 0.9) * 15 + b * 4;
      const dx = s * (0.25 + b * 0.55); const dy = -1; const dl = Math.hypot(dx, dy);
      for (let i = 0; i < 110; i += 1) {
        const u = i / 109; const w = Math.sin(u * Math.PI) * 0.9; const off = (Math.random() - 0.5) * w;
        push(bx + (dx / dl) * len * u + off * 0.6, by + (dy / dl) * len * u + off * 0.3, (Math.random() - 0.5) * 0.8 - b * 3, s < 0 ? 1 : 2, u, b);
      }
    }
    for (let i = 0; i < 260; i += 1) { const b = Math.random(); push(s * (1.8 + b * 36), 4 + Math.sin(b * Math.PI * 0.75) * 12 - b * b * 4 + (Math.random() - 0.5) * 0.6, -b * 3, s < 0 ? 1 : 2, 0, b); }
  }
  for (let j = 0; j < 7; j += 1) {
    const sx = (j - 3) / 3;
    for (let i = 0; i < 170; i += 1) { const u = i / 169; push(sx * u * 13 + (Math.random() - 0.5) * 0.5, -7 - u * 26, -u * 6 + (Math.random() - 0.5) * 0.5, 3, u, sx); }
    for (let i = 0; i < 40; i += 1) { const a = Math.random() * TAU; const r = Math.sqrt(Math.random()) * 1.4; push(sx * 13 + Math.cos(a) * r, -33 + Math.sin(a) * r, -6, 3, 1, sx); }
  }
  const n = pts.length;
  const pos = new Float32Array(n * 3); const info = new Float32Array(n * 4); const rnd = new Float32Array(n * 4);
  pts.forEach(([x, y, z, part, u, b], i) => {
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    info[i * 4] = part; info[i * 4 + 1] = u; info[i * 4 + 2] = b; info[i * 4 + 3] = Math.random() < 0.14 ? 1 : 0;
    rnd[i * 4] = Math.random(); rnd[i * 4 + 1] = Math.random(); rnd[i * 4 + 2] = Math.random(); rnd[i * 4 + 3] = Math.random();
  });
  const birdMat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uT: { value: 0 }, uForm: { value: 0 }, uGone: { value: 0 }, uA: { value: 0 }, uPixelRatio: { value: 1 }, uOrigin: { value: TOP.clone() } },
    vertexShader: /* glsl */`
      attribute vec4 aInfo; attribute vec4 aRnd;
      uniform float uT, uForm, uGone, uPixelRatio; uniform vec3 uOrigin;
      varying vec3 vCol; varying float vA;
      vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
      void main() {
        vec3 p = position;
        float part = aInfo.x, u = aInfo.y, b = aInfo.z, ember = aInfo.w;
        float flap = sin(uT * 2.3) * 0.42 + 0.08;
        if (part > 0.5 && part < 2.5) {
          float s = part < 1.5 ? -1.0 : 1.0;
          vec2 pivot = vec2(s * 1.8, 4.0);
          p.xy = pivot + rot(p.xy - pivot, -s * flap * (0.4 + b * 0.8));
          p.z += sin(uT * 2.3 - b * 2.0) * b * 3.0;
        }
        if (part > 2.5) { p.x += sin(uT * 1.6 + u * 4.0 + b) * u * 3.2; p.z += cos(uT * 1.3 + u * 3.0) * u * 2.0; }
        float drop = ember * mod(uT * (1.5 + aRnd.x * 2.0) + aRnd.y * 8.0, 9.0);
        p.y -= drop; p.x += sin(uT * 2.0 + aRnd.z * 20.0) * drop * 0.25;
        float k = smoothstep(0.0, 1.0, clamp((uForm - aRnd.x * 0.45) / 0.55, 0.0, 1.0));
        vec3 world = (modelMatrix * vec4(p, 1.0)).xyz;
        vec3 from = uOrigin + vec3(sin(aRnd.y * 40.0), aRnd.z, cos(aRnd.y * 40.0)) * 3.0;
        vec3 w = mix(from, world, k);
        w += vec3((aRnd.y - 0.5) * 30.0, 12.0 + aRnd.z * 18.0, (aRnd.w - 0.5) * 20.0) * uGone * uGone;
        vec4 mv = viewMatrix * vec4(w, 1.0);
        gl_Position = projectionMatrix * mv;
        vec3 gold = vec3(1.0, 0.82, 0.42), fire = vec3(1.0, 0.36, 0.12), rose = vec3(1.0, 0.28, 0.5);
        vec3 c = part < 0.5 ? mix(vec3(1.0, 0.92, 0.7), gold, u * 0.5)
               : part < 2.5 ? mix(mix(gold, fire, smoothstep(0.1, 0.6, u)), rose, smoothstep(0.55, 1.0, u) * (0.4 + b * 0.6))
               : mix(fire, rose, u);
        c = mix(c, vec3(1.0, 0.7, 0.3), ember * 0.6);
        vCol = c;
        vA = (0.65 + 0.35 * sin(uT * (9.0 + aRnd.x * 9.0) + aRnd.w * 50.0)) * (ember > 0.5 ? 1.0 - drop / 9.0 : 1.0) * mix(0.55, 1.0, k) * (1.0 - uGone);
        gl_PointSize = clamp((0.85 + aRnd.w * 0.7 + (part < 0.5 ? 0.4 : 0.0)) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.0, 14.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uA; varying vec3 vCol; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vA * uA;
        if (a < 0.004) discard;
        gl_FragColor = vec4(min(vCol * a * 2.7 + vec3(exp(-d * 14.0)) * a * 0.6, vec3(1.4)), a);
      }`,
  });
  const bird = pointsMesh(n, { position: pos, aInfo: { array: info, size: 4 }, aRnd: { array: rnd, size: 4 } }, birdMat, 13);
  bird.position.set(0, 29, -12);
  bird.scale.setScalar(0.95);
  root.add(bird);
  const birdGlow = sprite(glowTex, 0xff7a3a, 12);
  birdGlow.position.set(0, 30, -11);
  birdGlow.scale.set(60, 44, 1);
  root.add(birdGlow);
  const perch = new THREE.Vector3(0, 41, -22);   // perched high above the words, crowning the photo wings
  const fp = new THREE.Vector3(); const fpPrev = new THREE.Vector3();
  const flightAt = (u, out) => {
    // a great swooping loop behind the tree: up out of the star, round to the left and back, then home to the perch
    const a = u * TAU;
    out.set(-Math.sin(a) * 40, 30 + Math.sin(a * 0.5) * 12 + (1 - u) * -6 + u * 8, -14 - (1 - Math.cos(a)) * 16 - u * 6);
    return out;
  };
  return {
    bird,
    focus: sp,
    keep: ['dome', 'flash', 'groundRing', 'lanterns'],
    update({ t, ti, pixelRatio }) {
      fireMat.uniforms.uT.value = t; fireMat.uniforms.uTi.value = ti; fireMat.uniforms.uPixelRatio.value = pixelRatio;
      fireMat.uniforms.uA.value = smooth(0.2, 1.4, t) * (ti > 0 ? 1 - smooth(0.3, 1.4, ti) : 1);
      tornado.visible = fireMat.uniforms.uA.value > 0.002;
      // sun: kindles at 1.6, swells and pulses, then plunges into the star
      const grow = easeOutBack((t - 1.6) / 1.8);
      const pulse = 1 + Math.sin(t * (6 + smooth(3, 4.4, t) * 14)) * 0.06 * smooth(2.5, 4.3, t);
      const drop = easeIn((t - 4.05) / 0.45);
      sp.copy(SUN).lerp(TOP, drop);
      sun.position.copy(sp); sunGlow.position.copy(sp);
      sun.scale.setScalar(14 * grow * pulse * (1 - drop * 0.4));
      sun.material.rotation = t * 0.8;
      sunGlow.scale.setScalar(42 * grow * pulse);
      const sunA = t > 1.6 && ti < 0 ? smooth(1.6, 2.2, t) : 0;
      show(sun, sunA * 0.95); show(sunGlow, sunA * (0.35 + smooth(3, 4.4, t) * 0.3));
      // flame rings
      fireRing.mat.uniforms.uT.value = t; fireRing2.mat.uniforms.uT.value = t;
      fireRing.mat.uniforms.uR.value = ti > 0 ? easeOut(ti / 2.4) * 150 : 0;
      fireRing.mat.uniforms.uA.value = ti > 0 ? 1 - smooth(1.0, 2.8, ti) : 0;
      fireRing.m.visible = ti > 0 && ti < 2.9;
      fireRing2.mat.uniforms.uR.value = ti > 0.35 ? easeOut((ti - 0.35) / 2.8) * 110 : 0;
      fireRing2.mat.uniforms.uA.value = ti > 0.35 ? 0.8 * (1 - smooth(1.2, 3.2, ti)) : 0;
      fireRing2.m.visible = ti > 0.35 && ti < 3.3;
      // phoenix
      birdMat.uniforms.uT.value = t; birdMat.uniforms.uPixelRatio.value = pixelRatio;
      birdMat.uniforms.uForm.value = ti > 0.15 ? (ti - 0.15) / 1.6 : 0;
      birdMat.uniforms.uGone.value = smooth(10.6, 12.8, t);
      birdMat.uniforms.uA.value = ti > 0.15 ? smooth(0.15, 0.5, ti) * (1 - 0.35 * smooth(1.2, 2.2, ti)) : 0;   // softer once the words are up
      bird.visible = birdMat.uniforms.uA.value > 0.002 && t < 13;
      // the swoop: ti 0.9 → 3.9 a full loop, easing into the perch facing the camera
      const fu = (ti - 0.9) / 3.0;
      if (fu > 0 && fu < 1) {
        const e = fu < 0.5 ? 2 * fu * fu : 1 - Math.pow(-2 * fu + 2, 2) / 2;
        flightAt(e, fp); flightAt(Math.max(0, e - 0.01), fpPrev);
        const blend = smooth(0.0, 0.08, fu) * (1 - smooth(0.88, 1.0, fu));
        bird.position.lerpVectors(perch, fp, blend);
        const yaw = Math.atan2(fp.x - fpPrev.x, fp.z - fpPrev.z);
        bird.rotation.set(0, yaw * blend, -Math.sin(e * TAU) * 0.45 * blend);
        bird.userData.flying = blend;
        bird.scale.setScalar(0.8 - blend * 0.3);
      } else {
        bird.scale.setScalar(0.8);
        bird.position.copy(perch); bird.rotation.set(0, 0, 0);
        bird.userData.flying = ti > 0.2 && ti < 0.9 ? 0.5 : (ti > 3.9 && t < 11 ? 0.12 : 0);
      }
      birdMat.uniforms.uOrigin.value.copy(TOP);
      birdGlow.position.copy(bird.position).add(_p.set(0, 1, 1));
      show(birdGlow, (1 - (bird.userData.flying || 0) * 0.85) * 0.38 * smooth(1.0, 2.2, ti) * (1 - smooth(10.4, 12, t)) * (0.85 + 0.15 * Math.sin(t * 4.6)));
    },
    fx({ t, lens }) {
      if (sun.visible) { lens.p0.copy(sp); lens.i0 = 0.35 + smooth(3, 4.4, t) * 0.55; } else lens.i0 = 0;
    },
    shot(t, shot) {
      // start close in the heat of the tornado, rise with it to face the newborn sun
      const rise = smooth(0.0, 4.2, t);
      const a = -0.5 + t * 0.12;
      const r = 20 + rise * 16;
      steer(shot, t, _p.set(Math.sin(a) * r, 2.2 + rise * 9, Math.cos(a) * r), _q.set(0, 10 + rise * 18, 0), 72 - rise * 6);
    },
  };
}

// =====================================================================================================
// 🌌 Galaxy Orbit — the world goes dark; starlight is drawn up out of the snow into a black hole that forms in the
//   sky, it collapses, a lance of light strikes the star, and a spiral galaxy is born overhead
// =====================================================================================================
function galaxySignature({ root, glowTex }) {
  let holeR = 0;
  const S = new THREE.Vector3(0, 56, -62);                 // where the galaxy is born
  const H = new THREE.Vector3(0, 38, -26);                 // where the black hole forms (closer, so it fills the frame)
  const TILT = new THREE.Euler(1.18, 0, 0.18);
  // --- starlight ascension
  const AN = 2600;
  const as = new Float32Array(AN * 4);
  const ap = new Float32Array(AN * 3);
  for (let i = 0; i < AN; i += 1) {
    const a = Math.random() * TAU; const r = 12 + Math.sqrt(Math.random()) * 80;
    ap[i * 3] = Math.cos(a) * r; ap[i * 3 + 1] = 0.5; ap[i * 3 + 2] = Math.sin(a) * r;
    as[i * 4] = 0.2 + Math.random() * 2.6; as[i * 4 + 1] = 1.0 + Math.random() * 0.9; as[i * 4 + 2] = Math.random(); as[i * 4 + 3] = Math.random();
  }
  const ascMat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uT: { value: 0 }, uS: { value: H.clone() }, uA: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uT, uPixelRatio; uniform vec3 uS; varying float vA; varying vec3 vC;
      void main() {
        float u = clamp((uT - aSeed.x) / aSeed.y, 0.0, 1.0);
        float e = u * u * (3.0 - 2.0 * u);
        vec3 p = mix(position, uS, e);
        // drift up in a lazy curl before being drawn in
        p.y += sin(u * 3.14159) * 10.0;
        p.x += sin(u * 6.0 + aSeed.z * 20.0) * (1.0 - u) * 4.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vA = (u > 0.0 && u < 1.0 ? 1.0 : 0.0) * smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.85, u);
        vC = mix(vec3(0.6, 0.8, 1.0), vec3(0.9, 0.7, 1.0), aSeed.w);
        gl_PointSize = clamp((1.0 + aSeed.w * 1.2) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.5, 12.0);
      }`,
    fragmentShader: 'uniform float uA; varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * uA; if (a < 0.004) discard; gl_FragColor = vec4(vC * a * 2.4, a); }',
  });
  const ascend = pointsMesh(AN, { position: ap, aSeed: { array: as, size: 4 } }, ascMat, 10);
  root.add(ascend);
  // --- black hole: accretion disk + dark core + photon ring
  const holeFrame = new THREE.Group();
  holeFrame.position.copy(H); holeFrame.rotation.set(1.25, 0, 0.22); holeFrame.scale.setScalar(1.35);
  root.add(holeFrame);
  const DN = 2800;
  const ds = new Float32Array(DN * 4);
  for (let i = 0; i < DN; i += 1) { ds[i * 4] = 3.5 + Math.pow(Math.random(), 1.6) * 16; ds[i * 4 + 1] = Math.random() * TAU; ds[i * 4 + 2] = gauss() * 0.4; ds[i * 4 + 3] = Math.random(); }
  const diskMat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uT: { value: 0 }, uScale: { value: 0 }, uA: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uT, uScale, uPixelRatio; varying float vA; varying vec3 vC;
      void main() {
        float r = aSeed.x * uScale;
        float a = aSeed.y + uT * 9.0 / (aSeed.x + 1.0);
        vec4 mv = modelViewMatrix * vec4(cos(a) * r, aSeed.z * uScale, sin(a) * r, 1.0);
        gl_Position = projectionMatrix * mv;
        float hot = smoothstep(14.0, 3.5, aSeed.x);
        vC = mix(vec3(0.55, 0.35, 1.0), vec3(1.0, 0.85, 0.6), hot);
        vA = (0.6 + hot * 0.9) * (0.7 + 0.3 * sin(a * 3.0 + aSeed.w * 30.0));
        gl_PointSize = clamp((0.9 + aSeed.w * 1.2) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.0, 10.0);
      }`,
    fragmentShader: 'uniform float uA; varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * uA; if (a < 0.004) discard; gl_FragColor = vec4(vC * a * 1.8, a); }',
  });
  const disk = pointsMesh(DN, { aSeed: { array: ds, size: 4 } }, diskMat, 9);
  holeFrame.add(disk);
  const coreTex = canvasSprite(256, (g, R) => {
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, R);
    // a luminous galactic heart (romantic, not a black void)
    grad.addColorStop(0, 'rgba(255,250,255,1)'); grad.addColorStop(0.18, 'rgba(255,225,250,0.85)'); grad.addColorStop(0.45, 'rgba(190,150,255,0.35)'); grad.addColorStop(1, 'rgba(120,90,255,0)');
    g.fillStyle = grad; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
  });
  const ringTex = canvasSprite(256, (g, R) => {
    g.strokeStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 14; g.lineWidth = 6;
    g.beginPath(); g.arc(0, 0, R * 0.62, 0, TAU); g.stroke();
  });
  const core = noCull(new THREE.Sprite(new THREE.SpriteMaterial({ map: coreTex, transparent: true, depthWrite: false, opacity: 0, fog: false, blending: THREE.AdditiveBlending, toneMapped: false })));
  core.renderOrder = 10; core.position.copy(H); core.visible = false;
  const photon = sprite(glowTex, 0xffe6c0, 11, ringTex); photon.position.copy(H);
  const holeGlow = sprite(glowTex, 0x8a6aff, 8); holeGlow.position.copy(H);
  root.add(core, photon, holeGlow);
  // --- lance of light from the collapse onto the star
  const lanceMat = new THREE.MeshBasicMaterial({ ...BASE, color: 0xe8e0ff, opacity: 0 });
  const lanceLen = H.distanceTo(TOP);
  const lance = noCull(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, lanceLen, 12, 1, true), lanceMat));
  lance.position.copy(H).add(TOP).multiplyScalar(0.5);
  lance.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _p.copy(H).sub(TOP).normalize());
  lance.renderOrder = 14; lance.visible = false;
  root.add(lance);
  const bang = sprite(glowTex, 0xfff0ff, 15); bang.position.copy(H);
  root.add(bang);
  // --- the galaxy
  const n = 8000;
  const seed = new Float32Array(n * 4);
  const col = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i += 1) {
    const bulge = Math.random() < 0.16;
    const r = bulge ? Math.abs(gauss()) * 7 : 4 + Math.pow(Math.random(), 0.7) * 78;
    const arm = i % 2;
    const a = bulge ? Math.random() * TAU : arm * Math.PI + Math.log(r + 1) * 2.35 + gauss() * (0.28 + 6 / (r + 8));
    const y = gauss() * (bulge ? 2.6 : 1.4 * (1 - r / 95));
    seed[i * 4] = r; seed[i * 4 + 1] = a; seed[i * 4 + 2] = y; seed[i * 4 + 3] = Math.random();
    if (bulge || r < 10) c.setRGB(1.0, 0.86, 0.62);
    else {
      const k = Math.random();
      if (k < 0.06) c.setRGB(1.0, 0.42, 0.72);
      else if (k < 0.12) c.setRGB(1, 1, 1);
      else c.setRGB(0.3 + Math.random() * 0.2, 0.55 + Math.random() * 0.25, 1.0).lerp(new THREE.Color(0.85, 0.35, 1.0), Math.min(1, r / 70) * 0.85);
    }
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const galMat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uT: { value: 0 }, uGrow: { value: 0 }, uA: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; attribute vec3 aColor;
      uniform float uT, uGrow, uPixelRatio;
      varying vec3 vCol; varying float vA;
      void main() {
        float r = aSeed.x * mix(0.05, 1.0, uGrow);
        float a = aSeed.y + uT * (0.55 / (0.35 + aSeed.x / 22.0)) * 0.12 - (1.0 - uGrow) * 5.0;
        vec4 mv = modelViewMatrix * vec4(cos(a) * r, aSeed.z * uGrow, sin(a) * r, 1.0);
        gl_Position = projectionMatrix * mv;
        vCol = aColor;
        vA = (0.7 + 0.3 * sin(uT * (2.0 + aSeed.w * 5.0) + aSeed.w * 80.0)) * (aSeed.x < 10.0 ? 0.45 : 1.0);
        gl_PointSize = clamp((1.1 + aSeed.w * 1.6) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.5, 12.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uA; varying vec3 vCol; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vA * uA;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vCol * a * 2.6 + vec3(exp(-d * 12.0)) * a * 0.4, a);
      }`,
  });
  const galaxy = pointsMesh(n, { aSeed: { array: seed, size: 4 }, aColor: { array: col, size: 3 } }, galMat, 5);
  const holder = new THREE.Group();
  holder.position.copy(S); holder.rotation.copy(TILT);
  holder.add(galaxy);
  const galCore = sprite(glowTex, 0xffd8a8, 5);
  galCore.scale.set(44, 32, 1);
  holder.add(galCore);
  root.add(holder);
  return {
    focus: H,
    lensR: () => 0,                                   // no lens warp: the heart of the galaxy simply glows
    keep: ['dome', 'flash', 'groundRing'],
    update({ t, ti, pixelRatio }) {
      ascMat.uniforms.uT.value = t; ascMat.uniforms.uPixelRatio.value = pixelRatio;
      ascMat.uniforms.uA.value = t < 4.6 ? smooth(0.1, 0.6, t) : 0;
      ascend.visible = ascMat.uniforms.uA.value > 0.002;
      // black hole: 1.4 → 4.0 grows, 4.0 → 4.35 collapses
      const grow = easeOut((t - 1.4) / 2.4);
      const coll = easeIn((t - 4.0) / 0.35);
      const hs = grow * (1 - coll);
      holeR = t > 1.4 && t < 4.4 ? 12 * hs * 0.55 : 0;
      diskMat.uniforms.uT.value = t; diskMat.uniforms.uPixelRatio.value = pixelRatio;
      diskMat.uniforms.uScale.value = hs;
      diskMat.uniforms.uA.value = (t > 1.4 && t < 4.4) ? smooth(1.4, 2.0, t) * (1 + coll * 1.5) : 0;
      disk.visible = diskMat.uniforms.uA.value > 0.002;
      core.scale.setScalar(12 * hs); core.material.opacity = (t > 1.4 && t < 4.35) ? smooth(1.6, 2.2, t) : 0; core.visible = core.material.opacity > 0.002;
      photon.scale.setScalar(20 * hs); show(photon, (t > 1.4 && t < 4.35) ? smooth(1.8, 2.6, t) * 0.8 : 0);
      holeGlow.scale.setScalar(80 * Math.max(hs, 0.2)); show(holeGlow, (t > 1.4 && t < 4.4) ? smooth(1.4, 2.6, t) * (0.25 + coll * 0.5) : 0);
      // lance + big bang at the hole
      const lk = t > 4.3 && t < 4.75 ? Math.sin(((t - 4.3) / 0.45) * Math.PI) : 0;
      lanceMat.opacity = lk * 0.9; lance.visible = lk > 0.002;
      lance.scale.set(1 + lk * 1.5, 1, 1 + lk * 1.5);
      const bk = t > 4.35 ? Math.exp(-(t - 4.35) * 2.5) : 0;
      bang.scale.setScalar(20 + (1 - bk) * 90); show(bang, bk * 0.8);
      // galaxy
      galMat.uniforms.uT.value = t; galMat.uniforms.uPixelRatio.value = pixelRatio;
      galMat.uniforms.uGrow.value = t > 4.35 ? easeOut((t - 4.35) / 3.0) : 0;
      const a = (t > 4.35 ? smooth(4.35, 5.2, t) : 0) * (1 - smooth(11.6, 13.0, t));
      galMat.uniforms.uA.value = a;
      galaxy.visible = a > 0.002;
      show(galCore, a * 0.6 * (0.9 + 0.1 * Math.sin(t * 2)));
      holder.rotation.y = t * 0.03;
    },
    fx({ t, lens }) {
      if (t > 1.4 && t < 4.6) { lens.p0.copy(H); lens.i0 = smooth(1.6, 3.0, t) * 0.55 + (t > 4.0 ? 0.5 : 0); } else lens.i0 = 0;
    },
    shot(t, shot) {
      // from the snowfield, the gaze is drawn up with the starlight to the black hole, then down the lance
      const up = smooth(0.4, 3.0, t);
      const down = smooth(4.15, 4.6, t);
      _q.set(0, 12, 0).lerp(_p2.copy(H), up * (1 - down * 0.7));
      steer(shot, t, _p.set(-6 + t * 1.6, 3 + up * 2, 44), _q, 64 + up * 6);
    },
  };
}

// =====================================================================================================
// 💗 Heart Vow — rose petals spiral up round the tree as heart lanterns rise; two ribbons of light (yours and
//   mine) twine up and meet in the star; a giant heart gathers and beats, each beat a pink wave over the snow
// =====================================================================================================
function heartSignature({ root, glowTex }) {
  // --- petals spiralling up (before) and raining down (after)
  const petalFrag = /* glsl */`
    uniform float uA; varying vec3 vCol; varying float vRot; varying float vFlip; varying float vA;
    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float cs = cos(vRot), sn = sin(vRot);
      c = mat2(cs, -sn, sn, cs) * c;
      c.x /= vFlip;
      float d = length(c * vec2(1.25, 1.0) + vec2(0.0, c.x * c.x * 1.2 - 0.05));
      float a = smoothstep(0.36, 0.3, d) * vA * uA;
      if (a < 0.01) discard;
      gl_FragColor = vec4(vCol * (0.75 + 0.35 * smoothstep(0.3, -0.3, c.y)), a * 0.9);
    }`;
  const P = 900;
  const ps = new Float32Array(P * 4); const pc = new Float32Array(P * 3); const pp = new Float32Array(P * 3);
  const pink = [new THREE.Color(0xff5c8a), new THREE.Color(0xff9ab8), new THREE.Color(0xffd0dc), new THREE.Color(0xe83a6a)];
  for (let i = 0; i < P; i += 1) {
    const a = Math.random() * TAU; const r = Math.sqrt(Math.random()) * 70;
    pp[i * 3] = Math.cos(a) * r; pp[i * 3 + 1] = Math.random(); pp[i * 3 + 2] = Math.sin(a) * r - 6;
    ps[i * 4] = Math.random(); ps[i * 4 + 1] = Math.random(); ps[i * 4 + 2] = Math.random(); ps[i * 4 + 3] = Math.random();
    const cc = pink[i % 4]; pc[i * 3] = cc.r; pc[i * 3 + 1] = cc.g; pc[i * 3 + 2] = cc.b;
  }
  const petalBase = { transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.NormalBlending };
  const spiralMat = new THREE.ShaderMaterial({
    ...petalBase,
    uniforms: { uT: { value: 0 }, uTi: { value: -1 }, uA: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; attribute vec3 aColor; uniform float uT, uTi, uPixelRatio;
      varying vec3 vCol; varying float vRot; varying float vFlip; varying float vA;
      void main() {
        float h = mod(aSeed.x + uT * (0.12 + aSeed.y * 0.08), 1.0);
        float y = h * 30.0;
        float r = 5.0 + aSeed.z * 5.0 + y * 0.18;
        if (uTi > 0.0) r += (1.0 - exp(-uTi * 1.8)) * (30.0 + aSeed.w * 40.0);
        float a = aSeed.w * 6.28318 + uT * 1.6 - y * 0.18;
        vec4 mv = modelViewMatrix * vec4(cos(a) * r, y, sin(a) * r, 1.0);
        gl_Position = projectionMatrix * mv;
        vRot = uT * (1.0 + aSeed.w * 2.5) + aSeed.x * 6.28;
        vFlip = 0.35 + 0.65 * abs(sin(uT * (1.5 + aSeed.y * 2.0) + aSeed.z * 9.0));
        vCol = aColor;
        vA = smoothstep(0.0, 0.08, h) * smoothstep(1.0, 0.8, h);
        gl_PointSize = clamp((0.9 + aSeed.w * 0.8) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.5, 28.0);
      }`,
    fragmentShader: petalFrag,
  });
  const spiral = pointsMesh(P, { position: pp, aSeed: { array: ps, size: 4 }, aColor: { array: pc, size: 3 } }, spiralMat, 14);
  root.add(spiral);
  const rainMat = new THREE.ShaderMaterial({
    ...petalBase,
    uniforms: { uT: { value: 0 }, uA: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; attribute vec3 aColor; uniform float uT, uPixelRatio;
      varying vec3 vCol; varying float vRot; varying float vFlip; varying float vA;
      void main() {
        float H = 60.0;
        float y = H - mod(position.y * H + uT * (2.4 + aSeed.x * 2.2), H);
        vec3 p = vec3(position.x + sin(uT * 0.8 + aSeed.y * 30.0) * 3.0, y, position.z + cos(uT * 0.6 + aSeed.z * 30.0) * 3.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vRot = uT * (1.0 + aSeed.w * 2.5) + aSeed.x * 6.28;
        vFlip = 0.35 + 0.65 * abs(sin(uT * (1.5 + aSeed.y * 2.0) + aSeed.z * 9.0));
        vCol = aColor;
        vA = smoothstep(0.0, 4.0, y) * smoothstep(H, H - 8.0, y);
        gl_PointSize = clamp((0.9 + aSeed.w * 0.8) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.5, 28.0);
      }`,
    fragmentShader: petalFrag,
  });
  const petals = pointsMesh(P, { position: pp.slice(), aSeed: { array: ps.slice(), size: 4 }, aColor: { array: pc.slice(), size: 3 } }, rainMat, 14);
  root.add(petals);
  // --- heart lanterns rising from the whole valley
  const heartTex = canvasSprite(128, (g, R) => {
    g.shadowColor = '#ff6a9a'; g.shadowBlur = 16;
    drawEmblem(g, 'heart', R * 0.62, '#ffb8cc');
  });
  const lanterns = Array.from({ length: 40 }, (_, i) => {
    const s = sprite(glowTex, i % 3 ? 0xff8ab0 : 0xffd0dc, 12, heartTex);
    const a = (i / 40) * TAU + Math.random() * 0.2; const r = 14 + Math.random() * 46;
    s.userData = { x: Math.cos(a) * r, z: Math.sin(a) * r - 8, d: Math.random() * 2.5, v: 1.4 + Math.random() * 1.4, ph: Math.random() * TAU, sz: 1.6 + Math.random() * 1.6 };
    root.add(s); return s;
  });
  // --- twin ribbons of light that twine up and meet in the star
  const RB = 1600;
  const rbS = new Float32Array(RB * 4);
  for (let i = 0; i < RB; i += 1) { rbS[i * 4] = i % 2; rbS[i * 4 + 1] = Math.random(); rbS[i * 4 + 2] = Math.random(); rbS[i * 4 + 3] = Math.random(); }
  const ribbonMat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uT: { value: 0 }, uH: { value: 0 }, uMeet: { value: 0 }, uA: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uT, uH, uMeet, uPixelRatio; varying float vA; varying vec3 vC;
      void main() {
        float side = aSeed.x;
        float u = aSeed.y;                                // position along the ribbon
        float y = u * uH;
        float r = mix(9.0, 2.0, u) * (1.0 - uMeet);
        float a = side * 3.14159 + u * 11.0 + uT * 2.2;
        vec3 p = vec3(cos(a) * r, y, sin(a) * r) + vec3(aSeed.z - 0.5, aSeed.w - 0.5, aSeed.z - aSeed.w) * 0.6;
        p = mix(p, vec3(0.0, 12.2, 0.0), uMeet * (0.4 + 0.6 * u));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vC = side < 0.5 ? vec3(1.0, 0.3, 0.45) : vec3(1.0, 0.72, 0.85);
        vA = smoothstep(0.0, 0.05, u) * (0.55 + 0.45 * sin(u * 40.0 - uT * 8.0));
        gl_PointSize = clamp((0.7 + aSeed.z * 0.6) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.0, 14.0);
      }`,
    fragmentShader: 'uniform float uA; varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * uA; if (a < 0.004) discard; gl_FragColor = vec4(vC * a * 1.9 + vec3(exp(-d * 12.0)) * a * 0.4, a); }',
  });
  const ribbons = pointsMesh(RB, { aSeed: { array: rbS, size: 4 } }, ribbonMat, 13);
  root.add(ribbons);
  // --- the giant beating heart
  const n = 6500;
  const target = new Float32Array(n * 3); const rnd = new Float32Array(n * 4);
  for (let i = 0; i < n; i += 1) {
    const t = Math.random() * TAU; const shell = Math.random() < 0.68;
    const s = shell ? 0.93 + Math.random() * 0.07 : Math.sqrt(Math.random()) * 0.92;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    const depth = (Math.random() - 0.5) * 2 * Math.sqrt(Math.max(0, 1 - s * s * 0.9)) * 5;
    target[i * 3] = x * s * 1.3; target[i * 3 + 1] = (y + 2) * s * 1.3; target[i * 3 + 2] = depth * 1.2;
    rnd[i * 4] = Math.random(); rnd[i * 4 + 1] = Math.random(); rnd[i * 4 + 2] = shell ? 1 : 0; rnd[i * 4 + 3] = Math.random();
  }
  const heartMat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uT: { value: 0 }, uForm: { value: 0 }, uBeat: { value: 1 }, uGone: { value: 0 }, uA: { value: 0 }, uPixelRatio: { value: 1 }, uFrom: { value: new THREE.Vector3() } },
    vertexShader: /* glsl */`
      attribute vec4 aRnd;
      uniform float uT, uForm, uBeat, uGone, uPixelRatio; uniform vec3 uFrom;
      varying vec3 vCol; varying float vA;
      void main() {
        vec3 tgt = position * uBeat;
        // born out of the star at the tree top: sparks fly up and arrange themselves into the heart
        vec3 from = uFrom + vec3(sin(aRnd.x * 40.0), cos(aRnd.y * 30.0), sin(aRnd.w * 20.0)) * 2.0;
        float k = smoothstep(0.0, 1.0, clamp((uForm - aRnd.w * 0.5) / 0.5, 0.0, 1.0));
        float sw = (1.0 - k) * 4.0;
        vec3 d = tgt - from;
        d.xz = mat2(cos(sw), -sin(sw), sin(sw), cos(sw)) * d.xz;
        vec3 p = from + d * k;
        p += normalize(position + vec3(0.0, 0.0, 0.001)) * uGone * uGone * (30.0 + aRnd.w * 40.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.65 + 0.35 * sin(uT * (3.0 + aRnd.x * 6.0) + aRnd.y * 60.0);
        vec3 rim = mix(vec3(1.0, 0.3, 0.52), vec3(1.0, 0.66, 0.82), aRnd.y);
        vCol = aRnd.w > 0.93 ? vec3(1.0, 0.95, 0.9) : mix(vec3(1.0, 0.42, 0.6), rim, aRnd.z);
        vA = tw * (aRnd.z > 0.5 ? 1.0 : 0.16) * mix(0.5, 1.0, k) * (1.0 - uGone);   // crisp outline, airy interior so the words read
        gl_PointSize = clamp((0.8 + aRnd.w * 0.8) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.0, 12.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uA; varying vec3 vCol; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vA * uA;
        if (a < 0.004) discard;
        gl_FragColor = vec4(min(vCol * a * 1.8, vec3(1.2)), a);
      }`,
  });
  const heart = pointsMesh(n, { position: target, aRnd: { array: rnd, size: 4 } }, heartMat, 13);
  heart.position.set(0, 39, -16);
  heartMat.uniforms.uFrom.value.set(0, 12.2 - 39, 16);           // the tree top, in the heart's local frame
  root.add(heart);
  const heartGlow = sprite(glowTex, 0xff4f8a, 12);
  heartGlow.position.set(0, 39, -17); heartGlow.scale.set(64, 56, 1);
  root.add(heartGlow);
  // --- heartbeat waves over the snow
  const beats = [0, 1, 2].map(() => { const w = groundWave(0xffc0d8, 0xff3a7a, { width: 0.4 }); root.add(w.m); return { ...w, t0: -9 }; });
  let lastBeat = -1;
  let bi = 0;
  return {
    keep: ['dome', 'flash', 'groundRing'],
    update({ t, ti, pixelRatio }) {
      spiralMat.uniforms.uT.value = t; spiralMat.uniforms.uTi.value = ti; spiralMat.uniforms.uPixelRatio.value = pixelRatio;
      spiralMat.uniforms.uA.value = smooth(0.2, 1.2, t) * (ti > 0 ? 1 - smooth(0.6, 2.0, ti) : 1);
      spiral.visible = spiralMat.uniforms.uA.value > 0.002;
      rainMat.uniforms.uT.value = t; rainMat.uniforms.uPixelRatio.value = pixelRatio;
      rainMat.uniforms.uA.value = smooth(5.2, 6.4, t) * (1 - smooth(11.8, 13.0, t));
      petals.visible = rainMat.uniforms.uA.value > 0.002;
      lanterns.forEach((s) => {
        const u = s.userData; const lt = t - u.d;
        if (lt <= 0) { s.visible = false; return; }
        s.position.set(u.x + Math.sin(lt * 0.7 + u.ph) * 1.5, 1 + lt * u.v, u.z + Math.cos(lt * 0.6 + u.ph) * 1.5);
        s.scale.setScalar(u.sz * (1 + 0.08 * Math.sin(t * 4 + u.ph)));
        show(s, 0.85 * smooth(0, 0.8, lt) * (1 - smooth(11.6, 13, t)));
      });
      ribbonMat.uniforms.uT.value = t; ribbonMat.uniforms.uPixelRatio.value = pixelRatio;
      ribbonMat.uniforms.uH.value = smooth(1.2, 4.0, t) * 30;
      ribbonMat.uniforms.uMeet.value = easeIn((t - 4.05) / 0.45);
      ribbonMat.uniforms.uA.value = t > 1.2 && ti < 0.15 ? smooth(1.2, 1.8, t) : 0;
      ribbons.visible = ribbonMat.uniforms.uA.value > 0.002;
      const ph = (t * 1.15) % 1;
      const beat = Math.exp(-Math.pow((ph - 0.1) * 14, 2)) + 0.6 * Math.exp(-Math.pow((ph - 0.3) * 14, 2));
      heartMat.uniforms.uT.value = t; heartMat.uniforms.uPixelRatio.value = pixelRatio;
      heartMat.uniforms.uForm.value = ti > 0.1 ? (ti - 0.1) / 2.0 : 0;
      heartMat.uniforms.uBeat.value = 1 + beat * 0.07;
      heartMat.uniforms.uGone.value = smooth(10.8, 12.9, t);
      heartMat.uniforms.uA.value = ti > 0.1 ? smooth(0.1, 0.6, ti) * (1 - 0.55 * smooth(5.6, 6.8, t)) : 0;
      heart.visible = heartMat.uniforms.uA.value > 0.002 && t < 13;
      show(heartGlow, 0.05 * smooth(1.6, 2.8, ti) * (1 - smooth(10.6, 12.4, t)) * (0.8 + beat * 0.35));
      // a pink wave rolls over the snow on every "lub" once the heart has formed
      const beatIdx = Math.floor(t * 1.15);
      if (ti > 1.8 && t < 11.5 && beatIdx !== lastBeat && ph > 0.1) { lastBeat = beatIdx; beats[bi].t0 = t; bi = (bi + 1) % beats.length; }
      if (ti > 0 && ti < 0.05) beats[0].t0 = t;                      // the meeting of the ribbons
      beats.forEach((b) => {
        const bt = t - b.t0;
        b.m.visible = bt > 0 && bt < 2.2;
        b.mat.uniforms.uR.value = easeOut(bt / 2.0) * 95;
        b.mat.uniforms.uA.value = 0.8 * (1 - smooth(0.6, 2.1, bt));
      });
    },
    fx({ t, lens }) {
      if (t > 1.2 && t < 4.6) { lens.p0.set(0, 12.2 + smooth(1.2, 4.0, t) * 10, 0); lens.i0 = smooth(1.5, 4.0, t) * 0.5; } else lens.i0 = 0;
    },
    shot(t, shot) {
      // a frontal, symmetrical slow push-in: the whole build-up framed like a promise
      const k = smooth(0, 4.4, t);
      steer(shot, t, _p.set(Math.sin(t * 0.4) * 2, 4 + k * 5, 40 - k * 6), _q.set(0, 13 + k * 9, 0), 62);
    },
  };
}

// =====================================================================================================
// extra spectacle per mode — layered on top of each choreography
// =====================================================================================================
const COMMON_KEEP = [];

// a giant sigil texture drawn from the mode's emblem (used as the sky seal of frost)
function sigilTex(draw) {
  const t = canvasSprite(1024, draw);
  t.anisotropy = 8;
  return t;
}

function frostExtra({ root, glowTex }) {
  // --- sky seal: a colossal rotating hexagonal snow sigil high over the valley
  const tex = sigilTex((g, R) => {
    g.strokeStyle = '#dff4ff'; g.fillStyle = '#dff4ff'; g.shadowColor = '#8fd4ff'; g.shadowBlur = 18;
    for (const [rr, w] of [[0.98, 6], [0.9, 2.5], [0.62, 3], [0.56, 1.5], [0.3, 2]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, R * rr, 0, TAU); g.stroke(); }
    // two interlocked hexagons
    for (let h = 0; h < 2; h += 1) {
      g.lineWidth = 4; g.beginPath();
      for (let k = 0; k <= 6; k += 1) { const a = (k / 6) * TAU + h * (TAU / 12); g[k ? 'lineTo' : 'moveTo'](Math.sin(a) * R * 0.9, -Math.cos(a) * R * 0.9); }
      g.stroke();
    }
    // frost-glyph ticks on the outer band
    g.lineWidth = 2;
    for (let k = 0; k < 96; k += 1) { const a = (k / 96) * TAU; const l = k % 4 ? 0.03 : 0.07; g.beginPath(); g.moveTo(Math.sin(a) * R * 0.9, -Math.cos(a) * R * 0.9); g.lineTo(Math.sin(a) * R * (0.9 + l), -Math.cos(a) * R * (0.9 + l)); g.stroke(); }
    // six small snowflakes on the hexagon points + the big one in the centre
    for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU; g.save(); g.translate(Math.sin(a) * R * 0.76, -Math.cos(a) * R * 0.76); drawEmblem(g, 'snowflake', R * 0.1, '#eaf8ff'); g.restore(); }
    drawEmblem(g, 'snowflake', R * 0.5, 'rgba(230,246,255,0.95)');
  });
  const sealMat = new THREE.MeshBasicMaterial({ ...BASE, map: tex, color: 0x9fdcff, opacity: 0, side: THREE.DoubleSide });
  const seal = noCull(new THREE.Mesh(new THREE.PlaneGeometry(150, 150), sealMat));
  seal.rotation.x = Math.PI / 2; seal.position.y = 62; seal.renderOrder = 6; seal.visible = false;
  root.add(seal);
  // --- an ice ring orbiting the crystal, then a storm of ice shards blown out by the shatter
  const N = 320;
  const geo = new THREE.OctahedronGeometry(1, 0);
  geo.scale(0.35, 1.3, 0.35);
  const mat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uA: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 wp = modelMatrix * instanceMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: 'uniform float uA; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 1.3); vec3 c = mix(vec3(0.08, 0.3, 0.8), vec3(0.75, 0.92, 1.0), f) * (0.25 + f * 0.8); gl_FragColor = vec4(min(c * uA, vec3(0.9)), 1.0); }',
  });
  const ice = noCull(new THREE.InstancedMesh(geo, mat, N));
  ice.renderOrder = 12; ice.visible = false;
  root.add(ice);
  const P = Array.from({ length: N }, (_, i) => {
    const dir = new THREE.Vector3(gauss(), Math.abs(gauss()) * 0.7 + 0.15, gauss()).normalize();
    return {
      dir, speed: 16 + Math.random() * 30, size: 0.35 + Math.random() * 1.0,
      orbitR: 8 + Math.random() * 7, orbitA: Math.random() * TAU, orbitY: (Math.random() - 0.5) * 9, orbitS: 0.8 + Math.random() * 0.9,
      spin: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6), ring: i < 220,
    };
  });
  const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion(); const e = new THREE.Euler(); const v = new THREE.Vector3(); const sc = new THREE.Vector3();
  const CRY = new THREE.Vector3(0, 27, 0);
  const burst = sprite(glowTex, 0xcff0ff, 15); burst.position.copy(TOP); root.add(burst);
  return {
    keep: ['skyRing'],
    update({ t, ti }) {
      const sA = smooth(0.8, 2.2, t) * (1 - smooth(6.5, 8.5, t));
      seal.visible = sA > 0.002;
      sealMat.opacity = sA * (0.3 + (ti > 0 ? Math.exp(-ti * 2.5) * 0.25 : smooth(3.4, 4.4, t) * 0.15)) * (ti > 0 ? 1 - smooth(0.5, 2.5, ti) * 0.5 : 1);
      seal.rotation.z = t * 0.12 + smooth(3.4, 4.5, t) * 1.2;
      seal.scale.setScalar(0.6 + easeOut((t - 0.8) / 2.6) * 0.4 + (ti > 0 ? easeOut(ti / 2) * 0.35 : 0));
      // ice instances
      const pre = t > 1.6 && ti < 0;
      const post = ti > 0 && ti < 4;
      ice.visible = pre || post;
      if (!ice.visible) return 0;
      mat.uniforms.uA.value = pre ? smooth(1.6, 2.6, t) : 1 - smooth(2.4, 3.8, ti);
      const drop = easeIn((t - 4.15) / 0.35);
      for (let i = 0; i < N; i += 1) {
        const p = P[i];
        let s = p.size;
        if (pre) {
          if (!p.ring) { s = 0; v.copy(TOP); } else {
            const a = p.orbitA + t * p.orbitS * (1 + smooth(3.4, 4.3, t) * 3);
            const r = p.orbitR * (1 - drop * 0.8);
            v.set(Math.cos(a) * r, p.orbitY * (1 - drop), Math.sin(a) * r).add(_p.copy(CRY).lerp(TOP, drop));
          }
        } else {
          const k = 1 - Math.exp(-ti * 1.6);
          v.copy(p.dir).multiplyScalar(p.speed * k).add(TOP);
          v.y -= ti * ti * 2.2;
          if (v.y < 0.5) v.y = 0.5;
          s *= 1 + Math.exp(-ti * 5) * 0.5;
        }
        e.set(p.spin.x * t, p.spin.y * t, p.spin.z * t);
        q.setFromEuler(e);
        sc.setScalar(s);
        m4.compose(v, q, sc);
        ice.setMatrixAt(i, m4);
      }
      ice.instanceMatrix.needsUpdate = true;
      burst.scale.setScalar(24 + (ti > 0 ? easeOut(ti / 0.6) * 60 : 0));
      show(burst, ti > 0 ? Math.exp(-ti * 4) * 0.45 : 0);
      return 0;
    },
  };
}

function starfallExtra({ root, glowTex }) {
  // --- an astrolabe of golden gimbal rings turning round the constellation
  const C = new THREE.Vector3(0, 50, -46);
  const astro = new THREE.Group(); astro.position.copy(C); root.add(astro);
  const ringMat = new THREE.MeshBasicMaterial({ ...BASE, color: 0xffd890, opacity: 0 });
  const rings = [30, 26.5, 23].map((r, i) => {
    const m = noCull(new THREE.Mesh(new THREE.TorusGeometry(r, 0.26 + i * 0.05, 6, 220), ringMat));
    m.renderOrder = 9; astro.add(m); return m;
  });
  // glyph beads on the rings
  const BN = 3 * 72; const bp = new Float32Array(BN * 3);
  rings.forEach((m, i) => { const r = m.geometry.parameters.radius; for (let k = 0; k < 72; k += 1) { const a = (k / 72) * TAU; bp.set([Math.cos(a) * r, Math.sin(a) * r, 0], (i * 72 + k) * 3); } });
  const beadMat = new THREE.PointsMaterial({ ...BASE, map: glowTex, color: 0xfff0c0, size: 2.6, opacity: 0, sizeAttenuation: true });
  const beadGroups = rings.map((m, i) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(bp.slice(i * 216, i * 216 + 216), 3));
    const p = noCull(new THREE.Points(g, beadMat)); p.renderOrder = 10; m.add(p); return p;
  });
  // --- the pillar of starlight the meteor leaves behind
  const pillarMat = new THREE.ShaderMaterial({
    ...BASE, side: THREE.DoubleSide,
    uniforms: { uA: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      uniform float uA, uT; varying vec2 vUv;
      void main() {
        float edge = 1.0;
        float flow = 0.6 + 0.4 * sin(vUv.y * 40.0 - uT * 14.0 + vUv.x * 18.85);
        float fade = smoothstep(1.0, 0.2, vUv.y) * smoothstep(0.0, 0.03, vUv.y);
        vec3 c = mix(vec3(1.0, 0.85, 0.5), vec3(0.7, 0.75, 1.0), vUv.y) * flow * fade * edge;
        gl_FragColor = vec4(min(c * uA, vec3(1.0)), 1.0);
      }`,
  });
  const pillar = noCull(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 32, 1, true), pillarMat));
  pillar.geometry.translate(0, 0.5, 0);
  pillar.position.set(0, TOP.y - 2, 0); pillar.renderOrder = 13; pillar.visible = false;
  root.add(pillar);
  // --- a sphere of star sparkles flung out of the crash
  const SN = 2400; const sd = new Float32Array(SN * 4);
  for (let i = 0; i < SN; i += 1) { const d = new THREE.Vector3(gauss(), gauss(), gauss()).normalize(); sd.set([d.x, d.y, d.z, Math.random()], i * 4); }
  const sparkMat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uTi: { value: -1 }, uPixelRatio: { value: 1 }, uO: { value: TOP.clone() } },
    vertexShader: /* glsl */`
      attribute vec4 aD; uniform float uTi, uPixelRatio; uniform vec3 uO; varying float vA; varying vec3 vC;
      void main() {
        float k = 1.0 - exp(-uTi * (1.4 + aD.w * 1.6));
        vec3 p = uO + aD.xyz * k * (30.0 + aD.w * 55.0);
        p.y -= uTi * uTi * 1.2;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vA = (uTi > 0.0 ? 1.0 : 0.0) * exp(-uTi * 0.9) * (0.6 + 0.4 * sin(uTi * 30.0 + aD.w * 90.0));
        vC = mix(vec3(1.0, 0.9, 0.6), vec3(0.75, 0.6, 1.0), aD.w);
        gl_PointSize = clamp((1.0 + aD.w) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.0, 10.0);
      }`,
    fragmentShader: 'varying float vA; varying vec3 vC; void main(){ vec2 c = gl_PointCoord - 0.5; float st = max(exp(-abs(c.x) * 40.0) * exp(-abs(c.y) * 6.0), exp(-abs(c.y) * 40.0) * exp(-abs(c.x) * 6.0)); float a = (smoothstep(0.5, 0.0, length(c)) * 0.6 + st) * vA; if (a < 0.004) discard; gl_FragColor = vec4(vC * a * 1.6, a); }',
  });
  const sparks = pointsMesh(SN, { aD: { array: sd, size: 4 } }, sparkMat, 12);
  root.add(sparks);
  return {
    keep: ['debris'],
    update({ t, ti, pixelRatio }) {
      const coll = easeIn((t - 2.9) / 0.6);
      const aA = smooth(0.5, 1.8, t) * (1 - coll);
      astro.visible = aA > 0.002;
      ringMat.opacity = aA; beadMat.opacity = aA;
      astro.scale.setScalar(0.7 + easeOut((t - 0.5) / 2) * 0.3 - coll * 0.9 + 0.001);
      rings[0].rotation.set(t * 0.5, t * 0.2, 0);
      rings[1].rotation.set(-t * 0.35, t * 0.6 + 1, 0.4);
      rings[2].rotation.set(t * 0.8 + 2, -t * 0.3, 0);
      const pk = ti > 0 ? easeOut(ti / 0.5) : 0;
      pillar.visible = ti > 0 && ti < 4;
      pillarMat.uniforms.uA.value = ti > 0 ? Math.min(1, ti * 8) * (1 - smooth(1.4, 3.8, ti)) * 0.9 : 0;
      pillarMat.uniforms.uT.value = t;
      const w = 1.2 + Math.exp(-ti * 3) * 6;
      pillar.scale.set(w, 160 * pk, w);
      sparkMat.uniforms.uTi.value = ti; sparkMat.uniforms.uPixelRatio.value = pixelRatio;
      sparks.visible = ti > 0 && ti < 5;
      return 0;
    },
  };
}

function phoenixExtra({ root }) {
  // --- a trail of fire left by the phoenix's swoop (ring buffer of particles emitted at the bird)
  const N = 2400;
  const pos = new Float32Array(N * 3); const born = new Float32Array(N).fill(-99); const rnd = new Float32Array(N * 4);
  for (let i = 0; i < N; i += 1) rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  const mat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uT: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute float aBorn; attribute vec4 aRnd; uniform float uT, uPixelRatio; varying float vA; varying vec3 vC;
      void main() {
        float age = uT - aBorn;
        float life = 1.2 + aRnd.x * 1.3;
        vec3 p = position + vec3((aRnd.y - 0.5) * 3.0, 2.0 + aRnd.z * 4.0, (aRnd.w - 0.5) * 3.0) * age;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float u = clamp(age / life, 0.0, 1.0);
        vA = (age > 0.0 && age < life ? 1.0 : 0.0) * (1.0 - u) * (1.0 - u);
        vC = mix(vec3(1.0, 0.95, 0.7), mix(vec3(1.0, 0.45, 0.1), vec3(0.85, 0.1, 0.25), u), smoothstep(0.0, 0.3, u));
        gl_PointSize = clamp((0.9 + aRnd.x * 1.3) * (1.0 - u * 0.5) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.0, 14.0);
      }`,
    fragmentShader: 'varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; if (a < 0.004) discard; gl_FragColor = vec4(vC * a * 0.9, a); }',
  });
  const trail = pointsMesh(N, { position: pos, aBorn: { array: born, size: 1 }, aRnd: { array: rnd, size: 4 } }, mat, 12);
  root.add(trail);
  let head = 0;
  const wingTip = new THREE.Vector3();
  // fire geysers erupting all over the valley, and embers rising from the whole map
  const G = 16; const GP = 420;
  const gs = new Float32Array(G * GP * 4); const gpos = new Float32Array(G * GP * 3);
  for (let g = 0; g < G; g += 1) {
    const a = (g / G) * TAU + 0.2; const r = 48 + (g % 4) * 26 + Math.random() * 10;
    const x = Math.sin(a) * r; const z = Math.cos(a) * r;
    const d = 0.15 + (r - 48) / 110 * 1.2 + Math.random() * 0.15;     // erupts as the fire wave reaches it
    for (let i = 0; i < GP; i += 1) { const j = g * GP + i; gpos.set([x, 0, z], j * 3); gs.set([d, Math.random(), Math.random(), Math.random()], j * 4); }
  }
  const geyMat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uTi: { value: -1 }, uT: { value: 0 }, uA: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aS; uniform float uTi, uT, uPixelRatio; varying float vA; varying vec3 vC;
      void main() {
        float lt = uTi - aS.x;
        float h = fract(aS.y + uT * (0.9 + aS.z * 0.6));
        float H = 26.0 * (1.0 - exp(-max(lt, 0.0) * 3.0)) * (0.7 + aS.w * 0.5);
        vec3 p = position + vec3(sin(aS.y * 50.0 + uT * 3.0) * (0.6 + h * 3.0), h * H, cos(aS.z * 50.0 + uT * 2.0) * (0.6 + h * 3.0));
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vA = (lt > 0.0 ? 1.0 : 0.0) * (1.0 - h) * smoothstep(0.0, 0.06, h);
        vC = mix(vec3(1.0, 0.92, 0.6), mix(vec3(1.0, 0.42, 0.1), vec3(0.8, 0.1, 0.2), h), smoothstep(0.0, 0.5, h));
        gl_PointSize = clamp((1.4 + aS.w * 1.6) * (1.0 - h * 0.6) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.0, 16.0);
      }`,
    fragmentShader: 'uniform float uA; varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * uA; if (a < 0.004) discard; gl_FragColor = vec4(vC * a * 0.85, a); }',
  });
  const geysers = pointsMesh(G * GP, { position: gpos, aS: { array: gs, size: 4 } }, geyMat, 9);
  root.add(geysers);
  const EM = 1800; const es = new Float32Array(EM * 4); const ep = new Float32Array(EM * 3);
  for (let i = 0; i < EM; i += 1) { const a = Math.random() * TAU; const r = 10 + Math.sqrt(Math.random()) * 170; ep.set([Math.sin(a) * r, 0, Math.cos(a) * r], i * 3); es.set([Math.random(), Math.random(), Math.random(), r], i * 4); }
  const emMat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uT: { value: 0 }, uWave: { value: 0 }, uA: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aS; uniform float uT, uWave, uPixelRatio; varying float vA;
      void main() {
        float h = fract(aS.x + uT * (0.05 + aS.y * 0.06));
        vec3 p = position + vec3(sin(uT * 0.8 + aS.z * 30.0) * 3.0, h * 45.0, cos(uT * 0.7 + aS.y * 30.0) * 3.0);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vA = step(aS.w, uWave) * smoothstep(0.0, 0.1, h) * (1.0 - h) * (0.5 + 0.5 * sin(uT * 9.0 + aS.z * 70.0));
        gl_PointSize = clamp((0.8 + aS.z) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.0, 7.0);
      }`,
    fragmentShader: 'uniform float uA; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * uA; if (a < 0.004) discard; gl_FragColor = vec4(vec3(1.0, 0.55, 0.18) * a * 1.6, a); }',
  });
  const embers = pointsMesh(EM, { position: ep, aS: { array: es, size: 4 } }, emMat, 9);
  root.add(embers);
  return {
    keep: ['debris'],
    update({ t, ti, dt, pixelRatio, bird }) {
      mat.uniforms.uT.value = t; mat.uniforms.uPixelRatio.value = pixelRatio;
      let emitted = false;
      if (bird && bird.visible && bird.userData.flying > 0) {
        const n = Math.round(Math.min(0.05, dt || 0.016) * 1700 * bird.userData.flying);
        for (let k = 0; k < n; k += 1) {
          // body + both wing tips (the wings are ~35 units wide in the bird's local frame)
          const s = k % 3; wingTip.set(s === 0 ? 0 : (s === 1 ? -1 : 1) * (8 + Math.random() * 26) * bird.scale.x / 0.95, 2 + Math.random() * 8, (Math.random() - 0.5) * 3);
          if (s === 0) wingTip.set((Math.random() - 0.5) * 4, -8 - Math.random() * 22, -3);
          bird.localToWorld(wingTip);
          wingTip.toArray(pos, head * 3);
          born[head] = t - Math.random() * 0.03;
          head = (head + 1) % N;
        }
        emitted = n > 0;
      }
      if (emitted) { trail.geometry.attributes.position.needsUpdate = true; trail.geometry.attributes.aBorn.needsUpdate = true; }
      trail.visible = t > 4 && t < 13.5;
      const fade = 1 - smooth(11.2, 12.8, t);
      geyMat.uniforms.uTi.value = ti; geyMat.uniforms.uT.value = t; geyMat.uniforms.uPixelRatio.value = pixelRatio;
      geyMat.uniforms.uA.value = ti > 0 ? fade * (1 - smooth(5.5, 7.5, ti) * 0.6) : 0;
      geysers.visible = ti > 0 && fade > 0;
      emMat.uniforms.uT.value = t; emMat.uniforms.uPixelRatio.value = pixelRatio;
      emMat.uniforms.uWave.value = ti > 0 ? easeOut(ti / 2.4) * 190 : 0;
      emMat.uniforms.uA.value = fade;
      embers.visible = ti > 0 && fade > 0;
      return 0;
    },
  };
}

function galaxyExtra({ root, glowTex }) {
  // --- long-exposure star trails wheeling round the black hole: the sky itself starts to turn
  const H = new THREE.Vector3(0, 38, -26);
  const TR = 520; const SMP = 18;
  const n = TR * SMP;
  const seed = new Float32Array(n * 4); const col = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < TR; i += 1) {
    const r = 14 + Math.pow(Math.random(), 0.8) * 120; const a = Math.random() * TAU; const w = Math.random();
    const k = Math.random();
    if (k < 0.5) c.setRGB(0.62, 0.78, 1.0); else if (k < 0.75) c.setRGB(0.85, 0.65, 1.0); else if (k < 0.9) c.setRGB(1.0, 0.85, 0.6); else c.setRGB(1, 1, 1);
    for (let s = 0; s < SMP; s += 1) { const j = i * SMP + s; seed.set([r, a, s / (SMP - 1), w], j * 4); col.set([c.r, c.g, c.b], j * 3); }
  }
  const mat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uT: { value: 0 }, uLen: { value: 0 }, uA: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; attribute vec3 aColor; uniform float uT, uLen, uPixelRatio; varying float vA; varying vec3 vC;
      void main() {
        float r = aSeed.x;
        float sp = 0.35 + 6.0 / sqrt(r);
        float a = aSeed.y + uT * sp * 0.35 - aSeed.z * uLen * sp * 0.6;
        vec4 mv = modelViewMatrix * vec4(cos(a) * r, sin(a) * r, 0.0, 1.0);
        gl_Position = projectionMatrix * mv;
        vC = aColor;
        vA = (1.0 - aSeed.z) * (0.35 + 0.65 * aSeed.w) * smoothstep(14.0, 24.0, r);
        gl_PointSize = clamp((0.7 + aSeed.w * 0.9) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.0, 8.0);
      }`,
    fragmentShader: 'uniform float uA; varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * uA; if (a < 0.004) discard; gl_FragColor = vec4(vC * a * 2.0, a); }',
  });
  const trails = pointsMesh(n, { aSeed: { array: seed, size: 4 }, aColor: { array: col, size: 3 } }, mat, 7);
  trails.position.copy(H);
  root.add(trails);
  // --- nebula clouds that bloom around the newborn galaxy
  const S = new THREE.Vector3(0, 56, -62);
  const nebCols = [0x6a3aff, 0x2ab0c8, 0xff4aa8, 0x3a5aff, 0xa04aff, 0x1ad0b0, 0xff7ac0, 0x5a7aff];
  const nebs = nebCols.map((hex, i) => {
    const s = sprite(glowTex, hex, 4);
    const a = (i / nebCols.length) * TAU;
    s.userData = { off: new THREE.Vector3(Math.cos(a) * (30 + (i % 3) * 14), Math.sin(a) * (16 + (i % 2) * 10), -10 - (i % 3) * 8), sz: 60 + (i % 4) * 20, ph: Math.random() * TAU };
    root.add(s); return s;
  });
  const shock = sprite(glowTex, 0xd8c8ff, 14); shock.position.copy(H); root.add(shock);
  // starlight rain: lances of light fall from the sky all over the valley as the cosmic wave passes
  const lanceGeo = new THREE.CylinderGeometry(0.35, 0.35, 1, 8, 1, true); lanceGeo.translate(0, -0.5, 0);
  const rainL = Array.from({ length: 30 }, (_, i) => {
    const a = (i / 30) * TAU * 3.0 + Math.random(); const r = 30 + Math.pow(Math.random(), 0.8) * 140;
    const hex = [0x9ab8ff, 0xd0a0ff, 0x7ae8ff, 0xffffff][i % 4];
    const m = noCull(new THREE.Mesh(lanceGeo, new THREE.MeshBasicMaterial({ ...BASE, color: hex, opacity: 0 })));
    m.position.set(Math.sin(a) * r, 130, Math.cos(a) * r); m.renderOrder = 12; m.visible = false; root.add(m);
    const foot = sprite(glowTex, hex, 12); foot.position.set(m.position.x, 2, m.position.z); root.add(foot);
    const ring = noCull(new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ ...BASE, color: hex, opacity: 0, side: THREE.DoubleSide })));
    ring.rotation.x = -Math.PI / 2; ring.position.set(m.position.x, 0.5, m.position.z); ring.visible = false; root.add(ring);
    return { m, foot, ring, d: 0.2 + (r / 170) * 1.4 + Math.random() * 0.5 };
  });
  return {
    keep: [],
    update({ t, ti, pixelRatio, camera }) {
      if (camera) trails.lookAt(camera.position);
      mat.uniforms.uT.value = t; mat.uniforms.uPixelRatio.value = pixelRatio;
      mat.uniforms.uLen.value = Math.min(1.6, Math.max(0, t - 0.6) * 0.45) + (ti > 0 ? ti * 0.4 : 0);
      mat.uniforms.uA.value = smooth(0.6, 1.8, t) * (ti > 0 ? 1 - smooth(1.5, 3.5, ti) * 0.65 : 1) * (1 - smooth(11.5, 13, t));
      trails.visible = mat.uniforms.uA.value > 0.002;
      const nA = ti > 0 ? smooth(0.2, 2.0, ti) * (1 - smooth(11.2, 13, t)) : 0;
      nebs.forEach((s) => {
        const u = s.userData;
        s.position.set(S.x + u.off.x * Math.cos(t * 0.04) - u.off.z * Math.sin(t * 0.04), S.y + u.off.y, S.z + u.off.z);
        s.scale.setScalar(u.sz * (0.6 + nA * 0.4) * (1 + 0.06 * Math.sin(t * 0.7 + u.ph)));
        show(s, nA * 0.3);
      });
      rainL.forEach((L) => {
        const lt = ti - L.d;
        const on = lt > 0 && lt < 1.6;
        L.m.visible = on; L.ring.visible = on;
        if (on) {
          const fall = easeIn(lt / 0.25);
          L.m.scale.set(1 + Math.exp(-lt * 4) * 1.5, 128 * Math.min(1, fall), 1 + Math.exp(-lt * 4) * 1.5);
          L.m.material.opacity = 0.85 * (1 - smooth(0.3, 1.2, lt));
          L.ring.scale.setScalar(1 + easeOut(lt / 1.2) * 18); L.ring.material.opacity = 0.7 * (1 - smooth(0.2, 1.4, lt));
        }
        L.foot.scale.setScalar(8 + (lt > 0.25 ? easeOut((lt - 0.25) / 0.4) * 18 : 0));
        show(L.foot, lt > 0.2 && lt < 2 ? 0.8 * Math.exp(-(lt - 0.2) * 2.2) : 0);
      });
      shock.scale.setScalar(10 + (t > 4.3 ? easeOut((t - 4.3) / 1.2) * 200 : 0));
      show(shock, t > 4.3 ? Math.exp(-(t - 4.3) * 2.2) * 0.55 : 0);
      return 0;
    },
  };
}

function heartExtra({ root, glowTex }) {
  const heartTex = canvasSprite(128, (g, R) => { g.shadowColor = '#ff6a9a'; g.shadowBlur = 16; drawEmblem(g, 'heart', R * 0.62, '#ffc2d4'); });
  const HC = new THREE.Vector3(0, 39, -16);
  // --- two rings of hearts orbiting first the tree, then the giant heart
  const orbit = Array.from({ length: 44 }, (_, i) => {
    const s = sprite(glowTex, i % 2 ? 0xff7aa8 : 0xffd0e0, 13, heartTex);
    s.userData = { ring: i % 2, a: (i / 44) * TAU * 2 }; root.add(s); return s;
  });
  // --- cupid's arrow of light that flies through the heart
  const AN = 1400; const ap = new Float32Array(AN * 3); const aa = new Float32Array(AN); const ac = new Float32Array(AN * 3);
  for (let i = 0; i < AN; i += 1) {
    let x; let y = 0; let z = 0;
    if (i < 700) { x = -(i / 700) * 26; y = (Math.random() - 0.5) * 0.25; z = (Math.random() - 0.5) * 0.25; } // shaft
    else if (i < 1000) { const u = Math.random(); const w = (1 - u) * 2.4 * (Math.random() * 2 - 1); x = u * 4; y = w; z = (Math.random() - 0.5) * 0.3; } // head
    else { const u = Math.random(); x = -24 - u * 4; y = (Math.random() < 0.5 ? 1 : -1) * (0.3 + (1 - u) * 2.2) * Math.random(); z = (Math.random() - 0.5) * 0.3; } // fletching
    ap.set([x, y, z], i * 3); aa[i] = i < 700 ? 0.9 : 1; const g = i >= 1000 ? [1, 0.55, 0.75] : [1, 0.88, 0.55]; ac.set(g, i * 3);
  }
  const arrowMat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uPixelRatio: { value: 1 }, uA: { value: 0 } },
    vertexShader: 'attribute vec3 aColor; attribute float aAlpha; uniform float uPixelRatio; varying vec3 vC; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; vC = aColor; vA = aAlpha; gl_PointSize = clamp(1.6 * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.0, 10.0); }',
    fragmentShader: 'uniform float uA; varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * uA; if (a < 0.004) discard; gl_FragColor = vec4(vC * a * 2.2, a); }',
  });
  const arrow = pointsMesh(AN, { position: ap, aColor: { array: ac, size: 3 }, aAlpha: { array: aa, size: 1 } }, arrowMat, 15);
  arrow.visible = false; root.add(arrow);
  const arrowGlow = sprite(glowTex, 0xffe0b0, 15); root.add(arrowGlow);
  const A0 = new THREE.Vector3(-90, 30, -6); const A1 = new THREE.Vector3(90, 46, -24);
  // --- heart-shaped firework burst when the arrow strikes
  const BN = 2600; const bd = new Float32Array(BN * 4);
  for (let i = 0; i < BN; i += 1) {
    const tt = Math.random() * TAU; const x = 16 * Math.pow(Math.sin(tt), 3); const y = 13 * Math.cos(tt) - 5 * Math.cos(2 * tt) - 2 * Math.cos(3 * tt) - Math.cos(4 * tt);
    bd.set([x / 16, (y + 2) / 16, (Math.random() - 0.5) * 0.3, Math.random()], i * 4);
  }
  const burstMat = new THREE.ShaderMaterial({
    ...BASE,
    uniforms: { uK: { value: -1 }, uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec4 aD; uniform float uK, uPixelRatio; varying float vA; varying vec3 vC;
      void main() {
        float k = 1.0 - exp(-uK * (2.0 + aD.w * 0.8));
        vec3 p = aD.xyz * k * (60.0 + aD.w * 10.0);
        p.y -= uK * uK * 2.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vA = (uK > 0.0 ? 1.0 : 0.0) * exp(-uK * 0.8) * (0.6 + 0.4 * sin(uK * 25.0 + aD.w * 70.0));
        vC = mix(vec3(1.0, 0.45, 0.65), vec3(1.0, 0.85, 0.9), aD.w);
        gl_PointSize = clamp((1.8 + aD.w * 1.4) * uPixelRatio * 300.0 / max(1.0, -mv.z), 1.0, 14.0);
      }`,
    fragmentShader: 'varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; if (a < 0.004) discard; gl_FragColor = vec4(vC * a * 2.4, a); }',
  });
  const burst = pointsMesh(BN, { aD: { array: bd, size: 4 } }, burstMat, 14);
  burst.position.copy(HC); root.add(burst);
  const HIT = 6.6;
  let fired = false;
  const hwMat = new THREE.ShaderMaterial({
    ...BASE, side: THREE.DoubleSide,
    uniforms: { uR: { value: 0 }, uA: { value: 0 }, uR2: { value: 0 }, uA2: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      uniform float uR, uA, uR2, uA2; varying vec2 vP;
      float heartSdf(vec2 p) {
        p.x = abs(p.x); p.y += 0.62;
        if (p.y + p.x > 1.0) return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
        return sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
      }
      float band(float R, vec2 q) { if (R < 0.5) return 0.0; float s = heartSdf(q / R) * R; return exp(-s * s * 0.25) + smoothstep(0.0, -R * 0.4, s) * smoothstep(-R * 0.7, -R * 0.4, s) * 0.15; }
      void main() {
        vec2 q = vec2(vP.x, vP.y) ;
        float a = band(uR, q) * uA + band(uR2, q) * uA2;
        vec3 col = mix(vec3(1.0, 0.35, 0.6), vec3(1.0, 0.8, 0.9), 0.3);
        gl_FragColor = vec4(min(col * a, vec3(1.0)), 1.0);
      }`,
  });
  const heartWave = noCull(new THREE.Mesh(new THREE.PlaneGeometry(420, 420), hwMat));
  heartWave.rotation.x = -Math.PI / 2; heartWave.position.set(0, 0.4, 0); heartWave.renderOrder = 7; heartWave.visible = false;
  root.add(heartWave);
  const tmp = new THREE.Vector3();
  return {
    keep: ['lanterns'],
    update({ t, ti, pixelRatio }) {
      // orbiting hearts
      const toHeart = ti > 0 ? smooth(0.4, 2.0, ti) : 0;
      const oA = smooth(0.6, 1.6, t) * (1 - smooth(11.5, 12.8, t));
      orbit.forEach((s) => {
        const u = s.userData; const dir = u.ring ? 1 : -1;
        const a = u.a + t * 0.9 * dir;
        const rTree = 13 + Math.sin(t * 2 + u.a * 3) * 0.8; const yTree = 4 + ((u.a / TAU) % 1) * 20 + t * 1.2 % 6;
        const rH = u.ring ? 34 : 28;
        tmp.set(Math.cos(a) * rTree, yTree, Math.sin(a) * rTree);
        _p.set(Math.cos(a) * rH, Math.sin(a) * rH * (u.ring ? 0.35 : 0.8) * (u.ring ? 1 : -0.5), Math.sin(a) * rH * (u.ring ? 0.45 : 0.15)).add(HC);
        s.position.copy(tmp.lerp(_p, toHeart));
        s.scale.setScalar(3.2 + toHeart * 2.2);
        show(s, oA * 0.9);
      });
      // arrow flight t 6.2 → 7.0, strike at HIT
      const u = (t - 6.15) / 0.9;
      arrow.visible = u > 0 && u < 1;
      arrowMat.uniforms.uPixelRatio.value = pixelRatio;
      if (arrow.visible) {
        arrow.position.lerpVectors(A0, A1, u);
        arrow.lookAt(_p.copy(A1).sub(A0).add(arrow.position));
        arrow.rotateY(-Math.PI / 2);
        arrow.scale.setScalar(1.5);
        arrowMat.uniforms.uA.value = Math.min(1, u * 6) * Math.min(1, (1 - u) * 6);
      }
      arrowGlow.position.copy(arrow.position); arrowGlow.scale.setScalar(14);
      show(arrowGlow, arrow.visible ? 0.6 : 0);
      const k = t - HIT;
      burstMat.uniforms.uK.value = k; burstMat.uniforms.uPixelRatio.value = pixelRatio;
      burst.visible = k > 0 && k < 4;
      hwMat.uniforms.uR.value = ti > 0 ? easeOut(ti / 2.6) * 190 : 0;
      hwMat.uniforms.uA.value = ti > 0 ? 0.9 * (1 - smooth(1.2, 3.0, ti)) : 0;
      hwMat.uniforms.uR2.value = k > 0 ? easeOut(k / 2.4) * 170 : 0;
      hwMat.uniforms.uA2.value = k > 0 ? 0.8 * (1 - smooth(1.0, 2.8, k)) : 0;
      heartWave.visible = (ti > 0 && ti < 3.1) || (k > 0 && k < 2.9);
      let strikes = 0;
      if (k > 0 && !fired) { fired = true; strikes = 1; }
      if (t < HIT) fired = false;
      return strikes;
    },
  };
}

const EXTRAS = { frost: frostExtra, starfall: starfallExtra, phoenix: phoenixExtra, galaxy: galaxyExtra, heart: heartExtra };

// each mode frames its finale its own way (on top of the shared "words" shot)
const _fc = new THREE.Vector3();
const _w0 = new THREE.Vector3();
const _w1 = new THREE.Vector3();
function orbitAround(shot, a) {
  _fc.copy(shot.pos).sub(shot.target);
  _fc.applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
  shot.pos.copy(shot.target).add(_fc);
}
function finaleCam(kind, t, shot) {
  // three acts on top of the shared "words" shot: the impact reveal, the words (kept readable),
  // then a showcase move of the photos and the world; each mode has its own choreography and a gentle roll
  const k = smooth(4.6, 6.2, t) * (1 - smooth(11.6, 13.0, t));
  // the build-up shots bank a little too: drifting snow, a tilt to the stars, the heat's sway, zero-g
  const pre = (1 - smooth(4.4, 6.0, t)) * ({ frost: 0.035 * Math.sin(t * 0.8), starfall: -0.04 * smooth(0.5, 3.4, t), phoenix: -0.06 * Math.sin(t * 0.6), galaxy: 0.05 * smooth(0.4, 3.0, t), heart: 0.02 * Math.sin(t * 0.9) }[kind] || 0);
  if (k <= 0) { shot.roll = pre; return; }
  const words = smooth(5.6, 6.6, t) * (1 - smooth(7.8, 8.8, t));   // while the words show, the moves calm down
  const show = smooth(7.8, 11.2, t);                                // the showcase act
  const calm = 1 - words * 0.6;
  _w0.copy(shot.pos); _w1.copy(shot.target); const fov0 = shot.fov;
  let roll = 0;
  if (kind === 'frost') {
    // a low glide over the snow: push in under the ice crown, then sweep round like the wind and rise
    shot.pos.y -= 4.5 * k * (1 - show * 0.6); shot.pos.z -= 7 * k * smooth(5.0, 8.0, t);
    orbitAround(shot, k * (0.12 * Math.sin(t * 0.45) * calm + 0.5 * show));
    shot.pos.y += 6 * show * k; shot.target.y += 2.5 * k + 3 * show * k; shot.fov += 4 * k;
    roll = k * (0.035 * Math.sin(t * 0.6) * calm - 0.05 * show * (1 - show));
  } else if (kind === 'starfall') {
    // crane up from below toward the star map, then track with the sleigh across the sky
    shot.pos.y -= 3 * k * (1 - show); shot.target.y += k * (1.5 + 7 * show); shot.fov += 6 * k;
    orbitAround(shot, k * (-0.08 + 0.42 * show));
    shot.target.x += k * show * 10 * Math.sin((t - 8) * 0.35);
    roll = k * (-0.03 * calm + 0.06 * Math.sin(show * Math.PI));
  } else if (kind === 'phoenix') {
    // a sweeping arc as if carried on the wings, banking into the turn and soaring up
    const arc = -0.35 + 0.95 * smooth(5.0, 11.4, t);
    orbitAround(shot, k * arc * calm + k * arc * words * 0.25);
    shot.pos.y += k * (2 * Math.sin(smooth(5, 11, t) * Math.PI) + 5 * show);
    shot.target.y += k * 3 * show;
    roll = -k * 0.09 * Math.sin(smooth(5.0, 11.4, t) * Math.PI) * calm;   // the bank of the turn
  } else if (kind === 'galaxy') {
    // rise above the orbits, then a slow weightless circle the other way with a drifting horizon
    shot.pos.y += k * (6 + 3 * show); orbitAround(shot, k * (0.15 * calm + 0.6 * show));
    shot.fov += 5 * k + 4 * show * k; shot.target.y -= 1.5 * k;
    roll = k * (0.05 * Math.sin(t * 0.38) * calm + 0.07 * show);
  } else if (kind === 'heart') {
    // a gentle push-in that breathes with the heartbeat, then a tender half-circle round the tree
    const ph = (t * 1.15) % 1;
    const beat = Math.exp(-Math.pow((ph - 0.1) * 14, 2)) + 0.6 * Math.exp(-Math.pow((ph - 0.3) * 14, 2));
    shot.pos.z -= 6 * k * smooth(5.0, 8.5, t); shot.pos.x += Math.sin(t * 0.7) * 1.8 * k;
    orbitAround(shot, -k * 0.45 * show); shot.pos.y += 3 * k * show; shot.target.y += 1.5 * k * show;
    shot.fov -= beat * 1.6 * k;
    roll = k * 0.04 * Math.sin(t * 0.55) * calm;
  }
  // while the words are up, glide most of the way back to the frontal words frame so they stay crisp and unobstructed
  const hold = words * 0.85;
  shot.pos.lerp(_w0, hold); shot.target.lerp(_w1, hold); shot.fov = THREE.MathUtils.lerp(shot.fov, fov0, hold);
  shot.roll = roll * (1 - hold) + pre;
}

const SCREEN_CFG = {
  frost: { light: { hemiSky: new THREE.Color(0x5a9ce0), hemiGround: new THREE.Color(0x1a3466), moon: new THREE.Color(0xa8d8ff), fill: new THREE.Color(0x4aa0ff), fog: new THREE.Color(0x14304e), fogMul: 0.8, bg: new THREE.Color(0x0a1a33), lightMul: 1.05, expo: 1.05 }, kind: 1, entry: 1.1, waveDur: 2.6, grade: 0.7, charge: (t, ti) => (ti > 0 ? 0.12 + 0.3 * Math.exp(-ti * 1.6) : smooth(0.4, 4.4, t) * 0.42) },
  starfall: { light: { hemiSky: new THREE.Color(0x7a6ad8), hemiGround: new THREE.Color(0x140c2c), moon: new THREE.Color(0xffdc98), fill: new THREE.Color(0xa080ff), fog: new THREE.Color(0x181238), fogMul: 0.55, bg: new THREE.Color(0x08061a), lightMul: 1.1, expo: 1.12 }, kind: 2, entry: 1.3, waveDur: 2.0, grade: 0.75, charge: (t, ti) => (ti > 0 ? Math.exp(-ti * 4) : smooth(3.45, 4.4, t)) },
  phoenix: { light: { hemiSky: new THREE.Color(0xff8a48), hemiGround: new THREE.Color(0x500c08), moon: new THREE.Color(0xffa850), fill: new THREE.Color(0xff3a20), fog: new THREE.Color(0x2e0a05), fogMul: 0.85, bg: new THREE.Color(0x1c0504), lightMul: 1.3 }, kind: 3, entry: 1.2, waveDur: 2.2, grade: 0.6, charge: (t, ti) => (ti > 0 ? 0.2 + 0.4 * Math.exp(-ti * 1.5) : smooth(0.6, 4.2, t) * 0.75) },
  galaxy: { light: { hemiSky: new THREE.Color(0x8a80ff), hemiGround: new THREE.Color(0x1c2050), moon: new THREE.Color(0xb8c8ff), fill: new THREE.Color(0xa060ff), fog: new THREE.Color(0x0e0c34), fogMul: 0.5, bg: new THREE.Color(0x0a0a2c), lightMul: 1.35, expo: 1.22 }, kind: 4, entry: 1.5, waveDur: 2.4, grade: 0.6, charge: (t, ti) => (ti > 0 ? 0 : smooth(1.4, 4.0, t)) },
  heart: { light: { hemiSky: new THREE.Color(0xff9ac8), hemiGround: new THREE.Color(0x4a1430), moon: new THREE.Color(0xffc2da), fill: new THREE.Color(0xff5c9a), fog: new THREE.Color(0x200818), fogMul: 0.6, bg: new THREE.Color(0x1a0612), lightMul: 1.15 }, kind: 5, entry: 1.4, waveDur: 2.4, grade: 0.5, charge: (t, ti) => (ti > 0 ? 0.35 : smooth(0.8, 4.0, t) * 0.7) },
};

const SIGNATURES = { frost: frostSignature, starfall: starfallSignature, phoenix: phoenixSignature, galaxy: galaxySignature, heart: heartSignature };

export function createSignature(kind, ctx) {
  const make = SIGNATURES[kind];
  if (!make) return null;
  const base = make(ctx);
  const extra = EXTRAS[kind] ? EXTRAS[kind](ctx) : null;
  const cfg = SCREEN_CFG[kind];
  const gallery = ctx.photos ? createModeGallery(kind, { root: ctx.root, glowTex: ctx.glowTex, photos: ctx.photos, TOP }) : null;
  const relight = { k: 0, ...cfg.light };
  const world = createWorldPiece(kind, ctx);
  const impact = createImpact(kind, ctx);
  const showpiece = createShowpiece(kind, ctx);
  const circle = createMagicCircle(kind, ctx);
  const flourish = createFlourish(kind, ctx);
  const taps = createTapBursts(kind, ctx);
  let curT = 0;
  return {
    ...base,
    // tap the sky while it plays: a burst of this ultimate's own icons blooms where you touched
    tap(point) { if (taps) taps.tap(point, curT); },
    shot(t, shot) {
      if (base.shot) base.shot(t, shot);
      finaleCam(kind, t, shot);
    },
    focus: base.focus || TOP,
    // per-mode screen treatment parameters (see spell-screen.js)
    screen(t, ti, out) {
      out.kind = cfg.kind;
      out.ti = ti;
      // the screen treatment owns only the transitions (entrance, charge, impact wave); once the wave has
      // swept the frame it hands the picture back untouched, exactly as crisp and bright as the classic mode
      out.k = ti > 0 ? 1 - smooth(1.8, 3.4, ti) : 1;
      out.entry = smooth(0, cfg.entry, t);
      out.charge = cfg.charge(t, ti);
      out.wave = ti > 0 ? easeOut(ti / cfg.waveDur) * 2.6 : -1;
      out.grade = ti > 0 ? cfg.grade * (1 - smooth(2.4, 5.0, ti) * 0.72) : 0;   // the grade eases off so photos show their true colours
      out.focus = base.focus || TOP;
      out.lensR = base.lensR ? base.lensR() : 0;
      // the whole world is relit in the mode's colours: a hint while charging, fully from the impact on
      relight.k = (ti > 0 ? (0.45 + 0.55 * smooth(0, 1.2, ti)) * (1 - 0.45 * smooth(2.0, 4.5, ti)) : smooth(0.5, 4.4, t) * 0.45) * (1 - smooth(11.4, 13.2, t));
      out.relight = relight;
    },
    // the shared shock dome / ground ring are replaced by each mode's own impact
    keep: [...new Set([...base.keep, ...(extra ? extra.keep : [])])].filter((k) => k !== 'dome' && k !== 'groundRing'),
    update(args) {
      const a = (base.update(args) || 0);
      const b = extra ? (extra.update({ ...args, bird: base.bird }) || 0) : 0;
      if (gallery) gallery.update(args);
      if (world) world(args);
      if (impact) impact(args);
      if (showpiece) showpiece(args);
      if (circle) circle(args);
      if (flourish) flourish(args);
      if (taps) taps.update(args);
      curT = args.t;
      return a + b;
    },
  };
}
