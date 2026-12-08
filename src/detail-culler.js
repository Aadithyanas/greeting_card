import * as THREE from 'three';

/**
 * Screen-size detail culling.
 *
 * The wonderland has well over a thousand small meshes (ornaments, animal ears, lantern caps…). From the
 * wide panorama or high up on the sleigh many of them cover only a pixel or two, yet each still costs a
 * full draw call — and on Apple GPUs every draw call goes through Chrome's GPU process, which is what
 * keeps frames near 40 fps. This hides meshes whose projected size is below ~2 CSS px (with hysteresis so
 * nothing flickers at the threshold), by clearing their render layer rather than touching `.visible`, so
 * game logic that toggles visibility keeps working.
 */
export function createDetailCuller(scene, camera, { minPx = 2.0, maxRadius = 1.4 } = {}) {
  const sphere = new THREE.Sphere();
  let candidates = [];
  let cursor = 0;
  let rescanIn = 0;
  let enabled = true;

  function rescan() {
    const next = [];
    scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.noCull) return;
      const g = o.geometry;
      if (!g) return;
      if (!g.boundingSphere) g.computeBoundingSphere();
      if (!g.boundingSphere || g.boundingSphere.radius === 0) return;
      // only genuinely small parts; big objects are always worth drawing
      const s = o.matrixWorld.getMaxScaleOnAxis();
      if (g.boundingSphere.radius * s > maxRadius) return;
      next.push(o);
    });
    // restore anything that dropped out of the list
    for (const o of candidates) if (o.userData.__culled && !next.includes(o)) restore(o);
    candidates = next;
    cursor = 0;
  }

  function restore(o) {
    o.layers.mask = o.userData.__layerMask ?? 1;
    o.userData.__culled = false;
  }

  return {
    setEnabled(on) {
      enabled = on;
      if (!on) for (const o of candidates) if (o.userData.__culled) restore(o);
    },
    getStats: () => ({ candidates: candidates.length, culled: candidates.filter((o) => o.userData.__culled).length }),
    update(dt) {
      if (!enabled) return;
      rescanIn -= dt;
      if (rescanIn <= 0) { rescan(); rescanIn = 6; }
      if (!candidates.length) return;
      const k = (window.innerHeight * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      // spread the work: a quarter of the list per frame
      const n = Math.ceil(candidates.length / 4);
      for (let i = 0; i < n; i += 1) {
        const o = candidates[cursor];
        cursor = (cursor + 1) % candidates.length;
        sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
        const d = Math.max(0.1, sphere.center.distanceTo(camera.position) - sphere.radius);
        const px = (sphere.radius / d) * k;
        if (!o.userData.__culled) {
          if (px < minPx) {
            o.userData.__layerMask = o.layers.mask;
            o.layers.mask = 0;
            o.userData.__culled = true;
          }
        } else if (px > minPx * 1.35) {
          restore(o);
        }
      }
    },
  };
}
