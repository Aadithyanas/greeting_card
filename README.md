<div align="center">

# 圣诞奇境 · 3D Christmas Tree

**致你的圣诞来信 · A Christmas Letter to You**

一座可以走进去的电影级 3D 圣诞奇境：12 米圣诞树、24 米冰晶宫殿、极光穹顶、镜面冰湖、极地列车、3D 照片爱心墙与 12 种手势魔法。纯 Web 实时渲染（Three.js + Vite），**无需 Unreal Engine**。

![Three.js](https://img.shields.io/badge/Three.js-r180-black)
![Vite](https://img.shields.io/badge/Vite-7-646CFF)
![MediaPipe](https://img.shields.io/badge/MediaPipe-Hand%20Tracking-0097A7)
![WebGL2](https://img.shields.io/badge/WebGL-2.0-red)
![MIT](https://img.shields.io/badge/license-MIT-green)
![Node](https://img.shields.io/badge/Node.js-20.19%2B-339933)

[中文](#中文) · [English](#english)

<sub>by <a href="https://github.com/oxomkbk">@oxomkbk</a> · <a href="https://human.rlybtd.com/">原文链接 / Original article</a></sub>

</div>

<p align="center">
  <a href="screenshot/01-wonderland-panorama.jpg"><img src="screenshot/01-wonderland-panorama.jpg" alt="圣诞奇境全景 / Christmas Wonderland panorama" width="100%"></a>
</p>

<p align="center"><sub><b>奇境全景</b> — 圣诞树、冰晶宫殿、极光摩天轮与旋转木马<br>Wonderland Panorama — the tree, ice palace, Aurora Ferris wheel and carousel</sub></p>

---

# 中文

> 这不是一段预渲染视频，而是一封可以走进去的圣诞来信。
> 灯光、极光、落雪、礼花、照片墙与手势反馈全部在浏览器里实时计算；没有后端，也没有视频素材。

## ✨ 亮点

- **电影级实时奇境** — 12 米圣诞树、24 米冰晶宫殿、14 米极光摩天轮、旋转木马、极地列车、北欧集市、雪人一家、镜面冰湖、热气球与极地小动物；4,400 颗星、极光幕帘、圣诞雪橇、流星与萤火虫共同构成整座冬夜世界。
- **四大极夜氛围** — 极光深冬 / 玫瑰蓝调 / 银月冰霜 / 炉火暖夜，一键切换天空、雾、灯光与极光配色。
- **六段电影镜头 + 36 秒盛典大秀** — 奇境全景、悬浮画廊、极地列车、极光摩天轮、旋转木马、水晶星尖，外加 3D 照片爱心墙；「盛典大秀」用 5 幕串联城堡、星河、爱心墙、双螺旋天灯与礼花终章。
- **12 种手势魔法** — 基于 MediaPipe 的本地手部识别：张掌星河旋涡、握拳万星归树、捏合摘星、移掌指挥风雪、剪刀手展开画廊、三指放天灯、合十拼出星辰爱心……视频不上传，全部在本地运行。
- **3D 照片叙事** — 把自己的照片挂上树：3D 弧形悬浮相框、玫瑰金心形照片墙、高清查看器、自动放映与明信片下载。
- **圣诞来信 + 心愿天灯 + 五份礼物** — 火漆信封开场，写下一句心愿后化作天灯升空；在场景里寻找 5 份礼物，点亮完整的圣诞任务。
- **开放世界探索** — 按 `F` 进入自由探索：`WASD` 移动、`Shift` 冲刺、`Space` 跳跃、右键瞄准；极光霜刃、皇家雪炮、极光星杖、盛典礼花炮 4 种装备，带雷达、连击与地标互动。
- **烟花与指针魔法** — 点击夜空绽放礼花，长按画布蓄力星尘；1,600 粒子极光星尘涡流、星座连线、8 颗流星、10 根冰晶光柱与 420 只萤火虫。
- **电影级后期** — 4× MSAA、Unreal Bloom、宽银幕变形拉丝、丁达尔光束、色差、暗角、胶片颗粒与抖动去色带；4 档画质（电影超清 / 高画质 / 均衡流畅 / 极速节能）与自适应像素比。
- **UE5 级资产管线** — 支持把本地 `.glb` / `.gltf` / `.hdr` 直接拖进画面，自动归一化尺寸、接入 PBR 反射、PMREM 环境光与骨骼动画；也可以写进 `public/assets/manifest.json` 开机加载。
- **声音与分享** — WebAudio 程序化圣诞音乐、环境声与交互音效；一键收藏当前场景为明信片，支持局域网分享给手机 / 平板浏览。

## 📸 截图

<p align="center"><sub>以下均为实际运行画面，包含界面（约 1900×940）。<br>All stills are captured from the running app, including the UI.</sub></p>

<table>
  <tr>
    <td width="50%">
      <a href="screenshot/02-aurora-plaza.jpg"><img src="screenshot/02-aurora-plaza.jpg" alt="极光广场" width="100%"></a>
      <br><sub><b>极光广场</b> — 雪人、胡桃夹子与冬日集市<br>Aurora Plaza — snowmen, nutcracker and the winter market</sub>
    </td>
    <td width="50%">
      <a href="screenshot/03-heart-photo-wall.jpg"><img src="screenshot/03-heart-photo-wall.jpg" alt="3D 照片爱心墙" width="100%"></a>
      <br><sub><b>3D 照片爱心墙</b> — 珍藏照片化作玫瑰金立体爱心<br>Heart Photo Wall — memories in a rose-gold 3D heart</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="screenshot/04-floating-gallery.jpg"><img src="screenshot/04-floating-gallery.jpg" alt="悬浮相框" width="100%"></a>
      <br><sub><b>悬浮相框</b> — 点击照片，高清查看与切换<br>Floating Photo Frame — open any memory in high resolution</sub>
    </td>
    <td width="50%">
      <a href="screenshot/05-christmas-letter.jpg"><img src="screenshot/05-christmas-letter.jpg" alt="圣诞来信" width="100%"></a>
      <br><sub><b>圣诞来信</b> — 拆开火漆信封，走进奇境<br>A Christmas Letter — break the wax seal and step inside</sub>
    </td>
  </tr>
</table>

## 🚀 快速开始

环境：**Node.js 20.19+**（建议 22 LTS），支持 **WebGL2** 的现代浏览器。摄像头手势需要 `localhost` 或 HTTPS 安全上下文。

```bash
git clone https://github.com/oxomkbk/3D-Christmas-Tree.git
cd 3D-Christmas-Tree
npm install
npm run dev
```

打开 <http://localhost:5173/>。首次进入：点击火漆印拆信 → 写下心愿 → 「启幕冬夜奇境」。

构建与预览：

```bash
npm run build
npm run preview
```

局域网访问：

- Windows：右键以管理员身份运行 **`开启局域网访问-Windows管理员运行.bat`**（自动放行 5173 / 4173 端口）。
- macOS / Linux：运行 **`./start-lan.sh`**。
- 手机 / 平板通过 `http://<电脑局域网 IP>:5173/` 访问；摄像头手势在普通 HTTP 局域网下可能被浏览器禁用，这是浏览器的安全限制。

## 🎮 操作

| 操作 | 按键 / 输入 |
| :--- | :--- |
| 环绕 / 推拉 | 左键拖拽 · 滚轮 |
| 基础魔法 01–06 | `1`–`6` |
| 进阶魔法 07–10 | `7`–`0` |
| 切换氛围 | `M` |
| 3D 照片爱心墙 | `L` |
| 星辰爱心祈福 | `P` |
| 许愿放灯 | `W` |
| 冬日摄影集 | `G` |
| 圣诞音乐 | `B` |
| 重置全景 | `R` |
| 沉浸观影 | `H` |
| 魔法手势面板 | `Space` |
| 开放探索模式 | `F`（画廊视图下不可用） |

**开放探索模式**：`WASD` 移动 · `Shift` 冲刺 · `Space` 跳跃 · 右键瞄准 · 左键 / `J` 攻击 · `Q` 装备轮盘 · `1`–`4` 切换武器 · `E` 与地标互动 · `Esc` / `F` 返回全景。

**悬浮画廊 / 摄影集**：`←` `→` 切换照片 · `Enter` 打开高清大图 · `Esc` 返回全景。

## 🖐️ 12 种手势魔法

| 手势 | 效果 | 按键 |
| :--- | :--- | :--- |
| 张开手掌 | 星河旋涡：树体化作三臂旋转银河 | `1` |
| 握紧拳头 | 万星归树：星辰回漩重塑圣诞树 | `2` |
| 捏合 | 摘星入掌：牵引浮空水晶 | `3` |
| 移动手掌 | 风之指挥：指挥雪浪、丝带与极光 | `4` |
| 双掌 | 圣诞终章：礼花与极光盛典 | `5` |
| 长按张掌 / 双击 | 月光雪舞 | `6` |
| 食指 | 单指环绕：自由环绕全景 | `7` |
| 剪刀手 | 悬浮画廊：3D 弧形相框 | `8` |
| 三指 | 双螺旋塔：极光双螺旋与万愿天灯 | `9` |
| 摇滚 | 极光派对：树灯律动、列车加速 | `0` |
| OK | 时辰流转：切换四大氛围 | `M` |
| 双手合十 | 星辰爱心：3,600 星辰拼成立体爱心 | `P` |

> 摄像头画面与手部关键点只在本地浏览器中处理，不会上传到任何服务器。

## 🧱 技术栈

| 层 | 技术 |
| :--- | :--- |
| 实时渲染 | Three.js r180 · WebGL2 · GLSL |
| 构建 | Vite 7（`npm run dev` / `build` / `preview`） |
| 手势识别 | `@mediapipe/tasks-vision`（本地 WASM + `hand_landmarker.task`） |
| 后期 | 自研 MSAA RenderPass、Bloom、变形拉丝、丁达尔光束、色差、暗角、胶片颗粒与抖动 |
| 音频 | WebAudio 程序化音乐 / 环境声 / 交互音效 |
| 资产 | GLTFLoader、HDRLoader、PMREMGenerator、AnimationMixer |
| 运行环境 | Node.js 20.19+；纯静态前端，无后端 |

## 📁 项目结构

| 文件 | 职责 |
| :--- | :--- |
| `index.html` | 全部界面：火漆信、许愿、摄影集、手势面板、开放世界 HUD |
| `src/scene.js` | 入口编排：相机、氛围、画质、盛典大秀、交互总控 |
| `src/tree.js` | 12 米圣诞树、灯带、树体形态变换 |
| `src/tree-photos.js` | 3D 悬浮相框、心形照片墙、照片几何 |
| `src/environment.js` | 冰湖、雪原、地形、雾与四大氛围预设 |
| `src/sky-dome.js` | 极光穹顶、4,400 星、银河、圣诞雪橇 |
| `src/sky-spectacle.js` | 星尘涡流、星座、流星、光柱、萤火虫 |
| `src/world-grand-architecture.js` | 冰晶宫殿、空中灯棚、冰莲灯、前景散景 |
| `src/world-expansion.js` | 摩天轮、旋转木马、集市、雪人、篝火、热气球 |
| `src/world-landmarks.js` | 极地列车、轨道与沿线地标 |
| `src/world-fauna.js` | 北极狐、企鹅、雪兔、驯鹿、雪鸮 |
| `src/fireworks.js` | 多级礼花、升空彗星、拖尾与爆炸粒子 |
| `src/magic-show.js` | 12 种手势魔法的视觉状态机 |
| `src/gestures.js` | MediaPipe 手部识别、手势判定与光标 |
| `src/gallery.js` | 摄影集、照片查看器、放映、明信片下载 |
| `src/open-world-player.js` | 开放探索：角色、相机、4 种武器与战斗 |
| `src/cinematic-post.js` | 电影级后期通道 |
| `src/audio.js` | 程序化圣诞音乐、环境声与音效 |
| `src/asset-pipeline.js` | `.glb` / `.hdr` 拖拽与 manifest 资产管线 |
| `src/textures.js` | 程序化冰面、木纹、雪地、天空纹理 |
| `public/assets/manifest.json` | 真实模型 / HDRI 资产清单 |
| `public/photos/new/` | 摄影集默认照片，可直接替换 |
| `start-lan.sh` / `开启局域网访问-Windows管理员运行.bat` | 局域网启动与防火墙放行 |

## 🎨 自定义

- **换成你的照片**：替换 `public/photos/new/` 下 8 张图片，并同步修改 `src/gallery.js` 中的标题、分类与文案；3D 相框与爱心墙会自动读取。
- **改信件与心愿文案**：编辑 `index.html` 中的 `letter-card` 与 `wish-modal`。
- **改四种氛围**：`src/environment.js` 的 `MOOD_PRESETS`。
- **改画质档位**：`src/scene.js` 的 `QUALITY_PRESETS`。
- **接入真实模型 / HDRI**：编辑 `public/assets/manifest.json`，或把 `.glb` / `.gltf` / `.hdr` 直接拖进画面。
- **部署**：`npm run build` 生成 `dist/`。默认按站点根目录部署；如果部署在子路径（例如 GitHub Pages 的 `/<repo>/`），需要把 `/photos/...` 等绝对资源路径改为相对路径，并相应调整 `vite.config.js` 的 `base`。

## 🤝 友情链接 / Friend Links

| 站点 Site | 链接 Link |
| :--- | :--- |
| 🤖 Ai 资源网 | [https://human.rlybtd.com/](https://human.rlybtd.com/) |

## 📄 许可证

代码以 **MIT License** 开源，详见 [LICENSE](LICENSE)。摄影集、字体与第三方素材的版权归各自作者所有。

---

# English

**Christmas Wonderland · 3D Christmas Tree**

A walk-in, real-time 3D Christmas letter: a 12 m tree, a 24 m ice-crystal palace, an aurora sky, a mirror ice lake, the Polar Express, a 3D heart-shaped photo wall and 12 hand-gesture spells. Built entirely with **Three.js + Vite** — no Unreal Engine, no backend, no pre-rendered video.

The in-app interface is in Chinese; the experience is fully interactive with a mouse and keyboard.

## Highlights

- **Cinematic real-time world** — 12 m Christmas tree, 24 m ice palace, 14 m Aurora Ferris wheel, carousel, Polar Express, Nordic market, snowman family, mirror lake, hot-air balloons and arctic fauna, under 4,400 stars, aurora curtains, Santa's sleigh and shooting stars.
- **Four night moods** — Aurora Winter, Rose Blue Hour, Silver Moon and Hearth Fire, each retuning sky, fog, lights and aurora colors.
- **Six camera chapters + a 36-second grand show** — panorama, floating gallery, train, Ferris wheel, carousel, crystal star tip and the 3D heart wall; the grand show threads castle, galaxy, heart wall, double-helix lanterns and fireworks into five acts.
- **12 hand-gesture spells** — MediaPipe hand tracking runs locally: open palm, fist, pinch, palm swipe, scissors, three fingers, prayer and more. Camera frames never leave the browser.
- **3D photo storytelling** — hang your own photos on the tree: curved floating frames, a rose-gold heart wall, a high-resolution viewer, slideshow and postcard download.
- **A letter, wish lanterns and five gifts** — open the wax-sealed letter, leave a wish that rises as a sky lantern, and find five gifts hidden across the scene.
- **Open-world exploration** — press `F` for free movement (`WASD`, sprint, jump, aim) with four weapons, a radar, combos and landmark interactions.
- **Fireworks and pointer magic** — click the sky for fireworks, hold to charge stardust, with a 1,600-particle aurora vortex, constellations, meteors, ice light pillars and fireflies.
- **Film-grade post-processing** — 4× MSAA, bloom, anamorphic streaks, crepuscular rays, chromatic aberration, vignette, film grain and dithering, with four quality tiers and adaptive pixel ratio.
- **UE5-grade asset pipeline** — drag and drop local `.glb` / `.gltf` / `.hdr` files for automatic scaling, PBR, PMREM lighting and skeletal animation, or declare them in `public/assets/manifest.json`.

## Quick Start

Requires **Node.js 20.19+** and a **WebGL2** browser. Hand tracking needs a secure context (`localhost` or HTTPS).

```bash
git clone https://github.com/oxomkbk/3D-Christmas-Tree.git
cd 3D-Christmas-Tree
npm install
npm run dev
```

Open <http://localhost:5173/>. Click the wax seal, leave a wish, then enter the wonderland.

```bash
npm run build
npm run preview
```

For LAN access, run `开启局域网访问-Windows管理员运行.bat` on Windows (as administrator) or `./start-lan.sh` on macOS / Linux.

## Controls

| Action | Input |
| :--- | :--- |
| Orbit / dolly | Drag · wheel |
| Magic 01–10 | `1`–`0` |
| Switch mood | `M` |
| Heart photo wall | `L` |
| Prayer blessing | `P` |
| Wish lantern | `W` |
| Photo gallery | `G` |
| Christmas music | `B` |
| Reset view | `R` |
| Cinema mode | `H` |
| Gesture panel | `Space` |
| Open-world mode | `F` |

**Open-world:** `WASD` move · `Shift` sprint · `Space` jump · right-click aim · left-click / `J` attack · `Q` weapon wheel · `1`–`4` weapons · `E` interact · `Esc` / `F` exit.

## Tech Stack

Three.js r180 · WebGL2 · Vite 7 · MediaPipe Tasks Vision · custom cinematic post-processing · WebAudio · GLTFLoader / HDRLoader / PMREM · Node.js 20.19+ · static frontend only.

## Screenshots

[Wonderland Panorama](screenshot/01-wonderland-panorama.jpg) · [Aurora Plaza](screenshot/02-aurora-plaza.jpg) · [Heart Photo Wall](screenshot/03-heart-photo-wall.jpg) · [Floating Gallery](screenshot/04-floating-gallery.jpg) · [A Christmas Letter](screenshot/05-christmas-letter.jpg)

## Friend Links

| Site | Link |
| :--- | :--- |
| 🤖 Ai 资源网 | [https://human.rlybtd.com/](https://human.rlybtd.com/) |

## License

Code is released under the **MIT License**; see [LICENSE](LICENSE). Photos, fonts and third-party assets remain the property of their respective authors.
