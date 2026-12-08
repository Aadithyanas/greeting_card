import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, TAU, DURATION, clamp, damp, makeGlowTexture } from './utils.js';

export function treeRadiusAt(y) {
  const t = clamp((y - 0.75) / 11.25, 0, 1);
  return 4.6 * Math.pow(1 - t, 0.85) + 0.035;
}

function createCoreGeometry() {
  const positions = [];
  const indices = [];
  const rings = 30;
  const sides = 56;
  for (let row = 0; row <= rings; row += 1) {
    const y = 0.8 + (row / rings) * 10.95;
    const baseRadius = treeRadiusAt(y) * 0.58;
    for (let side = 0; side <= sides; side += 1) {
      const angle = (side / sides) * TAU;
      const irregular = 1 + Math.sin(angle * 7 + row * 1.71) * 0.045 + Math.sin(angle * 13 - row * 0.83) * 0.025;
      const radius = Math.max(0.012, baseRadius * irregular);
      positions.push(Math.cos(angle) * radius, y + Math.sin(angle * 5 + row) * 0.025, Math.sin(angle) * radius);
      if (row < rings && side < sides) {
        const a = row * (sides + 1) + side;
        const b = a + sides + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createSprigGeometry(seed, snow = false) {
  const random = mulberry32(seed);
  const pieces = [];
  const needle = new THREE.ConeGeometry(1, 1, 3, 1, true);
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const direction = new THREE.Vector3();
  const levels = snow ? 4 : 6;
  for (let level = 0; level < levels; level += 1) {
    const y = 0.045 + level * (snow ? 0.12 : 0.078);
    const count = snow ? 3 : 5;
    for (let j = 0; j < count; j += 1) {
      const angle = (j / count) * TAU + level * 1.91 + random() * 0.28;
      const length = (0.18 + random() * 0.09) * (1 - level * 0.032);
      direction.set(Math.cos(angle) * 0.88, 0.38 + random() * 0.3, Math.sin(angle) * 0.88).normalize();
      dummy.position.set(0, y, 0).addScaledVector(direction, length * 0.48);
      dummy.quaternion.setFromUnitVectors(up, direction);
      dummy.scale.set(length * 0.08, length, length * 0.08);
      dummy.updateMatrix();
      pieces.push(needle.clone().applyMatrix4(dummy.matrix));
    }
  }
  if (!snow) {
    const stem = new THREE.CylinderGeometry(0.009, 0.016, 0.54, 5);
    stem.translate(0, 0.27, 0);
    pieces.push(stem);
  }
  const geometry = mergeGeometries(pieces, false);
  pieces.forEach((piece) => piece.dispose());
  needle.dispose();
  geometry.computeVertexNormals();
  return geometry;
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
  // Soft central halo
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, 118);
  core.addColorStop(0, 'rgba(255,252,235,1)');
  core.addColorStop(0.14, 'rgba(255,226,148,0.85)');
  core.addColorStop(0.4, 'rgba(255,190,90,0.22)');
  core.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, 256, 256);

  // Crisp 4-point cinema lens anamorphic star spikes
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

  const trunkMaterial = new THREE.MeshStandardMaterial({
    color: 0x5c3c28,
    map: textures.barkMap,
    normalMap: textures.barkNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.92,
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.4, 2.6, 14), trunkMaterial);
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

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

  const foliageUniforms = { uPulse: { value: 0 }, uTime: { value: 0 } };
  // Theme uniforms: the whole tree can re-dress itself (ice, gold, sakura, aurora…) on the GPU.
  const themeUniforms = {
    uThemeA: { value: new THREE.Color(0x2f6b4c) },
    uThemeB: { value: new THREE.Color(0x2f6b4c) },
    uThemeMix: { value: 0 },
    uGlow: { value: new THREE.Color(0.56, 0.30, 0.08) },
  };
  const core = new THREE.Mesh(
    createCoreGeometry(),
    new THREE.MeshStandardMaterial({
      color: 0x07291f,
      roughness: 0.92,
      metalness: 0,
      emissive: 0x2c1805,
      emissiveIntensity: 0.28,
    }),
  );
  core.castShadow = true;
  core.receiveShadow = true;
  foliage.add(core);

  const sprigBuckets = [[], [], []];
  const snowBuckets = [[], [], []];
  const woodPieces = [];
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const direction = new THREE.Vector3();
  const sideDirection = new THREE.Vector3();
  const roll = new THREE.Quaternion();
  const color = new THREE.Color();
  const greenColors = [0x093528, 0x0c4230, 0x104c36, 0x072b21, 0x14523a, 0x0a382b];

  function storeSprig(position, tangent, scale, variant, snowy) {
    dummy.position.copy(position);
    direction.copy(tangent).normalize();
    dummy.quaternion.setFromUnitVectors(up, direction);
    roll.setFromAxisAngle(up, random() * TAU);
    dummy.quaternion.multiply(roll);
    dummy.scale.set(scale * (0.9 + random() * 0.2), scale * 1.05, scale * (0.9 + random() * 0.2));
    dummy.updateMatrix();
    const matrix = dummy.matrix.clone();
    color.setHex(greenColors[Math.floor(random() * greenColors.length)]);
    color.offsetHSL((random() - 0.5) * 0.018, (random() - 0.5) * 0.08, (random() - 0.5) * 0.04);
    sprigBuckets[variant].push({ matrix, color: color.clone() });
    if (snowy) {
      dummy.position.y += 0.068;
      dummy.scale.multiplyScalar(0.8);
      dummy.updateMatrix();
      snowBuckets[variant].push({
        matrix: dummy.matrix.clone(),
        color: new THREE.Color().setHSL(0.55 + random() * 0.03, 0.18, 0.85 + random() * 0.11),
      });
    }
  }

  for (let tier = 0; tier < 13; tier += 1) {
    const y = 2.45 + tier * 0.66;
    const radius = treeRadiusAt(y) * (0.95 + random() * 0.06);
    const count = Math.round(22 - tier * 0.48);
    for (let branch = 0; branch < count; branch += 1) {
      const angle = (branch / count) * TAU + tier * 2.39996 + (random() - 0.5) * 0.12;
      const radial = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
      const lateral = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
      const length = radius * (0.89 + random() * 0.14);
      const origin = radial.clone().multiplyScalar(0.1).setY(y + 0.25);
      const curve = new THREE.CatmullRomCurve3([
        origin,
        radial.clone().multiplyScalar(length * 0.36).setY(y + 0.18),
        radial.clone().multiplyScalar(length * 0.73).setY(y - 0.02 - length * 0.035),
        radial.clone().multiplyScalar(length).setY(y - 0.22 - length * 0.075),
      ]);
      woodPieces.push(new THREE.TubeGeometry(curve, 7, Math.max(0.012, 0.032 - tier * 0.0014), 5, false));
      for (let step = 0; step < 7; step += 1) {
        const t = 0.16 + step * 0.125;
        const point = curve.getPoint(t);
        const tangent = curve.getTangent(t);
        const sprigScale = (0.78 + length * 0.115) * (1 - t * 0.16) * (0.92 + random() * 0.18);
        for (const side of [-1, 1]) {
          sideDirection.copy(tangent).multiplyScalar(0.48).addScaledVector(lateral, side * 0.82);
          sideDirection.y += 0.14 + random() * 0.15;
          storeSprig(point, sideDirection, sprigScale, (branch + step + (side > 0 ? 1 : 0)) % 3, step > 1 && random() < 0.22);
        }
        if (step % 2 === 0) {
          direction.copy(tangent).add(new THREE.Vector3(0, 0.16, 0));
          storeSprig(point, direction, sprigScale * 0.9, (branch + step) % 3, step > 2 && random() < 0.18);
        }
      }
    }
  }

  for (let i = 0; i < 18; i += 1) {
    const y = 9.85 + i * 0.105;
    const angle = i * 2.39996;
    const position = new THREE.Vector3(Math.cos(angle) * 0.08, y, Math.sin(angle) * 0.08);
    direction.set(Math.cos(angle) * 0.3, 1, Math.sin(angle) * 0.3);
    storeSprig(position, direction, 0.9 - i * 0.022, i % 3, i < 8 && i % 3 === 0);
  }

  if (woodPieces.length) {
    const woodGeometry = mergeGeometries(woodPieces, false);
    woodPieces.forEach((piece) => piece.dispose());
    const wood = new THREE.Mesh(woodGeometry, new THREE.MeshStandardMaterial({ color: 0x334f3d, roughness: 0.92 }));
    wood.castShadow = true;
    foliage.add(wood);
  }

  // Shuffle sprig instances so reduced instance counts (distance LOD) still cover the whole
  // tree evenly instead of dropping whole branches from one side.
  const shuffleEntries = (bucket) => {
    for (let i = bucket.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      const tmp = bucket[i];
      bucket[i] = bucket[j];
      bucket[j] = tmp;
    }
  };
  for (let variant = 0; variant < 3; variant += 1) {
    shuffleEntries(sprigBuckets[variant]);
    shuffleEntries(snowBuckets[variant]);
  }

  const sprigMeshes = [];
  const snowMeshes = [];
  for (let variant = 0; variant < 3; variant += 1) {
    const entries = sprigBuckets[variant];
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.74,
      metalness: 0.03,
      side: THREE.DoubleSide,
      envMapIntensity: 0.95,
    });
    // Rich UE5-style warm inner subsurface glow radiating through pine needles
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uPulse = foliageUniforms.uPulse;
      Object.assign(shader.uniforms, themeUniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vNeedleWorld;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvNeedleWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uPulse;\nuniform vec3 uThemeA;\nuniform vec3 uThemeB;\nuniform float uThemeMix;\nuniform vec3 uGlow;\nvarying vec3 vNeedleWorld;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float needleLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          vec3 themed = mix(uThemeA, uThemeB, smoothstep(1.2, 12.0, vNeedleWorld.y + sin(vNeedleWorld.x * 3.1 + vNeedleWorld.z * 2.3) * 0.9)) * (0.32 + needleLum * 5.6);
          diffuseColor.rgb = mix(diffuseColor.rgb, themed, uThemeMix);
        `)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float rDist = length(vNeedleWorld.xz);
          float hFade = smoothstep(0.6, 2.8, vNeedleWorld.y) * smoothstep(12.2, 7.2, vNeedleWorld.y);
          float innerGlow = exp(-rDist * 0.46) * hFade;
          totalEmissiveRadiance += uGlow * innerGlow * (0.76 + uPulse * 0.72);
        `);
    };
    material.customProgramCacheKey = () => 'pine-sprig-sss-v3';

    const mesh = new THREE.InstancedMesh(createSprigGeometry(810 + variant), material, entries.length);
    entries.forEach((entry, index) => {
      mesh.setMatrixAt(index, entry.matrix);
      mesh.setColorAt(index, entry.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.fullCount = entries.length;
    foliage.add(mesh);
    sprigMeshes.push(mesh);

    const snowEntries = snowBuckets[variant];
    const snowMaterial = new THREE.MeshStandardMaterial({
      color: 0xf4f9fc,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
      emissive: 0x3b586c,
      emissiveIntensity: 0.2,
      envMapIntensity: 1.05,
    });
    const snowMesh = new THREE.InstancedMesh(createSprigGeometry(910 + variant, true), snowMaterial, snowEntries.length);
    snowEntries.forEach((entry, index) => {
      snowMesh.setMatrixAt(index, entry.matrix);
      snowMesh.setColorAt(index, entry.color);
    });
    snowMesh.instanceMatrix.needsUpdate = true;
    if (snowMesh.instanceColor) snowMesh.instanceColor.needsUpdate = true;
    snowMesh.userData.fullCount = snowEntries.length;
    foliage.add(snowMesh);
    snowMeshes.push(snowMesh);
  }

  // Luxury dual-finish ornaments: hand-blown iridescent glass + matte velvet-flocked spheres
  const ornamentCount = 140;
  const glassCount = 96;
  const velvetCount = ornamentCount - glassCount;
  const ornamentGeometry = new THREE.SphereGeometry(1, 24, 16);

  const glassOrnamentMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.76,
    roughness: 0.08,
    roughnessMap: textures.metalRoughness,
    normalMap: textures.ornamentNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    iridescence: 0.56,
    iridescenceIOR: 1.42,
    envMapIntensity: 2.55,
    emissive: 0x2a1406,
    emissiveIntensity: 0.18,
  });
  const velvetOrnamentMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.08,
    roughness: 0.78,
    bumpMap: textures.fabricBump,
    bumpScale: 0.03,
    sheen: 1.0,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color(0xffe0b5),
    envMapIntensity: 0.9,
  });

  const glassOrnaments = new THREE.InstancedMesh(ornamentGeometry, glassOrnamentMat, glassCount);
  const velvetOrnaments = new THREE.InstancedMesh(ornamentGeometry, velvetOrnamentMat, velvetCount);

  const brassCapMat = new THREE.MeshStandardMaterial({
    color: 0xe6be68,
    metalness: 0.88,
    roughness: 0.24,
    roughnessMap: textures.metalRoughness,
    normalMap: textures.metalNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
  });
  const capMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.054, 0.068, 10), brassCapMat, ornamentCount);
  const loopMesh = new THREE.InstancedMesh(new THREE.TorusGeometry(0.052, 0.008, 5, 12), brassCapMat, ornamentCount);

  const glassColors = [0xc91e32, 0xe8be5a, 0xfff0cc, 0xd88e38, 0x24735b, 0xa11a2c];
  const velvetColors = [0x941628, 0x1c5442, 0x701428, 0xb02638];

  for (let i = 0; i < ornamentCount; i += 1) {
    const y = 1.7 + random() * 8.95;
    const angle = random() * TAU;
    const radius = treeRadiusAt(y) * (0.87 + random() * 0.09) + 0.09;
    const size = 0.12 + Math.pow(random(), 1.3) * 0.135;
    dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    dummy.quaternion.identity();
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    if (i < glassCount) {
      glassOrnaments.setMatrixAt(i, dummy.matrix);
      color.setHex(glassColors[i % glassColors.length]);
      glassOrnaments.setColorAt(i, color);
    } else {
      const vIdx = i - glassCount;
      velvetOrnaments.setMatrixAt(vIdx, dummy.matrix);
      color.setHex(velvetColors[vIdx % velvetColors.length]);
      velvetOrnaments.setColorAt(vIdx, color);
    }
    dummy.position.y += size * 0.94;
    dummy.scale.setScalar(0.8 + size * 1.6);
    dummy.updateMatrix();
    capMesh.setMatrixAt(i, dummy.matrix);
    dummy.position.y += 0.065;
    dummy.scale.setScalar(0.85 + size);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)));
    dummy.updateMatrix();
    loopMesh.setMatrixAt(i, dummy.matrix);
  }
  glassOrnaments.instanceMatrix.needsUpdate = true;
  glassOrnaments.instanceColor.needsUpdate = true;
  velvetOrnaments.instanceMatrix.needsUpdate = true;
  velvetOrnaments.instanceColor.needsUpdate = true;
  capMesh.instanceMatrix.needsUpdate = true;
  loopMesh.instanceMatrix.needsUpdate = true;
  glassOrnaments.castShadow = true;
  velvetOrnaments.castShadow = true;
  ornamentLayer.add(glassOrnaments, velvetOrnaments, capMesh, loopMesh);

  // Faceted hanging crystal icicle pendants
  const icicleCount = 56;
  const icicleGeo = new THREE.ConeGeometry(0.036, 0.46, 6);
  icicleGeo.rotateX(Math.PI);
  const icicleMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2f7ff,
    metalness: 0.06,
    roughness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    iridescence: 0.85,
    iridescenceIOR: 1.38,
    emissive: 0x3a8cb8,
    emissiveIntensity: 0.34,
    transparent: true,
    opacity: 0.82,
    envMapIntensity: 2.6,
  });
  const icicles = new THREE.InstancedMesh(icicleGeo, icicleMat, icicleCount);
  for (let i = 0; i < icicleCount; i += 1) {
    const y = 2.0 + random() * 7.8;
    const angle = random() * TAU;
    const radius = treeRadiusAt(y) * 0.95 + 0.14;
    dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    dummy.rotation.set(0, random() * TAU, (random() - 0.5) * 0.06);
    const s = 0.78 + random() * 0.8;
    dummy.scale.set(s, s * (0.9 + random() * 0.4), s);
    dummy.updateMatrix();
    icicles.setMatrixAt(i, dummy.matrix);
  }
  icicles.instanceMatrix.needsUpdate = true;
  ornamentLayer.add(icicles);

  // Small gilded star ornaments
  const smallStarGeometry = new THREE.ExtrudeGeometry(makeStarShape(0.2, 0.09), {
    depth: 0.036,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 2,
  });
  smallStarGeometry.center();
  const smallStarMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xf0ca6e,
    metalness: 0.85,
    roughness: 0.2,
    roughnessMap: textures.metalRoughness,
    clearcoat: 0.8,
    emissive: 0x6b450e,
    emissiveIntensity: 0.32,
    side: THREE.DoubleSide,
  });
  const smallStars = new THREE.InstancedMesh(smallStarGeometry, smallStarMaterial, 28);
  for (let i = 0; i < 28; i += 1) {
    const y = 2.25 + random() * 7.9;
    const angle = random() * TAU;
    const radius = treeRadiusAt(y) * 0.96 + 0.15;
    dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(Math.cos(angle), 0.08, Math.sin(angle)).normalize());
    dummy.scale.setScalar(0.78 + random() * 0.65);
    dummy.updateMatrix();
    smallStars.setMatrixAt(i, dummy.matrix);
  }
  smallStars.instanceMatrix.needsUpdate = true;
  ornamentLayer.add(smallStars);

  // Festive 3D Red-and-White Candy Canes + Golden Bells hanging across the Christmas Tree!
  const caneCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.24, 0),
    new THREE.Vector3(0, 0.14, 0),
    new THREE.Vector3(0.06, 0.24, 0),
    new THREE.Vector3(0.15, 0.18, 0),
    new THREE.Vector3(0.16, 0.09, 0),
  ]);
  const caneGeo = new THREE.TubeGeometry(caneCurve, 18, 0.032, 8, false);
  const caneMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: textures.candyStripe, roughness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.08 });
  const candyCanes = new THREE.InstancedMesh(caneGeo, caneMat, 24);
  for (let i = 0; i < 24; i += 1) {
    const y = 2.1 + random() * 7.4;
    const angle = random() * TAU;
    const radius = treeRadiusAt(y) * 0.96 + 0.15;
    dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    dummy.rotation.set((random() - 0.5) * 0.2, -angle + Math.PI / 2, (random() - 0.5) * 0.25);
    dummy.scale.setScalar(0.85 + random() * 0.35);
    dummy.updateMatrix();
    candyCanes.setMatrixAt(i, dummy.matrix);
  }
  candyCanes.instanceMatrix.needsUpdate = true;
  ornamentLayer.add(candyCanes);

  // 24 Sculpted Golden Christmas Bells
  const bellGeo = new THREE.ConeGeometry(0.11, 0.22, 12);
  const bells = new THREE.InstancedMesh(bellGeo, brassCapMat, 24);
  for (let i = 0; i < 24; i += 1) {
    const y = 1.9 + random() * 7.8;
    const angle = random() * TAU;
    const radius = treeRadiusAt(y) * 0.94 + 0.14;
    dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    dummy.rotation.set(0, random() * TAU, (random() - 0.5) * 0.22);
    dummy.scale.setScalar(0.85 + random() * 0.45);
    dummy.updateMatrix();
    bells.setMatrixAt(i, dummy.matrix);
  }
  bells.instanceMatrix.needsUpdate = true;
  ornamentLayer.add(bells);

  // 18 Sculpted 6-Pointed Crystal Snowflake Medallions suspended around the tree canopy
  const flakeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f8ff,
    emissive: 0x72d8ff,
    emissiveIntensity: 0.75,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 1,
    toneMapped: false,
  });
  const flakeBar = new THREE.BoxGeometry(0.32, 0.024, 0.018);
  const snowflakes = [];
  for (let i = 0; i < 18; i += 1) {
    const flake = new THREE.Group();
    for (let k = 0; k < 3; k += 1) {
      const arm = new THREE.Mesh(flakeBar, flakeMat);
      arm.rotation.z = (k * Math.PI) / 3;
      flake.add(arm);
    }
    const y = 2.4 + (i / 18) * 7.8;
    const angle = i * 2.39996;
    const radius = treeRadiusAt(y) + 0.34;
    flake.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    flake.lookAt(Math.cos(angle) * (radius + 2), y, Math.sin(angle) * (radius + 2));
    ornamentLayer.add(flake);
    snowflakes.push({ mesh: flake, phase: i * 0.7 });
  }

  // Flowing champagne-gold satin ribbon garland + denser twinkling fairy-light spiral
  class LightSpiral extends THREE.Curve {
    constructor(phaseOffset = 0.65, turns = 5.65, radialPad = 0.18) {
      super();
      this.phaseOffset = phaseOffset;
      this.turns = turns;
      this.radialPad = radialPad;
    }
    getPoint(t, target = new THREE.Vector3()) {
      const y = 1.45 + t * 9.85;
      const angle = t * TAU * this.turns + this.phaseOffset;
      const radius = treeRadiusAt(y) + this.radialPad + Math.sin(t * TAU * 3) * 0.04;
      return target.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    }
  }
  const lightCurve = new LightSpiral(0.65, 5.65, 0.18);
  const wire = new THREE.Mesh(
    new THREE.TubeGeometry(lightCurve, 440, 0.009, 4, false),
    new THREE.MeshStandardMaterial({ color: 0xa8823c, metalness: 0.8, roughness: 0.35 }),
  );
  ornamentLayer.add(wire);

  const ribbonCurve = new LightSpiral(2.4, 4.35, 0.14);
  const ribbonGeo = new THREE.TubeGeometry(ribbonCurve, 340, 0.048, 6, false);
  const ribbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xdcb45c,
    metalness: 0.56,
    roughness: 0.32,
    bumpMap: textures.fabricBump,
    bumpScale: 0.025,
    sheen: 0.9,
    sheenRoughness: 0.32,
    sheenColor: new THREE.Color(0xffecb8),
    clearcoat: 0.35,
  });
  ornamentLayer.add(new THREE.Mesh(ribbonGeo, ribbonMat));
  const crimsonRibbonCurve = new LightSpiral(5.55, 4.1, 0.16);
  const crimsonRibbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x9b182a,
    metalness: 0.22,
    roughness: 0.44,
    bumpMap: textures.fabricBump,
    bumpScale: 0.03,
    sheen: 1.0,
    sheenRoughness: 0.35,
    sheenColor: new THREE.Color(0xf07a88),
    clearcoat: 0.25,
  });
  ornamentLayer.add(new THREE.Mesh(new THREE.TubeGeometry(crimsonRibbonCurve, 300, 0.036, 6, false), crimsonRibbonMat));

  // 1,280 twinkling couture micro-LEDs + 4-point optical star-glint shader halos
  const bulbCount = 1280;
  const bulbUniforms = { uTime: { value: 0 }, uPulse: { value: 0 } };
  const bulbMaterial = new THREE.MeshStandardMaterial({
    color: 0xffebb8,
    emissive: 0xffba42,
    emissiveIntensity: 1.55,
    roughness: 0.2,
    metalness: 0.05,
    toneMapped: false,
  });
  bulbMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = bulbUniforms.uTime;
    shader.uniforms.uPulse = bulbUniforms.uPulse;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vBulbSeed;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBulbSeed = instanceMatrix[3][0] * 1.9 + instanceMatrix[3][1] * 2.7 + instanceMatrix[3][2] * 1.3;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uPulse;\nvarying float vBulbSeed;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float twinkle = 0.62 + 0.38 * sin(uTime * (2.6 + fract(vBulbSeed) * 3.1) + vBulbSeed * 6.283);
        totalEmissiveRadiance *= (twinkle + uPulse * 0.85);
      `);
  };
  bulbMaterial.customProgramCacheKey = () => 'fairy-bulb-twinkle-v3';

  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), bulbMaterial, bulbCount);
  const glowPositions = new Float32Array(bulbCount * 3);
  const glowSeeds = new Float32Array(bulbCount * 3);
  const glowColors = new Float32Array(bulbCount * 3);
  const bulbPalette = [
    new THREE.Color(0xfff4d4),
    new THREE.Color(0xffd078),
    new THREE.Color(0xffe7b2),
    new THREE.Color(0xffb854),
    new THREE.Color(0xd8f2ff),
  ];
  const spiralCount = Math.floor(bulbCount * 0.72);
  for (let i = 0; i < bulbCount; i += 1) {
    let position;
    if (i < spiralCount) {
      position = lightCurve.getPoint(i / (spiralCount - 1));
    } else {
      // Scatter delicate outer-bough micro-fairy LEDs evenly across the entire canopy
      const tH = Math.pow(random(), 0.88);
      const y = 1.65 + tH * 9.55;
      const angle = random() * TAU;
      const r = treeRadiusAt(y) * (0.94 + random() * 0.14) + 0.1;
      position = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
    }
    const size = 0.028 + random() * 0.02;
    dummy.position.copy(position);
    dummy.quaternion.identity();
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
    const col = i % 11 === 0 ? bulbPalette[4] : bulbPalette[i % 4];
    bulbs.setColorAt(i, col);
    glowPositions.set(position.toArray(), i * 3);
    glowSeeds[i * 3] = random() * TAU;
    glowSeeds[i * 3 + 1] = 0.75 + random() * 0.95;
    glowSeeds[i * 3 + 2] = random();
    glowColors[i * 3] = col.r;
    glowColors[i * 3 + 1] = col.g;
    glowColors[i * 3 + 2] = col.b;
  }
  bulbs.instanceMatrix.needsUpdate = true;
  bulbs.instanceColor.needsUpdate = true;
  ornamentLayer.add(bulbs);

  const glowGeometry = new THREE.BufferGeometry();
  glowGeometry.setAttribute('position', new THREE.BufferAttribute(glowPositions, 3));
  glowGeometry.setAttribute('aSeed', new THREE.BufferAttribute(glowSeeds, 3));
  glowGeometry.setAttribute('aColor', new THREE.BufferAttribute(glowColors, 3));
  const lightGlowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uPixelRatio: { value: 1 },
      uTint: { value: new THREE.Color(0xffd078) },
      uTintMix: { value: 0 },
      uRainbow: { value: 0 },
    },
    vertexShader: `
      attribute vec3 aSeed;
      attribute vec3 aColor;
      uniform float uTime, uPulse, uPixelRatio;
      uniform vec3 uTint;
      uniform float uTintMix, uRainbow;
      vec3 hue2rgb(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
      varying vec3 vColor;
      varying float vTwinkle;
      varying float vStarBias;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.52 + 0.48 * sin(uTime * (1.8 + aSeed.y * 2.4) + aSeed.x);
        float sparkle = pow(max(0.0, sin(uTime * (0.9 + aSeed.y * 1.4) + aSeed.x * 2.1)), 6.0);
        vTwinkle = tw + sparkle * 0.65 + uPulse * 0.45;
        vStarBias = aSeed.z;
        vColor = mix(aColor, uTint * (0.85 + aSeed.z * 0.3), uTintMix);
        vColor = mix(vColor, mix(vec3(1.0), hue2rgb(fract(aSeed.x * 0.159 + uTime * 0.05 + position.y * 0.04)), 0.85), uRainbow);
        float baseSize = (5.2 + aSeed.y * 6.4 + sparkle * 6.5) * (1.0 + uPulse * 0.28);
        gl_PointSize = clamp(baseSize * uPixelRatio * (18.0 / max(2.0, -mv.z)), 1.5, 28.0);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vTwinkle;
      varying float vStarBias;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float bokeh = exp(-d * d * 18.0) * 0.62;
        // Crisp optical 4-point diamond star glint on brighter jewel LEDs
        float gx = exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 6.2);
        float gy = exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 6.2);
        float star = (gx + gy) * smoothstep(0.45, 0.92, vStarBias) * 0.72;
        float alpha = (bokeh + star) * vTwinkle * 0.44 * smoothstep(0.5, 0.25, d);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(vColor * (1.2 + star * 0.9), alpha);
      }
    `,
  });
  const lightGlows = new THREE.Points(glowGeometry, lightGlowMat);
  ornamentLayer.add(lightGlows);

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

  // Radiant Multi-Layered Bethlehem Crystal Star Topper + Cinema Anamorphic Star Flare
  const star = new THREE.Group();
  star.position.set(0, 11.92, 0);
  star.rotation.y = 0.18;

  const starBrassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffe698,
    metalness: 0.84,
    roughness: 0.14,
    roughnessMap: textures.metalRoughness,
    normalMap: textures.ornamentNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    clearcoat: 1,
    envMapIntensity: 2.2,
    emissive: 0xffba38,
    emissiveIntensity: 1.12,
  });
  const starMainGeo = new THREE.ExtrudeGeometry(makeStarShape(0.78, 0.30, 5), {
    depth: 0.14,
    bevelEnabled: true,
    bevelSize: 0.038,
    bevelThickness: 0.038,
    bevelSegments: 3,
  });
  starMainGeo.center();
  const starMain = new THREE.Mesh(starMainGeo, starBrassMat);

  const starCrystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff8e4,
    metalness: 0.15,
    roughness: 0.05,
    clearcoat: 1,
    iridescence: 0.65,
    emissive: 0xffe296,
    emissiveIntensity: 1.45,
    toneMapped: false,
  });
  const starInnerGeo = new THREE.ExtrudeGeometry(makeStarShape(0.45, 0.13, 8), {
    depth: 0.2,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 2,
  });
  starInnerGeo.center();
  const starInner = new THREE.Mesh(starInnerGeo, starCrystalMat);

  const starRing = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.018, 8, 48), brassCapMat);
  star.add(starMain, starInner, starRing);
  star.userData.interactive = 'star';
  star.traverse((child) => { child.userData.interactive = 'star'; });
  tree.add(star);

  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeStarFlareTexture(),
    color: 0xffda86,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  starGlow.position.copy(star.position);
  starGlow.scale.set(2.9, 2.9, 1);
  tree.add(starGlow);

  // Soft Volumetric Celestial Light Shaft descending onto the Bethlehem Star (100% NaN-safe Fresnel cone)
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

  // Plush crimson velvet tree skirt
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

  // Gilded brass & warm micro-LED sanctuary terrace rim ring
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

  // Richly wrapped Luxury Velvet Gift Boxes with deep jewel tones & satin metallic ribbons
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
  // Morphs seamlessly on GPU between: 0=Tree Veil, 1=3-Arm Spiral Galaxy, 2=3D Beating Heart, 3=Double-Helix Starlight Tower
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

    // 0. Tree cone veil
    const ty = 1.0 + u * 10.9;
    const tAng = i * 2.39996 + r1 * 0.4;
    const tRad = treeRadiusAt(ty) * (0.72 + r2 * 0.36) + 0.16;
    mTree[i * 3] = Math.cos(tAng) * tRad;
    mTree[i * 3 + 1] = ty;
    mTree[i * 3 + 2] = Math.sin(tAng) * tRad;

    // 1. 3-Arm Logarithmic Spiral Milky Way Galaxy
    const arm = i % 3;
    const gRad = 0.85 + Math.pow(r1, 0.72) * 12.6;
    const gAng = arm * (TAU / 3) + gRad * 0.48 + (r2 - 0.5) * (0.45 + gRad * 0.045);
    const gThickness = (r3 - 0.5) * (2.6 * Math.exp(-gRad * 0.18) + 0.55);
    mGalaxy[i * 3] = Math.cos(gAng) * gRad;
    mGalaxy[i * 3 + 1] = 6.2 + gThickness + Math.sin(gAng * 2.0) * 0.45;
    mGalaxy[i * 3 + 2] = Math.sin(gAng) * gRad;

    // 2. Giant Volumetric 3D Parametric Heart (hovering above mirror lake)
    const ht = r1 * TAU;
    const hx = 16.0 * Math.pow(Math.sin(ht), 3);
    const hy = 13.0 * Math.cos(ht) - 5.0 * Math.cos(2 * ht) - 2.0 * Math.cos(3 * ht) - Math.cos(4 * ht);
    const shell = 0.62 + 0.38 * Math.pow(r2, 0.45);
    const hz = (r3 - 0.5) * 6.8 * Math.sqrt(Math.max(0.05, 1.0 - (shell - 0.6) * (shell - 0.6) * 2.0));
    mHeart[i * 3] = hx * 0.34 * shell;
    mHeart[i * 3 + 1] = 7.2 + hy * 0.34 * shell;
    mHeart[i * 3 + 2] = hz * 0.42;

    // 3. Giant Aurora Double-Helix Starlight Tower with cross-rungs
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

        // Animated Galaxy rotation
        vec3 gPos = aGalaxy;
        gPos.xz = rot2(uTime * 0.24 + aSeed.x * 0.15) * gPos.xz;
        gPos.y += sin(uTime * 1.4 + aSeed.y * 6.283) * 0.22;

        // Animated 3D Heartbeat + gentle float
        vec3 hPos = aHeart;
        float beat = 1.0 + 0.075 * pow(max(0.0, sin(uTime * 3.4)), 4.0);
        hPos = (hPos - vec3(0.0, 7.2, 0.0)) * beat + vec3(0.0, 7.2 + sin(uTime * 1.2) * 0.28, 0.0);
        hPos.xz = rot2(sin(uTime * 0.55) * 0.42) * hPos.xz;

        // Animated Double-Helix upward spiral twist
        vec3 dPos = aHelix;
        dPos.xz = rot2(uTime * 0.52) * dPos.xz;
        dPos.y += sin(uTime * 2.2 + aSeed.x * 6.283) * 0.16;

        vec3 p = position * wTree + gPos * uGalaxy + hPos * uHeart + dPos * uHelix;

        // Swirl turbulence during active morphing transitions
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

  // Expanding 3D Magic Shockwave Ring over the mirror ice lake when switching formations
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

  function setFormation(mode) {
    formationMode = mode || 'tree';
    shockAge = 0;
    const colors = { tree: 0xffe092, galaxy: 0x72e8ff, heart: 0xff6e9c, helix: 0x54ffd4, party: 0xffb84d };
    shockMat.color.setHex(colors[formationMode] || 0xffd87a);
  }

  const TREE_THEMES = {
    classic: { label: '经典翡翠', mix: 0, a: 0x2f6b4c, b: 0x2f6b4c, glow: [0.56, 0.30, 0.08], bulb: 0xffba42, tint: 0xffd078, tintMix: 0, rainbow: 0, orn: 0xffffff, core: 0x07291f },
    ice: { label: '冰晶银霜', mix: 0.92, a: 0x4f7aa6, b: 0xe2f2ff, glow: [0.2, 0.42, 0.75], bulb: 0x9fe0ff, tint: 0xbfeaff, tintMix: 0.92, rainbow: 0, orn: 0xc4dcff, core: 0x16304c },
    gold: { label: '鎏金华彩', mix: 0.86, a: 0x7a5a1c, b: 0xf6dc92, glow: [0.85, 0.5, 0.12], bulb: 0xffcf6a, tint: 0xffd98a, tintMix: 0.85, rainbow: 0, orn: 0xffe2a0, core: 0x33240a },
    sakura: { label: '樱粉甜心', mix: 0.9, a: 0xa84a72, b: 0xffd6e6, glow: [0.8, 0.25, 0.45], bulb: 0xff8fbf, tint: 0xffa8cc, tintMix: 0.9, rainbow: 0, orn: 0xffc4dc, core: 0x45182a },
    aurora: { label: '极光幻彩', mix: 0.9, a: 0x168a78, b: 0x8a5ae0, glow: [0.2, 0.62, 0.62], bulb: 0x9effe8, tint: 0x9effe8, tintMix: 0.5, rainbow: 1, orn: 0xc8fff0, core: 0x08383a },
  };
  const coreMat = core.material;
  const themeState = { mix: 0, a: new THREE.Color(0x2f6b4c), b: new THREE.Color(0x2f6b4c), glow: new THREE.Color(0.56, 0.30, 0.08), bulb: new THREE.Color(0xffba42), tint: new THREE.Color(0xffd078), tintMix: 0, rainbow: 0, orn: new THREE.Color(0xffffff), core: new THREE.Color(0x07291f) };
  let themeFrom = null;
  let themeTo = null;
  let themeT = 1;
  let themeName = 'classic';
  function snapshotTheme() {
    return { mix: themeState.mix, a: themeState.a.clone(), b: themeState.b.clone(), glow: themeState.glow.clone(), bulb: themeState.bulb.clone(), tint: themeState.tint.clone(), tintMix: themeState.tintMix, rainbow: themeState.rainbow, orn: themeState.orn.clone(), core: themeState.core.clone() };
  }
  function presetTheme(p) {
    return { mix: p.mix, a: new THREE.Color(p.a), b: new THREE.Color(p.b), glow: new THREE.Color(...p.glow), bulb: new THREE.Color(p.bulb), tint: new THREE.Color(p.tint), tintMix: p.tintMix, rainbow: p.rainbow, orn: new THREE.Color(p.orn), core: new THREE.Color(p.core) };
  }
  function applyThemeState() {
    themeUniforms.uThemeMix.value = themeState.mix;
    themeUniforms.uThemeA.value.copy(themeState.a);
    themeUniforms.uThemeB.value.copy(themeState.b);
    themeUniforms.uGlow.value.copy(themeState.glow);
    bulbMaterial.emissive.copy(themeState.bulb);
    lightGlowMat.uniforms.uTint.value.copy(themeState.tint);
    lightGlowMat.uniforms.uTintMix.value = themeState.tintMix;
    lightGlowMat.uniforms.uRainbow.value = themeState.rainbow;
    glassOrnamentMat.color.copy(themeState.orn);
    velvetOrnamentMat.color.copy(themeState.orn);
    coreMat.color.copy(themeState.core);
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
    for (const key of ['a', 'b', 'glow', 'bulb', 'tint', 'orn', 'core']) themeState[key].lerpColors(themeFrom[key], themeTo[key], k);
    applyThemeState();
  }

  let hoveredTarget = null;

  function reset() {
    setFormation('tree');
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

  // Foliage detail = quality tier × distance LOD. Far away, thousands of needle sprigs are
  // sub-pixel; thinning them uniformly cuts ~30% of the scene's triangles with no visible change.
  let qualityDetail = 1;
  let lodDetail = 1;
  function applyFoliageDetail() {
    const detail = clamp(Math.min(qualityDetail, lodDetail), 0.35, 1);
    sprigMeshes.forEach((mesh) => { mesh.count = Math.max(1, Math.floor(mesh.userData.fullCount * detail)); });
    snowMeshes.forEach((mesh) => { mesh.count = Math.max(1, Math.floor(mesh.userData.fullCount * detail)); });
    const bulbDetail = Math.max(0.58, detail);
    bulbs.count = Math.floor(bulbCount * bulbDetail);
    glowGeometry.setDrawRange(0, bulbs.count);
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
      const reveal = clamp(intro * 1.35, 0.001, 1);
      // Distance LOD: full needles when close (≤18), 85% mid, 70% in the panorama, 58% very far.
      const targetLod = cameraDistance > 34 ? 0.58 : cameraDistance > 24 ? 0.7 : cameraDistance > 18 ? 0.85 : 1;
      const nextLod = damp(lodDetail, targetLod, 3.2, dt);
      if (Math.abs(nextLod - lodDetail) > 0.0015) {
        lodDetail = nextLod;
        applyFoliageDetail();
      }

      foliageUniforms.uPulse.value = pulse;
      foliageUniforms.uTime.value = time;
      updateTheme(dt);
      bulbUniforms.uTime.value = time;
      bulbUniforms.uPulse.value = pulse;
      auraMat.uniforms.uTime.value = time;
      auraMat.uniforms.uPixelRatio.value = pixelRatio;
      auraMat.uniforms.uScatter.value = scatter;

      // Smooth GPU morph weights between Tree, 3-Arm Galaxy, 3D Heart, Double-Helix & Party Mode
      const tGalaxy = (formationMode === 'galaxy' || (formationMode === 'tree' && scatter > 0.5)) ? 1 : 0;
      const tHeart = formationMode === 'heart' ? 1 : 0;
      const tHelix = formationMode === 'helix' ? 1 : 0;
      const tParty = formationMode === 'party' ? 1 : 0;
      wGalaxy = damp(wGalaxy, tGalaxy, 2.8, dt);
      wHeart = damp(wHeart, tHeart, 2.8, dt);
      wHelix = damp(wHelix, tHelix, 2.8, dt);
      wParty = damp(wParty, tParty, 2.6, dt);

      morphUniforms.uTime.value = time;
      morphUniforms.uPixelRatio.value = pixelRatio;
      morphUniforms.uGalaxy.value = wGalaxy;
      morphUniforms.uHeart.value = wHeart;
      morphUniforms.uHelix.value = wHelix;
      morphUniforms.uParty.value = wParty;

      // Gracefully swirl-dissolve solid tree when morphed into Galaxy/Heart/Helix so the 3D starlight sculpture commands center stage!
      const formAmount = clamp(wGalaxy + wHeart + wHelix, 0, 1);
      const treeSolidScale = Math.max(0.001, reveal * (1 - formAmount * 0.96));
      foliage.visible = treeSolidScale > 0.03;
      ornamentLayer.visible = treeSolidScale > 0.03;
      foliage.scale.set(treeSolidScale, treeSolidScale * (1 + formAmount * 0.18), treeSolidScale);
      foliage.rotation.y = Math.sin(cycle) * 0.018 + formAmount * 1.45 + wParty * Math.sin(time * 2.2) * 0.12;
      foliage.rotation.z = Math.sin(cycle * 2) * 0.0035 + wind * 0.008;
      ornamentLayer.scale.setScalar(treeSolidScale);
      ornamentLayer.rotation.y = foliage.rotation.y * 0.92;
      ornamentLayer.rotation.z = foliage.rotation.z;

      // Expanding ground shockwave ring on formation change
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

      bulbMaterial.emissiveIntensity = 1.48 + Math.sin(cycle * 6) * 0.18 + pulse * 0.55;
      lightGlowMat.uniforms.uTime.value = time;
      lightGlowMat.uniforms.uPulse.value = pulse;
      lightGlowMat.uniforms.uPixelRatio.value = pixelRatio;

      treeLights.forEach(({ light, base, phase }) => {
        light.intensity = base * (0.9 + Math.sin(time * 2.4 + phase) * 0.1 + pulse * 0.55);
      });

      const starHovered = hoveredTarget?.type === 'star';
      star.position.y = 0.8 + (11.92 - 0.8) * reveal;
      star.rotation.y = 0.18 + Math.sin(cycle) * 0.26 + (starHovered ? Math.sin(time * 3) * 0.12 : 0);
      star.rotation.z = Math.sin(cycle * 2) * 0.035 + scatter * 0.12;
      starInner.rotation.z = -time * 0.38;
      const targetStarScale = starHovered ? 1.15 : 1;
      star.scale.setScalar(damp(star.scale.x, targetStarScale, 8, dt));
      starBrassMat.emissiveIntensity = 1.08 + Math.sin(cycle * 4) * 0.14 + pulse * 0.85 + (starHovered ? 0.55 : 0);
      starGlow.position.y = star.position.y;
      starGlow.material.opacity = (0.26 + Math.sin(cycle * 4) * 0.05 + pulse * 0.18 + (starHovered ? 0.14 : 0)) * reveal;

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
      lightGlows.visible = high || medium;
      icicles.visible = high;
      auraPoints.visible = high || medium;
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
