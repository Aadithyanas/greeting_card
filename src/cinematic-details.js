import * as THREE from 'three';
import { TAU, DURATION, mulberry32, makeGlowTexture, damp } from './utils.js';

const BOKEH_COUNT = 150;
const WISHES = [
  'May this winter guide you back to a warm home.',
  'May the new year give you courage to begin anew.',
  'May every quiet wish find its own guiding light.',
  'May warmth belong to you and everyone you love.',
  'Beyond the snowy plains, a new adventure awaits.',
  'May wonder and curiosity follow your every step.',
  'May you find peace as bright as the North Star.',
  'This moment of joy shines brightly just for you.',
  'May your dreams finally learn how to fly.',
  'Kindness travels far and always finds its way back.',
  'The finest chapters are still waiting to be written.',
  'Tonight, every heartfelt wish has a chance to come true.',
];

export function createCinematicDetails(scene) {
  const random = mulberry32(90817);
  const positions = new Float32Array(BOKEH_COUNT * 3);
  const phases = new Float32Array(BOKEH_COUNT);
  const sizes = new Float32Array(BOKEH_COUNT);
  const alphas = new Float32Array(BOKEH_COUNT);
  const colors = new Float32Array(BOKEH_COUNT * 3);
  for (let index = 0; index < BOKEH_COUNT; index += 1) {
    const p = index * 3;
    const side = index % 2 === 0 ? -1 : 1;
    positions[p] = side * (3.2 + random() * 16.5);
    positions[p + 1] = 0.6 + random() * 14.5;
    positions[p + 2] = 9.5 - random() * 32;
    phases[index] = random() * TAU;
    sizes[index] = 1.8 + random() * 7.2;
    alphas[index] = 0.1 + random() * 0.28;
    const warm = random() > 0.3;
    colors[p] = warm ? 1 : 0.44;
    colors[p + 1] = warm ? 0.74 + random() * 0.2 : 0.82;
    colors[p + 2] = warm ? 0.32 + random() * 0.28 : 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uWind: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: `
      attribute float aPhase; attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
      uniform float uTime; uniform float uWind; uniform float uPixelRatio;
      varying float vAlpha; varying vec3 vColor;
      void main() {
        float cycle = uTime * ${(TAU / DURATION).toFixed(10)};
        vec3 p = position;
        p.x += sin(cycle + aPhase) * 1.15 + uWind * 0.4;
        p.y += cos(cycle * 2.0 + aPhase) * 0.48;
        p.z += sin(cycle + aPhase * 1.7) * 0.38;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uPixelRatio * (64.0 / -mv.z), 2.0, 40.0);
        vAlpha = aAlpha * (0.7 + 0.3 * sin(cycle * 3.0 + aPhase));
        vColor = aColor;
      }
    `,
    fragmentShader: `
      varying float vAlpha; varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float s0 = max(0.0, 1.0 - smoothstep(0.0, 0.5, d)); float soft = s0 * s0;
        float rim = smoothstep(0.5, 0.38, d) * smoothstep(0.19, 0.37, d) * 0.28;
        gl_FragColor = vec4(vColor * (0.58 + soft * 0.52 + rim), vAlpha * (soft + rim));
      }
    `,
  });
  const bokeh = new THREE.Points(geometry, material);
  bokeh.frustumCulled = false;
  bokeh.renderOrder = 5;
  bokeh.visible = false;
  scene.add(bokeh);

  // Sculpted silk-paper Nordic wishing lanterns with brass rims & flickering inner flame
  const lanterns = [];
  const glowTexture = makeGlowTexture();
  const shadeGeometry = new THREE.CylinderGeometry(0.135, 0.095, 0.35, 8, 1, true);
  const rimGeometry = new THREE.TorusGeometry(0.132, 0.01, 6, 16);
  const bottomRimGeometry = new THREE.TorusGeometry(0.092, 0.01, 6, 16);
  const lanternMaterial = new THREE.MeshStandardMaterial({
    color: 0xffd788,
    emissive: 0xffb236,
    emissiveIntensity: 2.35,
    metalness: 0.12,
    roughness: 0.48,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  const rimMaterial = new THREE.MeshStandardMaterial({
    color: 0x3b2a18,
    metalness: 0.75,
    roughness: 0.38,
  });

  for (let index = 0; index < WISHES.length; index += 1) {
    const side = index % 2 === 0 ? -1 : 1;
    const base = new THREE.Vector3(side * (6.5 + random() * 8.5), 3.2 + random() * 8.8, 2 - random() * 15);
    const phase = random() * TAU;

    const group = new THREE.Group();
    group.position.copy(base);

    const shade = new THREE.Mesh(shadeGeometry, lanternMaterial);
    const topRim = new THREE.Mesh(rimGeometry, rimMaterial);
    topRim.rotation.x = Math.PI / 2;
    topRim.position.y = 0.175;
    const botRim = new THREE.Mesh(bottomRimGeometry, rimMaterial);
    botRim.rotation.x = Math.PI / 2;
    botRim.position.y = -0.175;

    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture,
      color: index % 4 === 0 ? 0xa2e4f5 : 0xffcb6c,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    glow.scale.set(1.85, 1.85, 1);

    group.add(shade, topRim, botRim, glow);
    const userData = { interactive: 'lantern', lanternIndex: index, wish: WISHES[index], base, phase, glow, hoverScale: 1 };
    group.userData = userData;
    group.traverse((child) => { child.userData = userData; });
    scene.add(group);
    lanterns.push(group);
  }

  let wishStart = -100;
  let hoveredIndex = -1;

  return {
    lanterns,
    triggerWish(time) { wishStart = time; },
    setHovered(index) { hoveredIndex = index; },
    resetEffects() { wishStart = -100; hoveredIndex = -1; },
    update(time, wind, pixelRatio, eventTime = time, motionScale = 1, dt = 1 / 60) {
      const cycle = (time * TAU) / DURATION;
      const wishAge = eventTime - wishStart;
      material.uniforms.uTime.value = time;
      material.uniforms.uWind.value = wind;
      material.uniforms.uPixelRatio.value = pixelRatio;

      lanterns.forEach((lantern, index) => {
        const data = lantern.userData;
        const isHovered = hoveredIndex === index;
        lantern.position.copy(data.base);
        lantern.position.x += Math.sin(cycle + data.phase) * 0.75 + wind * 0.22;
        lantern.position.y += Math.cos(cycle * 2 + data.phase) * 0.62;
        const localWishAge = wishAge - (index % 6) * 0.12;
        const wishProgress = THREE.MathUtils.clamp(localWishAge / 6, 0, 1);
        const wishEnergy = localWishAge >= 0 && localWishAge < 6 ? Math.sin(Math.PI * wishProgress) : 0;
        const motion = Math.max(0.25, motionScale);
        lantern.position.y += wishEnergy * (7 + (index % 4) * 1.3) * motion + (isHovered ? 0.18 : 0);
        lantern.position.x += Math.sin(wishProgress * TAU + data.phase) * wishEnergy * 2.2 * motion;

        data.hoverScale = damp(data.hoverScale || 1, isHovered ? 1.24 : 1, 9, dt);
        lantern.scale.setScalar((1 + wishEnergy * 0.45) * data.hoverScale);
        lantern.rotation.y = cycle * (index % 2 === 0 ? 1 : -1) + data.phase + wishEnergy * 1.2;
        lantern.rotation.z = Math.sin(cycle * 2 + data.phase) * 0.08 + Math.sin(wishProgress * TAU) * wishEnergy * 0.25;

        const flicker = 0.9 + Math.sin(time * 5.2 + data.phase) * 0.07 + Math.sin(time * 11.4 + data.phase) * 0.03;
        data.glow.material.opacity = (0.34 + Math.sin(cycle * 3 + data.phase) * 0.09 + wishEnergy * 0.55 + (isHovered ? 0.32 : 0)) * flicker;
        data.glow.scale.setScalar(1.85 + wishEnergy * 2.3 + (isHovered ? 0.75 : 0));
      });
    },
    setQuality(tier) {
      const medium = tier === 'medium';
      geometry.setDrawRange(0, tier === 'high' ? BOKEH_COUNT : Math.floor(BOKEH_COUNT * (medium ? 0.78 : 0.5)));
      lanterns.forEach((lantern, index) => {
        lantern.visible = tier === 'high' || (medium ? index % 4 !== 3 : index % 2 === 0);
      });
    },
  };
}
