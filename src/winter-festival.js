import * as THREE from 'three';
import { TAU, damp, makeGlowTexture } from './utils.js';
import { groundHeight } from './environment.js';

/**
 * Winter Festival Life Layer (zero extra lights, all additive / instanced-friendly):
 * 1. Celestial Star-Whale pod — a mother and calf made of aurora light, swimming a slow loop
 *    through the sky with fresnel-glow bodies, constellation freckles and stardust wakes.
 * 2. Gingerbread troupe — six iced cookie dancers hopping in a ring around the campfire.
 * 3. Elf snowball duel — two elves trading arcing snowballs with puffs and comic recoils.
 * 4. Twin starlight comets spiralling up the Christmas tree as a gold/ice double helix,
 *    bursting into a flash at the star.
 * 5. Light ripples rolling outward across the mirror ice lake.
 */

// ---------- Shared soft-particle shader (per-point size + colour + alpha) ----------
function createSparkMaterial(glowTex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uMap: { value: glowTex },
      uScale: { value: 300 },
      uPixelRatio: { value: 1 },
    },
    vertexShader: /* glsl */`
      attribute float aSize;
      attribute vec4 aColor;
      uniform float uScale;
      uniform float uPixelRatio;
      varying vec4 vColor;
      void main() {
        vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uScale * uPixelRatio / max(0.1, -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap;
      varying vec4 vColor;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float core = smoothstep(0.22, 0.0, length(gl_PointCoord - 0.5));
        vec3 col = vColor.rgb * (tex.rgb + core * 0.9);
        gl_FragColor = vec4(col * vColor.a, tex.a * vColor.a);
        if (gl_FragColor.a < 0.003) discard;
      }
    `,
  });
}

class SparkPool {
  constructor(parent, count, glowTex) {
    this.count = count;
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.col = new Float32Array(count * 4);
    this.size = new Float32Array(count);
    this.base = new Float32Array(count);
    this.life = new Float32Array(count);
    this.maxLife = new Float32Array(count).fill(1);
    this.rgb = new Float32Array(count * 3);
    this.drag = new Float32Array(count);
    this.grav = new Float32Array(count);
    this.head = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = geo;
    this.material = createSparkMaterial(glowTex);
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    parent.add(this.points);
  }

  emit(x, y, z, vx, vy, vz, color, size, life, { drag = 0.6, gravity = 0 } = {}) {
    const i = this.head;
    this.head = (this.head + 1) % this.count;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.rgb[i * 3] = color.r; this.rgb[i * 3 + 1] = color.g; this.rgb[i * 3 + 2] = color.b;
    this.base[i] = size;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.drag[i] = drag;
    this.grav[i] = gravity;
  }

  update(dt, time) {
    const { pos, vel, col, size, life, maxLife, rgb, base } = this;
    for (let i = 0; i < this.count; i += 1) {
      if (life[i] <= 0) {
        if (col[i * 4 + 3] !== 0) { col[i * 4 + 3] = 0; size[i] = 0; }
        continue;
      }
      life[i] -= dt;
      const k = Math.exp(-this.drag[i] * dt);
      vel[i * 3] *= k; vel[i * 3 + 1] = vel[i * 3 + 1] * k - this.grav[i] * dt; vel[i * 3 + 2] *= k;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      const t = Math.max(0, life[i] / maxLife[i]);
      const twinkle = 0.75 + 0.25 * Math.sin(time * 23 + i * 1.7);
      col[i * 4] = rgb[i * 3]; col[i * 4 + 1] = rgb[i * 3 + 1]; col[i * 4 + 2] = rgb[i * 3 + 2];
      col[i * 4 + 3] = Math.min(1, t * 1.6) * twinkle;
      size[i] = base[i] * (0.35 + 0.65 * t);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
  }
}

export function createWinterFestival(scene) {
  const root = new THREE.Group();
  root.name = '冬日节庆生命层';
  scene.add(root);
  const glowTex = makeGlowTexture();
  const sparks = new SparkPool(root, 1400, glowTex);
  const pools = [sparks];

  // =========================================================================
  // 1. CELESTIAL STAR-WHALE POD
  // =========================================================================
  const whaleMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uSwim: { value: 0 },
      uColorA: { value: new THREE.Color(0x58e6ff) },
      uColorB: { value: new THREE.Color(0xb48cff) },
      uIntensity: { value: 1 },
    },
    vertexShader: /* glsl */`
      uniform float uTime;
      uniform float uSwim;
      varying vec3 vN;
      varying vec3 vView;
      varying vec3 vLocal;
      void main() {
        vec3 p = position;
        // Body undulation travelling from head (+z) to tail (-z)
        float back = smoothstep(0.6, -2.6, p.z);
        p.y += sin(p.z * 1.25 + uSwim) * 0.32 * back;
        vLocal = p;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uIntensity;
      varying vec3 vN;
      varying vec3 vView;
      varying vec3 vLocal;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
      void main() {
        float fres = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vView))), 0.0, 1.0), 2.2);
        float band = 0.5 + 0.5 * sin(vLocal.z * 2.2 - uTime * 1.6 + vLocal.y * 3.0);
        vec3 col = mix(uColorA, uColorB, smoothstep(-2.5, 2.5, vLocal.z + sin(uTime * 0.4) * 0.8));
        // Throat grooves on the belly
        float grooves = smoothstep(0.85, 1.0, sin(vLocal.x * 38.0)) * smoothstep(0.0, -0.4, vLocal.y) * smoothstep(-1.5, 1.4, vLocal.z);
        // Twinkling inner star field
        vec3 cell = floor(vLocal * 9.0);
        float star = step(0.965, hash(cell)) * (0.5 + 0.5 * sin(uTime * 3.0 + hash(cell + 3.1) * 40.0));
        float a = fres * 0.95 + band * 0.08 + grooves * 0.25 + star * 0.9;
        gl_FragColor = vec4(col * a * uIntensity + vec3(star) * 0.6 * uIntensity, 1.0);
      }
    `,
  });

  // Whale body: lathe around the Z axis
  const prof = [];
  const L = 6.0;
  for (let i = 0; i <= 40; i += 1) {
    const t = i / 40; // 0 = tail tip, 1 = nose
    const r = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.9) * 0.95 * (0.35 + 0.65 * t) + 0.02;
    prof.push(new THREE.Vector2(r, (t - 0.55) * L));
  }
  const bodyGeo = new THREE.LatheGeometry(prof, 48);
  bodyGeo.rotateX(Math.PI / 2); // lathe y-axis -> z-axis (nose at +z)
  bodyGeo.scale(1, 0.82, 1); // nose at +z, flukes at -z
  bodyGeo.computeVertexNormals();

  const flukeShape = new THREE.Shape();
  flukeShape.moveTo(0, 0);
  flukeShape.bezierCurveTo(0.5, -0.1, 1.3, -0.4, 1.7, -0.2);
  flukeShape.bezierCurveTo(1.2, -0.65, 0.5, -0.9, 0.12, -0.55);
  flukeShape.lineTo(0, -0.62);
  flukeShape.lineTo(-0.12, -0.55);
  flukeShape.bezierCurveTo(-0.5, -0.9, -1.2, -0.65, -1.7, -0.2);
  flukeShape.bezierCurveTo(-1.3, -0.4, -0.5, -0.1, 0, 0);
  const flukeGeo = new THREE.ShapeGeometry(flukeShape, 16);
  flukeGeo.rotateX(-Math.PI / 2);

  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.bezierCurveTo(0.6, 0.05, 1.5, -0.3, 1.9, -0.9);
  finShape.bezierCurveTo(1.2, -0.7, 0.5, -0.5, 0, -0.35);
  const finGeo = new THREE.ShapeGeometry(finShape, 14);
  finGeo.rotateX(-Math.PI / 2);

  function makeWhale(scale, colorA, colorB, intensity) {
    const mat = whaleMat.clone();
    mat.uniforms.uColorA.value = new THREE.Color(colorA);
    mat.uniforms.uColorB.value = new THREE.Color(colorB);
    mat.uniforms.uIntensity.value = intensity;
    const g = new THREE.Group();
    const swim = new THREE.Group();
    g.add(swim);
    const body = new THREE.Mesh(bodyGeo, mat);
    swim.add(body);
    const flukePivot = new THREE.Group();
    flukePivot.position.set(0, 0, -L * 0.55 + 0.1);
    const fluke = new THREE.Mesh(flukeGeo, mat);
    flukePivot.add(fluke);
    swim.add(flukePivot);
    const fins = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.62, -0.38, 1.0);
      const fin = new THREE.Mesh(finGeo, mat);
      fin.scale.x = side;
      fin.rotation.y = side * 0.25;
      pivot.add(fin);
      swim.add(pivot);
      fins.push({ pivot, side });
    }
    // Constellation freckles on the back
    const freckles = [];
    for (let i = 0; i < 26; i += 1) {
      const z = -1.6 + Math.random() * 3.6;
      const a = -0.9 + Math.random() * 1.8;
      const t = z / L + 0.55;
      const r = Math.pow(Math.sin(Math.PI * Math.pow(Math.min(0.99, Math.max(0.02, t)), 0.72)), 0.9) * 0.95 * (0.35 + 0.65 * t);
      freckles.push(new THREE.Vector3(Math.sin(a) * r * 1.01, Math.cos(a) * r * 0.83, z));
    }
    const frGeo = new THREE.BufferGeometry().setFromPoints(freckles);
    const fr = new THREE.Points(frGeo, new THREE.PointsMaterial({
      map: glowTex, size: 0.32, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    swim.add(fr);
    // Constellation lines between neighbouring freckles
    const linePts = [];
    for (let i = 0; i < freckles.length - 1; i += 2) linePts.push(freckles[i], freckles[i + 1]);
    const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(linePts), new THREE.LineBasicMaterial({
      color: colorA, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    swim.add(lines);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: colorA, transparent: true, opacity: scale < 1 ? 0.1 : 0.18, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.scale.set(L * 1.6, L * 1.0, 1);
    swim.add(halo);
    g.scale.setScalar(scale);
    root.add(g);
    return { g, swim, flukePivot, fins, mat, freckleMat: fr.material, scale };
  }

  const whales = [
    { ...makeWhale(1.0, 0x5ee8ff, 0xb98cff, 1.0), phase: 0, lag: 0 },
    { ...makeWhale(0.48, 0xffe3a0, 0x8df5d8, 1.15), phase: 0, lag: 0.05 },
  ];
  const whaleTint = [new THREE.Color(0x8cf0ff), new THREE.Color(0xd6b8ff), new THREE.Color(0xfff0c0)];
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const tailWorld = new THREE.Vector3();
  const calfOffset = new THREE.Vector3();
  function whalePath(u, out, offset = 0) {
    // A tilted figure-of-eight behind the village
    const a = u * TAU;
    // Framed to cross the upper sky of the panorama shot, above the ice palace
    out.set(
      -8 + Math.sin(a) * 40 + offset * Math.cos(a) * 3,
      19.5 + Math.sin(a * 2) * 2.5 + Math.sin(a * 3 + 1) * 1.2 + offset * 1.2,
      -34 + Math.sin(a * 2) * 8 + Math.cos(a) * 6,
    );
    return out;
  }

  // =========================================================================
  // 2. GINGERBREAD DANCE TROUPE AROUND THE CAMPFIRE
  // =========================================================================
  const campfire = new THREE.Vector3(-9.6, 0.05, 10.6);
  const cookieMat = new THREE.MeshPhysicalMaterial({ color: 0xb8692e, roughness: 0.62, sheen: 0.5, sheenColor: new THREE.Color(0xffc48a), clearcoat: 0.15 });
  const icingMat = new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.35, emissive: 0x332a22, emissiveIntensity: 0.2 });
  const chocoMat = new THREE.MeshPhysicalMaterial({ color: 0x241208, roughness: 0.2, clearcoat: 1 });
  const gumdrops = [0xe8344a, 0x2dbb6a, 0xffcf3a, 0x5aa8ff].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.15, clearcoat: 1, emissive: c, emissiveIntensity: 0.18 }));
  const bevel = { depth: 0.07, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 4, curveSegments: 18 };
  const roundRect = (w, h, r) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2);
    s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r);
    s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2);
    s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, -h / 2 + r);
    s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    return s;
  };
  const centered = (geo) => { geo.translate(0, 0, -0.035); return geo; };
  const headShape = new THREE.Shape();
  headShape.absarc(0, 0, 0.17, 0, TAU, false);
  const cHeadGeo = centered(new THREE.ExtrudeGeometry(headShape, bevel));
  const cBodyGeo = centered(new THREE.ExtrudeGeometry(roundRect(0.34, 0.4, 0.13), bevel));
  const cLimbGeo = centered(new THREE.ExtrudeGeometry(roundRect(0.13, 0.3, 0.065), bevel));
  cLimbGeo.translate(0, -0.13, 0);
  const icingBandGeo = new THREE.TorusGeometry(0.06, 0.012, 6, 16, Math.PI);
  const dotGeo = new THREE.SphereGeometry(1, 14, 10);
  const smileGeo = new THREE.TorusGeometry(0.07, 0.013, 6, 18, Math.PI);

  const dancers = [];
  for (let i = 0; i < 6; i += 1) {
    const g = new THREE.Group();
    const fig = new THREE.Group();
    g.add(fig);
    const body = new THREE.Mesh(cBodyGeo, cookieMat);
    body.position.y = 0.42;
    body.castShadow = true;
    const head = new THREE.Mesh(cHeadGeo, cookieMat);
    head.position.y = 0.78;
    head.castShadow = true;
    fig.add(body, head);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(dotGeo, chocoMat);
      eye.scale.set(0.024, 0.03, 0.015);
      eye.position.set(side * 0.06, 0.81, 0.075);
      const shine = new THREE.Mesh(dotGeo, icingMat);
      shine.scale.setScalar(0.007);
      shine.position.set(side * 0.06 + 0.008, 0.82, 0.09);
      const cheek = new THREE.Mesh(dotGeo, gumdrops[0]);
      cheek.scale.set(0.022, 0.016, 0.01);
      cheek.position.set(side * 0.1, 0.75, 0.075);
      fig.add(eye, shine, cheek);
    }
    const smile = new THREE.Mesh(smileGeo, icingMat);
    smile.rotation.z = Math.PI;
    smile.position.set(0, 0.76, 0.078);
    smile.scale.set(1, 0.8, 1);
    fig.add(smile);
    for (let b = 0; b < 3; b += 1) {
      const gd = new THREE.Mesh(dotGeo, gumdrops[(i + b) % gumdrops.length]);
      gd.scale.set(0.035, 0.03, 0.025);
      gd.position.set(0, 0.52 - b * 0.1, 0.08);
      fig.add(gd);
    }
    // Icing collar zig-zag
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 20, Math.PI), icingMat);
    collar.rotation.z = Math.PI;
    collar.position.set(0, 0.63, 0.07);
    fig.add(collar);
    const limbs = [];
    const limbDefs = [
      { x: -0.2, y: 0.56, rz: -1.25, arm: true },
      { x: 0.2, y: 0.56, rz: 1.25, arm: true },
      { x: -0.09, y: 0.25, rz: -0.12, arm: false },
      { x: 0.09, y: 0.25, rz: 0.12, arm: false },
    ];
    limbDefs.forEach((def) => {
      const pivot = new THREE.Group();
      pivot.position.set(def.x, def.y, 0);
      pivot.rotation.z = def.rz;
      const limb = new THREE.Mesh(cLimbGeo, cookieMat);
      limb.castShadow = true;
      const band = new THREE.Mesh(icingBandGeo, icingMat);
      band.position.set(0, -0.2, 0.075);
      band.rotation.z = Math.PI;
      const band2 = band.clone();
      band2.position.y = -0.24;
      pivot.add(limb, band, band2);
      fig.add(pivot);
      limbs.push({ pivot, base: def.rz, arm: def.arm, side: Math.sign(def.x) });
    });
    g.scale.setScalar(1.05);
    root.add(g);
    dancers.push({ g, fig, limbs, phase: (i / 6) * TAU });
  }

  // =========================================================================
  // 3. ELF SNOWBALL DUEL
  // =========================================================================
  const tunicMats = [
    new THREE.MeshPhysicalMaterial({ color: 0x1f8a4c, roughness: 0.7, sheen: 0.7, sheenColor: new THREE.Color(0x9cffc0) }),
    new THREE.MeshPhysicalMaterial({ color: 0xc0283a, roughness: 0.7, sheen: 0.7, sheenColor: new THREE.Color(0xffa0a8) }),
  ];
  const elfSkin = new THREE.MeshStandardMaterial({ color: 0xf6d2bb, roughness: 0.65 });
  const elfTrim = new THREE.MeshStandardMaterial({ color: 0xf7f1e6, roughness: 0.9 });
  const elfBoot = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.55 });
  const elfGold = new THREE.MeshStandardMaterial({ color: 0xffd37a, metalness: 0.8, roughness: 0.25, emissive: 0x7a4c10, emissiveIntensity: 0.5 });
  const elfEye = new THREE.MeshPhysicalMaterial({ color: 0x15100c, roughness: 0.05, clearcoat: 1 });
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const snowballMat = new THREE.MeshStandardMaterial({ color: 0xf2f7ff, roughness: 0.8, emissive: 0x405870, emissiveIntensity: 0.25 });
  const SPH = new THREE.SphereGeometry(1, 28, 20);
  const CAPS = new THREE.CapsuleGeometry(1, 1, 6, 14);
  const mk = (parent, geo, mat, p, s, r) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(p[0], p[1], p[2]);
    m.scale.set(s[0], s[1], s[2]);
    if (r) m.rotation.set(r[0], r[1], r[2]);
    parent.add(m);
    return m;
  };
  function makeElf(tunic, hatMat) {
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    mk(body, CAPS, tunic, [0, 0.52, 0], [0.17, 0.12, 0.15], null).castShadow = true;
    mk(body, new THREE.CylinderGeometry(1, 1, 1, 24), elfBoot, [0, 0.48, 0], [0.175, 0.05, 0.155]);
    mk(body, new THREE.BoxGeometry(1, 1, 1), elfGold, [0, 0.48, 0.15], [0.07, 0.06, 0.02]);
    // Zig-zag hem
    for (let k = 0; k < 10; k += 1) {
      const a = (k / 10) * TAU;
      mk(body, new THREE.ConeGeometry(1, 1, 4), tunic, [Math.sin(a) * 0.17, 0.33, Math.cos(a) * 0.15], [0.05, 0.08, 0.03], [Math.PI, a, 0]);
    }
    const legs = [];
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.07, 0.34, 0);
      mk(leg, CAPS, elfTrim, [0, -0.12, 0], [0.045, 0.08, 0.045]);
      const boot = mk(leg, CAPS, elfBoot, [0, -0.29, 0.05], [0.055, 0.06, 0.055], [Math.PI / 2, 0, 0]);
      mk(leg, new THREE.ConeGeometry(1, 1, 12), elfBoot, [0, -0.25, 0.2], [0.03, 0.12, 0.03], [-0.6, 0, 0]);
      boot.castShadow = true;
      body.add(leg);
      legs.push(leg);
    }
    const arms = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.2, 0.68, 0);
      mk(arm, CAPS, tunic, [0, -0.11, 0], [0.045, 0.08, 0.045]);
      mk(arm, SPH, elfSkin, [0, -0.25, 0], [0.045, 0.045, 0.045]);
      body.add(arm);
      arms.push(arm);
    }
    mk(body, new THREE.TorusGeometry(1, 0.35, 10, 28), elfTrim, [0, 0.7, 0], [0.12, 0.12, 0.12], [Math.PI / 2, 0, 0]);
    mk(body, CAPS, elfSkin, [0, 0.74, 0], [0.06, 0.04, 0.06]);
    const head = new THREE.Group();
    head.position.y = 0.86;
    body.add(head);
    mk(head, SPH, elfSkin, [0, 0, 0], [0.16, 0.15, 0.15]).castShadow = true;
    const eyes = [];
    for (const side of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(side * 0.055, 0.01, 0.13);
      mk(eye, SPH, elfEye, [0, 0, 0], [0.026, 0.032, 0.014]);
      mk(eye, SPH, white, [side * 0.008, 0.012, 0.01], [0.009, 0.009, 0.005]);
      head.add(eye);
      eyes.push(eye);
      mk(head, SPH, gumdrops[0], [side * 0.09, -0.04, 0.115], [0.025, 0.015, 0.01], [0, side * 0.6, 0]).material = new THREE.MeshStandardMaterial({ color: 0xff8a96, transparent: true, opacity: 0.7 });
      // Pointy ears
      mk(head, new THREE.ConeGeometry(1, 1, 12), elfSkin, [side * 0.17, 0.02, -0.01], [0.04, 0.14, 0.025], [0, 0, side * -1.2]);
    }
    mk(head, SPH, elfSkin, [0, -0.03, 0.15], [0.025, 0.022, 0.02]);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 14, Math.PI), new THREE.MeshStandardMaterial({ color: 0x8a2a30 }));
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.07, 0.135);
    head.add(smile);
    // Curly hat with bell
    const hat = new THREE.Group();
    hat.position.y = 0.08;
    head.add(hat);
    mk(hat, new THREE.TorusGeometry(1, 0.3, 10, 28), elfTrim, [0, 0, 0], [0.155, 0.155, 0.155], [Math.PI / 2, 0, 0]);
    const segs = [];
    let parent = hat;
    for (let k = 0; k < 4; k += 1) {
      const seg = new THREE.Group();
      seg.position.y = k === 0 ? 0.02 : 0.11;
      const r0 = 0.15 * (1 - k * 0.22);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(r0 * 0.75, r0, 0.13, 20), hatMat);
      cone.position.y = 0.06;
      seg.add(cone);
      parent.add(seg);
      segs.push(seg);
      parent = seg;
    }
    mk(parent, SPH, elfGold, [0, 0.15, 0], [0.04, 0.04, 0.04]);
    const ball = mk(arms[1], SPH, snowballMat, [0, -0.3, 0.02], [0.07, 0.07, 0.07]);
    ball.userData.noBatch = true;
    ball.visible = false;
    root.add(g);
    return { g, body, arms, legs, head, eyes, segs, ball, recoil: 0 };
  }
  const elfA = makeElf(tunicMats[0], tunicMats[1]);
  const elfB = makeElf(tunicMats[1], tunicMats[0]);
  const elfPosA = new THREE.Vector3(11.4, 0, 11.2);
  const elfPosB = new THREE.Vector3(14.4, 0, 8.4);
  elfPosA.y = groundHeight(elfPosA.x, elfPosA.z) + 0.02;
  elfPosB.y = groundHeight(elfPosB.x, elfPosB.z) + 0.02;
  elfA.g.position.copy(elfPosA);
  elfB.g.position.copy(elfPosB);
  elfA.g.lookAt(elfPosB.x, elfPosA.y, elfPosB.z);
  elfB.g.lookAt(elfPosA.x, elfPosB.y, elfPosA.z);
  elfA.g.scale.setScalar(1.15);
  elfB.g.scale.setScalar(1.1);
  const flyingBall = new THREE.Mesh(SPH, snowballMat);
  flyingBall.scale.setScalar(0.085);
  flyingBall.castShadow = true;
  flyingBall.visible = false;
  flyingBall.userData.noBatch = true;
  root.add(flyingBall);
  const snowWhite = new THREE.Color(0xe8f6ff);
  const goldSpark = new THREE.Color(0xffd890);
  let duelClock = 0;
  let duelTurn = 0;
  let thrown = false;
  let impactDone = false;
  const throwFrom = new THREE.Vector3();
  const throwTo = new THREE.Vector3();

  // =========================================================================
  // 4. TWIN STARLIGHT COMETS SPIRALLING UP THE TREE
  // =========================================================================
  const STAR_Y = 11.92;
  const comets = [
    { color: new THREE.Color(0xffd27a), offset: 0 },
    { color: new THREE.Color(0x8ee8ff), offset: Math.PI },
  ];
  const cometHeads = comets.map((c) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    s.scale.setScalar(0.9);
    root.add(s);
    return s;
  });
  const starFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff1c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  starFlash.position.set(0, STAR_Y, 0);
  root.add(starFlash);
  const CYCLE = 13;
  const RISE = 6.5;
  let lastCometCycle = -1;
  const cometPos = new THREE.Vector3();
  function cometAt(u, offset, out) {
    const e = 1 - Math.pow(1 - u, 1.6);
    const y = 0.9 + (STAR_Y - 0.9) * e;
    const r = 4.9 * (1 - e) + 0.35;
    const a = offset + e * TAU * 3.25;
    return out.set(Math.cos(a) * r, y, Math.sin(a) * r);
  }

  // =========================================================================
  // 5. LIGHT RIPPLES ACROSS THE MIRROR ICE LAKE
  // =========================================================================
  const rippleMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: { uR: { value: 5 }, uFade: { value: 0 }, uColor: { value: new THREE.Color(0x9ee6ff) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      uniform float uR; uniform float uFade; uniform vec3 uColor; varying vec2 vP;
      void main(){
        float d = length(vP);
        float ring = exp(-pow((d - uR) * 3.2, 2.0)) + 0.35 * exp(-pow((d - uR + 0.9) * 2.0, 2.0));
        float lake = smoothstep(4.4, 5.0, d) * (1.0 - smoothstep(11.6, 12.2, d));
        float a = ring * lake * uFade;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
  });
  const ripples = [0, 1].map((k) => {
    const mat = rippleMat.clone();
    mat.uniforms.uColor.value = new THREE.Color(k ? 0xffd9a0 : 0x9ee6ff);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.07;
    m.renderOrder = 2;
    m.userData.noBatch = true;
    root.add(m);
    return { m, mat, offset: k * 3.5 };
  });

  // =========================================================================
  // 6. "MERRY CHRISTMAS · 圣诞快乐" STAR CONSTELLATION THAT ASSEMBLES IN THE SKY
  // =========================================================================
  const skyText = (() => {
    const cw = 1024;
    const ch = 400;
    const cvs = document.createElement('canvas');
    cvs.width = cw;
    cvs.height = ch;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 600 132px "Cormorant Garamond", "Times New Roman", Georgia, serif';
    ctx.fillText('Merry Christmas', cw / 2, 128);
    ctx.font = '600 104px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
    ctx.fillText('圣 诞 快 乐', cw / 2, 300);
    const data = ctx.getImageData(0, 0, cw, ch).data;
    const pts = [];
    const step = 5;
    for (let y = 0; y < ch; y += step) {
      for (let x = 0; x < cw; x += step) {
        if (data[(y * cw + x) * 4 + 3] > 140) pts.push([x + (Math.random() - 0.5) * 2, y + (Math.random() - 0.5) * 2]);
      }
    }
    const count = pts.length;
    const W = 30;
    const target = new Float32Array(count * 3);
    const scatter = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      const [px, py] = pts[i];
      target[i * 3] = (px / cw - 0.5) * W;
      target[i * 3 + 1] = (0.5 - py / ch) * W * (ch / cw);
      target[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
      const a = Math.random() * TAU;
      const r = 14 + Math.random() * 22;
      scatter[i * 3] = Math.cos(a) * r;
      scatter[i * 3 + 1] = (Math.random() - 0.3) * 18;
      scatter[i * 3 + 2] = Math.sin(a) * r * 0.5 - 6;
      seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(target, 3));
    geo.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: {
        uMap: { value: glowTex },
        uForm: { value: 0 },
        uAlpha: { value: 0 },
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
        uGold: { value: new THREE.Color(0xffd98a) },
        uIce: { value: new THREE.Color(0x9ef0ff) },
      },
      vertexShader: /* glsl */`
        attribute vec3 aScatter;
        attribute float aSeed;
        uniform float uForm;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vSeed;
        varying float vShine;
        varying float vX;
        void main() {
          float k = clamp(uForm * 1.6 - aSeed * 0.6, 0.0, 1.0);
          k = k * k * (3.0 - 2.0 * k);
          vec3 swirl = aScatter + vec3(sin(uTime * 0.3 + aSeed * 30.0), cos(uTime * 0.25 + aSeed * 20.0), 0.0) * 2.0;
          vec3 p = mix(swirl, position, k);
          // gentle breathing of the formed glyphs
          p += vec3(0.0, sin(uTime * 1.2 + position.x * 0.35) * 0.12, 0.0) * k;
          vSeed = aSeed;
          vX = position.x;
          // A shimmering highlight sweeps across the letters
          vShine = exp(-pow((position.x - (mod(uTime * 7.0, 60.0) - 30.0)) * 0.35, 2.0));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float tw = 0.65 + 0.35 * sin(uTime * 4.0 + aSeed * 60.0);
          gl_PointSize = (1.5 + vShine * 1.2) * tw * 300.0 * uPixelRatio / max(1.0, -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */`
        uniform sampler2D uMap;
        uniform float uAlpha;
        uniform vec3 uGold;
        uniform vec3 uIce;
        varying float vSeed;
        varying float vShine;
        varying float vX;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          vec3 col = mix(uGold, uIce, smoothstep(-14.0, 14.0, vX + sin(vSeed * 12.0) * 4.0));
          col += vec3(1.0) * vShine * 0.8;
          gl_FragColor = vec4(col * (tex.rgb * 1.5 + smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)) * 1.1), tex.a * uAlpha);
          if (gl_FragColor.a < 0.004) discard;
        }
      `,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    const group = new THREE.Group();
    // Framed in the open aurora sky to the upper-left of the panorama shot (clear of the palace towers)
    group.position.set(-37, 23.5, -32.5);
    group.lookAt(12.2, 5.6, 20.8);
    group.add(points);
    root.add(group);
    return { group, mat };
  })();
  const TEXT_CYCLE = 42;
  let skyTextSuppressed = false;
  let skyTextMute = 0;
  const textFwd = new THREE.Vector3();
  const textLeft = new THREE.Vector3();
  const TEXT_OFFSET = 14; // first formation ~14 s after the show starts

  // =========================================================================
  // 7. WANDERING SNOW DEVILS (GPU helix particles, zero CPU per particle)
  // =========================================================================
  const devils = [0, 1].map((k) => {
    const N = 340;
    const pos = new Float32Array(N * 3);
    const aData = new Float32Array(N * 4);
    for (let i = 0; i < N; i += 1) {
      aData[i * 4] = Math.random() * TAU; // angle
      aData[i * 4 + 1] = Math.random(); // height fraction
      aData[i * 4 + 2] = 0.6 + Math.random() * 0.7; // speed
      aData[i * 4 + 3] = Math.random(); // seed
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aData', new THREE.BufferAttribute(aData, 4));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: {
        uMap: { value: glowTex },
        uTime: { value: 0 },
        uStrength: { value: 0 },
        uPixelRatio: { value: 1 },
        uTint: { value: new THREE.Color(k ? 0xd8ecff : 0xfff1d6) },
      },
      vertexShader: /* glsl */`
        attribute vec4 aData;
        uniform float uTime;
        uniform float uStrength;
        uniform float uPixelRatio;
        varying float vA;
        void main() {
          float h = fract(aData.y + uTime * 0.12 * aData.z);
          float height = h * 4.2;
          float radius = (0.25 + h * h * 1.6) * (0.8 + aData.w * 0.4);
          float ang = aData.x + uTime * (3.2 + (1.0 - h) * 2.5) * aData.z;
          vec3 p = vec3(cos(ang) * radius, height, sin(ang) * radius);
          p.x += sin(h * 6.0 + uTime) * 0.25;
          vA = uStrength * smoothstep(0.0, 0.12, h) * (1.0 - smoothstep(0.75, 1.0, h));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (0.16 + aData.w * 0.18) * 300.0 * uPixelRatio / max(1.0, -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */`
        uniform sampler2D uMap;
        uniform vec3 uTint;
        varying float vA;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          gl_FragColor = vec4(uTint * tex.rgb, tex.a * vA);
          if (gl_FragColor.a < 0.004) discard;
        }
      `,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    root.add(pts);
    return { pts, mat, phase: k * 11.3 };
  });

  // =========================================================================
  // 8. MUSIC NOTES FLOATING UP FROM THE CAROUSEL
  // =========================================================================
  const noteTextures = ['♪', '♫', '♬', '♩'].map((glyph) => {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d');
    g.shadowColor = 'rgba(255,220,150,0.95)';
    g.shadowBlur = 16;
    g.fillStyle = '#fff6dc';
    g.font = '72px "Apple Symbols", "Segoe UI Symbol", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(glyph, 48, 52);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  const carouselPos = new THREE.Vector3(-15.8, 0.06, -9.2);
  const noteColors = [0xffd98a, 0xffa8c8, 0xa8ecff, 0xfff3d6];
  const notes = Array.from({ length: 16 }, (_, i) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: noteTextures[i % noteTextures.length],
      color: noteColors[i % noteColors.length],
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }));
    sp.scale.setScalar(0.7);
    root.add(sp);
    return { sp, life: 1 + (i / 16) * 4.5, max: 4.5, ang: Math.random() * TAU, spin: (Math.random() - 0.5) * 2 };
  });

  // =========================================================================
  let quality = 'high';
  return {
    setSkyTextSuppressed(on) { skyTextSuppressed = Boolean(on); },
    setQuality(tier) {
      quality = tier;
      whales[1].g.visible = tier !== 'low';
    },
    update(time, dt, { pixelRatio = 1, motionScale = 1, pulse = 0, camera = null } = {}) {
      const m = Math.max(0.12, motionScale);
      const step = dt * m;
      pools.forEach((p) => { p.material.uniforms.uPixelRatio.value = pixelRatio; });
      const emitScale = quality === 'low' ? 0.35 : quality === 'medium' ? 0.65 : 1;

      // ---- Whales ----
      whales.forEach((w, wi) => {
        const u = (time * 0.0105 * m + wi * 0.012) % 1;
        whalePath(u, tmpA, wi ? 1.4 : 0);
        whalePath(u + 0.004, tmpB, wi ? 1.4 : 0);
        if (wi === 1) {
          // The calf swims just below and beside its mother
          calfOffset.set(Math.sin(time * 0.7) * 1.2, -2.6 + Math.sin(time * 0.9) * 0.6, 2.5);
          tmpA.add(calfOffset);
          tmpB.add(calfOffset);
        }
        w.g.position.copy(tmpA);
        w.g.lookAt(tmpB);
        const swimPhase = time * (wi ? 2.4 : 1.6) * m;
        w.mat.uniforms.uTime.value = time;
        w.mat.uniforms.uSwim.value = swimPhase;
        w.mat.uniforms.uIntensity.value = (wi ? 1.15 : 1.0) * (1 + pulse * 0.8);
        w.swim.rotation.z = Math.sin(time * 0.3 + wi) * 0.18;
        w.swim.rotation.x = Math.sin(swimPhase - 0.8) * 0.06;
        w.flukePivot.position.y = Math.sin(swimPhase - 2.0) * 0.36;
        w.flukePivot.rotation.x = Math.cos(swimPhase - 2.0) * 0.45;
        w.fins.forEach(({ pivot, side }) => { pivot.rotation.z = side * (0.15 + Math.sin(swimPhase * 0.8 + side) * 0.25); });
        w.freckleMat.opacity = 0.7 + Math.sin(time * 2 + wi) * 0.3;
        // Stardust wake from the flukes
        if (Math.random() < 0.9 * emitScale) {
          w.flukePivot.getWorldPosition(tailWorld);
          const c = whaleTint[(Math.random() * 3) | 0];
          const s = w.scale;
          sparks.emit(
            tailWorld.x + (Math.random() - 0.5) * 1.6 * s, tailWorld.y + (Math.random() - 0.5) * 0.8 * s, tailWorld.z + (Math.random() - 0.5) * 1.6 * s,
            (Math.random() - 0.5) * 0.5, -0.25 - Math.random() * 0.4, (Math.random() - 0.5) * 0.5,
            c, 0.9 + Math.random() * 1.2, 3.5 + Math.random() * 2.5, { drag: 0.3, gravity: 0.05 },
          );
        }
      });

      // ---- Gingerbread dancers ----
      dancers.forEach((d, i) => {
        const a = d.phase + time * 0.45 * m;
        const beat = time * 4.2 * m + i * 0.7;
        const rad = 1.85 + Math.sin(time * 0.9 + i) * 0.12;
        const x = campfire.x + Math.cos(a) * rad;
        const z = campfire.z + Math.sin(a) * rad;
        d.g.position.set(x, groundHeight(x, z) + 0.05 + Math.abs(Math.sin(beat)) * 0.14 * m, z);
        // Face the fire most of the time, spin every few beats
        const spin = Math.max(0, Math.sin(time * 0.5 + i * 1.3) - 0.85) / 0.15;
        d.g.rotation.y = Math.atan2(campfire.x - x, campfire.z - z) + spin * TAU;
        d.fig.rotation.z = Math.sin(beat) * 0.16 * m;
        d.limbs.forEach((l) => {
          if (l.arm) l.pivot.rotation.z = l.base + l.side * Math.sin(beat + (l.side > 0 ? Math.PI : 0)) * 0.7 * m;
          else l.pivot.rotation.z = l.base + Math.sin(beat * 1 + (l.side > 0 ? 0 : Math.PI)) * 0.28 * m;
        });
      });

      // ---- Elf snowball duel ----
      duelClock += step;
      const thrower = duelTurn === 0 ? elfA : elfB;
      const target = duelTurn === 0 ? elfB : elfA;
      const DUEL = 2.3;
      const ph = duelClock / DUEL;
      // Wind-up (0-0.35), release (0.35), flight (0.35-0.75), impact, rest
      const windup = Math.min(1, ph / 0.35);
      [elfA, elfB].forEach((e, ei) => {
        const isThrower = e === thrower;
        const throwArm = e.arms[1];
        if (isThrower && ph < 0.42) {
          const release = ph > 0.35 ? Math.min(1, (ph - 0.35) / 0.07) : 0;
          throwArm.rotation.x = windup * 2.5 - release * 3.5;
          e.body.rotation.y = -windup * 0.5 + release * 0.8;
          e.ball.visible = ph < 0.35;
        } else {
          throwArm.rotation.x = damp(throwArm.rotation.x, -0.2 + Math.sin(time * 2 + ei) * 0.1, 6, dt);
          e.body.rotation.y = damp(e.body.rotation.y, 0, 5, dt);
          e.ball.visible = false;
        }
        e.arms[0].rotation.x = Math.sin(time * 2.2 + ei) * 0.15 - (isThrower ? windup * 0.5 : 0);
        e.arms[0].rotation.z = isThrower ? -0.3 : -0.15;
        e.arms[1].rotation.z = 0.15;
        e.recoil = Math.max(0, e.recoil - dt * 1.6);
        e.body.rotation.x = -Math.sin(e.recoil * Math.PI) * 0.45;
        e.body.position.y = Math.abs(Math.sin(time * 5 + ei)) * 0.03 * m + Math.sin(e.recoil * Math.PI) * 0.06;
        e.head.rotation.z = Math.sin(time * 1.3 + ei) * 0.12 + e.recoil * Math.sin(time * 30) * 0.15;
        e.segs.forEach((s, si) => { s.rotation.z = -0.28 - si * 0.1 + Math.sin(time * 3 + si + ei) * 0.07; s.rotation.x = e.recoil * 0.4; });
        e.legs.forEach((l, li) => { l.rotation.x = Math.sin(time * 5 + li * Math.PI + ei) * 0.12 * m; });
        const blink = (time + ei * 1.7) % 3.6 < 0.13;
        e.eyes.forEach((eye) => { eye.scale.y = blink ? 0.12 : 1; });
      });
      if (ph >= 0.35 && !thrown) {
        thrown = true;
        impactDone = false;
        thrower.g.localToWorld(throwFrom.set(0.2, 0.95, 0.2));
        target.g.localToWorld(throwTo.set(0, 0.8, 0));
      }
      if (thrown && !impactDone) {
        const f = Math.min(1, (ph - 0.35) / 0.4);
        flyingBall.visible = true;
        flyingBall.position.lerpVectors(throwFrom, throwTo, f);
        flyingBall.position.y += Math.sin(f * Math.PI) * 1.3;
        flyingBall.rotation.x += dt * 12;
        if (Math.random() < 0.6 * emitScale) {
          sparks.emit(flyingBall.position.x, flyingBall.position.y, flyingBall.position.z, 0, 0.1, 0, snowWhite, 0.25, 0.5, { drag: 2 });
        }
        if (f >= 1) {
          impactDone = true;
          flyingBall.visible = false;
          target.recoil = 1;
          const n = Math.round(34 * emitScale);
          for (let k = 0; k < n; k += 1) {
            const th = Math.random() * TAU;
            const sp = 1.2 + Math.random() * 2.4;
            sparks.emit(throwTo.x, throwTo.y, throwTo.z, Math.cos(th) * sp, 0.6 + Math.random() * 2.2, Math.sin(th) * sp, k % 5 === 0 ? goldSpark : snowWhite, 0.3 + Math.random() * 0.35, 0.7 + Math.random() * 0.6, { drag: 1.8, gravity: 4.5 });
          }
        }
      }
      if (duelClock >= DUEL) {
        duelClock = 0;
        duelTurn = 1 - duelTurn;
        thrown = false;
      }

      // ---- Tree comets ----
      const cyc = Math.floor(time / CYCLE);
      const ct = time - cyc * CYCLE;
      const rising = ct < RISE;
      comets.forEach((c, ci) => {
        const head = cometHeads[ci];
        head.visible = rising;
        if (!rising) return;
        const u = ct / RISE;
        cometAt(u, c.offset + cyc * 0.7, cometPos);
        head.position.copy(cometPos);
        head.scale.setScalar(0.7 + Math.sin(time * 18 + ci) * 0.12);
        const n = Math.ceil(3 * emitScale);
        for (let k = 0; k < n; k += 1) {
          sparks.emit(
            cometPos.x + (Math.random() - 0.5) * 0.12, cometPos.y + (Math.random() - 0.5) * 0.12, cometPos.z + (Math.random() - 0.5) * 0.12,
            (Math.random() - 0.5) * 0.25, -0.15 - Math.random() * 0.2, (Math.random() - 0.5) * 0.25,
            c.color, 0.28 + Math.random() * 0.25, 1.3 + Math.random() * 1.1, { drag: 1.2, gravity: 0.15 },
          );
        }
      });
      if (ct >= RISE && lastCometCycle !== cyc) {
        lastCometCycle = cyc;
        const n = Math.round(90 * emitScale);
        for (let k = 0; k < n; k += 1) {
          const th = Math.random() * TAU;
          const phi = Math.acos(2 * Math.random() - 1);
          const sp = 2 + Math.random() * 3.5;
          sparks.emit(0, STAR_Y, 0, Math.sin(phi) * Math.cos(th) * sp, Math.cos(phi) * sp, Math.sin(phi) * Math.sin(th) * sp, comets[k % 2].color, 0.35 + Math.random() * 0.3, 1.2 + Math.random() * 1.2, { drag: 1.4, gravity: 0.9 });
        }
      }
      const flashAge = ct - RISE;
      const flash = flashAge >= 0 ? Math.exp(-flashAge * 2.6) : 0;
      starFlash.material.opacity = flash * 0.9;
      starFlash.scale.setScalar(2 + (1 - flash) * 9);

      // ---- Lake ripples (launched when the comets reach the star) ----
      ripples.forEach((r) => {
        const age = ((time - RISE - r.offset * 0.35) % CYCLE + CYCLE) % CYCLE;
        const R = 4.6 + age * 1.6;
        r.mat.uniforms.uR.value = R;
        r.mat.uniforms.uFade.value = R < 12.4 ? (1 - smoothstepJS(9, 12.4, R)) * 0.55 * (0.6 + pulse) : 0;
        r.m.visible = R < 12.6;
      });


      // ---- Sky constellation text ----
      {
        const ct2 = ((time - TEXT_OFFSET) % TEXT_CYCLE + TEXT_CYCLE) % TEXT_CYCLE;
        const active = time > TEXT_OFFSET - 0.01;
        let form = 0;
        let alpha = 0;
        if (active) {
          if (ct2 < 5) { form = ct2 / 5; alpha = Math.min(1, ct2 / 1.5); }
          else if (ct2 < 15) { form = 1; alpha = 1; }
          else if (ct2 < 20) { form = 1 - (ct2 - 15) / 5; alpha = 1 - (ct2 - 15) / 5; }
        }
        // another effect (e.g. the 五行天降 spell) can take over the sky text for a while
        skyTextMute += ((skyTextSuppressed ? 1 : 0) - skyTextMute) * 0.08;
        alpha *= 1 - skyTextMute;
        skyText.mat.uniforms.uForm.value = form;
        skyText.mat.uniforms.uAlpha.value = alpha * (0.85 + pulse * 0.3);
        skyText.mat.uniforms.uTime.value = time;
        skyText.mat.uniforms.uPixelRatio.value = pixelRatio;
        skyText.group.visible = alpha > 0.001;
        // While hidden, keep re-anchoring the constellation into the open sky ahead-left of
        // wherever the camera is looking; it freezes in place once it starts to form.
        if (!skyText.group.visible && camera) {
          camera.getWorldDirection(textFwd);
          textFwd.y = 0;
          if (textFwd.lengthSq() < 1e-4) textFwd.set(0, 0, -1);
          textFwd.normalize();
          textLeft.set(textFwd.z, 0, -textFwd.x);
          skyText.group.position.copy(camera.position).addScaledVector(textFwd, 70).addScaledVector(textLeft, 10);
          skyText.group.position.y = Math.max(camera.position.y + 13.5, 19);
          skyText.group.lookAt(camera.position);
        }
      }

      // ---- Snow devils wandering the plaza ----
      devils.forEach((d, k) => {
        const tt = time * 0.07 * m + d.phase;
        const a = tt * (k ? -1 : 1);
        const r = 15.5 + Math.sin(tt * 1.7) * 2.5;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r + 2;
        d.pts.position.set(x, groundHeight(x, z), z);
        const life = (time * 0.05 + k * 0.5) % 1;
        d.mat.uniforms.uStrength.value = Math.sin(Math.PI * life) ** 2 * (quality === 'low' ? 0.5 : 0.95);
        d.mat.uniforms.uTime.value = time * m;
        d.mat.uniforms.uPixelRatio.value = pixelRatio;
        d.pts.visible = d.mat.uniforms.uStrength.value > 0.01;
      });

      // ---- Carousel music notes ----
      notes.forEach((n) => {
        n.life += step;
        if (n.life > n.max) {
          n.life = 0;
          n.max = 3.6 + Math.random() * 2;
          n.ang = Math.random() * TAU;
          n.spin = (Math.random() - 0.5) * 2;
        }
        const f = n.life / n.max;
        const rr = 3.0 + f * 1.4;
        const aa = n.ang + f * n.spin;
        n.sp.position.set(carouselPos.x + Math.cos(aa) * rr, 3.4 + f * 4.2 + Math.sin(f * 9 + n.ang) * 0.2, carouselPos.z + Math.sin(aa) * rr);
        n.sp.material.opacity = Math.sin(Math.PI * f) * 0.9;
        n.sp.material.rotation = Math.sin(time * 2 + n.ang) * 0.35;
        n.sp.scale.setScalar(0.5 + Math.sin(Math.PI * f) * 0.35);
      });

      pools.forEach((p) => p.update(dt, time));
    },
  };
}

function smoothstepJS(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
