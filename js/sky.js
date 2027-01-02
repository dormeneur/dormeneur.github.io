// The night: sky, water and every drifting lantern, drawn in one WebGL canvas.
// Height is measured in screens scrolled: 0 is down on the water.

const NOISE = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }`;

const QUAD = `attribute vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;
const SKY = `precision highp float;
uniform vec2 uRes, uMoon; uniform float uT, uHor, uDrift, uMoonUp;
${NOISE}
vec3 sky(vec2 p){
  float e=max(p.y,0.);
  vec3 c=mix(vec3(.075,.21,.74), vec3(.018,.05,.27), 1.-exp(-e*1.9));
  c=mix(c, vec3(.006,.012,.07), smoothstep(.9,3.6,e));
  float cl=fbm(vec2(p.x*.75+uT*.012, e*2.4)+3.);
  c+=vec3(.05,.13,.42)*smoothstep(.48,.85,cl)*smoothstep(2.6,.3,e)*.75;
  float band=fbm(vec2(p.x*.9+e*.5, e*.9-p.x*.3)*1.5);
  c+=vec3(.06,.12,.5)*smoothstep(.42,.8,band)*smoothstep(1.6,4.,e)*.8;
  float d=length(p-uMoon);
  c+=(vec3(.22,.38,.85)*exp(-d*3.4)*.5 + vec3(.5,.66,1.)*exp(-d*13.)*.5)*uMoonUp;
  float disc=(1.-smoothstep(.126,.132,d))*uMoonUp;
  float maria=fbm((p-uMoon)*13.+8.);
  c=mix(c, vec3(.93,.95,1.)*(.68+.42*smoothstep(.3,.65,maria)), disc);
  for(int i=0;i<3;i++){ float f=float(i);
    float h=.25-.075*f; h*=.25+1.05*fbm(vec2((p.x+uDrift*(f+1.)*.02)*(1.1+f*.7)+f*9.7, 1.));
    c=mix(c, mix(vec3(.035,.10,.42), vec3(.006,.014,.07), f/2.), smoothstep(h+.004,h-.004,p.y)); }
  float g=floor(p.x*46.), on=step(.56,hash(vec2(g,2.)))*smoothstep(.35,.7,noise(vec2(p.x*1.7,4.)));
  vec2 q=vec2(fract(p.x*46.)-.5, (p.y-.012-.022*hash(vec2(g,7.)))*46.);
  c+=vec3(1.,.66,.3)*on*exp(-dot(q,q)*16.)*1.3;
  return c;
}
void main(){
  float asp=uRes.x/uRes.y; vec2 s=gl_FragCoord.xy/uRes*2.-1.; s.x*=asp;
  float e=s.y-uHor; vec3 c;
  if(e>0.){
    c=sky(vec2(s.x,e));
    float dens=smoothstep(.25,2.4,e);
    for(int i=0;i<3;i++){ float k=13.+float(i)*13.; vec2 g=vec2(s.x,e*(1.+float(i)*.15))*k, id=floor(g); float h=hash(id+float(i)*31.);
      if(h>.93-.17*dens){ vec2 o=vec2(hash(id+1.7),hash(id+5.3))*.7+.15; float r=length(fract(g)-o);
        float tw=.6+.4*sin(uT*(.8+h*2.)+h*90.);
        c+=mix(vec3(.6,.75,1.),vec3(1.,.93,.82),hash(id+9.))*(1.-smoothstep(0.,.1,r))*tw*(.35+.65*hash(id+3.))*smoothstep(.18,.6,e)*max(1.-uMoonUp,step(.14,length(vec2(s.x,e)-uMoon))); } }
  } else {
    float y=-e, d=.5/(y+.012);
    vec2 w=vec2(s.x*d,d);
    float n1=noise(w*vec2(2.2,5.)+vec2(uT*.25,uT*.7)), n2=noise(w*vec2(5.,13.)-vec2(uT*.35,-uT*1.1));
    float n=(n1-.5)+(n2-.5)*.6, amp=.5*y+.01;
    c=sky(vec2(s.x+n*amp*.35, y*1.05+abs(n)*amp*1.5+.004))*vec3(.62,.72,.86);
    c=mix(c, vec3(.01,.025,.13), smoothstep(.0,.9,y)*.55);
    float lx=(s.x-uMoon.x)/(.07+y*.4);
    c+=vec3(.5,.66,1.)*exp(-lx*lx)*smoothstep(.56,.8,n1*.6+n2*.5)*.95*uMoonUp;
  }
  c+=(hash(gl_FragCoord.xy+fract(uT))-.5)/160.;
  gl_FragColor=vec4(c,1.);
}`;

// a: x, y, size, tilt. b: fade, flicker, mirrored, seed.
const LV = `attribute vec2 p; attribute vec4 a; attribute vec4 b;
uniform float uAsp; varying vec2 v; varying vec4 vb;
void main(){ float c=cos(a.w), s=sin(a.w); vec2 q=p*3.2; v=q; vb=b; if(b.z>.5) v.y=-v.y;
  vec2 r=vec2(c*q.x-s*q.y, s*q.x+c*q.y)*a.z; gl_Position=vec4((a.x+r.x)/uAsp, a.y+r.y, 0., 1.); }`;
const LF = `precision highp float; varying vec2 v; varying vec4 vb; uniform float uT, uHorPx;
void main(){
  vec2 q=v; float mir=step(.5,vb.z);
  if(mir>.5){ if(gl_FragCoord.y>uHorPx) discard; q.x+=sin(gl_FragCoord.y*.35+uT*3.+vb.w*9.)*.22+sin(gl_FragCoord.y*.13-uT*2.)*.16; }
  float h=(q.y+1.)/2.; // 0 at the mouth, 1 at the crown
  float k=clamp((1.02-h)/.3,0.,1.);
  float w=mix(.52,.8,smoothstep(0.,.75,h))*sqrt(k*(2.-k));
  float body=smoothstep(.0,.05,w-abs(q.x))*smoothstep(-.01,.02,h)*step(h,1.02);
  float x=clamp(q.x/max(w,.01),-1.,1.), rib=abs(fract(asin(x)/3.1416*5.+.5)-.5);
  float fl=vb.y;
  float heat=exp(-length(vec2(q.x*1.1,(q.y+.72)*.8))*1.25)*fl;
  vec3 paper=mix(vec3(.62,.17,.06), vec3(1.,.50,.14), clamp(heat*1.7,0.,1.));
  paper=mix(paper, vec3(1.,.86,.5), clamp(heat*1.9-.62,0.,1.));
  paper*=(.72+.28*sqrt(1.-x*x))*(.86+.14*smoothstep(.0,.07,rib));
  float r=length(q*vec2(1.,.85)+vec2(0.,.15));
  vec3 halo=vec3(1.,.46,.14)*(exp(-r*1.9)*.55+exp(-r*.95)*.10)*fl*(1.-smoothstep(1.6,3.1,r));
  vec3 c=paper*body*vb.x+halo*vb.x*(1.-body);
  float al=body*smoothstep(0.,.35,vb.x);
  if(mir>.5){ c*=.42; al*=.25; }
  gl_FragColor=vec4(c,al);
}`;

function program(gl, v, f) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const at = {};
  return { p, u: k => (k in at ? at[k] : (at[k] = gl.getUniformLocation(p, k))) };
}

export function createSky(canvas, { small }) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  const inst = gl?.getExtension('ANGLE_instanced_arrays');
  if (!inst) return null;
  const bg = program(gl, QUAD, SKY), lp = program(gl, LV, LF);
  const quad = gl.createBuffer(), data = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const TOP = 34, lanterns = [];
  for (let i = 0; i < (small ? 120 : 240); i++) {
    const z = 4.5 + Math.pow(rnd(), .8) * 26, side = rnd() < .5 ? -1 : 1;
    lanterns.push({ x: side * (.16 + .84 * rnd()) * z * 1.15, y: rnd() * TOP, z, v: .07 + rnd() * .1, s: rnd() });
  }
  lanterns.sort((a, b) => b.z - a.z); // far to near
  const sent = [];
  const buf = new Float32Array((lanterns.length * 2 + 24) * 8);

  let W = 0, H = 0, res = small ? 1 : Math.min(1.25, devicePixelRatio || 1);
  const resize = () => {
    const w = Math.round(innerWidth * res), h = Math.round(canvas.clientHeight * res);
    if (w !== W || h !== H) { W = canvas.width = w; H = canvas.height = h; }
  };
  resize();
  const use = (loc, size, stride, off, div) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off); inst.vertexAttribDivisorANGLE(loc, div); };
  const aBg = gl.getAttribLocation(bg.p, 'p'), aP = gl.getAttribLocation(lp.p, 'p'), aA = gl.getAttribLocation(lp.p, 'a'), aB = gl.getAttribLocation(lp.p, 'b');

  return {
    resize,
    slower() { if (res > .55) { res *= .8; resize(); } },
    // Release a lantern from a point on screen (-1..1).
    send(x, y, big) { if (sent.length > 20) sent.shift(); sent.push({ x, y, age: 0, s: Math.random(), big: big ? 1.5 : 1 }); },
    draw(t, dt, height, breeze) {
      const asp = W / H, hor = -.44 - height * .8, cam = .75 + height * 2.1;
      const rise = -.44 - .9 * (1 - Math.exp(-height * .9)); // lanterns keep pace with the climb instead of sinking with the horizon
      const reading = Math.min(1, Math.max(0, (height - .4) * 2));
      gl.viewport(0, 0, W, H); gl.disable(gl.BLEND);
      gl.useProgram(bg.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); use(aBg, 2, 0, 0, 0);
      gl.uniform2f(bg.u('uRes'), W, H); gl.uniform2f(bg.u('uMoon'), asp * (asp < 1 ? .72 : .6), asp < 1 ? 1.17 : 1.13);
      gl.uniform1f(bg.u('uT'), t); gl.uniform1f(bg.u('uHor'), hor); gl.uniform1f(bg.u('uDrift'), breeze);
      const up = Math.min(1, Math.max(0, (.85 - height) / .5)); // the moon fades out before the reading starts
      gl.uniform1f(bg.u('uMoonUp'), up * up * (3 - 2 * up));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      let n = 0;
      const put = (...v) => buf.set(v, n++ * 8);
      const each = mirrored => {
        for (const l of lanterns) {
          const wy = (l.y + t * l.v) % TOP, k = 1.7 / l.z, s = .42 * k;
          const x = (l.x + Math.sin(t * .22 + l.s * 40) * .35 - breeze * .25) * k;
          const y = ((mirrored ? -wy : wy) - cam) * k + rise;
          if (Math.abs(x) > asp + s * 3.2 || Math.abs(y) > 1 + s * 3.2) continue;
          const fade = (1 - .72 * Math.min(1, l.z / 30)) * Math.min(1, wy / .5) * Math.min(1, (TOP - wy) / 3)
            * (1 - reading * .8 * Math.min(1, Math.max(0, (.9 - Math.abs(x) / asp) * 5)));
          put(x, y, s, Math.sin(t * .6 + l.s * 30) * .09, fade, .9 + .1 * Math.sin(t * 7 + l.s * 50) * Math.sin(t * 3.1 + l.s * 9), mirrored, l.s);
        }
      };
      if (hor > -1) each(1);
      each(0);
      for (let i = sent.length - 1; i >= 0; i--) {
        const l = sent[i]; l.age += dt;
        const a = l.age, y = l.y + .05 * a + .022 * a * a;
        if (y > 1.6) { sent.splice(i, 1); continue; }
        const s = .1 * l.big * (.5 + .5 * Math.min(1, a * 2)) / (1 + a * .09);
        put(l.x * asp + Math.sin(a * .8 + l.s * 9) * .05 * Math.min(1, a), y, s, Math.sin(a * 1.1 + l.s * 9) * .12, Math.min(1, a * 2.5), .92 + .08 * Math.sin(a * 9), 0, l.s);
      }
      gl.useProgram(lp.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); use(aP, 2, 0, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, data); gl.bufferData(gl.ARRAY_BUFFER, buf.subarray(0, n * 8), gl.DYNAMIC_DRAW);
      use(aA, 4, 32, 0, 1); use(aB, 4, 32, 16, 1);
      gl.uniform1f(lp.u('uAsp'), asp); gl.uniform1f(lp.u('uT'), t); gl.uniform1f(lp.u('uHorPx'), (hor + 1) / 2 * H);
      inst.drawArraysInstancedANGLE(gl.TRIANGLE_STRIP, 0, 4, n);
      for (const l of [aP, aA, aB]) { inst.vertexAttribDivisorANGLE(l, 0); gl.disableVertexAttribArray(l); }
    },
  };
}
