import * as THREE from 'three';
import { TAU, clamp, hash01, mulberry32 } from './utils.js';

const GLOBAL_SPELLS = new Set(['scatter', 'gather', 'wind', 'fireworks', 'meteor', 'moon', 'snow', 'sleigh', 'rotate', 'wish']);
const SPELLS = {
  scatter: { colors: [0xffd77e, 0xff8f68], duration: 3.8, radii: [0.8, 12], direction: 1, beam: 0.7 },
  gather: { colors: [0x8eefff, 0xffe5a3], duration: 3.2, radii: [12, 0.6], direction: -1, beam: 0.85 },
  pinch: { colors: [0x8cecff, 0xc7a7ff], duration: 2.2, radii: [0.2, 3.4], direction: 1, beam: 0 },
  release: { colors: [0xffe49a, 0x91ddff], duration: 2.4, radii: [0.3, 5], direction: -1, beam: 0 },
  wind: { colors: [0x77ddef, 0xc0f6ff], duration: 3.6, radii: [4, 13], direction: 1, beam: 0 },
  fireworks: { colors: [0xffd273, 0xff809f], duration: 5.4, radii: [3, 17], direction: 1, beam: 1 },
  meteor: { colors: [0xffedac, 0x9edfff], duration: 4.2, radii: [2, 14], direction: -1, beam: 1 },
  moon: { colors: [0xb3e8ff, 0xd7c7ff], duration: 4.8, radii: [9, 3], direction: -1, beam: 0.5 },
  snow: { colors: [0xb5f2ff, 0xe8dcff], duration: 6, radii: [10, 4], direction: 1, beam: 0.4 },
  gift: { colors: [0xffd272, 0xff8b76], duration: 2.8, radii: [0.2, 4], direction: 1, beam: 0 },
  lantern: { colors: [0xffc96b, 0xffe8b0], duration: 3.4, radii: [0.3, 5], direction: -1, beam: 0 },
  photo: { colors: [0xffdf94, 0x9adfff], duration: 2.5, radii: [0.25, 3], direction: 1, beam: 0 },
  sleigh: { colors: [0xffd487, 0xb4e5ff], duration: 4.6, radii: [5, 15], direction: 1, beam: 0.45 },
  rotate: { colors: [0xc2b2ff, 0x83e5f2], duration: 3.4, radii: [6, 12], direction: 1, beam: 0.25 },
  wish: { colors: [0xffca73, 0xff9f9a], duration: 6, radii: [2, 16], direction: -1, beam: 0.8 },
  guide: { colors: [0xffd978, 0xffedbd], duration: 3, radii: [0.3, 4.5], direction: 1, beam: 0 },
};

function makeSigilTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.translate(512, 512);
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  const circle = (radius, width, alpha = 1) => {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha;
    ctx.stroke();
  };
  circle(464, 2.2, 0.85);
  circle(446, 1.1, 0.48);
  circle(396, 1.4, 0.62);
  circle(312, 2.2, 0.78);
  circle(296, 1.0, 0.42);
  circle(158, 1.8, 0.74);

  // Precision horological degree ticks around outer bezel
  ctx.globalAlpha = 0.58;
  for (let i = 0; i < 72; i += 1) {
    const angle = (i / 72) * TAU;
    const major = i % 6 === 0;
    const r0 = major ? 404 : 422;
    const r1 = 442;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * r0, Math.sin(angle) * r0);
    ctx.lineTo(Math.cos(angle) * r1, Math.sin(angle) * r1);
    ctx.stroke();
  }

  // 12 Celestial Compass Diamonds & Arrowheads
  ctx.globalAlpha = 0.82;
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 12; i += 1) {
    const angle = (i * TAU) / 12;
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, -392);
    ctx.lineTo(0, -322);
    ctx.moveTo(-11, -372);
    ctx.lineTo(0, -392);
    ctx.lineTo(11, -372);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -290);
    ctx.lineTo(15, -264);
    ctx.lineTo(0, -238);
    ctx.lineTo(-15, -264);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Delicate intersecting hexagram / armillary chords
  ctx.globalAlpha = 0.56;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i += 1) {
    const angle = (i * TAU) / 6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 154, Math.sin(angle) * 154);
    ctx.lineTo(Math.cos(angle + Math.PI) * 154, Math.sin(angle + Math.PI) * 154);
    ctx.moveTo(Math.cos(angle) * 310, Math.sin(angle) * 310);
    ctx.lineTo(Math.cos(angle + TAU / 3) * 310, Math.sin(angle + TAU / 3) * 310);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createSpiral() {
  const count = 1800;
  const random = mulberry32(12252026);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    seeds[i * 4] = random();
    seeds[i * 4 + 1] = random();
    seeds[i * 4 + 2] = random();
    seeds[i * 4 + 3] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uStart: { value: -100 }, uDuration: { value: 3 },
      uOrigin: { value: new THREE.Vector3() }, uRadii: { value: new THREE.Vector2(1, 10) },
      uColorA: { value: new THREE.Color(0xffd77e) }, uColorB: { value: new THREE.Color(0x8eefff) },
      uGlobal: { value: 1 }, uDirection: { value: 1 }, uMotion: { value: 1 }, uPixelRatio: { value: 1 },
    },
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime, uStart, uDuration, uGlobal, uDirection, uMotion, uPixelRatio;
      uniform vec3 uOrigin, uColorA, uColorB;
      uniform vec2 uRadii;
      varying vec3 vColor;
      varying float vAlpha;
      void main(){
        float age=uTime-uStart;
        float raw=clamp(age/uDuration,0.,1.);
        float p=raw*uMotion;
        float envelope=smoothstep(0.,.07,raw)*(1.-smoothstep(.72,1.,raw));
        float angle=aSeed.x*${TAU.toFixed(8)}+uDirection*(p*10.+aSeed.y*2.8);
        float radius=mix(uRadii.x,uRadii.y,p)*(.32+.68*aSeed.y);
        vec3 p3;
        if(uGlobal>.5){
          float baseY=.25+aSeed.z*12.2;
          p3=uOrigin+vec3(cos(angle)*radius,baseY+sin(angle*1.7+aSeed.w*6.)*.55,sin(angle)*radius);
          p3.y+=sin(p*3.14159)*aSeed.w*2.2;
        }else{
          p3=uOrigin+vec3(cos(angle)*radius,(aSeed.z-.5)*2.2+sin(p*3.14159)*1.7,sin(angle)*radius);
        }
        vec4 mv=modelViewMatrix*vec4(p3,1.);
        gl_Position=projectionMatrix*mv;
        float size=mix(1.4,5.8,aSeed.w*aSeed.w);
        gl_PointSize=clamp(size*uPixelRatio*(48./-mv.z),0.,13.);
        vColor=mix(uColorA,uColorB,aSeed.z);
        vAlpha=envelope*(age>=0.&&age<uDuration?1.:0.)*(.38+.62*aSeed.w);
      }`,
    fragmentShader: `
      varying vec3 vColor; varying float vAlpha;
      void main(){
        vec2 p=gl_PointCoord-.5; float d=length(p);
        float core=smoothstep(.46,.025,d);
        float ray=exp(-abs(p.x)*24.)*exp(-abs(p.y)*4.)+exp(-abs(p.y)*24.)*exp(-abs(p.x)*4.);
        gl_FragColor=vec4(vColor*(core*1.35+ray*.28),vAlpha*core);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.visible = false;
  return { points, geometry, material, count };
}

function createWindRibbons() {
  const group = new THREE.Group();
  const materials = [];
  for (let i = 0; i < 4; i += 1) {
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }, uStrength: { value: 0 }, uPhase: { value: i * 1.73 },
        uDirection: { value: 1 }, uColor: { value: new THREE.Color(i % 2 ? 0x9beeff : 0x70cddd) },
      },
      vertexShader: `
        uniform float uTime,uPhase,uDirection,uStrength;
        varying vec2 vUv;
        void main(){
          vUv=uv; vec3 p=position;
          p.y+=sin(p.x*.32+uTime*1.8*uDirection+uPhase)*1.15*uStrength;
          p.z+=cos(p.x*.21-uTime*.9*uDirection+uPhase)*1.9*uStrength;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        uniform float uTime,uStrength,uPhase,uDirection; uniform vec3 uColor;
        varying vec2 vUv;
        void main(){
          float edge=pow(max(1e-4,sin(vUv.y*3.14159)),1.6)*smoothstep(0.,.12,vUv.x)*smoothstep(1.,.82,vUv.x);
          float flow=.45+.55*sin(vUv.x*28.-uTime*5.*uDirection+uPhase);
          float f0=max(0.,flow); float filament=f0*f0*f0;
          gl_FragColor=vec4(uColor,edge*(.12+filament*.5)*uStrength);
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(32, 2.2, 80, 2), material);
    mesh.position.set(0, 2.2 + i * 2.1, -1 + i * 0.4);
    mesh.rotation.y = (i - 1.5) * 0.52;
    mesh.renderOrder = 4;
    group.add(mesh);
    materials.push(material);
  }
  return { group, materials };
}

export function createMagicShow(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const spiral = createSpiral();
  root.add(spiral.points);

  const sigilMaterial = new THREE.MeshBasicMaterial({
    map: makeSigilTexture(), color: 0xffd77e, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const sigil = new THREE.Mesh(new THREE.PlaneGeometry(17, 17), sigilMaterial);
  sigil.rotation.x = -Math.PI / 2;
  sigil.position.y = 0.13;
  sigil.visible = false;
  root.add(sigil);

  const waves = [];
  for (let i = 0; i < 5; i += 1) {
    const vertical = i >= 3;
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uColorA: { value: new THREE.Color(0xffd77e) },
        uColorB: { value: new THREE.Color(0x9beeff) },
        uVertical: { value: vertical ? 1.0 : 0.0 },
        uSeed: { value: i * 1.91 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vPos;
        void main() {
          vUv = uv;
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime, uOpacity, uVertical, uSeed;
        uniform vec3 uColorA, uColorB;
        varying vec2 vUv;
        varying vec3 vPos;
        void main() {
          float angle = atan(vPos.y, vPos.x);
          float radial = length(vPos.xy);
          float band;
          float shimmer;
          if (uVertical > 0.5) {
            // Ethereal feathered aurora veil ribbon (zero harsh pipe edge)
            float vFade = pow(max(0.0, sin(vUv.y * 3.14159)), 2.2);
            float waveA = 0.55 + 0.45 * sin(vUv.x * 37.699 - uTime * 2.8 + uSeed);
            float waveB = 0.5 + 0.5 * cos(vUv.x * 62.831 + uTime * 4.1 - uSeed * 1.7);
            float fineCore = exp(-pow((vUv.y - 0.5) * 6.5, 2.0)) * 0.55;
            band = vFade * (0.36 + waveA * waveB * 0.64) + fineCore * waveA;
            shimmer = 0.5 + 0.5 * sin(vUv.x * 25.132 + uTime * 1.8 + uSeed);
          } else {
            // Soft luminous horizontal shockwave ring with crisp leading crest & feathered tail
            float tR = clamp((radial - 0.72) / 0.28, 0.0, 1.0);
            float crest = exp(-pow((tR - 0.84) * 7.5, 2.0));
            float trail = pow(tR, 2.4) * (1.0 - smoothstep(0.88, 1.0, tR)) * 0.58;
            float rays = 0.68 + 0.32 * sin(angle * 18.0 - uTime * 3.2 + uSeed) * cos(angle * 7.0 + uTime * 1.9);
            band = (crest + trail) * rays;
            shimmer = 0.5 + 0.5 * sin(angle * 6.0 + uTime * 2.2 + uSeed);
          }
          vec3 col = mix(uColorA, uColorB, shimmer * 0.62);
          gl_FragColor = vec4(col * 1.25, band * uOpacity);
        }
      `,
    });
    const geometry = vertical
      ? new THREE.CylinderGeometry(1.0, 1.0, 0.34, 96, 1, true)
      : new THREE.RingGeometry(0.72, 1.0, 128);
    const mesh = new THREE.Mesh(geometry, material);
    if (!vertical) mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    mesh.renderOrder = 4;
    root.add(mesh);
    waves.push({ mesh, material, vertical, delay: (i % 3) * 0.18 });
  }

  const beamMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uStrength: { value: 0 }, uColor: { value: new THREE.Color(0xffdc8a) } },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      varying vec2 vUv; uniform float uTime,uStrength; uniform vec3 uColor;
      void main(){
        float vertical=pow(max(1e-4,sin(vUv.y*3.14159)),.7);
        float bands=.65+.35*sin(vUv.y*34.-uTime*3.);
        gl_FragColor=vec4(uColor,vertical*bands*uStrength*.16);
      }`,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 2.2, 19, 32, 1, true), beamMaterial);
  beam.position.y = 9.4;
  beam.visible = false;
  root.add(beam);

  const flash = new THREE.PointLight(0xffd77e, 0, 42, 2);
  flash.userData.perf = 'fx';
  root.add(flash);
  const wind = createWindRibbons();
  root.add(wind.group);

  let active = { name: 'scatter', start: -100, duration: 1, global: true, beam: 0 };
  let windCastStart = -100;
  let windVisual = 0;
  let serial = 0;

  function cast(name, now, origin = null) {
    const config = SPELLS[name] || SPELLS.scatter;
    const global = GLOBAL_SPELLS.has(name);
    const point = origin ? origin.clone() : new THREE.Vector3(0, global ? 0 : 1, 0);
    serial += 1;
    active = { name, start: now, duration: config.duration, global, beam: config.beam, origin: point };
    spiral.material.uniforms.uStart.value = now;
    spiral.material.uniforms.uDuration.value = config.duration;
    spiral.material.uniforms.uOrigin.value.copy(point);
    spiral.material.uniforms.uRadii.value.set(...config.radii);
    spiral.material.uniforms.uColorA.value.set(config.colors[0]);
    spiral.material.uniforms.uColorB.value.set(config.colors[1]);
    spiral.material.uniforms.uGlobal.value = global ? 1 : 0;
    spiral.material.uniforms.uDirection.value = config.direction * (serial % 2 ? 1 : -1);
    sigilMaterial.color.set(config.colors[0]);
    beamMaterial.uniforms.uColor.value.set(config.colors[0]);
    flash.color.set(config.colors[0]);
    flash.position.copy(point).add(new THREE.Vector3(0, global ? 5 : 1.5, 0));
    waves.forEach(({ mesh, material, vertical }, index) => {
      material.uniforms.uColorA.value.set(index % 2 ? config.colors[1] : config.colors[0]);
      material.uniforms.uColorB.value.set(index % 2 ? config.colors[0] : config.colors[1]);
      mesh.position.copy(point);
      mesh.position.y += global ? (vertical ? 4.8 + (index - 3) * 1.4 : 0.16 + index * 0.025) : 0;
      mesh.rotation.y = vertical ? (index - 3) * 0.8 + hash01(serial, index) * 0.35 : mesh.rotation.y;
      mesh.rotation.x = vertical ? (index === 3 ? 0.28 : -0.24) : -Math.PI / 2;
      mesh.rotation.z = vertical ? (index === 3 ? 0.18 : -0.22) : 0;
    });
    if (name === 'wind') windCastStart = now;
  }

  function reset() {
    active.start = -100;
    windCastStart = -100;
    spiral.material.uniforms.uStart.value = -100;
    sigil.visible = false;
    beam.visible = false;
    waves.forEach(({ mesh }) => { mesh.visible = false; });
    flash.intensity = 0;
    wind.materials.forEach((material) => { material.uniforms.uStrength.value = 0; });
  }

  return {
    cast,
    reset,
    update(t, dt, windValue, pixelRatio, motionScale = 1, seeking = false) {
      if (seeking) {
        reset();
        return;
      }
      const motion = Math.max(0.25, motionScale);
      const age = t - active.start;
      const p = clamp(age / active.duration);
      const alive = age >= 0 && age < active.duration;
      const envelope = alive ? Math.sin(Math.PI * p) : 0;
      spiral.material.uniforms.uTime.value = t;
      spiral.material.uniforms.uPixelRatio.value = pixelRatio;
      spiral.material.uniforms.uMotion.value = motion;
      sigil.visible = alive && active.global;
      if (sigil.visible) {
        sigilMaterial.opacity = envelope * 0.28 * motion;
        sigil.rotation.z = age * 0.12 * motion;
        sigil.scale.setScalar(0.72 + p * 0.65 * motion);
      }
      waves.forEach(({ mesh, material, vertical, delay }, index) => {
        const waveAge = age - delay;
        const duration = vertical ? 2.6 : 2.25;
        const wp = clamp(waveAge / duration);
        const visible = alive && waveAge >= 0 && waveAge < duration;
        mesh.visible = visible;
        if (!visible) return;
        const eased = 1 - Math.pow(1 - wp, 2);
        const inward = active.name === 'gather' || active.name === 'moon' || active.name === 'snow';
        const from = inward ? (vertical ? 9.5 : 14) : 0.6;
        const to = inward ? (vertical ? 1.4 : 0.8) : (vertical ? 6.8 + (index - 3) * 1.8 : 11 + index * 2);
        const scale = THREE.MathUtils.lerp(from, to, eased * motion);
        mesh.scale.setScalar(scale);
        material.uniforms.uTime.value = t;
        material.uniforms.uOpacity.value = Math.sin(Math.PI * wp) * (vertical ? 0.24 : 0.42) * motion;
        if (vertical) mesh.rotation.y += dt * 0.24 * motion * (index % 2 ? 1 : -1);
      });
      beam.visible = alive && active.global && active.beam > 0;
      if (beam.visible) {
        beamMaterial.uniforms.uTime.value = t;
        beamMaterial.uniforms.uStrength.value = envelope * active.beam * motion;
        beam.scale.x = beam.scale.z = 0.65 + envelope * 0.85 * motion;
      }
      flash.intensity = alive ? Math.pow(1 - p, 3) * 70 * motion : 0;

      const windAge = t - windCastStart;
      const castWind = windAge >= 0 && windAge < 3.6 ? Math.sin(Math.PI * windAge / 3.6) * 0.85 : 0;
      const target = Math.max(castWind, Math.min(1, Math.abs(windValue) * 0.85));
      windVisual = THREE.MathUtils.damp(windVisual, target, 5, dt);
      wind.group.visible = windVisual > 0.015;
      wind.materials.forEach((material, index) => {
        material.uniforms.uTime.value = t;
        material.uniforms.uStrength.value = windVisual * motion;
        material.uniforms.uDirection.value = windValue < 0 ? -1 : 1;
        material.uniforms.uPhase.value = index * 1.73 + active.start * 0.07;
      });
    },
    setQuality(tier) {
      spiral.geometry.setDrawRange(0, tier === 'low' ? 1100 : spiral.count);
    },
  };
}
