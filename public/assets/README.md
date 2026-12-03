# 真实 3D 高精模型（.glb）与 360° 环境贴图（.hdr）接入说明

本目录已预置开箱即用的 UE5 级真实资产管线，**无需修改任何一行代码**，即可替换或叠加高精 3D 资产：

1. **接入真实 360° 夜空与环境反射（.hdr）**：
   - 将从 Poly Haven / Poliigon 下载的 `.hdr` 文件重命名为 `sky.hdr` 放入本目录（`public/assets/sky.hdr`）。
   - 打开 `public/assets/manifest.json`，将 `hdri.enabled` 改为 `true` 并刷新页面，系统会自动通过 `RGBELoader` + `PMREMGenerator` 驱动真实天空与全场景金属/玻璃/冰湖反射。

2. **接入高精雕刻 3D 模型（.glb）**：
   - 将从 Sketchfab / Blender 导出的 `.glb` 模型（如圣诞树、北欧木屋、带骨骼动画的小动物等）放入本目录。
   - 在 `public/assets/manifest.json` 的 `models` 数组中将对应项的 `enabled` 改为 `true`（可自由调整 `targetHeight`、`position`、`rotationY`），页面会自动归一化尺寸、开启软阴影、校准 PBR 反射并播放模型自带的骨骼动画。
