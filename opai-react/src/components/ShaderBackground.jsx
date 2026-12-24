import { useEffect, useRef } from 'react';

const VS = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FS = `
precision highp float;
uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_mouse;
uniform float u_dark;
uniform float u_scroll;
uniform float u_k;

mat2 rot(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }

// One tilted orbit with a glowing point travelling around it.
void orbit(inout vec3 col, vec2 c, vec2 ab, float tilt, float ph, vec3 line, vec3 glow, float strength) {
  vec2 q = rot(-tilt) * (gl_FragCoord.xy - c);
  float l = length(q / ab);
  float d = abs(l - 1.0) * l / max(length(q / (ab * ab)), 0.00001);
  float ring = 1.0 - smoothstep(0.5 * u_k, 1.8 * u_k, d);
  float behind = mod(ph - atan(q.y / ab.y, q.x / ab.x), 6.28318);
  col = mix(col, line, ring * strength);
  col = mix(col, glow, ring * exp(-behind * 2.2));
  float r = length(gl_FragCoord.xy - (c + rot(tilt) * (ab * vec2(cos(ph), sin(ph))))) / u_k;
  col = mix(col, glow, exp(-r * r / 260.0) * 0.85);
  col = mix(col, vec3(1.0, 0.98, 0.92), 1.0 - smoothstep(3.5, 7.0, r));
}

void main() {
  vec2 res = max(u_resolution, vec2(1.0));
  vec2 uv = gl_FragCoord.xy / res;
  float t = u_time;

  vec3 base = mix(vec3(0.992, 0.949, 0.894), vec3(0.060, 0.051, 0.043), u_dark);
  vec3 sheet = mix(vec3(0.973, 0.866, 0.737), vec3(0.150, 0.108, 0.070), u_dark);
  vec3 col = base;

  // Soft layered sheets that drift slowly.
  for (int i = 0; i < 3; i++) {
    float n = float(i);
    float edge = 0.80 - n * 0.31 + 0.09 * sin(uv.x * (3.1 + n) + t * 0.10 + n * 2.1);
    float y = uv.y - edge;
    col = mix(col, sheet, smoothstep(-0.002, 0.002, y) * exp(-y * 4.5) * 0.65);
    col = mix(col, mix(vec3(1.0), sheet, u_dark), exp(-y * y * 9000.0) * 0.35);
  }

  vec2 m = (u_mouse / res - 0.5) * 14.0 * u_k;
  vec2 c = vec2(res.x * 0.5, res.y - 340.0 * u_k + u_scroll) + m;
  float a = max(res.x * 0.43, 330.0 * u_k);
  vec3 line = mix(vec3(0.83, 0.62, 0.39), vec3(0.52, 0.37, 0.21), u_dark);
  vec3 glow = vec3(1.0, 0.72, 0.34);

  orbit(col, c, vec2(a, a * 0.30), 0.17, t * 0.32, line, glow, 0.75);
  orbit(col, c, vec2(a * 1.08, a * 0.38), 0.13, t * 0.21 + 2.4, line, glow, 0.45);
  orbit(col, c, vec2(a * 0.93, a * 0.24), 0.22, t * 0.43 + 4.3, line, glow, 0.30);

  gl_FragColor = vec4(col, 1.0);
}
`;

const detectDark = () =>
  document.documentElement.classList.contains('dark') ||
  document.documentElement.getAttribute('data-theme') === 'dark' ||
  window.matchMedia('(prefers-color-scheme: dark)').matches;

export default function ShaderBackground() {
  const ref = useRef(null);

  useEffect(() => {
    const style = document.createElement('style');
    style.setAttribute('data-shader-bg', '');
    style.textContent =
      'html{background:#FDF2E4;}html.dark,html[data-theme="dark"]{background:#0D0C0B;}@media(prefers-color-scheme:dark){html{background:#0D0C0B;}}body,#root{background:transparent !important;}';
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
    let uScroll = null;
    let uK = null;
    let w = 1;
    let h = 1;
    let lost = false;
    let darkTarget = detectDark() ? 1 : 0;
    let darkVal = darkTarget;

    const SCALE = Math.min(window.devicePixelRatio || 1, 1.25);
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
      uScroll = gl.getUniformLocation(prog, 'u_scroll');
      uK = gl.getUniformLocation(prog, 'u_k');
      return true;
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
      gl.uniform1f(uScroll, window.scrollY * SCALE);
      gl.uniform1f(uK, SCALE);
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
      document.removeEventListener('visibilitychange', onVis);
      style.remove();
    };
  }, []);

  return (
    <canvas
      ref={ref}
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
    />
  );
}