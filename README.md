<div align="center">

# Christmas Wonderland · 3D Christmas Tree (2027 Edition)

**A Christmas Greeting Card & Walkable 3D Winter Wonderland**

An interactive real-time 3D Christmas experience featuring a 5-second split-curtain countdown, a golden key-and-padlock fold-open pop-up greeting card (by **Aadithyan A S**), Christmas **"Jingle Bells"** background chimes, a 12 m snow-laden Christmas tree, a 24 m ice-crystal palace, craggy alpine mountains, multi-branch snowy pine forests, a drivable Santa sleigh sky tour, 5 tree palettes, open-world exploration, and live WebGL post-processing — built with **Three.js + Vite**.

![Three.js](https://img.shields.io/badge/Three.js-r180-black)
![Vite](https://img.shields.io/badge/Vite-7-646CFF)
![MediaPipe](https://img.shields.io/badge/MediaPipe-Hand%20Tracking-0097A7)
![WebGL2](https://img.shields.io/badge/WebGL-2.0-red)
![MIT](https://img.shields.io/badge/license-MIT-green)
![Node](https://img.shields.io/badge/Node.js-20.19%2B-339933)

</div>

<p align="center">
  <a href="screenshot/01-wonderland-panorama.jpg"><img src="screenshot/01-wonderland-panorama.jpg" alt="Christmas Wonderland panorama" width="100%"></a>
</p>

<p align="center"><sub><b>Wonderland Panorama</b> — Christmas Tree, Crystal Palace, Aurora Ferris Wheel, Carousel, Alpine Mountains & Polar Pines</sub></p>

---

## Highlights

- **5-Second Zoom Countdown & Split Curtain Reveal** — Opens with a `5 → 0` animated zoom countdown whose backdrop splits into left and right curtains to unveil the midnight envelope.
- **Key-Unlocked 3D Fold-Open Greeting Card** — Tap the velvet wax seal to watch a golden key unlock the padlock clasp and unfold a crimson-and-ivory laser-cut pop-up card with animated Santa flying across the skyline, swaying pines, 2027 wish lanterns, and credit **By Aadithyan A S**. Full mobile portrait and desktop support.
- **Christmas "Jingle Bells" BGM & Unlock SFX** — Synthesized WebAudio brass key click, padlock tumbler chime, SFX, and a 16-bar handbell/glockenspiel rendition of *Jingle Bells* that starts automatically upon entering Wonderland.
- **Realistic 3D Alpine Mountains, Snow-Dusted Pine Forest & Night Sky** — Cylindrical multifractal alpine mountain ridges, layered radiating boreal spruce/pine whorls (`createRealisticSpruceTierGeo`), aurora curtains, 4,400 spectral stars, Milky Way dust lanes, and high-altitude winter mountain-wave clouds.
- **Santa Sleigh Sky Tour (`R`)** — Ride directly behind seated Santa ("Christmas Pappa") gripping the reindeer reins over 4 sky routes (**Star Tree Tour**, **Grand Tour**, **Fairground**, **Moon Peak**) with boost, gift drops, and camera switching.
- **5 Auto-Cycling Tree Palettes** — Emerald Classic, Frost Silver, Royal Gold, Sakura Pink, and Aurora Prism (auto-cycle enabled by default).
- **Open-World Exploration & Rides (`F`)** — Free movement (`WASD` / mobile joystick, `Shift` sprint, `Space` jump, right-click or touch aim) with 4 winter tools, rideable Polar Express train, Aurora Ferris Wheel, and Christmas Carousel with automatic camera follow.
- **Six Ultimate Arcane Scrolls (`X`)** — Five Elements, Frost Crown, Starfall, Fire Phoenix, Galaxy, and Heart Vow sky/environment effects.
- **Film-Grade Post-Processing & Ultra Quality Default** — Adaptive resolution pipeline defaulting to `Ultra`, bloom, anamorphic streaks, crepuscular rays, MSAA/FXAA + CAS sharpening, static batching, and detail culling.
- **Asset Pipeline** — Drag and drop local `.glb` / `.gltf` models or `.hdr` environment maps directly into the scene or configure `public/assets/manifest.json`.

## Quick Start

Requires **Node.js 20.19+** and a modern browser with **WebGL2** enabled.

```bash
git clone https://github.com/Aadithyanas/greeting_card.git
cd greeting_card
npm install
npm run dev
```

Open <http://localhost:5173/> in your browser. Wait for the `5 → 0` countdown curtain split, tap the wax seal to unlock the 2027 pop-up greeting card, add a Christmas wish, and click **Enter Wonderland**.

### Production Build & LAN Access

```bash
npm run build
npm run preview
```

- **Windows LAN**: Right-click [Enable-LAN-Access-Run-As-Admin.bat](Enable-LAN-Access-Run-As-Admin.bat) and choose **Run as administrator** to open ports `5173` / `4173` and start the LAN server.
- **macOS / Linux LAN**: Run `./start-lan.sh`.

## Controls

| Action | Input |
| :--- | :--- |
| Toggle HUD / Exit Cinema Mode | `Show Controls` / `H` |
| Wonderland Hub (Tools / Quests / FPS / Sleigh / Palettes) | `Tab` |
| Cast Selected Ultimate Scroll | `X` |
| Santa Sleigh Sky Tour | `R` (`1`–`4` routes, `Shift` boost, `Space` drop gift, `V` view, `Esc` land) |
| Orbit / Zoom Camera | Left-drag / Scroll |
| Switch Camera Chapters | `Train` · `Ferris` · `Carousel` · `Star` (`0` resets view) |
| Wish Lantern Modal | `W` |
| Christmas Jingle Bells BGM | `B` or Music button |
| Open-World Explore & Rides | `F` (`WASD` / Joystick move, `Shift` sprint, `Space` jump, `E` / `Ride` interact, `Esc` exit) |

## Project Structure

| File / Directory | Purpose |
| :--- | :--- |
| `index.html` | Opening 5s split countdown, velvet envelope, 3D pop-up card, Wish modal, Hub & Explore HUD |
| `src/scene.js` | Main Three.js orchestration, camera rigs, V-fold card math controller, Grand Show, quality & state |
| `src/tree.js` | 12 m central Christmas tree, garlands, ornaments, gifts, and 5 auto-cycling color palettes |
| `src/environment.js` | Snow ground, mirror ice lake, Nordic timber bridge, lanterns, boreal spruce forest & alpine mountains |
| `src/sky-dome.js` | Aurora dome shaders, 3D aurora silk curtains, clouds, 4,400 stars, Milky Way & shooting stars |
| `src/sleigh-ride.js` | Santa ("Christmas Pappa") sleigh, 5 reindeer team, reins, sky routes, rings & gift drops |
| `src/audio.js` | Procedural WebAudio key/unlock SFX, winter wind & 16-bar *Jingle Bells* bell synthesizer |
| `src/world-expansion.js` | Aurora Ferris Wheel, Christmas Carousel, Nordic stalls, snowmen, campfire & realistic plaza pines |
| `src/world-landmarks.js` | Polar Steam Train, track, crystal colonnade arches & wishing gazebo |
| `src/open-world-player.js` | Third-person winter avatar, mobile joystick, auto-aim ride camera & combat |
| `src/utils.js` | Math helpers, procedural textures & `createRealisticSpruceTierGeo` 3D spruce foliage builder |
| `src/style.css` | Responsive desktop & mobile glassmorphic HUD, V-fold 3D card & split-curtain animations |
| `Enable-LAN-Access-Run-As-Admin.bat` / `start-lan.sh` | Windows & macOS/Linux LAN dev launchers |

## Tech Stack

Three.js r180 · WebGL2 · GLSL · Vite 7 · MediaPipe Tasks Vision · Custom Post-Processing (`cinematic-post.js`, `spell-screen.js`) · Procedural WebAudio · Static Batching & Detail Culling · Node.js 20.19+ (pure client-side static app).

## Attribution & License

- Customized and adapted for the **2027 Christmas Wonderland Pop-Up Greeting Card** experience by **Aadithyan A S** ([github.com/Aadithyanas/greeting_card](https://github.com/Aadithyanas/greeting_card)).
- Built upon the open-source 3D Christmas Tree WebGL project ([code source](https://human.rlybtd.com/31446.html)).
- Released under the **MIT License** — see [LICENSE](LICENSE).
