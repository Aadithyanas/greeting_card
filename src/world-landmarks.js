import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TAU, damp, makeGlowTexture } from './utils.js';
import { groundHeight } from './environment.js';

const TRACK_RADIUS = 13.4;

/**
 * Refined Dark-Lacquer & Brushed-Brass Polar Express Steam Train
 */
function createSteamTrain(scene, textures) {
  const trackGroup = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2619,
    map: textures.barkMap,
    normalMap: textures.barkNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.9,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x8ea0b2,
    metalness: 0.9,
    roughness: 0.26,
    roughnessMap: textures.metalRoughness,
  });
  const snowBedMat = new THREE.MeshStandardMaterial({
    color: 0x7494b0,
    roughness: 0.82,
    normalMap: textures.snowNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
  });

  const bed = new THREE.Mesh(new THREE.TorusGeometry(TRACK_RADIUS, 0.48, 8, 108), snowBedMat);
  bed.rotation.x = Math.PI / 2;
  bed.scale.set(1, 1, 0.28);
  bed.position.y = 0.03;
  bed.receiveShadow = true;
  trackGroup.add(bed);

  for (const offset of [-0.32, 0.32]) {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(TRACK_RADIUS + offset, 0.028, 6, 120), railMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 0.20;
    trackGroup.add(rail);
  }

  const sleeperCount = 136;
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.06, 0.96), woodMat, sleeperCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i += 1) {
    const a = (i / sleeperCount) * TAU;
    dummy.position.set(Math.cos(a) * TRACK_RADIUS, 0.16, Math.sin(a) * TRACK_RADIUS);
    dummy.rotation.set(0, -a, 0);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  trackGroup.add(sleepers);
  scene.add(trackGroup);

  const lacquerMat = new THREE.MeshPhysicalMaterial({
    color: 0x6e1222,
    metalness: 0.35,
    roughness: 0.22,
    clearcoat: 0.95,
    clearcoatRoughness: 0.12,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x161d26,
    metalness: 0.86,
    roughness: 0.34,
    roughnessMap: textures.metalRoughness,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6c16c,
    metalness: 0.9,
    roughness: 0.2,
    roughnessMap: textures.metalRoughness,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c8,
    emissive: 0xffb446,
    emissiveIntensity: 1.55,
    toneMapped: false,
  });
  const glowTex = makeGlowTexture();

  const cars = [];
  const engine = new THREE.Group();
  const chassis = new THREE.Mesh(new RoundedBoxGeometry(0.82, 0.22, 2.3, 2, 0.03), ironMat);
  chassis.position.y = 0.32;
  chassis.castShadow = true;
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.38, 18), lacquerMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 0.74, 0.32);
  boiler.castShadow = true;
  engine.add(chassis, boiler);
  for (const bz of [-0.15, 0.32, 0.78]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.018, 8, 24), brassMat);
    ring.position.set(0, 0.74, bz);
    engine.add(ring);
  }
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.085, 0.54, 14), ironMat);
  stack.position.set(0, 1.2, 0.74);
  const stackRim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 6, 18), brassMat);
  stackRim.rotation.x = Math.PI / 2;
  stackRim.position.set(0, 1.47, 0.74);
  const cab = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.88, 0.84, 2, 0.03), lacquerMat);
  cab.position.set(0, 0.86, -0.68);
  const cabRoof = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.09, 0.98, 2, 0.02), ironMat);
  cabRoof.position.set(0, 1.34, -0.68);
  const cabWin = new THREE.Mesh(new THREE.BoxGeometry(0.91, 0.32, 0.42), windowGlowMat);
  cabWin.position.set(0, 0.96, -0.68);
  const headlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 12), windowGlowMat);
  headlamp.rotation.x = Math.PI / 2;
  headlamp.position.set(0, 0.86, 1.04);
  const beamCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.05, 5.4, 18, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe098,
      transparent: true,
      opacity: 0.085,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  beamCone.rotation.x = -Math.PI / 2;
  beamCone.position.set(0, 0.74, 3.7);
  engine.add(stack, stackRim, cab, cabRoof, cabWin, headlamp, beamCone);
  engine.userData = { interactive: 'train' };
  engine.traverse((c) => { c.userData.interactive = 'train'; });
  scene.add(engine);
  cars.push({ mesh: engine, offset: 0 });

  const carColors = [0x143e36, 0x6e1424, 0x162f4a];
  for (let i = 0; i < 3; i += 1) {
    const car = new THREE.Group();
    const carMat = new THREE.MeshPhysicalMaterial({ color: carColors[i], metalness: 0.25, roughness: 0.28, clearcoat: 0.8 });
    const base = new THREE.Mesh(new RoundedBoxGeometry(0.82, 0.18, 2.0, 2, 0.02), ironMat);
    base.position.y = 0.30;
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.74, 1.88, 2, 0.03), carMat);
    body.position.y = 0.76;
    body.castShadow = true;
    const roof = new THREE.Mesh(new RoundedBoxGeometry(0.96, 0.1, 2.0, 2, 0.03), ironMat);
    roof.position.y = 1.18;
    const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.04, 1.9), brassMat);
    brassTrim.position.y = 0.44;
    car.add(base, body, roof, brassTrim);
    for (const wz of [-0.54, 0, 0.54]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.89, 0.30, 0.32), windowGlowMat);
      win.position.set(0, 0.82, wz);
      car.add(win);
    }
    car.userData = { interactive: 'train' };
    car.traverse((c) => { c.userData.interactive = 'train'; });
    scene.add(car);
    cars.push({ mesh: car, offset: -(i + 1) * 0.195 });
  }

  const trainLight = new THREE.PointLight(0xffc466, 10, 14, 1.8);
  trainLight.userData.perf = 'landmark';
  scene.add(trainLight);

  const steams = [];
  for (let i = 0; i < 14; i += 1) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.smokePuff,
      color: 0xe2f0ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }));
    scene.add(sprite);
    steams.push({ sprite, age: i / 14, origin: new THREE.Vector3() });
  }

  let angle = 0.58;
  let boost = 0;
  const stackWorld = new THREE.Vector3();
  const trainQuat = new THREE.Quaternion();
  const trainEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  return {
    engine,
    cars,
    boost() { boost = 1; },
    findClosestCar(heroPos) {
      let bestIdx = 1;
      let bestDist = Infinity;
      cars.forEach(({ mesh }, idx) => {
        const d = Math.hypot(mesh.position.x - heroPos.x, mesh.position.z - heroPos.z);
        if (d < bestDist) { bestDist = d; bestIdx = idx; }
      });
      return { index: bestIdx, distance: bestDist };
    },
    getRideSeat(carIdx, posOut) {
      const car = cars[carIdx] || cars[1] || cars[0];
      if (!car) return null;
      posOut.copy(car.mesh.position);
      posOut.y += carIdx === 0 ? 1.4 : 1.24;
      car.mesh.getWorldQuaternion(trainQuat);
      trainEuler.setFromQuaternion(trainQuat, 'YXZ');
      const nx = car.mesh.position.x;
      const nz = car.mesh.position.z;
      const r = Math.max(1, Math.hypot(nx, nz));
      const exitPos = new THREE.Vector3((nx / r) * (r + 2.4), 0.08, (nz / r) * (r + 2.4));
      return { yaw: trainEuler.y, exitPos };
    },
    getCameraView() {
      const ahead = angle + 0.30;
      const ex = Math.cos(angle) * TRACK_RADIUS;
      const ez = Math.sin(angle) * TRACK_RADIUS;
      return {
        position: new THREE.Vector3(Math.cos(ahead) * (TRACK_RADIUS + 4.4), 3.2, Math.sin(ahead) * (TRACK_RADIUS + 4.4)),
        target: new THREE.Vector3(ex, 1.1, ez),
      };
    },
    update(time, dt, partyMode = 0, motionScale = 1) {
      boost = damp(boost, 0, 0.45, dt);
      const speed = (0.14 + boost * 0.25 + partyMode * 0.12) * Math.max(0.2, motionScale);
      angle = (angle + speed * dt) % TAU;
      cars.forEach(({ mesh, offset }) => {
        const a = angle + offset;
        mesh.position.set(Math.cos(a) * TRACK_RADIUS, 0.06, Math.sin(a) * TRACK_RADIUS);
        const nextA = a + 0.04;
        mesh.lookAt(Math.cos(nextA) * TRACK_RADIUS, 0.06, Math.sin(nextA) * TRACK_RADIUS);
      });
      const frontA = angle + 0.14;
      trainLight.position.set(Math.cos(frontA) * TRACK_RADIUS, 1.5, Math.sin(frontA) * TRACK_RADIUS);
      trainLight.intensity = 10 + boost * 10 + partyMode * 6;
      stack.getWorldPosition(stackWorld);
      steams.forEach((p) => {
        p.age += dt * (0.52 + boost * 0.52);
        if (p.age >= 1) { p.age = 0; p.origin.copy(stackWorld); }
        p.sprite.position.set(
          p.origin.x + Math.sin(time * 2 + p.age * 5) * 0.16,
          p.origin.y + p.age * 2.4,
          p.origin.z + Math.cos(time * 1.8 + p.age * 4) * 0.16,
        );
        const s = 0.4 + p.age * 1.5;
        p.sprite.scale.set(s, s, 1);
        p.sprite.material.opacity = Math.sin(p.age * Math.PI) * (0.22 + boost * 0.16);
      });
    },
  };
}

/**
 * GRAND ILLUMINATED ICE-CRYSTAL & CHAMPAGNE-GOLD COLONNADE ARCADE (Arctic Crystal Colonnade)
 * Replaces blocky low-poly toys with 9 sweeping gothic crystal-and-gold arches,
 * hanging crystal chandeliers, and draped warm fairy-light swags curving behind the lake!
 */
function createCrystalColonnade(scene, textures) {
  const root = new THREE.Group();
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b86b8,
    roughness: 0.05,
    metalness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.38,
    emissive: 0x0b2b4c,
    emissiveIntensity: 0.14,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd8b260,
    metalness: 0.88,
    roughness: 0.26,
    roughnessMap: textures.metalRoughness,
    normalMap: textures.metalNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0x6f89a2,
    map: textures.stoneMap,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.58,
    metalness: 0.06,
  });
  const warmBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d4,
    emissive: 0xffba4a,
    emissiveIntensity: 1.65,
    toneMapped: false,
  });
  const glowTex = makeGlowTexture();

  const archCount = 9;
  const arcRadius = 17.6;
  // Sweeps gracefully across the entire rear semicircle visible in the hero camera (-x, -z)
  const startAngle = -Math.PI * 0.96;
  const endAngle = -Math.PI * 0.04;
  const pillarTops = [];
  const chandeliers = [];

  for (let i = 0; i <= archCount; i += 1) {
    const t = i / archCount;
    const angle = startAngle + t * (endAngle - startAngle);
    const px = Math.cos(angle) * arcRadius;
    const pz = Math.sin(angle) * arcRadius;
    const py = groundHeight(px, pz);

    const pillar = new THREE.Group();
    pillar.position.set(px, py, pz);
    pillar.rotation.y = -angle + Math.PI / 2;

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.55, 8), marbleMat);
    plinth.position.y = 0.27;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 5.6, 12), crystalMat);
    shaft.position.y = 3.35;
    shaft.castShadow = true;
    const brassRingMid = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 8, 20), brassMat);
    brassRingMid.rotation.x = Math.PI / 2;
    brassRingMid.position.y = 3.4;
    const capital = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.2, 0.34, 8), brassMat);
    capital.position.y = 6.28;
    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), warmBulbMat);
    spire.position.y = 6.95;
    spire.scale.set(0.65, 1.45, 0.65);

    pillar.add(plinth, shaft, brassRingMid, capital, spire);
    root.add(pillar);
    pillarTops.push(new THREE.Vector3(px, py + 6.25, pz));
  }

  // Sweeping gothic arches + hanging crystal chandeliers + golden fairy-light swags between every pillar
  const swagBulbPts = [];
  for (let i = 0; i < archCount; i += 1) {
    const a = pillarTops[i];
    const b = pillarTops[i + 1];
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);

    // Tall graceful pointed gothic arch rib
    const archPeak = mid.clone().add(new THREE.Vector3(0, 2.35, 0));
    const leftCurve = new THREE.QuadraticBezierCurve3(a, a.clone().lerp(archPeak, 0.55).add(new THREE.Vector3(0, 0.65, 0)), archPeak);
    const rightCurve = new THREE.QuadraticBezierCurve3(archPeak, b.clone().lerp(archPeak, 0.55).add(new THREE.Vector3(0, 0.65, 0)), b);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(leftCurve, 18, 0.085, 8, false), brassMat));
    root.add(new THREE.Mesh(new THREE.TubeGeometry(rightCurve, 18, 0.085, 8, false), brassMat));

    // Inner glowing ice-crystal arch trace
    const innerPeak = mid.clone().add(new THREE.Vector3(0, 1.95, 0));
    const innerCurve = new THREE.QuadraticBezierCurve3(a.clone().add(new THREE.Vector3(0, -0.25, 0)), innerPeak, b.clone().add(new THREE.Vector3(0, -0.25, 0)));
    root.add(new THREE.Mesh(new THREE.TubeGeometry(innerCurve, 22, 0.06, 6, false), crystalMat));

    // Hanging golden crystal chandelier suspended from the arch apex
    const chand = new THREE.Group();
    chand.position.copy(archPeak).add(new THREE.Vector3(0, -1.65, 0));
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.65, 6), brassMat);
    rod.position.y = 0.82;
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.024, 8, 24), brassMat);
    hoop.rotation.x = Math.PI / 2;
    const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), crystalMat);
    drop.position.y = -0.35;
    drop.scale.set(0.7, 1.4, 0.7);
    const coreBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), warmBulbMat);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffcf78,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    glow.scale.set(2.8, 2.8, 1);
    chand.add(rod, hoop, drop, coreBulb, glow);
    root.add(chand);
    chandeliers.push({ chand, glow, phase: i * 0.9 });

    // Draped warm fairy-light swag under each arch
    const swagMid = mid.clone().add(new THREE.Vector3(0, -0.95, 0));
    const swagCurve = new THREE.QuadraticBezierCurve3(a.clone().add(new THREE.Vector3(0, -0.3, 0)), swagMid, b.clone().add(new THREE.Vector3(0, -0.3, 0)));
    for (let k = 1; k <= 7; k += 1) swagBulbPts.push(swagCurve.getPoint(k / 8));
  }

  const swagBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 7, 5), warmBulbMat, swagBulbPts.length);
  const dummy = new THREE.Object3D();
  swagBulbPts.forEach((pt, idx) => {
    dummy.position.copy(pt);
    dummy.updateMatrix();
    swagBulbs.setMatrixAt(idx, dummy.matrix);
  });
  swagBulbs.instanceMatrix.needsUpdate = true;
  root.add(swagBulbs);

  // Colonnade chandeliers & emissive crystal pillars provide rich self-lit glow with zero extra PointLight cost

  root.userData = { interactive: 'colonnade' };
  root.traverse((c) => { c.userData.interactive = 'colonnade'; });
  scene.add(root);

  let pulseAmt = 0;
  return {
    root,
    pulse() { pulseAmt = 1; },
    getCameraView() {
      return {
        position: new THREE.Vector3(0, 4.4, 2.5),
        target: new THREE.Vector3(0, 4.8, -17.5),
      };
    },
    update(time, dt, partyMode = 0) {
      pulseAmt = damp(pulseAmt, 0, 1.4, dt);
      chandeliers.forEach((c) => {
        c.chand.rotation.y = time * 0.25 + c.phase;
        c.glow.material.opacity = 0.36 + Math.sin(time * 2.2 + c.phase) * 0.08 + pulseAmt * 0.25 + partyMode * 0.15;
      });
    },
  };
}

/**
 * Illuminated Ice-Crystal Wishing Gazebo perched on the left mirror-lake shore
 */
function createIceGazebo(scene, textures) {
  const root = new THREE.Group();
  const gx = -9.6;
  const gz = 3.2;
  const gy = groundHeight(gx, gz);
  root.position.set(gx, gy, gz);

  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0x728ca4,
    map: textures.stoneMap,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.56,
  });
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x4290c2,
    roughness: 0.05,
    metalness: 0.2,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.36,
    emissive: 0x0e345c,
    emissiveIntensity: 0.16,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd8b260,
    metalness: 0.88,
    roughness: 0.25,
    roughnessMap: textures.metalRoughness,
  });
  const glowBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d6,
    emissive: 0xffbe54,
    emissiveIntensity: 1.65,
    toneMapped: false,
  });

  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 0.24, 8), marbleMat);
  base1.position.y = 0.12;
  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(1.94, 2.1, 0.2, 8), marbleMat);
  base2.position.y = 0.32;
  const brassTrim = new THREE.Mesh(new THREE.TorusGeometry(1.98, 0.036, 8, 32), brassMat);
  brassTrim.rotation.x = Math.PI / 2;
  brassTrim.position.y = 0.43;
  root.add(base1, base2, brassTrim);

  const colRadius = 1.68;
  const colHeight = 3.05;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU;
    const cx = Math.cos(a) * colRadius;
    const cz = Math.sin(a) * colRadius;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.13, colHeight, 10), crystalMat);
    col.position.set(cx, 0.42 + colHeight * 0.5, cz);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.11, 0.15, 8), brassMat);
    cap.position.set(cx, 0.42 + colHeight + 0.05, cz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), glowBulbMat);
    bulb.position.set(cx * 0.9, 0.42 + colHeight - 0.12, cz * 0.9);
    root.add(col, cap, bulb);
  }

  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(colRadius, 0.07, 10, 36), brassMat);
  crownRing.rotation.x = Math.PI / 2;
  crownRing.position.y = 3.58;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(colRadius * 0.98, 20, 12, 0, TAU, 0, Math.PI * 0.5), crystalMat);
  dome.position.y = 3.58;
  dome.scale.set(1, 0.88, 1);
  for (let i = 0; i < 6; i += 1) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(colRadius * 0.99, 0.034, 6, 28, Math.PI), brassMat);
    rib.position.y = 3.58;
    rib.rotation.y = (i / 6) * Math.PI;
    rib.scale.set(1, 0.88, 1);
    root.add(rib);
  }
  const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), glowBulbMat);
  spire.position.y = 5.3;
  spire.scale.set(0.7, 1.35, 0.7);
  root.add(crownRing, dome, spire);

  const orbGroup = new THREE.Group();
  orbGroup.position.y = 2.02;
  const orb = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.38, 2),
    new THREE.MeshPhysicalMaterial({
      color: 0xe2f9ff,
      emissive: 0x58ceff,
      emissiveIntensity: 1.25,
      roughness: 0.05,
      metalness: 0.15,
      clearcoat: 1,
      toneMapped: false,
    }),
  );
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.022, 8, 36), brassMat);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.80, 0.018, 8, 36), brassMat);
  ringB.rotation.x = Math.PI / 3;
  const orbGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture(),
    color: 0x72d8ff,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  orbGlow.scale.set(2.4, 2.4, 1);
  orbGroup.add(orb, ringA, ringB, orbGlow);
  root.add(orbGroup);

  const gazeboLight = new THREE.PointLight(0x72d8ff, 5.2, 12, 1.9);
  gazeboLight.userData.perf = 'landmark';
  gazeboLight.position.set(0, 2.2, 0);
  root.add(gazeboLight);

  root.userData = { interactive: 'gazebo' };
  root.traverse((c) => { c.userData.interactive = 'gazebo'; });
  scene.add(root);

  let resonance = 0;
  return {
    root,
    pulse() { resonance = 1; },
    getCameraView() {
      return {
        position: new THREE.Vector3(gx + 5.6, gy + 3.4, gz + 6.2),
        target: new THREE.Vector3(gx, gy + 2.1, gz),
      };
    },
    update(time, dt, partyMode = 0, motionScale = 1) {
      resonance = damp(resonance, 0, 1.6, dt);
      const speed = (1 + resonance * 3.5 + partyMode * 1.5) * Math.max(0.25, motionScale);
      orbGroup.position.y = 2.02 + Math.sin(time * 2.1) * 0.15 * motionScale + resonance * 0.25;
      orb.rotation.y += dt * 0.9 * speed;
      ringA.rotation.x = time * 0.85 * speed;
      ringA.rotation.y = time * 0.55 * speed;
      ringB.rotation.y = -time * 0.72 * speed;
      ringB.rotation.z = time * 0.48 * speed;
      gazeboLight.intensity = 11 + Math.sin(time * 2.4) * 2 + resonance * 12;
    },
  };
}

/**
 * 3 Sculptural Celestial Astrolabe Star-Lantern Towers + Orbiting Lake Fireflies
 */
function createAstrolabesAndFireflies(scene, textures) {
  const group = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6c16c,
    metalness: 0.9,
    roughness: 0.22,
    roughnessMap: textures.metalRoughness,
  });
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff0c8,
    emissive: 0xffb848,
    emissiveIntensity: 1.55,
    roughness: 0.08,
    clearcoat: 1,
    toneMapped: false,
  });
  const glowTex = makeGlowTexture();

  const astrolabes = [];
  const towerPositions = [
    { x: 9.8, z: -2.4, scale: 1.05 },
    { x: 10.6, z: 5.2, scale: 0.88 },
    { x: -11.4, z: -4.8, scale: 0.96 },
  ];
  towerPositions.forEach((cfg, idx) => {
    const tGroup = new THREE.Group();
    const y = groundHeight(cfg.x, cfg.z);
    tGroup.position.set(cfg.x, y, cfg.z);
    tGroup.scale.setScalar(cfg.scale);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, 1.35, 8), brassMat);
    ped.position.y = 0.67;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 2.4, 8), brassMat);
    stem.position.y = 2.55;
    const crown = new THREE.Group();
    crown.position.y = 4.35;
    const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), crystalMat);
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.028, 8, 36), brassMat);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.024, 8, 36), brassMat);
    r2.rotation.x = Math.PI / 2.6;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffcf78,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    glow.scale.set(3.4, 3.4, 1);
    crown.add(starCore, r1, r2, glow);
    tGroup.add(ped, stem, crown);
    tGroup.userData = { interactive: 'astrolabe', astrolabeIndex: idx };
    tGroup.traverse((c) => { c.userData.interactive = 'astrolabe'; c.userData.astrolabeIndex = idx; });
    group.add(tGroup);
    astrolabes.push({ group: tGroup, starCore, r1, r2, boost: 0, phase: idx * 2.1 });
  });

  // 28 Orbiting Bioluminescent Ice-Lake Fireflies
  const fireflies = [];
  for (let i = 0; i < 28; i += 1) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: i % 2 === 0 ? 0x92f0ff : 0xffdf8e,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    sprite.scale.set(0.55, 0.55, 1);
    group.add(sprite);
    fireflies.push({ sprite, angle: (i / 28) * TAU, radius: 5.2 + (i % 6) * 1.15, speed: 0.18 + (i % 4) * 0.06, phase: i * 1.1 });
  }

  scene.add(group);
  return {
    astrolabes,
    pulseAstrolabe(idx) {
      if (astrolabes[idx]) astrolabes[idx].boost = 1;
    },
    update(time, dt, partyMode = 0) {
      astrolabes.forEach((a) => {
        a.boost = damp(a.boost, 0, 1.3, dt);
        const spd = 1 + a.boost * 4 + partyMode * 2;
        a.starCore.rotation.y += dt * 0.8 * spd;
        a.r1.rotation.x = time * 0.65 * spd + a.phase;
        a.r1.rotation.y = time * 0.45 * spd;
        a.r2.rotation.y = -time * 0.55 * spd + a.phase;
        a.r2.rotation.z = time * 0.4 * spd;
      });
      fireflies.forEach((f) => {
        const a = f.angle + time * f.speed;
        f.sprite.position.set(
          Math.cos(a) * f.radius,
          0.55 + Math.sin(time * 2.1 + f.phase) * 0.36,
          Math.sin(a) * f.radius,
        );
        f.sprite.material.opacity = 0.32 + 0.36 * Math.sin(time * 3.2 + f.phase);
      });
    },
  };
}

export function createWorldLandmarks(scene, textures) {
  const train = createSteamTrain(scene, textures);
  const colonnade = createCrystalColonnade(scene, textures);
  const gazebo = createIceGazebo(scene, textures);
  const celestial = createAstrolabesAndFireflies(scene, textures);

  let partyMode = 0;

  return {
    train,
    colonnade,
    gazebo,
    astrolabes: celestial.astrolabes,
    triggerParty() {
      partyMode = 1;
      train.boost();
      colonnade.pulse();
      gazebo.pulse();
      celestial.astrolabes.forEach((_, i) => celestial.pulseAstrolabe(i));
    },
    pulseAstrolabe: celestial.pulseAstrolabe,
    update(time, dt, motionScale = 1) {
      partyMode = damp(partyMode, 0, 0.18, dt);
      train.update(time, dt, partyMode, motionScale);
      colonnade.update(time, dt, partyMode);
      gazebo.update(time, dt, partyMode, motionScale);
      celestial.update(time, dt, partyMode);
    },
  };
}
