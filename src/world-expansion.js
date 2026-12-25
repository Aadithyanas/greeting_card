import * as THREE from 'three';
import { TAU, makeGlowTexture, clamp, createRealisticSpruceTierGeo } from './utils.js';

/**
 * Full-Scene World Expansion Landmarks (Zero extra PointLights, 60 FPS GPU-friendly):
 * 1. Towering 14m Illuminated Aurora Ferris Wheel with 12 gravity-level glowing gondolas
 * 2. Rotating Crimson & Gold Christmas Carousel Pavilion with 6 bobbing sculpted horses
 * 3. Nordic Christmas Market Timber Stalls with striped awnings & glowing displays
 * 4. Interactive Snowman Family & Crackling Stone Campfire with animated flames & rising embers
 * 5. 3 Drifting Illuminated Winter Hot-Air Balloons gliding across the Aurora sky
 */
export function createWorldExpansion(scene, textures) {
  const root = new THREE.Group();
  scene.add(root);

  const glowTex = makeGlowTexture();
  const interactives = [];

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6be68,
    metalness: 0.85,
    roughness: 0.24,
    roughnessMap: textures.metalRoughness,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e2b38,
    metalness: 0.78,
    roughness: 0.36,
  });
  const crimsonMat = new THREE.MeshPhysicalMaterial({
    color: 0x741220,
    roughness: 0.56,
    metalness: 0.14,
    bumpMap: textures.fabricBump,
    bumpScale: 0.03,
    sheen: 0.72,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(0xc84e62),
    clearcoat: 0.28,
    clearcoatRoughness: 0.35,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xe6dcc8,
    roughness: 0.62,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xa2bed8,
    normalMap: textures.snowNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: textures.snowRoughness,
    roughness: 0.82,
    envMapIntensity: 0.85,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a24,
    map: textures.barkMap,
    normalMap: textures.barkNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.86,
  });
  const warmBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff2cc,
    emissive: 0xffb844,
    emissiveIntensity: 1.28,
    toneMapped: false,
  });
  const cyanBulbMat = new THREE.MeshStandardMaterial({
    color: 0xdcf8ff,
    emissive: 0x58e0ff,
    emissiveIntensity: 1.18,
    toneMapped: false,
  });
  const roseBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe0ea,
    emissive: 0xff709c,
    emissiveIntensity: 1.18,
    toneMapped: false,
  });

  function tagInteractive(obj, type, label, hint) {
    obj.userData = { ...obj.userData, interactive: type, worldLabel: label, worldHint: hint };
    obj.traverse((c) => {
      c.userData = { ...c.userData, interactive: type, worldLabel: label, worldHint: hint };
    });
    interactives.push(obj);
  }

  // =========================================================================
  // 1. TOWERING 14m ILLUMINATED AURORA FERRIS WHEEL (Right-Rear Midground)
  // =========================================================================
  const ferrisGroup = new THREE.Group();
  ferrisGroup.position.set(17.5, 0.05, -15.5);
  ferrisGroup.rotation.y = -0.52;

  // Heavy A-frame support legs
  const legGeo = new THREE.CylinderGeometry(0.14, 0.22, 8.8, 8);
  for (const side of [-1, 1]) {
    for (const spread of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, ironMat);
      leg.position.set(spread * 2.2, 4.1, side * 1.15);
      leg.rotation.z = spread * 0.26;
      leg.castShadow = true;
      ferrisGroup.add(leg);
    }
  }
  const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.45, 3.4), ironMat);
  basePlinth.position.y = 0.22;
  ferrisGroup.add(basePlinth);

  const wheelHub = new THREE.Group();
  wheelHub.position.set(0, 8.1, 0);
  ferrisGroup.add(wheelHub);

  const wheelRadius = 5.8;
  // Dual concentric rims
  for (const zOff of [-0.65, 0.65]) {
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, 0.11, 10, 48), brassMat);
    outerRim.position.z = zOff;
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius * 0.62, 0.075, 8, 36), brassMat);
    innerRim.position.z = zOff;
    wheelHub.add(outerRim, innerRim);
  }
  // Glowing central star hub
  const hubCore = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.85, 16), brassMat);
  hubCore.rotation.x = Math.PI / 2;
  const hubGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffd880,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  hubGlow.scale.set(4.5, 4.5, 1);
  wheelHub.add(hubCore, hubGlow);

  // 12 radial spokes + 12 gravity-level illuminated gondolas + rim lights
  const gondolas = [];
  const spokeGeo = new THREE.CylinderGeometry(0.032, 0.032, wheelRadius * 2, 6);
  const bulbGeo = new THREE.SphereGeometry(0.095, 7, 5);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    if (i < 6) {
      for (const zOff of [-0.62, 0.62]) {
        const spoke = new THREE.Mesh(spokeGeo, brassMat);
        spoke.rotation.z = a;
        spoke.position.z = zOff;
        wheelHub.add(spoke);
      }
    }
    const gx = Math.cos(a) * wheelRadius;
    const gy = Math.sin(a) * wheelRadius;

    // Rim festive bulb
    const rimBulb = new THREE.Mesh(bulbGeo, i % 3 === 0 ? cyanBulbMat : i % 3 === 1 ? warmBulbMat : roseBulbMat);
    rimBulb.position.set(gx, gy, 0.72);
    wheelHub.add(rimBulb);

    // Suspended gondola cabin
    const gondola = new THREE.Group();
    gondola.position.set(gx, gy, 0);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.35, 6), brassMat);
    bar.rotation.x = Math.PI / 2;
    const cabin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.36, 0.78, 8),
      i % 2 === 0 ? crimsonMat : brassMat,
    );
    cabin.position.y = -0.58;
    const windowRing = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.44, 0.28, 8), warmBulbMat);
    windowRing.position.y = -0.46;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.28, 8), brassMat);
    roof.position.y = -0.14;
    const gGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: i % 2 === 0 ? 0xffcc70 : 0x82e6ff,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    gGlow.position.y = -0.46;
    gGlow.scale.set(2.2, 2.2, 1);
    gondola.add(bar, cabin, windowRing, roof, gGlow);
    wheelHub.add(gondola);
    gondolas.push(gondola);
  }

  tagInteractive(ferrisGroup, 'ferris', 'Aurora Ferris Wheel', 'Click to spin faster and launch fireworks');
  root.add(ferrisGroup);

  // =========================================================================
  // 2. ROTATING CHRISTMAS CAROUSEL PAVILION (Left-Midground)
  // =========================================================================
  const carouselGroup = new THREE.Group();
  carouselGroup.position.set(-15.8, 0.06, -9.2);

  // Tiered circular base
  const cBase = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.7, 0.42, 32), crimsonMat);
  cBase.position.y = 0.21;
  cBase.castShadow = true;
  cBase.receiveShadow = true;
  const cTrim = new THREE.Mesh(new THREE.TorusGeometry(3.52, 0.07, 8, 48), brassMat);
  cTrim.rotation.x = Math.PI / 2;
  cTrim.position.y = 0.42;
  carouselGroup.add(cBase, cTrim);

  const carouselRotor = new THREE.Group();
  carouselGroup.add(carouselRotor);

  // Central gilded column + refined fluted royal canopy roof (no paper white dunce cap!)
  const cCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 3.8, 18), brassMat);
  cCenter.position.y = 2.3;
  cCenter.castShadow = true;
  const cRoof = new THREE.Mesh(new THREE.ConeGeometry(3.88, 1.92, 24), crimsonMat);
  cRoof.position.y = 5.02;
  cRoof.castShadow = true;
  const cRoofCrown = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.06, 8, 32), brassMat);
  cRoofCrown.rotation.x = Math.PI / 2;
  cRoofCrown.position.y = 5.02;
  const cSpire = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), warmBulbMat);
  cSpire.position.y = 6.18;
  const cEaves = new THREE.Mesh(new THREE.CylinderGeometry(3.84, 3.84, 0.34, 28, 1, true), brassMat);
  cEaves.position.y = 3.96;
  carouselRotor.add(cCenter, cRoof, cRoofCrown, cSpire, cEaves);

  // Canopy warm eaves lights
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * TAU;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), i % 2 === 0 ? warmBulbMat : roseBulbMat);
    b.position.set(Math.cos(a) * 3.86, 3.84, Math.sin(a) * 3.86);
    carouselRotor.add(b);
  }

  // 6 sculpted leaping carousel horses on brass poles
  const carouselHorses = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU;
    const rad = 2.48;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 3.55, 8), brassMat);
    pole.position.set(Math.cos(a) * rad, 2.2, Math.sin(a) * rad);
    carouselRotor.add(pole);

    const horse = new THREE.Group();
    horse.position.set(Math.cos(a) * rad, 1.55, Math.sin(a) * rad);
    horse.rotation.y = -a + Math.PI;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.56, 6, 10), i % 2 === 0 ? creamMat : brassMat);
    body.rotation.x = Math.PI / 2;
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 0.36), crimsonMat);
    saddle.position.y = 0.16;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.48, 8), i % 2 === 0 ? creamMat : brassMat);
    neck.position.set(0, 0.32, 0.34);
    neck.rotation.x = 0.42;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.34), i % 2 === 0 ? creamMat : brassMat);
    head.position.set(0, 0.52, 0.52);
    head.rotation.x = 0.3;
    horse.add(body, saddle, neck, head);
    carouselRotor.add(horse);
    carouselHorses.push({ mesh: horse, phase: i * 1.05 });
  }

  const carouselGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffcf7a,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  carouselGlow.position.set(0, 2.6, 0);
  carouselGlow.material.opacity = 0.24;
  carouselGlow.scale.set(8.0, 8.0, 1);
  carouselGroup.add(carouselGlow);

  tagInteractive(carouselGroup, 'carousel', 'Christmas Carousel', 'Click to play the music box and spin faster');
  root.add(carouselGroup);

  // =========================================================================
  // 3. NORDIC CHRISTMAS MARKET STALLS (Right-Foreground Snow Shore)
  // =========================================================================
  const marketPositions = [
    { x: 13.8, z: 5.4, rot: -0.95, name: 'Mulled Wine Chalet' },
    { x: 14.9, z: 0.8, rot: -1.35, name: 'Gingerbread Bakery' },
  ];
  marketPositions.forEach((cfg) => {
    const stall = new THREE.Group();
    stall.position.set(cfg.x, 0.05, cfg.z);
    stall.rotation.y = cfg.rot;

    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 1.55), woodMat);
    counter.position.y = 0.52;
    counter.castShadow = true;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.35, 0.16), woodMat);
    backWall.position.set(0, 1.18, -0.72);
    for (const sx of [-1.22, 1.22]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.12), woodMat);
      post.position.set(sx, 1.18, 0.72);
      stall.add(post);
    }
    // Snow-laden timber roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.16, 2.15), woodMat);
    roof.position.set(0, 2.46, 0);
    roof.rotation.x = 0.14;
    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.14, 2.04), snowMat);
    roofSnow.position.set(0, 2.58, 0);
    roofSnow.rotation.x = 0.14;

    // Festive red-and-white awning strip
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.75, 0.34, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.candyStripe, roughness: 0.5 }),
    );
    awning.position.set(0, 2.16, 0.96);
    awning.rotation.x = -0.35;

    // Warm textured timber chalet window backing (no blinding white-out TV rectangle!)
    const warmSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 0.96),
      new THREE.MeshBasicMaterial({ map: textures.chaletWindow, color: 0xffdfaa }),
    );
    warmSign.position.set(0, 1.62, -0.62);
    const stallGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffc668,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    stallGlow.position.set(0, 1.5, 0.2);
    stallGlow.scale.set(3.8, 3.8, 1);

    // Mini gift & cocoa mug props on counter
    for (let k = -1; k <= 1; k += 1) {
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.22, 8), k === 0 ? brassMat : crimsonMat);
      mug.position.set(k * 0.58, 1.16, 0.36);
      stall.add(mug);
    }

    stall.add(counter, backWall, roof, roofSnow, awning, warmSign, stallGlow);
    tagInteractive(stall, 'market', cfg.name, 'Click to enjoy a steaming cup of Christmas hot cocoa');
    root.add(stall);
  });

  // =========================================================================
  // 4. ROYAL SNOWMAN FAMILY & CRACKLING STONE CAMPFIRE (Left-Foreground Shore)
  // =========================================================================
  const snowmanGroup = new THREE.Group();
  snowmanGroup.position.set(-12.2, 0.05, 8.6);
  snowmanGroup.rotation.y = 0.72;

  const coalMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.85 });
  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xeb6c24, roughness: 0.6 });

  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xff8f9c, roughness: 0.7, transparent: true, opacity: 0.75 });
  const twigMat = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.9 });
  const mittenMat = new THREE.MeshStandardMaterial({ color: 0x2f7a5c, roughness: 0.85 });
  const snowGeoHi = new THREE.SphereGeometry(1, 40, 28);
  const snowmanMat = new THREE.MeshPhysicalMaterial({
    color: 0xe4eefa,
    normalMap: textures.snowNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.74,
    sheen: 0.7,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0xbfdcff),
  });
  const coalGeo = new THREE.SphereGeometry(1, 12, 10);
  function makeSnowman(x, z, scale, hasTopHat) {
    const sm = new THREE.Group();
    sm.position.set(x, 0, z);
    sm.scale.setScalar(scale);
    const ball = (r, y, sy = 1) => {
      const m = new THREE.Mesh(snowGeoHi, snowmanMat);
      m.scale.set(r, r * sy, r);
      m.position.y = y;
      m.castShadow = true;
      return m;
    };
    const b1 = ball(0.62, 0.5, 0.92);
    const b2 = ball(0.46, 1.3, 0.95);
    const headPivot = new THREE.Group();
    headPivot.position.y = 1.98;
    const head = ball(0.34, 0, 1);
    headPivot.add(head);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.085, 12, 32), crimsonMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.68;
    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.48, 0.05), crimsonMat);
    scarfTail.position.set(0.18, 1.46, 0.36);
    scarfTail.rotation.set(0.25, 0, 0.18);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.3, 14), carrotMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, -0.02, 0.46);
    headPivot.add(nose);
    for (const ex of [-0.12, 0.12]) {
      const eye = new THREE.Mesh(coalGeo, coalMat);
      eye.scale.setScalar(0.042);
      eye.position.set(ex, 0.09, 0.3);
      const shine = new THREE.Mesh(coalGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      shine.scale.setScalar(0.012);
      shine.position.set(ex + 0.012, 0.105, 0.34);
      const cheek = new THREE.Mesh(coalGeo, cheekMat);
      cheek.scale.set(0.06, 0.035, 0.02);
      cheek.position.set(ex * 1.55, -0.05, 0.29);
      cheek.lookAt(ex * 4, -0.15, 1.2);
      headPivot.add(eye, shine, cheek);
    }
    // Coal smile
    for (let i = 0; i < 5; i += 1) {
      const a = -0.55 + (i / 4) * 1.1;
      const c = new THREE.Mesh(coalGeo, coalMat);
      c.scale.setScalar(0.022);
      c.position.set(Math.sin(a) * 0.15, -0.12 - Math.cos(a) * 0.05 + 0.05, 0.31 - Math.abs(a) * 0.03);
      headPivot.add(c);
    }
    // Coal buttons
    for (let i = 0; i < 3; i += 1) {
      const c = new THREE.Mesh(coalGeo, coalMat);
      c.scale.setScalar(0.045);
      const yy = 1.12 + i * 0.17;
      c.position.set(0, yy, Math.sqrt(Math.max(0, 0.46 * 0.46 - (yy - 1.3) ** 2)) * 0.98);
      sm.add(c);
    }
    // Twig arms with mittens (animated wave)
    const arms = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.38, 1.38, 0);
      arm.rotation.z = side * -1.0;
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.62, 6), twigMat);
      stick.position.y = 0.31;
      const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.016, 0.2, 5), twigMat);
      twig.position.set(side * 0.05, 0.42, 0);
      twig.rotation.z = side * -0.7;
      const mitten = new THREE.Mesh(coalGeo, mittenMat);
      mitten.scale.set(0.065, 0.08, 0.05);
      mitten.position.y = 0.64;
      arm.add(stick, twig, mitten);
      sm.add(arm);
      arms.push({ arm, side, base: side * -1.0 });
    }
    if (hasTopHat) {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 32), coalMat);
      brim.position.y = 0.3;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.44, 32), coalMat);
      crown.position.y = 0.54;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.09, 32), crimsonMat);
      band.position.y = 0.37;
      const holly = new THREE.Mesh(coalGeo, new THREE.MeshStandardMaterial({ color: 0xd8203a, roughness: 0.35 }));
      holly.scale.setScalar(0.04);
      holly.position.set(0.18, 0.4, 0.18);
      headPivot.add(brim, crown, band, holly);
      headPivot.rotation.z = -0.08;
    } else {
      const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.33, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), crimsonMat);
      beanie.position.y = 0.1;
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 10, 28), creamMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = 0.16;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), creamMat);
      pom.position.y = 0.44;
      headPivot.add(beanie, cuff, pom);
    }
    sm.add(b1, b2, headPivot, scarf, scarfTail);
    sm.userData.arms = arms;
    sm.userData.headPivot = headPivot;
    return sm;
  }

  const smDad = makeSnowman(-0.85, 0, 1.05, true);
  const smMom = makeSnowman(0.45, 0.35, 0.9, false);
  const smKid = makeSnowman(-0.15, 0.95, 0.58, false);
  snowmanGroup.add(smDad, smMom, smKid);
  tagInteractive(snowmanGroup, 'snowman', 'Christmas Snowman Family', 'Click to make the snowman family jump and wave');
  root.add(snowmanGroup);

  // Crackling Stone Campfire beside Snowmen
  const campfireGroup = new THREE.Group();
  campfireGroup.position.set(-9.6, 0.05, 10.6);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x526476, roughness: 0.88 });
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * TAU;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), stoneMat);
    st.position.set(Math.cos(a) * 0.72, 0.12, Math.sin(a) * 0.72);
    st.scale.set(1.1, 0.7, 1.1);
    campfireGroup.add(st);
  }
  for (let i = 0; i < 3; i += 1) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.95, 7), woodMat);
    log.position.y = 0.22;
    log.rotation.set(0.75, (i * TAU) / 3, 0.4);
    campfireGroup.add(log);
  }
  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 0.92, 9),
    new THREE.MeshBasicMaterial({ color: 0xff7b24, transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  flameOuter.position.y = 0.56;
  const flameInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.62, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  flameInner.position.y = 0.45;
  const fireGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffa642,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  fireGlow.position.y = 0.65;
  fireGlow.scale.set(4.8, 4.8, 1);

  // Rising campfire embers (instanced-free lightweight Points)
  const emberCount = 28;
  const emberPos = new Float32Array(emberCount * 3);
  const emberSeed = new Float32Array(emberCount);
  for (let i = 0; i < emberCount; i += 1) {
    emberSeed[i] = i / emberCount;
    emberPos[i * 3 + 1] = (i / emberCount) * 2.8;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({
    color: 0xffcc66,
    size: 0.14,
    map: glowTex,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  campfireGroup.add(flameOuter, flameInner, fireGlow, embers);
  tagInteractive(campfireGroup, 'campfire', 'Lakeside Hearth Campfire', 'Click to stoke the fire with golden embers');
  root.add(campfireGroup);

  // =========================================================================
  // 5. 3 LUXURY MONTGOLFIER STRIPED HOT-AIR BALLOONS (High Flanking Sky Orbit)
  // =========================================================================
  function createMontgolfierTexture(primary, cream, gold) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    const stripes = 12;
    const sw = c.width / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? primary : cream;
      ctx.fillRect(i * sw, 0, sw + 0.5, c.height);
      // Fine gold seam piping
      ctx.fillStyle = gold;
      ctx.fillRect(i * sw, 0, 1.8, c.height);
    }
    // Ornamental royal gold equatorial frieze with diamond motifs
    ctx.fillStyle = gold;
    ctx.fillRect(0, 52, c.width, 4);
    ctx.fillRect(0, 74, c.width, 4);
    ctx.fillStyle = 'rgba(24, 12, 16, 0.35)';
    ctx.fillRect(0, 56, c.width, 18);
    ctx.fillStyle = '#fff0c4';
    for (let i = 0; i < stripes; i += 1) {
      const cx = (i + 0.5) * sw;
      ctx.beginPath();
      ctx.moveTo(cx, 58);
      ctx.lineTo(cx + 5, 65);
      ctx.lineTo(cx, 72);
      ctx.lineTo(cx - 5, 65);
      ctx.closePath();
      ctx.fill();
    }
    // Warm internal lantern luminance gradient from bottom throat
    const grad = ctx.createLinearGradient(0, c.height, 0, 0);
    grad.addColorStop(0, 'rgba(255, 200, 110, 0.48)');
    grad.addColorStop(0.42, 'rgba(255, 180, 90, 0.08)');
    grad.addColorStop(1, 'rgba(12, 18, 34, 0.24)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, c.width, c.height);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }

  // Authentic sculpted Montgolfier teardrop lathe profile
  const montgolfierPoints = [
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.56, 0.45),
    new THREE.Vector2(1.02, 1.05),
    new THREE.Vector2(1.42, 1.75),
    new THREE.Vector2(1.52, 2.38),
    new THREE.Vector2(1.36, 2.95),
    new THREE.Vector2(0.95, 3.42),
    new THREE.Vector2(0.42, 3.68),
    new THREE.Vector2(0.0, 3.76),
  ];
  const montgolfierGeo = new THREE.LatheGeometry(montgolfierPoints, 24);

  const balloons = [];
  const balloonConfigs = [
    { rad: 44, y: 22.8, speed: 0.028, phase: 0.45, primary: '#8e182c', cream: '#f4e5c8', gold: '#dfb660', glow: 0xffc472 },
    { rad: 50, y: 26.5, speed: 0.022, phase: 2.55, primary: '#185446', cream: '#efe3c6', gold: '#dfb660', glow: 0x8ef2d8 },
    { rad: 46, y: 24.4, speed: 0.025, phase: 4.15, primary: '#1e3e72', cream: '#eae3d2', gold: '#dfb660', glow: 0xaad8ff },
  ];
  balloonConfigs.forEach((cfg) => {
    const b = new THREE.Group();
    const stripeTex = createMontgolfierTexture(cfg.primary, cfg.cream, cfg.gold);
    const envMat = new THREE.MeshStandardMaterial({
      map: stripeTex,
      emissive: new THREE.Color(cfg.glow),
      emissiveMap: stripeTex,
      emissiveIntensity: 0.48,
      roughness: 0.52,
      metalness: 0.08,
    });
    const envelope = new THREE.Mesh(montgolfierGeo, envMat);
    envelope.position.y = 0.28;
    const crownCap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), brassMat);
    crownCap.position.y = 4.05;
    const throatRing = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.035, 6, 18), brassMat);
    throatRing.rotation.x = Math.PI / 2;
    throatRing.position.y = 0.28;
    const burner = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), warmBulbMat);
    burner.position.y = 0.26;
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.3, 0.48, 8), woodMat);
    basket.position.y = -0.58;
    const basketRim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.03, 6, 16), brassMat);
    basketRim.rotation.x = Math.PI / 2;
    basketRim.position.y = -0.34;
    for (let r = 0; r < 4; r += 1) {
      const ra = (r / 4) * TAU + Math.PI / 4;
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.66, 4), brassMat);
      rope.position.set(Math.cos(ra) * 0.34, -0.02, Math.sin(ra) * 0.34);
      b.add(rope);
    }
    const bGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: cfg.glow,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    bGlow.position.y = 1.5;
    bGlow.scale.set(5.2, 5.2, 1);
    b.add(envelope, crownCap, throatRing, burner, basket, basketRim, bGlow);
    root.add(b);
    balloons.push({ group: b, cfg });
  });

  // =========================================================================
  // 6. NORDIC CHRISTMAS CLOCKTOWER & NORTH POLE POST OFFICE (Rear-Left Midground)
  // =========================================================================
  const clocktowerGroup = new THREE.Group();
  clocktowerGroup.position.set(-11.5, 0.05, -21.8);
  clocktowerGroup.rotation.y = 0.42;

  const ctStoneMat = new THREE.MeshStandardMaterial({ color: 0x3b4d5e, map: textures.stoneMap, roughness: 0.85 });
  const ctBase = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.4, 3.8), ctStoneMat);
  ctBase.position.y = 1.7;
  ctBase.castShadow = true;
  const ctShaft = new THREE.Mesh(new THREE.BoxGeometry(2.8, 5.2, 2.8), woodMat);
  ctShaft.position.y = 6.0;
  const ctRoof = new THREE.Mesh(new THREE.ConeGeometry(2.48, 3.45, 4), crimsonMat);
  ctRoof.rotation.y = Math.PI / 4;
  ctRoof.position.y = 10.3;
  const ctTrim = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.22, 3.15), brassMat);
  ctTrim.position.y = 8.62;
  const ctSpire = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), warmBulbMat);
  ctSpire.position.y = 12.22;

  // Glowing Roman Clockface + Live Moving Hands
  const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.09, 8, 28), brassMat);
  clockRim.position.set(0, 6.8, 1.44);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.88, 28), warmBulbMat);
  clockFace.position.set(0, 6.8, 1.42);
  const minuteHand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.05), ironMat);
  minuteHand.position.set(0, 6.8, 1.48);
  minuteHand.geometry.translate(0, 0.26, 0);
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.05), ironMat);
  hourHand.position.set(0, 6.8, 1.5);
  hourHand.geometry.translate(0, 0.16, 0);

  // Warm arched ground windows + glowing porch lantern
  const ctDoor = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.85), new THREE.MeshBasicMaterial({ map: textures.chaletWindow }));
  ctDoor.position.set(0, 1.45, 1.92);
  const ctGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffd27a,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  ctGlow.position.set(0, 6.8, 1.9);
  ctGlow.scale.set(5.5, 5.5, 1);

  clocktowerGroup.add(ctBase, ctShaft, ctRoof, ctTrim, ctSpire, clockRim, clockFace, minuteHand, hourHand, ctDoor, ctGlow);
  tagInteractive(clocktowerGroup, 'clocktower', 'Midnight Clock Tower Post', 'Click to chime the midnight Christmas bells');
  root.add(clocktowerGroup);

  // =========================================================================
  // 7. FROZEN CRYSTAL WINDMILL WITH GLOWING LATTICE SAILS (Rear-Right Midground)
  // =========================================================================
  const windmillGroup = new THREE.Group();
  windmillGroup.position.set(22.5, 0.05, -6.2);
  windmillGroup.rotation.y = -1.15;

  const wmTower = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 2.05, 6.4, 12), ctStoneMat);
  wmTower.position.y = 3.2;
  const wmCap = new THREE.Mesh(new THREE.ConeGeometry(1.68, 1.85, 14), crimsonMat);
  wmCap.position.y = 7.3;
  const wmTrim = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.06, 8, 24), brassMat);
  wmTrim.rotation.x = Math.PI / 2;
  wmTrim.position.y = 6.4;
  const wmWin = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.3), new THREE.MeshBasicMaterial({ map: textures.chaletWindow }));
  wmWin.position.set(0, 2.4, 1.72);
  const wmHub = new THREE.Group();
  wmHub.position.set(0, 5.8, 1.42);
  for (let i = 0; i < 4; i += 1) {
    const sail = new THREE.Group();
    sail.rotation.z = (i * Math.PI) / 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.8, 0.1), woodMat);
    arm.position.y = 1.9;
    const lattice = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 2.9), new THREE.MeshStandardMaterial({
      color: 0xdff6ff,
      emissive: 0x62d8ff,
      emissiveIntensity: 0.72,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
    }));
    lattice.position.set(0.32, 2.2, 0.04);
    const tipBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), warmBulbMat);
    tipBulb.position.set(0, 3.78, 0.06);
    sail.add(arm, lattice, tipBulb);
    wmHub.add(sail);
  }
  windmillGroup.add(wmTower, wmCap, wmTrim, wmWin, wmHub);
  tagInteractive(windmillGroup, 'windmill', 'Starlight Crystal Windmill', 'Click to spin the aurora crystal sails faster');
  root.add(windmillGroup);

  // =========================================================================
  // 8. PARKED ILLUMINATED VICTORIAN SANTA SLEIGH & GIFT PILE (Foreground-Right)
  // =========================================================================
  const sleighProp = new THREE.Group();
  sleighProp.position.set(8.6, 0.05, 13.4);
  sleighProp.rotation.y = -2.35;

  const sBody = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.72, 2.35), crimsonMat);
  sBody.position.y = 0.62;
  const sBack = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.95, 0.22), crimsonMat);
  sBack.position.set(0, 1.05, -1.08);
  const sTrim = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.12, 2.44), brassMat);
  sTrim.position.y = 0.98;
  for (const sx of [-0.66, 0.66]) {
    const runner = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 2.95), brassMat);
    runner.position.set(sx, 0.12, 0.12);
    const curl = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 6, 16, Math.PI), brassMat);
    curl.rotation.y = Math.PI / 2;
    curl.position.set(sx, 0.38, 1.52);
    sleighProp.add(runner, curl);
  }
  // Stacked holiday gift boxes + glowing sleigh lamp
  [[0, 1.18, -0.35, 0.52, brassMat], [-0.32, 1.15, 0.35, 0.44, cyanBulbMat], [0.32, 1.12, 0.28, 0.4, crimsonMat]].forEach(([gx, gy, gz, gs, gm]) => {
    const gb = new THREE.Mesh(new THREE.BoxGeometry(gs, gs, gs), gm);
    gb.position.set(gx, gy, gz);
    gb.rotation.y = gx * 1.4;
    sleighProp.add(gb);
  });
  const sLamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), warmBulbMat);
  sLamp.position.set(0, 1.12, 1.25);
  sleighProp.add(sBody, sBack, sTrim, sLamp);
  tagInteractive(sleighProp, 'sleighprop', "Santa's Gift Sleigh", 'Click to scatter a shower of golden Christmas stardust');
  root.add(sleighProp);

  // =========================================================================
  // 9. 12 SCULPTED 5-TIER ORGANIC FROSTED NORDIC SPRUCE TREES (Zero Low-Poly Toy Cones!)
  // =========================================================================
  const miniPineMat = new THREE.MeshStandardMaterial({
    color: 0x0d3126,
    roughness: 0.86,
    metalness: 0.02,
  });
  miniPineMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vMiniFrost;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMiniFrost = smoothstep(0.35, 0.9, normalize(objectNormal).y) * smoothstep(-0.5, 0.7, transformed.y);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vMiniFrost;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.62, 0.78), vMiniFrost * 0.52);');
  };
  miniPineMat.customProgramCacheKey = () => 'mini-spruce-frosted-v2';

  const miniBoughGeo = createRealisticSpruceTierGeo({ branches: 9, seed: 317 });

  const miniTrunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2518, map: textures.barkMap, roughness: 0.92 });
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU + 0.14;
    if (Math.abs(Math.sin(a - 0.72)) < 0.24 && Math.cos(a - 0.72) > 0) continue;
    const rad = 16.5 + (i % 3) * 1.4;
    const mt = new THREE.Group();
    mt.position.set(Math.cos(a) * rad, 0.02, Math.sin(a) * rad);
    const sc = 0.85 + (i % 3) * 0.22;
    mt.scale.setScalar(sc);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 1.35, 8), miniTrunkMat);
    tr.position.y = 0.68;
    mt.add(tr);
    for (let tier = 0; tier < 6; tier += 1) {
      const f = tier / 5;
      const bough = new THREE.Mesh(miniBoughGeo, miniPineMat);
      const radTier = 1.08 * (1 - f * 0.68);
      bough.scale.set(radTier, 0.95 - f * 0.25, radTier);
      bough.position.y = 0.92 + f * 2.48;
      bough.rotation.y = tier * 0.95 + i * 0.5;
      mt.add(bough);
    }
    // Delicate warm micro-fairy-light garland wrapped softly around the spruce
    for (let b = 0; b < 8; b += 1) {
      const bf = b / 7;
      const ba = bf * TAU * 1.8 + i;
      const br = (1 - bf * 0.7) * 0.96;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 5), warmBulbMat);
      bulb.position.set(Math.cos(ba) * br, 1.0 + bf * 2.35, Math.sin(ba) * br);
      mt.add(bulb);
    }
    const topStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), warmBulbMat);
    topStar.position.y = 3.92;
    mt.add(topStar);
    root.add(mt);
  }

  // Interactive animation boosts
  let ferrisBoost = 0;
  let carouselBoost = 0;
  let snowmanBounce = 0;
  let campfireBoost = 0;
  let windmillBoost = 0;
  let clockBoost = 0;
  const tmpRidePos = new THREE.Vector3();
  const tmpRideQuat = new THREE.Quaternion();
  const tmpRideEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  return {
    interactives,
    trigger(type) {
      if (type === 'ferris') ferrisBoost = 1;
      else if (type === 'carousel') carouselBoost = 1;
      else if (type === 'snowman') snowmanBounce = 1;
      else if (type === 'campfire') campfireBoost = 1;
      else if (type === 'windmill') windmillBoost = 1;
      else if (type === 'clocktower') clockBoost = 1;
    },
    findClosestSeat(type, heroPos) {
      if (type === 'ferris') {
        let bestIdx = 0;
        let bestDist = Infinity;
        gondolas.forEach((g, idx) => {
          g.getWorldPosition(tmpRidePos);
          const d = tmpRidePos.distanceTo(heroPos);
          if (d < bestDist) { bestDist = d; bestIdx = idx; }
        });
        return bestIdx;
      }
      if (type === 'carousel') {
        let bestIdx = 0;
        let bestDist = Infinity;
        carouselHorses.forEach(({ mesh }, idx) => {
          mesh.getWorldPosition(tmpRidePos);
          const d = Math.hypot(tmpRidePos.x - heroPos.x, tmpRidePos.z - heroPos.z);
          if (d < bestDist) { bestDist = d; bestIdx = idx; }
        });
        return bestIdx;
      }
      return 0;
    },
    getRideSeat(type, index, posOut) {
      if (type === 'ferris') {
        const g = gondolas[index] || gondolas[0];
        if (!g) return null;
        g.getWorldPosition(posOut);
        posOut.y -= 0.72;
        return { yaw: ferrisGroup.rotation.y + Math.PI * 0.5, exitPos: new THREE.Vector3(17.5, 0.08, -11.4) };
      }
      if (type === 'carousel') {
        const h = carouselHorses[index] || carouselHorses[0];
        if (!h) return null;
        h.mesh.getWorldPosition(posOut);
        posOut.y += 0.16;
        h.mesh.getWorldQuaternion(tmpRideQuat);
        tmpRideEuler.setFromQuaternion(tmpRideQuat, 'YXZ');
        return { yaw: tmpRideEuler.y, exitPos: new THREE.Vector3(-15.8, 0.08, -4.4) };
      }
      return null;
    },
    update(time, dt, { motionScale = 1, pulse = 0 } = {}) {
      const m = Math.max(0.1, motionScale);

      // Ferris wheel rotation + gravity-level gondolas
      ferrisBoost = Math.max(0, ferrisBoost - dt * 0.25);
      const wheelSpeed = (0.24 + ferrisBoost * 0.65 + pulse * 0.2) * m;
      wheelHub.rotation.z += wheelSpeed * dt;
      gondolas.forEach((g) => { g.rotation.z = -wheelHub.rotation.z; });
      hubGlow.material.opacity = 0.34 + Math.sin(time * 2.5) * 0.1 + ferrisBoost * 0.25;

      // Carousel rotation + bobbing horses
      carouselBoost = Math.max(0, carouselBoost - dt * 0.25);
      const cSpeed = (0.55 + carouselBoost * 1.1 + pulse * 0.25) * m;
      carouselRotor.rotation.y += cSpeed * dt;
      carouselHorses.forEach(({ mesh, phase }) => {
        mesh.position.y = 1.52 + Math.sin(time * (2.6 + carouselBoost * 2.4) + phase) * 0.28;
      });

      // Snowman happy bounce
      snowmanBounce = Math.max(0, snowmanBounce - dt * 0.45);
      const bounceY = snowmanBounce > 0 ? Math.abs(Math.sin(time * 12)) * snowmanBounce * 0.48 : 0;
      smDad.position.y = bounceY;
      smMom.position.y = bounceY * 0.85;
      smKid.position.y = bounceY * 1.15;
      smDad.rotation.z = Math.sin(time * 1.6) * 0.03 + Math.sin(time * 10) * snowmanBounce * 0.12;
      [smDad, smMom, smKid].forEach((sm, si) => {
        const { arms, headPivot } = sm.userData;
        const wave = Math.sin(time * (2.2 + si * 0.4) + si * 1.7);
        headPivot.rotation.y = Math.sin(time * 0.7 + si * 2.1) * 0.22 * m;
        headPivot.rotation.x = Math.sin(time * 1.3 + si) * 0.04 * m;
        arms.forEach(({ arm, side, base }) => {
          // The right arm of each snowman gives a slow friendly wave; everyone waves wildly on click.
          const waving = side === 1 && si !== 1 ? 0.35 * Math.max(0, wave) : 0.06 * wave;
          arm.rotation.z = base + side * (waving * m + snowmanBounce * (0.9 + Math.sin(time * 14 + si) * 0.5));
        });
      });

      // Crackling campfire flames & rising embers
      campfireBoost = Math.max(0, campfireBoost - dt * 0.35);
      const fScale = 1 + Math.sin(time * 11) * 0.1 + campfireBoost * 0.65;
      flameOuter.scale.set(1 + Math.sin(time * 9) * 0.08, fScale, 1 + Math.cos(time * 8) * 0.08);
      flameInner.scale.set(1, fScale * 0.92, 1);
      fireGlow.material.opacity = 0.66 + Math.sin(time * 13) * 0.1 + campfireBoost * 0.24;
      const eArr = emberGeo.attributes.position.array;
      for (let i = 0; i < emberCount; i += 1) {
        const life = (emberSeed[i] + time * (0.42 + campfireBoost * 0.5)) % 1;
        const ang = life * 6.5 + i * 1.7;
        const rad = 0.12 + life * (0.55 + campfireBoost * 0.5);
        eArr[i * 3] = Math.cos(ang) * rad;
        eArr[i * 3 + 1] = 0.45 + life * (2.6 + campfireBoost * 1.8);
        eArr[i * 3 + 2] = Math.sin(ang) * rad;
      }
      emberGeo.attributes.position.needsUpdate = true;

      // Rotating Windmill Sails + Live Clocktower Hands
      windmillBoost = Math.max(0, windmillBoost - dt * 0.28);
      wmHub.rotation.z -= (0.48 + windmillBoost * 1.6 + pulse * 0.3) * m * dt;
      clockBoost = Math.max(0, clockBoost - dt * 0.35);
      minuteHand.rotation.z = -time * (0.28 + clockBoost * 3.5);
      hourHand.rotation.z = -time * 0.04;
      ctGlow.material.opacity = 0.42 + Math.sin(time * 2.2) * 0.08 + clockBoost * 0.35;

      // Drifting hot-air balloons
      balloons.forEach(({ group, cfg }) => {
        const a = cfg.phase + time * cfg.speed * m;
        group.position.set(
          Math.cos(a) * cfg.rad,
          cfg.y + Math.sin(time * 0.7 + cfg.phase) * 1.15,
          Math.sin(a) * cfg.rad,
        );
        group.rotation.y = -a;
      });
    },
  };
}
