import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/**
 * Cinematic post-processing suite for the Christmas Wonderland.
 *
 * - MSAARenderPass:      renders the scene into a multisampled HDR target (crisp geometric edges,
 *                        no FXAA smear) and resolves it into the composer chain.
 * - CinematicLensPass:   HDR-linear stage. Karis-filtered bright-pass → long anamorphic streaks,
 *                        screen-space crepuscular rays from the Bethlehem star and the moon,
 *                        followed by a gentle filmic split-tone grade.
 * - FilmFinishPass:      display-referred stage (after tone-mapping). Radial chromatic aberration,
 *                        soft optical vignette, luminance-aware film grain and triangular dithering
 *                        that removes 8-bit banding from the night-sky gradients.
 */

const FS_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const COPY_FRAG = /* glsl */ `
  uniform sampler2D tInput;
  varying vec2 vUv;
  void main() { gl_FragColor = texture2D(tInput, vUv); }
`;

function makeTarget(w = 1, h = 1, samples = 0) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: samples > 0,
    samples,
  });
  rt.texture.generateMipmaps = false;
  return rt;
}

export class MSAARenderPass extends Pass {
  constructor(scene, camera, samples = 4) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.needsSwap = false;
    this.clear = true;
    this.samples = samples;
    this.target = samples > 0 ? makeTarget(1, 1, samples) : null;
    this.copy = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tInput: { value: null } },
      vertexShader: FS_VERT,
      fragmentShader: COPY_FRAG,
      depthTest: false,
      depthWrite: false,
    }));
    this._size = new THREE.Vector2(1, 1);
  }

  setSamples(samples) {
    if (samples === this.samples) return;
    this.samples = samples;
    if (this.target) this.target.dispose();
    this.target = samples > 0 ? makeTarget(this._size.x, this._size.y, samples) : null;
  }

  setSize(width, height) {
    this._size.set(width, height);
    if (this.target) this.target.setSize(width, height);
  }

  render(renderer, writeBuffer, readBuffer) {
    const oldAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    const dest = this.target || (this.renderToScreen ? null : readBuffer);
    renderer.setRenderTarget(dest);
    renderer.clear(true, true, true);
    renderer.render(this.scene, this.camera);
    if (this.target) {
      this.copy.material.uniforms.tInput.value = this.target.texture;
      renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
      this.copy.render(renderer);
    }
    renderer.autoClear = oldAutoClear;
  }

  dispose() {
    this.target?.dispose();
    this.copy.material.dispose();
    this.copy.dispose();
  }
}

const PREFILTER_FRAG = /* glsl */ `
  uniform sampler2D tInput;
  uniform vec2 uTexel;       // full-res texel size
  uniform float uThreshold;
  uniform float uKnee;
  varying vec2 vUv;

  vec3 safe(vec3 c) {
    c = max(c, vec3(0.0));
    if (!(c.r >= 0.0)) c.r = 0.0;
    if (!(c.g >= 0.0)) c.g = 0.0;
    if (!(c.b >= 0.0)) c.b = 0.0;
    return min(c, vec3(48.0));
  }
  float kw(vec3 c) { return 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722)) * 0.5); }
  void main() {
    // 4 bilinear taps (= 16 texel box) with Karis weighting -> stable, no fairy-light flicker
    vec2 o = uTexel * 1.25;
    vec3 a = safe(texture2D(tInput, vUv + vec2(-o.x, -o.y)).rgb);
    vec3 b = safe(texture2D(tInput, vUv + vec2( o.x, -o.y)).rgb);
    vec3 c = safe(texture2D(tInput, vUv + vec2(-o.x,  o.y)).rgb);
    vec3 d = safe(texture2D(tInput, vUv + vec2( o.x,  o.y)).rgb);
    float wa = kw(a), wb = kw(b), wc = kw(c), wd = kw(d);
    vec3 col = (a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd);

    float br = max(col.r, max(col.g, col.b));
    float soft = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
    soft = soft * soft / (4.0 * uKnee + 1e-4);
    float contrib = max(soft, br - uThreshold) / max(br, 1e-4);
    gl_FragColor = vec4(col * contrib, 1.0);
  }
`;

const STREAK_FRAG = /* glsl */ `
  uniform sampler2D tInput;
  uniform vec2 uTexel;
  uniform float uStep;
  uniform float uFalloff;
  varying vec2 vUv;
  void main() {
    vec3 sum = texture2D(tInput, vUv).rgb;
    float wsum = 1.0;
    for (int i = 1; i <= 7; i++) {
      float fi = float(i);
      float w = exp(-fi * uFalloff);
      vec2 o = vec2(fi * uStep * uTexel.x, 0.0);
      sum += (texture2D(tInput, vUv + o).rgb + texture2D(tInput, vUv - o).rgb) * w;
      wsum += 2.0 * w;
    }
    gl_FragColor = vec4(sum / wsum, 1.0);
  }
`;

const RAYS_FRAG = /* glsl */ `
  uniform sampler2D tInput;
  uniform vec2 uLight0;
  uniform vec2 uLight1;
  uniform vec3 uTint0;
  uniform vec3 uTint1;
  uniform float uIntensity0;
  uniform float uIntensity1;
  uniform float uRadius0;
  uniform float uRadius1;
  uniform float uAspect;
  uniform float uDensity;
  uniform float uDecay;
  uniform float uTime;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

  vec3 march(vec2 light, float radius) {
    const int N = 36;
    vec2 delta = (vUv - light) * (uDensity / float(N));
    vec2 coord = vUv - delta * hash(vUv * 731.0 + uTime);
    float illum = 1.0;
    vec3 acc = vec3(0.0);
    for (int i = 0; i < N; i++) {
      coord -= delta;
      vec2 dl = (coord - light) * vec2(uAspect, 1.0);
      float m = 1.0 - smoothstep(radius * 0.15, radius, length(dl));
      acc += min(texture2D(tInput, coord).rgb, vec3(1.6)) * m * illum; // clamp HDR so a flash can't flood the frame
      illum *= uDecay;
    }
    return acc / float(N);
  }

  void main() {
    vec3 col = vec3(0.0);
    if (uIntensity0 > 0.001) col += march(uLight0, uRadius0) * uTint0 * uIntensity0;
    if (uIntensity1 > 0.001) col += march(uLight1, uRadius1) * uTint1 * uIntensity1;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const COMPOSITE_FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform sampler2D tStreak;
  uniform sampler2D tRays;
  uniform vec3 uStreakTint;
  uniform float uStreakStrength;
  uniform float uRaysStrength;
  uniform float uPulse;
  uniform float uSaturation;
  uniform float uContrast;
  uniform vec3 uShadowTint;
  uniform vec3 uHighlightTint;
  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(tDiffuse, vUv);
    vec3 c = max(tex.rgb, vec3(0.0));
    if (!(c.r >= 0.0)) c.r = 0.0;
    if (!(c.g >= 0.0)) c.g = 0.0;
    if (!(c.b >= 0.0)) c.b = 0.0;
    c = min(c, vec3(32.0));

    vec3 streak = texture2D(tStreak, vUv).rgb;
    // Anamorphic streaks pick up a cool cyan-violet edge and keep the warm core of the source
    float sl = dot(streak, vec3(0.2126, 0.7152, 0.0722));
    vec3 streakCol = mix(vec3(sl) * uStreakTint, streak, 0.42);
    c += streakCol * uStreakStrength;
    c += texture2D(tRays, vUv).rgb * uRaysStrength;

    // Filmic split-tone in linear light: deep Prussian-indigo shadows (zero black lift), champagne highlights
    float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float shadowW = 1.0 - smoothstep(0.0, 0.28, luma);
    float highW = smoothstep(0.32, 2.2, luma);
    c *= mix(vec3(1.0), vec3(0.92, 0.96, 1.08), shadowW * 0.45);
    c *= mix(vec3(1.0), uHighlightTint, highW);

    // Log-space contrast around mid-grey keeps highlights rolling into the tone-mapper smoothly
    vec3 lg = log2(c + 1e-5);
    lg = (lg - log2(0.18)) * uContrast + log2(0.18);
    c = max(exp2(lg) - 1e-5, vec3(0.0));

    luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = max(mix(vec3(luma), c, uSaturation), vec3(0.0));
    c *= 1.0 + uPulse * 0.06;
    gl_FragColor = vec4(c, tex.a);
  }
`;

export class CinematicLensPass extends Pass {
  constructor() {
    super();
    this.rtBright = makeTarget();
    this.rtStreakA = makeTarget();
    this.rtStreakB = makeTarget();
    this.rtRays = makeTarget();
    this.enableStreaks = true;
    this.enableRays = true;

    this.prefilter = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: {
        tInput: { value: null },
        uTexel: { value: new THREE.Vector2() },
        uThreshold: { value: 1.15 },
        uKnee: { value: 0.55 },
      },
      vertexShader: FS_VERT,
      fragmentShader: PREFILTER_FRAG,
      depthTest: false,
      depthWrite: false,
    }));

    this.streak = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: {
        tInput: { value: null },
        uTexel: { value: new THREE.Vector2() },
        uStep: { value: 1 },
        uFalloff: { value: 0.32 },
      },
      vertexShader: FS_VERT,
      fragmentShader: STREAK_FRAG,
      depthTest: false,
      depthWrite: false,
    }));

    this.rays = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: {
        tInput: { value: null },
        uLight0: { value: new THREE.Vector2(0.5, 0.5) },
        uLight1: { value: new THREE.Vector2(0.5, 0.5) },
        uTint0: { value: new THREE.Color(1.0, 0.82, 0.52) },
        uTint1: { value: new THREE.Color(0.62, 0.8, 1.0) },
        uIntensity0: { value: 0 },
        uIntensity1: { value: 0 },
        uRadius0: { value: 0.16 },
        uRadius1: { value: 0.12 },
        uAspect: { value: 1 },
        uDensity: { value: 0.78 },
        uDecay: { value: 0.955 },
        uTime: { value: 0 },
      },
      vertexShader: FS_VERT,
      fragmentShader: RAYS_FRAG,
      depthTest: false,
      depthWrite: false,
    }));

    this.composite = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tStreak: { value: null },
        tRays: { value: null },
        uStreakTint: { value: new THREE.Color(0.58, 0.74, 1.0) },
        uStreakStrength: { value: 0.28 },
        uRaysStrength: { value: 1.0 },
        uPulse: { value: 0 },
        uSaturation: { value: 1.14 },
        uContrast: { value: 1.12 },
        uShadowTint: { value: new THREE.Vector3(-0.004, 0.0, 0.010) },
        uHighlightTint: { value: new THREE.Vector3(1.045, 1.005, 0.94) },
      },
      vertexShader: FS_VERT,
      fragmentShader: COMPOSITE_FRAG,
      depthTest: false,
      depthWrite: false,
    }));

    this.raysUniforms = this.rays.material.uniforms;
    this.compositeUniforms = this.composite.material.uniforms;
    this.prefilterUniforms = this.prefilter.material.uniforms;
    this.streakUniforms = this.streak.material.uniforms;
    this._black = makeTarget(1, 1);
  }

  setSize(width, height) {
    const qw = Math.max(1, Math.round(width / 4));
    const qh = Math.max(1, Math.round(height / 4));
    this.rtBright.setSize(qw, qh);
    this.rtStreakA.setSize(qw, qh);
    this.rtStreakB.setSize(qw, qh);
    this.rtRays.setSize(Math.max(1, Math.round(width / 3)), Math.max(1, Math.round(height / 3)));
    this.prefilterUniforms.uTexel.value.set(1 / width, 1 / height);
    this.streakUniforms.uTexel.value.set(1 / qw, 1 / qh);
    this.raysUniforms.uAspect.value = width / Math.max(1, height);
  }

  render(renderer, writeBuffer, readBuffer) {
    const oldAutoClear = renderer.autoClear;
    renderer.autoClear = false;

    // 1. Bright-pass prefilter at quarter resolution
    this.prefilterUniforms.tInput.value = readBuffer.texture;
    renderer.setRenderTarget(this.rtBright);
    this.prefilter.render(renderer);

    // 2. Three-octave horizontal stretch -> long, smooth anamorphic streaks
    let streakTex = this._black.texture;
    if (this.enableStreaks && this.compositeUniforms.uStreakStrength.value > 0.001) {
      const steps = [1.0, 3.6, 11.0];
      let src = this.rtBright;
      let dst = this.rtStreakA;
      for (let i = 0; i < steps.length; i += 1) {
        this.streakUniforms.tInput.value = src.texture;
        this.streakUniforms.uStep.value = steps[i];
        renderer.setRenderTarget(dst);
        this.streak.render(renderer);
        src = dst;
        dst = dst === this.rtStreakA ? this.rtStreakB : this.rtStreakA;
      }
      streakTex = src.texture;
    }

    // 3. Crepuscular light rays radiating from the star / moon (occlusion comes free from the bright-pass)
    let raysTex = this._black.texture;
    const ru = this.raysUniforms;
    if (this.enableRays && (ru.uIntensity0.value > 0.001 || ru.uIntensity1.value > 0.001)) {
      ru.tInput.value = this.rtBright.texture;
      renderer.setRenderTarget(this.rtRays);
      this.rays.render(renderer);
      raysTex = this.rtRays.texture;
    }

    // 4. Composite + filmic grade
    this.compositeUniforms.tDiffuse.value = readBuffer.texture;
    this.compositeUniforms.tStreak.value = streakTex;
    this.compositeUniforms.tRays.value = raysTex;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.composite.render(renderer);

    renderer.autoClear = oldAutoClear;
  }

  dispose() {
    [this.rtBright, this.rtStreakA, this.rtStreakB, this.rtRays, this._black].forEach((rt) => rt.dispose());
    [this.prefilter, this.streak, this.rays, this.composite].forEach((q) => { q.material.dispose(); q.dispose(); });
  }
}

const FINISH_FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float uTime;
  uniform float uAberration;
  uniform float uVignette;
  uniform float uGrain;
  uniform float uSharpness;
  uniform vec2 uResolution;
  // spell / impact screen effects (all zero when idle)
  uniform float uFx;          // master gate
  uniform vec2 uFxCenter;     // impact point in UV
  uniform float uShockR;      // shockwave ring radius (aspect-corrected UV units)
  uniform float uShockAmp;    // ring refraction strength
  uniform float uZoomBlur;    // radial zoom-blur strength
  uniform float uFxAberr;     // extra chromatic split
  uniform float uDesat;       // 0..1 drain colour (the world "holds its breath")
  uniform float uFlash;       // additive white-gold flash
  uniform float uInvert;      // 1-frame negative punch
  uniform float uSpeedLines;  // anime speed lines
  varying vec2 vUv;

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec2 q = vUv - 0.5;
    float r2 = dot(q * vec2(uResolution.x / uResolution.y, 1.0), q * vec2(uResolution.x / uResolution.y, 1.0));
    vec2 uv = vUv;
    float aberr = uAberration;
    vec2 fd = vec2(0.0);
    float fdl = 0.0;
    if (uFx > 0.001) {
      float asp = uResolution.x / uResolution.y;
      fd = (vUv - uFxCenter) * vec2(asp, 1.0);
      fdl = length(fd);
      // refracting shock ring
      float ring = exp(-pow((fdl - uShockR) * 18.0, 2.0));
      uv -= normalize(fd + 1e-5) / vec2(asp, 1.0) * ring * uShockAmp;
      aberr += uFxAberr + ring * uShockAmp * 0.6;
    }
    vec2 off = (uv - 0.5) * r2 * aberr + (uFx > 0.001 ? normalize(fd + 1e-5) * uFxAberr * 0.004 : vec2(0.0));
    vec4 base = texture2D(tDiffuse, uv);
    vec3 col = vec3(
      texture2D(tDiffuse, uv - off).r,
      base.g,
      texture2D(tDiffuse, uv + off).b
    );
    if (uFx > 0.001 && uZoomBlur > 0.001) {
      // radial zoom blur toward the impact point
      vec2 dir = (uv - uFxCenter) * uZoomBlur;
      vec3 acc = col;
      for (int i = 1; i < 8; i++) {
        float k = float(i) / 7.0;
        acc += texture2D(tDiffuse, uv - dir * k * 0.12).rgb;
      }
      col = acc / 8.0;
    }

    // Contrast-adaptive sharpening (CAS): restores the micro-contrast that FXAA softens,
    // so a 1x-CSS render still reads crisp on Retina without the cost of 4x MSAA.
    if (uSharpness > 0.001) {
      vec2 texel = 1.0 / uResolution;
      vec3 cN = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
      vec3 cS = texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb;
      vec3 cE = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb;
      vec3 cW = texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb;
      vec3 blur = (cN + cS + cE + cW) * 0.25;
      vec3 mn = min(min(min(cN, cS), min(cE, cW)), col);
      vec3 mx = max(max(max(cN, cS), max(cE, cW)), col);
      vec3 amp = clamp(min(mn, 1.0 - mx) / max(mx - mn, vec3(1.0 / 255.0)), 0.0, 1.0);
      col += (col - blur) * uSharpness * amp;
      col = max(col, vec3(0.0));
    }

    if (uFx > 0.001) {
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // desaturate but keep the hot spell colours: only the dimmer world loses its colour
      col = mix(col, vec3(l) * vec3(0.82, 0.9, 1.08), uDesat * (1.0 - smoothstep(0.55, 1.1, l)));
      // anime-style speed lines rushing to the impact point
      if (uSpeedLines > 0.001) {
        float ang = atan(fd.y, fd.x);
        float lines = hash(vec2(floor(ang * 90.0), floor(uTime * 24.0)));
        lines = smoothstep(0.82, 1.0, lines) * smoothstep(0.18, 0.75, fdl);
        col = mix(col, vec3(1.0, 0.97, 0.9), lines * uSpeedLines * 0.55);
      }
      col += vec3(1.0, 0.93, 0.78) * uFlash * (0.65 + 0.35 * exp(-fdl * 2.5));
      col = mix(col, vec3(1.0) - clamp(col, 0.0, 1.0), uInvert);
    }

    // Soft elliptical optical vignette (cos^4-ish falloff)
    float v = 1.0 - smoothstep(0.18, 1.05, r2 * 1.35);
    col *= mix(1.0, v, uVignette);

    // Luminance-aware film grain: visible in the velvet shadows, invisible in highlights
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    vec2 px = gl_FragCoord.xy;
    float t = fract(uTime * 0.618) * 113.0;
    float g = hash(px + t) - 0.5;
    col += g * uGrain * (1.0 - smoothstep(0.05, 0.75, luma));

    // Triangular-PDF dither kills 8-bit banding in sky / fog gradients
    float d = hash(px * 1.37 + t * 1.7) + hash(px * 0.71 - t * 2.3) - 1.0;
    col += d / 255.0;

    gl_FragColor = vec4(col, base.a);
  }
`;

export class FilmFinishPass extends Pass {
  constructor() {
    super();
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0 },
        uAberration: { value: 0.0016 },
        uVignette: { value: 0.32 },
        uGrain: { value: 0.012 },
        uSharpness: { value: 0 },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uFx: { value: 0 },
        uFxCenter: { value: new THREE.Vector2(0.5, 0.5) },
        uShockR: { value: 0 },
        uShockAmp: { value: 0 },
        uZoomBlur: { value: 0 },
        uFxAberr: { value: 0 },
        uDesat: { value: 0 },
        uFlash: { value: 0 },
        uInvert: { value: 0 },
        uSpeedLines: { value: 0 },
      },
      vertexShader: FS_VERT,
      fragmentShader: FINISH_FRAG,
      depthTest: false,
      depthWrite: false,
    }));
    this.uniforms = this.quad.material.uniforms;
  }

  setSize(width, height) {
    this.uniforms.uResolution.value.set(width, height);
  }

  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  dispose() {
    this.quad.material.dispose();
    this.quad.dispose();
  }
}

/**
 * Projects a world-space light into UV space and returns a visibility weight that fades
 * smoothly as the source leaves the frame or goes behind the camera.
 */
const _proj = new THREE.Vector3();
export function projectLight(worldPos, camera, outUv) {
  _proj.copy(worldPos).project(camera);
  const behind = _proj.z > 1 || _proj.z < -1;
  outUv.set(_proj.x * 0.5 + 0.5, _proj.y * 0.5 + 0.5);
  if (behind) return 0;
  const edge = Math.max(Math.abs(_proj.x), Math.abs(_proj.y));
  return 1 - THREE.MathUtils.smoothstep(edge, 0.85, 1.25);
}
