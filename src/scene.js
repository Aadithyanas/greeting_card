import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { MSAARenderPass, CinematicLensPass, FilmFinishPass, projectLight } from './cinematic-post.js';
import { createArcticEnvironmentMap, createProceduralTextures } from './textures.js';
import { createEnvironment, MOOD_PRESETS } from './environment.js';
import { createChristmasTree } from './tree.js';
import { createWorldLandmarks } from './world-landmarks.js';
import { createWorldFauna } from './world-fauna.js';
import { createWorldExpansion } from './world-expansion.js';
import { createSkySpectacle } from './sky-spectacle.js';
import { createGrandArchitecture } from './world-grand-architecture.js';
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
  bounce.position.set(0, 2.4, 3.6);
  scene.add(bounce);

  // Build World Modules
  const environment = createEnvironment(scene, camera, textures);
  const tree = createChristmasTree(scene, textures);
  const landmarks = createWorldLandmarks(scene, textures);
  const fauna = createWorldFauna(scene);
  const expansion = createWorldExpansion(scene, textures);
  const skySpectacle = createSkySpectacle(scene);
  const grandArch = createGrandArchitecture(scene, textures);
  const assetPipeline = createAssetPipeline(scene, renderer, { onAssetToast: (title, msg) => showToast(title, msg, 4200) });
  const fireworks = createFireworks(scene);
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
  composer.addPass(bloom);
  const lens = new CinematicLensPass();
  composer.addPass(lens);
  composer.addPass(new OutputPass());
  const fxaa = new ShaderPass(FXAAShader);
  fxaa.enabled = false;
  composer.addPass(fxaa);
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
    ru.uIntensity0.value = starVis * (0.72 + state.pulse * 1.15);
    environment.moon.getWorldPosition(moonWorld);
    const moonVis = projectLight(moonWorld, camera, ru.uLight1.value);
    ru.uRadius1.value = THREE.MathUtils.clamp(8.5 / Math.max(1, camera.position.distanceTo(moonWorld)), 0.04, 0.18);
    ru.uIntensity1.value = moonVis * (0.42 + state.moonPulse * 1.25);
  }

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
  let qualityMode = 'auto';
  let qualityTier = 'high';
  let frameEMA = 16;
  let lastQualityChange = performance.now();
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
    letterEnvelope.classList.add('opening');
    spawnEnvelopeSparks();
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
      letterEnterBtn.focus();
    }, 640);
  }

  function enterWonderland() {
    if (letterDismissed && letterOverlay.classList.contains('dismissed')) return;
    const isFirstEntry = !letterDismissed;
    letterDismissed = true;
    letterOverlay.classList.add('dismissed');
    document.body.classList.remove('letter-open');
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
      guide.querySelector('small').textContent = '🤟自动放映 · 捏合/握拳返回圣诞树';
    } else {
      guide.querySelector('strong').textContent = '左右挥手切图 · ✌️下一张 · 👍上一张';
      guide.querySelector('small').textContent = '移动手掌选定 · 捏合看大图 · 握拳返回全景';
    }
    if (cameraActive) document.getElementById('camera-status').textContent = photoWallActive || viewerOpen ? '照片手势已开启' : '12 种手势已开启';
  }

  let photoWall;
  const gallery = createGallery({
    onCapture: capturePostcard,
    onItemsChange(items) { photoWall?.setItems(items); if (activeCameraView === 'photos') updatePhotoWallHud(); },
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
    if (fromGesture) showToast('照片墙已经开启', '移动手掌选定，单指旋转视角，捏合打开照片。');
  }

  function openGesturePhoto() {
    if (!document.getElementById('photo-viewer').hidden) {
      const returningToGrid = !document.getElementById('gallery').hidden;
      gallery.closeViewer();
      sceneState.textContent = returningToGrid ? '捏合返回 · 冬日摄影集' : '捏合返回 · 树上照片墙';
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
    sceneState.textContent = '捏合打开 · 珍藏冬日记忆';
    gallery.openPhotoById(id);
    return true;
  }

  function handlePhotoFist() {
    if (!document.getElementById('photo-viewer').hidden) {
      gallery.closeViewer();
      sceneState.textContent = '握拳返回 · 回到圣诞树';
      return true;
    }
    if (!document.getElementById('gallery').hidden) {
      gallery.close();
      sceneState.textContent = '握拳返回 · 冬日记忆已收好';
      return true;
    }
    if (activeCameraView === 'photos' || activeCameraView === 'heartwall') {
      setCameraView('panorama');
      sceneState.textContent = '握拳返回 · 奇境全景';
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

  function setActiveMagic(name, origin = null, customSubtitle = null) {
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
      handCursor.querySelector('strong').textContent = handPhotoId ? '捏合打开照片' : data.label;
    },
    onGesture(name, hand) {
      if (document.body.classList.contains('letter-open')) return;
      handRotating = name === 'point';
      const inPhotoMode = isPhotoGestureMode();
      const viewerOpen = !document.getElementById('photo-viewer').hidden;
      if (inPhotoMode) {
        if (name === 'photos') { browsePhotos(1, true); return; }
        if (name === 'like') { browsePhotos(-1, true); return; }
        if (name === 'wish' && viewerOpen) { document.getElementById('viewer-slideshow')?.click(); return; }
        if (name === 'fist' && handlePhotoFist()) return;
        if ((name === 'pinch' || name === 'ok') && openGesturePhoto()) return;
        if (name === 'point' && !viewerOpen && document.getElementById('gallery').hidden) { startHandRotation(); return; }
        return;
      }
      if (name === 'photos') { revealPhotos(true); return; }
      if (handPhotoId && (name === 'pinch' || name === 'ok') && openGesturePhoto()) return;
      if (name === 'point' && document.getElementById('gallery').hidden) { startHandRotation(); return; }
      if (name === 'rock') { triggerPartyMode(); return; }
      if (name === 'ok') { cycleMood(); return; }
      if (name === 'wish') { triggerWishStorm(); return; }
      if (name === 'like') { startGrandShow(true); return; }
      if (name === 'fist' && handlePhotoFist()) return;
      if (name === 'pinch' && openGesturePhoto()) return;
      if (name === 'open') triggerScatter();
      else if (name === 'fist') triggerGather();
      else if (name === 'pinch' && hand) startPinch(1 - hand.center.x, hand.center.y);
    },
    onPrayer() { if (!document.body.classList.contains('letter-open')) triggerPrayerBlessing(); },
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
      document.getElementById('quality-select').focus();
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
  const QUALITY_PRESETS = {
    ultra: { label: '电影超清', maxDpr: 1.85, msaa: 4, streaks: true, rays: true, bloomStr: 0.40, bloomRad: 0.56, bloomThr: 1.15, streakStr: 0.32, subTier: 'high', spec: '1.85× 超采样 · 4×MSAA · 丁达尔光束与变形眩光全开' },
    high: { label: '高画质', maxDpr: 1.4, msaa: 4, streaks: true, rays: true, bloomStr: 0.36, bloomRad: 0.52, bloomThr: 1.18, streakStr: 0.28, subTier: 'high', spec: '1.4× 高清渲染 · 4×MSAA · 电影级泛光与光束' },
    medium: { label: '均衡流畅', maxDpr: 1.15, msaa: 2, streaks: true, rays: false, bloomStr: 0.30, bloomRad: 0.44, bloomThr: 1.20, streakStr: 0.20, subTier: 'high', spec: '1.15× 均衡清晰度 · 2×MSAA · 稳定 60 帧优先' },
    low: { label: '极速节能', maxDpr: 1.0, msaa: 0, streaks: false, rays: false, bloomStr: 0.24, bloomRad: 0.36, bloomThr: 1.24, streakStr: 0.0, subTier: 'low', spec: '1.0× 原生渲染 · FXAA · 轻量化粒子负载' },
  };
  const QUALITY_ORDER = ['ultra', 'high', 'medium', 'low'];
  const qualityPill = document.getElementById('quality-pill');
  const qualityPillTier = document.getElementById('quality-pill-tier');
  const qualityPillFps = document.getElementById('quality-pill-fps');

  function applyQuality(tier, notify = false) {
    const preset = QUALITY_PRESETS[tier] || QUALITY_PRESETS.high;
    qualityTier = tier in QUALITY_PRESETS ? tier : 'high';
    const ratio = Math.min(devicePixelRatio, preset.maxDpr);
    state.pixelRatio = ratio;
    renderer.setPixelRatio(ratio);
    composer.setPixelRatio(ratio);
    scenePass.setSamples(preset.msaa);
    fxaa.enabled = preset.msaa === 0;
    lens.enableStreaks = preset.streaks;
    lens.enableRays = preset.rays;
    lens.compositeUniforms.uStreakStrength.value = preset.streakStr;
    updateFXAAResolution(ratio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.needsUpdate = true;
    bloom.enabled = true;
    bloom.strength = preset.bloomStr;
    bloom.radius = preset.bloomRad;
    bloom.threshold = preset.bloomThr;
    tree.setQuality(preset.subTier);
    environment.setQuality(preset.subTier);
    fireworks.setQuality(preset.subTier);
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
    applyQuality(qualityMode === 'auto' ? 'high' : qualityMode, true);
  });
  qualityPill?.addEventListener('click', () => {
    const nextIdx = (QUALITY_ORDER.indexOf(qualityTier) + 1) % QUALITY_ORDER.length;
    const nextTier = QUALITY_ORDER[nextIdx];
    qualityMode = nextTier;
    const sel = document.getElementById('quality-select');
    if (sel) sel.value = nextTier;
    applyQuality(nextTier, true);
  });
  if (qualityPillTier) qualityPillTier.textContent = QUALITY_PRESETS.high.label;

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
      state.wind = damp(state.wind, state.windTarget + gust, 2.2, dt);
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
    renderer.toneMappingExposure = seeking ? moodTargets.exposure : damp(renderer.toneMappingExposure, moodTargets.exposure, 2.2, dt);

    const intro = seeking || introFinished || !letterDismissed ? 1 : smoothstep(0.0, 0.72, introProgress);
    tree.update(local, dt, {
      scatter: Math.max(state.scatter, state.expansion * 0.22),
      pulse: state.pulse,
      wind: state.wind,
      pixelRatio: state.pixelRatio,
      motionScale: state.motionScale,
      intro,
    });
    environment.update(local, state.wind, state.pixelRatio, state.motionScale, state.sleighSignal, t, state.pulse, seeking);
    landmarks.update(local, seeking ? 1 / 60 : dt, state.motionScale);
    fauna.update(local, seeking ? 1 / 60 : dt, state.motionScale);
      expansion.update(t, dt, { motionScale: state.motionScale, pulse: state.pulse });
      skySpectacle.update(t, { pixelRatio: state.pixelRatio, pulse: state.pulse });
      grandArch.update(t, dt, { pixelRatio: state.pixelRatio, pulse: state.pulse });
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
    updateMeteors();
  }

  function updateCamera(t, dt, seeking = false) {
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

  function draw(t, seeking = false) {
    renderer.info.reset();
    camera.updateMatrixWorld();
    updateLensLights();
    composer.render();
    hud.style.display = paused ? 'none' : '';
    framesSinceHud += 1;
    if (!paused && t - lastHudUpdate > 1) {
      fps = Math.round(1000 / Math.max(1, frameEMA));
      framesSinceHud = 0;
      lastHudUpdate = t;
      hud.textContent = `${fps} 帧/秒 · ${renderer.info.render.calls} 次绘制 · ${Math.round(renderer.info.render.triangles / 1000)}K 三角面`;
      if (qualityPillFps) qualityPillFps.textContent = `${Math.min(120, Math.max(15, fps))} FPS`;
    }
  }

  renderer.setAnimationLoop((now) => {
    const rawDt = Math.max(0, (now - previousTime) / 1000);
    const dt = Math.min(rawDt, 0.05);
    previousTime = now;
    if (paused) return;
    if (letterDismissed && !introFinished) {
      introProgress = clamp((now - introStartedAt) / 3600);
    }
    frameEMA = frameEMA * 0.92 + Math.min(rawDt * 1000, 250) * 0.08;
    accumulator += dt;
    let steps = 0;
    while (accumulator >= 1 / 60 && steps < 3) {
      simT += 1 / 60;
      sample(simT, 1 / 60);
      accumulator -= 1 / 60;
      steps += 1;
    }
    updateCamera(simT, dt);
    if (qualityMode === 'auto' && now - introStartedAt > 5000 && now - lastQualityChange > 5000) {
      if (frameEMA > 42 && (qualityTier === 'ultra' || qualityTier === 'high')) applyQuality('medium');
      else if (frameEMA > 48 && qualityTier === 'medium') applyQuality('low');
      else if (frameEMA < 19 && qualityTier === 'low' && now - lastQualityChange > 14000) applyQuality('high');
    }
    draw(simT);
  });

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
      if (lower === 'q' || event.key === 'Tab') {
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
    else if (lower === 'w') setWishModal(true);
    else if (lower === 'b') musicButton.click();
    else if (lower === 'g') gallery.open();
    else if (lower === 'r') setCameraView('panorama', true);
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
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
    bloom.resolution.set(Math.max(1, Math.floor(window.innerWidth * 0.5)), Math.max(1, Math.floor(window.innerHeight * 0.5)));
    updateFXAAResolution(state.pixelRatio);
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
  document.getElementById('loading').classList.add('finished');
  document.body.classList.add('ready');
  const message = document.getElementById('camera-message');
  message.textContent = '当前浏览器无法启用 WebGL，请使用支持硬件加速的新版浏览器。';
  document.getElementById('scene-state').textContent = '静态冬夜模式';
}
