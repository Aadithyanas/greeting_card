<div align="center">

# 圣诞奇境 · 3D Christmas Tree

**致你的圣诞来信 · A Christmas Letter to You**

一座可以走进去的电影级 3D 圣诞奇境：12 米圣诞树、24 米冰晶宫殿、6 大终极秘术、4 条雪橇航线、5 种圣诞树换装、12 种手势魔法，以及一支 75 秒宣传片。纯 Web 实时渲染（Three.js + Vite），**无需 Unreal Engine**。

![Three.js](https://img.shields.io/badge/Three.js-r180-black)
![Vite](https://img.shields.io/badge/Vite-7-646CFF)
![MediaPipe](https://img.shields.io/badge/MediaPipe-Hand%20Tracking-0097A7)
![WebGL2](https://img.shields.io/badge/WebGL-2.0-red)
![MIT](https://img.shields.io/badge/license-MIT-green)
![Node](https://img.shields.io/badge/Node.js-20.19%2B-339933)

[中文](#中文) · [English](#english)

<sub>by <a href="https://github.com/oxomkbk">@oxomkbk</a> · <a href="https://human.rlybtd.com/31446.html">代码来源 / Code source</a></sub>

</div>

<p align="center">
  <a href="screenshot/01-wonderland-panorama.jpg"><img src="screenshot/01-wonderland-panorama.jpg" alt="圣诞奇境全景 / Christmas Wonderland panorama" width="100%"></a>
</p>

<p align="center"><sub><b>奇境全景</b> — 圣诞树、冰晶宫殿、极光摩天轮与旋转木马<br>Wonderland Panorama — the tree, ice palace, Aurora Ferris wheel and carousel</sub></p>

---

# 中文

> 这不是一段预渲染视频，而是一封可以走进去的圣诞来信。
> 现在它有了 6 大终极秘术、可驾驶的圣诞雪橇、5 种树装与一整个冬日庆典；灯光、极光、落雪、礼花、照片与手势仍在浏览器里实时计算。

## ✨ 亮点

- **电影级实时奇境** — 12 米圣诞树、24 米冰晶宫殿、14 米极光摩天轮、旋转木马、极地列车、北欧集市、雪人一家、镜面冰湖、热气球与极地小动物；4,400 颗星、极光幕帘、圣诞雪橇、流星与萤火虫共同构成整座冬夜世界。
- **6 大终极秘术** — 五行天降 / 冰封王座 / 星陨天穹 / 炎羽凤凰 / 银河星轨 / 心之誓约。每个秘术都有独立的法阵、天空、屏幕转场与全屏冲击波、世界级布景、照片墙和烟花编排。
- **圣诞雪橇 · 4 条航线** — 星树之旅、环游全景、游乐园、星空相册。五头驯鹿拉着雪橇穿越树冠、爱心墙、摩天轮与极光夜空，可加速、投递礼物、切换视角。
- **5 种圣诞树换装** — 经典翡翠、冰晶银霜、鎏金华彩、樱粉甜心、极光幻彩；支持自动轮换，整棵树的针叶、灯串与挂饰实时重新着色。
- **冬日庆典生命层** — 极光星鲸母子、篝火旁的姜饼人舞团、互掷雪球的精灵、绕树升空的双彗星，以及镜面冰湖上不断扩散的光涟漪。
- **12 种手势魔法** — 基于 MediaPipe 的本地手部识别：张掌星河旋涡、握拳万星归树、捏合摘星、移掌指挥风雪、剪刀手展开画廊、三指放天灯、合十拼出星辰爱心；还支持「握拳画 2 圈 → 张开五指」施放终极秘术。视频不上传，全部在本地运行。
- **3D 照片叙事** — 把自己的照片挂上树：3D 弧形悬浮相框、玫瑰金心形照片墙、高清查看器、自动放映与明信片下载；每个终极秘术还会用不同方式展示照片（冰镜、星图、金焰、星系、花窗）。
- **圣诞来信 + 心愿天灯 + 五份礼物** — 火漆信封开场，2D 雪尘、流星与视差粒子铺满首屏；写下一句心愿后化作天灯升空；在场景里寻找 5 份礼物，点亮完整的圣诞任务。
- **开放世界探索** — 按 `F` 进入自由探索：`WASD` 移动、`Shift` 冲刺、`Space` 跳跃、右键瞄准；极光霜刃、皇家雪炮、极光星杖、盛典礼花炮 4 种装备，带雷达、连击与地标互动。
- **烟花与指针魔法** — 点击夜空绽放礼花，长按画布蓄力星尘；1,600 粒子极光星尘涡流、星座连线、8 颗流星、10 根冰晶光柱与 420 只萤火虫。
- **电影级后期与性能** — 4× MSAA、Bloom、宽银幕变形拉丝、丁达尔光束、色差、暗角、胶片颗粒与抖动去色带；新增秘术专用 `SpellScreenPass`、运行时静态合批与像素级细节剔除，显著降低绘制调用。
- **UE5 级资产管线** — 支持把本地 `.glb` / `.gltf` / `.hdr` 直接拖进画面，自动归一化尺寸、接入 PBR 反射、PMREM 环境光与骨骼动画；也可以写进 `public/assets/manifest.json` 开机加载。
- **声音与分享** — WebAudio 程序化圣诞音乐、环境声与交互音效；奇境中枢（`Tab`）内置实时 FPS 曲线、绘制次数与一键画质换档；支持收藏当前场景为明信片与局域网分享。

## 📸 截图

<p align="center"><sub>实机截图，包含界面（约 1900×940）。<br>Captured from the running app, including the UI.</sub></p>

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

## 🎬 宣传片

<p align="center">
  <a href="promo/christmas-wonderland-2026.mp4"><img src="promo/poster.jpg" alt="《圣诞奇境》宣传片" width="100%"></a>
</p>

<p align="center"><sub>75 秒 · 1024×576 · 60 FPS · 约 24 MB · 点击封面观看 / Click the cover to watch</sub></p>

[▶ 观看 / 下载宣传片 MP4](promo/christmas-wonderland-2026.mp4)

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

- Windows：右键以管理员身份运行 **`Enable-LAN-Access-Run-As-Admin.bat`**（自动放行 5173 / 4173 端口）。
- macOS / Linux：运行 **`./start-lan.sh`**。
- 手机 / 平板通过 `http://<电脑局域网 IP>:5173/` 访问；摄像头手势在普通 HTTP 局域网下可能被浏览器禁用，这是浏览器的安全限制。

## 🎮 操作

| 操作 | 按键 / 输入 |
| :--- | :--- |
| 奇境中枢（工具 / 寻礼 / 帧率 / 雪橇 / 秘术 / 树装） | `Tab` |
| 施放当前秘术 | `X`（或握拳画 2 圈 → 张开五指） |
| 圣诞雪橇起飞 / 降落 | `R` |
| 雪橇飞行中 | `1`–`4` 切换航线 · `Shift` 加速 · `Space` 投礼物 · `V` 切换视角 · `G` 相册 · `Esc` 降落 |
| 环绕 / 推拉 | 左键拖拽 · 滚轮 |
| 基础魔法 01–06 / 进阶魔法 07–10 | `1`–`6` / `7`–`0` |
| 切换氛围 | `M` |
| 3D 照片爱心墙 | `L` |
| 星辰爱心祈福 | `P` |
| 许愿放灯 | `W` |
| 冬日摄影集 | `G` |
| 圣诞音乐 | `B` |
| 重置全景 | `0` |
| 沉浸观影 | `H` |
| 魔法手势面板 | `Space` |
| 开放探索模式 | `F` |

**开放探索模式**：`WASD` 移动 · `Shift` 冲刺 · `Space` 跳跃 · 右键瞄准 · 左键 / `J` 攻击 · `Q` 装备轮盘 · `1`–`4` 切换武器 · `E` 与地标互动 · `Esc` / `F` 返回全景。

**悬浮画廊 / 摄影集**：`←` `→` 切换照片 · `Enter` 打开高清大图 · `Esc` 返回全景。

## 🔮 六大秘术

在奇境中枢（`Tab`）选择秘术，按 `X` 施放；也可以握拳在空中画两圈，再张开五指。

| 秘术 | 核心场景 | 签名演出 |
| :--- | :--- | :--- |
| **五行天降** | 五行法阵、五龙盘旋、万星化字 | 约 64 米巨型法阵逐层降临，光柱贯树 |
| **冰封王座** | 暴雪漩涡、冰晶王冠、冰镜照片 | 整片山谷冻结成钻石星尘，冰镜逐格裂开 |
| **星陨天穹** | 流星暴雨、星图照片、星座雪橇 | 每颗流星落地绽放，照片从星空坠入星图 |
| **炎羽凤凰** | 火凤凰、金焰绶带、金蝶 | 巨凤展翼，火羽与金蝶掠过树冠 |
| **银河星轨** | 螺旋星系、环行星、星河环 | 银河在雪谷上空诞生并缓慢旋转 |
| **心之誓约** | 心跳爱心、玫瑰花瓣、礼物缎带 | 星尘聚成心跳，缎带把整棵树系成礼物 |

> 每个秘术还会改变屏幕入场转场、施法镜头与全图冲击波，并用自己的方式重排照片墙与礼花终章。

## 🛷 雪橇航线

| 航线 | 路线 |
| :--- | :--- |
| **1 · 星树之旅** | 绕树双螺旋，穿过照片爱心墙 |
| **2 · 环游全景** | 圣诞树 → 旋转木马 → 钟楼 → 空中画廊 → 摩天轮 → 集市 |
| **3 · 游乐园** | 摩天轮与旋转木马的八字环游 |
| **4 · 星空相册** | 极光高空环线，沿途悬浮照片 |

雪橇由五头驯鹿牵引，途中可以收集星环、向地面投递礼物，并在座位 / 追尾 / 电影视角之间切换。

## 🎄 树装与冬日庆典

- **5 种树装**：经典翡翠、冰晶银霜、鎏金华彩、樱粉甜心、极光幻彩，支持自动轮换。
- **星鲸母子**：由极光凝成的巨鲸，带着幼鲸缓慢游过夜空。
- **姜饼人舞团**：六块糖霜姜饼围着篝火跳圈。
- **精灵雪仗**：两只精灵互相投掷弧线雪球。
- **双彗星**：金 / 冰双螺旋绕树升空，在星尖炸开。
- **镜湖涟漪**：光波从湖心一圈圈推向岸边。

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

> **终极秘术**：握拳画 2 圈蓄力 → 张开五指释放。摄像头画面与手部关键点只在本地浏览器中处理，不会上传到任何服务器。

## 🧱 技术栈

| 层 | 技术 |
| :--- | :--- |
| 实时渲染 | Three.js r180 · WebGL2 · GLSL |
| 构建 | Vite 7（`npm run dev` / `build` / `preview`） |
| 手势识别 | `@mediapipe/tasks-vision`（本地 WASM + `hand_landmarker.task`） |
| 后期 | 自研 MSAA RenderPass、Bloom、变形拉丝、丁达尔光束、色差、暗角、胶片颗粒、抖动与秘术专用 SpellScreenPass |
| 性能 | 运行时静态网格合批、像素级细节剔除、自适应像素比与 4 档画质 |
| 音频 | WebAudio 程序化音乐 / 环境声 / 交互音效 |
| 资产 | GLTFLoader、HDRLoader、PMREMGenerator、AnimationMixer |
| 运行环境 | Node.js 20.19+；纯静态前端，无后端 |

## 📁 项目结构

| 文件 | 职责 |
| :--- | :--- |
| `index.html` | 全部界面：火漆信、许愿、摄影集、奇境中枢、手势面板、雪橇 HUD、开放世界 HUD |
| `src/scene.js` | 入口编排：相机、氛围、画质、盛典大秀、秘术与雪橇总控 |
| `src/tree.js` | 12 米圣诞树、灯带、树体形态变换与 5 种树装 |
| `src/tree-photos.js` | 3D 悬浮相框、心形照片墙、照片几何 |
| `src/environment.js` | 冰湖、雪原、地形、雾与四大氛围预设 |
| `src/sky-dome.js` | 极光穹顶、4,400 星、银河、圣诞雪橇 |
| `src/sky-spectacle.js` | 星尘涡流、星座、流星、光柱、萤火虫 |
| `src/sky-mountain-decor.js` | 沿真实山脊高度铺设的灯饰 |
| `src/world-grand-architecture.js` | 冰晶宫殿、空中灯棚、冰莲灯、前景散景 |
| `src/world-expansion.js` | 摩天轮、旋转木马、集市、雪人、篝火、热气球 |
| `src/world-landmarks.js` | 极地列车、轨道与沿线地标 |
| `src/world-fauna.js` | 北极狐、企鹅、雪兔、驯鹿、雪鸮 |
| `src/winter-festival.js` | 星鲸、姜饼人、精灵雪仗、双彗星、湖面涟漪 |
| `src/fireworks.js` | 多级礼花、升空彗星、拖尾与爆炸粒子 |
| `src/five-elements-spell.js` | 6 大终极秘术的主状态机与光影编排 |
| `src/spell-modes.js` | 秘术模式配置：法阵、天空、文字、元素、镜头 |
| `src/spell-circle.js` | 每套秘术的 2048² 手绘法阵 |
| `src/spell-world.js` | 全图级秘术布景（冰穹、星盘、火墙、行星、爱心） |
| `src/spell-screen.js` | 每套秘术的入场 / 镜头 / 全屏冲击波后处理 |
| `src/spell-gallery.js` | 每套秘术专属的照片墙布局与出场 |
| `src/spell-flourish.js` | 雪花、天灯、金蝶、流星雨、爱心灯 |
| `src/spell-showpiece.js` | 钻石星尘、星座雪橇、金焰绶带、星河环、礼物缎带 |
| `src/sleigh-ride.js` | 圣诞雪橇、4 条航线、星环与礼物投递 |
| `src/magic-show.js` | 12 种手势魔法的视觉状态机 |
| `src/gestures.js` | MediaPipe 手部识别、手势判定与光标 |
| `src/gallery.js` | 摄影集、照片查看器、放映、明信片下载 |
| `src/open-world-player.js` | 开放探索：角色、相机、4 种武器与战斗 |
| `src/cinematic-post.js` | 电影级后期通道 |
| `src/letter-fx.js` | 首屏信件的 2D 雪尘、流星与视差粒子 |
| `src/audio.js` | 程序化圣诞音乐、环境声与音效 |
| `src/asset-pipeline.js` | `.glb` / `.hdr` 拖拽与 manifest 资产管线 |
| `src/textures.js` | 程序化冰面、木纹、雪地、天空纹理 |
| `src/static-batcher.js` | 运行时静态网格合批 |
| `src/detail-culler.js` | 按屏幕投影尺寸剔除微小细节 |
| `public/assets/manifest.json` | 真实模型 / HDRI 资产清单 |
| `public/photos/new/` | 摄影集默认照片，可直接替换 |
| `promo/` | 75 秒宣传片与封面 |
| `start-lan.sh` / `Enable-LAN-Access-Run-As-Admin.bat` | 局域网启动与防火墙放行 |

## 🎨 自定义

- **换成你的照片**：替换 `public/photos/new/` 下 8 张图片，并同步修改 `src/gallery.js` 中的标题、分类与文案；3D 相框、爱心墙与秘术照片墙会自动读取。
- **改信件与心愿文案**：编辑 `index.html` 中的 `letter-card` 与 `wish-modal`。
- **改四大氛围**：`src/environment.js` 的 `MOOD_PRESETS`。
- **改秘术**：`src/spell-modes.js` 定义 6 套模式；`src/spell-*.js` 分别控制法阵、布景、屏幕、画廊与演出。
- **改雪橇航线**：`src/sleigh-ride.js` 的 `ROUTES` / `buildRoutes()`。
- **改树装**：`src/tree.js` 的 `TREE_THEMES`。
- **改画质档位**：`src/scene.js` 的 `QUALITY_PRESETS`。
- **替换宣传片**：覆盖 `promo/christmas-wonderland-2026.mp4` 与 `promo/poster.jpg`。
- **接入真实模型 / HDRI**：编辑 `public/assets/manifest.json`，或把 `.glb` / `.gltf` / `.hdr` 直接拖进画面。
- **部署**：`npm run build` 生成 `dist/`。默认按站点根目录部署；如果部署在子路径（例如 GitHub Pages 的 `/<repo>/`），需要把 `/photos/...` 等绝对资源路径改为相对路径，并相应调整 `vite.config.js` 的 `base`。

## 🔗 代码来源 / Code Source

- [圣诞奇境 · 原文与代码来源](https://human.rlybtd.com/31446.html)

## 🤝 友情链接 / Friend Links

| 站点 Site | 链接 Link |
| :--- | :--- |
| 🤖 Ai 资源网 | [https://human.rlybtd.com/](https://human.rlybtd.com/) |

## 📄 许可证

代码以 **MIT License** 开源，详见 [LICENSE](LICENSE)。摄影集、字体与第三方素材的版权归各自作者所有。

---

# English

**Christmas Wonderland · 3D Christmas Tree**

A walk-in, real-time 3D Christmas letter: a 12 m tree, a 24 m ice-crystal palace, six ultimate spells, four sleigh routes, five tree themes, 12 hand-gesture spells and a 75-second promo film. Built entirely with **Three.js + Vite** — no Unreal Engine, no backend, no pre-rendered video.

The in-app interface is in Chinese; the experience is fully interactive with a mouse and keyboard.

## Highlights

- **Cinematic real-time world** — 12 m tree, 24 m ice palace, 14 m Aurora Ferris wheel, carousel, Polar Express, Nordic market, snowman family, mirror lake, hot-air balloons and arctic fauna under 4,400 stars, aurora curtains, Santa's sleigh and shooting stars.
- **Six ultimate spells** — Five Elements, Frost Crown, Starfall, Fire Phoenix, Galaxy and Heart Vow. Each owns its magic circle, sky, screen transition, full-screen shockwave, world-scale set piece, photo-wall layout and fireworks choreography.
- **Four sleigh routes** — Tree Spiral, Grand Tour, Funfair and Star Album. Five reindeer pull the sleigh through the canopy, heart wall, Ferris wheel and aurora sky, with boost, gift drops and multiple camera views.
- **Five tree themes** — Classic Emerald, Ice Silver, Gilded Gold, Sakura Pink and Aurora Prism, with optional auto-rotation.
- **Winter festival life** — aurora star whales, a gingerbread dance troupe, elf snowball duels, twin comets spiralling up the tree and light ripples across the mirror lake.
- **12 hand-gesture spells** — MediaPipe hand tracking runs locally: open palm, fist, pinch, palm swipe, scissors, three fingers, prayer and more. A fist-drawn double circle plus an open palm casts the selected ultimate. Camera frames never leave the browser.
- **3D photo storytelling** — hang your own photos on the tree: curved floating frames, a rose-gold heart wall, a high-resolution viewer, slideshow and postcard download. Each ultimate re-stages the photos in its own way.
- **A letter, wish lanterns and five gifts** — open the wax-sealed letter with its 2D snow, stardust and shooting-star layer, leave a wish that rises as a sky lantern, and find five gifts across the scene.
- **Open-world exploration** — press `F` for free movement (`WASD`, sprint, jump, aim) with four weapons, a radar, combos and landmark interactions.
- **Film-grade post-processing and performance** — 4× MSAA, bloom, anamorphic streaks, crepuscular rays, chromatic aberration, vignette, grain and dithering, plus a dedicated spell screen pass, runtime static batching and pixel-size detail culling.
- **UE5-grade asset pipeline** — drag and drop local `.glb` / `.gltf` / `.hdr` files for automatic scaling, PBR, PMREM lighting and skeletal animation, or declare them in `public/assets/manifest.json`.
- **75-second promo film** — a 1024×576, 60 FPS cut is included in `promo/`.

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

For LAN access, run `Enable-LAN-Access-Run-As-Admin.bat` on Windows (as administrator) or `./start-lan.sh` on macOS / Linux.

## Controls

| Action | Input |
| :--- | :--- |
| Wonderland hub (tools / gifts / FPS / sleigh / spells / tree themes) | `Tab` |
| Cast the selected ultimate | `X` (or draw two circles with a fist, then open the palm) |
| Sleigh take-off / land | `R` |
| While flying | `1`–`4` routes · `Shift` boost · `Space` drop gift · `V` view · `G` gallery · `Esc` land |
| Orbit / dolly | Drag · wheel |
| Magic 01–10 | `1`–`0` |
| Switch mood | `M` |
| Heart photo wall | `L` |
| Prayer blessing | `P` |
| Wish lantern | `W` |
| Photo gallery | `G` |
| Christmas music | `B` |
| Reset view | `0` |
| Cinema mode | `H` |
| Gesture panel | `Space` |
| Open-world mode | `F` |

**Open-world:** `WASD` move · `Shift` sprint · `Space` jump · right-click aim · left-click / `J` attack · `Q` weapon wheel · `1`–`4` weapons · `E` interact · `Esc` / `F` exit.

## Six Ultimates

Select a mode in the hub (`Tab`) and press `X`, or draw two circles with a fist and open the palm.

| Spell | Core scene | Signature |
| :--- | :--- | :--- |
| **Five Elements** | Five-element circle, five dragons, sparks spelling *Merry Christmas* | A ~64 m sigil descends layer by layer; a pillar of light strikes the tree |
| **Frost Crown** | Blizzard vortex, ice crown, frozen mirror photos | The valley freezes into diamond dust; ice mirrors crack open cell by cell |
| **Starfall** | Meteor storm, star map, constellation sleigh | Every meteor blooms on the snow; photos fall from the sky into a star map |
| **Fire Phoenix** | Fire phoenix, golden flame ribbons, golden butterflies | A colossal phoenix beats its wings over the tree |
| **Galaxy** | Spiral galaxy, ringed planets, Milky Way ribbon | A galaxy is born above the valley and slowly turns |
| **Heart Vow** | Beating heart, rose petals, gift ribbon | Stardust gathers into a heartbeat; a ribbon ties the whole tree into a gift |

## Sleigh Routes

| Route | Path |
| :--- | :--- |
| **1 · Tree Spiral** | A double corkscrew around the tree and through the heart wall |
| **2 · Grand Tour** | Tree → carousel → clock tower → sky gallery → Ferris wheel → market |
| **3 · Funfair** | A figure-eight around the Ferris wheel and carousel |
| **4 · Star Album** | A high aurora loop lined with floating photos |

## Promo

[![Watch the Christmas Wonderland promo](promo/poster.jpg)](promo/christmas-wonderland-2026.mp4)

[▶ Watch / download the 75-second MP4](promo/christmas-wonderland-2026.mp4) — 1024×576 · 60 FPS · ~24 MB.

## Tech Stack

Three.js r180 · WebGL2 · Vite 7 · MediaPipe Tasks Vision · custom cinematic post-processing · SpellScreenPass · runtime static batching · pixel-size detail culling · WebAudio · GLTFLoader / HDRLoader / PMREM · Node.js 20.19+ · static frontend only.

## Screenshots

[Wonderland Panorama](screenshot/01-wonderland-panorama.jpg) · [Aurora Plaza](screenshot/02-aurora-plaza.jpg) · [Heart Photo Wall](screenshot/03-heart-photo-wall.jpg) · [Floating Gallery](screenshot/04-floating-gallery.jpg) · [A Christmas Letter](screenshot/05-christmas-letter.jpg)

## Source & Friend Links

- [Code source / 原文](https://human.rlybtd.com/31446.html)
- [🤖 Ai 资源网](https://human.rlybtd.com/)

## License

Code is released under the **MIT License**; see [LICENSE](LICENSE). Photos, fonts and third-party assets remain the property of their respective authors.
