import * as THREE from 'three';
import { TAU, mulberry32, makeGlowTexture } from './utils.js';

/**
 * High-Atmosphere Sky, Particle & Magic Spectacle (100% GPU-friendly, zero extra PointLights):
 * 1. 1,600-particle GPU Aurora Diamond Stardust Vortex swirling high in the sky
 * 2. Delicate Glowing Winter Constellations (star lines + bright anchor stars) across the upper dome
 * 3. Continuous Periodic Multi-Color Shooting-Star Cascade (8 tapered luminous meteors)
 * 4. 10 Shimmering Arctic Ice-Crystal Horizon Light Pillars along the snowy alpine rim
 * 5. 420 GPU Ascending Golden-Emerald Fairy Fireflies rising from the mirror lake & landmarks
 */
export function createSkySpectacle(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const rand = mulberry32(20261231);

  // 1. 1,600-particle GPU Aurora Diamond Stardust Vortex high in the sky
  const vortexCount = 1600;
  const vSeeds = new Float32Array(vortexCount * 4);
  const vDummyPos = new Float32Array(vortexCount * 3);
  for (let i = 0; i < vortexCount; i += 1) {
    vSeeds[i * 4] = rand() * TAU;        // angle
    vSeeds[i * 4 + 1] = 14 + rand() * 58; // radius
    vSeeds[i * 4 + 2] = 18 + rand() * 34; // height
    vSeeds[i * 4 + 3] = rand();           // tint / phase
  }
  const vortexGeo = new THREE.BufferGeometry();
  vortexGeo.setAttribute('position', new THREE.BufferAttribute(vDummyPos, 3));
  vortexGeo.setAttribute('aSeed', new THREE.BufferAttribute(vSeeds, 4));
  const vortexUniforms = { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uPulse: { value: 0 } };
  const vortexMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: vortexUniforms,
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime, uPixelRatio, uPulse;
      varying vec3 vCol;
      varying float vAlpha;
      void main() {
        float ang = aSeed.x + uTime * (0.045 + 0.32 / max(6.0, aSeed.y));
        float r = aSeed.y + sin(uTime * 0.4 + aSeed.x * 3.0) * 1.8;
        float y = aSeed.z + sin(uTime * 0.65 + aSeed.x * 2.0 + aSeed.w * 6.283) * 1.6;
        vec3 p = vec3(cos(ang) * r, y, sin(ang) * r);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.55 + 0.45 * sin(uTime * (2.2 + aSeed.w * 3.2) + aSeed.x * 9.0);
        gl_PointSize = clamp((1.5 + aSeed.w * 3.2) * uPixelRatio * (46.0 / max(2.0, -mv.z)), 1.0, 12.0);
        vec3 c1 = vec3(0.32, 0.96, 0.80);
        vec3 c2 = vec3(0.56, 0.74, 1.0);
        vec3 c3 = vec3(1.0, 0.84, 0.48);
        vec3 col = mix(c1, c2, smoothstep(0.0, 0.6, aSeed.w));
        col = mix(col, c3, smoothstep(0.62, 0.95, aSeed.w));
        vCol = col * (1.05 + uPulse * 0.45);
        vAlpha = tw * (0.34 + uPulse * 0.18);
      }
    `,
    fragmentShader: `
      varying vec3 vCol;
      varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float core = smoothstep(0.48, 0.02, d);
        gl_FragColor = vec4(vCol, core * vAlpha);
      }
    `,
  });
  const skyVortex = new THREE.Points(vortexGeo, vortexMat);
  skyVortex.frustumCulled = false;
  skyVortex.visible = false;
  root.add(skyVortex);

  // 2. Delicate Glowing Winter Constellations (Star-Line Geometry across upper sky dome)
  const constellationDefs = [
    // Winter Crown
    [[-65, 68, -110], [-52, 74, -108], [-38, 70, -112], [-25, 78, -105], [-14, 72, -108]],
    // Northern Swan / Cross
    [[42, 72, -105], [54, 64, -98], [66, 56, -92], [54, 64, -98], [46, 54, -96], [62, 74, -96]],
    // Celestial Bow
    [[-12, 82, -118], [4, 86, -115], [19, 80, -116], [11, 70, -114], [-12, 82, -118]],
  ];
  const lineVerts = [];
  const starVerts = [];
  constellationDefs.forEach((pts) => {
    for (let i = 0; i < pts.length; i += 1) {
      starVerts.push(...pts[i]);
      if (i > 0) {
        lineVerts.push(...pts[i - 1], ...pts[i]);
      }
    }
  });
  const constLineGeo = new THREE.BufferGeometry();
  constLineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
  const constLineMat = new THREE.LineBasicMaterial({
    color: 0xffe4a8,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  root.add(new THREE.LineSegments(constLineGeo, constLineMat));

  const constStarGeo = new THREE.BufferGeometry();
  constStarGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
  const constStarMat = new THREE.PointsMaterial({
    color: 0xfff4d4,
    size: 2.8,
    map: makeGlowTexture(),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  root.add(new THREE.Points(constStarGeo, constStarMat));

  // 3. Continuous Periodic Golden-Cyan Shooting-Star Cascade (8 luminous meteors)
  const meteors = [];
  const meteorColors = [0xffe59c, 0x8ef4ff, 0xffc2d8, 0xfff5d6];
  for (let i = 0; i < 8; i += 1) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const mat = new THREE.LineBasicMaterial({
      color: meteorColors[i % meteorColors.length],
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    root.add(line);
    meteors.push({
      line,
      mat,
      period: 5.2 + rand() * 5.8,
      offset: rand() * 9.0,
      startX: -75 + rand() * 150,
      startY: 42 + rand() * 34,
      startZ: -65 - rand() * 55,
      dirX: (rand() > 0.5 ? 1 : -1) * (24 + rand() * 20),
      dirY: -(12 + rand() * 10),
      dirZ: 10 + rand() * 14,
    });
  }

  // 4. 10 Shimmering Arctic Ice-Crystal Horizon Light Pillars (authentic sub-zero optical phenomenon!)
  const pillarGroup = new THREE.Group();
  const pillarUniforms = { uTime: { value: 0 }, uPulse: { value: 0 } };
  const pillarMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: pillarUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vSeed = wp.x * 0.17 + wp.z * 0.23;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime, uPulse;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        float dx = (vUv.x - 0.5) * 3.8;
        float xFade = exp(-(dx * dx));
        float yFade = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
        float shimmer = 0.65 + 0.35 * sin(uTime * 1.4 + vSeed * 5.0);
        vec3 col = mix(vec3(1.0, 0.78, 0.38), vec3(0.38, 0.92, 0.88), smoothstep(0.15, 0.85, vUv.y));
        gl_FragColor = vec4(col, xFade * yFade * shimmer * (0.16 + uPulse * 0.12));
      }
    `,
  });
  const pillarGeo = new THREE.PlaneGeometry(2.6, 26);
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI * 0.88 + (i / 9) * Math.PI * 0.76;
    const rad = 52 + (i % 3) * 14;
    const p = new THREE.Mesh(pillarGeo, pillarMat);
    p.position.set(Math.cos(a) * rad, 11.5, Math.sin(a) * rad);
    p.lookAt(0, 11.5, 0);
    pillarGroup.add(p);
  }
  root.add(pillarGroup);

  // 5. 420 GPU Ascending Golden-Emerald Fairy Fireflies drifting around the Sanctuary & Landmarks
  const ffCount = 420;
  const ffPos = new Float32Array(ffCount * 3);
  const ffSeed = new Float32Array(ffCount * 4);
  for (let i = 0; i < ffCount; i += 1) {
    ffSeed[i * 4] = rand() * TAU;         // base angle
    ffSeed[i * 4 + 1] = 4.2 + rand() * 19.5; // radius covering lake, tree, ferris, carousel
    ffSeed[i * 4 + 2] = rand();           // height cycle phase
    ffSeed[i * 4 + 3] = rand();           // color / size
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  ffGeo.setAttribute('aSeed', new THREE.BufferAttribute(ffSeed, 4));
  const ffUniforms = { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uPulse: { value: 0 } };
  const ffMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: ffUniforms,
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime, uPixelRatio, uPulse;
      varying vec3 vCol;
      varying float vAlpha;
      void main() {
        float h = fract(aSeed.z + uTime * (0.032 + aSeed.w * 0.025));
        float ang = aSeed.x + uTime * (0.14 + (1.0 - aSeed.w) * 0.12) + sin(uTime * 0.9 + aSeed.x) * 0.25;
        float r = aSeed.y + sin(h * 6.283 + aSeed.x) * 1.1;
        vec3 p = vec3(cos(ang) * r, 0.35 + h * 13.5, sin(ang) * r);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float blink = 0.45 + 0.55 * sin(uTime * (3.0 + aSeed.w * 4.0) + aSeed.x * 12.0);
        gl_PointSize = clamp((1.8 + aSeed.w * 3.0) * uPixelRatio * (22.0 / max(1.0, -mv.z)), 1.2, 14.0);
        vCol = mix(vec3(1.0, 0.84, 0.42), vec3(0.42, 0.98, 0.82), step(0.68, aSeed.w));
        vAlpha = smoothstep(0.0, 0.14, h) * smoothstep(1.0, 0.78, h) * blink * (0.46 + uPulse * 0.2);
      }
    `,
    fragmentShader: `
      varying vec3 vCol;
      varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float core = smoothstep(0.48, 0.02, d);
        gl_FragColor = vec4(vCol * 1.3, core * vAlpha);
      }
    `,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  fireflies.frustumCulled = false;
  fireflies.visible = false;
  root.add(fireflies);

  return {
    update(time, { pixelRatio = 1, pulse = 0 } = {}) {
      vortexUniforms.uTime.value = time;
      vortexUniforms.uPixelRatio.value = pixelRatio;
      vortexUniforms.uPulse.value = pulse;

      pillarUniforms.uTime.value = time;
      pillarUniforms.uPulse.value = pulse;

      ffUniforms.uTime.value = time;
      ffUniforms.uPixelRatio.value = pixelRatio;
      ffUniforms.uPulse.value = pulse;

      constLineMat.opacity = 0.16 + Math.sin(time * 0.9) * 0.07 + pulse * 0.12;

      // Update continuous shooting-star cascade
      meteors.forEach((m) => {
        const cycle = (time + m.offset) % m.period;
        const dur = 1.15;
        if (cycle < dur) {
          const t = cycle / dur;
          const tailT = Math.max(0, t - 0.22);
          const pos = m.line.geometry.attributes.position.array;
          pos[0] = m.startX + m.dirX * t;
          pos[1] = m.startY + m.dirY * t;
          pos[2] = m.startZ + m.dirZ * t;
          pos[3] = m.startX + m.dirX * tailT;
          pos[4] = m.startY + m.dirY * tailT;
          pos[5] = m.startZ + m.dirZ * tailT;
          m.line.geometry.attributes.position.needsUpdate = true;
          m.mat.opacity = Math.sin(t * Math.PI) * 0.92;
          m.line.visible = true;
        } else {
          m.line.visible = false;
        }
      });
    },
  };
}
