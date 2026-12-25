import * as THREE from 'three';

/**
 * Arcane Scrolls · per-mode photo galleries for the finale.
 *
 * Each ultimate shows the photos its own way — its own layout, its own card material, its own entrance and
 * its own exit:
 *
 *   frost    Frost Mirror Crown — tall ice mirrors rise out of the snow in an arc behind the tree, frozen over; the frost
 *                      cracks off cell by cell to reveal each photo; floating ice shards carry more photos above
 *                      the words. Exit: they shatter into light.
 *   starfall Star Map     — every photo falls from the sky as a meteor into its place on a star map ringing the words,
 *                      materialising out of stardust; golden constellation lines join them. Exit: they rise back
 *                      into the sky as stars.
 *   phoenix  Phoenix Wings     — photos burst out of the phoenix as burning feathers, fanned out in two great wings that
 *                      beat with it; each photo burns *into* existence. Exit: they burn away.
 *   galaxy   Orbital Planets — photos are planets on three inclined Kepler orbits; each is stretched out of the
 *                      singularity and scanned in like a hologram. Exit: spiral back into the centre.
 *   heart    Heart Album — polaroids flutter down like petals, flipping as they fall, onto a giant heart outline;
 *                      a heart-shaped iris opens on each photo and the whole heart beats. Exit: drawn into the
 *                      heart's centre.
 */
const TAU = Math.PI * 2;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const easeIn = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * u; };
const easeOutBack = (x) => { const c = 1.7; const u = Math.min(1, Math.max(0, x)) - 1; return 1 + (c + 1) * u * u * u + c * u * u; };

const CARD_VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const CARD_FRAG = /* glsl */`
  uniform sampler2D map; uniform float uHasMap; uniform mat3 uvT;
  uniform float uReveal, uA, uT, uSeed, uBright, uStyle, uAspect;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
  float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.07 + 3.1; a *= 0.5; } return s; }
  vec3 voro(vec2 p) { vec2 n = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0; vec2 id = vec2(0.0);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 o = vec2(hash(n + g), hash(n + g + 19.3));
      float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; id = n + g; } else if (d < d2) d2 = d; }
    return vec3(d2 - d1, hash(id), 0.0); }
  float heartSdf(vec2 p) { p.x = abs(p.x); p.y += 0.62;
    if (p.y + p.x > 1.0) return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
    return sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y); }
  vec3 photo(vec2 q) {
    vec3 c = uHasMap > 0.5 ? texture2D(map, (uvT * vec3(q, 1.0)).xy, -0.6).rgb : vec3(0.85, 0.82, 0.78);
    return c * uBright;
  }
  void main() {
    int st = int(uStyle + 0.5);
    vec2 uv = vUv;
    // frame widths (x is scaled by the card aspect so borders look even)
    vec2 b = st == 5 ? vec2(0.07 / uAspect, 0.07) : vec2(0.05 / uAspect, 0.05);
    float bottom = st == 5 ? 0.2 : b.y;             // polaroid: a deeper bottom border
    vec2 q = (uv - vec2(b.x, bottom)) / (vec2(1.0) - vec2(2.0 * b.x, bottom + b.y));
    bool inside = q.x >= 0.0 && q.x <= 1.0 && q.y >= 0.0 && q.y <= 1.0;
    vec3 col; float a = 1.0;
    vec2 cuv = (uv - 0.5) * vec2(uAspect, 1.0);
    if (st == 1) {
      // ICE MIRROR: frozen glass frame, frost cracks away cell by cell
      vec3 vr = voro(uv * vec2(uAspect, 1.0) * 7.0 + uSeed);
      float clear = step(vr.y, uReveal * 1.15 - 0.05);
      float crack = smoothstep(0.06, 0.0, vr.x);
      float nearRev = smoothstep(0.18, 0.0, abs(vr.y - (uReveal * 1.15 - 0.05)));
      vec3 frost = mix(vec3(0.62, 0.8, 0.95), vec3(0.92, 0.97, 1.0), fbm(uv * 14.0 + uSeed));
      vec3 ph = inside ? photo(q) * vec3(0.9, 0.97, 1.08) : frost * 0.75;
      col = mix(frost, ph, inside ? clear : 0.0);
      col += vec3(0.6, 0.9, 1.0) * crack * (inside ? (1.0 - clear) * 0.6 + nearRev * 0.9 : 0.5);
      float rim = smoothstep(0.42, 0.5, max(abs(uv.x - 0.5) * 1.0, abs(uv.y - 0.5)));
      col += vec3(0.55, 0.85, 1.0) * rim * 0.8;
      a = inside ? mix(0.82, 1.0, clear) : 0.75;
    } else if (st == 2) {
      // STAR MAP: midnight mat, gold hairline, photo condenses out of stardust
      col = inside ? photo(q) : vec3(0.05, 0.06, 0.16);
      float line = (1.0 - step(0.012, abs(uv.x - b.x * 0.5))) + (1.0 - step(0.012, abs(uv.x - 1.0 + b.x * 0.5)));
      float edge = max(smoothstep(b.x * 0.65, b.x * 0.4, min(uv.x, 1.0 - uv.x)), smoothstep(b.y * 0.65, b.y * 0.4, min(uv.y, 1.0 - uv.y)));
      col = mix(col, vec3(1.0, 0.84, 0.48), inside ? 0.0 : edge);
      float h = hash(floor(uv * vec2(uAspect, 1.0) * 70.0) + uSeed);
      float on = step(h, uReveal * 1.1 - 0.05);
      float glint = smoothstep(0.08, 0.0, abs(h - (uReveal * 1.1 - 0.05)));
      if (inside) { col = mix(vec3(0.02, 0.03, 0.1), col, on); col += vec3(1.0, 0.88, 0.6) * glint * 1.4; a = mix(0.5, 1.0, on); }
      float corner = exp(-length(cuv - vec2(0.5 * uAspect, 0.5) + vec2(0.0)) * 30.0);
      col += vec3(1.0, 0.9, 0.6) * (exp(-length(uv - vec2(0.0, 1.0)) * 30.0) + exp(-length(uv - vec2(1.0, 1.0)) * 30.0) + exp(-length(uv - vec2(0.0, 0.0)) * 30.0) + exp(-length(uv - vec2(1.0, 0.0)) * 30.0)) * 1.2;
    } else if (st == 3) {
      // BURNING FEATHER: the photo burns *into* existence, edges smoulder
      float n = fbm(uv * vec2(uAspect, 1.0) * 4.5 + uSeed);
      float d = length(cuv) * 0.9;
      float th = uReveal * 1.6 - 0.2;
      float v = n * 0.6 + d * 0.55;
      if (v > th + 0.05) discard;
      float edgeB = smoothstep(0.08, 0.0, abs(v - th));
      vec3 char = mix(vec3(0.12, 0.02, 0.0), vec3(0.45, 0.08, 0.02), n);
      col = inside ? photo(q) * vec3(1.06, 0.95, 0.85) : char;
      col = mix(col, vec3(1.0, 0.55, 0.12), edgeB * 0.9) + vec3(1.0, 0.85, 0.4) * pow(edgeB, 3.0) * 0.8;
      // smouldering frame embers
      if (!inside) col += vec3(1.0, 0.35, 0.05) * smoothstep(0.6, 0.85, fbm(uv * 20.0 + uT * 0.8 + uSeed)) * 0.9;
      a = 1.0;
    } else if (st == 4) {
      // HOLOGRAM PLANET: scanned in from the bottom, scanlines, rgb split, cyan/violet rim
      float line = uReveal * 1.25 - 0.1;
      if (uv.y > line + 0.02) discard;
      float scanB = exp(-pow((uv.y - line) * 60.0, 2.0));
      float split = (1.0 - uReveal) * 0.02 + 0.003 * (1.0 - smoothstep(0.8, 1.0, uReveal));   // locks into a clean image
      vec3 c = inside ? vec3(photo(q + vec2(split, 0.0)).r, photo(q).g, photo(q - vec2(split, 0.0)).b) : vec3(0.0);
      float scan = mix(0.88 + 0.12 * sin(uv.y * 260.0 + uT * 8.0), 1.0, smoothstep(0.85, 1.0, uReveal));
      col = c * scan;
      float rim = smoothstep(0.38, 0.5, max(abs(uv.x - 0.5), abs(uv.y - 0.5)));
      vec3 holo = mix(vec3(0.3, 0.9, 1.0), vec3(0.75, 0.45, 1.0), uv.y + 0.2 * sin(uT * 2.0 + uSeed));
      col = inside ? col : holo * 0.25;
      col += holo * rim * 0.9 + vec3(0.6, 1.0, 1.0) * scanB * 1.6;
      a = inside ? 1.0 : 0.6;
    } else {
      // POLAROID HEART: white polaroid, heart iris opens on the photo
      vec2 hq = (q - 0.5) * vec2(1.0, 1.0) * 2.2;
      float s = heartSdf(hq / max(uReveal * 2.4, 0.001));
      float open = max(smoothstep(0.03, -0.03, s), smoothstep(0.82, 1.0, uReveal));   // the heart iris finally opens onto the whole photo
      vec3 paper = vec3(1.0, 0.95, 0.96) - vec3(0.0, 0.05, 0.03) * fbm(uv * 30.0);
      col = inside ? mix(vec3(1.0, 0.75, 0.84), photo(q), open) + vec3(1.0, 0.4, 0.65) * exp(-s * s * 300.0) * (1.0 - smoothstep(0.9, 1.0, uReveal)) : paper;
      // a little heart on the bottom border
      vec2 hp = (uv - vec2(0.5, bottom * 0.5)) * vec2(uAspect, 1.0) / 0.05;
      if (!inside && heartSdf(hp) < 0.0) col = vec3(1.0, 0.35, 0.55);
      a = 1.0;
    }
    gl_FragColor = vec4(col, a * uA);
  }`;

function cardMaterial(style, seed) {
  return new THREE.ShaderMaterial({
    uniforms: {
      map: { value: null }, uHasMap: { value: 0 }, uvT: { value: new THREE.Matrix3() },
      uReveal: { value: 0 }, uA: { value: 0 }, uT: { value: 0 }, uSeed: { value: seed }, uBright: { value: 0.95 },
      uStyle: { value: style }, uAspect: { value: 0.75 },
    },
    vertexShader: CARD_VERT,
    fragmentShader: CARD_FRAG,
    transparent: true,
    depthWrite: true,      // particles behind a card must not haze over the photo
    side: THREE.DoubleSide,
    fog: false,
  });
}

const STYLE = { frost: 1, starfall: 2, phoenix: 3, galaxy: 4, heart: 5 };
const GLOW = { frost: 0x9fdcff, starfall: 0xffd890, phoenix: 0xff7a2a, galaxy: 0x9a8aff, heart: 0xff7aa8 };

export function createModeGallery(kind, { root, glowTex, photos, TOP }) {
  const style = STYLE[kind];
  if (!style) return null;
  const group = new THREE.Group();
  group.visible = false;
  root.add(group);
  const geo = new THREE.PlaneGeometry(1, 1);
  const N = 14;
  const cards = [];
  for (let i = 0; i < N; i += 1) {
    const mat = cardMaterial(style, Math.random() * 50);
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false; m.renderOrder = 12;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: GLOW[kind], transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    glow.frustumCulled = false; glow.renderOrder = 11;
    group.add(glow, m);
    cards.push({ m, mat, glow, i, slot: new THREE.Vector3(), pos: new THREE.Vector3(), h: 6, aspect: 0.75, wob: Math.random() * TAU, rnd: Math.random() });
  }
  // ---- layouts --------------------------------------------------------------------------------------
  const HEART_C = new THREE.Vector3(0, 21, -4);
  const ORBIT_C = new THREE.Vector3(0, 20, -4);
  const ORBITS = [{ r: 16, n: 4, sp: 0.45 }, { r: 25, n: 5, sp: 0.28 }, { r: 34, n: 5, sp: 0.18 }];
  const ORBIT_TILT = 1.15;
  cards.forEach((c, i) => {
    if (kind === 'frost') {
      if (i < 8) {                                    // tall ice mirrors in an arc behind the tree
        const a = -1.25 + (i / 7) * 2.5;
        c.slot.set(Math.sin(a) * 27, 10 + Math.abs(Math.sin(a)) * 2.5, -Math.cos(a) * 8 + 2);
        c.h = 12; c.aspect = 0.62;
      } else {                                        // floating ice shards above the words
        const k = i - 8; const a = -1.0 + (k / 5) * 2.0;
        c.slot.set(Math.sin(a) * 26, 39 + Math.cos(a * 2) * 2, -Math.cos(a) * 6 - 4);   // a crown above the words, never across them
        c.h = 6.4; c.aspect = 0.8;
      }
    } else if (kind === 'starfall') {                 // a star map ringing the words
      const a = -2.55 + (i / (N - 1)) * 5.1;
      c.slot.set(Math.sin(a) * 37, 21 + Math.cos(a) * 19, -2 - Math.abs(Math.cos(a)) * 4);   // a wider ring so the words sit in clear air
      c.h = 8.8 + (i % 3 === 0 ? 1.4 : 0); c.aspect = 0.78;
    } else if (kind === 'phoenix') {                  // two wings of feathers
      const side = i < 7 ? -1 : 1; const k = i % 7;
      const ang = 0.42 + (k / 6) * 1.05;              // two wings sweeping up and out above the words' ends
      const rr = 21 + k * 2.4 + (k % 2) * 2.5;
      c.side = side; c.ang = ang; c.rr = rr;
      c.slot.set(side * Math.cos(ang) * rr * 1.25, 27.5 + Math.sin(ang) * rr * 0.5, -8 - k * 0.6);
      c.h = 8.2 - k * 0.2; c.aspect = 0.72;
    } else if (kind === 'galaxy') {                   // planets on three inclined orbits
      let acc = 0; let oi = 0;
      for (; oi < ORBITS.length; oi += 1) { if (i < acc + ORBITS[oi].n) break; acc += ORBITS[oi].n; }
      oi = Math.min(oi, ORBITS.length - 1);
      c.orbit = ORBITS[oi]; c.oPhase = ((i - acc) / c.orbit.n) * TAU + oi * 0.7;
      c.h = 7.4 + oi * 1.2; c.aspect = 0.8;
    } else {                                          // polaroids on a giant heart outline
      // two mirrored arcs of the heart — the cusp and the tip stay clear so the words in the middle read cleanly
      const half = Math.ceil(N / 2); const j = i % half; const side = i < half ? 1 : -1;
      const tt = side * (0.62 + (j / Math.max(1, half - 1)) * (Math.PI - 1.15));
      const x = 16 * Math.pow(Math.sin(tt), 3);
      const y = 13 * Math.cos(tt) - 5 * Math.cos(2 * tt) - 2 * Math.cos(3 * tt) - Math.cos(4 * tt);
      c.slot.set(x * 1.8, HEART_C.y + (y + 1) * 1.3, HEART_C.z + 2 + Math.abs(x) * 0.1);
      c.h = 7.6; c.aspect = 0.8;
      c.tilt = (Math.random() - 0.5) * 0.35;
    }
    c.mat.uniforms.uAspect.value = c.aspect;
  });
  // ---- extras: constellation lines (starfall), orbit rings (galaxy) ----------------------------------
  let lines = null; let linePos = null;
  if (kind === 'starfall') {
    linePos = new Float32Array(N * 2 * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
    lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffdc90, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    lines.frustumCulled = false; lines.renderOrder = 10;
    group.add(lines);
  }
  let rings = [];
  if (kind === 'galaxy') {
    rings = ORBITS.map((o, oi) => {
      const pts = []; for (let k = 0; k <= 160; k += 1) { const a = (k / 160) * TAU; pts.push(new THREE.Vector3(Math.cos(a) * o.r, 0, Math.sin(a) * o.r)); }
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: oi === 1 ? 0xc0a0ff : 0x8ae0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
      l.frustumCulled = false; l.position.copy(ORBIT_C); l.rotation.x = ORBIT_TILT - Math.PI / 2; l.rotation.z = 0.12;
      group.add(l); return l;
    });
  }
  // a trail sprite per card for flying entrances
  const trails = cards.map(() => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: GLOW[kind], transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    s.frustumCulled = false; s.renderOrder = 11; group.add(s); return s;
  });
  const v = new THREE.Vector3(); const w = new THREE.Vector3();
  const orbitPos = (c, t, out) => {
    const o = c.orbit;
    const a = c.oPhase + t * o.sp;
    out.set(Math.cos(a) * o.r, 0, Math.sin(a) * o.r);
    out.applyAxisAngle(new THREE.Vector3(1, 0, 0), ORBIT_TILT - Math.PI / 2);
    out.applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.12);
    return out.add(ORBIT_C);
  };
  const assign = () => {
    const n = photos.count();
    cards.forEach((c, i) => {
      const tex = n ? photos.tex(i % n) : null;
      c.mat.uniforms.map.value = tex;
      c.mat.uniforms.uHasMap.value = tex ? 1 : 0;
    });
  };
  let lastCount = -1;
  return {
    group,
    update({ t, camera }) {
      const vis = t > 5.6 && t < 13.0;
      group.visible = vis;
      if (!vis) return;
      if (photos.count() !== lastCount) { lastCount = photos.count(); assign(); }
      const camPos = camera ? camera.position : v.set(0, 13, 47);
      const out = smooth(10.9, 12.7, t);              // exit progress
      const beat = Math.exp(-Math.pow(((t * 1.15) % 1 - 0.1) * 14, 2)) + 0.6 * Math.exp(-Math.pow(((t * 1.15) % 1 - 0.3) * 14, 2));
      cards.forEach((c, i) => {
        const u = c.mat.uniforms;
        u.uT.value = t;
        const tex = u.map.value;
        if (tex) { tex.updateMatrix(); u.uvT.value.copy(tex.matrix); }
        const lt = t - 5.8 - i * (kind === 'starfall' ? 0.16 : 0.11);   // staggered entrance
        const tr = trails[i];
        if (lt <= 0) { c.m.visible = false; c.glow.visible = false; tr.visible = false; return; }
        c.m.visible = true; c.glow.visible = true;
        let reveal = 1; let alpha = smooth(0, 0.25, lt) * (1 - out);
        let sx = 1; let sy = 1; let trailA = 0;
        c.m.rotation.set(0, 0, 0);
        if (kind === 'frost') {
          // rise out of the snow, frozen; the frost cracks away; exit: shatter (scale up + flash)
          const rise = easeOutBack((lt) / 1.0);
          c.pos.copy(c.slot); c.pos.y += -16 * (1 - rise) + Math.sin(t * 0.8 + c.wob) * 0.25;
          if (i >= 8) { c.pos.y = c.slot.y + Math.sin(t * 1.1 + c.wob) * 0.8; sx = sy = easeOutBack(lt / 0.7); }
          reveal = smooth(0.7, 1.9, lt);
          sx *= 1 + out * 0.6; sy *= 1 + out * 0.6;
          alpha *= 1 - out * 0.3;
          c.glow.material.opacity = (Math.exp(-Math.pow((lt - 0.9) * 3, 2)) * 0.6 + out * 0.8 * (1 - out)) * (1 - out);
        } else if (kind === 'starfall') {
          // fall from the sky as a meteor into the star map, condense out of stardust; exit: rise as stars
          const fall = easeIn(Math.min(1, lt / 0.7));
          w.set(c.slot.x * 0.4 + 30, 95, c.slot.z - 30);
          c.pos.lerpVectors(w, c.slot, fall);
          c.pos.y += Math.sin(t * 0.9 + c.wob) * 0.3 + easeIn(out) * 60;
          sx = sy = (0.2 + 0.8 * smooth(0.55, 0.9, lt)) * (1 - out * 0.85);
          reveal = smooth(0.75, 1.8, lt);
          trailA = lt < 0.75 ? 0.9 : 0;
          tr.position.copy(c.pos); tr.scale.setScalar(10);
          c.glow.material.opacity = Math.exp(-Math.pow((lt - 0.72) * 5, 2)) * 0.9 + out * 0.6;
        } else if (kind === 'phoenix') {
          // shot out of the phoenix as burning feathers, fanned in two wings that beat; exit: burn away
          const fly = easeOut(lt / 0.9);
          const flap = Math.sin(t * 2.3) * 0.12;
          const ang = c.ang + flap * c.side * -1 * (0.5 + c.ang * 0.4);
          w.set(c.side * Math.cos(ang) * c.rr * 1.25, 27.5 + Math.sin(ang) * c.rr * 0.5, c.slot.z);
          v.set(0, 27, -10);
          c.pos.lerpVectors(v, w, fly);
          c.m.rotation.z = c.side * (ang - Math.PI / 2) * 0.55;
          sx = sy = 0.3 + 0.7 * fly;
          reveal = smooth(0.4, 1.6, lt) * (1 - out);
          alpha = smooth(0, 0.15, lt);
          c.glow.material.opacity = (0.12 + Math.exp(-Math.pow((lt - 0.8) * 3, 2)) * 0.5) * (1 - out) + out * (1 - out) * 1.2;
        } else if (kind === 'galaxy') {
          // stretched out of the singularity onto its orbit, scanned in; exit: spiral back to the centre
          const emerge = easeOut(lt / 1.2);
          orbitPos(c, t - out * out * 3, w);
          c.pos.lerpVectors(ORBIT_C, w, emerge * (1 - easeIn(out)));
          sx = 0.25 + 0.75 * emerge; sy = (0.25 + 0.75 * emerge) * (1 + (1 - emerge) * 3);
          sx *= 1 - out * 0.8; sy *= 1 - out * 0.8;
          reveal = smooth(0.8, 1.9, lt);
          c.glow.material.opacity = 0.08 + Math.exp(-Math.pow((lt - 1.0) * 3, 2)) * 0.5;
          // back half of each orbit drifts behind the words: ghost it
          const back = smooth(-2, 4, c.pos.z - ORBIT_C.z);
          alpha *= 0.35 + 0.65 * back;
        } else {
          // flutter down like petals, flipping, onto the heart outline; it beats; exit: into the heart's centre
          const fall = easeOut(lt / 1.3);
          w.copy(c.slot); w.y += 34; w.x += Math.sin(c.wob) * 12;
          c.pos.lerpVectors(w, c.slot, fall);
          c.pos.x += Math.sin(lt * 3 + c.wob) * 2.5 * (1 - fall);
          c.pos.lerp(HEART_C, easeIn(out));
          c.m.rotation.y = (1 - fall) * (5 + c.rnd * 4);
          c.m.rotation.z = c.tilt + (1 - fall) * Math.sin(lt * 4 + c.wob) * 0.8;
          const pulse = 1 + beat * 0.08 * fall;
          sx = sy = pulse * (1 - out * 0.85);
          // pump outward on each beat
          c.pos.x += (c.slot.x - HEART_C.x) * beat * 0.04 * fall;
          c.pos.y += (c.slot.y - HEART_C.y) * beat * 0.04 * fall;
          reveal = smooth(1.1, 2.0, lt);
          c.glow.material.opacity = (0.06 + beat * 0.12) * fall + Math.exp(-Math.pow((lt - 1.3) * 3, 2)) * 0.5;
        }
        c.m.position.copy(c.pos);
        // face the camera, keep the per-mode roll/flip
        const rz = c.m.rotation.z; const ry = c.m.rotation.y;
        c.m.lookAt(camPos);
        c.m.rotateY(ry); c.m.rotateZ(rz);
        c.m.scale.set(c.h * c.aspect * sx, c.h * sy, 1);
        u.uReveal.value = reveal;
        u.uA.value = alpha;
        u.uBright.value = kind === 'galaxy' ? 1.05 : 0.95;
        c.glow.position.copy(c.pos); c.glow.scale.set(c.h * 1.8 * Math.max(sx, 0.3), c.h * 1.6 * Math.max(sy, 0.3), 1);
        c.glow.material.opacity *= 1 - out * (kind === 'phoenix' ? 0 : 0.5);
        tr.visible = trailA > 0;
        tr.material.opacity = trailA;
      });
      if (lines) {
        const la = smooth(7.4, 8.6, t) * (1 - out);
        lines.material.opacity = la * 0.95;
        for (let i = 0; i < N; i += 1) {
          const a = cards[i]; const b = cards[(i + 1) % N];
          const draw = smooth(7.2 + i * 0.08, 7.6 + i * 0.08, t);
          a.pos.toArray(linePos, i * 6);
          v.copy(a.pos).lerp(b.pos, i === N - 1 ? 0 : draw).toArray(linePos, i * 6 + 3);
        }
        lines.geometry.attributes.position.needsUpdate = true;
      }
      rings.forEach((l, k) => { l.material.opacity = smooth(6.2 + k * 0.3, 7.4 + k * 0.3, t) * (1 - out) * 0.9; l.scale.setScalar(1 - easeIn(out) * 0.9 + 0.001); });
    },
  };
}
