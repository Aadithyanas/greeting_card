import * as THREE from 'three';
import { TAU, damp, makeGlowTexture } from './utils.js';
import { groundHeight } from './environment.js';

/**
 * Adorable Animated Winter Fauna for Christmas Wonderland (v2 · character pass):
 * - Smooth high-tessellation shared geometry, velvet "fur" sheen materials and glossy eyes
 *   with twin catch-lights — the single biggest readability upgrade for stylised characters.
 * - Every creature blinks, breathes and has its own idle personality (ear twitches, nose wiggles,
 *   tail wags, head tilts) plus the original joyful hop on click.
 * - 3 Arctic Foxes · 3 hat-and-scarf Penguins skating with sparkling ice trails
 * - 3 Snow Bunnies · Reindeer family with branching glowing antlers and saddle blankets
 * - 2 Crystal Spirit-Doves and 6 starlight fairies drifting around the tree
 */
export function createWorldFauna(scene) {
  const root = new THREE.Group();
  root.name = 'Wonderland Winter Fauna';
  scene.add(root);

  // ---------- Shared geometry (unit primitives scaled per part: crisp silhouettes, tiny memory) ----------
  const SPH = new THREE.SphereGeometry(1, 36, 26);
  const SPH_LO = new THREE.SphereGeometry(1, 16, 12);
  const CONE = new THREE.ConeGeometry(1, 1, 20);
  const CAPS = new THREE.CapsuleGeometry(1, 1, 6, 14);

  const fur = (color, sheenColor, roughness = 0.86) => new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness: 0,
    sheen: 1,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(sheenColor),
  });
  const whiteFurMat = fur(0xe4ebf4, 0xb8d4f2);
  const creamFurMat = fur(0xe6d8c2, 0xf2dcc0);
  const darkBodyMat = new THREE.MeshPhysicalMaterial({ color: 0x1a2433, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.4, sheen: 0.6, sheenColor: new THREE.Color(0x5d7aa8) });
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x0a0d14, roughness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.02 });
  const irisMat = new THREE.MeshPhysicalMaterial({ color: 0x3a2a1e, roughness: 0.1, clearcoat: 1 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xff9aa8, roughness: 0.75, transparent: true, opacity: 0.82 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf6aab4, roughness: 0.7 });
  const noseMat = new THREE.MeshPhysicalMaterial({ color: 0x181a20, roughness: 0.2, clearcoat: 1 });
  const beakMat = new THREE.MeshPhysicalMaterial({ color: 0xf59a2c, roughness: 0.38, clearcoat: 0.6 });
  const penguinCheekMat = new THREE.MeshStandardMaterial({ color: 0xffc35a, roughness: 0.6, emissive: 0x4a2600, emissiveIntensity: 0.25 });
  const knit = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.9, sheen: 0.8, sheenRoughness: 0.7, sheenColor: new THREE.Color(0xffffff) });
  const scarfRedMat = knit(0xc02238);
  const scarfGreenMat = knit(0x1d7356);
  const scarfCreamMat = knit(0xf4ecde);
  const deerMat = fur(0x8a6246, 0xe0b48c, 0.82);
  const deerBellyMat = fur(0xe8d6bc, 0xffffff);
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x2a1d16, roughness: 0.5 });
  const blanketMat = new THREE.MeshPhysicalMaterial({ color: 0x8e1628, roughness: 0.6, sheen: 0.8, sheenColor: new THREE.Color(0xff8090) });
  const antlerMat = new THREE.MeshStandardMaterial({
    color: 0xf5d47e,
    metalness: 0.65,
    roughness: 0.25,
    emissive: 0xffb848,
    emissiveIntensity: 0.65,
  });
  const bellMat = new THREE.MeshStandardMaterial({
    color: 0xffe69c,
    emissive: 0xffb848,
    emissiveIntensity: 1.4,
    toneMapped: false,
  });

  const part = (parent, geo, mat, [x, y, z], [sx, sy, sz], rot = null, shadow = false) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    if (shadow) m.castShadow = true;
    parent.add(m);
    return m;
  };

  // Big glossy anime-style eye: dark glossy ball, warm iris ring and two catch-lights.
  // Returned group is scaled on Y to blink.
  const blinkers = [];
  function makeEye(parent, x, y, z, r, phase, { iris = true } = {}) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    part(g, SPH, eyeMat, [0, 0, 0], [r, r * 1.12, r * 0.7]);
    if (iris) part(g, SPH_LO, irisMat, [0, -r * 0.18, r * 0.32], [r * 0.62, r * 0.56, r * 0.4]);
    part(g, SPH_LO, shineMat, [r * 0.32 * Math.sign(x || 1), r * 0.38, r * 0.56], [r * 0.3, r * 0.3, r * 0.15]);
    part(g, SPH_LO, shineMat, [-r * 0.22 * Math.sign(x || 1), -r * 0.36, r * 0.6], [r * 0.13, r * 0.13, r * 0.08]);
    parent.add(g);
    blinkers.push({ g, phase, period: 3.2 + (phase % 1) * 2.6 });
    return g;
  }

  function makeScarf(parent, y, z, radius, mat, tailSide = 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.26, 12, 32), mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, y, z);
    parent.add(ring);
    const tailPivot = new THREE.Group();
    tailPivot.position.set(tailSide * radius * 0.55, y - 0.02, z + radius * 0.78);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.42, radius * 1.5, radius * 0.12, 1, 4, 1), mat);
    tail.position.y = -radius * 0.7;
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.44, radius * 0.12, radius * 0.13), scarfCreamMat);
    fringe.position.y = -radius * 1.42;
    tailPivot.add(tail, fringe);
    tailPivot.rotation.set(0.35, 0, tailSide * 0.22);
    parent.add(tailPivot);
    return tailPivot;
  }

  function makeBobbleHat(parent, y, r, mat, tilt = 0.18) {
    const hat = new THREE.Group();
    hat.position.y = y;
    hat.rotation.z = tilt;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 14, 0, TAU, 0, Math.PI * 0.52), mat);
    dome.scale.y = 1.25;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, r * 0.18, 10, 28), scarfCreamMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = r * 0.06;
    const pom = new THREE.Mesh(SPH, scarfCreamMat);
    pom.scale.setScalar(r * 0.36);
    pom.position.y = r * 1.32;
    hat.add(dome, cuff, pom);
    parent.add(hat);
    return { hat, pom };
  }

  const tagAll = (obj, type, idx) => obj.traverse((c) => { c.userData.interactive = type; c.userData.animalIndex = idx; });

  // ========== 1. 3 Adorable Arctic White Foxes ==========
  const foxes = [];
  const foxConfigs = [
    { x: -6.8, z: 7.6, rot: 0.72, scale: 1.0 },
    { x: -5.4, z: 8.8, rot: 1.25, scale: 0.84 },
    { x: 7.4, z: 8.2, rot: -0.95, scale: 0.94 },
  ];
  foxConfigs.forEach((cfg, idx) => {
    const fox = new THREE.Group();
    const y = groundHeight(cfg.x, cfg.z);
    fox.position.set(cfg.x, y, cfg.z);
    fox.rotation.y = cfg.rot;
    fox.scale.setScalar(cfg.scale);
    const furM = idx === 1 ? creamFurMat : whiteFurMat;

    const bodyPivot = new THREE.Group();
    fox.add(bodyPivot);
    // Sitting pear body + haunches + chest ruff
    part(bodyPivot, SPH, furM, [0, 0.34, -0.04], [0.33, 0.38, 0.4], null, true);
    for (const side of [-1, 1]) {
      part(bodyPivot, SPH, furM, [side * 0.2, 0.2, -0.1], [0.17, 0.17, 0.25], null, true);
      // Front legs + paws
      part(bodyPivot, CAPS, furM, [side * 0.12, 0.2, 0.24], [0.06, 0.14, 0.06], null, true);
      part(bodyPivot, SPH, furM, [side * 0.12, 0.05, 0.3], [0.075, 0.055, 0.1]);
    }
    part(bodyPivot, SPH, furM, [0, 0.48, 0.2], [0.24, 0.26, 0.2]);
    for (let k = 0; k < 3; k += 1) part(bodyPivot, CONE, furM, [(k - 1) * 0.09, 0.34, 0.32], [0.06, 0.14, 0.06], [Math.PI, 0, (k - 1) * 0.3]);

    // Head
    const head = new THREE.Group();
    head.position.set(0, 0.78, 0.2);
    bodyPivot.add(head);
    part(head, SPH, furM, [0, 0, 0], [0.24, 0.21, 0.22], null, true);
    // Cheek fluff that widens the fox face
    for (const side of [-1, 1]) part(head, SPH, furM, [side * 0.16, -0.06, 0.02], [0.13, 0.1, 0.12]);
    for (const side of [-1, 1]) part(head, CONE, furM, [side * 0.27, -0.09, 0.0], [0.05, 0.1, 0.05], [0, 0, side * 1.9]);
    // Snout + nose + mouth
    part(head, SPH, furM, [0, -0.06, 0.2], [0.095, 0.075, 0.14]);
    part(head, SPH, noseMat, [0, -0.03, 0.335], [0.036, 0.026, 0.026]);
    part(head, SPH_LO, shineMat, [0.01, -0.015, 0.355], [0.01, 0.006, 0.006]);
    for (const side of [-1, 1]) {
      makeEye(head, side * 0.095, 0.03, 0.18, 0.05, idx * 1.37 + 0.1);
      part(head, SPH_LO, cheekMat, [side * 0.15, -0.06, 0.16], [0.045, 0.026, 0.02], [0, side * 0.6, 0]);
    }
    // Ears (pivoted for twitches)
    const ears = [];
    for (const side of [-1, 1]) {
      const earPivot = new THREE.Group();
      earPivot.position.set(side * 0.13, 0.15, -0.02);
      earPivot.rotation.z = side * -0.32;
      part(earPivot, CONE, furM, [0, 0.11, 0], [0.085, 0.24, 0.045]);
      part(earPivot, CONE, pinkMat, [0, 0.1, 0.022], [0.05, 0.17, 0.02]);
      head.add(earPivot);
      ears.push(earPivot);
    }

    const scarfTail = makeScarf(bodyPivot, 0.64, 0.15, 0.22, idx % 2 === 0 ? scarfRedMat : scarfGreenMat, idx % 2 ? -1 : 1);

    // Big fluffy curling tail (3 tapered segments, last one cream-tipped)
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.16, -0.38);
    bodyPivot.add(tailPivot);
    part(tailPivot, SPH, furM, [0.0, 0.06, -0.14], [0.15, 0.15, 0.24], [0.35, 0, 0], true);
    part(tailPivot, SPH, furM, [0.05, 0.2, -0.3], [0.16, 0.16, 0.2], [0.8, 0, 0]);
    part(tailPivot, SPH, scarfCreamMat === furM ? furM : creamFurMat, [0.08, 0.36, -0.36], [0.12, 0.13, 0.12]);

    fox.userData = { interactive: 'fox', animalIndex: idx, baseY: y, baseRot: cfg.rot, head, tailPivot, ears, bodyPivot, scarfTail, hop: 0 };
    tagAll(fox, 'fox', idx);
    root.add(fox);
    foxes.push(fox);
  });

  // ========== 2. Hat-and-Scarf Penguins skating on the Mirror Ice Lake ==========
  const penguins = [];
  const penguinConfigs = [
    { x: 5.2, z: 6.4, rot: -0.55, scale: 1.0, hat: scarfRedMat },
    { x: 6.2, z: 5.5, rot: -0.95, scale: 0.86, hat: null },
    { x: 4.5, z: 7.4, rot: -0.25, scale: 0.78, hat: scarfGreenMat },
  ];
  // Teardrop lathe body
  const penguinProfile = [];
  for (let i = 0; i <= 20; i += 1) {
    const t = i / 20;
    const r = Math.sin(Math.PI * Math.pow(t, 0.82)) * (0.33 - t * 0.09) + 0.001;
    penguinProfile.push(new THREE.Vector2(r, t * 0.92));
  }
  const penguinBodyGeo = new THREE.LatheGeometry(penguinProfile, 36);
  penguinConfigs.forEach((cfg, idx) => {
    const p = new THREE.Group();
    const y = groundHeight(cfg.x, cfg.z);
    p.position.set(cfg.x, y, cfg.z);
    p.rotation.y = cfg.rot;
    p.scale.setScalar(cfg.scale);
    const bodyPivot = new THREE.Group();
    p.add(bodyPivot);

    const torso = new THREE.Mesh(penguinBodyGeo, darkBodyMat);
    torso.position.y = 0.02;
    torso.castShadow = true;
    bodyPivot.add(torso);
    part(bodyPivot, SPH, whiteFurMat, [0, 0.38, 0.1], [0.25, 0.32, 0.22]);
    // Head
    const head = new THREE.Group();
    head.position.y = 0.84;
    bodyPivot.add(head);
    part(head, SPH, darkBodyMat, [0, 0, 0], [0.22, 0.2, 0.21], null, true);
    // White heart-shaped face mask
    part(head, SPH, whiteFurMat, [-0.06, -0.02, 0.1], [0.11, 0.13, 0.12]);
    part(head, SPH, whiteFurMat, [0.06, -0.02, 0.1], [0.11, 0.13, 0.12]);
    part(head, CONE, beakMat, [0, -0.05, 0.25], [0.045, 0.12, 0.035], [Math.PI / 2, 0, 0]);
    for (const side of [-1, 1]) {
      makeEye(head, side * 0.07, 0.02, 0.19, 0.036, idx * 2.1 + side * 0.03 + 0.7);
      part(head, SPH_LO, cheekMat, [side * 0.12, -0.07, 0.16], [0.035, 0.022, 0.015], [0, side * 0.6, 0]);
      part(head, SPH_LO, penguinCheekMat, [side * 0.17, -0.12, 0.04], [0.05, 0.07, 0.04]);
      const foot = part(p, SPH, beakMat, [side * 0.1, 0.025, 0.08], [0.075, 0.028, 0.12]);
      foot.rotation.y = side * 0.25;
    }
    let pom = null;
    if (cfg.hat) pom = makeBobbleHat(head, 0.1, 0.19, cfg.hat, idx === 0 ? 0.22 : -0.18).pom;

    const wingL = new THREE.Group();
    wingL.position.set(-0.27, 0.6, 0);
    part(wingL, SPH, darkBodyMat, [0, -0.2, 0], [0.05, 0.24, 0.11], null, true);
    const wingR = new THREE.Group();
    wingR.position.set(0.27, 0.6, 0);
    part(wingR, SPH, darkBodyMat, [0, -0.2, 0], [0.05, 0.24, 0.11], null, true);
    wingL.rotation.z = 0.28;
    wingR.rotation.z = -0.28;
    bodyPivot.add(wingL, wingR);

    const scarfTail = makeScarf(bodyPivot, 0.69, 0.0, 0.2, idx === 1 ? scarfGreenMat : scarfRedMat, idx === 1 ? -1 : 1);

    p.userData = { interactive: 'penguin', animalIndex: idx, baseY: y, wingL, wingR, head, bodyPivot, scarfTail, pom, hop: 0 };
    tagAll(p, 'penguin', idx);
    root.add(p);
    penguins.push(p);
  });

  // Sparkling ice-skate trails behind the penguins (one tiny additive Points pool, zero lights)
  const glowTex = makeGlowTexture();
  const TRAIL = 54;
  const trailCount = TRAIL * penguins.length;
  const trailPos = new Float32Array(trailCount * 3);
  const trailCol = new Float32Array(trailCount * 3);
  const trailAge = new Float32Array(trailCount).fill(99);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
  const trailPoints = new THREE.Points(trailGeo, new THREE.PointsMaterial({
    size: 0.16,
    map: glowTex,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }));
  trailPoints.frustumCulled = false;
  root.add(trailPoints);
  let trailHead = 0;
  let trailEmit = 0;
  const trailTint = [new THREE.Color(0x9cecff), new THREE.Color(0xffe6a8), new THREE.Color(0xd6c4ff)];

  // ========== 3. 3 Fluffy Snow Bunnies ==========
  const bunnies = [];
  const bunnyConfigs = [
    { x: 3.4, z: 7.9, rot: -0.4, scale: 1.0 },
    { x: -3.5, z: 7.4, rot: 0.65, scale: 0.9 },
    { x: 8.6, z: 2.8, rot: -1.2, scale: 0.95 },
  ];
  bunnyConfigs.forEach((cfg, idx) => {
    const b = new THREE.Group();
    const y = groundHeight(cfg.x, cfg.z);
    b.position.set(cfg.x, y, cfg.z);
    b.rotation.y = cfg.rot;
    b.scale.setScalar(cfg.scale);
    const furM = idx === 1 ? creamFurMat : whiteFurMat;
    const bodyPivot = new THREE.Group();
    b.add(bodyPivot);

    part(bodyPivot, SPH, furM, [0, 0.22, -0.02], [0.24, 0.23, 0.28], null, true);
    for (const side of [-1, 1]) {
      part(bodyPivot, SPH, furM, [side * 0.15, 0.12, -0.08], [0.11, 0.1, 0.15]);
      part(bodyPivot, SPH, furM, [side * 0.12, 0.03, 0.06], [0.07, 0.035, 0.15]); // big hind feet
      part(bodyPivot, SPH, furM, [side * 0.07, 0.1, 0.22], [0.05, 0.07, 0.05]); // front paws
    }
    part(bodyPivot, SPH, scarfCreamMat, [0, 0.24, -0.3], [0.09, 0.09, 0.09]); // cotton tail

    const head = new THREE.Group();
    head.position.set(0, 0.45, 0.16);
    bodyPivot.add(head);
    part(head, SPH, furM, [0, 0, 0], [0.18, 0.165, 0.17], null, true);
    for (const side of [-1, 1]) part(head, SPH, furM, [side * 0.08, -0.06, 0.09], [0.08, 0.065, 0.07]);
    const nose = part(head, SPH_LO, pinkMat, [0, -0.025, 0.17], [0.025, 0.018, 0.015]);
    const ears = [];
    for (const side of [-1, 1]) {
      makeEye(head, side * 0.08, 0.03, 0.13, 0.032, idx * 1.9 + side * 0.02 + 2.3);
      part(head, SPH_LO, cheekMat, [side * 0.12, -0.04, 0.11], [0.035, 0.02, 0.015], [0, side * 0.6, 0]);
      const earPivot = new THREE.Group();
      earPivot.position.set(side * 0.07, 0.13, -0.02);
      earPivot.rotation.z = side * -0.2;
      part(earPivot, SPH, furM, [0, 0.17, 0], [0.05, 0.18, 0.03]);
      part(earPivot, SPH, pinkMat, [0, 0.17, 0.015], [0.03, 0.14, 0.02]);
      // the cream bunny has one floppy ear
      if (idx === 1 && side === 1) earPivot.rotation.set(-0.2, 0, -1.25);
      head.add(earPivot);
      ears.push(earPivot);
    }
    b.userData = { interactive: 'bunny', animalIndex: idx, baseY: y, ears, nose, head, bodyPivot, hop: 0, earBase: ears.map((e) => e.rotation.x) };
    tagAll(b, 'bunny', idx);
    root.add(b);
    bunnies.push(b);
  });

  // ========== 4. Warm Glowing-Antler Reindeer Family ==========
  const reindeer = [];
  const deerConfigs = [
    { x: -9.8, z: 4.4, rot: 0.92, scale: 1.08 },
    { x: -8.5, z: 5.8, rot: 1.25, scale: 0.72 },
  ];
  function antlerTube(points, radius) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return new THREE.TubeGeometry(curve, 16, radius, 8, false);
  }
  deerConfigs.forEach((cfg, idx) => {
    const d = new THREE.Group();
    const y = groundHeight(cfg.x, cfg.z);
    d.position.set(cfg.x, y, cfg.z);
    d.rotation.y = cfg.rot;
    d.scale.setScalar(cfg.scale);
    const bodyPivot = new THREE.Group();
    d.add(bodyPivot);

    part(bodyPivot, CAPS, deerMat, [0, 0.98, 0], [0.34, 0.5, 0.36], [Math.PI / 2, 0, 0], true);
    part(bodyPivot, SPH, deerBellyMat, [0, 0.84, 0.05], [0.27, 0.22, 0.55]);
    part(bodyPivot, SPH, deerBellyMat, [0, 1.12, 0.52], [0.2, 0.24, 0.16]); // chest fluff
    part(bodyPivot, SPH, scarfCreamMat, [0, 1.12, -0.66], [0.09, 0.11, 0.06]); // white tail
    // Saddle blanket with gold trim
    part(bodyPivot, SPH, blanketMat, [0, 1.16, -0.05], [0.37, 0.16, 0.42]);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.018, 8, 40), antlerMat);
    trim.rotation.x = Math.PI / 2;
    trim.scale.set(0.93, 1.05, 1);
    trim.position.set(0, 1.07, -0.05);
    bodyPivot.add(trim);

    const neck = part(bodyPivot, CAPS, deerMat, [0, 1.38, 0.5], [0.13, 0.26, 0.13], [0.45, 0, 0], true);
    neck.castShadow = true;

    const head = new THREE.Group();
    head.position.set(0, 1.68, 0.66);
    bodyPivot.add(head);
    part(head, SPH, deerMat, [0, 0, 0], [0.19, 0.18, 0.21], null, true);
    part(head, SPH, deerMat, [0, -0.06, 0.18], [0.11, 0.1, 0.16]);
    part(head, SPH, deerBellyMat, [0, -0.1, 0.22], [0.085, 0.06, 0.12]);
    const rudolphNose = part(
      head, SPH,
      idx === 1 ? bellMat : new THREE.MeshPhysicalMaterial({ color: 0xd02438, emissive: 0xff3848, emissiveIntensity: 1.1, roughness: 0.2, clearcoat: 1 }),
      [0, -0.04, 0.34], [0.055, 0.048, 0.05],
    );
    for (const side of [-1, 1]) {
      makeEye(head, side * 0.11, 0.05, 0.13, 0.038, idx * 3.1 + side * 0.04 + 1.1);
      part(head, SPH_LO, cheekMat, [side * 0.14, -0.04, 0.12], [0.04, 0.024, 0.018], [0, side * 0.7, 0]);
      // Ears
      part(head, SPH, deerMat, [side * 0.2, 0.1, -0.05], [0.1, 0.04, 0.05], [0, side * 0.4, side * 0.3]);
      // Branching antlers
      const s = idx === 1 ? 0.6 : 1;
      const main = new THREE.Mesh(antlerTube([[side * 0.08, 0.14, -0.04], [side * 0.18, 0.36 * s + 0.14, -0.08], [side * 0.3, 0.58 * s + 0.14, -0.02], [side * 0.34, 0.74 * s + 0.14, 0.08]], 0.022), antlerMat);
      const b1 = new THREE.Mesh(antlerTube([[side * 0.17, 0.3 * s + 0.14, -0.07], [side * 0.16, 0.42 * s + 0.14, 0.06], [side * 0.14, 0.5 * s + 0.14, 0.12]], 0.016), antlerMat);
      const b2 = new THREE.Mesh(antlerTube([[side * 0.28, 0.54 * s + 0.14, -0.03], [side * 0.42, 0.64 * s + 0.14, -0.04], [side * 0.5, 0.7 * s + 0.14, 0.0]], 0.014), antlerMat);
      head.add(main, b1, b2);
    }

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 10, 28), scarfRedMat);
    collar.rotation.x = Math.PI / 2 - 0.45;
    collar.position.set(0, 1.3, 0.47);
    bodyPivot.add(collar);
    const bell = part(bodyPivot, SPH, bellMat, [0, 1.19, 0.63], [0.065, 0.065, 0.065]);

    // Legs (upper + lower + hooves) on hip pivots for a gentle weight-shift idle
    const legs = [];
    for (const lx of [-0.17, 0.17]) {
      for (const lz of [-0.4, 0.4]) {
        const hip = new THREE.Group();
        hip.position.set(lx, 0.88, lz);
        part(hip, CAPS, deerMat, [0, -0.16, 0], [0.075, 0.14, 0.085], null, true);
        part(hip, CAPS, deerMat, [0, -0.52, 0], [0.04, 0.24, 0.045], null, true);
        part(hip, CAPS, deerBellyMat, [0, -0.7, 0], [0.046, 0.04, 0.05]);
        part(hip, SPH, hoofMat, [0, -0.83, 0.02], [0.052, 0.04, 0.065]);
        bodyPivot.add(hip);
        legs.push(hip);
      }
    }

    d.userData = { interactive: 'reindeer', animalIndex: idx, head, bodyPivot, legs, bell, baseY: y, hop: 0 };
    tagAll(d, 'reindeer', idx);
    root.add(d);
    reindeer.push(d);
  });

  // ========== 5. 2 Ethereal Translucent Crystal Spirit-Doves gliding in the upper aurora sky ==========
  const spiritDoveMat = new THREE.MeshPhysicalMaterial({
    color: 0xeaf6ff,
    emissive: 0x6ec8ff,
    emissiveIntensity: 0.58,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 1.0,
    iridescence: 0.88,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const doveWingShape = new THREE.Shape();
  doveWingShape.moveTo(0, 0.06);
  doveWingShape.quadraticCurveTo(0.28, 0.22, 0.78, 0.08);
  doveWingShape.quadraticCurveTo(0.56, -0.14, 0.26, -0.18);
  doveWingShape.quadraticCurveTo(0.1, -0.14, 0, -0.06);
  doveWingShape.closePath();
  const doveWingGeo = new THREE.ShapeGeometry(doveWingShape, 12);
  doveWingGeo.rotateX(Math.PI / 2);

  const owls = [];
  for (let i = 0; i < 2; i += 1) {
    const owl = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.62, 10), spiritDoveMat);
    body.rotation.x = -Math.PI / 2;
    body.scale.set(1.0, 1.0, 0.78);
    const breast = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), spiritDoveMat);
    breast.position.set(0, 0.01, 0.12);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 6), spiritDoveMat);
    tail.rotation.x = Math.PI / 2;
    tail.scale.set(1.4, 1.0, 0.22);
    tail.position.set(0, 0.01, -0.34);

    const wingL = new THREE.Group();
    const bladeL = new THREE.Mesh(doveWingGeo, spiritDoveMat);
    bladeL.scale.x = -1;
    wingL.add(bladeL);
    const wingR = new THREE.Group();
    const bladeR = new THREE.Mesh(doveWingGeo, spiritDoveMat);
    wingR.add(bladeR);

    const trailGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture(),
      color: i === 0 ? 0x9ce8ff : 0xffe6a8,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    trailGlow.scale.set(1.85, 1.85, 1);
    owl.add(body, breast, tail, wingL, wingR, trailGlow);
    root.add(owl);
    owls.push({ owl, wingL, wingR, phase: i * Math.PI + 0.6, radius: 11.8 + i * 3.8, yBase: 10.6 + i * 2.6 });
  }


  // ========== 6. 6 Fluttering Luminous Winter Starlight Fairies / Butterflies ==========
  const fairies = [];
  const wingGeo = new THREE.CircleGeometry(0.14, 6);
  const wingMatGold = new THREE.MeshBasicMaterial({
    color: 0xffe69c,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const wingMatCyan = new THREE.MeshBasicMaterial({
    color: 0x9cf2ff,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < 6; i += 1) {
    const fGroup = new THREE.Group();
    const mat = i % 2 === 0 ? wingMatGold : wingMatCyan;
    const wL = new THREE.Mesh(wingGeo, mat);
    wL.position.x = -0.1;
    const wR = new THREE.Mesh(wingGeo, mat);
    wR.position.x = 0.1;
    const fGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: i % 2 === 0 ? 0xffdf88 : 0x8ef2ff,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    fGlow.scale.set(0.9, 0.9, 1);
    fGroup.add(wL, wR, fGlow);
    root.add(fGroup);
    fairies.push({ group: fGroup, wL, wR, radius: 5.2 + (i % 3) * 1.8, yBase: 2.2 + (i % 4) * 1.3, speed: 0.42 + i * 0.07, phase: i * 1.05 });
  }

  return {
    foxes,
    penguins,
    bunnies,
    reindeer,
    interact(type, idx) {
      if (type === 'fox' && foxes[idx]) foxes[idx].userData.hop = 1;
      else if (type === 'penguin' && penguins[idx]) penguins[idx].userData.hop = 1;
      else if (type === 'bunny' && bunnies[idx]) bunnies[idx].userData.hop = 1;
      else if (type === 'reindeer' && reindeer[idx]) reindeer[idx].userData.hop = 1;
    },
    update(time, dt, motionScale = 1) {
      const m = Math.max(0.2, motionScale);

      // Natural blinking: quick close/open, occasional double blink
      for (const b of blinkers) {
        const ph = (time + b.phase * 7.3) % b.period;
        const dbl = (Math.floor((time + b.phase * 7.3) / b.period) % 3) === 0;
        let open = 1;
        if (ph < 0.15) open = Math.abs(ph - 0.075) / 0.075;
        else if (dbl && ph > 0.24 && ph < 0.39) open = Math.abs(ph - 0.315) / 0.075;
        b.g.scale.y = Math.max(0.08, open);
      }

      foxes.forEach((f, i) => {
        const d = f.userData;
        d.hop = damp(d.hop, 0, 2.5, dt);
        f.position.y = d.baseY + Math.abs(Math.sin(time * 9 + i)) * d.hop * 0.58;
        f.rotation.y = d.baseRot + d.hop * Math.sin(time * 8) * 0.6;
        const breathe = Math.sin(time * 2.1 + i * 1.3) * 0.018;
        d.bodyPivot.scale.set(1 + breathe, 1 - breathe * 0.5, 1 + breathe);
        d.head.rotation.y = Math.sin(time * 0.6 + i * 2) * 0.32 * m;
        d.head.rotation.z = Math.sin(time * 0.43 + i) * 0.16 * m; // curious head tilt
        d.head.rotation.x = -0.06 + Math.sin(time * 0.9 + i) * 0.05 * m;
        const twitch = Math.pow(Math.max(0, Math.sin(time * 1.7 + i * 2.7)), 30);
        d.ears[0].rotation.x = -twitch * 0.5;
        d.ears[1].rotation.x = -Math.pow(Math.max(0, Math.sin(time * 1.3 + i * 4.1)), 30) * 0.5;
        d.tailPivot.rotation.y = Math.sin(time * (3.2 + d.hop * 7) + i) * (0.35 + d.hop * 0.3) * m;
        d.tailPivot.rotation.x = Math.sin(time * 1.6 + i) * 0.08 * m;
        d.scarfTail.rotation.x = 0.35 + Math.sin(time * 2.4 + i) * 0.1;
      });

      // Penguins gracefully ice-skating along a curved arc on the frozen mirror lake!
      trailEmit += dt;
      const emitNow = trailEmit > 0.035;
      if (emitNow) trailEmit = 0;
      penguins.forEach((p, i) => {
        const d = p.userData;
        d.hop = damp(d.hop, 0, 2.6, dt);
        const skateAngle = 0.72 + Math.sin(time * (0.28 + i * 0.05) + i * 1.8) * 0.42 * m;
        const skateRad = 6.2 + i * 1.15;
        const px = Math.cos(skateAngle) * skateRad;
        const pz = Math.sin(skateAngle) * skateRad;
        const velAngle = Math.cos(time * (0.28 + i * 0.05) + i * 1.8);
        p.position.set(px, 0.05 + Math.abs(Math.sin(time * 9.5 + i)) * d.hop * 0.45, pz);
        p.rotation.y = -skateAngle + (velAngle >= 0 ? 0 : Math.PI);
        // Lean into the glide and push off with a rhythmic side-to-side sway
        const stride = Math.sin(time * 3.8 + i * 1.7);
        p.rotation.z = stride * 0.13 * m;
        d.bodyPivot.rotation.x = 0.08 * Math.abs(velAngle) * m;
        d.head.rotation.z = -stride * 0.1 * m;
        d.head.rotation.y = Math.sin(time * 0.9 + i) * 0.2 * m;
        d.wingL.rotation.z = 0.34 + Math.sin(time * (4.5 + d.hop * 12) + i) * (0.16 + d.hop * 0.65);
        d.wingR.rotation.z = -0.34 - Math.sin(time * (4.5 + d.hop * 12) + i) * (0.16 + d.hop * 0.65);
        d.scarfTail.rotation.x = 0.55 + Math.abs(velAngle) * 0.5 + Math.sin(time * 7 + i) * 0.08;
        if (d.pom) d.pom.position.x = Math.sin(time * 3.8 + i * 1.7 + 0.6) * 0.03;
        if (emitNow && Math.abs(velAngle) > 0.15 && m > 0.5) {
          const k = trailHead;
          trailHead = (trailHead + 1) % trailCount;
          trailPos[k * 3] = px + (Math.random() - 0.5) * 0.12;
          trailPos[k * 3 + 1] = 0.08;
          trailPos[k * 3 + 2] = pz + (Math.random() - 0.5) * 0.12;
          trailAge[k] = 0;
          const c = trailTint[(i + (k % 2)) % trailTint.length];
          trailCol[k * 3] = c.r; trailCol[k * 3 + 1] = c.g; trailCol[k * 3 + 2] = c.b;
        }
      });
      for (let k = 0; k < trailCount; k += 1) {
        if (trailAge[k] > 3) continue;
        trailAge[k] += dt;
        const fade = Math.max(0, 1 - trailAge[k] / 2.6) * (0.75 + Math.sin(time * 18 + k) * 0.25);
        const c = trailTint[k % trailTint.length];
        trailCol[k * 3] = c.r * fade; trailCol[k * 3 + 1] = c.g * fade; trailCol[k * 3 + 2] = c.b * fade;
        trailPos[k * 3 + 1] = 0.08 + trailAge[k] * 0.05;
      }
      trailGeo.attributes.position.needsUpdate = true;
      trailGeo.attributes.color.needsUpdate = true;

      // Snow bunnies playfully hopping in little snowbank arcs
      bunnies.forEach((b, i) => {
        const d = b.userData;
        d.hop = damp(d.hop, 0, 2.2, dt);
        const hopPhase = time * 1.8 + i * 2.3;
        const hopS = Math.max(0, Math.sin(hopPhase));
        const idleHop = Math.pow(hopS, 6) * 0.24 * m;
        b.position.y = d.baseY + idleHop + Math.abs(Math.sin(time * 8.5 + i)) * d.hop * 0.62;
        // squash on landing, stretch in the air
        const stretch = idleHop * 0.6 - (hopS < 0.2 ? 0.04 : 0);
        d.bodyPivot.scale.set(1 - stretch * 0.4, 1 + stretch, 1 - stretch * 0.4);
        d.ears[0].rotation.x = d.earBase[0] + Math.sin(time * 4.5 + i) * 0.16 - idleHop * 1.4;
        d.ears[1].rotation.x = d.earBase[1] + Math.cos(time * 4.2 + i) * 0.16 - idleHop * 1.4;
        d.nose.scale.y = 0.018 * (1 + Math.max(0, Math.sin(time * 22 + i)) * 0.35 * (Math.sin(time * 0.8 + i) > 0.4 ? 1 : 0));
        d.head.rotation.z = Math.sin(time * 0.7 + i * 2) * 0.14 * m;
      });

      // Fluttering winter starlight butterflies
      fairies.forEach((f) => {
        const a = time * f.speed * m + f.phase;
        const r = f.radius + Math.sin(time * 1.2 + f.phase) * 0.85;
        f.group.position.set(Math.cos(a) * r, f.yBase + Math.sin(time * 2.3 + f.phase) * 0.55, Math.sin(a) * r);
        f.group.rotation.y = -a;
        const flap = Math.sin(time * 16 + f.phase) * 0.72;
        f.wL.rotation.y = flap;
        f.wR.rotation.y = -flap;
      });

      reindeer.forEach((r, i) => {
        const d = r.userData;
        d.hop = damp(d.hop, 0, 2.4, dt);
        r.position.y = d.baseY + Math.abs(Math.sin(time * 7 + i)) * d.hop * 0.35;
        // Occasionally lower the head to nuzzle the snow, then look around
        const graze = Math.pow(Math.max(0, Math.sin(time * 0.22 + i * 2.4)), 8);
        d.head.rotation.x = Math.sin(time * 1.2 + i * 1.9) * 0.1 * m + graze * 0.55 * m;
        d.head.rotation.y = Math.cos(time * 0.8 + i * 2.1) * 0.26 * m * (1 - graze);
        const breathe = Math.sin(time * 1.8 + i) * 0.012;
        d.bodyPivot.scale.set(1 + breathe, 1 + breathe * 0.4, 1);
        d.bell.position.x = Math.sin(time * 2.4 + i) * 0.03;
        d.legs.forEach((leg, li) => { leg.rotation.x = Math.sin(time * 0.6 + li * 1.7 + i) * 0.035 * m + d.hop * Math.sin(time * 14 + li) * 0.3; });
      });

      owls.forEach((o) => {
        const a = time * 0.26 * m + o.phase;
        const x = Math.cos(a) * o.radius;
        const z = Math.sin(a) * o.radius;
        const y = o.yBase + Math.sin(time * 0.9 + o.phase) * 0.9;
        o.owl.position.set(x, y, z);
        const nextA = a + 0.05;
        o.owl.lookAt(Math.cos(nextA) * o.radius, y, Math.sin(nextA) * o.radius);
        const flap = Math.sin(time * 5.2 + o.phase) * 0.42;
        o.wingL.rotation.z = flap;
        o.wingR.rotation.z = -flap;
      });
    },
  };
}
