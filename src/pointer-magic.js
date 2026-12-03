import * as THREE from 'three';
import { hash01, TAU } from './utils.js';

const COUNT = 960;

/**
 * Atelier Celestial Pointer Magic:
 * - Silky champagne-gold & diamond-ice stardust ribbon trail with 4-point optical star glints
 * - Click starlight ring burst
 * - Press-and-hold celestial vortex charge: swirling stardust gathers inward and blooms on release
 */
export function createPointerMagic(scene, camera, canvas, getFocusDistance) {
  const positions = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  const alphas = new Float32Array(COUNT);
  const sizes = new Float32Array(COUNT);
  const velocities = new Float32Array(COUNT * 3);
  const ages = new Float32Array(COUNT);
  const lives = new Float32Array(COUNT);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) } },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aAlpha;
      attribute float aSize;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uPixelRatio * (54.0 / max(1.0, -mv.z)), 0.0, 22.0);
        vColor = aColor;
        vAlpha = aAlpha;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float orb = smoothstep(0.46, 0.02, d);
        float halo = exp(-d * 6.5) * 0.45;
        float ray = (exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 4.5) + exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 4.5)) * smoothstep(0.5, 0.04, d);
        float sparkle = max(orb, ray * 0.92);
        gl_FragColor = vec4(vColor * (1.12 + sparkle * 0.85 + halo), vAlpha * max(sparkle, halo));
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 6;
  scene.add(points);

  const direction = new THREE.Vector3();
  const origin = new THREE.Vector3();
  let cursor = 0;
  let serial = 0;
  let enabled = true;
  let lastMove = 0;
  let lastX = -100;
  let lastY = -100;
  let holding = false;
  let holdStart = 0;
  let holdClientX = 0;
  let holdClientY = 0;
  let holdAccum = 0;

  function projectPointer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    direction
      .set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1, 0.45)
      .unproject(camera)
      .sub(camera.position)
      .normalize();
    origin.copy(camera.position).addScaledVector(direction, getFocusDistance() * 0.86);
    origin.y = THREE.MathUtils.clamp(origin.y, 0.75, 14.5);
  }

  function spawnParticle(px, py, pz, vx, vy, vz, life, size, tintGold) {
    const index = cursor % COUNT;
    cursor += 1;
    serial += 1;
    const p = index * 3;
    positions[p] = px;
    positions[p + 1] = py;
    positions[p + 2] = pz;
    velocities[p] = vx;
    velocities[p + 1] = vy;
    velocities[p + 2] = vz;
    ages[index] = 0;
    lives[index] = life;
    sizes[index] = size;
    colors[p] = tintGold ? 1.0 : 0.68;
    colors[p + 1] = tintGold ? 0.82 + hash01(serial, 11) * 0.14 : 0.90;
    colors[p + 2] = tintGold ? 0.46 + hash01(serial, 12) * 0.28 : 1.0;
    alphas[index] = 0.01;
  }

  function emit(clientX, clientY, amount, strong = false) {
    if (!enabled) return;
    projectPointer(clientX, clientY);
    for (let n = 0; n < amount; n += 1) {
      serial += 1;
      const spread = strong ? 0.48 : 0.15;
      const ang = (n / Math.max(1, amount)) * TAU + hash01(serial, 5) * 0.6;
      const speed = (strong ? 1.15 : 0.28) + hash01(serial, 4) * (strong ? 2.25 : 0.58);
      const vx = strong ? Math.cos(ang) * speed : (hash01(serial, 5) - 0.5) * speed;
      const vy = (strong ? 0.25 : 0.18) + hash01(serial, 6) * (strong ? 1.45 : 0.55);
      const vz = strong ? Math.sin(ang) * speed : (hash01(serial, 7) - 0.5) * speed;
      spawnParticle(
        origin.x + (hash01(serial, 1) - 0.5) * spread,
        origin.y + (hash01(serial, 2) - 0.5) * spread,
        origin.z + (hash01(serial, 3) - 0.5) * spread,
        vx,
        vy,
        vz,
        (strong ? 0.95 : 0.62) + hash01(serial, 8) * 0.85,
        (strong ? 1.65 : 1.05) + hash01(serial, 9) * (strong ? 3.0 : 2.0),
        hash01(serial, 10) > 0.26,
      );
    }
    geometry.attributes.aSize.needsUpdate = true;
  }

  function emitVortexCharge(clientX, clientY) {
    if (!enabled) return;
    projectPointer(clientX, clientY);
    for (let n = 0; n < 4; n += 1) {
      serial += 1;
      const ang = hash01(serial, 14) * TAU;
      const r = 1.45 + hash01(serial, 15) * 1.3;
      const ox = Math.cos(ang) * r;
      const oy = (hash01(serial, 16) - 0.5) * 1.1;
      const oz = Math.sin(ang) * r;
      // Spiral gently inward toward the pointer center
      spawnParticle(
        origin.x + ox,
        origin.y + oy,
        origin.z + oz,
        -ox * 1.45 - Math.sin(ang) * 0.9,
        -oy * 1.2 + 0.15,
        -oz * 1.45 + Math.cos(ang) * 0.9,
        0.72 + hash01(serial, 17) * 0.35,
        1.4 + hash01(serial, 18) * 2.1,
        hash01(serial, 19) > 0.2,
      );
    }
    geometry.attributes.aSize.needsUpdate = true;
  }

  canvas.addEventListener('pointermove', (event) => {
    holdClientX = event.clientX;
    holdClientY = event.clientY;
    if (holding && Math.hypot(event.clientX - lastX, event.clientY - lastY) > 12) {
      holding = false; // User is orbiting camera, cancel hold charge
    }
    const now = performance.now();
    if (now - lastMove < 26 || Math.hypot(event.clientX - lastX, event.clientY - lastY) < 6) return;
    if (event.pointerType !== 'mouse' && event.buttons === 0) return;
    lastMove = now;
    lastX = event.clientX;
    lastY = event.clientY;
    emit(event.clientX, event.clientY, 3);
  }, { passive: true });

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button === 0) {
      lastX = event.clientX;
      lastY = event.clientY;
      holdClientX = event.clientX;
      holdClientY = event.clientY;
      holding = true;
      holdStart = performance.now();
      emit(event.clientX, event.clientY, 38, true);
    }
  }, { passive: true });

  window.addEventListener('pointerup', (event) => {
    if (!holding) return;
    const heldMs = performance.now() - holdStart;
    holding = false;
    if (heldMs > 340) {
      emit(event.clientX || holdClientX, event.clientY || holdClientY, 68, true);
    }
  }, { passive: true });

  return {
    update(dt, pixelRatio) {
      material.uniforms.uPixelRatio.value = pixelRatio;
      if (!enabled) return;
      if (holding && performance.now() - holdStart > 220) {
        holdAccum += dt;
        if (holdAccum > 0.045) {
          holdAccum = 0;
          emitVortexCharge(holdClientX, holdClientY);
        }
      }
      for (let index = 0; index < COUNT; index += 1) {
        if (lives[index] <= 0) continue;
        ages[index] += dt;
        const p = index * 3;
        if (ages[index] >= lives[index]) {
          alphas[index] = 0;
          lives[index] = 0;
          continue;
        }
        const progress = ages[index] / lives[index];
        positions[p] += velocities[p] * dt;
        positions[p + 1] += velocities[p + 1] * dt;
        positions[p + 2] += velocities[p + 2] * dt;
        velocities[p] *= 1 - dt * 0.85;
        velocities[p + 1] -= dt * 0.18;
        velocities[p + 2] *= 1 - dt * 0.85;
        alphas[index] = Math.sin(progress * Math.PI) * (1 - progress * 0.3);
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.aColor.needsUpdate = true;
      geometry.attributes.aAlpha.needsUpdate = true;
    },
    setEnabled(value) {
      enabled = value;
      points.visible = value;
      if (!value) {
        holding = false;
        lives.fill(0);
        alphas.fill(0);
        geometry.attributes.aAlpha.needsUpdate = true;
      }
    },
    reset() {
      holding = false;
      lives.fill(0);
      alphas.fill(0);
      geometry.attributes.aAlpha.needsUpdate = true;
    },
  };
}
