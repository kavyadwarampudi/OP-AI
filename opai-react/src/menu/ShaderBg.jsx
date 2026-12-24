import { useEffect, useRef } from 'react';

/* Living background: a WebGL shader of slow silk-like colour folds that glow toward the cursor / finger.
   Follows the site theme (html[data-theme]). Falls back to the CSS gradient in menu.css when WebGL is
   unavailable, and holds a still frame for people who prefer reduced motion. */
const VERT = 'attribute vec2 a_pos;varying vec2 v_uv;void main(){v_uv=a_pos*.5+.5;gl_Position=vec4(a_pos,0.,1.);}';

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform float u_time;uniform vec2 u_res;uniform vec2 u_pointer;uniform float u_dark;uniform float u_boost;
/* OPAI ribbons: thin light strands that drift and lift toward the pointer */
void main(){
  vec2 uv=v_uv;float x=uv.x*u_res.x/max(u_res.y,1.),s=u_time*mix(.14,.42,u_boost);
  vec3 col=mix(vec3(.976,.966,.950),vec3(.075,.062,.058),u_dark);
  float dx=uv.x-u_pointer.x;float lift=.09*exp(-12.*dx*dx)*(u_pointer.y-.3);
  for(int i=0;i<9;i++){float k=float(i);
    float on=i<5?1.:u_boost;
    float q=abs(uv.y-(.08+k*.045+lift+.085*(1.+.6*u_boost)*sin(x*1.5+s+k*.75)+.04*sin(x*3.1-s*1.4+k*1.9)));
    vec3 c=mix(vec3(.95,.55,.30),vec3(.45,.38,.92),clamp(uv.x+.12*sin(s+k),0.,1.));
    col=mix(col,c,((1.-smoothstep(0.,.005,q))*.34+exp(-q*20.)*.085*(1.+.8*u_boost))*on);
    float px=fract(u_time*(.05+k*.008)+k*.137)*u_res.x/max(u_res.y,1.);
    col=mix(col,c,u_boost*on*exp(-q*130.)*exp(-abs(x-px)*14.));}
  col=mix(col,vec3(.30,.68,.64),exp(-3.2*length((uv-vec2(.92,1.02))*vec2(1.4,1.)))*.20);
  gl_FragColor=vec4(col,1.);
}`;

export default function ShaderBg({ boost = false }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return undefined; // CSS fallback stays visible

    const build = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = build(gl.VERTEX_SHADER, VERT);
    const fs = build(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return undefined;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return undefined;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    const U = (n) => gl.getUniformLocation(prog, n);
    const uTime = U('u_time'), uRes = U('u_res'), uPtr = U('u_pointer'), uDark = U('u_dark');
    gl.uniform1f(U('u_boost'), boost ? 1 : 0);

    const root = document.documentElement;
    const isDark = () => (root.dataset.theme !== 'light' ? 1 : 0);
    let dark = isDark(), darkTarget = dark;
    const mo = new MutationObserver(() => { darkTarget = isDark(); });
    mo.observe(root, { attributes: true, attributeFilter: ['data-theme'] });

    const ptr = { x: 0.38, y: 0.52 }, ptrT = { x: 0.38, y: 0.52 };
    const onMove = (e) => {
      ptrT.x = e.clientX / Math.max(window.innerWidth, 1);
      ptrT.y = 1 - e.clientY / Math.max(window.innerHeight, 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    /* The colours are soft, so a modest pixel ratio looks identical and keeps phones cool. */
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const w = Math.floor(window.innerWidth * dpr), h = Math.floor(window.innerHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    };
    window.addEventListener('resize', resize);
    resize();

    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now();
    let raf = 0, running = true;
    const frame = (now) => {
      if (!running) return;
      ptr.x += (ptrT.x - ptr.x) * 0.08;
      ptr.y += (ptrT.y - ptr.y) * 0.08;
      dark += (darkTarget - dark) * 0.08;
      gl.uniform1f(uTime, still ? 3.0 : (now - t0) * 0.001);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform2f(uPtr, ptr.x, ptr.y);
      gl.uniform1f(uDark, dark);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    /* Stop drawing while the tab is hidden (saves battery on phones). */
    const onVis = () => {
      if (document.hidden) { running = false; cancelAnimationFrame(raf); }
      else if (!running) { running = true; raf = requestAnimationFrame(frame); }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      mo.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [boost]);

  return <canvas ref={ref} className="menu-shader" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} />;
}
