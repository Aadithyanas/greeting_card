import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/**
 * Arcane Scrolls · per-mode screen treatment.
 *
 * Every ultimate owns the whole screen in its own way — a different entrance transition, a different
 * "lens" while it charges, and a different full-map trigger wave that sweeps the whole frame on impact:
 *
 *   1 frost    — glass cracks on entry, frost creeps over the lens from the edges, then a freeze wave
 *                turns the whole world to ice behind its front
 *   2 starfall — the world falls dark and a starfield opens over it, warp streaks pull toward the
 *                falling star, then a golden starlight wave leaves every highlight glittering
 *   3 phoenix  — a burning edge sweeps up the screen, heat haze and rising embers, then a firestorm
 *                wave chars the world to ember red and gold
 *   4 galaxy   — the frame twists into a vortex, the black hole bends light (gravitational lens with
 *                an Einstein ring), then a cosmic wave repaints the world in nebula colours
 *   5 heart    — a heart-shaped iris opens on a heartbeat, soft rose glow and drifting heart bokeh,
 *                then a heart-shaped wave washes the valley in rose gold
 *
 * Runs in display space right before the film finish. Disabled (zero cost) when no spell is active.
 */
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FRAG = /* glsl */`
uniform sampler2D tDiffuse;
uniform vec2 uRes;
uniform vec2 uTextC;      // screen position of the blessing words
uniform float uTextK;     // 0..1 while the words are on screen
uniform float uKind, uT, uTi;
uniform float uEntry;     // 0 → 1 entrance transition progress
uniform float uCharge;    // build-up lens strength
uniform float uWave;      // full-map wave front radius (in aspect-corrected screen units), <0 = none
uniform float uGrade;     // how strongly the area behind the wave is repainted
uniform float uK;         // overall strength (fades out at the end)
uniform vec2 uFocus;      // screen uv of the mode's focus (crystal, meteor, sun, black hole, heart)
uniform vec2 uWaveC;      // screen uv where the full-map wave starts (the impact)
uniform float uFocusVis;
uniform float uLensR;     // galaxy: black hole screen radius
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
// cellular distance (voronoi edges) for ice
vec2 voro(vec2 p) {
  vec2 n = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 o = vec2(hash(n + g), hash(n + g + 19.3));
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return vec2(d1, d2);
}
float heartSdf(vec2 p) {
  // iq's heart, p centred, y up
  p.x = abs(p.x);
  p.y += 0.62;
  if (p.y + p.x > 1.0) return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
  return sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
}
// sparkle cells: a twinkling star at random positions
float stars(vec2 uv, float scale, float t) {
  vec2 g = uv * scale; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
  float h = hash(id);
  vec2 o = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
  float d = length(f - o * 0.7);
  float tw = 0.5 + 0.5 * sin(t * (2.0 + h * 5.0) + h * 40.0);
  float core = exp(-d * d * 900.0) + 0.35 * (exp(-abs(f.x - o.x * 0.7) * 120.0) + exp(-abs(f.y - o.y * 0.7) * 120.0)) * exp(-d * 14.0);
  return core * step(0.72, h) * tw;
}

void main() {
  vec2 uv = vUv;
  float asp = uRes.x / uRes.y;
  vec2 P = (uv - uWaveC) * vec2(asp, 1.0);           // aspect-corrected, around the impact
  float R = length(P);
  vec2 C = (uv - 0.5) * vec2(asp, 1.0);               // around the screen centre
  vec3 col;
  float k = uK;
  int kind = int(uKind + 0.5);

  if (kind == 1) {
    // ---------------- FROST ----------------
    // frost on the lens: coverage grows from the edges
    float edge = max(abs(C.x) / asp, abs(C.y)) * 2.0;          // 0 centre → 1 edge
    float n = fbm(uv * vec2(asp, 1.0) * 6.0);
    float cover = smoothstep(1.0 - uCharge, 1.0 - uCharge + 0.25, edge + (n - 0.5) * 0.5);
    vec2 vr = voro(uv * vec2(asp, 1.0) * 26.0);
    float crystal = smoothstep(0.06, 0.0, vr.y - vr.x);
    vec2 refr = (vec2(fbm(uv * 30.0), fbm(uv * 30.0 + 5.0)) - 0.5) * 0.02 * cover * (1.0 - smoothstep(0.8, 2.0, uTi) * 0.85);
    col = texture2D(tDiffuse, uv + refr).rgb;
    // freeze wave: behind the front the world turns to ice
    float behind = uWave > 0.0 ? smoothstep(uWave, uWave - 0.25, R) : 0.0;
    float front = uWave > 0.0 ? exp(-pow((R - uWave) * 14.0, 2.0)) : 0.0;
    if (uWave > 0.0) col = texture2D(tDiffuse, uv + normalize(P + 1e-4) * front * 0.012 / vec2(asp, 1.0) + refr).rgb;
    float L = luma(col);
    vec3 ice = mix(vec3(0.02, 0.06, 0.16), vec3(0.5, 0.74, 0.95), smoothstep(0.08, 1.0, L)) + vec3(0.7, 0.9, 1.0) * pow(L, 4.0) * 0.45;
    vec2 cr = voro(uv * vec2(asp, 1.0) * 9.0);
    float iceVein = smoothstep(0.035, 0.0, cr.y - cr.x) * behind * 0.0;
    ice = mix(ice, col * vec3(0.9, 1.0, 1.12), 0.7);                // keep some of the true colour under the ice
    col = mix(col, ice, behind * uGrade * 0.55) + vec3(0.6, 0.85, 1.0) * iceVein * 0.35 * uGrade;
    col += vec3(0.7, 0.92, 1.0) * front * 0.55;
    // the frost layer itself
    vec3 frostCol = mix(col, vec3(0.8, 0.92, 1.0), 0.3 + crystal * 0.15);
    col = mix(col, frostCol, cover * 0.38);                      // a delicate frosted vignette, not a cracked lens
    // entrance: the lens cracks like ice
    if (uEntry < 1.0) {
      float a = atan(C.y, C.x);
      float rays = 0.0;
      for (int i = 0; i < 9; i++) {
        float fi = float(i);
        float ang = fi * 0.698 + hash(vec2(fi, 2.0)) * 0.5;
        float wob = (noise(vec2(length(C) * 9.0, fi)) - 0.5) * 0.18;
        float da = abs(mod(a - ang + wob + 3.14159, 6.28318) - 3.14159) * length(C);
        rays += exp(-da * da * 40000.0) * step(length(C), uEntry * 1.6);
      }
      vec2 rv = voro(C * 7.0);
      float rings = smoothstep(0.03, 0.0, rv.y - rv.x) * step(length(C), uEntry * 1.1) * 0.6;
      float crack = clamp(rays + rings, 0.0, 1.0) * (1.0 - smoothstep(0.55, 1.0, uEntry));
      col += vec3(0.75, 0.9, 1.0) * stars(uv * vec2(asp, 1.0) + 2.0, 70.0, uT * 4.0) * (1.0 - uEntry) * 1.4;   // diamond dust instead of cracks
      col = mix(col, vec3(0.85, 0.97, 1.0), crack * 0.0);
      col += vec3(0.5, 0.8, 1.0) * exp(-length(C) * 6.0) * (1.0 - uEntry) * 0.5;
    }
  } else if (kind == 2) {
    // ---------------- STARFALL ----------------
    // warp streaks toward the falling star
    vec2 dir = uv - uFocus;
    vec3 acc = vec3(0.0); float wsum = 0.0;
    for (int i = 0; i < 10; i++) {
      float s = float(i) / 9.0;
      float w = 1.0 - s * 0.7;
      acc += texture2D(tDiffuse, uv - dir * s * 0.025 * uCharge).rgb * w; wsum += w;
    }
    col = acc / wsum;
    float L = luma(col);
    // night falls on entry: everything but the brightest lights sinks into indigo, and stars open
    float dark = uEntry * (1.0 - uTi * 0.0);
    vec3 night = mix(col * vec3(0.62, 0.66, 0.9), col, smoothstep(0.45, 0.9, L));
    float nightK = dark * (uWave > 0.0 ? 1.0 - smoothstep(0.0, 0.6, uWave) * 0.6 : 1.0);
    col = mix(col, night, nightK * 0.4);
    float sky = smoothstep(0.5, 0.08, L) * smoothstep(0.25, 0.6, uv.y);
    col += vec3(1.0, 0.92, 0.75) * stars(uv * vec2(asp, 1.0), 55.0, uT * 3.0) * sky * nightK * 3.0;
    col += vec3(0.7, 0.8, 1.0) * stars(uv * vec2(asp, 1.0) + 3.0, 110.0, uT * 4.0) * sky * nightK * 2.0;
    col += vec3(0.9, 0.95, 1.0) * stars(uv * vec2(asp, 1.0) + 7.0, 220.0, uT * 5.0) * sky * nightK * 1.2;
    // chromatic shift along the warp
    col.b += uCharge * 0.08 * length(dir);
    // golden starlight wave
    if (uWave > 0.0) {
      float behind = smoothstep(uWave, uWave - 0.3, R);
      float front = exp(-pow((R - uWave) * 12.0, 2.0));
      vec3 gold = col * vec3(1.12, 1.0, 0.82) + vec3(0.06, 0.04, 0.0);
      col = mix(col, gold, behind * uGrade);
      float glit = stars(uv * vec2(asp, 1.0) + 9.0, 95.0, uT * 2.0) * smoothstep(0.35, 0.8, L);
      col += vec3(1.0, 0.9, 0.6) * glit * behind * uGrade * 1.6;
      col += vec3(1.0, 0.85, 0.5) * front * 0.6 + vec3(0.6, 0.6, 1.0) * exp(-pow((R - uWave + 0.05) * 12.0, 2.0)) * 0.3;
    }
  } else if (kind == 3) {
    // ---------------- PHOENIX ----------------
    float heat = uCharge * (0.4 + 0.6 * smoothstep(0.8, 0.0, uv.y)) + (uWave > 0.0 ? smoothstep(uWave, uWave - 0.3, R) * 0.5 * uGrade : 0.0);
    vec2 hz = vec2(noise(uv * vec2(18.0, 9.0) + vec2(0.0, -uT * 3.0)), noise(uv * vec2(18.0, 9.0) + vec2(5.0, -uT * 3.4))) - 0.5;
    heat *= 1.0 - smoothstep(1.0, 2.6, uTi) * 0.92;                 // the haze settles so the photo fans stay sharp
    col = texture2D(tDiffuse, uv + hz * 0.012 * heat).rgb;
    float L = luma(col);
    // warm grade
    vec3 warm = vec3(L * 1.25, L * 0.78, L * 0.42) + col * 0.35;
    col = mix(col, warm, uCharge * 0.35);
    // firestorm wave: chars the world into ember red and gold
    if (uWave > 0.0) {
      float n = fbm(uv * vec2(asp, 1.0) * 5.0 + vec2(0.0, -uT * 0.8));
      float Rn = R + (n - 0.5) * 0.18;
      float behind = smoothstep(uWave, uWave - 0.2, Rn);
      float front = exp(-pow((Rn - uWave) * 9.0, 2.0));
      vec3 ember = col * vec3(1.3, 0.68, 0.4) * (0.55 + 0.45 * smoothstep(0.1, 0.8, L)) + vec3(0.05, 0.005, 0.01);
      col = mix(col, ember, behind * uGrade);
      col += mix(vec3(1.0, 0.35, 0.05), vec3(1.0, 0.85, 0.4), n) * front * 1.1;
    }
    // rising embers over the whole screen
    vec2 eu = uv * vec2(asp, 1.0) * vec2(1.0, 1.0) + vec2(sin(uT * 0.7 + uv.y * 6.0) * 0.02, -uT * 0.22);
    float emb = stars(eu, 38.0, uT * 3.0) + stars(eu * 1.7 + 4.0, 38.0, uT * 2.2) * 0.6;
    col += vec3(1.0, 0.55, 0.15) * emb * (uCharge * 0.6 + (uWave > 0.0 ? 0.6 : 0.0)) * k;
    // entrance: a burning edge sweeps up the screen
    if (uEntry < 1.0) {
      float n2 = fbm(uv * vec2(asp, 1.0) * 6.0 + uT);
      float line = uEntry * 1.35 - 0.15 + (n2 - 0.5) * 0.25;
      float d = uv.y - line;
      float burnt = smoothstep(0.0, -0.02, d);
      float glow = exp(-d * d * 1400.0);
      col = mix(col * 0.6, col, burnt);             // a warm dawn line rises — never a black frame
      col += mix(vec3(1.0, 0.55, 0.2), vec3(1.0, 0.92, 0.65), glow) * glow * 0.55;
      col += vec3(1.0, 0.45, 0.1) * exp(-max(d, 0.0) * 18.0) * step(0.0, d) * 0.25;
    }
  } else if (kind == 4) {
    // ---------------- GALAXY ----------------
    vec2 suv = uv;
    // entrance: the frame twists into a vortex around the centre
    if (uEntry < 1.0) {
      float tw = (1.0 - uEntry) * (1.0 - uEntry) * 1.1 * exp(-length(C) * 1.6);
      float s = sin(tw), c = cos(tw);
      vec2 q = mat2(c, -s, s, c) * C;
      suv = q / vec2(asp, 1.0) + 0.5;
    }
    // gravitational lens around the black hole
    vec2 Pd = (suv - uFocus) * vec2(asp, 1.0);
    float r = length(Pd);
    float rs = uLensR * uFocusVis;
    if (rs > 0.0005) {
      float bend = rs * rs / max(r, rs * 0.6);
      suv -= normalize(Pd + 1e-5) * bend / vec2(asp, 1.0) * 1.4;
    }
    col = texture2D(tDiffuse, suv).rgb;
    if (rs > 0.0005) {
      float ring = exp(-pow((r - rs * 1.6) / (rs * 0.18 + 0.002), 2.0));
      col = col * smoothstep(rs * 0.95, rs * 1.25, r) + vec3(1.0, 0.85, 0.65) * ring * 0.9;
    }
    float L = luma(col);
    // darkness gathers toward the hole while it forms
    col *= 1.0 - uCharge * 0.18 * smoothstep(0.3, 1.0, length(C));
    // cosmic wave: repaints the world in nebula colours
    if (uWave > 0.0) {
      float behind = smoothstep(uWave, uWave - 0.3, R);
      float front = exp(-pow((R - uWave) * 11.0, 2.0));
      float ang = atan(P.y, P.x);
      vec3 neb = mix(vec3(0.03, 0.01, 0.12), vec3(0.16, 0.5, 0.85), smoothstep(0.15, 0.85, L));
      neb = mix(neb, vec3(0.9, 0.42, 0.85), smoothstep(0.6, 0.98, L) * (0.5 + 0.5 * sin(ang * 3.0 + uT)));
      neb = neb * 0.4 + col * 0.75;
      col = mix(col, neb, behind * uGrade);
      float sky = smoothstep(0.3, 0.05, L);
      col += vec3(0.8, 0.85, 1.0) * stars(uv * vec2(asp, 1.0), 110.0, uT) * sky * behind * uGrade * smoothstep(0.5, 0.8, uv.y) * (1.0 - uTextK * 0.8);   // stars stay in the sky, never over the words or the valley
      // chromatic split on the wave front
      vec2 off = normalize(P + 1e-4) * front * 0.01 / vec2(asp, 1.0);
      col.r = mix(col.r, texture2D(tDiffuse, suv + off).r, front);
      col.b = mix(col.b, texture2D(tDiffuse, suv - off).b, front);
      col += vec3(0.6, 0.5, 1.0) * front * 0.5;
    }
    if (uEntry < 1.0) col *= 0.85 + 0.15 * smoothstep(0.0, 0.7, uEntry);
  } else {
    // ---------------- HEART ----------------
    // soft rose glow (cheap 8-tap bloom-ish blur)
    col = texture2D(tDiffuse, uv).rgb;
    vec3 soft = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.785;
      soft += texture2D(tDiffuse, uv + vec2(cos(a), sin(a)) * 0.006 * vec2(1.0 / asp, 1.0) * 1.5).rgb;
    }
    soft /= 8.0;
    col = mix(col, max(col, soft * vec3(1.1, 0.88, 0.95)), 0.22 * k * (1.0 - smoothstep(1.0, 2.5, uTi)));
    float L = luma(col);
    // heart-shaped vignette
    vec2 hc = C / 0.62; hc.y -= 0.02;
    float hs = heartSdf(hc);
    col *= mix(1.0, mix(1.0, 0.8, smoothstep(-0.05, 0.6, hs)), uCharge * 0.9);
    col += vec3(0.35, 0.05, 0.15) * smoothstep(0.0, 0.7, hs) * uCharge * 0.5;
    // drifting heart bokeh
    vec2 bu = uv * vec2(asp, 1.0) * 6.0 + vec2(0.0, -uT * 0.25);
    vec2 bid = floor(bu); vec2 bf = fract(bu) - 0.5;
    float bh = hash(bid);
    float bsz = 0.12 + bh * 0.1;
    float bk = smoothstep(0.02, -0.04, heartSdf((bf - (vec2(hash(bid + 1.0), hash(bid + 2.0)) - 0.5) * 0.4) / bsz));
    col += vec3(1.0, 0.45, 0.65) * bk * step(0.7, bh) * 0.28 * k;
    // heart-shaped full-map wave
    if (uWave > 0.0) {
      float s = heartSdf((P * vec2(1.0, 1.0)) / max(uWave, 0.001)) * uWave;
      float behind = smoothstep(0.02, -0.15, s);
      float front = exp(-s * s * 900.0);
      vec3 rose = col * vec3(1.18, 0.86, 0.9) + vec3(0.08, 0.02, 0.04);
      col = mix(col, rose, behind * uGrade);
      col += vec3(1.0, 0.5, 0.7) * front * 0.9 + vec3(1.0, 0.85, 0.9) * exp(-s * s * 6000.0) * 0.5;
    }
    // entrance: a heart-shaped iris opens on two heartbeats
    if (uEntry < 1.0) {
      float beat = exp(-pow((uEntry - 0.18) * 14.0, 2.0)) + exp(-pow((uEntry - 0.42) * 14.0, 2.0));
      float open = smoothstep(0.35, 1.0, uEntry) * 2.6 + beat * 0.12 + 0.02;
      float s = heartSdf(C / open);
      col = mix(col * vec3(0.7, 0.55, 0.62) + vec3(0.06, 0.01, 0.03), col, smoothstep(0.02, -0.02, s));
      col += vec3(1.0, 0.35, 0.55) * exp(-s * s * 400.0) * 0.8;
      col += vec3(0.6, 0.1, 0.25) * beat * 0.25;
    }
  }
  gl_FragColor = vec4(mix(texture2D(tDiffuse, vUv).rgb, col, clamp(k, 0.0, 1.0)), 1.0);
}`;

export class SpellScreenPass extends Pass {
  constructor() {
    super();
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uRes: { value: new THREE.Vector2(1, 1) },
        uTextC: { value: new THREE.Vector2(0.5, 0.5) }, uTextK: { value: 0 },
        uKind: { value: 0 }, uT: { value: 0 }, uTi: { value: 0 },
        uEntry: { value: 1 }, uCharge: { value: 0 }, uWave: { value: -1 }, uGrade: { value: 0 }, uK: { value: 0 },
        uFocus: { value: new THREE.Vector2(0.5, 0.5) }, uWaveC: { value: new THREE.Vector2(0.5, 0.5) }, uFocusVis: { value: 0 }, uLensR: { value: 0 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
    }));
    this.uniforms = this.quad.material.uniforms;
    this.enabled = false;
  }

  setSize(w, h) { this.uniforms.uRes.value.set(w, h); }

  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  dispose() { this.quad.material.dispose(); this.quad.dispose(); }
}
