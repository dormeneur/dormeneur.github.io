import { solve, joints, sampleBody, STRIDE } from './rig.js';
import * as shapes from './shapes.js';

const ECHOES = 9;
const STEP = .2; // gait cycles between echoes

const VERT = `#version 300 es
precision highp float;
precision highp sampler2D;
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNrm;   // normal, bone
layout(location=2) in vec4 aSeed;  // random, random, echo, size
layout(location=3) in vec4 aA;
layout(location=4) in vec4 aB;
uniform sampler2D uBones;
uniform vec2 uBody, uField, uOff, uMouse;
uniform vec3 uShock;
uniform float uMorph, uTime, uYaw, uSpin, uTilt, uScale, uAspect, uPx, uGlow, uPush, uGhost;
out vec3 vCol; out float vA;
const float D = 5.2;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
vec3 wob(vec3 p){ return vec3(sin(p.y*2.1+uTime*.7+aSeed.x*6.), sin(p.z*1.9-uTime*.6+aSeed.y*6.), sin(p.x*2.3+uTime*.5+aSeed.x*9.)); }

void shape(vec4 s, float isField, out vec3 p, out float l){
  p = s.xyz;
  if(isField > .5){
    float h = sin(p.x*1.3+uTime*.5)*.16 + sin(p.z*1.9-uTime*.37+p.x*.6)*.14;
    p.y += h; l = .05 + max(0., h)*.8;
  } else {
    p.xz = rot(uSpin) * p.xz; p.yz = rot(uTilt) * p.yz;
    l = s.w < 0. ? -s.w : .2 + 1.1*pow(1.-fract(uTime*.22 - s.w), 10.);
    l *= .65 + .35*smoothstep(-1.1, 1., p.z);
  }
}
void main(){
  vec3 bp = vec3(0.); float bl = 0.; float age = aSeed.z / ${(ECHOES - 1).toFixed(1)};
  if(uBody.x + uBody.y > 0.){
    int b = int(aNrm.w + .5) * 4, e = int(aSeed.z + .5);
    mat4 m = mat4(texelFetch(uBones, ivec2(b,e),0), texelFetch(uBones, ivec2(b+1,e),0), texelFetch(uBones, ivec2(b+2,e),0), texelFetch(uBones, ivec2(b+3,e),0));
    m[3].w = 1.;
    bp = (m * vec4(aPos, 1.)).xyz;
    vec3 n = mat3(m) * aNrm.xyz;
    bp += wob(bp) * (.003 + .05 * age * age * aSeed.y);
    bp.xz = rot(uYaw) * bp.xz; n.xz = rot(uYaw) * n.xz;
    float rim = pow(1. - abs(n.z), 2.2);
    float key = max(0., dot(n, normalize(vec3(.6,.7,.35))));
    bl = (.1 + rim*.95 + key*.32) * mix(1., uGhost, step(.5, aSeed.z)) * mix(1.25, .62, age);
  }
  vec3 pa, pb; float la, lb;
  if(uBody.x > .5){ pa = bp; la = bl; } else shape(aA, uField.x, pa, la);
  if(uBody.y > .5){ pb = bp; lb = bl; } else shape(aB, uField.y, pb, lb);
  float m = clamp(uMorph*1.7 - aSeed.x*.7, 0., 1.); m = m*m*(3.-2.*m);
  float mid = m*(1.-m)*4.;
  vec3 p = mix(pa, pb, m);
  p += wob(p*1.6) * mid * .28;
  p.xz = rot(mid * 1.1 * (aSeed.y-.3)) * p.xz;
  float l = mix(la, lb, m) + mid*.12;

  float w = D - p.z*uScale;
  vec2 q = p.xy * uScale * D / (1.25 * w);
  q.x /= uAspect; q += uOff;
  vec2 d = (q - uMouse) * vec2(uAspect, 1.);
  float r = length(d);
  q += normalize(d + 1e-5) / vec2(uAspect,1.) * uPush * .16 * exp(-r*r*26.) * (.35 + aSeed.y);
  vec2 sd = (q - uShock.xy) * vec2(uAspect,1.); float sr = length(sd);
  float ring = exp(-pow((sr - uShock.z*1.5)*6., 2.)) * exp(-uShock.z*1.8);
  q += normalize(sd + 1e-5) / vec2(uAspect,1.) * ring * .22 * (.3 + aSeed.y);
  l += ring * .5;

  gl_Position = vec4(q, 0., 1.);
  float haze = step(.985, aSeed.w);
  gl_PointSize = uPx * mix(.9 + aSeed.w*1.5, 15., haze) * sqrt(uScale) * D / w;
  float isBody = mix(uBody.x, uBody.y, m);
  vec3 cold = vec3(.10,.20,1.), ice = vec3(.72,.85,1.);
  float heat = clamp(l*.95 - .12, 0., 1.) * mix(1., 1. - .8*smoothstep(0., .5, age), isBody);
  vCol = mix(cold, ice, heat);
  vA = l * uGlow * mix(1., .05, haze);
}`;
const FRAG = `#version 300 es
precision mediump float;
in vec3 vCol; in float vA; out vec4 o;
void main(){ float r = length(gl_PointCoord-.5)*2.; float a = vA * smoothstep(1., .1, r); o = vec4(vCol*a, a*.7); }`;
const LVERT = `#version 300 es
layout(location=0) in vec3 aPos; uniform vec2 uOff; uniform float uScale, uAspect, uYaw, uPx;
void main(){ float c=cos(uYaw), s=sin(uYaw); vec3 p=aPos; p.xz=mat2(c,s,-s,c)*p.xz; float w=5.2-p.z*uScale;
vec2 q=p.xy*uScale*5.2/(1.25*w); q.x/=uAspect; gl_Position=vec4(q+uOff,0.,1.); gl_PointSize=uPx; }`;
const LFRAG = `#version 300 es
precision mediump float; uniform float uA, uDot; out vec4 o;
void main(){ float a=uA; if(uDot>.5) a*=smoothstep(1.,.8,length(gl_PointCoord-.5)*2.); o=vec4(vec3(.85,.93,1.)*a,a); }`;

function program(gl, v, f) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}

export function createStage(canvas, { small, still }) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const pts = program(gl, VERT, FRAG), ln = program(gl, LVERT, LFRAG);
  const N = small ? 42000 : 120000;

  let seed = 7;
  const rand = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  const buffer = (data, usage = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage); return b; };
  const body = buffer(sampleBody(N, rand));
  const seeds = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const e = rand() < .3 ? 0 : 1 + Math.floor(Math.pow(rand(), 1.25) * (ECHOES - 1));
    seeds.set([rand(), rand(), Math.min(e, ECHOES - 1), rand()], i * 4);
  }
  const seedBuf = buffer(seeds);
  const cache = {};
  const shapeBuf = name => cache[name] || (cache[name] = buffer(shapes[name === 'body' ? 'field' : name](N, rand)));

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const attr = (loc, buf, size, stride = 0, off = 0) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off); };
  attr(0, body, 3, 28, 0); attr(1, body, 4, 28, 12); attr(2, seedBuf, 4);
  const lineVao = gl.createVertexArray(), lineData = new Float32Array(16 * 6), lineBuf = buffer(lineData, gl.DYNAMIC_DRAW);
  gl.bindVertexArray(lineVao); attr(0, lineBuf, 3);

  const bones = new Float32Array(64 * ECHOES * 4);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 64, ECHOES, 0, gl.RGBA, gl.FLOAT, null);

  const s = {
    from: 'field', to: 'body', morph: still ? 1 : 0, want: 'body', wantBody: null,
    phase: .3, time: 0, kick: 0, wave: 0, waveTo: 0, skel: 0, skelTo: 0, spread: 1,
    off: [0, 0], scale: 1, glow: 1, yaw: 0, ghost: 1,
    mouse: [9, 9], mouseTo: [9, 9], push: 0, shock: [0, 0, 9], look: 0, lookTo: 0,
  };
  let target = { off: [0, 0], scale: 1, glow: 1, yaw: 0, ghost: 1 };
  const bind = () => { gl.bindVertexArray(vao); attr(3, shapeBuf(s.from), 4); attr(4, shapeBuf(s.to), 4); };
  bind();

  let W = 0, H = 0, dpr = 1, quality = 1;
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75) * quality;
    const w = Math.round(innerWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (w !== W || h !== H) { W = canvas.width = w; H = canvas.height = h; }
  };
  resize();

  const api = {
    state: s, resize,
    scene(shape, t, opts = {}) {
      s.want = shape; target = { ...target, ...t };
      s.waveTo = opts.wave || 0; s.skelTo = opts.skeleton || 0;
      if (still) { Object.assign(s, { ...target, off: [...target.off], from: shape, to: shape, morph: 1, wave: s.waveTo, skel: s.skelTo }); bind(); }
    },
    pointer(x, y) { s.mouseTo = [x, y]; if (s.mouse[0] > 5) s.mouse = [x, y]; s.push = Math.min(1, s.push + .12); s.lookTo = x; },
    shock(x, y) { if (!still) s.shock = [x, y, 0]; },
    warm(i) { const k = ['gem', 'hotel', 'aggregator', 'star', 'blocks', 'network']; if (i < k.length) { shapeBuf(k[i]); return true; } return false; },
    frame(dt, scrollSpeed) {
      if (!still) { s.time += dt; s.phase += dt * (.5 + Math.min(1.1, scrollSpeed)) * (1 - s.wave); }
      const ease = still ? 1 : 1 - Math.exp(-dt * 3.2);
      for (const k of ['scale', 'glow', 'yaw', 'ghost']) s[k] += (target[k] - s[k]) * ease;
      s.off[0] += (target.off[0] - s.off[0]) * ease; s.off[1] += (target.off[1] - s.off[1]) * ease;
      s.look += (s.lookTo - s.look) * ease * .6;
      s.skel += (s.skelTo - s.skel) * ease;
      s.mouse[0] += (s.mouseTo[0] - s.mouse[0]) * .2; s.mouse[1] += (s.mouseTo[1] - s.mouse[1]) * .2;
      s.push *= Math.exp(-dt * 1.1); s.shock[2] += dt;

      if (s.morph < 1) s.morph = Math.min(1, s.morph + dt / (s.to === s.want ? 1.5 : .55));
      if (s.morph >= 1 && s.to !== s.want) { s.from = s.to; s.to = s.want; s.morph = 0; bind(); }
      const hasBody = s.from === 'body' || s.to === 'body';
      // the wave pose can only switch while the figure is off screen or blend when visible
      s.wave += (s.waveTo - s.wave) * (hasBody ? ease : 1);

      const spread = (1 - s.wave);
      let main;
      if (hasBody) {
        for (let e = 0; e < ECHOES; e++) {
          const k = s.kick - e * .085, walking = Math.max(0, 1 - Math.max(0, k) / .25);
          const ph = s.phase * (s.kick > 0 ? Math.max(0, 1 - s.kick * 6) : 1) + (s.kick > 0 ? Math.floor(s.phase) * Math.min(1, s.kick * 6) + .02 * Math.min(1, s.kick * 6) : 0);
          const b = solve(ph - e * STEP * spread, k, s.wave, s.time - e * .07, { data: bones, offset: e * 256 });
          const dx = -Math.max(0, e - Math.max(0, s.kick) / .085) * STEP * STRIDE * spread * walking;
          if (dx) for (let i = 0; i < 16; i++) bones[e * 256 + i * 16 + 12] += dx;
          if (!e) main = b;
        }
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 64, ECHOES, gl.RGBA, gl.FLOAT, bones);
      }
      const asp = W / H, yaw = s.yaw + s.look * .22;
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      const u = pts.u; gl.useProgram(pts.p);
      gl.uniform2f(u.uBody, +(s.from === 'body'), +(s.to === 'body')); gl.uniform2f(u.uField, +(s.from === 'field'), +(s.to === 'field'));
      gl.uniform2f(u.uOff, ...s.off); gl.uniform2f(u.uMouse, ...s.mouse); gl.uniform3f(u.uShock, ...s.shock);
      const f = { uMorph: s.morph, uTime: s.time, uYaw: yaw, uSpin: s.time * .22 + s.look * .6, uTilt: .28, uScale: s.scale, uAspect: asp, uPx: dpr * (small ? 1.15 : 1) * Math.max(.85, innerHeight / 900), uGlow: s.glow * (small ? .75 : .52), uPush: still ? 0 : s.push, uGhost: s.ghost };
      for (const k in f) gl.uniform1f(u[k], f[k]);
      gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS, 0, N);

      if (s.skel > .02 && main && s.to === 'body') {
        joints(main).forEach(([a, b], i) => { lineData.set(a, i * 6); lineData.set(b, i * 6 + 3); });
        gl.useProgram(ln.p); gl.bindVertexArray(lineVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, lineData);
        gl.uniform2f(ln.u.uOff, ...s.off); gl.uniform1f(ln.u.uScale, s.scale); gl.uniform1f(ln.u.uAspect, asp); gl.uniform1f(ln.u.uYaw, yaw);
        gl.uniform1f(ln.u.uPx, 9 * dpr); gl.uniform1f(ln.u.uA, s.skel * s.morph * .8);
        gl.uniform1f(ln.u.uDot, 0); gl.drawArrays(gl.LINES, 0, 32);
        gl.uniform1f(ln.u.uDot, 1); gl.drawArrays(gl.POINTS, 0, 32);
      }
    },
    lowerQuality() { if (quality > .6) { quality -= .2; resize(); } },
  };
  return api;
}
