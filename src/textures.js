import * as THREE from 'three';
import { mulberry32, TAU } from './utils.js';

function createCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d') };
}

function finalizeTexture(canvas, { repeat = 1, srgb = false, anisotropy = 8 } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Converts a grayscale height canvas into a true tangent-space RGB Normal Map via Sobel gradient.
 * Gives Three.js PBR materials genuine UE5-style crisp micro-surface specular highlights.
 */
function heightCanvasToNormalCanvas(heightCanvas, strength = 2.6) {
  const size = heightCanvas.width;
  const srcCtx = heightCanvas.getContext('2d');
  const src = srcCtx.getImageData(0, 0, size, size).data;
  const { canvas: outC, ctx: outCtx } = createCanvas(size);
  const out = outCtx.createImageData(size, size);
  const dst = out.data;

  const sample = (x, y) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return src[(wy * size + wx) * 4] / 255;
  };

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * size + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(out, 0, 0);
  return outC;
}

/**
 * Generates a realistic, 100% NaN-safe Arctic night HDRI environment scene baked into a PMREM cubemap.
 */
export function createArcticEnvironmentMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float up = clamp(d.y, -1.0, 1.0);

        vec3 zenith = vec3(0.028, 0.06, 0.14);
        vec3 horizon = vec3(0.11, 0.24, 0.38);
        vec3 ground = vec3(0.065, 0.11, 0.18);
        vec3 col = up >= 0.0
          ? mix(horizon, zenith, pow(max(1e-4, up), 0.55))
          : mix(horizon * 0.82, ground, pow(max(1e-4, -up), 0.5));

        // Emerald, cyan & violet aurora ribbons overhead
        float aDist = (d.y - 0.36 - sin(d.x * 3.2) * 0.12) * 4.2;
        float auroraBand = exp(-(aDist * aDist));
        float auroraStripes = 0.55 + 0.45 * sin(d.x * 16.0 + d.z * 8.0);
        vec3 auroraCol = mix(vec3(0.14, 0.96, 0.72), vec3(0.32, 0.60, 1.0), clamp(d.y * 1.4, 0.0, 1.0));
        col += auroraCol * auroraBand * auroraStripes * 1.75 * smoothstep(-0.2, 0.4, -d.z);

        // Silver-blue moon specular disc
        vec3 moonDir = normalize(vec3(-0.38, 0.28, -0.88));
        float moonDot = max(1e-4, dot(d, moonDir));
        col += vec3(0.86, 0.94, 1.0) * (pow(moonDot, 140.0) * 8.5 + pow(moonDot, 12.0) * 0.6);

        // Warm golden tree & hearth bounce
        vec3 warmDir = normalize(vec3(0.32, 0.05, 0.94));
        float warmDot = max(1e-4, dot(d, warmDir));
        col += vec3(1.0, 0.74, 0.36) * pow(warmDot, 4.2) * 1.45;

        float hDist = (d.y + 0.16) * 3.6;
        float hearthRing = exp(-(hDist * hDist));
        col += vec3(0.72, 0.48, 0.20) * hearthRing * 0.58;

        gl_FragColor = vec4(clamp(col, 0.0, 12.0), 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 24), domeMat));

  // Studio-grade HDR specular reflection cards for jewel-like baubles & crystal
  const cards = [
    { size: [9, 15], col: [2.8, 1.8, 0.85], pos: [10, 4, 12] },
    { size: [14, 7], col: [0.6, 1.45, 1.65], pos: [-14, 10, -10] },
    { size: [12, 4.5], col: [0.5, 1.75, 1.3], pos: [2, 16, -12] },
    { size: [7, 7], col: [2.2, 1.4, 0.7], pos: [-9, 5, 11] },
  ];
  const cardMeshes = cards.map((c) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(c.size[0], c.size[1]),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(...c.col), side: THREE.DoubleSide }),
    );
    m.position.set(...c.pos);
    m.lookAt(0, 4, 0);
    envScene.add(m);
    return m;
  });

  const envRT = pmrem.fromScene(envScene, 0.022);
  domeMat.dispose();
  cardMeshes.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
  pmrem.dispose();
  return envRT;
}

/**
 * Creates a high-resolution (512x512) procedural PBR texture suite with true RGB Normal Maps,
 * Roughness Maps, Compass-Rose Cobblestone, Mullioned Chalet Windows, and Gilded Ornament Patterns.
 */
export function createProceduralTextures() {
  const textures = {};

  // 1. 512x512 Snow micro-drift height -> true RGB Normal Map + Crystalline Roughness Map
  {
    const size = 512;
    const { canvas: bumpC, ctx: bCtx } = createCanvas(size);
    const { canvas: roughC, ctx: rCtx } = createCanvas(size);
    const rnd = mulberry32(41021);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#c4c4c4';
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 120; i += 1) {
      const x = rnd() * size;
      const y = rnd() * size;
      const rx = 28 + rnd() * 88;
      const ry = 12 + rnd() * 34;
      const g = bCtx.createRadialGradient(x, y, 0, x, y, rx);
      const bright = rnd() > 0.45;
      g.addColorStop(0, bright ? 'rgba(220,220,220,0.20)' : 'rgba(48,48,48,0.18)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
      bCtx.save();
      bCtx.translate(x, y);
      bCtx.scale(1, ry / rx);
      bCtx.translate(-x, -y);
      bCtx.fillStyle = g;
      bCtx.fillRect(x - rx, y - rx, rx * 2, rx * 2);
      bCtx.restore();
    }

    for (let i = 0; i < 6000; i += 1) {
      const x = rnd() * size;
      const y = rnd() * size;
      const v = rnd();
      bCtx.fillStyle = v > 0.5 ? 'rgba(248,248,248,0.18)' : 'rgba(24,24,24,0.15)';
      bCtx.fillRect(x, y, 1.8, 1.8);
      if (v > 0.86) {
        rCtx.fillStyle = 'rgba(22,22,22,0.9)';
        rCtx.fillRect(x, y, 1.6, 1.6);
      } else {
        const shade = Math.floor(172 + rnd() * 68);
        rCtx.fillStyle = `rgba(${shade},${shade},${shade},0.35)`;
        rCtx.fillRect(x, y, 2.2, 2.2);
      }
    }
    const normalC = heightCanvasToNormalCanvas(bumpC, 2.4);
    textures.snowBump = finalizeTexture(bumpC, { repeat: 28 });
    textures.snowNormal = finalizeTexture(normalC, { repeat: 28 });
    textures.snowRoughness = finalizeTexture(roughC, { repeat: 28 });
  }

  // 2. 512x512 Nordic Pine Bark Albedo + Normal + Bump
  {
    const size = 512;
    const { canvas: colC, ctx: cCtx } = createCanvas(size);
    const { canvas: bumpC, ctx: bCtx } = createCanvas(size);
    const rnd = mulberry32(77312);

    cCtx.fillStyle = '#3b2416';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#707070';
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 650; i += 1) {
      const x = rnd() * size;
      const y = rnd() * size;
      const w = 3 + rnd() * 14;
      const h = 36 + rnd() * 130;
      const dark = rnd() > 0.42;
      cCtx.fillStyle = dark ? `rgba(24,13,8,${0.28 + rnd() * 0.36})` : `rgba(92,62,40,${0.2 + rnd() * 0.28})`;
      cCtx.fillRect(x, y, w, h);
      bCtx.fillStyle = dark ? `rgba(20,20,20,${0.38 + rnd() * 0.35})` : `rgba(225,225,225,${0.28 + rnd() * 0.32})`;
      bCtx.fillRect(x, y, w, h);
    }
    for (let i = 0; i < 900; i += 1) {
      cCtx.fillStyle = `rgba(195,215,232,${0.06 + rnd() * 0.12})`;
      cCtx.fillRect(rnd() * size, rnd() * size, 2.5, 6);
    }
    textures.barkMap = finalizeTexture(colC, { repeat: 3, srgb: true });
    textures.barkBump = finalizeTexture(bumpC, { repeat: 3 });
    textures.barkNormal = finalizeTexture(heightCanvasToNormalCanvas(bumpC, 2.8), { repeat: 3 });
  }

  // 3. 512x512 Brushed Antique Brass Roughness + Bump + Normal
  {
    const size = 512;
    const { canvas: roughC, ctx: rCtx } = createCanvas(size);
    const { canvas: bumpC, ctx: bCtx } = createCanvas(size);
    const rnd = mulberry32(99104);

    rCtx.fillStyle = '#484848';
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 1) {
      const shade = Math.floor(48 + rnd() * 44);
      rCtx.fillStyle = `rgba(${shade},${shade},${shade},0.42)`;
      rCtx.fillRect(0, y, size, 1);
      const b = Math.floor(114 + rnd() * 28);
      bCtx.fillStyle = `rgba(${b},${b},${b},0.35)`;
      bCtx.fillRect(0, y, size, 1);
    }
    for (let i = 0; i < 900; i += 1) {
      const x = rnd() * size;
      const y = rnd() * size;
      const rad = 1 + rnd() * 5;
      rCtx.fillStyle = `rgba(128,128,128,${0.08 + rnd() * 0.14})`;
      rCtx.beginPath();
      rCtx.arc(x, y, rad, 0, TAU);
      rCtx.fill();
    }
    textures.metalRoughness = finalizeTexture(roughC, { repeat: 2 });
    textures.metalBump = finalizeTexture(bumpC, { repeat: 2 });
    textures.metalNormal = finalizeTexture(heightCanvasToNormalCanvas(bumpC, 1.8), { repeat: 2 });
  }

  // 4. Luxury velvet & woven fabric bump
  {
    const size = 256;
    const { canvas: bumpC, ctx: bCtx } = createCanvas(size);
    const rnd = mulberry32(55123);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 4) {
      for (let x = 0; x < size; x += 4) {
        const alt = ((x + y) / 4) % 2 === 0;
        const v = alt ? 148 + Math.floor(rnd() * 24) : 102 - Math.floor(rnd() * 22);
        bCtx.fillStyle = `rgb(${v},${v},${v})`;
        bCtx.fillRect(x, y, 3, 3);
      }
    }
    textures.fabricBump = finalizeTexture(bumpC, { repeat: 6 });
  }

  // 5. 512x512 Frost-Dusted Cobblestone Sanctuary Terrace Albedo + Normal + Bump
  {
    const size = 512;
    const { canvas: colC, ctx: cCtx } = createCanvas(size);
    const { canvas: bumpC, ctx: bCtx } = createCanvas(size);
    const rnd = mulberry32(31415);

    cCtx.fillStyle = '#253240';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#202020';
    bCtx.fillRect(0, 0, size, size);

    const rows = 12;
    const cols = 12;
    const cellW = size / cols;
    const cellH = size / rows;
    for (let r = 0; r < rows; r += 1) {
      const offset = (r % 2) * (cellW * 0.5);
      for (let c = -1; c <= cols; c += 1) {
        const x = c * cellW + offset + 2.5;
        const y = r * cellH + 2.5;
        const w = cellW - 5;
        const h = cellH - 5;
        const shade = Math.floor(68 + rnd() * 44);
        const warmTint = rnd() > 0.72 ? 12 : 0;
        cCtx.fillStyle = `rgb(${shade + warmTint},${shade + 8},${shade + 20})`;
        cCtx.beginPath();
        cCtx.roundRect(x, y, w, h, 7);
        cCtx.fill();

        const bShade = Math.floor(170 + rnd() * 68);
        bCtx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
        bCtx.beginPath();
        bCtx.roundRect(x + 1, y + 1, w - 2, h - 2, 6);
        bCtx.fill();
      }
    }
    // Snow & frost settled cleanly into mortar crevices
    for (let i = 0; i < 2400; i += 1) {
      cCtx.fillStyle = `rgba(218,236,248,${0.08 + rnd() * 0.18})`;
      cCtx.fillRect(rnd() * size, rnd() * size, 2.2, 2.2);
    }
    textures.stoneMap = finalizeTexture(colC, { repeat: 4, srgb: true });
    textures.stoneBump = finalizeTexture(bumpC, { repeat: 4 });
    textures.stoneNormal = finalizeTexture(heightCanvasToNormalCanvas(bumpC, 3.2), { repeat: 4 });
  }

  // 6. 512x512 Warm Glowing Mullioned Nordic Chalet Window Texture (for architectural realism!)
  {
    const size = 256;
    const { canvas, ctx } = createCanvas(size);
    // Warm candlelight gradient inside the room
    const grad = ctx.createRadialGradient(size * 0.5, size * 0.58, 12, size * 0.5, size * 0.5, size * 0.65);
    grad.addColorStop(0, '#fff7dc');
    grad.addColorStop(0.45, '#ffca6b');
    grad.addColorStop(0.82, '#d87d28');
    grad.addColorStop(1, '#7a3c12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle cozy interior drapery silhouettes at top corners
    ctx.fillStyle = 'rgba(48, 22, 12, 0.36)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(size * 0.3, size * 0.25, 0, size * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.quadraticCurveTo(size * 0.7, size * 0.25, size, size * 0.72);
    ctx.closePath();
    ctx.fill();

    // Dark timber window mullions (4x2 panes) & outer frame
    ctx.strokeStyle = '#24160e';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, size - 14, size - 14);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, 0);
    ctx.lineTo(size * 0.5, size);
    ctx.moveTo(0, size * 0.48);
    ctx.lineTo(size, size * 0.48);
    ctx.stroke();

    // Frosty snow buildup along the bottom windowsill
    const sill = ctx.createLinearGradient(0, size - 34, 0, size);
    sill.addColorStop(0, 'rgba(220, 238, 252, 0)');
    sill.addColorStop(0.65, 'rgba(210, 232, 248, 0.72)');
    sill.addColorStop(1, 'rgba(235, 246, 255, 0.95)');
    ctx.fillStyle = sill;
    ctx.fillRect(10, size - 34, size - 20, 26);

    textures.chaletWindow = finalizeTexture(canvas, { repeat: 1, srgb: true });
    textures.chaletWindow.wrapS = THREE.ClampToEdgeWrapping;
    textures.chaletWindow.wrapT = THREE.ClampToEdgeWrapping;
  }

  // 7. 512x512 Gilded Filigree Ornament Roughness/Detail Map
  {
    const size = 256;
    const { canvas, ctx } = createCanvas(size);
    ctx.fillStyle = '#383838';
    ctx.fillRect(0, 0, size, size);
    // Equatorial engraved golden star-band pattern
    ctx.strokeStyle = '#d8d8d8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.44);
    ctx.lineTo(size, size * 0.44);
    ctx.moveTo(0, size * 0.56);
    ctx.lineTo(size, size * 0.56);
    ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      const cx = (i + 0.5) * (size / 8);
      const cy = size * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 10);
      ctx.lineTo(cx + 8, cy);
      ctx.lineTo(cx, cy + 10);
      ctx.lineTo(cx - 8, cy);
      ctx.closePath();
      ctx.stroke();
    }
    textures.ornamentNormal = finalizeTexture(heightCanvasToNormalCanvas(canvas, 2.2), { repeat: 1 });
  }

  // 7b. 256x256 Crisp Peppermint Red-White-Gold Diagonal Candy Cane Stripe Texture
  {
    const size = 256;
    const { canvas, ctx } = createCanvas(size);
    ctx.fillStyle = '#faf6f0';
    ctx.fillRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(-Math.PI / 4);
    for (let x = -size * 1.5; x < size * 1.5; x += 48) {
      ctx.fillStyle = '#c81d34';
      ctx.fillRect(x, -size * 1.5, 22, size * 3);
      ctx.fillStyle = '#e5bd64';
      ctx.fillRect(x + 22, -size * 1.5, 3, size * 3);
    }
    ctx.restore();
    textures.candyStripe = finalizeTexture(canvas, { repeat: 4, srgb: true });
  }

  // 8. Soft chimney smoke puff sprite
  {
    const size = 128;
    const { canvas, ctx } = createCanvas(size);
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    g.addColorStop(0, 'rgba(235,244,255,0.68)');
    g.addColorStop(0.42, 'rgba(195,218,238,0.28)');
    g.addColorStop(1, 'rgba(160,190,220,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    textures.smokePuff = finalizeTexture(canvas, { repeat: 1, srgb: true });
    textures.smokePuff.wrapS = THREE.ClampToEdgeWrapping;
    textures.smokePuff.wrapT = THREE.ClampToEdgeWrapping;
  }

  // 9. Soft radial contact shadow decal
  {
    const size = 128;
    const { canvas, ctx } = createCanvas(size);
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    g.addColorStop(0, 'rgba(2,8,18,0.84)');
    g.addColorStop(0.52, 'rgba(3,11,22,0.42)');
    g.addColorStop(1, 'rgba(4,12,24,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    textures.contactShadow = finalizeTexture(canvas, { repeat: 1, srgb: false });
    textures.contactShadow.wrapS = THREE.ClampToEdgeWrapping;
    textures.contactShadow.wrapT = THREE.ClampToEdgeWrapping;
  }

  return textures;
}
