import * as THREE from 'three';
import { TAU, clamp, damp, makeGlowTexture } from './utils.js';
import { groundHeight } from './environment.js';

export const WEAPONS = [
  {
    id: 'frostblade',
    slot: 1,
    name: 'Aurora Frostblade',
    tag: 'Melee Combo',
    desc: 'Triple ice-blade combo · Finisher whirlwind knockback',
    stats: { power: 84, speed: 92, range: 38 },
    cooldown: 0.28,
    accent: '#7ceeff',
    colorHex: 0x7ceeff,
  },
  {
    id: 'snowblaster',
    slot: 2,
    name: 'Royal Snowblaster',
    tag: 'Rapid Frost',
    desc: 'High-rate polar frost carbine · Pinpoint burst suppression',
    stats: { power: 58, speed: 96, range: 82 },
    cooldown: 0.16,
    accent: '#a8f0ff',
    colorHex: 0x9ceeff,
  },
  {
    id: 'starstaff',
    slot: 3,
    name: 'Aurora Starstaff',
    tag: 'Homing Orbs',
    desc: 'Auto-tracking star orbs · Star-ring impact shockwave',
    stats: { power: 78, speed: 68, range: 90 },
    cooldown: 0.42,
    accent: '#f5d27a',
    colorHex: 0xffd77e,
  },
  {
    id: 'fireworkrpg',
    slot: 4,
    name: 'Grand Firework RPG',
    tag: 'Heavy Blast',
    desc: 'Shoulder-mounted firework launcher · Area shockwave explosion',
    stats: { power: 100, speed: 42, range: 96 },
    cooldown: 0.92,
    accent: '#ff8da6',
    colorHex: 0xff8ea8,
  },
];

const LANDMARK_POINTS = [
  { id: 'tree', name: 'Christmas Tree Plaza', action: 'Ignite Star Tree Pulse', x: 0, z: 0, radius: 5.8, color: '#f5d27a' },
  { id: 'gazebo', name: 'Aurora Wishing Pavilion', action: 'Resonate Star Astrolabe', x: -7.6, z: 6.4, radius: 4.0, color: '#7ceeff' },
  { id: 'campfire', name: 'Lakeside Hearth Campfire', action: 'Tend Fire & Restore Stamina', x: -12.6, z: 10.6, radius: 3.6, color: '#ffb85c' },
  { id: 'carousel', name: 'Christmas Carousel', action: 'Ride Christmas Carousel', x: -15.0, z: -8.5, radius: 5.8, color: '#f5d27a' },
  { id: 'ferris', name: 'Aurora Ferris Wheel', action: 'Ride Aurora Ferris Wheel', x: 17.2, z: -15.2, radius: 6.6, color: '#f5d27a' },
  { id: 'sleighprop', name: "Santa's Gift Sleigh", action: "Fly Santa's Sleigh", x: 8.6, z: 13.4, radius: 4.4, color: '#ffd98a' },
  { id: 'market', name: 'North Pole Market', action: 'Serve Warm Hot Cocoa', x: 14.5, z: 9.2, radius: 5.2, color: '#ffcf7c' },
  { id: 'clocktower', name: 'Midnight Clock Tower Post', action: 'Ring Midnight Bells', x: -11.5, z: -21.8, radius: 5.2, color: '#ffe099' },
  { id: 'windmill', name: 'Starlight Crystal Windmill', action: 'Spin Windmill Sails', x: 22.5, z: -6.2, radius: 5.4, color: '#9ee8ff' },
  { id: 'palace', name: 'Aurora Crystal Palace', action: 'Illuminate Crystal Palace', x: 0, z: -31.5, radius: 9.0, color: '#9ee8ff' },
];

// Solid obstacle collision circles so hero moves cleanly around major structures
const OBSTACLES = [
  { x: 0, z: 0, r: 2.3 },
  { x: -15.0, z: -8.5, r: 3.3 },
  { x: 17.2, z: -15.2, r: 3.4 },
  { x: -11.5, z: -21.8, r: 2.4 },
  { x: 22.5, z: -6.2, r: 2.4 },
  { x: 0, z: -37.5, r: 9.6 },
];

function surfaceY(x, z) {
  const d = Math.hypot(x, z);
  // Mirror ice lake is flat frozen ice at y=0.04
  if (d > 4.2 && d < 12.1) return 0.04;
  // Central sanctuary stone plinth around the tree
  if (d <= 4.2) return 0.14;
  return groundHeight(x, z);
}

/**
 * Builds the 3D articulated Royal Winter Guardian hero with 4 swappable 3D weapons,
 * melee slash VFX, projectiles, roaming Frost Crystal Golems, destructible Ice Clusters,
 * GTA third-person over-the-shoulder camera, and radar state.
 */
export function createOpenWorldPlayer(scene, textures, { fireworks, audio, magicShow, expansion, train, onEvent } = {}) {
  const root = new THREE.Group();
  scene.add(root);
  const glowTex = makeGlowTexture();

  // =========================================================================
  // 1. ARTICULATED 3D PLAYABLE HERO (North Pole Royal Winter Guardian)
  // =========================================================================
  const hero = new THREE.Group();
  hero.position.set(1.6, surfaceY(1.6, 9.6), 9.6);
  root.add(hero);

  const coatMat = new THREE.MeshPhysicalMaterial({
    color: 0x7b1426,
    roughness: 0.56,
    metalness: 0.08,
    sheen: 0.95,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color(0xf08c9a),
  });
  const innerSuitMat = new THREE.MeshStandardMaterial({ color: 0x162238, roughness: 0.65, metalness: 0.16 });
  const furTrimMat = new THREE.MeshStandardMaterial({ color: 0xf4ece0, roughness: 0.92, metalness: 0.0 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6be68,
    metalness: 0.9,
    roughness: 0.22,
    emissive: 0x5c3a0a,
    emissiveIntensity: 0.28,
  });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x261a16, roughness: 0.62, metalness: 0.18 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf3d1b8, roughness: 0.68, metalness: 0.02 });
  const crystalGlowMat = new THREE.MeshStandardMaterial({
    color: 0xdff8ff,
    emissive: 0x6ce8ff,
    emissiveIntensity: 1.55,
    roughness: 0.1,
    metalness: 0.25,
    toneMapped: false,
  });
  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c8,
    emissive: 0xffc456,
    emissiveIntensity: 1.65,
    roughness: 0.15,
    metalness: 0.4,
    toneMapped: false,
  });

  // Ground contact shadow + subtle hero locator ring
  const contactAO = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, opacity: 0.68, depthWrite: false }),
  );
  contactAO.rotation.x = -Math.PI / 2;
  contactAO.position.y = 0.03;
  hero.add(contactAO);

  const heroRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.54, 36),
    new THREE.MeshBasicMaterial({
      color: 0xf0c974,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  heroRing.rotation.x = -Math.PI / 2;
  heroRing.position.y = 0.045;
  hero.add(heroRing);

  // Articulated rig
  const rig = new THREE.Group();
  hero.add(rig);

  // Hips / pelvis
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  rig.add(hips);

  // Legs
  function makeLeg(side) {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.15, 0, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.46, 24), innerSuitMat);
    thigh.position.y = -0.23;
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.072, 0.44, 24), leatherMat);
    shin.position.y = -0.66;
    shin.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.088, 0.08, 24), furTrimMat);
    cuff.position.y = -0.46;
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.14, 6, 16), leatherMat);
    boot.rotation.x = Math.PI / 2;
    boot.scale.set(1, 1, 0.78);
    boot.position.set(0, -0.86, 0.05);
    boot.castShadow = true;
    legPivot.add(thigh, shin, cuff, boot);
    return legPivot;
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);
  hips.add(legL, legR);

  // Torso + Royal Winter Trench Coat Skirt
  const torso = new THREE.Group();
  hips.add(torso);

  const coatSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.54, 32, 1, false), coatMat);
  coatSkirt.position.y = -0.14;
  coatSkirt.castShadow = true;
  const skirtTrim = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.032, 12, 40), furTrimMat);
  skirtTrim.rotation.x = Math.PI / 2;
  skirtTrim.position.y = -0.4;

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.21, 0.56, 28), coatMat);
  chest.position.y = 0.3;
  chest.scale.set(1.06, 1, 0.78);
  chest.castShadow = true;

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.085, 28), leatherMat);
  belt.position.y = 0.07;
  belt.scale.set(1.04, 1, 0.8);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.06), goldMat);
  buckle.position.set(0, 0.07, 0.175);

  // Belt lantern charm (subtle warm practical hero rim glow)
  const beltLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), goldGlowMat);
  beltLantern.position.set(-0.24, 0.04, 0.06);
  const heroLight = new THREE.PointLight(0xffcb78, 2.2, 6.5, 1.9);
  heroLight.userData.perf = 'explore';
  heroLight.position.set(0, 1.35, 0.45);
  hero.add(heroLight);

  // Fur collar & brass epaulettes
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.058, 12, 36), furTrimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.58;
  for (const s of [-1, 1]) {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.04, 0.14), goldMat);
    ep.position.set(s * 0.27, 0.54, 0);
    ep.rotation.z = -s * 0.18;
    torso.add(ep);
  }
  // Flowing articulated cloak / scarf tail on back
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.54, -0.17);
  const cape = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.82, 0.04), coatMat);
  cape.position.y = -0.41;
  cape.castShadow = true;
  const capeGoldBorder = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.05, 0.048), goldMat);
  capeGoldBorder.position.y = -0.8;
  capePivot.add(cape, capeGoldBorder);
  torso.add(coatSkirt, skirtTrim, chest, belt, buckle, beltLantern, collar, capePivot);

  // Head + Winter Royal Beret/Hood + Goggles
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.64, 0);
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.155, 32, 24), skinMat);
  headMesh.position.y = 0.14;
  headMesh.castShadow = true;
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.165, 32, 24), leatherMat);
  hairBack.position.set(0, 0.15, -0.04);
  const hatBase = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.042, 12, 36), furTrimMat);
  hatBase.rotation.x = Math.PI / 2;
  hatBase.position.y = 0.24;
  const hatCrown = new THREE.Mesh(new THREE.ConeGeometry(0.165, 0.34, 32), coatMat);
  hatCrown.position.set(0, 0.39, -0.04);
  hatCrown.rotation.x = -0.28;
  const hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.055, 32, 24), furTrimMat);
  hatPom.position.set(0, 0.53, -0.14);
  // Subtle explorer brass goggles on brow
  for (const gx of [-0.058, 0.058]) {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 24), crystalGlowMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(gx, 0.262, 0.148);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.008, 12, 32), goldMat);
    rim.position.set(gx, 0.262, 0.158);
    headPivot.add(lens, rim);
  }
  // Expressive face: glossy eyes with catch-lights (blinking), rosy cheeks, button nose, smile, hair fringe
  const faceEyeMat = new THREE.MeshPhysicalMaterial({ color: 0x1b120e, roughness: 0.05, clearcoat: 1 });
  const faceShineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const faceCheekMat = new THREE.MeshStandardMaterial({ color: 0xff8e96, roughness: 0.8, transparent: true, opacity: 0.7 });
  const faceSph = new THREE.SphereGeometry(1, 20, 14);
  const heroEyes = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * 0.056, 0.135, 0.138);
    eye.rotation.y = side * 0.32;
    const ball = new THREE.Mesh(faceSph, faceEyeMat);
    ball.scale.set(0.024, 0.031, 0.014);
    const shine = new THREE.Mesh(faceSph, faceShineMat);
    shine.scale.set(0.009, 0.009, 0.005);
    shine.position.set(side * 0.007, 0.011, 0.011);
    const shine2 = new THREE.Mesh(faceSph, faceShineMat);
    shine2.scale.set(0.004, 0.004, 0.003);
    shine2.position.set(-side * 0.006, -0.01, 0.012);
    eye.add(ball, shine, shine2);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.028, 4, 8), leatherMat);
    brow.rotation.z = Math.PI / 2 + side * 0.12;
    brow.position.set(side * 0.058, 0.188, 0.142);
    const cheek = new THREE.Mesh(faceSph, faceCheekMat);
    cheek.scale.set(0.028, 0.016, 0.01);
    cheek.position.set(side * 0.09, 0.09, 0.122);
    cheek.rotation.y = side * 0.6;
    headPivot.add(eye, brow, cheek);
    heroEyes.push(eye);
  }
  const heroNose = new THREE.Mesh(faceSph, skinMat);
  heroNose.scale.set(0.018, 0.016, 0.016);
  heroNose.position.set(0, 0.105, 0.155);
  const heroSmile = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0045, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0x8a2a30, roughness: 0.6 }));
  heroSmile.rotation.z = Math.PI;
  heroSmile.position.set(0, 0.078, 0.148);
  headPivot.add(heroNose, heroSmile);
  for (let i = 0; i < 5; i += 1) {
    const lock = new THREE.Mesh(faceSph, leatherMat);
    const x = (i - 2) * 0.05;
    lock.scale.set(0.05, 0.03, 0.035);
    lock.position.set(x, 0.225 - Math.abs(x) * 0.25, 0.115 - Math.abs(x) * 0.35);
    lock.rotation.z = -x * 2.2;
    headPivot.add(lock);
  }
  // Ear muffs-style side hair
  for (const side of [-1, 1]) {
    const side_ = new THREE.Mesh(faceSph, leatherMat);
    side_.scale.set(0.035, 0.08, 0.06);
    side_.position.set(side * 0.14, 0.12, 0.0);
    headPivot.add(side_);
  }
  headPivot.add(headMesh, hairBack, hatBase, hatCrown, hatPom);
  torso.add(headPivot);

  // Arms + Right-Hand Weapon Socket
  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.31, 0.5, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.34, 24), coatMat);
    upper.position.y = -0.16;
    upper.castShadow = true;
    const elbow = new THREE.Group();
    elbow.position.y = -0.32;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.054, 0.3, 24), coatMat);
    forearm.position.y = -0.14;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.06, 24), furTrimMat);
    cuff.position.y = -0.26;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.058, 32, 24), leatherMat);
    glove.position.y = -0.31;
    elbow.add(forearm, cuff, glove);
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 24, 16), coatMat);
    shoulderCap.scale.set(1.1, 0.9, 1.0);
    shoulderCap.castShadow = true;
    shoulder.add(upper, elbow, shoulderCap);
    return { shoulder, elbow, hand: glove };
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);
  torso.add(armL.shoulder, armR.shoulder);

  // Weapon Socket mounted firmly inside the right hand (+Z points forward when arm is raised!)
  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0, -0.31, 0.04);
  weaponSocket.rotation.x = Math.PI / 2;
  armR.elbow.add(weaponSocket);

  // =========================================================================
  // 2. FOUR SCULPTED 3D EQUIPPABLE WEAPONS HELD IN HAND
  // =========================================================================
  const weaponMeshes = {};

  // (1) Frostblade (Aurora Frostblade) — blade sweeps along +Z out of grip
  {
    const g = new THREE.Group();
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.28, 8), leatherMat);
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), goldMat);
    pommel.position.y = -0.16;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.048, 0.075), goldMat);
    guard.position.y = 0.14;
    const guardGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), crystalGlowMat);
    guardGem.position.set(0, 0.14, 0.04);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.095, 1.18, 0.024), crystalGlowMat);
    blade.position.y = 0.74;
    const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.08, 0.036), goldMat);
    bladeCore.position.y = 0.7;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.22, 4), crystalGlowMat);
    tip.position.y = 1.44;
    tip.rotation.y = Math.PI / 4;
    g.add(grip, pommel, guard, guardGem, blade, bladeCore, tip);
    g.rotation.x = 0.25;
    weaponSocket.add(g);
    weaponMeshes.frostblade = g;
  }

  // (2) Royal Snowblaster (Royal Snowblaster) — aims straight along +Z
  {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.56), new THREE.MeshStandardMaterial({ color: 0x3b2316, roughness: 0.55 }));
    body.position.set(0, 0.06, 0.24);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.66, 12), goldMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.1, 0.48);
    const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.24, 12), crystalGlowMat);
    chamber.rotation.x = Math.PI / 2;
    chamber.position.set(0, 0.1, 0.3);
    const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 8, 16), goldMat);
    muzzleRing.position.set(0, 0.1, 0.81);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.08), leatherMat);
    grip.position.set(0, -0.04, 0.04);
    grip.rotation.x = 0.22;
    const muzzleTip = new THREE.Object3D();
    muzzleTip.position.set(0, 0.1, 0.88);
    g.add(body, barrel, chamber, muzzleRing, grip, muzzleTip);
    g.userData.muzzle = muzzleTip;
    g.visible = false;
    weaponSocket.add(g);
    weaponMeshes.snowblaster = g;
  }

  // (3) Aurora Starstaff (Aurora Starstaff) — tall spinning astrolabe staff
  {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 1.85, 10), goldMat);
    pole.position.y = 0.55;
    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 8, 24), goldMat);
    ringOuter.position.y = 1.62;
    const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.014, 8, 20), crystalGlowMat);
    ringInner.position.y = 1.62;
    const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), goldGlowMat);
    starCore.position.y = 1.62;
    const muzzleTip = new THREE.Object3D();
    muzzleTip.position.set(0, 1.62, 0);
    g.add(pole, ringOuter, ringInner, starCore, muzzleTip);
    g.userData.muzzle = muzzleTip;
    g.userData.ringInner = ringInner;
    g.userData.starCore = starCore;
    g.rotation.x = -0.35;
    g.visible = false;
    weaponSocket.add(g);
    weaponMeshes.starstaff = g;
  }

  // (4) Festival Firework RPG (Festival Firework RPG) — horizontal shoulder-mounted GTA rocket tube (+Z)
  {
    const g = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.092, 1.32, 14), coatMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0.04, 0.18, 0.14);
    const frontBell = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.105, 0.18, 14), goldMat);
    frontBell.rotation.x = Math.PI / 2;
    frontBell.position.set(0.04, 0.18, 0.84);
    const backExhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.125, 0.18, 14), goldMat);
    backExhaust.rotation.x = Math.PI / 2;
    backExhaust.position.set(0.04, 0.18, -0.56);
    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.26, 10), goldGlowMat);
    warhead.rotation.x = Math.PI / 2;
    warhead.position.set(0.04, 0.18, 0.98);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.08), leatherMat);
    grip.position.set(0.02, 0.02, 0.08);
    const muzzleTip = new THREE.Object3D();
    muzzleTip.position.set(0.04, 0.18, 1.1);
    g.add(tube, frontBell, backExhaust, warhead, grip, muzzleTip);
    g.userData.muzzle = muzzleTip;
    g.visible = false;
    weaponSocket.add(g);
    weaponMeshes.fireworkrpg = g;
  }

  // =========================================================================
  // 3. 3D MELEE CRESCENT SLASH VFX & MUZZLE FLASH (True Polar Arc Centered on +Z!)
  // =========================================================================
  const slashMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uProgress: { value: 1 },
      uColor: { value: new THREE.Color(0x7ceeff) },
    },
    vertexShader: `
      varying vec3 vLocal;
      void main(){
        vLocal = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uProgress;
      uniform vec3 uColor;
      varying vec3 vLocal;
      void main(){
        float r = length(vLocal.xz);
        float tR = clamp((r - 0.85) / 1.75, 0.0, 1.0);
        float ang = atan(vLocal.x, vLocal.z); // 0 = dead ahead (+Z)
        float tA = clamp((ang + 2.05) / 4.1, 0.0, 1.0);
        float arcFade = smoothstep(0.0, 0.25, tA) * smoothstep(1.0, 0.72, tA);
        float edge = pow(max(0.0, sin(tR * 3.14159)), 1.15);
        float razor = exp(-pow((tR - 0.78) * 6.0, 2.0));
        float lifeFade = (1.0 - smoothstep(0.35, 1.0, uProgress)) * smoothstep(0.0, 0.08, uProgress);
        vec3 col = mix(uColor, vec3(1.0, 0.97, 0.88), razor * 0.82);
        gl_FragColor = vec4(col * 1.9, (edge * 0.58 + razor * 0.95) * arcFade * lifeFade);
      }
    `,
  });
  // Ring centered cleanly around +Z after rotateX(PI/2)
  const slashGeo = new THREE.RingGeometry(0.85, 2.6, 48, 1, -Math.PI * 0.15, Math.PI * 1.3);
  slashGeo.rotateX(Math.PI / 2);
  const slashArc = new THREE.Mesh(slashGeo, slashMat);
  slashArc.visible = false;
  slashArc.renderOrder = 6;
  root.add(slashArc);

  const muzzleFlash = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffe49c,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  muzzleFlash.scale.set(1.3, 1.3, 1);
  root.add(muzzleFlash);

  // =========================================================================
  // 4. OPEN-WORLD COMBAT ENCOUNTERS: ROAMING FROST GOLEMS & ENERGY CRYSTALS
  // =========================================================================
  const enemies = [];
  const golemBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8eefc,
    roughness: 0.36,
    metalness: 0.08,
    clearcoat: 0.7,
    emissive: 0x183c5c,
    emissiveIntensity: 0.25,
  });
  const golemCrownMat = new THREE.MeshPhysicalMaterial({
    color: 0x76dcff,
    emissive: 0x3ec8ff,
    emissiveIntensity: 0.95,
    roughness: 0.12,
    metalness: 0.2,
    transparent: true,
    opacity: 0.86,
  });
  const golemEyeMat = new THREE.MeshBasicMaterial({ color: 0xffd268 });
  const golemScarfMat = new THREE.MeshStandardMaterial({ color: 0x1e4a7a, roughness: 0.75 });

  const GOLEM_SPAWNS = [
    { x: -16.5, z: 14.5 },
    { x: 18.2, z: 13.8 },
    { x: 21.5, z: -1.5 },
    { x: -22.0, z: -2.0 },
    { x: 11.5, z: -23.5 },
    { x: -16.8, z: -18.5 },
    { x: 6.0, z: 22.0 },
    { x: -7.5, z: 21.5 },
  ];

  GOLEM_SPAWNS.forEach((sp, i) => {
    const g = new THREE.Group();
    const baseBall = new THREE.Mesh(new THREE.SphereGeometry(0.66, 14, 12), golemBodyMat.clone());
    baseBall.position.y = 0.62;
    baseBall.castShadow = true;
    const midBall = new THREE.Mesh(new THREE.SphereGeometry(0.48, 14, 12), baseBall.material);
    midBall.position.y = 1.44;
    midBall.castShadow = true;
    const headBall = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), baseBall.material);
    headBall.position.y = 2.08;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 8, 16), golemScarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.82;
    // Ice crystal crown + shoulder spikes
    const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), golemCrownMat);
    crown.scale.set(0.7, 1.45, 0.7);
    crown.position.y = 2.58;
    const armGL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.76, 6), golemCrownMat);
    armGL.position.set(-0.62, 1.46, 0.14);
    armGL.rotation.z = 1.1;
    const armGR = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.76, 6), golemCrownMat);
    armGR.position.set(0.62, 1.46, 0.14);
    armGR.rotation.z = -1.1;
    for (const ex of [-0.11, 0.11]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), golemEyeMat);
      eye.position.set(ex, 2.13, 0.3);
      g.add(eye);
    }
    // Floating minimal HP bar above golem (visible only when damaged!)
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.11),
      new THREE.MeshBasicMaterial({ color: 0x07101f, transparent: true, opacity: 0.78, side: THREE.DoubleSide }),
    );
    hpBg.position.y = 3.05;
    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.04, 0.065),
      new THREE.MeshBasicMaterial({ color: 0x7ceeff, side: THREE.DoubleSide }),
    );
    hpFill.position.z = 0.01;
    hpBg.add(hpFill);
    hpBg.visible = false;

    const ao = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 1.8),
      new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, opacity: 0.6, depthWrite: false }),
    );
    ao.rotation.x = -Math.PI / 2;
    ao.position.y = 0.03;

    g.add(ao, baseBall, midBall, headBall, scarf, crown, armGL, armGR, hpBg);
    g.position.set(sp.x, surfaceY(sp.x, sp.z), sp.z);
    root.add(g);

    enemies.push({
      id: i,
      group: g,
      material: baseBall.material,
      armL: armGL,
      armR: armGR,
      hpBg,
      hpFill,
      home: new THREE.Vector3(sp.x, 0, sp.z),
      vel: new THREE.Vector3(),
      hp: 100,
      maxHp: 100,
      alive: true,
      respawnAt: 0,
      hitFlash: 0,
      phase: i * 1.37,
    });
  });

  // Destructible Frost Star-Crystals scattered around the open world for extra loot & combo!
  const crystals = [];
  const CRYSTAL_SPOTS = [
    { x: 10.5, z: 15.2 },
    { x: -11.2, z: 16.0 },
    { x: 16.5, z: -3.5 },
    { x: -19.2, z: 5.5 },
    { x: 7.5, z: -18.5 },
    { x: -7.5, z: -17.5 },
  ];
  const crystalClusterGeo = new THREE.OctahedronGeometry(0.46, 0);
  CRYSTAL_SPOTS.forEach((pt, idx) => {
    const cg = new THREE.Group();
    const mat = new THREE.MeshPhysicalMaterial({
      color: idx % 2 === 0 ? 0xffe49e : 0x8ef2ff,
      emissive: idx % 2 === 0 ? 0xffb844 : 0x4ad8ff,
      emissiveIntensity: 0.72,
      roughness: 0.1,
      metalness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });
    const main = new THREE.Mesh(crystalClusterGeo, mat);
    main.scale.set(0.75, 1.7, 0.75);
    main.position.y = 0.75;
    const side1 = new THREE.Mesh(crystalClusterGeo, mat);
    side1.scale.set(0.45, 1.05, 0.45);
    side1.position.set(0.32, 0.44, 0.12);
    side1.rotation.z = -0.35;
    const side2 = new THREE.Mesh(crystalClusterGeo, mat);
    side2.scale.set(0.4, 0.9, 0.4);
    side2.position.set(-0.28, 0.38, -0.14);
    side2.rotation.z = 0.42;
    cg.add(main, side1, side2);
    cg.position.set(pt.x, surfaceY(pt.x, pt.z), pt.z);
    root.add(cg);
    crystals.push({
      group: cg,
      color: idx % 2 === 0 ? 0xffd77e : 0x7ceeff,
      alive: true,
      respawnAt: 0,
      phase: idx * 0.9,
    });
  });

  // =========================================================================
  // 5. PROJECTILES, SPARKS & SNOW PUFFS POOL
  // =========================================================================
  const projectiles = [];
  const impactSparks = [];
  const snowPuffs = [];
  const projSphereGeo = new THREE.SphereGeometry(0.14, 10, 8);
  const sparkGeo = new THREE.OctahedronGeometry(0.075, 0);
  const puffGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const puffMat = new THREE.MeshBasicMaterial({ color: 0xe6f4ff, transparent: true, opacity: 0.55, depthWrite: false });

  function spawnSnowPuff(pos, count = 4) {
    for (let i = 0; i < count; i += 1) {
      if (snowPuffs.length > 48) break;
      const m = new THREE.Mesh(puffGeo, puffMat.clone());
      m.position.set(pos.x + (Math.random() - 0.5) * 0.3, pos.y + 0.08, pos.z + (Math.random() - 0.5) * 0.3);
      root.add(m);
      snowPuffs.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.9 + Math.random() * 1.2, (Math.random() - 0.5) * 1.4),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.25,
      });
    }
  }

  function spawnImpactBurst(pos, colorHex, count = 14, speed = 5.5) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < count; i += 1) {
      if (impactSparks.length > 140) break;
      const mesh = new THREE.Mesh(sparkGeo, mat.clone());
      mesh.position.copy(pos);
      const a = Math.random() * TAU;
      const elev = (Math.random() - 0.15) * Math.PI * 0.7;
      const spd = speed * (0.45 + Math.random() * 0.85);
      root.add(mesh);
      impactSparks.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(a) * Math.cos(elev) * spd, Math.sin(elev) * spd + 1.8, Math.sin(a) * Math.cos(elev) * spd),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
      });
    }
  }

  // =========================================================================
  // 6. GAMEPLAY STATE & GTA CAMERA SPRING-ARM
  // =========================================================================
  let exploreActive = false;
  let activeWeaponIdx = 0;
  let aiming = false;
  let weaponWheelOpen = false;
  let score = 0;
  let combo = 0;
  let comboTimer = 0;
  let stars = 0;
  let stamina = 100;
  let attackCooldown = 0;
  let comboStep = 0;
  let comboResetTimer = 0;
  let swingAnim = 0;
  let recoilAnim = 0;
  let equipAnim = 0;
  let flashTimer = 0;
  let cameraShake = 0;
  let footstepTimer = 0;

  // Player kinematics
  const velocity = new THREE.Vector3();
  let facingYaw = Math.PI; // Facing toward the tree/castle
  let camYaw = 0.25;
  let camPitch = 0.26;
  let onGround = true;
  let jumpsLeft = 2;
  const keys = { w: false, a: false, s: false, d: false, shift: false };
  const analogMove = { x: 0, z: 0 };
  const smoothCamPos = new THREE.Vector3();
  const smoothCamTarget = new THREE.Vector3();
  const tmpVec = new THREE.Vector3();
  const tmpVec2 = new THREE.Vector3();
  const tmpForward = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const muzzleWorld = new THREE.Vector3();

  function getWeapon() {
    return WEAPONS[activeWeaponIdx];
  }

  function updateStars() {
    const nextStars = score >= 1500 ? 5 : score >= 950 ? 4 : score >= 520 ? 3 : score >= 240 ? 2 : score >= 80 ? 1 : 0;
    if (nextStars > stars) {
      stars = nextStars;
      onEvent?.({ type: 'stars', stars, score });
    }
  }

  function addScore(points, label = null) {
    combo += 1;
    comboTimer = 4.2;
    const mult = Math.min(4, 1 + Math.floor(combo / 3) * 0.5);
    score += Math.round(points * mult);
    updateStars();
    onEvent?.({ type: 'score', score, combo, stars, points: Math.round(points * mult), label });
  }

  function damageEnemy(enemy, dmg, hitPos, knockDir, simT) {
    if (!enemy.alive) return;
    enemy.hp -= dmg;
    enemy.hitFlash = 1.0;
    enemy.hpBg.visible = true;
    const ratio = clamp(enemy.hp / enemy.maxHp, 0.01, 1);
    enemy.hpFill.scale.x = ratio;
    enemy.hpFill.position.x = -(1 - ratio) * 0.52;
    enemy.vel.addScaledVector(knockDir, 6.2);
    enemy.vel.y = Math.max(enemy.vel.y, 2.8);
    spawnImpactBurst(hitPos, 0x9ceeff, 14, 6.0);
    audio?.play('hit');

    if (enemy.hp <= 0) {
      enemy.alive = false;
      enemy.group.visible = false;
      enemy.respawnAt = simT + 14;
      spawnImpactBurst(hitPos, 0xffd77e, 24, 7.8);
      fireworks?.burstAt(simT, enemy.group.position.clone().add(new THREE.Vector3(0, 2.2, 0)), 0x7ceeff, 0.55);
      audio?.play('star');
      addScore(100, 'Shattered Ice Golem');
    } else {
      addScore(20);
    }
  }

  function shatterCrystal(c, simT) {
    if (!c.alive) return;
    c.alive = false;
    c.group.visible = false;
    c.respawnAt = simT + 18;
    const p = c.group.position.clone().add(new THREE.Vector3(0, 0.8, 0));
    spawnImpactBurst(p, c.color, 20, 7.2);
    fireworks?.burstAt(simT, p, c.color, 0.42);
    stamina = Math.min(100, stamina + 28);
    audio?.play('ice');
    addScore(60, 'Collected Aurora Crystal');
  }

  function setWeapon(index) {
    const next = ((index % WEAPONS.length) + WEAPONS.length) % WEAPONS.length;
    if (next === activeWeaponIdx && exploreActive) return;
    activeWeaponIdx = next;
    equipAnim = 1.0;
    const w = getWeapon();
    Object.entries(weaponMeshes).forEach(([id, mesh]) => {
      mesh.visible = id === w.id;
    });
    heroRing.material.color.setHex(w.colorHex);
    audio?.play('equip');
    onEvent?.({ type: 'weapon', weapon: w, index: activeWeaponIdx });
  }

  function getAimDirection(camera) {
    if (exploreActive && camera) {
      camera.getWorldDirection(tmpForward);
      // Compensate for downward third-person camera pitch so rockets & bolts sail cleanly across the plaza
      tmpForward.y = clamp(tmpForward.y + 0.16, -0.02, 0.65);
      return tmpForward.clone().normalize();
    }
    return new THREE.Vector3(Math.sin(facingYaw), 0.08, Math.cos(facingYaw)).normalize();
  }

  function attack(simT, camera) {
    if (!exploreActive || weaponWheelOpen || attackCooldown > 0) return false;
    const w = getWeapon();
    attackCooldown = w.cooldown;

    // Face camera aim direction immediately (responsive GTA combat feel!)
    if (camera) {
      camera.getWorldDirection(tmpForward);
      facingYaw = Math.atan2(tmpForward.x, tmpForward.z);
    }

    if (w.id === 'frostblade') {
      comboStep = (comboStep % 3) + 1;
      comboResetTimer = 1.1;
      swingAnim = 1.0;
      cameraShake = Math.max(cameraShake, comboStep === 3 ? 0.24 : 0.12);

      // Lunge slightly forward on slash
      const fwdX = Math.sin(facingYaw);
      const fwdZ = Math.cos(facingYaw);
      velocity.x += fwdX * (comboStep === 3 ? 5.6 : 3.2);
      velocity.z += fwdZ * (comboStep === 3 ? 5.6 : 3.2);

      // Position & orient 3D crescent slash arc directly in front of the hero
      slashArc.visible = true;
      slashArc.position.set(hero.position.x + fwdX * 0.35, hero.position.y + 1.24, hero.position.z + fwdZ * 0.35);
      slashArc.rotation.set(comboStep === 2 ? -0.22 : 0.16, facingYaw, comboStep === 2 ? Math.PI : 0);
      slashArc.scale.setScalar(comboStep === 3 ? 1.38 : 1.08);
      slashMat.uniforms.uProgress.value = 0.06;
      slashMat.uniforms.uColor.value.setHex(comboStep === 3 ? 0xffd77e : 0x7ceeff);
      spawnImpactBurst(
        new THREE.Vector3(hero.position.x + fwdX * 1.45, hero.position.y + 1.25, hero.position.z + fwdZ * 1.45),
        comboStep === 3 ? 0xffd77e : 0x7ceeff,
        12,
        4.6,
      );
      audio?.play('slash');

      // Hit detection in front cone (or 360° on 3rd combo spin!)
      const reach = comboStep === 3 ? 4.4 : 3.4;
      const dmg = comboStep === 3 ? 62 : 36;
      enemies.forEach((e) => {
        if (!e.alive) return;
        const dx = e.group.position.x - hero.position.x;
        const dz = e.group.position.z - hero.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > reach) return;
        const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.01, dist);
        if (comboStep === 3 || dot > 0.15) {
          damageEnemy(
            e,
            dmg,
            e.group.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
            new THREE.Vector3(dx, 0, dz).normalize(),
            simT,
          );
        }
      });
      crystals.forEach((c) => {
        if (!c.alive) return;
        if (c.group.position.distanceTo(hero.position) < reach) shatterCrystal(c, simT);
      });
      if (comboStep === 3) {
        magicShow?.cast('release', simT, hero.position.clone().add(new THREE.Vector3(0, 0.2, 0)));
      }
      return true;
    }

    // Ranged weapons: Snowblaster, Starstaff, Firework RPG
    recoilAnim = 1.0;
    const dir = getAimDirection(camera);
    const meshObj = weaponMeshes[w.id];
    if (meshObj?.userData?.muzzle) {
      meshObj.userData.muzzle.getWorldPosition(muzzleWorld);
    } else {
      muzzleWorld.set(hero.position.x + dir.x * 0.7, hero.position.y + 1.35, hero.position.z + dir.z * 0.7);
    }

    muzzleFlash.position.copy(muzzleWorld);
    muzzleFlash.material.color.setHex(w.colorHex);
    muzzleFlash.material.opacity = 0.95;
    flashTimer = 0.09;

    const speed = w.id === 'snowblaster' ? 32 : w.id === 'starstaff' ? 22 : 20;
    const damage = w.id === 'snowblaster' ? 28 : w.id === 'starstaff' ? 48 : 95;
    const radius = w.id === 'fireworkrpg' ? 0.24 : w.id === 'starstaff' ? 0.18 : 0.13;

    const pMesh = new THREE.Mesh(
      projSphereGeo,
      new THREE.MeshBasicMaterial({ color: 0xfff8e2 }),
    );
    pMesh.scale.setScalar(radius / 0.14);
    pMesh.position.copy(muzzleWorld);
    // Elongated luminous comet/rocket wake cone trailing behind projectile
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.72, radius * 6.5, 8),
      new THREE.MeshBasicMaterial({
        color: w.colorHex,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -radius * 3.2;
    pMesh.add(tail);
    const pGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: w.colorHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    pGlow.scale.set(radius * 12, radius * 12, 1);
    pMesh.add(pGlow);
    pMesh.lookAt(muzzleWorld.clone().add(dir));
    root.add(pMesh);

    projectiles.push({
      type: w.id,
      mesh: pMesh,
      vel: dir.clone().multiplyScalar(speed),
      damage,
      colorHex: w.colorHex,
      life: 0,
      maxLife: w.id === 'fireworkrpg' ? 1.45 : 2.1,
      sparkAccum: 0,
    });

    cameraShake = Math.max(cameraShake, w.id === 'fireworkrpg' ? 0.34 : w.id === 'starstaff' ? 0.12 : 0.08);
    audio?.play(w.id === 'fireworkrpg' ? 'rocket' : w.id === 'starstaff' ? 'star' : 'blaster');
    return true;
  }

  let activeRide = null;
  const ridePosTmp = new THREE.Vector3();
  const rideExitTmp = new THREE.Vector3();

  function boardRide(type) {
    if (!exploreActive) return false;
    if (type === 'ferris' && expansion?.findClosestSeat) {
      const idx = expansion.findClosestSeat('ferris', hero.position);
      activeRide = {
        id: 'ferris',
        name: 'Aurora Ferris Wheel',
        getSeat: (posOut) => expansion.getRideSeat('ferris', idx, posOut),
      };
      return true;
    }
    if (type === 'carousel' && expansion?.findClosestSeat) {
      const idx = expansion.findClosestSeat('carousel', hero.position);
      activeRide = {
        id: 'carousel',
        name: 'Christmas Carousel',
        getSeat: (posOut) => expansion.getRideSeat('carousel', idx, posOut),
      };
      return true;
    }
    if (type === 'train' && train?.findClosestCar) {
      const closest = train.findClosestCar(hero.position);
      activeRide = {
        id: 'train',
        name: 'Polar Steam Train',
        getSeat: (posOut) => train.getRideSeat(closest.index, posOut),
      };
      return true;
    }
    return false;
  }

  function exitRide(withHop = false) {
    if (!activeRide) return false;
    const seat = activeRide.getSeat(ridePosTmp);
    const exitPos = seat?.exitPos || rideExitTmp.set(hero.position.x, surfaceY(hero.position.x, hero.position.z), hero.position.z);
    hero.position.set(exitPos.x, surfaceY(exitPos.x, exitPos.z), exitPos.z);
    activeRide = null;
    if (withHop) {
      velocity.y = 5.4;
      onGround = false;
      jumpsLeft = 1;
      audio?.play('jump');
    } else {
      velocity.set(0, 0, 0);
      onGround = true;
      jumpsLeft = 2;
    }
    return true;
  }

  function jump() {
    if (!exploreActive) return;
    if (activeRide) {
      exitRide(true);
      return;
    }
    if (jumpsLeft <= 0) return;
    velocity.y = jumpsLeft === 2 ? 7.6 : 6.8;
    onGround = false;
    jumpsLeft -= 1;
    spawnSnowPuff(hero.position, 7);
    audio?.play('jump');
  }

  function getNearestInteractable() {
    if (activeRide) {
      return { id: 'dismount', name: activeRide.name, action: 'Exit Ride (E / Space)' };
    }
    if (train?.findClosestCar) {
      const tHit = train.findClosestCar(hero.position);
      if (tHit.distance <= 5.2) {
        return { id: 'train', name: 'Polar Steam Train', action: 'Board Polar Express' };
      }
    }
    let best = null;
    let bestDist = Infinity;
    LANDMARK_POINTS.forEach((lm) => {
      const d = Math.hypot(hero.position.x - lm.x, hero.position.z - lm.z);
      if (d <= lm.radius && d < bestDist) {
        bestDist = d;
        best = lm;
      }
    });
    return best;
  }

  function setExploreActive(active, camera = null) {
    exploreActive = active;
    heroRing.material.opacity = active ? 0.34 : 0;
    if (active) {
      // Align camera smoothly behind the hero
      camYaw = facingYaw + Math.PI;
      camPitch = 0.24;
      if (camera) {
        smoothCamPos.copy(camera.position);
      } else {
        smoothCamPos.set(hero.position.x, hero.position.y + 3.2, hero.position.z + 6.5);
      }
      smoothCamTarget.set(hero.position.x, hero.position.y + 1.55, hero.position.z);
      setWeapon(activeWeaponIdx);
    } else {
      activeRide = null;
      aiming = false;
      weaponWheelOpen = false;
      keys.w = keys.a = keys.s = keys.d = keys.shift = false;
      analogMove.x = 0;
      analogMove.z = 0;
    }
  }

  let manualLookTimer = 0;
  function addLookDelta(dx, dy) {
    if (!exploreActive) return;
    if (Math.abs(dx) + Math.abs(dy) > 0.4) manualLookTimer = 1.05;
    const sens = aiming ? 0.0022 : 0.0036;
    camYaw -= dx * sens;
    camPitch = clamp(camPitch + dy * sens, -0.22, 0.92);
  }

  // =========================================================================
  // 7. PER-FRAME UPDATE (PHYSICS, ANIMATION, COMBAT, GOLEM AI, GTA CAMERA)
  // =========================================================================
  function update(simT, rawDt, camera, { motionScale = 1 } = {}) {
    const dt = weaponWheelOpen ? rawDt * 0.22 : rawDt;

    attackCooldown = Math.max(0, attackCooldown - rawDt);
    comboResetTimer = Math.max(0, comboResetTimer - dt);
    if (comboResetTimer <= 0) comboStep = 0;

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        combo = 0;
        onEvent?.({ type: 'score', score, combo, stars });
      }
    }

    swingAnim = Math.max(0, swingAnim - dt * 3.4);
    recoilAnim = Math.max(0, recoilAnim - dt * 6.0);
    equipAnim = Math.max(0, equipAnim - dt * 4.5);
    cameraShake = Math.max(0, cameraShake - rawDt * 1.4);

    if (flashTimer > 0) {
      flashTimer -= rawDt;
      muzzleFlash.material.opacity = Math.max(0, flashTimer / 0.09);
    }

    if (slashArc.visible) {
      slashMat.uniforms.uProgress.value += dt * 2.8;
      if (slashMat.uniforms.uProgress.value >= 1.0) slashArc.visible = false;
    }

    // Spin starstaff head crystal
    const staff = weaponMeshes.starstaff;
    if (staff?.visible) {
      staff.userData.ringInner.rotation.y = simT * 2.6;
      staff.userData.ringInner.rotation.x = simT * 1.8;
      staff.userData.starCore.rotation.y = -simT * 3.4;
    }

    // --- Hero Movement & Kinematics ---
    let moveSpeed = 0;
    if (exploreActive) {
      manualLookTimer = Math.max(0, manualLookTimer - rawDt);
      if (activeRide) {
        const seat = activeRide.getSeat(ridePosTmp);
        if (seat) {
          hero.position.copy(ridePosTmp);
          velocity.set(0, 0, 0);
          onGround = true;
          jumpsLeft = 2;
          stamina = Math.min(100, stamina + dt * 20);
          if (!aiming && seat.yaw !== undefined) {
            let diff = seat.yaw - facingYaw;
            while (diff > Math.PI) diff -= TAU;
            while (diff < -Math.PI) diff += TAU;
            facingYaw += diff * Math.min(1, dt * 10);
          }
          if (!aiming && manualLookTimer <= 0) {
            const targetCamYaw = facingYaw + Math.PI;
            let cDiff = targetCamYaw - camYaw;
            while (cDiff > Math.PI) cDiff -= TAU;
            while (cDiff < -Math.PI) cDiff += TAU;
            camYaw += cDiff * Math.min(1, dt * 4.5);
            if (activeRide.id === 'carousel') {
              camPitch += (0.14 - camPitch) * Math.min(1, dt * 3.5);
            }
          }
        } else {
          exitRide(false);
        }
      } else {
        const keyZ = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
        const keyX = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
        const moveZ = clamp(keyZ + analogMove.z, -1, 1);
        const moveX = clamp(keyX + analogMove.x, -1, 1);
        const inputMag = Math.min(1, Math.hypot(moveX, moveZ));
        const hasInput = inputMag > 0.05;

        const sprinting = keys.shift && hasInput && !aiming && stamina > 5;
        if (sprinting) stamina = Math.max(0, stamina - dt * 22);
        else stamina = Math.min(100, stamina + dt * 16);

        const maxSpeed = (aiming ? 4.2 : sprinting ? 10.6 : 6.4) * inputMag;

        // Auto-follow camera when turning left/right or moving forward so aim stays side-front
        if (!aiming && manualLookTimer <= 0 && hasInput && moveZ >= -0.15) {
          if (Math.abs(moveX) > 0.08) {
            camYaw -= moveX * (moveZ > 0.25 ? 1.15 : 1.75) * dt;
          } else if (moveZ > 0.25) {
            let cDiff = (facingYaw + Math.PI) - camYaw;
            while (cDiff > Math.PI) cDiff -= TAU;
            while (cDiff < -Math.PI) cDiff += TAU;
            camYaw += cDiff * Math.min(1, dt * 3.0);
          }
        }

        // Camera forward flattened to XZ
        tmpForward.set(-Math.sin(camYaw), 0, -Math.cos(camYaw)).normalize();
        tmpRight.set(Math.cos(camYaw), 0, -Math.sin(camYaw)).normalize();
        tmpVec.set(0, 0, 0).addScaledVector(tmpForward, moveZ).addScaledVector(tmpRight, moveX);
        if (tmpVec.lengthSq() > 0.001) {
          tmpVec.normalize();
          const accel = onGround ? 14 : 5.5;
          velocity.x = damp(velocity.x, tmpVec.x * maxSpeed, accel, dt);
          velocity.z = damp(velocity.z, tmpVec.z * maxSpeed, accel, dt);

          if (!aiming && swingAnim < 0.2) {
            let targetYaw = Math.atan2(tmpVec.x, tmpVec.z);
            if (manualLookTimer <= 0 && moveZ >= -0.15) {
              // Keep hero angled side-front into turns rather than 90° sideways to the camera aim
              const camAimYaw = camYaw + Math.PI;
              const turnLead = -Math.atan2(moveX, Math.max(0.75, moveZ)) * 0.62;
              targetYaw = camAimYaw + turnLead;
            }
            let diff = targetYaw - facingYaw;
            while (diff > Math.PI) diff -= TAU;
            while (diff < -Math.PI) diff += TAU;
            facingYaw += diff * Math.min(1, dt * 12);
          }
        } else {
          const drag = onGround ? 11 : 2.5;
          velocity.x = damp(velocity.x, 0, drag, dt);
          velocity.z = damp(velocity.z, 0, drag, dt);
        }

        if (aiming) {
          const aimYaw = Math.atan2(-Math.sin(camYaw), -Math.cos(camYaw));
          let diff = aimYaw - facingYaw;
          while (diff > Math.PI) diff -= TAU;
          while (diff < -Math.PI) diff += TAU;
          facingYaw += diff * Math.min(1, dt * 16);
        }

        // Gravity & Vertical Integration
        velocity.y -= 20.5 * dt;
        hero.position.x += velocity.x * dt;
        hero.position.z += velocity.z * dt;
        hero.position.y += velocity.y * dt;

        // World boundary clamping (42m snowy valley radius)
        const radial = Math.hypot(hero.position.x, hero.position.z);
        if (radial > 42) {
          hero.position.x = (hero.position.x / radial) * 42;
          hero.position.z = (hero.position.z / radial) * 42;
        }

        // Smooth circle obstacle sliding
        for (const ob of OBSTACLES) {
          const dx = hero.position.x - ob.x;
          const dz = hero.position.z - ob.z;
          const dist = Math.hypot(dx, dz);
          const minR = ob.r + 0.45;
          if (dist < minR && dist > 0.001) {
            hero.position.x = ob.x + (dx / dist) * minR;
            hero.position.z = ob.z + (dz / dist) * minR;
          }
        }

        const groundY = surfaceY(hero.position.x, hero.position.z);
        if (hero.position.y <= groundY) {
          if (!onGround && velocity.y < -4) spawnSnowPuff(hero.position, 6);
          hero.position.y = groundY;
          velocity.y = 0;
          onGround = true;
          jumpsLeft = 2;
        }

        moveSpeed = Math.hypot(velocity.x, velocity.z);

        // Rhythmic snow footsteps & puffs
        if (onGround && moveSpeed > 1.2) {
          footstepTimer -= dt * (moveSpeed > 7.5 ? 1.55 : 1.0);
          if (footstepTimer <= 0) {
            footstepTimer = 0.36;
            spawnSnowPuff(hero.position, moveSpeed > 7.5 ? 3 : 2);
            audio?.play('step');
          }
        }
      }

      // --- GTA Third-Person Spring-Arm Camera (side-front over-the-shoulder aim) ---
      if (camera) {
        const camDist = aiming
          ? 3.25
          : activeRide?.id === 'carousel'
            ? 5.2
            : activeRide
              ? 6.6
              : 5.9 + clamp(moveSpeed * 0.08, 0, 0.9);
        const sideOffset = aiming ? 0.92 : activeRide ? 0.68 : 0.72;
        const heightOffset = aiming ? 1.72 : activeRide?.id === 'carousel' ? 1.68 : 2.12;

        const rightX = Math.cos(camYaw) * sideOffset;
        const rightZ = -Math.sin(camYaw) * sideOffset;

        const targetX = hero.position.x + rightX;
        const targetY = hero.position.y + heightOffset;
        const targetZ = hero.position.z + rightZ;

        const desiredX = targetX + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
        const desiredZ = targetZ + Math.cos(camYaw) * Math.cos(camPitch) * camDist;
        let desiredY = targetY + Math.sin(camPitch) * camDist;
        desiredY = Math.max(surfaceY(desiredX, desiredZ) + 0.65, desiredY);

        smoothCamPos.x = damp(smoothCamPos.x, desiredX, 14, rawDt);
        smoothCamPos.y = damp(smoothCamPos.y, desiredY, 14, rawDt);
        smoothCamPos.z = damp(smoothCamPos.z, desiredZ, 14, rawDt);

        smoothCamTarget.x = damp(smoothCamTarget.x, targetX - Math.sin(camYaw) * 2.4, 18, rawDt);
        smoothCamTarget.y = damp(smoothCamTarget.y, targetY - Math.sin(camPitch) * 1.4, 18, rawDt);
        smoothCamTarget.z = damp(smoothCamTarget.z, targetZ - Math.cos(camYaw) * 2.4, 18, rawDt);

        const shakeX = cameraShake > 0 ? (Math.random() - 0.5) * cameraShake * 0.42 : 0;
        const shakeY = cameraShake > 0 ? (Math.random() - 0.5) * cameraShake * 0.42 : 0;
        camera.position.set(smoothCamPos.x + shakeX, smoothCamPos.y + shakeY, smoothCamPos.z);
        camera.lookAt(smoothCamTarget);

        const targetFov = aiming ? 35 : (keys.shift && moveSpeed > 7 ? 50 : 45);
        camera.fov = damp(camera.fov, targetFov, 9, rawDt);
        camera.updateProjectionMatrix();
      }
    } else {
      // Idle heroic stance at the plaza when in panoramic showcase mode
      hero.position.y = surfaceY(hero.position.x, hero.position.z);
      facingYaw = damp(facingYaw, Math.atan2(-hero.position.x, -hero.position.z), 3, dt);
    }

    // --- Procedural Character Animation ---
    hero.rotation.y = facingYaw;
    const runPhase = simT * (moveSpeed > 7.5 ? 12.5 : 8.5);
    const stride = clamp(moveSpeed / 7.5, 0, 1.15);

    if (onGround) {
      legL.rotation.x = Math.sin(runPhase) * 0.68 * stride;
      legR.rotation.x = -Math.sin(runPhase) * 0.68 * stride;
      rig.position.y = Math.abs(Math.cos(runPhase)) * 0.065 * stride + Math.sin(simT * 2.4) * 0.015 * (1 - stride);
    } else {
      legL.rotation.x = -0.35;
      legR.rotation.x = 0.25;
      rig.position.y = 0;
    }

    // Cloak billows dramatically when sprinting or jumping
    capePivot.rotation.x = 0.14 + stride * 0.42 + (!onGround ? 0.35 : 0) + Math.sin(simT * 4.2) * 0.06;
    torso.rotation.x = stride * 0.12;
    torso.rotation.y = swingAnim > 0 ? Math.sin(swingAnim * Math.PI) * (comboStep === 2 ? -0.95 : 0.95) : 0;
    headPivot.rotation.y = -torso.rotation.y * 0.45 + Math.sin(simT * 1.1) * 0.06 * (1 - stride);
    {
      const bp = simT % 4.1;
      const open = bp < 0.14 ? Math.abs(bp - 0.07) / 0.07 : 1;
      heroEyes[0].scale.y = heroEyes[1].scale.y = Math.max(0.1, open);
    }

    // Weapon-specific arm poses & combat swings
    const w = getWeapon();
    armL.shoulder.rotation.x = -Math.sin(runPhase) * 0.55 * stride + (aiming ? -0.55 : 0);
    armL.elbow.rotation.x = aiming ? -0.75 : -0.25;

    if (w.id === 'frostblade') {
      const swingPitch = swingAnim > 0 ? -1.75 + (1 - swingAnim) * 2.5 : -0.78 - stride * 0.22;
      const swingYaw = swingAnim > 0 ? (comboStep === 2 ? 0.95 : -0.95) * Math.sin(swingAnim * Math.PI) : 0.18;
      armR.shoulder.rotation.set(swingPitch + equipAnim * 0.7, swingYaw, -0.2);
      armR.elbow.rotation.x = -0.35;
    } else if (w.id === 'fireworkrpg') {
      // Classic GTA horizontal over-the-shoulder rocket launcher stance!
      armR.shoulder.rotation.set(-1.54 - recoilAnim * 0.22 + equipAnim * 0.5, 0, -0.06);
      armR.elbow.rotation.x = -0.04;
      armL.shoulder.rotation.set(-1.18, 0.42, 0.24);
      armL.elbow.rotation.x = -0.52;
    } else if (w.id === 'starstaff') {
      armR.shoulder.rotation.set(-0.98 - recoilAnim * 0.35 + equipAnim * 0.55, 0, -0.14);
      armR.elbow.rotation.x = -0.28;
    } else {
      // Snowblaster carbine stance pointing dead forward
      armR.shoulder.rotation.set((aiming ? -1.52 : -1.34) - recoilAnim * 0.22 + equipAnim * 0.5, 0, -0.06);
      armR.elbow.rotation.x = aiming ? -0.06 : -0.2;
    }

    // --- Update Projectiles & Homing/Collisions ---
    for (let i = projectiles.length - 1; i >= 0; i -= 1) {
      const p = projectiles[i];
      p.life += dt;

      // Gentle homing for Aurora Starstaff orbs
      if (p.type === 'starstaff') {
        let nearest = null;
        let bestD = 16;
        for (const e of enemies) {
          if (!e.alive) continue;
          const d = e.group.position.distanceTo(p.mesh.position);
          if (d < bestD) { bestD = d; nearest = e; }
        }
        if (nearest) {
          tmpVec2.copy(nearest.group.position).add(new THREE.Vector3(0, 1.4, 0)).sub(p.mesh.position).normalize();
          p.vel.lerp(tmpVec2.multiplyScalar(26), clamp(dt * 5.2, 0, 1));
        }
      } else if (p.type === 'snowblaster') {
        p.vel.y -= 5.5 * dt;
      }

      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.lookAt(p.mesh.position.clone().add(p.vel));
      if (p.type === 'fireworkrpg' || p.type === 'starstaff') {
        p.sparkAccum += dt;
        if (p.sparkAccum >= 0.03) {
          p.sparkAccum = 0;
          spawnImpactBurst(p.mesh.position, p.colorHex, 2, 1.8);
        }
      }

      let exploded = p.life >= p.maxLife || p.mesh.position.y <= surfaceY(p.mesh.position.x, p.mesh.position.z);

      // Enemy hit check
      if (!exploded) {
        for (const e of enemies) {
          if (!e.alive) continue;
          tmpVec2.copy(e.group.position).add(new THREE.Vector3(0, 1.35, 0));
          if (tmpVec2.distanceTo(p.mesh.position) < 1.15) {
            damageEnemy(e, p.damage, p.mesh.position.clone(), p.vel.clone().setY(0).normalize(), simT);
            exploded = true;
            break;
          }
        }
      }
      // Crystal hit check
      if (!exploded) {
        for (const c of crystals) {
          if (!c.alive) continue;
          if (c.group.position.distanceTo(p.mesh.position) < 1.25) {
            shatterCrystal(c, simT);
            exploded = true;
            break;
          }
        }
      }

      if (exploded) {
        const hitPos = p.mesh.position.clone();
        if (p.type === 'fireworkrpg') {
          fireworks?.burstAt(simT, hitPos, 0xffd77e, 0.95);
          fireworks?.burstAt(simT + 0.08, hitPos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xff8da6, 0.72);
          magicShow?.cast('release', simT, hitPos);
          audio?.play('firework');
          cameraShake = Math.max(cameraShake, 0.36);
          // Splash damage to nearby golems & crystals!
          enemies.forEach((e) => {
            if (!e.alive) return;
            const d = e.group.position.distanceTo(hitPos);
            if (d < 6.2) {
              damageEnemy(e, 75, e.group.position.clone().add(new THREE.Vector3(0, 1.2, 0)), e.group.position.clone().sub(hitPos).setY(0).normalize(), simT);
            }
          });
          crystals.forEach((c) => {
            if (c.alive && c.group.position.distanceTo(hitPos) < 6.0) shatterCrystal(c, simT);
          });
        } else {
          spawnImpactBurst(hitPos, p.colorHex, p.type === 'starstaff' ? 16 : 9, 4.8);
          if (p.type === 'starstaff') fireworks?.burstAt(simT, hitPos, 0xffd77e, 0.32);
        }
        root.remove(p.mesh);
        p.mesh.material.dispose();
        projectiles.splice(i, 1);
      }
    }

    // --- Update Roaming Frost Golems ---
    enemies.forEach((e) => {
      if (!e.alive) {
        if (simT >= e.respawnAt) {
          e.alive = true;
          e.hp = e.maxHp;
          e.hpBg.visible = false;
          e.group.visible = true;
          e.group.position.set(e.home.x, surfaceY(e.home.x, e.home.z), e.home.z);
          e.vel.set(0, 0, 0);
        }
        return;
      }
      // Patrol gently in an organic figure-8 around home point
      const px = e.home.x + Math.sin(simT * 0.45 + e.phase) * 3.8 * motionScale;
      const pz = e.home.z + Math.cos(simT * 0.38 + e.phase) * 3.4 * motionScale;
      e.vel.x = damp(e.vel.x, 0, 5.5, dt);
      e.vel.z = damp(e.vel.z, 0, 5.5, dt);
      e.vel.y = Math.max(-12, e.vel.y - 18 * dt);

      const nextX = damp(e.group.position.x, px, 1.2, dt) + e.vel.x * dt;
      const nextZ = damp(e.group.position.z, pz, 1.2, dt) + e.vel.z * dt;
      const gY = surfaceY(nextX, nextZ);
      let nextY = e.group.position.y + e.vel.y * dt;
      if (nextY <= gY) {
        nextY = gY;
        e.vel.y = 0;
      }
      e.group.rotation.y = Math.atan2(nextX - e.group.position.x, nextZ - e.group.position.z);
      e.group.position.set(nextX, nextY, nextZ);
      e.armL.rotation.x = Math.sin(simT * 3.2 + e.phase) * 0.35;
      e.armR.rotation.x = -Math.sin(simT * 3.2 + e.phase) * 0.35;

      if (e.hitFlash > 0) {
        e.hitFlash = Math.max(0, e.hitFlash - dt * 5.5);
        e.material.emissive.setHex(e.hitFlash > 0.1 ? 0x7ceeff : 0x183c5c);
        e.material.emissiveIntensity = 0.25 + e.hitFlash * 1.4;
      }
      if (e.hpBg.visible && camera) {
        e.hpBg.lookAt(camera.position);
      }
    });

    // --- Update Destructible Frost Crystals ---
    crystals.forEach((c) => {
      if (!c.alive) {
        if (simT >= c.respawnAt) {
          c.alive = true;
          c.group.visible = true;
        }
        return;
      }
      c.group.rotation.y = simT * 0.55 + c.phase;
    });

    // --- Update Sparks & Snow Puffs ---
    for (let i = impactSparks.length - 1; i >= 0; i -= 1) {
      const s = impactSparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        root.remove(s.mesh);
        s.mesh.material.dispose();
        impactSparks.splice(i, 1);
        continue;
      }
      s.vel.y -= 12 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      const t = 1 - s.life / s.maxLife;
      s.mesh.scale.setScalar(t);
      s.mesh.material.opacity = t;
    }

    for (let i = snowPuffs.length - 1; i >= 0; i -= 1) {
      const sf = snowPuffs[i];
      sf.life += dt;
      if (sf.life >= sf.maxLife) {
        root.remove(sf.mesh);
        sf.mesh.material.dispose();
        snowPuffs.splice(i, 1);
        continue;
      }
      sf.vel.y -= 4.2 * dt;
      sf.mesh.position.addScaledVector(sf.vel, dt);
      const p = sf.life / sf.maxLife;
      sf.mesh.scale.setScalar(0.8 + p * 1.3);
      sf.mesh.material.opacity = (1 - p) * 0.45;
    }
  }

  // =========================================================================
  // 8. LIVE GTA-STYLE CANVAS 2D MINIMAP RADAR RENDERER
  // =========================================================================
  function renderRadar(canvas, gifts = [], collectedGifts = new Set()) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const radius = Math.min(cx, cy) - 4;
    const worldRange = 36;
    const scale = radius / worldRange;

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TAU);
    ctx.clip();

    // Smoked obsidian alpine terrain backdrop
    const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius);
    bg.addColorStop(0, 'rgba(14, 24, 42, 0.92)');
    bg.addColorStop(1, 'rgba(5, 10, 20, 0.96)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Rotate map relative to GTA camera yaw so "Up" is always where you're looking!
    ctx.translate(cx, cy);
    ctx.rotate(camYaw);

    const toMap = (wx, wz) => [
      (wx - hero.position.x) * scale,
      (wz - hero.position.z) * scale,
    ];

    // Mirror Ice Lake ring
    const [tx, tz] = toMap(0, 0);
    ctx.beginPath();
    ctx.arc(tx, tz, 12.2 * scale, 0, TAU);
    ctx.fillStyle = 'rgba(72, 168, 224, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 220, 255, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Train circular track
    ctx.beginPath();
    ctx.arc(tx, tz, 15.6 * scale, 0, TAU);
    ctx.strokeStyle = 'rgba(235, 206, 150, 0.24)';
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Landmarks
    LANDMARK_POINTS.forEach((lm) => {
      const [lx, lz] = toMap(lm.x, lm.z);
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.arc(lx, lz, lm.id === 'tree' || lm.id === 'palace' ? 3.5 : 2.3, 0, TAU);
      ctx.fill();
    });

    // Uncollected Gifts (gold diamond blips)
    gifts.forEach((gift, idx) => {
      if (collectedGifts.has(idx)) return;
      const [gx, gz] = toMap(gift.position.x, gift.position.z);
      ctx.fillStyle = '#ffdf85';
      ctx.beginPath();
      ctx.moveTo(gx, gz - 3.6);
      ctx.lineTo(gx + 3.2, gz);
      ctx.lineTo(gx, gz + 3.6);
      ctx.lineTo(gx - 3.2, gz);
      ctx.closePath();
      ctx.fill();
    });

    // Active Frost Golems (glowing ice-cyan blips)
    enemies.forEach((e) => {
      if (!e.alive) return;
      const [ex, ez] = toMap(e.group.position.x, e.group.position.z);
      ctx.fillStyle = '#7ceeff';
      ctx.beginPath();
      ctx.arc(ex, ez, 3.0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    });

    ctx.restore();

    // Subtle radar crosshair & North marker
    ctx.strokeStyle = 'rgba(235, 206, 150, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.55, 0, TAU);
    ctx.stroke();

    const northAng = -Math.PI / 2 + camYaw;
    const nx = cx + Math.cos(northAng) * (radius - 9);
    const ny = cy + Math.sin(northAng) * (radius - 9);
    ctx.fillStyle = '#f5d27a';
    ctx.font = '700 9px Manrope, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny);

    // Center Player Chevron Arrow (pointing up = camera look direction)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#fff5d8';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.8, 5);
    ctx.lineTo(0, 2.4);
    ctx.lineTo(-4.8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7a1426';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  return {
    hero,
    WEAPONS,
    isExploreActive: () => exploreActive,
    isAiming: () => aiming,
    isWeaponWheelOpen: () => weaponWheelOpen,
    setExploreActive,
    setAiming(v) { aiming = Boolean(v) && exploreActive; },
    setWeaponWheelOpen(v) { weaponWheelOpen = Boolean(v) && exploreActive; },
    setWeapon,
    cycleWeapon(dir) { setWeapon(activeWeaponIdx + dir); },
    getWeapon,
    getWeaponIndex: () => activeWeaponIdx,
    getStats: () => ({ score, combo, stars, stamina: Math.round(stamina), weapon: getWeapon() }),
    setKey(k, down) {
      if (k in keys) keys[k] = down;
    },
    setAnalogMove(x, z) {
      analogMove.x = clamp(x, -1, 1);
      analogMove.z = clamp(z, -1, 1);
    },
    clearKeys() {
      keys.w = keys.a = keys.s = keys.d = keys.shift = false;
      analogMove.x = 0;
      analogMove.z = 0;
    },
    boardRide,
    exitRide,
    isRiding: () => Boolean(activeRide),
    addLookDelta,
    jump,
    attack,
    getNearestInteractable,
    boostStamina(amount = 35) {
      stamina = Math.min(100, stamina + amount);
    },
    update,
    renderRadar,
  };
}
