// Epoch 8: Compile-Time Specialized 5-Act Raymarching Shaders (#define ACT_ID 0..4)
// Packed with extra visual richness: Act I Rose-Window Tracery + Rising Embers, Act II Clockwork Hands,
// Act III Wider Iridescent Crystal Bore, Act IV 3D Orbital Plasma Sparks, Act V Flying Buttresses + Mirror Stars

float gyroid(vec3 p) {
  return dot(sin(p), cos(p.yzx));
}

float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

#if ACT_ID == 1
float sdFractalVault(vec3 p, float pulse) {
  vec3 q = p;
  float s = 1.0;
  for (int i = 0; i < 3; i++) {
    q = abs(q) - vec3(1.55, 1.35 + pulse * 0.08, 1.45);
    q.xy *= rot(0.32 + pulse * 0.04);
    q.yz *= rot(0.18);
    q *= 1.42;
    s *= 1.42;
  }
  return sdBox(q, vec3(0.55, 0.95, 0.55)) / s;
}

float sdGearRing(vec3 p, float r, float w, float thick, float teeth, float angle) {
  float dz = abs(p.z) - thick - 0.1;
  float dr = abs(length(p.xy) - r) - (w + 0.65);
  if (max(dz, dr) > 0.85) return max(dz, dr);
  p.xy *= rot(angle);
  float rxy = length(p.xy);
  float outerRing = max(abs(rxy - r) - w, abs(p.z) - thick);
  float innerRing = max(abs(rxy - (r - 0.62)) - w * 0.42, abs(p.z) - thick * 0.72);
  vec3 tp = p;
  pModPolar(tp.xy, teeth);
  float tooth = sdBox(tp - vec3(r + w + 0.13, 0.0, 0.0), vec3(0.17, 0.10, thick * 0.82));
  vec3 sp = p;
  pModPolar(sp.xy, 8.0);
  float strut = sdBox(sp - vec3(r - 0.31, 0.0, 0.0), vec3(0.31, 0.08, thick * 0.62));
  return min(min(outerRing, innerRing), min(tooth, strut)) - 0.02;
}
#endif

vec2 map(vec3 p) {
  float kick = uAudio1.x;
  float arp = uAudio1.w;
  float energy = uAudio2.z;
  vec2 res = vec2(1e5, 0.0);

#if ACT_ID == 0
  // ACT I: EMERGENCE — Submerged Brutalist Gothic Cathedral Nave + Rose-Window Altar Tracery
  res = vec2(p.y + 2.2, 1.0);
  vec3 q = p;
  float bayId = floor((p.z + 4.0) / 8.0);
  q.z = mod(p.z + 4.0, 8.0) - 4.0;

  vec3 pq = q;
  pq.x = abs(pq.x) - 3.9;
  float flute = 0.055 * cos(pq.z * 7.5) + 0.045 * cos(pq.x * 7.5);
  float pier = sdBox(pq - vec3(0.0, 2.6, 0.0), vec3(0.72, 5.4, 0.85)) + flute;
  float plinth = sdBox(pq - vec3(0.0, -1.75, 0.0), vec3(1.05, 0.55, 1.15));
  float capital = sdBox(pq - vec3(0.0, 5.2, 0.0), vec3(0.98, 0.34, 1.08));

  vec3 wq = q;
  wq.x = abs(wq.x) - 6.6;
  float outerWall = max(sdBox(wq - vec3(0.0, 3.0, 0.0), vec3(0.55, 6.5, 4.0)),
                       -sdBox(wq - vec3(0.0, 4.1, 0.0), vec3(1.2, 2.1, 1.85)));

  vec3 aq = vec3(p.x, p.y - 5.6, q.z);
  float archCut = max(length(vec2(aq.x + 1.45, aq.y + 1.0)) - 4.55,
                      length(vec2(aq.x - 1.45, aq.y + 1.0)) - 4.55);
  float arch = max(sdBox(aq - vec3(0.0, 1.6, 0.0), vec3(4.55, 2.7, 0.62)), -archCut);

  float vaultCut = max(length(vec2(p.x + 1.5, p.y - 4.5)) - 5.1,
                       length(vec2(p.x - 1.5, p.y - 4.5)) - 5.1);
  float ceiling = max(7.9 - p.y, -vaultCut);
  float spineRib = sdBox(vec3(p.x, p.y - 7.35, q.z), vec3(0.24, 0.32, 4.0));

  float stone = min(min(pier, min(plinth, capital)), min(arch, min(outerWall, min(ceiling, spineRib))));
  res = opU(res, vec2(stone, 2.0));

  float inlay = sdBox(pq - vec3(-0.74, 2.0 + sin(bayId) * 0.2, 0.0), vec3(0.05, 3.1, 0.10));
  // Distant ornate Gothic Rose-Window Sanctuary Halo with 12-fold golden tracery
  vec3 rp = p - vec3(0.0, 2.4, -34.0);
  float halo = sdTorus(rp.xzy, vec2(2.65, 0.11));
  if (length(rp) < 3.4) {
    float innerHalo = sdTorus(rp.xzy, vec2(1.45, 0.065));
    vec3 tr = rp;
    tr.xy *= rot(uTime * 0.08);
    pModPolar(tr.xy, 12.0);
    float spoke = sdBox(tr - vec3(2.05, 0.0, 0.0), vec3(0.62, 0.045, 0.06));
    halo = min(halo, min(innerHalo, spoke));
  }
  res = opU(res, vec2(min(inlay, halo), 4.0));

#elif ACT_ID == 1
  // ACT II: THE MECHANISM — Unobstructed Kinetic Clockwork, Escapement Arcs & Folding Fractal Vaults
  res = vec2(p.y + 3.6, 1.0);
  vec3 q = p;
  float cellZ = floor((p.z + 5.0) / 10.0);
  q.z = mod(p.z + 5.0, 10.0) - 5.0;

  float stepRot = uTime * 0.44 + arp * 0.24 + cellZ * 0.7;
  float gearA = sdGearRing(q - vec3(0.0, 0.6, 0.0), 4.35 + kick * 0.10, 0.30, 0.22, 24.0, stepRot);
  float gearB = sdGearRing(q - vec3(0.0, 0.6, 2.8), 3.30, 0.22, 0.15, 18.0, -stepRot * 1.35);
  float gearC = sdGearRing(q - vec3(0.0, 0.6, -2.8), 3.75, 0.22, 0.15, 20.0, stepRot * 0.85);
  // Subtle perimeter escapement tick markers
  vec3 ep = q - vec3(0.0, 0.6, 1.4);
  ep.xy *= rot(-uTime * 0.25);
  pModPolar(ep.xy, 12.0);
  float esc = sdBox(ep - vec3(2.85, 0.0, 0.0), vec3(0.24, 0.04, 0.08));
  res = opU(res, vec2(min(min(gearA, min(gearB, gearC)), esc), 3.0));

  vec3 fq = vec3(p.x, p.y - 0.6, mod(p.z + 4.0, 8.0) - 4.0);
  float rxy = length(fq.xy);
  if (rxy > 3.9) {
    float vault = max(sdFractalVault(fq, kick), -(rxy - 4.7));
    vec3 bq = fq;
    pModPolar(bq.xy, 8.0);
    float rib = sdBox(bq - vec3(5.1, 0.0, 0.0), vec3(0.45, 0.22, 4.0));
    float rail = sdBox(bq - vec3(4.65, 0.0, 0.0), vec3(0.06, 0.06, 4.0));
    res = opU(res, vec2(min(vault, rib), 2.0));
    res = opU(res, vec2(rail, 4.0));
  }

  vec3 gp = p - vec3(0.0, 0.6, uCamPos.z - 12.5);
  if (length(gp) < 2.6) {
    vec3 g1 = gp; g1.xz *= rot(uTime * 1.1); g1.xy *= rot(uTime * 0.65);
    float ast1 = sdTorus(g1, vec2(1.15 + kick * 0.14, 0.06));
    vec3 g2 = gp; g2.yz *= rot(-uTime * 1.45); g2.xy *= rot(0.75);
    float ast2 = sdTorus(g2, vec2(0.80, 0.05));
    float prism = sdOctahedron(g1, 0.36 + kick * 0.12);
    res = opU(res, vec2(min(min(ast1, ast2), prism), 4.0));
  }

#elif ACT_ID == 2
  // ACT III: METAMORPHOSIS — Non-Euclidean Warped Crystal Cathedral (expanded 4.45 bore), Thin-Film PBR & Caustics
  res = vec2(p.y + 2.6, 1.0);

  vec3 wp = p;
  float twist = p.z * 0.085 + sin(uTime * 0.35 + p.z * 0.04) * 0.36;
  wp.y -= 1.6;
  wp.xy *= rot(twist);

  vec3 rq = wp;
  float bay = floor((wp.z + 3.5) / 7.0);
  rq.z = mod(wp.z + 3.5, 7.0) - 3.5;

  vec3 pp = rq;
  pModPolar(pp.xy, 6.0);
  float ribArc = sdBox(pp - vec3(4.45 + 0.32 * sin(wp.z * 0.22 + uTime), 0.0, 0.0), vec3(0.32, 0.23, 3.5));
  float ringFrame = max(abs(length(rq.xy) - 4.48) - 0.35, abs(rq.z) - 0.40);
  vec3 ob = pp - vec3(3.48, 0.0, 0.0);
  ob.xz *= rot(uTime * 0.3 + bay);
  float crystal = sdOctahedron(ob * vec3(1.2, 0.55, 1.2), 0.68) * 0.8;
  float archSurf = smin(min(ribArc, ringFrame), crystal, 0.35);
  res = opU(res, vec2(archSurf * 0.85, 5.0));

  if (abs(p.z - uCamPos.z) > 3.4) {
    vec3 cp = vec3(p.x - sin(bay * 1.7 + uTime * 0.6) * 0.62, p.y - (1.7 + cos(bay * 1.3 + uTime * 0.7) * 0.38), rq.z);
    if (length(cp) < 2.1) {
      vec3 c1 = cp; c1.xz *= rot(uTime * 0.9 + bay); c1.xy *= rot(uTime * 0.5);
      float morph = smin(sdOctahedron(c1, 0.56 + kick * 0.13), length(c1) - 0.42, 0.24);
      float halo = sdTorus(c1, vec2(0.88 + arp * 0.12, 0.042));
      res = opU(res, vec2(morph, 5.5));
      res = opU(res, vec2(halo, 6.0));
    }
  }

#elif ACT_ID == 3
  // ACT IV: SUPERNOVA / CLIMAX — Astrophysical Plasma Core, Accretion Rings & Continuous Obsidian Crown
  res = vec2(p.y + 2.6, 1.0);

  vec3 sp = p - vec3(0.0, 2.5, 0.0);
  if (length(sp) < 6.0) {
    vec3 q0 = sp;
    q0.xz *= rot(uTime * 0.75); q0.xy *= rot(uTime * 0.45);
    float disp = 0.12 * gyroid(q0 * 2.8 + uTime * 1.8);
    float core = length(q0) - (0.95 + kick * 0.20 + disp);
    vec3 r1 = sp; r1.xy *= rot(0.45 + uTime * 0.5); r1.xz *= rot(uTime * 0.9);
    float ring1 = sdTorus(r1, vec2(2.05 + arp * 0.15, 0.06 + kick * 0.02));
    vec3 r2 = sp; r2.yz *= rot(-0.65 - uTime * 0.6); r2.xz *= rot(-uTime * 0.7);
    float ring2 = sdTorus(r2, vec2(3.05 + energy * 0.16, 0.05));
    vec3 r3 = sp; r3.xy *= rot(-0.35 + sin(uTime * 0.4) * 0.4); r3.yz *= rot(uTime * 0.35);
    float ring3 = sdTorus(r3, vec2(4.20, 0.042));
    res = opU(res, vec2(min(min(core, ring1), min(ring2, ring3)), 7.0));
  }

  float rXZ = length(p.xz);
  float crownBound = max(abs(rXZ - 12.8) - 2.4, p.y - 12.0);
  if (crownBound < res.x) {
    vec3 cp = p;
    pModPolar(cp.xz, 12.0);
    vec3 s1 = cp - vec3(12.8, 3.6, 0.0);
    float taper = clamp((s1.y + 6.0) * 0.055, 0.0, 0.55);
    float flute = 0.04 * cos(s1.z * 9.0);
    float spire1 = sdBox(s1, vec3(0.78 - taper * 0.45, 7.8, 0.68 - taper * 0.35)) + flute;
    float fin = sdBox(cp - vec3(11.4, 1.2, 0.0), vec3(1.15, 3.6, 0.16));
    res = opU(res, vec2(min(spire1, fin), 2.0));
    float vein = sdBox(cp - vec3(11.96, 3.0, 0.0), vec3(0.05, 6.2, 0.08));
    res = opU(res, vec2(vein, 4.0));
  }
  float outerBound = max(abs(rXZ - 19.5) - 1.8, p.y - 18.0);
  if (outerBound < res.x) {
    vec3 op = p;
    pModPolar(op.xz, 12.0);
    float spire2 = sdBox(op - vec3(19.5, 6.5, 0.0), vec3(1.15, 11.5, 1.05));
    res = opU(res, vec2(spire2, 2.0));
  }

#else
  // ACT V: QUIET HORIZON — Ruined Gothic Cathedral Silhouette, Flying Buttresses & Broken Halo
  res = vec2(p.y + 2.2, 1.0);
  vec3 cp = p - vec3(0.0, -2.2, -24.0);
  if (abs(cp.z) < 7.5 && abs(cp.x) < 13.5 && cp.y < 14.5) {
    float isle = sdBox(cp - vec3(0.0, 0.45, 0.0), vec3(10.0, 0.65, 3.6));
    float step2 = sdBox(cp - vec3(0.0, 1.15, 0.0), vec3(7.8, 0.45, 2.8));

    vec3 sp = cp - vec3(0.0, 5.2, 0.0);
    float taper = clamp(sp.y * 0.14, 0.0, 1.25);
    float centralTower = sdBox(sp, vec3(1.85 - taper * 0.85, 5.2, 1.45 - taper * 0.65));
    vec3 np = cp - vec3(0.0, 11.0, 0.0);
    float needle = sdCylinder(np, max(0.04, 0.55 - (np.y + 1.5) * 0.16), 2.1);

    // Delicate Gothic flying buttresses bridging bell towers to central nave
    vec3 fb = vec3(abs(cp.x) - 3.1, cp.y - 4.4, cp.z);
    fb.xy *= rot(0.45);
    float buttress = sdBox(fb, vec3(1.5, 0.20, 0.35));

    vec3 bt = vec3(abs(cp.x) - 4.8, cp.y - 4.2, cp.z);
    float bTaper = clamp((bt.y + 2.0) * 0.08, 0.0, 0.55);
    float bellTower = max(sdBox(bt, vec3(1.05 - bTaper * 0.4, 4.4, 1.1 - bTaper * 0.35)),
                         -sdBox(bt - vec3(0.0, 1.1, 0.0), vec3(0.36, 1.6, 1.6)));

    vec3 wp = vec3(abs(cp.x) - 7.7, cp.y - 2.3, cp.z);
    float wing = max(sdBox(wp, vec3(1.6, 2.2, 0.85)), -(length(vec2(abs(cp.x) - 7.7, cp.y - 2.1)) - 0.85));

    float portal = max(length(vec2(cp.x + 0.45, cp.y - 2.3)) - 1.35, length(vec2(cp.x - 0.45, cp.y - 2.3)) - 1.35);
    centralTower = max(centralTower, -min(portal, sdBox(cp - vec3(0.0, 1.8, 0.0), vec3(0.82, 1.2, 2.0))));

    float cath = min(min(isle, step2), min(min(centralTower, min(needle, buttress)), min(bellTower, wing)));
    res = opU(res, vec2(cath, 2.0));

    vec3 hp = cp - vec3(0.0, 6.4, -1.6);
    float halo = max(sdTorus(hp.xzy, vec2(5.1, 0.11)), -(length(hp - vec3(3.4, 3.8, 0.0)) - 1.35));
    float beacon = sdBox(cp - vec3(0.0, 2.1, -0.3), vec3(0.18, 1.35, 0.12));
    res = opU(res, vec2(min(halo, beacon), 4.0));
  }
#endif
  return res;
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.003, -0.003);
  return normalize(
    e.xyy * map(p + e.xyy).x +
    e.yyx * map(p + e.yyx).x +
    e.yxy * map(p + e.yxy).x +
    e.xxx * map(p + e.xxx).x
  );
}

float calcAO(vec3 p, vec3 n) {
  float occ = 0.0, sca = 1.0;
  for (int i = 1; i <= 3; i++) {
    float h = 0.18 * float(i);
    occ += (h - map(p + n * h).x) * sca;
    sca *= 0.65;
  }
  return clamp(1.0 - 1.6 * occ, 0.10, 1.0);
}

float calcSoftShadow(vec3 ro, vec3 rd, float mint, float maxt, float k) {
  float res = 1.0;
  float t = mint;
  for (int i = 0; i < 12; i++) {
    float h = map(ro + rd * t).x;
    if (h < 0.002) return 0.06;
    res = min(res, k * h / t);
    t += clamp(h, 0.10, 1.05);
    if (t > maxt) break;
  }
  return clamp(res, 0.06, 1.0);
}

vec3 getLightDir() {
#if ACT_ID == 0
  return normalize(vec3(0.58, 0.68, -0.44));
#elif ACT_ID == 1
  return normalize(vec3(0.32, 0.55, -0.77));
#elif ACT_ID == 2
  return normalize(vec3(-0.35, 0.72, -0.60));
#elif ACT_ID == 3
  return normalize(vec3(0.0, 0.35, -0.94));
#else
  return normalize(vec3(0.0, 0.12, -0.99));
#endif
}

vec3 getSky(vec3 rd) {
  float h = clamp(rd.y, 0.0, 1.0);
  vec3 lDir = getLightDir();
#if ACT_ID == 4
  // Act V: Deep velvet midnight-indigo zenith for crisp credit legibility + tight ember-gold horizon
  vec3 horiz = vec3(0.66, 0.27, 0.11);
  vec3 mid = vec3(0.042, 0.025, 0.082);
  vec3 zen = vec3(0.006, 0.011, 0.038);
  vec3 col = mix(horiz, mid, smoothstep(0.0, 0.12, h));
  col = mix(col, zen, smoothstep(0.09, 0.34, h));
  float sDot = max(dot(rd, lDir), 0.0);
  col += vec3(1.30, 0.65, 0.24) * (pow(sDot, 60.0) * 1.10 + pow(sDot, 16.0) * 0.16 * (1.0 - smoothstep(0.08, 0.24, h)));
  // Crisp pinpoint circular twinkling stars (also visible in mirror water reflections!)
  if (rd.y > 0.06) {
    vec2 sp = rd.xz / max(rd.y + 0.35, 0.2) * 58.0;
    vec2 id = floor(sp);
    vec2 gv = fract(sp) - 0.5;
    float st = hash21(id);
    if (st > 0.962) {
      vec2 jOff = vec2(hash21(id + 17.3), hash21(id + 41.7)) - 0.5;
      float pt = smoothstep(0.11, 0.015, length(gv - jOff * 0.55));
      float tw = 0.55 + 0.45 * sin(uTime * 2.4 + st * 120.0);
      vec3 sCol = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.88, 0.72), fract(st * 19.7));
      col += sCol * pt * smoothstep(0.06, 0.26, rd.y) * tw * 1.25;
    }
  }
  return col;
#else
#if ACT_ID == 0
  vec3 cBot = vec3(0.06, 0.09, 0.14), cTop = vec3(0.01, 0.02, 0.05), sunCol = vec3(1.15, 0.74, 0.32);
#elif ACT_ID == 1
  vec3 cBot = vec3(0.08, 0.035, 0.02), cTop = vec3(0.012, 0.012, 0.03), sunCol = vec3(1.15, 0.58, 0.18);
#elif ACT_ID == 2
  vec3 cBot = vec3(0.02, 0.07, 0.13), cTop = vec3(0.035, 0.012, 0.09), sunCol = vec3(0.32, 0.88, 1.20);
#else
  vec3 cBot = vec3(0.10, 0.028, 0.024), cTop = vec3(0.012, 0.007, 0.042), sunCol = vec3(1.30, 0.70, 0.25);
#endif
  vec3 col = mix(cBot, cTop, pow(clamp(rd.y * 0.5 + 0.5, 0.0, 1.0), 0.65));
  float sun = pow(max(dot(rd, lDir), 0.0), 30.0);
  float halo = pow(max(dot(rd, lDir), 0.0), 5.0);
  col += sunCol * (sun * 0.85 + halo * 0.16) * (0.75 + 0.25 * uAudio2.z);
#if ACT_ID == 2
  float aur = sin(rd.x * 7.0 + uTime * 0.6) * cos(rd.z * 5.0 - uTime * 0.4);
  col += vec3(0.10, 0.48, 0.68) * smoothstep(0.3, 0.95, aur) * smoothstep(0.0, 0.6, rd.y) * 0.28;
#elif ACT_ID == 3
  float neb = 0.5 + 0.5 * gyroid(rd * 5.5 + vec3(0.0, uTime * 0.2, 0.0));
  col += mix(vec3(0.32, 0.045, 0.16), vec3(0.82, 0.32, 0.08), neb) * 0.18 * (1.0 - abs(rd.y));
#endif
  return col;
#endif
}

vec3 shadeHit(vec3 p, vec3 n, vec3 rd, float matId, bool isRefl) {
  vec3 v = -rd;
  vec3 lDir = getLightDir();
  float diff = max(dot(n, lDir), 0.0);
  float ndv = max(dot(n, v), 0.0);
  float fres = pow(1.0 - ndv, 4.0);
  float ao = isRefl ? 0.72 : calcAO(p, n);
  float sh = isRefl ? 0.75 : calcSoftShadow(p + n * 0.03, lDir, 0.08, 16.0, 7.0);

  vec3 base = vec3(0.14, 0.16, 0.20), emis = vec3(0.0);
  float rough = 0.46, metal = 0.1;
  float gTex = 0.5 + 0.33 * gyroid(p * 1.1);

  if (matId < 1.5) {
#if ACT_ID == 1
    base = vec3(0.025, 0.028, 0.04); rough = 0.12;
#elif ACT_ID == 3
    base = vec3(0.03, 0.018, 0.025); rough = 0.11;
#elif ACT_ID == 4
    base = vec3(0.018, 0.032, 0.060); rough = 0.07;
#else
    base = vec3(0.02, 0.045, 0.075); rough = 0.12;
#endif
    metal = 0.40;
  } else if (matId < 2.5) {
#if ACT_ID == 1
    base = mix(vec3(0.04, 0.045, 0.065), vec3(0.13, 0.10, 0.09), gTex); rough = 0.48; metal = 0.50;
#elif ACT_ID == 3
    base = vec3(0.035, 0.032, 0.048); rough = 0.34; metal = 0.52;
#elif ACT_ID == 4
    base = mix(vec3(0.025, 0.028, 0.048), vec3(0.08, 0.07, 0.09), gTex); rough = 0.52; metal = 0.12;
#else
    base = mix(vec3(0.07, 0.09, 0.12), vec3(0.22, 0.21, 0.19), gTex); rough = 0.55 - gTex * 0.16; metal = 0.10;
#endif
  } else if (matId < 3.5) {
    base = mix(vec3(0.46, 0.27, 0.09), vec3(0.84, 0.60, 0.26), gTex);
    rough = 0.22 + gTex * 0.12; metal = 0.90;
  } else if (matId < 4.5) {
    base = vec3(1.0, 0.78, 0.36);
    emis = vec3(1.30, 0.72, 0.22) * (0.72 + 0.50 * uAudio1.x + 0.22 * uAudio1.w);
    rough = 0.18; metal = 0.9;
  } else if (matId < 5.25) {
    vec3 iri = thinFilm(ndv, 2.3 + 0.6 * sin(p.z * 0.35 + gTex * 1.8));
    base = mix(vec3(0.04, 0.08, 0.16), iri * 0.72, 0.55);
    float cRib = causticPattern(p.xz * 0.35 + p.y * 0.25, uTime * 0.75);
    emis = mix(vec3(0.12, 0.65, 0.95), vec3(0.72, 0.35, 0.98), gTex) * cRib * 0.42;
    rough = 0.15; metal = 0.80;
  } else if (matId < 5.75) {
    base = thinFilm(ndv, 3.1 + 0.5 * uAudio2.y);
    emis = base * (0.18 + 0.35 * fres + 0.22 * uAudio1.x);
    rough = 0.08; metal = 0.96;
  } else if (matId < 6.5) {
    base = vec3(0.45, 0.95, 1.0);
    emis = vec3(0.28, 0.88, 1.22) * (0.75 + 0.50 * uAudio1.w);
    rough = 0.12; metal = 0.85;
  } else {
    float hot = 0.5 + 0.5 * gyroid(p * 2.8 + uTime * 2.2);
    base = vec3(1.0, 0.88, 0.62);
    emis = mix(vec3(1.40, 0.42, 0.08), vec3(1.90, 1.40, 0.80), hot) * (0.85 + 0.55 * uAudio1.x);
    rough = 0.14; metal = 0.80;
  }

#if ACT_ID == 2
  vec3 keyCol = vec3(0.55, 0.92, 1.25), fillCol = vec3(0.08, 0.05, 0.18);
  vec3 ptPos = vec3(0.0, 1.8, uCamPos.z - 9.0), ptCol = vec3(0.28, 0.85, 1.15);
  float ptMul = 1.0, ptFall = 0.028;
#elif ACT_ID == 3
  vec3 keyCol = vec3(1.40, 0.82, 0.40), fillCol = vec3(0.08, 0.032, 0.085);
  vec3 ptPos = vec3(0.0, 2.5, 0.0), ptCol = vec3(1.50, 0.74, 0.26);
  float ptMul = 2.2, ptFall = 0.016;
#elif ACT_ID == 4
  vec3 keyCol = vec3(1.30, 0.88, 0.48), fillCol = vec3(0.04, 0.055, 0.13);
  vec3 ptPos = vec3(0.0, 4.2, -25.6), ptCol = vec3(1.18, 0.66, 0.24);
  float ptMul = 1.0, ptFall = 0.028;
#elif ACT_ID == 1
  vec3 keyCol = vec3(1.25, 0.78, 0.38), fillCol = vec3(0.08, 0.12, 0.20);
  vec3 ptPos = vec3(0.0, 0.6, uCamPos.z - 12.5), ptCol = vec3(1.18, 0.66, 0.24);
  float ptMul = 1.0, ptFall = 0.028;
#else
  vec3 keyCol = vec3(1.32, 0.92, 0.52), fillCol = vec3(0.08, 0.12, 0.20);
  vec3 ptPos = vec3(0.0, 2.2, uCamPos.z - 14.0), ptCol = vec3(1.18, 0.66, 0.24);
  float ptMul = 1.0, ptFall = 0.028;
#endif

  vec3 f0 = mix(vec3(0.04), base, metal);
  vec3 specF = f0 + (1.0 - f0) * fres;
  float sp = ggxSpec(n, v, lDir, rough);
  vec3 kd = (1.0 - specF) * (1.0 - metal * 0.85);

  vec3 skyRefl = getSky(reflect(rd, n));
  vec3 direct = (kd * base / PI + specF * sp * 0.85) * keyCol * diff * sh * 2.1;
  vec3 ambient = base * fillCol * ao * (0.55 + 0.45 * n.y) + skyRefl * specF * (0.30 + 0.52 * (1.0 - rough)) * ao;

  vec3 toPt = ptPos - p;
  float ptD = length(toPt);
  vec3 ptDir = toPt / max(ptD, 0.001);
  float ptAtt = ptMul / (1.0 + ptFall * ptD * ptD);
  vec3 ptLight = (base * max(dot(n, ptDir), 0.0) + specF * ggxSpec(n, v, ptDir, rough) * 0.55) * ptCol * ptAtt * (0.95 + 0.40 * uAudio1.x);

  return direct + ambient + ptLight + emis;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  mat3 cam = getCam(uCamPos, uCamTgt, uCamRoll);
  vec3 rd = normalize(cam * vec3(uv, uFov));

  float t = 0.0, tMax = 68.0, matId = -1.0, coreGlow = 0.0;
  for (int i = 0; i < 62; i++) {
    vec3 p = uCamPos + rd * t;
    vec2 h = map(p);
    if (h.y >= 3.5) coreGlow += 0.0065 / (0.20 + h.x * h.x * 2.8);
    if (h.x < 0.0022 + t * 0.0006) { matId = h.y; break; }
    t += h.x * 0.92;
    if (t > tMax) break;
  }

  vec3 sky = getSky(rd);
  vec3 col = sky;
  float hitDist = (matId > 0.0) ? t : tMax;

  if (matId > 0.0) {
    vec3 p = uCamPos + rd * t;
    vec3 n = calcNormal(p);

    if (matId < 1.5) {
#if ACT_ID == 0
      n = waterNormal(p.xz * 0.80, uTime * 0.85, 0.034);
#elif ACT_ID == 1
      n = waterNormal(p.xz * 0.80, uTime * 0.85, 0.014);
#elif ACT_ID == 4
      n = waterNormal(p.xz * 0.55, uTime * 0.52, 0.015);
#else
      n = waterNormal(p.xz * 0.80, uTime * 0.85, 0.024);
#endif
      col = shadeHit(p, n, rd, matId, false);

      vec3 rrd = reflect(rd, n);
      vec3 rCol = getSky(rrd);
      if (t < 32.0) {
        vec3 rro = p + n * 0.04;
        float rt = 0.08, rMat = -1.0;
        for (int j = 0; j < 18; j++) {
          vec2 rh = map(rro + rrd * rt);
          if (rh.x < 0.015 + rt * 0.0025) { rMat = rh.y; break; }
          rt += rh.x * 1.12;
          if (rt > 36.0) break;
        }
        if (rMat > 1.5) {
          vec3 rp = rro + rrd * rt;
          rCol = shadeHit(rp, calcNormal(rp), rrd, rMat, true);
          rCol = mix(rCol, getSky(rrd), clamp(1.0 - exp(-rt * rt * 0.0018), 0.0, 1.0));
        }
      }
      float fresW = 0.16 + 0.80 * pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
#if ACT_ID == 4
      col = mix(col, rCol, fresW * 0.88);
#else
      col = mix(col, rCol, fresW * 0.78);
#endif
#if ACT_ID == 0
      col += vec3(0.88, 0.64, 0.30) * causticPattern(p.xz * 0.42, uTime * 0.65) * 0.24 * exp(-t * 0.055);
#elif ACT_ID == 2
      col += vec3(0.26, 0.85, 1.12) * causticPattern(p.xz * 0.42, uTime * 0.65) * 0.24 * exp(-t * 0.055);
#endif
    } else {
      col = shadeHit(p, n, rd, matId, false);
    }

#if ACT_ID == 0
    float fogDens = 0.0016;
#elif ACT_ID == 1
    float fogDens = 0.0012;
#elif ACT_ID == 2
    float fogDens = 0.0011;
#elif ACT_ID == 3
    float fogDens = 0.00065;
#else
    float fogDens = 0.00020;
#endif
    col = mix(col, sky, clamp(1.0 - exp(-t * t * fogDens), 0.0, 1.0));
  }

  // Per-act specialized 12-step Volumetric Pass + Floating Embers (Act I) & Orbital Plasma Sparks (Act IV)
#if ACT_ID < 4
  float jit = ign(gl_FragCoord.xy);
  float vMax = min(hitDist, (ACT_ID == 3) ? 24.0 : 32.0);
  float vStep = vMax / 12.0;
  vec3 volSum = vec3(0.0);
  for (int k = 0; k < 12; k++) {
    float vt = (float(k) + jit) * vStep;
    vec3 vp = uCamPos + rd * vt;
#if ACT_ID == 0
    float beamZ = mod(vp.z + 4.0, 8.0) - 4.0;
    float slant = vp.x - (vp.y - 2.6) * 0.72;
    float shaft = exp(-beamZ * beamZ * 0.62) * exp(-slant * slant * 0.26) * smoothstep(-2.2, 0.5, vp.y);
    float mist = 0.55 + 0.35 * gyroid(vp * 0.45 + vec3(0.0, -uTime * 0.2, uTime * 0.1));
    // Rising golden cathedral dust motes shimmering inside light shafts
    vec3 mp = vp * 1.15 - vec3(0.0, uTime * 0.35, 0.0);
    vec3 mid = floor(mp);
    float mote = smoothstep(0.11, 0.02, length(fract(mp) - 0.5)) * step(0.88, hash31(mid));
    volSum += vec3(1.25, 0.82, 0.38) * (shaft * mist * 0.048 + mote * (0.25 + shaft * 1.6) * 0.18) * vStep;
#elif ACT_ID == 1
    float rAx = length(vp.xy - vec2(0.0, 0.6));
    float haze = exp(-rAx * rAx * 0.30) * (0.35 + 0.55 * uAudio1.x);
    volSum += vec3(1.15, 0.58, 0.20) * haze * vStep * 0.012;
#elif ACT_ID == 2
    float rAx = length(vp.xy - vec2(0.0, 1.6));
    float wisp = exp(-rAx * rAx * 0.24) * (0.5 + 0.5 * sin(vp.z * 0.6 - uTime * 1.4));
    vec3 cV = mix(vec3(0.16, 0.75, 1.05), vec3(0.72, 0.32, 1.05), 0.5 + 0.5 * sin(vp.z * 0.25 + uTime));
    volSum += cV * wisp * vStep * 0.013;
#else
    vec3 sp = vp - vec3(0.0, 2.5, 0.0);
    float r = length(sp);
    float corona = exp(-r * 0.58) * (0.62 + 0.50 * uAudio1.x);
    vec3 dir = sp / max(r, 0.001);
    float angA = atan(dir.z, dir.x);
    float angB = asin(clamp(dir.y, -1.0, 1.0));
    float streak = pow(0.5 + 0.5 * sin(angA * 14.0 + uTime * 0.8) * cos(angB * 10.0 - uTime * 0.6), 5.0);
    // Crisp 3D orbital plasma ember sparks racing outward around the supernova
    vec3 pk = sp; pk.xz *= rot(uTime * 0.35);
    vec3 pc = floor(pk * 0.85);
    float spark = smoothstep(0.10, 0.015, length(fract(pk * 0.85) - 0.5)) * step(0.90, hash31(pc)) * exp(-r * 0.14);
    vec3 pCol = mix(vec3(1.38, 0.52, 0.14), vec3(1.85, 1.32, 0.68), streak);
    volSum += pCol * (corona * (0.34 + streak * 0.58) * 0.056 + spark * 0.42) * vStep;
#endif
  }
  col += volSum * (0.90 + 0.25 * uAudio2.x);
#endif

#if ACT_ID == 2
  vec3 glowCol = vec3(0.24, 0.82, 1.15);
#elif ACT_ID == 3
  vec3 glowCol = vec3(1.35, 0.65, 0.20);
#else
  vec3 glowCol = vec3(1.15, 0.68, 0.25);
#endif
  col += glowCol * coreGlow * (0.010 + 0.011 * uAudio2.z);

  fragColor = vec4(max(col, vec3(0.0)), 1.0);
}
