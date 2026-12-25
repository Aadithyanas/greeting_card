import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/**
 * Christmas Sleigh Ride — a playable sky tour through the whole wonderland.
 *
 * The rider sits in a candy-lacquered sleigh pulled by five reindeer (Rudolph leads, glowing nose,
 * fairy lights twinkling on every antler). Four tours:
 *   grand  · Grand Tour  — tree corkscrew → carousel → clock tower → sky photo gallery over the palace
 *                         (with a barrel roll) → Ferris-wheel orbit → back over the market
 *   tree   · Star Tree Tour — a double corkscrew up around the Christmas tree and a wide spiral down
 *   fair   · Fairground    — a figure-eight around the Ferris wheel and the carousel, over the tree
 *   album  · Moon Peak  — a high aurora loop lined with floating photos from the album
 * Star rings to fly through, rainbow ribbon trails from the runners, stardust, speed streaks,
 * fireworks blooming along the route, sightseeing callouts, and gifts that burst on landing.
 */

const TAU = Math.PI * 2;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- helpers
function bake(group, keep = []) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const byMat = new Map();
  const remove = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || keep.includes(o)) return;
    for (let p = o.parent; p && p !== group; p = p.parent) if (keep.includes(p)) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(g);
    remove.push(o);
  });
  for (const o of remove) o.parent.remove(o);
  for (const [mat, geos] of byMat) {
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    merged.computeBoundingSphere();
    group.add(new THREE.Mesh(merged, mat));
  }
  return group;
}

function mesh(geo, mat, x = 0, y = 0, z = 0, parent = null) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (parent) parent.add(m);
  return m;
}

function blob(mat, sx, sy, sz, x, y, z, parent, seg = 24) {
  const m = mesh(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)), mat, x, y, z, parent);
  m.scale.set(sx, sy, sz);
  return m;
}

function canvasTex(draw, size = 128, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const plaidTexture = () => canvasTex((g) => {
  g.fillStyle = '#7d1020';
  g.fillRect(0, 0, 128, 128);
  const band = (x, w, col, a) => { g.globalAlpha = a; g.fillStyle = col; g.fillRect(x, 0, w, 128); g.fillRect(0, x, 128, w); };
  band(0, 22, '#123a2a', 0.85); band(64, 22, '#123a2a', 0.85);
  band(30, 4, '#e8c477', 0.9); band(94, 4, '#e8c477', 0.9);
  band(46, 10, '#1b1f3a', 0.55); band(110, 10, '#1b1f3a', 0.55);
  g.globalAlpha = 1;
}, 128, 2);

const glowTexture = () => canvasTex((g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.22, 'rgba(255,255,255,0.55)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
}, 64);

// ---------------------------------------------------------------- materials
function makeMaterials() {
  const P = (o) => new THREE.MeshPhysicalMaterial(o);
  return {
    lacquer: P({ color: 0xb3142e, roughness: 0.26, metalness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0x2c030a, emissiveIntensity: 0.55 }),
    lacquerDark: P({ color: 0x5a0a18, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.2, emissive: 0x14010a, emissiveIntensity: 0.5 }),
    gold: P({ color: 0xf2c46a, roughness: 0.2, metalness: 1, emissive: 0x4a2a00, emissiveIntensity: 0.5 }),
    velvet: P({ color: 0x4a0c18, roughness: 0.85, sheen: 1, sheenColor: new THREE.Color(0xff8a9a), sheenRoughness: 0.4 }),
    plaid: P({ map: plaidTexture(), roughness: 0.9, sheen: 0.6, sheenColor: new THREE.Color(0xffd0a0) }),
    mitten: P({ color: 0xc81e36, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xff9aa8) }),
    fur: P({ color: 0xf6f1e8, roughness: 1, sheen: 1, sheenColor: new THREE.Color(0xffffff) }),
    sack: P({ color: 0x8e6c45, roughness: 0.95, sheen: 0.5, sheenColor: new THREE.Color(0xe0c090) }),
    giftA: P({ color: 0x1f7a52, roughness: 0.35, clearcoat: 0.6, emissive: 0x06281a, emissiveIntensity: 0.6 }),
    giftB: P({ color: 0x2b4fb0, roughness: 0.35, clearcoat: 0.6, emissive: 0x081840, emissiveIntensity: 0.6 }),
    giftC: P({ color: 0xf2efe6, roughness: 0.4, clearcoat: 0.5, emissive: 0x201c14, emissiveIntensity: 0.5 }),
    deer: P({ color: 0x8c5a34, roughness: 0.72, sheen: 1, sheenColor: new THREE.Color(0xe2b07a), sheenRoughness: 0.55, emissive: 0x1a0c04, emissiveIntensity: 0.35 }),
    deerCream: P({ color: 0xf1dfc4, roughness: 0.85, sheen: 1, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.5, emissive: 0x231c14, emissiveIntensity: 0.3 }),
    muzzle: P({ color: 0xc8996a, roughness: 0.7, sheen: 0.8, sheenColor: new THREE.Color(0xffd8b0) }),
    hoof: P({ color: 0x24160f, roughness: 0.3, clearcoat: 0.8 }),
    antler: P({ color: 0xe6d2a6, roughness: 0.5, clearcoat: 0.3, emissive: 0x2a2010, emissiveIntensity: 0.3 }),
    eye: P({ color: 0x080504, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0 }),
    shine: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    innerEar: P({ color: 0xe9a0a0, roughness: 0.8 }),
    noseBlack: P({ color: 0x150c08, roughness: 0.2, clearcoat: 1 }),
    noseRed: new THREE.MeshStandardMaterial({ color: 0xff2a3a, emissive: 0xff1a2a, emissiveIntensity: 3.2, roughness: 0.25 }),
    leather: P({ color: 0x9a1426, roughness: 0.45, clearcoat: 0.6 }),
    // Santa skin & golden spectacles
    skin: P({ color: 0xf7cbb4, roughness: 0.58, sheen: 0.4, sheenColor: new THREE.Color(0xffdfd2) }),
    cheek: P({ color: 0xeb787a, roughness: 0.6 }),
    belt: P({ color: 0x161214, roughness: 0.3, metalness: 0.25 }),
    saddle: P({ color: 0x1c6a48, roughness: 0.7, sheen: 1, sheenColor: new THREE.Color(0x9affd0), sheenRoughness: 0.4, side: THREE.DoubleSide }),
    lantern: new THREE.MeshStandardMaterial({ color: 0xffd58a, emissive: 0xffb54a, emissiveIntensity: 1.6, roughness: 0.4 }),
    bulbs: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
  };
}

// ---------------------------------------------------------------- sleigh
function spiralCurve(cx, cy, z0, r0, turns, dir = 1, pts = 40) {
  const out = [];
  for (let i = 0; i <= pts; i += 1) {
    const t = i / pts;
    const a = t * turns * TAU;
    const r = r0 * (1 - t * 0.85);
    out.push(new THREE.Vector3(0, cy + Math.sin(a) * r, z0 + dir * Math.cos(a) * r - dir * r0 + cx));
  }
  return new THREE.CatmullRomCurve3(out);
}

function buildSleigh(M) {
  const g = new THREE.Group();
  // Swan-like side panels (profile in z/y), thin extrusion along x with soft bevels
  const prof = new THREE.Shape();
  prof.moveTo(-1.6, 1.5);
  prof.bezierCurveTo(-1.75, 1.0, -1.6, 0.52, -1.18, 0.42);
  prof.lineTo(0.85, 0.42);
  prof.bezierCurveTo(1.38, 0.44, 1.6, 0.72, 1.66, 1.1);
  prof.bezierCurveTo(1.74, 1.55, 1.52, 1.78, 1.28, 1.7);
  prof.bezierCurveTo(1.08, 1.62, 1.1, 1.38, 1.28, 1.34);
  prof.bezierCurveTo(1.1, 1.1, 0.7, 0.98, 0.22, 0.98);
  prof.bezierCurveTo(-0.25, 0.98, -0.6, 1.08, -0.86, 1.28);
  prof.bezierCurveTo(-1.1, 1.48, -1.38, 1.62, -1.6, 1.5);
  const sideGeo = new THREE.ExtrudeGeometry(prof, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 4, curveSegments: 40 });
  sideGeo.rotateY(-Math.PI / 2);
  for (const sx of [-1, 1]) mesh(sideGeo, M.lacquer, sx * 0.8 + 0.04, 0, 0, g);
  // Gold trim tubes along top and bottom edges
  const top = [[-1.62, 1.52], [-1.3, 1.58], [-0.86, 1.3], [-0.25, 1.0], [0.6, 1.0], [1.1, 1.12], [1.3, 1.36], [1.45, 1.72], [1.68, 1.5], [1.7, 1.1]];
  const bottom = [[-1.55, 0.7], [-1.2, 0.44], [0.85, 0.44], [1.38, 0.5], [1.62, 0.78]];
  const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([z, y]) => V(0, y, z))), 80, r, 8, false);
  const topGeo = tube(top, 0.04);
  const botGeo = tube(bottom, 0.03);
  for (const sx of [-1, 1]) {
    mesh(topGeo, M.gold, sx * 0.85, 0, 0, g);
    mesh(botGeo, M.gold, sx * 0.85, 0, 0, g);
    // filigree spirals on the outside of each panel
    for (const [cz, cy, dir] of [[-0.55, 0.72, 1], [0.45, 0.7, -1]]) {
      const curve = spiralCurve(0, cy, cz, 0.22, 1.6, dir, 36);
      const sg = new THREE.TubeGeometry(curve, 60, 0.018, 5, false);
      mesh(sg, M.gold, sx * 0.86, 0, 0, g);
    }
  }
  // Front curl rosettes
  for (const sx of [-1, 1]) {
    const ros = mesh(new THREE.TorusGeometry(0.13, 0.035, 10, 28), M.gold, sx * 0.86, 1.52, 1.5, g);
    ros.rotation.y = Math.PI / 2;
    mesh(new THREE.SphereGeometry(0.06, 14, 10), M.gold, sx * 0.88, 1.52, 1.5, g);
    const ros2 = mesh(new THREE.TorusGeometry(0.11, 0.03, 10, 28), M.gold, sx * 0.86, 1.45, -1.48, g);
    ros2.rotation.y = Math.PI / 2;
  }
  // Floor, tufted seat, back rest, rear shell
  mesh(new THREE.BoxGeometry(1.6, 0.08, 2.45), M.lacquerDark, 0, 0.46, -0.15, g);
  const seat = mesh(new RoundedBoxGeometry(1.5, 0.26, 0.85, 4, 0.1), M.velvet, 0, 0.8, -0.82, g);
  seat.rotation.x = -0.04;
  const back = mesh(new RoundedBoxGeometry(1.5, 0.95, 0.18, 4, 0.08), M.velvet, 0, 1.22, -1.32, g);
  back.rotation.x = -0.22;
  for (let i = 0; i < 3; i += 1) for (let j = 0; j < 2; j += 1) {
    mesh(new THREE.SphereGeometry(0.03, 10, 8), M.gold, -0.45 + i * 0.45, 1.05 + j * 0.34, -1.2 - j * 0.08, g);
  }
  const backShell = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 1.66, 32, 1, true, Math.PI * 0.5, Math.PI), M.lacquer);
  backShell.rotation.z = Math.PI / 2;
  backShell.scale.set(1, 1, 0.42);
  backShell.position.set(0, 1.02, -1.4);
  g.add(backShell);
  // Back star emblem
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * TAU + Math.PI / 2;
    const r = i % 2 ? 0.09 : 0.22;
    if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
  const backStar = mesh(starGeo, M.gold, 0, 1.1, -1.78, g);
  backStar.rotation.y = Math.PI;
  // Dash with medallion
  const dash = mesh(new RoundedBoxGeometry(1.58, 0.56, 0.1, 3, 0.04), M.lacquer, 0, 0.92, 1.12, g);
  dash.rotation.x = 0.42;
  mesh(new THREE.BoxGeometry(1.62, 0.05, 0.06), M.gold, 0, 1.17, 1.02, g);
  const med = mesh(starGeo, M.gold, 0, 0.93, 1.19, g);
  med.rotation.x = 0.42;
  med.scale.setScalar(0.8);
  // Runners with curled front + struts
  const runPts = [[-1.75, 0.04], [-1.0, -0.06], [0.6, -0.06], [1.4, 0.02], [1.9, 0.3], [2.1, 0.68], [2.02, 0.98], [1.8, 1.02], [1.72, 0.84], [1.84, 0.74]];
  const runGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(runPts.map(([z, y]) => V(0, y, z))), 90, 0.06, 10, false);
  const strutGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.44, 8);
  for (const sx of [-1, 1]) {
    mesh(runGeo, M.gold, sx * 0.72, 0, 0, g);
    for (const z of [-1.25, -0.35, 0.55]) mesh(strutGeo, M.gold, sx * 0.72, 0.2, z, g);
    mesh(new THREE.SphereGeometry(0.075, 12, 10), M.gold, sx * 0.72, 0.04, -1.75, g);
  }
  // Gift sack + presents with bows
  blob(M.sack, 0.64, 0.6, 0.5, 0, 1.48, -1.78, g, 20);
  const giftSpecs = [[M.giftA, -0.36, 1.98, -1.62, 0.4, 0.5], [M.giftB, 0.36, 1.94, -1.74, 0.32, -0.4], [M.giftC, 0.02, 2.12, -1.9, 0.3, 0.2]];
  for (const [mat, x, y, z, s, ry] of giftSpecs) {
    const gg = new THREE.Group();
    gg.position.set(x, y, z);
    gg.rotation.set(0.15, ry, 0.1);
    mesh(new RoundedBoxGeometry(s, s, s, 2, 0.03), mat, 0, 0, 0, gg);
    mesh(new THREE.BoxGeometry(s * 1.02, s * 1.02, s * 0.18), M.gold, 0, 0, 0, gg);
    mesh(new THREE.BoxGeometry(s * 0.18, s * 1.02, s * 1.02), M.gold, 0, 0, 0, gg);
    for (const k of [-1, 1]) {
      const bow = mesh(new THREE.TorusGeometry(s * 0.16, s * 0.05, 8, 16), M.gold, k * s * 0.13, s * 0.58, 0, gg);
      bow.rotation.set(0, Math.PI / 2, k * 0.5);
    }
    g.add(gg);
  }
  // Plaid blanket over the lap
  const blanket = mesh(new RoundedBoxGeometry(1.4, 0.08, 1.0, 3, 0.035), M.plaid, 0, 1.0, -0.33, g);
  blanket.rotation.x = 0.16;
  const fold = mesh(new THREE.CylinderGeometry(0.085, 0.085, 1.4, 16), M.plaid, 0, 1.05, 0.14, g);
  fold.rotation.z = Math.PI / 2;
  // Lantern posts on both front corners
  for (const sx of [-1, 1]) {
    const post = new THREE.Group();
    post.position.set(sx * 0.84, 1.18, 1.05);
    mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 8), M.gold, 0, 0.35, 0, post);
    const hook = mesh(new THREE.TorusGeometry(0.1, 0.02, 8, 20, Math.PI * 1.2), M.gold, sx * 0.08, 0.7, 0, post);
    hook.scale.x = sx;
    mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.17, 10), M.lantern, sx * 0.18, 0.62, 0, post);
    mesh(new THREE.ConeGeometry(0.1, 0.1, 10), M.gold, sx * 0.18, 0.75, 0, post);
    mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.025, 10), M.gold, sx * 0.18, 0.53, 0, post);
    g.add(post);
  }
  bake(g);
  // Fairy-light string along both top trims (instanced, twinkles)
  const bulbCurve = (sx) => new THREE.CatmullRomCurve3(top.map(([z, y]) => V(sx * 0.87, y + 0.05, z)));
  const BULBS = 22;
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), M.bulbs, BULBS * 2);
  const dummy = new THREE.Object3D();
  let k = 0;
  for (const sx of [-1, 1]) {
    const c = bulbCurve(sx);
    for (let i = 0; i < BULBS; i += 1) {
      dummy.position.copy(c.getPointAt((i + 0.5) / BULBS));
      dummy.updateMatrix();
      bulbs.setMatrixAt(k, dummy.matrix);
      bulbs.setColorAt(k, new THREE.Color(0xffffff));
      k += 1;
    }
  }
  bulbs.frustumCulled = false;
  g.add(bulbs);
  return { group: g, bulbs, lampLocals: [V(-1.02, 1.8, 1.05), V(1.02, 1.8, 1.05)] };
}

// ---------------------------------------------------------------- reindeer
function makeSharedDeerGeo() {
  const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => V(...p)));
  const tubes = [
    new THREE.TubeGeometry(curve([[0, 0, 0], [0.1, 0.16, -0.05], [0.2, 0.36, -0.04], [0.24, 0.55, 0.04], [0.19, 0.72, 0.13]]), 20, 0.03, 7, false),
    new THREE.TubeGeometry(curve([[0.19, 0.3, -0.04], [0.31, 0.39, 0.06], [0.34, 0.5, 0.15]]), 10, 0.021, 6, false),
    new THREE.TubeGeometry(curve([[0.23, 0.5, 0.0], [0.37, 0.6, -0.01], [0.44, 0.73, 0.04]]), 10, 0.019, 6, false),
    new THREE.TubeGeometry(curve([[0.08, 0.13, -0.05], [0.02, 0.25, 0.07], [0.05, 0.34, 0.14]]), 10, 0.018, 6, false),
    new THREE.TubeGeometry(curve([[0.23, 0.62, 0.06], [0.3, 0.78, 0.1], [0.28, 0.88, 0.16]]), 10, 0.016, 6, false),
  ];
  const antler = mergeGeometries(tubes.map((g) => g.toNonIndexed()));
  return {
    antler,
    antlerTips: [V(0.19, 0.72, 0.13), V(0.34, 0.5, 0.15), V(0.44, 0.73, 0.04), V(0.28, 0.88, 0.16)],
    sphere: new THREE.SphereGeometry(1, 26, 18),
    neck: new THREE.CylinderGeometry(0.125, 0.19, 0.56, 18),
    ear: new THREE.ConeGeometry(0.06, 0.2, 12),
    earIn: new THREE.ConeGeometry(0.038, 0.15, 10),
    collar: new THREE.TorusGeometry(0.2, 0.04, 8, 28),
    band: new THREE.TorusGeometry(0.33, 0.032, 8, 32),
    bell: new THREE.SphereGeometry(0.045, 12, 10),
    thigh: new THREE.CapsuleGeometry(0.1, 0.24, 6, 12),
    shin: new THREE.CapsuleGeometry(0.052, 0.3, 5, 10),
    hoof: new THREE.CylinderGeometry(0.058, 0.074, 0.09, 12),
    blanket: new THREE.CylinderGeometry(0.335, 0.335, 0.5, 24, 1, true, Math.PI - 1.05, 2.1),
    buckle: new THREE.BoxGeometry(0.08, 0.06, 0.03),
    pompom: new THREE.SphereGeometry(0.05, 10, 8),
  };
}

function buildReindeer(M, s, isRudolph, antlerBulbs, bulbIndexStart) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const S = (mat, sx, sy, sz, x, y, z, parent = body) => { const m = mesh(s.sphere, mat, x, y, z, parent); m.scale.set(sx, sy, sz); return m; };
  // body masses — soft, rounded, cartoon-elegant
  S(M.deer, 0.3, 0.31, 0.55, 0, 0, 0);
  S(M.deer, 0.31, 0.33, 0.3, 0, 0.04, 0.33);
  S(M.deer, 0.3, 0.31, 0.3, 0, 0.03, -0.36);
  S(M.deerCream, 0.22, 0.17, 0.38, 0, -0.15, 0.06);
  S(M.deerCream, 0.2, 0.24, 0.15, 0, 0.0, 0.58);
  S(M.deerCream, 0.06, 0.08, 0.05, 0, 0.17, -0.63).rotation.x = -0.5;
  // harness: belly band with buckle, collar with bells, saddle blanket with pompoms
  const band = mesh(s.band, M.leather, 0, 0.0, 0.12, body);
  band.scale.set(0.95, 1.0, 1);
  mesh(s.buckle, M.gold, 0, 0.33, 0.12, body);
  const blanket = mesh(s.blanket, M.saddle, 0, 0.0, -0.08, body);
  blanket.rotation.x = Math.PI / 2;
  for (const sx of [-1, 1]) mesh(s.pompom, M.leather, sx * 0.31, -0.08, -0.08, body);
  // neck + collar
  const neck = mesh(s.neck, M.deer, 0, 0.32, 0.58, body);
  neck.rotation.x = 0.62;
  const collar = mesh(s.collar, M.leather, 0, 0.18, 0.56, body);
  collar.rotation.x = Math.PI / 2 + 0.62;
  collar.scale.set(1.05, 1.05, 1.2);
  for (let i = 0; i < 5; i += 1) {
    const a = -1.0 + i * 0.5;
    mesh(s.bell, M.gold, Math.sin(a) * 0.21, 0.1 - Math.cos(a) * 0.08, 0.66 + Math.cos(a) * 0.04, body);
  }
  // head
  const head = new THREE.Group();
  head.position.set(0, 0.67, 0.82);
  body.add(head);
  S(M.deer, 0.17, 0.165, 0.19, 0, 0, 0, head);
  S(M.muzzle, 0.115, 0.1, 0.15, 0, -0.06, 0.16, head);
  S(isRudolph ? M.noseRed : M.noseBlack, isRudolph ? 0.075 : 0.05, isRudolph ? 0.07 : 0.042, isRudolph ? 0.07 : 0.045, 0, -0.035, 0.3, head);
  for (const sx of [-1, 1]) {
    S(M.eye, 0.042, 0.048, 0.03, sx * 0.105, 0.045, 0.125, head);
    S(M.shine, 0.012, 0.012, 0.008, sx * 0.112, 0.062, 0.152, head);
    const ear = mesh(s.ear, M.deer, sx * 0.17, 0.08, -0.05, head);
    ear.rotation.set(0.3, 0, sx * 1.15);
    ear.scale.set(1, 1, 0.55);
    const earIn = mesh(s.earIn, M.innerEar, sx * 0.172, 0.08, -0.035, head);
    earIn.rotation.set(0.3, 0, sx * 1.15);
    earIn.scale.set(1, 1, 0.4);
    const antler = mesh(s.antler, M.antler, sx * 0.07, 0.12, -0.06, head);
    antler.scale.x = sx;
  }
  bake(head);
  // fairy-light bulbs on the antler tips (shared instanced mesh, positions updated each frame)
  const bulbLocals = [];
  for (const sx of [-1, 1]) for (const tip of s.antlerTips) bulbLocals.push(V(sx * (0.07 + tip.x), 0.12 + tip.y, -0.06 + tip.z));
  // legs
  const legs = [];
  for (const [lx, lz, front] of [[-0.16, 0.36, true], [0.16, 0.36, true], [-0.16, -0.38, false], [0.16, -0.38, false]]) {
    const hip = new THREE.Group();
    hip.position.set(lx, -0.12, lz);
    body.add(hip);
    const thigh = mesh(s.thigh, M.deer, 0, -0.14, 0, hip);
    thigh.scale.set(front ? 0.85 : 1.0, 1, front ? 0.9 : 1.05);
    const knee = new THREE.Group();
    knee.position.set(0, -0.34, 0);
    hip.add(knee);
    mesh(s.shin, M.deer, 0, -0.18, 0, knee);
    S(M.deerCream, 0.07, 0.05, 0.07, 0, -0.33, 0, knee);
    mesh(s.hoof, M.hoof, 0, -0.4, 0.01, knee);
    bake(knee);
    bake(hip, [knee]);
    legs.push({ hip, knee, front, side: lx > 0 ? 1 : -1 });
  }
  bake(body, [...legs.map((l) => l.hip), head]);
  return { root, body, head, legs, bulbLocals, bulbIndexStart };
}

// ---------------------------------------------------------------- particles
function makeSparkField(count) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const alpha = new Float32Array(count);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uPixelRatio: { value: 1 } },
    vertexShader: /* glsl */`
      attribute float aSize; attribute float aAlpha; varying vec3 vColor; varying float vAlpha;
      uniform float uPixelRatio;
      void main() {
        vColor = color; vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(64.0, aSize * 300.0 * uPixelRatio / max(0.2, -mv.z));
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vColor; varying float vAlpha;
      void main() {
        vec2 d = gl_PointCoord - 0.5; float r = length(d);
        if (r > 0.5) discard;
        float core = smoothstep(0.5, 0.0, r);
        gl_FragColor = vec4(vColor * (0.7 + core * 1.6), pow(core, 1.7) * vAlpha);
      }`,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 6;
  const vel = new Float32Array(count * 3);
  const life = new Float32Array(count);
  const max = new Float32Array(count);
  const baseSize = new Float32Array(count);
  let cursor = 0;
  let live = 0;
  const c = new THREE.Color();
  return {
    points,
    emit(x, y, z, vx, vy, vz, color, sz, lifeMax) {
      const i = cursor;
      cursor = (cursor + 1) % count;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
      c.set(color);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      life[i] = 0; max[i] = lifeMax; baseSize[i] = sz;
      live = 3;
    },
    update(dt) {
      if (live <= 0) return;
      let any = false;
      for (let i = 0; i < count; i += 1) {
        if (life[i] >= max[i]) { alpha[i] = 0; continue; }
        any = true;
        life[i] += dt;
        const k = life[i] / max[i];
        vel[i * 3] *= 1 - 0.9 * dt; vel[i * 3 + 2] *= 1 - 0.9 * dt;
        vel[i * 3 + 1] = vel[i * 3 + 1] * (1 - 0.9 * dt) - 0.9 * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        const tw = 0.75 + 0.25 * Math.sin(life[i] * 22 + i);
        alpha[i] = Math.min(1, life[i] * 10) * (1 - k) * (1 - k) * tw;
        size[i] = baseSize[i] * (1 - k * 0.55);
      }
      if (!any) live -= 1;
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      geo.attributes.aSize.needsUpdate = true;
      geo.attributes.aAlpha.needsUpdate = true;
    },
    clear() { life.fill(0); max.fill(0); alpha.fill(0); geo.attributes.aAlpha.needsUpdate = true; },
  };
}

// Rainbow ribbon trail behind a runner
function makeRibbon(samples, hueShift) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(samples * 2 * 3);
  const age = new Float32Array(samples * 2);
  const side = new Float32Array(samples * 2);
  const idx = [];
  for (let i = 0; i < samples; i += 1) {
    age[i * 2] = age[i * 2 + 1] = i / (samples - 1);
    side[i * 2] = -1; side[i * 2 + 1] = 1;
    if (i < samples - 1) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  geo.setIndex(idx);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAge', new THREE.BufferAttribute(age, 1));
  geo.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uHue: { value: hueShift } },
    vertexShader: /* glsl */`
      attribute float aAge; attribute float aSide; varying float vAge; varying float vSide;
      void main() { vAge = aAge; vSide = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      varying float vAge; varying float vSide; uniform float uTime; uniform float uOpacity; uniform float uHue;
      vec3 hue2rgb(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
      void main() {
        float edge = 1.0 - abs(vSide);
        edge = smoothstep(0.0, 0.7, edge);
        vec3 rainbow = hue2rgb(fract(vAge * 0.9 + uHue - uTime * 0.12));
        vec3 col = mix(vec3(1.0, 0.92, 0.72), rainbow, smoothstep(0.02, 0.3, vAge));
        float a = edge * pow(1.0 - vAge, 1.6) * smoothstep(0.0, 0.04, vAge) * uOpacity;
        gl_FragColor = vec4(col * 1.6, a * 0.55);
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = 5;
  const hist = [];
  for (let i = 0; i < samples; i += 1) hist.push(new THREE.Vector3());
  let filled = false;
  const dir = new THREE.Vector3();
  const lat = new THREE.Vector3();
  const upV = new THREE.Vector3(0, 1, 0);
  return {
    mesh: m,
    reset(p) { hist.forEach((h) => h.copy(p)); filled = true; },
    push(p) {
      if (!filled) { this.reset(p); return; }
      for (let i = samples - 1; i > 0; i -= 1) hist[i].copy(hist[i - 1]);
      hist[0].copy(p);
    },
    build(widthScale = 1) {
      for (let i = 0; i < samples; i += 1) {
        const a = hist[Math.max(0, i - 1)];
        const b = hist[Math.min(samples - 1, i + 1)];
        dir.subVectors(a, b);
        if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
        lat.crossVectors(dir, upV).normalize();
        const w = (0.12 + (i / samples) * 0.9) * widthScale;
        const p = hist[i];
        pos[i * 6] = p.x - lat.x * w; pos[i * 6 + 1] = p.y - lat.y * w; pos[i * 6 + 2] = p.z - lat.z * w;
        pos[i * 6 + 3] = p.x + lat.x * w; pos[i * 6 + 4] = p.y + lat.y * w; pos[i * 6 + 5] = p.z + lat.z * w;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- routes
function ring(cx, cz, r, y0, y1, a0, a1, n, out, yWave = 0) {
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const a = a0 + (a1 - a0) * t;
    out.push(V(cx + Math.cos(a) * r, y0 + (y1 - y0) * t + Math.sin(t * Math.PI * 2) * yWave, cz + Math.sin(a) * r));
  }
  return out;
}

// Obstacles the sleigh must clear: [x, z, radius, top]
const OBSTACLES = [
  [9.8, -2.4, 1.3, 5.6], [10.6, 5.2, 1.3, 5.6], [-11.4, -4.8, 1.3, 5.6], // star-lantern towers
  [-9.6, 3.2, 2.1, 6.2], // ice gazebo
  [17.5, -15.5, 3.2, 14.4], [21.4, -13.25, 3.0, 13.2], [13.6, -17.75, 3.0, 13.2], // Ferris wheel (thin disc, yaw -0.52)
  [22.5, -6.2, 4.0, 9.8], // windmill + blades
  [-11.5, -21.8, 2.8, 12.6], // clock tower
  [-15.8, -9.2, 4.6, 6.2], // carousel
  [0, -37.9, 3.0, 25.6], [-5.2, -36.9, 2.3, 21], [5.2, -36.9, 2.3, 21], [-11.4, -36.1, 2.0, 16.6], [11.4, -36.1, 2.0, 16.6],
  [0, -37.5, 7.5, 15], [0, -37.5, 17.5, 5.6], // palace keep + plinth
  [13.8, 5.4, 1.8, 3.2], [14.9, 0.8, 1.8, 3.2], // market stalls
  [-12.2, 8.6, 2.0, 3.8], // snowmen
];

function liftOverObstacles(pts, clearance = 2.4) {
  const minY = pts.map((p) => {
    let m = 2.4;
    for (const [x, z, r, top] of OBSTACLES) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < r + 2.2) m = Math.max(m, top + clearance);
      else if (d < r + 5) m = Math.max(m, top + clearance - (d - r - 2.2) * 0.9);
    }
    return m;
  });
  pts.forEach((p, i) => { p.y = Math.max(p.y, minY[i]); });
  for (let it = 0; it < 6; it += 1) {
    const ys = pts.map((p) => p.y);
    for (let i = 0; i < pts.length; i += 1) {
      const a = ys[(i - 1 + pts.length) % pts.length];
      const b = ys[(i + 1) % pts.length];
      pts[i].y = Math.max(minY[i], Math.max(ys[i], (a + 2 * ys[i] + b) / 4));
    }
  }
  return pts;
}

function buildRoutes() {
  const routes = {};
  // ① Star-tree tour: a wide, level loop that keeps the whole tree (and the heart wall in front of it) in view,
  //    a second slightly higher pass, then an ever-widening spiral up into the fireworks sky and a glide home.
  {
    const p = [];
    const theta0 = Math.PI / 2 + 1.25; // front-left, so the heart wall slides into view within seconds
    const REV = TAU;
    const ease = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
    const base = (a) => 16.5 + 4 * Math.sin(a) - 2.5 * Math.cos(a); // wide at the front (heart wall), tight past the wheel
    const STEP = 0.1;
    for (let d = 0; d < REV * 5 - 1e-6; d += STEP) {
      const s = d / REV;
      const a = theta0 - d;
      let grow;
      let y;
      if (s < 1) { grow = 0; y = 7; }
      else if (s < 2) { const e = ease(s - 1); grow = 3 * e; y = 7 + 5 * e; }
      else if (s < 3.6) { const q = Math.pow(ease((s - 2) / 1.6), 1.15); grow = 3 + 19 * q; y = 12 + 24 * q; }
      else { const w = ease((s - 3.6) / 1.4); grow = 22 * (1 - w); y = 7 + 29 * (1 - w); }
      const r = base(a) + grow;
      p.push(V(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    routes.orbit = { name: 'orbit', label: 'Star Tree Tour', pts: p, rings: 3, speed: 1, focusTree: true, theta0, revs: 5 };
  }
  // ② Grand tour (wide, gentle)
  {
    const p = [V(32, 20, 22), V(20, 15.5, 25), V(12, 13.5, 19)];
    ring(0, 0, 13, 13, 16.5, 1.0, 1.0 + TAU * 1.1, 34, []).slice(1).forEach((v) => p.push(v));
    p.push(V(-14, 13.5, -1));
    ring(-15.8, -9.2, 11.5, 12, 11.5, 0.3, 0.3 - TAU * 0.95, 26, []).forEach((v) => p.push(v));
    p.push(V(-24, 17, -27), V(-32, 23, -38));
    const galleryStart = p.length;
    p.push(V(-20, 30, -56), V(-4, 33, -63), V(14, 32, -60), V(30, 28, -48));
    const galleryEnd = p.length;
    p.push(V(36, 22, -32));
    ring(17.5, -15.5, 13, 16.5, 15, -0.4, -0.4 + TAU + 0.5, 26, []).forEach((v) => p.push(v));
    p.push(V(36, 17, 4));
    routes.grand = { name: 'grand', label: 'Grand Tour', pts: p, rings: 4, speed: 1, gallery: [galleryStart, galleryEnd] };
  }
  // ③ Fair figure-eight (wider lobes)
  {
    const C = V(0.85, 0, -12.35);
    const u = V(33.3, 0, -6.3).normalize();
    const v = V(-u.z, 0, u.x);
    const p = [];
    for (let i = 0; i < 90; i += 1) {
      const s = (i / 90) * TAU;
      const a = 31 * Math.cos(s);
      const b = 26 * Math.sin(s) * Math.cos(s);
      p.push(V(C.x + u.x * a + v.x * b, 15 + Math.sin(s) * 2.5 + Math.cos(2 * s) * 0.8, C.z + u.z * a + v.z * b));
    }
    routes.fair = { name: 'fair', label: 'Fairground', pts: p, rings: 3, speed: 0.92 };
  }
  // ④ Moonlight Peak high panoramic loop (pure sky tour, zero photo album)
  {
    const p = [];
    for (let i = 0; i < 60; i += 1) {
      const a = (i / 60) * TAU;
      p.push(V(Math.cos(a) * 38, 28 + Math.sin(a * 2) * 3.5, -12 + Math.sin(a) * 36));
    }
    routes.album = { name: 'album', label: 'Moonlight Peak', pts: p, rings: 3, speed: 0.95 };
  }
  for (const r of Object.values(routes)) {
    liftOverObstacles(r.pts);
    r.curve = new THREE.CatmullRomCurve3(r.pts, true, 'centripetal', 0.5);
    r.curve.arcLengthDivisions = Math.max(400, r.pts.length * 8);
    r.length = r.curve.getLength();
    const uOf = (target) => {
      let best = 0;
      let bd = Infinity;
      for (let i = 0; i < 600; i += 1) {
        const d = r.curve.getPointAt(i / 600).distanceToSquared(target);
        if (d < bd) { bd = d; best = i / 600; }
      }
      return best;
    };
    r.uOf = uOf;
    r.rollSpan = null;
    r.gallerySpan = null;
  }
  return routes;
}

const SIGHTS = [
  { name: 'Christmas Tree', sub: 'The entire tree is sparkling for you', pos: V(0, 10, 0), r: 13.5 },
  { name: 'Aurora Ferris Wheel', sub: 'Every cozy cabin glows with warm lantern light', pos: V(17.5, 8, -15.5), r: 13 },
  { name: 'Christmas Carousel', sub: 'Golden steeds dance to a winter waltz', pos: V(-15.8, 4, -9.2), r: 11 },
  { name: 'Crystal Palace', sub: 'Its glass domes mirror the northern lights', pos: V(0, 14, -37.5), r: 22 },
  { name: 'Starlight Clock Tower', sub: 'Time slows down on this magical night', pos: V(-11.5, 9, -21.8), r: 9 },
  { name: 'Crystal Windmill', sub: '', pos: V(22.5, 6, -6.2), r: 8 },
  { name: 'Christmas Market', sub: 'Warm scents of mulled wine and gingerbread drift upward', pos: V(14.4, 2, 3), r: 12 },
  { name: 'Snowmen & Campfire', sub: 'Little snow figures gather around the crackling fire', pos: V(-11, 2, 9.6), r: 12 },
];

// Seated 3D Santa ("Christmas Pappa") steering from the front seat & holding the reindeer reins
function buildSanta(M) {
  const root = new THREE.Group();

  // Seated lap legs & winter boots tucked inside the sleigh front
  for (const sx of [-1, 1]) {
    const leg = mesh(new THREE.CapsuleGeometry(0.14, 0.36, 6, 10), M.lacquer, sx * 0.2, 0.72, -0.04, root);
    leg.rotation.x = Math.PI / 2 - 0.12;
  }

  // Plush crimson fur-trimmed torso leaning forward into the flight
  const torso = new THREE.Group();
  torso.position.set(0, 0.92, -0.34);
  torso.rotation.x = 0.14;
  root.add(torso);

  blob(M.lacquer, 0.44, 0.46, 0.34, 0, 0.24, 0, torso, 20);
  // White fur coat trim down the front & collar capelet
  mesh(new THREE.BoxGeometry(0.15, 0.62, 0.1), M.fur, 0, 0.2, 0.32, torso);
  const collar = mesh(new THREE.TorusGeometry(0.28, 0.08, 10, 24), M.fur, 0, 0.56, 0.02, torso);
  collar.rotation.x = Math.PI / 2;
  // Black leather belt & gilded brass buckle
  const belt = mesh(new THREE.CylinderGeometry(0.41, 0.43, 0.12, 24), M.belt, 0, 0.12, 0.01, torso);
  belt.scale.set(1, 1, 0.78);
  mesh(new THREE.BoxGeometry(0.18, 0.16, 0.06), M.gold, 0, 0.12, 0.35, torso);

  // Coat shoulders & reaching arms toward mittens holding reins
  const armGrp = new THREE.Group();
  armGrp.position.set(0, 0.44, 0.08);
  torso.add(armGrp);
  for (const sx of [-1, 1]) {
    blob(M.lacquer, 0.12, 0.12, 0.12, sx * 0.36, 0, 0, armGrp, 12);
    const arm = mesh(new THREE.CylinderGeometry(0.082, 0.095, 0.66, 12), M.lacquer, sx * 0.3, -0.08, 0.32, armGrp);
    arm.rotation.x = Math.PI / 2 - 0.12;
    arm.rotation.z = sx * 0.18;
  }

  // Cheerful bearded head, spectacles, and crimson Santa hat with swaying pom-pom
  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.05);
  torso.add(head);

  blob(M.skin, 0.22, 0.23, 0.21, 0, 0, 0, head, 20);
  // Flowing snowy beard + curved handlebar mustache
  blob(M.fur, 0.22, 0.24, 0.15, 0, -0.14, 0.14, head, 18);
  blob(M.fur, 0.16, 0.16, 0.12, 0, -0.26, 0.16, head, 14);
  for (const sx of [-1, 1]) {
    const stache = blob(M.fur, 0.12, 0.055, 0.06, sx * 0.085, -0.055, 0.22, head, 12);
    stache.rotation.z = sx * -0.24;
    blob(M.cheek, 0.05, 0.036, 0.025, sx * 0.12, -0.01, 0.18, head, 10);
    mesh(new THREE.SphereGeometry(0.024, 10, 8), M.eye, sx * 0.075, 0.04, 0.19, head);
    blob(M.fur, 0.055, 0.022, 0.02, sx * 0.075, 0.082, 0.19, head, 10);
    const lens = mesh(new THREE.TorusGeometry(0.042, 0.008, 6, 16), M.gold, sx * 0.075, 0.04, 0.205, head);
    lens.rotation.y = sx * 0.12;
  }
  blob(M.cheek, 0.045, 0.038, 0.045, 0, 0.0, 0.23, head, 12); // rosy Santa nose
  mesh(new THREE.BoxGeometry(0.045, 0.01, 0.015), M.gold, 0, 0.042, 0.208, head);

  // White fur hat brim + crimson velvet crown + trailing tail & pom-pom
  const brim = mesh(new THREE.TorusGeometry(0.21, 0.058, 10, 24), M.fur, 0, 0.13, -0.01, head);
  brim.rotation.x = Math.PI / 2 - 0.12;
  const crown = mesh(new THREE.ConeGeometry(0.2, 0.42, 16), M.lacquer, 0, 0.31, -0.05, head);
  crown.rotation.x = -0.35;
  const hatTail = new THREE.Group();
  hatTail.position.set(0, 0.48, -0.14);
  head.add(hatTail);
  blob(M.fur, 0.068, 0.068, 0.068, 0, 0.02, -0.06, hatTail, 12);

  return { root, torso, head, armGrp, hatTail };
}

// ---------------------------------------------------------------- main
export function createSleighRide(scene, { onRing, onGiftLand, onLap, onSight, onFirework, onRouteChange } = {}) {
  const M = makeMaterials();
  const glowTex = glowTexture();
  const ROUTES = buildRoutes();
  const ROUTE_ORDER = ['orbit', 'grand', 'fair', 'album'];

  const rig = new THREE.Group();
  rig.name = 'sleigh-ride';
  rig.userData.noBatch = true;
  rig.visible = false;
  scene.add(rig);

  const sleigh = buildSleigh(M);
  rig.add(sleigh.group);
  const lampGlows = sleigh.lampLocals.map((p) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc070, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    sp.position.copy(p);
    sp.scale.setScalar(0.5);
    rig.add(sp);
    return sp;
  });

  // Santa seated in front holding the reins
  const santa = buildSanta(M);
  rig.add(santa.root);

  // Rider's mittens holding the reins (aligned cleanly at the end of Santa's coat sleeves)
  const mittens = new THREE.Group();
  for (const sx of [-1, 1]) {
    blob(M.mitten, 0.068, 0.055, 0.088, sx * 0.2, 0, 0, mittens, 16);
    blob(M.mitten, 0.03, 0.03, 0.044, sx * 0.2 - sx * 0.055, 0.035, 0.03, mittens, 10);
    const cuff = mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.095, 16), M.fur, sx * 0.2, -0.005, -0.08, mittens);
    cuff.rotation.x = Math.PI / 2;
  }
  bake(mittens);
  mittens.position.set(0, 1.24, 0.44);
  rig.add(mittens);

  // Reindeer team
  const shared = makeSharedDeerGeo();
  const TEAM = [
    { x: -0.7, z: 3.6, rud: false }, { x: 0.7, z: 3.6, rud: false },
    { x: -0.7, z: 6.3, rud: false }, { x: 0.7, z: 6.3, rud: false },
    { x: 0, z: 9.0, rud: true },
  ];
  const ANTLER_BULBS_PER = 8;
  const antlerBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), M.bulbs, TEAM.length * ANTLER_BULBS_PER);
  antlerBulbs.frustumCulled = false;
  rig.add(antlerBulbs);
  const BULB_COLORS = [0xffd27a, 0xff6a7a, 0x7fe8ff, 0x9effa8, 0xffa8e0].map((c) => new THREE.Color(c));
  const deer = TEAM.map((slot, i) => {
    const d = buildReindeer(M, shared, slot.rud, antlerBulbs, i * ANTLER_BULBS_PER);
    d.slot = slot;
    d.phase = i * 0.9 + (slot.x > 0 ? 0.35 : 0);
    d.root.position.set(slot.x, 1.05, slot.z);
    rig.add(d.root);
    return d;
  });
  const rudolph = deer[4];
  const noseGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff3048, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  rig.add(noseGlow);

  // Harness ropes
  const ropeGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  ropeGeo.translate(0, 0.5, 0);
  const reinMat = new THREE.MeshStandardMaterial({ color: 0x5a2a14, roughness: 0.7 });
  const rope = (radius, mat) => { const r = new THREE.Mesh(ropeGeo, mat); r.userData.radius = radius; rig.add(r); return r; };
  const anchor = (i, where) => {
    const d = deer[i];
    const by = d.body.position.y;
    const v = where === 'rear' ? V(0, by + 0.06, -0.5) : where === 'front' ? V(0, by + 0.1, 0.5) : V(0, by + 0.6, 0.92);
    return v.applyQuaternion(d.root.quaternion).add(d.root.position);
  };
  const harness = [
    { r: rope(0.022, M.gold), a: () => V(-0.72, 0.9, 1.95), b: () => anchor(0, 'rear') },
    { r: rope(0.022, M.gold), a: () => V(0.72, 0.9, 1.95), b: () => anchor(1, 'rear') },
    { r: rope(0.02, M.gold), a: () => anchor(0, 'front'), b: () => anchor(2, 'rear') },
    { r: rope(0.02, M.gold), a: () => anchor(1, 'front'), b: () => anchor(3, 'rear') },
    { r: rope(0.018, M.gold), a: () => anchor(2, 'front'), b: () => anchor(4, 'rear') },
    { r: rope(0.018, M.gold), a: () => anchor(3, 'front'), b: () => anchor(4, 'rear') },
    { r: rope(0.03, M.leather), a: () => V(0, 0.95, 1.95), b: () => anchor(4, 'rear') },
    { r: rope(0.012, reinMat), a: () => V(-0.2, 0, 0.05).add(mittens.position), b: () => anchor(0, 'head') },
    { r: rope(0.012, reinMat), a: () => V(0.2, 0, 0.05).add(mittens.position), b: () => anchor(1, 'head') },
  ];
  const up = V(0, 1, 0);
  const dirV = new THREE.Vector3();
  const placeRope = (r, a, b) => {
    dirV.subVectors(b, a);
    const len = dirV.length();
    r.position.copy(a);
    r.quaternion.setFromUnitVectors(up, dirV.normalize());
    r.scale.set(r.userData.radius, len, r.userData.radius);
  };
  const traceBells = [0, 1, 2, 3].map(() => mesh(new THREE.SphereGeometry(0.07, 12, 10), M.gold, 0, 0, 0, rig));

  // Ring pool
  const RING_COLORS = [0x7fe8ff, 0xffa8c8, 0xffd27a, 0x9effc8, 0xd2b4ff];
  const ringGeo = new THREE.TorusGeometry(3.4, 0.11, 12, 80);
  const haloGeo = new THREE.TorusGeometry(3.4, 0.45, 8, 64);
  const satMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const rings = [];
  for (let i = 0; i < 10; i += 1) {
    const grp = new THREE.Group();
    const color = RING_COLORS[i % RING_COLORS.length];
    const core = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2), transparent: true, toneMapped: false }));
    const halo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    grp.add(core, halo);
    const sats = [];
    for (let k = 0; k < 4; k += 1) { const sp = new THREE.Sprite(satMat); sp.scale.setScalar(0.8); grp.add(sp); sats.push(sp); }
    grp.visible = false;
    scene.add(grp);
    rings.push({ grp, core, halo, sats, u: 0, flash: 0, passed: false, color, used: false });
  }

  // Sky photo gallery pool
  const PHOTO_SLOTS = 12;
  const photoLoader = new THREE.TextureLoader();
  let photoItems = [];
  const photoTex = new Map();
  const photoGeo = new THREE.PlaneGeometry(1, 1);
  const frameGeo = new RoundedBoxGeometry(1, 1, 0.06, 2, 0.03);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xf2c46a, metalness: 0.9, roughness: 0.25, emissive: 0x6a4200, emissiveIntensity: 0.8 });
  const photos = [];
  for (let i = 0; i < PHOTO_SLOTS; i += 1) {
    const grp = new THREE.Group();
    const frame = new THREE.Mesh(frameGeo, frameMat);
    const pic = new THREE.Mesh(photoGeo, new THREE.MeshBasicMaterial({ color: 0xeeeeee, toneMapped: true }));
    pic.position.z = 0.035;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: RING_COLORS[i % 5], transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    halo.position.z = -0.2;
    grp.add(halo, frame, pic);
    grp.visible = false;
    scene.add(grp);
    photos.push({ grp, frame, pic, halo, base: new THREE.Vector3(), phase: i * 0.7, aspect: 0.75 });
  }
  function loadPhoto(slot, item) {
    if (!item) return;
    const apply = (tex) => {
      slot.pic.material.map = tex;
      slot.pic.material.needsUpdate = true;
      const img = tex.image;
      slot.aspect = img && img.width ? img.width / img.height : 0.75;
      layoutPhoto(slot);
    };
    if (photoTex.has(item.src)) { apply(photoTex.get(item.src)); return; }
    photoLoader.load(item.src, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      photoTex.set(item.src, tex);
      apply(tex);
    });
  }
  function layoutPhoto(slot) {
    const h = 4.2;
    const w = h * slot.aspect;
    slot.pic.scale.set(w, h, 1);
    slot.frame.scale.set(w + 0.32, h + 0.32, 1);
    slot.halo.scale.set((w + 3) * 1.4, (h + 3) * 1.4, 1);
  }

  // Speed streaks (rig-local)
  const STREAKS = 90;
  const streakPos = new Float32Array(STREAKS * 6);
  const streakCol = new Float32Array(STREAKS * 6);
  const streakData = Array.from({ length: STREAKS }, () => ({ x: 0, y: 0, z: 0, len: 1, tint: 0 }));
  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3).setUsage(THREE.DynamicDrawUsage));
  streakGeo.setAttribute('color', new THREE.BufferAttribute(streakCol, 3).setUsage(THREE.DynamicDrawUsage));
  const streakMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const streaks = new THREE.LineSegments(streakGeo, streakMat);
  streaks.frustumCulled = false;
  rig.add(streaks);
  const respawnStreak = (s, anywhere) => {
    const a = Math.random() * TAU;
    const r = 2.5 + Math.random() * 11;
    s.x = Math.cos(a) * r;
    s.y = 1.4 + Math.sin(a) * r * 0.7;
    s.z = anywhere ? -10 + Math.random() * 50 : 36 + Math.random() * 10;
    s.len = 0.6 + Math.random() * 1.6;
    s.tint = Math.random();
  };
  streakData.forEach((s) => respawnStreak(s, true));

  const sparks = makeSparkField(2000);
  scene.add(sparks.points);
  const ribbons = [makeRibbon(64, 0), makeRibbon(64, 0.5)];
  ribbons.forEach((r) => scene.add(r.mesh));

  // Gift drops
  const giftMats = [M.giftA, M.giftB, M.lacquer];
  const giftGeo = new RoundedBoxGeometry(0.5, 0.5, 0.5, 2, 0.05);
  const ribbonGeo = new THREE.BoxGeometry(0.52, 0.12, 0.52);
  const gifts = [];
  for (let i = 0; i < 8; i += 1) {
    const grp = new THREE.Group();
    grp.add(new THREE.Mesh(giftGeo, giftMats[i % 3]));
    grp.add(new THREE.Mesh(ribbonGeo, M.gold));
    const rb2 = new THREE.Mesh(ribbonGeo, M.gold);
    rb2.rotation.z = Math.PI / 2;
    grp.add(rb2);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd8a0, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    glow.scale.setScalar(1.8);
    grp.add(glow);
    grp.visible = false;
    scene.add(grp);
    gifts.push({ grp, vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0, active: false, color: RING_COLORS[i % RING_COLORS.length] });
  }

  // ---------------------------------------------------------------- state
  let route = ROUTES.orbit;
  let bridge = null; // { curve, length, s, target, u }
  let active = false;
  let flyOut = 0;
  let u = 0;
  let speed = 0;
  let boost = 0;
  let boostOn = false;
  let bank = 0;
  let quality = 'ultra';
  let view = 0;
  let enterT = 0;
  let ringsHit = 0;
  let giftsDropped = 0;
  let laps = 0;
  let elapsed = 0;
  let emitAcc = 0;
  let fwTimer = 1.2;
  // star-tree tour progress: revolutions flown around the tree since the start of the lap
  let tourS = 0;
  let tourAng = null;
  const onTour = () => route.focusTree && !bridge;
  let ribbonAcc = 0;
  let lastSight = null;
  let sightCooldown = 0;
  let currentSight = null;
  let rolling = false;
  const focusPt = new THREE.Vector3();
  const camFrom = new THREE.Vector3();
  const camFromQ = new THREE.Quaternion();
  const prevTangent = new THREE.Vector3(1, 0, 0);
  const rigUp = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const look = { yaw: 0, pitch: 0 };
  const rollQ = new THREE.Quaternion();
  const zAxis = V(0, 0, 1);
  const m4 = new THREE.Matrix4();
  const chaseSmooth = new THREE.Vector3();
  const camQTarget = new THREE.Quaternion();
  const camMat = new THREE.Matrix4();
  const tmp3 = new THREE.Vector3();
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  let chaseInit = false;

  function pathPoint(out) {
    if (bridge) return bridge.curve.getPointAt(Math.min(1, bridge.s / bridge.length), out);
    return route.curve.getPointAt(u, out);
  }
  function pathTangent(out) {
    if (bridge) return bridge.curve.getTangentAt(Math.min(1, bridge.s / bridge.length), out);
    return route.curve.getTangentAt(u, out);
  }

  function layoutRoute() {
    // rings
    rings.forEach((r) => { r.used = false; r.grp.visible = false; r.passed = false; r.flash = 0; });
    for (let i = 0; i < route.rings; i += 1) {
      const r = rings[i];
      r.used = true;
      r.u = route.focusTree ? 0.34 + 0.32 * ((i + 0.5) / route.rings) : (i + 0.5) / route.rings;
      // keep rings clear of the tree canopy
      for (let k = 0; k < 40; k += 1) {
        const q = route.curve.getPointAt(r.u);
        if (route.focusTree ? q.y > 14 : (Math.hypot(q.x, q.z) > 12 || q.y > 15)) break;
        r.u = (r.u + 0.008) % 1;
      }
      const p = route.curve.getPointAt(r.u);
      const t = route.curve.getTangentAt(r.u);
      r.grp.position.copy(p).addScaledVector(up, 0.9);
      r.grp.lookAt(tmp.copy(r.grp.position).add(t));
    }
    // Photo gallery disabled during Fly mode (keep only the 3D scenery & Christmas tree)
    photos.forEach((ph) => { ph.grp.visible = false; ph.used = false; });
  }

  // Sample a frame (position + orientation) `ahead` metres further along the current path.
  const fPos = new THREE.Vector3();
  const fTan = new THREE.Vector3();
  const fQuat = new THREE.Quaternion();
  const rigInvQ = new THREE.Quaternion();
  function frameAhead(ahead) {
    if (bridge) {
      const s2 = bridge.s + ahead;
      if (s2 <= bridge.length) {
        const k = Math.min(1, Math.max(0, s2 / bridge.length));
        bridge.curve.getPointAt(k, fPos);
        bridge.curve.getTangentAt(k, fTan);
      } else {
        const uu = (bridge.u + (s2 - bridge.length) / route.length) % 1;
        route.curve.getPointAt(uu, fPos);
        route.curve.getTangentAt(uu, fTan);
      }
    } else {
      const uu = (u + ahead / route.length) % 1;
      route.curve.getPointAt(uu, fPos);
      route.curve.getTangentAt(uu, fTan);
    }
    m4.lookAt(tmp.copy(fPos).add(fTan), fPos, up);
    fQuat.setFromRotationMatrix(m4);
    rollQ.setFromAxisAngle(zAxis, bank);
    fQuat.multiply(rollQ);
  }
  function placeTeam() {
    rig.updateMatrixWorld(true);
    rigInvQ.copy(rig.quaternion).invert();
    for (const d of deer) {
      frameAhead(d.slot.z);
      tmp.set(d.slot.x + Math.sin(elapsed * 0.8 + d.phase) * 0.06, 1.05, 0).applyQuaternion(fQuat).add(fPos);
      tmp.y += Math.sin(elapsed * 1.7 + d.phase * 0.3) * 0.16;
      rig.worldToLocal(tmp);
      d.root.position.copy(tmp);
      d.root.quaternion.copy(rigInvQ).multiply(fQuat);
    }
  }

  function setRig(dt) {
    const p = pathPoint(tmp2);
    const tng = pathTangent(new THREE.Vector3());
    const cross = prevTangent.x * tng.z - prevTangent.z * tng.x;
    const turnRate = dt > 0 ? cross / dt : 0;
    prevTangent.copy(tng);
    bank = damp(bank, THREE.MathUtils.clamp(turnRate * 0.6, -0.32, 0.32), 1.6, dt);
    let roll = bank;
    rolling = false;
    if (!bridge && route.rollSpan) {
      const k = smooth(route.rollSpan[0], route.rollSpan[1], u);
      if (k > 0 && k < 1) { roll += k * TAU; rolling = true; }
    }
    rig.position.copy(p);
    m4.lookAt(tmp.copy(p).add(tng), p, up);
    rig.quaternion.setFromRotationMatrix(m4);
    rollQ.setFromAxisAngle(zAxis, roll);
    rig.quaternion.multiply(rollQ);
    rig.position.y += Math.sin(elapsed * 1.7) * 0.16;
    return tng;
  }

  function emitTrails(dt, motion) {
    const rate = (quality === 'low' ? 70 : quality === 'medium' ? 130 : 220) * (0.6 + boost * 0.9) * motion;
    emitAcc += rate * dt;
    const colors = [0xffd98a, 0xfff2cf, 0xffa8c8, 0x9fe8ff];
    while (emitAcc > 1) {
      emitAcc -= 1;
      const r = Math.random();
      if (r < 0.5) {
        const sx = Math.random() < 0.5 ? -0.72 : 0.72;
        tmp.set(sx + (Math.random() - 0.5) * 0.1, -0.02, -1.7 - Math.random() * 0.2);
        rig.localToWorld(tmp);
        sparks.emit(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 0.6, -0.3 - Math.random() * 0.4, (Math.random() - 0.5) * 0.6, colors[(Math.random() * 4) | 0], 0.16 + Math.random() * 0.14, 1.6 + Math.random() * 1.4);
      } else if (r < 0.88) {
        const d = deer[(Math.random() * 5) | 0];
        const leg = d.legs[(Math.random() * 4) | 0];
        tmp.set(0, -0.4, 0);
        leg.knee.localToWorld(tmp);
        sparks.emit(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 0.4, -0.2 - Math.random() * 0.3, (Math.random() - 0.5) * 0.4, Math.random() < 0.7 ? 0xfff0c8 : 0x9fe8ff, 0.1 + Math.random() * 0.08, 1.0 + Math.random() * 0.8);
      } else {
        tmp.copy(noseGlow.position);
        rig.localToWorld(tmp);
        sparks.emit(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 0.3, -0.1, (Math.random() - 0.5) * 0.3, 0xff6070, 0.12, 0.8);
      }
    }
  }

  function animateTeam() {
    const gallop = 7.5 + boost * 3;
    let bi = 0;
    for (const d of deer) {
      const ph = elapsed * gallop + d.phase;
      d.body.position.y = Math.sin(ph * 2) * 0.07;
      d.body.rotation.x = Math.sin(ph * 2 + 0.6) * 0.06 - 0.05;
      d.head.rotation.x = Math.sin(ph * 2 + 1.2) * 0.08;
      d.head.rotation.y = Math.sin(elapsed * 0.7 + d.phase) * 0.12;
      for (const leg of d.legs) {
        const lp = ph + (leg.front ? 0 : Math.PI * 0.9) + (leg.side > 0 ? 0.35 : 0);
        leg.hip.rotation.x = (leg.front ? -0.55 : 0.45) + Math.sin(lp) * 0.55;
        leg.knee.rotation.x = (leg.front ? 0.9 : -0.5) * (0.5 + 0.5 * Math.sin(lp + 1.2));
      }
      // antler fairy lights follow the head
      d.head.updateMatrix();
      d.body.updateMatrix();
      d.root.updateMatrix();
      for (let k = 0; k < d.bulbLocals.length; k += 1) {
        dummy.position.copy(d.bulbLocals[k]).applyMatrix4(d.head.matrix).applyMatrix4(d.body.matrix).applyMatrix4(d.root.matrix);
        dummy.updateMatrix();
        antlerBulbs.setMatrixAt(bi, dummy.matrix);
        const tw = 0.55 + 0.45 * Math.sin(elapsed * 4 + bi * 1.7) ** 2;
        tmpColor.copy(BULB_COLORS[(bi + Math.floor(elapsed * 0.8)) % BULB_COLORS.length]).multiplyScalar(1.2 + tw * 1.6);
        antlerBulbs.setColorAt(bi, tmpColor);
        bi += 1;
      }
    }
    antlerBulbs.instanceMatrix.needsUpdate = true;
    antlerBulbs.instanceColor.needsUpdate = true;
    // sleigh fairy lights: chasing colours
    const n = sleigh.bulbs.count;
    for (let i = 0; i < n; i += 1) {
      const chase = 0.5 + 0.5 * Math.sin(elapsed * 6 - (i % 22) * 0.7);
      tmpColor.copy(BULB_COLORS[(i + Math.floor(elapsed * 1.2)) % 5]).multiplyScalar(0.8 + chase * 2.2);
      sleigh.bulbs.setColorAt(i, tmpColor);
    }
    sleigh.bulbs.instanceColor.needsUpdate = true;
    // Rudolph's nose glow
    tmp.set(0, -0.035, 0.38);
    rudolph.head.localToWorld(tmp);
    rig.worldToLocal(tmp);
    noseGlow.position.copy(tmp);
    const pulse = 0.85 + 0.15 * Math.sin(elapsed * 5.5);
    noseGlow.scale.setScalar(1.0 * pulse + 0.3);
    M.noseRed.emissiveIntensity = 2.6 + pulse * 1.2;
    lampGlows.forEach((g, i) => { g.material.opacity = 0.4 + Math.sin(elapsed * 9 + i) * 0.04 + Math.sin(elapsed * 23 + i * 2) * 0.03; });
    for (const h of harness) placeRope(h.r, h.a(), h.b());
    const a = V(0, 0.95, 1.95);
    const b = anchor(4, 'rear');
    traceBells.forEach((bell, i) => {
      bell.position.lerpVectors(a, b, (i + 1) / 5);
      bell.position.y += Math.sin(elapsed * 14 + i) * 0.02 + 0.03;
    });
    mittens.position.set(Math.sin(elapsed * 1.3) * 0.025, 1.24 + Math.sin(elapsed * 3.4) * 0.02, 0.44 + Math.sin(elapsed * 7.5) * 0.015);
    mittens.rotation.x = -0.18 + Math.sin(elapsed * 7.5) * 0.04;
    santa.torso.rotation.z = bank * -0.18;
    santa.head.rotation.y = Math.sin(elapsed * 0.7) * 0.14;
    santa.head.rotation.x = Math.sin(elapsed * 2.2) * 0.04;
    santa.armGrp.position.y = 0.44 + Math.sin(elapsed * 3.4) * 0.016;
    santa.armGrp.rotation.x = Math.sin(elapsed * 7.5) * 0.035;
    santa.hatTail.rotation.z = Math.sin(elapsed * 4.8) * 0.18;
    santa.hatTail.rotation.x = -0.08 + boost * 0.22;
  }

  function updateStreaks(dt) {
    const sp = speed * (1 + boost * 0.8);
    const vis = THREE.MathUtils.clamp((sp - 12) / 16, 0, 1) * 0.3 + boost * 0.3;
    streakMat.opacity = vis;
    streaks.visible = vis > 0.02 && view === 0 && active;
    if (!streaks.visible) return;
    for (let i = 0; i < STREAKS; i += 1) {
      const s = streakData[i];
      s.z -= sp * 1.9 * dt;
      if (s.z < -12) respawnStreak(s, false);
      const len = s.len * (0.6 + sp * 0.08);
      const o = i * 6;
      streakPos[o] = s.x; streakPos[o + 1] = s.y; streakPos[o + 2] = s.z;
      streakPos[o + 3] = s.x; streakPos[o + 4] = s.y; streakPos[o + 5] = s.z + len;
      const warm = s.tint >= 0.5;
      streakCol[o] = warm ? 1 : 0.75; streakCol[o + 1] = warm ? 0.88 : 0.9; streakCol[o + 2] = warm ? 0.7 : 1;
      streakCol[o + 3] = 0; streakCol[o + 4] = 0; streakCol[o + 5] = 0;
    }
    streakGeo.attributes.position.needsUpdate = true;
    streakGeo.attributes.color.needsUpdate = true;
  }

  function updateRings(t, dt, prevU) {
    for (let i = 0; i < rings.length; i += 1) {
      const r = rings[i];
      r.grp.visible = r.used && (active || flyOut > 0);
      if (!r.grp.visible) continue;
      if (active && !bridge && !r.passed) {
        const crossed = (prevU <= r.u && u > r.u) || (prevU > u && (r.u > prevU || r.u <= u));
        if (crossed) {
          r.passed = true;
          r.flash = 1;
          ringsHit += 1;
          onRing?.(i, r.grp.position.clone(), r.color, ringsHit, route.rings);
        }
      }
      r.flash = Math.max(0, r.flash - dt * 1.2);
      const s = (1 + Math.sin(t * 2.2 + i) * 0.04) * (1 + (1 - r.flash) * r.flash * 1.8);
      r.grp.scale.setScalar(s);
      r.core.material.opacity = r.passed ? 0.35 + r.flash * 0.6 : 0.95;
      r.halo.material.opacity = 0.14 + r.flash * 0.5 + Math.sin(t * 3 + i) * 0.04;
      r.core.rotation.z = t * 0.4;
      r.sats.forEach((sp, k) => {
        const a = t * 0.9 + (k / r.sats.length) * TAU;
        sp.position.set(Math.cos(a) * 3.4, Math.sin(a) * 3.4, 0);
      });
    }
  }

  function updatePhotos() {
    for (const ph of photos) { ph.grp.visible = false; }
  }

  function updateGifts(dt) {
    for (const g of gifts) {
      if (!g.active) continue;
      g.life += dt;
      g.vel.y -= 9.5 * dt;
      g.vel.multiplyScalar(1 - 0.25 * dt);
      g.grp.position.addScaledVector(g.vel, dt);
      g.grp.rotation.x += g.spin.x * dt;
      g.grp.rotation.y += g.spin.y * dt;
      if (Math.random() < 0.8) {
        const p = g.grp.position;
        sparks.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 0.5, 0.2, (Math.random() - 0.5) * 0.5, Math.random() < 0.5 ? 0xffd98a : g.color, 0.18, 1.1);
      }
      if (g.grp.position.y < 2.2 || g.life > 4.5) {
        g.active = false;
        g.grp.visible = false;
        onGiftLand?.(g.grp.position.clone().setY(Math.max(2.2, g.grp.position.y) + 1.5), g.color);
      }
    }
  }

  function updateRibbons(dt) {
    ribbonAcc += dt;
    const op = THREE.MathUtils.clamp((active ? 1 : flyOut / 3), 0, 1) * (0.75 + boost * 0.5);
    for (let i = 0; i < 2; i += 1) {
      const r = ribbons[i];
      r.mesh.material.uniforms.uTime.value = elapsed;
      r.mesh.material.uniforms.uOpacity.value = op;
    }
    if (ribbonAcc < 1 / 45) return;
    ribbonAcc = 0;
    for (let i = 0; i < 2; i += 1) {
      tmp.set(i ? 0.72 : -0.72, 0.0, -1.75);
      rig.localToWorld(tmp);
      ribbons[i].push(tmp);
      ribbons[i].build(1 + boost * 0.5);
    }
  }

  function updateSights(dt) {
    sightCooldown -= dt;
    let best = null;
    let bd = Infinity;
    for (const s of SIGHTS) {
      if (onTour() && (tourS < 1.9 || s.name === 'Christmas Tree')) continue; // the tour narrates these itself
      const d = rig.position.distanceTo(s.pos);
      if (d < s.r && d < bd) { bd = d; best = s; }
    }
    currentSight = best;
    if (best && best !== lastSight && sightCooldown <= 0 && active) {
      lastSight = best;
      sightCooldown = 3.2;
      onSight?.(best.name, best.sub, best.pos.clone());
    }
    if (!best && lastSight && rig.position.distanceTo(lastSight.pos) > lastSight.r * 1.6) lastSight = null;
  }

  function updateFireworks(dt) {
    if (!active || quality === 'low') return;
    fwTimer -= dt;
    if (fwTimer > 0) return;
    const sky = onTour() && tourS > 1.85 && tourS < 4.1;
    if (onTour() && tourS < 1.85) { fwTimer = 0.5; return; } // keep the low tree loop clear: the tree show is the star
    fwTimer = sky ? (quality === 'medium' ? 1.3 : 0.75) + Math.random() * 0.5 : (quality === 'medium' ? 2.2 : 1.5) + Math.random() * 0.9;
    const ahead = new THREE.Vector3();
    if (bridge) pathPoint(ahead); else route.curve.getPointAt((u + (sky ? 0.015 : 0.03) + Math.random() * (sky ? 0.02 : 0.04)) % 1, ahead);
    const t = bridge ? pathTangent(new THREE.Vector3()) : route.curve.getTangentAt((u + 0.05) % 1);
    const lat = new THREE.Vector3().crossVectors(t, up).normalize();
    if (sky) {
      // bloom over the tree (between the rider and the trunk, or across it) so the tree below and the
      // fireworks above share the rider's frame
      const k = 0.25 + Math.random() * 1.05;
      const sp = (Math.random() - 0.5) * 0.9;
      const c = Math.cos(sp);
      const sn = Math.sin(sp);
      const x = -ahead.x * k;
      const z = -ahead.z * k;
      ahead.x += x * c - z * sn;
      ahead.z += x * sn + z * c;
      ahead.y += 2 + Math.random() * 9;
    } else {
      ahead.addScaledVector(lat, (Math.random() < 0.5 ? -1 : 1) * (13 + Math.random() * 9));
      ahead.y += 3 + Math.random() * 8;
    }
    onFirework?.(ahead, RING_COLORS[(Math.random() * RING_COLORS.length) | 0], 0.6 + Math.random() * 0.15);
  }

  function startBridgeTo(nextRoute) {
    const p0 = pathPoint(new THREE.Vector3());
    const t0 = pathTangent(new THREE.Vector3());
    // pick a target point on the new route that lies ahead and agrees with our heading
    let bestU = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < 160; i += 1) {
      const uu = i / 160;
      const p = nextRoute.curve.getPointAt(uu);
      const tt = nextRoute.curve.getTangentAt(uu);
      const d = p.distanceTo(p0);
      const toP = tmp.subVectors(p, p0).normalize();
      const score = tt.dot(t0) * 2 + toP.dot(t0) * 1.5 - Math.abs(d - 30) * 0.05;
      if (score > bestScore) { bestScore = score; bestU = uu; }
    }
    const p1 = nextRoute.curve.getPointAt(bestU);
    const t1 = nextRoute.curve.getTangentAt(bestU);
    const L = Math.max(12, p0.distanceTo(p1));
    const c1 = p0.clone().addScaledVector(t0, L * 0.4);
    const c2 = p1.clone().addScaledVector(t1, -L * 0.4);
    c1.y = Math.max(c1.y, 12);
    c2.y = Math.max(c2.y, 12);
    const curve = new THREE.CubicBezierCurve3(p0, c1, c2, p1);
    bridge = { curve, length: curve.getLength(), s: 0, target: nextRoute, u: bestU };
    route = nextRoute;
    layoutRoute();
    ringsHit = 0;
    onRouteChange?.(route.name, route.label);
  }

  function nearestU(r, pos) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < 128; i += 1) {
      const d = r.curve.getPointAt(i / 128).distanceToSquared(pos);
      if (d < bestD) { bestD = d; best = i / 128; }
    }
    return best;
  }

  // ---- steady third-person camera helpers ----
  let smHeading = null;
  let smSide = 1;
  let orbitA = 0;
  const hbF = new THREE.Vector3();
  const hbR = new THREE.Vector3();
  function levelBasis(dt) {
    tmp3.set(0, 0, 1).applyQuaternion(rig.quaternion);
    const h = Math.atan2(tmp3.x, tmp3.z);
    if (smHeading === null || !chaseInit) smHeading = h;
    let d = h - smHeading;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    smHeading += d * (1 - Math.exp(-1.8 * dt));
    hbF.set(Math.sin(smHeading), 0, Math.cos(smHeading));
    hbR.set(hbF.z, 0, -hbF.x); // sleigh-local +x (its left side) in world space
    return smHeading;
  }
  function basisPoint(_h, x, y, z, out) {
    return out.copy(rig.position).addScaledVector(hbR, x).addScaledVector(hbF, z).add(tmp2.set(0, y, 0));
  }
  let sideTarget = 1;
  function sideOut(dt) {
    // +1 = sleigh's left; the "open" side is away from the tree on the tour, else the outside of the turn.
    // It glides between sides slowly (no snapping), and the side camera only uses the sign.
    if (onTour()) {
      tmp2.copy(rig.position).negate();
      sideTarget = tmp2.dot(hbR) > 0 ? -1 : 1;
    } else if (Math.abs(bank) > 0.12) {
      sideTarget = bank > 0 ? 1 : -1;
    }
    if (!chaseInit) smSide = sideTarget;
    smSide += (sideTarget - smSide) * (1 - Math.exp(-0.5 * dt));
    return smSide;
  }
  function followTo(target, dt, rate) {
    if (!chaseInit) { chaseSmooth.copy(target); chaseInit = true; }
    chaseSmooth.lerp(target, 1 - Math.exp(-rate * dt));
    camPos.copy(chaseSmooth);
  }

  // where the rider looks on the Star Tree tour (framed cleanly on the Christmas Tree, no heart wall)
  function tourFocus(out) {
    if (tourS < 1.85) return out.set(0, 6.8, 0);
    return out.set(0, THREE.MathUtils.clamp(rig.position.y * 0.36 + 3, 7.2, 17), 0);
  }
  function tourGaze() {
    // subtle glance inward while keeping Santa and the reindeer pulling ahead clearly visible
    if (tourS < 1.75) return 0.45;
    if (tourS < 3.7) return THREE.MathUtils.lerp(0.45, 0.32, smooth(1.75, 2.2, tourS));
    return THREE.MathUtils.lerp(0.32, 0.45, smooth(3.7, 4.2, tourS));
  }

  // ---------------------------------------------------------------- API
  return {
    rig,
    routes: ROUTE_ORDER.map((k) => ({ name: k, label: ROUTES[k].label })),
    start(camera, routeName = route.name) {
      active = true;
      flyOut = 0;
      rig.visible = true;
      bridge = null;
      route = ROUTES[routeName] || ROUTES.orbit;
      u = route.focusTree ? 0 : (nearestU(route, camera.position) + 0.97) % 1;
      if (route.rollSpan && u > route.rollSpan[0] - 0.02 && u < route.rollSpan[1]) u = route.rollSpan[1] + 0.01;
      speed = 6;
      boost = 0;
      ringsHit = 0;
      giftsDropped = 0;
      laps = 0;
      tourS = 0;
      tourAng = null;
      layoutRoute();
      prevTangent.copy(route.curve.getTangentAt(u));
      bank = 0;
      enterT = 0;
      chaseInit = false;
      lastSight = null;
      sightCooldown = 1.5;
      camFrom.copy(camera.position);
      camFromQ.copy(camera.quaternion);
      look.yaw = 0;
      look.pitch = 0;
      setRig(0);
      placeTeam();
      rig.updateMatrixWorld(true);
      for (let i = 0; i < 2; i += 1) {
        tmp.set(i ? 0.72 : -0.72, 0, -1.75);
        rig.localToWorld(tmp);
        ribbons[i].reset(tmp);
      }
    },
    stop() { active = false; flyOut = 7; boostOn = false; },
    isActive: () => active,
    isVisible: () => rig.visible,
    setBoost(on) { boostOn = on; },
    cycleView() { view = (view + 1) % 4; chaseInit = false; return view; },
    getView: () => view,
    setRoute(name) {
      const next = ROUTES[name];
      if (!next || (next === route && !bridge)) return false;
      if (!active) { route = next; return true; }
      startBridgeTo(next);
      return true;
    },
    getRoute: () => ({ name: route.name, label: route.label }),
    getTour: () => (active && onTour() ? { s: tourS, pos: rig.position } : null),
    setPhotos(items) {
      photoItems = (items || []).filter((it) => it && it.src).slice(0, 24);
      if (active) layoutRoute();
    },
    dropGift() {
      if (!active) return false;
      const g = gifts.find((x) => !x.active);
      if (!g) return false;
      g.active = true;
      g.life = 0;
      g.grp.visible = true;
      tmp.set((Math.random() - 0.5) * 0.6, 1.6, -1.8);
      rig.localToWorld(tmp);
      g.grp.position.copy(tmp);
      g.vel.copy(pathTangent(new THREE.Vector3())).multiplyScalar(speed * 0.55);
      g.vel.y = 1.5;
      g.spin.set(2 + Math.random() * 3, 1 + Math.random() * 3, 0);
      giftsDropped += 1;
      return true;
    },
    setQuality(tier) { quality = tier; },
    getStats() {
      return { speed, altitude: rig.position.y, rings: ringsHit, ringTotal: route.rings, gifts: giftsDropped, laps, boost, view, route: route.name, routeLabel: route.label };
    },
    update(t, dt, { pixelRatio = 1, motionScale = 1 } = {}) {
      sparks.points.material.uniforms.uPixelRatio.value = pixelRatio;
      if (!active && flyOut <= 0) {
        if (rig.visible) {
          rig.visible = false;
          rings.forEach((r) => { r.grp.visible = false; });
          photos.forEach((p) => { p.grp.visible = false; });
          ribbons.forEach((r) => { r.mesh.visible = false; });
          sparks.clear();
        }
        sparks.points.visible = false;
        return;
      }
      sparks.points.visible = true;
      ribbons.forEach((r) => { r.mesh.visible = true; });
      if (!active) flyOut -= dt;
      elapsed += dt;
      enterT += dt;
      boost = damp(boost, boostOn ? 1 : 0, 3, dt);
      const tng = pathTangent(tmp2);
      const radial = Math.hypot(rig.position.x, rig.position.z);
      // slow, steady sightseeing pace for the two tree loops, then pick up speed for the climb
      const orbitFactor = onTour()
        // (constant turn rate on the low loops, so every tree change gets the same screen time)
        ? THREE.MathUtils.lerp(0.5 * THREE.MathUtils.clamp(radial / 17, 0.7, 1.25), THREE.MathUtils.clamp(radial / 18, 0.8, 1.1), smooth(1.75, 2.4, tourS)) * (tourS > 4 ? 0.9 : 1)
        : 1;
      const cruise = (11 + boost * 9 - tng.y * 8) * (bridge ? 1 : route.speed) * orbitFactor;
      const ramp = smooth(0, 2.2, enterT);
      speed = damp(speed, Math.max(onTour() ? 3.5 : 5, cruise) * (0.35 + 0.65 * ramp), 1.6, dt);
      const prevU = u;
      if (bridge) {
        bridge.s += speed * dt;
        if (bridge.s >= bridge.length) {
          u = bridge.u;
          bridge = null;
          if (route.focusTree) {
            // joined the tour mid-way: recover how many revolutions in we are (points are 0.1 rad apart)
            const here = route.curve.getPointAt(u);
            let bi = 0;
            let bd = Infinity;
            route.pts.forEach((q, i) => { const dd = q.distanceToSquared(here); if (dd < bd) { bd = dd; bi = i; } });
            tourS = (bi * 0.1) / TAU;
            tourAng = null;
          }
          prevTangent.copy(route.curve.getTangentAt(u));
        }
      } else {
        u = (u + (speed * dt) / route.length) % 1;
        if (u < prevU) {
          laps += 1;
          rings.forEach((r) => { r.passed = false; });
          tourS = 0;
          tourAng = null;
          if (active) { ringsHit = 0; onLap?.(laps); }
        }
      }
      setRig(dt);
      if (onTour()) {
        const ang = Math.atan2(rig.position.z, rig.position.x);
        if (tourAng !== null) {
          let dA = tourAng - ang; // clockwise travel
          if (dA > Math.PI) dA -= TAU;
          if (dA < -Math.PI) dA += TAU;
          tourS += dA / TAU;
        }
        tourAng = ang;
      }
      placeTeam();
      animateTeam();
      emitTrails(dt, Math.max(0.3, motionScale));
      sparks.update(dt);
      updateStreaks(dt);
      updateRings(t, dt, bridge ? u : prevU);
      updatePhotos(t);
      updateGifts(dt);
      updateRibbons(dt);
      updateSights(dt);
      updateFireworks(dt);
    },
    applyCamera(camera, dt, lookIn = { x: 0, y: 0 }) {
      rig.updateMatrixWorld(true);
      rigUp.set(0, 1, 0).applyQuaternion(rig.quaternion);
      if (view === 0) {
        // Default "Santa View": sit slightly behind Santa's shoulder so you clearly see Santa holding the reins
        // and all 5 reindeer galloping ahead through the sky!
        let autoYaw = 0;
        let autoPitch = 0;
        const tour = onTour();
        camPos.set(0.38, 2.38, -2.18);
        rig.localToWorld(camPos);
        tmp3.set(0, 0, 1).applyQuaternion(rig.quaternion);
        const heading = Math.atan2(tmp3.x, tmp3.z);
        const pathPitch = Math.asin(THREE.MathUtils.clamp(tmp3.y, -1, 1));
        const focus = tour
          ? tourFocus(focusPt)
          : currentSight ? focusPt.copy(currentSight.pos) : null;
        if (focus) {
          tmp.subVectors(focus, camPos);
          let rel = Math.atan2(tmp.x, tmp.z) - heading;
          if (rel > Math.PI) rel -= TAU;
          if (rel < -Math.PI) rel += TAU;
          if (tour || Math.abs(rel) < 1.6) {
            const w = tour ? tourGaze() : 0.38;
            const lim = 0.72;
            autoYaw = THREE.MathUtils.clamp(rel, -lim, lim) * w;
            autoPitch = THREE.MathUtils.clamp(Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)), -0.45, 0.25) * 0.45;
          }
        }
        const lookRate = tour ? 3.5 : 1.6;
        look.yaw = damp(look.yaw, -lookIn.x * 0.75 + autoYaw, lookRate, dt);
        look.pitch = damp(look.pitch, lookIn.y * 0.32 + autoPitch, lookRate, dt);
        camPos.y += Math.sin(elapsed * 1.3) * 0.015;
        const yaw = heading + look.yaw;
        const pitch = look.pitch + pathPitch * 0.35 - 0.10;
        camLook.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(10).add(camPos);
        rigUp.copy(up);
      } else {
        // third-person cameras live in a LEVEL frame that follows a smoothed heading, so the sleigh's
        // bank, pitch and small path wiggles never swing the camera around
        const hb = levelBasis(dt);
        const outward = sideOut(dt);
        if (view === 1) {
          // Chase Cam: behind and above, offset to the open side so the sleigh and the scenery share the frame
          const side = lookIn.x * 3 + outward * (onTour() ? (tourS < 2 ? 5 : 3) : 1.5);
          basisPoint(hb, side, 5.4 + lookIn.y * 1.5, -14, tmp);
          followTo(tmp, dt, 3.2);
          basisPoint(hb, 0, 1.6, 7, camLook);
          if (onTour()) camLook.lerp(tourFocus(focusPt), tourS < 1.85 ? 0.5 : tourS > 4 ? 0.35 : 0.18);
        } else if (view === 2) {
          // Side Cam: a camera car flying alongside on the open side, slightly ahead, looking back across the team
          basisPoint(hb, (onTour() ? Math.sign(outward) || 1 : 1) * (11 + lookIn.x * 3), 2.6 + lookIn.y * 2, 6.5, tmp);
          followTo(tmp, dt, 2.6);
          basisPoint(hb, 0, 1.4, 3.2, camLook);
          if (onTour() && tourS < 1.85) camLook.lerp(focusPt.set(0, 6.5, 0), 0.25);
        } else {
          // Orbit Cam: a slow world-space orbit around the sleigh (independent of its heading)
          orbitA += dt * 0.11 + lookIn.x * dt * 0.8;
          tmp.set(Math.cos(orbitA) * 15, 4 + lookIn.y * 2.5, Math.sin(orbitA) * 15).add(rig.position);
          followTo(tmp, dt, 3);
          camLook.copy(rig.position).y += 1.3;
        }
        rigUp.copy(up);
      }
      camMat.lookAt(camPos, camLook, rigUp);
      camQTarget.setFromRotationMatrix(camMat);
      const k = smooth(0, 0.8, enterT);
      if (k < 1) {
        camera.position.lerpVectors(camFrom, camPos, k);
        camera.quaternion.slerpQuaternions(camFromQ, camQTarget, k);
      } else {
        camera.position.copy(camPos);
        // rotation is eased so turns feel like a gentle glide rather than a whip
        camera.quaternion.slerp(camQTarget, 1 - Math.exp(-(view === 0 ? (onTour() ? 8 : 4.5) : 5) * dt));
      }
      const fovTarget = (view === 0 ? 64 : view === 2 ? 48 : 52) + boost * 4;
      camera.fov = damp(camera.fov, fovTarget, 1.5, dt);
      camera.updateProjectionMatrix();
    },
  };
}
