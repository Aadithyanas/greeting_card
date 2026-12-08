import * as THREE from 'three';
import { TAU, DURATION, mulberry32, makeGlowTexture, smoothstep } from './utils.js';
import { createSkyDome } from './sky-dome.js';

const random = mulberry32(12242026);
const dummy = new THREE.Object3D();

export const MOOD_PRESETS = {
  aurora: {
    name: '极光深冬',
    bg: 0x020510,
    fog: 0x040d1d,
    fogDensity: 0.0020,
    skyTop: 0x01030a,
    skyHorizon: 0x05142a,
    auroraLow: 0x16ffac,
    auroraMid: 0x24b8ff,
    auroraHigh: 0x8644f2,
    streakTint: 0x82b4ff,
    hemiSky: 0x3b689c,
    hemiGround: 0x060d18,
    hemiIntensity: 0.26,
    moonColor: 0xb2d8ff,
    moonIntensity: 1.42,
    fillColor: 0x22d6a2,
    fillIntensity: 0.56,
    warmColor: 0xffa43c,
    warmIntensity: 9.5,
    auroraBoost: 1.52,
    exposure: 0.96,
  },
  bluehour: {
    name: '玫瑰蓝调',
    bg: 0x080c20,
    fog: 0x141834,
    fogDensity: 0.0021,
    skyTop: 0x040718,
    skyHorizon: 0x422248,
    auroraLow: 0xff7ab8,
    auroraMid: 0xb676ff,
    auroraHigh: 0x4c68e8,
    streakTint: 0xe29cff,
    hemiSky: 0xb686c4,
    hemiGround: 0x120c18,
    hemiIntensity: 0.30,
    moonColor: 0xf2c8e0,
    moonIntensity: 1.32,
    fillColor: 0xa47ee6,
    fillIntensity: 0.62,
    warmColor: 0xff9e44,
    warmIntensity: 10.5,
    auroraBoost: 1.24,
    exposure: 0.98,
  },
  moonlit: {
    name: '银月冰霜',
    bg: 0x020816,
    fog: 0x08162c,
    fogDensity: 0.0020,
    skyTop: 0x010510,
    skyHorizon: 0x0c2442,
    auroraLow: 0x6ce8ff,
    auroraMid: 0x4ca2ff,
    auroraHigh: 0x5264d8,
    streakTint: 0xa6dcff,
    hemiSky: 0x7cb2e6,
    hemiGround: 0x08111e,
    hemiIntensity: 0.28,
    moonColor: 0xe6f4ff,
    moonIntensity: 1.95,
    fillColor: 0x6eaee0,
    fillIntensity: 0.58,
    warmColor: 0xffbe66,
    warmIntensity: 8.5,
    auroraBoost: 1.15,
    exposure: 0.97,
  },
  hearth: {
    name: '炉火暖夜',
    bg: 0x0a0712,
    fog: 0x18101c,
    fogDensity: 0.0021,
    skyTop: 0x05030c,
    skyHorizon: 0x3b1c20,
    auroraLow: 0xffa852,
    auroraMid: 0xe86278,
    auroraHigh: 0x6c38a8,
    streakTint: 0xffc67c,
    hemiSky: 0xc88e5a,
    hemiGround: 0x160c06,
    hemiIntensity: 0.26,
    moonColor: 0xa2c0da,
    moonIntensity: 1.05,
    fillColor: 0xf08c42,
    fillIntensity: 0.64,
    warmColor: 0xff8c28,
    warmIntensity: 12.0,
    auroraBoost: 1.22,
    exposure: 0.97,
  },
};

export function groundHeight(x, z) {
  const distance = Math.hypot(x, z);
  const wild = smoothstep(14.0, 30, distance);
  return wild * (
    Math.sin(x * 0.1) * 0.55
    + Math.cos(z * 0.09) * 0.45
    + Math.sin((x + z) * 0.048) * 0.85
    + Math.cos((x - z * 1.15) * 0.032) * 0.52
  );
}

function createGroundAndSanctuary(scene, textures) {
  // 1. Snowfield with a carved opening for the real mirror lake (r = 4.5..12.2)
  const geometry = new THREE.PlaneGeometry(360, 360, 128, 128);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i += 1) {
    const px = positions.getX(i);
    const pz = positions.getZ(i);
    const d = Math.hypot(px, pz);
    // Depress the lake basin slightly below y=0 so the live Reflector mirror sits cleanly on top
    const basin = (1 - smoothstep(11.6, 13.6, d)) * smoothstep(4.0, 5.2, d) * -0.45;
    positions.setY(i, groundHeight(px, pz) + basin - 0.06);
  }
  geometry.computeVertexNormals();

  const snowUniforms = { uTime: { value: 0 }, uPulse: { value: 0 } };
  const material = new THREE.MeshStandardMaterial({
    color: 0x3c5b7c,
    roughness: 0.76,
    metalness: 0.05,
    normalMap: textures.snowNormal,
    normalScale: new THREE.Vector2(1.22, 1.22),
    roughnessMap: textures.snowRoughness,
    envMapIntensity: 0.74,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = snowUniforms.uTime;
    shader.uniforms.uPulse = snowUniforms.uPulse;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSnowWorldPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSnowWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime;
        uniform float uPulse;
        varying vec3 vSnowWorldPos;
        float snowHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      `)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float drift = sin(vSnowWorldPos.x * 0.32 + sin(vSnowWorldPos.z * 0.26) * 1.4) * cos(vSnowWorldPos.z * 0.30);
        float centerDist = length(vSnowWorldPos.xz);
        float warmBounce = exp(-centerDist * 0.13);
        diffuseColor.rgb *= 0.90 + drift * 0.10;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.76, 0.56, 0.36), warmBounce * (0.38 + uPulse * 0.16));
      `)
      .replace('#include <dithering_fragment>', `
        vec3 viewDirW = normalize(cameraPosition - vSnowWorldPos);
        float camDist = length(cameraPosition - vSnowWorldPos);
        vec3 moonL = normalize(vec3(-0.38, 0.44, -0.82));
        vec3 halfV = normalize(viewDirW + moonL);
        // Layer 1: Mid-field shimmering frost facets
        vec2 cell = floor(vSnowWorldPos.xz * 7.6);
        float rnd = snowHash(cell);
        if (rnd > 0.83) {
          vec3 microN = normalize(vec3(snowHash(cell + 13.7) - 0.5, 1.45, snowHash(cell + 47.3) - 0.5));
          float spec = pow(max(1e-4, dot(microN, halfV)), 44.0);
          float twinkle = 0.62 + 0.38 * sin(uTime * 2.5 + rnd * 62.8);
          float distFade = 1.0 - smoothstep(14.0, 60.0, camDist);
          vec3 glintCol = mix(vec3(0.84, 0.96, 1.0), vec3(1.0, 0.91, 0.66), exp(-length(vSnowWorldPos.xz) * 0.11));
          gl_FragColor.rgb += glintCol * spec * twinkle * distFade * 1.95;
        }
        // Layer 2: Close-up diamond-dust snow sparkle around the player's boots
        if (camDist < 22.0) {
          vec2 fineCell = floor(vSnowWorldPos.xz * 21.0);
          float frnd = snowHash(fineCell);
          if (frnd > 0.88) {
            vec3 fN = normalize(vec3(snowHash(fineCell + 5.1) - 0.5, 1.35, snowHash(fineCell + 29.9) - 0.5));
            float fSpec = pow(max(1e-4, dot(fN, halfV)), 36.0);
            float fFade = 1.0 - smoothstep(4.0, 22.0, camDist);
            gl_FragColor.rgb += vec3(0.95, 0.98, 1.0) * fSpec * fFade * 1.65;
          }
        }
        #include <dithering_fragment>
      `);
  };
  material.customProgramCacheKey = () => 'wonderland-ue5-snow-v6';
  const ground = new THREE.Mesh(geometry, material);
  ground.receiveShadow = true;
  scene.add(ground);

  // 2. Cobblestone Sanctuary Terrace with Brass Compass Inlay
  const terraceGroup = new THREE.Group();
  const terrace = new THREE.Mesh(
    new THREE.CylinderGeometry(4.45, 4.9, 0.22, 64),
    new THREE.MeshStandardMaterial({
      color: 0x7e94a8,
      map: textures.stoneMap,
      normalMap: textures.stoneNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.66,
      metalness: 0.08,
      envMapIntensity: 0.95,
    }),
  );
  terrace.position.y = -0.04;
  terrace.receiveShadow = true;
  terraceGroup.add(terrace);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6c068,
    metalness: 0.86,
    roughness: 0.26,
    roughnessMap: textures.metalRoughness,
  });
  const inlayRing = new THREE.Mesh(new THREE.TorusGeometry(4.44, 0.044, 10, 80), brassMat);
  inlayRing.rotation.x = Math.PI / 2;
  inlayRing.position.y = 0.075;
  terraceGroup.add(inlayRing);
  scene.add(terraceGroup);

  // 3. Glacial Mirror Frozen Lake (deep polished midnight ice with crisp Fresnel reflections)
  const iceUniforms = {
    uTime: { value: 0 },
    uPulse: { value: 0 },
    uRippleCenter: { value: new THREE.Vector2(999, 999) },
    uRippleAge: { value: 10 },
    uAuroraLow: { value: new THREE.Color(MOOD_PRESETS.aurora.auroraLow) },
    uAuroraMid: { value: new THREE.Color(MOOD_PRESETS.aurora.auroraMid) },
  };
  const mirrorLake = new THREE.Mesh(
    new THREE.RingGeometry(4.35, 12.35, 128, 12),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      uniforms: iceUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uPulse;
        uniform vec2 uRippleCenter;
        uniform float uRippleAge;
        uniform vec3 uAuroraLow;
        uniform vec3 uAuroraMid;
        varying vec3 vWorldPos;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          float dist = length(vWorldPos.xz);
          float shoreNoise = noise(vWorldPos.xz * 0.48) * 0.72;
          float inner = smoothstep(4.36, 4.72, dist);
          float outer = 1.0 - smoothstep(10.85 + shoreNoise, 12.15 + shoreNoise, dist);
          float mask = inner * outer;
          if (mask < 0.005) discard;

          vec3 V = normalize(cameraPosition - vWorldPos);
          // Micro-perturbed glacial ice normal
          float n1 = noise(vWorldPos.xz * 1.15);
          float n2 = noise(vWorldPos.xz * 3.8 + vec2(n1 * 1.4));
          vec3 N = normalize(vec3((n1 - 0.5) * 0.045, 1.0, (n2 - 0.5) * 0.045));
          vec3 R = reflect(-V, N);

          // Physical Schlick Fresnel: dark glassy depth looking down, mirror-like at grazing angles
          float ndv = clamp(dot(N, V), 0.0, 1.0);
          float oneMinus = max(1e-4, 1.0 - ndv);
          float fresnel = 0.04 + 0.96 * pow(oneMinus, 4.0);

          // Deep abyssal glacial ice + parallax subsurface frozen cracks
          vec2 parallaxUv = vWorldPos.xz - V.xz / (V.y + 0.35) * 0.42;
          float subNoise = noise(parallaxUv * 2.6);
          float crack1 = smoothstep(0.472, 0.499, abs(noise(vWorldPos.xz * 2.9 + vec2(n1 * 1.2)) - 0.5));
          float crack2 = smoothstep(0.478, 0.499, abs(noise(parallaxUv * 6.4) - 0.5));
          vec3 deepIce = mix(vec3(0.010, 0.032, 0.072), vec3(0.028, 0.088, 0.165), subNoise);
          deepIce += vec3(0.24, 0.54, 0.78) * (crack1 * 0.42 + crack2 * 0.22);

          // Reflected Aurora Borealis curtains shimmering on the mirror ice (mood-synced)
          float aWave = sin(R.x * 5.2 + vWorldPos.z * 0.22 + uTime * 0.42) * cos(R.z * 3.6 - uTime * 0.28);
          float aMask = smoothstep(-0.15, 0.85, aWave) * (0.28 + 0.72 * fresnel);
          vec3 auroraRef = mix(uAuroraLow, uAuroraMid, 0.5 + 0.5 * sin(vWorldPos.x * 0.25 + uTime * 0.2));

          // Reflected Golden Christmas Tree & twinkling warm fairy-light bokeh shimmer
          float treeGlow = exp(-max(0.0, dist - 4.4) * 0.48);
          float sparkle = smoothstep(0.70, 0.97, noise(vWorldPos.xz * 5.2 + vec2(0.0, uTime * 0.35)));
          vec3 treeRef = vec3(1.0, 0.64, 0.20) * treeGlow * (0.38 + sparkle * 0.58 + uPulse * 0.35);

          // Reflected Silver Moon specular shimmer path
          vec3 moonDir = normalize(vec3(-28.0, 22.0, -64.0));
          float moonSpec = pow(max(1e-4, dot(R, moonDir)), 52.0);
          float moonGlint = pow(max(1e-4, dot(R, moonDir)), 180.0);
          vec3 moonRef = vec3(0.72, 0.90, 1.0) * (moonSpec * 0.72 + moonGlint * 1.35);

          // Reflected Warm Perimeter Lantern Pools (8 posts at r = 10.6)
          float angle = atan(vWorldPos.z, vWorldPos.x);
          float postWave = pow(max(1e-4, 0.5 + 0.5 * cos((angle - 0.39) * 8.0)), 8.0);
          float postRing = exp(-pow(max(1e-4, abs(dist - 10.2)), 1.6) * 0.75);
          vec3 lanternRef = vec3(1.0, 0.68, 0.26) * postWave * postRing * 0.88;

          // Reflected Ice-Crystal Gazebo cyan glow near (-9.6, 3.6)
          float gazeboDist = length(vWorldPos.xz - vec2(-9.6, 3.6));
          vec3 gazeboRef = vec3(0.30, 0.84, 1.0) * exp(-gazeboDist * 0.48) * 0.62;

          // Delicate frosted snow-encrusted shoreline edge
          float shoreFrost = smoothstep(10.4, 12.1, dist) * 0.55;

          // Interactive golden/cyan ripple wave on click
          float rDist = length(vWorldPos.xz - uRippleCenter);
          float waveRadius = uRippleAge * 5.0;
          float ripple = exp(-abs(rDist - waveRadius) * 2.5) * exp(-uRippleAge * 0.76) * step(0.0, uRippleAge) * step(uRippleAge, 4.8);

          vec3 col = deepIce;
          col += auroraRef * aMask * 0.36;
          col += treeRef * (0.28 + fresnel * 0.55);
          col += moonRef * 0.75 + lanternRef * 0.68 + gazeboRef * 0.48;
          col = mix(col, vec3(0.24, 0.38, 0.54), shoreFrost * 0.45);
          col += vec3(1.0, 0.88, 0.62) * ripple * 1.45;

          // Gentle distance fog blend
          float camDist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-camDist * camDist * 0.000024);
          col = mix(col, vec3(0.03, 0.08, 0.16), clamp(fogFactor, 0.0, 0.7));

          gl_FragColor = vec4(clamp(col, 0.0, 5.0), mask * 0.97);
        }
      `,
    }),
  );
  mirrorLake.rotation.x = -Math.PI / 2;
  mirrorLake.position.y = 0.032;
  scene.add(mirrorLake);

  // 4. Arched Nordic Timber Bridge + Illuminated Holiday Entry Archway
  const bridgeGroup = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x523724,
    map: textures.barkMap,
    bumpMap: textures.barkBump,
    bumpScale: 0.06,
    roughness: 0.9,
  });
  const frostSnowMat = new THREE.MeshStandardMaterial({
    color: 0xcce2f0,
    roughness: 0.78,
    bumpMap: textures.snowBump,
    bumpScale: 0.05,
  });
  const bridgeAngle = 0.72;
  bridgeGroup.rotation.y = -bridgeAngle + Math.PI / 2;
  const plankCount = 19;
  for (let i = 0; i < plankCount; i += 1) {
    const t = i / (plankCount - 1);
    const z = 4.6 + t * 7.8;
    const archY = Math.sin(t * Math.PI) * 0.58 + 0.14;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.11, 0.34), woodMat);
    plank.position.set(0, archY, z);
    plank.rotation.x = Math.cos(t * Math.PI) * -0.14;
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridgeGroup.add(plank);
    if (i % 3 === 0) {
      const snowCap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.26), frostSnowMat);
      snowCap.position.set((i % 2 === 0 ? -0.78 : 0.78), archY + 0.07, z);
      bridgeGroup.add(snowCap);
    }
  }
  for (const side of [-1, 1]) {
    const railPts = [];
    for (let i = 0; i <= 8; i += 1) {
      const t = i / 8;
      const z = 4.6 + t * 7.8;
      const y = Math.sin(t * Math.PI) * 0.58 + 0.95;
      railPts.push(new THREE.Vector3(side * 1.0, y, z));
      if (i % 2 === 0) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.92, 8), woodMat);
        post.position.set(side * 1.0, y - 0.42, z);
        post.castShadow = true;
        bridgeGroup.add(post);
      }
    }
    bridgeGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 24, 0.042, 6, false), woodMat));
  }
  // Refined dark wrought-iron & deep-evergreen bridge archway (no thick plastic green donut!)
  const bridgeIronMat = new THREE.MeshStandardMaterial({ color: 0x16202a, metalness: 0.86, roughness: 0.32 });
  const archMat = new THREE.MeshStandardMaterial({ color: 0x0e3326, roughness: 0.88 });
  const archGlowMat = new THREE.MeshStandardMaterial({ color: 0xfff0c4, emissive: 0xffba44, emissiveIntensity: 1.5, toneMapped: false });
  const archOuter = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.052, 10, 36, Math.PI), bridgeIronMat);
  archOuter.position.set(0, 2.05, 12.1);
  const archInner = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.036, 8, 32, Math.PI), archMat);
  archInner.position.set(0, 2.05, 12.1);
  const archCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), brassMat);
  archCrest.position.set(0, 3.55, 12.1);
  bridgeGroup.add(archOuter, archInner, archCrest);
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 2.1, 10), bridgeIronMat);
    pillar.position.set(side * 1.48, 1.05, 12.1);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), brassMat);
    cap.position.set(side * 1.48, 2.12, 12.1);
    bridgeGroup.add(pillar, cap);
  }
  for (let b = 0; b <= 12; b += 1) {
    const a = (b / 12) * Math.PI;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), archGlowMat);
    bulb.position.set(Math.cos(a) * 1.4, 2.05 + Math.sin(a) * 1.4, 12.18);
    bridgeGroup.add(bulb);
  }
  // Warm golden fairy-light droplets draped along both curved bridge railings
  const bridgeBulbPts = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 14; i += 1) {
      const t = i / 14;
      const z = 4.7 + t * 7.6;
      const sag = Math.abs(Math.sin(t * Math.PI * 4)) * -0.1;
      const y = Math.sin(t * Math.PI) * 0.58 + 0.88 + sag;
      bridgeBulbPts.push(new THREE.Vector3(side * 1.0, y, z));
    }
  }
  const bridgeBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.044, 7, 5), archGlowMat, bridgeBulbPts.length);
  bridgeBulbPts.forEach((pt, idx) => {
    dummy.position.copy(pt);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bridgeBulbs.setMatrixAt(idx, dummy.matrix);
  });
  bridgeBulbs.instanceMatrix.needsUpdate = true;
  bridgeGroup.add(bridgeBulbs);
  scene.add(bridgeGroup);

  // 4b. Curving Frosted Cobblestone Stepping-Stone Walkway + 6 Warm Snow-Capped Bollard Lanterns
  const steppingStoneMat = new THREE.MeshStandardMaterial({
    color: 0x6f8599,
    map: textures.stoneMap,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.76,
    metalness: 0.05,
  });
  const bollardIronMat = new THREE.MeshStandardMaterial({ color: 0x1c2530, metalness: 0.84, roughness: 0.34 });
  const bollardGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: 0xffb342,
    emissiveIntensity: 1.7,
    toneMapped: false,
  });
  const pathGlowTex = makeGlowTexture();
  for (let s = 0; s < 10; s += 1) {
    const t = s / 9;
    const z = 12.7 + t * 8.2;
    const xCurve = Math.sin(t * Math.PI * 0.9) * 1.15;
    const stoneW = 1.18 + Math.sin(s * 1.7) * 0.16;
    const stoneD = 0.62 + Math.cos(s * 1.3) * 0.08;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(stoneW * 0.55, stoneW * 0.62, 0.11, 10), steppingStoneMat);
    stone.scale.set(1, 1, stoneD / stoneW);
    stone.position.set(xCurve, 0.04, z);
    stone.rotation.y = (s % 2 === 0 ? 0.12 : -0.14);
    stone.receiveShadow = true;
    bridgeGroup.add(stone);

    // Flank with warm low snow-capped bollard lanterns at 3 pairs along the path
    if (s === 1 || s === 5 || s === 8) {
      for (const side of [-1, 1]) {
        const bx = xCurve + side * 1.38;
        const bollard = new THREE.Group();
        bollard.position.set(bx, 0.02, z);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.082, 0.62, 8), bollardIronMat);
        shaft.position.y = 0.31;
        shaft.castShadow = true;
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.19, 8), bollardGlowMat);
        lamp.position.y = 0.69;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.11, 8), bollardIronMat);
        cap.position.y = 0.83;
        const snowTop = new THREE.Mesh(new THREE.ConeGeometry(0.112, 0.065, 8), frostSnowMat);
        snowTop.position.y = 0.875;
        const pool = new THREE.Sprite(new THREE.SpriteMaterial({
          map: pathGlowTex,
          color: 0xffc66e,
          transparent: true,
          opacity: 0.44,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }));
        pool.position.y = 0.68;
        pool.scale.set(1.7, 1.7, 1);
        bollard.add(shaft, lamp, cap, snowTop, pool);
        bridgeGroup.add(bollard);
      }
    }
  }

  // Sculpted Foreground Snowdrift Banks around outer shore for organic winter terrain depth
  const driftGeo = new THREE.SphereGeometry(1, 16, 10);
  const driftCount = 18;
  const snowDrifts = new THREE.InstancedMesh(driftGeo, frostSnowMat, driftCount);
  for (let d = 0; d < driftCount; d += 1) {
    const a = (d / driftCount) * TAU + 0.18;
    if (Math.abs(Math.sin(a - bridgeAngle)) < 0.2 && Math.cos(a - bridgeAngle) > 0) {
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      snowDrifts.setMatrixAt(d, dummy.matrix);
      continue;
    }
    const rad = 12.6 + (d % 3) * 1.45;
    const dx = Math.cos(a) * rad;
    const dz = Math.sin(a) * rad;
    const dy = groundHeight(dx, dz) - 0.18;
    dummy.position.set(dx, dy, dz);
    dummy.rotation.set(0, -a, 0);
    dummy.scale.set(1.8 + random() * 1.4, 0.36 + random() * 0.28, 1.15 + random() * 0.75);
    dummy.updateMatrix();
    snowDrifts.setMatrixAt(d, dummy.matrix);
  }
  snowDrifts.instanceMatrix.needsUpdate = true;
  snowDrifts.receiveShadow = true;
  scene.add(snowDrifts);

  // Sculpted Frosted Glacial Granite & Luminous Ice Crystal Clusters framing the mirror lake (no dark coal lumps!)
  const boulderMat = new THREE.MeshStandardMaterial({
    color: 0x6f8ea8,
    map: textures.stoneMap,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.72,
    metalness: 0.08,
    emissive: 0x102238,
    emissiveIntensity: 0.22,
  });
  const crystalShoreMat = new THREE.MeshPhysicalMaterial({
    color: 0x9ce6ff,
    emissive: 0x2482b8,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.86,
  });
  const boulderGeo = new THREE.DodecahedronGeometry(0.58, 1);
  const boulderCount = 24;
  const boulders = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCount);
  const boulderSnow = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.32, 0), crystalShoreMat, boulderCount);
  for (let i = 0; i < boulderCount; i += 1) {
    const a = (i / boulderCount) * TAU + (random() - 0.5) * 0.16;
    if (Math.abs(Math.sin(a - bridgeAngle)) < 0.16 && Math.cos(a - bridgeAngle) > 0) {
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      boulders.setMatrixAt(i, dummy.matrix);
      boulderSnow.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const rad = 11.6 + random() * 1.4;
    const bx = Math.cos(a) * rad;
    const bz = Math.sin(a) * rad;
    const by = groundHeight(bx, bz) - 0.08;
    const sx = 0.58 + random() * 0.82;
    const sy = 0.34 + random() * 0.4;
    const sz = 0.58 + random() * 0.78;
    dummy.position.set(bx, by + sy * 0.24, bz);
    dummy.rotation.set(random() * 0.3, random() * TAU, random() * 0.3);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    boulders.setMatrixAt(i, dummy.matrix);

    // Every 2nd shoreline stone sprouts an enchanted crystalline ice spire
    if (i % 2 === 0) {
      dummy.position.set(bx + (random() - 0.5) * 0.3, by + sy * 0.62, bz + (random() - 0.5) * 0.3);
      dummy.rotation.set((random() - 0.5) * 0.4, random() * TAU, (random() - 0.5) * 0.4);
      dummy.scale.set(0.42 + random() * 0.35, 1.35 + random() * 1.1, 0.42 + random() * 0.35);
    } else {
      dummy.scale.setScalar(0.001);
    }
    dummy.updateMatrix();
    boulderSnow.setMatrixAt(i, dummy.matrix);
  }
  boulders.instanceMatrix.needsUpdate = true;
  boulderSnow.instanceMatrix.needsUpdate = true;
  boulders.receiveShadow = true;
  boulders.castShadow = true;
  scene.add(boulders, boulderSnow);

  // 5. 8 Wrought-Iron Nordic Sanctuary Lantern Posts + Draped Golden Festoon String Lights
  const postGroup = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1d2630,
    metalness: 0.82,
    roughness: 0.38,
    roughnessMap: textures.metalRoughness,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffecc2,
    emissive: 0xffae3a,
    emissiveIntensity: 1.75,
    roughness: 0.18,
    metalness: 0.08,
    toneMapped: false,
  });
  const glowTex = makeGlowTexture();
  const postGlows = [];
  const postTops = [];
  const postCount = 8;

  for (let i = 0; i < postCount; i += 1) {
    const angle = (i / postCount) * TAU + 0.39;
    const rad = 10.6;
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    const y = groundHeight(x, z);
    postTops.push(new THREE.Vector3(x, y + 2.32, z));

    const post = new THREE.Group();
    post.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.3, 8), ironMat);
    base.position.y = 0.15;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.052, 2.1, 8), ironMat);
    pole.position.y = 1.2;
    pole.castShadow = true;
    const lampGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.3, 6), glassMat);
    lampGlass.position.y = 2.34;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 6), ironMat);
    cap.position.y = 2.57;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), brassMat);
    finial.position.y = 2.67;

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffc66b,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    halo.position.y = 2.34;
    halo.scale.set(2.9, 2.9, 1);
    postGlows.push({ halo, phase: i * 1.17 });

    post.add(base, pole, lampGlass, cap, finial, halo);
    postGroup.add(post);
  }

  const festoonBulbPositions = [];
  for (let i = 0; i < postCount; i += 1) {
    const a = postTops[i];
    const b = postTops[(i + 1) % postCount];
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    mid.y -= 0.72;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    postGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.012, 4, false), ironMat));
    for (let k = 1; k <= 7; k += 1) festoonBulbPositions.push(curve.getPoint(k / 8));
  }
  const festoonBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.056, 8, 6), archGlowMat, festoonBulbPositions.length);
  festoonBulbPositions.forEach((pt, idx) => {
    dummy.position.copy(pt);
    dummy.position.y -= 0.05;
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    festoonBulbs.setMatrixAt(idx, dummy.matrix);
  });
  festoonBulbs.instanceMatrix.needsUpdate = true;
  postGroup.add(festoonBulbs);
  scene.add(postGroup);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(13, 13),
    new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0xe6b45a,
      transparent: true,
      opacity: 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.075;
  scene.add(glow);

  // Subtle practical warm bridge pool (never washes out snow!)
  const bridgeLight = new THREE.PointLight(0xffb856, 5.5, 13, 1.9);
  bridgeLight.userData.perf = 'optional';
  bridgeLight.position.set(Math.cos(bridgeAngle) * 11.2, 2.6, Math.sin(bridgeAngle) * 11.2);
  scene.add(bridgeLight);

  // Delicate Ground-Mist Veil hovering softly along the outer snowbanks (keeps the frozen lake mirror crystal-clear)
  for (let m = 0; m < 10; m += 1) {
    const ma = (m / 10) * TAU + 0.3;
    const mr = 13.0 + (m % 3) * 3.6;
    const mist = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.smokePuff,
      color: m % 2 === 0 ? 0x7ab4dc : 0xf2cfa0,
      transparent: true,
      opacity: 0.024,
      depthWrite: false,
    }));
    mist.position.set(Math.cos(ma) * mr, 0.35 + (m % 3) * 0.22, Math.sin(ma) * mr);
    mist.scale.set(9.2, 2.2, 1);
    scene.add(mist);
  }

  return { ground, glow, mirrorLake, snowUniforms, iceUniforms, postGlows };
}

function createVolumetricShafts(scene) {
  const group = new THREE.Group();
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x6eb4e6) },
      uOpacity: { value: 0.022 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float edge = pow(max(1e-4, abs(dot(vNormalV, vViewDir))), 1.7);
        float vertical = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        float shimmer = 0.78 + 0.22 * sin(vUv.x * 18.84 + uTime * 0.25);
        gl_FragColor = vec4(uColor, edge * vertical * shimmer * uOpacity);
      }
    `,
  });

  const configs = [
    { pos: [-14, 15, -20], rot: [0.22, 0.15, -0.34], scale: [1.05, 1.05, 1.05] },
    { pos: [-4, 16, -12], rot: [0.18, 0.1, -0.32], scale: [1.35, 1.18, 1.35] },
    { pos: [7, 14, -24], rot: [0.24, 0.12, -0.36], scale: [1.0, 1.0, 1.0] },
  ];
  const coneGeo = new THREE.CylinderGeometry(1.7, 6.6, 36, 24, 1, true);
  configs.forEach((cfg) => {
    const mesh = new THREE.Mesh(coneGeo, shaftMat);
    mesh.position.set(...cfg.pos);
    mesh.rotation.set(...cfg.rot);
    mesh.scale.set(...cfg.scale);
    mesh.renderOrder = 3;
    group.add(mesh);
  });

  const warmShaftMat = shaftMat.clone();
  warmShaftMat.uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(0xffd27c) },
    uOpacity: { value: 0.018 },
  };
  const treeShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 5.2, 17, 28, 1, true), warmShaftMat);
  treeShaft.position.set(0, 7.8, 0);
  treeShaft.renderOrder = 3;
  group.add(treeShaft);

  scene.add(group);
  return { group, shaftMat, warmShaftMat };
}

function createForest(scene, textures) {
  const count = 280;
  const windUniforms = { uTime: { value: 0 }, uWind: { value: 0 } };

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x36261d,
    map: textures.barkMap,
    bumpMap: textures.barkBump,
    bumpScale: 0.05,
    roughness: 0.94,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x11362e,
    roughness: 0.86,
    metalness: 0.02,
    envMapIntensity: 0.65,
  });

  // Organic wind sway + natural per-normal upper-bough frost dusting (zero awkward floating white cone hats!)
  foliageMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWind = windUniforms.uWind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uWind;\nvarying float vUpFrost;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float swayAmt = max(0.0, transformed.y + 0.5) * 0.045;
        float phase = instanceMatrix[3][0] * 0.27 + instanceMatrix[3][2] * 0.21;
        float gust = sin(uTime * 1.15 + phase) * 0.6 + uWind * 1.25;
        transformed.x += gust * swayAmt;
        transformed.z += cos(uTime * 0.95 + phase) * swayAmt * 0.45;
        vUpFrost = smoothstep(0.32, 0.88, normalize(objectNormal).y) * smoothstep(-0.6, 0.75, transformed.y);
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vUpFrost;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.64, 0.80), vUpFrost * 0.62);
      `);
  };
  foliageMat.customProgramCacheKey = () => 'forest-foliage-frosted-v6';

  // Organic multi-branch irregular drooping spruce bough geometry (real boreal silhouette!)
  const boughGeo = new THREE.ConeGeometry(1.32, 2.15, 18, 5);
  const posAttr = boughGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i += 1) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const pz = posAttr.getZ(i);
    const r = Math.hypot(px, pz);
    const ang = Math.atan2(pz, px);
    const lowFactor = smoothstep(0.65, -1.05, py);
    const branches = 1 + (Math.sin(ang * 7) * 0.28 + Math.cos(ang * 11 + 1.4) * 0.16 + Math.sin(ang * 3 + 0.5) * 0.1) * lowFactor;
    const droop = -r * r * 0.34 * lowFactor;
    posAttr.setXYZ(i, px * branches, py + droop, pz * branches);
  }
  boughGeo.computeVertexNormals();

  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.18, 1, 8), trunkMat, count);
  const foliage = new THREE.InstancedMesh(boughGeo, foliageMat, count * 5);
  const snow = new THREE.Group();

  const toneColor = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    const angle = random() * TAU;
    const rad = 28 + Math.pow(random(), 0.78) * 76;
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    const height = (4.4 + random() * 8.0) * (rad < 36 ? 0.82 : 1.05);
    const base = groundHeight(x, z);
    const rotY = random() * TAU;

    dummy.position.set(x, base + height * 0.34, z);
    dummy.scale.set(height * 0.1, height * 0.68, height * 0.1);
    dummy.rotation.set(0, rotY, 0);
    dummy.updateMatrix();
    trunk.setMatrixAt(i, dummy.matrix);

    toneColor.setHSL(0.46 + (random() - 0.5) * 0.04, 0.44 + random() * 0.12, 0.1 + random() * 0.05);
    for (let layer = 0; layer < 5; layer += 1) {
      const index = i * 5 + layer;
      const frac = layer / 4;
      const layerRadius = height * (0.29 * (1 - frac * 0.62));
      const y = base + height * (0.2 + frac * 0.64);
      dummy.position.set(x + (random() - 0.5) * 0.14, y, z + (random() - 0.5) * 0.14);
      dummy.scale.set(layerRadius, height * (0.24 - frac * 0.04), layerRadius);
      dummy.rotation.set((random() - 0.5) * 0.06, rotY + layer * 0.92, (random() - 0.5) * 0.06);
      dummy.updateMatrix();
      foliage.setMatrixAt(index, dummy.matrix);
      foliage.setColorAt(index, toneColor);
    }
  }
  foliage.instanceColor.needsUpdate = true;
  trunk.receiveShadow = true;
  foliage.receiveShadow = true;
  scene.add(trunk, foliage, snow);
  return { trunk, foliage, snow, windUniforms };
}

function createMountains(scene) {
  const segR = 240;
  const segD = 28;
  const geometry = new THREE.PlaneGeometry(TAU, 112, segR, segD);
  const pos = geometry.attributes.position;

  // Authentic craggy ridged Norwegian fjord mountain range with subtle valley framing behind castle spire
  const ridgeOctave = (x, y) => {
    const n = Math.sin(x) * Math.cos(y);
    return 1.0 - Math.abs(n);
  };
  const alpineHeight = (a, d) => {
    const warp = Math.sin(a * 3.0 + d * 0.025) * 0.65;
    const r1 = ridgeOctave(a * 4.5 + warp, d * 0.032);
    const r2 = ridgeOctave(a * 10.5 - warp * 1.4 + 1.2, d * 0.055 + 0.8);
    const r3 = ridgeOctave(a * 21.0 + 2.4, d * 0.095);
    const raw = Math.pow(r1, 1.7) * 0.56 + Math.pow(r2, 2.0) * 0.30 + Math.pow(r3, 2.2) * 0.14;
    // Gently dip right behind the castle (angle ~ 0) so the palace crown spires silhouette cleanly against aurora
    const castleDip = 1.0 - 0.36 * Math.exp(-Math.pow(Math.sin(a * 0.5), 2) * 28.0);
    return raw * castleDip;
  };

  for (let i = 0; i < pos.count; i += 1) {
    const angle = pos.getX(i);
    const depth = pos.getY(i) + 56;
    const r = 78 + depth * 0.92;
    const wx = Math.sin(angle) * r;
    const wz = -Math.cos(angle) * r;
    const edgeFade = smoothstep(0, 28, depth) * (1 - smoothstep(84, 112, depth));
    const ridge = alpineHeight(angle, depth);
    const peak = Math.pow(ridge, 1.35) * 44 * edgeFade;
    pos.setXYZ(i, wx, peak - 4.0, wz);
  }
  geometry.computeVertexNormals();

  const mountainMat = new THREE.MeshStandardMaterial({
    color: 0x132236,
    roughness: 0.95,
    metalness: 0.02,
    envMapIntensity: 0.34,
    side: THREE.DoubleSide,
  });
  mountainMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMtnPos;\nvarying vec3 vMtnNormal;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMtnPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvMtnNormal = normalize(mat3(modelMatrix) * objectNormal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMtnPos;\nvarying vec3 vMtnNormal;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 N = normalize(vMtnNormal);
        float slope = clamp(abs(N.y), 0.0, 1.0);
        float strata = sin(vMtnPos.y * 0.85 + sin(vMtnPos.x * 0.09 + vMtnPos.z * 0.09) * 3.2) * 0.5 + 0.5;
        float couloir = sin(vMtnPos.x * 0.14 - vMtnPos.z * 0.11 + strata * 2.0) * 0.5 + 0.5;
        float altSnow = smoothstep(14.0, 32.0, vMtnPos.y);
        float snowMask = smoothstep(0.62, 0.9, slope * 0.62 + altSnow * 0.42 + couloir * 0.22);
        vec3 basalt = mix(vec3(0.018, 0.042, 0.095), vec3(0.052, 0.095, 0.175), strata);
        vec3 alpineSnow = mix(vec3(0.14, 0.24, 0.38), vec3(0.36, 0.50, 0.68), altSnow);
        vec3 moonDir = normalize(vec3(-28.0, 26.0, -78.0));
        float moonRim = smoothstep(0.28, 0.94, dot(N, moonDir)) * altSnow;
        float baseMist = 1.0 - smoothstep(0.0, 14.0, vMtnPos.y);
        vec3 col = mix(basalt, alpineSnow, snowMask) + vec3(0.08, 0.17, 0.30) * moonRim;
        diffuseColor.rgb = mix(col, vec3(0.02, 0.055, 0.125), baseMist * 0.68);
      `);
  };
  mountainMat.customProgramCacheKey = () => 'wonderland-alpine-360-v7';
  const range = new THREE.Mesh(geometry, mountainMat);
  scene.add(range);
  return range;
}

function createRoofGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.68, -0.18);
  shape.lineTo(0, 0.66);
  shape.lineTo(0.68, -0.18);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 1.42, bevelEnabled: false });
  geometry.translate(0, 0, -0.71);
  return geometry;
}

function createVillage(scene, textures) {
  const heroChalets = [
    [-26.0, -28.0, 3.6, 3.0, 3.2, 0.52],
    [-15.0, -34.0, 3.8, 3.1, 3.2, 0.26],
    [16.0, -32.0, 3.6, 2.9, 3.1, -0.35],
    [27.0, -26.0, 3.5, 2.8, 3.0, -0.68],
    [-34.0, -22.0, 3.9, 3.2, 3.3, 0.42],
    [34.0, -24.0, 3.7, 3.0, 3.2, -0.45],
    [-30.0, 18.0, 3.4, 2.8, 2.9, 2.15],
  ];
  const count = 20;
  const walls = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({
      color: 0x5c4638,
      map: textures.barkMap,
      normalMap: textures.barkNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.84,
    }),
    count,
  );
  const roofs = new THREE.InstancedMesh(createRoofGeometry(), new THREE.MeshStandardMaterial({ color: 0x263844, roughness: 0.88 }), count);
  const roofSnow = new THREE.InstancedMesh(createRoofGeometry(), new THREE.MeshStandardMaterial({ color: 0xcce2f0, roughness: 0.78, bumpMap: textures.snowBump, bumpScale: 0.04 }), count);
  const windows = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.chaletWindow,
      emissiveMap: textures.chaletWindow,
      emissive: 0xffbe58,
      emissiveIntensity: 1.55,
      roughness: 0.22,
      toneMapped: false,
    }),
    count * 2,
  );
  const chimneys = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x4c403e, roughness: 0.94 }), count);

  const chimneyTops = [];
  for (let i = 0; i < count; i += 1) {
    let x; let z; let width; let height; let depth; let rotation;
    if (i < heroChalets.length) {
      [x, z, width, height, depth, rotation] = heroChalets[i];
    } else {
      const a = random() * TAU;
      const rad = 26 + random() * 34;
      x = Math.cos(a) * rad;
      z = Math.sin(a) * rad;
      width = 2.4 + random() * 2.0;
      height = 2.1 + random() * 1.6;
      depth = 2.2 + random() * 1.4;
      rotation = Math.atan2(-x, -z) + (random() - 0.5) * 0.5;
    }
    const y = groundHeight(x, z);

    dummy.position.set(x, y + height * 0.5, z);
    dummy.scale.set(width, height, depth);
    dummy.rotation.set(0, rotation, 0);
    dummy.updateMatrix();
    walls.setMatrixAt(i, dummy.matrix);

    dummy.position.y = y + height + 0.28;
    dummy.scale.set(width * 1.2, width * 0.78, depth * 1.1);
    dummy.updateMatrix();
    roofs.setMatrixAt(i, dummy.matrix);

    dummy.position.y += 0.14;
    dummy.scale.set(width * 1.24, width * 0.78, depth * 1.13);
    dummy.updateMatrix();
    roofSnow.setMatrixAt(i, dummy.matrix);

    const cx = x + width * 0.24;
    const cy = y + height + width * 0.48;
    dummy.position.set(cx, cy, z);
    dummy.scale.set(0.32, 1.3, 0.34);
    dummy.updateMatrix();
    chimneys.setMatrixAt(i, dummy.matrix);
    if (i < 9) chimneyTops.push(new THREE.Vector3(cx, cy + 0.8, z));

    for (let w = 0; w < 2; w += 1) {
      const localX = (w - 0.5) * width * 0.46;
      const local = new THREE.Vector3(localX, y + height * 0.55, depth * 0.506).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotation);
      dummy.position.set(x + local.x, local.y, z + local.z);
      dummy.scale.set(width * 0.22, height * 0.34, 1);
      dummy.rotation.set(0, rotation, 0);
      dummy.updateMatrix();
      windows.setMatrixAt(i * 2 + w, dummy.matrix);
    }
  }
  scene.add(walls, roofs, roofSnow, windows, chimneys);
  // Warm amber snow light-spill decals outside the hero Nordic chalets
  const spillTex = makeGlowTexture();
  const spillMat = new THREE.MeshBasicMaterial({
    map: spillTex,
    color: 0xffb858,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  heroChalets.forEach(([hx, hz, hw, , hd, hrot]) => {
    const forward = new THREE.Vector3(0, 0, hd * 0.95).applyAxisAngle(new THREE.Vector3(0, 1, 0), hrot);
    const sx = hx + forward.x;
    const sz = hz + forward.z;
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2.2, hd * 1.9), spillMat);
    spill.rotation.x = -Math.PI / 2;
    spill.position.set(sx, groundHeight(sx, sz) + 0.04, sz);
    scene.add(spill);
  });

  const smokeSprites = [];
  chimneyTops.forEach((origin, cIdx) => {
    for (let p = 0; p < 3; p += 1) {
      const mat = new THREE.SpriteMaterial({
        map: textures.smokePuff,
        color: 0xc2d8e8,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(origin);
      scene.add(sprite);
      smokeSprites.push({ sprite, origin, offset: (p / 3) + cIdx * 0.17 });
    }
  });

  // Distant chalets rely on high-glow emissive mullioned windows for zero-cost warm lighting

  // Architectural detail pass on the 7 Hero Alpine Lodges: stone plinths, wooden balconies & warm roofline string-lights!
  const stonePlinthMat = new THREE.MeshStandardMaterial({
    color: 0x455666,
    map: textures.stoneMap,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.88,
  });
  const eaveBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff2c6,
    emissive: 0xffb848,
    emissiveIntensity: 1.85,
    toneMapped: false,
  });
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x2c1b12, roughness: 0.9 });
  const eavePts = [];
  heroChalets.forEach(([hx, hz, hw, hh, hd, hrot]) => {
    const hy = groundHeight(hx, hz);
    const lodge = new THREE.Group();
    lodge.position.set(hx, hy, hz);
    lodge.rotation.y = hrot;

    // Stone foundation plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.06, 0.42, hd * 1.06), stonePlinthMat);
    plinth.position.y = 0.21;
    lodge.add(plinth);

    // Timber corner posts & overhanging front balcony deck + railing
    const deck = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.94, 0.1, 0.65), beamMat);
    deck.position.set(0, hh * 0.44, hd * 0.5 + 0.28);
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.94, 0.06, 0.06), beamMat);
    railTop.position.set(0, hh * 0.44 + 0.42, hd * 0.5 + 0.56);
    lodge.add(deck, railTop);
    for (let b = -3; b <= 3; b += 1) {
      const bal = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.05), beamMat);
      bal.position.set(b * (hw * 0.14), hh * 0.44 + 0.21, hd * 0.5 + 0.56);
      lodge.add(bal);
    }

    // Glowing gable peak attic window
    const atticWin = new THREE.Mesh(
      new THREE.CircleGeometry(hw * 0.12, 12),
      new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffb648, emissiveIntensity: 1.75, toneMapped: false }),
    );
    atticWin.position.set(0, hh + hw * 0.34, hd * 0.53);
    lodge.add(atticWin);

    // Roofline golden Christmas fairy-light bulbs along both front eaves
    for (let k = -4; k <= 4; k += 1) {
      const frac = k / 4;
      const lx = frac * hw * 0.72;
      const ly = hh + 0.16 + (1 - Math.abs(frac)) * (hw * 0.56);
      const lz = hd * 0.72;
      const wp = new THREE.Vector3(lx, ly, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), hrot).add(new THREE.Vector3(hx, hy, hz));
      eavePts.push(wp);
    }
    scene.add(lodge);
  });
  const eaveBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 7, 5), eaveBulbMat, eavePts.length);
  eavePts.forEach((pt, idx) => {
    dummy.position.copy(pt);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    eaveBulbs.setMatrixAt(idx, dummy.matrix);
  });
  eaveBulbs.instanceMatrix.needsUpdate = true;
  scene.add(eaveBulbs);

  return { windows, smokeSprites, villageLights: [] };
}

function createMoon(scene) {
  const group = new THREE.Group();
  group.position.set(-28, 26, -78);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(188, 156, 20, 256, 256, 290);
  gradient.addColorStop(0, '#fffdf4');
  gradient.addColorStop(0.5, '#e8f0f6');
  gradient.addColorStop(0.82, '#b6cadc');
  gradient.addColorStop(1, '#7896b2');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 512, 512);
  const craterRandom = mulberry32(90125);
  // Lunar Maria (rich dark basaltic plains for authentic telescopic detail)
  for (let m = 0; m < 12; m += 1) {
    const x = 80 + craterRandom() * 350;
    const y = 80 + craterRandom() * 350;
    const radius = 38 + craterRandom() * 76;
    const mare = context.createRadialGradient(x, y, 4, x, y, radius);
    mare.addColorStop(0, 'rgba(42, 64, 94, 0.42)');
    mare.addColorStop(0.68, 'rgba(48, 72, 102, 0.22)');
    mare.addColorStop(1, 'rgba(48, 72, 102, 0)');
    context.fillStyle = mare;
    context.beginPath();
    context.arc(x, y, radius, 0, TAU);
    context.fill();
  }
  // Crisp Lunar Craters
  for (let i = 0; i < 72; i += 1) {
    const x = craterRandom() * 512;
    const y = craterRandom() * 512;
    const radius = 4 + craterRandom() * 24;
    const crater = context.createRadialGradient(x - radius * 0.25, y - radius * 0.25, 0, x, y, radius);
    crater.addColorStop(0, 'rgba(255,254,244,.24)');
    crater.addColorStop(0.62, 'rgba(34,54,82,.30)');
    crater.addColorStop(1, 'rgba(34,54,82,0)');
    context.fillStyle = crater;
    context.beginPath();
    context.arc(x, y, radius, 0, TAU);
    context.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 48, 36),
    new THREE.MeshStandardMaterial({
      color: 0xf4f8fc,
      map: texture,
      emissiveMap: texture,
      emissive: 0xcce2f8,
      emissiveIntensity: 0.86,
      roughness: 0.94,
      fog: false,
    }),
  );
  moon.userData.interactive = 'moon';
  group.add(moon);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture(),
    color: 0x9acaf8,
    transparent: true,
    opacity: 0.17,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  }));
  glow.scale.set(15.5, 15.5, 1);
  group.add(glow);
  scene.add(group);
  return { group, moon, glow };
}

function createSnow(scene, camera) {
  const farCount = 8600;
  const positions = new Float32Array(farCount * 3);
  const seeds = new Float32Array(farCount * 4);
  for (let i = 0; i < farCount; i += 1) {
    positions[i * 3] = (random() - 0.5) * 98;
    positions[i * 3 + 1] = random() * 46;
    positions[i * 3 + 2] = (random() - 0.5) * 98;
    seeds[i * 4] = random();
    seeds[i * 4 + 1] = random();
    seeds[i * 4 + 2] = random();
    seeds[i * 4 + 3] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uWind: { value: 0 }, uDance: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime, uWind, uDance, uPixelRatio;
      varying float vAlpha;
      varying float vSpark;
      void main() {
        float cycle = uTime * 0.1308996939;
        float loopProgress = uTime / 48.0;
        vec3 p = position;
        float falls = 1.0 + floor(aSeed.x * 2.0);
        p.y = mod(p.y - loopProgress * 46.0 * falls + 46.0, 46.0);
        p.x += sin(cycle * 3.0 + aSeed.z * 20.0) * (0.4 + aSeed.y * 0.78) + uWind * (46.0 - p.y) * 0.1 + sin(cycle) * 1.1;
        p.z += cos(cycle * 2.0 + aSeed.z * 17.0) * 0.65;
        float spin = uDance * (sin(uTime * 0.85 + aSeed.z * 6.283) * 0.24 + 0.2);
        float cs = cos(spin), sn = sin(spin);
        p.xz = mat2(cs, -sn, sn, cs) * p.xz;
        p.y += uDance * (1.0 + aSeed.y * 4.2) * (0.5 + 0.5 * sin(uTime * 1.4 + aSeed.x * 12.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float size = mix(0.95, 5.4, aSeed.w * aSeed.w * aSeed.w);
        gl_PointSize = clamp(size * uPixelRatio * (22.0 / -mv.z) * (1.0 + uDance * 0.7), 0.65, 16.0);
        float depthFade = 1.0 - smoothstep(20.0, 118.0, -mv.z);
        vAlpha = mix(0.22, 0.88, aSeed.y) * smoothstep(0.0, 2.0, p.y) * (0.55 + 0.45 * depthFade) * (1.0 + uDance * 0.6);
        vSpark = aSeed.z;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying float vSpark;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float disc = smoothstep(0.5, 0.08, d);
        float crystal = (exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 4.0) + exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 4.0)) * step(0.80, vSpark);
        vec3 color = mix(vec3(0.78, 0.90, 1.0), vec3(1.0, 0.92, 0.72), step(0.90, vSpark) * 0.58);
        gl_FragColor = vec4(color, (disc * 0.8 + crystal * 0.24) * vAlpha);
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  const nearCount = 190;
  const nearPositions = new Float32Array(nearCount * 3);
  const nearSeeds = new Float32Array(nearCount * 4);
  const nearSizes = new Float32Array(nearCount);
  for (let i = 0; i < nearCount; i += 1) {
    nearPositions[i * 3] = (random() - 0.5) * 22;
    nearPositions[i * 3 + 1] = (random() - 0.5) * 14;
    nearPositions[i * 3 + 2] = -3 - random() * 22;
    nearSeeds[i * 4] = random();
    nearSeeds[i * 4 + 1] = random();
    nearSeeds[i * 4 + 2] = random();
    nearSeeds[i * 4 + 3] = random();
    nearSizes[i] = 3 + Math.pow(random(), 2.4) * 16;
  }
  const nearGeometry = new THREE.BufferGeometry();
  nearGeometry.setAttribute('position', new THREE.BufferAttribute(nearPositions, 3));
  nearGeometry.setAttribute('aSeed', new THREE.BufferAttribute(nearSeeds, 4));
  nearGeometry.setAttribute('aSize', new THREE.BufferAttribute(nearSizes, 1));
  const nearMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: { uTime: { value: 0 }, uWind: { value: 0 }, uDance: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: `
      attribute vec4 aSeed;
      attribute float aSize;
      uniform float uTime, uWind, uDance, uPixelRatio;
      varying float vAlpha;
      void main() {
        float cycle = uTime * 0.1308996939;
        float loopProgress = uTime / 48.0;
        vec3 p = position;
        p.y = mod(p.y - loopProgress * 14.0 * (1.0 + floor(aSeed.x * 2.0)) + 7.0, 14.0) - 7.0;
        p.x += sin(cycle * 2.0 + aSeed.y * 18.0) * 0.32 + uWind * 0.28 + uDance * sin(uTime * 1.7 + aSeed.x * 9.0) * 1.4;
        p.y += uDance * sin(uTime * 1.3 + aSeed.z * 8.0) * 1.1;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uPixelRatio * (10.0 / -mv.z) * (1.0 + uDance * 0.35), 1.0, 28.0);
        vAlpha = (0.048 + aSeed.z * 0.15) * smoothstep(-7.0, -4.5, p.y) * smoothstep(7.0, 4.5, p.y) * (1.0 + uDance * 0.8);
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float soft = pow(max(1e-4, smoothstep(0.5, 0.0, d)), 1.65);
        gl_FragColor = vec4(0.88, 0.94, 1.0, soft * vAlpha);
      }
    `,
  });
  const nearPoints = new THREE.Points(nearGeometry, nearMaterial);
  nearPoints.frustumCulled = false;
  nearPoints.renderOrder = 8;
  camera.add(nearPoints);
  scene.add(camera);

  const driftCount = 1200;
  const driftPositions = new Float32Array(driftCount * 3);
  const driftSeeds = new Float32Array(driftCount * 4);
  for (let i = 0; i < driftCount; i += 1) {
    const x = (random() - 0.5) * 64;
    const z = (random() - 0.5) * 64;
    driftPositions[i * 3] = x;
    driftPositions[i * 3 + 1] = groundHeight(x, z) + 0.08 + Math.pow(random(), 2) * 1.3;
    driftPositions[i * 3 + 2] = z;
    driftSeeds[i * 4] = random();
    driftSeeds[i * 4 + 1] = random();
    driftSeeds[i * 4 + 2] = random();
    driftSeeds[i * 4 + 3] = random();
  }
  const driftGeometry = new THREE.BufferGeometry();
  driftGeometry.setAttribute('position', new THREE.BufferAttribute(driftPositions, 3));
  driftGeometry.setAttribute('aSeed', new THREE.BufferAttribute(driftSeeds, 4));
  const driftMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uWind: { value: 0 }, uDance: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime, uWind, uDance, uPixelRatio;
      varying float vAlpha;
      void main() {
        float cycle = uTime * 0.1308996939;
        float loopProgress = uTime / 48.0;
        vec3 p = position;
        p.x = mod(p.x + loopProgress * 64.0 + sin(cycle) * uWind * 1.5 + 32.0, 64.0) - 32.0;
        p.z += sin(cycle * 2.0 + aSeed.z * 19.0) * 0.5;
        p.y += sin(cycle * 4.0 + aSeed.y * 22.0) * 0.08;
        float spin = uDance * 0.24 * sin(uTime + aSeed.z * 6.283);
        float cs = cos(spin), sn = sin(spin);
        p.xz = mat2(cs, -sn, sn, cs) * p.xz;
        p.y += uDance * (0.4 + aSeed.y * 1.8) * (0.5 + 0.5 * sin(uTime * 1.8 + aSeed.x * 10.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((1.2 + aSeed.w * 3.4) * uPixelRatio * (24.0 / -mv.z) * (1.0 + uDance * 0.6), 0.6, 10.0);
        vAlpha = (0.1 + aSeed.y * 0.26) * smoothstep(65.0, 12.0, -mv.z) * (1.0 + uDance * 0.9);
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(vec2(p.x * 0.52, p.y * 1.7));
        float a = smoothstep(0.5, 0.05, d) * vAlpha;
        gl_FragColor = vec4(0.76, 0.89, 0.98, a);
      }
    `,
  });
  const driftPoints = new THREE.Points(driftGeometry, driftMaterial);
  driftPoints.frustumCulled = false;
  scene.add(driftPoints);

  const glowTexture = makeGlowTexture();
  const mist = [];
  for (let i = 0; i < 9; i += 1) {
    const mistMaterial = new THREE.SpriteMaterial({
      map: glowTexture,
      color: i % 3 === 0 ? 0xaed0e4 : 0x749fb8,
      transparent: true,
      opacity: 0.042,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mistMaterial);
    const base = new THREE.Vector3((i - 4) * 10.2, 1.15 + random() * 0.7, -9 - i * 4.8);
    sprite.position.copy(base);
    sprite.scale.set(26 + random() * 16, 4.4 + random() * 2.8, 1);
    scene.add(sprite);
    mist.push({ sprite, base, phase: random() * TAU, opacity: 0.026 + random() * 0.028 });
  }

  return {
    update(time, wind, pixelRatio, dance = 0) {
      [material, nearMaterial, driftMaterial].forEach((snowMaterial) => {
        snowMaterial.uniforms.uTime.value = time;
        snowMaterial.uniforms.uWind.value = wind;
        snowMaterial.uniforms.uDance.value = dance;
        snowMaterial.uniforms.uPixelRatio.value = pixelRatio;
      });
      const cycle = (time * TAU) / DURATION;
      mist.forEach(({ sprite, base, phase, opacity }) => {
        sprite.position.x = base.x + Math.sin(cycle + phase) * 2.0 + wind * 0.45;
        sprite.material.opacity = opacity * (0.78 + Math.sin(cycle * 2 + phase) * 0.22);
      });
    },
    setQuality(tier) {
      const high = tier === 'high';
      const medium = tier === 'medium';
      geometry.setDrawRange(0, high ? farCount : Math.floor(farCount * (medium ? 0.74 : 0.5)));
      nearGeometry.setDrawRange(0, high ? nearCount : medium ? Math.floor(nearCount * 0.55) : 72);
      driftGeometry.setDrawRange(0, high ? driftCount : Math.floor(driftCount * (medium ? 0.7 : 0.46)));
      mist.forEach(({ sprite }, index) => { sprite.visible = high || (medium ? index % 3 !== 0 : index % 2 === 0); });
    },
  };
}

function createIceCrystals(scene) {
  const count = 160;
  const geometry = new THREE.OctahedronGeometry(0.085, 0);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xc8f0fc,
    metalness: 0.15,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    iridescence: 0.45,
    emissive: 0x3b788e,
    emissiveIntensity: 0.36,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  for (let i = 0; i < count; i += 1) {
    const angle = random() * TAU;
    const radius = 14.5 + random() * 18;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    dummy.position.set(x, groundHeight(x, z) + 0.04, z);
    dummy.rotation.set((random() - 0.5) * 0.45, random() * TAU, (random() - 0.5) * 0.45);
    const scale = 0.6 + random() * 2.5;
    dummy.scale.set(scale * 0.42, scale * 1.15, scale * 0.42);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  scene.add(mesh);
}

function createSleigh(scene) {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: 0x091322 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 1), material);
  body.rotation.z = -0.12;
  group.add(body);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.4, 1), material);
  back.position.set(1.1, 0.55, 0);
  group.add(back);
  const runnerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.7, -0.65, 0),
    new THREE.Vector3(0, -0.8, 0),
    new THREE.Vector3(1.6, -0.6, 0),
    new THREE.Vector3(1.9, -0.2, 0),
  ]);
  const runner = new THREE.Mesh(new THREE.TubeGeometry(runnerCurve, 16, 0.055, 4, false), material);
  group.add(runner);
  for (let i = 0; i < 4; i += 1) {
    const deer = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.5, 7, 5), material);
    torso.scale.set(1.35, 0.65, 0.5);
    deer.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 6, 4), material);
    head.position.set(-0.72, 0.35, 0);
    deer.add(head);
    for (let leg = 0; leg < 2; leg += 1) {
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 4), material);
      limb.position.set((leg - 0.5) * 0.65, -0.48, 0);
      limb.rotation.z = (leg - 0.5) * 0.5;
      deer.add(limb);
    }
    deer.position.set(-4 - i * 2.1, Math.sin(i) * 0.3, 0);
    group.add(deer);
  }
  const sleighGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture(),
    color: 0xffd782,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  sleighGlow.position.set(-10.8, 0.5, 0);
  sleighGlow.scale.set(3.8, 3.8, 1);
  group.add(sleighGlow);

  group.scale.setScalar(0.75);
  group.visible = false;
  scene.add(group);
  return group;
}

export function createEnvironment(scene, camera, textures, { onEnvTexture } = {}) {
  const skyDome = createSkyDome(scene, MOOD_PRESETS.aurora, { onEnvTexture });
  const sanctuary = createGroundAndSanctuary(scene, textures);
  const shafts = createVolumetricShafts(scene);
  const forest = createForest(scene, textures);
  createMountains(scene);
  const village = createVillage(scene, textures);
  const moon = createMoon(scene);
  const snow = createSnow(scene, camera);
  createIceCrystals(scene);
  const sleigh = createSleigh(scene);

  let snowStart = -100;
  let finaleStart = -100;
  let rippleStart = -100;
  let auroraBoost = MOOD_PRESETS.aurora.auroraBoost;
  // spell / event sky override: k blends the whole sky toward these colours, boost adds aurora, finale lights it up
  const skyOverride = { k: 0, top: new THREE.Color(), horizon: new THREE.Color(), low: new THREE.Color(), mid: new THREE.Color(), high: new THREE.Color(), boost: 0, finale: 0 };
  const _ovA = new THREE.Color();
  const targetSkyTop = new THREE.Color(MOOD_PRESETS.aurora.skyTop);
  const targetSkyHorizon = new THREE.Color(MOOD_PRESETS.aurora.skyHorizon);
  const targetAuroraLow = new THREE.Color(MOOD_PRESETS.aurora.auroraLow);
  const targetAuroraMid = new THREE.Color(MOOD_PRESETS.aurora.auroraMid);
  const targetAuroraHigh = new THREE.Color(MOOD_PRESETS.aurora.auroraHigh);

  return {
    moon: moon.moon,
    setMood(presetKey) {
      const preset = MOOD_PRESETS[presetKey] || MOOD_PRESETS.aurora;
      targetSkyTop.setHex(preset.skyTop);
      targetSkyHorizon.setHex(preset.skyHorizon);
      targetAuroraLow.setHex(preset.auroraLow);
      targetAuroraMid.setHex(preset.auroraMid);
      targetAuroraHigh.setHex(preset.auroraHigh);
      auroraBoost = preset.auroraBoost;
    },
    addRipple(x, z, time) {
      sanctuary.iceUniforms.uRippleCenter.value.set(x, z);
      rippleStart = time;
    },
    /** blend the sky toward a spell palette (k 0..1); call every frame while it should hold */
    setSkyOverride(o) {
      if (!o) { skyOverride.k = 0; skyOverride.boost = 0; skyOverride.finale = 0; return; }
      skyOverride.k = o.k; skyOverride.boost = o.boost || 0; skyOverride.finale = o.finale || 0;
      if (o.top) skyOverride.top.set(o.top);
      if (o.horizon) skyOverride.horizon.set(o.horizon);
      if (o.low) skyOverride.low.set(o.low);
      if (o.mid) skyOverride.mid.set(o.mid);
      if (o.high) skyOverride.high.set(o.high);
    },
    trigger(name, t) {
      if (name === 'snow') snowStart = t;
      if (name === 'finale') finaleStart = t;
    },
    resetEffects(pixelRatio = 1) {
      snowStart = -100;
      finaleStart = -100;
      rippleStart = -100;
      sanctuary.iceUniforms.uRippleAge.value = 10;
      snow.update(0, 0, pixelRatio, 0);
    },
    update(t, wind, pixelRatio, motionScale = 1, sleighSignal = 0, eventTime = t, pulse = 0, snap = false) {
      const time = t * motionScale;
      const snowAge = eventTime - snowStart;
      const finaleAge = eventTime - finaleStart;
      const snowDance = snowAge >= 0 && snowAge < 6 ? Math.sin((Math.PI * snowAge) / 6) : 0;
      const finale = finaleAge >= 0 && finaleAge < 5.4 ? Math.sin((Math.PI * finaleAge) / 5.4) : 0;

      const ov = skyOverride;
      const skyLerp = snap ? 1 : ov.k > 0.001 ? 0.12 : 0.04;
      const tgt = (base, o) => (ov.k > 0.001 ? _ovA.copy(base).lerp(o, ov.k) : base);
      skyDome.skyMaterial.uniforms.uTop.value.lerp(tgt(targetSkyTop, ov.top), skyLerp);
      skyDome.skyMaterial.uniforms.uHorizon.value.lerp(tgt(targetSkyHorizon, ov.horizon), skyLerp);
      skyDome.skyMaterial.uniforms.uAuroraLow.value.lerp(tgt(targetAuroraLow, ov.low), skyLerp);
      skyDome.skyMaterial.uniforms.uAuroraMid.value.lerp(tgt(targetAuroraMid, ov.mid), skyLerp);
      skyDome.skyMaterial.uniforms.uAuroraHigh.value.lerp(tgt(targetAuroraHigh, ov.high), skyLerp);
      sanctuary.iceUniforms.uAuroraLow.value.copy(skyDome.skyMaterial.uniforms.uAuroraLow.value);
      sanctuary.iceUniforms.uAuroraMid.value.copy(skyDome.skyMaterial.uniforms.uAuroraMid.value);
      skyDome.update(time, eventTime, wind, pixelRatio, auroraBoost + ov.boost, Math.max(finale + snowDance * 0.45, ov.finale));

      sanctuary.snowUniforms.uTime.value = time;
      sanctuary.snowUniforms.uPulse.value = pulse;
      sanctuary.iceUniforms.uTime.value = time;
      sanctuary.iceUniforms.uPulse.value = pulse;
      sanctuary.iceUniforms.uRippleAge.value = eventTime - rippleStart;

      sanctuary.postGlows.forEach(({ halo, phase }) => {
        const flicker = 0.88 + Math.sin(time * 3.1 + phase) * 0.08 + Math.sin(time * 7.3 + phase * 1.7) * 0.04;
        halo.material.opacity = (0.34 + pulse * 0.12) * flicker;
      });

      shafts.shaftMat.uniforms.uTime.value = time;
      shafts.shaftMat.uniforms.uOpacity.value = 0.014 + snowDance * 0.022;
      shafts.warmShaftMat.uniforms.uTime.value = time;
      shafts.warmShaftMat.uniforms.uOpacity.value = 0.016 + pulse * 0.022;

      forest.windUniforms.uTime.value = time;
      forest.windUniforms.uWind.value = wind;

      village.smokeSprites.forEach(({ sprite, origin, offset }) => {
        const life = ((time * 0.11 + offset) % 1 + 1) % 1;
        sprite.position.set(
          origin.x + life * (1.8 + wind * 2.2) + Math.sin(time * 0.8 + offset * 6) * 0.35,
          origin.y + life * 5.2,
          origin.z + Math.cos(time * 0.6 + offset * 5) * 0.3,
        );
        const s = 0.9 + life * 3.4;
        sprite.scale.set(s, s, 1);
        sprite.material.opacity = Math.sin(life * Math.PI) * 0.2;
      });
      village.villageLights.forEach((vl, i) => {
        vl.intensity = (i === 0 ? 46 : 38) + Math.sin(time * 2.6 + i) * 5 + Math.sin(time * 6.1) * 2.5;
      });

      snow.update(time, wind, pixelRatio, snowDance * Math.max(0.25, motionScale));
      moon.glow.material.opacity = 0.16 + Math.sin(time * 0.35) * 0.03 + snowDance * 0.1 + finale * 0.08;
      moon.glow.scale.setScalar(15.5 + snowDance * 3.5 + finale * 2.5);
      sanctuary.glow.material.opacity = 0.032 + Math.sin(time * 0.7) * 0.01 + snowDance * 0.03 + finale * 0.03 + pulse * 0.04;

      const sleighPhase = ((t % DURATION) + DURATION) % DURATION;
      const regular = smoothstep(30, 32, sleighPhase) * (1 - smoothstep(40, 43, sleighPhase));
      const visibility = Math.max(regular, sleighSignal);
      sleigh.visible = visibility > 0.01;
      if (sleigh.visible) {
        const progress = sleighSignal > regular ? 1 - sleighSignal : (sleighPhase - 30) / 13;
        sleigh.position.set(54 - progress * 108, 24 + Math.sin(progress * Math.PI) * 4.5, -48);
        sleigh.rotation.y = 0.08;
      }
    },
    setQuality(tier) {
      const high = tier === 'high';
      const medium = tier === 'medium';
      snow.setQuality(tier);
      shafts.group.visible = high;
      sanctuary.mirrorLake.visible = true;
      if (forest.foliage?.instanceMatrix) {
        forest.foliage.count = Math.floor(forest.foliage.instanceMatrix.count * (high ? 1 : medium ? 0.86 : 0.72));
      }
      village.smokeSprites.forEach(({ sprite }, idx) => { sprite.visible = high || (medium ? idx % 3 !== 0 : idx % 2 === 0); });
    },
  };
}
