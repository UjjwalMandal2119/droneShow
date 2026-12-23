const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const upload = document.getElementById('upload');
const musicUpload = document.getElementById('musicUpload');
const replayBtn = document.getElementById('replayBtn');
const fwToggle = document.getElementById('fwToggle');
const lanternToggle = document.getElementById('lanternToggle');
const confettiToggle = document.getElementById('confettiToggle');
const captionInput = document.getElementById('captionInput');
const themeSelect = document.getElementById('themeSelect');
const modeSelect = document.getElementById('modeSelect');
const controls = document.getElementById('controls');
const hint = document.getElementById('hint');

let W, H;
let particles = [], stars = [], rings = [], rockets = [], sparks = [], fountains = [];
let lanterns = [], confetti = [];

let fireworksEnabled = true;
let lanternsEnabled = true;
let confettiEnabled = true;
let lastAutoSalvo = 0;

let animStart = 0;
let currentImage = null;
let animationId = null;
let exploded = false;

// Audio Beat-Sync variables
let audioCtx = null, analyser = null, dataArray = null, audioEl = null;
let beatEnergy = 0, lastBeatTime = 0;

const weddingPalettes = [
  ['#FFD700', '#FFA500', '#FFF2A6'],
  ['#FF4D8D', '#FF99C8', '#FFE5B4'],
  ['#00F5D4', '#00BBF9', '#F1F7ED'],
  ['#FF7B00', '#FFD166', '#FFFFFF'],
  ['#B5179E', '#F72585', '#FFE5EC'],
];

const mouse = { x: -9999, y: -9999 };
window.addEventListener('mousemove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});
window.addEventListener('mouseleave', () => {
  mouse.x = -9999;
  mouse.y = -9999;
});

function initStars() {
  stars = Array.from({ length: 120 }, () => ({
    x: Math.random() * W,
    y: Math.random() * (H * 0.85),
    r: Math.random() * 1.4 + 0.3,
    phase: Math.random() * Math.PI * 2,
    speed: 0.001 + Math.random() * 0.003,
  }));
}

function initLanterns() {
  lanterns = Array.from({ length: 18 }, () => ({
    x: Math.random() * W,
    y: H * Math.random(),
    size: 6 + Math.random() * 9,
    vy: -(0.35 + Math.random() * 0.55),
    swayPhase: Math.random() * Math.PI * 2,
    alpha: 0.4 + Math.random() * 0.45,
  }));
}

function initConfetti() {
  const colors = ['#FFD700', '#FF6B9D', '#FFF0B5', '#E0AAFF', '#00F5D4'];
  confetti = Array.from({ length: 55 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H - H,
    w: 4 + Math.random() * 6,
    h: 3 + Math.random() * 4,
    vy: 1.1 + Math.random() * 1.6,
    vx: (Math.random() - 0.5) * 0.9,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.08,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));
}

function resize() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
  initStars();
  initLanterns();
  initConfetti();
  if (currentImage) buildParticles(currentImage);
}
window.addEventListener('resize', resize);
resize();

// Toggles
const bindToggle = (btn, label, get, set) => {
  btn.addEventListener('click', () => {
    const val = !get();
    set(val);
    btn.textContent = `${label}: ${val ? 'ON' : 'OFF'}`;
    btn.classList.toggle('active', val);
  });
};
bindToggle(fwToggle, 'Pyro', () => fireworksEnabled, (v) => (fireworksEnabled = v));
bindToggle(lanternToggle, 'Lanterns', () => lanternsEnabled, (v) => (lanternsEnabled = v));
bindToggle(confettiToggle, 'Confetti', () => confettiEnabled, (v) => (confettiEnabled = v));

// Music Upload & Web Audio Analyser
musicUpload.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (audioEl) {
    audioEl.pause();
    audioEl.remove();
  }
  audioEl = new Audio(URL.createObjectURL(file));
  audioEl.loop = true;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const src = audioCtx.createMediaElementSource(audioEl);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  dataArray = new Uint8Array(analyser.frequencyBinCount);
  src.connect(analyser);
  analyser.connect(audioCtx.destination);
  audioEl.play();
});

window.addEventListener('keydown', (e) => {
  if (e.target === captionInput) return;
  const key = e.key.toLowerCase();
  if (key === 'h') {
    controls.classList.toggle('hidden');
    hint.classList.toggle('hidden');
  } else if (key === 'r' && currentImage) {
    exploded = false;
    triggerReplay();
  } else if (key === 'f') {
    launchSideSalvo(2);
  } else if (key === 'm' && audioEl) {
    audioEl.paused ? audioEl.play() : audioEl.pause();
  } else if (e.code === 'Space' && currentImage) {
    e.preventDefault();
    exploded = !exploded;
    if (exploded) {
      rings.push({ x: W / 2, y: H / 2 - 30, r: 20, alpha: 0.9 });
      for (const p of particles) {
        const ang = Math.atan2(p.y - (H / 2 - 30), p.x - W / 2);
        const force = 120 + Math.random() * 340;
        p.ex = p.x + Math.cos(ang) * force;
        p.ey = p.y + Math.sin(ang) * force;
      }
    } else {
      triggerReplay();
    }
  }
});

upload.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const img = new Image();
  img.onload = () => {
    currentImage = img;
    exploded = false;
    buildParticles(img);
    triggerReplay();
  };
  img.src = URL.createObjectURL(file);
});

replayBtn.addEventListener('click', () => {
  if (currentImage) {
    exploded = false;
    triggerReplay();
  }
});
modeSelect.addEventListener('change', () => {
  if (currentImage) {
    exploded = false;
    triggerReplay();
  }
});

function launchRocket(side) {
  const isLeft = side === 'left';
  const x = isLeft ? W * (0.06 + Math.random() * 0.16) : W * (0.78 + Math.random() * 0.16);
  const targetY = H * (0.14 + Math.random() * 0.28);
  const palette = weddingPalettes[Math.floor(Math.random() * weddingPalettes.length)];
  rockets.push({
    x,
    y: H - 55,
    vx: (isLeft ? 1 : -1) * (0.3 + Math.random() * 0.9),
    vy: -(8.5 + Math.random() * 3.2),
    targetY,
    palette,
    trail: [],
  });
}

function launchSideSalvo(pairs = 1) {
  for (let i = 0; i < pairs; i++) {
    setTimeout(() => {
      launchRocket('left');
      launchRocket('right');
    }, i * 220);
  }
}

function explodeRocket(r) {
  const count = 65 + Math.floor(Math.random() * 35);
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
    const speed = 1.6 + Math.random() * 4.8;
    sparks.push({
      x: r.x,
      y: r.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      alpha: 1,
      decay: 0.012 + Math.random() * 0.014,
      size: 1.4 + Math.random() * 2.2,
      color: r.palette[Math.floor(Math.random() * r.palette.length)],
      twinkle: Math.random() * Math.PI * 2,
    });
  }
  rings.push({ x: r.x, y: r.y, r: 8, alpha: 0.45 });
}

function emitSideFountains() {
  if (!fireworksEnabled) return;
  const positions = [W * 0.08, W * 0.16, W * 0.84, W * 0.92];
  for (const fx of positions) {
    if (Math.random() < 0.72) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.34;
      const speed = 4.2 + Math.random() * 4.2 + beatEnergy * 2.5;
      fountains.push({
        x: fx,
        y: H - 62,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        alpha: 0.95,
        decay: 0.024 + Math.random() * 0.016,
        size: 1.2 + Math.random() * 1.6,
        color: Math.random() < 0.7 ? '#FFD166' : '#FFF4C2',
      });
    }
  }
}

function getThemeColor(p, now) {
  const theme = themeSelect.value;
  if (theme === 'photo') return `rgba(${p.pr}, ${p.pg}, ${p.pb},`;
  if (theme === 'cyber') {
    const t = p.tx / W;
    return `rgba(${Math.round(t * 255)}, ${Math.round(240 - t * 180)}, 255,`;
  }
  if (theme === 'gold') {
    return `rgba(255, ${Math.round(165 + p.brightness * 65)}, ${Math.round(35 + p.brightness * 90)},`;
  }
  if (theme === 'rainbow') {
    const hue = (p.tx * 0.25 + p.ty * 0.25 + now * 0.06) % 360;
    return `hsla(${hue}, 95%, ${45 + p.brightness * 30}%,`;
  }
  return `rgba(255, 255, 255,`;
}

function buildParticles(img) {
  particles = [];
  const maxSize = Math.min(W * 0.52, H * 0.64);
  const scale = Math.min(maxSize / img.width, maxSize / img.height);
  const drawW = Math.floor(img.width * scale);
  const drawH = Math.floor(img.height * scale);

  const off = document.createElement('canvas');
  off.width = drawW;
  off.height = drawH;
  const octx = off.getContext('2d');
  octx.drawImage(img, 0, 0, drawW, drawH);
  const data = octx.getImageData(0, 0, drawW, drawH).data;

  const gap = Math.max(5, Math.floor(Math.min(drawW, drawH) / 68));
  const offsetX = (W - drawW) / 2;
  const offsetY = (H - drawH) / 2 - 32;

  for (let y = 0; y < drawH; y += gap) {
    for (let x = 0; x < drawW; x += gap) {
      const i = (y * drawW + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
      if (a < 80) continue;
      const brightness = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (brightness < 0.1) continue;

      particles.push({
        x: W / 2,
        y: H / 2,
        sx: W / 2,
        sy: H / 2,
        tx: offsetX + x,
        ty: offsetY + y,
        ex: offsetX + x,
        ey: offsetY + y,
        pr: Math.min(255, Math.round(r * 1.15)),
        pg: Math.min(255, Math.round(g * 1.15)),
        pb: Math.min(255, Math.round(b * 1.15)),
        brightness,
        radius: Math.max(0.8, brightness * (gap * 0.48)),
        alpha: 0.42 + brightness * 0.58,
        delay: Math.random() * 0.65,
        angle: Math.random() * Math.PI * 2,
        swirlRadius: 120 + Math.random() * Math.min(W, H) * 0.35,
        twinklePhase: Math.random() * Math.PI * 2,
      });
    }
  }
}

function triggerReplay() {
  animStart = performance.now();
  rings = [];
  lastAutoSalvo = animStart;
  const mode = modeSelect.value;

  for (const p of particles) {
    p.delay = Math.random() * 0.65;
    if (mode === 'rise') {
      p.sx = Math.random() * W;
      p.sy = H + 20 + Math.random() * 140;
    } else if (mode === 'burst') {
      const ang = Math.random() * Math.PI * 2;
      const spread = Math.random() * 240;
      p.sx = W / 2 + Math.cos(ang) * spread;
      p.sy = H / 2 - 30 + Math.sin(ang) * spread;
    } else {
      p.angle = Math.random() * Math.PI * 2;
      p.swirlRadius = 80 + Math.random() * Math.min(W, H) * 0.38;
      p.sx = W / 2 + Math.cos(p.angle) * p.swirlRadius;
      p.sy = H / 2 - 30 + Math.sin(p.angle) * p.swirlRadius;
    }
    p.x = p.sx;
    p.y = p.sy;
  }
  if (fireworksEnabled) launchSideSalvo(2);
  if (!animationId) loop();
}

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

function loop(now = performance.now()) {
  // Detect audio bass beat energy
  beatEnergy *= 0.88;
  if (analyser && audioEl && !audioEl.paused) {
    analyser.getByteFrequencyData(dataArray);
    let bass = 0;
    for (let i = 0; i < 10; i++) bass += dataArray[i];
    const avgBass = bass / 10 / 255;
    if (avgBass > 0.68 && now - lastBeatTime > 480) {
      beatEnergy = avgBass;
      lastBeatTime = now;
      if (fireworksEnabled) launchSideSalvo(1);
    }
  }

  ctx.fillStyle = 'rgba(4, 5, 11, 0.35)';
  ctx.fillRect(0, 0, W, H);

  // Stars
  for (const s of stars) {
    const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(now * s.speed + s.phase));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(220, 232, 255, ${a})`;
    ctx.fill();
  }

  // Floating Sky Lanterns
  if (lanternsEnabled) {
    for (const l of lanterns) {
      l.y += l.vy;
      l.x += Math.sin(now * 0.001 + l.swayPhase) * 0.35;
      if (l.y < -30) {
        l.y = H + 20;
        l.x = Math.random() * W;
      }

      const g = ctx.createRadialGradient(l.x, l.y, 1, l.x, l.y, l.size * 2.2);
      g.addColorStop(0, `rgba(255, 220, 120, ${l.alpha})`);
      g.addColorStop(0.4, `rgba(255, 140, 40, ${l.alpha * 0.45})`);
      g.addColorStop(1, 'rgba(255, 100, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.size * 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 235, 175, ${l.alpha})`;
      ctx.fillRect(l.x - l.size * 0.35, l.y - l.size * 0.5, l.size * 0.7, l.size);
    }
  }

  // Auto-launch firecrackers if no music is driving beats
  if (fireworksEnabled && (!audioEl || audioEl.paused) && now - lastAutoSalvo > 1800) {
    lastAutoSalvo = now;
    launchSideSalvo(1);
  }
  emitSideFountains();

  // Golden ground fountains
  for (let i = fountains.length - 1; i >= 0; i--) {
    const f = fountains[i];
    f.x += f.vx;
    f.y += f.vy;
    f.vy += 0.14;
    f.alpha -= f.decay;
    if (f.alpha <= 0) {
      fountains.splice(i, 1);
      continue;
    }
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
    ctx.fillStyle = f.color;
    ctx.globalAlpha = f.alpha;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Rockets
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.trail.push({ x: r.x, y: r.y });
    if (r.trail.length > 8) r.trail.shift();
    r.x += r.vx;
    r.y += r.vy;
    r.vy += 0.08;

    for (let t = 0; t < r.trail.length; t++) {
      const pt = r.trail[t];
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 220, 140, ${(t / r.trail.length) * 0.7})`;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    if (r.y <= r.targetY || r.vy >= -0.5) {
      explodeRocket(r);
      rockets.splice(i, 1);
    }
  }

  // Sparks
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.x += s.vx;
    s.y += s.vy;
    s.vx *= 0.985;
    s.vy = s.vy * 0.985 + 0.055;
    s.alpha -= s.decay;
    if (s.alpha <= 0) {
      sparks.splice(i, 1);
      continue;
    }
    const flicker = 0.75 + Math.sin(now * 0.025 + s.twinkle) * 0.25;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fillStyle = s.color;
    ctx.globalAlpha = s.alpha * flicker;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Falling Confetti / Shimmer
  if (confettiEnabled) {
    for (const c of confetti) {
      c.y += c.vy;
      c.x += c.vx + Math.sin(now * 0.002 + c.rot) * 0.5;
      c.rot += c.vrot;
      if (c.y > H + 15) {
        c.y = -15;
        c.x = Math.random() * W;
      }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.globalAlpha = 0.75;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  const elapsed = (now - animStart) / 1000;
  const assembleDelay = 0.9;
  const assembleDuration = 2.8;
  const mode = modeSelect.value;

  if (particles.length > 0 && elapsed > assembleDelay + 2.4 && elapsed < assembleDelay + 2.45) {
    rings.push({ x: W / 2, y: H / 2 - 32, r: 20, alpha: 0.5 });
  }

  for (let i = rings.length - 1; i >= 0; i--) {
    const ring = rings[i];
    ring.r += 9;
    ring.alpha -= 0.015;
    if (ring.alpha <= 0) {
      rings.splice(i, 1);
      continue;
    }
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 220, 150, ${ring.alpha})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Drone Portrait Particles (pulses slightly with music beat)
  const beatScale = 1 + beatEnergy * 0.08;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const twinkle = 0.82 + Math.sin(now * 0.005 + p.twinklePhase) * 0.18;

    if (exploded) {
      p.x += (p.ex - p.x) * 0.06;
      p.y += (p.ey - p.y) * 0.06;
    } else if (elapsed < assembleDelay) {
      if (mode === 'vortex') {
        p.angle += 0.028;
        p.x = W / 2 + Math.cos(p.angle) * p.swirlRadius;
        p.y = H / 2 - 30 + Math.sin(p.angle) * p.swirlRadius * 0.8;
      } else {
        p.x = p.sx + Math.sin(now * 0.008 + p.twinklePhase) * 5;
        p.y = p.sy + Math.cos(now * 0.007 + p.twinklePhase) * 5;
      }
    } else {
      let t = Math.max(0, Math.min(1, (elapsed - assembleDelay - p.delay) / assembleDuration));
      const ease = easeOutCubic(t);
      const floatX = t >= 1 ? Math.sin(now * 0.0018 + p.ty * 0.025) * 1.4 : 0;
      const floatY = t >= 1 ? Math.cos(now * 0.0015 + p.tx * 0.025) * 1.6 : 0;

      if (mode === 'vortex' && t < 1) {
        const curAng = p.angle + (1 - ease) * 3.2;
        p.x = p.sx + (p.tx - p.sx) * ease + Math.cos(curAng) * (1 - ease) * 50;
        p.y = p.sy + (p.ty - p.sy) * ease + Math.sin(curAng) * (1 - ease) * 50;
      } else {
        p.x = p.sx + (p.tx - p.sx) * ease + floatX;
        p.y = p.sy + (p.ty - p.sy) * ease + floatY;
      }

      const dx = p.x - mouse.x;
      const dy = p.y - mouse.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 85 && dist > 0) {
        const push = (85 - dist) / 85;
        p.x += (dx / dist) * push * 18;
        p.y += (dy / dist) * push * 18;
      }
    }

    const colorPrefix = getThemeColor(p, now);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * beatScale, 0, Math.PI * 2);
    ctx.fillStyle = `${colorPrefix}${p.alpha * twinkle})`;
    ctx.fill();
  }

  // Typewriter Text
  const fullText = captionInput.value.trim().toUpperCase();
  if (fullText && elapsed > assembleDelay + 1.5 && particles.length > 0 && !exploded) {
    const charsToShow = Math.min(fullText.length, Math.floor((elapsed - (assembleDelay + 1.5)) * 10));
    ctx.save();
    ctx.translate(W / 2, H - 142);
    ctx.rotate(-0.03);
    ctx.font = '700 30px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 248, 225, 0.96)';
    ctx.shadowColor = themeSelect.value === 'gold'
      ? 'rgba(255, 195, 50, 0.75)'
      : themeSelect.value === 'cyber'
        ? 'rgba(0, 240, 255, 0.75)'
        : 'rgba(255, 255, 255, 0.45)';
    ctx.shadowBlur = 16;
    ctx.fillText(fullText.slice(0, charsToShow), 0, 0);
    ctx.restore();
  }

  animationId = requestAnimationFrame(loop);
}

loop();