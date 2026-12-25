import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mulberry32, TAU, DURATION, clamp, damp, makeGlowTexture } from './utils.js';

export function treeRadiusAt(y) {
  const t = clamp((y - 0.75) / 11.25, 0, 1);
  return 4.6 * Math.pow(1 - t, 0.85) + 0.035;
}

function makeStarShape(outer = 0.58, inner = 0.255, points = 5) {
  const shape = new THREE.Shape();
  const total = points * 2;
  for (let i = 0; i < total; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (i * Math.PI) / points + Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function makeStarFlareTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const cx = 128;
  const cy = 128;
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, 118);
  core.addColorStop(0, 'rgba(255,252,235,1)');
  core.addColorStop(0.14, 'rgba(255,226,148,0.85)');
  core.addColorStop(0.4, 'rgba(255,190,90,0.22)');
  core.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, 256, 256);

  const drawRay = (angle, len, thick, alpha) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, 'rgba(255,235,175,0)');
    g.addColorStop(0.5, `rgba(255,246,215,${alpha})`);
    g.addColorStop(1, 'rgba(255,235,175,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-len, -thick / 2, len * 2, thick);
    ctx.restore();
  };
  drawRay(0, 126, 4.5, 0.92);
  drawRay(Math.PI / 2, 110, 3.2, 0.72);
  drawRay(Math.PI / 4, 68, 2.0, 0.42);
  drawRay(-Math.PI / 4, 68, 2.0, 0.42);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createChristmasTree(scene, textures) {
  const random = mulberry32(241224);
  const tree = new THREE.Group();
  const foliage = new THREE.Group();
  const ornamentLayer = new THREE.Group();
  tree.add(foliage, ornamentLayer);
  scene.add(tree);

  // ==================== Winter.html Procedural Spiral Tree ====================
  // Scaled to match the plaza footprint (ground y = 0.08, summit star y ≈ 12.15, base radius ≈ 4.3)
  const W_SCALE = 1.85;
  const W_Y_OFFSET = 3.28 * W_SCALE + 0.08; // maps Winter.html floor (-3.28) to plaza y = 0.08
  const W_TURNS = 6.5;

  let wSeed = 1325;
  const wRandom = () => {
    wSeed = (Math.imul(wSeed, 1664525) + 1013904223) >>> 0;
    return wSeed / 4294967296;
  };
  const arrival = (p) => 0.74 + 8.7 * p - 1.85 * p * p;
  const wRadiusAt = (p) => (2.33 * Math.pow(1 - p, 0.84) + 0.04) * W_SCALE;
  const wYAt = (wy) => wy * W_SCALE + W_Y_OFFSET;
  const polar = (r, a, y) => new THREE.Vector3(r * Math.sin(a), y, r * Math.cos(a));
  const garlandPoint = (p) => polar(wRadiusAt(p) + 0.13 * W_SCALE, TAU * W_TURNS * p, wYAt(-2.75 + 5.85 * p));

  const winterUniforms = {
    t: { value: 9.5 },
    uRealTime: { value: 0 },
    uPointScale: { value: 1 },
    uPulse: { value: 0 },
    uThemeA: { value: new THREE.Color(0x085a3a) },
    uThemeB: { value: new THREE.Color(0x63d5c0) },
    uThemeMix: { value: 0 },
    uGlowTint: { value: new THREE.Color(1.0, 0.56, 0.12) },
    uGlowMix: { value: 0 },
    uRainbow: { value: 0 },
    uBaubleTint: { value: new THREE.Color(0xffffff) },
  };

  // Textured conifer bark trunk matching Winter.html
  const trunkHeight = 6.38 * W_SCALE;
  const trunkMaterial = new THREE.MeshStandardMaterial({
    color: 0x6a4130,
    map: textures.barkMap,
    normalMap: textures.barkNormal,
    normalScale: new THREE.Vector2(1.4, 1.4),
    bumpMap: textures.barkBump,
    bumpScale: 0.08,
    roughness: 0.92,
    metalness: 0.02,
  });
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035 * W_SCALE, 0.19 * W_SCALE, trunkHeight, 16),
    trunkMaterial,
  );
  trunk.position.y = 0.08 + trunkHeight / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  foliage.add(trunk);

  const treeAO = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 8.6),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    }),
  );
  treeAO.rotation.x = -Math.PI / 2;
  treeAO.position.y = 0.068;
  tree.add(treeAO);

  // Build radial needle sprays, glass baubles, spiral garland, and floating sparks
  const pos = [];
  const colors = [];
  const birth = [];
  const balls = [];
  const dots = [];
  const times = [];
  const widths = [];

  const dot = (v, b, w) => {
    dots.push(v.x, v.y, v.z);
    times.push(b);
    widths.push(w);
  };

  const glassBaseMat = new THREE.ShaderMaterial({
    uniforms: {
      tint: { value: new THREE.Vector3(1, 0.045, 0.12) },
      uThemeTint: winterUniforms.uBaubleTint,
      uThemeMix: winterUniforms.uThemeMix,
      uPulse: winterUniforms.uPulse,
    },
    vertexShader: `
      varying vec3 n;
      void main() {
        n = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 n;
      uniform vec3 tint;
      uniform vec3 uThemeTint;
      uniform float uThemeMix;
      uniform float uPulse;
      void main() {
        vec3 N = normalize(n);
        float l = max(0.0, dot(N, normalize(vec3(-0.45, 0.7, 0.6))));
        float rim = pow(1.0 - abs(N.z), 2.4);
        vec3 envRef = mix(vec3(0.18, 0.56, 0.72), vec3(1.0, 0.82, 0.52), smoothstep(-0.2, 0.7, N.x));
        vec3 baseTint = mix(tint, tint * 0.45 + uThemeTint * 0.65, uThemeMix * 0.72);
        vec3 col = baseTint * (0.28 + 0.92 * l + 0.42 * smoothstep(0.25, 0.6, -N.y))
          + envRef * rim * (0.65 + uPulse * 0.35)
          + pow(l, 68.0) * 1.15
          + pow(l, 16.0) * 0.18
          + 0.65 * (1.0 - smoothstep(0.04, 0.12, length(N.xy - vec2(-0.32, 0.41))));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const sphereGeo = new THREE.SphereGeometry(1, 20, 16);
  const paints = [
    [1, 0.045, 0.12],
    [1, 0.68, 0.13],
    [0.86, 0.98, 1],
  ].map((c) => {
    const m = glassBaseMat.clone();
    m.uniforms = {
      tint: { value: new THREE.Vector3(...c) },
      uThemeTint: winterUniforms.uBaubleTint,
      uThemeMix: winterUniforms.uThemeMix,
      uPulse: winterUniforms.uPulse,
    };
    return m;
  });

  for (let row = 0; row < 23; row += 1) {
    const h = row / 23;
    const count = Math.round(24 - 16 * h);
    for (let j = 0; j < count; j += 1) {
      const a = (TAU * (j + wRandom() * 0.55)) / count;
      const p = Math.max(0, Math.min(1, (Math.round(h * W_TURNS - a / TAU) + a / TAU) / W_TURNS));
      const b = arrival(p) - 0.59;
      const r = wRadiusAt(h) * (0.89 + 0.13 * wRandom());
      const y = wYAt(-2.67 + 5.68 * h);

      for (let i = 0; i < 155; i += 1) {
        const u = Math.sqrt(wRandom());
        const az = a + ((wRandom() - 0.5) * 7) / count;
        const start = polar(r * u, az, y + (0.21 - 0.39 * u + 0.13 * wRandom()) * W_SCALE);
        const end = start.clone().add(polar((0.07 + wRandom() * 0.19) * W_SCALE, az + (wRandom() - 0.5) * 2.3, (0.03 + wRandom() * 0.25) * W_SCALE));
        const c = 0.28 + 0.72 * wRandom();
        const frost = wRandom() < 0.055;
        pos.push(start.x, start.y, start.z, end.x, end.y, end.z);
        birth.push(b, b);
        colors.push(
          0.012, 0.14 * c, 0.11 * c,
          ...(frost ? [0.63 * c, 0.85 * c, 0.81 * c] : [0.08 * c, 0.63 * c, 0.38 * c]),
        );
      }

      if (j % 4 === 0 && h < 0.94) {
        const ball = new THREE.Mesh(sphereGeo, paints[(row + j / 4) % 3]);
        ornamentLayer.add(ball);
        balls.push({
          ball,
          b: b + 0.58,
          v: polar(r + 0.14 * W_SCALE, a, y - 0.21 * W_SCALE),
          r: (0.083 + wRandom() * 0.064) * W_SCALE,
        });
      }

      dot(polar(r, a, y + 0.04 * W_SCALE), b + 0.5, wRandom() * 16 + 8);
    }
  }

  function makeBufferGeo(data) {
    const g = new THREE.BufferGeometry();
    for (const [key, array] of Object.entries(data)) {
      g.setAttribute(key, new THREE.Float32BufferAttribute(array, key === 'position' || key === 'color' ? 3 : 1));
    }
    return g;
  }

  const needlesGeo = makeBufferGeo({ position: pos, color: colors, birth });
  const totalNeedleVerts = pos.length / 3;
  const needlesMat = new THREE.ShaderMaterial({
    uniforms: {
      t: winterUniforms.t,
      uPulse: winterUniforms.uPulse,
      uThemeA: winterUniforms.uThemeA,
      uThemeB: winterUniforms.uThemeB,
      uThemeMix: winterUniforms.uThemeMix,
    },
    vertexShader: `
      uniform float t;
      attribute float birth;
      attribute vec3 color;
      varying vec3 c;
      varying float vRadial;
      void main() {
        float d = max(0.0, t - birth);
        float k = smoothstep(0.0, 0.68, d);
        vec3 v = position;
        v.xz *= k;
        v.y += (1.0 - k) * length(position.xz) * 0.6 + sin(11.0 * d) * exp(-3.0 * d) * 0.34 * ${W_SCALE.toFixed(2)};
        c = color * k;
        vRadial = clamp(length(position.xz) / 4.2, 0.0, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(v, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uPulse, uThemeMix;
      uniform vec3 uThemeA, uThemeB;
      varying vec3 c;
      varying float vRadial;
      void main() {
        vec3 themeCol = mix(uThemeA, uThemeB, smoothstep(0.35, 0.92, vRadial)) * (0.45 + length(c) * 1.15);
        vec3 baseNeedle = pow(max(c, vec3(0.0)), vec3(1.42)) * 0.96;
        float ao = mix(0.46, 1.10, smoothstep(0.08, 0.86, vRadial));
        vec3 col = mix(baseNeedle, themeCol, uThemeMix * 0.82) * ao * (1.0 + uPulse * 0.32);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const needleSegments = new THREE.LineSegments(needlesGeo, needlesMat);
  needleSegments.frustumCulled = false;
  foliage.add(needleSegments);

  // Golden spiral garland dots + top star corona + drifting sparkler dust
  for (let i = 0; i <= 720; i += 1) {
    dot(garlandPoint(i / 720), arrival(i / 720), i % 6 ? 6 : 30);
  }
  dot(new THREE.Vector3(0, wYAt(3.32), 0), 7.6, 155);
  for (let i = 0; i < 360; i += 1) {
    const p = wRandom();
    dot(
      garlandPoint(p).add(polar(wRandom() * 0.3 * W_SCALE, wRandom() * TAU, 0)),
      arrival(p),
      -8 - wRandom() * 13,
    );
  }

  const glowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      t: winterUniforms.t,
      uRealTime: winterUniforms.uRealTime,
      uPointScale: winterUniforms.uPointScale,
      uPulse: winterUniforms.uPulse,
      uGlowTint: winterUniforms.uGlowTint,
      uGlowMix: winterUniforms.uGlowMix,
      uRainbow: winterUniforms.uRainbow,
    },
    vertexShader: `
      uniform float t, uRealTime, uPointScale, uPulse;
      attribute float birth, w;
      varying float k;
      varying float vSeed;
      varying float vHeight;
      void main() {
        float d = t - birth;
        float shimmer = 0.85 + 0.15 * sin(uRealTime * 4.0 + birth * 53.0);
        k = smoothstep(0.0, 0.12, d) * (shimmer + exp(-5.0 * abs(d))) * (1.0 + uPulse * 0.32);
        vec3 v = position;
        if (w < 0.0) {
          v.y += clamp(d, 0.0, 1.0) * 0.7 * ${W_SCALE.toFixed(2)};
          k *= 1.0 - smoothstep(0.05, 0.85, d);
        }
        vec4 mv = modelViewMatrix * vec4(v, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(abs(w) * uPointScale * (22.0 / max(2.0, -mv.z)), 1.4, 185.0);
        vSeed = birth;
        vHeight = v.y;
      }
    `,
    fragmentShader: `
      uniform float uRealTime, uGlowMix, uRainbow;
      uniform vec3 uGlowTint;
      varying float k;
      varying float vSeed;
      varying float vHeight;
      vec3 hue2rgb(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        vec3 baseTint = mix(vec3(1.0, 0.56, 0.12), uGlowTint, uGlowMix);
        if (uRainbow > 0.01) {
          vec3 rb = mix(vec3(1.0), hue2rgb(fract(vSeed * 0.21 + uRealTime * 0.08 + vHeight * 0.04)), 0.85);
          baseTint = mix(baseTint, rb, uRainbow);
        }
        vec3 col = baseTint * (exp(-4.0 * r) * 1.4 + 1.65 * exp(-80.0 * r * r));
        gl_FragColor = vec4(col, k * (1.0 - smoothstep(0.7, 1.0, r)));
      }
    `,
  });

  const dotsGeo = makeBufferGeo({ position: dots, birth: times, w: widths });
  const totalGlowDots = times.length;
  const glowPoints = new THREE.Points(dotsGeo, glowMat);
  glowPoints.frustumCulled = false;
  ornamentLayer.add(glowPoints);

  const spark = new THREE.Points(makeBufferGeo({ position: [0, 0, 0], birth: [0.5], w: [115] }), glowMat);
  spark.frustumCulled = false;
  ornamentLayer.add(spark);

  // Continuous Ambient Orbiting Golden Stardust Ribbon around the tree!
  const auraCount = 320;
  const auraPositions = new Float32Array(auraCount * 3);
  const auraSeeds = new Float32Array(auraCount * 3);
  for (let i = 0; i < auraCount; i += 1) {
    auraSeeds[i * 3] = i / auraCount;
    auraSeeds[i * 3 + 1] = random();
    auraSeeds[i * 3 + 2] = random();
  }
  const auraGeo = new THREE.BufferGeometry();
  auraGeo.setAttribute('position', new THREE.BufferAttribute(auraPositions, 3));
  auraGeo.setAttribute('aSeed', new THREE.BufferAttribute(auraSeeds, 3));
  const auraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uScatter: { value: 0 } },
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime, uPixelRatio, uScatter;
      varying float vAlpha;
      varying float vWarm;
      void main() {
        float h = fract(aSeed.x + uTime * 0.028);
        float y = 1.0 + h * 11.2;
        float angle = h * 18.84955 + uTime * 0.35 + aSeed.y * 1.4;
        float baseR = (4.6 * pow(max(1e-4, 1.0 - h), 0.85) + 0.55) * (1.0 + uScatter * 0.75);
        float r = baseR + (aSeed.z - 0.5) * 0.7;
        vec3 p = vec3(cos(angle) * r, y + sin(uTime * 1.8 + aSeed.y * 6.28) * 0.16, sin(angle) * r);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((1.6 + aSeed.z * 3.8) * uPixelRatio * (26.0 / -mv.z), 1.0, 14.0);
        vAlpha = smoothstep(0.0, 0.12, h) * smoothstep(1.0, 0.84, h) * (0.45 + 0.55 * sin(uTime * 3.2 + aSeed.y * 18.0));
        vWarm = aSeed.z;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying float vWarm;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float core = smoothstep(0.48, 0.02, d);
        vec3 col = mix(vec3(1.0, 0.85, 0.48), vec3(0.68, 0.94, 1.0), step(0.78, vWarm));
        gl_FragColor = vec4(col * 1.3, core * vAlpha * 0.75);
      }
    `,
  });
  const auraPoints = new THREE.Points(auraGeo, auraMat);
  auraPoints.frustumCulled = false;
  auraPoints.visible = false;
  tree.add(auraPoints);

  // Warm practical interior tree lights
  const treeLights = [];
  [[3.2, 0.8, 16.0], [8.2, 3.8, 13.0]].forEach(([y, angle, intensity]) => {
    const light = new THREE.PointLight(0xffb852, intensity, 16.5, 1.6);
    light.userData.perf = 'core';
    light.position.set(Math.cos(angle) * 1.15, y, Math.sin(angle) * 1.15);
    tree.add(light);
    treeLights.push({ light, base: intensity, phase: angle });
  });

  // 5-Pointed Golden Star Topper matching Winter.html + Cinema Anamorphic Flare
  const star = new THREE.Group();
  const STAR_Y = wYAt(3.33);
  star.position.set(0, STAR_Y, 0);

  const starBrassMat = new THREE.MeshStandardMaterial({
    color: 0xffdb62,
    emissive: 0xffab22,
    emissiveIntensity: 1.25,
    metalness: 0.35,
    roughness: 0.25,
    toneMapped: false,
  });
  const starMainGeo = new THREE.ExtrudeGeometry(makeStarShape(0.42 * W_SCALE, 0.18 * W_SCALE, 5), {
    depth: 0.06 * W_SCALE,
    bevelEnabled: true,
    bevelSize: 0.02 * W_SCALE,
    bevelThickness: 0.03 * W_SCALE,
    bevelSegments: 2,
  });
  starMainGeo.center();
  const starMain = new THREE.Mesh(starMainGeo, starBrassMat);
  star.add(starMain);
  star.userData.interactive = 'star';
  star.traverse((child) => { child.userData.interactive = 'star'; });
  tree.add(star);

  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeStarFlareTexture(),
    color: 0xffda86,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  starGlow.position.copy(star.position);
  starGlow.scale.set(2.8, 2.8, 1);
  tree.add(starGlow);

  // Soft Volumetric Celestial Light Shaft descending onto the Star
  const celestialShaft = new THREE.Mesh(
    new THREE.ConeGeometry(7.6, 22.0, 48, 1, true),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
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
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          float edge = abs(dot(normalize(vNormalV), normalize(vViewDir)));
          float softEdge = smoothstep(0.08, 0.72, edge);
          float vFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
          vec3 col = mix(vec3(0.42, 0.85, 0.96), vec3(1.0, 0.86, 0.56), smoothstep(0.25, 0.95, vUv.y));
          gl_FragColor = vec4(col, softEdge * vFade * 0.022);
        }
      `,
    }),
  );
  celestialShaft.position.set(0, 12.2, 0);
  tree.add(celestialShaft);

  // Plush crimson velvet tree skirt & brass sanctuary terrace rim
  const brassCapMat = new THREE.MeshPhysicalMaterial({
    color: 0xeac76e,
    metalness: 0.9,
    roughness: 0.16,
    roughnessMap: textures.metalRoughness,
    clearcoat: 0.85,
  });
  const skirtMat = new THREE.MeshPhysicalMaterial({
    color: 0x7d1626,
    roughness: 0.86,
    bumpMap: textures.fabricBump,
    bumpScale: 0.04,
    sheen: 1.0,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(0xd45668),
  });
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 1.42, 0.25, 48), skirtMat);
  collar.position.y = 0.17;
  collar.receiveShadow = true;
  tree.add(collar);
  const collarTrim = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.03, 8, 56), brassCapMat);
  collarTrim.rotation.x = Math.PI / 2;
  collarTrim.position.y = 0.08;
  tree.add(collarTrim);

  const candleGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfff2cc,
    emissive: 0xffb442,
    emissiveIntensity: 1.75,
    toneMapped: false,
  });
  for (let cl = 0; cl < 6; cl += 1) {
    const ca = (cl / 6) * TAU + 0.48;
    const cr = 3.85;
    const lantern = new THREE.Group();
    lantern.position.set(Math.cos(ca) * cr, 0.08, Math.sin(ca) * cr);
    const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.07, 8), brassCapMat);
    lBase.position.y = 0.035;
    const lGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 8), candleGlassMat);
    lGlass.position.y = 0.21;
    const lRoof = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.14, 8), brassCapMat);
    lRoof.position.y = 0.42;
    const lGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture(),
      color: 0xffc668,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    lGlow.position.y = 0.24;
    lGlow.scale.set(1.6, 1.6, 1);
    lantern.add(lBase, lGlass, lRoof, lGlow);
    tree.add(lantern);
  }

  const terraceRimBrass = new THREE.Mesh(new THREE.TorusGeometry(4.28, 0.036, 10, 96), brassCapMat);
  terraceRimBrass.rotation.x = Math.PI / 2;
  terraceRimBrass.position.y = 0.085;
  tree.add(terraceRimBrass);
  const terraceRimGlow = new THREE.Mesh(
    new THREE.RingGeometry(4.12, 4.44, 96),
    new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  terraceRimGlow.rotation.x = -Math.PI / 2;
  terraceRimGlow.position.y = 0.074;
  tree.add(terraceRimGlow);

  // Richly wrapped Luxury Velvet Gift Boxes
  const gifts = [];
  const giftPositions = [
    [-2.45, 1.25, 1.05, 0x6b1020],
    [-1.25, 2.45, 0.88, 0xa88038],
    [0.1, 2.85, 1.15, 0x123e32],
    [1.6, 2.2, 0.9, 0x162d4e],
    [2.75, 0.95, 1.12, 0x9b7432],
    [-3.25, -0.3, 0.76, 0x164a3b],
    [2.7, -1.25, 0.8, 0x631122],
  ];
  giftPositions.forEach(([x, z, size, giftColor], index) => {
    const gift = new THREE.Group();
    const height = size * (0.78 + random() * 0.42);
    const width = size * (0.86 + random() * 0.25);

    const material = new THREE.MeshPhysicalMaterial({
      color: giftColor,
      roughness: 0.52,
      bumpMap: textures.fabricBump,
      bumpScale: 0.032,
      sheen: 0.7,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0xfff2da),
      clearcoat: 0.22,
      clearcoatRoughness: 0.38,
    });
    const ribbonMaterial = new THREE.MeshPhysicalMaterial({
      color: index % 2 ? 0x991a2c : 0xeac66c,
      metalness: 0.56,
      roughness: 0.26,
      roughnessMap: textures.metalRoughness,
      clearcoat: 0.6,
    });

    const giftAO = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 1.65, size * 1.65),
      new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, opacity: 0.62, depthWrite: false }),
    );
    giftAO.rotation.x = -Math.PI / 2;
    giftAO.position.y = 0.008;
    gift.add(giftAO);

    const box = new THREE.Mesh(new RoundedBoxGeometry(width, height, size, 3, 0.035), material);
    box.position.y = height / 2;
    box.castShadow = true;
    box.receiveShadow = true;
    gift.add(box);

    const bandA = new THREE.Mesh(new THREE.BoxGeometry(width * 0.13, height + 0.025, size + 0.025), ribbonMaterial);
    bandA.position.y = height / 2;
    const bandB = new THREE.Mesh(new THREE.BoxGeometry(width + 0.025, height + 0.025, size * 0.12), ribbonMaterial);
    bandB.position.y = height / 2;
    gift.add(bandA, bandB);

    const lid = new THREE.Group();
    lid.position.y = height + 0.025;
    const lidMesh = new THREE.Mesh(new RoundedBoxGeometry(width + 0.075, 0.13, size + 0.075, 2, 0.025), material);
    lid.add(lidMesh);
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.085, 0),
        new THREE.Vector3(side * width * 0.25, 0.405, 0.03),
        new THREE.Vector3(side * width * 0.38, 0.255, 0),
        new THREE.Vector3(side * width * 0.2, 0.095, -0.02),
        new THREE.Vector3(0, 0.085, 0),
      ], true);
      const bow = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.036, 6, true), ribbonMaterial);
      bow.scale.z = 0.6;
      lid.add(bow);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 8), ribbonMaterial);
    knot.position.y = 0.105;
    lid.add(knot);
    gift.add(lid);

    const openGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture(),
      color: 0xffd880,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    openGlow.position.y = height + 0.24;
    openGlow.scale.set(size * 2.6, size * 2.6, 1);
    gift.add(openGlow);

    gift.position.set(x, 0.06, z);
    gift.rotation.y = (random() - 0.5) * 0.72;
    gift.userData = {
      interactive: 'gift',
      giftIndex: index,
      opened: false,
      lid,
      box,
      openGlow,
      height,
      baseLidY: lid.position.y,
      hoverScale: 1,
    };
    gift.traverse((child) => {
      child.userData.interactive = 'gift';
      child.userData.giftIndex = index;
    });
    gifts.push(gift);
    tree.add(gift);
  });

  // Floating refractive Arctic crystals & gilded celestial stars
  const floating = [];
  const floatingBases = [];
  const crystalMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xcbf4fa,
    metalness: 0.08,
    roughness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    iridescence: 0.88,
    emissive: 0x3b96c4,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.84,
    envMapIntensity: 2.0,
  });
  const floatGold = new THREE.MeshPhysicalMaterial({
    color: 0xf0c96d,
    metalness: 0.85,
    roughness: 0.18,
    roughnessMap: textures.metalRoughness,
    clearcoat: 0.9,
    emissive: 0x805416,
    emissiveIntensity: 0.36,
  });
  for (let i = 0; i < 10; i += 1) {
    const isCrystal = i % 2 === 0;
    const object = new THREE.Mesh(
      isCrystal
        ? new THREE.OctahedronGeometry(0.26, 1)
        : new THREE.ExtrudeGeometry(makeStarShape(0.27, 0.125), { depth: 0.075, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }),
      isCrystal ? crystalMaterial : floatGold,
    );
    if (!isCrystal) object.geometry.center();
    const angle = (i * TAU) / 10 + 0.2;
    const radius = 6.15 + (i % 3) * 0.65;
    const base = new THREE.Vector3(Math.cos(angle) * radius, 1.9 + (i % 5) * 1.05, Math.sin(angle) * radius);
    object.position.copy(base);
    if (isCrystal) object.scale.set(0.72, 1.32, 0.72);
    object.userData = { interactive: 'floating', floatIndex: i, isCrystal };
    floating.push(object);
    floatingBases.push(base);
    tree.add(object);
  }

  // ========== 3,600-Particle GPU 4-Formation Christmas Tree Morph Engine ==========
  const morphCount = 3600;
  const mTree = new Float32Array(morphCount * 3);
  const mGalaxy = new Float32Array(morphCount * 3);
  const mHeart = new Float32Array(morphCount * 3);
  const mHelix = new Float32Array(morphCount * 3);
  const mSeed = new Float32Array(morphCount * 3);
  const mRnd = mulberry32(20261229);

  for (let i = 0; i < morphCount; i += 1) {
    const u = i / morphCount;
    const r1 = mRnd();
    const r2 = mRnd();
    const r3 = mRnd();

    const ty = 1.0 + u * 10.9;
    const tAng = i * 2.39996 + r1 * 0.4;
    const tRad = treeRadiusAt(ty) * (0.72 + r2 * 0.36) + 0.16;
    mTree[i * 3] = Math.cos(tAng) * tRad;
    mTree[i * 3 + 1] = ty;
    mTree[i * 3 + 2] = Math.sin(tAng) * tRad;

    const arm = i % 3;
    const gRad = 0.85 + Math.pow(r1, 0.72) * 12.6;
    const gAng = arm * (TAU / 3) + gRad * 0.48 + (r2 - 0.5) * (0.45 + gRad * 0.045);
    const gThickness = (r3 - 0.5) * (2.6 * Math.exp(-gRad * 0.18) + 0.55);
    mGalaxy[i * 3] = Math.cos(gAng) * gRad;
    mGalaxy[i * 3 + 1] = 6.2 + gThickness + Math.sin(gAng * 2.0) * 0.45;
    mGalaxy[i * 3 + 2] = Math.sin(gAng) * gRad;

    const ht = r1 * TAU;
    const hx = 16.0 * Math.pow(Math.sin(ht), 3);
    const hy = 13.0 * Math.cos(ht) - 5.0 * Math.cos(2 * ht) - 2.0 * Math.cos(3 * ht) - Math.cos(4 * ht);
    const shell = 0.62 + 0.38 * Math.pow(r2, 0.45);
    const hz = (r3 - 0.5) * 6.8 * Math.sqrt(Math.max(0.05, 1.0 - (shell - 0.6) * (shell - 0.6) * 2.0));
    mHeart[i * 3] = hx * 0.34 * shell;
    mHeart[i * 3 + 1] = 7.2 + hy * 0.34 * shell;
    mHeart[i * 3 + 2] = hz * 0.42;

    const hY = 1.1 + u * 13.4;
    const isRung = i % 7 === 0;
    const strand = i % 2;
    const hTheta = hY * 0.82 + strand * Math.PI;
    const hRadius = (3.4 - u * 1.15) * (isRung ? (r2 * 2.0 - 1.0) : (0.9 + r2 * 0.22));
    mHelix[i * 3] = Math.cos(hTheta) * hRadius + (r3 - 0.5) * 0.28;
    mHelix[i * 3 + 1] = hY;
    mHelix[i * 3 + 2] = Math.sin(hTheta) * hRadius + (r1 - 0.5) * 0.28;

    mSeed[i * 3] = r1;
    mSeed[i * 3 + 1] = r2;
    mSeed[i * 3 + 2] = r3;
  }

  const morphGeo = new THREE.BufferGeometry();
  morphGeo.setAttribute('position', new THREE.BufferAttribute(mTree, 3));
  morphGeo.setAttribute('aGalaxy', new THREE.BufferAttribute(mGalaxy, 3));
  morphGeo.setAttribute('aHeart', new THREE.BufferAttribute(mHeart, 3));
  morphGeo.setAttribute('aHelix', new THREE.BufferAttribute(mHelix, 3));
  morphGeo.setAttribute('aSeed', new THREE.BufferAttribute(mSeed, 3));

  const morphUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: 1 },
    uGalaxy: { value: 0 },
    uHeart: { value: 0 },
    uHelix: { value: 0 },
    uParty: { value: 0 },
  };
  const morphMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: morphUniforms,
    vertexShader: `
      attribute vec3 aGalaxy;
      attribute vec3 aHeart;
      attribute vec3 aHelix;
      attribute vec3 aSeed;
      uniform float uTime, uPixelRatio, uGalaxy, uHeart, uHelix, uParty;
      varying vec3 vColor;
      varying float vAlpha;

      mat2 rot2(float a) {
        float s = sin(a), c = cos(a);
        return mat2(c, -s, s, c);
      }

      void main() {
        float wForm = clamp(uGalaxy + uHeart + uHelix, 0.0, 1.0);
        float wTree = max(0.0, 1.0 - wForm);

        vec3 gPos = aGalaxy;
        gPos.xz = rot2(uTime * 0.24 + aSeed.x * 0.15) * gPos.xz;
        gPos.y += sin(uTime * 1.4 + aSeed.y * 6.283) * 0.22;

        vec3 hPos = aHeart;
        float beat = 1.0 + 0.075 * pow(max(0.0, sin(uTime * 3.4)), 4.0);
        hPos = (hPos - vec3(0.0, 7.2, 0.0)) * beat + vec3(0.0, 7.2 + sin(uTime * 1.2) * 0.28, 0.0);
        hPos.xz = rot2(sin(uTime * 0.55) * 0.42) * hPos.xz;

        vec3 dPos = aHelix;
        dPos.xz = rot2(uTime * 0.52) * dPos.xz;
        dPos.y += sin(uTime * 2.2 + aSeed.x * 6.283) * 0.16;

        vec3 p = position * wTree + gPos * uGalaxy + hPos * uHeart + dPos * uHelix;

        float trans = sin(wForm * 3.14159) * 0.85;
        p.xz = rot2(trans * (0.4 + aSeed.y * 0.6)) * p.xz;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;

        float twinkle = 0.62 + 0.38 * sin(uTime * (2.6 + aSeed.z * 3.8) + aSeed.x * 18.0);
        float baseSize = mix(1.9, 4.4, wForm) + aSeed.y * 2.8;
        gl_PointSize = clamp(baseSize * uPixelRatio * (26.0 / max(1.0, -mv.z)), 1.2, 18.0);

        vec3 cTree = mix(vec3(1.0, 0.84, 0.48), vec3(0.66, 0.94, 1.0), step(0.76, aSeed.z));
        vec3 cGalaxy = mix(vec3(1.0, 0.82, 0.42), vec3(0.28, 0.88, 1.0), smoothstep(0.15, 0.85, aSeed.x));
        cGalaxy = mix(cGalaxy, vec3(0.72, 0.46, 1.0), step(0.75, aSeed.y));
        vec3 cHeart = mix(vec3(1.0, 0.36, 0.58), vec3(1.0, 0.84, 0.56), aSeed.y * 0.72);
        vec3 cHelix = mix(vec3(0.24, 0.96, 0.82), vec3(1.0, 0.78, 0.36), step(0.5, aSeed.z));

        vec3 col = cTree * wTree + cGalaxy * uGalaxy + cHeart * uHeart + cHelix * uHelix;
        if (uParty > 0.05) {
          vec3 rainbow = 0.55 + 0.45 * cos(uTime * 3.2 + p.y * 0.55 + vec3(0.0, 2.1, 4.2));
          col = mix(col, rainbow * 1.25, uParty * 0.75);
        }
        vColor = col * (0.95 + wForm * 0.28);
        vAlpha = twinkle * mix(0.26 + uParty * 0.45, 0.94, wForm);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float core = smoothstep(0.48, 0.04, d);
        float hot = smoothstep(0.22, 0.0, d);
        gl_FragColor = vec4(vColor + vec3(0.35) * hot, core * vAlpha);
      }
    `,
  });
  const morphCloud = new THREE.Points(morphGeo, morphMat);
  morphCloud.frustumCulled = false;
  tree.add(morphCloud);

  // Expanding 3D Magic Shockwave Ring
  const shockMat = new THREE.MeshBasicMaterial({
    color: 0xffd87a,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.0, 72), shockMat);
  shockRing.rotation.x = -Math.PI / 2;
  shockRing.position.y = 0.095;
  shockRing.scale.setScalar(3.8);
  tree.add(shockRing);

  let formationMode = 'tree';
  let wGalaxy = 0;
  let wHeart = 0;
  let wHelix = 0;
  let wParty = 0;
  let shockAge = 10;

  // Controls the Winter.html spiral draw-up animation when entering Wonderland
  let winterClock = 9.5;
  let bloomTriggered = false;

  function setFormation() {
    // Strictly preserve Christmas Tree formation (disable heart/helix/galaxy/party morphs)
    formationMode = 'tree';
    shockAge = 0;
    shockMat.color.setHex(0xffe092);
  }

  const TREE_THEMES = {
    classic: { label: 'Emerald Classic', mix: 0, a: 0x085a3a, b: 0x63d5c0, bulb: 0xffba42, tint: 0xff8f1f, tintMix: 0, rainbow: 0, orn: 0xffffff },
    ice: { label: 'Frost Silver', mix: 0.92, a: 0x4f7aa6, b: 0xe2f2ff, bulb: 0x9fe0ff, tint: 0x9fe0ff, tintMix: 0.85, rainbow: 0, orn: 0xc4dcff },
    gold: { label: 'Royal Gold', mix: 0.86, a: 0x7a5a1c, b: 0xf6dc92, bulb: 0xffcf6a, tint: 0xffd98a, tintMix: 0.65, rainbow: 0, orn: 0xffe2a0 },
    sakura: { label: 'Sakura Pink', mix: 0.9, a: 0xa84a72, b: 0xffd6e6, bulb: 0xff8fbf, tint: 0xff8fbf, tintMix: 0.82, rainbow: 0, orn: 0xffc4dc },
    aurora: { label: 'Aurora Prism', mix: 0.9, a: 0x168a78, b: 0x8a5ae0, bulb: 0x9effe8, tint: 0x9effe8, tintMix: 0.45, rainbow: 1, orn: 0xc8fff0 },
  };
  const themeState = {
    mix: 0,
    a: new THREE.Color(0x085a3a),
    b: new THREE.Color(0x63d5c0),
    tint: new THREE.Color(0xff8f1f),
    tintMix: 0,
    rainbow: 0,
    orn: new THREE.Color(0xffffff),
  };
  let themeFrom = null;
  let themeTo = null;
  let themeT = 1;
  let themeName = 'classic';

  function snapshotTheme() {
    return {
      mix: themeState.mix,
      a: themeState.a.clone(),
      b: themeState.b.clone(),
      tint: themeState.tint.clone(),
      tintMix: themeState.tintMix,
      rainbow: themeState.rainbow,
      orn: themeState.orn.clone(),
    };
  }
  function presetTheme(p) {
    return {
      mix: p.mix,
      a: new THREE.Color(p.a),
      b: new THREE.Color(p.b),
      tint: new THREE.Color(p.tint),
      tintMix: p.tintMix,
      rainbow: p.rainbow,
      orn: new THREE.Color(p.orn),
    };
  }
  function applyThemeState() {
    winterUniforms.uThemeMix.value = themeState.mix;
    winterUniforms.uThemeA.value.copy(themeState.a);
    winterUniforms.uThemeB.value.copy(themeState.b);
    winterUniforms.uGlowTint.value.copy(themeState.tint);
    winterUniforms.uGlowMix.value = themeState.tintMix;
    winterUniforms.uRainbow.value = themeState.rainbow;
    winterUniforms.uBaubleTint.value.copy(themeState.orn);
  }
  function setTheme(name) {
    if (!TREE_THEMES[name]) return;
    themeName = name;
    themeFrom = snapshotTheme();
    themeTo = presetTheme(TREE_THEMES[name]);
    themeT = 0;
    shockAge = 0;
    shockMat.color.setHex(TREE_THEMES[name].bulb);
  }
  function updateTheme(dt) {
    if (themeT >= 1 || !themeTo) return;
    themeT = Math.min(1, themeT + dt / 1.9);
    const k = themeT * themeT * (3 - 2 * themeT);
    themeState.mix = THREE.MathUtils.lerp(themeFrom.mix, themeTo.mix, k);
    themeState.tintMix = THREE.MathUtils.lerp(themeFrom.tintMix, themeTo.tintMix, k);
    themeState.rainbow = THREE.MathUtils.lerp(themeFrom.rainbow, themeTo.rainbow, k);
    for (const key of ['a', 'b', 'tint', 'orn']) themeState[key].lerpColors(themeFrom[key], themeTo[key], k);
    applyThemeState();
  }

  let hoveredTarget = null;

  function reset() {
    setFormation('tree');
    winterClock = 0;
    bloomTriggered = true;
    foliage.scale.set(1, 1, 1);
    foliage.rotation.set(0, 0, 0);
    ornamentLayer.scale.set(1, 1, 1);
    ornamentLayer.rotation.set(0, 0, 0);
    star.rotation.z = 0;
    gifts.forEach((gift) => {
      gift.userData.opened = false;
      gift.userData.openAmount = 0;
      gift.userData.lid.position.y = gift.userData.baseLidY;
      gift.userData.lid.rotation.set(0, 0, 0);
      gift.userData.openGlow.material.opacity = 0;
    });
    floating.forEach((object, index) => {
      object.position.copy(floatingBases[index]);
      object.userData.grabbed = false;
    });
  }

  let qualityDetail = 1;
  let lodDetail = 1;
  function applyFoliageDetail() {
    // Never truncate needle rows or spiral dots by drawRange (rows are ordered bottom-to-top,
    // so reducing drawRange clips off the upper cone of the tree). Keep the full tree intact.
    needlesGeo.setDrawRange(0, totalNeedleVerts);
    dotsGeo.setDrawRange(0, totalGlowDots);
  }

  return {
    star,
    gifts,
    floating,
    reset,
    setFormation,
    getFormation: () => formationMode,
    setTheme,
    getTheme: () => themeName,
    themes: TREE_THEMES,
    setHovered(target) { hoveredTarget = target; },
    update(time, dt, { scatter = 0, pulse = 0, wind = 0, pixelRatio = 1, motionScale = 1, intro = 1, cameraDistance = 20 }) {
      const cycle = (time * TAU) / DURATION;
      const motion = Math.max(0.08, motionScale);

      // Trigger the Winter.html spiral bloom once when the user opens the letter and enters Wonderland
      if (intro < 0.98 && !bloomTriggered) {
        bloomTriggered = true;
        winterClock = 0;
      }
      if (bloomTriggered) {
        winterClock = Math.min(12.0, winterClock + dt * 1.25);
      } else {
        winterClock = 9.5;
      }

      const targetLod = cameraDistance > 34 ? 0.58 : cameraDistance > 24 ? 0.72 : cameraDistance > 18 ? 0.86 : 1;
      const nextLod = damp(lodDetail, targetLod, 3.2, dt);
      if (Math.abs(nextLod - lodDetail) > 0.0015) {
        lodDetail = nextLod;
        applyFoliageDetail();
      }

      winterUniforms.t.value = winterClock;
      winterUniforms.uRealTime.value = time;
      winterUniforms.uPointScale.value = pixelRatio * (Math.max(480, window.innerHeight) / 800);
      winterUniforms.uPulse.value = pulse;
      updateTheme(dt);

      auraMat.uniforms.uTime.value = time;
      auraMat.uniforms.uPixelRatio.value = pixelRatio;
      auraMat.uniforms.uScatter.value = 0;

      // Strictly lock formation to the Christmas Tree (no Heart/Helix/Galaxy morphs)
      const tGalaxy = 0;
      const tHeart = 0;
      const tHelix = 0;
      const tParty = 0;
      wGalaxy = 0;
      wHeart = 0;
      wHelix = 0;
      wParty = 0;

      morphUniforms.uTime.value = time;
      morphUniforms.uPixelRatio.value = pixelRatio;
      morphUniforms.uGalaxy.value = wGalaxy;
      morphUniforms.uHeart.value = wHeart;
      morphUniforms.uHelix.value = wHelix;
      morphUniforms.uParty.value = wParty;

      // Animate trunk growth + spiral sparkler + glass baubles (exact Winter.html choreography)
      const wt = winterClock;
      const sparkP = clamp((8.7 - Math.sqrt(Math.max(0, 8.7 * 8.7 - 7.4 * (wt - 0.74)))) / 3.7, 0, 1);
      spark.position.copy(garlandPoint(sparkP));
      spark.visible = sparkP < 1 && wt > 0.5;

      const trunkScaleY = Math.max(0.001, clamp((wt + 0.3) / 7.7, 0, 1));
      trunk.scale.y = trunkScaleY;
      trunk.position.y = 0.08 + (trunkHeight * 0.5) * trunkScaleY;

      for (let i = 0; i < balls.length; i += 1) {
        const { ball, b, v, r } = balls[i];
        const d = Math.max(0, wt - b);
        ball.visible = d > 0;
        ball.position.copy(v);
        ball.position.x += 0.18 * W_SCALE * Math.sin(9 * d) * Math.exp(-2 * d);
        ball.scale.setScalar(r * clamp(d * 3, 0, 1));
      }

      // Gracefully swirl-dissolve solid tree when morphed into Galaxy/Heart/Helix
      const formAmount = clamp(wGalaxy + wHeart + wHelix, 0, 1);
      // Only show the 3,600-particle morph cloud when morphing into Galaxy/Heart/Helix/Party
      morphCloud.visible = formAmount > 0.015 || wParty > 0.05;
      const treeSolidScale = Math.max(0.001, 1 - formAmount * 0.96);
      foliage.visible = treeSolidScale > 0.03;
      ornamentLayer.visible = treeSolidScale > 0.03;
      const rotY = time * 0.20 * motion + formAmount * 1.45 + wParty * Math.sin(time * 2.2) * 0.12;
      foliage.scale.set(treeSolidScale, treeSolidScale * (1 + formAmount * 0.18), treeSolidScale);
      foliage.rotation.y = rotY;
      foliage.rotation.z = wind * 0.008;
      ornamentLayer.scale.setScalar(treeSolidScale);
      ornamentLayer.rotation.y = rotY;
      ornamentLayer.rotation.z = wind * 0.008;

      if (shockAge < 2.2) {
        shockAge += dt;
        const p = clamp(shockAge / 2.2, 0, 1);
        shockRing.visible = true;
        shockRing.scale.setScalar(3.8 + Math.pow(p, 0.72) * 14.2);
        shockMat.opacity = (1 - p) * (1 - p) * 0.78;
      } else {
        shockRing.visible = false;
      }
      terraceRimGlow.material.opacity = 0.22 + Math.sin(time * 2.4) * 0.05 + formAmount * 0.25 + wParty * 0.22;

      treeLights.forEach(({ light, base, phase }) => {
        light.intensity = base * (0.9 + Math.sin(time * 2.4 + phase) * 0.1 + pulse * 0.55) * clamp(wt / 4.5, 0.15, 1);
      });

      // Summit star scales up as the spiral arrives at the top (t ~ 7.45 in Winter.html)
      const starHovered = hoveredTarget?.type === 'star';
      const starBloom = Math.max(0.001, clamp((wt - 7.45) * 2.5, 0, 1));
      star.position.y = STAR_Y;
      star.rotation.y = 0.35 * Math.sin(time) + (starHovered ? Math.sin(time * 3) * 0.12 : 0);
      star.rotation.z = Math.sin(cycle * 2) * 0.03 + scatter * 0.12;
      const targetStarScale = starBloom * (starHovered ? 1.16 : 1) * (1 - formAmount * 0.35);
      star.scale.setScalar(damp(star.scale.x, targetStarScale, 10, dt));
      starBrassMat.emissiveIntensity = 1.2 + Math.sin(cycle * 4) * 0.14 + pulse * 0.85 + (starHovered ? 0.55 : 0);
      starGlow.position.y = star.position.y;
      starGlow.material.opacity = (0.3 + Math.sin(cycle * 4) * 0.05 + pulse * 0.18 + (starHovered ? 0.14 : 0)) * starBloom;

      floating.forEach((object, index) => {
        if (object.userData.grabbed) return;
        const base = floatingBases[index];
        const isHovered = hoveredTarget?.type === 'floating' && hoveredTarget.index === index;
        object.position.set(
          base.x * (1 + scatter * 0.75) + Math.sin(cycle + index) * 0.13 * motion,
          base.y + Math.sin(cycle * 2 + index * 1.7) * 0.24 * motion + scatter * (index % 3) * 0.5 + (isHovered ? 0.2 : 0),
          base.z * (1 + scatter * 0.75) + Math.cos(cycle + index) * 0.13 * motion,
        );
        object.rotation.y = cycle * (index % 2 ? 1 : -1) + index + (isHovered ? time * 1.4 : 0);
        object.rotation.z = Math.sin(cycle * 2 + index) * 0.16;
      });

      gifts.forEach((gift, index) => {
        const data = gift.userData;
        const target = data.opened ? 1 : 0;
        const isHovered = hoveredTarget?.type === 'gift' && hoveredTarget.index === index;
        data.openAmount = damp(data.openAmount || 0, target, 4.2, dt);
        data.hoverScale = damp(data.hoverScale || 1, isHovered ? 1.08 : 1, 9, dt);
        gift.scale.setScalar(data.hoverScale);
        data.lid.position.y = data.baseLidY + data.openAmount * 0.8 + (isHovered && !data.opened ? 0.08 : 0);
        data.lid.rotation.z = data.openAmount * (index % 2 ? -0.82 : 0.82);
        data.openGlow.material.opacity = data.openAmount * (0.64 + Math.sin(time * 3.5 + index) * 0.12);
      });
    },
    setQuality(tier) {
      const high = tier === 'high';
      const medium = tier === 'medium';
      qualityDetail = high ? 1 : medium ? 0.84 : 0.62;
      applyFoliageDetail();
      auraPoints.visible = false;
    },
    grab(index, position) {
      if (floating[index]) {
        floating[index].userData.grabbed = true;
        if (position) floating[index].position.copy(position);
      }
    },
    moveGrabbed(index, position) {
      if (floating[index]?.userData.grabbed) floating[index].position.copy(position);
    },
    release(index) {
      if (floating[index]) floating[index].userData.grabbed = false;
    },
    openGift(index) {
      const gift = gifts[index];
      if (!gift || gift.userData.opened) return null;
      gift.userData.opened = true;
      return gift.position.clone().add(new THREE.Vector3(0, gift.userData.height + 0.4, 0));
    },
  };
}
