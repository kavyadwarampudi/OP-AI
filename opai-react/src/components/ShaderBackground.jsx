import { useEffect, useRef } from 'react';

const CONFIG = {
  waveCount: 7,
  steps: 180,
  // Broad editorial sweeps (1.05–1.35 reads as sheets; >1.7 reads as ripples)
  baseFreq: 1.18,
  secondaryWeight: 0.14,
  ampScale: 0.92,
  // Gentle vertical tilt so curves stay open behind hero text
  slopeScale: 0.68,
  // Motion & pointer (raise timeScale for faster waves, lower it for slower)
  timeScale: 0.0012,
  pointerDrift: 0.01,
};

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixRgb(c1, c2, t, alpha) {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

export default function ShaderBackground({ className = '', style }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const root = document.documentElement;
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const getDark = () => {
      const theme = root.dataset.theme;
      if (theme === 'dark') return true;
      if (theme === 'light') return false;
      if (root.classList.contains('dark')) return true;
      return Boolean(mq?.matches);
    };

    let dark = getDark();
    let width = 0;
    let height = 0;
    let dpr = 1;

    const ptr = { x: 0.5, y: 0.5 };
    const ptrT = { x: 0.5, y: 0.5 };
    const onMove = (e) => {
      ptrT.x = e.clientX / Math.max(window.innerWidth, 1);
      ptrT.y = e.clientY / Math.max(window.innerHeight, 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    // Freezes the waves for visitors who turn animations off
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now();
    let raf = 0;
    let running = true;

    const LIGHT_CREAM = [251, 247, 243];
    const LIGHT_BLUSH = [232, 208, 192];
    const LIGHT_STROKE = [192, 158, 138];

    const DARK_BASE = [31, 24, 26];
    const DARK_WARM = [45, 34, 36];
    const DARK_STROKE = [204, 158, 140];

    const buildWaves = (count, isDark) =>
      Array.from({ length: count }, (_, i) => {
        const t = i / Math.max(count - 1, 1);
        const env = Math.sin(t * Math.PI);
        const dir = i % 2 === 0 ? 1 : -1;
        const strokeAlpha = isDark ? 0.11 + env * 0.06 : 0.3 + env * 0.22;

        return {
          base: 0.19 + t * 0.77,
          slope: dir * (0.045 + env * 0.055) * CONFIG.slopeScale,
          amp: (0.052 + env * 0.048) * CONFIG.ampScale,
          freq: CONFIG.baseFreq + ((i % 3) - 1) * 0.09,
          phase: i * 0.95,
          speed: 0.13 + (i % 3) * 0.018,
          stroke: isDark
            ? mixRgb(DARK_STROKE, DARK_WARM, t * 0.3, strokeAlpha)
            : mixRgb(LIGHT_STROKE, LIGHT_BLUSH, t * 0.25, strokeAlpha),
        };
      });

    const LIGHT_WAVES = buildWaves(CONFIG.waveCount, false);
    const DARK_WAVES = buildWaves(CONFIG.waveCount, true);

    const sampleWave = (w, u, t, driftX, driftY) => {
      const centered = u - 0.5;
      // Soften right-side convergence slightly while preserving the sweep
      const rightEase = 1 - Math.pow(Math.max(u - 0.55, 0) / 0.45, 2) * 0.22;
      const primary = Math.sin(u * Math.PI * w.freq + t * w.speed + w.phase);
      const secondary = Math.sin(u * Math.PI * (w.freq * 1.25) - t * w.speed * 0.5 + w.phase * 1.15);
      const y =
        w.base +
        centered * w.slope * rightEase +
        (primary + secondary * CONFIG.secondaryWeight) * w.amp * rightEase +
        driftY * CONFIG.pointerDrift +
        driftX * (CONFIG.pointerDrift * 1.2) * centered;
      return y * height;
    };

    const draw = (now) => {
      if (!running) return;
      ptr.x += (ptrT.x - ptr.x) * 0.025;
      ptr.y += (ptrT.y - ptr.y) * 0.025;
      const driftX = ptr.x - 0.5;
      const driftY = ptr.y - 0.5;
      const t = still ? 1.4 : (now - t0) * CONFIG.timeScale;

      const bg = ctx.createLinearGradient(0, 0, width, height);
      if (dark) {
        bg.addColorStop(0, '#151112');
        bg.addColorStop(0.55, '#1b1517');
        bg.addColorStop(1, '#141012');
      } else {
        bg.addColorStop(0, '#fcfaf7');
        bg.addColorStop(0.58, '#f8f2ec');
        bg.addColorStop(1, '#f3e8e0');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const waves = dark ? DARK_WAVES : LIGHT_WAVES;
      const steps = CONFIG.steps;

      const curves = waves.map((w) => {
        const arr = new Float32Array(steps + 1);
        for (let k = 0; k <= steps; k++) {
          arr[k] = sampleWave(w, k / steps, t, driftX, driftY);
        }
        return arr;
      });

      for (let i = 0; i < curves.length - 1; i++) {
        const top = curves[i];
        const bot = curves[i + 1];
        const bandT = i / Math.max(curves.length - 2, 1);
        const waveMix = Math.sin(bandT * Math.PI) * 0.72 + bandT * 0.28;

        ctx.beginPath();
        for (let k = 0; k <= steps; k++) {
          const x = (k / steps) * width;
          if (k === 0) ctx.moveTo(x, top[k]);
          else ctx.lineTo(x, top[k]);
        }
        for (let k = steps; k >= 0; k--) {
          const x = (k / steps) * width;
          ctx.lineTo(x, bot[k]);
        }
        ctx.closePath();

        ctx.fillStyle = dark
          ? mixRgb(DARK_BASE, DARK_WARM, waveMix, 0.24)
          : mixRgb(LIGHT_CREAM, LIGHT_BLUSH, waveMix, 0.4);
        ctx.fill();
      }

      for (let i = 0; i < curves.length; i++) {
        const arr = curves[i];
        ctx.beginPath();
        for (let k = 0; k <= steps; k++) {
          const x = (k / steps) * width;
          if (k === 0) ctx.moveTo(x, arr[k]);
          else ctx.lineTo(x, arr[k]);
        }
        ctx.strokeStyle = waves[i].stroke;
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }

      if (!still) raf = requestAnimationFrame(draw);
    };

    // With animation off there is no loop, so redraw after a resize or theme change
    const redrawIfStill = () => {
      if (still) draw(performance.now());
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      redrawIfStill();
    };
    window.addEventListener('resize', resize);
    resize();

    const onTheme = () => {
      dark = getDark();
      redrawIfStill();
    };
    const mo = new MutationObserver(onTheme);
    mo.observe(root, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    mq?.addEventListener?.('change', onTheme);

    if (!still) {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    }

    const onVis = () => {
      if (still) return;
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!running) {
        running = true;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(draw);
      }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      mo.disconnect();
      mq?.removeEventListener?.('change', onTheme);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      className={className}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        display: 'block',
        zIndex: -1,
        pointerEvents: 'none',
        ...style,
      }}
    />
  );
}