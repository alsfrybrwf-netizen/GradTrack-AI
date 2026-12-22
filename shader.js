/**
 * GradTrack WebGL / GLSL Shader Engine
 * يدير:
 * 1) خلفية تفاعلية ذكية تستجيب لحركة المؤشر ونسبة إنجاز المشروع (u_progress)
 * 2) مختبر معاينة Shader مدمج بـ 3 أنماط GLSL قابلة للتحكم المباشر
 */

const VERTEX_SHADER_SRC = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const SHADER_PRESETS = {
  aurora: {
    name: "موجات الشبكة العصبية (Neural Aurora)",
    fragment: `precision mediump float;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_progress;
uniform float u_speed;
uniform float u_intensity;

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);
  vec2 m = (u_mouse - 0.5) * 0.7;
  float t = u_time * (0.45 * u_speed);

  float w1 = sin(uv.x * 3.8 + t + m.x * 2.6) * cos(uv.y * 3.1 - t * 0.75 + m.y * 2.2);
  float w2 = sin(uv.x * 7.2 - t * 1.1) * 0.35;
  float ribbon = 0.065 / (abs(uv.y + w1 * 0.28 + w2 * 0.14) + 0.075);

  vec3 lowCol = vec3(0.95, 0.25, 0.42);
  vec3 midCol = vec3(0.12, 0.65, 0.98);
  vec3 highCol = vec3(0.08, 0.88, 0.62);
  vec3 accent = u_progress < 0.5
    ? mix(lowCol, midCol, u_progress * 2.0)
    : mix(midCol, highCol, (u_progress - 0.5) * 2.0);

  vec3 bg = vec3(0.03, 0.05, 0.11);
  vec3 col = bg + accent * ribbon * (0.48 * u_intensity);
  col += vec3(0.18, 0.10, 0.35) * (0.25 + 0.25 * sin(uv.x * 2.0 - t));
  gl_FragColor = vec4(col, 1.0);
}`
  },
  plasma: {
    name: "بلازما الطاقة الكمّية (Quantum Plasma)",
    fragment: `precision mediump float;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_progress;
uniform float u_speed;
uniform float u_intensity;

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution.xy;
  vec2 p = uv * 2.0 - 1.0;
  p.x *= u_resolution.x / max(u_resolution.y, 1.0);
  float t = u_time * 0.8 * u_speed;

  float v = sin(p.x * 4.5 + t);
  v += sin((p.y * 4.5 + t) * 0.85);
  v += sin((p.x * 3.2 + p.y * 3.2 + t) * 0.9);
  vec2 c = p + vec2(sin(t * 0.5), cos(t * 0.6)) * 0.6 - (u_mouse - 0.5);
  v += sin(length(c) * 7.0 - t * 1.4);

  vec3 col = vec3(
    0.5 + 0.5 * sin(v + 0.0 + u_progress * 2.0),
    0.5 + 0.5 * sin(v + 2.1),
    0.5 + 0.5 * sin(v + 4.2)
  );
  col = mix(vec3(0.04, 0.07, 0.14), col, 0.52 * u_intensity);
  gl_FragColor = vec4(col, 1.0);
}`
  },
  cybergrid: {
    name: "تضاريس الشبكة الرقمية (Cyber Grid)",
    fragment: `precision mediump float;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_progress;
uniform float u_speed;
uniform float u_intensity;

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);
  float t = u_time * 0.9 * u_speed;

  float depth = 1.0 / (abs(uv.y + 0.15) + 0.22);
  vec2 gridUv = vec2(uv.x * depth + (u_mouse.x - 0.5) * 1.5, depth + t * 1.5);
  vec2 gv = abs(fract(gridUv * 0.8) - 0.5);
  float line = smoothstep(0.46, 0.495, max(gv.x, gv.y));

  vec3 lineCol = mix(vec3(0.22, 0.74, 0.98), vec3(0.10, 0.90, 0.65), u_progress);
  vec3 bg = vec3(0.02, 0.04, 0.09);
  float horizon = exp(-abs(uv.y + 0.15) * 6.0);

  vec3 col = bg + lineCol * line * 0.7 * u_intensity + vec3(0.45, 0.20, 0.85) * horizon * 0.45;
  gl_FragColor = vec4(col, 1.0);
}`
  }
};

class ShaderRunner {
  constructor(canvas, presetKey = "aurora") {
    this.canvas = canvas;
    this.gl = canvas ? (canvas.getContext("webgl") || canvas.getContext("experimental-webgl")) : null;
    this.presetKey = presetKey;
    this.progress = 0.62;
    this.speed = 1.0;
    this.intensity = 1.0;
    this.mouse = [0.5, 0.5];
    this.startTime = performance.now();
    this.rafId = null;
    this.program = null;
    this.uniforms = {};

    if (this.gl) {
      this._initGeometry();
      this.setPreset(presetKey);
      this._bindResize();
      this.start();
    }
  }

  _initGeometry() {
    const gl = this.gl;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    this.buffer = buffer;
  }

  _compile(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error("Shader compile error:", gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  setPreset(presetKey) {
    if (!this.gl || !SHADER_PRESETS[presetKey]) return;
    this.presetKey = presetKey;
    const gl = this.gl;
    const vs = this._compile(gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = this._compile(gl.FRAGMENT_SHADER, SHADER_PRESETS[presetKey].fragment);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error("Program link error:", gl.getProgramInfoLog(prog));
      return;
    }
    if (this.program) gl.deleteProgram(this.program);
    this.program = prog;
    gl.useProgram(prog);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    const posLoc = gl.getAttribLocation(prog, "a_position");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    this.uniforms = {
      resolution: gl.getUniformLocation(prog, "u_resolution"),
      time: gl.getUniformLocation(prog, "u_time"),
      mouse: gl.getUniformLocation(prog, "u_mouse"),
      progress: gl.getUniformLocation(prog, "u_progress"),
      speed: gl.getUniformLocation(prog, "u_speed"),
      intensity: gl.getUniformLocation(prog, "u_intensity"),
    };
  }

  _bindResize() {
    const resize = () => {
      if (!this.canvas || !this.gl) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
    };
    resize();
    window.addEventListener("resize", resize);
    this._resizeFn = resize;
  }

  start() {
    const render = () => {
      if (this.gl && this.program) {
        if (this._resizeFn) this._resizeFn();
        const gl = this.gl;
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.useProgram(this.program);
        const elapsed = (performance.now() - this.startTime) / 1000.0;
        gl.uniform2f(this.uniforms.resolution, this.canvas.width, this.canvas.height);
        gl.uniform1f(this.uniforms.time, elapsed);
        gl.uniform2f(this.uniforms.mouse, this.mouse[0], this.mouse[1]);
        gl.uniform1f(this.uniforms.progress, this.progress);
        gl.uniform1f(this.uniforms.speed, this.speed);
        gl.uniform1f(this.uniforms.intensity, this.intensity);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      this.rafId = requestAnimationFrame(render);
    };
    this.rafId = requestAnimationFrame(render);
  }
}

window.GradTrackShader = {
  PRESETS: SHADER_PRESETS,
  bgRunner: null,
  studioRunner: null,

  initBackground() {
    const canvas = document.getElementById("bgShaderCanvas");
    if (!canvas) return;
    this.bgRunner = new ShaderRunner(canvas, "aurora");
    window.addEventListener("mousemove", (e) => {
      if (this.bgRunner) {
        this.bgRunner.mouse = [e.clientX / window.innerWidth, 1.0 - e.clientY / window.innerHeight];
      }
    });
  },

  setGlobalProgress(pct) {
    const val = Math.max(0, Math.min(1, (pct || 0) / 100));
    if (this.bgRunner) this.bgRunner.progress = val;
    if (this.studioRunner) this.studioRunner.progress = val;
  },

  initStudio() {
    const canvas = document.getElementById("studioShaderCanvas");
    if (!canvas || this.studioRunner) return;
    this.studioRunner = new ShaderRunner(canvas, "aurora");
    canvas.addEventListener("mousemove", (e) => {
      const rect = canvas.getBoundingClientRect();
      this.studioRunner.mouse = [
        (e.clientX - rect.left) / rect.width,
        1.0 - (e.clientY - rect.top) / rect.height,
      ];
    });
  },
};
