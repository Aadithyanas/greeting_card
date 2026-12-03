import * as THREE from 'three';
import { TAU, DURATION, hash01, clamp, makeGlowTexture } from './utils.js';

const AUTO_SLOTS = 12;
const EVENT_SLOTS = 12;
const SLOTS = AUTO_SLOTS + EVENT_SLOTS;
const PARTICLES = 180;
const TRAILS = 10;
const POINTS_PER_BURST = PARTICLES * TRAILS;
const TOTAL_POINTS = SLOTS * POINTS_PER_BURST;
const LAUNCH_TIME = 0.52;

// Luxury haute-celebration palette: champagne gold, glacial diamond, rose-amber, aurora jade, royal amethyst, warm ivory
const COLORS = [0xffdc84, 0x90e8ff, 0xff9ec2, 0x76f2c8, 0xd4b6ff, 0xfff0cc];

/**
 * Cinema-Grade Multi-Stage Fireworks Spectacle Engine:
 * - Rising luminous launch comet with spark embers before detonation
 * - Radiant optical core starburst flash on detonation
 * - 180 particles x 10 silk trail nodes per burst (6 formations: Dual-Shell Peony, Imperial Double-Ring,
 *   Bethlehem Star, Champagne Weeping Willow, Rose-Gold Heart, Brocade Gold Palm)
 * - Delayed glittering crackle strobe tips & dynamic sky bounce lighting
 */
export function createFireworks(scene) {
  const positions = new Float32Array(TOTAL_POINTS * 3);
  const colors = new Float32Array(TOTAL_POINTS * 3);
  const alphas = new Float32Array(TOTAL_POINTS);
  const sizes = new Float32Array(TOTAL_POINTS);
  const velocities = new Float32Array(SLOTS * PARTICLES * 3);

  const glowTex = makeGlowTexture();
  const flashSprites = [];
  const slots = Array.from({ length: SLOTS }, (_, index) => {
    const flashSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffe4a0,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }));
    flashSprite.visible = false;
    flashSprite.renderOrder = 7;
    scene.add(flashSprite);
    flashSprites.push(flashSprite);
    return {
      index,
      id: -1,
      start: 0,
      life: 4.8,
      type: 0,
      withLaunch: true,
      origin: new THREE.Vector3(),
      launchStart: new THREE.Vector3(),
      color: new THREE.Color(),
      color2: new THREE.Color(),
      power: 1,
      flashSprite,
    };
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uPixelRatio: { value: 1 } },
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
        gl_PointSize = clamp(aSize * uPixelRatio * (108.0 / max(1.0, -mv.z)), 0.0, 26.0);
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
        float core = smoothstep(0.46, 0.02, d);
        float glow = exp(-d * 5.2);
        float crossRay = (exp(-abs(p.x) * 24.0) * exp(-abs(p.y) * 4.5) + exp(-abs(p.y) * 24.0) * exp(-abs(p.x) * 4.5)) * smoothstep(0.5, 0.04, d);
        float lum = core * 1.75 + glow * 0.72 + crossRay * 0.58;
        gl_FragColor = vec4(vColor * lum, vAlpha * max(core, max(glow * 0.48, crossRay * 0.62)));
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 6;
  scene.add(points);

  const flashLights = [new THREE.PointLight(0xffd278, 0, 88, 1.8), new THREE.PointLight(0x90e8ff, 0, 88, 1.8)];
  flashLights.forEach((light) => scene.add(light));
  let eventCursor = 0;
  let eventSerial = 1000;
  let maxSlots = SLOTS;

  function skyOrigin(seed, side) {
    return new THREE.Vector3(
      side < 0 ? -(13 + hash01(seed, 3) * 16) : 11 + hash01(seed, 8) * 16,
      15.5 + hash01(seed, 4) * 10.5,
      -18 - hash01(seed, 5) * 18,
    );
  }

  function initialize(slot, id, start, origin, type, color, power = 1, withLaunch = true) {
    slot.id = id;
    slot.start = start;
    slot.origin.copy(origin);
    slot.launchStart.set(origin.x * 0.82, Math.max(2.0, origin.y - 12.5), origin.z - 2.0);
    slot.type = type % 6;
    slot.withLaunch = withLaunch;
    slot.color.set(color);
    slot.color2.set(COLORS[(id + 2) % COLORS.length]);
    slot.power = power;
    slot.life = (slot.type === 3 || slot.type === 5 ? 6.0 : 4.6) * (0.9 + power * 0.16);

    for (let p = 0; p < PARTICLES; p += 1) {
      const seed = id * 131 + p * 17;
      const u = hash01(seed, 1);
      const v = hash01(seed, 2);
      const w = hash01(seed, 3);
      let x; let y; let z;
      let speed = (4.0 + w * 5.6) * power;

      if (slot.type === 1) {
        // Imperial Double-Ring Crown Halo
        const angle = u * TAU;
        const innerRing = p % 3 === 0 ? 0.56 : 1.0;
        x = Math.cos(angle) * innerRing;
        y = Math.sin(angle) * innerRing;
        z = (v - 0.5) * 0.16;
        speed *= 1.18;
      } else if (slot.type === 2) {
        // 5-Pointed Bethlehem Starburst
        const angle = u * TAU;
        const arm = 0.42 + 0.58 * Math.pow(Math.abs(Math.cos(angle * 2.5)), 3.2);
        x = Math.cos(angle) * arm;
        y = Math.sin(angle) * arm;
        z = (v - 0.5) * 0.24;
        speed *= 1.35;
      } else if (slot.type === 3) {
        // Cascading Champagne Weeping Willow
        const angle = u * TAU;
        const radial = Math.sqrt(v) * 0.92;
        x = Math.cos(angle) * radial;
        y = 0.42 + w * 0.92;
        z = Math.sin(angle) * radial;
        speed *= 0.92;
      } else if (slot.type === 4) {
        // Romantic 3D Rose-Gold Heart
        const t = u * TAU;
        x = (16 * Math.pow(Math.sin(t), 3)) / 17.5;
        y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17.5;
        z = (v - 0.5) * 0.18;
        speed *= 1.12;
      } else if (slot.type === 5) {
        // Brocade Golden Palm Arch
        const frond = (p % 10) / 10;
        const angle = frond * TAU + (u - 0.5) * 0.12;
        const spread = 0.55 + v * 0.55;
        x = Math.cos(angle) * spread;
        y = 0.5 + w * 0.72;
        z = Math.sin(angle) * spread;
        speed *= 1.05;
      } else {
        // Dual-Shell Layered Chrysanthemum Peony
        const theta = u * TAU;
        const cosPhi = v * 2 - 1;
        const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
        const shell = p % 4 === 0 ? 0.52 : 1.0;
        x = Math.cos(theta) * sinPhi * shell;
        y = cosPhi * shell;
        z = Math.sin(theta) * sinPhi * shell;
        speed *= 1.08;
      }

      const index = (slot.index * PARTICLES + p) * 3;
      velocities[index] = x * speed;
      velocities[index + 1] = y * speed;
      velocities[index + 2] = z * speed;
      for (let trail = 0; trail < TRAILS; trail += 1) {
        const point = slot.index * POINTS_PER_BURST + p * TRAILS + trail;
        sizes[point] = (1.35 + hash01(seed, 7) * 2.55) * (1 - trail * 0.088) * Math.max(0.75, power);
      }
    }
  }

  function renderSlot(slot, time) {
    const rawAge = time - slot.start;
    const launchOffset = slot.withLaunch ? LAUNCH_TIME : 0;
    const burstAge = rawAge - launchOffset;

    // Stage 1: Rising Luminous Launch Rocket Comet
    if (slot.withLaunch && rawAge >= 0 && rawAge < launchOffset) {
      const lp = rawAge / launchOffset;
      const eased = 1 - Math.pow(1 - lp, 2.2);
      slot.flashSprite.visible = false;
      for (let p = 0; p < PARTICLES; p += 1) {
        const isRocket = p < 14;
        for (let trail = 0; trail < TRAILS; trail += 1) {
          const point = slot.index * POINTS_PER_BURST + p * TRAILS + trail;
          const posIdx = point * 3;
          if (!isRocket) {
            alphas[point] = 0;
            continue;
          }
          const tBack = clamp(eased - (p * 0.012 + trail * 0.008), 0, 1);
          const jitter = (hash01(slot.id * 31 + p * 7 + trail, 2) - 0.5) * 0.28 * (1 - p / 14);
          positions[posIdx] = THREE.MathUtils.lerp(slot.launchStart.x, slot.origin.x, tBack) + jitter;
          positions[posIdx + 1] = THREE.MathUtils.lerp(slot.launchStart.y, slot.origin.y, tBack) + Math.sin(tBack * Math.PI) * 0.9;
          positions[posIdx + 2] = THREE.MathUtils.lerp(slot.launchStart.z, slot.origin.z, tBack) + jitter;
          alphas[point] = (1 - p / 14) * (1 - trail / TRAILS) * 0.95;
          colors[posIdx] = 1.0;
          colors[posIdx + 1] = 0.86 - trail * 0.04;
          colors[posIdx + 2] = 0.52 - trail * 0.03;
        }
      }
      return;
    }

    const alive = burstAge >= 0 && burstAge < slot.life;
    const gravity = slot.type === 3 || slot.type === 5 ? 1.62 : 1.02;
    const progress = alive ? burstAge / slot.life : 1;

    // Radiant Detonation Core Starburst Flash Sprite
    if (alive && burstAge < 0.55) {
      const fp = burstAge / 0.55;
      slot.flashSprite.visible = true;
      slot.flashSprite.position.copy(slot.origin);
      slot.flashSprite.material.color.copy(slot.color).lerp(new THREE.Color(0xffffff), 0.45);
      slot.flashSprite.material.opacity = Math.pow(1 - fp, 1.8) * 0.92;
      const sc = (3.8 + fp * 9.5) * Math.max(0.75, slot.power);
      slot.flashSprite.scale.set(sc, sc, 1);
    } else {
      slot.flashSprite.visible = false;
    }

    for (let p = 0; p < PARTICLES; p += 1) {
      const velocityIndex = (slot.index * PARTICLES + p) * 3;
      const isSecondary = slot.type === 0 ? p % 4 === 0 : p % 3 === 0;
      const baseCol = isSecondary ? slot.color2 : slot.color;
      // Glittering delayed strobe crackle in the final 48% of decay
      const crackle = progress > 0.48
        ? (0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.sin(burstAge * 28 + p * 4.3), 2))
        : 1.0;

      for (let trail = 0; trail < TRAILS; trail += 1) {
        const point = slot.index * POINTS_PER_BURST + p * TRAILS + trail;
        const positionIndex = point * 3;
        if (!alive) {
          alphas[point] = 0;
          continue;
        }
        const trailAge = Math.max(0, burstAge - trail * 0.038);
        const drag = 1 - Math.min(0.46, trailAge * 0.09);
        positions[positionIndex] = slot.origin.x + velocities[velocityIndex] * trailAge * drag;
        positions[positionIndex + 1] = slot.origin.y + velocities[velocityIndex + 1] * trailAge * drag - gravity * trailAge * trailAge;
        positions[positionIndex + 2] = slot.origin.z + velocities[velocityIndex + 2] * trailAge * drag;

        const fade = Math.pow(Math.max(0, 1 - progress), 1.32);
        const ignition = clamp(burstAge * 18);
        const trailWeight = Math.pow(1 - trail / (TRAILS + 0.8), 1.15);
        alphas[point] = fade * ignition * crackle * trailWeight * 0.98;

        // Hot white-gold spark head transitioning smoothly into rich champagne-amber tails
        const tailWarm = trail / TRAILS;
        const headHot = (1 - tailWarm) * (1 - clamp(progress * 2.2)) * 0.35;
        colors[positionIndex] = Math.min(1.3, baseCol.r * (1 - tailWarm * 0.1) + tailWarm * 0.28 + headHot);
        colors[positionIndex + 1] = Math.min(1.25, baseCol.g * (1 - tailWarm * 0.22) + tailWarm * 0.16 + headHot);
        colors[positionIndex + 2] = Math.min(1.2, baseCol.b * (1 - tailWarm * 0.42) + headHot * 0.7);
      }
    }
  }

  function spawn(now, origin, type = 0, color = COLORS[eventSerial % COLORS.length], power = 1, delay = 0, withLaunch = true) {
    const index = AUTO_SLOTS + (eventCursor % Math.max(1, maxSlots - AUTO_SLOTS));
    eventCursor += 1;
    eventSerial += 1;
    initialize(slots[index], eventSerial, now + delay, origin, type, color, power, withLaunch);
  }

  return {
    update(t, pixelRatio) {
      material.uniforms.uPixelRatio.value = pixelRatio;
      const local = ((t % DURATION) + DURATION) % DURATION;
      const interval = DURATION / 16;
      const current = Math.floor(local / interval);
      const autoLimit = Math.min(AUTO_SLOTS, maxSlots);
      for (let slotIndex = 0; slotIndex < autoLimit; slotIndex += 1) {
        const slot = slots[slotIndex];
        const cycleIndex = current - slotIndex;
        const wrapped = ((cycleIndex % 16) + 16) % 16;
        const start = (current - slotIndex) * interval + hash01(wrapped, 22) * 0.55;
        const id = wrapped + 1;
        if (slot.id !== id || slot.start !== start) {
          const side = wrapped % 2 === 0 ? -1 : 1;
          const origin = skyOrigin(wrapped, side);
          initialize(slot, id, start, origin, wrapped % 6, COLORS[wrapped % COLORS.length], 0.94 + hash01(wrapped, 6) * 0.38, true);
        }
        renderSlot(slot, local);
      }
      for (let index = autoLimit; index < SLOTS; index += 1) {
        if (index >= maxSlots) {
          slots[index].id = -1;
          renderSlot(slots[index], -1000);
        } else renderSlot(slots[index], t);
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.aColor.needsUpdate = true;
      geometry.attributes.aAlpha.needsUpdate = true;
      geometry.attributes.aSize.needsUpdate = true;

      let lightIndex = 0;
      flashLights.forEach((light) => { light.intensity = 0; });
      for (let i = 0; i < maxSlots && lightIndex < 2; i += 1) {
        const slot = slots[i];
        const launchOffset = slot.withLaunch ? LAUNCH_TIME : 0;
        const age = (i < AUTO_SLOTS ? local : t) - slot.start - launchOffset;
        if (slot.id >= 0 && age > 0 && age < 0.65) {
          const light = flashLights[lightIndex];
          light.position.copy(slot.origin);
          light.color.copy(slot.color);
          light.intensity = (1 - age / 0.65) * 76 * slot.power;
          lightIndex += 1;
        }
      }
    },
    spectacle(now) {
      for (let i = 0; i < 9; i += 1) {
        const side = i % 2 === 0 ? 1 : -1;
        const origin = skyOrigin(eventSerial + i, side);
        spawn(now, origin, i % 6, COLORS[i % COLORS.length], 1.12 + (i % 3) * 0.14, i * 0.17, true);
      }
    },
    burstAt(now, origin, color = 0xffdc84, power = 0.85) {
      // Immediate responsive detonation for clicks & landmark interactions + paired inner sparkle for hero sky clicks
      spawn(now, origin, eventSerial % 6, color, Math.max(0.72, power), 0, false);
      if (power >= 0.72) {
        const offset = new THREE.Vector3((hash01(eventSerial, 9) - 0.5) * 2.2, 1.4, -1.2);
        spawn(now, origin.clone().add(offset), (eventSerial + 2) % 6, COLORS[(eventSerial + 1) % COLORS.length], power * 0.76, 0.16, false);
      }
    },
    reset() {
      for (let i = AUTO_SLOTS; i < SLOTS; i += 1) {
        slots[i].id = -1;
        slots[i].flashSprite.visible = false;
      }
    },
    setQuality(tier) { maxSlots = tier === 'low' ? 14 : SLOTS; },
  };
}
