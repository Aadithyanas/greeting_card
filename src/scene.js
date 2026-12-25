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

async function init() {
  const yieldUi = () => new Promise((resolve) => setTimeout(resolve, 18));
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
  renderer.domElement.setAttribute('aria-label', 'Live 3D Christmas Wonderland. Drag to orbit, scroll to zoom, click the train, Ferris wheel, snowmen, photos, and gifts, or enable your webcam for 12 hand gestures.');

  // ========== macOS Retina / Apple Silicon ==========
  // Windows 1x~1.5x DPR Mac Retina 2x Safari/Chrome ANGLE Metal
  // + MSAA +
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
  // Intel/ Mac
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
  scene.environmentIntensity = 1.18;

  const setLoadPct = (pct, msg) => window.__setLoadingProgress?.(pct, msg);
  setLoadPct(28, 'PREPARING WINTER TEXTURES');
  // Shared procedural PBR texture suite
  const textures = createProceduralTextures();
  await yieldUi();
  setLoadPct(44, 'SCULPTING ALPINE MOUNTAINS & TREE');

  // Luminous Three-Point + Practical Cinematic Lighting Rig
  const hemisphere = new THREE.HemisphereLight(MOOD_PRESETS.aurora.hemiSky, MOOD_PRESETS.aurora.hemiGround, MOOD_PRESETS.aurora.hemiIntensity);
  scene.add(hemisphere);

  const moonKey = new THREE.DirectionalLight(MOOD_PRESETS.aurora.moonColor, MOOD_PRESETS.aurora.moonIntensity);
  moonKey.position.set(-22, 28, -24);
  moonKey.castShadow = true;
  moonKey.shadow.mapSize.set(2048, 2048);
  moonKey.shadow.camera.left = -38;
  moonKey.shadow.camera.right = 38;
  moonKey.shadow.camera.top = 28;
  moonKey.shadow.camera.bottom = -36;
  moonKey.shadow.camera.near = 2;
  moonKey.shadow.camera.far = 112;
  moonKey.shadow.normalBias = 0.026;
  moonKey.shadow.bias = -0.00012;
  moonKey.shadow.radius = 2.2;
  scene.add(moonKey);

  const warmKey = new THREE.DirectionalLight(0xffd090, 0.26);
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
  await yieldUi();
  setLoadPct(60, 'BUILDING PALACE & VILLAGE LANDMARKS');
  const landmarks = captureRoots(() => createWorldLandmarks(scene, textures));
  const fauna = captureRoots(() => createWorldFauna(scene));
  const expansion = captureRoots(() => createWorldExpansion(scene, textures));
  await yieldUi();
  setLoadPct(76, 'AWAKENING AURORA SKY & FESTIVAL');
  const skySpectacle = createSkySpectacle(scene);
  const skyMountainDecor = createSkyMountainDecor(scene);
  const grandArch = captureRoots(() => createGrandArchitecture(scene, textures));
  const festival = captureRoots(() => createWinterFestival(scene));
  await yieldUi();
  setLoadPct(90, 'PREPARING SLEIGH & POST-PROCESSING');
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
  await yieldUi();
  const sleighRide = createSleighRide(scene, {
    onRing: (index, pos, color, hit, total) => {
      fireworks.burstAt(simT, pos, color, 0.62);
      audio.play('star');
      sleighShout(hit >= total ? 'All Star Rings Cleared!' : `Ring ${hit} / ${total}`, hit >= total ? 'Finest sleigh pilot in the North Pole tonight ✦' : '');
      if (hit >= total) {
        const c = [0xffd87c, 0xff9ec4, 0x84ebff, 0x6ef5c4];
        for (let k = 0; k < 4; k += 1) fireworks.burstAt(simT + k * 0.25, pos.clone().add(new THREE.Vector3((k - 1.5) * 5, 3 + k, 0)), c[k], 0.9);
      }
    },
    onGiftLand: (pos, color) => {
      fireworks.burstAt(simT, pos, color, 0.75);
      audio.play('firework');
    },
    onLap: (lap) => sleighShout(`Lap ${lap + 1}`, 'Star rings relit'),
    onSight: (name, sub, pos) => {
      sleighShout(`Passing · ${name}`, sub);
      if (pos) {
        const c = [0xffd87c, 0xff9ec4, 0x84ebff];
        for (let k = 0; k < 3; k += 1) fireworks.burstAt(simT + k * 0.2, pos.clone().add(new THREE.Vector3((k - 1) * 4, 8 + k * 1.5, 0)), c[k], 0.55);
      }
    },
    onFirework: (pos, color, power) => fireworks.burstAt(simT, pos, color, power),
    onRouteChange: (name, label) => {
      sleighShout(`Route · ${label}`, 'The reindeer are banking onto a new sky path');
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
    expansion,
    train: landmarks.train,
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
    sceneState.textContent = `Mood · ${preset.name}`;
    if (announce) {
      setActiveMagic('mood');
      audio.play('star');
      showToast(`Mood · ${preset.name}`, 'Sky warmth, aurora curtains, and lantern glow updated live.');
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
  let qualityMode = 'ultra';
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
  const luxuryReticle = document.getElementById('luxury-reticle');
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const handVector = new THREE.Vector3();
  const handDirection = new THREE.Vector3();
  const tempPosition = new THREE.Vector3();
  const rotationOffset = new THREE.Vector3();
  const rotationSpherical = new THREE.Spherical();
  const photoProjection = new THREE.Vector3();
  const tooltipWorld = new THREE.Vector3();

  // ========== ==========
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

  let tempAudioTimer = 0;
  function playWithTempAudio(durationMs, fn) {
    audio.ensure();
    if (!audio.context) { fn(); return; }
    const wasEnabled = audio.soundEnabled || document.getElementById('sound-toggle')?.getAttribute('aria-pressed') === 'true';
    audio.soundEnabled = true;
    audio.effects.gain.setTargetAtTime(0.68, audio.context.currentTime, 0.03);
    clearTimeout(tempAudioTimer);
    fn();
    if (!wasEnabled) {
      tempAudioTimer = setTimeout(() => {
        if (document.getElementById('sound-toggle')?.getAttribute('aria-pressed') !== 'true') {
          audio.setSound(false);
        }
      }, durationMs);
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
    playWithTempAudio(3400, () => {
      audio.play('star');
    });
    setTimeout(() => {
      letterEnvelope.classList.add('opened');
      letterCard.classList.add('visible');
      letterCard.classList.remove('is-unfolded', 'is-unlocking', 'is-unlocked');
      letterCard.setAttribute('aria-hidden', 'false');
      setTimeout(() => {
        playCardUnlockSequence();
        letterEnterBtn.focus({ preventScroll: true });
      }, prefersReducedMotion ? 50 : 280);
    }, prefersReducedMotion ? 300 : 1250);
  }

  const popupFoldBtn = document.getElementById('popup-fold-toggle');
  const popupCoverLeaf = document.getElementById('popup-cover-leaf');
  let popupFoldU = 0;
  let popupFoldTarget = 0;
  let popupFoldRaf = 0;
  let popupUnlockTimer = 0;
  let popupBurstTimer = 0;
  function applyPopupFoldVars(u) {
    if (!letterCard) return;
    // Coupled V-fold pop-up geometry: hinge angle θ = u·π, diorama height h = sin(u·π/2)
    const h = Math.sin(u * Math.PI * 0.5);
    const spreadVis = smoothstep(0.32, 0.58, u);
    const popTilt = 82 * (1 - h) - 6 * h;
    letterCard.style.setProperty('--fold-u', u.toFixed(4));
    letterCard.style.setProperty('--book-tx', `${(-(1 - u) * 25).toFixed(2)}%`);
    letterCard.style.setProperty('--cover-deg', `${(-u * 180).toFixed(2)}deg`);
    letterCard.style.setProperty('--page-l-deg', `${((1 - u) * 176).toFixed(2)}deg`);
    letterCard.style.setProperty('--page-r-deg', `${((1 - u) * -6).toFixed(2)}deg`);
    letterCard.style.setProperty('--spread-alpha', spreadVis.toFixed(3));
    letterCard.style.setProperty('--pop-scale-y', (0.04 + 0.96 * h).toFixed(4));
    letterCard.style.setProperty('--pop-tilt', `${popTilt.toFixed(2)}deg`);
    letterCard.style.setProperty('--fin-deg', `${(36 * h).toFixed(2)}deg`);
    letterCard.style.setProperty('--pop-alpha', smoothstep(0.14, 0.45, u).toFixed(3));
    letterCard.style.setProperty('--cover-z', u < 0.48 ? '30' : '1');
    letterCard.style.setProperty('--cover-alpha', (1 - smoothstep(0.55, 0.92, u)).toFixed(3));
    letterCard.style.setProperty('--crease-alpha', (0.2 + 0.8 * h).toFixed(3));
  }
  applyPopupFoldVars(0);
  function playCardUnlockSequence() {
    if (!letterCard || letterCard.classList.contains('is-unfolded')) return;
    clearTimeout(popupUnlockTimer);
    clearTimeout(popupBurstTimer);
    if (prefersReducedMotion) {
      letterCard.classList.add('is-unlocked');
      setPopupFolded(false);
      return;
    }
    letterCard.classList.remove('is-unlocked');
    letterCard.classList.add('is-unlocking');
    playWithTempAudio(1800, () => {
      audio.play('key');
    });
    popupBurstTimer = setTimeout(() => {
      letterCard.classList.add('is-unlocked');
      playWithTempAudio(1600, () => {
        audio.play('unlock');
      });
      const clasp = document.getElementById('popup-lock-clasp');
      if (clasp && letterFx) {
        const [lx, ly] = centerOf(clasp);
        letterFx.burst(lx, ly, { count: 48, speed: 220, heartCount: 8 });
      }
    }, 520);
    popupUnlockTimer = setTimeout(() => {
      playWithTempAudio(1100, () => {
        audio.play('whoosh');
      });
      setPopupFolded(false);
    }, 840);
  }
  function setPopupFolded(folded) {
    if (!letterCard) return;
    clearTimeout(popupUnlockTimer);
    clearTimeout(popupBurstTimer);
    if (folded) letterCard.classList.remove('is-unlocking', 'is-unlocked');
    letterCard.classList.toggle('is-unfolded', !folded);
    if (popupFoldBtn) {
      popupFoldBtn.textContent = folded ? 'Open Card' : 'Fold Card';
      popupFoldBtn.setAttribute('aria-pressed', String(!folded));
    }
    popupFoldTarget = folded ? 0 : 1;
    if (prefersReducedMotion) {
      cancelAnimationFrame(popupFoldRaf);
      popupFoldU = popupFoldTarget;
      applyPopupFoldVars(popupFoldU);
      return;
    }
    cancelAnimationFrame(popupFoldRaf);
    const startU = popupFoldU;
    const t0 = performance.now();
    const dur = folded ? 720 : 940;
    const step = (now) => {
      const t = clamp((now - t0) / dur, 0, 1);
      // Cubic ease-in-out for cover hinge with subtle organic pop settle on open
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      popupFoldU = startU + (popupFoldTarget - startU) * eased;
      applyPopupFoldVars(popupFoldU);
      if (t < 1) popupFoldRaf = requestAnimationFrame(step);
    };
    popupFoldRaf = requestAnimationFrame(step);
  }
  letterCard?.addEventListener('pointermove', (e) => {
    if (popupFoldTarget < 0.5 || prefersReducedMotion) return;
    const r = letterCard.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
    const ny = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
    letterCard.style.setProperty('--tilt-x', `${(-ny * 3.2).toFixed(2)}deg`);
    letterCard.style.setProperty('--tilt-y', `${(nx * 4.2).toFixed(2)}deg`);
  });
  letterCard?.addEventListener('pointerleave', () => {
    letterCard.style.setProperty('--tilt-x', '0deg');
    letterCard.style.setProperty('--tilt-y', '0deg');
  });
  popupFoldBtn?.addEventListener('click', () => {
    const currentlyUnfolded = letterCard.classList.contains('is-unfolded');
    if (currentlyUnfolded) setPopupFolded(true);
    else playCardUnlockSequence();
    audio.play('ui');
  });
  popupCoverLeaf?.addEventListener('click', () => {
    if (!letterCard.classList.contains('is-unfolded')) {
      playCardUnlockSequence();
    }
  });
  popupCoverLeaf?.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !letterCard.classList.contains('is-unfolded')) {
      e.preventDefault();
      playCardUnlockSequence();
    }
  });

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
      // Start Christmas Jingle Bells BGM & SFX automatically on entering Wonderland
      clearTimeout(tempAudioTimer);
      soundButton?.setAttribute('aria-pressed', 'true');
      soundButton?.setAttribute('aria-label', 'Mute SFX');
      audio.setSound(true);
      musicButton?.setAttribute('aria-pressed', 'true');
      musicButton?.setAttribute('aria-label', 'Pause Christmas Music');
      audio.setMusic(true);
      audio.play('bells');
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
      sceneState.textContent = 'Aurora Wonderland · Grand Opening';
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
    letterCard.classList.remove('is-unfolded', 'is-unlocking', 'is-unlocked');
    popupFoldU = 0;
    applyPopupFoldVars(0);
    letterCard.setAttribute('aria-hidden', 'false');
    setTimeout(() => {
      playCardUnlockSequence();
      letterEnterBtn.focus();
    }, prefersReducedMotion ? 50 : 240);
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

  // ========== ==========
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
    const text = wishInput.value.trim() || 'May this winter night gently light your way forward';
    wishInput.value = '';
    setWishModal(false);
    triggerWishStorm(text);
  });

  // ========== Magic Command Drawer (optional) ==========
  const magicDock = document.getElementById('magic-dock');
  const magicDrawerToggle = document.getElementById('magic-drawer-toggle');
  const tabBasic = document.getElementById('tab-basic');
  const tabAdvanced = document.getElementById('tab-advanced');
  const panelBasic = document.getElementById('gesture-panel-basic');
  const panelAdvanced = document.getElementById('gesture-panel-advanced');
  function setMagicDock(open) {
    if (magicDock) magicDock.hidden = !open;
    document.body.classList.toggle('magic-dock-open', open && Boolean(magicDock));
    magicDrawerToggle?.classList.toggle('active', open);
    magicDrawerToggle?.setAttribute('aria-expanded', String(open));
    if (open) {
      setSettings(false);
      setWishModal(false);
    }
  }
  function setDockTab(tab) {
    const isBasic = tab === 'basic';
    tabBasic?.classList.toggle('active', isBasic);
    tabBasic?.setAttribute('aria-selected', String(isBasic));
    tabAdvanced?.classList.toggle('active', !isBasic);
    tabAdvanced?.setAttribute('aria-selected', String(!isBasic));
    if (panelBasic) panelBasic.hidden = !isBasic;
    if (panelAdvanced) panelAdvanced.hidden = isBasic;
  }
  tabBasic?.addEventListener('click', () => setDockTab('basic'));
  tabAdvanced?.addEventListener('click', () => setDockTab('advanced'));
  magicDrawerToggle?.addEventListener('click', () => setMagicDock(magicDock ? magicDock.hidden : false));
  document.getElementById('dock-collapse')?.addEventListener('click', () => setMagicDock(false));

  // ========== 5 ==========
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
    showToast('Cinematic Wonderland Tour On', 'Gliding through Panorama, Ferris Wheel, Carousel, Train, and Star');
    autoTourTimer = setInterval(() => {
      if (!autoTourActive || paused || document.body.classList.contains('letter-open')) return;
      autoTourIdx = (autoTourIdx + 1) % tourStops.length;
      setCameraView(tourStops[autoTourIdx]);
    }, 6800);
  }
  tourBtn?.addEventListener('click', () => (autoTourActive ? stopAutoTour() : startAutoTour()));

  // ========== 30 ==========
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
    updateShowStageUi('Act I · Aurora Palace & Sleigh Overture');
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
      fromGesture ? 'Thumbs Up · Grand Show Begins' : 'Christmas Wonderland Grand Show',
      '36-second 5-act finale: Aurora Palace → Spiral Galaxy → 3D Heart Wall → Double Helix → Fireworks',
      4600,
    );

    // 5.5s: 3-Arm Rotating Spiral Galaxy + Rose Bluehour
    cue(5500, () => {
      updateShowStageUi('Act II · Three-Arm Spiral Galaxy');
      triggerScatter();
      setMood('bluehour');
      fireworks.burstAt(simT, new THREE.Vector3(-6, 18.5, -14), 0xff8ec4, 0.95);
      fireworks.burstAt(simT, new THREE.Vector3(6, 19.5, -14), 0x84ebff, 1.0);
    });

    // 11.5s: CENTERPIECE — 3D Rose-Gold Photo Heart Wall + Beating Star Heart + Symmetric Fireworks!
    cue(11500, () => {
      updateShowStageUi('Act III · Radiant Tree & Castle Fireworks');
      setMood('bluehour');
      tree.setFormation('tree');
      state.scatterTarget = 0;
      state.pulse = 1;
      environment.trigger('finale', simT);
      expansion.trigger('ferris');
      expansion.trigger('carousel');
      fireworks.burstAt(simT, new THREE.Vector3(-8.5, 13.5, 2), 0xff7eb6, 1.05);
      fireworks.burstAt(simT, new THREE.Vector3(8.5, 13.5, 2), 0xffd478, 1.05);
      audio.play('firework');
    });
    cue(15200, () => {
      fireworks.burstAt(simT, new THREE.Vector3(-10, 16, -6), 0xffa8d4, 0.95);
      fireworks.burstAt(simT, new THREE.Vector3(10, 16, -6), 0x88f0ff, 0.95);
      state.pulse = 0.85;
    });

    // 21s: Aurora Double-Helix Starlight Tower + 12 Wish Lanterns
    cue(21000, () => {
      updateShowStageUi('Act IV · Aurora Double Helix & Wish Lanterns');
      setCameraView('panorama');
      setMood('aurora');
      triggerWishStorm();
    });

    // 28s: Grand Finale — Neon Party Tree + 5-Burst Castle Fireworks Symphony
    cue(28000, () => {
      updateShowStageUi('Finale · Royal Fireworks Symphony & Neon Party');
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
      showToast('Grand Show Complete', 'Show a Thumbs Up anytime to replay, or click Heart Wall to revisit the 3D photo heart');
    });
  }
  grandShowBtn?.addEventListener('click', () => startGrandShow(false));
  showStageStop?.addEventListener('click', stopGrandShow);

  // ========== / .glb 3D .hdr ==========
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

  // ========== “ ” + ==========
  const quickHintBar = document.getElementById('quick-hint-bar');
  const quickHintStep = document.getElementById('quick-hint-step');
  const quickHintText = document.getElementById('quick-hint-text');
  const quickHintAction = document.getElementById('quick-hint-action');
  const quickHintNext = document.getElementById('quick-hint-next');
  const quickHintClose = document.getElementById('quick-hint-close');
  const quickHints = [
    {
      text: 'Press Explore to walk the plaza and ride the Train, Ferris Wheel & Carousel',
      label: 'Explore',
      run: () => setExploreMode(!openWorld.isExploreActive()),
    },
    {
      text: 'Switch tree views with Train, Ferris, Carousel & Star below',
      label: 'Ferris',
      run: () => setCameraView('ferris'),
    },
    {
      text: 'Open the Wonderland Hub (Tab) to launch Santa Sleigh or cast spells',
      label: 'Grand Show',
      run: () => startGrandShow(false),
    },
    {
      text: 'Click the palace, Ferris wheel, train, carousel & snow fox for live reactions',
      label: 'Carousel',
      run: () => setCameraView('carousel'),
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
    const cameraPanelEl = document.getElementById('camera-panel');
    const cameraActive = Boolean(cameraPanelEl?.classList.contains('active'));
    const galleryHidden = document.getElementById('gallery')?.hidden ?? true;
    const viewerOpen = !(document.getElementById('photo-viewer')?.hidden ?? true);
    const photoWallActive = activeCameraView === 'photos' && galleryHidden;
    const browseEl = document.getElementById('photo-browse-controls');
    if (browseEl) browseEl.hidden = !photoWallActive;
    if (guide) {
      guide.hidden = !cameraActive || (!photoWallActive && !viewerOpen);
      guide.classList.toggle('over-gallery', viewerOpen);
    }
    const camStatus = document.getElementById('camera-status');
    if (cameraActive && camStatus) camStatus.textContent = photoWallActive || viewerOpen ? 'Photo Gestures On' : '12 Gestures Active';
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
  setTimeout(() => warmSpell(), 12000);   // compile the chosen ultimate in the background after entry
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
    if (titleEl) titleEl.textContent = item?.title || 'Winter Memory';
    if (descEl) descEl.textContent = item?.description || '';
    if (dotsEl) {
      dotsEl.replaceChildren();
      ids.forEach((id, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = id === currentPhotoId ? 'active' : '';
        dot.setAttribute('aria-label', `Switch to tree photo ${i + 1}`);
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
    sceneState.textContent = `${fromGesture ? 'Wave Switch' : 'Photo'} · ${item?.title || 'Winter Memory'}`;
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
      sceneState.textContent = `${fromGesture ? 'Wave Page' : 'Photo'} · ${item?.title || 'Winter Memory'}`;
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
    sceneState.textContent = fromGesture ? 'Peace Sign · 3D Sky Gallery' : 'Camera · 3D Sky Gallery';
    if (fromGesture) showToast('Sky Gallery Open', 'Move your palm to select, point to orbit, or release OK to zoom in.');
  }

  function openGesturePhoto() {
    if (!document.getElementById('photo-viewer').hidden) {
      const returningToGrid = !document.getElementById('gallery').hidden;
      gallery.closeViewer();
      sceneState.textContent = returningToGrid ? 'OK Released · Winter Gallery' : 'OK Released · Sky Gallery';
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
    sceneState.textContent = 'OK Released · Cherished Memory';
    gallery.openPhotoById(id);
    return true;
  }

  function handlePhotoFist() {
    if (!document.getElementById('photo-viewer').hidden) {
      gallery.closeViewer();
      sceneState.textContent = 'Palm Return · Back to Tree';
      return true;
    }
    if (!document.getElementById('gallery').hidden) {
      gallery.close();
      sceneState.textContent = 'Palm Return · Gallery Closed';
      return true;
    }
    if (activeCameraView === 'photos' || activeCameraView === 'heartwall') {
      setCameraView('panorama');
      sceneState.textContent = 'Palm Return · Wonderland Panorama';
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
      sceneState.textContent = `Palm Selected · ${item?.title || 'Winter Memory'}`;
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
    document.getElementById('gift-locate').querySelector('span').textContent = count >= 5 ? 'Celebrate' : 'Find Gift';
  }

  function collectGift(index) {
    if (collectedGifts.has(index)) {
      showToast('Wish Already Lit', 'Search for the remaining gifts to complete your winter quest.');
      return;
    }
    if (collectedGifts.size >= 5) {
      showToast('All 5 Wishes Collected', 'Every gift beneath the tree shines brighter because of you.');
      return;
    }
    collectedGifts.add(index);
    giftBeacon.visible = false;
    updateGiftQuest();
    if (collectedGifts.size >= 5) {
      sceneState.textContent = 'All 5 Wishes Awakened';
      triggerFireworks();
      showToast('All 5 Wishes Are Yours', 'The Christmas tree answers your kindness with a sky full of stars.', 4800);
    } else {
      sceneState.textContent = `Found Wish ${collectedGifts.size} of 5`;
      showToast(`Found Wish ${collectedGifts.size} of 5`, 'Gift opened—follow the golden shimmer for the next.');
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
    showToast('Follow the Golden Beacon', 'The next hidden wish gift is glowing beneath the tree.');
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
    context.fillText('NORTH POLE · 90°N', 70 * unit, 82 * unit);
    context.fillStyle = '#f3f0df';
    context.font = `500 ${Math.round(78 * unit)}px "Cormorant Garamond", "Wonderland Serif", serif`;
    context.fillText('Christmas', 70 * unit, output.height - 130 * unit);
    context.fillStyle = '#e8c66d';
    context.font = `500 ${Math.round(82 * unit)}px "Cormorant Garamond", "Wonderland Serif", serif`;
    context.fillText('Wonderland', 70 * unit, output.height - 58 * unit);
    return output.toDataURL('image/jpeg', 0.92);
  }

  updateGiftQuest();

  const MAGIC_FEEDBACK = {
    scatter: { kicker: 'Open Palm · Starlight Unfurl', title: 'Spiral Galaxy', subtitle: 'The entire Christmas tree unfolds into a spinning galaxy', color: '#f5cf78', rgb: '245, 207, 120', push: 3.5 },
    gather: { kicker: 'Closed Fist · Stardust Gather', title: 'Star Tree Reborn', subtitle: 'Every returning star shines brighter than before', color: '#9deaff', rgb: '157, 234, 255', push: -2 },
    pinch: { kicker: 'Pinch & Move · Crystal Resonance', title: 'Star in Your Palm', subtitle: 'Move your hand and let this starlight follow you', color: '#a9e8ff', rgb: '169, 232, 255', push: 1 },
    release: { kicker: 'Release Pinch · Light Unbound', title: 'Stardust Echo', subtitle: 'Every touched spark leaves a gentle ripple in the night', color: '#d4c2ff', rgb: '212, 194, 255', push: 0.6 },
    wind: { kicker: 'Move Palm · Winter Conductor', title: 'Winter Wind', subtitle: 'Snowflakes, ribbons, and aurora follow your direction', color: '#85e5f2', rgb: '133, 229, 242', push: 1.5 },
    fireworks: { kicker: 'Two Palms · Golden Celebration', title: 'Grand Finale', subtitle: 'The whole polar sky lights up for your wish', color: '#ffd080', rgb: '255, 208, 128', push: 5 },
    meteor: { kicker: 'Star Crown · North Pole Post', title: 'Meteor Promise', subtitle: 'Entrust your wish to the first shooting star of winter', color: '#ffe5a1', rgb: '255, 229, 161', push: 3.5 },
    moon: { kicker: 'Touch the Moon · Lunar Resonance', title: 'Moonlit Wish', subtitle: 'The moon heard you, and the snowfall answers', color: '#c8dcff', rgb: '200, 220, 255', push: 1.5 },
    snow: { kicker: 'Hold Palm / Double-Click Snow', title: 'Moonlit Snow Waltz', subtitle: 'Millions of snowflakes waltz across Wonderland', color: '#c5edff', rgb: '197, 237, 255', push: 2 },
    gift: { kicker: 'Wish Gift Opened', title: 'Gift Awakened', subtitle: 'A quiet shimmer beneath the tree now carries your name', color: '#ffd184', rgb: '255, 209, 132', push: 0.5 },
    lantern: { kicker: 'Wish Lantern Lit', title: 'Wish Heard', subtitle: 'Warm lantern light carries unspoken words afar', color: '#ffcd82', rgb: '255, 205, 130', push: 0.5 },
    photo: { kicker: 'Sky Gallery · Winter Memory', title: 'Memories Aglow', subtitle: 'Every cherished moment still shines in warm gold', color: '#f4d99a', rgb: '244, 217, 154', push: 0 },
    sleigh: { kicker: 'Wave Hello · North Pole Post', title: 'Sleigh Takeoff', subtitle: 'Wave at the sky—Santa is gliding across the stars', color: '#ffdb94', rgb: '255, 219, 148', push: 2 },
    rotate: { kicker: 'Index Finger · Free Orbit', title: 'Your Perspective', subtitle: 'Move your index finger to find the most magical angle', color: '#c9bbff', rgb: '201, 187, 255', push: 1 },
    wish: { kicker: 'Three Fingers · Lantern Tide', title: 'Rising Wishes', subtitle: 'Twelve wish lanterns carry winter blessings into the stars', color: '#ffca82', rgb: '255, 202, 130', push: 3 },
    guide: { kicker: 'Thumbs Up · Wish Beacon', title: 'Here Lies a Gift', subtitle: 'Follow the golden beacon to the next unopened gift', color: '#ffda8c', rgb: '255, 218, 140', push: 0 },
    party: { kicker: 'Rock Sign · Polar Party', title: 'Polar Train Carnival', subtitle: 'The steam train whistles ahead while the fairground dances', color: '#ffd278', rgb: '255, 210, 120', push: 3.2 },
    mood: { kicker: 'OK Sign · Shifting Hour', title: 'Polar Atmosphere', subtitle: 'The winter sky and snow plains shift into a new glow', color: '#9ee8ff', rgb: '158, 232, 255', push: 1.2 },
    prayer: { kicker: 'Prayer Hands · Sacred Radiance', title: 'Peace & Joy', subtitle: 'Golden stardust blesses the tree—may all your wishes come true', color: '#ffe6a3', rgb: '255, 230, 163', push: 4.5 },
    gazebo: { kicker: 'Crystal Wishing Pavilion · Resonance', title: 'Crystal Echo', subtitle: 'The astrolabe chimes over the mirror lake—write your Christmas wish', color: '#8eeeff', rgb: '142, 238, 255', push: 1.5 },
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
    state.scatterTarget = 0;
    state.gathering = false;
    tree.setFormation('tree');
    state.pulse = Math.max(state.pulse, 0.78);
    sceneState.textContent = 'Stardust Shimmering Around the Tree';
    setActiveMagic('scatter');
    audio.play('scatter');
  }

  function triggerGather() {
    state.scatterTarget = 0;
    state.gathering = true;
    tree.setFormation('tree');
    state.pulse = Math.max(state.pulse, 0.72);
    sceneState.textContent = 'Reforming · Stardust Returns to Tree';
    setActiveMagic('gather');
    audio.play('gather');
  }

  function triggerFireworks() {
    fireworks.spectacle(simT);
    environment.trigger('finale', simT);
    state.pulse = 1;
    state.sleighSignal = 1;
    sceneState.textContent = 'The Whole Sky Celebrates';
    setActiveMagic('fireworks');
    audio.play('firework');
  }

  function triggerPartyMode() {
    state.scatterTarget = 0;
    tree.setFormation('tree');
    landmarks.triggerParty();
    expansion.trigger('ferris');
    expansion.trigger('carousel');
    fireworks.spectacle(simT);
    state.pulse = 1;
    sceneState.textContent = 'Polar Train Party Mode Active';
    setActiveMagic('party');
    audio.play('firework');
  }

  function triggerPrayerBlessing() {
    state.scatterTarget = 0;
    tree.setFormation('tree');
    details.triggerWish(simT);
    fireworks.spectacle(simT);
    environment.trigger('finale', simT);
    landmarks.triggerParty();
    state.pulse = 1;
    state.meteorStart = simT;
    sceneState.textContent = 'Sacred Radiance · Peace & Joy';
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
    sceneState.textContent = 'Snowflakes Waltzing Under Moonlight';
    setActiveMagic('snow');
    audio.play('wind');
  }

  function triggerSleigh() {
    if (simT - lastSleighTrigger < 4) return;
    lastSleighTrigger = simT;
    state.sleighSignal = 1;
    sceneState.textContent = "Santa's Sleigh Glides Across the Stars";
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
    if (fromGesture) sceneState.textContent = 'Index Finger · Orbiting Wonderland';
  }

  function startHandRotation() {
    handRotating = true;
    autoRotateUntil = -100;
    cameraTransition = null;
    sceneState.textContent = 'Index Orbit · Move finger to orbit camera';
    setActiveMagic('rotate');
  }

  function triggerRotateTour() {
    handRotating = false;
    autoRotateUntil = simT + 8;
    cameraTransition = null;
    sceneState.textContent = 'Orbit Tour · 8-second sweep around Wonderland';
    setActiveMagic('rotate');
    audio.play('wind');
  }

  function triggerWishStorm(customWish = null) {
    state.scatterTarget = 0;
    tree.setFormation('tree');
    details.triggerWish(simT);
    environment.trigger('finale', simT);
    details.lanterns.forEach((lantern, index) => {
      if (index % 2 === 0) fireworks.burstAt(simT, lantern.position, index % 4 === 0 ? 0xffd37a : 0xffa88c, 0.34);
    });
    state.pulse = Math.max(state.pulse, 0.85);
    sceneState.textContent = customWish ? `Wish Rising · ${customWish}` : 'Twelve wish lanterns are soaring into the night';
    setActiveMagic('wish', null, customWish ? `"${customWish}"` : null);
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
      showToast('Move closer to a floating star', 'Pinch near a crystal, star, or ornament to pluck it.');
      return;
    }
    grabbedIndex = index;
    tree.grab(index, handToWorld(x, y));
    audio.play('pinch');
    setActiveMagic('pinch', tree.floating[index].position);
    sceneState.textContent = 'Crystal resting in your palm';
  }

  function endPinch() {
    if (grabbedIndex < 0) return;
    const object = tree.floating[grabbedIndex];
    tree.release(grabbedIndex);
    fireworks.burstAt(simT, object.position, 0x9edff0, 0.35);
    setActiveMagic('release', object.position);
    grabbedIndex = -1;
    sceneState.textContent = 'Starlight gently released';
  }

  function isPhotoGestureMode() {
    return activeCameraView === 'photos'
      || !document.getElementById('gallery').hidden
      || !document.getElementById('photo-viewer').hidden;
  }

  const gesture = new GestureController({
    onStatus(status, text) {
      const dot = document.getElementById('camera-dot');
      if (dot) dot.className = `camera-status-dot ${status === 'active' ? 'active' : status === 'error' ? 'error' : ''}`;
      const statusEl = document.getElementById('camera-status');
      if (statusEl) statusEl.textContent = text;
      const enable = document.getElementById('camera-enable');
      const active = status === 'active';
      const camPanel = document.getElementById('camera-panel');
      if (camPanel) {
        camPanel.classList.toggle('active', active);
        camPanel.classList.toggle('error', status === 'error');
        camPanel.classList.toggle('loading', status === 'loading');
      }
      if (enable) {
        enable.hidden = active;
        enable.disabled = status === 'loading';
        const span = enable.querySelector('span');
        if (span) span.textContent = status === 'loading' ? 'Initializing…' : status === 'error' ? 'Retry Camera' : 'Gesture Camera';
      }
      const closeBtn = document.getElementById('camera-close');
      if (closeBtn) closeBtn.hidden = !active;
      const placeholder = document.getElementById('camera-placeholder');
      if (placeholder) placeholder.hidden = active || status === 'loading';
      if (!active) {
        if (handCursor) handCursor.hidden = true;
        handPhotoId = null;
        photoWall.setHovered(null);
      }
      updatePhotoGestureGuide();
    },
    onMessage(message) {
      const msgEl = document.getElementById('camera-message');
      if (msgEl) msgEl.textContent = message;
      if (document.getElementById('camera-panel')?.classList.contains('error')) {
        showToast('Webcam Gesture Notice', message, 5200);
      }
    },
    onTracking(label) {
      const badge = document.getElementById('gesture-badge');
      if (!badge) return;
      badge.hidden = !gesture?.running;
      const labelEl = badge.querySelector('strong');
      if (labelEl) labelEl.textContent = label;
    },
    onHandCursor(data) {
      updateHandPhotoTarget(data);
      if (!data) { handCursor.hidden = true; return; }
      handCursor.hidden = false;
      handCursor.style.left = `${clamp(data.x, 0.04, 0.96) * window.innerWidth}px`;
      handCursor.style.top = `${clamp(data.y, 0.08, 0.88) * window.innerHeight}px`;
      handCursor.dataset.gesture = data.gesture;
      handCursor.querySelector('strong').textContent = handPhotoId ? '👌 Release OK · Open Photo' : data.label;
    },
    onGesture(name, hand, previous) {
      if (document.body.classList.contains('letter-open')) return;
      if (spell.isActive()) return; // the Five Elements cinematic owns the scene while it plays
      handRotating = name === 'point';
      // ✊ is reserved for the Five Elements spell (draw two circles) and never touches photos or other magic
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
          sceneState.textContent = viewerOpen ? 'Release OK · Close Photo' : 'Release OK · Open Photo';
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
      sceneState.textContent = 'Index Orbit · Move finger for 360° view';
    },
    onWind(value) {
      state.windTarget = value;
      if (!isPhotoGestureMode() && Math.abs(value) > 0.75 && simT - lastWindMagic > 4) {
        lastWindMagic = simT;
        sceneState.textContent = 'Winter wind is following your palm';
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
      sceneState.textContent = 'The winter wind answers you';
    } else if (name === 'pinch') {
      if (autoPinch) { tree.release(autoPinch.index); autoPinch = null; }
      const index = Math.floor((simT / 3) % tree.floating.length);
      autoPinch = { index, start: simT };
      tree.grab(index, tree.floating[index].position);
      setActiveMagic('pinch', tree.floating[index].position);
      audio.play('pinch');
      sceneState.textContent = 'Crystal resting in your palm';
    }
  }

  // Cinema Mode Toggle (keeps button synced with initial body.cinema-mode)
  const cinemaToggle = document.getElementById('cinema-toggle');
  const cinemaExit = document.getElementById('cinema-exit');
  function setCinemaMode(enabled) {
    document.body.classList.toggle('cinema-mode', enabled);
    cinemaToggle?.setAttribute('aria-pressed', String(enabled));
    if (cinemaExit) cinemaExit.hidden = !enabled;
    if (enabled) {
      setSettings(false);
      setWishModal(false);
      setMagicDock(false);
    }
  }
  if (cinemaExit) cinemaExit.hidden = !document.body.classList.contains('cinema-mode');
  cinemaToggle?.addEventListener('click', () => setCinemaMode(!document.body.classList.contains('cinema-mode')));
  cinemaExit?.addEventListener('click', () => setCinemaMode(false));

  // Mood preset buttons
  document.querySelectorAll('[data-mood]').forEach((btn) => {
    btn.addEventListener('click', () => setMood(btn.dataset.mood));
  });

  document.querySelectorAll('[data-magic]').forEach((button) => button.addEventListener('click', () => {
    triggerMagic(button.dataset.magic);
  }));
  document.getElementById('camera-enable')?.addEventListener('click', () => gesture.start());
  document.getElementById('camera-close')?.addEventListener('click', () => gesture.stop());
  // “ ” “ + ”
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

  const soundButton = document.getElementById('sound-toggle');
  soundButton.addEventListener('click', () => {
    const enabled = soundButton.getAttribute('aria-pressed') !== 'true';
    soundButton.setAttribute('aria-pressed', String(enabled));
    soundButton.setAttribute('aria-label', enabled ? 'Mute SFX' : 'Enable SFX');
    audio.setSound(enabled);
    if (enabled) audio.play('star');
  });
  const musicButton = document.getElementById('music-toggle');
  musicButton.addEventListener('click', () => {
    const enabled = musicButton.getAttribute('aria-pressed') !== 'true';
    musicButton.setAttribute('aria-pressed', String(enabled));
    musicButton.setAttribute('aria-label', enabled ? 'Pause Christmas Music' : 'Play Christmas Music');
    audio.setMusic(enabled);
  });
  document.getElementById('fullscreen-toggle').addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      showToast('Fullscreen Unavailable', 'Your browser blocked fullscreen mode, but Wonderland remains fully interactive.');
    }
  });
  document.addEventListener('fullscreenchange', () => {
    document.getElementById('fullscreen-toggle').setAttribute('aria-label', document.fullscreenElement ? 'Exit Fullscreen' : 'Enter Fullscreen');
  });

  function setCameraView(name, notify = false) {
    if (name === 'photos' || name === 'heartwall') name = 'panorama';
    const view = name === 'train'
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
      panorama: 'Wonderland Panorama',
      photos: '3D Sky Gallery',
      heartwall: '3D Rose-Gold Photo Heart Wall',
      colonnade: 'Ice Crystal Colonnade',
      gazebo: 'Crystal Wishing Pavilion',
      train: 'Polar Steam Train',
      ferris: 'Aurora Ferris Wheel',
      carousel: 'Christmas Carousel',
      star: 'Star of Bethlehem',
      gifts: 'Wish Gifts Under the Tree',
    };
    sceneState.textContent = `View · ${chapterNames[name] || name}`;
    document.querySelectorAll('[data-camera]').forEach((button) => button.classList.toggle('active', button.dataset.camera === name));
    updatePhotoGestureGuide();
    audio.play('ui');
    if (notify) showToast('Back to Wonderland', 'Cinematic panoramic camera restored.');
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

  // ========== 4 ==========
  // “ ” DPR
  // - Mac Retina CSS 1.0x 1.4/1.85 GPU
  // - 4K/
  const DPR_CAPS = {
    silicon: { ultra: 1.8, high: 1.5, medium: 1.15, low: 0.9 },
    mac: { ultra: 1.5, high: 1.25, medium: 1.0, low: 0.8 },
    default: { ultra: 1.85, high: 1.4, medium: 1.15, low: 1.0 },
  };
  const PIXEL_BUDGETS = {
    // dynResScale
    silicon: { ultra: 2250000, high: 1800000, medium: 1300000, low: 950000 },
    mac: { ultra: 1500000, high: 1300000, medium: 950000, low: 700000 },
    default: { ultra: 3300000, high: 2600000, medium: 1800000, low: 1100000 },
  };
  // Mac MSAA FXAA+CAS 1x CSS + FXAA +
  // “ ” 60 2.4M + 11 30
  const MSAA_SAMPLES = {
    silicon: { ultra: 0, high: 0, medium: 0, low: 0 },
    mac: { ultra: 0, high: 0, medium: 0, low: 0 },
    default: { ultra: 4, high: 4, medium: 2, low: 0 },
  };
  const perfProfile = isAppleSilicon ? 'silicon' : isMac ? 'mac' : 'default';
  const QUALITY_PRESETS = {
    ultra: { label: 'Ultra', maxDpr: DPR_CAPS[perfProfile].ultra, pixelBudget: PIXEL_BUDGETS[perfProfile].ultra, msaa: MSAA_SAMPLES[perfProfile].ultra, streaks: true, rays: true, bloomStr: 0.38, bloomRad: 0.54, bloomThr: 1.16, streakStr: 0.30, subTier: 'high', spec: 'Full detail · Volumetric rays & anamorphic flares · 60 FPS target' },
    high: { label: 'High', maxDpr: DPR_CAPS[perfProfile].high, pixelBudget: PIXEL_BUDGETS[perfProfile].high, msaa: MSAA_SAMPLES[perfProfile].high, streaks: true, rays: true, bloomStr: 0.36, bloomRad: 0.52, bloomThr: 1.18, streakStr: 0.28, subTier: 'high', spec: 'Full detail · Cinematic bloom & light rays · Stable 60 FPS' },
    medium: { label: 'Medium', maxDpr: DPR_CAPS[perfProfile].medium, pixelBudget: PIXEL_BUDGETS[perfProfile].medium, msaa: MSAA_SAMPLES[perfProfile].medium, streaks: true, rays: false, bloomStr: 0.30, bloomRad: 0.44, bloomThr: 1.20, streakStr: 0.20, subTier: 'medium', spec: 'FXAA · Smooth 60 FPS priority · Cinematic bloom kept' },
    low: { label: 'Low', maxDpr: DPR_CAPS[perfProfile].low, pixelBudget: PIXEL_BUDGETS[perfProfile].low, msaa: MSAA_SAMPLES[perfProfile].low, streaks: false, rays: false, bloomStr: 0.24, bloomRad: 0.36, bloomThr: 1.24, streakStr: 0.0, subTier: 'low', spec: 'FXAA · Low pixel budget · Lightweight particles & ornaments' },
  };
  const QUALITY_ORDER = ['ultra', 'high', 'medium', 'low'];
  const qualityPill = document.getElementById('quality-pill');
  const qualityPillTier = document.getElementById('quality-pill-tier');
  const qualityPillFps = document.getElementById('quality-pill-fps');

  // MeshStandard/Physical
  // Mac Metal 11 1440p 60 20
  // “ + + / ”5 / / +
  const scenePointLights = [];
  scene.traverse((object) => { if (object.isPointLight) scenePointLights.push(object); });
  // 3 /
  // Shader “ ”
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

  // 0.72~1.0 “ ”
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
    // /5K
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
    // CAS MSAA FXAA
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
      // / Pass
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
    if (qualityPillTier) qualityPillTier.textContent = qualityMode === 'auto' ? `Auto · ${preset.label}` : preset.label;
    lastQualityChange = performance.now();
    if (notify) {
      showToast(`Graphics Quality · ${qualityMode === 'auto' ? `Auto (${preset.label})` : preset.label}`, preset.spec, 3200);
      audio.play('ui');
    }
  }
  const qualitySelectEl = document.getElementById('quality-select');
  if (qualitySelectEl) qualitySelectEl.value = qualityMode;
  qualitySelectEl?.addEventListener('change', (event) => {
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
  // Apple Silicon high 1.55M Mac medium
  // “ ” 0.6~1.0
  applyQuality(isLowPowerMac ? 'high' : 'ultra', false);

  // ========== GTA ==========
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
      const rankTitles = ['', 'Polar Rising Star ★', 'Frostblade Ranger ★★', 'Aurora Hunter ★★★', 'North Pole Guardian ★★★★', 'Winter Legend ★★★★★'];
      showToast(`Legend Rank Up · ${rankTitles[ev.stars] || ''}`, 'Valley fireworks and aurora celebrate your prowess!', 3600);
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
    if (mobileJoystick) mobileJoystick.hidden = !enabled;
    if (mobileExploreActions) mobileExploreActions.hidden = !enabled;
    if (!enabled) {
      resetMobileJoystick();
      if (mobileSprintBtn) mobileSprintBtn.setAttribute('aria-pressed', 'false');
    }
    if (interactPrompt) interactPrompt.hidden = true;
    if (enabled) {
      updateWeaponUI(openWorld.getWeapon(), openWorld.getWeaponIndex());
      sceneState.textContent = 'Open World · Explore & Combat';
      showToast('Open World Explore Mode', 'WASD / Arrows Move · LMB Attack · RMB Aim · Q Weapon Wheel · E Interact', 4200);
      audio.play('star');
    } else {
      setCameraView('panorama');
      sceneState.textContent = 'Wonderland Panorama · Cinema View';
    }
  }

  // ---------------- Mobile Virtual Joystick & Touch Action Controls ----------------
  const mobileJoystick = document.getElementById('mobile-joystick');
  const mobileJoystickKnob = document.getElementById('mobile-joystick-knob');
  const mobileExploreActions = document.getElementById('mobile-explore-actions');
  const mobileJumpBtn = document.getElementById('mobile-jump-btn');
  const mobileSprintBtn = document.getElementById('mobile-sprint-btn');
  const mobileInteractBtn = document.getElementById('mobile-interact-btn');
  let joystickPointerId = null;

  function resetMobileJoystick() {
    joystickPointerId = null;
    mobileJoystick?.classList.remove('dragging');
    if (mobileJoystickKnob) mobileJoystickKnob.style.transform = 'translate3d(0px, 0px, 0)';
    openWorld.setAnalogMove(0, 0);
  }

  function updateMobileJoystick(clientX, clientY) {
    if (!mobileJoystick || !mobileJoystickKnob) return;
    const rect = mobileJoystick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(24, rect.width * 0.36);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    mobileJoystickKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    openWorld.setAnalogMove(dx / maxR, -dy / maxR);
  }

  mobileJoystick?.addEventListener('pointerdown', (e) => {
    if (!openWorld.isExploreActive()) return;
    e.preventDefault();
    e.stopPropagation();
    joystickPointerId = e.pointerId;
    mobileJoystick.classList.add('dragging');
    mobileJoystick.setPointerCapture?.(e.pointerId);
    updateMobileJoystick(e.clientX, e.clientY);
  });
  mobileJoystick?.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joystickPointerId) return;
    e.preventDefault();
    updateMobileJoystick(e.clientX, e.clientY);
  });
  const endJoystick = (e) => {
    if (e.pointerId !== joystickPointerId) return;
    resetMobileJoystick();
  };
  mobileJoystick?.addEventListener('pointerup', endJoystick);
  mobileJoystick?.addEventListener('pointercancel', endJoystick);

  mobileJumpBtn?.addEventListener('pointerdown', (e) => {
    if (!openWorld.isExploreActive()) return;
    e.preventDefault();
    e.stopPropagation();
    openWorld.jump();
  });
  mobileSprintBtn?.addEventListener('click', (e) => {
    if (!openWorld.isExploreActive()) return;
    e.stopPropagation();
    const next = mobileSprintBtn.getAttribute('aria-pressed') !== 'true';
    mobileSprintBtn.setAttribute('aria-pressed', String(next));
    openWorld.setKey('shift', next);
  });

  // ---------------- ----------------
  const TREE_THEME_ORDER = ['classic', 'ice', 'gold', 'sakura', 'aurora'];
  const treeThemeAutoEl = document.getElementById('tree-theme-auto');
  let treeThemeAuto = treeThemeAutoEl ? treeThemeAutoEl.checked : true;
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
      if (sleighRide.isActive()) sleighShout(`Tree Palette · ${theme.label}`);
      else showToast(`Tree Palette · ${theme.label}`, 'Needles, garlands, and ornaments are shifting to the new palette.', 2800);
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
  // ---------------- Tree stays exclusively as the radiant Christmas Tree ----------------
  function updateTreeShow() {
    if (tree.getFormation() !== 'tree') {
      tree.setFormation('tree');
      state.scatterTarget = 0;
    }
  }

  // ---------------- Five Elements · → ----------------
  const spellFx = (() => {
    const wrap = document.createElement('div');
    wrap.id = 'spell-fx';
    wrap.innerHTML = `
      <div class="spell-vignette"></div>
      <div class="spell-flash"></div>
      <div class="spell-card"><i class="spell-slash"></i>
        <small>— ARCANE SCROLL · ULTIMATE —</small>
        <strong><span>FIVE</span> <span>ELEMENTS</span></strong>
        <em>FIVE ELEMENTS · HEAVEN'S CHRISTMAS</em>
        <div class="spell-runes"><span style="--c:#ff5a48">FIRE</span><span style="--c:#ffb64a">EARTH</span><span style="--c:#ffe48a">GOLD</span><span style="--c:#5cc8ff">WATER</span><span style="--c:#6dff9e">WOOD</span></div>
      </div>
      <div class="spell-charge"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/><circle class="spell-charge-arc" cx="50" cy="50" r="44"/></svg><span>Draw Circle</span></div>`;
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
    spellFx.label.textContent = armed ? 'Spread 5 Fingers · Cast!' : `Fist Circles ${turns.toFixed(1)} / 2`;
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
    sceneState.textContent = `${spell.mode.name} · Ultimate Cast`;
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
  // ---- Arcane Scrolls: pick which ultimate the fist-circle gesture (and X) unleashes
  function applySpellModeUi() {
    const M = spell.mode;
    const card = spellFx.card;
    card.querySelector('strong').innerHTML = M.title.map((w) => `<span>${w}</span>`).join(' ');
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
    if (spell.isActive()) { sceneState.textContent = 'Ultimate in progress · switch after finale'; return false; }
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
        <i aria-hidden="true"></i><span><b>${m.name}</b><small>${i + 1 === 1 ? 'Classic' : (m.en.split(' · ')[1] || m.en.split(' · ')[0])}</small></span></button>`;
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
    sceneState.textContent = 'Wonderland Panorama · Cinema View';
  }

  // ---------------- Star Tree Tour: sequenced tree morphs / heart wall / fireworks along the sleigh path ----------------
  // s = revolutions flown around the tree (loop 1: s 0–1 low & wide, loop 2: s 1–2 a little higher,
  // s 2–4 the widening spiral into the sky, s 4–5 the glide home).
  const TOUR_STEPS = [
    { at: 0.0, form: 'tree', scatter: 0, wall: false },
    { at: 0.12, form: 'tree', scatter: 0, wall: false, title: 'Star Tree Sky Tour', sub: 'Santa and the reindeer soar past the radiant Christmas Tree' },
    { at: 1.0, form: 'tree', scatter: 0, wall: false, title: 'Wonderland Overlook', sub: 'Palace, Ferris wheel, and carousel shimmer below' },
    { at: 1.95, form: 'tree', scatter: 0, wall: false, title: 'Rising Star Rings', sub: 'Climbing high with Santa holding the reins ahead', fw: 'sky' },
    { at: 3.3, form: 'tree', scatter: 0, wall: false, title: 'Summit of the Night', sub: 'All of Christmas Wonderland sparkles below' },
    { at: 3.75, form: 'tree', scatter: 0, wall: false, title: 'Gliding Gently Home', sub: 'The Christmas Tree waits below' },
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
    if (!nextTreeThemeAt) { nextTreeThemeAt = t + 16; return; }
    if (t < nextTreeThemeAt) return;
    nextTreeThemeAt = t + 25;
    const i = TREE_THEME_ORDER.indexOf(tree.getTheme());
    setTreeTheme(TREE_THEME_ORDER[(i + 1) % TREE_THEME_ORDER.length]);
  }

  // ---------------- Santa Sleigh · ----------------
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
  const SLEIGH_VIEWS = ['Santa View', 'Chase Cam', 'Side Cam', 'Orbit Cam'];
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
      sleighHudAcc = 1;
      updateSleighHud(0);
      const routeEl = document.getElementById('sleigh-route');
      if (routeEl) routeEl.textContent = sleighRide.getRoute().label;
      sleighBellAt = simT;
      audio.play('bells');
      audio.play('whoosh');
      sceneState.textContent = 'Santa Sleigh · Sky Tour';
      sleighShout('Reindeer, Away!', 'Hold tight · Flying with Santa & the reindeer over the Christmas Tree');
    } else {
      sleighRide.stop();
      sleighRide.setBoost(false);
      camera.up.set(0, 1, 0);
      controls.enabled = true;
      cameraTransition = null;
      setCameraView('panorama');
      sceneState.textContent = 'Wonderland Panorama · Cinema View';
      showToast('Smooth Landing', 'The reindeer continue cruising the night sky—press R anytime to fly again.', 3200);
      audio.play('ui');
    }
    document.body.classList.toggle('sleigh-mode', enabled);
    if (sleighHud) sleighHud.hidden = !enabled;
    sleighToggle?.setAttribute('aria-pressed', String(enabled));
  }
  sleighToggle?.addEventListener('click', () => setSleighRide(!sleighRide.isActive()));
  document.getElementById('sleigh-view-btn')?.addEventListener('click', () => {
    if (!sleighRide.isActive()) return;
    const v = sleighRide.cycleView();
    if (sleighEls.view) sleighEls.view.textContent = SLEIGH_VIEWS[v];
    sleighShout(SLEIGH_VIEWS[v]);
  });
  document.getElementById('sleigh-gift-btn')?.addEventListener('click', () => {
    if (sleighRide.isActive() && sleighRide.dropGift()) audio.play('gift');
  });
  document.getElementById('sleigh-land-btn')?.addEventListener('click', () => setSleighRide(false));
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
    if (lm.id === 'dismount') {
      openWorld.exitRide(false);
      showToast('Stepped Off Ride', 'Back on the snow—continue exploring Wonderland!');
      return true;
    }
    if (lm.id === 'sleighprop') {
      setSleighRide(true);
      return true;
    }
    if (lm.id === 'train') {
      landmarks.train.boost();
      openWorld.boardRide('train');
      showToast('All Aboard the Polar Express', 'Press E or Jump anytime to step off.');
      return true;
    }
    if (lm.id === 'palace') {
      grandArch.triggerPalace();
      showToast('Aurora Crystal Palace', 'Five crowned spires shimmer beneath the northern lights!');
    } else if (lm.id === 'campfire') {
      expansion.trigger('campfire');
      openWorld.boostStamina(100);
      showToast('Lakeside Hearth Campfire', 'Warm flames rise—your stamina is fully restored!');
    } else if (lm.id === 'gazebo') {
      landmarks.gazebo.trigger();
      setWishModal(true);
    } else if (lm.id === 'ferris') {
      expansion.trigger('ferris');
      openWorld.boardRide('ferris');
      showToast('Riding Aurora Ferris Wheel', 'Enjoy the panoramic view! Press E or Jump to step off.');
    } else if (lm.id === 'carousel') {
      expansion.trigger('carousel');
      openWorld.boardRide('carousel');
      showToast('Riding Christmas Carousel', 'Dancing with golden steeds! Press E or Jump to step off.');
    } else if (lm.id === 'clocktower') {
      expansion.trigger('clocktower');
      showToast('North Pole Midnight Clock Tower', 'Golden bells chime across the aurora snow valley!');
    } else if (lm.id === 'windmill') {
      expansion.trigger('windmill');
      showToast('Starlight Crystal Windmill', 'Crystal sails catch the polar wind and spin faster!');
    } else if (lm.id === 'market') {
      openWorld.boostStamina(60);
      showToast('North Pole Market', 'Warm hot cocoa restores your winter energy!');
    } else if (lm.id === 'tree') {
      state.pulse = 1;
      // Collect next nearby unopened gift automatically if standing at the tree!
      const nextGift = tree.gifts.findIndex((_, idx) => !collectedGifts.has(idx));
      if (nextGift >= 0) {
        tree.openGift(nextGift);
        collectGift(nextGift);
      } else {
        showToast('Christmas Tree Plaza', 'The tree resonates and sends starlight rippling across the snow!');
      }
    }
    return true;
  }

  interactPrompt?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerNearbyLandmark();
  });
  mobileInteractBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerNearbyLandmark();
  });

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
        sceneState.textContent = 'Tree Reassembled';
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
          sceneState.textContent = 'Starlight gently released';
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
    // Arcane Scrolls: signature ultimates relight the whole world in their own colours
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
      if (!seeking) updateSleighTour();
      if (!seeking && spell.isActive()) handleSpellEvents(spell.update(t, dt, { pixelRatio: state.pixelRatio, camera }), t);
    assetPipeline.update(seeking ? 0 : dt);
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
      if (mobileInteractBtn) {
        mobileInteractBtn.hidden = !near || openWorld.isWeaponWheelOpen();
        if (near) {
          mobileInteractBtn.textContent = near.id === 'dismount' ? 'Exit' : ['ferris', 'carousel', 'train', 'sleighprop'].includes(near.id) ? 'Ride' : 'Use';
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
        sceneState.textContent = 'Wonderland Awakened';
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

  // ---- Wonderland Hub + ----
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
    if (perfCalls) perfCalls.textContent = `${calls} calls`;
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
      hud.textContent = `${fps} FPS · ${renderer.info.render.calls} draws · ${Math.round(renderer.info.render.triangles / 1000)}K tris`;
      updateHubPerf(fps, renderer.info.render.calls);
    }
  }

  const loadingEl = document.getElementById('loading');
  const frameLoop = (now) => {
    const rawDt = Math.max(0, (now - previousTime) / 1000);
    const dt = Math.min(rawDt, 0.05);
    previousTime = now;
    if (paused) return;
    if (loadingEl && !loadingEl.classList.contains('splitting') && !loadingEl.classList.contains('finished')) return;
    const workStart = performance.now();
    if (letterDismissed && !introFinished) {
      introProgress = clamp((now - introStartedAt) / 3600);
    }
    const rawMs = Math.min(rawDt * 1000, 250);
    frameJitter = frameJitter * 0.92 + Math.abs(rawMs - frameEMA) * 0.08;
    frameEMA = frameEMA * 0.92 + rawMs * 0.08;
    // 1/60 s
    // 90/120/144Hz “ ” 60Hz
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
    //
    // 6 1.2 3 47 FPS “ ”
    // rAF 60Hz 16.7ms
    //
    //
    // Metal/ANGLE gl.finish GPU “ ” GPU 40
    // 57 CAS
    // 30Hz “ 33ms ”
    //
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
  let gtaTouchId = null;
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
      if (event.pointerType === 'touch') {
        gtaTouchId = event.pointerId;
        gtaDragging = true;
      } else if (event.button === 2) {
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
      if (event.pointerId === gtaTouchId) {
        gtaTouchId = null;
        gtaDragging = false;
      }
      if (event.button === 2) {
        openWorld.setAiming(false);
        aimReticle?.classList.remove('aiming');
      }
      if (event.buttons === 0) gtaDragging = false;
    }
  });
  window.addEventListener('pointercancel', (event) => {
    if (event.pointerId === gtaTouchId) {
      gtaTouchId = null;
      gtaDragging = false;
    }
  });
  renderer.domElement.addEventListener('pointermove', (event) => {
    const rect = renderer.domElement.getBoundingClientRect();
    state.mouseNdcX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    state.mouseNdcY = -(((event.clientY - rect.top) / rect.height) * 2 - 1);

    if (openWorld.isExploreActive()) {
      if (document.pointerLockElement === renderer.domElement) {
        openWorld.addLookDelta(event.movementX, event.movementY);
      } else if ((event.pointerType === 'touch' && event.pointerId === gtaTouchId) || (event.pointerType !== 'touch' && (gtaDragging || openWorld.isAiming()))) {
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
      // : while an ultimate plays, every tap on the sky blooms a firework in its colours,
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
    setRayPointer(event);
    const pan = clamp(pointer.x, -0.8, 0.8);
    const hits = raycaster.intersectObjects(getInteractiveTargets(), true);
    if (!hits.length) {
      const hitGround = raycaster.ray.intersectPlane(snowPlane, emptyPoint) && emptyPoint.distanceTo(camera.position) < 55;
      if (hitGround) {
        const radialDist = Math.hypot(emptyPoint.x, emptyPoint.z);
        if (radialDist > 4.2 && radialDist < 13.0) {
          environment.addRipple(emptyPoint.x, emptyPoint.z, simT);
          audio.play('ice', pan);
        }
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
        sceneState.textContent = 'Heart Wall Memory Lit';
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
      sceneState.textContent = 'Winter Memory Illuminated';
      gallery.openPhotoById(data.photoId);
    } else if (data.interactive === 'palace') {
      grandArch.triggerPalace();
      fireworks.burstAt(simT, new THREE.Vector3(-8, 22, -35), 0x72f0ff, 0.95);
      fireworks.burstAt(simT, new THREE.Vector3(0, 26, -36), 0xffdc7a, 1.05);
      fireworks.burstAt(simT, new THREE.Vector3(8, 22, -35), 0xff82b0, 0.95);
      state.pulse = Math.max(state.pulse, 0.85);
      audio.play('firework', pan);
      showToast('Aurora Crystal Palace Lit', 'Five crystal spires and royal fireworks shimmer beneath the aurora!');
    } else if (['ferris', 'carousel', 'snowman', 'campfire', 'market', 'clocktower', 'windmill', 'sleighprop'].includes(data.interactive)) {
      const kind = data.interactive;
      expansion.trigger(kind);
      const wp = hit.point.clone().add(new THREE.Vector3(0, 2.2, 0));
      const fwCol = kind === 'campfire' ? 0xffa842 : kind === 'ferris' ? 0x72f0ff : kind === 'carousel' ? 0xff9ec4 : 0xffd878;
      fireworks.burstAt(simT, wp, fwCol, 0.65);
      state.pulse = Math.max(state.pulse, 0.55);
      audio.play(kind === 'ferris' || kind === 'clocktower' ? 'firework' : 'star', pan);
      const msgMap = {
        ferris: ['Aurora Ferris Wheel Boosted', '12 glowing cabins rise smoothly beneath the northern lights'],
        carousel: ['Christmas Carousel Playing', 'Golden horses rise and fall to a winter waltz'],
        snowman: ['Snowman Family Waves Hello', 'May every encounter this winter feel just as warm'],
        campfire: ['Hearth Campfire Stoked', 'Golden embers rise into the crisp polar night'],
        market: ['Christmas Market · Hot Cocoa Ready', 'Take a cozy pause by the warm timber chalets'],
        clocktower: ['Midnight Bells Chime', 'Resonant chimes echo across the mirror ice lake'],
        windmill: ['Crystal Windmill Accelerating', 'Polar breezes light the crystal starlight sails'],
        sleighprop: ["Santa's Gift Sleigh Sparkles", 'A sleigh brimming with gifts scatters golden stardust'],
      };
      const [title, desc] = msgMap[kind];
      showToast(title, desc);
    } else if (data.interactive === 'train') {
      landmarks.train.boost();
      fireworks.burstAt(simT, landmarks.train.engine.position.clone().add(new THREE.Vector3(0, 2, 0)), 0xffd77e, 0.45);
      audio.play('firework', pan);
      showToast('Polar Express Whistles Ahead', 'Golden stardust steam rises as the train speeds toward the next wish!');
    } else if (data.interactive === 'colonnade') {
      landmarks.colonnade.pulse();
      fireworks.spectacle(simT);
      state.pulse = 0.75;
      audio.play('star', pan);
      showToast('Ice Crystal Colonnade Illuminated', 'Nine Gothic ice arches and crystal chandeliers chime in unison.');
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
      showToast('Celestial Astrolabe Resonates', 'Gilded star rings spin faster beside the frozen lake.');
    } else if (data.interactive === 'fox') {
      fauna.interact('fox', data.animalIndex);
      const obj = fauna.foxes[data.animalIndex];
      if (obj) fireworks.burstAt(simT, obj.position.clone().add(new THREE.Vector3(0, 1.1, 0)), 0xb8f2ff, 0.3);
      audio.play('ice', pan);
      showToast('The Snow Fox Wags Its Fluffy Tail', '"Happy snowy night! Look at the fireworks and sleigh!"');
    } else if (data.interactive === 'penguin') {
      fauna.interact('penguin', data.animalIndex);
      const obj = fauna.penguins[data.animalIndex];
      if (obj) fireworks.burstAt(simT, obj.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x9ceeff, 0.3);
      audio.play('pinch', pan);
      showToast('The Scarfed Penguin Flaps & Waves', 'Your little lakeside friend is cheering for your Christmas Eve!');
    } else if (data.interactive === 'bunny') {
      fauna.interact('bunny', data.animalIndex);
      const obj = fauna.bunnies[data.animalIndex];
      if (obj) fireworks.burstAt(simT, obj.position.clone().add(new THREE.Vector3(0, 0.9, 0)), 0xffe4a8, 0.28);
      audio.play('pinch', pan);
      showToast('The Snow Bunny Hops With Joy', 'Soft little ears perk up to wish you winter luck!');
    } else if (data.interactive === 'reindeer') {
      fauna.interact('reindeer', data.animalIndex);
      const obj = fauna.reindeer[data.animalIndex];
      if (obj) fireworks.burstAt(simT, obj.position.clone().add(new THREE.Vector3(0, 2.0, 0)), 0xffd77e, 0.4);
      audio.play('star', pan);
      showToast('Star-Antler Reindeer Rings Its Bell', 'Golden antlers shimmer warmly—Merry Christmas!');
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
      sceneState.textContent = 'A Wish Lantern Answered You';
      showToast('A Wish Lantern Answered You', data.wish, 4200);
    } else if (data.interactive === 'moon') {
      state.moonPulse = 1;
      environment.trigger('snow', simT);
      setActiveMagic('moon');
      audio.play('star', pan);
      showToast('North Pole Moonlight', 'The falling snow remembers every sincere wish.');
    } else if (data.interactive === 'floating' || tree.floating.includes(hit.object)) {
      fireworks.burstAt(simT, hit.object.position, 0x9edff0, 0.4);
      setActiveMagic('release', hit.object.position);
      audio.play('pinch', pan);
      showToast('A Spark of Winter Starlight', 'Enable the webcam and pinch to carry this star in your hand.');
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
  document.addEventListener('keyup', (event) => {
    const lower = event.key.toLowerCase();
    const arrowMap = { ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd' };
    if (event.key === 'Shift') sleighRide.setBoost(false);
    if (lower === 'w' || lower === 'a' || lower === 's' || lower === 'd') openWorld.setKey(lower, false);
    else if (arrowMap[event.key]) openWorld.setKey(arrowMap[event.key], false);
    else if (event.key === 'Shift') openWorld.setKey('shift', false);
  });
  window.addEventListener('blur', () => {
    openWorld.clearKeys();
    resetMobileJoystick();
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

    // Santa Sleigh R / Shift · · V · Esc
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
      const arrowMap = { ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd' };
      if (lower === 'w' || lower === 'a' || lower === 's' || lower === 'd') {
        openWorld.setKey(lower, true);
        return;
      }
      if (arrowMap[event.key]) {
        event.preventDefault();
        openWorld.setKey(arrowMap[event.key], true);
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
      if (lower === 'm') cycleMood();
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
    // 2x Retina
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

  // 3D “ ”
  setCinemaMode(true);
  sample(0, 1 / 60, true);
  updateCamera(0, 1 / 60, true);
  camera.updateMatrixWorld();
  updateLensLights();
  camera.updateMatrixWorld();
  updateLensLights();
  window.__SCENE_READY__ = true;
  document.body.classList.add('ready');
  if (typeof window.__onSceneReadyForLoading === 'function') window.__onSceneReadyForLoading();
  else setTimeout(() => document.getElementById('loading')?.classList.add('finished'), 550);
  requestAnimationFrame(() => { try { composer.render(); } catch {} });
  const timeParameter = new URLSearchParams(window.location.search).get('t');
  if (timeParameter !== null) window.__seek(timeParameter);
}

try {
  init().catch((error) => {
    console.error('[scene] init failed', error);
    document.getElementById('loading')?.classList.add('finished');
    document.body.classList.add('ready');
    const message = document.getElementById('camera-message');
    if (message) message.textContent = 'WebGL is unavailable in this browser. Please use a modern browser with hardware acceleration.';
    document.getElementById('scene-state').textContent = 'Static Winter Night';
  });
} catch (error) {
  console.error('[scene] init failed', error);
  document.getElementById('loading').classList.add('finished');
  document.body.classList.add('ready');
  const message = document.getElementById('camera-message');
  if (message) message.textContent = 'WebGL is unavailable in this browser. Please use a modern browser with hardware acceleration.';
  document.getElementById('scene-state').textContent = 'Static Winter Night';
}
