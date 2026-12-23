import { useEffect, useRef } from 'react';

const VS = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FS = `
precision mediump float;
uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_mouse;
uniform float u_dark;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.02 + vec2(17.3, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 res = max(u_resolution, vec2(1.0));
  vec2 uv = gl_FragCoord.xy / res;
  float aspect = res.x / res.y;
  vec2 p = vec2(uv.x * aspect, uv.y) * 1.15;

  vec2 m = (u_mouse / res - 0.5) * 0.20;
  float t = u_time * 0.035;

  // Domain-warped currents so the sheet breathes without AI glow blobs.
  vec2 q = vec2(
    fbm(p + vec2(t * 0.65, t * 0.40) + m),
    fbm(p + vec2(5.2, 1.3) - vec2(t * 0.50, -t * 0.55) - m * 0.65)
  );
  vec2 r = vec2(
    fbm(p + 1.75 * q + vec2(1.7, 9.2) + t * 0.22),
    fbm(p + 1.75 * q + vec2(8.3, 2.8) - t * 0.18)
  );
  float field = clamp(fbm(p + 1.35 * r), 0.0, 1.0);

  // Contour bleed: soft editorial wash along the folded noise band.
  float band = exp(-pow((field - 0.52) * 5.2, 2.0));

  // LIGHT MODE: warm rag stock + subtle amber marker echo (no muddy brown, no whiteout).
  vec3 l_base  = vec3(0.835, 0.805, 0.758); // warm cotton shadow
  vec3 l_mid   = vec3(0.928, 0.912, 0.885); // OPAI paper ground
  vec3 l_high  = vec3(0.978, 0.972, 0.960); // soft lift
  vec3 l_bleed = vec3(0.965, 0.855, 0.685); // echoes the "personal" highlight

  vec3 lightCol = mix(l_base, l_mid, smoothstep(0.22, 0.54, field));
  lightCol = mix(lightCol, l_high, smoothstep(0.54, 0.86, field));
  lightCol = mix(lightCol, l_bleed, band * 0.26);

  // DARK MODE: charcoal-espresso stock + muted amber-ochre contour bleed.
  vec3 d_base  = vec3(0.052, 0.050, 0.048); // deep ink ground
  vec3 d_mid   = vec3(0.105, 0.100, 0.094); // warm charcoal sheet
  vec3 d_high  = vec3(0.165, 0.155, 0.142); // lifted graphite
  vec3 d_bleed = vec3(0.320, 0.225, 0.125); // muted amber-gold bleed

  vec3 darkCol = mix(d_base, d_mid, smoothstep(0.22, 0.54, field));
  darkCol = mix(darkCol, d_high, smoothstep(0.54, 0.86, field));
  darkCol = mix(darkCol, d_bleed, band * 0.24);

  vec3 col = mix(lightCol, darkCol, u_dark);

  // Crisp dry tooth so it reads like print stock, not flat CSS.
  float tooth = (hash21(gl_FragCoord.xy * 1.1) - 0.5) * mix(0.032, 0.024, u_dark);
  gl_FragColor = vec4(clamp(col + tooth, 0.0, 1.0), 1.0);
}
`;

const detectDark = () =>
  document.documentElement.classList.contains('dark') ||
  document.documentElement.getAttribute('data-theme') === 'dark' ||
  window.matchMedia('(prefers-color-scheme: dark)').matches;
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
    const style = document.createElement('style');
    style.setAttribute('data-shader-bg', '');
    style.textContent =
      'html{background:#EDE9E0;}html.dark,html[data-theme="dark"]{background:#0D0C0B;}@media(prefers-color-scheme:dark){html{background:#0D0C0B;}}body,#root{background:transparent !important;}';
    document.head.appendChild(style);

    const canvas = ref.current;
    if (!canvas) return () => style.remove();

    let raf = 0;
    let running = false;
    let program = null;
    let uTime = null;
    let uRes = null;
    let uMouse = null;
    let uDark = null;
    let w = 1;
    let h = 1;
    let lost = false;
    let darkTarget = detectDark() ? 1 : 0;
    let darkVal = darkTarget;

    const SCALE = 0.5;
    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const gl = canvas.getContext('webgl', {
      antialias: false,
      alpha: false,
      powerPreference: 'default',
      preserveDrawingBuffer: true,
    });
    if (!gl) return () => style.remove();
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const compile = (type, src) => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.warn('ShaderBackground compile error:', gl.getShaderInfoLog(s), 'glError:', gl.getError());
        gl.deleteShader(s);
        return null;
      }
      return s;
    };

    const initPipeline = () => {
      const vs = compile(gl.VERTEX_SHADER, VS);
      const fs = compile(gl.FRAGMENT_SHADER, FS);
      if (!vs || !fs) return false;

      const prog = gl.createProgram();
      if (!prog) return false;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.warn('ShaderBackground link error:', gl.getProgramInfoLog(prog), 'glError:', gl.getError());
        return false;
      }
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

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

      gl.useProgram(prog);
      const pos = gl.getAttribLocation(prog, 'a_position');
      gl.enableVertexAttribArray(pos);
      gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

      program = prog;
      uTime = gl.getUniformLocation(prog, 'u_time');
      uRes = gl.getUniformLocation(prog, 'u_resolution');
      uMouse = gl.getUniformLocation(prog, 'u_mouse');
      uDark = gl.getUniformLocation(prog, 'u_dark');
      return true;
    };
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

    const size = () => {
      w = Math.max(2, Math.round(window.innerWidth * SCALE));
      h = Math.max(2, Math.round(window.innerHeight * SCALE));
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    };

    const draw = (ms) => {
      if (lost || !program || gl.isContextLost()) return;
      mouse.x += (mouse.tx - mouse.x) * 0.03;
      mouse.y += (mouse.ty - mouse.y) * 0.03;
      darkVal += (darkTarget - darkVal) * 0.08;
      gl.useProgram(program);
      gl.uniform1f(uTime, ms * 0.001);
      gl.uniform2f(uRes, w, h);
      gl.uniform2f(uMouse, mouse.x * w, mouse.y * h);
      gl.uniform1f(uDark, darkVal);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const loop = (ms) => {
      draw(ms);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (!running && !lost) {
        running = true;
        raf = requestAnimationFrame(loop);
      }
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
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

    const syncTheme = () => {
      darkTarget = detectDark() ? 1 : 0;
      if (!running) draw(performance.now());
    };

    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    });

    const onContextLost = (e) => {
      e.preventDefault();
      lost = true;
      stop();
    };
    const onContextRestored = () => {
      lost = false;
      size();
      if (initPipeline()) {
        if (reduce) draw(4000);
        else start();
      }
    };
    const onMove = (e) => {
      mouse.tx = e.clientX / window.innerWidth;
      mouse.ty = 1 - e.clientY / window.innerHeight;
    };
    const onResize = () => {
      size();
      if (!running) draw(performance.now());
    };
    const onVis = () => {
      if (document.hidden) stop();
      else if (!reduce) start();
    };

    canvas.addEventListener('webglcontextlost', onContextLost, false);
    canvas.addEventListener('webglcontextrestored', onContextRestored, false);
    mq.addEventListener('change', syncTheme);
    window.addEventListener('resize', onResize);
    window.addEventListener('mousemove', onMove, { passive: true });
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

    size();
    if (initPipeline()) {
      if (reduce) draw(4000);
      else start();
    }


    return () => {
      stop();
      observer.disconnect();
      mq.removeEventListener('change', syncTheme);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMove);
      running = false;
      cancelAnimationFrame(raf);
      mo.disconnect();
      mq?.removeEventListener?.('change', onTheme);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
      style.remove();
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
        width: '100vw',
        height: '100vh',
        display: 'block',
        zIndex: -1,
        pointerEvents: 'none',
      }}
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