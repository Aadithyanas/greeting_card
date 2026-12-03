import * as THREE from 'three';
import { TAU, mulberry32, makeGlowTexture } from './utils.js';

/**
 * Grand Whole-Scene Architectural & Atmospheric Centerpiece (Zero extra PointLights, 60 FPS GPU-friendly):
 * 1. Monumental 24m Northern Ice-Crystal Fairytale Palace crowning the snowy ridge behind the Christmas Tree
 * 2. Sweeping 360-Bulb Aerial Edison Fairy-Light Canopy unifying the entire plaza into a warm festival square
 * 3. 24 Floating Illuminated Ice-Crystal Lotus Lanterns glowing across the mirror ice lake
 * 4. 120 GPU Cinematic Foreground Bokeh Snow Orbs for true f/1.2 film-lens depth of field
 */
export function createGrandArchitecture(scene, textures) {
  const root = new THREE.Group();
  scene.add(root);

  const rand = mulberry32(20261224);
  const glowTex = makeGlowTexture();
  const interactives = [];

  const iceMarbleMat = new THREE.MeshStandardMaterial({
    color: 0x86a8c8,
    map: textures.stoneMap,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.44,
    metalness: 0.16,
    emissive: 0x0b1f38,
    emissiveIntensity: 0.22,
  });
  // Architectural warm-gold uplighting wash + cool alpine moonlight spire rim (zero extra PointLights!)
  iceMarbleMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCastleWorld;\nvarying vec3 vCastleNormal;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvCastleWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvCastleNormal = normalize(mat3(modelMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCastleWorld;\nvarying vec3 vCastleNormal;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float wallUplight = smoothstep(14.8, 3.2, vCastleWorld.y) * smoothstep(1.2, 3.6, vCastleWorld.y);
        float bayScallop = 0.68 + 0.32 * cos(vCastleWorld.x * 1.12);
        float frontBias = smoothstep(-0.3, 0.8, vCastleNormal.z) * 0.65 + 0.35;
        vec3 warmFlood = vec3(0.42, 0.27, 0.105) * wallUplight * bayScallop * frontBias;
        float spireMoon = smoothstep(10.5, 22.5, vCastleWorld.y) * (0.5 + 0.5 * max(0.0, vCastleNormal.y));
        vec3 coolRim = vec3(0.045, 0.115, 0.22) * spireMoon;
        totalEmissiveRadiance += warmFlood + coolRim;`,
      );
  };
  iceMarbleMat.customProgramCacheKey = () => 'castle-uplight-v1';
  const castleRoofMat = new THREE.MeshPhysicalMaterial({
    color: 0x112e58,
    metalness: 0.48,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.14,
    emissive: 0x091d3a,
    emissiveIntensity: 0.32,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xeac26c,
    metalness: 0.9,
    roughness: 0.2,
    emissive: 0x6b4510,
    emissiveIntensity: 0.3,
  });
  const gothicFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1d2b40,
    metalness: 0.65,
    roughness: 0.38,
  });
  const warmWinMat = new THREE.MeshBasicMaterial({
    map: textures.chaletWindow,
    color: 0xfff0cc,
  });
  const warmBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff2cc,
    emissive: 0xffb844,
    emissiveIntensity: 1.25,
    toneMapped: false,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0xdff8ff,
    emissive: 0x56e4ff,
    emissiveIntensity: 1.15,
    toneMapped: false,
  });

  // =========================================================================
  // 1. MONUMENTAL 24m NORTHERN ICE-CRYSTAL FAIRYTALE PALACE (Backdrop Hero!)
  // =========================================================================
  const palaceGroup = new THREE.Group();
  palaceGroup.position.set(0, 1.4, -37.5);

  // Elevated snow-draped rocky citadel plinth & tiered grand royal staircase
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(13.0, 17.5, 3.8, 16),
    new THREE.MeshStandardMaterial({ color: 0x45627e, map: textures.stoneMap, roughness: 0.85 }),
  );
  plinth.position.y = 1.6;
  palaceGroup.add(plinth);
  for (let st = 0; st < 4; st += 1) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(4.4 + st * 0.7, 0.42, 1.4 + st * 0.45),
      iceMarbleMat,
    );
    step.position.set(0, 3.35 - st * 0.42, 4.1 + st * 0.68);
    palaceGroup.add(step);
  }
  for (const side of [-1, 1]) {
    const stairPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 2.2, 10), iceMarbleMat);
    stairPillar.position.set(side * 2.8, 4.2, 4.8);
    const stairLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), warmBulbMat);
    stairLamp.position.set(side * 2.8, 5.45, 4.8);
    palaceGroup.add(stairPillar, stairLamp);
  }

  // Main Royal Citadel Keep, Parapet Cornices, Crenellations & Gothic Corner Buttresses
  const keep = new THREE.Mesh(new THREE.BoxGeometry(10.6, 9.4, 6.8), iceMarbleMat);
  keep.position.set(0, 7.7, 0);
  const keepCornice = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.36, 7.3), goldTrimMat);
  keepCornice.position.set(0, 12.35, 0);
  const keepMidBelt = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.24, 7.1), goldTrimMat);
  keepMidBelt.position.set(0, 8.2, 0);
  palaceGroup.add(keep, keepCornice, keepMidBelt);

  // Crenellated Gothic Battlements across central keep parapet
  for (let m = -4; m <= 4; m += 1) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.75, 0.55), iceMarbleMat);
    merlon.position.set(m * 1.12, 12.85, 3.32);
    palaceGroup.add(merlon);
  }
  // Sculpted Gothic Vertical Buttresses framing central keep
  for (const bx of [-5.1, -2.55, 2.55, 5.1]) {
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.55, 9.2, 0.7), iceMarbleMat);
    buttress.position.set(bx, 7.6, 3.45);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 4), castleRoofMat);
    cap.position.set(bx, 12.65, 3.45);
    cap.rotation.y = Math.PI / 4;
    palaceGroup.add(buttress, cap);
  }

  // Flanking Curtain Wings with Parapet Trim, Battlements & Framed Arched Windows
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(6.8, 6.2, 4.6), iceMarbleMat);
    wing.position.set(side * 8.2, 6.1, 0.8);
    const wingCornice = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.28, 5.0), goldTrimMat);
    wingCornice.position.set(side * 8.2, 9.25, 0.8);
    palaceGroup.add(wing, wingCornice);
    for (let m = 0; m < 5; m += 1) {
      const wm = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.45), iceMarbleMat);
      wm.position.set(side * (5.6 + m * 1.25), 9.65, 3.05);
      palaceGroup.add(wm);
    }
    // Framed Gothic arched windows along wings
    for (let w = 0; w < 2; w += 1) {
      const wx = side * (6.8 + w * 2.4);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 2.24, 0.14), gothicFrameMat);
      frame.position.set(wx, 6.4, 3.1);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.96), warmWinMat);
      win.position.set(wx, 6.4, 3.19);
      const archTop = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.08, 6, 16, Math.PI), goldTrimMat);
      archTop.position.set(wx, 7.36, 3.18);
      palaceGroup.add(frame, win, archTop);
    }
  }

  // Procedural Gothic Stained-Glass Rose Window Texture (jewel-toned tracery instead of flat white disc)
  function createRoseWindowTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.translate(128, 128);
    const bg = ctx.createRadialGradient(0, 0, 8, 0, 0, 122);
    bg.addColorStop(0, '#fff4cf');
    bg.addColorStop(0.24, '#f0b85a');
    bg.addColorStop(0.58, '#2d7ea8');
    bg.addColorStop(0.84, '#1b3564');
    bg.addColorStop(1, '#101d38');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, 124, 0, TAU);
    ctx.fill();

    // 12 stained-glass gothic lancet petals
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 212, 120, 0.62)' : 'rgba(98, 210, 245, 0.54)';
      ctx.beginPath();
      ctx.ellipse(0, -76, 13, 30, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#1b1410';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(0, -118);
      ctx.stroke();
      ctx.restore();
    }

    // Concentric gilded lead-came rings
    [32, 62, 108, 121].forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.strokeStyle = idx % 2 === 0 ? '#d8ae5e' : '#181414';
      ctx.lineWidth = idx === 3 ? 6 : 3.5;
      ctx.stroke();
    });

    // Central luminous 8-point rosette
    ctx.fillStyle = '#fff5d8';
    ctx.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * TAU;
      const rad = i % 2 === 0 ? 24 : 9;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const roseWindowMat = new THREE.MeshBasicMaterial({
    map: createRoseWindowTexture(),
  });

  // Grand Glowing Gothic Portal & Rose Window on Central Keep
  const grandArch = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 4.4), warmWinMat);
  grandArch.position.set(0, 5.8, 3.44);
  const roseWindow = new THREE.Mesh(new THREE.CircleGeometry(1.55, 32), roseWindowMat);
  roseWindow.position.set(0, 10.2, 3.45);
  const roseRing = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.14, 10, 36), goldTrimMat);
  roseRing.position.set(0, 10.2, 3.48);
  palaceGroup.add(grandArch, roseWindow, roseRing);

  // 5 Soaring Fairytale Turrets with Gilded Spires & Glowing Lantern Crowns
  const turretSpecs = [
    { x: 0, z: -0.4, baseY: 11.8, r: 2.35, h: 6.2, spireH: 5.8, crown: true },
    { x: -5.2, z: 0.6, baseY: 8.8, r: 1.65, h: 5.8, spireH: 4.8, crown: true },
    { x: 5.2, z: 0.6, baseY: 8.8, r: 1.65, h: 5.8, spireH: 4.8, crown: true },
    { x: -11.4, z: 1.4, baseY: 6.2, r: 1.38, h: 4.8, spireH: 4.0, crown: false },
    { x: 11.4, z: 1.4, baseY: 6.2, r: 1.38, h: 4.8, spireH: 4.0, crown: false },
  ];
  const spireBeacons = [];
  turretSpecs.forEach((t) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(t.r * 0.92, t.r, t.h, 14), iceMarbleMat);
    tower.position.set(t.x, t.baseY + t.h * 0.5, t.z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(t.r * 1.02, 0.11, 8, 24), goldTrimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(t.x, t.baseY + t.h, t.z);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(t.r * 1.12, t.spireH, 14), castleRoofMat);
    spire.position.set(t.x, t.baseY + t.h + t.spireH * 0.5, t.z);
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), warmBulbMat);
    finial.position.set(t.x, t.baseY + t.h + t.spireH + 0.32, t.z);

    // Tall glowing turret window
    const tWin = new THREE.Mesh(new THREE.PlaneGeometry(t.r * 0.68, t.h * 0.42), warmWinMat);
    tWin.position.set(t.x, t.baseY + t.h * 0.52, t.z + t.r * 0.96);

    palaceGroup.add(tower, ring, spire, finial, tWin);

    if (t.crown) {
      const beacon = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex,
        color: t.x === 0 ? 0xffdc88 : 0x7ceaff,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      beacon.position.copy(finial.position);
      beacon.scale.set(t.x === 0 ? 6.5 : 4.2, t.x === 0 ? 6.5 : 4.2, 1);
      palaceGroup.add(beacon);
      spireBeacons.push(beacon);
    }
  });

  // Restrained ambient sapphire-gold castle rim glow (crisp silhouette against aurora sky)
  const palaceAura = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    color: 0x3b8ed6,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  palaceAura.position.set(0, 12.5, -2.5);
  palaceAura.scale.set(34, 22, 1);
  palaceGroup.add(palaceAura);

  palaceGroup.userData = { interactive: 'palace', worldLabel: '北极极光水晶城堡', worldHint: '点击点亮皇冠尖塔并绽放城堡礼花' };
  palaceGroup.traverse((c) => {
    c.userData = { ...c.userData, interactive: 'palace', worldLabel: '北极极光水晶城堡', worldHint: '点击点亮皇冠尖塔并绽放城堡礼花' };
  });
  interactives.push(palaceGroup);
  root.add(palaceGroup);

  // =========================================================================
  // 2. DELICATE CONSTELLATION AERIAL FAIRY-LIGHT CANOPY (Single InstancedMesh!)
  // =========================================================================
  const canopyStrands = 12;
  const bulbsPerStrand = 24;
  const totalCanopyBulbs = canopyStrands * bulbsPerStrand;
  const canopyDummy = new THREE.Object3D();
  const canopyBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d6,
    emissive: 0xffc666,
    emissiveIntensity: 1.05,
    toneMapped: false,
  });
  const canopyBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.036, 6, 5), canopyBulbMat, totalCanopyBulbs);
  const wirePoints = [];
  let idx = 0;

  for (let s = 0; s < canopyStrands; s += 1) {
    const a = (s / canopyStrands) * TAU + 0.12;
    const pStart = new THREE.Vector3(Math.cos(a) * 4.4, 8.4, Math.sin(a) * 4.4);
    const pEnd = new THREE.Vector3(Math.cos(a) * 15.2, 5.4, Math.sin(a) * 15.2);
    const pMid = pStart.clone().lerp(pEnd, 0.5);
    pMid.y -= 1.05;
    const curve = new THREE.QuadraticBezierCurve3(pStart, pMid, pEnd);
    const pts = curve.getPoints(14);
    for (let k = 0; k < pts.length - 1; k += 1) {
      wirePoints.push(pts[k], pts[k + 1]);
    }
    for (let b = 0; b < bulbsPerStrand; b += 1) {
      const t = (b + 0.5) / bulbsPerStrand;
      const pt = curve.getPoint(t);
      canopyDummy.position.set(pt.x, pt.y - 0.04, pt.z);
      canopyDummy.scale.setScalar(0.8 + (b % 3) * 0.15);
      canopyDummy.updateMatrix();
      canopyBulbs.setMatrixAt(idx, canopyDummy.matrix);
      idx += 1;
    }
  }
  canopyBulbs.instanceMatrix.needsUpdate = true;
  const wireGeo = new THREE.BufferGeometry().setFromPoints(wirePoints);
  const canopyWires = new THREE.LineSegments(
    wireGeo,
    new THREE.LineBasicMaterial({ color: 0x62523e, transparent: true, opacity: 0.14 }),
  );
  root.add(canopyWires, canopyBulbs);

  // =========================================================================
  // 3. 24 FLOATING ILLUMINATED ICE-CRYSTAL LOTUS LANTERNS ON MIRROR ICE LAKE
  // =========================================================================
  const lotusGroup = new THREE.Group();
  const lotuses = [];
  const petalGeo = new THREE.ConeGeometry(0.16, 0.34, 5);
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * TAU + rand() * 0.16;
    // Skip wooden bridge corridor (~0.72 rad)
    if (Math.abs(Math.sin(a - 0.72)) < 0.2 && Math.cos(a - 0.72) > 0) continue;
    const r = 5.4 + (i % 4) * 1.18 + rand() * 0.35;
    const lotus = new THREE.Group();
    const isCyan = i % 3 === 0;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), isCyan ? cyanGlowMat : warmBulbMat);
    core.position.y = 0.16;
    for (let p = 0; p < 5; p += 1) {
      const pa = (p / 5) * TAU;
      const petal = new THREE.Mesh(petalGeo, isCyan ? cyanGlowMat : goldTrimMat);
      petal.position.set(Math.cos(pa) * 0.14, 0.09, Math.sin(pa) * 0.14);
      petal.rotation.z = -Math.cos(pa) * 0.62;
      petal.rotation.x = Math.sin(pa) * 0.62;
      lotus.add(petal);
    }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: isCyan ? 0x72ecff : 0xffcc70,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    halo.position.y = 0.14;
    halo.scale.set(1.65, 1.65, 1);
    lotus.add(core, halo);
    lotus.position.set(Math.cos(a) * r, 0.06, Math.sin(a) * r);
    lotusGroup.add(lotus);
    lotuses.push({ mesh: lotus, baseAng: a, rad: r, phase: rand() * TAU });
  }
  root.add(lotusGroup);

  // =========================================================================
  // 4. 120 GPU CINEMATIC FOREGROUND BOKEH SNOW ORBS (f/1.2 Film Lens Depth!)
  // =========================================================================
  const bokehCount = 120;
  const bPos = new Float32Array(bokehCount * 3);
  const bSeed = new Float32Array(bokehCount * 4);
  for (let i = 0; i < bokehCount; i += 1) {
    bSeed[i * 4] = (rand() - 0.5) * 44;     // x
    bSeed[i * 4 + 1] = rand();              // y phase
    bSeed[i * 4 + 2] = (rand() - 0.5) * 44; // z
    bSeed[i * 4 + 3] = rand();              // size/tint
  }
  const bokehGeo = new THREE.BufferGeometry();
  bokehGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  bokehGeo.setAttribute('aSeed', new THREE.BufferAttribute(bSeed, 4));
  const bokehUniforms = { uTime: { value: 0 }, uPixelRatio: { value: 1 } };
  const bokehMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: bokehUniforms,
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime, uPixelRatio;
      varying vec3 vCol;
      varying float vAlpha;
      void main() {
        float fy = 1.0 - fract(aSeed.y + uTime * (0.025 + aSeed.w * 0.02));
        float x = aSeed.x + sin(uTime * 0.5 + aSeed.w * 6.283) * 1.4;
        float z = aSeed.z + cos(uTime * 0.42 + aSeed.y * 6.283) * 1.4;
        vec3 p = vec3(x, 0.6 + fy * 16.0, z);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float dist = max(1.5, -mv.z);
        gl_PointSize = clamp((10.0 + aSeed.w * 18.0) * uPixelRatio * (14.0 / dist), 3.0, 42.0);
        vCol = mix(vec3(1.0, 0.88, 0.62), vec3(0.72, 0.92, 1.0), step(0.55, aSeed.w));
        // Soft cinematic bokeh only when moderately close/mid, fading gently near edges
        vAlpha = smoothstep(0.0, 0.15, fy) * smoothstep(1.0, 0.82, fy) * smoothstep(42.0, 8.0, dist) * 0.12;
      }
    `,
    fragmentShader: `
      varying vec3 vCol;
      varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float disc = smoothstep(0.5, 0.34, d);
        float rim = smoothstep(0.28, 0.44, d) * disc * 0.35;
        gl_FragColor = vec4(vCol, (disc * 0.72 + rim) * vAlpha);
      }
    `,
  });
  const bokehSnow = new THREE.Points(bokehGeo, bokehMat);
  bokehSnow.frustumCulled = false;
  root.add(bokehSnow);

  let palaceBoost = 0;

  return {
    interactives,
    triggerPalace() {
      palaceBoost = 1;
    },
    update(time, dt, { pixelRatio = 1, pulse = 0 } = {}) {
      bokehUniforms.uTime.value = time;
      bokehUniforms.uPixelRatio.value = pixelRatio;

      palaceBoost = Math.max(0, palaceBoost - dt * 0.32);
      palaceAura.material.opacity = 0.16 + Math.sin(time * 1.3) * 0.04 + palaceBoost * 0.20 + pulse * 0.08;
      spireBeacons.forEach((b, i) => {
        b.material.opacity = 0.56 + Math.sin(time * 2.4 + i * 1.3) * 0.14 + palaceBoost * 0.32;
      });

      lotuses.forEach((l) => {
        const drift = l.baseAng + Math.sin(time * 0.22 + l.phase) * 0.04;
        l.mesh.position.set(
          Math.cos(drift) * l.rad,
          0.055 + Math.sin(time * 1.8 + l.phase) * 0.025,
          Math.sin(drift) * l.rad,
        );
        l.mesh.rotation.y = time * 0.25 + l.phase;
      });
    },
  };
}
