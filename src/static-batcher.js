import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Runtime static-mesh batcher.
 *
 * The world is built from thousands of small primitives (≈1,800 draw calls). Each draw call
 * costs CPU time in WebGL/ANGLE, which is what limits the frame rate on Macs.
 *
 * Instead of hand-flagging what is static, the batcher *observes* the scene: it snapshots
 * the LOCAL transform of every leaf mesh under the given roots for a few seconds of real
 * animation. Leaves that never moved relative to their parent, that share a material and
 * render state with siblings, are merged into one mesh inside that same parent. Because the
 * merged mesh stays under the original parent, every animated ancestor (spinning wheels,
 * bobbing characters, waving arms) keeps animating exactly as before.
 *
 * Opt out of batching with `object.userData.noBatch = true` (on the mesh or any ancestor).
 */
export function createStaticBatcher(roots, { sampleTimes = [0.4, 1.1, 1.9, 2.8, 3.6], onDone } = {}) {
  const records = new Map(); // mesh -> { snap: Float32Array, dynamic: bool }
  let elapsed = 0;
  let sampleIndex = 0;
  let done = false;

  const isCandidate = (o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.children.length === 0
    && !Array.isArray(o.material) && !o.morphTargetInfluences && o.geometry?.attributes?.position;

  function blocked(o) {
    for (let p = o; p; p = p.parent) if (p.userData?.noBatch) return true;
    return false;
  }

  function snapshot() {
    for (const root of roots) {
      root.traverse((o) => {
        if (!isCandidate(o)) return;
        const s = [
          o.position.x, o.position.y, o.position.z,
          o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w,
          o.scale.x, o.scale.y, o.scale.z, o.visible ? 1 : 0,
        ];
        const rec = records.get(o);
        if (!rec) { records.set(o, { snap: s, dynamic: false, seen: 1 }); return; }
        rec.seen += 1;
        if (!rec.dynamic) {
          for (let i = 0; i < s.length; i += 1) {
            if (Math.abs(s[i] - rec.snap[i]) > 1e-5) { rec.dynamic = true; break; }
          }
        }
      });
    }
  }

  function userKey(o) {
    const ud = o.userData;
    const keys = Object.keys(ud);
    if (!keys.length) return '';
    try { return JSON.stringify(ud, (k, v) => (v && typeof v === 'object' && v.isObject3D ? undefined : v)); } catch { return `#${o.id}`; }
  }

  function merge() {
    const t0 = performance.now();
    const byParent = new Map();
    for (const [mesh, rec] of records) {
      if (rec.dynamic || rec.seen < sampleTimes.length || !mesh.visible || !mesh.parent || blocked(mesh)) continue;
      const geo = mesh.geometry;
      const attrKey = Object.keys(geo.attributes).sort().join(',');
      const key = [
        mesh.material.uuid, attrKey, geo.index ? 'i' : 'n', mesh.castShadow, mesh.receiveShadow,
        mesh.renderOrder, mesh.frustumCulled, mesh.layers.mask, userKey(mesh),
        Object.keys(geo.morphAttributes || {}).length,
      ].join('|');
      let groups = byParent.get(mesh.parent);
      if (!groups) { groups = new Map(); byParent.set(mesh.parent, groups); }
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(mesh);
    }
    let removed = 0;
    let added = 0;
    for (const [parent, groups] of byParent) {
      for (const list of groups.values()) {
        if (list.length < 2) continue;
        const geos = [];
        for (const m of list) {
          m.updateMatrix();
          const g = m.geometry.clone();
          // keep only attributes common to the key (already identical), drop groups
          g.clearGroups();
          g.applyMatrix4(m.matrix);
          geos.push(g);
        }
        let merged = null;
        try { merged = mergeGeometries(geos, false); } catch { merged = null; }
        geos.forEach((g) => g.dispose());
        if (!merged) continue;
        merged.computeBoundingSphere();
        const first = list[0];
        const batch = new THREE.Mesh(merged, first.material);
        batch.name = `batch:${first.name || first.material.type}`;
        batch.castShadow = first.castShadow;
        batch.receiveShadow = first.receiveShadow;
        batch.renderOrder = first.renderOrder;
        batch.frustumCulled = first.frustumCulled;
        batch.layers.mask = first.layers.mask;
        batch.userData = { ...first.userData, batched: list.length };
        for (const m of list) parent.remove(m);
        parent.add(batch);
        removed += list.length;
        added += 1;
      }
    }
    done = true;
    records.clear();
    onDone?.({ removed, added, ms: performance.now() - t0 });
  }

  return {
    get done() { return done; },
    update(dt) {
      if (done) return;
      elapsed += dt;
      if (sampleIndex < sampleTimes.length && elapsed >= sampleTimes[sampleIndex]) {
        snapshot();
        sampleIndex += 1;
        if (sampleIndex === sampleTimes.length) merge();
      }
    },
  };
}
