import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
export const DURATION = 48;
export const PALETTE = {
  night: 0x07111f,
  horizon: 0x132a3b,
  ice: 0xb9d8e8,
  snow: 0xa8c2cf,
  pine: 0x123d35,
  pineLight: 0x2c6852,
  gold: 0xe8c66d,
  warm: 0xffd68a,
  red: 0x8f2432,
  blue: 0x5f91b8,
};

export function mulberry32(seed) {
  return function random() {
    let a = (seed + 0x6d2b79f5) | 0;
    seed = a;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash01(index, salt = 0) {
  let x = (index * 0x9e3779b1 + salt * 0x85ebca6b) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
  x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
}

export const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, value) => {
  const x = clamp((value - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const damp = (current, target, lambda, dt) => lerp(current, target, 1 - Math.exp(-lambda * dt));
export const mod = (value, divisor) => ((value % divisor) + divisor) % divisor;

export function makeGlowTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.08, 'rgba(255,246,205,.95)');
  gradient.addColorStop(0.25, 'rgba(255,213,122,.35)');
  gradient.addColorStop(0.58, 'rgba(122,187,211,.08)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createStarGeometry(outer = 1, inner = 0.43, depth = 0.18) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const angle = Math.PI / 2 + i * Math.PI / 5;
    const radius = i % 2 === 0 ? outer : inner;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: depth * 0.35,
    bevelThickness: depth * 0.35,
    curveSegments: 1,
  });
  geometry.center();
  return geometry;
}

export function setObjectBetween(object, start, end, radius = 1) {
  const midpoint = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  const direction = new THREE.Vector3().subVectors(end, start);
  object.position.copy(midpoint);
  object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
  object.scale.set(radius, direction.length(), radius);
  object.updateMatrix();
}

/**
 * Builds an authentic radiating boreal spruce whorl tier from individual needle
 * fronds & drooping main ribs (eliminates flat geometric cone silhouettes).
 */
export function createRealisticSpruceTierGeo({ branches = 9, seed = 42 } = {}) {
  const rand = mulberry32(seed);
  const parts = [];
  const mat = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();

  // Inner dark needle tuft around trunk node so interior never looks hollow
  const core = new THREE.ConeGeometry(0.42, 0.72, 7, 1);
  core.translate(0, 0.1, 0);
  parts.push(core.toNonIndexed());

  const frondBase = new THREE.ConeGeometry(0.34, 0.92, 5, 1);
  frondBase.translate(0, 0.42, 0);
  frondBase.rotateX(Math.PI / 2);

  for (let b = 0; b < branches; b += 1) {
    const yaw = (b / branches) * TAU + (rand() - 0.5) * 0.24;
    const len = 0.86 + rand() * 0.26;
    const pitch = 0.22 + rand() * 0.18;

    // 4 staggered upward-curling sub-frond needle sprays along each radiating branch
    const subs = [
      { d: 0.22, lat: 0.0, sx: 0.65, sy: 0.36, sz: 0.62, dy: 0.02, pOff: 0.08, yOff: 0.0 },
      { d: 0.48, lat: -0.22, sx: 0.58, sy: 0.3, sz: 0.54, dy: -0.05, pOff: 0.04, yOff: -0.44 },
      { d: 0.52, lat: 0.22, sx: 0.58, sy: 0.3, sz: 0.54, dy: -0.05, pOff: 0.04, yOff: 0.44 },
      { d: 0.78 * len, lat: 0.0, sx: 0.5, sy: 0.24, sz: 0.52, dy: -0.08, pOff: -0.14, yOff: 0.0 },
    ];
    for (const s of subs) {
      const g = frondBase.clone().toNonIndexed();
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      pos.set(
        sinY * s.d + cosY * s.lat,
        s.dy - s.d * 0.16,
        cosY * s.d - sinY * s.lat,
      );
      euler.set(pitch + s.pOff, yaw + s.yOff, (rand() - 0.5) * 0.2);
      quat.setFromEuler(euler);
      scl.set(s.sx, s.sy, s.sz);
      mat.compose(pos, quat, scl);
      g.applyMatrix4(mat);
      parts.push(g);
    }
  }
  const merged = mergeGeometries(parts, false);
  merged.computeVertexNormals();
  return merged;
}
