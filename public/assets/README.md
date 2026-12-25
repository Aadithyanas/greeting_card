# 3D Models (.glb) & 360° HDRI Environment Maps (.hdr)

This directory comes pre-wired with the scene asset pipeline so you can load custom `.glb` / `.gltf` 3D models or `.hdr` skies with zero code changes:

1. **360° Night Sky & Environment Reflections (`.hdr`)**:
   - Place a `.hdr` file (e.g. from Poly Haven or Poliigon) in `public/assets/sky.hdr`.
   - Open `public/assets/manifest.json`, set `hdri.enabled` to `true`, and reload. The pipeline drives the sky and scene PBR reflections via `RGBELoader` + `PMREMGenerator`.

2. **Custom 3D Models (`.glb` / `.gltf`)**:
   - Drop exported `.glb` models into `public/assets/`.
   - Enable the matching entries in the `models` array inside `public/assets/manifest.json` (adjust `targetHeight`, `position`, and `rotationY` as needed). The loader auto-normalizes scale, enables soft shadows, calibrates PBR materials, and plays skeletal animations automatically.
