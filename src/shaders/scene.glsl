// Epoch 1 minimal 5-act raymarching skeleton
vec2 mapAct(vec3 p, int act) {
  float kick = uAudio1.x;
  float arp = uAudio1.w;
  float energy = uAudio2.z;
  vec2 res = vec2(p.y + 2.2, 1.0); // Floor / water plane

  if (act == 0) {
    // Act I: Submerged brutalist monolithic arches
    vec3 q = p;
    q.z = mod(q.z + 4.0, 8.0) - 4.0;
    q.x = abs(q.x) - 3.2;
    float pillar = sdBox(q - vec3(0.0, 2.5, 0.0), vec3(0.7, 5.0, 0.7));
    vec3 a = vec3(p.x, p.y - 5.2, q.z);
    float arch = max(sdBox(a, vec3(3.9, 1.6, 0.75)), -(length(vec2(a.x, a.y + 1.2)) - 2.6));
    res = opU(res, vec2(min(pillar, arch), 2.0));
  } else if (act == 1) {
    // Act II: Kinetic clockwork rings & vaults
    vec3 q = p;
    q.z = mod(q.z + 5.0, 10.0) - 5.0;
    vec3 r1 = q;
    r1.xy *= rot(uTime * 0.45 + arp * 0.3);
    float ring1 = sdTorus(r1.xzy, vec2(3.6 + kick * 0.15, 0.25));
    vec3 r2 = q;
    r2.xy *= rot(-uTime * 0.7);
    float ring2 = sdTorus(r2.xzy, vec2(2.4, 0.18));
    float core = sdOctahedron(r2, 0.8 + kick * 0.25);
    res = opU(res, vec2(min(ring1, ring2), 3.0));
    res = opU(res, vec2(core, 4.0));
  } else if (act == 2) {
    // Act III: Non-Euclidean warp & cathedral spire
    vec3 q = p;
    q.xy *= rot(q.z * 0.06 + sin(uTime * 0.3) * 0.25);
    q.z = mod(q.z + 3.5, 7.0) - 3.5;
    q.x = abs(q.x) - 2.8;
    float col = sdCylinder(q - vec3(0.0, 1.5, 0.0), 0.45 + 0.1 * sin(q.y * 2.0 + uTime), 4.5);
    float orb = length(vec3(p.x, p.y - 1.5 - sin(uTime) * 0.5, q.z)) - (0.75 + energy * 0.25);
    res = opU(res, vec2(col, 5.0));
    res = opU(res, vec2(orb, 6.0));
  } else if (act == 3) {
    // Act IV: Supernova energy core
    vec3 q = p - vec3(0.0, 1.5, 0.0);
    q.xz *= rot(uTime * 0.8);
    q.xy *= rot(uTime * 0.5);
    float star = sdOctahedron(q, 1.5 + kick * 0.45);
    float halo = sdTorus(q, vec2(3.0 + arp * 0.3, 0.14));
    vec3 g = p;
    g.xz = mod(g.xz + 4.0, 8.0) - 4.0;
    float spire = sdBox(g - vec3(0.0, -0.5, 0.0), vec3(0.35, 3.0, 0.35));
    res = opU(res, vec2(spire, 2.0));
    res = opU(res, vec2(min(star, halo), 7.0));
  } else {
    // Act V: Quiet horizon & distant monolith
    vec3 q = p - vec3(0.0, 2.5, -14.0);
    float mono = sdBox(q, vec3(1.6, 5.5, 0.8));
    float ring = sdTorus((p - vec3(0.0, 4.8, -14.0)).xzy, vec2(3.6, 0.12));
    res = opU(res, vec2(mono, 2.0));
    res = opU(res, vec2(ring, 4.0));
  }
  return res;
}

vec2 map(vec3 p) {
  return mapAct(p, int(uAct + 0.5));
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.002, -0.002);
  return normalize(
    e.xyy * map(p + e.xyy).x +
    e.yyx * map(p + e.yyx).x +
    e.yxy * map(p + e.yxy).x +
    e.xxx * map(p + e.xxx).x
  );
}

float calcAO(vec3 p, vec3 n) {
  float occ = 0.0, sca = 1.0;
  for (int i = 1; i <= 4; i++) {
    float h = 0.15 * float(i);
    occ += (h - map(p + n * h).x) * sca;
    sca *= 0.7;
  }
  return clamp(1.0 - 1.5 * occ, 0.15, 1.0);
}

vec3 getSky(vec3 rd, int act) {
  float h = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 cBot, cTop, sunCol;
  if (act == 0) {
    cBot = vec3(0.06, 0.11, 0.16); cTop = vec3(0.02, 0.04, 0.09); sunCol = vec3(0.95, 0.72, 0.38);
  } else if (act == 1) {
    cBot = vec3(0.14, 0.08, 0.06); cTop = vec3(0.03, 0.03, 0.07); sunCol = vec3(1.0, 0.62, 0.25);
  } else if (act == 2) {
    cBot = vec3(0.06, 0.13, 0.18); cTop = vec3(0.08, 0.04, 0.14); sunCol = vec3(0.45, 0.88, 1.0);
  } else if (act == 3) {
    cBot = vec3(0.22, 0.09, 0.06); cTop = vec3(0.07, 0.03, 0.12); sunCol = vec3(1.0, 0.82, 0.45);
  } else {
    cBot = vec3(0.18, 0.13, 0.12); cTop = vec3(0.03, 0.05, 0.11); sunCol = vec3(0.96, 0.76, 0.52);
  }
  vec3 col = mix(cBot, cTop, pow(h, 0.65));
  vec3 sunDir = normalize(vec3(0.2, 0.28, -0.9));
  float sun = pow(max(dot(rd, sunDir), 0.0), 18.0);
  col += sunCol * sun * (0.6 + 0.3 * uAudio2.z);
  return col;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  int act = int(uAct + 0.5);
  mat3 cam = getCam(uCamPos, uCamTgt, uCamRoll);
  vec3 rd = normalize(cam * vec3(uv, uFov));

  float t = 0.0, tMax = 65.0;
  float matId = -1.0;
  float glow = 0.0;
  for (int i = 0; i < 84; i++) {
    vec3 p = uCamPos + rd * t;
    vec2 h = map(p);
    glow += 0.012 / (0.12 + abs(h.x));
    if (h.x < 0.002) {
      matId = h.y;
      break;
    }
    t += h.x * 0.9;
    if (t > tMax) break;
  }

  vec3 sky = getSky(rd, act);
  vec3 col = sky;

  if (matId > 0.0) {
    vec3 p = uCamPos + rd * t;
    vec3 n = calcNormal(p);
    vec3 lDir = normalize(vec3(0.35, 0.75, -0.55));
    float diff = max(dot(n, lDir), 0.0);
    float fres = pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
    float ao = calcAO(p, n);

    vec3 base = vec3(0.22, 0.25, 0.30);
    vec3 emis = vec3(0.0);
    if (matId < 1.5) base = vec3(0.08, 0.12, 0.16);
    else if (matId < 2.5) base = vec3(0.24, 0.23, 0.22);
    else if (matId < 3.5) base = vec3(0.68, 0.48, 0.24);
    else if (matId < 4.5) { base = vec3(0.95, 0.72, 0.32); emis = vec3(0.6, 0.38, 0.12); }
    else if (matId < 5.5) base = vec3(0.24, 0.42, 0.54);
    else if (matId < 6.5) { base = vec3(0.35, 0.85, 0.95); emis = vec3(0.25, 0.65, 0.85); }
    else { base = vec3(1.0, 0.85, 0.55); emis = vec3(1.1, 0.58, 0.22) * (0.8 + uAudio1.x * 0.6); }

    vec3 keyCol = (act == 2) ? vec3(0.65, 0.92, 1.0) : vec3(1.0, 0.84, 0.62);
    vec3 ambCol = (act == 3) ? vec3(0.22, 0.11, 0.14) : vec3(0.12, 0.16, 0.24);
    vec3 halfV = normalize(lDir - rd);
    float spec = pow(max(dot(n, halfV), 0.0), 32.0);

    col = base * (ambCol * ao + keyCol * diff * 1.15) + keyCol * spec * 0.5 + sky * fres * 0.45 + emis;
    float fog = 1.0 - exp(-t * t * 0.0014);
    col = mix(col, sky, clamp(fog, 0.0, 1.0));
  }

  vec3 glowCol = (act == 2) ? vec3(0.25, 0.75, 0.95) : vec3(0.95, 0.64, 0.28);
  col += glowCol * glow * (0.015 + 0.01 * uAudio2.z);

  fragColor = vec4(max(col, vec3(0.0)), 1.0);
}
