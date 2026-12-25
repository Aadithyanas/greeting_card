import { clamp } from './utils.js';

const CONNECTIONS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
const FINGERS = [[8,6],[12,10],[16,14],[20,18]];
const LABELS = {
  open: 'Open Palm · Starlight Galaxy',
  fist: 'Closed Fist · Gather Tree',
  pinch: 'Pinch · Grab Star Crystal',
  point: 'Index Finger · Free Orbit',
  photos: 'Peace Sign · 3D Photo Wall',
  wish: 'Three Fingers · Wish Lanterns',
  like: 'Thumbs Up · Launch Grand Show',
  rock: 'Rock Sign · Polar Train Party',
  ok: 'OK Sign · Switch Lighting Mood',
  prayer: 'Prayer Hands · Starlight Heart',
  none: 'Place your hand in frame',
  tracking: 'Hand Detected',
};

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
}

function palmCenter(hand) {
  return {
    x: (hand[0].x + hand[5].x + hand[17].x) / 3,
    y: (hand[0].y + hand[5].y + hand[17].y) / 3,
    z: (hand[0].z + hand[5].z + hand[17].z) / 3,
  };
}

export function classifyHand(hand) {
  const scale = Math.max(0.035, distance(hand[0], hand[9]));
  const pinchDistance = distance(hand[4], hand[8]) / scale;
  const fingers = [];
  let extended = 0;
  let tipDistance = 0;
  FINGERS.forEach(([tip, pip]) => {
    const tipLength = distance(hand[tip], hand[0]);
    const pipLength = distance(hand[pip], hand[0]);
    const isExtended = tipLength > pipLength * 1.08 && tipLength / scale > 1.26;
    fingers.push(isExtended);
    if (isExtended) extended += 1;
    tipDistance += tipLength / scale;
  });
  tipDistance /= FINGERS.length;
  const [index, middle, ring, pinky] = fingers;
  const thumbOut = distance(hand[4], hand[17]) / scale > 1.24;
  const thumbExtended = thumbOut && distance(hand[4], hand[0]) / scale > 1.52;
  const center = palmCenter(hand);

  // OK sign: thumb+index circle while middle, ring, and pinky are extended
  if (pinchDistance < 0.48 && middle && ring && pinky) {
    return { gesture: 'ok', confidence: 0.92, pinchDistance, center };
  }
  // Closed fist wins over pinch: a fist tucks the thumb over the index finger, which used to read as a pinch
  if (extended === 0 && tipDistance < 1.5 && !thumbExtended) {
    return { gesture: 'fist', confidence: clamp(0.66 + (1.6 - tipDistance) * 0.5, 0.6, 1), pinchDistance, center, extended };
  }
  // Pinch: thumb+index together, other fingers not all open
  if (pinchDistance < 0.44 && !(middle && ring && pinky)) {
    return { gesture: 'pinch', confidence: clamp((0.62 - pinchDistance) * 4.2, 0.5, 1), pinchDistance, center };
  }
  // Rock / Party sign: index + pinky extended, middle & ring folded
  if (index && !middle && !ring && pinky) {
    return { gesture: 'rock', confidence: 0.9, pinchDistance, center };
  }
  // Open palm: all 4 fingers extended (forgiving of natural thumb angle)
  if (extended >= 4 && (thumbOut || pinchDistance > 0.62)) {
    return { gesture: 'open', confidence: clamp(0.62 + (extended - 3) * 0.16 + (pinchDistance - 0.55) * 0.2, 0.55, 1), pinchDistance, center, extended };
  }
  // Peace / Victory sign -> 3D Photo Wall
  if (index && middle && !ring && !pinky) {
    return { gesture: 'photos', confidence: 0.9, pinchDistance, center };
  }
  // Three fingers -> Wish Lantern Storm
  if (index && middle && ring && !pinky) {
    return { gesture: 'wish', confidence: 0.86, pinchDistance, center };
  }
  // Index point -> Orbit Camera
  if (index && !middle && !ring && !pinky) {
    return { gesture: 'point', confidence: 0.88, pinchDistance, center };
  }
  // Thumbs up -> Gift Beacon / Previous Photo
  if (extended === 0 && thumbExtended) {
    return { gesture: 'like', confidence: 0.84, pinchDistance, center };
  }
  // Closed fist -> Gather Star Tree
  if (extended === 0 && tipDistance < 1.66) {
    return { gesture: 'fist', confidence: clamp(0.62 + (1.72 - tipDistance) * 0.5, 0.55, 1), pinchDistance, center, extended };
  }
  return { gesture: 'tracking', confidence: 0.5, pinchDistance, center, extended };
}

function withTimeout(promise, ms, label) {
  let timer = 0;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
    }),
  ]);
}

export class GestureController {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.canvas = document.getElementById('hand-canvas');
    this.context = this.canvas?.getContext('2d') || null;
    // 'skeleton' = 隐私优先，只画手部骨骼；'person' = 摄像头画面 + 骨骼叠加
    this.previewMode = 'skeleton';
    this.video = document.createElement('video');
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.setAttribute('playsinline', '');
    this.video.setAttribute('autoplay', '');
    this.stream = null;
    this.landmarker = null;
    this.running = false;
    this.loading = false;
    this.frameRequest = 0;
    this.lastVideoTime = -1;
    this.lastInference = 0;
    this.lastTimestamp = 0;
    this.smoothedHands = [];
    this.stableGesture = 'none';
    this.candidate = 'none';
    this.candidateSince = 0;
    this.lastChange = 0;
    this.previousPalm = null;
    this.palmHistory = [];
    this.lastSwipe = -10000;
    // Easter egg: fist drawn in a circle, then burst open into five fingers
    this.SPELL_TURNS = 2;
    this.SPELL_ARM_MS = 4000;
    this.spellArmedAt = -1e9;
    this.spellLastCast = -1e9;
    this.resetSpell();
    this.wind = 0;
    this.openSince = 0;
    this.lastHoldTrigger = -10000;
    this.lastFireworkTrigger = -10000;
    this.lastPrayerTrigger = -10000;
    this.wasExpanded = false;
    this.previousSpread = 0;
    this.tipTrail = [];
  }

  async openCameraStream() {
    if (!navigator.mediaDevices?.getUserMedia) {
      const isLanHttp = window.location.protocol === 'http:' && !['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
      if (isLanHttp) {
        throw new Error('Browsers disable webcam access over LAN HTTP. Open http://localhost:5173 locally or enable HTTPS.');
      }
      throw new Error('Your browser does not support camera access. Please use a modern Chrome, Edge, or Safari.');
    }
    const attempts = [
      { video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: 'user' }, audio: false },
      { video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false },
      { video: true, audio: false },
    ];
    let lastError = null;
    for (const constraints of attempts) {
      try {
        return await navigator.mediaDevices.getUserMedia(constraints);
      } catch (err) {
        lastError = err;
        if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError' || err?.name === 'NotReadableError') {
          throw err;
        }
      }
    }
    throw lastError || new Error('Unable to access webcam');
  }

  async waitForVideoReady() {
    if (this.video.readyState >= 2 && this.video.videoWidth > 0) return;
    await withTimeout(
      new Promise((resolve) => {
        const onReady = () => {
          if (this.video.videoWidth > 0) {
            this.video.removeEventListener('loadeddata', onReady);
            this.video.removeEventListener('loadedmetadata', onReady);
            resolve();
          }
        };
        this.video.addEventListener('loadeddata', onReady);
        this.video.addEventListener('loadedmetadata', onReady);
      }),
      5000,
      'Camera video ready',
    );
  }

  async start() {
    if (this.running || this.loading) return;
    this.loading = true;
    this.callbacks.onStatus('loading', 'Starting camera…');
    this.callbacks.onMessage('Requesting camera permission and loading local hand model…');
    try {
      this.stream = await this.openCameraStream();
      this.video.srcObject = this.stream;
      await this.video.play();
      await this.waitForVideoReady();

      this.callbacks.onStatus('loading', 'Loading gesture engine…');
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const wasmRoot = new URL('mediapipe', document.baseURI).href.replace(/\/+$/, '');
      const modelUrl = new URL('models/hand_landmarker.task', document.baseURI).href;
      const fileset = await withTimeout(FilesetResolver.forVisionTasks(wasmRoot), 12000, 'WASM gesture engine load');

      // Prefer SIMD CPU delegate first so MediaPipe NEVER contends with Three.js WebGL2 context or hangs laptop GPUs
      const makeOptions = (delegate) => ({
        baseOptions: { modelAssetPath: modelUrl, delegate },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.45,
        minHandPresenceConfidence: 0.45,
        minTrackingConfidence: 0.45,
      });

      try {
        this.landmarker = await withTimeout(
          HandLandmarker.createFromOptions(fileset, makeOptions('CPU')),
          15000,
          'Hand model initialization',
        );
      } catch (cpuErr) {
        console.warn('[Gestures] CPU delegate failed, falling back to GPU:', cpuErr);
        this.landmarker = await withTimeout(
          HandLandmarker.createFromOptions(fileset, makeOptions('GPU')),
          15000,
          'Hand model initialization',
        );
      }

      this.running = true;
      this.loading = false;
      this.lastTimestamp = 0;
      this.callbacks.onStatus('active', 'Gesture Tracking On');
      this.callbacks.onMessage('12 single/two-hand gestures · 100% local low-latency tracking');
      this.stream.getVideoTracks().forEach((track) => {
        track.addEventListener('ended', () => {
          if (this.running) this.stop('Camera disconnected · Mouse & touch interactions remain active');
        }, { once: true });
      });
      this.frameRequest = requestAnimationFrame((time) => this.detect(time));
    } catch (error) {
      console.error('[Gestures] Failed to start:', error);
      this.loading = false;
      this.releaseResources();
      this.callbacks.onHandCursor?.(null);
      let message = error?.message || 'Could not start camera right now, but all scene interactions still work.';
      if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
        message = 'Camera permission denied. Allow camera access in your browser address bar and try again.';
      } else if (error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError') {
        message = 'No camera detected. Please check that a webcam is connected.';
      } else if (error?.name === 'NotReadableError') {
        message = 'Camera is in use by another app. Close the other app and try again.';
      }
      this.callbacks.onStatus('error', 'Camera Unavailable');
      this.callbacks.onMessage(message);
    }
  }

  smoothHands(hands) {
    const next = [];
    hands.forEach((hand, handIndex) => {
      const previous = this.smoothedHands[handIndex];
      const smoothed = hand.map((point, pointIndex) => {
        if (!previous?.[pointIndex]) return { x: point.x, y: point.y, z: point.z || 0 };
        const old = previous[pointIndex];
        return {
          x: old.x + (point.x - old.x) * 0.56,
          y: old.y + (point.y - old.y) * 0.56,
          z: (old.z || 0) + ((point.z || 0) - (old.z || 0)) * 0.56,
        };
      });
      next.push(smoothed);
    });
    this.smoothedHands = next;
    return next;
  }

  detect(time) {
    if (!this.running) return;
    this.frameRequest = requestAnimationFrame((next) => this.detect(next));
    // Run at ~18 FPS (55ms interval) so hand tracking stays ultra-responsive without competing with 60 FPS 3D rendering
    if (document.hidden || this.video.readyState < 2 || this.video.videoWidth === 0 || time - this.lastInference < 55) return;
    if (this.video.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = this.video.currentTime;
    this.lastInference = time;

    const ts = Math.max(this.lastTimestamp + 1, Math.floor(performance.now()));
    this.lastTimestamp = ts;

    let result;
    try {
      result = this.landmarker.detectForVideo(this.video, ts);
    } catch (err) {
      console.warn('[Gestures] detectForVideo transient error:', err);
      return;
    }
    const hands = this.smoothHands((result.landmarks || []).slice(0, 2));
    this.draw(hands);
    this.processHands(hands, time);
  }

  processHands(hands, time) {
    const classified = hands.map(classifyHand);
    const primary = classified.find((hand) => hand.gesture !== 'tracking') || classified[0];
    const gesture = primary?.gesture || 'none';
    if (gesture !== this.candidate) {
      this.candidate = gesture;
      this.candidateSince = time;
    }
    // Faster, snappier gesture confirmation (95ms hold, 180ms cooldown)
    if (gesture !== this.stableGesture && gesture !== 'tracking' && time - this.candidateSince > 95 && time - this.lastChange > 180 && (primary?.confidence || 0) > 0.45) {
      const previous = this.stableGesture;
      this.stableGesture = gesture;
      this.lastChange = time;
      const spellRelease = gesture === 'open' && time - this.spellArmedAt < this.SPELL_ARM_MS;
      if (!spellRelease) this.callbacks.onGesture(gesture, primary, previous);
      if (gesture === 'open') this.openSince = time;
      if (gesture === 'pinch' || gesture === 'fist') this.palmHistory = [];
      if (previous === 'pinch' && gesture !== 'pinch') this.callbacks.onPinchEnd();
    }
    if (!hands.length) {
      if (this.stableGesture !== 'none' && time - this.lastChange > 420) {
        if (this.stableGesture === 'pinch') this.callbacks.onPinchEnd();
        this.stableGesture = 'none';
        this.lastChange = time;
        this.callbacks.onGesture('none');
      }
      this.previousPalm = null;
      this.palmHistory = [];
      this.wind *= 0.86;
      this.callbacks.onWind(this.wind);
      this.callbacks.onTracking(LABELS.none, 0);
      this.callbacks.onHandCursor?.(null);
      return;
    }
    const trackingGesture = this.stableGesture === 'none' ? 'tracking' : this.stableGesture;
    const trackingLabel = LABELS[trackingGesture] || LABELS.tracking;
    this.callbacks.onTracking(trackingLabel, hands.length);
    if (primary) {
      this.callbacks.onHandCursor?.({ x: 1 - primary.center.x, y: primary.center.y, gesture: trackingGesture, label: trackingLabel });
      const palm = primary.center;
      const velocity = this.previousPalm ? palm.x - this.previousPalm.x : 0;
      const verticalVelocity = this.previousPalm ? palm.y - this.previousPalm.y : 0;
      const directedGesture = ['point', 'photos', 'wish', 'like', 'rock', 'ok'].includes(this.stableGesture);
      const targetWind = directedGesture ? 0 : clamp((0.5 - palm.x) * 2.2 + velocity * 14, -1.5, 1.5);
      this.wind += (targetWind - this.wind) * 0.2;
      this.callbacks.onWind(this.wind);
      if (this.stableGesture === 'point' && gesture === 'point') {
        this.callbacks.onRotate?.(velocity, verticalVelocity);
      }
      if (this.stableGesture === 'pinch') {
        this.callbacks.onPinchMove(1 - palm.x, 1 - palm.y);
      }
      this.previousPalm = palm;
      this.palmHistory.push({ x: palm.x, y: palm.y, time });
      this.palmHistory = this.palmHistory.filter((point) => time - point.time <= 340);
      const canSwipe = !['fist', 'pinch'].includes(gesture) && !['fist', 'pinch'].includes(this.stableGesture);
      if (classified.length === 1 && this.palmHistory.length >= 3 && canSwipe && time - this.lastSwipe > 360) {
        const origin = this.palmHistory[0];
        const dx = palm.x - origin.x;
        const dy = palm.y - origin.y;
        const elapsed = time - origin.time;
        if (elapsed >= 65 && Math.abs(dx) > 0.075 && Math.abs(dx) > Math.abs(dy) * 1.15 && Math.abs(dx) / elapsed > 0.00022) {
          const direction = dx < 0 ? 1 : -1;
          this.lastSwipe = time;
          this.palmHistory = [{ x: palm.x, y: palm.y, time }];
          this.callbacks.onSwipe?.(direction, primary);
        }
      }
      if (this.stableGesture === 'open' && this.openSince && time - this.openSince > 3200 && time - this.lastHoldTrigger > 8500) {
        this.lastHoldTrigger = time;
        this.openSince = time;
        this.callbacks.onHold();
      }
    }
    if (primary) this.trackSpell(primary, gesture, time);
    if (classified.length === 2) {
      const spread = distance(classified[0].center, classified[1].center);
      const spreadVelocity = spread - this.previousSpread;
      const expanded = spread > 0.62;
      this.callbacks.onSpread(clamp((spread - 0.15) / 0.65));
      if (spread < 0.21 && time - this.lastPrayerTrigger > 4200) {
        this.lastPrayerTrigger = time;
        this.callbacks.onTracking(LABELS.prayer, 2);
        this.callbacks.onPrayer?.();
      }
      if (expanded && !this.wasExpanded && time - this.lastFireworkTrigger > 4200) {
        this.lastFireworkTrigger = time;
        this.callbacks.onFireworks();
      }
      if (Math.abs(spreadVelocity) > 0.042 && spread > 0.42) this.callbacks.onWave();
      this.wasExpanded = expanded;
      this.previousSpread = spread;
    } else {
      this.callbacks.onSpread(0);
      this.wasExpanded = false;
    }
  }

  // ---- 五行天降 easter egg: ✊ draw TWO circles → 🖐 spread all five fingers ----
  // Forgiving by design: circles can be small and a bit wobbly, brief mis-reads of the fist are tolerated,
  // the angle is accumulated incrementally around a slowly-following centre (so it never needs a perfect
  // loop), and after charging there are 4 s to open the hand.
  trackSpell(hand, rawGesture, time) {
    if (time - this.spellLastCast < 8000) return;
    const armed = time - this.spellArmedAt < this.SPELL_ARM_MS;
    const closed = rawGesture === 'fist' || ((hand.extended ?? 4) <= 1 && rawGesture !== 'open' && rawGesture !== 'point' && rawGesture !== 'like');
    const st = this.spell;
    if (armed) {
      if (rawGesture === 'open' || (hand.extended ?? 0) >= 4) {
        this.spellArmedAt = -1e9;
        this.spellLastCast = time;
        this.resetSpell();
        this.callbacks.onSpellCast?.();
      }
      return;
    }
    if (closed) {
      const c = hand.center;
      st.lastClosed = time;
      if (!st.center) { st.center = { x: c.x, y: c.y }; st.prevAngle = null; }
      // the centre follows the hand slowly, so it settles in the middle of whatever loop is drawn
      st.center.x += (c.x - st.center.x) * 0.12;
      st.center.y += (c.y - st.center.y) * 0.12;
      const dx = c.x - st.center.x;
      const dy = c.y - st.center.y;
      const r = Math.hypot(dx, dy);
      if (r > 0.012) {
        const ang = Math.atan2(dy, dx);
        if (st.prevAngle !== null) {
          let d = ang - st.prevAngle;
          if (d > Math.PI) d -= Math.PI * 2;
          if (d < -Math.PI) d += Math.PI * 2;
          // count turning in the dominant direction; small back-wobbles only slow it down
          if (Math.abs(st.sweep) < 0.6 || Math.sign(d) === Math.sign(st.sweep)) st.sweep += d;
          else st.sweep += d * 0.35;
        }
        st.prevAngle = ang;
      }
      const progress = clamp(Math.abs(st.sweep) / (Math.PI * 2 * this.SPELL_TURNS), 0, 1);
      if (progress > 0.06 && Math.abs(progress - st.lastReported) > 0.04) {
        st.lastReported = progress;
        this.callbacks.onSpellCharge?.(progress, Math.abs(st.sweep) / (Math.PI * 2));
      }
      if (progress >= 1) {
        this.spellArmedAt = time;
        this.resetSpell();
        this.callbacks.onSpellArmed?.();
      }
    } else if (st.center && time - st.lastClosed > 650) {
      this.resetSpell();
      this.callbacks.onSpellCharge?.(0, 0);
    }
  }

  resetSpell() {
    this.spell = { center: null, prevAngle: null, sweep: 0, lastClosed: 0, lastReported: 0 };
  }

  setPreviewMode(mode) {
    this.previewMode = mode === 'person' ? 'person' : 'skeleton';
  }

  draw(hands) {
    if (!this.canvas || !this.context) return;
    const context = this.context;
    const width = this.canvas.width;
    const height = this.canvas.height;

    context.save();
    if (this.previewMode === 'person') {
      const videoWidth = this.video.videoWidth || 640;
      const videoHeight = this.video.videoHeight || 360;
      const scale = Math.max(width / videoWidth, height / videoHeight);
      const drawWidth = videoWidth * scale;
      const drawHeight = videoHeight * scale;
      context.fillStyle = '#071528';
      context.fillRect(0, 0, width, height);
      // Natural mirror preview so left/right hand movement matches screen cursor
      context.translate(width, 0);
      context.scale(-1, 1);
      context.drawImage(this.video, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
      context.fillStyle = 'rgba(5, 16, 32, 0.30)';
      context.fillRect(0, 0, width, height);
    } else {
      // Privacy-first skeleton preview: no camera pixels, just a deep-ice radar backdrop.
      const bg = context.createRadialGradient(width * 0.5, height * 0.46, 8, width * 0.5, height * 0.55, Math.max(width, height) * 0.72);
      bg.addColorStop(0, '#0d2a3d');
      bg.addColorStop(0.55, '#071a2a');
      bg.addColorStop(1, '#03080f');
      context.fillStyle = bg;
      context.fillRect(0, 0, width, height);
      context.strokeStyle = 'rgba(126, 210, 235, 0.085)';
      context.lineWidth = 1;
      context.beginPath();
      for (let x = 16; x < width; x += 32) {
        context.moveTo(x + 0.5, 0);
        context.lineTo(x + 0.5, height);
      }
      for (let y = 16; y < height; y += 32) {
        context.moveTo(0, y + 0.5);
        context.lineTo(width, y + 0.5);
      }
      context.stroke();
      context.strokeStyle = 'rgba(140, 230, 247, 0.16)';
      context.beginPath();
      context.arc(width * 0.5, height * 0.52, Math.min(width, height) * 0.34, 0, Math.PI * 2);
      context.stroke();
      context.translate(width, 0);
      context.scale(-1, 1);
    }

    if (hands[0]?.[8]) {
      this.tipTrail.push({ x: hands[0][8].x * width, y: hands[0][8].y * height });
      if (this.tipTrail.length > 12) this.tipTrail.shift();
    } else if (this.tipTrail.length) {
      this.tipTrail.shift();
    }
    this.tipTrail.forEach((pt, idx) => {
      const a = (idx + 1) / this.tipTrail.length;
      context.beginPath();
      context.arc(pt.x, pt.y, 1.5 + a * 2.4, 0, Math.PI * 2);
      context.fillStyle = `rgba(255, 224, 145, ${a * 0.55})`;
      context.fill();
    });

    hands.forEach((hand) => {
      context.lineWidth = 1.6;
      context.strokeStyle = 'rgba(245, 214, 138, 0.88)';
      context.beginPath();
      CONNECTIONS.forEach(([from, to]) => {
        context.moveTo(hand[from].x * width, hand[from].y * height);
        context.lineTo(hand[to].x * width, hand[to].y * height);
      });
      context.stroke();
      hand.forEach((point, index) => {
        const isTip = [4, 8, 12, 16, 20].includes(index);
        context.beginPath();
        context.arc(point.x * width, point.y * height, isTip ? 3.2 : 1.7, 0, Math.PI * 2);
        context.fillStyle = isTip ? '#fff4cc' : '#8de6f0';
        context.fill();
      });
    });
    context.restore();
  }

  releaseResources() {
    cancelAnimationFrame(this.frameRequest);
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.video.srcObject = null;
    if (this.landmarker) {
      try { this.landmarker.close(); } catch { /* ignore */ }
      this.landmarker = null;
    }
  }

  stop(message = 'Camera off · All magic also works with mouse or touch') {
    this.running = false;
    this.loading = false;
    this.releaseResources();
    this.smoothedHands = [];
    this.tipTrail = [];
    this.stableGesture = 'none';
    this.previousPalm = null;
    this.palmHistory = [];
    this.callbacks.onPinchEnd();
    this.callbacks.onWind(0);
    this.callbacks.onSpread(0);
    this.callbacks.onHandCursor?.(null);
    if (this.canvas && this.context) {
      this.context.fillStyle = '#071528';
      this.context.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    this.callbacks.onStatus('off', 'Gesture Control');
    this.callbacks.onTracking(LABELS.none, 0);
    this.callbacks.onMessage(message);
  }
}
