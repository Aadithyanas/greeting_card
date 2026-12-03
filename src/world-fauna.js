import * as THREE from 'three';
import { TAU, damp, makeGlowTexture } from './utils.js';
import { groundHeight } from './environment.js';

/**
 * Adorable Animated Winter Fauna for Christmas Wonderland:
 * - 3 Playful Arctic White Foxes (tail wag, ear twitch, joyful hop on click)
 * - 3 Scarfed Penguins waddling by the frozen lake (flipper flap & hop on click)
 * - 3 Fluffy Snow Bunnies hopping near the bridge & gifts
 * - Reindeer Family (adult + fawn) with soft golden glowing antlers
 * - 2 Graceful Snowy Owls gliding around the upper tree canopy
 */
export function createWorldFauna(scene) {
  const root = new THREE.Group();
  root.name = '圣诞奇境可爱小动物';
  scene.add(root);

  const whiteFurMat = new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.82, metalness: 0.02 });
  const creamFurMat = new THREE.MeshStandardMaterial({ color: 0xede6d8, roughness: 0.84 });
  const darkBodyMat = new THREE.MeshStandardMaterial({ color: 0x182230, roughness: 0.65 });
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x0b0e14, roughness: 0.08, clearcoat: 1.0 });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xf4a0a8, roughness: 0.7 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.4 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf08c28, roughness: 0.55 });
  const scarfRedMat = new THREE.MeshStandardMaterial({ color: 0xb82236, roughness: 0.78 });
  const scarfGreenMat = new THREE.MeshStandardMaterial({ color: 0x1d6852, roughness: 0.78 });
  const deerMat = new THREE.MeshStandardMaterial({ color: 0x7c5840, roughness: 0.8 });
  const deerBellyMat = new THREE.MeshStandardMaterial({ color: 0xdcc6a8, roughness: 0.82 });
  const antlerMat = new THREE.MeshStandardMaterial({
    color: 0xf5d47e,
    metalness: 0.65,
    roughness: 0.25,
    emissive: 0xffb848,
    emissiveIntensity: 0.55,
  });
  const bellMat = new THREE.MeshStandardMaterial({
    color: 0xffe69c,
    emissive: 0xffb848,
    emissiveIntensity: 1.4,
    toneMapped: false,
  });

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

    // Plump sitting body
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), whiteFurMat);
    body.scale.set(0.95, 1.05, 1.25);
    body.position.set(0, 0.36, 0);
    body.castShadow = true;

    // Fluffy chest ruff
    const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), whiteFurMat);
    ruff.position.set(0, 0.44, 0.26);

    // Cute head group
    const head = new THREE.Group();
    head.position.set(0, 0.74, 0.26);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), whiteFurMat);
    skull.scale.set(1.08, 0.92, 1.0);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 12), whiteFurMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -0.04, 0.24);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), noseMat);
    nose.position.set(0, -0.04, 0.35);
    head.add(skull, snout, nose);

    // Big glossy eyes + rosy cheeks + perky fox ears
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), eyeMat);
      eye.position.set(side * 0.11, 0.03, 0.21);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), cheekMat);
      cheek.scale.set(1.2, 0.7, 0.5);
      cheek.position.set(side * 0.15, -0.03, 0.19);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 10), whiteFurMat);
      ear.position.set(side * 0.15, 0.23, -0.02);
      ear.rotation.z = side * -0.24;
      const earIn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 8), cheekMat);
      earIn.position.set(side * 0.15, 0.22, 0.02);
      earIn.rotation.z = side * -0.24;
      head.add(eye, cheek, ear, earIn);
    }

    // Festive knitted collar scarf
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.055, 8, 18), idx % 2 === 0 ? scarfRedMat : scarfGreenMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 0.56, 0.20);

    // Big fluffy curling tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.24, -0.34);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), whiteFurMat);
    tail.scale.set(0.85, 0.9, 1.85);
    tail.position.set(0, 0.12, -0.24);
    tail.rotation.x = 0.45;
    tailPivot.add(tail);

    // Little front paws
    for (const side of [-1, 1]) {
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), whiteFurMat);
      paw.scale.set(0.9, 0.65, 1.3);
      paw.position.set(side * 0.14, 0.07, 0.34);
      fox.add(paw);
    }

    fox.add(body, ruff, head, scarf, tailPivot);
    fox.userData = { interactive: 'fox', animalIndex: idx, baseY: y, baseRot: cfg.rot, head, tailPivot, hop: 0 };
    fox.traverse((c) => { c.userData.interactive = 'fox'; c.userData.animalIndex = idx; });
    root.add(fox);
    foxes.push(fox);
  });

  // ========== 2. 3 Cute Scarfed Penguins by the Mirror Ice Lake ==========
  const penguins = [];
  const penguinConfigs = [
    { x: 5.2, z: 6.4, rot: -0.55, scale: 1.0 },
    { x: 6.2, z: 5.5, rot: -0.95, scale: 0.86 },
    { x: 4.5, z: 7.4, rot: -0.25, scale: 0.78 },
  ];
  penguinConfigs.forEach((cfg, idx) => {
    const p = new THREE.Group();
    const y = groundHeight(cfg.x, cfg.z);
    p.position.set(cfg.x, y, cfg.z);
    p.rotation.y = cfg.rot;
    p.scale.setScalar(cfg.scale);

    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), darkBodyMat);
    torso.scale.set(0.95, 1.32, 0.9);
    torso.position.y = 0.42;
    torso.castShadow = true;
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), whiteFurMat);
    belly.scale.set(0.92, 1.24, 0.65);
    belly.position.set(0, 0.40, 0.14);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), darkBodyMat);
    head.position.y = 0.84;
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 8), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.82, 0.25);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), eyeMat);
      eye.position.set(side * 0.085, 0.88, 0.19);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), cheekMat);
      cheek.position.set(side * 0.12, 0.82, 0.17);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), beakMat);
      foot.scale.set(1.0, 0.4, 1.6);
      foot.position.set(side * 0.12, 0.04, 0.08);
      p.add(eye, cheek, foot);
    }

    const wingL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), darkBodyMat);
    wingL.scale.set(0.45, 2.2, 0.9);
    wingL.position.set(-0.31, 0.48, 0);
    wingL.rotation.z = 0.28;
    const wingR = wingL.clone();
    wingR.position.x = 0.31;
    wingR.rotation.z = -0.28;

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 18), idx === 1 ? scarfGreenMat : scarfRedMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.68;

    p.add(torso, belly, head, beak, wingL, wingR, scarf);
    p.userData = { interactive: 'penguin', animalIndex: idx, baseY: y, wingL, wingR, hop: 0 };
    p.traverse((c) => { c.userData.interactive = 'penguin'; c.userData.animalIndex = idx; });
    root.add(p);
    penguins.push(p);
  });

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

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), idx === 1 ? creamFurMat : whiteFurMat);
    body.scale.set(1.0, 0.95, 1.2);
    body.position.y = 0.22;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), idx === 1 ? creamFurMat : whiteFurMat);
    head.position.set(0, 0.42, 0.16);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), whiteFurMat);
    tail.position.set(0, 0.20, -0.26);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), cheekMat);
    nose.position.set(0, 0.41, 0.34);

    const ears = [];
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), whiteFurMat);
      ear.scale.set(0.75, 3.2, 0.55);
      ear.position.set(side * 0.08, 0.66, 0.12);
      ear.rotation.z = side * -0.18;
      ear.rotation.x = -0.12;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), eyeMat);
      eye.position.set(side * 0.08, 0.45, 0.30);
      b.add(ear, eye);
      ears.push(ear);
    }

    b.add(body, head, tail, nose);
    b.userData = { interactive: 'bunny', animalIndex: idx, baseY: y, ears, hop: 0 };
    b.traverse((c) => { c.userData.interactive = 'bunny'; c.userData.animalIndex = idx; });
    root.add(b);
    bunnies.push(b);
  });

  // ========== 4. Warm Glowing-Antler Reindeer Family ==========
  const reindeer = [];
  const deerConfigs = [
    { x: -9.8, z: 4.4, rot: 0.92, scale: 1.08 },
    { x: -8.5, z: 5.8, rot: 1.25, scale: 0.72 },
  ];
  deerConfigs.forEach((cfg, idx) => {
    const d = new THREE.Group();
    const y = groundHeight(cfg.x, cfg.z);
    d.position.set(cfg.x, y, cfg.z);
    d.rotation.y = cfg.rot;
    d.scale.setScalar(cfg.scale);

    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 14), deerMat);
    torso.scale.set(0.78, 0.85, 1.55);
    torso.position.y = 0.96;
    torso.castShadow = true;
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), deerBellyMat);
    belly.scale.set(0.72, 0.75, 1.35);
    belly.position.set(0, 0.86, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.62, 12), deerMat);
    neck.position.set(0, 1.36, 0.44);
    neck.rotation.x = 0.38;

    const head = new THREE.Group();
    head.position.set(0, 1.66, 0.62);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), deerMat);
    skull.scale.set(0.88, 0.92, 1.45);
    const rudolphNose = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 10, 8),
      idx === 1 ? bellMat : new THREE.MeshStandardMaterial({ color: 0xc82438, emissive: 0xff3848, emissiveIntensity: 0.9 }),
    );
    rudolphNose.position.set(0, -0.02, 0.28);
    head.add(skull, rudolphNose);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), eyeMat);
      eye.position.set(side * 0.13, 0.05, 0.12);
      const antMain = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.62, 8), antlerMat);
      antMain.position.set(side * 0.16, 0.34, -0.05);
      antMain.rotation.z = side * -0.42;
      const antBranch = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.32, 6), antlerMat);
      antBranch.position.set(side * 0.26, 0.44, 0.04);
      antBranch.rotation.z = side * -0.85;
      head.add(eye, antMain, antBranch);
    }

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.042, 8, 18), scarfRedMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 1.28, 0.40);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), bellMat);
    bell.position.set(0, 1.21, 0.56);

    for (const lx of [-0.15, 0.15]) {
      for (const lz of [-0.38, 0.38]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.036, 0.88, 8), deerMat);
        leg.position.set(lx, 0.44, lz);
        d.add(leg);
      }
    }

    d.add(torso, belly, neck, head, collar, bell);
    d.userData = { interactive: 'reindeer', animalIndex: idx, head, baseY: y, hop: 0 };
    d.traverse((c) => { c.userData.interactive = 'reindeer'; c.userData.animalIndex = idx; });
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
  const glowTex = makeGlowTexture();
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

      foxes.forEach((f, i) => {
        const d = f.userData;
        d.hop = damp(d.hop, 0, 2.5, dt);
        f.position.y = d.baseY + Math.abs(Math.sin(time * 9 + i)) * d.hop * 0.58;
        f.rotation.y = d.baseRot + d.hop * Math.sin(time * 8) * 0.6;
        d.head.rotation.y = Math.sin(time * 1.4 + i * 2) * 0.25 * m;
        d.head.rotation.z = Math.cos(time * 1.1 + i) * 0.08 * m;
        d.tailPivot.rotation.y = Math.sin(time * (4.2 + d.hop * 6) + i) * 0.42 * m;
      });

      // Penguins gracefully ice-skating along a curved arc on the frozen mirror lake!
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
        p.rotation.z = Math.sin(time * 3.8 + i * 1.7) * 0.11 * m;
        d.wingL.rotation.z = 0.34 + Math.sin(time * (4.5 + d.hop * 12) + i) * (0.16 + d.hop * 0.65);
        d.wingR.rotation.z = -0.34 - Math.sin(time * (4.5 + d.hop * 12) + i) * (0.16 + d.hop * 0.65);
      });

      // Snow bunnies playfully hopping in little snowbank arcs
      bunnies.forEach((b, i) => {
        const d = b.userData;
        d.hop = damp(d.hop, 0, 2.2, dt);
        const hopPhase = time * 1.8 + i * 2.3;
        const idleHop = Math.pow(Math.max(0, Math.sin(hopPhase)), 6) * 0.24 * m;
        b.position.y = d.baseY + idleHop + Math.abs(Math.sin(time * 8.5 + i)) * d.hop * 0.62;
        d.ears[0].rotation.x = -0.12 + Math.sin(time * 4.5 + i) * 0.16;
        d.ears[1].rotation.x = -0.12 + Math.cos(time * 4.2 + i) * 0.16;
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
        d.head.rotation.x = Math.sin(time * 1.2 + i * 1.9) * 0.14 * m;
        d.head.rotation.y = Math.cos(time * 0.8 + i * 2.1) * 0.22 * m;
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
