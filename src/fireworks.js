import * as THREE from 'three';
import { TAU, DURATION, hash01, makeGlowTexture } from './utils.js';

const AUTO_SLOTS = 12;
const EVENT_SLOTS = 20;
const SLOTS = AUTO_SLOTS + EVENT_SLOTS;
const PARTICLES = 180;
const TRAILS = 10;
const POINTS_PER_BURST = PARTICLES * TRAILS;
const TOTAL_POINTS = SLOTS * POINTS_PER_BURST;
const LAUNCH_TIME = 0.52;
const TYPES = 12;

// champagne gold, glacial diamond, rose, aurora jade, amethyst, ivory, ruby, emerald
const COLORS = [0xffdc84, 0x90e8ff, 0xff9ec2, 0x76f2c8, 0xd4b6ff, 0xfff0cc, 0xff6f7d, 0x6bffa8];

// type → [life, gravity, flag (0 normal · 1 colour change · 2 glitter strobe), planar]
const TYPE_INFO = [
  [4.6, 1.02, 0, false], // 0 dual-shell peony
  [4.6, 1.02, 0, true], //  1 tilted double ring
  [4.6, 1.02, 0, true], //  2 Bethlehem star
  [6.0, 1.62, 0, false], // 3 weeping willow
  [5.2, 0.8, 0, true], //   4 heart
  [6.0, 1.62, 0, false], // 5 golden palm
  [5.0, 0.95, 0, false], // 6 Saturn (sphere + ring)
  [5.0, 1.0, 1, false], //  7 colour-change chrysanthemum
  [5.4, 0.55, 0, true], //  8 snowflake
  [5.6, 0.5, 0, true], //   9 Christmas tree with a star on top
  [5.4, 1.15, 2, false], // 10 glitter strobe
  [5.0, 0.8, 0, true], //  11 spiral galaxy
];

/**
 * GPU fireworks: every particle's position, colour and fade are evaluated in the vertex shader from a few
 * per-burst uniforms, so the CPU only writes a burst's velocities once when it is launched (no 43k-point
 * per-frame rewrite + upload), and idle points get a zero point size so they cost no fill at all.
 */
export function createFireworks(scene) {
  const aPT = new Float32Array(TOTAL_POINTS * 2);
  const aSlot = new Float32Array(TOTAL_POINTS);
  const aRand = new Float32Array(TOTAL_POINTS);
  const aVel = new Float32Array(TOTAL_POINTS * 3);
  for (let s = 0; s < SLOTS; s += 1) {
    for (let p = 0; p < PARTICLES; p += 1) {
      for (let tr = 0; tr < TRAILS; tr += 1) {
        const i = s * POINTS_PER_BURST + p * TRAILS + tr;
        aPT[i * 2] = p;
        aPT[i * 2 + 1] = tr;
        aSlot[i] = s;
        aRand[i] = hash01(p * 17 + s * 7, 7);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  // position is unused by the shader but required by three.js; keep it tiny & static
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TOTAL_POINTS * 3), 3));
  geometry.setAttribute('aPT', new THREE.BufferAttribute(aPT, 2));
  geometry.setAttribute('aSlot', new THREE.BufferAttribute(aSlot, 1));
  geometry.setAttribute('aRand', new THREE.BufferAttribute(aRand, 1));
  const velAttr = new THREE.BufferAttribute(aVel, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aVel', velAttr);

  const vec4s = () => Array.from({ length: SLOTS }, () => new THREE.Vector4(0, 0, 0, -1000));
  const uniforms = {
    uPixelRatio: { value: 1 },
    uA: { value: vec4s() }, // origin.xyz, age since slot start
    uB: { value: vec4s() }, // life, gravity, power, launch duration
    uC: { value: vec4s() }, // colour 1, type
    uD: { value: vec4s() }, // colour 2, flag
    uL: { value: vec4s() }, // launch start xyz
  };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: /* glsl */`
      #define SLOTS ${SLOTS}
      attribute vec2 aPT;
      attribute float aSlot;
      attribute float aRand;
      attribute vec3 aVel;
      uniform vec4 uA[SLOTS];
      uniform vec4 uB[SLOTS];
      uniform vec4 uC[SLOTS];
      uniform vec4 uD[SLOTS];
      uniform vec4 uL[SLOTS];
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        int s = int(aSlot + 0.5);
        vec4 A = uA[s];
        vec4 B = uB[s];
        float age = A.w;
        float launch = B.w;
        float life = B.x;
        float p = aPT.x;
        float tr = aPT.y;
        vec3 pos = vec3(0.0);
        vec3 col = vec3(0.0);
        float alpha = 0.0;
        float size = 0.0;
        if (age >= 0.0 && age < launch) {
          // rising comet
          if (p < 14.0) {
            float lp = age / launch;
            float eased = 1.0 - pow(1.0 - lp, 2.2);
            float tBack = clamp(eased - (p * 0.012 + tr * 0.008), 0.0, 1.0);
            float jit = (fract(aRand * 13.7 + tr * 0.31) - 0.5) * 0.28 * (1.0 - p / 14.0);
            pos = mix(uL[s].xyz, A.xyz, tBack) + vec3(jit, sin(tBack * 3.14159) * 0.9, jit);
            alpha = (1.0 - p / 14.0) * (1.0 - tr / 10.0) * 0.95;
            col = vec3(1.0, 0.86 - tr * 0.04, 0.52 - tr * 0.03);
            size = (1.35 + aRand * 2.55) * (1.0 - tr * 0.088);
          }
        } else {
          float ba = age - launch;
          if (ba >= 0.0 && ba < life) {
            vec4 C = uC[s];
            vec4 D = uD[s];
            float prog = ba / life;
            float trailAge = max(0.0, ba - tr * uL[s].w);
            float drag = 1.0 - min(0.46, trailAge * 0.09);
            pos = A.xyz + aVel * trailAge * drag;
            pos.y -= B.y * trailAge * trailAge;
            float fade = pow(max(0.0, 1.0 - prog), 1.32);
            float ign = clamp(ba * 18.0, 0.0, 1.0);
            float tw = pow(1.0 - tr / 10.8, 1.15);
            float crackle = prog > 0.48 ? 0.42 + 0.58 * pow(0.5 + 0.5 * sin(ba * 28.0 + p * 4.3), 2.0) : 1.0;
            if (D.w > 1.5) {
              // glitter strobe: hard on/off twinkles from early on
              crackle = prog > 0.16 ? 0.1 + step(0.5, fract(ba * 6.5 + aRand * 5.0)) * 1.15 : 1.0;
            }
            alpha = fade * ign * crackle * tw * 0.98;
            bool sec = C.w < 0.5 ? mod(p, 4.0) < 0.5 : mod(p, 3.0) < 0.5;
            vec3 base = sec ? D.rgb : C.rgb;
            if (D.w > 0.5 && D.w < 1.5) base = mix(C.rgb, D.rgb, smoothstep(0.28, 0.52, prog));
            float tWarm = tr / 10.0;
            float hot = (1.0 - tWarm) * (1.0 - clamp(prog * 2.2, 0.0, 1.0)) * 0.35;
            col = min(vec3(1.3, 1.25, 1.2), vec3(
              base.r * (1.0 - tWarm * 0.1) + tWarm * 0.28 + hot,
              base.g * (1.0 - tWarm * 0.22) + tWarm * 0.16 + hot,
              base.b * (1.0 - tWarm * 0.42) + hot * 0.7));
            size = (1.35 + aRand * 2.55) * (1.0 - tr * 0.088) * max(0.75, B.z);
          }
        }
        vColor = col;
        vAlpha = alpha;
        if (alpha <= 0.003) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          return;
        }
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(size * uPixelRatio * (108.0 / max(1.0, -mv.z)), 0.0, 26.0);
      }
    `,
    fragmentShader: /* glsl */`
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
  points.userData.noCull = true;
  scene.add(points);

  const glowTex = makeGlowTexture();
  const white = new THREE.Color(0xffffff);
  const slots = Array.from({ length: SLOTS }, (_, index) => {
    const flashSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xffe4a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    flashSprite.visible = false;
    flashSprite.renderOrder = 7;
    flashSprite.userData.noCull = true;
    scene.add(flashSprite);
    return {
      index, id: -1, start: 0, life: 4.8, type: 0, withLaunch: true, power: 1,
      origin: new THREE.Vector3(), color: new THREE.Color(), color2: new THREE.Color(), flashSprite,
    };
  });

  let viewer = null;
  let eventCursor = 0;
  let eventSerial = 1000;
  let maxSlots = SLOTS;
  const right = new THREE.Vector3();
  const upV = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const tilt = new THREE.Matrix4();
  const v3 = new THREE.Vector3();

  function skyOrigin(seed, side) {
    // behind the castle, over the side mountains and occasionally high overhead
    const band = Math.floor(hash01(seed, 11) * 3);
    if (band === 2) {
      return new THREE.Vector3((hash01(seed, 3) - 0.5) * 40, 24 + hash01(seed, 4) * 8, -10 - hash01(seed, 5) * 20);
    }
    return new THREE.Vector3(
      side < 0 ? -(13 + hash01(seed, 3) * 18) : 11 + hash01(seed, 8) * 18,
      15.5 + hash01(seed, 4) * 11,
      -18 - hash01(seed, 5) * 20,
    );
  }

  function shape(type, p, u, v, w, out) {
    switch (type) {
      case 1: { // double ring
        const a = u * TAU;
        const r = p % 3 === 0 ? 0.56 : 1.0;
        return out.set(Math.cos(a) * r, Math.sin(a) * r, (v - 0.5) * 0.16).multiplyScalar(1.18);
      }
      case 2: { // five-pointed star
        const a = u * TAU;
        const arm = 0.42 + 0.58 * Math.pow(Math.abs(Math.cos(a * 2.5)), 3.2);
        return out.set(Math.cos(a) * arm, Math.sin(a) * arm, (v - 0.5) * 0.24).multiplyScalar(1.35);
      }
      case 3: { // willow
        const a = u * TAU;
        const r = Math.sqrt(v) * 0.92;
        return out.set(Math.cos(a) * r, 0.42 + w * 0.92, Math.sin(a) * r).multiplyScalar(0.92);
      }
      case 4: { // heart
        const t = u * TAU;
        return out.set((16 * Math.sin(t) ** 3) / 17.5, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17.5, (v - 0.5) * 0.18).multiplyScalar(1.12);
      }
      case 5: { // palm
        const a = ((p % 10) / 10) * TAU + (u - 0.5) * 0.12;
        const r = 0.55 + v * 0.55;
        return out.set(Math.cos(a) * r, 0.5 + w * 0.72, Math.sin(a) * r).multiplyScalar(1.05);
      }
      case 6: { // Saturn: small sphere + wide flat ring
        if (p % 3 === 0) {
          const a = u * TAU;
          return out.set(Math.cos(a) * 1.25, (v - 0.5) * 0.06, Math.sin(a) * 1.25);
        }
        const th = u * TAU;
        const cp = v * 2 - 1;
        const sp = Math.sqrt(Math.max(0, 1 - cp * cp));
        return out.set(Math.cos(th) * sp, cp, Math.sin(th) * sp).multiplyScalar(0.62);
      }
      case 8: { // snowflake: six arms with little side branches
        const arm = p % 6;
        const t = 0.15 + v * 0.95;
        let a = (arm / 6) * TAU + Math.PI / 2;
        let r = t;
        if (p % 5 === 0 && t > 0.4) {
          // branch, 50° off the arm, starting part way out
          const base = 0.45 + (u > 0.5 ? 0.25 : 0);
          const side = w > 0.5 ? 1 : -1;
          const bl = (t - 0.4) * 0.45;
          const bx = Math.cos(a) * base + Math.cos(a + side * 0.87) * bl;
          const by = Math.sin(a) * base + Math.sin(a + side * 0.87) * bl;
          return out.set(bx, by, (w - 0.5) * 0.08).multiplyScalar(1.25);
        }
        a += (u - 0.5) * 0.04;
        r *= 1.0;
        return out.set(Math.cos(a) * r, Math.sin(a) * r, (w - 0.5) * 0.08).multiplyScalar(1.25);
      }
      case 9: { // Christmas tree outline + fill + star
        if (p < 22) {
          const a = u * TAU;
          const rr = 0.1 + 0.12 * Math.pow(Math.abs(Math.cos(a * 2.5)), 4);
          return out.set(Math.cos(a) * rr, 1.18 + Math.sin(a) * rr, 0).multiplyScalar(1.1);
        }
        if (p < 30) return out.set((u - 0.5) * 0.16, -0.72 - v * 0.22, 0).multiplyScalar(1.1);
        // three stacked tiers
        const tier = p % 3;
        const top = 1.0 - tier * 0.45;
        const bottom = top - 0.75;
        const halfW = 0.32 + tier * 0.2;
        const h = Math.sqrt(v);
        const y = top - (top - bottom) * h;
        const x = (u * 2 - 1) * halfW * h;
        const edge = p % 2 === 0 ? Math.sign(u - 0.5) * halfW * h : x;
        return out.set(edge, y, (w - 0.5) * 0.12).multiplyScalar(1.1);
      }
      case 11: { // three-armed spiral
        const arm = p % 3;
        const r = 0.12 + v * 0.95;
        const a = (arm / 3) * TAU + r * 3.4 + (u - 0.5) * 0.18;
        return out.set(Math.cos(a) * r, Math.sin(a) * r, (w - 0.5) * 0.12).multiplyScalar(1.15);
      }
      default: { // 0 / 7 / 10: layered sphere
        const th = u * TAU;
        const cp = v * 2 - 1;
        const sp = Math.sqrt(Math.max(0, 1 - cp * cp));
        const shell = p % 4 === 0 ? 0.52 : 1.0;
        return out.set(Math.cos(th) * sp * shell, cp * shell, Math.sin(th) * sp * shell).multiplyScalar(type === 10 ? 1.0 : 1.08);
      }
    }
  }

  function initialize(slot, id, start, origin, type, color, power = 1, withLaunch = true) {
    slot.id = id;
    slot.start = start;
    slot.origin.copy(origin);
    slot.type = type % TYPES;
    slot.withLaunch = withLaunch;
    slot.color.set(color);
    slot.color2.set(COLORS[(id + 3) % COLORS.length]);
    if (slot.type === 9) { slot.color.set(0x5cff9a); slot.color2.set(0xffe08a); }
    if (slot.type === 8) { slot.color.set(0xcfefff); slot.color2.set(0x9fd8ff); }
    if (slot.type === 10) { slot.color.set(0xfff2c8); slot.color2.set(0xffd27a); }
    if (slot.type === 7 && slot.color.equals(slot.color2)) slot.color2.set(COLORS[(id + 5) % COLORS.length]);
    slot.power = power;
    const [life, gravity, flag, planar] = TYPE_INFO[slot.type];
    slot.life = life * (0.9 + power * 0.16);

    // planar shapes face the viewer; rings/spheres get a random tilt so no two look alike
    if (planar && viewer) {
      fwd.copy(viewer.position).sub(origin).setY(0).normalize();
      if (fwd.lengthSq() < 0.5) fwd.set(0, 0, 1);
      upV.set(0, 1, 0);
      right.crossVectors(upV, fwd).normalize();
    } else {
      right.set(1, 0, 0); upV.set(0, 1, 0); fwd.set(0, 0, 1);
    }
    const tiltOn = slot.type === 1 || slot.type === 6;
    if (tiltOn) tilt.makeRotationFromEuler(new THREE.Euler((hash01(id, 31) - 0.5) * 1.3, hash01(id, 32) * TAU, (hash01(id, 33) - 0.5) * 0.8));

    const base = slot.index * POINTS_PER_BURST;
    for (let p = 0; p < PARTICLES; p += 1) {
      const seed = id * 131 + p * 17;
      const u = hash01(seed, 1);
      const v = hash01(seed, 2);
      const w = hash01(seed, 3);
      const speed = (4.0 + w * 5.6) * power * (planar ? 0.82 + 0.18 * w : 1);
      shape(slot.type, p, u, v, w, v3);
      if (tiltOn) v3.applyMatrix4(tilt);
      // planar shapes need an even speed so the outline stays crisp
      const sp = planar ? (6.2 + (slot.type === 4 ? 0.4 : 0)) * power : speed;
      const x = right.x * v3.x + upV.x * v3.y + fwd.x * v3.z;
      const y = right.y * v3.x + upV.y * v3.y + fwd.y * v3.z;
      const z = right.z * v3.x + upV.z * v3.y + fwd.z * v3.z;
      for (let tr = 0; tr < TRAILS; tr += 1) {
        const i = (base + p * TRAILS + tr) * 3;
        aVel[i] = x * sp;
        aVel[i + 1] = y * sp;
        aVel[i + 2] = z * sp;
      }
    }
    velAttr.addUpdateRange(base * 3, POINTS_PER_BURST * 3);
    velAttr.needsUpdate = true;

    const s = slot.index;
    uniforms.uB.value[s].set(slot.life, gravity, power, withLaunch ? LAUNCH_TIME : 0);
    uniforms.uC.value[s].set(slot.color.r, slot.color.g, slot.color.b, slot.type);
    uniforms.uD.value[s].set(slot.color2.r, slot.color2.g, slot.color2.b, flag);
    uniforms.uL.value[s].set(origin.x * 0.82, Math.max(2.0, origin.y - 12.5), origin.z - 2.0, planar ? 0.016 : 0.038);
    uniforms.uA.value[s].set(origin.x, origin.y, origin.z, -1000);
  }

  function tickSlot(slot, time) {
    const age = slot.id < 0 ? -1000 : time - slot.start;
    uniforms.uA.value[slot.index].w = age;
    const burstAge = age - (slot.withLaunch ? LAUNCH_TIME : 0);
    if (slot.id >= 0 && burstAge >= 0 && burstAge < 0.55) {
      const fp = burstAge / 0.55;
      slot.flashSprite.visible = true;
      slot.flashSprite.position.copy(slot.origin);
      slot.flashSprite.material.color.copy(slot.color).lerp(white, 0.45);
      slot.flashSprite.material.opacity = Math.pow(1 - fp, 1.8) * 0.92;
      const sc = (3.8 + fp * 9.5) * Math.max(0.75, slot.power);
      slot.flashSprite.scale.set(sc, sc, 1);
    } else if (slot.flashSprite.visible) {
      slot.flashSprite.visible = false;
    }
  }

  function spawn(now, origin, type = 0, color = COLORS[eventSerial % COLORS.length], power = 1, delay = 0, withLaunch = true) {
    const index = AUTO_SLOTS + (eventCursor % Math.max(1, maxSlots - AUTO_SLOTS));
    eventCursor += 1;
    eventSerial += 1;
    initialize(slots[index], eventSerial, now + delay, origin, type, color, power, withLaunch);
  }

  return {
    setViewer(camera) { viewer = camera; },
    update(t, pixelRatio) {
      uniforms.uPixelRatio.value = pixelRatio;
      const local = ((t % DURATION) + DURATION) % DURATION;
      const interval = DURATION / 16;
      const current = Math.floor(local / interval);
      const autoLimit = Math.min(AUTO_SLOTS, maxSlots);
      for (let slotIndex = 0; slotIndex < autoLimit; slotIndex += 1) {
        const slot = slots[slotIndex];
        const wrapped = (((current - slotIndex) % 16) + 16) % 16;
        const start = (current - slotIndex) * interval + hash01(wrapped, 22) * 0.55;
        const id = wrapped + 1;
        if (slot.id !== id || slot.start !== start) {
          const side = wrapped % 2 === 0 ? -1 : 1;
          initialize(slot, id, start, skyOrigin(wrapped, side), (wrapped * 5) % TYPES, COLORS[wrapped % COLORS.length], 0.94 + hash01(wrapped, 6) * 0.38, true);
        }
        tickSlot(slot, local);
      }
      for (let index = autoLimit; index < SLOTS; index += 1) {
        if (index >= maxSlots) slots[index].id = -1;
        tickSlot(slots[index], t);
      }
    },
    spectacle(now) {
      for (let i = 0; i < 10; i += 1) {
        const side = i % 2 === 0 ? 1 : -1;
        spawn(now, skyOrigin(eventSerial + i, side), (eventSerial + i * 7) % TYPES, COLORS[i % COLORS.length], 1.12 + (i % 3) * 0.14, i * 0.17, true);
      }
    },
    burstAt(now, origin, color = 0xffdc84, power = 0.85, type = null) {
      spawn(now, origin, type ?? eventSerial % TYPES, color, Math.max(0.72, power), 0, false);
      if (power >= 0.72 && type === null) {
        const offset = new THREE.Vector3((hash01(eventSerial, 9) - 0.5) * 2.2, 1.4, -1.2);
        spawn(now, origin.clone().add(offset), (eventSerial + 5) % TYPES, COLORS[(eventSerial + 1) % COLORS.length], power * 0.76, 0.16, false);
      }
    },
    reset() {
      for (let i = AUTO_SLOTS; i < SLOTS; i += 1) {
        slots[i].id = -1;
        slots[i].flashSprite.visible = false;
      }
    },
    setQuality(tier) { maxSlots = tier === 'low' ? 18 : SLOTS; },
  };
}
