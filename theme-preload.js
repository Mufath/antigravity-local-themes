// BEGIN LOCAL THEME MOD
(() => {
  'use strict';
  if (typeof window === 'undefined' || window.__agyLocalThemeModLoaded) return;
  window.__agyLocalThemeModLoaded = true;

  const STORAGE_KEY = 'agy_local_theme_prefs_v1';
  const THEMES = [
    {
      id: 'bioluminescent-aurora',
      name: 'Bioluminescent Aurora',
      subtitle: 'Deep sea glow + aurora ribbons + wireframe',
      accent: '#00F5D4',
      accent2: '#9B5DE5',
      bgBase: '#070916'
    },
    {
      id: 'blackhole-eclipse',
      name: 'Black Hole Eclipse',
      subtitle: 'Edge eclipse core + orbiting accretion particles',
      accent: '#FF9F1C',
      accent2: '#FF4D6D',
      bgBase: '#07060D'
    },
    {
      id: 'aurora-wireframe',
      name: 'Kinetic Aurora Minimal',
      subtitle: 'Calm ribbons + faint wireframe for long coding',
      accent: '#38BDF8',
      accent2: '#818CF8',
      bgBase: '#080B16'
    },
    {
      id: 'off',
      name: 'Off (Stock)',
      subtitle: 'Pause background animation and theme overrides',
      accent: '#64748B',
      accent2: '#475569',
      bgBase: 'transparent'
    }
  ];

  const DEFAULT_PREFS = {
    theme: 'off',
    opacity: 0.78,
    speed: 0.9,
    fps: 30,
    animatedBorder: true,
    showBadge: true
  };

  function sanitizePrefs(parsed) {
    const src = parsed && typeof parsed === 'object' ? parsed : {};
    return {
      theme: THEMES.some((t) => t.id === src.theme) ? src.theme : DEFAULT_PREFS.theme,
      opacity: typeof src.opacity === 'number' && Number.isFinite(src.opacity) ? Math.min(1.0, Math.max(0.35, src.opacity)) : DEFAULT_PREFS.opacity,
      speed: typeof src.speed === 'number' && Number.isFinite(src.speed) ? Math.min(1.5, Math.max(0.2, src.speed)) : DEFAULT_PREFS.speed,
      fps: [24, 30, 60].includes(src.fps) ? src.fps : DEFAULT_PREFS.fps,
      animatedBorder: typeof src.animatedBorder === 'boolean' ? src.animatedBorder : DEFAULT_PREFS.animatedBorder,
      showBadge: typeof src.showBadge === 'boolean' ? src.showBadge : DEFAULT_PREFS.showBadge
    };
  }

  function prefsEqual(a, b) {
    return (
      a.theme === b.theme &&
      a.opacity === b.opacity &&
      a.speed === b.speed &&
      a.fps === b.fps &&
      a.animatedBorder === b.animatedBorder &&
      a.showBadge === b.showBadge
    );
  }

  function loadPrefs() {
    try {
      if (window.__agyLocalThemeInitialPrefs && typeof window.__agyLocalThemeInitialPrefs === 'object') {
        return sanitizePrefs(window.__agyLocalThemeInitialPrefs);
      }
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_PREFS };
      return sanitizePrefs(JSON.parse(raw));
    } catch {
      return { ...DEFAULT_PREFS };
    }
  }

  let savedPrefs = loadPrefs();
  let prefs = { ...savedPrefs };
  let saveFeedbackTimer = 0;
  let saveFeedbackState = '';

  function savePrefs() {
    const next = sanitizePrefs(prefs);
    savedPrefs = { ...next };
    prefs = { ...next };
    const serialized = JSON.stringify(savedPrefs);
    let persisted = false;
    try {
      window.localStorage.setItem(STORAGE_KEY, serialized);
      persisted = true;
    } catch {}
    try {
      if (typeof window.__agyLocalThemeSavePrefs === 'function') {
        window.__agyLocalThemeSavePrefs(serialized);
        window.__agyLocalThemeInitialPrefs = { ...savedPrefs };
        persisted = true;
      }
    } catch {}
    saveFeedbackState = persisted ? 'saved' : 'error';
    if (saveFeedbackTimer) window.clearTimeout(saveFeedbackTimer);
    saveFeedbackTimer = window.setTimeout(() => {
      saveFeedbackState = '';
      renderPanel();
    }, 1800);
    renderPanel();
  }

  function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
  }

  function buildThemeCss(p) {
    if (p.theme === 'off') return '';
    const meta = THEMES.find((t) => t.id === p.theme) || THEMES[0];
    const isEclipse = p.theme === 'blackhole-eclipse';

    const unifiedBg = meta.bgBase;
    const cardHex = isEclipse ? '#120F1C' : '#0E1426';
    const borderCol = p.animatedBorder ? 'transparent' : hexToRgba(meta.accent, 0.22);
    const cardBorderCol = hexToRgba(meta.accent, 0.20);
    const edgeCol = hexToRgba(meta.accent2, 0.26);

    return `
      html:root.dark, html:root.dark body, html:root.dark body[data-agy-theme],
      html:root, html:root body, html:root body[data-agy-theme],
      #root, #root > div {
        --background: ${unifiedBg} !important;
        --sidebar: ${unifiedBg} !important;
        --sidebar-secondary: ${cardHex} !important;
        --sidebar-muted: ${unifiedBg} !important;
        --sidebar-accent: ${hexToRgba(meta.accent, 0.14)} !important;
        --sidebar-border: ${borderCol} !important;
        --card: ${cardHex} !important;
        --card-border: ${cardBorderCol} !important;
        --card-edge: ${edgeCol} !important;
        --popover: ${cardHex} !important;
        --primary: ${meta.accent} !important;
        --ring: ${meta.accent} !important;
        --onyx-frame: ${unifiedBg} !important;
        --onyx-well: ${unifiedBg} !important;
        --onyx-base: ${unifiedBg} !important;
        --onyx-surface: ${unifiedBg} !important;
        --onyx-raised: ${cardHex} !important;
        --onyx-selected: ${hexToRgba(meta.accent, 0.16)} !important;
      }

      html, body {
        background-color: ${unifiedBg} !important;
        background-image: none !important;
      }

      aside, nav, header {
        background-color: transparent !important;
        background-image: none !important;
      }

      aside a, aside button {
        transition: background-color 0.2s ease, box-shadow 0.25s ease !important;
      }

      aside a:hover, aside button:hover {
        box-shadow: inset 2px 0 0 ${meta.accent}, 0 0 12px -6px ${hexToRgba(meta.accent, 0.45)} !important;
      }

      .surface-composer-card {
        backdrop-filter: blur(12px) saturate(135%) !important;
        border: 1px solid ${hexToRgba(meta.accent, 0.34)} !important;
        box-shadow: 0 10px 30px -12px rgba(0, 0, 0, 0.7), 0 0 20px -8px ${hexToRgba(meta.accent, 0.28)} !important;
        transition: border-color 0.25s ease, box-shadow 0.25s ease !important;
      }

      .surface-composer-card:focus-within {
        border-color: ${hexToRgba(meta.accent, 0.65)} !important;
        box-shadow: 0 10px 32px -10px rgba(0, 0, 0, 0.75), 0 0 26px -6px ${hexToRgba(meta.accent, 0.45)} !important;
      }

      [data-testid="user-input-step"] {
        background: transparent !important;
        border: none !important;
      }
    `;
  }

  let canvas = null;
  let ctx = null;
  let styleEl = null;
  let shadowHost = null;
  let shadowRoot = null;
  let panelOpen = false;
  let rafId = 0;
  let lastFrameTime = 0;
  let simTime = 0;
  let lastBorderMeasure = 0;
  let cachedFrame = null;
  const transparentShellEls = new Set();

  const stars = Array.from({ length: 115 }, (_, i) => ({
    x: (i * 0.6180339887) % 1,
    y: (i * 0.3819660113) % 1,
    r: 0.7 + (i % 5) * 0.34,
    vx: ((i % 5) - 2) * 0.000045,
    vy: -0.000035 - (i % 4) * 0.000025,
    phase: i * 1.13,
    sparkle: i % 9 === 0
  }));

  const particles = Array.from({ length: 46 }, (_, i) => ({
    x: (i * 0.754877) % 1,
    y: (i * 0.56984) % 1,
    r: 1.4 + (i % 4) * 0.85,
    vx: ((i % 7) - 3) * 0.0002,
    vy: -0.00013 - (i % 5) * 0.00008,
    phase: i * 0.7,
    hueShift: i % 2
  }));

  const wireframes = Array.from({ length: 4 }, (_, i) => ({
    cx: 0.28 + i * 0.18,
    cy: 0.24 + ((i * 0.29) % 0.52),
    radius: 75 + (i % 3) * 48,
    sides: i % 2 === 0 ? 6 : 5,
    angle: i * 0.9,
    rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.09 + i * 0.03)
  }));

  const accretion = Array.from({ length: 110 }, (_, i) => ({
    angle: (i / 110) * Math.PI * 2,
    dist: 48 + (i % 16) * 8.2,
    speed: (0.34 + (16 - (i % 16)) * 0.05) * (i % 2 === 0 ? 1 : 0.85),
    size: 1.0 + (i % 3) * 0.8,
    tilt: 0.36 + (i % 5) * 0.02,
    warm: i % 3 !== 0
  }));

  function isAgentWorking() {
    try {
      return Boolean(document.querySelector('[data-testid="input-cancel-button"]'));
    } catch {
      return false;
    }
  }

  function findMainFrameElement() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let best = null;
    let bestArea = 0;
    const all = document.querySelectorAll('div, main, section');
    for (let i = 0; i < all.length; i++) {
      const el = all[i];
      const r = el.getBoundingClientRect();
      if (r.left < 140 || r.left > vw * 0.55) continue;
      if (r.top < 24 || r.top > 90) continue;
      if (r.width < vw * 0.45 || r.height < vh * 0.65) continue;
      const st = window.getComputedStyle(el);
      const rad = parseFloat(st.borderTopLeftRadius) || 0;
      if (rad < 4) continue;
      const area = r.width * r.height;
      if (area > bestArea) {
        bestArea = area;
        best = { el, rect: r, radius: rad };
      }
    }
    return best;
  }

  function syncShellTransparency(frameEl) {
    if (!frameEl || prefs.theme === 'off') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const makeTransparent = (el) => {
      if (!el || el === document.body || el === document.documentElement) return;
      const tag = el.tagName;
      if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'A') return;
      el.style.setProperty('background-color', 'transparent', 'important');
      el.style.setProperty('background-image', 'none', 'important');
      transparentShellEls.add(el);
    };

    // Make main frame and its ancestor shell transparent up to body
    let cur = frameEl;
    while (cur && cur !== document.body) {
      makeTransparent(cur);
      cur = cur.parentElement;
    }

    // Also make top-level sidebar and topbar containers transparent so they match body's unifiedBg
    const candidates = document.querySelectorAll('aside, nav, header, #root > div, #root > div > div, #root > div > div > div');
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      if (el === canvas || el === shadowHost || shadowHost?.contains(el)) continue;
      const r = el.getBoundingClientRect();
      const isSidebarShell = r.left <= 6 && r.width >= 150 && r.width <= 420 && r.height >= vh * 0.6;
      const isTopbarShell = r.top <= 6 && r.height >= 28 && r.height <= 72 && r.width >= vw * 0.5;
      const isOuterWrapper = r.width >= vw * 0.9 && r.height >= vh * 0.9;
      if (isSidebarShell || isTopbarShell || isOuterWrapper) {
        makeTransparent(el);
      }
    }
  }

  function restoreShellTransparency() {
    for (const el of transparentShellEls) {
      try {
        el.style.removeProperty('background-color');
        el.style.removeProperty('background-image');
        el.style.removeProperty('border-color');
      } catch {}
    }
    transparentShellEls.clear();
  }

  function drawFourPointStar(x, y, size, color, alpha) {
    if (alpha <= 0.02) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = hexToRgba(color, alpha);
    ctx.beginPath();
    const inner = size * 0.22;
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(inner * 0.4, -inner * 0.4, size, 0);
    ctx.quadraticCurveTo(inner * 0.4, inner * 0.4, 0, size);
    ctx.quadraticCurveTo(-inner * 0.4, inner * 0.4, -size, 0);
    ctx.quadraticCurveTo(-inner * 0.4, -inner * 0.4, 0, -size);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawStarfield(w, h, t, c1, c2, alphaScale) {
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.x = (s.x + s.vx * prefs.speed + 1) % 1;
      s.y = (s.y + s.vy * prefs.speed + 1) % 1;
      const px = s.x * w;
      const py = s.y * h;
      const tw = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.7 + s.phase))) * alphaScale;

      if (s.sparkle) {
        drawFourPointStar(px, py, 3.4 + Math.sin(t * 2 + s.phase) * 1.1, i % 2 === 0 ? '#FFFFFF' : c1, tw * 0.85);
      } else {
        const col = i % 7 === 0 ? c1 : i % 11 === 0 ? c2 : '#E2E8F0';
        ctx.fillStyle = hexToRgba(col, tw * 0.72);
        ctx.beginPath();
        ctx.arc(px, py, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const cycle = t % 9.5;
    if (cycle < 1.1) {
      const prog = cycle / 1.1;
      const sx = w * (0.78 - prog * 0.22);
      const sy = h * (0.08 + prog * 0.14);
      const tx = sx + 75;
      const ty = sy - 46;
      const fade = Math.sin(prog * Math.PI) * 0.8 * alphaScale;
      const grad = ctx.createLinearGradient(sx, sy, tx, ty);
      grad.addColorStop(0, `rgba(255, 255, 255, ${fade.toFixed(3)})`);
      grad.addColorStop(0.4, hexToRgba(c1, fade * 0.6));
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
  }

  function sampleCurvedLPath(rect, radius) {
    const x0 = rect.left;
    const y0 = rect.top;
    const x1 = rect.right;
    const y1 = rect.bottom;
    const r = Math.max(20, Math.min(radius, 30));
    const pts = [];
    const step = 2.0;

    const vLen = Math.max(0, y1 - (y0 + r));
    const vSteps = Math.max(8, Math.floor(vLen / step));
    let sAcc = 0;
    for (let i = 0; i <= vSteps; i++) {
      const f = i / vSteps;
      pts.push({ x: x0, y: y1 - f * vLen, nx: 1, ny: 0, s: sAcc + f * vLen });
    }
    sAcc += vLen;

    const arcLen = (Math.PI / 2) * r;
    const aSteps = Math.max(16, Math.floor(arcLen / 1.5));
    const cx = x0 + r;
    const cy = y0 + r;
    for (let i = 1; i <= aSteps; i++) {
      const f = i / aSteps;
      const ang = Math.PI + f * (Math.PI / 2);
      pts.push({
        x: cx + Math.cos(ang) * r,
        y: cy + Math.sin(ang) * r,
        nx: -Math.cos(ang),
        ny: -Math.sin(ang),
        s: sAcc + f * arcLen
      });
    }
    sAcc += arcLen;

    const hLen = Math.max(0, x1 - (x0 + r));
    const hSteps = Math.max(8, Math.floor(hLen / step));
    for (let i = 1; i <= hSteps; i++) {
      const f = i / hSteps;
      pts.push({ x: x0 + r + f * hLen, y: y0, nx: 0, ny: 1, s: sAcc + f * hLen });
    }

    return { pts, totalLen: sAcc + hLen };
  }

  function strokeSmoothCurve(points) {
    if (points.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++) {
      const mx = (points[i].x + points[i + 1].x) * 0.5;
      const my = (points[i].y + points[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(points[i].x, points[i].y, mx, my);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }

  function drawBraidedWaveBorder(t, c1, c2, alphaScale) {
    if (!prefs.animatedBorder) {
      if (cachedFrame?.el) cachedFrame.el.style.removeProperty('border-color');
      return;
    }

    const now = performance.now();
    if (now - lastBorderMeasure > 450 || !cachedFrame) {
      lastBorderMeasure = now;
      const found = findMainFrameElement();
      if (found) {
        cachedFrame = found;
        found.el.style.setProperty('border-color', 'transparent', 'important');
        syncShellTransparency(found.el);
      }
    }
    if (!cachedFrame) return;

    const { pts, totalLen } = sampleCurvedLPath(cachedFrame.rect, cachedFrame.radius);
    if (pts.length < 4) return;

    // Gentle, graceful, wide S-wave frequencies so the curves flow smoothly without kinks
    const strands = [
      { freq: 0.015, speed: 1.4, phase: 0, amp: 7.0, color: c1, width: 1.5, alpha: 0.62 },
      { freq: 0.012, speed: -1.15, phase: 2.1, amp: 6.2, color: c2, width: 1.35, alpha: 0.52 },
      { freq: 0.019, speed: 0.95, phase: 4.2, amp: 4.4, color: '#FFFFFF', width: 1.0, alpha: 0.28 }
    ];

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (const st of strands) {
      const wavePts = new Array(pts.length);
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const wave = Math.sin(p.s * st.freq - t * st.speed + st.phase) * st.amp;
        wavePts[i] = { x: p.x + p.nx * wave, y: p.y + p.ny * wave };
      }
      ctx.strokeStyle = hexToRgba(st.color, st.alpha * alphaScale);
      ctx.lineWidth = st.width;
      strokeSmoothCurve(wavePts);
    }

    const starSpacing = 195;
    const travel = (t * 42) % starSpacing;
    for (let dist = travel; dist < totalLen; dist += starSpacing) {
      let p = pts[0];
      for (let i = 0; i < pts.length; i++) {
        if (pts[i].s >= dist) {
          p = pts[i];
          break;
        }
      }
      const st0 = strands[0];
      const wave = Math.sin(p.s * st0.freq - t * st0.speed + st0.phase) * st0.amp;
      const sx = p.x + p.nx * wave;
      const sy = p.y + p.ny * wave;
      const twinkle = 0.55 + 0.45 * Math.sin(t * 3.5 + dist * 0.05);
      drawFourPointStar(sx, sy, 4.8 * twinkle, '#FFFFFF', 0.88 * twinkle * alphaScale);
    }
    ctx.restore();
  }

  function drawAuroraRibbons(w, h, t, c1, c2, alphaScale) {
    const ribbons = 3;
    for (let r = 0; r < ribbons; r++) {
      ctx.beginPath();
      const baseY = h * (0.24 + r * 0.2);
      const amp = 34 + r * 16;
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= w; x += 26) {
        const nx = x / Math.max(w, 1);
        const y =
          baseY +
          Math.sin(nx * 4.2 + t * (0.45 + r * 0.12) + r * 1.3) * amp +
          Math.cos(nx * 7.5 - t * 0.3 + r) * (amp * 0.42);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, baseY - amp, w, baseY + amp * 2.1);
      grad.addColorStop(0, hexToRgba(r % 2 === 0 ? c1 : c2, 0.12 * alphaScale));
      grad.addColorStop(0.5, hexToRgba(r % 2 === 0 ? c2 : c1, 0.07 * alphaScale));
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }

  function drawWireframes(w, h, t, c1, c2, alphaScale) {
    ctx.save();
    ctx.lineWidth = 1.1;
    for (let i = 0; i < wireframes.length; i++) {
      const wf = wireframes[i];
      const px = wf.cx * w + Math.sin(t * 0.25 + i) * 20;
      const py = wf.cy * h + Math.cos(t * 0.22 + i) * 16;
      const ang = wf.angle + t * wf.rotSpeed;

      ctx.strokeStyle = hexToRgba(i % 2 === 0 ? c1 : c2, 0.18 * alphaScale);
      ctx.beginPath();
      for (let s = 0; s <= wf.sides; s++) {
        const a = ang + (s / wf.sides) * Math.PI * 2;
        const vx = px + Math.cos(a) * wf.radius;
        const vy = py + Math.sin(a) * wf.radius;
        if (s === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(i % 2 === 0 ? c2 : c1, 0.1 * alphaScale);
      ctx.beginPath();
      for (let s = 0; s < wf.sides; s++) {
        const a = ang + (s / wf.sides) * Math.PI * 2;
        const vx = px + Math.cos(a) * wf.radius;
        const vy = py + Math.sin(a) * wf.radius;
        const ix = px + Math.cos(a + 0.35) * (wf.radius * 0.52);
        const iy = py + Math.sin(a + 0.35) * (wf.radius * 0.52);
        ctx.moveTo(vx, vy);
        ctx.lineTo(ix, iy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBioluminescent(w, h, t, alphaScale) {
    for (const pt of particles) {
      pt.x = (pt.x + pt.vx * prefs.speed + 1) % 1;
      pt.y = (pt.y + pt.vy * prefs.speed + 1) % 1;
      const px = pt.x * w + Math.sin(t * 0.7 + pt.phase) * 12;
      const py = pt.y * h;
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.4 + pt.phase);
      const col = pt.hueShift === 0 ? '#00F5D4' : '#9B5DE5';

      const g = ctx.createRadialGradient(px, py, 0, px, py, pt.r * 7.5);
      g.addColorStop(0, hexToRgba(col, 0.55 * pulse * alphaScale));
      g.addColorStop(0.45, hexToRgba(col, 0.16 * pulse * alphaScale));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, pt.r * 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBlackHole(w, h, t, alphaScale) {
    const coreR = Math.min(w, h) * 0.08;
    const cx = w - coreR * 0.95;
    const cy = h * 0.28;
    const workingBoost = isAgentWorking() ? 2.1 : 1.0;

    const corona = ctx.createRadialGradient(cx, cy, coreR * 0.85, cx, cy, coreR * 3.5);
    corona.addColorStop(0, `rgba(255, 159, 28, ${(0.46 * alphaScale).toFixed(3)})`);
    corona.addColorStop(0.35, `rgba(255, 77, 109, ${(0.18 * alphaScale).toFixed(3)})`);
    corona.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR * 3.5, 0, Math.PI * 2);
    ctx.fill();

    for (const p of accretion) {
      const a = p.angle + t * p.speed * workingBoost;
      const rx = Math.cos(a) * (p.dist * (coreR / 56));
      const ry = Math.sin(a) * (p.dist * (coreR / 56)) * p.tilt;
      const rot = -0.35;
      const px = cx + rx * Math.cos(rot) - ry * Math.sin(rot);
      const py = cy + rx * Math.sin(rot) + ry * Math.cos(rot);
      const depthAlpha = (Math.sin(a) > 0 ? 0.9 : 0.38) * alphaScale;
      ctx.fillStyle = p.warm
        ? `rgba(255, 179, 71, ${depthAlpha.toFixed(3)})`
        : `rgba(255, 92, 138, ${depthAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = `rgba(255, 196, 107, ${(0.74 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
    ctx.stroke();
  }

  function renderFrame(now) {
    rafId = window.requestAnimationFrame(renderFrame);
    if (document.hidden || prefs.theme === 'off' || !canvas || !ctx) return;

    const minDelta = 1000 / prefs.fps;
    if (now - lastFrameTime < minDelta) return;
    const dt = Math.min(0.1, (now - (lastFrameTime || now)) / 1000);
    lastFrameTime = now;
    simTime += dt * prefs.speed;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(window.innerWidth);
    const h = Math.floor(window.innerHeight);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const intensity = Math.max(0.35, Math.min(1.25, 1.45 - prefs.opacity * 0.75 + 0.3));
    const meta = THEMES.find((t) => t.id === prefs.theme) || THEMES[0];

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    drawStarfield(w, h, simTime, meta.accent, meta.accent2, intensity);

    if (prefs.theme === 'bioluminescent-aurora') {
      drawAuroraRibbons(w, h, simTime, '#00F5D4', '#9B5DE5', intensity);
      drawWireframes(w, h, simTime, '#00F5D4', '#9B5DE5', intensity);
      drawBioluminescent(w, h, simTime, intensity);
    } else if (prefs.theme === 'blackhole-eclipse') {
      drawBlackHole(w, h, simTime, intensity);
    } else if (prefs.theme === 'aurora-wireframe') {
      drawAuroraRibbons(w, h, simTime * 0.75, '#38BDF8', '#818CF8', intensity * 0.9);
      drawWireframes(w, h, simTime * 0.7, '#38BDF8', '#818CF8', intensity * 0.75);
    }

    drawBraidedWaveBorder(simTime, meta.accent, meta.accent2, intensity);
  }

  function applyTheme() {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'local-theme-mod-style';
    }
    const head = document.head || document.documentElement;
    if (head.lastElementChild !== styleEl) {
      head.appendChild(styleEl);
    }
    styleEl.textContent = buildThemeCss(prefs);
    if (canvas) {
      canvas.style.display = prefs.theme === 'off' ? 'none' : 'block';
    }
    lastBorderMeasure = 0;
    if (prefs.theme === 'off') {
      restoreShellTransparency();
    } else if (!prefs.animatedBorder && cachedFrame?.el) {
      cachedFrame.el.style.removeProperty('border-color');
    }
    cachedFrame = null;
    renderPanel();
  }

  function renderPanel() {
    if (!shadowRoot) return;
    const panel = shadowRoot.querySelector('.panel');
    const pill = shadowRoot.querySelector('.pill');
    if (pill) {
      pill.style.display = prefs.showBadge ? 'inline-flex' : 'none';
    }
    if (!panel) return;
    panel.hidden = !panelOpen;
    const buttons = shadowRoot.querySelectorAll('[data-theme-id]');
    buttons.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.themeId === prefs.theme));
    });
    const opVal = shadowRoot.querySelector('#val-opacity');
    const spVal = shadowRoot.querySelector('#val-speed');
    const opRng = shadowRoot.querySelector('#rng-opacity');
    const spRng = shadowRoot.querySelector('#rng-speed');
    const borderBtn = shadowRoot.querySelector('#btn-border');
    const fpsBtn = shadowRoot.querySelector('#btn-fps');
    const saveBtn = shadowRoot.querySelector('#btn-save');
    const saveStatus = shadowRoot.querySelector('#save-status');
    const dirty = !prefsEqual(prefs, savedPrefs);

    if (opVal) opVal.textContent = `${Math.round(prefs.opacity * 100)}%`;
    if (spVal) spVal.textContent = `${prefs.speed.toFixed(1)}x`;
    if (opRng) opRng.value = String(prefs.opacity);
    if (spRng) spRng.value = String(prefs.speed);
    if (borderBtn) borderBtn.textContent = prefs.animatedBorder ? 'On' : 'Off';
    if (fpsBtn) fpsBtn.textContent = `${prefs.fps} FPS`;
    if (saveStatus) {
      if (saveFeedbackState === 'saved' && !dirty) {
        saveStatus.textContent = 'Saved as default';
        saveStatus.dataset.state = 'saved';
      } else if (saveFeedbackState === 'error') {
        saveStatus.textContent = 'Save failed';
        saveStatus.dataset.state = 'error';
      } else if (dirty) {
        saveStatus.textContent = 'Preview (unsaved)';
        saveStatus.dataset.state = 'dirty';
      } else {
        saveStatus.textContent = 'Default saved';
        saveStatus.dataset.state = 'clean';
      }
    }
    if (saveBtn) {
      saveBtn.disabled = !dirty && saveFeedbackState !== 'error';
      saveBtn.textContent = saveFeedbackState === 'saved' && !dirty ? 'Saved' : 'Save Theme';
    }
  }

  function mountUi() {
    if (!document.body || canvas) return;

    // zIndex: 99990 puts screen-blended canvas above sidebar/topbar stacking contexts so waves & stars are never clipped
    canvas = document.createElement('canvas');
    canvas.id = 'local-theme-mod-canvas';
    Object.assign(canvas.style, {
      position: 'fixed',
      inset: '0',
      width: '100vw',
      height: '100vh',
      pointerEvents: 'none',
      zIndex: '99990',
      mixBlendMode: 'screen'
    });
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');

    shadowHost = document.createElement('div');
    shadowHost.id = 'local-theme-mod-ui';
    Object.assign(shadowHost.style, {
      position: 'fixed',
      right: '14px',
      bottom: '14px',
      zIndex: '99999',
      fontFamily: 'system-ui, -apple-system, sans-serif'
    });
    shadowRoot = shadowHost.attachShadow({ mode: 'open' });

    const themeCards = THEMES.map(
      (t) => `
      <button class="card" type="button" data-theme-id="${t.id}" aria-pressed="${t.id === prefs.theme}">
        <span class="dot" style="background: linear-gradient(135deg, ${t.accent}, ${t.accent2})"></span>
        <span class="meta">
          <span class="title">${t.name}</span>
          <span class="sub">${t.subtitle}</span>
        </span>
      </button>`
    ).join('');

    shadowRoot.innerHTML = `
      <style>
        .pill {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 5px 10px; border-radius: 999px;
          background: rgba(15, 23, 42, 0.78); color: #E2E8F0;
          border: 1px solid rgba(148, 163, 184, 0.28);
          font-size: 11px; cursor: pointer; backdrop-filter: blur(8px);
        }
        .pill:hover { border-color: rgba(148, 163, 184, 0.6); }
        .panel {
          position: absolute; right: 0; bottom: 36px; width: 296px;
          background: rgba(12, 17, 29, 0.94); color: #E2E8F0;
          border: 1px solid rgba(148, 163, 184, 0.26); border-radius: 12px;
          padding: 12px; box-shadow: 0 18px 40px rgba(0, 0, 0, 0.6);
          backdrop-filter: blur(14px);
        }
        .head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 12px; font-weight: 600; }
        .hint { font-size: 10px; color: #94A3B8; font-weight: 400; }
        .cards { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }
        .card {
          display: flex; align-items: center; gap: 9px; width: 100%; text-align: left;
          padding: 7px 9px; border-radius: 8px; cursor: pointer;
          background: rgba(30, 41, 59, 0.45); color: #E2E8F0;
          border: 1px solid rgba(148, 163, 184, 0.16);
        }
        .card[aria-pressed="true"] {
          border-color: #38BDF8; background: rgba(56, 189, 248, 0.14);
        }
        .dot { width: 14px; height: 14px; border-radius: 50%; flex-shrink: 0; }
        .meta { display: flex; flex-direction: column; }
        .title { font-size: 12px; font-weight: 600; }
        .sub { font-size: 10px; color: #94A3B8; }
        .row { display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px; font-size: 11px; }
        .row-top { display: flex; justify-content: space-between; color: #CBD5E1; }
        input[type="range"] { width: 100%; accent-color: #38BDF8; }
        .toggle-row { display: flex; justify-content: space-between; align-items: center; font-size: 11px; margin-top: 6px; }
        .fps-btn {
          background: rgba(30, 41, 59, 0.7); color: #CBD5E1; border: 1px solid rgba(148, 163, 184, 0.25);
          border-radius: 6px; padding: 3px 8px; font-size: 11px; cursor: pointer;
        }
        .save-row {
          display: flex; justify-content: space-between; align-items: center; gap: 8px;
          margin-top: 10px; padding-top: 10px; border-top: 1px solid rgba(148, 163, 184, 0.16);
        }
        .save-status { font-size: 10px; color: #94A3B8; }
        .save-status[data-state="dirty"] { color: #FBBF24; }
        .save-status[data-state="saved"] { color: #34D399; }
        .save-status[data-state="error"] { color: #F87171; }
        .save-btn {
          background: #38BDF8; color: #0F172A; border: none; font-weight: 600;
          border-radius: 6px; padding: 5px 10px; font-size: 11px; cursor: pointer;
        }
        .save-btn:hover:not(:disabled) { background: #7DD3FC; }
        .save-btn:disabled {
          background: rgba(30, 41, 59, 0.7); color: #64748B; cursor: default;
          border: 1px solid rgba(148, 163, 184, 0.18);
        }
      </style>
      <div class="panel" hidden>
        <div class="head">
          <span>Local Themes</span>
          <span class="hint">Ctrl+Alt+T</span>
        </div>
        <div class="cards">${themeCards}</div>
        <div class="row">
          <div class="row-top"><span>Animation Dimming</span><span id="val-opacity"></span></div>
          <input id="rng-opacity" type="range" min="0.35" max="1.00" step="0.05" value="${prefs.opacity}" />
        </div>
        <div class="row">
          <div class="row-top"><span>Animation Speed</span><span id="val-speed"></span></div>
          <input id="rng-speed" type="range" min="0.2" max="1.5" step="0.1" value="${prefs.speed}" />
        </div>
        <div class="toggle-row">
          <span>Animated Wave Border</span>
          <button class="fps-btn" id="btn-border" type="button">${prefs.animatedBorder ? 'On' : 'Off'}</button>
        </div>
        <div class="toggle-row">
          <span>FPS Cap</span>
          <button class="fps-btn" id="btn-fps" type="button">${prefs.fps} FPS</button>
        </div>
        <div class="save-row">
          <span class="save-status" id="save-status" data-state="clean">Default saved</span>
          <button class="save-btn" id="btn-save" type="button" disabled>Save Theme</button>
        </div>
      </div>
      <button class="pill" type="button" title="Toggle Local Themes (Ctrl+Alt+T)">Themes</button>
    `;

    shadowRoot.querySelector('.pill').addEventListener('click', () => {
      panelOpen = !panelOpen;
      renderPanel();
    });
    shadowRoot.querySelectorAll('[data-theme-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        prefs.theme = btn.dataset.themeId;
        applyTheme();
      });
    });
    shadowRoot.querySelector('#rng-opacity').addEventListener('input', (e) => {
      prefs.opacity = Number(e.target.value);
      applyTheme();
    });
    shadowRoot.querySelector('#rng-speed').addEventListener('input', (e) => {
      prefs.speed = Number(e.target.value);
      renderPanel();
    });
    shadowRoot.querySelector('#btn-border').addEventListener('click', () => {
      prefs.animatedBorder = !prefs.animatedBorder;
      applyTheme();
    });
    shadowRoot.querySelector('#btn-fps').addEventListener('click', () => {
      const order = [24, 30, 60];
      prefs.fps = order[(order.indexOf(prefs.fps) + 1) % order.length];
      renderPanel();
    });
    shadowRoot.querySelector('#btn-save').addEventListener('click', () => {
      savePrefs();
    });

    document.body.appendChild(shadowHost);
    window.addEventListener('resize', () => {
      lastBorderMeasure = 0;
      cachedFrame = null;
    });
    applyTheme();
    if (!rafId) rafId = window.requestAnimationFrame(renderFrame);
  }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.altKey && (e.key === 't' || e.key === 'T')) {
      e.preventDefault();
      panelOpen = !panelOpen;
      renderPanel();
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountUi, { once: true });
  } else {
    mountUi();
  }
})();
// END LOCAL THEME MOD
