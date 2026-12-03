/* 빨리빨리 서울 — gfx: 자체 WebGL2 렌더러 (그림자, HDR, 블룸, 인스턴싱) */
(function () {
  'use strict';
  const SG = window.SG, m4 = SG.m4;
  const G = SG.gfx = {};
  let gl, canvas;
  const STRIDE = 32, ISTRIDE = 80;

  // ---------------- 셰이더 ----------------
  const GLSL_NOISE = `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),u.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+vec2(13.1,7.7); a*=.5; } return s; }
`;
  const GLSL_ENV = `
uniform vec3 uCam, uSunDir, uSunCol, uSkyCol, uGndCol, uZenith, uHorizon, uFogCol, uGlowCol;
uniform vec4 uFog;    // x 밀도
uniform vec4 uTimeV;  // x 시간, y 밤(0..1), z 창문 점등률, w 가게 점등
uniform vec4 uGain;   // x 창문, y 간판, z 바닥 조명, w 도시 야간광
vec3 skyGrad(vec3 d){
  vec3 c = mix(uHorizon, uZenith, pow(clamp(d.y,0.,1.),0.42));
  if(d.y<0.) c = mix(uHorizon, uGndCol*1.4, clamp(-d.y*2.5,0.,1.));
  return c;
}
vec3 applyFog(vec3 c, vec3 wp){
  vec3 v = wp-uCam; float d = length(v);
  float f = 1.0-exp(-pow(d*uFog.x,1.25));
  f *= mix(1.0, 0.55, smoothstep(40.0, 420.0, wp.y));
  vec3 fc = uFogCol + uSunCol*0.05*pow(max(dot(v/d,uSunDir),0.0),8.0);
  return mix(c, fc, f);
}
`;
  const VS_WORLD = inst => `#version 300 es
precision highp float;
${inst ? '#define INST' : ''}
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNor;
layout(location=2) in vec2 aUV;
layout(location=3) in vec4 aCol;
layout(location=4) in vec4 aMisc;
#ifdef INST
layout(location=5) in vec4 iR0;
layout(location=6) in vec4 iR1;
layout(location=7) in vec4 iR2;
layout(location=8) in vec4 iTint;
layout(location=9) in vec4 iPar;
#endif
uniform mat4 uVP;
out vec3 vPos; out vec3 vNor; out vec2 vUV; out vec4 vCol; flat out vec4 vMisc; flat out vec4 vPar;
void main(){
  vec4 p = vec4(aPos,1.0);
  vec3 c = pow(aCol.rgb, vec3(2.2));
#ifdef INST
  vec3 wp = vec3(dot(iR0,p), dot(iR1,p), dot(iR2,p));
  vec3 n = vec3(dot(iR0.xyz,aNor.xyz), dot(iR1.xyz,aNor.xyz), dot(iR2.xyz,aNor.xyz));
  vec3 tint = pow(iTint.rgb, vec3(2.2));
  vCol = vec4(mix(c, c*tint, aCol.a), iTint.a);
  vPar = iPar;
#else
  vec3 wp = aPos; vec3 n = aNor.xyz;
  vCol = vec4(c, aCol.a);
  vPar = vec4(0.0);
#endif
  vPos = wp; vNor = n; vUV = aUV; vMisc = aMisc;
  gl_Position = uVP*vec4(wp,1.0);
}`;
  const FS_WORLD = `#version 300 es
precision highp float;
precision highp sampler2DArray;
precision highp sampler2DShadow;
uniform sampler2DArray uTex;
uniform sampler2DShadow uSh0;
uniform sampler2DShadow uSh1;
uniform mat4 uSM0, uSM1;
uniform vec4 uSpotP, uSpotD;
uniform vec4 uShadowP; // x 켜짐, y texel0, z texel1, w cascade1
uniform int uPass;     // 0 불투명, 1 데칼(알파), 2 가산, 3 마커(무조명 반투명)
${GLSL_ENV}
in vec3 vPos; in vec3 vNor; in vec2 vUV; in vec4 vCol; flat in vec4 vMisc; flat in vec4 vPar;
out vec4 o;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float pcf(sampler2DShadow s, vec3 c, float tx){
  float r = texture(s, vec3(c.xy+vec2(-0.75,-0.25)*tx, c.z));
  r += texture(s, vec3(c.xy+vec2(0.25,-0.75)*tx, c.z));
  r += texture(s, vec3(c.xy+vec2(0.75,0.25)*tx, c.z));
  r += texture(s, vec3(c.xy+vec2(-0.25,0.75)*tx, c.z));
  return r*0.25;
}
float shadowF(vec3 N){
  vec4 s = uSM0*vec4(vPos+N*0.06,1.0);
  vec2 e = abs(s.xy); vec3 c = s.xyz*0.5+0.5;
  if(max(e.x,e.y)<0.97 && c.z<1.0) return pcf(uSh0, vec3(c.xy, c.z-0.00012), uShadowP.y*1.3);
  if(uShadowP.w>0.5){
    s = uSM1*vec4(vPos+N*0.4,1.0); e = abs(s.xy); c = s.xyz*0.5+0.5;
    float m = max(e.x,e.y);
    if(m<1.0 && c.z<1.0){ float v = pcf(uSh1, vec3(c.xy, c.z-0.0004), uShadowP.z*1.2); return mix(v,1.0,smoothstep(0.86,1.0,m)); }
  }
  return 1.0;
}
void main(){
  vec4 t = texture(uTex, vec3(vUV, vMisc.x));
  float fw = max(fwidth(vUV.x), fwidth(vUV.y))*4.0;
  float mode = vMisc.y;
  if(uPass==2){
    float d = length(vPos-uCam);
    o = vec4(t.rgb*vCol.rgb*vCol.a*uGain.z*exp(-pow(d*uFog.x,1.25)), 1.0); return;
  }
  if(uPass==3){
    float a = vCol.a*t.a*mix(1.0, 1.0-vUV.y, vPar.y);
    o = vec4(applyFog(vCol.rgb*t.rgb*(1.0+vPar.x), vPos), a); return;
  }
  vec3 alb = t.rgb*vCol.rgb;
  float alpha = 1.0;
  if(uPass==1){ alpha = t.a*vCol.a; if(alpha<0.012) discard; }
  vec3 N = normalize(vNor);
  if(mode==12.0) N = normalize(cross(dFdx(vPos), dFdy(vPos)));
  vec3 Vv = uCam-vPos; float dist = length(Vv); vec3 V = Vv/dist;
  float ndl = max(dot(N,uSunDir),0.0);
  float sh = 1.0;
  if(uShadowP.x>0.5 && ndl>0.0) sh = shadowF(N);
  vec3 amb = mix(uGndCol, uSkyCol, N.y*0.5+0.5);
  amb += uGlowCol*uGain.w*(1.0-smoothstep(0.0,30.0,vPos.y))*(0.55+0.45*N.y);
  vec3 c = alb*(uSunCol*ndl*sh + amb);
  if(uSpotP.w>0.0){
    vec3 L = vPos-uSpotP.xyz; float dl = length(L); L /= max(dl,0.001);
    float cone = smoothstep(uSpotD.w, 0.97, dot(L,uSpotD.xyz));
    c += alb*vec3(1.0,0.95,0.82)*min(cone*uSpotP.w/(1.0+0.01*dl*dl)*max(dot(N,-L),0.0)*smoothstep(0.5,3.0,dl), 1.0);   // 바로 앞의 밝은 면이 하얗게 타지 않게 상한
  }
  float gloss = vMisc.z/255.0; vec3 emis = vec3(0.0);
  if(mode==1.0){
    gloss = max(gloss, t.a*0.8);
    vec2 cell = floor(vUV*4.0);
    float sd = vMisc.w;
    float h = hash12(cell+vec2(sd*7.31, sd*3.17));
    float lf = uTimeV.z*(0.55+0.9*fract(sd*0.137));
    float on = mix(step(h, lf), lf, smoothstep(0.3,0.85,fw));
    vec3 wc = mix(vec3(1.0,0.70,0.36), vec3(0.66,0.84,1.0), step(0.72, hash12(cell*1.7+sd)))*(0.3+0.75*hash12(cell+sd+3.1));
    emis = t.a*on*wc*uGain.x*(0.6+0.4*alb);
  } else if(mode==5.0){
    gloss = max(gloss, t.a*0.6);
    emis = t.a*uTimeV.w*vec3(1.0,0.9,0.72)*(alb*1.2+0.22)*uGain.x*0.62;
  } else if(mode==2.0){ emis = alb*uGain.y;
  } else if(mode==3.0){ c = alb*0.3; emis = alb*(1.3+uTimeV.y*1.1);
  } else if(mode==6.0){ emis = alb*vPar.x*5.0;
  } else if(mode==7.0){ emis = alb*vPar.y*4.0;
  } else if(mode==8.0){ emis = alb*vPar.z*7.0;
  } else if(mode==9.0){ emis = alb*vPar.w*7.0;
  } else if(mode==10.0){ emis = alb*uTimeV.y*2.2;
  } else if(mode==11.0){ emis = alb*uGain.y*1.6; }
  if(gloss>0.01){
    vec3 R = reflect(-V,N);
    float F = 0.04+0.96*pow(1.0-max(dot(N,V),0.0),5.0);
    c = mix(c, skyGrad(R), F*gloss);
    c += uSunCol*pow(max(dot(R,uSunDir),0.0),80.0)*gloss*sh*1.2;
  }
  c += emis;
  o = vec4(applyFog(c, vPos), alpha);
}`;
  const VS_DEPTH = inst => `#version 300 es
precision highp float;
${inst ? '#define INST' : ''}
layout(location=0) in vec3 aPos;
#ifdef INST
layout(location=5) in vec4 iR0;
layout(location=6) in vec4 iR1;
layout(location=7) in vec4 iR2;
#endif
uniform mat4 uVP;
void main(){
  vec4 p = vec4(aPos,1.0);
#ifdef INST
  p = vec4(dot(iR0,p), dot(iR1,p), dot(iR2,p), 1.0);
#endif
  gl_Position = uVP*p;
}`;
  const FS_DEPTH = `#version 300 es
precision highp float;
void main(){}`;
  const VS_FS = `#version 300 es
precision highp float;
out vec2 vUV;
void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); vUV = p; gl_Position = vec4(p*2.0-1.0, 0.0, 1.0); }`;
  const VS_SKY = `#version 300 es
precision highp float;
uniform mat4 uIVP; uniform vec3 uCam;
out vec3 vDir;
void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2))*2.0-1.0;
  vec4 w = uIVP*vec4(p,1.0,1.0); vDir = w.xyz/w.w-uCam; gl_Position = vec4(p,1.0,1.0); }`;
  const FS_SKY = `#version 300 es
precision highp float;
in vec3 vDir; out vec4 o;
uniform vec3 uZenith, uHorizon, uSunPos, uMoonPos, uSunDisc, uCloudCol, uGndCol;
uniform vec4 uSkyP; // x 시간, y 별, z 구름량, w 노을 강도
${GLSL_NOISE}
void main(){
  vec3 d = normalize(vDir); float h = d.y;
  vec3 c = mix(uHorizon, uZenith, pow(clamp(h,0.,1.),0.42));
  if(h<0.) c = mix(uHorizon, uGndCol*1.4, clamp(-h*2.5,0.,1.));
  float sd = max(dot(d,uSunPos),0.);
  // 노을: 해 방위각 쪽 지평선 물들이기
  float az = max(dot(normalize(d.xz+1e-5), normalize(uSunPos.xz+1e-5)),0.);
  c += uSunDisc*uSkyP.w*pow(az,3.0)*exp(-abs(h)*5.5)*0.55;
  if(h>0.){
    if(uSkyP.y>0.01){
      vec2 sp = d.xz/(h+0.4)*70.; vec2 id = floor(sp); vec2 f = fract(sp)-.5; float r = hash12(id);
      float st = step(0.94,r)*smoothstep(0.2,0.0,length(f+(vec2(hash12(id+7.1),hash12(id+3.3))-.5)*.5));
      st *= 0.55+0.45*sin(uSkyP.x*2.5+r*40.);
      c += vec3(st)*uSkyP.y*0.9*smoothstep(0.02,0.35,h);
    }
    float md = max(dot(d,uMoonPos),0.);
    c += vec3(0.85,0.92,1.0)*(smoothstep(0.99955,0.9997,md)*2.2+pow(md,400.)*0.25)*uSkyP.y;
    vec2 cp = d.xz/(h+0.1)*1.15+vec2(uSkyP.x*0.0045, uSkyP.x*0.0017);
    float n = fbm(cp);
    float cov = smoothstep(1.-uSkyP.z, 1.-uSkyP.z+0.3, n)*smoothstep(0.0,0.16,h);
    vec3 cc = uCloudCol*(0.72+0.55*fbm(cp*2.3+5.)) + uSunDisc*pow(sd,4.)*0.22;
    c = mix(c, cc, cov*0.88);
  }
  c += uSunDisc*(smoothstep(0.99975,0.9999,sd)*14.+pow(sd,120.)*0.5+pow(sd,10.)*0.12);
  o = vec4(c,1.);
}`;
  const VS_WATER = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uVP; out vec3 vPos;
void main(){ vPos = aPos; gl_Position = uVP*vec4(aPos,1.0); }`;
  const FS_WATER = `#version 300 es
precision highp float;
${GLSL_ENV}
${GLSL_NOISE}
in vec3 vPos; out vec4 o;
float hgt(vec2 p, float t){ return vnoise(p*0.09+vec2(t*.32,t*.11))*0.6+vnoise(p*0.23-vec2(t*.21,t*.3))*0.3+vnoise(p*0.61+vec2(t*.5,-t*.4))*0.12; }
void main(){
  vec2 p = vPos.xz; float t = uTimeV.x;
  vec3 Vv = uCam-vPos; float dist = length(Vv); vec3 V = Vv/dist;
  float e = 0.5+dist*0.004; float k = 2.6/(1.0+dist*0.006);
  float hx = hgt(p+vec2(e,0.),t)-hgt(p-vec2(e,0.),t), hz = hgt(p+vec2(0.,e),t)-hgt(p-vec2(0.,e),t);
  vec3 N = normalize(vec3(-hx*k/e, 1.0, -hz*k/e));
  float F = 0.03+0.97*pow(1.0-max(dot(N,V),0.0),5.0);
  vec3 R = reflect(-V,N); R.y = abs(R.y);
  vec3 refl = skyGrad(R)+uSunCol*pow(max(dot(R,uSunDir),0.0),260.0)*5.0;
  vec3 dayL = uSkyCol*0.7+uSunCol*0.22;
  vec3 deep = vec3(0.045,0.16,0.17)*dayL;
  vec3 c = mix(deep, refl, F);
  float sp = pow(vnoise(vec2(p.x*0.42, p.y*0.035)+N.xz*1.5),5.0);
  c += uGlowCol*sp*uTimeV.y*0.7;
  o = vec4(applyFog(c, vPos),1.0);
}`;
  const VS_GLOW = `#version 300 es
precision highp float;
layout(location=0) in vec4 aPS;   // xyz + size
layout(location=1) in vec4 aCol;  // rgb + flags
uniform mat4 uVP; uniform vec4 uP; // x px배율, y 야간 게인, z 시간, w 안개밀도
out vec3 vC;
void main(){
  vec4 cp = uVP*vec4(aPS.xyz,1.0); gl_Position = cp;
  float d = max(cp.w, 0.1);
  float s = aPS.w*uP.x/d;
  float fl = aCol.a*255.0;
  float blink = mod(fl,2.0), always = step(2.0, mod(fl,4.0));
  float g = mix(uP.y, 1.0, always);
  if(blink>0.5) g *= step(0.45, fract(uP.z*0.7+aPS.x*0.013+aPS.z*0.007));
  float m = 2.2;
  g *= min(1.0, (s*s)/(m*m))*exp(-pow(d*uP.w,1.25)*0.7);
  gl_PointSize = clamp(s, m, 240.0);
  vC = pow(aCol.rgb, vec3(2.2))*g;
}`;
  const FS_GLOW = `#version 300 es
precision highp float;
in vec3 vC; out vec4 o;
void main(){ float r = length(gl_PointCoord-0.5)*2.0; float a = pow(max(1.0-r,0.0),2.4); o = vec4(vC*a,1.0); }`;
  const FS_BRIGHT = `#version 300 es
precision highp float;
uniform sampler2D uT; uniform vec2 uTexel; uniform float uTh;
in vec2 vUV; out vec4 o;
void main(){
  vec3 c = texture(uT, vUV+uTexel*vec2(-1.,-1.)).rgb+texture(uT, vUV+uTexel*vec2(1.,-1.)).rgb+texture(uT, vUV+uTexel*vec2(-1.,1.)).rgb+texture(uT, vUV+uTexel*vec2(1.,1.)).rgb;
  c *= 0.25; c = min(c, vec3(30.0));
  float l = max(c.r,max(c.g,c.b));
  float k = max(l-uTh,0.0); k = k/(k+0.6);
  o = vec4(c*k/max(l,1e-4)*min(l,6.0),1.0);
}`;
  const FS_DOWN = `#version 300 es
precision highp float;
uniform sampler2D uT; uniform vec2 uTexel;
in vec2 vUV; out vec4 o;
void main(){
  vec3 c = texture(uT, vUV).rgb*4.0;
  c += texture(uT, vUV+uTexel*vec2(-1.,-1.)).rgb+texture(uT, vUV+uTexel*vec2(1.,-1.)).rgb+texture(uT, vUV+uTexel*vec2(-1.,1.)).rgb+texture(uT, vUV+uTexel*vec2(1.,1.)).rgb;
  o = vec4(c*0.125,1.0);
}`;
  const FS_UP = `#version 300 es
precision highp float;
uniform sampler2D uT; uniform vec2 uTexel;
in vec2 vUV; out vec4 o;
void main(){
  vec3 c = texture(uT, vUV+uTexel*vec2(-2.,0.)).rgb+texture(uT, vUV+uTexel*vec2(2.,0.)).rgb+texture(uT, vUV+uTexel*vec2(0.,-2.)).rgb+texture(uT, vUV+uTexel*vec2(0.,2.)).rgb;
  c += (texture(uT, vUV+uTexel*vec2(-1.,-1.)).rgb+texture(uT, vUV+uTexel*vec2(1.,-1.)).rgb+texture(uT, vUV+uTexel*vec2(-1.,1.)).rgb+texture(uT, vUV+uTexel*vec2(1.,1.)).rgb)*2.0;
  o = vec4(c/12.0,1.0);
}`;
  const FS_FINAL = `#version 300 es
precision highp float;
uniform sampler2D uT; uniform sampler2D uB;
uniform vec4 uPP;   // x 노출, y 블룸, z 비네트, w 채도
uniform vec4 uFade; // rgb, a
uniform vec4 uFx;   // x 플래시, y 시간, z 속도감, w 여분
in vec2 vUV; out vec4 o;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
void main(){
  vec2 uv = vUV;
  vec3 c = texture(uT, uv).rgb;
  vec3 b = texture(uB, uv).rgb;
  c += b*uPP.y;
  c *= uPP.x;
  c = aces(c);
  float l = dot(c, vec3(0.299,0.587,0.114));
  c = mix(vec3(l), c, uPP.w);
  c = pow(c, vec3(1.0/2.2));
  vec2 q = uv-0.5; float v = dot(q,q);
  c *= 1.0-v*uPP.z;
  c += uFx.x;
  c = mix(c, uFade.rgb, uFade.a);
  c += (fract(sin(dot(gl_FragCoord.xy+uFx.y, vec2(12.9898,78.233)))*43758.5453)-0.5)/255.0;
  o = vec4(c,1.0);
}`;

  // ---------------- GL 유틸 ----------------
  function compile(type, src, name) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      console.error('셰이더 컴파일 오류 [' + name + ']\n' + log + '\n' + src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n'));
      throw new Error('shader compile: ' + name + ' ' + log);
    }
    return s;
  }
  function program(vs, fs, name) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs, name + '.vs')); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs, name + '.fs'));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const log = gl.getProgramInfoLog(p); console.error('링크 오류 [' + name + '] ' + log); throw new Error('link: ' + name + ' ' + log); }
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name); }
    return { p, u, name };
  }
  function tex2D(w, h, ifmt, fmt, type, filter) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  // ---------------- 초기화 ----------------
  G.quality = { scale: 1, shadows: 2, bloom: true, msaa: 4 };
  G.stats = { draws: 0, tris: 0, inst: 0 };
  G.env = {
    sunDir: [0.3, 0.8, 0.5], sunCol: [3, 3, 3], skyCol: [0.5, 0.6, 0.8], gndCol: [0.2, 0.2, 0.2], zenith: [0.1, 0.3, 0.8], horizon: [0.6, 0.75, 0.9],
    fogCol: [0.6, 0.7, 0.85], glowCol: [1, 0.7, 0.4], fog: 0.00028, time: 0, night: 0, lit: 0, shopLit: 0, winGain: 0, signGain: 0, poolGain: 0, cityGlow: 0,
    sunPos: [0.3, 0.8, 0.5], moonPos: [-0.3, 0.5, -0.5], sunDisc: [1, 0.9, 0.7], cloudCol: [1, 1, 1], stars: 0, clouds: 0.45, sunset: 0,
    exposure: 1, bloom: 0.55, vignette: 0.7, sat: 1.08, fade: [0, 0, 0, 0], flash: 0,
    spotP: [0, 0, 0, 0], spotD: [0, 0, 1, 0.8], glowGain: 0
  };

  G.init = function (cv) {
    canvas = G.canvas = cv;
    gl = G.gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('이 브라우저는 WebGL2를 지원하지 않습니다.');
    G.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    G.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    gl.getExtension('OES_texture_float_linear');
    G.maxSamples = gl.getParameter(gl.MAX_SAMPLES);
    G.pWorld = program(VS_WORLD(false), FS_WORLD, 'world');
    G.pInst = program(VS_WORLD(true), FS_WORLD, 'inst');
    G.pDepth = program(VS_DEPTH(false), FS_DEPTH, 'depth');
    G.pDepthI = program(VS_DEPTH(true), FS_DEPTH, 'depthI');
    G.pSky = program(VS_SKY, FS_SKY, 'sky');
    G.pWater = program(VS_WATER, FS_WATER, 'water');
    G.pGlow = program(VS_GLOW, FS_GLOW, 'glow');
    G.pBright = program(VS_FS, FS_BRIGHT, 'bright');
    G.pDown = program(VS_FS, FS_DOWN, 'down');
    G.pUp = program(VS_FS, FS_UP, 'up');
    G.pFinal = program(VS_FS, FS_FINAL, 'final');
    G.emptyVAO = gl.createVertexArray();
    G.statics = []; G.meshes = []; G.meshByName = {};
    // 그림자 맵
    G.shRes = 2048; G.sh = [mkShadow(G.shRes), mkShadow(G.shRes)];
    G.sm = [m4.create(), m4.create()]; G.shFrame = 0;
    // 동적 글로우 / 쿼드
    G.dg = mkGlowBuf(4096, true); G.sg = null;
    G.dq = [mkDynQuads(2048), mkDynQuads(1024)]; // 0: 가산, 1: 알파
    // 카메라
    G.cam = { x: 0, y: 50, z: 0, tx: 0, ty: 0, tz: -1, fov: 60, near: 0.5, far: 9000, view: m4.create(), proj: m4.create(), vp: m4.create(), ivp: m4.create(), planes: new Float32Array(24) };
    G.water = null;
    G.resize();
  };

  function mkShadow(res) {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, res, res);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fbo, res, view: m4.create(), proj: m4.create(), vp: m4.create(), planes: new Float32Array(24), valid: false };
  }
  function mkGlowBuf(cap, dyn) {
    const buf = new ArrayBuffer(cap * 20), f = new Float32Array(buf), b = new Uint8Array(buf);
    const vao = gl.createVertexArray(), vbo = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 20, 16);
    gl.bindVertexArray(null);
    return { buf, f, b, vao, vbo, n: 0, cap };
  }
  function mkDynQuads(cap) {
    const buf = new ArrayBuffer(cap * 4 * STRIDE), f = new Float32Array(buf), b = new Uint8Array(buf);
    const idx = new Uint32Array(cap * 6);
    for (let i = 0; i < cap; i++) { const o = i * 6, v = i * 4; idx[o] = v; idx[o + 1] = v + 1; idx[o + 2] = v + 2; idx[o + 3] = v; idx[o + 4] = v + 2; idx[o + 5] = v + 3; }
    const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ibo = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
    setAttribs();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { buf, f, b, vao, vbo, ibo, n: 0, cap };
  }
  function setAttribs() {
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, STRIDE, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, STRIDE, 16);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, STRIDE, 24);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, false, STRIDE, 28);
  }

  // 텍스처 배열 업로드: layers = [Uint8Array(RGBA, size*size)]
  G.uploadTextures = function (layers, size) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    const levels = Math.floor(Math.log2(size)) + 1;
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.SRGB8_ALPHA8, size, size, layers.length);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    for (let i = 0; i < layers.length; i++) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, layers[i]);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    if (G.aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, G.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(G.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    G.texArr = t;
  };

  // 정적 청크 메시
  G.addStatic = function (bk, lod) {
    if (!bk.n || !bk.idx.length) return null;
    const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ibo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, bk.buf, gl.STATIC_DRAW);
    setAttribs();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, bk.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const m = { vao, nO: bk.nO, nD: bk.nD, nA: bk.nA, min: bk.min.slice(), max: bk.max.slice(), vis: true };
    m.lod = lod; G.statics.push(m); return m;
  };
  // 인스턴스 메시
  G.mesh = function (name, bk, opt) {
    opt = opt || {};
    const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ibo = gl.createBuffer(), ivbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, bk.buf, gl.STATIC_DRAW);
    setAttribs();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, bk.idx, gl.STATIC_DRAW);
    const cap = opt.cap || 32;
    gl.bindBuffer(gl.ARRAY_BUFFER, ivbo); gl.bufferData(gl.ARRAY_BUFFER, cap * ISTRIDE, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(5 + i); gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, ISTRIDE, i * 16); gl.vertexAttribDivisor(5 + i, 1); }
    gl.bindVertexArray(null);
    const r = Math.max(Math.hypot(bk.max[0], bk.max[1], bk.max[2]), Math.hypot(bk.min[0], bk.min[1], bk.min[2]));
    const m = { name, vao, ivbo, count: bk.idx.length, inst: new Float32Array(cap * 20), n: 0, cap, gpuCap: cap, transparent: !!opt.transparent, cast: opt.cast !== false && !opt.transparent, radius: r, additive: !!opt.additive, min: bk.min, max: bk.max };
    G.meshes.push(m); G.meshByName[name] = m; return m;
  };
  // 인스턴스 추가: 반환값 = inst 배열의 float 오프셋 (20 float)
  G.put = function (m) {
    if (m.n >= m.cap) { m.cap *= 2; const a = new Float32Array(m.cap * 20); a.set(m.inst); m.inst = a; }
    return (m.n++) * 20;
  };
  // 편의: 위치/회전/색 한 번에
  G.draw = function (m, x, y, z, yaw, pitch, roll, sx, sy, sz, r, g, b, a, p0, p1, p2, p3) {
    const i = G.put(m), o = m.inst;
    SG.trs(o, i, x, y, z, yaw, pitch, roll, sx, sy, sz);
    o[i + 12] = r === undefined ? 1 : r; o[i + 13] = g === undefined ? 1 : g; o[i + 14] = b === undefined ? 1 : b; o[i + 15] = a === undefined ? 1 : a;
    o[i + 16] = p0 || 0; o[i + 17] = p1 || 0; o[i + 18] = p2 || 0; o[i + 19] = p3 || 0;
    return i;
  };
  G.sphereVisible = function (x, y, z, r) {
    const p = G.cam.planes;
    for (let i = 0; i < 6; i++) if (p[i * 4] * x + p[i * 4 + 1] * y + p[i * 4 + 2] * z + p[i * 4 + 3] < -r) return false;
    return true;
  };

  // 글로우
  G.setStaticGlow = function (arr) { // arr: [x,y,z,size,r,g,b,flags]...
    const n = arr.length / 8; const gb = mkGlowBuf(Math.max(n, 1), false);
    for (let i = 0; i < n; i++) { const o = i * 5, s = i * 8, bo = i * 20 + 16; gb.f[o] = arr[s]; gb.f[o + 1] = arr[s + 1]; gb.f[o + 2] = arr[s + 2]; gb.f[o + 3] = arr[s + 3]; gb.b[bo] = arr[s + 4]; gb.b[bo + 1] = arr[s + 5]; gb.b[bo + 2] = arr[s + 6]; gb.b[bo + 3] = arr[s + 7]; }
    gb.n = n; gl.bindBuffer(gl.ARRAY_BUFFER, gb.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, gb.buf);
    G.sg = gb;
  };
  // 동적 글로우 (flags: 1 깜빡임, 2 항상 켜짐)
  G.glow = function (x, y, z, size, r, g, b, flags) {
    const d = G.dg; if (d.n >= d.cap) return;
    const o = d.n * 5, bo = d.n * 20 + 16;
    d.f[o] = x; d.f[o + 1] = y; d.f[o + 2] = z; d.f[o + 3] = size;
    d.b[bo] = r; d.b[bo + 1] = g; d.b[bo + 2] = b; d.b[bo + 3] = flags === undefined ? 2 : flags; d.n++;
  };
  // 동적 쿼드 (which 0 가산 / 1 알파). 색은 sRGB 0..255
  G.quad = function (which, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, layer, r, g, b, a, u0, v0, u1, v1) {
    const q = G.dq[which]; if (q.n >= q.cap) return;
    if (u0 === undefined) { u0 = 0; v0 = 0; u1 = 1; v1 = 1; }
    const f = q.f, bb = q.b; let fo = q.n * 32, bo = q.n * 128;
    const P = [ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz], U = [u0, v0, u1, v0, u1, v1, u0, v1];
    for (let k = 0; k < 4; k++) {
      f[fo] = P[k * 3]; f[fo + 1] = P[k * 3 + 1]; f[fo + 2] = P[k * 3 + 2]; f[fo + 4] = U[k * 2]; f[fo + 5] = U[k * 2 + 1];
      bb[bo + 12] = 0; bb[bo + 13] = 127; bb[bo + 14] = 0; bb[bo + 15] = 0;
      bb[bo + 24] = r; bb[bo + 25] = g; bb[bo + 26] = b; bb[bo + 27] = a;
      bb[bo + 28] = layer; bb[bo + 29] = 0; bb[bo + 30] = 0; bb[bo + 31] = 0;
      fo += 8; bo += 32;
    }
    q.n++;
  };
  G.setWaterMesh = function (vertices) {
    const vao = gl.createVertexArray(), vbo = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.bindVertexArray(null);
    G.water = { vao, count: vertices.length / 3 };
  };

  // ---------------- 렌더 타깃 ----------------
  G.resize = function () {
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * G.quality.scale;
    const w = Math.max(320, Math.floor(canvas.clientWidth * dpr)), h = Math.max(200, Math.floor(canvas.clientHeight * dpr));
    if (w === G.w && h === G.h && G.fboHDR && G._msaa === G.quality.msaa) return;
    G.w = canvas.width = w; G.h = canvas.height = h; G._msaa = G.quality.msaa;
    const ifmt = G.hdr ? gl.RGBA16F : gl.RGBA8, type = G.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    const del = o => { if (!o) return; if (o.tex) gl.deleteTexture(o.tex); if (o.fbo) gl.deleteFramebuffer(o.fbo); if (o.rbc) gl.deleteRenderbuffer(o.rbc); if (o.rbd) gl.deleteRenderbuffer(o.rbd); };
    del(G.fboHDR); del(G.fboMS); if (G.bloomMips) G.bloomMips.forEach(del);
    // 해상 타깃
    const hd = { tex: tex2D(w, h, ifmt, gl.RGBA, type, gl.LINEAR), fbo: gl.createFramebuffer() };
    gl.bindFramebuffer(gl.FRAMEBUFFER, hd.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, hd.tex, 0);
    const samples = Math.min(G.quality.msaa, G.maxSamples);
    if (samples > 1) {
      const ms = { fbo: gl.createFramebuffer(), rbc: gl.createRenderbuffer(), rbd: gl.createRenderbuffer() };
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms.fbo);
      gl.bindRenderbuffer(gl.RENDERBUFFER, ms.rbc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, ifmt, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ms.rbc);
      gl.bindRenderbuffer(gl.RENDERBUFFER, ms.rbd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, ms.rbd);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { console.warn('MSAA FBO 불완전 → 끔'); del(ms); G.fboMS = null; }
      else G.fboMS = ms;
    } else G.fboMS = null;
    if (!G.fboMS) {
      hd.rbd = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, hd.fbo);
      gl.bindRenderbuffer(gl.RENDERBUFFER, hd.rbd); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, hd.rbd);
    }
    G.fboHDR = hd;
    G.bloomMips = [];
    let bw = w >> 1, bh = h >> 1;
    for (let i = 0; i < 6 && bw > 4 && bh > 4; i++) {
      const m = { tex: tex2D(bw, bh, ifmt, gl.RGBA, type, gl.LINEAR), fbo: gl.createFramebuffer(), w: bw, h: bh };
      gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.tex, 0);
      G.bloomMips.push(m); bw >>= 1; bh >>= 1;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  // ---------------- 카메라 ----------------
  function planesFrom(vp, out) {
    const r = (i, j) => vp[j * 4 + i];
    const set = (k, a, b, c, d) => { const l = Math.hypot(a, b, c) || 1; out[k * 4] = a / l; out[k * 4 + 1] = b / l; out[k * 4 + 2] = c / l; out[k * 4 + 3] = d / l; };
    set(0, r(3, 0) + r(0, 0), r(3, 1) + r(0, 1), r(3, 2) + r(0, 2), r(3, 3) + r(0, 3));
    set(1, r(3, 0) - r(0, 0), r(3, 1) - r(0, 1), r(3, 2) - r(0, 2), r(3, 3) - r(0, 3));
    set(2, r(3, 0) + r(1, 0), r(3, 1) + r(1, 1), r(3, 2) + r(1, 2), r(3, 3) + r(1, 3));
    set(3, r(3, 0) - r(1, 0), r(3, 1) - r(1, 1), r(3, 2) - r(1, 2), r(3, 3) - r(1, 3));
    set(4, r(3, 0) + r(2, 0), r(3, 1) + r(2, 1), r(3, 2) + r(2, 2), r(3, 3) + r(2, 3));
    set(5, r(3, 0) - r(2, 0), r(3, 1) - r(2, 1), r(3, 2) - r(2, 2), r(3, 3) - r(2, 3));
  }
  function aabbIn(pl, mn, mx) {
    for (let i = 0; i < 6; i++) {
      const a = pl[i * 4], b = pl[i * 4 + 1], c = pl[i * 4 + 2], d = pl[i * 4 + 3];
      if (a * (a > 0 ? mx[0] : mn[0]) + b * (b > 0 ? mx[1] : mn[1]) + c * (c > 0 ? mx[2] : mn[2]) + d < 0) return false;
    }
    return true;
  }
  G.updateCamera = function () {
    const c = G.cam;
    m4.perspective(c.proj, c.fov * Math.PI / 180, G.w / G.h, c.near, c.far);
    m4.lookAt(c.view, c.x, c.y, c.z, c.tx, c.ty, c.tz, 0, 1, 0);
    m4.mul(c.vp, c.proj, c.view); m4.invert(c.ivp, c.vp); planesFrom(c.vp, c.planes);
    let fx = c.tx - c.x, fy = c.ty - c.y, fz = c.tz - c.z; const l = Math.hypot(fx, fy, fz) || 1; c.fx = fx / l; c.fy = fy / l; c.fz = fz / l;
  };
  // 월드 좌표 → 화면 (px, CSS 기준). 뒤쪽이면 null
  G.project = function (x, y, z) {
    const m = G.cam.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (w <= 0.01) return null;
    const nx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, ny = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
    return [(nx * 0.5 + 0.5) * canvas.clientWidth, (1 - (ny * 0.5 + 0.5)) * canvas.clientHeight, w];
  };

  function setupCascade(s, cx, cy, cz, R, L) {
    const D = 900;
    let ux = 0, uy = 1, uz = 0; if (Math.abs(L[1]) > 0.97) { ux = 0; uy = 0; uz = 1; }
    m4.lookAt(s.view, cx + L[0] * D, cy + L[1] * D, cz + L[2] * D, cx, cy, cz, ux, uy, uz);
    // 텍셀 스냅
    const v = s.view, tx = 2 * R / s.res;
    const lx = v[0] * cx + v[4] * cy + v[8] * cz + v[12], ly = v[1] * cx + v[5] * cy + v[9] * cz + v[13];
    const sx = Math.round(lx / tx) * tx - lx, sy = Math.round(ly / tx) * tx - ly;
    v[12] += sx; v[13] += sy;
    m4.ortho(s.proj, -R, R, -R, R, 1, D * 2);
    m4.mul(s.vp, s.proj, s.view); planesFrom(s.vp, s.planes); s.valid = true;
  }

  function envUniforms(P) {
    const u = P.u, e = G.env, c = G.cam;
    gl.uniform3f(u.uCam, c.x, c.y, c.z);
    gl.uniform3fv(u.uSunDir, e.sunDir); gl.uniform3fv(u.uSunCol, e.sunCol); gl.uniform3fv(u.uSkyCol, e.skyCol); gl.uniform3fv(u.uGndCol, e.gndCol);
    gl.uniform3fv(u.uZenith, e.zenith); gl.uniform3fv(u.uHorizon, e.horizon); gl.uniform3fv(u.uFogCol, e.fogCol); gl.uniform3fv(u.uGlowCol, e.glowCol);
    gl.uniform4f(u.uFog, e.fog, 0, 0, 0);
    gl.uniform4f(u.uTimeV, e.time, e.night, e.lit, e.shopLit);
    gl.uniform4f(u.uGain, e.winGain, e.signGain, e.poolGain, e.cityGlow);
  }
  function worldUniforms(P, pass) {
    const u = P.u, e = G.env;
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(u.uVP, false, G.cam.vp);
    envUniforms(P);
    gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uSh0, 1); gl.uniform1i(u.uSh1, 2);
    gl.uniformMatrix4fv(u.uSM0, false, G.sh[0].vp); gl.uniformMatrix4fv(u.uSM1, false, G.sh[1].vp);
    gl.uniform4fv(u.uSpotP, e.spotP); gl.uniform4fv(u.uSpotD, e.spotD);
    const son = G.quality.shadows > 0 && G.sh[0].valid && e.shadowK > 0.02 ? 1 : 0;
    gl.uniform4f(u.uShadowP, son, 1 / G.shRes, 1 / G.shRes, G.quality.shadows > 1 && G.sh[1].valid ? 1 : 0);
    gl.uniform1i(u.uPass, pass);
  }
  function uploadInst(m) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.ivbo);
    if (m.n > m.gpuCap) { m.gpuCap = m.cap; gl.bufferData(gl.ARRAY_BUFFER, m.gpuCap * ISTRIDE, gl.DYNAMIC_DRAW); }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.inst, 0, m.n * 20);
  }

  // ---------------- 프레임 렌더 ----------------
  G.render = function () {
    const e = G.env, c = G.cam, st = G.stats; st.draws = 0; st.tris = 0; st.inst = 0;
    G.resize(); G.updateCamera();
    gl.bindVertexArray(null);
    for (const m of G.meshes) if (m.n) { uploadInst(m); st.inst += m.n; }
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    for (const m of G.statics) {
      if (!m.lod) { m.inRange = true; continue; }
      const l = m.lod, dx = Math.max(0, Math.abs(c.x - l.x) - l.half), dz = Math.max(0, Math.abs(c.z - l.z) - l.half);
      const d2 = dx * dx + dz * dz;
      m.inRange = d2 >= l.nearSq && d2 < l.farSq;
    }
    // --- 그림자 ---
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    if (G.quality.shadows > 0 && e.shadowK > 0.02) {
      G.shFrame++;
      const fl = Math.hypot(c.fx, c.fz) || 1, fx = c.fx / fl, fz = c.fz / fl;
      const fcx = (c.focus ? c.focus[0] : c.x), fcy = (c.focus ? c.focus[1] : 0), fcz = (c.focus ? c.focus[2] : c.z);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3.0);
      gl.colorMask(false, false, false, false);
      const n = G.quality.shadows > 1 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        if (k === 1 && (G.shFrame % 3) !== 0 && G.sh[1].valid) continue;
        const s = G.sh[k], R = k === 0 ? 64 : 300, ahead = k === 0 ? 34 : 170;
        setupCascade(s, fcx + fx * ahead, fcy, fcz + fz * ahead, R, e.sunDir);
        gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbo); gl.viewport(0, 0, s.res, s.res); gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.useProgram(G.pDepth.p); gl.uniformMatrix4fv(G.pDepth.u.uVP, false, s.vp);
        for (const m of G.statics) {
          if (!m.inRange || !m.nO || !aabbShadow(s, m)) continue;
          gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.nO, gl.UNSIGNED_INT, 0); st.draws++;
        }
        if (k === 0) {
          gl.useProgram(G.pDepthI.p); gl.uniformMatrix4fv(G.pDepthI.u.uVP, false, s.vp);
          for (const m of G.meshes) { if (!m.n || !m.cast) continue; gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, m.n); st.draws++; }
        }
      }
      gl.colorMask(true, true, true, true); gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    // --- 메인 패스 ---
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.fboMS ? G.fboMS.fbo : G.fboHDR.fbo);
    gl.viewport(0, 0, G.w, G.h);
    gl.clearColor(e.fogCol[0], e.fogCol[1], e.fogCol[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, G.texArr);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.sh[0].tex);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, G.sh[1].tex);
    gl.activeTexture(gl.TEXTURE0);
    worldUniforms(G.pWorld, 0);
    for (const m of G.statics) {
      m.vis = m.inRange && aabbIn(c.planes, m.min, m.max);
      if (!m.vis || !m.nO) continue;
      gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.nO, gl.UNSIGNED_INT, 0); st.draws++; st.tris += m.nO / 3;
    }
    worldUniforms(G.pInst, 0);
    for (const m of G.meshes) {
      if (!m.n || m.transparent) continue;
      gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, m.n); st.draws++; st.tris += m.count / 3 * m.n;
    }
    // 하늘
    gl.useProgram(G.pSky.p); gl.bindVertexArray(G.emptyVAO);
    { const u = G.pSky.u; gl.uniformMatrix4fv(u.uIVP, false, c.ivp); gl.uniform3f(u.uCam, c.x, c.y, c.z);
      gl.uniform3fv(u.uZenith, e.zenith); gl.uniform3fv(u.uHorizon, e.horizon); gl.uniform3fv(u.uSunPos, e.sunPos); gl.uniform3fv(u.uMoonPos, e.moonPos);
      gl.uniform3fv(u.uSunDisc, e.sunDisc); gl.uniform3fv(u.uCloudCol, e.cloudCol); gl.uniform3fv(u.uGndCol, e.gndCol);
      gl.uniform4f(u.uSkyP, e.time, e.stars, e.clouds, e.sunset); }
    gl.disable(gl.CULL_FACE);
    gl.drawArrays(gl.TRIANGLES, 0, 3); st.draws++;
    // 물
    if (G.water) {
      gl.useProgram(G.pWater.p); const u = G.pWater.u;
      gl.uniformMatrix4fv(u.uVP, false, c.vp); envUniforms(G.pWater);
      gl.bindVertexArray(G.water.vao); gl.drawArrays(gl.TRIANGLES, 0, G.water.count); st.draws++;
    }
    gl.enable(gl.CULL_FACE);
    // 데칼
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2.0, -8.0);
    worldUniforms(G.pWorld, 1);
    for (const m of G.statics) { if (!m.vis || !m.nD) continue; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.nD, gl.UNSIGNED_INT, m.nO * 4); st.draws++; }
    const qa = G.dq[1];
    if (qa.n) { gl.bindVertexArray(qa.vao); gl.bindBuffer(gl.ARRAY_BUFFER, qa.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, qa.f, 0, qa.n * 32); gl.drawElements(gl.TRIANGLES, qa.n * 6, gl.UNSIGNED_INT, 0); st.draws++; }
    // 가산: 바닥 조명
    gl.blendFunc(gl.ONE, gl.ONE);
    if (e.poolGain > 0.01) {
      gl.uniform1i(G.pWorld.u.uPass, 2);
      for (const m of G.statics) { if (!m.vis || !m.nA) continue; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.nA, gl.UNSIGNED_INT, (m.nO + m.nD) * 4); st.draws++; }
    }
    const qd = G.dq[0];
    if (qd.n) {
      gl.uniform1i(G.pWorld.u.uPass, 2); gl.uniform4f(G.pWorld.u.uGain, e.winGain, e.signGain, 1, e.cityGlow);
      gl.bindVertexArray(qd.vao); gl.bindBuffer(gl.ARRAY_BUFFER, qd.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, qd.f, 0, qd.n * 32); gl.drawElements(gl.TRIANGLES, qd.n * 6, gl.UNSIGNED_INT, 0); st.draws++;
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    // 반투명 인스턴스 (마커 등)
    gl.disable(gl.CULL_FACE);
    worldUniforms(G.pInst, 3);
    for (const m of G.meshes) {
      if (!m.n || !m.transparent) continue;
      if (m.additive) gl.blendFunc(gl.SRC_ALPHA, gl.ONE); else gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, m.n); st.draws++;
    }
    // 글로우 포인트
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(G.pGlow.p);
    gl.uniformMatrix4fv(G.pGlow.u.uVP, false, c.vp);
    gl.uniform4f(G.pGlow.u.uP, G.h / (2 * Math.tan(c.fov * Math.PI / 360)), e.glowGain, e.time, e.fog);
    if (G.sg && G.sg.n && e.glowGain > 0.01) { gl.bindVertexArray(G.sg.vao); gl.drawArrays(gl.POINTS, 0, G.sg.n); st.draws++; }
    const dg = G.dg;
    if (dg.n) { gl.bindVertexArray(dg.vao); gl.bindBuffer(gl.ARRAY_BUFFER, dg.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dg.f, 0, dg.n * 5); gl.drawArrays(gl.POINTS, 0, dg.n); st.draws++; }
    gl.disable(gl.BLEND); gl.depthMask(true);

    // --- 후처리 ---
    gl.bindVertexArray(G.emptyVAO);
    if (G.fboMS) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, G.fboMS.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, G.fboHDR.fbo);
      gl.blitFramebuffer(0, 0, G.w, G.h, 0, 0, G.w, G.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    const mips = G.bloomMips, useBloom = G.quality.bloom && mips.length > 2;
    if (useBloom) {
      let P = G.pBright; gl.useProgram(P.p); gl.uniform1i(P.u.uT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, mips[0].fbo); gl.viewport(0, 0, mips[0].w, mips[0].h);
      gl.bindTexture(gl.TEXTURE_2D, G.fboHDR.tex); gl.uniform2f(P.u.uTexel, 0.5 / G.w, 0.5 / G.h); gl.uniform1f(P.u.uTh, e.bloomTh === undefined ? 1.0 : e.bloomTh);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      P = G.pDown; gl.useProgram(P.p); gl.uniform1i(P.u.uT, 0);
      for (let i = 1; i < mips.length; i++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, mips[i].fbo); gl.viewport(0, 0, mips[i].w, mips[i].h);
        gl.bindTexture(gl.TEXTURE_2D, mips[i - 1].tex); gl.uniform2f(P.u.uTexel, 0.5 / mips[i - 1].w, 0.5 / mips[i - 1].h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      P = G.pUp; gl.useProgram(P.p); gl.uniform1i(P.u.uT, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = mips.length - 1; i > 0; i--) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, mips[i - 1].fbo); gl.viewport(0, 0, mips[i - 1].w, mips[i - 1].h);
        gl.bindTexture(gl.TEXTURE_2D, mips[i].tex); gl.uniform2f(P.u.uTexel, 0.5 / mips[i].w, 0.5 / mips[i].h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.BLEND);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, G.w, G.h);
    { const P = G.pFinal; gl.useProgram(P.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.fboHDR.tex); gl.uniform1i(P.u.uT, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, useBloom ? mips[0].tex : G.fboHDR.tex); gl.uniform1i(P.u.uB, 1);
      gl.uniform4f(P.u.uPP, e.exposure, useBloom ? e.bloom / mips.length * 2.2 : 0, e.vignette, e.sat);
      gl.uniform4fv(P.u.uFade, e.fade); gl.uniform4f(P.u.uFx, e.flash, e.time % 100, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0); }
    // 다음 프레임 준비
    for (const m of G.meshes) m.n = 0;
    G.dg.n = 0; G.dq[0].n = 0; G.dq[1].n = 0;
  };
  function aabbShadow(s, m) {
    // 광원 공간 xy 범위만 검사 (깊이는 무시: 멀리서 드리우는 그림자 포함)
    const pl = s.planes, mn = m.min, mx = m.max;
    for (let i = 0; i < 4; i++) {
      const a = pl[i * 4], b = pl[i * 4 + 1], c = pl[i * 4 + 2], d = pl[i * 4 + 3];
      if (a * (a > 0 ? mx[0] : mn[0]) + b * (b > 0 ? mx[1] : mn[1]) + c * (c > 0 ? mx[2] : mn[2]) + d < 0) return false;
    }
    return true;
  }
})();
