/* Runs one gl-transitions shader over two composed frames. Falls back to a slide when WebGL is missing. */
'use strict';

const TRANSITIONS = {
  cut: 'Corte seco',
  CrossZoom: 'Zoom cruzado',
  WhipPan: 'Chicote',
  LensPush: 'Empurrão de lente',
  CrossWarp: 'Dobra',
  DirectionalWarp: 'Onda lateral',
  SimpleZoom: 'Zoom simples',
  CircleOpen: 'Círculo',
  Doorway: 'Portas',
  FlashFade: 'Flash',
  FilmBurn: 'Queima de filme',
  GlitchMemories: 'Glitch',
  Dreamy: 'Sonho',
};
const TRANSITION_LEN = 0.45;

const GLRunner = (() => {
  let canvas = null, gl = null, buf = null, failed = false;
  const programs = new Map();
  const textures = [];

  function init() {
    if (gl || failed) return !!gl;
    canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) { failed = true; return false; }
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; programs.clear(); textures.length = 0; });
    buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    for (let i = 0; i < 2; i++) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      textures.push(t);
    }
    return true;
  }

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  /* the shaders declare their defaults in a comment next to each uniform */
  function defaultsOf(src) {
    const out = [];
    const re = /uniform\s+(float|int|bool|vec2|vec3|vec4)\s+(\w+)\s*;?\s*(?:\/\/|\/\*)\s*=\s*([^\n*;]+(?:\([^)]*\))?)/g;
    let m;
    while ((m = re.exec(src))) {
      const raw = m[3].trim();
      let value;
      if (m[1] === 'bool') value = [raw.startsWith('true') ? 1 : 0];
      else if (m[1].startsWith('vec')) {
        const inner = raw.slice(raw.indexOf('(') + 1, raw.lastIndexOf(')')).split(',').map(Number);
        value = inner.length === 1 ? Array(Number(m[1][3])).fill(inner[0]) : inner;
      } else value = [parseFloat(raw)];
      out.push({ type: m[1], name: m[2], value });
    }
    return out;
  }

  function program(name) {
    if (programs.has(name)) return programs.get(name);
    let entry = null;
    try {
      const src = GL_SHADERS[name];
      const vs = compile(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 vUv; void main(){ vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }');
      const fs = compile(gl.FRAGMENT_SHADER, [
        '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
        'varying vec2 vUv; uniform sampler2D from, to; uniform float progress, ratio;',
        'vec4 getFromColor(vec2 uv){ return texture2D(from, uv); }',
        'vec4 getToColor(vec2 uv){ return texture2D(to, uv); }',
        src,
        'void main(){ gl_FragColor = transition(vUv); }',
      ].join('\n'));
      const prog = gl.createProgram();
      gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      entry = { prog, defaults: defaultsOf(src) };
    } catch (e) { console.warn('transition failed', name, e.message); }
    programs.set(name, entry);
    return entry;
  }

  function run(name, from, to, progress, width, height) {
    if (!init()) return null;
    const entry = program(name);
    if (!entry) return null;
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    gl.viewport(0, 0, width, height);
    gl.useProgram(entry.prog);
    const loc = gl.getAttribLocation(entry.prog, 'p');
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    [from, to].forEach((src, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, textures[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    });
    const u = n => gl.getUniformLocation(entry.prog, n);
    gl.uniform1i(u('from'), 0);
    gl.uniform1i(u('to'), 1);
    gl.uniform1f(u('progress'), progress);
    gl.uniform1f(u('ratio'), width / height);
    for (const d of entry.defaults) {
      const l = u(d.name);
      if (!l) continue;
      if (d.type === 'bool' || d.type === 'int') gl.uniform1i(l, d.value[0]);
      else if (d.type === 'float') gl.uniform1f(l, d.value[0]);
      else gl[`uniform${d.value.length}fv`](l, d.value);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return canvas;
  }

  return { run };
})();

const buffers = [];
function bufferCanvas(i, w, h) {
  const c = (buffers[i] ||= document.createElement('canvas'));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return c;
}

/* drawA/drawB receive a context already scaled to the 1080x1920 logical space. */
function drawTransition(g, name, progress, drawA, drawB) {
  const w = g.canvas.width, h = g.canvas.height, k = w / W;
  const frames = [drawA, drawB].map((draw, i) => {
    const c = bufferCanvas(i, w, h);
    const cg = c.getContext('2d', { alpha: false });
    cg.setTransform(k, 0, 0, k, 0, 0);
    cg.save(); draw(cg); cg.restore();
    return c;
  });
  const out = name !== 'cut' && GL_SHADERS[name] ? GLRunner.run(name, frames[0], frames[1], easeInOut(progress), w, h) : null;
  if (out) { g.drawImage(out, 0, 0, W, H); return; }
  const e = easeInOut(progress);
  g.drawImage(frames[0], -W * e, 0, W, H);
  g.drawImage(frames[1], W * (1 - e), 0, W, H);
}
