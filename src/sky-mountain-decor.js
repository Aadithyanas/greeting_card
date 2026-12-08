import * as THREE from 'three';
import { TAU, mulberry32 } from './utils.js';

// Same height field as the mountain range in environment.js (keep in sync), so lights sit on the real crest.
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ridgeOctave = (x, y) => 1.0 - Math.abs(Math.sin(x) * Math.cos(y));
function alpineHeight(a, d) {
  const warp = Math.sin(a * 3.0 + d * 0.025) * 0.65;
  const r1 = ridgeOctave(a * 4.5 + warp, d * 0.032);
  const r2 = ridgeOctave(a * 10.5 - warp * 1.4 + 1.2, d * 0.055 + 0.8);
  const r3 = ridgeOctave(a * 21.0 + 2.4, d * 0.095);
  const raw = Math.pow(r1, 1.7) * 0.56 + Math.pow(r2, 2.0) * 0.30 + Math.pow(r3, 2.2) * 0.14;
  return raw * (1.0 - 0.36 * Math.exp(-Math.pow(Math.sin(a * 0.5), 2) * 28.0));
}
function mountainPoint(a, d, out) {
  const r = 78 + d * 0.92;
  const edgeFade = smooth(0, 28, d) * (1 - smooth(84, 112, d));
  const y = Math.pow(alpineHeight(a, d), 1.35) * 44 * edgeFade - 4.0;
  return out.set(Math.sin(a) * r, y, -Math.cos(a) * r);
}

const T_GARLAND = 0;
const T_BEACON = 1;
const T_TRAIL = 2;
const T_GLITTER = 3;
const T_LANTERN = 4;
const T_SPARKLE = 5;

/**
 * Sky & mountain decorations, all in ONE GPU point cloud (one draw call, no lights):
 * - festive fairy-light garlands traced along the mountain ridgelines (gentle colour chase)
 * - star beacons on the tallest summits
 * - warm lantern trails zig-zagging up the slopes
 * - glitter twinkling on the snowy peaks
 * - sky lanterns drifting up from behind the mountains
 * - large four-point star sparkles twinkling across the sky
 */
export function createSkyMountainDecor(scene) {
  const rand = mulberry32(20261224);
  const pos = [];
  const data = []; // type, phase, size, aux
  const col = [];
  const p = new THREE.Vector3();
  const c = new THREE.Color();
  const push = (v, type, phase, size, aux, color) => {
    pos.push(v.x, v.y, v.z);
    data.push(type, phase, size, aux);
    c.set(color);
    col.push(c.r, c.g, c.b);
  };

  // --- ridge crest (silhouette seen from the village) ---
  // Read it straight from the mountain mesh (a 360° PlaneGeometry of width TAU) so every light sits exactly
  // on the rendered surface; fall back to the analytic height field if the mesh is not found.
  let mesh = null;
  scene.traverse((o) => {
    if (!mesh && o.isMesh && o.geometry?.type === 'PlaneGeometry' && Math.abs((o.geometry.parameters?.width || 0) - TAU) < 1e-4) mesh = o;
  });
  const crest = [];
  if (mesh) {
    const { widthSegments: ws, heightSegments: hs } = mesh.geometry.parameters;
    const P = mesh.geometry.attributes.position;
    const cols = [];
    for (let ix = 0; ix <= ws; ix += 1) {
      let best = -1e9;
      let bi = 0;
      for (let iy = 0; iy <= hs; iy += 1) {
        const i = iy * (ws + 1) + ix;
        const elev = (P.getY(i) - 6) / Math.hypot(P.getX(i), P.getZ(i));
        if (elev > best) { best = elev; bi = i; }
      }
      cols.push(new THREE.Vector3(P.getX(bi), P.getY(bi), P.getZ(bi)));
    }
    const PER = 4;
    for (let k = 0; k < cols.length - 1; k += 1) {
      for (let j = 0; j < PER; j += 1) {
        const v = cols[k].clone().lerp(cols[k + 1], j / PER);
        crest.push({ a: Math.atan2(v.x, -v.z), d: (Math.hypot(v.x, v.z) - 78) / 0.92, y: v.y, v });
      }
    }
  } else {
    for (let i = 0; i < 900; i += 1) {
      const a = (i / 900) * TAU;
      let best = -1e9;
      let bd = 30;
      for (let d = 18; d <= 96; d += 3) {
        mountainPoint(a, d, p);
        const elev = p.y / (78 + d * 0.92);
        if (elev > best) { best = elev; bd = d; }
      }
      mountainPoint(a, bd, p);
      crest.push({ a, d: bd, y: p.y, v: p.clone() });
    }
  }
  // garlands: two strands, warm gold and icy blue, slightly below the crest so they hug the snow
  const garlandColors = [0xffd27a, 0x9fe4ff, 0xff9ec4, 0xfff0c8];
  crest.forEach((cr, i) => {
    if (cr.y < 6) return; // skip valleys (and the dip behind the castle)
    p.copy(cr.v);
    p.y += 0.7;
    push(p, T_GARLAND, i * 0.37, 3.2 + rand() * 0.8, i, garlandColors[(i >> 2) % garlandColors.length]);
  });

  // --- summit beacons on the 12 tallest, well-separated peaks ---
  const sorted = crest.slice().sort((x, y) => y.y - x.y);
  const beacons = [];
  for (const cr of sorted) {
    if (beacons.length >= 12) break;
    if (beacons.some((b) => Math.abs(Math.atan2(Math.sin(b.a - cr.a), Math.cos(b.a - cr.a))) < 0.32)) continue;
    beacons.push(cr);
    p.copy(cr.v);
    p.y += 2.2;
    push(p, T_BEACON, rand() * TAU, 9 + rand() * 2, beacons.length, [0xfff2c8, 0xffd27a, 0xa8ecff][beacons.length % 3]);
  }

  // --- lantern trails: little lodges' paths zig-zagging up toward a summit ---
  beacons.slice(0, 6).forEach((b, k) => {
    const steps = 70;
    for (let i = 0; i < steps; i += 1) {
      const t = i / steps;
      const a = b.a + Math.sin(t * Math.PI * 6) * 0.045 * (1 - t);
      const d = 6 + (b.d - 6) * t;
      mountainPoint(a, d, p);
      p.y = Math.max(p.y, -3.6) + 1.1;
      push(p, T_TRAIL, t * 9 + k, 2.0, t, k % 2 ? 0xffb85a : 0xffe0a0);
    }
  });

  // --- glitter on snowy peaks ---
  let g = 0;
  for (let tries = 0; tries < 20000 && g < 900; tries += 1) {
    const a = rand() * TAU;
    const d = 14 + rand() * 80;
    mountainPoint(a, d, p);
    if (p.y < 14) continue;
    p.y += 1.0;
    push(p, T_GLITTER, rand() * 50, 1.4 + rand() * 0.9, rand(), rand() < 0.7 ? 0xeaf6ff : 0xffe6b0);
    g += 1;
  }

  // --- drifting sky lanterns (positions animated in the shader) ---
  for (let i = 0; i < 46; i += 1) {
    const a = rand() * TAU;
    const r = 70 + rand() * 60;
    p.set(Math.sin(a) * r, 0, -Math.cos(a) * r);
    push(p, T_LANTERN, rand(), 2.6 + rand() * 1.4, 0.35 + rand() * 0.5, rand() < 0.8 ? 0xffa848 : 0xff7a6a);
  }

  // --- big four-point star sparkles across the sky ---
  for (let i = 0; i < 90; i += 1) {
    const a = rand() * TAU;
    const el = THREE.MathUtils.degToRad(14 + rand() * 62);
    const R = 230;
    p.set(Math.sin(a) * Math.cos(el) * R, Math.sin(el) * R - 10, -Math.cos(a) * Math.cos(el) * R);
    push(p, T_SPARKLE, rand() * TAU, 5 + rand() * 7, 0.4 + rand() * 1.2, [0xffffff, 0xcfe8ff, 0xffe9c0, 0xffd0e8][i % 4]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('aData', new THREE.Float32BufferAttribute(data, 4));
  geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3));
  geometry.computeBoundingSphere();

  const uniforms = { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uPulse: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: /* glsl */`
      attribute vec4 aData;
      attribute vec3 aColor;
      uniform float uTime, uPixelRatio, uPulse;
      varying vec3 vCol;
      varying float vAlpha;
      varying float vType;
      void main() {
        float type = aData.x;
        float ph = aData.y;
        float size = aData.z;
        float aux = aData.w;
        vec3 pos = position;
        float a = 1.0;
        if (type < 0.5) {
          // garland: soft colour chase running along the ridge
          a = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * 1.6 - aux * 0.21), 2.0);
        } else if (type < 1.5) {
          // beacon: slow breathing glow
          a = 0.7 + 0.3 * sin(uTime * 1.1 + ph) + uPulse * 0.3;
        } else if (type < 2.5) {
          // lantern trail: a warm pulse climbing the path
          a = 0.5 + 0.5 * pow(0.5 + 0.5 * sin(uTime * 2.2 - ph * 1.3), 3.0);
        } else if (type < 3.5) {
          // glitter: brief sharp twinkles
          float tw = fract(uTime * (0.18 + aux * 0.22) + ph);
          a = 0.08 + smoothstep(0.92, 0.97, tw) * (1.0 - smoothstep(0.97, 1.0, tw)) * 2.4;
        } else if (type < 4.5) {
          // sky lantern: rise slowly, sway, fade in/out
          float cycle = fract(uTime * 0.012 * aux + ph);
          pos.y = 4.0 + cycle * 70.0;
          pos.x += sin(uTime * 0.3 + ph * 20.0) * 2.5;
          pos.z += cos(uTime * 0.25 + ph * 17.0) * 2.5;
          a = smoothstep(0.0, 0.12, cycle) * (1.0 - smoothstep(0.75, 1.0, cycle)) * (0.8 + 0.2 * sin(uTime * 7.0 + ph * 40.0));
        } else {
          // big star sparkle
          a = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * aux + ph), 4.0);
        }
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        float dist = max(1.0, -mv.z);
        float px = type > 4.5 ? size * uPixelRatio * (0.65 + 0.35 * a) : max(size * uPixelRatio * (300.0 / dist), (type > 2.5 && type < 3.5 ? 2.4 : 4.0) * uPixelRatio);
        gl_PointSize = clamp(px, 0.0, type > 0.5 && type < 1.5 ? 64.0 : 28.0);
        vCol = aColor;
        vAlpha = a;
        vType = type;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vCol;
      varying float vAlpha;
      varying float vType;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q);
        float core = smoothstep(0.5, 0.0, d);
        float glow = exp(-d * 7.0);
        float rays = 0.0;
        if (vType > 0.5 && vType < 1.5 || vType > 4.5) {
          rays = (exp(-abs(q.x) * 38.0) * exp(-abs(q.y) * 3.2) + exp(-abs(q.y) * 38.0) * exp(-abs(q.x) * 3.2)) * smoothstep(0.5, 0.05, d);
          core *= vType > 4.5 ? 0.35 : 0.6;
        }
        if (vType > 3.5 && vType < 4.5) {
          // paper lantern: taller warm body with a bright flame-lit centre
          vec2 l = q * vec2(1.9, 1.35);
          float body = smoothstep(0.32, 0.18, length(l));
          core = body * 0.9 + exp(-d * 9.0) * 0.6;
          glow = exp(-d * 4.0) * 0.5;
        }
        float lum = core * 1.25 + glow * 0.55 + rays * 1.1;
        float alpha = vAlpha * clamp(lum, 0.0, 1.0);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(vCol * lum * vAlpha, alpha);
      }
    `,
  });
  material.fog = false;
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 6;
  points.userData.noCull = true;
  scene.add(points);

  return {
    points,
    update(t, { pixelRatio = 1, pulse = 0 } = {}) {
      uniforms.uTime.value = t;
      uniforms.uPixelRatio.value = pixelRatio;
      uniforms.uPulse.value = pulse;
    },
    setQuality(tier) {
      points.visible = tier !== 'low';
    },
  };
}
