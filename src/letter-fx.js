/**
 * Lightweight 2D particle layer for the opening letter:
 * drifting snow with depth, rising gold dust, occasional shooting stars, pointer parallax,
 * and radial spark bursts (seal crack, entering the wonderland).
 * Runs only while the letter overlay is visible; DPR capped for cheap fill.
 */
export function createLetterFx(canvas, { reducedMotion = false } = {}) {
  const ctx = canvas.getContext('2d');
  let w = 1;
  let h = 1;
  let dpr = 1;
  let running = false;
  let raf = 0;
  let last = 0;
  let px = 0;
  let py = 0;
  let tpx = 0;
  let tpy = 0;
  const snow = [];
  const dust = [];
  const sparks = [];
  const rings = [];
  const hearts = [];
  const bokeh = [];
  let nextHeart = 0.6;

  function heartPath(x, y, size) {
    const s = size / 16;
    ctx.beginPath();
    ctx.moveTo(x, y + 5 * s);
    ctx.bezierCurveTo(x - 8 * s, y - 1 * s, x - 7 * s, y - 9 * s, x, y - 5 * s);
    ctx.bezierCurveTo(x + 7 * s, y - 9 * s, x + 8 * s, y - 1 * s, x, y + 5 * s);
    ctx.closePath();
  }

  function spawnHeart(x, y, burstV = 0) {
    const a = Math.random() * Math.PI * 2;
    hearts.push({
      x, y,
      vx: burstV ? Math.cos(a) * burstV * (0.4 + Math.random() * 0.6) : (Math.random() - 0.5) * 10,
      vy: burstV ? Math.sin(a) * burstV * (0.4 + Math.random() * 0.6) - burstV * 0.3 : -(18 + Math.random() * 26),
      size: burstV ? 8 + Math.random() * 10 : 9 + Math.random() * 14,
      rot: (Math.random() - 0.5) * 0.6,
      ph: Math.random() * 6.28,
      life: 0,
      max: burstV ? 1.4 + Math.random() * 1.2 : 6 + Math.random() * 4,
      hue: Math.random() < 0.7 ? 'pink' : 'gold',
      burst: !!burstV,
    });
  }
  let meteor = null;
  let nextMeteor = 2.5;

  function resize() {
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    w = canvas.clientWidth || window.innerWidth;
    h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seed() {
    snow.length = 0;
    dust.length = 0;
    const area = (w * h) / (1440 * 900);
    const nSnow = Math.round((reducedMotion ? 40 : 130) * Math.max(0.5, Math.min(1.6, area)));
    for (let i = 0; i < nSnow; i += 1) {
      const z = Math.random();
      snow.push({ x: Math.random() * w, y: Math.random() * h, z, r: 0.6 + z * 2.4, vy: 12 + z * 46, sway: Math.random() * 6.28, a: 0.25 + z * 0.6 });
    }
    bokeh.length = 0;
    const nBokeh = reducedMotion ? 6 : 16;
    for (let i = 0; i < nBokeh; i += 1) {
      bokeh.push({ x: Math.random() * w, y: Math.random() * h, r: 30 + Math.random() * 70, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 4, ph: Math.random() * 6.28, warm: Math.random() < 0.6 });
    }
    const nDust = reducedMotion ? 16 : 56;
    for (let i = 0; i < nDust; i += 1) dust.push(makeDust(true));
  }

  function makeDust(anywhere = false) {
    return {
      x: w * (0.2 + Math.random() * 0.6),
      y: anywhere ? Math.random() * h : h + 10,
      r: 0.8 + Math.random() * 1.8,
      vy: -(8 + Math.random() * 22),
      ph: Math.random() * 6.28,
      life: 0,
      tw: 2 + Math.random() * 4,
    };
  }

  function burst(x, y, { count = 60, speed = 260, colors = ['#fff3cf', '#ffd27a', '#ffb3c0', '#bff3ff'], ring = true, heartCount = 0 } = {}) {
    if (reducedMotion) { count = Math.round(count * 0.3); heartCount = Math.round(heartCount * 0.3); }
    for (let i = 0; i < heartCount; i += 1) spawnHeart(x, y, speed * 0.9);
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + Math.random() * 0.85);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25, life: 0, max: 0.7 + Math.random() * 0.9, r: 1 + Math.random() * 2.4, c: colors[i % colors.length] });
    }
    if (ring) rings.push({ x, y, life: 0, max: 0.9 });
    if (!running) start();
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    px += (tpx - px) * Math.min(1, dt * 3);
    py += (tpy - py) * Math.min(1, dt * 3);
    ctx.clearRect(0, 0, w, h);

    // Soft out-of-focus bokeh orbs (deep background)
    ctx.globalCompositeOperation = 'lighter';
    for (const b of bokeh) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.ph += dt * 0.5;
      if (b.x < -b.r) b.x = w + b.r; else if (b.x > w + b.r) b.x = -b.r;
      if (b.y < -b.r) b.y = h + b.r; else if (b.y > h + b.r) b.y = -b.r;
      const bx = b.x - px * 6;
      const by = b.y - py * 4;
      const a = 0.05 + 0.04 * Math.sin(b.ph);
      const g = ctx.createRadialGradient(bx, by, b.r * 0.2, bx, by, b.r);
      g.addColorStop(0, b.warm ? `rgba(255,170,150,${a})` : `rgba(150,200,255,${a})`);
      g.addColorStop(0.75, b.warm ? `rgba(255,150,140,${a * 0.7})` : `rgba(130,180,255,${a * 0.7})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(bx - b.r, by - b.r, b.r * 2, b.r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';

    // Snow with depth parallax
    ctx.fillStyle = '#ffffff';
    for (const f of snow) {
      f.y += f.vy * dt;
      f.sway += dt * (0.6 + f.z);
      f.x += Math.sin(f.sway) * 10 * dt * (0.4 + f.z);
      if (f.y > h + 6) { f.y = -6; f.x = Math.random() * w; }
      const ox = px * f.z * 18;
      const oy = py * f.z * 10;
      ctx.globalAlpha = f.a;
      ctx.beginPath();
      ctx.arc(f.x + ox, f.y + oy, f.r, 0, 6.283);
      ctx.fill();
    }

    // Rising gold dust (additive)
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < dust.length; i += 1) {
      const d = dust[i];
      d.life += dt;
      d.y += d.vy * dt;
      d.x += Math.sin(d.life * 1.3 + d.ph) * 8 * dt;
      if (d.y < -10) dust[i] = makeDust();
      const tw = 0.45 + 0.55 * Math.sin(d.life * d.tw + d.ph) ** 2;
      const g = ctx.createRadialGradient(d.x + px * 8, d.y, 0, d.x + px * 8, d.y, d.r * 5);
      g.addColorStop(0, `rgba(255,236,190,${0.9 * tw})`);
      g.addColorStop(0.35, `rgba(255,200,110,${0.35 * tw})`);
      g.addColorStop(1, 'rgba(255,190,100,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(d.x + px * 8 - d.r * 5, d.y - d.r * 5, d.r * 10, d.r * 10);
    }

    // Occasional shooting star across the upper sky
    nextMeteor -= dt;
    if (!meteor && nextMeteor <= 0 && !reducedMotion) {
      const fromLeft = Math.random() < 0.5;
      meteor = { x: fromLeft ? w * 0.05 : w * 0.95, y: h * (0.06 + Math.random() * 0.2), vx: (fromLeft ? 1 : -1) * (520 + Math.random() * 260), vy: 120 + Math.random() * 90, life: 0 };
      nextMeteor = 4 + Math.random() * 5;
    }
    if (meteor) {
      meteor.life += dt;
      meteor.x += meteor.vx * dt;
      meteor.y += meteor.vy * dt;
      const tail = 0.16;
      const grad = ctx.createLinearGradient(meteor.x, meteor.y, meteor.x - meteor.vx * tail, meteor.y - meteor.vy * tail);
      const fade = Math.max(0, 1 - meteor.life / 1.4);
      grad.addColorStop(0, `rgba(255,250,235,${fade})`);
      grad.addColorStop(1, 'rgba(160,210,255,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(meteor.x, meteor.y);
      ctx.lineTo(meteor.x - meteor.vx * tail, meteor.y - meteor.vy * tail);
      ctx.stroke();
      if (meteor.life > 1.4) meteor = null;
    }

    // Floating hearts (rising slowly from the bottom) + heart bursts
    nextHeart -= dt;
    if (nextHeart <= 0 && hearts.length < 26) {
      spawnHeart(w * (0.08 + Math.random() * 0.84), h + 20);
      nextHeart = reducedMotion ? 2.5 : 0.55 + Math.random() * 0.8;
    }
    for (let i = hearts.length - 1; i >= 0; i -= 1) {
      const hh = hearts[i];
      hh.life += dt;
      if (hh.life >= hh.max || hh.y < -30) { hearts.splice(i, 1); continue; }
      if (hh.burst) { hh.vx *= 1 - 1.8 * dt; hh.vy = hh.vy * (1 - 1.8 * dt) + 60 * dt; }
      hh.x += (hh.vx + (hh.burst ? 0 : Math.sin(hh.life * 1.2 + hh.ph) * 14)) * dt;
      hh.y += hh.vy * dt;
      const fin = Math.min(1, hh.life * 2);
      const fout = Math.min(1, (hh.max - hh.life) * 1.2);
      const alpha = fin * fout * (hh.burst ? 0.95 : 0.55);
      const beat = 1 + 0.08 * Math.max(0, Math.sin(hh.life * 7 + hh.ph)) ** 6;
      const hx = hh.x + px * 10;
      ctx.save();
      ctx.translate(hx, hh.y);
      ctx.rotate(hh.rot + Math.sin(hh.life + hh.ph) * 0.15);
      ctx.globalAlpha = alpha;
      ctx.shadowBlur = 12;
      ctx.shadowColor = hh.hue === 'pink' ? 'rgba(255,110,140,0.9)' : 'rgba(255,210,120,0.9)';
      ctx.fillStyle = hh.hue === 'pink' ? '#ff8fa8' : '#ffd98a';
      heartPath(0, 0, hh.size * beat);
      ctx.fill();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'lighter';

    // Shockwave rings
    for (let i = rings.length - 1; i >= 0; i -= 1) {
      const r = rings[i];
      r.life += dt;
      const t = r.life / r.max;
      if (t >= 1) { rings.splice(i, 1); continue; }
      ctx.globalAlpha = (1 - t) * 0.8;
      ctx.strokeStyle = '#ffe0a0';
      ctx.lineWidth = 2.5 * (1 - t) + 0.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 20 + (1 - (1 - t) ** 3) * 220, 0, 6.283);
      ctx.stroke();
    }

    // Burst sparks with gravity + streaks
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.life += dt;
      if (s.life >= s.max) { sparks.splice(i, 1); continue; }
      s.vx *= 1 - 1.6 * dt;
      s.vy = s.vy * (1 - 1.6 * dt) + 240 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const t = 1 - s.life / s.max;
      ctx.globalAlpha = t;
      ctx.strokeStyle = s.c;
      ctx.lineWidth = s.r;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  function start() {
    if (running) return;
    running = true;
    resize();
    if (!snow.length) seed();
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
    ctx.clearRect(0, 0, w, h);
  }

  window.addEventListener('resize', () => { if (running) { resize(); seed(); } });
  window.addEventListener('pointermove', (e) => {
    tpx = (e.clientX / window.innerWidth - 0.5) * 2;
    tpy = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  return { start, stop, burst };
}
