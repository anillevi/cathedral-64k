// Epoch 4 Shared GLSL Math, SDF Primitives, Folding, PBR, Caustics & Thin-Film Helpers
#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uAct;
uniform float uActT;
uniform vec4 uAudio1; // x:kick, y:snare, z:bass, w:arp
uniform vec4 uAudio2; // x:pad, y:lead, z:energy, w:beatPhase
uniform vec3 uCamPos;
uniform vec3 uCamTgt;
uniform float uCamRoll;
uniform float uFov;

const float PI = 3.14159265;
const float TAU = 6.28318530;

mat2 rot(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
        mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
        mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float fbm3(vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise3(p);
    p = p * 2.04 + vec3(13.7, 7.1, 19.3);
    a *= 0.5;
  }
  return v;
}

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float sdBoxFrame(vec3 p, vec3 b, float e) {
  p = abs(p) - b;
  vec3 q = abs(p + e) - e;
  return min(min(
    length(max(vec3(p.x, q.y, q.z), 0.0)) + min(max(p.x, max(q.y, q.z)), 0.0),
    length(max(vec3(q.x, p.y, q.z), 0.0)) + min(max(q.x, max(p.y, q.z)), 0.0)),
    length(max(vec3(q.x, q.y, p.z), 0.0)) + min(max(q.x, max(q.y, p.z)), 0.0));
}

float sdCylinder(vec3 p, float r, float h) {
  vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

float sdOctahedron(vec3 p, float s) {
  p = abs(p);
  return (p.x + p.y + p.z - s) * 0.57735027;
}

// Polar repetition for clockwork gear teeth & radial cathedral columns
float pModPolar(inout vec2 p, float rep) {
  float ang = TAU / rep;
  float a = atan(p.y, p.x) + ang * 0.5;
  float c = floor(a / ang);
  a = mod(a, ang) - ang * 0.5;
  p = vec2(cos(a), sin(a)) * length(p);
  return c;
}

vec2 opU(vec2 a, vec2 b) {
  return (a.x < b.x) ? a : b;
}

// Fast animated water wave height & normal perturbation
vec3 waterNormal(vec2 p, float t, float amp) {
  vec2 d = vec2(0.0);
  float f = 1.15, a = amp;
  mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    vec2 q = p * f;
    float w = sin(q.x + t * (1.2 + float(i) * 0.35)) * cos(q.y - t * (0.9 + float(i) * 0.25));
    d.x += a * cos(q.x + t * (1.2 + float(i) * 0.35)) * cos(q.y - t * (0.9 + float(i) * 0.25)) * f;
    d.y += -a * sin(q.x + t * (1.2 + float(i) * 0.35)) * sin(q.y - t * (0.9 + float(i) * 0.25)) * f;
    p = m * p;
    f *= 1.85;
    a *= 0.48;
  }
  return normalize(vec3(-d.x, 1.0, -d.y));
}

// Procedural thin-film spectral iridescence (optical path interference)
vec3 thinFilm(float cosT, float thickness) {
  float opd = thickness * sqrt(max(0.05, 1.0 - 0.55 * (1.0 - cosT * cosT)));
  return 0.55 + 0.45 * cos(TAU * (opd * vec3(1.0, 1.18, 1.38) + vec3(0.0, 0.33, 0.67)));
}

// Fast caustic interference pattern
float causticPattern(vec2 uv, float t) {
  vec2 p = uv * 1.4;
  float c = 0.0;
  for (int i = 0; i < 3; i++) {
    p = mat2(0.8, -0.6, 0.6, 0.8) * p * 1.32 + vec2(t * 0.22, -t * 0.17);
    c += abs(sin(p.x + sin(p.y + t * 0.4)) + cos(p.y + cos(p.x - t * 0.3)));
  }
  return pow(clamp(1.0 - c * 0.22, 0.0, 1.0), 3.0);
}

// Cook-Torrance GGX specular term
float ggxSpec(vec3 n, vec3 v, vec3 l, float rough) {
  vec3 h = normalize(v + l);
  float ndh = max(dot(n, h), 0.0);
  float ndv = max(dot(n, v), 0.001);
  float ndl = max(dot(n, l), 0.001);
  float a = rough * rough;
  float a2 = a * a;
  float denom = ndh * ndh * (a2 - 1.0) + 1.0;
  float D = a2 / (PI * denom * denom + 1e-5);
  float k = (rough + 1.0) * (rough + 1.0) * 0.125;
  float G = (ndv / (ndv * (1.0 - k) + k)) * (ndl / (ndl * (1.0 - k) + k));
  return (D * G) / (4.0 * ndv * ndl + 1e-4);
}

mat3 getCam(vec3 ro, vec3 ta, float roll) {
  vec3 cw = normalize(ta - ro);
  vec3 cp = vec3(sin(roll), cos(roll), 0.0);
  vec3 cu = normalize(cross(cw, cp));
  vec3 cv = cross(cu, cw);
  return mat3(cu, cv, cw);
}
