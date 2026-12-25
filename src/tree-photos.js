import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DURATION, TAU, damp, makeGlowTexture } from './utils.js';
import { treeRadiusAt } from './tree.js';

const MAX_FRAMES = 10;
const FRAME_ASPECT = 3 / 4;
const GALLERY_CENTER_ANGLE = 0.88;
const GALLERY_RADIUS = 7.2;
const GALLERY_HEIGHT = 4.65;
const HEART_CENTER = new THREE.Vector3(0, 6.25, 8.2);

// Classical parametric heart curve helper (t in [0, TAU])
function sampleHeartPoint(t, scaleX = 0.355, scaleY = 0.295, z = 0) {
  const s = Math.sin(t);
  const x = 16 * s * s * s * scaleX;
  const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * scaleY;
  return new THREE.Vector3(x, y + 0.35, z);
}

// 8-frame hero 3D Heart Wall slots (plus 2 inner wing slots for user uploads), zero overlap, crystal-clear
const HEART_SLOTS = [
  { x: -2.25, y: 2.25, z: 0.22, yaw: 0.14, roll: 0.04, scale: 1.26 },
  { x: 2.25, y: 2.25, z: 0.22, yaw: -0.14, roll: -0.04, scale: 1.26 },
  { x: 0.0, y: 1.18, z: 0.56, yaw: 0.0, roll: 0.0, scale: 1.38 },
  { x: -4.15, y: 0.55, z: -0.22, yaw: 0.24, roll: 0.05, scale: 1.24 },
  { x: 4.15, y: 0.55, z: -0.22, yaw: -0.24, roll: -0.05, scale: 1.24 },
  { x: -2.45, y: -1.35, z: 0.14, yaw: 0.16, roll: -0.04, scale: 1.26 },
  { x: 2.45, y: -1.35, z: 0.14, yaw: -0.16, roll: 0.04, scale: 1.26 },
  { x: 0.0, y: -2.58, z: 0.38, yaw: 0.0, roll: 0.0, scale: 1.32 },
  { x: -1.35, y: -0.15, z: -0.34, yaw: 0.08, roll: 0.02, scale: 1.05 },
  { x: 1.35, y: -0.15, z: -0.34, yaw: -0.08, roll: -0.02, scale: 1.05 },
];

function coverTexture(texture, aspect = FRAME_ASPECT) {
  const image = texture.image;
  if (!image?.width || !image?.height) return;
  const imageAspect = image.width / image.height;
  texture.repeat.set(1, 1);
  texture.offset.set(0, 0);
  if (imageAspect > aspect) {
    texture.repeat.x = aspect / imageAspect;
    texture.offset.x = (1 - texture.repeat.x) / 2;
  } else {
    texture.repeat.y = imageAspect / aspect;
    // Slight upper-center framing bias (UV y=1 is top) so vertical portraits look balanced and never cut off heads
    texture.offset.y = (1 - texture.repeat.y) * 0.62;
  }
  texture.needsUpdate = true;
}

export function createTreePhotos(scene, initialItems, { onTextureLoad, textures, maxAnisotropy = 16 } = {}) {
  const root = new THREE.Group();
  root.name = 'Christmas Tree & Sky Gallery';
  root.visible = false;
  scene.add(root);
  const loader = new THREE.TextureLoader();
  const frames = [];

  const frameGeometry = new RoundedBoxGeometry(1, 1, 0.095, 3, 0.022);
  const matGeometry = new THREE.BoxGeometry(1, 1, 0.035);
  const photoGeometry = new THREE.PlaneGeometry(1, 1);
  const glassGeometry = new THREE.PlaneGeometry(1, 1);
  const lampBarGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.46, 8);
  lampBarGeo.rotateZ(Math.PI / 2);

  const goldMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xdab460,
    metalness: 0.9,
    roughness: 0.24,
    roughnessMap: textures?.metalRoughness || null,
    bumpMap: textures?.metalBump || null,
    bumpScale: 0.014,
    clearcoat: 0.65,
    emissive: 0x5c3a0e,
    emissiveIntensity: 0.16,
  });
  const matMaterial = new THREE.MeshStandardMaterial({
    color: 0xd6cdc0,
    roughness: 0.92,
    metalness: 0.02,
    bumpMap: textures?.fabricBump || null,
    bumpScale: 0.012,
  });
  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.04,
    metalness: 0.04,
    transparent: true,
    opacity: 0.045,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    depthWrite: false,
  });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c6,
    emissive: 0xffbe54,
    emissiveIntensity: 0.92,
    toneMapped: false,
  });
  const cordMaterial = new THREE.LineBasicMaterial({ color: 0xe6c874, transparent: true, opacity: 0.8 });
  const pinGeometry = new THREE.SphereGeometry(0.054, 12, 10);
  const haloTexture = makeGlowTexture();

  // Soft warm spotlight illuminating the front-center stage photo in 3D Orbital Gallery mode
  const stageLight = new THREE.PointLight(0xffd994, 0, 14, 1.6);
  stageLight.userData.perf = 'fx';
  stageLight.position.set(
    Math.cos(GALLERY_CENTER_ANGLE) * (GALLERY_RADIUS + 2.4),
    GALLERY_HEIGHT + 1.4,
    Math.sin(GALLERY_CENTER_ANGLE) * (GALLERY_RADIUS + 2.4),
  );
  root.add(stageLight);

  // ========== 3D Photo Heart Wall Dedicated VFX Rig (positioned cleanly behind photos for 100% clarity) ==========
  const heartVfx = new THREE.Group();
  heartVfx.position.copy(HEART_CENTER);
  heartVfx.visible = false;
  root.add(heartVfx);

  // 1. Outer & Inner Luminous Rose-Gold 3D Parametric Heart Ribbons
  const outerHeartPts = [];
  const innerHeartPts = [];
  for (let i = 0; i <= 128; i += 1) {
    const t = (i / 128) * TAU;
    outerHeartPts.push(sampleHeartPoint(t, 0.365, 0.31, -0.58));
    innerHeartPts.push(sampleHeartPoint(t, 0.318, 0.268, -0.72));
  }
  const outerHeartMat = new THREE.MeshStandardMaterial({
    color: 0xffd2b8,
    emissive: 0xff7aa8,
    emissiveIntensity: 2.1,
    roughness: 0.2,
    metalness: 0.4,
    transparent: true,
    opacity: 0,
    toneMapped: false,
  });
  const innerHeartMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c8,
    emissive: 0xffc864,
    emissiveIntensity: 1.7,
    roughness: 0.25,
    metalness: 0.5,
    transparent: true,
    opacity: 0,
    toneMapped: false,
  });
  const outerHeartRibbon = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outerHeartPts, true), 160, 0.055, 8, true),
    outerHeartMat,
  );
  const innerHeartRibbon = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(innerHeartPts, true), 140, 0.028, 6, true),
    innerHeartMat,
  );
  heartVfx.add(outerHeartRibbon, innerHeartRibbon);

  // 2. 1,600 Orbiting Rose-Gold, Champagne & Diamond-Cyan Heart Stardust Particles
  const heartSparkCount = 1600;
  const heartSparkPos = new Float32Array(heartSparkCount * 3);
  const heartSparkSeeds = new Float32Array(heartSparkCount * 4);
  for (let i = 0; i < heartSparkCount; i += 1) {
    heartSparkSeeds[i * 4] = i / heartSparkCount; // parametric t around heart
    heartSparkSeeds[i * 4 + 1] = ((i * 73.137) % 1); // radial spread
    heartSparkSeeds[i * 4 + 2] = ((i * 31.719) % 1); // twinkle / palette
    heartSparkSeeds[i * 4 + 3] = ((i * 19.373) % 1); // drift / ember layer
  }
  const heartSparkGeo = new THREE.BufferGeometry();
  heartSparkGeo.setAttribute('position', new THREE.BufferAttribute(heartSparkPos, 3));
  heartSparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(heartSparkSeeds, 4));
  const heartSparkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uBeat: { value: 0 },
      uPixelRatio: { value: 1 },
    },
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime, uMorph, uBeat, uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vGlint;
      void main() {
        float isEmber = step(0.76, aSeed.w);
        float t = fract(aSeed.x + uTime * (0.028 + aSeed.y * 0.022) * (1.0 - isEmber * 0.6)) * 6.2831853;
        float s = sin(t);
        float hx = 16.0 * s * s * s * 0.365;
        float hy = (13.0 * cos(t) - 5.0 * cos(2.0 * t) - 2.0 * cos(3.0 * t) - cos(4.0 * t)) * 0.31 + 0.35;
        float radial = 0.88 + aSeed.y * 0.30 + isEmber * 0.25;
        float beatScale = 1.0 + uBeat * 0.045;
        vec3 p = vec3(hx * radial * beatScale, hy * radial * beatScale, -0.68 - aSeed.y * 0.65);
        // Gentle rising enchanted embers in outer aura
        p.y += isEmber * (fract(aSeed.w * 7.3 + uTime * 0.14) - 0.35) * 3.2;
        p.x += sin(uTime * 1.4 + aSeed.x * 24.0) * (0.14 + isEmber * 0.28);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.52 + 0.48 * sin(uTime * (2.6 + aSeed.z * 3.8) + aSeed.x * 40.0);
        float sparkle = pow(max(0.0, sin(uTime * 1.9 + aSeed.z * 28.0)), 6.0);
        vGlint = aSeed.z;
        vAlpha = uMorph * (tw * 0.72 + sparkle * 0.55) * (1.0 - isEmber * 0.28);
        vec3 cRose = vec3(1.0, 0.54, 0.74);
        vec3 cGold = vec3(1.0, 0.84, 0.46);
        vec3 cIce = vec3(0.74, 0.94, 1.0);
        vColor = mix(cRose, cGold, smoothstep(0.15, 0.75, aSeed.z));
        vColor = mix(vColor, cIce, step(0.86, aSeed.z));
        float sz = (2.8 + aSeed.y * 5.2 + sparkle * 5.5) * (1.0 + uBeat * 0.18);
        gl_PointSize = clamp(sz * uPixelRatio * (18.0 / max(2.0, -mv.z)), 1.5, 24.0);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      varying float vGlint;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float core = exp(-d * d * 20.0) * 0.85;
        float gx = exp(-abs(p.y) * 28.0) * exp(-abs(p.x) * 6.5);
        float gy = exp(-abs(p.x) * 28.0) * exp(-abs(p.y) * 6.5);
        float star = (gx + gy) * smoothstep(0.45, 0.92, vGlint) * 0.85;
        float a = (core + star) * vAlpha * smoothstep(0.5, 0.22, d);
        if (a < 0.005) discard;
        gl_FragColor = vec4(vColor * (1.25 + star * 0.8), a);
      }
    `,
  });
  const heartSparks = new THREE.Points(heartSparkGeo, heartSparkMat);
  heartSparks.frustumCulled = false;
  heartVfx.add(heartSparks);

  // 3. Soft Rose-Gold Volumetric Backdrop Halo behind the Heart Wall
  const heartHaloMat = new THREE.SpriteMaterial({
    map: haloTexture,
    color: 0xff8ab4,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const heartHalo = new THREE.Sprite(heartHaloMat);
  heartHalo.position.set(0, 0.2, -1.35);
  heartHalo.scale.set(14.5, 11.8, 1);
  heartVfx.add(heartHalo);

  // 4. Gentle Rose-Champagne Rim Accent Light on the Heart Wall
  const heartLight = new THREE.PointLight(0xffc2d4, 0, 16, 1.7);
  heartLight.userData.perf = 'fx';
  heartLight.position.set(0, 0.8, 3.2);
  heartVfx.add(heartLight);

  const tempTarget = new THREE.Vector3();
  const treePos = new THREE.Vector3();
  const galleryPos = new THREE.Vector3();
  const galleryQuat = new THREE.Quaternion();
  const heartPos = new THREE.Vector3();
  const heartQuat = new THREE.Quaternion();
  const heartEuler = new THREE.Euler();
  const lookDummy = new THREE.Object3D();

  let items = [];
  let hoveredId = null;
  let selectedId = null;
  let preferredId = null;
  let galleryMode = false;
  let galleryMorph = 0;
  let heartWallMode = false;
  let heartWallMorph = 0;
  let focusSlot = 0;
  let focusSlotSmooth = 0;

  const layout = [
    [-0.78, 3.3], [0, 3.08], [0.78, 3.3],
    [-0.58, 5.28], [0.58, 5.28],
    [-0.36, 7.08], [0.36, 7.08], [0, 8.55],
    [-0.82, 5.15], [0.82, 5.15],
  ];

  for (let index = 0; index < MAX_FRAMES; index += 1) {
    const group = new THREE.Group();
    const [offset, y] = layout[index];
    const angle = GALLERY_CENTER_ANGLE + offset;
    const radius = treeRadiusAt(y) + 0.38;
    const radial = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const base = radial.clone().multiplyScalar(radius);
    base.y = y;
    group.position.copy(base);
    tempTarget.copy(base).add(radial);
    group.lookAt(tempTarget);
    group.rotateX(-0.055);

    const outer = new THREE.Mesh(frameGeometry, goldMaterial.clone());
    outer.scale.set(1.06, 1.38, 0.78);
    outer.castShadow = true;

    const mat = new THREE.Mesh(matGeometry, matMaterial);
    mat.scale.set(0.95, 1.25, 0.74);
    mat.position.z = 0.052;

    const photoMaterial = new THREE.MeshBasicMaterial({ color: 0xededed, toneMapped: true });
    const photo = new THREE.Mesh(photoGeometry, photoMaterial);
    photo.visible = false;
    photo.scale.set(0.86, 1.147, 1);
    photo.position.z = 0.071;

    const glass = new THREE.Mesh(glassGeometry, glassMaterial);
    glass.scale.set(0.86, 1.147, 1);
    glass.position.z = 0.075;

    const lampBar = new THREE.Mesh(lampBarGeo, lampGlowMat);
    lampBar.position.set(0, 0.72, 0.09);

    const cordGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.18, 0.56, -0.01),
      new THREE.Vector3(0, 0.88, -0.19),
      new THREE.Vector3(0.18, 0.56, -0.01),
    ]);
    const cord = new THREE.Line(cordGeometry, cordMaterial);
    const pin = new THREE.Mesh(pinGeometry, goldMaterial);
    pin.position.set(0, 0.88, -0.19);

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: haloTexture,
      color: 0xffd888,
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    halo.position.z = -0.14;
    halo.scale.set(1.75, 2.15, 1);

    group.add(outer, mat, photo, glass, lampBar, cord, pin, halo);
    group.userData = {
      interactive: 'photo',
      index,
      base,
      radial,
      baseQuaternion: group.quaternion.clone(),
      phase: index * 0.83,
      item: null,
      photo,
      outer,
      mat,
      glass,
      lampBar,
      cord,
      pin,
      halo,
      width: 0.96,
      height: 0.72,
      scale: 1,
      lift: 0,
      textureRequest: 0,
    };
    group.traverse((child) => { child.userData.interactive = 'photo'; child.userData.frameIndex = index; });
    group.visible = false;
    root.add(group);
    frames.push(group);
  }

  function assignPhoto(frame, item) {
    const data = frame.userData;
    data.textureRequest += 1;
    const request = data.textureRequest;
    data.item = item;
    data.photoId = item.id;
    frame.traverse((child) => { child.userData.photoId = item.id; });
    const oldTexture = data.photo.material.map;
    data.photo.visible = Boolean(oldTexture);
    loader.load(item.src, (texture) => {
      if (request !== data.textureRequest) { texture.dispose(); return; }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = maxAnisotropy;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = true;
      coverTexture(texture);
      data.photo.material.map = texture;
      data.photo.material.color.set(0xededed);
      data.photo.material.needsUpdate = true;
      data.photo.visible = true;
      if (oldTexture && oldTexture !== texture) oldTexture.dispose();
      onTextureLoad?.();
    }, undefined, () => {
      if (request === data.textureRequest) {
        data.photo.visible = Boolean(data.photo.material.map);
      }
    });
  }

  function setItems(nextItems) {
    if (nextItems[0]?.category === 'captures' && nextItems[0].id !== items[0]?.id) preferredId = nextItems[0].id;
    items = nextItems.slice(0, MAX_FRAMES);
    frames.forEach((frame, index) => {
      const item = items[index];
      frame.visible = Boolean(item);
      if (!item || frame.userData.item?.id === item.id) return;
      assignPhoto(frame, item);
    });
  }

  function syncFocusSlot(id) {
    const visibleIds = frames.filter((f) => f.visible).map((f) => f.userData.photoId);
    const idx = visibleIds.indexOf(id);
    if (idx >= 0) focusSlot = idx;
  }

  setItems(initialItems);

  return {
    frames,
    setItems,
    setGalleryMode(enabled) {
      galleryMode = Boolean(enabled);
      if (galleryMode) heartWallMode = false;
      if (galleryMode && selectedId) syncFocusSlot(selectedId);
    },
    setHeartWallMode(enabled) {
      heartWallMode = Boolean(enabled);
      if (heartWallMode) galleryMode = false;
    },
    isHeartWallMode: () => heartWallMode,
    setHovered(id) { hoveredId = id; },
    setSelected(id) {
      selectedId = id;
      if (id) {
        preferredId = id;
        syncFocusSlot(id);
      }
    },
    getFrame(id) { return frames.find((frame) => frame.visible && frame.userData.photoId === id); },
    getVisibleIds() { return frames.filter((frame) => frame.visible).map((frame) => frame.userData.photoId); },
    getHeartWallCameraView() {
      return {
        position: new THREE.Vector3(HEART_CENTER.x, HEART_CENTER.y - 0.15, HEART_CENTER.z + 13.6),
        target: new THREE.Vector3(HEART_CENTER.x, HEART_CENTER.y - 0.22, HEART_CENTER.z),
      };
    },
    getCameraView(camera, id = null) {
      const candidates = frames.filter((frame) => frame.visible);
      const targetId = id || preferredId || candidates[0]?.userData.photoId;
      if (targetId) syncFocusSlot(targetId);

      // Dedicated cinematic 3D Floating Orbital Gallery camera framing over the mirror lake
      const dirX = Math.cos(GALLERY_CENTER_ANGLE);
      const dirZ = Math.sin(GALLERY_CENTER_ANGLE);
      const stageDist = GALLERY_RADIUS + 1.15;
      return {
        id: targetId,
        position: new THREE.Vector3(dirX * (stageDist + 4.25), GALLERY_HEIGHT + 0.12, dirZ * (stageDist + 4.25)),
        target: new THREE.Vector3(dirX * stageDist, GALLERY_HEIGHT - 0.14, dirZ * stageDist),
      };
    },
    update(time, dt, { scatter = 0, wind = 0, pulse = 0, motionScale = 1, pixelRatio = 1 }) {
      root.visible = false;
      heartVfx.visible = false;
      frames.forEach((f) => { f.visible = false; });
      return;
      const cycle = (time * TAU) / DURATION;
      galleryMorph = damp(galleryMorph, galleryMode ? 1 : 0, 3.8, dt);
      heartWallMorph = damp(heartWallMorph, heartWallMode ? 1 : 0, 3.2, dt);

      // Living double-beat heartbeat pulse for the 3D Rose-Gold Heart Wall
      const hbPhase = (time * 1.15) % 1;
      const heartbeat = Math.exp(-Math.pow((hbPhase - 0.12) / 0.06, 2))
        + 0.65 * Math.exp(-Math.pow((hbPhase - 0.27) / 0.075, 2));

      heartVfx.visible = heartWallMorph > 0.01;
      if (heartVfx.visible) {
        const beatScale = 1 + heartbeat * 0.028 * motionScale;
        outerHeartRibbon.scale.setScalar(beatScale);
        innerHeartRibbon.scale.setScalar(1 + heartbeat * 0.018 * motionScale);
        outerHeartMat.opacity = heartWallMorph * (0.76 + heartbeat * 0.22);
        innerHeartMat.opacity = heartWallMorph * (0.58 + heartbeat * 0.2);
        heartSparkMat.uniforms.uTime.value = time;
        heartSparkMat.uniforms.uMorph.value = heartWallMorph;
        heartSparkMat.uniforms.uBeat.value = heartbeat * motionScale;
        heartSparkMat.uniforms.uPixelRatio.value = pixelRatio;
        heartHaloMat.opacity = heartWallMorph * (0.16 + heartbeat * 0.08 + pulse * 0.06);
        heartHalo.scale.set(14.5 * beatScale, 11.8 * beatScale, 1);
      }
      heartLight.intensity = damp(heartLight.intensity, heartWallMode ? 2.4 + heartbeat * 0.8 : 0, 4.0, dt);

      const visibleFrames = frames.filter((f) => f.visible);
      const count = Math.max(1, visibleFrames.length);
      // Shortest circular interpolation for focusSlotSmooth
      let diff = focusSlot - focusSlotSmooth;
      if (diff > count * 0.5) diff -= count;
      if (diff < -count * 0.5) diff += count;
      focusSlotSmooth += diff * (1 - Math.exp(-6.5 * dt));

      stageLight.intensity = damp(stageLight.intensity, galleryMode ? 3.2 : 0, 4.0, dt);

      let visIdx = 0;
      frames.forEach((frame, index) => {
        if (!frame.visible) return;
        const data = frame.userData;
        const isHovered = data.photoId === hoveredId;
        const isSelected = data.photoId === selectedId;
        const highlighted = isHovered || isSelected;
        const targetLift = isHovered ? 0.34 : isSelected ? 0.24 : 0;
        data.lift = damp(data.lift, targetLift, 7.5, dt);

        // 1. Classic Tree-mounted pose
        treePos.copy(data.base);
        treePos.addScaledVector(data.radial, scatter * (1.2 + (index % 3) * 0.32) + data.lift);
        treePos.y += Math.sin(cycle * 2 + data.phase) * 0.055 * motionScale + scatter * (0.24 + (index % 2) * 0.22);
        treePos.x += wind * 0.045 * (1 + index * 0.04);

        // 2. Floating 3D Orbital Cover-Flow Gallery pose above the mirror lake
        let rel = visIdx - focusSlotSmooth;
        while (rel > count * 0.5) rel -= count;
        while (rel < -count * 0.5) rel += count;
        const absRel = Math.abs(rel);
        const isCenter = Math.max(0, 1 - absRel * 1.15);

        const arcAngle = GALLERY_CENTER_ANGLE + rel * 0.42;
        const arcRadius = GALLERY_RADIUS + isCenter * 1.05 - Math.min(absRel, 2.5) * 0.25 + (isHovered ? 0.25 : 0);
        galleryPos.set(
          Math.cos(arcAngle) * arcRadius,
          GALLERY_HEIGHT + Math.sin(time * 1.45 + data.phase) * 0.09 * motionScale + isCenter * 0.22 - Math.min(absRel, 3) * 0.14,
          Math.sin(arcAngle) * arcRadius,
        );

        lookDummy.position.copy(galleryPos);
        // Face outward along the orbital arc, gently angled toward the viewer
        tempTarget.set(
          galleryPos.x + Math.cos(arcAngle) * 4.0,
          galleryPos.y - 0.06,
          galleryPos.z + Math.sin(arcAngle) * 4.0,
        );
        lookDummy.lookAt(tempTarget);
        galleryQuat.copy(lookDummy.quaternion);

        // 3. Hero 3D Rose-Gold Heart Wall pose
        const slot = HEART_SLOTS[visIdx % HEART_SLOTS.length];
        const hbScale = 1 + heartbeat * 0.016 * motionScale;
        heartPos.set(
          HEART_CENTER.x + slot.x * hbScale,
          HEART_CENTER.y + slot.y * hbScale + Math.sin(time * 1.35 + data.phase) * 0.06 * motionScale,
          HEART_CENTER.z + slot.z + (isHovered ? 0.55 : isSelected ? 0.24 : 0),
        );
        heartEuler.set(
          Math.sin(time * 0.9 + data.phase) * 0.025 * motionScale,
          slot.yaw + Math.sin(time * 0.7 + data.phase) * 0.03 * motionScale,
          slot.roll * (1 - (isHovered ? 0.6 : 0)),
        );
        heartQuat.setFromEuler(heartEuler);

        // Blend smoothly: Tree -> Gallery -> Heart Wall
        frame.position.lerpVectors(treePos, galleryPos, galleryMorph);
        frame.quaternion.slerpQuaternions(data.baseQuaternion, galleryQuat, galleryMorph);
        if (heartWallMorph > 0.001) {
          frame.position.lerp(heartPos, heartWallMorph);
          frame.quaternion.slerp(heartQuat, heartWallMorph);
        }

        const freeMorph = Math.max(galleryMorph, heartWallMorph);
        if (freeMorph < 0.65) {
          const swayWeight = 1 - freeMorph;
          frame.rotateZ((Math.sin(cycle * 3 + data.phase) * 0.028 * motionScale + wind * 0.012) * swayWeight);
          frame.rotateY((Math.sin(cycle * 2 + data.phase) * 0.036 * motionScale + scatter * (index % 2 ? 0.22 : -0.22)) * swayWeight);
        }

        // Hide tree hanging cords/pins when floating in orbital gallery or heart wall mode
        const showCords = freeMorph < 0.25;
        data.cord.visible = showCords;
        data.pin.visible = showCords;

        const galleryScale = 0.86 + isCenter * 0.72 + (isHovered ? 0.10 : 0);
        const heartScale = slot.scale * (isHovered ? 1.14 : 1.0);
        const treeScale = isHovered ? 0.84 : isSelected ? 0.78 : 0.62;
        const baseTargetScale = treeScale + (galleryScale - treeScale) * galleryMorph;
        const targetScale = baseTargetScale + (heartScale - baseTargetScale) * heartWallMorph;
        data.scale = damp(data.scale, targetScale, 8.5, dt);
        frame.scale.setScalar(data.scale * (1 + pulse * 0.025));

        // Crystal-clear photo brightness (all 8 frames crisp & well-lit on Heart Wall, zero bloom bleed)
        const galleryShade = 0.68 + isCenter * 0.28 + (isHovered ? 0.06 : 0);
        const heartShade = isHovered ? 1.0 : 0.94;
        const treeShade = isHovered ? 0.96 : 0.88;
        const baseShade = treeShade + (galleryShade - treeShade) * galleryMorph;
        const shade = Math.min(1.0, baseShade + (heartShade - baseShade) * heartWallMorph);
        data.photo.material.color.setRGB(shade, shade, shade);

        data.outer.material.emissiveIntensity = (highlighted || isCenter > 0.65)
          ? 0.22
          : 0.10 + pulse * 0.08 + galleryMorph * 0.06 + heartWallMorph * (0.10 + heartbeat * 0.06);
        data.halo.material.opacity = (highlighted || isCenter > 0.65)
          ? 0.10
          : 0.025 + pulse * 0.04 + galleryMorph * 0.03 + heartWallMorph * (0.04 + heartbeat * 0.03);

        visIdx += 1;
      });
    },
    reset() {
      root.visible = false;
      hoveredId = null;
      selectedId = null;
      galleryMode = false;
      galleryMorph = 0;
      heartWallMode = false;
      heartWallMorph = 0;
      heartVfx.visible = false;
      frames.forEach((frame) => {
        const data = frame.userData;
        frame.position.copy(data.base);
        frame.quaternion.copy(data.baseQuaternion);
        frame.scale.setScalar(1);
        data.scale = 1;
        data.lift = 0;
        data.cord.visible = true;
        data.pin.visible = true;
      });
    },
    setQuality(tier) {
      const medium = tier === 'medium';
      frames.forEach((frame, index) => {
        if (galleryMorph < 0.25) {
          const cordVisible = tier === 'high' || (medium ? index % 3 === 0 : index % 2 === 0);
          frame.userData.cord.visible = cordVisible;
          frame.userData.pin.visible = cordVisible;
        }
        frame.userData.glass.visible = tier !== 'low';
        frame.userData.lampBar.visible = tier !== 'low';
      });
    },
  };
}
