import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { MSAARenderPass, CinematicLensPass, FilmFinishPass, projectLight } from './cinematic-post.js';
import { SpellScreenPass } from './spell-screen.js';
import { createArcticEnvironmentMap, createProceduralTextures } from './textures.js';
import { createEnvironment, MOOD_PRESETS } from './environment.js';
import { createChristmasTree } from './tree.js';
import { createWorldLandmarks } from './world-landmarks.js';
import { createWorldFauna } from './world-fauna.js';
import { createWorldExpansion } from './world-expansion.js';
import { createSkySpectacle } from './sky-spectacle.js';
import { createSkyMountainDecor } from './sky-mountain-decor.js';
import { createGrandArchitecture } from './world-grand-architecture.js';
import { createWinterFestival } from './winter-festival.js';
import { createStaticBatcher } from './static-batcher.js';
import { createLetterFx } from './letter-fx.js';
import { createAssetPipeline } from './asset-pipeline.js';
import { createFireworks } from './fireworks.js';
import { GestureController } from './gestures.js';
import { AudioEngine } from './audio.js';
import { createGallery } from './gallery.js';
import { createPointerMagic } from './pointer-magic.js';
import { createCinematicDetails } from './cinematic-details.js';
import { createTreePhotos } from './tree-photos.js';
import { createMagicShow } from './magic-show.js';
import { createOpenWorldPlayer, WEAPONS } from './open-world-player.js';
import { createDetailCuller } from './detail-culler.js';
import { createFiveElementsSpell } from './five-elements-spell.js';
import { SPELL_MODES, getSpellMode } from './spell-modes.js';
import { createSleighRide } from './sleigh-ride.js';
import { DURATION, clamp, smoothstep, damp, hash01 } from './utils.js';

const INTRO_POSITION = new THREE.Vector3(13.5, 8.2, 28.5);
const INTRO_TARGET = new THREE.Vector3(0, 6.4, -3.5);
const MOBILE_PANORAMA = { position: new THREE.Vector3(11.8, 4.4, 21.5), target: new THREE.Vector3(0, 5.8, -1.0) };
const CAMERA_VIEWS = {
  panorama: { position: new THREE.Vector3(12.2, 5.6, 20.8), target: new THREE.Vector3(0, 5.5, -1.2) },
  ferris: { position: new THREE.Vector3(24.2, 6.2, -2.2), target: new THREE.Vector3(17.2, 7.8, -15.2) },
  carousel: { position: new THREE.Vector3(-22.2, 4.6, 3.6), target: new THREE.Vector3(-15.0, 3.2, -8.5) },
  star: { position: new THREE.Vector3(4.5, 14.4, 7.8), target: new THREE.Vector3(0, 12.0, 0) },
  gifts: { position: new THREE.Vector3(7.5, 3.3, 8.2), target: new THREE.Vector3(0, 1.15, 0) },
};

const MOOD_KEYS = ['aurora', 'bluehour', 'moonlit', 'hearth'];

function panoramaView() {
  return window.innerWidth / window.innerHeight < 0.75 ? MOBILE_PANORAMA : CAMERA_VIEWS.panorama;
}

function init() {
  const host = document.getElementById('canvas-host');
  const devicePixelRatio = Math.max(1, window.devicePixelRatio || 1);
  const initialPixelRatio = Math.min(devicePixelRatio, 1.35);
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.setPixelRatio(initialPixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = MOOD_PRESETS.aurora.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.info.autoReset = false;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', '实时 3D 圣诞奇境。拖动环绕、滚轮缩放，点击列车、摩天轮、雪人、照片与礼物，或开启摄像头使用 12 种手势互动。');

  // ========== 设备能力探测（macOS Retina / Apple Silicon） ==========
  // Windows 上通常以 1x~1.5x DPR 运行；Mac Retina 是 2x，且 Safari/Chrome 的 ANGLE Metal
  // 路径对高分辨率 + 多 MSAA + 多点光源非常敏感。这里据此选择像素预算与默认画质。
  const gpuName = (() => {
    try {
      const gl = renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    } catch {
      return '';
    }
  })();
  const navPlatform = navigator.userAgentData?.platform || navigator.platform || '';
  const isMac = /mac/i.test(navPlatform) || /Macintosh/i.test(navigator.userAgent) || /Apple/i.test(gpuName);
  const isAppleSilicon = /Apple\s*M\d/i.test(gpuName);
  // Intel/旧款 Mac 的核显更弱，默认从均衡档起步
  const isLowPowerMac = isMac && !isAppleSilicon;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(MOOD_PRESETS.aurora.bg);
  scene.fog = new THREE.FogExp2(MOOD_PRESETS.aurora.fog, MOOD_PRESETS.aurora.fogDensity);
  const panoramaFov = () => (window.innerWidth / window.innerHeight < 0.75 ? 54 : 42);
  const camera = new THREE.PerspectiveCamera(panoramaFov(), window.innerWidth / window.innerHeight, 0.1, 600);
  camera.position.copy(INTRO_POSITION);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(INTRO_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.minDistance = 2.4;
  controls.maxDistance = 66;
  controls.minPolarAngle = 0.18;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.enablePan = false;
  controls.autoRotateSpeed = 0.16;

  // Custom Arctic Night HDRI Environment Map
  const environmentMap = createArcticEnvironmentMap(renderer);
  scene.environment = environmentMap.texture;
  scene.environmentIntensity = 0.96;

  // Shared procedural PBR texture suite
  const textures = createProceduralTextures();

  // Luminous Three-Point + Practical Cinematic Lighting Rig
  const hemisphere = new THREE.HemisphereLight(MOOD_PRESETS.aurora.hemiSky, MOOD_PRESETS.aurora.hemiGround, MOOD_PRESETS.aurora.hemiIntensity);
  scene.add(hemisphere);

  const moonKey = new THREE.DirectionalLight(MOOD_PRESETS.aurora.moonColor, MOOD_PRESETS.aurora.moonIntensity);
  moonKey.position.set(-20, 26, -22);
  moonKey.castShadow = true;
  moonKey.shadow.mapSize.set(2048, 2048);
  moonKey.shadow.camera.left = -21;
  moonKey.shadow.camera.right = 21;
  moonKey.shadow.camera.top = 19;
  moonKey.shadow.camera.bottom = -15;
  moonKey.shadow.camera.near = 2;
  moonKey.shadow.camera.far = 82;
  moonKey.shadow.normalBias = 0.038;
  moonKey.shadow.bias = -0.00018;
  scene.add(moonKey);

  const warmKey = new THREE.DirectionalLight(0xffcb84, 0.18);
  warmKey.position.set(16, 16, 18);
  scene.add(warmKey);

  const auroraFill = new THREE.DirectionalLight(MOOD_PRESETS.aurora.fillColor, MOOD_PRESETS.aurora.fillIntensity);
  auroraFill.position.set(10, 22, -16);
  scene.add(auroraFill);

  const bounce = new THREE.PointLight(MOOD_PRESETS.aurora.warmColor, MOOD_PRESETS.aurora.warmIntensity, 24, 1.85);
  bounce.userData.perf = 'core';
  bounce.position.set(0, 2.4, 3.6);
  scene.add(bounce);

  // Build World Modules
  // Collect the roots each world module adds so the static batcher can merge their props.
  const batchRoots = [];
  const captureRoots = (build) => {
    const before = new Set(scene.children);
    const result = build();
    scene.children.forEach((c) => { if (!before.has(c)) batchRoots.push(c); });
    return result;
  };
  const environment = captureRoots(() => createEnvironment(scene, camera, textures));
  const tree = createChristmasTree(scene, textures);
  const landmarks = captureRoots(() => createWorldLandmarks(scene, textures));
  const fauna = captureRoots(() => createWorldFauna(scene));
  const expansion = captureRoots(() => createWorldExpansion(scene, textures));
  const skySpectacle = createSkySpectacle(scene);
  const skyMountainDecor = createSkyMountainDecor(scene);
  const grandArch = captureRoots(() => createGrandArchitecture(scene, textures));
  const festival = captureRoots(() => createWinterFestival(scene));
  // Observe ~3.6 s of live animation, then merge every leaf that never moved relative to its parent.
  const staticBatcher = createStaticBatcher(batchRoots, {
    onDone: ({ removed, added, ms }) => {
      if (import.meta.env?.DEV) console.info(`[batcher] merged ${removed} static meshes into ${added} batches in ${ms.toFixed(1)} ms`);
    },
  });
  const assetPipeline = createAssetPipeline(scene, renderer, { onAssetToast: (title, msg) => showToast(title, msg, 4200) });
  const fireworks = createFireworks(scene);
  fireworks.setViewer(camera);
  const detailCuller = createDetailCuller(scene, camera);
  let spellModeId = (() => { try { return getSpellMode(localStorage.getItem('xmas-spell-mode')).id; } catch { return 'five'; } })();
  let spell = createFiveElementsSpell(scene, { mode: spellModeId });
  const sleighRide = createSleighRide(scene, {
    onRing: (index, pos, color, hit, total) => {
      fireworks.burstAt(simT, pos, color, 0.62);
      audio.play('star');
      sleighShout(hit >= total ? '全部星环都穿过啦！' : `星环 ${hit} / ${total}`, hit >= total ? '你是今晚最棒的雪橇驾驶员 ✦' : '');
      if (hit >= total) {
        const c = [0xffd87c, 0xff9ec4, 0x84ebff, 0x6ef5c4];
        for (let k = 0; k < 4; k += 1) fireworks.burstAt(simT + k * 0.25, pos.clone().add(new THREE.Vector3((k - 1.5) * 5, 3 + k, 0)), c[k], 0.9);
      }
    },
    onGiftLand: (pos, color) => {
      fireworks.burstAt(simT, pos, color, 0.75);
      audio.play('firework');
    },
    onLap: (lap) => sleighShout(`第 ${lap + 1} 圈`, '星环已重新点亮'),
    onSight: (name, sub, pos) => {
      sleighShout(`途经 · ${name}`, sub);
      if (pos) {
        const c = [0xffd87c, 0xff9ec4, 0x84ebff];
        for (let k = 0; k < 3; k += 1) fireworks.burstAt(simT + k * 0.2, pos.clone().add(new THREE.Vector3((k - 1) * 4, 8 + k * 1.5, 0)), c[k], 0.55);
      }
    },
    onFirework: (pos, color, power) => fireworks.burstAt(simT, pos, color, power),
    onRouteChange: (name, label) => {
      sleighShout(`航线 · ${label}`, '驯鹿们正在转向新的航线');
      document.querySelectorAll('[data-sleigh-route]').forEach((b) => b.classList.toggle('active', b.dataset.sleighRoute === name));
      const el = document.getElementById('sleigh-route');
      if (el) el.textContent = label;
      audio.play('bells');
    },
  });
  const details = createCinematicDetails(scene);
  const magicShow = createMagicShow(scene);
  const pointerMagic = createPointerMagic(scene, camera, renderer.domElement, () => camera.position.distanceTo(controls.target));
  const audio = new AudioEngine();
  const openWorld = createOpenWorldPlayer(scene, textures, {
    fireworks,
    audio,
    magicShow,
    onEvent: handleOpenWorldEvent,
  });

  // HDR Post-processing pipeline
  //   MSAA scene render → multi-mip bloom → anamorphic streaks + crepuscular rays + filmic grade (HDR)
  //   → tone-mapping / sRGB → (FXAA only when MSAA is off) → film finish (CA, vignette, grain, dither)
  const composer = new EffectComposer(renderer);
  composer.setSize(window.innerWidth, window.innerHeight);
  const scenePass = new MSAARenderPass(scene, camera, 4);
  composer.addPass(scenePass);
  const bloom = new UnrealBloomPass(new THREE.Vector2(Math.max(1, Math.floor(window.innerWidth * 0.5)), Math.max(1, Math.floor(window.innerHeight * 0.5))), 0.36, 0.52, 1.18);
  // Scrub NaN/Inf/overflow before the bloom blur: a single bad HDR pixel would otherwise smear into
  // large black squares through the mip chain (seen at the spell's impact frame).
  {
    const hp = bloom.materialHighPassFilter;
    hp.fragmentShader = hp.fragmentShader.replace(
      'vec4 texel = texture2D( tDiffuse, vUv );',
      `vec4 texel = texture2D( tDiffuse, vUv );
      if (!(texel.r >= 0.0)) texel.r = 0.0;
      if (!(texel.g >= 0.0)) texel.g = 0.0;
      if (!(texel.b >= 0.0)) texel.b = 0.0;
      texel.rgb = min(texel.rgb, vec3(24.0));`,
    );
    hp.needsUpdate = true;
  }
  composer.addPass(bloom);
  let bloomBaseStrength = bloom.strength;
  let bloomBaseThreshold = bloom.threshold;
  let streakBaseStrength = 0.28;
  let baseExposure = renderer.toneMappingExposure;
  const lens = new CinematicLensPass();
  composer.addPass(lens);
  composer.addPass(new OutputPass());
  const fxaa = new ShaderPass(FXAAShader);
  fxaa.enabled = false;
  composer.addPass(fxaa);
  const spellScreen = new SpellScreenPass();   // per-mode entrance / lens / full-map wave (off when idle)
  composer.addPass(spellScreen);
  const filmFinish = new FilmFinishPass();
  composer.addPass(filmFinish);
  function updateFXAAResolution(ratio) {
    fxaa.material.uniforms.resolution.value.set(
      1 / (window.innerWidth * ratio),
      1 / (window.innerHeight * ratio),
    );
  }
  updateFXAAResolution(initialPixelRatio);
  const starWorld = new THREE.Vector3();
  const moonWorld = new THREE.Vector3();
  function updateLensLights() {
    const ru = lens.raysUniforms;
    tree.star.getWorldPosition(starWorld);
    const starVis = projectLight(starWorld, camera, ru.uLight0.value);
    // Rays widen as the camera comes closer to the star so the shafts keep a consistent on-screen size
    const starDist = camera.position.distanceTo(starWorld);
    ru.uRadius0.value = THREE.MathUtils.clamp(3.0 / Math.max(1, starDist), 0.055, 0.26);
    ru.uIntensity0.value = starVis * (0.72 + state.pulse * (spell.isActive() ? 0.2 : 1.15));
    environment.moon.getWorldPosition(moonWorld);
    const moonVis = projectLight(moonWorld, camera, ru.uLight1.value);
    ru.uRadius1.value = THREE.MathUtils.clamp(8.5 / Math.max(1, camera.position.distanceTo(moonWorld)), 0.04, 0.18);
    ru.uIntensity1.value = moonVis * (0.42 + state.moonPulse * 1.25);
    const cu = lens.compositeUniforms;
    const lf = spell.getLens();
    if (lf) {
      // the magic circle and the impact become the light sources of the volumetric shafts
      const v0 = projectLight(lf.p0, camera, ru.uLight0.value);
      ru.uRadius0.value = THREE.MathUtils.clamp(lf.r0 / Math.max(1, camera.position.distanceTo(lf.p0)), 0.06, 0.62);
      ru.uIntensity0.value = v0 * lf.i0;
      ru.uTint0.value.setRGB(...spell.mode.lens);
      if (lf.i1 > 0.01) {
        const v1 = projectLight(lf.p1, camera, ru.uLight1.value);
        ru.uRadius1.value = THREE.MathUtils.clamp(lf.r1 / Math.max(1, camera.position.distanceTo(lf.p1)), 0.05, 0.4);
        ru.uIntensity1.value = v1 * lf.i1;
      }
      cu.uStreakStrength.value = streakBaseStrength * lf.streak;
      const atm = spell.getAtmosphere();
      cu.uContrast.value = 1.12 * atm.contrast;
      cu.uSaturation.value = 1.14 * atm.saturation;
      spellLensActive = true;
    } else if (spellLensActive) {
      spellLensActive = false;
      ru.uTint0.value.setRGB(1.0, 0.82, 0.52);
      cu.uStreakStrength.value = streakBaseStrength;
      cu.uContrast.value = 1.12;
      cu.uSaturation.value = 1.14;
    }
  }
  let spellLensActive = false;

  // Mood state
  let currentMoodIndex = 0;
  const moodTargets = {
    bg: new THREE.Color(MOOD_PRESETS.aurora.bg),
    fog: new THREE.Color(MOOD_PRESETS.aurora.fog),
    fogDensity: MOOD_PRESETS.aurora.fogDensity,
    hemiSky: new THREE.Color(MOOD_PRESETS.aurora.hemiSky),
    hemiGround: new THREE.Color(MOOD_PRESETS.aurora.hemiGround),
    hemiIntensity: MOOD_PRESETS.aurora.hemiIntensity,
    moonColor: new THREE.Color(MOOD_PRESETS.aurora.moonColor),
    moonIntensity: MOOD_PRESETS.aurora.moonIntensity,
    fillColor: new THREE.Color(MOOD_PRESETS.aurora.fillColor),
    fillIntensity: MOOD_PRESETS.aurora.fillIntensity,
    warmColor: new THREE.Color(MOOD_PRESETS.aurora.warmColor),
    warmIntensity: MOOD_PRESETS.aurora.warmIntensity,
    streakTint: new THREE.Color(MOOD_PRESETS.aurora.streakTint),
    exposure: MOOD_PRESETS.aurora.exposure,
  };

  function setMood(presetKey, announce = false) {
    const preset = MOOD_PRESETS[presetKey];
    if (!preset) return;
    currentMoodIndex = Math.max(0, MOOD_KEYS.indexOf(presetKey));
    moodTargets.bg.setHex(preset.bg);
    moodTargets.fog.setHex(preset.fog);
    moodTargets.fogDensity = preset.fogDensity;
    moodTargets.hemiSky.setHex(preset.hemiSky);
    moodTargets.hemiGround.setHex(preset.hemiGround);
    moodTargets.hemiIntensity = preset.hemiIntensity;
    moodTargets.moonColor.setHex(preset.moonColor);
    moodTargets.moonIntensity = preset.moonIntensity;
    moodTargets.fillColor.setHex(preset.fillColor);
    moodTargets.fillIntensity = preset.fillIntensity;
    moodTargets.warmColor.setHex(preset.warmColor);
    moodTargets.warmIntensity = preset.warmIntensity;
    moodTargets.streakTint.setHex(preset.streakTint);
    moodTargets.exposure = preset.exposure;
    environment.setMood(presetKey);
    document.body.dataset.mood = presetKey;
    document.querySelectorAll('[data-mood]').forEach((btn) => btn.classList.toggle('active', btn.dataset.mood === presetKey));
    sceneState.textContent = `光影氛围 · ${preset.name}`;
    if (announce) {
      setActiveMagic('mood');
      audio.play('star');
      showToast(`光影切换 · ${preset.name}`, '天空色温、极光与暖灯氛围已实时重塑。');
    }
  }

  function cycleMood() {
    const nextKey = MOOD_KEYS[(currentMoodIndex + 1) % MOOD_KEYS.length];
    setMood(nextKey, true);
  }

  const state = {
    scatter: 0, scatterTarget: 0, gathering: false,
    pulse: 0, wind: 0, windTarget: 0, expansion: 0, expansionTarget: 0,
    moonPulse: 0, sleighSignal: 0, meteorStart: -100, cameraPush: 0,
    pixelRatio: initialPixelRatio,
    motionScale: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.12 : 1,
    mouseNdcX: 0, mouseNdcY: 0,
    parallaxX: 0, parallaxY: 0,
  };
  let simT = 0;
  let paused = false;
  let accumulator = 0;
  let previousTime = performance.now();
  let introStartedAt = previousTime;
  let introProgress = 0;
  let introFinished = false;
  let letterDismissed = false;
  let setLetterBackdropMode = () => {};
  let qualityMode = 'auto';
  let qualityTier = 'ultra';
  let frameEMA = 16;
  let frameJitter = 0;
  let resCeiling = 1;
  let resCeilingUntil = 0;
  let lastQualityChange = performance.now();
  let lastAutoCheck = 0;
  let slowTierStreak = 0;
  const autoQualityLog = [];
  let cameraTransition = null;
  let lastCameraInput = 0;
  let toastTimer = 0;
  let magicFeedbackTimer = 0;
  let magicButtonTimer = 0;
  let lastWindMagic = -100;
  let lastSleighTrigger = -100;
  let lastSnowDanceTrigger = -100;
  let autoRotateUntil = -100;
  let handRotating = false;
  let autoPinch = null;
  let grabbedIndex = -1;
  let lastHudUpdate = 0;
  let framesSinceHud = 0;
  let fps = 60;
  let giftBeaconUntil = -100;
  let nextAmbientFirework = 1.8;
  let ambientFwCount = 0;
  const AMBIENT_FW_COLORS = [0xffd87c, 0xff9ec4, 0x84ebff, 0x6ef5c4, 0xd8b4ff];
  let resumeAfterGallery = false;
  let activeCameraView = 'panorama';
  let currentPhotoId = null;
  let handPhotoId = null;
  let hoveredWorldObject = null;
  const collectedGifts = new Set();

  const sceneState = document.getElementById('scene-state');
  const handCursor = document.getElementById('hand-cursor');
  const hud = document.getElementById('hud');
  const worldTooltip = document.getElementById('world-tooltip');
  const wtTag = document.getElementById('wt-tag');
  const wtTitle = document.getElementById('wt-title');
  const wtHint = document.getElementById('wt-hint');
  const clickRipplesHost = document.getElementById('click-ripples');
  const luxuryReticle = document.getElementById('luxury-reticle');

  function spawnClickRipple(clientX, clientY) {
    if (!clickRipplesHost || state.motionScale < 0.5) return;
    const ripple = document.createElement('span');
    ripple.className = 'click-ripple';
    ripple.style.left = `${clientX}px`;
    ripple.style.top = `${clientY}px`;
    clickRipplesHost.appendChild(ripple);
    setTimeout(() => ripple.remove(), 900);
  }
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const handVector = new THREE.Vector3();
  const handDirection = new THREE.Vector3();
  const tempPosition = new THREE.Vector3();
  const rotationOffset = new THREE.Vector3();
  const rotationSpherical = new THREE.Spherical();
  const photoProjection = new THREE.Vector3();
  const tooltipWorld = new THREE.Vector3();

  // ========== 首屏圣诞祝福信 ==========
  const letterOverlay = document.getElementById('letter-overlay');
  const letterEnvelope = document.getElementById('letter-envelope');
  const envelopeSparks = document.getElementById('envelope-sparks');
  const letterCard = document.getElementById('letter-card');
  const letterEnterBtn = document.getElementById('letter-enter');
  const letterWishInput = document.getElementById('letter-wish-input');
  let envelopeOpened = false;
  const letterStage = letterEnvelope?.parentElement;
  const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  const letterFxCanvas = document.getElementById('letter-fx');
  const letterFx = letterFxCanvas ? createLetterFx(letterFxCanvas, { reducedMotion: prefersReducedMotion }) : null;
  if (document.body.classList.contains('letter-open')) letterFx?.start();
  const centerOf = (el) => {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };

  function spawnEnvelopeSparks() {
    if (!envelopeSparks || state.motionScale < 0.5) return;
    const seal = letterEnvelope?.querySelector('.wax-seal');
    const rect = (seal || letterEnvelope).getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    for (let i = 0; i < 28; i += 1) {
      const spark = document.createElement('span');
      spark.className = 'env-spark';
      const angle = (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
      const dist = 62 + Math.random() * 145;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 18;
      const size = 3.5 + Math.random() * 4.5;
      spark.style.left = `${cx}px`;
      spark.style.top = `${cy}px`;
      spark.style.width = `${size.toFixed(1)}px`;
      spark.style.height = `${size.toFixed(1)}px`;
      spark.style.setProperty('--dx', `${dx.toFixed(1)}px`);
      spark.style.setProperty('--dy', `${dy.toFixed(1)}px`);
      spark.style.animationDuration = `${(0.72 + Math.random() * 0.45).toFixed(2)}s`;
      spark.style.animationDelay = `${(Math.random() * 0.08).toFixed(2)}s`;
      envelopeSparks.appendChild(spark);
      setTimeout(() => spark.remove(), 1300);
    }
  }

  function openEnvelope() {
    if (envelopeOpened) return;
    envelopeOpened = true;
    letterEnvelope.style.transform = '';
    letterStage?.classList.add('is-open');
    // Fill the two seal halves with copies of the wax medallion, then crack → split → open.
    const sealSvg = letterEnvelope.querySelector('.wax-seal svg');
    letterEnvelope.querySelectorAll('.seal-half').forEach((half) => {
      if (sealSvg && !half.firstChild) half.appendChild(sealSvg.cloneNode(true));
    });
    letterEnvelope.classList.add('cracking');
    setTimeout(() => {
      letterEnvelope.classList.add('opening');
      const seal = letterEnvelope.querySelector('.wax-seal');
      if (seal && letterFx) {
        const [sx, sy] = centerOf(seal);
        letterFx.burst(sx, sy, { count: 90, speed: 320, heartCount: 22 });
      } else {
        spawnEnvelopeSparks();
      }
    }, prefersReducedMotion ? 0 : 280);
    audio.ensure();
    if (audio.context) {
      const prev = audio.soundEnabled;
      audio.soundEnabled = true;
      audio.effects.gain.setTargetAtTime(0.55, audio.context.currentTime, 0.05);
      audio.play('star');
      if (!prev) {
        setTimeout(() => {
          if (document.getElementById('sound-toggle').getAttribute('aria-pressed') !== 'true') {
            audio.setSound(false);
          }
        }, 1200);
      }
    }
    setTimeout(() => {
      letterEnvelope.classList.add('opened');
      letterCard.classList.add('visible');
      letterCard.setAttribute('aria-hidden', 'false');
      letterEnterBtn.focus({ preventScroll: true });
    }, prefersReducedMotion ? 300 : 1250);
  }

  function enterWonderland() {
    if (letterDismissed && letterOverlay.classList.contains('dismissed')) return;
    const isFirstEntry = !letterDismissed;
    letterDismissed = true;
    if (letterFx) {
      const [bx, by] = centerOf(letterEnterBtn);
      letterFx.burst(bx, by, { count: 140, speed: 420, heartCount: 34 });
      setTimeout(() => { if (letterOverlay.classList.contains('dismissed')) letterFx.stop(); }, 1500);
    }
    letterOverlay.classList.add('dismissed');
    document.body.classList.remove('letter-open');
    setLetterBackdropMode(false);
    const pendingWish = letterWishInput?.value.trim() || '';
    if (letterWishInput) letterWishInput.value = '';
    if (isFirstEntry) {
      introStartedAt = performance.now();
      introProgress = 0;
      introFinished = false;
      state.pulse = 0.85;
      state.pulse = 0.65;
      tree.setFormation('tree');
      setTimeout(() => {
        fireworks.burstAt(simT, new THREE.Vector3(-8.2, 16.8, -10.5), 0xffd77e, 0.92);
        fireworks.burstAt(simT, new THREE.Vector3(8.5, 17.4, -11.0), 0x72f2ff, 0.92);
        audio.play('firework');
      }, 480);
      setTimeout(() => {
        fireworks.burstAt(simT, new THREE.Vector3(0, 20.5, -14.0), 0xff82ae, 1.0);
        grandArch.triggerPalace();
        if (typeof triggerSleigh === 'function') triggerSleigh();
      }, 1150);
      sceneState.textContent = '极光圣诞奇境 · 盛大启幕';
    }
    if (pendingWish) {
      setTimeout(() => triggerWishStorm(pendingWish), isFirstEntry ? 1100 : 300);
    }
  }

  function reopenLetter() {
    letterOverlay.classList.remove('dismissed');
    document.body.classList.add('letter-open');
    setLetterBackdropMode(true);
    letterFx?.start();
    letterStage?.classList.add('is-open');
    envelopeOpened = true;
    letterEnvelope.classList.add('opening', 'opened');
    letterCard.classList.add('visible');
    letterCard.setAttribute('aria-hidden', 'false');
    letterEnterBtn.focus();
  }

  letterEnvelope.addEventListener('click', openEnvelope);
  const envelopeTiltBound = true;
  if (envelopeTiltBound && letterEnvelope) {
    letterEnvelope.addEventListener('pointermove', (e) => {
      if (envelopeOpened) return;
      const rect = letterEnvelope.getBoundingClientRect();
      const px = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      const py = clamp((e.clientY - rect.top) / rect.height, 0, 1);
      const nx = (px - 0.5) * 2;
      const ny = (py - 0.5) * 2;
      letterEnvelope.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      letterEnvelope.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
      letterEnvelope.style.transform = `perspective(1200px) rotateX(${(-ny * 7).toFixed(2)}deg) rotateY(${(nx * 9).toFixed(2)}deg) translateY(-5px) scale(1.018)`;
    });
    letterEnvelope.addEventListener('pointerleave', () => {
      if (!envelopeOpened) {
        letterEnvelope.style.transform = '';
        letterEnvelope.style.setProperty('--mx', '50%');
        letterEnvelope.style.setProperty('--my', '45%');
      }
    });
  }
  letterEnvelope.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openEnvelope(); }
  });
  letterEnterBtn.addEventListener('click', enterWonderland);
  letterWishInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); enterWonderland(); }
  });
  document.getElementById('letter-toggle').addEventListener('click', reopenLetter);

  // Quick-wish suggestion chips (letter & wish modal)
  document.querySelectorAll('.wish-chips button[data-wish]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const targetId = chip.closest('.wish-chips')?.dataset.target;
      const input = targetId ? document.getElementById(targetId) : null;
      if (input) {
        input.value = chip.dataset.wish;
        input.focus();
        audio.play('ui');
      }
    });
  });

  // ========== 专属心愿放飞弹窗 ==========
  const wishModal = document.getElementById('wish-modal');
  const wishInput = document.getElementById('wish-input');
  function setWishModal(open) {
    wishModal.hidden = !open;
    if (open) {
      setSettings(false);
      setMagicDock(false);
      wishInput.focus();
    }
  }
  document.getElementById('wish-modal-toggle').addEventListener('click', () => setWishModal(wishModal.hidden));
  document.getElementById('wish-close').addEventListener('click', () => setWishModal(false));
  document.getElementById('wish-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = wishInput.value.trim() || '愿这个冬夜温柔照亮前行的路';
    wishInput.value = '';
    setWishModal(false);
    triggerWishStorm(text);
  });

  // ========== 底部弹出式 12 手势与魔法指挥面板 ==========
  const magicDock = document.getElementById('magic-dock');
  const magicDrawerToggle = document.getElementById('magic-drawer-toggle');
  const tabBasic = document.getElementById('tab-basic');
  const tabAdvanced = document.getElementById('tab-advanced');
  const panelBasic = document.getElementById('gesture-panel-basic');
  const panelAdvanced = document.getElementById('gesture-panel-advanced');
  function setMagicDock(open) {
    magicDock.hidden = !open;
    document.body.classList.toggle('magic-dock-open', open);
    magicDrawerToggle?.classList.toggle('active', open);
    magicDrawerToggle?.setAttribute('aria-expanded', String(open));
    if (open) {
      setSettings(false);
      setWishModal(false);
    }
  }
  function setDockTab(tab) {
    const isBasic = tab === 'basic';
    tabBasic.classList.toggle('active', isBasic);
    tabBasic.setAttribute('aria-selected', String(isBasic));
    tabAdvanced.classList.toggle('active', !isBasic);
    tabAdvanced.setAttribute('aria-selected', String(!isBasic));
    panelBasic.hidden = !isBasic;
    panelAdvanced.hidden = isBasic;
  }
  tabBasic.addEventListener('click', () => setDockTab('basic'));
  tabAdvanced.addEventListener('click', () => setDockTab('advanced'));
  magicDrawerToggle?.addEventListener('click', () => setMagicDock(magicDock.hidden));
  document.getElementById('dock-collapse').addEventListener('click', () => setMagicDock(false));

  // ========== 一键电影级奇境巡游（自动穿梭 5 大核心镜头） ==========
  const tourBtn = document.getElementById('tour-toggle');
  const tourStops = ['panorama', 'ferris', 'carousel', 'train', 'star'];
  let autoTourActive = false;
  let autoTourIdx = 0;
  let autoTourTimer = 0;
  function stopAutoTour() {
    if (!autoTourActive) return;
    autoTourActive = false;
    clearInterval(autoTourTimer);
    tourBtn?.classList.remove('active');
    tourBtn?.setAttribute('aria-pressed', 'false');
  }
  function startAutoTour() {
    autoTourActive = true;
    autoTourIdx = 0;
    tourBtn?.classList.add('active');
    tourBtn?.setAttribute('aria-pressed', 'true');
    setCameraView(tourStops[0]);
    showToast('已开启电影级奇境漫游', '镜头将自动巡礼全景、摩天轮、旋转木马、列车与星尖');
    autoTourTimer = setInterval(() => {
      if (!autoTourActive || paused || document.body.classList.contains('letter-open')) return;
      autoTourIdx = (autoTourIdx + 1) % tourStops.length;
      setCameraView(tourStops[autoTourIdx]);
    }, 6800);
  }
  tourBtn?.addEventListener('click', () => (autoTourActive ? stopAutoTour() : startAutoTour()));

  // ========== 30 秒同步编排「圣诞奇境盛典大秀」==========
  const grandShowBtn = document.getElementById('grand-show-toggle');
  const showStageBar = document.getElementById('show-stage-bar');
  const showStageAct = document.getElementById('show-stage-act');
  const showStageTime = document.getElementById('show-stage-time');
  const showStageFill = document.getElementById('show-stage-fill');
  const showStageStop = document.getElementById('show-stage-stop');
  let grandShowTimers = [];
  let grandShowProgressTimer = 0;
  let grandShowStartedAt = 0;
  let grandShowActive = false;
  const GRAND_SHOW_DURATION = 36000;

  function updateShowStageUi(actTitle = null) {
    if (actTitle && showStageAct) showStageAct.textContent = actTitle;
    if (!grandShowActive) return;
    const elapsed = clamp(performance.now() - grandShowStartedAt, 0, GRAND_SHOW_DURATION);
    const sec = Math.floor(elapsed / 1000);
    if (showStageTime) showStageTime.textContent = `00:${String(sec).padStart(2, '0')} / 00:36`;
    if (showStageFill) showStageFill.style.width = `${(elapsed / GRAND_SHOW_DURATION) * 100}%`;
  }

  function stopGrandShow() {
    grandShowTimers.forEach((id) => clearTimeout(id));
    grandShowTimers = [];
    clearInterval(grandShowProgressTimer);
    grandShowProgressTimer = 0;
    grandShowActive = false;
    document.body.classList.remove('grand-show-active');
    if (showStageBar) showStageBar.hidden = true;
    if (showStageFill) showStageFill.style.width = '0%';
    grandShowBtn?.classList.remove('active');
    grandShowBtn?.setAttribute('aria-pressed', 'false');
    if (activeCameraView === 'heartwall') setCameraView('panorama');
  }
  function startGrandShow(fromGesture = false) {
    if (grandShowActive) { stopGrandShow(); return; }
    stopAutoTour();
    setMagicDock(false);
    setSettings(false);
    if (!document.getElementById('gallery').hidden) gallery.close();
    grandShowActive = true;
    grandShowStartedAt = performance.now();
    document.body.classList.add('grand-show-active');
    if (showStageBar) showStageBar.hidden = false;
    updateShowStageUi('第一幕 · 极光城堡与圣诞雪橇启幕');
    grandShowProgressTimer = setInterval(() => updateShowStageUi(), 160);
    grandShowBtn?.classList.add('active');
    grandShowBtn?.setAttribute('aria-pressed', 'true');
    const cue = (ms, fn) => { grandShowTimers.push(setTimeout(() => { if (grandShowActive) fn(); }, ms)); };

    // 0s: Opening Castle Ignite + Aurora Sweep + Sleigh Flyby + Dual Fireworks
    setCameraView('panorama');
    setMood('aurora');
    grandArch.triggerPalace();
    if (typeof triggerSleigh === 'function') triggerSleigh();
    fireworks.burstAt(simT, new THREE.Vector3(-9, 17, -12), 0xffd77e, 1.0);
    fireworks.burstAt(simT, new THREE.Vector3(9, 17.5, -12), 0x72f2ff, 1.0);
    audio.play('firework');
    showToast(
      fromGesture ? '大拇指点赞 · 盛典大秀启幕' : '圣诞奇境盛典大秀启幕',
      '36 秒五幕同步演绎：极光城堡 → 三臂星河 → 3D 照片爱心墙 → 双螺旋 → 礼花终章',
      4600,
    );

    // 5.5s: 3-Arm Rotating Spiral Galaxy + Rose Bluehour
    cue(5500, () => {
      updateShowStageUi('第二幕 · 三臂银河星漩');
      triggerScatter();
      setMood('bluehour');
      fireworks.burstAt(simT, new THREE.Vector3(-6, 18.5, -14), 0xff8ec4, 0.95);
      fireworks.burstAt(simT, new THREE.Vector3(6, 19.5, -14), 0x84ebff, 1.0);
    });

    // 11.5s: CENTERPIECE — 3D Rose-Gold Photo Heart Wall + Beating Star Heart + Symmetric Fireworks!
    cue(11500, () => {
      updateShowStageUi('第三幕 · 3D 照片玫瑰金爱心墙');
      setMood('bluehour');
      setCameraView('heartwall');
      tree.setFormation('heart');
      state.pulse = 1;
      environment.trigger('finale', simT);
      expansion.trigger('ferris');
      expansion.trigger('carousel');
      fireworks.burstAt(simT, new THREE.Vector3(-8.5, 13.5, 2), 0xff7eb6, 1.05);
      fireworks.burstAt(simT, new THREE.Vector3(8.5, 13.5, 2), 0xffd478, 1.05);
      audio.play('firework');
      showToast('第三幕 · 3D 照片爱心墙', '全部珍藏照片化作立体跳动玫瑰金爱心，点击任意照片可高清放大', 4200);
    });
    cue(15200, () => {
      fireworks.burstAt(simT, new THREE.Vector3(-10, 16, -6), 0xffa8d4, 0.95);
      fireworks.burstAt(simT, new THREE.Vector3(10, 16, -6), 0x88f0ff, 0.95);
      state.pulse = 0.85;
    });

    // 21s: Aurora Double-Helix Starlight Tower + 12 Wish Lanterns
    cue(21000, () => {
      updateShowStageUi('第四幕 · 极光双螺旋与万愿天灯');
      setCameraView('panorama');
      setMood('aurora');
      triggerWishStorm();
    });

    // 28s: Grand Finale — Neon Party Tree + 5-Burst Castle Fireworks Symphony
    cue(28000, () => {
      updateShowStageUi('终章 · 城堡礼花交响与霓虹派对');
      triggerPartyMode();
      grandArch.triggerPalace();
      fireworks.burstAt(simT, new THREE.Vector3(-11, 20.5, -26), 0xffd77e, 1.05);
      fireworks.burstAt(simT, new THREE.Vector3(11, 20.5, -26), 0x72f0ff, 1.05);
      fireworks.burstAt(simT, new THREE.Vector3(0, 24.5, -30), 0xff82b0, 1.15);
    });
    cue(31200, () => {
      fireworks.burstAt(simT, new THREE.Vector3(-7, 22, -24), 0x6ef5c4, 1.0);
      fireworks.burstAt(simT, new THREE.Vector3(7, 22, -24), 0xffd87c, 1.0);
      state.pulse = 1;
    });

    // 36s: Graceful wrap-up
    cue(36000, () => {
      stopGrandShow();
      showToast('盛典大秀圆满落幕', '比出大拇指点赞可再次开启大秀，或点击「爱心墙」随时重温 3D 照片爱心');
    });
  }
  grandShowBtn?.addEventListener('click', () => startGrandShow(false));
  showStageStop?.addEventListener('click', stopGrandShow);

  // ========== 浏览器实时拖放 / 导入 .glb 3D 模型与 .hdr 环境光 ==========
  const assetInput = document.getElementById('asset-import-input');
  document.getElementById('asset-import-btn')?.addEventListener('click', () => assetInput?.click());
  assetInput?.addEventListener('change', (e) => {
    Array.from(e.target.files || []).forEach((f) => assetPipeline.loadLocalFile(f));
    assetInput.value = '';
  });
  window.addEventListener('dragover', (e) => { e.preventDefault(); });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    Array.from(e.dataTransfer?.files || []).forEach((f) => {
      if (/\.(glb|gltf|hdr)$/i.test(f.name)) assetPipeline.loadLocalFile(f);
    });
  });
  renderer.domElement.addEventListener('pointerdown', stopAutoTour);

  // ========== 底部互动探索提示条（可点击“试一下”直接触发 + 翻页切换） ==========
  const quickHintBar = document.getElementById('quick-hint-bar');
  const quickHintStep = document.getElementById('quick-hint-step');
  const quickHintText = document.getElementById('quick-hint-text');
  const quickHintAction = document.getElementById('quick-hint-action');
  const quickHintNext = document.getElementById('quick-hint-next');
  const quickHintClose = document.getElementById('quick-hint-close');
  const quickHints = [
    {
      text: '点击夜空绽放五彩礼花，长按画布可聚拢星尘蓄力绽放',
      label: '放烟花',
      run: () => triggerFireworks(),
    },
    {
      text: '圣诞树可一键变形：按 1 化作旋转星河，按 2 重聚成树',
      label: '化星河',
      run: () => (tree.getFormation() === 'galaxy' ? triggerGather() : triggerScatter()),
    },
    {
      text: '按 P 或双手合十，3600 颗星辰将化作悬浮 3D 跳动爱心',
      label: '变爱心',
      run: () => (tree.getFormation() === 'heart' ? triggerGather() : triggerPrayerBlessing()),
    },
    {
      text: '按 9 编织极光双螺旋许愿光塔并放飞十二盏天灯',
      label: '双螺旋',
      run: () => (tree.getFormation() === 'helix' ? triggerGather() : triggerWishStorm()),
    },
    {
      text: '点击城堡、摩天轮、列车与小雪狐皆有专属光影互动',
      label: '看画廊',
      run: () => setCameraView('photos'),
    },
  ];
  let quickHintIdx = 0;
  function renderQuickHint(index, animate = false) {
    if (!quickHintText || !quickHintAction) return;
    const safeIdx = ((index % quickHints.length) + quickHints.length) % quickHints.length;
    const item = quickHints[safeIdx];
    const apply = () => {
      if (quickHintStep) quickHintStep.textContent = `0${safeIdx + 1}/0${quickHints.length}`;
      quickHintText.textContent = item.text;
      quickHintAction.textContent = item.label;
    };
    if (animate) {
      quickHintText.classList.add('swapping');
      setTimeout(() => {
        apply();
        quickHintText.classList.remove('swapping');
      }, 200);
    } else {
      apply();
    }
  }
  renderQuickHint(0);
  const quickHintTimer = setInterval(() => {
    if (!quickHintBar || quickHintBar.hidden || document.body.classList.contains('letter-open')) return;
    quickHintIdx = (quickHintIdx + 1) % quickHints.length;
    renderQuickHint(quickHintIdx, true);
  }, 7500);
  quickHintAction?.addEventListener('click', () => {
    quickHints[quickHintIdx % quickHints.length]?.run();
  });
  quickHintNext?.addEventListener('click', () => {
    quickHintIdx = (quickHintIdx + 1) % quickHints.length;
    renderQuickHint(quickHintIdx, true);
    audio.play('ui');
  });
  quickHintClose?.addEventListener('click', () => {
    if (quickHintBar) quickHintBar.hidden = true;
    clearInterval(quickHintTimer);
  });

  const meteorGroup = new THREE.Group();
  const meteors = [];
  const meteorMaterial = new THREE.LineBasicMaterial({ color: 0xffdf91, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending });
  for (let i = 0; i < 30; i += 1) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const line = new THREE.Line(geometry, meteorMaterial);
    line.visible = false;
    line.userData.offset = hash01(i, 40) * 2.2;
    line.userData.x = -35 + hash01(i, 41) * 70;
    line.userData.y = 24 + hash01(i, 42) * 20;
    line.userData.z = -25 - hash01(i, 43) * 30;
    meteorGroup.add(line);
    meteors.push(line);
  }
  scene.add(meteorGroup);

  const giftBeacon = new THREE.Group();
  const beaconRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.72, 40),
    new THREE.MeshBasicMaterial({ color: 0xffd77e, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
  );
  beaconRing.rotation.x = -Math.PI / 2;
  const beaconStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color: 0xffe6a8 }));
  beaconStar.position.y = 0.55;
  giftBeacon.add(beaconRing, beaconStar);
  giftBeacon.visible = false;
  scene.add(giftBeacon);

  function showToast(title, message, duration = 3200) {
    // Prevent top-center collision between toast and magic title announcement
    document.getElementById('magic-announcement')?.classList.remove('visible');
    const toast = document.getElementById('toast');
    toast.querySelector('strong').textContent = title;
    toast.querySelector('p').textContent = message;
    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('visible'), duration);
  }

  function updatePhotoGestureGuide() {
    const guide = document.getElementById('photo-gesture-guide');
    const cameraActive = document.getElementById('camera-panel').classList.contains('active');
    const galleryHidden = document.getElementById('gallery').hidden;
    const viewerOpen = !document.getElementById('photo-viewer').hidden;
    const photoWallActive = activeCameraView === 'photos' && galleryHidden;
    document.getElementById('photo-browse-controls').hidden = !photoWallActive;
    guide.hidden = !cameraActive || (!photoWallActive && !viewerOpen);
    guide.classList.toggle('over-gallery', viewerOpen);
    if (viewerOpen) {
      guide.querySelector('strong').textContent = '左右挥手切图 · ✌️下一张 · 👍上一张';
      guide.querySelector('small').textContent = '🤟自动放映 · 松开OK关闭 · 张掌返回圣诞树';
    } else {
      guide.querySelector('strong').textContent = '左右挥手切图 · ✌️下一张 · 👍上一张';
      guide.querySelector('small').textContent = '移动手掌选定 · 👌OK再松开看大图 · 张掌返回全景';
    }
    if (cameraActive) document.getElementById('camera-status').textContent = photoWallActive || viewerOpen ? '照片手势已开启' : '12 种手势已开启';
  }

  let photoWall;
  const gallery = createGallery({
    onCapture: capturePostcard,
    onItemsChange(items) { photoWall?.setItems(items); sleighRide.setPhotos(items); spell.setPhotos(items); if (activeCameraView === 'photos') updatePhotoWallHud(); },
    onOpen() {
      resumeAfterGallery = !paused;
      paused = true;
      worldTooltip.hidden = true;
      updatePhotoGestureGuide();
    },
    onClose() {
      if (resumeAfterGallery) {
        paused = false;
        previousTime = performance.now();
      }
      resumeAfterGallery = false;
      updatePhotoGestureGuide();
    },
    onViewerChange: updatePhotoGestureGuide,
    onReturnToTree(lastId) {
      if (lastId && activeCameraView === 'photos') {
        currentPhotoId = lastId;
        photoWall.setSelected(lastId);
        updatePhotoWallHud();
      }
    },
  });
  sleighRide.setPhotos(gallery.getItems());
  spell.setPhotos(gallery.getItems(), { anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
  setTimeout(() => warmSpell(), 5000);   // compile the chosen ultimate in the background after load
  photoWall = createTreePhotos(scene, gallery.getItems(), {
    textures,
    maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
    onTextureLoad() { if (paused) draw(simT, true); },
  });

  function moveCameraToView(view) {
    cameraTransition = {
      start: performance.now(),
      fromPosition: camera.position.clone(),
      fromTarget: controls.target.clone(),
      toPosition: view.position.clone(),
      toTarget: view.target.clone(),
    };
    lastCameraInput = simT;
  }

  function updatePhotoWallHud() {
    const ids = photoWall.getVisibleIds();
    const idx = Math.max(0, ids.indexOf(currentPhotoId));
    const item = gallery.getItems().find((photo) => photo.id === currentPhotoId) || gallery.getItems()[0];
    const idxEl = document.getElementById('photo-wall-index');
    const titleEl = document.getElementById('photo-wall-title');
    const descEl = document.getElementById('photo-wall-desc');
    const dotsEl = document.getElementById('photo-wall-dots');
    if (idxEl) idxEl.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(Math.max(1, ids.length)).padStart(2, '0')}`;
    if (titleEl) titleEl.textContent = item?.title || '冬日记忆';
    if (descEl) descEl.textContent = item?.description || '';
    if (dotsEl) {
      dotsEl.replaceChildren();
      ids.forEach((id, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = id === currentPhotoId ? 'active' : '';
        dot.setAttribute('aria-label', `切换到第 ${i + 1} 张树上照片`);
        dot.addEventListener('click', () => focusPhoto(id, false));
        dotsEl.append(dot);
      });
    }
  }

  function focusPhoto(id, fromGesture = false) {
    const frame = photoWall.getFrame(id);
    if (!frame) return;
    currentPhotoId = id;
    handPhotoId = null;
    photoWall.setSelected(id);
    photoWall.setHovered(null);
    moveCameraToView(photoWall.getCameraView(camera, id));
    const item = gallery.getItems().find((photo) => photo.id === id);
    sceneState.textContent = `${fromGesture ? '挥手切换' : '照片'} · ${item?.title || '冬日记忆'}`;
    setActiveMagic('photo', frame.position);
    fireworks.burstAt(simT, frame.position, 0xffd77e, 0.22);
    updatePhotoWallHud();
    audio.play('star');
  }

  function browsePhotos(direction, fromGesture = false) {
    const viewerOpen = !document.getElementById('photo-viewer').hidden;
    if (viewerOpen) {
      gallery.stepViewer(direction);
      const item = gallery.getCurrentItem();
      currentPhotoId = item?.id || currentPhotoId;
      sceneState.textContent = `${fromGesture ? '挥手翻页' : '照片翻页'} · ${item?.title || '冬日记忆'}`;
      if (fromGesture) audio.play('star');
      return;
    }
    if (activeCameraView !== 'photos' || !document.getElementById('gallery').hidden) {
      // In panorama mode, swiping hand summons Santa's Sleigh!
      if (fromGesture) triggerSleigh();
      return;
    }
    const ids = photoWall.getVisibleIds();
    if (!ids.length) return;
    const index = Math.max(0, ids.indexOf(currentPhotoId));
    focusPhoto(ids[(index + direction + ids.length) % ids.length], fromGesture);
  }

  function revealPhotos(fromGesture = false) {
    if (activeCameraView === 'photos' || !document.getElementById('photo-viewer').hidden) {
      browsePhotos(1, fromGesture);
      return;
    }
    if (!document.getElementById('gallery').hidden) gallery.close();
    setCameraView('photos');
    const frame = photoWall.getFrame(currentPhotoId);
    if (frame) setActiveMagic('photo', frame.position);
    sceneState.textContent = fromGesture ? '剪刀手开启 · 树上照片墙' : '镜头 · 树上的立体照片墙';
    if (fromGesture) showToast('照片墙已经开启', '移动手掌选定，单指旋转视角，比 OK 再松开打开照片。');
  }

  function openGesturePhoto() {
    if (!document.getElementById('photo-viewer').hidden) {
      const returningToGrid = !document.getElementById('gallery').hidden;
      gallery.closeViewer();
      sceneState.textContent = returningToGrid ? 'OK 松开 · 冬日摄影集' : 'OK 松开 · 树上照片墙';
      return true;
    }
    const galleryHidden = document.getElementById('gallery').hidden;
    if (!galleryHidden) return false;
    if (activeCameraView !== 'photos' && !handPhotoId) return false;
    const id = handPhotoId || currentPhotoId || photoWall.getVisibleIds()[0];
    const frame = photoWall.getFrame(id);
    if (!frame) return true;
    currentPhotoId = id;
    photoWall.setSelected(id);
    fireworks.burstAt(simT, frame.position, 0xffd37a, 0.34);
    setActiveMagic('photo', frame.position);
    audio.play('star');
    sceneState.textContent = 'OK 松开 · 珍藏冬日记忆';
    gallery.openPhotoById(id);
    return true;
  }

  function handlePhotoFist() {
    if (!document.getElementById('photo-viewer').hidden) {
      gallery.closeViewer();
      sceneState.textContent = '张掌返回 · 回到圣诞树';
      return true;
    }
    if (!document.getElementById('gallery').hidden) {
      gallery.close();
      sceneState.textContent = '张掌返回 · 冬日记忆已收好';
      return true;
    }
    if (activeCameraView === 'photos' || activeCameraView === 'heartwall') {
      setCameraView('panorama');
      sceneState.textContent = '张掌返回 · 奇境全景';
      return true;
    }
    return false;
  }

  function updateHandPhotoTarget(data) {
    handCursor.dataset.target = '';
    const galleryHidden = document.getElementById('gallery').hidden;
    const allowPick = galleryHidden && (activeCameraView === 'photos' || activeCameraView === 'heartwall' || activeCameraView === 'panorama');
    if (!data || !allowPick) {
      handPhotoId = null;
      if (!data) photoWall.setHovered(null);
      return;
    }
    let closest = null;
    let closestDistance = activeCameraView === 'photos' ? 0.24 : activeCameraView === 'heartwall' ? 0.16 : 0.11;
    photoWall.frames.forEach((frame) => {
      if (!frame.visible) return;
      photoProjection.copy(frame.position).project(camera);
      if (photoProjection.z > 1) return;
      const x = (photoProjection.x + 1) / 2;
      const y = (1 - photoProjection.y) / 2;
      const distance = Math.hypot(x - data.x, y - data.y);
      if (distance < closestDistance) {
        closestDistance = distance;
        closest = frame.userData.photoId;
      }
    });
    handPhotoId = closest;
    photoWall.setHovered(closest);
    if (closest) {
      handCursor.dataset.target = 'photo';
      const item = gallery.getItems().find((photo) => photo.id === closest);
      sceneState.textContent = `手掌选定 · ${item?.title || '冬日记忆'}`;
    }
  }

  function updateGiftQuest() {
    const count = collectedGifts.size;
    document.getElementById('gift-count').textContent = `${count} / 5`;
    const hubGift = document.getElementById('hub-gift-count');
    if (hubGift) hubGift.textContent = `${count}/5`;
    document.getElementById('settings-toggle')?.classList.toggle('gift-complete', count >= 5);
    document.getElementById('gift-progress').style.width = `${count * 20}%`;
    document.querySelectorAll('#gift-pips i').forEach((pip, idx) => pip.classList.toggle('found', idx < count));
    document.querySelector('.gift-quest').classList.toggle('complete', count >= 5);
    document.getElementById('gift-locate').querySelector('span').textContent = count >= 5 ? '庆典烟花' : '寻礼';
  }

  function collectGift(index) {
    if (collectedGifts.has(index)) {
      showToast('这份心愿已经点亮', '再找找其他礼物，继续你的冬日任务。');
      return;
    }
    if (collectedGifts.size >= 5) {
      showToast('五份心愿已经集齐', '树下的每一份礼物，都因你多了一份光。');
      return;
    }
    collectedGifts.add(index);
    giftBeacon.visible = false;
    updateGiftQuest();
    if (collectedGifts.size >= 5) {
      sceneState.textContent = '五份心愿全部苏醒';
      triggerFireworks();
      showToast('五份心愿都属于你', '圣诞树用整片璀璨的夜空，回应你的善意。', 4800);
    } else {
      sceneState.textContent = `发现第 ${collectedGifts.size} 份心愿`;
      showToast(`发现第 ${collectedGifts.size} 份心愿`, '礼物已经打开，继续追随金色的微光。');
    }
  }

  function locateGift() {
    if (collectedGifts.size >= 5) {
      triggerFireworks();
      return;
    }
    const index = tree.gifts.findIndex((gift, giftIndex) => !collectedGifts.has(giftIndex));
    const gift = tree.gifts[Math.max(0, index)];
    giftBeacon.position.copy(gift.position).add(new THREE.Vector3(0, gift.userData.height + 0.5, 0));
    giftBeacon.visible = true;
    giftBeaconUntil = simT + 8;
    setActiveMagic('guide', giftBeacon.position);
    setCameraView('gifts');
    showToast('追随金色信标', '下一份尚未发现的心愿，正在树下发光。');
  }

  function capturePostcard() {
    draw(simT, true);
    const source = renderer.domElement;
    const aspect = source.width / source.height;
    const output = document.createElement('canvas');
    output.width = aspect < 0.8 ? 1080 : 1600;
    output.height = Math.round(output.width / aspect);
    const context = output.getContext('2d');
    context.drawImage(source, 0, 0, output.width, output.height);
    const unit = output.width / 1600;
    const bottom = context.createLinearGradient(0, output.height * 0.58, 0, output.height);
    bottom.addColorStop(0, 'rgba(4,12,22,0)');
    bottom.addColorStop(1, 'rgba(4,12,22,.88)');
    context.fillStyle = bottom;
    context.fillRect(0, output.height * 0.55, output.width, output.height * 0.45);
    context.fillStyle = '#e8c66d';
    context.font = `${Math.round(15 * unit)}px Manrope, sans-serif`;
    context.letterSpacing = `${Math.round(5 * unit)}px`;
    context.fillText('北极 · 北纬 90°', 70 * unit, 82 * unit);
    context.fillStyle = '#f3f0df';
    context.font = `500 ${Math.round(82 * unit)}px "Wonderland Serif", serif`;
    context.fillText('圣诞', 70 * unit, output.height - 130 * unit);
    context.fillStyle = '#e8c66d';
    context.font = `500 ${Math.round(86 * unit)}px "Wonderland Serif", serif`;
    context.fillText('奇境', 70 * unit, output.height - 58 * unit);
    return output.toDataURL('image/jpeg', 0.92);
  }

  updateGiftQuest();

  const MAGIC_FEEDBACK = {
    scatter: { kicker: '张开手掌 · 星树解构', title: '星河绽放', subtitle: '让整棵圣诞树，化作你掌心外的宇宙', color: '#f5cf78', rgb: '245, 207, 120', push: 3.5 },
    gather: { kicker: '握紧拳头 · 星光回漩', title: '万星归树', subtitle: '每一次收拢，都让心愿更加明亮', color: '#9deaff', rgb: '157, 234, 255', push: -2 },
    pinch: { kicker: '捏合移动 · 水晶共鸣', title: '摘星入掌心', subtitle: '移动手指，让这颗星光跟随你', color: '#a9e8ff', rgb: '169, 232, 255', push: 1 },
    release: { kicker: '松开捏合 · 星光自由', title: '星尘回响', subtitle: '被触碰过的光，会留下温柔的涟漪', color: '#d4c2ff', rgb: '212, 194, 255', push: 0.6 },
    wind: { kicker: '移动手掌 · 风之指挥', title: '风随心动', subtitle: '雪浪、光带与极光，正在追随你的方向', color: '#85e5f2', rgb: '133, 229, 242', push: 1.5 },
    fireworks: { kicker: '张开双手 · 金色庆典', title: '圣诞终章', subtitle: '这一整片天空，都为你的心愿而亮', color: '#ffd080', rgb: '255, 208, 128', push: 5 },
    meteor: { kicker: '点亮星尖 · 北极来信', title: '流星赴约', subtitle: '把心愿交给划过冬夜的第一颗流星', color: '#ffe5a1', rgb: '255, 229, 161', push: 3.5 },
    moon: { kicker: '触碰月亮 · 月雪共鸣', title: '月光许愿', subtitle: '月亮听见了你，落雪也开始回应', color: '#c8dcff', rgb: '200, 220, 255', push: 1.5 },
    snow: { kicker: '长按张掌 / 双击雪原', title: '月光雪舞', subtitle: '让千万片雪花，为奇境跳一支圆舞曲', color: '#c5edff', rgb: '197, 237, 255', push: 2 },
    gift: { kicker: '开启心愿礼物', title: '心意已苏醒', subtitle: '树下的微光，因你的发现有了名字', color: '#ffd184', rgb: '255, 209, 132', push: 0.5 },
    lantern: { kicker: '点亮一盏许愿灯', title: '心愿被听见', subtitle: '暖光升起，把未说完的话寄往远方', color: '#ffcd82', rgb: '255, 205, 130', push: 0.5 },
    photo: { kicker: '树上照片墙 · 冬日记忆', title: '光影重温', subtitle: '每一段被收藏的时光，都仍在发光', color: '#f4d99a', rgb: '244, 217, 154', push: 0 },
    sleigh: { kicker: '挥手致意 · 北极来信', title: '雪橇启程', subtitle: '向远方挥挥手，圣诞老人正穿过星河', color: '#ffdb94', rgb: '255, 219, 148', push: 2 },
    rotate: { kicker: '单指旋转 · 环绕奇境', title: '视角由你转动', subtitle: '伸出食指上下左右移动，亲手寻找最美的角度', color: '#c9bbff', rgb: '201, 187, 255', push: 1 },
    wish: { kicker: '三指召唤 · 万愿灯潮', title: '万愿升空', subtitle: '十二盏心愿灯，把冬夜的祝福带向星空', color: '#ffca82', rgb: '255, 202, 130', push: 3 },
    guide: { kicker: '点赞召唤 · 心愿信标', title: '心意在这里', subtitle: '追随金色信标，发现下一份尚未开启的礼物', color: '#ffda8c', rgb: '255, 218, 140', push: 0 },
    party: { kicker: '摇滚手势 · 极地派对', title: '列车狂欢夜', subtitle: '极地蒸汽列车鸣笛加速，摩天轮与雪人一同起舞', color: '#ffd278', rgb: '255, 210, 120', push: 3.2 },
    mood: { kicker: 'OK 手势 · 时辰流转', title: '冬夜光影变幻', subtitle: '整片极地夜空与雪原正在为你换上新色温', color: '#9ee8ff', rgb: '158, 232, 255', push: 1.2 },
    prayer: { kicker: '双手合十 · 圣光祈福', title: '平安喜乐', subtitle: '金粉圣光降临圣诞树，愿你所有心愿皆成真', color: '#ffe6a3', rgb: '255, 230, 163', push: 4.5 },
    gazebo: { kicker: '极光冰晶许愿亭 · 星盘共鸣', title: '冰晶回响', subtitle: '悬浮星盘在镜面冰湖上空共鸣，写下你的圣诞心愿吧', color: '#8eeeff', rgb: '142, 238, 255', push: 1.5 },
  };

  let treeShowHoldUntil = 0;
  function setActiveMagic(name, origin = null, customSubtitle = null) {
    treeShowHoldUntil = simT + 25;
    const config = MAGIC_FEEDBACK[name];
    if (!config) return;
    document.getElementById('toast').classList.remove('visible');
    clearTimeout(toastTimer);
    magicShow.cast(name === 'party' || name === 'prayer' ? 'fireworks' : name === 'mood' ? 'aurora' : name, simT, origin);
    state.cameraPush = config.push;
    document.querySelectorAll('[data-magic]').forEach((button) => {
      button.classList.toggle('active', button.dataset.magic === name);
    });
    const announcement = document.getElementById('magic-announcement');
    const flash = document.getElementById('magic-flash');
    document.getElementById('magic-kicker').textContent = config.kicker;
    document.getElementById('magic-title').textContent = config.title;
    document.getElementById('magic-subtitle').textContent = customSubtitle || config.subtitle;
    announcement.style.setProperty('--magic-color', config.color);
    flash.style.setProperty('--magic-rgb', config.rgb);
    announcement.classList.toggle('reduced', state.motionScale < 1);
    flash.classList.toggle('reduced', state.motionScale < 1);
    announcement.classList.remove('visible');
    flash.classList.remove('visible');
    void announcement.offsetWidth;
    announcement.classList.add('visible');
    flash.classList.add('visible');
    document.body.classList.add('magic-casting');
    clearTimeout(magicFeedbackTimer);
    clearTimeout(magicButtonTimer);
    magicFeedbackTimer = setTimeout(() => {
      announcement.classList.remove('visible');
      flash.classList.remove('visible');
      document.body.classList.remove('magic-casting');
    }, 2800);
    magicButtonTimer = setTimeout(() => {
      document.querySelectorAll('[data-magic].active').forEach((button) => button.classList.remove('active'));
    }, 1700);
  }

  function triggerScatter() {
    state.scatterTarget = 1;
    state.gathering = false;
    tree.setFormation('galaxy');
    state.pulse = Math.max(state.pulse, 0.78);
    sceneState.textContent = '形态变幻 · 三臂旋转星河星云';
    setActiveMagic('scatter');
    audio.play('scatter');
  }

  function triggerGather() {
    state.scatterTarget = 0;
    state.gathering = true;
    tree.setFormation('tree');
    state.pulse = Math.max(state.pulse, 0.72);
    sceneState.textContent = '形态归位 · 万星重聚圣诞树';
    setActiveMagic('gather');
    audio.play('gather');
  }

  function triggerFireworks() {
    fireworks.spectacle(simT);
    environment.trigger('finale', simT);
    state.pulse = 1;
    state.sleighSignal = 1;
    sceneState.textContent = '整片天空正在庆祝';
    setActiveMagic('fireworks');
    audio.play('firework');
  }

  function triggerPartyMode() {
    state.scatterTarget = 0;
    tree.setFormation('party');
    landmarks.triggerParty();
    expansion.trigger('ferris');
    expansion.trigger('carousel');
    fireworks.spectacle(simT);
    state.pulse = 1;
    sceneState.textContent = '极地列车派对模式已开启';
    setActiveMagic('party');
    audio.play('firework');
  }

  function triggerPrayerBlessing() {
    state.scatterTarget = 1;
    tree.setFormation('heart');
    details.triggerWish(simT);
    fireworks.spectacle(simT);
    environment.trigger('finale', simT);
    landmarks.triggerParty();
    state.pulse = 1;
    state.meteorStart = simT;
    sceneState.textContent = '圣光降临 · 万愿平安喜乐';
    setActiveMagic('prayer');
    audio.play('star');
  }

  function triggerMeteors() {
    state.meteorStart = simT;
    state.pulse = Math.max(state.pulse, 0.8);
    setActiveMagic('meteor');
    audio.play('star');
  }

  function triggerSnowDance() {
    if (simT - lastSnowDanceTrigger < 0.5) return;
    lastSnowDanceTrigger = simT;
    environment.trigger('snow', simT);
    state.moonPulse = 1;
    state.pulse = Math.max(state.pulse, 0.55);
    sceneState.textContent = '千万片雪花正在月光下起舞';
    setActiveMagic('snow');
    audio.play('wind');
  }

  function triggerSleigh() {
    if (simT - lastSleighTrigger < 4) return;
    lastSleighTrigger = simT;
    state.sleighSignal = 1;
    sceneState.textContent = '圣诞雪橇正穿过星河';
    setActiveMagic('sleigh');
    audio.play('wind');
  }

  function rotateCamera(deltaX, deltaY = 0, fromGesture = false) {
    if (!document.getElementById('gallery').hidden) return;
    cameraTransition = null;
    controls.autoRotate = false;
    lastCameraInput = simT;
    rotationOffset.copy(camera.position).sub(controls.target);
    rotationSpherical.setFromVector3(rotationOffset);
    rotationSpherical.theta += clamp(deltaX, -0.12, 0.12) * 8;
    rotationSpherical.phi = clamp(
      rotationSpherical.phi + clamp(deltaY, -0.12, 0.12) * 6,
      controls.minPolarAngle,
      controls.maxPolarAngle,
    );
    rotationOffset.setFromSpherical(rotationSpherical);
    camera.position.copy(controls.target).add(rotationOffset);
    controls.update();
    if (fromGesture) sceneState.textContent = '单指旋转 · 正在环绕奇境';
  }

  function startHandRotation() {
    handRotating = true;
    autoRotateUntil = -100;
    cameraTransition = null;
    sceneState.textContent = '单指旋转 · 移动食指环绕镜头';
    setActiveMagic('rotate');
  }

  function triggerRotateTour() {
    handRotating = false;
    autoRotateUntil = simT + 8;
    cameraTransition = null;
    sceneState.textContent = '旋转巡游 · 八秒环绕奇境';
    setActiveMagic('rotate');
    audio.play('wind');
  }

  function triggerWishStorm(customWish = null) {
    state.scatterTarget = 1;
    tree.setFormation('helix');
    details.triggerWish(simT);
    environment.trigger('finale', simT);
    details.lanterns.forEach((lantern, index) => {
      if (index % 2 === 0) fireworks.burstAt(simT, lantern.position, index % 4 === 0 ? 0xffd37a : 0xffa88c, 0.34);
    });
    state.pulse = Math.max(state.pulse, 0.85);
    sceneState.textContent = customWish ? `心愿升空 · ${customWish}` : '十二盏心愿灯正在飞向星空';
    setActiveMagic('wish', null, customWish ? `「${customWish}」` : null);
    audio.play('firework');
  }

  function handToWorld(x, y, target = handVector) {
    handDirection.set(x * 2 - 1, -(y * 2 - 1), 0.45).unproject(camera).sub(camera.position).normalize();
    target.copy(camera.position).addScaledVector(handDirection, camera.position.distanceTo(controls.target));
    target.y = clamp(target.y, 1.2, 13.5);
    return target;
  }

  function nearestFloating(x = 0.5, y = 0.5) {
    let best = -1;
    let bestDistance = 0.42;
    tree.floating.forEach((object, index) => {
      tempPosition.copy(object.position).project(camera);
      const dx = (tempPosition.x + 1) / 2 - x;
      const dy = (1 - tempPosition.y) / 2 - y;
      const distance = Math.hypot(dx, dy);
      if (distance < bestDistance) { bestDistance = distance; best = index; }
    });
    return best;
  }

  function startPinch(x, y) {
    if (grabbedIndex >= 0) return;
    const index = nearestFloating(x, y);
    if (index < 0) {
      showToast('试着靠近一束浮动星光', '在水晶、星星或装饰球附近捏合，就能将它摘下。');
      return;
    }
    grabbedIndex = index;
    tree.grab(index, handToWorld(x, y));
    audio.play('pinch');
    setActiveMagic('pinch', tree.floating[index].position);
    sceneState.textContent = '水晶已落在你的掌心';
  }

  function endPinch() {
    if (grabbedIndex < 0) return;
    const object = tree.floating[grabbedIndex];
    tree.release(grabbedIndex);
    fireworks.burstAt(simT, object.position, 0x9edff0, 0.35);
    setActiveMagic('release', object.position);
    grabbedIndex = -1;
    sceneState.textContent = '星光已经轻轻释放';
  }

  function isPhotoGestureMode() {
    return activeCameraView === 'photos'
      || !document.getElementById('gallery').hidden
      || !document.getElementById('photo-viewer').hidden;
  }

  const gesture = new GestureController({
    onStatus(status, text) {
      const dot = document.getElementById('camera-dot');
      dot.className = `camera-status-dot ${status === 'active' ? 'active' : status === 'error' ? 'error' : ''}`;
      document.getElementById('camera-status').textContent = text;
      const enable = document.getElementById('camera-enable');
      const active = status === 'active';
      const camPanel = document.getElementById('camera-panel');
      camPanel.classList.toggle('active', active);
      camPanel.classList.toggle('error', status === 'error');
      camPanel.classList.toggle('loading', status === 'loading');
      enable.hidden = active;
      document.getElementById('camera-close').hidden = !active;
      document.getElementById('camera-placeholder').hidden = active || status === 'loading';
      enable.disabled = status === 'loading';
      enable.querySelector('span').textContent = status === 'loading' ? '初始化手势…' : status === 'error' ? '重试手势' : '手势摄像头';
      if (!active) {
        handCursor.hidden = true;
        handPhotoId = null;
        photoWall.setHovered(null);
      }
      updatePhotoGestureGuide();
    },
    onMessage(message) {
      document.getElementById('camera-message').textContent = message;
      if (document.getElementById('camera-panel').classList.contains('error')) {
        showToast('摄像头手势提示', message, 5200);
      }
    },
    onTracking(label) {
      const badge = document.getElementById('gesture-badge');
      badge.hidden = !gesture?.running;
      badge.querySelector('strong').textContent = label;
    },
    onHandCursor(data) {
      updateHandPhotoTarget(data);
      if (!data) { handCursor.hidden = true; return; }
      handCursor.hidden = false;
      handCursor.style.left = `${clamp(data.x, 0.04, 0.96) * window.innerWidth}px`;
      handCursor.style.top = `${clamp(data.y, 0.08, 0.88) * window.innerHeight}px`;
      handCursor.dataset.gesture = data.gesture;
      handCursor.querySelector('strong').textContent = handPhotoId ? '👌 OK 再松开 · 打开照片' : data.label;
    },
    onGesture(name, hand, previous) {
      if (document.body.classList.contains('letter-open')) return;
      if (spell.isActive()) return; // the 五行天降 cinematic owns the scene while it plays
      handRotating = name === 'point';
      // ✊ is reserved for the 五行天降 spell (draw two circles) and never touches photos or other magic
      if (name === 'fist') return;
      const inPhotoMode = isPhotoGestureMode();
      const viewerOpen = !document.getElementById('photo-viewer').hidden;
      // 👌 photos open / close when the OK sign is RELEASED, so a passing OK never pops anything up
      if (previous === 'ok' && name !== 'ok' && okPhotoArmed) {
        okPhotoArmed = false;
        if (openGesturePhoto()) return;
      }
      if (name === 'ok') {
        okPhotoArmed = inPhotoMode || viewerOpen || Boolean(handPhotoId);
        if (okPhotoArmed) {
          sceneState.textContent = viewerOpen ? '松开 OK · 关闭照片' : '松开 OK · 打开照片';
          return;
        }
        cycleMood();
        return;
      }
      if (inPhotoMode) {
        if (name === 'photos') { browsePhotos(1, true); return; }
        if (name === 'like') { browsePhotos(-1, true); return; }
        if (name === 'wish' && viewerOpen) { document.getElementById('viewer-slideshow')?.click(); return; }
        if (name === 'open' && !viewerOpen) { handlePhotoFist(); return; } // open palm steps back out of the photo wall
        if (name === 'point' && !viewerOpen && document.getElementById('gallery').hidden) { startHandRotation(); return; }
        return;
      }
      if (name === 'photos') { revealPhotos(true); return; }
      if (name === 'point' && document.getElementById('gallery').hidden) { startHandRotation(); return; }
      if (name === 'rock') { triggerPartyMode(); return; }
      if (name === 'wish') { triggerWishStorm(); return; }
      if (name === 'like') { startGrandShow(true); return; }
      if (name === 'open') triggerScatter();
      else if (name === 'pinch' && hand) startPinch(1 - hand.center.x, hand.center.y);
    },
    onPrayer() { if (!document.body.classList.contains('letter-open')) triggerPrayerBlessing(); },
    onSpellCharge(progress) { if (!spell.isActive() && progress > 0.04) showSpellCharge(progress); },
    onSpellArmed() {
      if (spell.isActive()) return;
      showSpellCharge(1, true);
      audio.play('star');
    },
    onSpellCast() { castSpell(true); },
    onSwipe(direction) {
      if (activeCameraView === 'photos' || !document.getElementById('photo-viewer').hidden) {
        browsePhotos(direction, true);
        return;
      }
      // In panorama mode, hand swipe cycles smoothly through all 5 bold Christmas Tree formations & shows!
      const order = ['tree', 'galaxy', 'heart', 'helix', 'party'];
      const curIdx = Math.max(0, order.indexOf(tree.getFormation()));
      const next = order[(curIdx + (direction > 0 ? 1 : -1) + order.length) % order.length];
      if (next === 'tree') triggerGather();
      else if (next === 'galaxy') triggerScatter();
      else if (next === 'heart') triggerPrayerBlessing();
      else if (next === 'helix') triggerWishStorm();
      else if (next === 'party') triggerPartyMode();
    },
    onRotate(deltaX, deltaY) {
      cameraTransition = null;
      controls.autoRotate = false;
      rotateCamera(deltaX * 1.45, deltaY * 1.25, true);
      sceneState.textContent = '单指环绕视角中 · 移动食指 360° 环绕';
    },
    onWind(value) {
      state.windTarget = value;
      if (!isPhotoGestureMode() && Math.abs(value) > 0.75 && simT - lastWindMagic > 4) {
        lastWindMagic = simT;
        sceneState.textContent = '冬夜之风正在追随你的手掌';
        setActiveMagic('wind');
      }
    },
    onSpread(value) { state.expansionTarget = isPhotoGestureMode() ? 0 : value; },
    onFireworks() { if (!isPhotoGestureMode()) triggerFireworks(); },
    onWave() { if (!isPhotoGestureMode()) triggerSleigh(); },
    onHold() { if (!isPhotoGestureMode()) triggerSnowDance(); },
    onPinchMove(x, y) { if (grabbedIndex >= 0) tree.moveGrabbed(grabbedIndex, handToWorld(x, y)); },
    onPinchEnd: endPinch,
  });

  function triggerMagic(name) {
    if (name === 'photos') revealPhotos(false);
    else if (name === 'rotate') triggerRotateTour();
    else if (name === 'party') triggerPartyMode();
    else if (name === 'mood') cycleMood();
    else if (name === 'prayer') triggerPrayerBlessing();
    else if (name === 'wish') {
      if (isPhotoGestureMode()) setCameraView('panorama');
      triggerWishStorm();
    }
    else if (name === 'scatter') triggerScatter();
    else if (name === 'gather') triggerGather();
    else if (name === 'fireworks') triggerFireworks();
    else if (name === 'snow') triggerSnowDance();
    else if (name === 'wind') {
      state.windTarget = state.windTarget > 0.3 ? -1.25 : 1.25;
      state.pulse = 0.35;
      audio.play('wind');
      setActiveMagic('wind');
      sceneState.textContent = '冬夜之风正在回应你';
    } else if (name === 'pinch') {
      if (autoPinch) { tree.release(autoPinch.index); autoPinch = null; }
      const index = Math.floor((simT / 3) % tree.floating.length);
      autoPinch = { index, start: simT };
      tree.grab(index, tree.floating[index].position);
      setActiveMagic('pinch', tree.floating[index].position);
      audio.play('pinch');
      sceneState.textContent = '水晶已落在你的掌心';
    }
  }

  // Cinema Mode Toggle
  const cinemaToggle = document.getElementById('cinema-toggle');
  const cinemaExit = document.getElementById('cinema-exit');
  function setCinemaMode(enabled) {
    document.body.classList.toggle('cinema-mode', enabled);
    cinemaToggle.setAttribute('aria-pressed', String(enabled));
    cinemaExit.hidden = !enabled;
    if (enabled) {
      setSettings(false);
      setWishModal(false);
      setMagicDock(false);
    }
  }
  cinemaToggle.addEventListener('click', () => setCinemaMode(!document.body.classList.contains('cinema-mode')));
  cinemaExit.addEventListener('click', () => setCinemaMode(false));

  // Mood preset buttons
  document.querySelectorAll('[data-mood]').forEach((btn) => {
    btn.addEventListener('click', () => setMood(btn.dataset.mood));
  });

  document.querySelectorAll('[data-magic]').forEach((button) => button.addEventListener('click', () => {
    triggerMagic(button.dataset.magic);
  }));
  document.getElementById('camera-enable').addEventListener('click', () => gesture.start());
  document.getElementById('camera-close').addEventListener('click', () => gesture.stop());
  // 摄像头预览：默认“仅骨骼”（隐私优先），可切换为“人物 + 骨骼”。
  const cameraPreviewButtons = document.querySelectorAll('.camera-preview-switch [data-preview]');
  function setCameraPreview(mode) {
    const next = mode === 'person' ? 'person' : 'skeleton';
    gesture.setPreviewMode(next);
    cameraPreviewButtons.forEach((btn) => {
      const active = btn.dataset.preview === next;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }
  cameraPreviewButtons.forEach((btn) => {
    btn.addEventListener('click', () => setCameraPreview(btn.dataset.preview));
  });
  setCameraPreview('skeleton');
  document.getElementById('gift-locate').addEventListener('click', locateGift);
  const wandButton = document.getElementById('wand-toggle');
  wandButton.addEventListener('click', () => {
    const enabled = wandButton.getAttribute('aria-pressed') !== 'true';
    wandButton.setAttribute('aria-pressed', String(enabled));
    wandButton.setAttribute('aria-label', enabled ? '关闭指针魔法' : '开启指针魔法');
    wandButton.dataset.tooltip = `指针魔法 · ${enabled ? '已开启' : '已关闭'}`;
    pointerMagic.setEnabled(enabled);
    showToast(enabled ? '指针已经变成魔法棒' : '指针魔法暂时休息', enabled ? '移动指针留下星尘，按下画面释放更明亮的魔法。' : '拖动、缩放和其他互动仍然可以正常使用。');
  });

  const soundButton = document.getElementById('sound-toggle');
  soundButton.addEventListener('click', () => {
    const enabled = soundButton.getAttribute('aria-pressed') !== 'true';
    soundButton.setAttribute('aria-pressed', String(enabled));
    soundButton.setAttribute('aria-label', enabled ? '关闭音效' : '开启音效');
    audio.setSound(enabled);
    if (enabled) audio.play('star');
  });
  const musicButton = document.getElementById('music-toggle');
  musicButton.addEventListener('click', () => {
    const enabled = musicButton.getAttribute('aria-pressed') !== 'true';
    musicButton.setAttribute('aria-pressed', String(enabled));
    musicButton.setAttribute('aria-label', enabled ? '关闭圣诞音乐' : '开启圣诞音乐');
    audio.setMusic(enabled);
  });
  document.getElementById('fullscreen-toggle').addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      showToast('暂时无法进入全屏', '浏览器限制了全屏显示，你仍然可以继续体验奇境。');
    }
  });
  document.addEventListener('fullscreenchange', () => {
    document.getElementById('fullscreen-toggle').setAttribute('aria-label', document.fullscreenElement ? '退出全屏' : '进入全屏');
  });

  function setCameraView(name, notify = false) {
    const view = name === 'photos'
      ? photoWall.getCameraView(camera)
      : name === 'heartwall'
        ? photoWall.getHeartWallCameraView()
        : name === 'train'
          ? landmarks.train.getCameraView()
          : name === 'colonnade'
            ? landmarks.colonnade.getCameraView()
          : name === 'gazebo'
            ? landmarks.gazebo.getCameraView()
            : name === 'panorama'
              ? panoramaView()
              : CAMERA_VIEWS[name];
    if (!view) return;
    endPinch();
    activeCameraView = name;
    currentPhotoId = name === 'photos' ? view.id : null;
    handPhotoId = null;
    photoWall.setHovered(null);
    photoWall.setGalleryMode(name === 'photos');
    photoWall.setHeartWallMode(name === 'heartwall');
    if (name === 'heartwall') {
      state.pulse = Math.max(state.pulse, 0.72);
      fireworks.burstAt(simT, new THREE.Vector3(-7.5, 11.5, 4), 0xff82b4, 0.65);
      fireworks.burstAt(simT, new THREE.Vector3(7.5, 11.5, 4), 0xffd77e, 0.65);
    }
    if (currentPhotoId) {
      photoWall.setSelected(currentPhotoId);
      updatePhotoWallHud();
    }
    if (name === 'photos' || name === 'heartwall') setMagicDock(false);
    state.expansionTarget = 0;
    document.body.classList.toggle('photo-mode', name === 'photos');
    document.body.classList.toggle('heartwall-mode', name === 'heartwall');
    moveCameraToView(view);
    const chapterNames = {
      panorama: '奇境全景',
      photos: '3D 悬浮画廊',
      heartwall: '3D 照片玫瑰金爱心墙',
      colonnade: '北极冰晶回廊',
      gazebo: '冰晶许愿亭',
      train: '极地蒸汽列车',
      ferris: '极光摩天轮',
      carousel: '圣诞旋转木马',
      star: '伯利恒水晶星尖',
      gifts: '树下心愿礼物',
    };
    sceneState.textContent = `镜头 · ${chapterNames[name] || name}`;
    document.querySelectorAll('[data-camera]').forEach((button) => button.classList.toggle('active', button.dataset.camera === name));
    updatePhotoGestureGuide();
    audio.play('ui');
    if (notify) showToast('回到圣诞奇境', '电影般的全景镜头已经恢复。');
  }
  document.getElementById('reset-camera').addEventListener('click', () => setCameraView('panorama', true));
  document.querySelectorAll('[data-camera]').forEach((button) => button.addEventListener('click', () => {
    setCameraView(button.dataset.camera);
    if (button.closest('.camera-presets')) setSettings(false);
  }));
  document.getElementById('photo-prev-frame').addEventListener('click', () => browsePhotos(-1));
  document.getElementById('photo-next-frame').addEventListener('click', () => browsePhotos(1));
  document.getElementById('photo-open-frame').addEventListener('click', openGesturePhoto);
  document.getElementById('photo-back-panorama').addEventListener('click', () => setCameraView('panorama', true));
  controls.addEventListener('start', () => { cameraTransition = null; lastCameraInput = simT; });

  const settings = document.getElementById('settings-panel');
  const settingsToggle = document.getElementById('settings-toggle');
  function setSettings(open) {
    settings.hidden = !open;
    document.body.classList.toggle('settings-open', open);
    settingsToggle.setAttribute('aria-expanded', String(open));
    if (open) {
      setWishModal(false);
      setMagicDock(false);
      document.getElementById('quality-select').focus({ preventScroll: true });
    }
  }
  settingsToggle.addEventListener('click', () => setSettings(settings.hidden));
  document.getElementById('settings-close').addEventListener('click', () => { setSettings(false); settingsToggle.focus(); });

  // Click-outside to smoothly dismiss popovers (Settings, Magic Dock, Wish Modal)
  document.addEventListener('pointerdown', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (!settings.hidden && !settings.contains(target) && !settingsToggle.contains(target)) {
      setSettings(false);
    }
    if (!magicDock.hidden && !magicDock.contains(target) && !magicDrawerToggle?.contains(target)) {
      setMagicDock(false);
    }
    if (!wishModal.hidden && !wishModal.contains(target) && !document.getElementById('wish-modal-toggle')?.contains(target)) {
      setWishModal(false);
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && sleighRide.isActive() && settings.hidden && wishModal.hidden) {
      event.preventDefault();
      setSleighRide(false);
      return;
    }
    if (event.key === 'Tab' && !event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
      const tgt = event.target;
      const typing = tgt instanceof HTMLTextAreaElement || (tgt instanceof HTMLInputElement && tgt.type !== 'range' && tgt.type !== 'checkbox');
      if (!typing && !document.body.classList.contains('letter-open') && wishModal.hidden) {
        event.preventDefault();
        const open = settings.hidden;
        setSettings(open);
        if (!open) settingsToggle.focus({ preventScroll: true });
        audio.play?.('ui');
        return;
      }
    }
    if (event.key === 'Escape' && !wishModal.hidden) {
      event.preventDefault();
      setWishModal(false);
      return;
    }
    if (event.key === 'Escape' && document.body.classList.contains('letter-open') && envelopeOpened) {
      event.preventDefault();
      enterWonderland();
      return;
    }
    if (event.key === 'Escape' && document.body.classList.contains('cinema-mode')) {
      event.preventDefault();
      setCinemaMode(false);
      return;
    }
    if (event.key === 'Escape' && !magicDock.hidden) {
      event.preventDefault();
      setMagicDock(false);
      return;
    }
    if (event.key === 'Escape' && !settings.hidden) {
      event.preventDefault();
      setSettings(false);
      settingsToggle.focus();
    }
  });
  document.getElementById('volume-control').addEventListener('input', (event) => {
    const value = Number(event.target.value);
    document.getElementById('volume-value').textContent = `${value}%`;
    audio.setVolume(value / 100);
  });
  document.getElementById('motion-toggle').checked = state.motionScale < 1;
  document.getElementById('motion-toggle').addEventListener('change', (event) => {
    state.motionScale = event.target.checked ? 0.12 : 1;
    controls.autoRotate = false;
  });

  // ========== 4 档画质渲染管线与实时画质胶囊 ==========
  // 以“渲染像素预算”控制成本，而不是只看 DPR 上限：
  //  - Mac Retina 的 CSS 分辨率本身已很高，1.0x 就是清晰原生像素；再乘 1.4/1.85 会直接压垮 GPU。
  //  - 4K/超宽屏也能被预算自动限制，避免窗口越大越卡。
  const DPR_CAPS = {
    silicon: { ultra: 1.8, high: 1.5, medium: 1.15, low: 0.9 },
    mac: { ultra: 1.5, high: 1.25, medium: 1.0, low: 0.8 },
    default: { ultra: 1.85, high: 1.4, medium: 1.15, low: 1.0 },
  };
  const PIXEL_BUDGETS = {
    // 动态分辨率（dynResScale）会在掉帧时先平滑降低像素数，所以这里可以把清晰度上限放得更高。
    silicon: { ultra: 2250000, high: 1800000, medium: 1300000, low: 950000 },
    mac: { ultra: 1500000, high: 1300000, medium: 950000, low: 700000 },
    default: { ultra: 3300000, high: 2600000, medium: 1800000, low: 1100000 },
  };
  // Mac 上任何 MSAA 的带宽成本都远高于 FXAA+CAS；用 1x CSS + FXAA + 锐化保持清晰，
  // 这样“电影超清”也能稳定 60，而不是 2.4M 像素 + 11 灯导致的 30 帧。
  const MSAA_SAMPLES = {
    silicon: { ultra: 0, high: 0, medium: 0, low: 0 },
    mac: { ultra: 0, high: 0, medium: 0, low: 0 },
    default: { ultra: 4, high: 4, medium: 2, low: 0 },
  };
  const perfProfile = isAppleSilicon ? 'silicon' : isMac ? 'mac' : 'default';
  const QUALITY_PRESETS = {
    ultra: { label: '电影超清', maxDpr: DPR_CAPS[perfProfile].ultra, pixelBudget: PIXEL_BUDGETS[perfProfile].ultra, msaa: MSAA_SAMPLES[perfProfile].ultra, streaks: true, rays: true, bloomStr: 0.38, bloomRad: 0.54, bloomThr: 1.16, streakStr: 0.30, subTier: 'high', spec: '全细节 · 丁达尔光束与变形眩光全开 · 60 帧稳定优先' },
    high: { label: '高画质', maxDpr: DPR_CAPS[perfProfile].high, pixelBudget: PIXEL_BUDGETS[perfProfile].high, msaa: MSAA_SAMPLES[perfProfile].high, streaks: true, rays: true, bloomStr: 0.36, bloomRad: 0.52, bloomThr: 1.18, streakStr: 0.28, subTier: 'high', spec: '全细节 · 电影级泛光与光束 · 60 帧稳定' },
    medium: { label: '均衡流畅', maxDpr: DPR_CAPS[perfProfile].medium, pixelBudget: PIXEL_BUDGETS[perfProfile].medium, msaa: MSAA_SAMPLES[perfProfile].medium, streaks: true, rays: false, bloomStr: 0.30, bloomRad: 0.44, bloomThr: 1.20, streakStr: 0.20, subTier: 'medium', spec: 'FXAA · 稳定 60 帧优先 · 保留电影泛光' },
    low: { label: '极速节能', maxDpr: DPR_CAPS[perfProfile].low, pixelBudget: PIXEL_BUDGETS[perfProfile].low, msaa: MSAA_SAMPLES[perfProfile].low, streaks: false, rays: false, bloomStr: 0.24, bloomRad: 0.36, bloomThr: 1.24, streakStr: 0.0, subTier: 'low', spec: 'FXAA · 低像素预算快速渲染 · 轻量化粒子与装饰' },
  };
  const QUALITY_ORDER = ['ultra', 'high', 'medium', 'low'];
  const qualityPill = document.getElementById('quality-pill');
  const qualityPillTier = document.getElementById('quality-pill-tier');
  const qualityPillFps = document.getElementById('quality-pill-fps');

  // 点光源预算：每个 MeshStandard/Physical 片元都要循环所有点光源。
  // Mac 原生 Metal 路径下，11 个点光源足以把 1440p 从 60 帧拖到 20 帧；
  // 因此默认只保留“树芯 + 树内暖灯 + 列车/许愿亭”5 盏，烟花/魔法/展台改由自发光+泛光贴片表达。
  const scenePointLights = [];
  scene.traverse((object) => { if (object.isPointLight) scenePointLights.push(object); });
  // 所有画质档统一只用 3 盏核心点光源：避免切换画质/进入探索时改变灯光数量，
  // 从而触发全场景 Shader 重编译造成“运行中卡顿”。装饰灯由自发光与泛光表达。
  const LIGHT_ROLES = {
    ultra: { core: true, landmark: false, optional: false, fx: false, explore: false },
    high: { core: true, landmark: false, optional: false, fx: false, explore: false },
    medium: { core: true, landmark: false, optional: false, fx: false, explore: false },
    low: { core: true, landmark: false, optional: false, fx: false, explore: false },
  };
  function applyLightBudget(tier) {
    const budget = LIGHT_ROLES[tier] || LIGHT_ROLES.high;
    const exploring = openWorld.isExploreActive?.() === true;
    for (const light of scenePointLights) {
      const role = light.userData.perf || 'optional';
      light.visible = role === 'explore' ? (budget.explore && exploring) : budget[role] === true;
    }
  }

  // 动态分辨率：在降档之前先在 0.72~1.0 之间平滑调节像素预算，画面不会突然“跳档”。
  let dynResScale = 1;
  let fastResStreak = 0;
  const DYN_RES_MIN = 0.66;
  const SPELL_RES_FLOOR = 1.0;
  let spellSharpOn = false;
  const LETTER_RES = 0.34;
  let letterResScale = document.body.classList.contains('letter-open') ? LETTER_RES : 1;
  setLetterBackdropMode = (on) => {
    const next = on ? LETTER_RES : 1;
    if (next === letterResScale) return;
    letterResScale = next;
    applyRenderResolution(QUALITY_PRESETS[qualityTier] || QUALITY_PRESETS.ultra);
  };
  function resolveRenderRatio(preset) {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const nativeDpr = Math.max(1, window.devicePixelRatio || 1);
    const budgetRatio = Math.sqrt(preset.pixelBudget / (width * height)) * dynResScale;
    // Behind the opening letter the scene is only a soft backdrop: render it at a fraction of the
    // resolution. The bilinear upscale reads as a dreamy depth-of-field blur and costs almost nothing.
    const ratio = Math.min(nativeDpr, preset.maxDpr, budgetRatio) * letterResScale;
    // 极小的下限防止超宽屏/5K 下分辨率掉到不可读；正常窗口不会触发。
    return Math.max(0.35, Math.min(ratio, preset.maxDpr));
  }

  function applyRenderResolution(preset) {
    const ratio = resolveRenderRatio(preset);
    state.pixelRatio = ratio;
    renderer.setPixelRatio(ratio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setPixelRatio(ratio);
    composer.setSize(window.innerWidth, window.innerHeight);
    updateFXAAResolution(ratio);
    // when dynamic resolution trims pixels, add a little more CAS so edges and text stay crisp
    {
      const base = (preset.msaa || 0) === 0 ? 0.52 : 0.2;
      filmFinish.uniforms.uSharpness.value = base + (1 - dynResScale) * 0.6;
    }
    return ratio;
  }

  function applyQuality(tier, notify = false) {
    const preset = QUALITY_PRESETS[tier] || QUALITY_PRESETS.high;
    qualityTier = tier in QUALITY_PRESETS ? tier : 'high';
    if (notify) dynResScale = 1;
    applyRenderResolution(preset);
    scenePass.setSamples(preset.msaa);
    fxaa.enabled = preset.msaa === 0;
    // 轻度 CAS 锐化始终开启：MSAA 下恢复微对比，FXAA 下抵消抗锯齿带来的发虚
    filmFinish.uniforms.uSharpness.value = (preset.msaa === 0 ? 0.52 : 0.2) + (1 - dynResScale) * 0.6;
    lens.enableStreaks = preset.streaks;
    lens.enableRays = preset.rays;
    lens.compositeUniforms.uStreakStrength.value = preset.streakStr;
    streakBaseStrength = preset.streakStr;
    renderer.shadowMap.enabled = true;
    const shadowSize = qualityTier === 'ultra' || qualityTier === 'high' ? 2048 : 1024;
    if (moonKey.shadow.mapSize.x !== shadowSize) {
      moonKey.shadow.mapSize.set(shadowSize, shadowSize);
      moonKey.shadow.map?.dispose();
      moonKey.shadow.map = null;
      // 只有阴影贴图尺寸真正变化时才重绘阴影；切换高画质/超清不触发整帧阴影 Pass，避免卡顿
      renderer.shadowMap.needsUpdate = true;
    }
    bloom.enabled = true;
    bloom.strength = preset.bloomStr;
    bloomBaseStrength = preset.bloomStr;
    bloom.radius = preset.bloomRad;
    bloom.threshold = preset.bloomThr;
    bloomBaseThreshold = preset.bloomThr;
    applyLightBudget(qualityTier);
    tree.setQuality(preset.subTier);
    environment.setQuality(preset.subTier);
    festival.setQuality(preset.subTier);
    sleighRide.setQuality(preset.subTier);
    fireworks.setQuality(preset.subTier);
    skyMountainDecor.setQuality(preset.subTier);
    details.setQuality(preset.subTier);
    magicShow.setQuality(preset.subTier);
    photoWall.setQuality(preset.subTier);
    if (qualityPillTier) qualityPillTier.textContent = preset.label;
    lastQualityChange = performance.now();
    if (notify) {
      showToast(`画面品质 · ${preset.label}`, preset.spec, 3200);
      audio.play('ui');
    }
  }
  document.getElementById('quality-select').addEventListener('change', (event) => {
    qualityMode = event.target.value;
    applyQuality(qualityMode === 'auto' ? 'ultra' : qualityMode, true);
  });
  qualityPill?.addEventListener('click', () => {
    const nextIdx = (QUALITY_ORDER.indexOf(qualityTier) + 1) % QUALITY_ORDER.length;
    const nextTier = QUALITY_ORDER[nextIdx];
    qualityMode = nextTier;
    const sel = document.getElementById('quality-select');
    if (sel) sel.value = nextTier;
    applyQuality(nextTier, true);
  });
  // 初始档位：Apple Silicon 从 high（像素预算已限制到约 1.55M）起步；旧 Mac 从 medium 起步。
  // 默认“电影超清”。动态分辨率（0.6~1.0）会先吸收掉帧，只有仍然明显掉帧时才自动降档。
  applyQuality(isLowPowerMac ? 'high' : 'ultra', false);

  // ========== GTA 开放世界探索、装备轮盘、战斗与地标互动系统 ==========
  const exploreToggle = document.getElementById('explore-toggle');
  const gtaActionHud = document.getElementById('gta-action-hud');
  const gtaWeaponBar = document.getElementById('gta-weapon-bar');
  const gtaRadarWrap = document.getElementById('gta-radar-wrap');
  const gtaRadarCanvas = document.getElementById('gta-radar');
  const aimReticle = document.getElementById('aim-reticle');
  const interactPrompt = document.getElementById('interact-prompt');
  const interactName = document.getElementById('interact-name');
  const interactAction = document.getElementById('interact-action');
  const weaponWheel = document.getElementById('weapon-wheel');
  const gtaScoreEl = document.getElementById('gta-score');
  const gtaComboEl = document.getElementById('gta-combo');
  const gtaWeaponNameEl = document.getElementById('gta-weapon-name');
  const gtaWeaponTagEl = document.getElementById('gta-weapon-tag');
  const gtaStaminaFill = document.getElementById('gta-stamina-fill');
  const gtaStarNodes = document.querySelectorAll('#gta-stars i');
  let reticleHitTimer = 0;
  let shadowFrameSkip = 0;

  function updateWeaponUI(weapon, idx) {
    if (gtaWeaponNameEl) gtaWeaponNameEl.textContent = weapon.name;
    if (gtaWeaponTagEl) gtaWeaponTagEl.textContent = weapon.tag;
    document.querySelectorAll('#gta-weapon-bar .gw-slot').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.weapon) === idx);
    });
    document.querySelectorAll('#weapon-wheel .ww-sector').forEach((sec) => {
      sec.classList.toggle('active', Number(sec.dataset.wheelSlot) === idx);
    });
    const wwTag = document.getElementById('ww-tag');
    const wwTitle = document.getElementById('ww-title');
    const wwDesc = document.getElementById('ww-desc');
    const wwP = document.getElementById('ww-stat-power');
    const wwS = document.getElementById('ww-stat-speed');
    const wwR = document.getElementById('ww-stat-range');
    if (wwTag) wwTag.textContent = weapon.tag;
    if (wwTitle) wwTitle.textContent = weapon.name;
    if (wwDesc) wwDesc.textContent = weapon.desc;
    if (wwP) wwP.style.width = `${weapon.stats.power}%`;
    if (wwS) wwS.style.width = `${weapon.stats.speed}%`;
    if (wwR) wwR.style.width = `${weapon.stats.range}%`;
  }

  function handleOpenWorldEvent(ev) {
    if (!ev) return;
    if (ev.type === 'weapon') {
      updateWeaponUI(ev.weapon, ev.index);
    } else if (ev.type === 'score') {
      if (gtaScoreEl) gtaScoreEl.textContent = String(ev.score);
      if (gtaComboEl) {
        gtaComboEl.hidden = ev.combo < 2;
        gtaComboEl.textContent = `×${ev.combo}`;
      }
      if (aimReticle && ev.points) {
        aimReticle.classList.add('hit');
        clearTimeout(reticleHitTimer);
        reticleHitTimer = setTimeout(() => aimReticle.classList.remove('hit'), 140);
      }
      if (ev.label) sceneState.textContent = `${ev.label} · +${ev.points}`;
    } else if (ev.type === 'stars') {
      gtaStarNodes.forEach((star, i) => star.classList.toggle('lit', i < ev.stars));
      const rankTitles = ['', '极地新星 ★', '霜刃游侠 ★★', '极光猎手 ★★★', '北极守护者 ★★★★', '冬夜传奇 ★★★★★'];
      showToast(`传奇声望晋升 · ${rankTitles[ev.stars] || ''}`, '全谷烟花与极光正为你的英姿喝彩！', 3600);
      if (ev.stars >= 3) fireworks.spectacle(simT);
      if (ev.stars >= 5) {
        grandArch.triggerPalace();
        environment.trigger('finale', simT);
      }
    }
  }

  function setWeaponWheel(open) {
    if (!openWorld.isExploreActive()) open = false;
    openWorld.setWeaponWheelOpen(open);
    if (weaponWheel) weaponWheel.hidden = !open;
    if (open) {
      openWorld.clearKeys();
      updateWeaponUI(openWorld.getWeapon(), openWorld.getWeaponIndex());
    }
  }

  function setExploreMode(enabled) {
    if (enabled) {
      setSettings(false);
      setWishModal(false);
      setMagicDock(false);
      if (activeCameraView === 'photos') setCameraView('panorama');
      introFinished = true;
      cameraTransition = null;
      controls.enabled = false;
      controls.autoRotate = false;
    } else {
      setWeaponWheel(false);
      controls.enabled = true;
      if (document.pointerLockElement === renderer.domElement) document.exitPointerLock?.();
    }
    openWorld.setExploreActive(enabled, camera);
    applyLightBudget(qualityTier);
    document.body.classList.toggle('explore-mode', enabled);
    exploreToggle?.classList.toggle('active', enabled);
    exploreToggle?.setAttribute('aria-pressed', String(enabled));
    if (gtaActionHud) gtaActionHud.hidden = !enabled;
    if (gtaWeaponBar) gtaWeaponBar.hidden = !enabled;
    if (gtaRadarWrap) gtaRadarWrap.hidden = !enabled;
    if (aimReticle) aimReticle.hidden = !enabled;
    if (interactPrompt) interactPrompt.hidden = true;
    if (enabled) {
      updateWeaponUI(openWorld.getWeapon(), openWorld.getWeaponIndex());
      sceneState.textContent = '开放世界 · 自由探索与战斗';
      showToast('已进入开放世界探索模式', 'WASD 移动 · 左键攻击 · 右键瞄准 · Q 装备轮盘 · E 互动地标', 4200);
      audio.play('star');
    } else {
      setCameraView('panorama');
      sceneState.textContent = '奇境全景 · 电影视角';
    }
  }

  // ---------------- 圣诞树换装（自动轮换） ----------------
  const TREE_THEME_ORDER = ['classic', 'ice', 'gold', 'sakura', 'aurora'];
  const treeThemeAutoEl = document.getElementById('tree-theme-auto');
  let treeThemeAuto = true;
  let nextTreeThemeAt = 0;
  function setTreeTheme(name, notify = true) {
    if (!tree.themes[name]) return;
    tree.setTheme(name);
    document.querySelectorAll('[data-tree-theme]').forEach((b) => b.classList.toggle('active', b.dataset.treeTheme === name));
    const theme = tree.themes[name];
    const n = 7;
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * Math.PI * 2 + simT * 0.3;
      fireworks.burstAt(simT + k * 0.12, new THREE.Vector3(Math.cos(a) * 7.5, 13 + (k % 2) * 2.2, Math.sin(a) * 7.5), k % 2 ? theme.bulb : theme.tint, 0.5);
    }
    state.pulse = Math.max(state.pulse, 0.9);
    if (notify) {
      if (sleighRide.isActive()) sleighShout(`圣诞树换装 · ${theme.label}`);
      else showToast(`圣诞树换装 · ${theme.label}`, '整棵树的针叶、灯串与挂饰正在重新着色。', 2800);
      audio.play('star');
    }
  }
  document.querySelectorAll('[data-tree-theme]').forEach((b) => b.addEventListener('click', () => {
    setTreeTheme(b.dataset.treeTheme);
    nextTreeThemeAt = simT + 45;
  }));
  treeThemeAutoEl?.addEventListener('change', () => {
    treeThemeAuto = treeThemeAutoEl.checked;
    nextTreeThemeAt = simT + 12;
  });
  // ---------------- 圣诞树形态秀（自动轮播：星河 / 爱心 / 双螺旋 / 派对） ----------------
  const TREE_SHOW = [
    { form: 'tree', scatter: 0, hold: 14, label: '璀璨圣诞树' },
    { form: 'galaxy', scatter: 1, hold: 10, label: '三臂旋转星河' },
    { form: 'tree', scatter: 0, hold: 12, label: '万星重聚圣诞树' },
    { form: 'heart', scatter: 1, hold: 10, label: '星光 3D 爱心' },
    { form: 'tree', scatter: 0, hold: 12, label: '璀璨圣诞树' },
    { form: 'helix', scatter: 1, hold: 10, label: '极光双螺旋' },
    { form: 'tree', scatter: 0, hold: 12, label: '璀璨圣诞树' },
    { form: 'party', scatter: 0, hold: 10, label: '霓虹派对树' },
  ];
  let treeShowIdx = 0;
  let treeShowNext = 0;
  function updateTreeShow(t) {
    if (!letterDismissed || grandShowActive) return;
    if (sleighRide.getTour()) { treeShowNext = Math.max(treeShowNext, t + 6); return; } // the sleigh tour directs the tree itself
    if (!treeShowNext) { treeShowNext = t + TREE_SHOW[0].hold; return; }
    if (t < treeShowNext) return;
    if (t < treeShowHoldUntil) { treeShowNext = treeShowHoldUntil; return; }
    treeShowIdx = (treeShowIdx + 1) % TREE_SHOW.length;
    const step = TREE_SHOW[treeShowIdx];
    treeShowNext = t + step.hold;
    state.scatterTarget = step.scatter;
    tree.setFormation(step.form);
    state.pulse = Math.max(state.pulse, 0.7);
    if (step.form === 'party') { landmarks.triggerParty(); expansion.trigger('carousel'); }
    if (step.form !== 'tree') {
      if (sleighRide.isActive()) sleighShout(`圣诞树变身 · ${step.label}`);
      else sceneState.textContent = `圣诞树变身 · ${step.label}`;
      audio.play(step.form === 'galaxy' ? 'scatter' : 'star');
    } else if (!sleighRide.isActive()) {
      sceneState.textContent = `形态归位 · ${step.label}`;
    }
  }

  // ---------------- 五行天降 · 手势彩蛋（握拳画圈 → 张开五指） ----------------
  const spellFx = (() => {
    const wrap = document.createElement('div');
    wrap.id = 'spell-fx';
    wrap.innerHTML = `
      <div class="spell-vignette"></div>
      <div class="spell-flash"></div>
      <div class="spell-card"><i class="spell-slash"></i>
        <small>— 圣诞秘术 · 终极奥义 —</small>
        <strong><span>五</span><span>行</span><b>·</b><span>天</span><span>降</span></strong>
        <em>FIVE ELEMENTS · HEAVEN'S CHRISTMAS</em>
        <div class="spell-runes"><span style="--c:#ff5a48">火</span><span style="--c:#ffb64a">土</span><span style="--c:#ffe48a">金</span><span style="--c:#5cc8ff">水</span><span style="--c:#6dff9e">木</span></div>
      </div>
      <div class="spell-charge"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/><circle class="spell-charge-arc" cx="50" cy="50" r="44"/></svg><span>画圈蓄力</span></div>`;
    document.body.appendChild(wrap);
    return {
      wrap,
      card: wrap.querySelector('.spell-card'),
      flash: wrap.querySelector('.spell-flash'),
      charge: wrap.querySelector('.spell-charge'),
      arc: wrap.querySelector('.spell-charge-arc'),
      label: wrap.querySelector('.spell-charge span'),
    };
  })();
  let spellChargeTimer = 0;
  let spellArmedUntil = 0;
  function showSpellCharge(progress, armed = false) {
    spellFx.charge.classList.add('show');
    spellFx.charge.classList.toggle('armed', armed);
    spellFx.arc.style.strokeDashoffset = String(276.5 * (1 - Math.min(1, progress)));
    const turns = Math.min(2, progress * 2);
    spellFx.label.textContent = armed ? '张开五指 · 释放！' : `握拳画圈 ${turns.toFixed(1)} / 2 圈`;
    spellFx.charge.style.setProperty('--charge', String(Math.min(1, progress)));
    clearTimeout(spellChargeTimer);
    spellChargeTimer = setTimeout(() => spellFx.charge.classList.remove('show', 'armed'), armed ? 2600 : 900);
  }
  const spellCamPos = new THREE.Vector3();
  const spellCamLook = new THREE.Vector3();
  const spellLookTmp = new THREE.Vector3();
  let spellCamInit = false;
  const spellCamVel = new THREE.Vector3();
  let spellFov = 60;
  let spellRoll = 0;
  function applySpellCamera(t, dt) {
    const shot = spell.getShot(t);
    if (!shot) return;
    if (!spellCamInit) {
      spellCamPos.copy(camera.position);
      camera.getWorldDirection(spellLookTmp);
      spellCamLook.copy(camera.position).addScaledVector(spellLookTmp, 30);
      spellCamVel.set(0, 0, 0);
      spellFov = camera.fov;
      spellCamInit = true;
    }
    // critically-damped follow: smooth glide between shots, no snapping
    const k = 1 - Math.exp(-1.9 * dt);
    spellCamVel.lerp(spellLookTmp.copy(shot.pos).sub(spellCamPos).multiplyScalar(1.9), 1 - Math.exp(-4 * dt));
    spellCamPos.addScaledVector(spellCamVel, dt);
    spellCamLook.lerp(shot.target, k * 1.2);
    const sh = spell.getShake() * state.motionScale;
    camera.position.copy(spellCamPos);
    // layered low-frequency shake (no high-frequency jitter that reads as stutter)
    const nx = Math.sin(t * 17.3) * 0.55 + Math.sin(t * 29.1 + 1.7) * 0.3 + Math.sin(t * 7.9 + 0.4) * 0.15;
    const ny = Math.sin(t * 19.7 + 2.1) * 0.5 + Math.sin(t * 31.3 + 0.6) * 0.3 + Math.sin(t * 9.1 + 1.9) * 0.2;
    camera.position.x += nx * 0.45 * sh;
    camera.position.y += ny * 0.38 * sh;
    camera.up.set(0, 1, 0);
    camera.lookAt(spellCamLook);
    spellRoll = damp(spellRoll, (shot.roll || 0) * state.motionScale, 2.2, dt);
    camera.rotateZ(spellRoll);
    camera.rotateZ((Math.sin(t * 13.7) * 0.6 + Math.sin(t * 23.3) * 0.4) * 0.014 * sh);
    spellFov = damp(spellFov, shot.fov, 3, dt);
    camera.fov = spellFov + shot.punch * state.motionScale;
    camera.updateProjectionMatrix();
    controls.target.copy(spellCamLook);
  }
  function castSpell(fromGesture = false) {
    if (spell.isActive() || document.body.classList.contains('letter-open')) return;
    if (sleighRide.isActive()) setSleighRide(false);
    if (openWorld.isExploreActive()) setExploreMode(false);
    setSettings(false);
    setMagicDock(false);
    if (activeCameraView === 'heartwall' || activeCameraView === 'photos') setCameraView('panorama');
    cameraTransition = null;
    controls.enabled = false;
    controls.autoRotate = false;
    spellCamInit = false;
    spellRoll = 0;
    treeShowHoldUntil = simT + 18;
    spell.cast(simT);
    state.pulse = Math.max(state.pulse, 0.6);
    tree.setFormation('tree');
    state.scatterTarget = 0;
    document.body.classList.remove('spell-ui-return');
    document.body.classList.add('spell-active');
    festival.setSkyTextSuppressed(true);
    spellFx.card.classList.remove('show');
    void spellFx.card.offsetWidth;
    spellFx.card.classList.add('show');
    spellFx.charge.classList.remove('show', 'armed');
    sceneState.textContent = `${spell.mode.name} · 圣诞秘术发动`;
    audio.play('whoosh');
    audio.play('scatter');
    if (fromGesture) gestureCastCount += 1;
  }
  let gestureCastCount = 0;
  const spellFxCenter = new THREE.Vector2();
  const spellImpactPoint = new THREE.Vector3(0, 12.2, 0);
  const modeFocusUv = new THREE.Vector2();
  const modeWaveUv = new THREE.Vector2();
  const modeTextUv = new THREE.Vector2();
  function applySpellModeScreen() {
    const ms = spell.getModeScreen ? spell.getModeScreen() : null;
    if (!ms || ms.k <= 0.001) { spellScreen.enabled = false; return; }
    const u = spellScreen.uniforms;
    spellScreen.enabled = true;
    const m = state.motionScale < 0.5 ? 0.5 : 1;
    u.uKind.value = ms.kind;
    u.uT.value = performance.now() / 1000;
    u.uK.value = ms.k;
    u.uTi.value = ms.ti || 0;
    { const ti = ms.ti || 0; u.uTextK.value = ti > 0 ? Math.min(1, Math.max(0, (ti - 1.0) / 1.0)) * (1 - Math.min(1, Math.max(0, (ti - 6.6) / 1.4))) : 0; }
    if (u.uTextK.value > 0 && spell.getTextAnchor) { projectLight(spell.getTextAnchor(), camera, modeTextUv); u.uTextC.value.copy(modeTextUv); }
    u.uEntry.value = m < 1 ? 1 : ms.entry;
    u.uCharge.value = ms.charge * m;
    u.uWave.value = ms.wave;
    u.uGrade.value = ms.grade;
    u.uFocusVis.value = projectLight(ms.focus, camera, modeFocusUv);
    u.uFocus.value.copy(modeFocusUv);
    projectLight(spellImpactPoint, camera, modeWaveUv);
    u.uWaveC.value.copy(modeWaveUv);
    const dist = Math.max(1, camera.position.distanceTo(ms.focus));
    u.uLensR.value = ms.lensR / (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  }
  function applySpellScreenFx() {
    applySpellModeScreen();
    const u = filmFinish.uniforms;
    const fx = spell.isActive() ? spell.getScreenFx() : null;
    if (!fx || !fx.on) {
      if (u.uFx.value !== 0) u.uFx.value = 0;
      return;
    }
    const m = state.motionScale < 0.5 ? 0.35 : 1; // reduced-motion users get a gentler version
    projectLight(spellImpactPoint, camera, spellFxCenter);
    u.uFx.value = 1;
    u.uFxCenter.value.copy(spellFxCenter);
    u.uShockR.value = fx.shockR;
    u.uShockAmp.value = fx.shockAmp * m;
    u.uZoomBlur.value = fx.zoomBlur * m;
    u.uFxAberr.value = fx.aberr * m;
    u.uDesat.value = fx.desat;
    u.uFlash.value = fx.flash * m;
    u.uInvert.value = fx.invert * m;
    u.uSpeedLines.value = fx.speedLines * m;
  }
  let okPhotoArmed = false;
  let SPELL_FW = spell.getPalette();
  let lastStrikeSound = -1;
  // ---- 秘术卷轴: pick which ultimate the fist-circle gesture (and X) unleashes
  function applySpellModeUi() {
    const M = spell.mode;
    const card = spellFx.card;
    card.querySelector('strong').innerHTML = `<span>${M.title[0]}</span><span>${M.title[1]}</span><b>·</b><span>${M.title[2]}</span><span>${M.title[3]}</span>`;
    card.querySelector('em').textContent = M.en;
    card.querySelector('.spell-runes').innerHTML = M.elements.map((e) => `<span style="--c:${e.color}">${e.ch}</span>`).join('');
    document.querySelectorAll('[data-spell-mode]').forEach((b) => {
      const on = b.dataset.spellMode === M.id;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const desc = document.getElementById('spell-mode-desc');
    if (desc) desc.innerHTML = `<b>${M.name}</b> · ${M.desc}`;
  }
  // pre-compile the selected ultimate while the user is still in the menu — the cast itself then never stutters
  function warmSpell() {
    const run = () => { try { spell.warmup?.(renderer, camera, scene); } catch (e) { console.warn('spell warmup', e); } };
    if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 600 }); else setTimeout(run, 60);
  }
  function setSpellMode(id) {
    const M = getSpellMode(id);
    if (spell.isActive()) { sceneState.textContent = '秘术施放中 · 结束后再切换'; return false; }
    if (M.id === spell.mode.id) return true;
    const old = spell;
    spell = createFiveElementsSpell(scene, { mode: M.id });
    old.dispose();
    spell.setPhotos(gallery.getItems(), { anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
    warmSpell();
    SPELL_FW = spell.getPalette();
    spellModeId = M.id;
    try { localStorage.setItem('xmas-spell-mode', M.id); } catch { /* private mode */ }
    if (window.__xmas) window.__xmas.spell = spell;
    applySpellModeUi();
    return true;
  }
  (() => {
    const box = document.getElementById('spell-mode-chips');
    if (!box) return;
    box.innerHTML = SPELL_MODES.map((m, i) => {
      const [a, b, c] = [m.elements[0].color, m.elements[2].color, m.elements[4].color];
      return `<button type="button" data-spell-mode="${m.id}" aria-pressed="false" style="--s1:${a};--s2:${b};--s3:${c}">
        <i aria-hidden="true"></i><span><b>${m.name}</b><small>${i + 1 === 1 ? '经典' : m.en.split(' · ')[0]}</small></span></button>`;
    }).join('');
    box.querySelectorAll('[data-spell-mode]').forEach((b) => b.addEventListener('click', () => {
      if (setSpellMode(b.dataset.spellMode)) audio.play('star');
    }));
    document.getElementById('spell-cast-btn')?.addEventListener('click', () => castSpell());
    applySpellModeUi();
  })();
  function handleSpellEvents(events, t) {
    if (!events || !events.length) return;
    for (const ev of events) {
      if (ev === 'circle') {
        audio.play('star');
        environment.trigger('finale', t);
      } else if (ev === 'charge') {
        audio.play('gather');
        state.pulse = 1;
      } else if (ev === 'impact') {
        audio.play('firework');
        audio.play('firework');
        spellFx.flash.classList.remove('go');
        void spellFx.flash.offsetWidth;
        spellFx.flash.classList.add('go');
        state.pulse = 1;
        tree.setFormation('party');
        landmarks.triggerParty();
        expansion.trigger('ferris');
        expansion.trigger('carousel');
        grandArch.triggerPalace();
        // a crown of five-element blooms all around the tree
        for (let k = 0; k < 10; k += 1) {
          const a = (k / 10) * Math.PI * 2;
          const r = 15 + (k % 2) * 6;
          fireworks.burstAt(t + 0.15 + k * 0.08, new THREE.Vector3(Math.cos(a) * r, 13 + (k % 3) * 3.5, Math.sin(a) * r), SPELL_FW[k % 5], 0.95, [0, 1, 6, 7, 10][k % 5]);
        }
        // the shockwave rolls out across the whole valley: a wave of blooms races round the horizon
        for (let k = 0; k < 10; k += 1) {
          const side = k % 2 ? 1 : -1;
          const step = Math.floor(k / 2);
          const ang = Math.PI * 0.5 + side * (0.35 + step * 0.42); // starts behind the tree, wraps toward the camera
          const r = 58 + (k % 3) * 9;
          fireworks.burstAt(t + 0.55 + step * 0.16, new THREE.Vector3(Math.cos(ang) * r, 22 + (k % 4) * 5, -Math.abs(Math.sin(ang)) * r * 0.9), SPELL_FW[k % 5], 1.0, k % 3 === 0 ? 1 : null);
        }
        environment.trigger('finale', t);
        state.moonPulse = 1;
      } else if (ev === 'text') {
        audio.play('bells');
        sceneState.textContent = `${spell.mode.text[0]} · ${spell.mode.text[1].replace(/ /g, '')}`;
        tree.setFormation('tree');
        const a = spell.getTextAnchor();
        const fw = [[-19, 8, 4], [19, 8, 4], [-11, 12, 9], [11, 12, 9]];
        // signature ultimates keep the air behind the words clear: their blooms open wide and high, framing the text
        const sigMode = spell.mode.id !== 'five';
        if (sigMode) {
          // signature ultimates: the blooms open far out on both flanks, never behind the words
          [[-1, 0], [1, 0], [-1, 1], [1, 1]].forEach(([sd, row], k) => fireworks.burstAt(t + 0.5 + k * 0.35, new THREE.Vector3(a.x + sd * (52 + row * 10), a.y + 2 + row * 9, a.z - 24), SPELL_FW[(k * 2) % 5], 0.5, 4 + row * 4));
        } else fw.forEach(([x, y, ty], k) => fireworks.burstAt(t + 0.5 + k * 0.35, new THREE.Vector3(a.x + x * 1.25, a.y + y + 4, a.z - 12), SPELL_FW[(k * 2) % 5], 0.6, ty));
      } else if (ev === 'finale') {
        if (spell.mode.id === 'five') fireworks.spectacle(t);   // signature ultimates have their own finale — keep the words clear
        audio.play('firework');
        const a = spell.getTextAnchor();
        if (spell.mode.id === 'five') [[-24, 3, 9], [24, 3, 9], [0, 15, 4]].forEach(([x, y, ty], k) => fireworks.burstAt(t + 0.6 + k * 0.3, new THREE.Vector3(a.x + x, a.y + y, a.z - 10), [0x6dff9e, 0xcfefff, 0xff82b4][k], 1.0, ty));
      } else if (ev === 'meteors') {
        // a meteor shower streaks over the valley while the words shine
        state.meteorStart = t;
        details.triggerWish?.(t);
      } else if (ev === 'runes') {
        audio.play('star');
        state.pulse = 1;
      } else if (ev.startsWith('dragon')) {
        const i = Number(ev.slice(6));
        const p = spell.getDragonEnd(i);
        fireworks.burstAt(t, p, SPELL_FW[i], 1.0, [6, 7, 10, 0, 1][i]);
        if (i === 0 || i === 4) audio.play('firework');
      } else if (ev === 'seal') {
        // the circle is sealed inside the star: one last golden bloom and a heartbeat through the tree
        const star = new THREE.Vector3(0, 13.2, 0);
        fireworks.burstAt(t, star, 0xffe2a0, 1.1, 1);
        fireworks.burstAt(t + 0.25, star.clone().add(new THREE.Vector3(0, 3, 0)), 0xff82b4, 0.8, 6);
        audio.play('bells');
        state.pulse = 1;
        state.moonPulse = 1;
      } else if (ev === 'strike') {
        // a meteor hits the snow
        if (t - lastStrikeSound > 0.18) { audio.play('firework'); lastStrikeSound = t; }
      } else if (ev === 'end') {
        endSpell();
      }
    }
  }
  let spellUiReturnTimer = 0;
  function endSpell() {
    // the page UI fades back only now, after the ultimate has completely finished
    document.body.classList.add('spell-ui-return');
    document.body.classList.remove('spell-active');
    clearTimeout(spellUiReturnTimer);
    spellUiReturnTimer = setTimeout(() => document.body.classList.remove('spell-ui-return'), 900);
    festival.setSkyTextSuppressed(false);
    spellFx.card.classList.remove('show');
    controls.enabled = true;
    spellCamInit = false;
    setCameraView('panorama');
    sceneState.textContent = '奇境全景 · 电影视角';
  }

  // ---------------- 星树之旅：雪橇绕树飞行时，圣诞树 / 照片爱心墙 / 礼花按航程依次上演 ----------------
  // s = revolutions flown around the tree (loop 1: s 0–1 low & wide, loop 2: s 1–2 a little higher,
  // s 2–4 the widening spiral into the sky, s 4–5 the glide home).
  const TOUR_STEPS = [
    { at: 0.0, form: 'tree', scatter: 0, wall: false },
    { at: 0.05, form: 'heart', scatter: 1, wall: true, title: '3D 照片玫瑰金爱心墙', sub: '我们的照片围成一颗心，正在为你跳动', fw: 'heart' },
    { at: 0.36, form: 'galaxy', scatter: 1, wall: false, title: '圣诞树变身 · 三臂旋转星河', sub: '万颗星光从树上散开，绕着你旋转' },
    { at: 0.6, form: 'helix', scatter: 1, wall: false, title: '圣诞树变身 · 极光双螺旋', sub: '' },
    { at: 0.82, form: 'party', scatter: 0, wall: false, title: '圣诞树变身 · 霓虹派对树', sub: '旋转木马和小镇一起亮起来', party: true },
    { at: 1.0, form: 'heart', scatter: 1, wall: true, title: '再看一眼 · 照片爱心墙', sub: '从高一点的地方看，整颗心都在发光', fw: 'heart' },
    { at: 1.42, form: 'tree', scatter: 0, wall: false, title: '万星重聚 · 璀璨圣诞树', sub: '抬头——要飞向礼花盛开的夜空了' },
    { at: 1.95, title: '星环升空', sub: '一圈比一圈更高，礼花在身边绽放', fw: 'sky' },
    { at: 3.3, form: 'party', scatter: 0, title: '夜空之巅 · 礼花盛典', sub: '整个圣诞奇境就在你脚下', fw: 'crown', party: true },
    { at: 3.75, form: 'tree', scatter: 0, title: '缓缓滑翔回家', sub: '圣诞树在下面等你' },
  ];
  let tourStep = -1;
  const TOUR_FW = [0xff7eb6, 0xffd478, 0x84ebff, 0x6ef5c4, 0xffa8d4, 0xc9a2ff];
  function updateSleighTour() {
    const tour = sleighRide.getTour();
    if (!tour) {
      if (tourStep !== -1) { tourStep = -1; photoWall.setHeartWallMode(false); }
      return;
    }
    let idx = 0;
    for (let i = 0; i < TOUR_STEPS.length; i += 1) if (tour.s >= TOUR_STEPS[i].at) idx = i;
    if (idx === tourStep) return;
    // a jump backwards means a new lap
    tourStep = idx;
    const step = TOUR_STEPS[idx];
    if (step.form) {
      tree.setFormation(step.form);
      state.scatterTarget = step.scatter;
      state.gathering = step.form === 'tree';
    }
    if (step.wall !== undefined) photoWall.setHeartWallMode(step.wall);
    state.pulse = Math.max(state.pulse, step.wall ? 0.85 : 0.7);
    if (step.party) { landmarks.triggerParty(); expansion.trigger('carousel'); expansion.trigger('ferris'); }
    if (step.fw === 'heart') {
      // two blooms flanking the heart wall, low enough to sit in the same frame
      fireworks.burstAt(simT + 0.6, new THREE.Vector3(-8, 12.5, 5), 0xff82b4, 0.75, 4);
      fireworks.burstAt(simT + 0.9, new THREE.Vector3(8, 12.5, 5), 0xffd77e, 0.75, 4);
      audio.play('firework');
    } else if (step.fw === 'sky') {
      environment.trigger('finale', simT);
    } else if (step.fw === 'crown') {
      // a crown of blooms all around the top of the spiral
      const p = tour.pos;
      const r = Math.hypot(p.x, p.z) * 0.8;
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2;
        const crownTypes = [9, 8, 4, 6, 2, 10, 11, 7];
        fireworks.burstAt(simT + k * 0.35, new THREE.Vector3(Math.cos(a) * r, p.y + 6 + (k % 3) * 3, Math.sin(a) * r), TOUR_FW[k % TOUR_FW.length], 1.0, crownTypes[k]);
      }
      environment.trigger('finale', simT);
      audio.play('firework');
    }
    if (step.title) {
      sleighShout(step.title, step.sub);
      if (step.form && step.form !== 'tree') audio.play(step.form === 'galaxy' ? 'scatter' : 'star');
    }
  }

  function updateTreeThemeCycle(t) {
    if (!treeThemeAuto || !letterDismissed) return;
    if (!nextTreeThemeAt) { nextTreeThemeAt = t + 28; return; }
    if (t < nextTreeThemeAt) return;
    nextTreeThemeAt = t + 30;
    const i = TREE_THEME_ORDER.indexOf(tree.getTheme());
    setTreeTheme(TREE_THEME_ORDER[(i + 1) % TREE_THEME_ORDER.length]);
  }

  // ---------------- 圣诞雪橇 · 环游夜空 ----------------
  const sleighHud = document.getElementById('sleigh-hud');
  const sleighVignette = document.getElementById('sleigh-vignette');
  const sleighBanner = document.getElementById('sleigh-banner');
  const sleighToggle = document.getElementById('sleigh-toggle');
  const sleighEls = {
    speed: document.getElementById('sleigh-speed'),
    alt: document.getElementById('sleigh-alt'),
    rings: document.getElementById('sleigh-rings'),
    gifts: document.getElementById('sleigh-gifts'),
    view: document.getElementById('sleigh-view'),
  };
  const SLEIGH_VIEWS = ['座位视角', '追随视角', '侧拍镜头', '环绕镜头'];
  let sleighHudAcc = 0;
  let sleighBellAt = 0;
  let sleighBannerTimer = 0;
  function sleighShout(text, sub = '') {
    if (!sleighBanner) return;
    sleighBanner.innerHTML = `<strong>${text}</strong>${sub ? `<small>${sub}</small>` : ''}`;
    sleighBanner.classList.remove('show');
    void sleighBanner.offsetWidth;
    sleighBanner.classList.add('show');
    clearTimeout(sleighBannerTimer);
    sleighBannerTimer = setTimeout(() => sleighBanner.classList.remove('show'), 2200);
  }
  function updateSleighHud(dt) {
    const st = sleighRide.getStats();
    if (sleighVignette) sleighVignette.style.setProperty('--boost', st.boost.toFixed(3));
    sleighHudAcc += dt;
    if (simT - sleighBellAt > 5.5) {
      sleighBellAt = simT;
      audio.play('bells');
    }
    if (sleighHudAcc < 0.12) return;
    sleighHudAcc = 0;
    sleighEls.speed.textContent = String(Math.round(st.speed * 3.6 * 6));
    sleighEls.alt.textContent = String(Math.round(st.altitude * 8));
    sleighEls.rings.textContent = `${st.rings}/${st.ringTotal}`;
    sleighEls.gifts.textContent = String(st.gifts);
  }
  function setSleighRide(enabled) {
    if (enabled === sleighRide.isActive()) return;
    if (enabled) {
      if (document.body.classList.contains('letter-open')) return;
      if (openWorld.isExploreActive()) setExploreMode(false);
      setSettings(false);
      setWishModal(false);
      setMagicDock(false);
      if (!document.getElementById('gallery').hidden) document.getElementById('gallery').hidden = true;
      introFinished = true;
      cameraTransition = null;
      controls.enabled = false;
      controls.autoRotate = false;
      sleighRide.start(camera);
      const routeEl = document.getElementById('sleigh-route');
      if (routeEl) routeEl.textContent = sleighRide.getRoute().label;
      sleighBellAt = simT;
      audio.play('bells');
      audio.play('whoosh');
      sceneState.textContent = '圣诞雪橇 · 环游夜空';
      sleighShout('驯鹿们，出发！', sleighRide.getRoute().name === 'orbit' ? '先绕着圣诞树看它变身，再一圈圈飞向礼花夜空' : '坐稳啦 · 穿过星环，向奇境投下礼物');
    } else {
      sleighRide.stop();
      sleighRide.setBoost(false);
      camera.up.set(0, 1, 0);
      controls.enabled = true;
      cameraTransition = null;
      setCameraView('panorama');
      sceneState.textContent = '奇境全景 · 电影视角';
      showToast('平稳降落', '驯鹿们带着雪橇继续巡游夜空，随时按 R 再次起飞。', 3200);
      audio.play('ui');
    }
    document.body.classList.toggle('sleigh-mode', enabled);
    if (sleighHud) sleighHud.hidden = !enabled;
    sleighToggle?.setAttribute('aria-pressed', String(enabled));
  }
  sleighToggle?.addEventListener('click', () => setSleighRide(!sleighRide.isActive()));
  document.querySelectorAll('[data-sleigh-route]').forEach((b) => b.addEventListener('click', () => {
    const name = b.dataset.sleighRoute;
    document.querySelectorAll('[data-sleigh-route]').forEach((x) => x.classList.toggle('active', x === b));
    if (sleighRide.isActive()) { sleighRide.setRoute(name); setSettings(false); return; }
    sleighRide.setRoute(name);
    setSleighRide(true);
  }));

  function triggerNearbyLandmark() {
    const lm = openWorld.getNearestInteractable();
    if (!lm) return false;
    audio.play('star');
    if (lm.id === 'palace') {
      grandArch.triggerPalace();
      fireworks.spectacle(simT);
      showToast('极光水晶城堡共鸣', '五座尖塔点亮皇家礼花！');
    } else if (lm.id === 'campfire') {
      expansion.trigger('campfire');
      openWorld.boostStamina(100);
      showToast('冰湖暖炉营火', '炉火升腾，体能星槽已完全回复！');
    } else if (lm.id === 'gazebo') {
      landmarks.gazebo.trigger();
      setWishModal(true);
    } else if (lm.id === 'ferris') {
      expansion.trigger('ferris');
      showToast('极光摩天轮加速', '十二座暖光轿厢正全速旋转！');
    } else if (lm.id === 'carousel') {
      expansion.trigger('carousel');
      showToast('圣诞旋转木马', '鎏金木马随冬夜旋律起舞！');
    } else if (lm.id === 'clocktower') {
      expansion.trigger('clocktower');
      showToast('北极午夜钟楼', '圣诞金钟回荡在整个极光雪谷！');
    } else if (lm.id === 'windmill') {
      expansion.trigger('windmill');
      showToast('冰晶星光风车', '风车巨翼乘极光疾风旋转！');
    } else if (lm.id === 'market') {
      fireworks.burstAt(simT, new THREE.Vector3(14.5, 5.2, 9.2), 0xffd77e, 0.72);
      openWorld.boostStamina(60);
      showToast('北极圣诞集市', '热可可香气弥漫，体能已补充！');
    } else if (lm.id === 'tree') {
      state.pulse = 1;
      fireworks.burstAt(simT, new THREE.Vector3(0, 12.8, 0), 0xffd77e, 0.85);
      // Collect next nearby unopened gift automatically if standing at the tree!
      const nextGift = tree.gifts.findIndex((_, idx) => !collectedGifts.has(idx));
      if (nextGift >= 0) {
        const gPos = tree.openGift(nextGift);
        if (gPos) fireworks.burstAt(simT, gPos, 0xffd37a, 0.55);
        collectGift(nextGift);
      } else {
        showToast('圣诞圣树广场', '圣树共鸣，璀璨星光漫过整片雪原！');
      }
    }
    return true;
  }

  exploreToggle?.addEventListener('click', () => setExploreMode(!openWorld.isExploreActive()));
  document.getElementById('gta-exit-btn')?.addEventListener('click', () => setExploreMode(false));
  document.getElementById('gta-wheel-btn')?.addEventListener('click', () => setWeaponWheel(!openWorld.isWeaponWheelOpen()));
  document.getElementById('gta-attack-btn')?.addEventListener('click', () => openWorld.attack(simT, camera));
  document.querySelectorAll('#gta-weapon-bar .gw-slot').forEach((btn) => {
    btn.addEventListener('click', () => openWorld.setWeapon(Number(btn.dataset.weapon)));
  });
  document.querySelectorAll('#weapon-wheel .ww-sector').forEach((sec) => {
    sec.addEventListener('pointerenter', () => {
      const idx = Number(sec.dataset.wheelSlot);
      if (WEAPONS[idx]) updateWeaponUI(WEAPONS[idx], idx);
    });
    sec.addEventListener('click', () => {
      openWorld.setWeapon(Number(sec.dataset.wheelSlot));
      setWeaponWheel(false);
    });
  });
  weaponWheel?.querySelector('.ww-backdrop')?.addEventListener('click', () => setWeaponWheel(false));

  function updateMeteors() {
    const elapsed = simT - state.meteorStart;
    meteors.forEach((line, index) => {
      const age = elapsed - line.userData.offset;
      line.visible = age > 0 && age < 1.35;
      if (!line.visible) return;
      const progress = age / 1.35;
      const x = line.userData.x + 28 - progress * 38;
      const y = line.userData.y - progress * 17;
      const z = line.userData.z;
      const positions = line.geometry.attributes.position;
      positions.setXYZ(0, x, y, z);
      positions.setXYZ(1, x + 5.5, y + 2.8, z);
      positions.needsUpdate = true;
      line.material.opacity = Math.sin(progress * Math.PI) * (0.45 + hash01(index, 44) * 0.45);
    });
  }

  function updateWorldTooltip() {
    // Silent optical hover only: never show floating hover text boxes over 3D content
    worldTooltip.hidden = true;
    if (luxuryReticle) luxuryReticle.hidden = true;
  }

  function sample(t, dt, seeking = false) {
    const local = ((t % DURATION) + DURATION) % DURATION;
    if (seeking) {
      state.scatter = 0;
      state.scatterTarget = 0;
      state.pulse = 0;
      state.wind = 0;
      state.expansion = 0;
      state.moonPulse = 0;
      state.sleighSignal = 0;
      state.meteorStart = -100;
      state.cameraPush = 0;
    } else {
      state.scatter = damp(state.scatter, state.scatterTarget, state.scatterTarget > state.scatter ? 1.35 : 2.25, dt);
      state.windTarget += (0 - state.windTarget) * (1 - Math.exp(-0.32 * dt));
      const gust = Math.pow(Math.max(0, Math.sin((local * Math.PI) / 12)), 12) * 0.5;
      state.wind = damp(state.wind, state.windTarget + gust + (spell.isActive() ? spell.getAtmosphere().wind : 0), 2.2, dt);
      state.expansion = damp(state.expansion, state.expansionTarget, 2.4, dt);
      state.pulse = Math.max(0, state.pulse - dt * 0.52);
      state.moonPulse = Math.max(0, state.moonPulse - dt * 0.35);
      state.sleighSignal = Math.max(0, state.sleighSignal - dt * 0.08);
      state.cameraPush = damp(state.cameraPush, 0, 2.2, dt);
      audio.setWind(state.wind);
      if (state.gathering && state.scatter < 0.065) {
        state.gathering = false;
        state.pulse = 1;
        sceneState.textContent = '圣诞树已完整重聚';
      }
      if (autoPinch) {
        const age = t - autoPinch.start;
        const index = autoPinch.index;
        tempPosition.set(Math.sin(age * 0.8) * 7, 5 + Math.sin(age * 1.3) * 2.4, 4 + Math.cos(age * 0.8) * 3);
        tree.moveGrabbed(index, tempPosition);
        if (age > 4.2) {
          tree.release(index);
          fireworks.burstAt(t, tree.floating[index].position, 0x9edff0, 0.4);
          setActiveMagic('release', tree.floating[index].position);
          autoPinch = null;
          sceneState.textContent = '星光已经轻轻释放';
        }
      }
    }

    const moodLerp = seeking ? 1 : clamp(dt * 2.2, 0.02, 0.2);
    scene.background.lerp(moodTargets.bg, moodLerp);
    scene.fog.color.lerp(moodTargets.fog, moodLerp);
    scene.fog.density = damp(scene.fog.density, moodTargets.fogDensity, 2.2, dt);
    hemisphere.color.lerp(moodTargets.hemiSky, moodLerp);
    hemisphere.groundColor.lerp(moodTargets.hemiGround, moodLerp);
    hemisphere.intensity = damp(hemisphere.intensity, moodTargets.hemiIntensity, 2.2, dt);
    moonKey.color.lerp(moodTargets.moonColor, moodLerp);
    moonKey.intensity = damp(moonKey.intensity, moodTargets.moonIntensity + state.moonPulse * 1.4, 3.0, dt);
    auroraFill.color.lerp(moodTargets.fillColor, moodLerp);
    auroraFill.intensity = damp(auroraFill.intensity, moodTargets.fillIntensity + state.moonPulse * 1.8, 3.0, dt);
    bounce.color.lerp(moodTargets.warmColor, moodLerp);
    bounce.intensity = damp(bounce.intensity, moodTargets.warmIntensity + state.pulse * 8, 3.5, dt);
    lens.compositeUniforms.uStreakTint.value.lerp(moodTargets.streakTint, moodLerp);
    baseExposure = seeking ? moodTargets.exposure : damp(baseExposure, moodTargets.exposure, 2.2, dt);
    // 秘术卷轴: signature ultimates relight the whole world in their own colours
    const msr = spell.isActive() && spell.getModeScreen ? spell.getModeScreen() : null;
    if (msr && msr.relight && msr.relight.k > 0.001) {
      const R = msr.relight; const k = R.k;
      hemisphere.color.lerp(R.hemiSky, k);
      hemisphere.groundColor.lerp(R.hemiGround, k);
      moonKey.color.lerp(R.moon, k);
      auroraFill.color.lerp(R.fill, k);
      bounce.color.lerp(R.fill, k * 0.6);
      scene.fog.color.lerp(R.fog, k);
      scene.background.lerp(R.bg, k);
      const fogTarget = moodTargets.fogDensity * (1 + (R.fogMul - 1) * k);
      scene.fog.density += (fogTarget - scene.fog.density) * Math.min(1, dt * 6);
      hemisphere.intensity = damp(hemisphere.intensity, moodTargets.hemiIntensity * (1 + (R.lightMul - 1) * k), 4, dt);
    }
    if (spell.isActive()) {
      const atm = spell.getAtmosphere();
      const msx = spell.getModeScreen ? spell.getModeScreen() : null;
      const expo = msx && msx.relight && msx.relight.expo ? 1 + (msx.relight.expo - 1) * Math.max(msx.relight.k, msx.k || 0) : 1;
      renderer.toneMappingExposure = baseExposure * atm.exposure * expo;   // night-themed ultimates get a lift so they never read as dark
      // signature ultimates: only true highlights bloom, so the frame stays crisp instead of milky
      const sig = spell.getModeScreen ? spell.getModeScreen() : null;
      const sk = sig ? sig.k : 0;
      bloom.strength = bloomBaseStrength * (1 + atm.bloom) * (1 - 0.22 * sk);
      bloom.threshold = bloomBaseThreshold + 0.14 * sk;
    } else {
      renderer.toneMappingExposure = baseExposure;
      if (bloom.strength !== bloomBaseStrength) bloom.strength = bloomBaseStrength;
      if (bloom.threshold !== bloomBaseThreshold) bloom.threshold = bloomBaseThreshold;
    }

    const intro = seeking || introFinished || !letterDismissed ? 1 : smoothstep(0.0, 0.72, introProgress);
    tree.update(local, dt, {
      scatter: Math.max(state.scatter, state.expansion * 0.22),
      pulse: state.pulse,
      wind: state.wind,
      pixelRatio: state.pixelRatio,
      motionScale: state.motionScale,
      intro,
      cameraDistance: Math.hypot(camera.position.x, camera.position.y - 6, camera.position.z),
    });
    const spellAtm = spell.isActive() ? spell.getAtmosphere() : null;
    const envPulse = spellAtm ? Math.max(state.pulse, spellAtm.env) : state.pulse;
    environment.setSkyOverride(spellAtm && spellAtm.sky && spellAtm.sky.k > 0.001 ? spellAtm.sky : null);
    environment.update(local, state.wind, state.pixelRatio, state.motionScale, state.sleighSignal, t, envPulse, seeking);
    landmarks.update(local, seeking ? 1 / 60 : dt, state.motionScale);
    fauna.update(local, seeking ? 1 / 60 : dt, state.motionScale);
      expansion.update(t, dt, { motionScale: state.motionScale, pulse: state.pulse });
      skySpectacle.update(t, { pixelRatio: state.pixelRatio, pulse: envPulse });
      skyMountainDecor.update(t, { pixelRatio: state.pixelRatio, pulse: envPulse });
      grandArch.update(t, dt, { pixelRatio: state.pixelRatio, pulse: envPulse });
      festival.update(t, seeking ? 1 / 60 : dt, { pixelRatio: state.pixelRatio, motionScale: state.motionScale, pulse: envPulse, camera });
      if (!seeking) staticBatcher.update(dt);
      if (!seeking) sleighRide.update(t, dt, { pixelRatio: state.pixelRatio, motionScale: state.motionScale });
      if (!seeking) updateTreeThemeCycle(t);
      if (!seeking) updateTreeShow(t);
      if (!seeking) updateSleighTour();
      if (!seeking && spell.isActive()) handleSpellEvents(spell.update(t, dt, { pixelRatio: state.pixelRatio, camera }), t);
    assetPipeline.update(seeking ? 0 : dt);
    if (!seeking && state.motionScale > 0.2 && t >= nextAmbientFirework) {
      nextAmbientFirework = t + 2.4 + hash01(ambientFwCount, 91) * 1.6;
      const fwAngle = -2.45 + hash01(ambientFwCount, 92) * 2.6;
      const fwRad = 20 + hash01(ambientFwCount, 93) * 16;
      const fwY = 13.5 + hash01(ambientFwCount, 94) * 10.5;
      const fwColor = AMBIENT_FW_COLORS[ambientFwCount % AMBIENT_FW_COLORS.length];
      fireworks.burstAt(t, new THREE.Vector3(Math.cos(fwAngle) * fwRad, fwY, Math.sin(fwAngle) * fwRad), fwColor, 0.52);
      // Companion symphony firework burst across the opposite side of the sky
      if (ambientFwCount % 2 === 0) {
        const cAngle = fwAngle + (hash01(ambientFwCount, 95) > 0.5 ? 0.65 : -0.65);
        const cCol = AMBIENT_FW_COLORS[(ambientFwCount + 2) % AMBIENT_FW_COLORS.length];
        fireworks.burstAt(t + 0.22, new THREE.Vector3(Math.cos(cAngle) * (fwRad + 4), fwY + 2.4, Math.sin(cAngle) * (fwRad + 4)), cCol, 0.44);
      }
      ambientFwCount += 1;
    }
    photoWall.update(local, seeking ? 1 / 60 : dt, {
      scatter: Math.max(state.scatter, state.expansion * 0.22),
      wind: state.wind,
      pulse: state.pulse,
      motionScale: state.motionScale,
      pixelRatio: state.pixelRatio,
    });
    details.update(local, state.wind, state.pixelRatio, t, state.motionScale, seeking ? 1 / 60 : dt);
    magicShow.update(t, seeking ? 0 : dt, state.wind, state.pixelRatio, state.motionScale, seeking);
    pointerMagic.update(seeking ? 0 : dt, state.pixelRatio);
    openWorld.update(t, seeking ? 0 : dt, openWorld.isExploreActive() ? camera : null, { motionScale: state.motionScale });
    if (openWorld.isExploreActive() && !seeking) {
      shadowFrameSkip = (shadowFrameSkip + 1) % 2;
      if (shadowFrameSkip === 0) renderer.shadowMap.needsUpdate = true;
      const stats = openWorld.getStats();
      if (gtaStaminaFill) gtaStaminaFill.style.width = `${stats.stamina}%`;
      const near = openWorld.getNearestInteractable();
      if (interactPrompt) {
        interactPrompt.hidden = !near || openWorld.isWeaponWheelOpen();
        if (near) {
          if (interactName) interactName.textContent = near.name;
          if (interactAction) interactAction.textContent = near.action;
        }
      }
      openWorld.renderRadar(gtaRadarCanvas, tree.gifts, collectedGifts);
    }
    giftBeacon.visible = !seeking && t < giftBeaconUntil;
    if (giftBeacon.visible) {
      const pulse = 1 + Math.sin(t * 4) * 0.14;
      beaconRing.scale.setScalar(pulse);
      beaconStar.rotation.y = t * 2;
      beaconStar.position.y = 0.55 + Math.sin(t * 3) * 0.12;
    }
    environment.moon.material.emissiveIntensity = 0.88 + state.moonPulse * 3.4;
    fireworks.update(t, state.pixelRatio);
    lens.compositeUniforms.uPulse.value = state.pulse;
    lens.raysUniforms.uTime.value = local;
    filmFinish.uniforms.uTime.value = local;
    applySpellScreenFx();
    updateMeteors();
  }

  function updateCamera(t, dt, seeking = false) {
    if (!seeking && spell.isActive()) {
      applySpellCamera(t, dt);
      return;
    }
    if (!seeking && sleighRide.isActive()) {
      sleighRide.applyCamera(camera, dt, { x: state.mouseNdcX || 0, y: state.mouseNdcY || 0 });
      updateSleighHud(dt);
      return;
    }
    if (!seeking && openWorld.isExploreActive()) {
      updateWorldTooltip();
      return;
    }
    if (seeking) {
      cameraTransition = null;
      camera.position.copy(panoramaView().position);
      controls.target.copy(panoramaView().target);
      controls.autoRotate = false;
    } else if (!letterDismissed) {
      const orbitA = t * 0.055;
      camera.position.set(Math.sin(orbitA) * 16 + 7.5, 4.8 + Math.sin(t * 0.18) * 0.6, Math.cos(orbitA) * 16 + 7.5);
      controls.target.set(0, 6.2, -1.2);
    } else if (!introFinished && !cameraTransition) {
      const progress = smoothstep(0, 1, introProgress);
      camera.position.lerpVectors(INTRO_POSITION, panoramaView().position, progress);
      controls.target.lerpVectors(INTRO_TARGET, panoramaView().target, progress);
      if (progress >= 1) {
        introFinished = true;
        sceneState.textContent = '圣诞奇境已经苏醒';
      }
    } else if (cameraTransition) {
      const progress = smoothstep(0, 1.45, (performance.now() - cameraTransition.start) / 1000);
      camera.position.lerpVectors(cameraTransition.fromPosition, cameraTransition.toPosition, progress);
      controls.target.lerpVectors(cameraTransition.fromTarget, cameraTransition.toTarget, progress);
      if (progress >= 1) cameraTransition = null;
    } else if (state.motionScale >= 0.5 && activeCameraView === 'panorama') {
      const nextPx = damp(state.parallaxX, state.mouseNdcX * 0.35, 2.2, dt);
      const nextPy = damp(state.parallaxY, state.mouseNdcY * 0.18, 2.2, dt);
      camera.position.x += nextPx - state.parallaxX;
      camera.position.y += nextPy - state.parallaxY;
      state.parallaxX = nextPx;
      state.parallaxY = nextPy;
    }
    if (!seeking && letterDismissed && t < autoRotateUntil && !cameraTransition) rotateCamera(dt * 0.0035 * Math.max(0.25, state.motionScale), 0, false);
    controls.autoRotate = !seeking && letterDismissed && introFinished && state.motionScale === 1 && t >= autoRotateUntil && t - lastCameraInput > 12 && !cameraTransition;
    const targetFov = panoramaFov() + state.expansion * 4.5 + state.cameraPush * Math.max(0.25, state.motionScale);
    camera.fov = damp(camera.fov, targetFov, 3, dt);
    camera.updateProjectionMatrix();
    controls.update(dt);
    updateWorldTooltip();
  }

  // ---- Frame-cost probe ----
  // When frames look slow, measure one frame synchronously (gl.finish before/after) to learn the
  // REAL CPU+GPU cost. This separates a genuinely overloaded GPU from a browser that merely caps
  // rAF at 30 Hz (embedded preview panes, Safari Low Power Mode), so we never downgrade for nothing.
  // GPU timer queries are not used: on ANGLE/Metal they over-report by 2-4x.
  const glCtx = renderer.getContext();
  let cpuEMA = 0;
  let simEMA = 0;
  let probeRequested = false;
  let probeMs = 0;
  let probeAt = -1e9;
  const workLoadMs = (now) => {
    if (now - probeAt < 4000) return Math.max(probeMs + 1.2, cpuEMA);
    return frameEMA;
  };

  // ---- 奇境中枢：帧率读数 + 迷你曲线 ----
  const hubFps = document.getElementById('hub-fps');
  const hubToggleEl = document.getElementById('settings-toggle');
  const perfRes = document.getElementById('perf-res');
  const perfCalls = document.getElementById('perf-calls');
  const fpsSpark = document.getElementById('fps-spark');
  const fpsSparkCtx = fpsSpark?.getContext('2d');
  const fpsHistory = [];
  const drawSize = new THREE.Vector2();
  function updateHubPerf(value, calls) {
    const shown = Math.min(144, Math.max(1, value));
    fpsHistory.push(shown);
    if (fpsHistory.length > 40) fpsHistory.shift();
    const grade = shown >= 55 ? 'good' : shown >= 40 ? 'ok' : 'low';
    if (hubFps) hubFps.textContent = String(shown);
    if (hubToggleEl) hubToggleEl.dataset.fps = grade;
    if (qualityPillFps) qualityPillFps.textContent = String(shown);
    if (settings.hidden) return;
    renderer.getDrawingBufferSize(drawSize);
    if (perfRes) perfRes.textContent = `${drawSize.x} × ${drawSize.y}`;
    if (perfCalls) perfCalls.textContent = `${calls} 次绘制`;
    if (!fpsSparkCtx) return;
    const W = fpsSpark.width;
    const H = fpsSpark.height;
    fpsSparkCtx.clearRect(0, 0, W, H);
    const top = Math.max(65, ...fpsHistory);
    const y = (v) => H - 3 - (v / top) * (H - 6);
    fpsSparkCtx.strokeStyle = 'rgba(255,255,255,0.12)';
    fpsSparkCtx.setLineDash([2, 3]);
    fpsSparkCtx.beginPath(); fpsSparkCtx.moveTo(0, y(60)); fpsSparkCtx.lineTo(W, y(60)); fpsSparkCtx.stroke();
    fpsSparkCtx.setLineDash([]);
    const step = W / 39;
    const x0 = W - (fpsHistory.length - 1) * step;
    const grad = fpsSparkCtx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(255,214,130,0.42)');
    grad.addColorStop(1, 'rgba(255,214,130,0)');
    fpsSparkCtx.beginPath();
    fpsHistory.forEach((v, i) => (i ? fpsSparkCtx.lineTo(x0 + i * step, y(v)) : fpsSparkCtx.moveTo(x0, y(v))));
    fpsSparkCtx.strokeStyle = grade === 'low' ? '#ff9a8a' : '#ffd98a';
    fpsSparkCtx.lineWidth = 1.6;
    fpsSparkCtx.stroke();
    fpsSparkCtx.lineTo(W, H); fpsSparkCtx.lineTo(x0, H); fpsSparkCtx.closePath();
    fpsSparkCtx.fillStyle = grad;
    fpsSparkCtx.fill();
  }

  function draw(t, seeking = false) {
    renderer.info.reset();
    camera.updateMatrixWorld();
    updateLensLights();
    if (probeRequested && !seeking) {
      probeRequested = false;
      glCtx.finish();
      const p0 = performance.now();
      composer.render();
      glCtx.finish();
      const ms = performance.now() - p0;
      probeMs = performance.now() - probeAt > 4000 ? ms : probeMs * 0.5 + ms * 0.5;
      probeAt = performance.now();
    } else {
      composer.render();
    }
    hud.style.display = paused ? 'none' : '';
    framesSinceHud += 1;
    if (!paused && t - lastHudUpdate > 1) {
      fps = Math.round(1000 / Math.max(1, frameEMA));
      framesSinceHud = 0;
      lastHudUpdate = t;
      hud.textContent = `${fps} 帧/秒 · ${renderer.info.render.calls} 次绘制 · ${Math.round(renderer.info.render.triangles / 1000)}K 三角面`;
      updateHubPerf(fps, renderer.info.render.calls);
    }
  }

  const frameLoop = (now) => {
    const rawDt = Math.max(0, (now - previousTime) / 1000);
    const dt = Math.min(rawDt, 0.05);
    previousTime = now;
    if (paused) return;
    const workStart = performance.now();
    if (letterDismissed && !introFinished) {
      introProgress = clamp((now - introStartedAt) / 3600);
    }
    const rawMs = Math.min(rawDt * 1000, 250);
    frameJitter = frameJitter * 0.92 + Math.abs(rawMs - frameEMA) * 0.08;
    frameEMA = frameEMA * 0.92 + rawMs * 0.08;
    // 可变步长子步进：每一帧都推进模拟（最长 1/60 s 一步），
    // 在 90/120/144Hz 屏幕上不再出现“重复帧”造成的抖动，60Hz 下行为与之前一致。
    let remaining = dt;
    let steps = 0;
    const simStart = performance.now();
    while (remaining > 1e-5 && steps < 3) {
      const step = Math.min(remaining, 1 / 40);
      const sim = step * spell.getTimeScale(simT); // hit-stop: the world freezes for a beat on impact
      simT += sim;
      sample(simT, sim);
      remaining -= step;
      steps += 1;
    }
    updateCamera(simT, dt);
    simEMA = simEMA * 0.9 + (performance.now() - simStart) * 0.1;
    // 自适应画质：优先保持画质与清晰度。启动阶段的着色器编译会造成短暂尖峰，
    // 因此等 6 秒后、以 1.2 秒为间隔连续 3 次低于约 47 FPS 才降档，避免“误降档”。
    // 只降不升：rAF 在 60Hz 屏上会封顶 16.7ms，此时无法判断高画质是否还有余量；
    // 需要更高画质可由用户手动选择。
    // 自适应分辨率（以真实帧间隔为准）：
    // Metal/ANGLE 上 gl.finish 不会真正等待 GPU，用它测出的“负载”永远很低，导致 GPU 吃满时停在 40 帧不降。
    // 现在直接看帧间隔：低于约 57 帧就平滑降低渲染像素（CAS 锐化保持清晰），有余量时再缓慢回升；
    // 浏览器本身封顶 30Hz（嵌入式预览、低电量模式）的情况通过“帧间隔恒定在 33ms 附近、几乎无抖动”识别并忽略。
    // 秘术施放期间锁定全分辨率：这十几秒的电影镜头宁可偶尔掉帧，也不能糊；照片和特效必须锐利
    const spellSharp = spell.isActive();
    if (spellSharp && dynResScale < SPELL_RES_FLOOR) {
      dynResScale = SPELL_RES_FLOOR;
      fastResStreak = 0;
      applyRenderResolution(QUALITY_PRESETS[qualityTier]);
    }
    if (spellSharp !== spellSharpOn) {
      spellSharpOn = spellSharp;
      const base = (QUALITY_PRESETS[qualityTier].msaa || 0) === 0 ? 0.52 : 0.2;
      filmFinish.uniforms.uSharpness.value = base + (1 - dynResScale) * 0.6 + (spellSharp ? 0.18 : 0);
    }
    if (!spellSharp && qualityMode === 'auto' && letterDismissed && !document.body.classList.contains('letter-open') && now - introStartedAt > 2500 && now - lastAutoCheck > 600) {
      lastAutoCheck = now;
      const tierIndex = QUALITY_ORDER.indexOf(qualityTier);
      const capped = frameEMA > 30.5 && frameEMA < 36 && frameJitter < 2.2;
      if (capped && now - probeAt > 3000) probeRequested = true;
      const probeFresh = now - probeAt < 4000;
      const load = capped ? (probeFresh ? workLoadMs(now) : 0) : frameEMA;
      const slow = load > 17.6;
      if (slow && dynResScale > DYN_RES_MIN) {
        resCeiling = Math.max(DYN_RES_MIN, dynResScale - 0.03);
        resCeilingUntil = now + 25000;
        dynResScale = Math.max(DYN_RES_MIN, dynResScale - (load > 24 ? 0.12 : 0.06));
        fastResStreak = 0;
        applyRenderResolution(QUALITY_PRESETS[qualityTier]);
      } else if (!slow && load > 0 && load < 17.2 && dynResScale < 1) {
        fastResStreak += 1;
        const ceiling = now < resCeilingUntil ? resCeiling : 1;
        if (fastResStreak >= 5 && dynResScale < ceiling - 0.005) {
          fastResStreak = 0;
          dynResScale = Math.min(ceiling, dynResScale + 0.04);
          applyRenderResolution(QUALITY_PRESETS[qualityTier]);
        }
      } else fastResStreak = 0;
      if (introFinished && now - introStartedAt > 6000 && load > 20.5 && dynResScale <= DYN_RES_MIN && tierIndex >= 0 && tierIndex < QUALITY_ORDER.length - 1) slowTierStreak += 1;
      else slowTierStreak = 0;
      autoQualityLog.push({ t: Math.round(now - introStartedAt), ms: Math.round(frameEMA * 10) / 10, jit: Math.round(frameJitter * 10) / 10, cpu: Math.round(cpuEMA * 10) / 10, load: Math.round(load * 10) / 10, res: dynResScale, tier: qualityTier, streak: slowTierStreak });
      if (autoQualityLog.length > 40) autoQualityLog.shift();
      if (slowTierStreak >= 4 && now - lastQualityChange > 4000) {
        dynResScale = 0.85;
        applyQuality(QUALITY_ORDER[tierIndex + 1]);
        slowTierStreak = 0;
      }
    }
    if (introFinished && staticBatcher.done) detailCuller.update(dt);
    draw(simT);
    const work = performance.now() - workStart;
    cpuEMA = cpuEMA === 0 ? work : cpuEMA * 0.92 + Math.min(work, 100) * 0.08;
  };
  renderer.setAnimationLoop(frameLoop);

  let pointerStart = null;
  let lastEmptyTap = { time: -1000, x: 0, y: 0 };
  const snowPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.06);
  const emptyPoint = new THREE.Vector3();
  let lastHoverCheck = 0;
  function setRayPointer(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
  }
  function getInteractiveTargets() {
    return [
      ...photoWall.frames.filter((frame) => frame.visible),
      tree.star,
      ...tree.gifts,
      ...details.lanterns,
      ...tree.floating,
      landmarks.train.engine,
      ...landmarks.train.cars.map((c) => c.mesh),
      landmarks.colonnade.root,
      landmarks.gazebo.root,
      ...landmarks.astrolabes.map((a) => a.group),
      ...fauna.foxes,
      ...fauna.penguins,
      ...fauna.bunnies,
      ...fauna.reindeer,
      ...expansion.interactives,
      ...grandArch.interactives,
      environment.moon,
    ];
  }
  let gtaDragging = false;
  let gtaLastX = 0;
  let gtaLastY = 0;
  renderer.domElement.addEventListener('contextmenu', (e) => {
    if (openWorld.isExploreActive()) e.preventDefault();
  });
  renderer.domElement.addEventListener('pointerdown', (event) => {
    pointerStart = { x: event.clientX, y: event.clientY };
    if (openWorld.isExploreActive() && !openWorld.isWeaponWheelOpen()) {
      gtaLastX = event.clientX;
      gtaLastY = event.clientY;
      if (event.button === 2) {
        openWorld.setAiming(true);
        aimReticle?.classList.add('aiming');
        gtaDragging = true;
      } else if (event.button === 0) {
        gtaDragging = true;
        openWorld.attack(simT, camera);
      }
    }
  });
  window.addEventListener('pointerup', (event) => {
    if (openWorld.isExploreActive()) {
      if (event.button === 2) {
        openWorld.setAiming(false);
        aimReticle?.classList.remove('aiming');
      }
      if (event.buttons === 0) gtaDragging = false;
    }
  });
  renderer.domElement.addEventListener('pointermove', (event) => {
    const rect = renderer.domElement.getBoundingClientRect();
    state.mouseNdcX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    state.mouseNdcY = -(((event.clientY - rect.top) / rect.height) * 2 - 1);

    if (openWorld.isExploreActive()) {
      if (document.pointerLockElement === renderer.domElement) {
        openWorld.addLookDelta(event.movementX, event.movementY);
      } else if (gtaDragging || openWorld.isAiming()) {
        openWorld.addLookDelta(event.clientX - gtaLastX, event.clientY - gtaLastY);
        gtaLastX = event.clientX;
        gtaLastY = event.clientY;
      }
      renderer.domElement.style.cursor = openWorld.isWeaponWheelOpen() ? 'default' : 'crosshair';
      return;
    }

    const now = performance.now();
    if (now - lastHoverCheck < 50 || event.pointerType !== 'mouse' || document.body.classList.contains('letter-open')) return;
    lastHoverCheck = now;
    setRayPointer(event);
    const hits = raycaster.intersectObjects(getInteractiveTargets(), true);
    worldTooltip.hidden = true;
    if (luxuryReticle) luxuryReticle.hidden = true;
    if (!hits.length) {
      photoWall.setHovered(null);
      tree.setHovered(null);
      details.setHovered(-1);
      hoveredWorldObject = null;
      renderer.domElement.style.cursor = 'grab';
      return;
    }

    const data = hits[0].object.userData;
    renderer.domElement.style.cursor = 'pointer';
    hoveredWorldObject = null;
    photoWall.setHovered(data.interactive === 'photo' ? data.photoId : null);
    details.setHovered(data.interactive === 'lantern' ? data.lanternIndex : -1);

    if (data.interactive === 'star') {
      tree.setHovered({ type: 'star' });
    } else if (data.interactive === 'gift') {
      tree.setHovered({ type: 'gift', index: data.giftIndex });
    } else if (data.interactive === 'floating') {
      tree.setHovered({ type: 'floating', index: data.floatIndex });
    } else {
      tree.setHovered(null);
    }
  }, { passive: true });
  renderer.domElement.addEventListener('pointerleave', () => {
    photoWall.setHovered(null);
    tree.setHovered(null);
    details.setHovered(-1);
    hoveredWorldObject = null;
    worldTooltip.hidden = true;
    if (luxuryReticle) luxuryReticle.hidden = true;
  });
  renderer.domElement.addEventListener('pointerup', (event) => {
    if (document.body.classList.contains('letter-open') || openWorld.isExploreActive()) return;
    if (!pointerStart || Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 6) { pointerStart = null; return; }
    pointerStart = null;
    if (spell.isActive()) {
      // 秘术互动: while an ultimate plays, every tap on the sky blooms a firework in its colours,
      // plus (for the signature ultimates) a burst of its own icons — snowflakes, stars, butterflies, hearts
      setRayPointer(event);
      raycaster.ray.at(34, emptyPoint);
      emptyPoint.y = Math.max(8, emptyPoint.y);
      const pan2 = clamp(pointer.x, -0.8, 0.8);
      fireworks.burstAt(simT, emptyPoint.clone(), SPELL_FW[Math.floor(Math.random() * SPELL_FW.length)], 0.78);
      spell.tap(emptyPoint.clone());
      audio.play(Math.random() < 0.5 ? 'star' : 'firework', pan2);
      return;
    }
    spawnClickRipple(event.clientX, event.clientY);
    setRayPointer(event);
    const pan = clamp(pointer.x, -0.8, 0.8);
    const hits = raycaster.intersectObjects(getInteractiveTargets(), true);
    if (!hits.length) {
      const hitGround = raycaster.ray.intersectPlane(snowPlane, emptyPoint) && emptyPoint.distanceTo(camera.position) < 55;
      if (!hitGround) {
        // User clicked the night sky -> launch a lush layered firework burst right at that sky point!
        raycaster.ray.at(28, emptyPoint);
        emptyPoint.y = Math.max(10.5, emptyPoint.y);
        const clickCol = AMBIENT_FW_COLORS[Math.floor(Math.random() * AMBIENT_FW_COLORS.length)];
        fireworks.burstAt(simT, emptyPoint, clickCol, 0.92);
        audio.play('firework', pan);
      } else {
        magicShow.cast('release', simT, emptyPoint);
        const radialDist = Math.hypot(emptyPoint.x, emptyPoint.z);
        if (radialDist > 4.2 && radialDist < 13.0) {
          environment.addRipple(emptyPoint.x, emptyPoint.z, simT);
          audio.play('ice', pan);
        } else {
          audio.play('pinch', pan);
        }
      }
      const now = performance.now();
      const isDouble = event.pointerType !== 'mouse' && now - lastEmptyTap.time < 360 && Math.hypot(event.clientX - lastEmptyTap.x, event.clientY - lastEmptyTap.y) < 34;
      if (isDouble) {
        lastEmptyTap.time = -1000;
        triggerSnowDance();
      } else {
        lastEmptyTap = { time: now, x: event.clientX, y: event.clientY };
      }
      return;
    }
    lastEmptyTap.time = -1000;
    const hit = hits[0];
    const data = hit.object.userData;
    if (data.interactive === 'photo') {
      if (activeCameraView === 'heartwall') {
        const frame = photoWall.getFrame(data.photoId);
        currentPhotoId = data.photoId;
        handPhotoId = null;
        photoWall.setSelected(data.photoId);
        if (frame) {
          fireworks.burstAt(simT, frame.position, 0xff82b4, 0.38);
          setActiveMagic('photo', frame.position);
        }
        audio.play('star', pan);
        sceneState.textContent = '爱心墙回忆已点亮';
        gallery.openPhotoById(data.photoId);
        return;
      }
      if (activeCameraView !== 'photos') {
        currentPhotoId = data.photoId;
        photoWall.setSelected(data.photoId);
        setCameraView('photos');
        audio.play('star', pan);
        return;
      }
      if (data.photoId !== currentPhotoId) {
        focusPhoto(data.photoId, false);
        return;
      }
      const frame = photoWall.getFrame(data.photoId);
      currentPhotoId = data.photoId;
      handPhotoId = null;
      photoWall.setSelected(data.photoId);
      if (frame) {
        fireworks.burstAt(simT, frame.position, 0xffd37a, 0.32);
        setActiveMagic('photo', frame.position);
      }
      audio.play('star', pan);
      sceneState.textContent = '一段冬日记忆被点亮';
      gallery.openPhotoById(data.photoId);
    } else if (data.interactive === 'palace') {
      grandArch.triggerPalace();
      fireworks.burstAt(simT, new THREE.Vector3(-8, 22, -35), 0x72f0ff, 0.95);
      fireworks.burstAt(simT, new THREE.Vector3(0, 26, -36), 0xffdc7a, 1.05);
      fireworks.burstAt(simT, new THREE.Vector3(8, 22, -35), 0xff82b0, 0.95);
      state.pulse = Math.max(state.pulse, 0.85);
      audio.play('firework', pan);
      showToast('北极极光水晶城堡已点亮', '五座琉璃尖塔与城堡礼花正在极光下交相辉映！');
    } else if (['ferris', 'carousel', 'snowman', 'campfire', 'market', 'clocktower', 'windmill', 'sleighprop'].includes(data.interactive)) {
      const kind = data.interactive;
      expansion.trigger(kind);
      const wp = hit.point.clone().add(new THREE.Vector3(0, 2.2, 0));
      const fwCol = kind === 'campfire' ? 0xffa842 : kind === 'ferris' ? 0x72f0ff : kind === 'carousel' ? 0xff9ec4 : 0xffd878;
      fireworks.burstAt(simT, wp, fwCol, 0.65);
      state.pulse = Math.max(state.pulse, 0.55);
      audio.play(kind === 'ferris' || kind === 'clocktower' ? 'firework' : 'star', pan);
      const msgMap = {
        ferris: ['极光摩天轮加速旋转', '12 座暖光轿厢正在极光下缓缓升空'],
        carousel: ['圣诞旋转木马奏响乐章', '金色木马正随冬夜旋律欢快起伏'],
        snowman: ['圣诞雪人一家向你欢跳问好', '愿这个冬天的每一次相遇都温暖如初'],
        campfire: ['暖炉营火添柴 · 火星升空', '炉火常暖，驱散北极冬夜的寒意'],
        market: ['圣诞集市 · 热可可已备好', '欢迎在极光小镇的暖光木屋小憩片刻'],
        clocktower: ['北极钟楼敲响午夜圣诞金钟', '悠扬钟声回荡在极光镜面冰湖之上'],
        windmill: ['冰晶星光风车乘风加速旋转', '极光微风正点亮风叶上的冰晶星芒'],
        sleighprop: ['圣诞老人礼盒雪橇送出惊喜', '满载礼物的雪橇正为你洒下金色星尘'],
      };
      const [title, desc] = msgMap[kind];
      showToast(title, desc);
    } else if (data.interactive === 'train') {
      landmarks.train.boost();
      fireworks.burstAt(simT, landmarks.train.engine.position.clone().add(new THREE.Vector3(0, 2, 0)), 0xffd77e, 0.45);
      audio.play('firework', pan);
      showToast('极地列车鸣笛加速', '金色星尘蒸汽升起，圣诞快车正驶向下一个心愿站！');
    } else if (data.interactive === 'colonnade') {
      landmarks.colonnade.pulse();
      fireworks.spectacle(simT);
      state.pulse = 0.75;
      audio.play('star', pan);
      showToast('北极冰晶回廊流光点亮', '九座哥特冰晶拱门与水晶吊灯同步共鸣。');
    } else if (data.interactive === 'gazebo') {
      landmarks.gazebo.pulse();
      const gPos = landmarks.gazebo.root.position.clone().add(new THREE.Vector3(0, 2.2, 0));
      fireworks.burstAt(simT, gPos, 0x8eeeff, 0.5);
      setActiveMagic('gazebo', gPos);
      audio.play('star', pan);
      setWishModal(true);
    } else if (data.interactive === 'astrolabe') {
      landmarks.pulseAstrolabe(data.astrolabeIndex);
      const ast = landmarks.astrolabes[data.astrolabeIndex];
      if (ast) fireworks.burstAt(simT, ast.group.position.clone().add(new THREE.Vector3(0, 4.4, 0)), 0xffd278, 0.45);
      audio.play('star', pan);
      showToast('星辰浑天仪共鸣', '鎏金星轨在冰湖畔加速流转。');
    } else if (data.interactive === 'fox') {
      fauna.interact('fox', data.animalIndex);
      const obj = fauna.foxes[data.animalIndex];
      if (obj) fireworks.burstAt(simT, obj.position.clone().add(new THREE.Vector3(0, 1.1, 0)), 0xb8f2ff, 0.3);
      audio.play('ice', pan);
      showToast('小雪狐摇了摇蓬松的大尾巴', '「雪夜快乐！快看天上的烟花和雪橇！」');
    } else if (data.interactive === 'penguin') {
      fauna.interact('penguin', data.animalIndex);
      const obj = fauna.penguins[data.animalIndex];
      if (obj) fireworks.burstAt(simT, obj.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x9ceeff, 0.3);
      audio.play('pinch', pan);
      showToast('围巾小企鹅拍着翅膀向你打招呼', '冰湖边的小家伙正在为你的圣诞夜欢呼！');
    } else if (data.interactive === 'bunny') {
      fauna.interact('bunny', data.animalIndex);
      const obj = fauna.bunnies[data.animalIndex];
      if (obj) fireworks.burstAt(simT, obj.position.clone().add(new THREE.Vector3(0, 0.9, 0)), 0xffe4a8, 0.28);
      audio.play('pinch', pan);
      showToast('小雪兔开心地蹦了起来', '软乎乎的小耳朵竖起来，送上冬日好运！');
    } else if (data.interactive === 'reindeer') {
      fauna.interact('reindeer', data.animalIndex);
      const obj = fauna.reindeer[data.animalIndex];
      if (obj) fireworks.burstAt(simT, obj.position.clone().add(new THREE.Vector3(0, 2.0, 0)), 0xffd77e, 0.4);
      audio.play('star', pan);
      showToast('星角驯鹿摇响了圣诞铃铛', '金色鹿角闪烁着温暖星光，圣诞快乐！');
    } else if (data.interactive === 'star') {
      triggerMeteors();
      fireworks.spectacle(simT);
      state.pulse = 1;
    } else if (data.interactive === 'gift') {
      const position = tree.openGift(data.giftIndex);
      if (position) {
        fireworks.burstAt(simT, position, 0xffd37a, 0.55);
        setActiveMagic('gift', position);
      }
      audio.play('gift', pan);
      collectGift(data.giftIndex);
    } else if (data.interactive === 'lantern') {
      const lantern = details.lanterns[data.lanternIndex];
      fireworks.burstAt(simT, lantern.position, 0xffd37a, 0.45);
      setActiveMagic('lantern', lantern.position);
      state.pulse = Math.max(state.pulse, 0.35);
      audio.play('star', pan);
      sceneState.textContent = '一盏许愿灯回应了你';
      showToast('许愿灯回应了你', data.wish, 4200);
    } else if (data.interactive === 'moon') {
      state.moonPulse = 1;
      environment.trigger('snow', simT);
      setActiveMagic('moon');
      audio.play('star', pan);
      showToast('北极的月光', '落雪记得每一个认真许下的心愿。');
    } else if (data.interactive === 'floating' || tree.floating.includes(hit.object)) {
      fireworks.burstAt(simT, hit.object.position, 0x9edff0, 0.4);
      setActiveMagic('release', hit.object.position);
      audio.play('pinch', pan);
      showToast('一片冬日的星光', '开启摄像头后，用手指捏合就能带走这束光。');
    }
  });
  let lastWheelSwitch = 0;
  renderer.domElement.addEventListener('wheel', (event) => {
    if (openWorld.isExploreActive() && !document.body.classList.contains('letter-open')) {
      const now = performance.now();
      if (now - lastWheelSwitch < 180 || Math.abs(event.deltaY) < 10) return;
      lastWheelSwitch = now;
      openWorld.cycleWeapon(event.deltaY > 0 ? 1 : -1);
      return;
    }
    if (activeCameraView !== 'photos' || !document.getElementById('gallery').hidden || document.body.classList.contains('letter-open')) return;
    const now = performance.now();
    if (now - lastWheelSwitch < 320 || Math.abs(event.deltaY) < 12) return;
    lastWheelSwitch = now;
    browsePhotos(event.deltaY > 0 ? 1 : -1, false);
  }, { passive: true });
  renderer.domElement.addEventListener('dblclick', (event) => {
    if (document.body.classList.contains('letter-open') || openWorld.isExploreActive()) return;
    setRayPointer(event);
    if (raycaster.intersectObjects(getInteractiveTargets(), true).length) return;
    triggerSnowDance();
  });

  document.addEventListener('keyup', (event) => {
    const lower = event.key.toLowerCase();
    if (event.key === 'Shift') sleighRide.setBoost(false);
    if (lower === 'w' || lower === 'a' || lower === 's' || lower === 'd') openWorld.setKey(lower, false);
    else if (event.key === 'Shift') openWorld.setKey('shift', false);
  });
  window.addEventListener('blur', () => {
    openWorld.clearKeys();
    openWorld.setAiming(false);
    aimReticle?.classList.remove('aiming');
    gtaDragging = false;
  });

  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
    if (document.body.classList.contains('letter-open') || !wishModal.hidden) return;
    const viewerOpen = !document.getElementById('photo-viewer').hidden;
    const galleryOpen = !document.getElementById('gallery').hidden;
    if (viewerOpen || galleryOpen) return;
    const lower = event.key.toLowerCase();

    // 圣诞雪橇：R 起飞/降落；飞行中 Shift 加速 · 空格投礼物 · V 切换视角 · Esc 降落
    if (lower === 'r' && !event.repeat && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      setSleighRide(!sleighRide.isActive());
      return;
    }
    if (sleighRide.isActive()) {
      if (event.key === 'Escape') { event.preventDefault(); setSleighRide(false); return; }
      if (event.key === 'Shift') {
        if (!event.repeat) { sleighRide.setBoost(true); audio.play('whoosh'); }
        return;
      }
      if (event.key === ' ') {
        event.preventDefault();
        if (!event.repeat && sleighRide.dropGift()) audio.play('gift');
        return;
      }
      if (['1', '2', '3', '4'].includes(event.key) && !event.repeat) {
        const r = sleighRide.routes[Number(event.key) - 1];
        if (r) sleighRide.setRoute(r.name);
        return;
      }
      if (lower === 'g' && !event.repeat) {
        event.preventDefault();
        gallery.open();
        return;
      }
      if (lower === 'v' && !event.repeat) {
        const v = sleighRide.cycleView();
        if (sleighEls.view) sleighEls.view.textContent = SLEIGH_VIEWS[v];
        sleighShout(SLEIGH_VIEWS[v]);
        return;
      }
      if (lower === 'f') return;
    }

    // Global F toggle for GTA Open-World Explore Mode
    if (lower === 'f' && activeCameraView !== 'photos') {
      event.preventDefault();
      setExploreMode(!openWorld.isExploreActive());
      return;
    }

    // Dedicated GTA Open-World Controls when Explore Mode is active
    if (openWorld.isExploreActive()) {
      if (lower === 'w' || lower === 'a' || lower === 's' || lower === 'd') {
        openWorld.setKey(lower, true);
        return;
      }
      if (event.key === 'Shift') {
        openWorld.setKey('shift', true);
        return;
      }
      if (event.key === ' ') {
        event.preventDefault();
        openWorld.jump();
        return;
      }
      if (lower === 'q') {
        event.preventDefault();
        setWeaponWheel(!openWorld.isWeaponWheelOpen());
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        if (openWorld.isWeaponWheelOpen()) setWeaponWheel(false);
        else setExploreMode(false);
        return;
      }
      if (event.key === '1' || event.key === '2' || event.key === '3' || event.key === '4') {
        openWorld.setWeapon(Number(event.key) - 1);
        if (openWorld.isWeaponWheelOpen()) setWeaponWheel(false);
        return;
      }
      if (lower === 'e') {
        event.preventDefault();
        triggerNearbyLandmark();
        return;
      }
      if (lower === 'j') {
        openWorld.attack(simT, camera);
        return;
      }
      if (event.key === 'ArrowLeft') openWorld.addLookDelta(-36, 0);
      else if (event.key === 'ArrowRight') openWorld.addLookDelta(36, 0);
      else if (event.key === 'ArrowUp') openWorld.addLookDelta(0, -24);
      else if (event.key === 'ArrowDown') openWorld.addLookDelta(0, 24);
      else if (lower === 'm') cycleMood();
      else if (lower === 'b') musicButton.click();
      return;
    }

    if (activeCameraView === 'photos') {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        browsePhotos(event.key === 'ArrowLeft' ? -1 : 1);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        openGesturePhoto();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        setCameraView('panorama', true);
      }
      return;
    }
    if (activeCameraView === 'heartwall' && event.key === 'Escape') {
      event.preventDefault();
      setCameraView('panorama', true);
      return;
    }
    const keys = {
      '1': 'scatter', '2': 'gather', '3': 'pinch', '4': 'wind', '5': 'fireworks', '6': 'snow',
      '7': 'rotate', '8': 'photos', '9': 'wish', '0': 'party',
    };
    if (keys[event.key]) triggerMagic(keys[event.key]);
    else if (lower === 'm') cycleMood();
    else if (lower === 'l') setCameraView(activeCameraView === 'heartwall' ? 'panorama' : 'heartwall');
    else if (lower === 'p') triggerPrayerBlessing();
    else if (lower === 'x') castSpell();
    else if (lower === 'w') setWishModal(true);
    else if (lower === 'b') musicButton.click();
    else if (lower === 'g') gallery.open();
    else if (lower === '0') setCameraView('panorama', true);
    else if (lower === 'h') setCinemaMode(!document.body.classList.contains('cinema-mode'));
    else if (event.key === ' ') {
      event.preventDefault();
      setMagicDock(magicDock.hidden);
    }
  });

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    if (paused) camera.fov = panoramaFov();
    camera.updateProjectionMatrix();
    // 窗口尺寸变化时重新套用像素预算（不要把 2x Retina 尺寸直接乘进渲染目标）
    applyRenderResolution(QUALITY_PRESETS[qualityTier] || QUALITY_PRESETS.high);
    if (paused) draw(simT, true);
  }
  let lastPhotoWheel = 0;
  renderer.domElement.addEventListener('wheel', (event) => {
    if (activeCameraView !== 'photos' || !document.getElementById('gallery').hidden || openWorld.isExploreActive()) return;
    if (Math.abs(event.deltaY) < 8 && Math.abs(event.deltaX) < 8) return;
    event.preventDefault();
    const now = performance.now();
    if (now - lastPhotoWheel < 260) return;
    lastPhotoWheel = now;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    browsePhotos(delta > 0 ? 1 : -1, false);
  }, { passive: false });

  window.addEventListener('resize', resize);
  window.addEventListener('pagehide', () => gesture.stop());

  window.__seek = (value) => {
    const time = Number(value);
    document.getElementById('loading').style.display = 'none';
    letterDismissed = true;
    letterOverlay.classList.add('dismissed');
    document.body.classList.remove('letter-open');
    setLetterBackdropMode(false);
    letterFx?.stop();
    document.querySelectorAll('.ui-reveal').forEach((element) => { element.style.transition = 'none'; });
    simT = Number.isFinite(time) && time > 0 ? time : 0;
    paused = true;
    accumulator = 0;
    introFinished = true;
    autoPinch = null;
    autoRotateUntil = -100;
    handRotating = false;
    grabbedIndex = -1;
    giftBeaconUntil = -100;
    giftBeacon.visible = false;
    tree.reset();
    photoWall.reset();
    fireworks.reset();
    magicShow.reset();
    environment.resetEffects(state.pixelRatio);
    details.resetEffects();
    pointerMagic.reset();
    document.getElementById('magic-announcement').classList.remove('visible');
    document.getElementById('magic-flash').classList.remove('visible');
    document.body.classList.remove('magic-casting');
    handCursor.hidden = true;
    worldTooltip.hidden = true;
    sample(simT, 1 / 60, true);
    updateCamera(simT, 1 / 60, true);
    draw(simT, true);
  };
  window.__play = () => {
    paused = false;
    introFinished = true;
    previousTime = performance.now();
  };
  if (import.meta.env?.DEV) {
    // Dev-only performance/debug hook (used for macOS render profiling and visual QA)
    window.__xmas = {
      THREE, renderer, scene, camera, composer, applyQuality, state, gesture, sleighRide, detailCuller, fireworks, skyMountainDecor, spell, getSimT: () => simT,
      getQuality: () => qualityTier,
      getFrameMs: () => frameEMA,
      frame: frameLoop, // debug: step one frame manually (e.g. when the tab is hidden)
      getWork: () => ({ cpu: cpuEMA, sim: simEMA, probeMs, load: workLoadMs(performance.now()), dynResScale }),
      getRenderPixels: () => [renderer.domElement.width, renderer.domElement.height],
      getRenderRatio: () => state.pixelRatio,
      getAutoLog: () => autoQualityLog.slice(),
      getPointLights: () => scenePointLights.map((light) => ({
        role: light.userData.perf || 'optional', visible: light.visible, intensity: light.intensity,
      })),
      platform: { gpuName, isMac, isAppleSilicon, isLowPowerMac, perfProfile },
    };
    // Dev-only visual QA hook: frame a named view (or explicit pose) / mood and redraw while paused
    window.__frame = (viewName = 'panorama', mood = null, pose = null) => {
      if (mood) setMood(mood);
      const view = pose || (viewName === 'panorama' ? panoramaView() : CAMERA_VIEWS[viewName]);
      if (view) {
        camera.position.copy(view.position);
        controls.target.copy(view.target);
        camera.lookAt(controls.target);
        controls.update();
      }
      sample(simT, 1 / 60, true);
      draw(simT, true);
      return renderer.info.render.calls;
    };
  }

  // 默认进入沉浸电影模式：只保留 3D 画面与右上角“退出沉浸观影”按钮。
  setCinemaMode(true);
  sample(0, 1 / 60, true);
  updateCamera(0, 1 / 60, true);
  camera.updateMatrixWorld();
  updateLensLights();
  composer.render();
  window.__SCENE_READY__ = true;
  document.body.classList.add('ready');
  setTimeout(() => document.getElementById('loading').classList.add('finished'), 550);
  const timeParameter = new URLSearchParams(window.location.search).get('t');
  if (timeParameter !== null) window.__seek(timeParameter);
}

try {
  init();
} catch (error) {
  console.error('[scene] init failed', error);
  document.getElementById('loading').classList.add('finished');
  document.body.classList.add('ready');
  const message = document.getElementById('camera-message');
  message.textContent = '当前浏览器无法启用 WebGL，请使用支持硬件加速的新版浏览器。';
  document.getElementById('scene-state').textContent = '静态冬夜模式';
}
