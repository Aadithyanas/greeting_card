import * as THREE from 'three';
import { TAU, mulberry32, hash01, makeGlowTexture } from './utils.js';

const random = mulberry32(20261225);

/**
 * Cinema-Grade Polar Night Sky Dome:
 * - Deep velvet midnight-indigo zenith to crisp Nordic sapphire horizon (zero milky washout!)
 * - Vivid layered multi-ribbon aurora borealis sweeping cleanly across visible sky elevation
 * - Real 3D parallax undulating aurora silk curtains floating high above the alpine ridge
 * - 4,400 sharp twinkling spectral stars + subtle Milky Way nebula dust
 * - Sculpted illuminated Santa's Sleigh & 4 antlered reindeer gliding with champagne stardust trail
 */
export function createSkyDome(scene, initialPreset) {
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(initialPreset.skyTop) },
      uHorizon: { value: new THREE.Color(initialPreset.skyHorizon) },
      uAuroraLow: { value: new THREE.Color(initialPreset.auroraLow ?? 0x14ffad) },
      uAuroraMid: { value: new THREE.Color(initialPreset.auroraMid ?? 0x24b8ff) },
      uAuroraHigh: { value: new THREE.Color(initialPreset.auroraHigh ?? 0x8a42f5) },
      uMoonDir: { value: new THREE.Vector3(-26, 24, -68).normalize() },
      uTime: { value: 0 },
      uWind: { value: 0 },
      uAuroraBoost: { value: initialPreset.auroraBoost },
      uFinale: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uAuroraLow;
      uniform vec3 uAuroraMid;
      uniform vec3 uAuroraHigh;
      uniform vec3 uMoonDir;
      uniform float uTime;
      uniform float uWind;
      uniform float uAuroraBoost;
      uniform float uFinale;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += amp * noise(p);
          p = rot * p * 2.03;
          amp *= 0.5;
        }
        return v;
      }

      float auroraRibbon(vec2 p, float t) {
        vec2 warp = vec2(
          fbm(p * 0.65 + vec2(t * 0.032, -t * 0.018)),
          fbm(p * 0.65 + vec2(-t * 0.024, t * 0.026) + 4.3)
        );
        vec2 q = p + (warp - 0.5) * 1.75 + vec2(uWind * 0.14, 0.0);
        float s1 = abs(sin(q.y * 1.45 + q.x * 0.52 + t * 0.09));
        float s2 = abs(sin(q.x * 1.1 - q.y * 0.65 - t * 0.07 + 1.35));
        float veil1 = exp(-(s1 * s1) * 11.0);
        float veil2 = exp(-(s2 * s2) * 14.0);
        float folds = 0.58 + 0.42 * sin(q.x * 18.0 + warp.x * 9.0 + t * 0.45);
        return (veil1 * 0.78 + veil2 * 0.48) * folds;
      }

      void main() {
        vec3 d = normalize(vDir);
        float up = clamp(d.y, -0.15, 1.0);
        float h = clamp(up * 0.94 + 0.06, 1e-4, 1.0);

        // Deep velvet midnight-sapphire dome with subtle subarctic twilight scatter
        vec3 color = mix(uHorizon, uTop, pow(h, 0.52));

        // Subtle, tightly focused silver-blue moonlight halo & atmospheric crown
        float moonCos = max(1e-4, dot(d, uMoonDir));
        color += vec3(0.09, 0.18, 0.34) * pow(moonCos, 12.0) * 0.42;
        color += vec3(0.42, 0.62, 0.86) * pow(moonCos, 72.0) * 0.32;

        // Crisp Milky Way cosmic dust band arching overhead
        float galactic = max(1e-4, 1.0 - abs(d.x * 0.52 + d.y * 0.44 - 0.28));
        float milky = pow(galactic, 6.5) * smoothstep(0.08, 0.44, d.y);
        float dust = fbm(d.xz * 4.2 + vec2(1.4, 3.6));
        color += mix(vec3(0.04, 0.09, 0.22), vec3(0.16, 0.11, 0.28), dust) * milky * (0.45 + dust * 0.75);

        // Translucent high-altitude winter mountain-wave cloud ribbons lit by moon & aurora
        if (d.y > 0.015 && d.y < 0.42) {
          vec2 cUv = d.xz / (d.y + 0.14) * 0.42 + vec2(uTime * 0.008, -uTime * 0.004);
          float cloudDensity = smoothstep(0.44, 0.76, fbm(cUv * 1.45 + fbm(cUv * 0.7)));
          float cloudBand = smoothstep(0.015, 0.09, d.y) * smoothstep(0.40, 0.12, d.y);
          float cloudRim = pow(moonCos, 3.0) * 0.75 + 0.25;
          vec3 cloudTint = mix(uHorizon * 1.25 + vec3(0.03, 0.06, 0.12), mix(uAuroraLow, uAuroraMid, 0.5) * 0.28 + vec3(0.12, 0.20, 0.34), cloudRim * 0.65);
          color = mix(color, cloudTint, cloudDensity * cloudBand * 0.44);
        }

        // Vivid, jewel-toned layered Aurora Borealis sweeping across visible sky (d.y = 0.04..0.55)
        if (d.y > 0.02) {
          vec3 auroraSum = vec3(0.0);
          float t = uTime * 0.75;
          for (int i = 0; i < 6; i++) {
            float fi = float(i) / 5.0;
            float alt = 0.78 + fi * 1.15;
            vec2 skyPos = (d.xz / (d.y + 0.26)) * alt * 0.52;
            float dens = auroraRibbon(skyPos, t);

            vec3 shellCol = mix(uAuroraLow, uAuroraMid, smoothstep(0.0, 0.46, fi));
            shellCol = mix(shellCol, uAuroraHigh, smoothstep(0.42, 0.96, fi));

            float verticalRays = 0.65 + 0.35 * sin(skyPos.x * 24.0 + fi * 5.2 + t * 1.1);
            float wd = (fi - 0.24) * 1.9;
            float w = exp(-(wd * wd)) * 0.36 + 0.075;
            auroraSum += shellCol * dens * verticalRays * w;
          }
          float elevMask = smoothstep(0.02, 0.14, d.y) * smoothstep(0.82, 0.24, d.y);
          color += auroraSum * elevMask * clamp(uAuroraBoost, 0.85, 1.85) * (1.42 + uFinale * 0.7);
        }

        // Delicate horizon atmospheric rim (kept dark & cinematic)
        float hInv = max(1e-4, 1.0 - abs(d.y));
        color = mix(color, uHorizon * 0.78, pow(hInv, 8.5) * 0.35);

        gl_FragColor = vec4(clamp(color, 0.0, 1.8), 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(285, 56, 36), skyMaterial));

  // Real 3D Undulating Aurora Silk Curtains arcing high behind the castle & alpine peaks
  const auroraCurtains = [];
  const curtainUniforms = {
    uTime: { value: 0 },
    uBoost: { value: initialPreset.auroraBoost },
    uFinale: { value: 0 },
    uAuroraLow: skyMaterial.uniforms.uAuroraLow,
    uAuroraMid: skyMaterial.uniforms.uAuroraMid,
    uAuroraHigh: skyMaterial.uniforms.uAuroraHigh,
  };
  const createCurtain = (radius, height, yBase, arcStart, arcLen, hueShift) => {
    const geo = new THREE.CylinderGeometry(radius, radius * 1.04, height, 96, 8, true, arcStart, arcLen);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: curtainUniforms.uTime,
        uBoost: curtainUniforms.uBoost,
        uFinale: curtainUniforms.uFinale,
        uAuroraLow: curtainUniforms.uAuroraLow,
        uAuroraMid: curtainUniforms.uAuroraMid,
        uAuroraHigh: curtainUniforms.uAuroraHigh,
        uShift: { value: hueShift },
      },
      vertexShader: `
        uniform float uTime, uShift;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          float wave = sin(uv.x * 18.0 + uTime * 0.38 + uShift) * 3.8 + cos(uv.x * 9.0 - uTime * 0.26) * 2.6;
          vec3 radial = normalize(vec3(p.x, 0.0, p.z));
          p += radial * wave;
          p.y += sin(uv.x * 12.0 + uTime * 0.32 + uShift) * 1.8;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime, uBoost, uFinale, uShift;
        uniform vec3 uAuroraLow, uAuroraMid, uAuroraHigh;
        varying vec2 vUv;
        void main() {
          float edgeX = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
          float baseSharp = smoothstep(0.0, 0.16, vUv.y);
          float topSoft = pow(max(1e-4, 1.0 - vUv.y), 1.65);
          float rays = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(vUv.x * 84.0 + sin(vUv.x * 16.0 + uTime * 0.4) * 3.0 + uShift), 2.2);
          float shimmer = 0.72 + 0.28 * sin(vUv.x * 28.0 - uTime * 0.9 + vUv.y * 4.0);
          vec3 col = mix(uAuroraLow, uAuroraMid, smoothstep(0.08, 0.52, vUv.y));
          col = mix(col, uAuroraHigh, smoothstep(0.45, 0.92, vUv.y));
          float alpha = edgeX * baseSharp * topSoft * rays * shimmer * 0.28 * clamp(uBoost, 0.75, 1.6) * (1.0 + uFinale * 0.45);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = yBase;
    mesh.renderOrder = 1;
    scene.add(mesh);
    auroraCurtains.push(mesh);
  };
  createCurtain(112, 34, 42, Math.PI * 0.62, Math.PI * 0.82, 0.0);
  createCurtain(136, 40, 48, Math.PI * 0.74, Math.PI * 0.68, 2.4);

  // 4,400 Crisp Pinpoint Spectral Stars with 4-point diamond glints on bright stars
  const count = 4400;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const starPalette = [
    new THREE.Color(0xcce6ff),
    new THREE.Color(0xffffff),
    new THREE.Color(0xfff6e4),
    new THREE.Color(0xffdfa8),
    new THREE.Color(0xd2e4ff),
  ];

  for (let i = 0; i < count; i += 1) {
    const y = random() * 0.92 + 0.03;
    const angle = random() * TAU;
    const radial = Math.sqrt(Math.max(0, 1 - y * y));
    const distance = 195 + random() * 65;
    positions[i * 3] = Math.cos(angle) * radial * distance;
    positions[i * 3 + 1] = y * distance;
    positions[i * 3 + 2] = Math.sin(angle) * radial * distance;
    sizes[i] = 0.9 + Math.pow(random(), 4.6) * 5.8;
    phases[i] = random() * TAU;
    const col = starPalette[Math.floor(random() * starPalette.length)];
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  const starMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vBright;
      varying vec3 vColor;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float twinkle = 0.5 + 0.5 * sin(uTime * (0.8 + fract(aPhase) * 1.4) + aPhase);
        gl_PointSize = aSize * uPixelRatio * (0.9 + 0.34 * twinkle);
        vAlpha = 0.55 + 0.45 * twinkle;
        vBright = step(3.2, aSize);
        vColor = aColor;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying float vBright;
      varying vec3 vColor;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float core = smoothstep(0.45, 0.0, d);
        float ray = (exp(-abs(p.x) * 28.0) * exp(-abs(p.y) * 5.0) + exp(-abs(p.y) * 28.0) * exp(-abs(p.x) * 5.0)) * vBright;
        gl_FragColor = vec4(vColor * (1.1 + ray * 0.9), vAlpha * max(core, ray * 0.7));
      }
    `,
  });
  scene.add(new THREE.Points(geometry, starMaterial));

  // Graceful Golden Shooting Stars
  const comets = [];
  for (let i = 0; i < 6; i += 1) {
    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const line = new THREE.Line(cGeo, new THREE.LineBasicMaterial({ color: 0xffefc6, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, fog: false }));
    line.visible = false;
    scene.add(line);
    comets.push({
      line,
      period: 5.8 + hash01(i, 71) * 6.5,
      offset: hash01(i, 72) * 12,
      angle: -2.6 + hash01(i, 73) * 3.8,
      yStart: 30 + hash01(i, 74) * 24,
    });
  }

  // 36 Delicate Warm Champagne Sky Lanterns receding smoothly into the night
  const balloons = [];
  const balloonMat = new THREE.MeshStandardMaterial({
    color: 0xffebc2,
    emissive: 0xffb244,
    emissiveIntensity: 1.45,
    roughness: 0.4,
    transparent: true,
    opacity: 0.9,
  });
  const glowTex = makeGlowTexture();
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * TAU + random() * 0.25;
    const rad = 24 + random() * 48;
    const y = 9 + random() * 22;
    const bGroup = new THREE.Group();
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15 + random() * 0.11, 8, 6), balloonMat);
    bulb.scale.set(0.82, 1.32, 0.82);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffd27c,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    halo.scale.set(1.8, 1.8, 1);
    bGroup.add(bulb, halo);
    bGroup.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
    scene.add(bGroup);
    balloons.push({ group: bGroup, baseAngle: a, radius: rad, baseY: y, speed: 0.01 + random() * 0.014, phase: random() * TAU });
  }

  // Sculpted Illuminated Santa's Sleigh & 4 Antlered Golden Reindeer
  const sleighGroup = new THREE.Group();
  const sleighGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf7d884,
    emissive: 0xffb442,
    emissiveIntensity: 1.5,
    roughness: 0.22,
    metalness: 0.78,
    toneMapped: false,
  });
  const sleighRedMat = new THREE.MeshStandardMaterial({
    color: 0xa61c2e,
    emissive: 0x620d1a,
    emissiveIntensity: 0.68,
    roughness: 0.34,
    metalness: 0.2,
  });
  // Curved sleigh hull & gilded runners
  const sleighHull = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.46, 1.78), sleighRedMat);
  const sleighBack = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.58, 0.18), sleighRedMat);
  sleighBack.position.set(0, 0.26, -0.82);
  sleighBack.rotation.x = -0.28;
  const sleighTrim = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.08, 1.84), sleighGoldMat);
  sleighTrim.position.y = 0.24;
  const runnerCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.46, -0.34, -1.05),
    new THREE.Vector3(-0.46, -0.34, 0.72),
    new THREE.Vector3(-0.46, -0.18, 1.18),
    new THREE.Vector3(-0.46, 0.08, 1.28),
  ]);
  const runnerCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.46, -0.34, -1.05),
    new THREE.Vector3(0.46, -0.34, 0.72),
    new THREE.Vector3(0.46, -0.18, 1.18),
    new THREE.Vector3(0.46, 0.08, 1.28),
  ]);
  const runnerL = new THREE.Mesh(new THREE.TubeGeometry(runnerCurveL, 16, 0.045, 6, false), sleighGoldMat);
  const runnerR = new THREE.Mesh(new THREE.TubeGeometry(runnerCurveR, 16, 0.045, 6, false), sleighGoldMat);
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), sleighGoldMat);
  sack.position.set(0, 0.34, -0.34);
  const bowLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), sleighGoldMat);
  bowLantern.position.set(0, 0.18, 0.98);
  sleighGroup.add(sleighHull, sleighBack, sleighTrim, runnerL, runnerR, sack, bowLantern);

  // 4 Sculpted Golden Reindeer with Necks, Heads & Branching Antlers
  const antlerGeo = new THREE.CylinderGeometry(0.015, 0.02, 0.36, 4);
  for (let r = 0; r < 4; r += 1) {
    const zOff = 2.0 + r * 1.22;
    const xOff = r % 2 === 0 ? -0.4 : 0.4;
    const deer = new THREE.Group();
    deer.position.set(xOff, 0.05, zOff);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.48, 5, 8), sleighGoldMat);
    body.rotation.x = Math.PI / 2;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.34, 6), sleighGoldMat);
    neck.position.set(0, 0.22, 0.26);
    neck.rotation.x = 0.45;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), sleighGoldMat);
    head.scale.set(0.85, 0.9, 1.35);
    head.position.set(0, 0.38, 0.38);
    const antL = new THREE.Mesh(antlerGeo, sleighGoldMat);
    antL.position.set(-0.09, 0.58, 0.34);
    antL.rotation.set(-0.25, 0, 0.42);
    const antR = new THREE.Mesh(antlerGeo, sleighGoldMat);
    antR.position.set(0.09, 0.58, 0.34);
    antR.rotation.set(-0.25, 0, -0.42);
    deer.add(body, neck, head, antL, antR);
    sleighGroup.add(deer);
  }
  const sleighHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffd888,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  sleighHalo.scale.set(7.5, 4.0, 1);
  sleighHalo.position.set(0, 0.2, 2.0);
  sleighGroup.add(sleighHalo);
  scene.add(sleighGroup);

  // Sparkling champagne stardust trail behind Santa's sleigh
  const trailCount = 28;
  const sleighTrail = [];
  for (let i = 0; i < trailCount; i += 1) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: i % 2 === 0 ? 0xffe49e : 0xa0eeff,
      transparent: true,
      opacity: (1 - i / trailCount) * 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    const s = (1 - i / trailCount) * 1.35 + 0.28;
    sp.scale.set(s, s, 1);
    scene.add(sp);
    sleighTrail.push(sp);
  }

  return {
    skyMaterial,
    starMaterial,
    update(time, eventTime, wind, pixelRatio, auroraBoost, finale) {
      skyMaterial.uniforms.uTime.value = time;
      skyMaterial.uniforms.uWind.value = wind;
      skyMaterial.uniforms.uAuroraBoost.value = auroraBoost;
      skyMaterial.uniforms.uFinale.value = finale;
      curtainUniforms.uTime.value = time;
      curtainUniforms.uBoost.value = auroraBoost;
      curtainUniforms.uFinale.value = finale;
      starMaterial.uniforms.uTime.value = time;
      starMaterial.uniforms.uPixelRatio.value = pixelRatio;

      comets.forEach((c) => {
        const phase = (eventTime + c.offset) % c.period;
        const active = phase < 1.1;
        c.line.visible = active;
        if (active) {
          const p = phase / 1.1;
          const r = 82;
          const baseX = Math.cos(c.angle) * r;
          const baseZ = Math.sin(c.angle) * r;
          const dx = -Math.sin(c.angle) * 28;
          const dz = Math.cos(c.angle) * 28;
          const x = baseX + dx * p;
          const y = c.yStart - p * 14;
          const z = baseZ + dz * p;
          const pos = c.line.geometry.attributes.position;
          pos.setXYZ(0, x, y, z);
          pos.setXYZ(1, x - dx * 0.18, y + 2.6, z - dz * 0.18);
          pos.needsUpdate = true;
          c.line.material.opacity = Math.sin(p * Math.PI) * 0.85;
        }
      });

      balloons.forEach((b) => {
        const a = b.baseAngle + time * b.speed;
        b.group.position.set(
          Math.cos(a) * b.radius,
          b.baseY + Math.sin(time * 0.6 + b.phase) * 1.3,
          Math.sin(a) * b.radius,
        );
      });

      const sa = time * 0.11 + 2.4;
      const sRad = 32;
      const sx = Math.cos(sa) * sRad;
      const sz = Math.sin(sa) * sRad;
      const sy = 19.5 + Math.sin(time * 0.42) * 2.2;
      sleighGroup.position.set(sx, sy, sz);
      const nextSa = sa + 0.06;
      sleighGroup.lookAt(Math.cos(nextSa) * sRad, 19.5 + Math.sin((time + 0.5) * 0.42) * 2.2, Math.sin(nextSa) * sRad);
      sleighTrail.forEach((sp, idx) => {
        const ta = sa - (idx + 1) * 0.028;
        sp.position.set(
          Math.cos(ta) * sRad + Math.sin(time * 3 + idx) * 0.22,
          19.5 + Math.sin((time - idx * 0.12) * 0.42) * 2.2 + Math.cos(time * 2.5 + idx) * 0.18,
          Math.sin(ta) * sRad,
        );
      });
    },
  };
}
