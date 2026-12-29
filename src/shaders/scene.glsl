// Epoch 4: Chiaroscuro PBR Engine, Soft Shadows, Water Reflections, Volumetric God-Rays
// Deeply sculpted Act I (Submerged Brutalist Cathedral) & Act II (Kinetic Clockwork & Fractal Vaults)

// Folding fractal vault SDF for Act II
float sdFractalVault(vec3 p, float pulse) {
  vec3 q = p;
  float s = 1.0;
  for (int i = 0; i < 3; i++) {
    q = abs(q) - vec3(1.55, 1.35 + pulse * 0.08, 1.45);
    q.xy *= rot(0.32 + pulse * 0.04);
    q.yz *= rot(0.18);
    float k = 1.42;
    q *= k;
    s *= k;
  }
  return (sdBox(q, vec3(0.55, 0.95, 0.55))) / s;
}

// Toothed clockwork brass gear ring in XY plane
float sdGearRing(vec3 p, float r, float w, float thick, float teeth, float angle) {
  p.xy *= rot(angle);
  float ring = max(abs(length(p.xy) - r) - w, abs(p.z) - thick);
  vec3 tp = p;
  pModPolar(tp.xy, teeth);
  float tooth = sdBox(tp - vec3(r + w + 0.14, 0.0, 0.0), vec3(0.18, 0.11, thick * 0.82));
  // Inner spokes (4 crossbars)
  vec3 sp = p;
  pModPolar(sp.xy, 6.0);
  float spoke = sdBox(sp - vec3(r * 0.55, 0.0, 0.0), vec3(r * 0.42, 0.09, thick * 0.55));
  return min(min(ring, tooth), spoke) - 0.025;
}

vec2 mapAct(vec3 p, int act) {
  float kick = uAudio1.x;
  float arp = uAudio1.w;
  float bass = uAudio1.z;
  float energy = uAudio2.z;
  vec2 res = vec2(1e5, 0.0);

  if (act == 0) {
    // ACT I: EMERGENCE — Submerged Brutalist Gothic Cathedral Nave
    // Flooded reflective water floor
    res = vec2(p.y + 2.2, 1.0);

    // Repeating cathedral bays every 8.0m along Z
    vec3 q = p;
    float bayId = floor((p.z + 4.0) / 8.0);
    q.z = mod(p.z + 4.0, 8.0) - 4.0;

    // Monumental fluted brutalist piers (left & right nave colonnade)
    vec3 pq = q;
    pq.x = abs(pq.x) - 3.9;
    // Main pier shaft with vertical architectural fluting
    float flute = 0.06 * cos(pq.z * 7.5) + 0.05 * cos(pq.x * 7.5);
    float pier = sdBox(pq - vec3(0.0, 2.6, 0.0), vec3(0.72, 5.4, 0.85)) + flute;
    // Stepped submerged plinth & upper capital cornice
    float plinth = sdBox(pq - vec3(0.0, -1.75, 0.0), vec3(1.05, 0.55, 1.15));
    float capital = sdBox(pq - vec3(0.0, 5.2, 0.0), vec3(0.98, 0.34, 1.08));
    // Outer buttress nave walls with clerestory window cutouts (lets god-rays through!)
    vec3 wq = q;
    wq.x = abs(wq.x) - 6.6;
    float outerWall = sdBox(wq - vec3(0.0, 3.0, 0.0), vec3(0.55, 6.5, 4.0));
    float clerestoryCut = sdBox(wq - vec3(0.0, 4.1, 0.0), vec3(1.2, 2.1, 1.85));
    outerWall = max(outerWall, -clerestoryCut);

    // Gothic pointed lancet arch spanning the nave
    vec3 aq = vec3(p.x, p.y - 5.6, q.z);
    float archOuter = sdBox(aq - vec3(0.0, 1.6, 0.0), vec3(4.55, 2.7, 0.62));
    // Pointed arch cutout: intersection of two offset cylinders
    float cL = length(vec2(aq.x + 1.45, aq.y + 1.0)) - 4.55;
    float cR = length(vec2(aq.x - 1.45, aq.y + 1.0)) - 4.55;
    float archCut = max(cL, cR);
    float arch = max(archOuter, -archCut);

    // Transverse ceiling vault & central spine rib
    float vaultCut = max(length(vec2(p.x + 1.5, p.y - 4.5)) - 5.1, length(vec2(p.x - 1.5, p.y - 4.5)) - 5.1);
    float ceiling = max(7.9 - p.y, -vaultCut);
    float spineRib = sdBox(vec3(p.x, p.y - 7.35, q.z), vec3(0.24, 0.32, 4.0));

    // Submerged side altar pedestals
    float stone = min(min(pier, min(plinth, capital)), min(arch, min(outerWall, min(ceiling, spineRib))));
    res = opU(res, vec2(stone, 2.0));

    // Glowing gilded sanctuary trim strips inlaid along piers (subtle amber bounce)
    float inlay = sdBox(pq - vec3(-0.74, 2.0 + sin(bayId) * 0.2, 0.0), vec3(0.05, 3.1, 0.10));
    // Distant rising golden sanctuary halo far down the nave
    vec3 altarP = p - vec3(0.0, 2.4, -34.0);
    float halo = sdTorus(altarP.xzy, vec2(2.6, 0.11));
    res = opU(res, vec2(min(inlay, halo), 4.0));
  } else if (act == 1) {
    // ACT II: THE MECHANISM — Impossible Kinetic Clockwork & Folding Fractal Vaults
    // Reflective dark slate abyssal floor
    res = vec2(p.y + 3.4, 1.0);

    vec3 q = p;
    float cellZ = floor((p.z + 5.0) / 10.0);
    q.z = mod(p.z + 5.0, 10.0) - 5.0;

    // Stepped clockwork rotation synced to arp + time
    float stepRot = uTime * 0.42 + arp * 0.22 + cellZ * 0.7;
    float gearA = sdGearRing(q - vec3(0.0, 0.6, 0.0), 4.1 + kick * 0.10, 0.36, 0.22, 24.0, stepRot);
    float gearB = sdGearRing(q - vec3(0.0, 0.6, 2.4), 2.85, 0.26, 0.16, 18.0, -stepRot * 1.35);
    float gearC = sdGearRing(q - vec3(0.0, 0.6, -2.4), 3.35, 0.22, 0.14, 20.0, stepRot * 0.85);
    res = opU(res, vec2(min(gearA, min(gearB, gearC)), 3.0));

    // Folding fractal architectural vault framing the outer tunnel (bounded outside r > 4.2)
    vec3 fq = vec3(p.x, p.y - 0.6, mod(p.z + 4.0, 8.0) - 4.0);
    float tunnelHollow = -(length(fq.xy) - 4.45);
    float vault = max(sdFractalVault(fq, kick), tunnelHollow);
    // Longitudinal obsidian beams anchoring the clockwork
    vec3 bq = fq;
    pModPolar(bq.xy, 8.0);
    float rib = sdBox(bq - vec3(4.9, 0.0, 0.0), vec3(0.45, 0.22, 4.0));
    res = opU(res, vec2(min(vault, rib), 2.0));

    // Central levitating gyroscopic astrolabe & glowing pendulum core
    vec3 gp = q - vec3(0.0, 0.6, 0.0);
    vec3 g1 = gp; g1.xz *= rot(uTime * 1.1 + cellZ); g1.xy *= rot(uTime * 0.6);
    float ast1 = sdTorus(g1, vec2(1.25 + kick * 0.14, 0.07));
    vec3 g2 = gp; g2.yz *= rot(-uTime * 1.4); g2.xy *= rot(0.7);
    float ast2 = sdTorus(g2, vec2(0.88, 0.055));
    float prism = sdOctahedron(g1, 0.42 + kick * 0.16);
    // Glowing brass energy rails along vault ribs
    float rail = sdBox(bq - vec3(4.52, 0.0, 0.0), vec3(0.06, 0.06, 4.0));
    res = opU(res, vec2(min(min(ast1, ast2), min(prism, rail)), 4.0));
  } else if (act == 2) {
    // Act III (Epoch 4 PBR baseline — deeply sculpted in Epoch 5)
    res = vec2(p.y + 2.2, 1.0);
    vec3 q = p;
    q.xy *= rot(q.z * 0.065 + sin(uTime * 0.35) * 0.25);
    q.z = mod(q.z + 3.5, 7.0) - 3.5;
    q.x = abs(q.x) - 2.9;
    float col = sdCylinder(q - vec3(0.0, 1.5, 0.0), 0.44 + 0.08 * sin(q.y * 2.5 + uTime), 4.6);
    float orb = length(vec3(p.x, p.y - 1.5 - sin(uTime) * 0.4, q.z)) - (0.68 + energy * 0.22);
    res = opU(res, vec2(col, 5.0));
    res = opU(res, vec2(orb, 6.0));
  } else if (act == 3) {
    // Act IV (Epoch 4 PBR baseline — deeply sculpted in Epoch 5)
    res = vec2(p.y + 2.4, 1.0);
    vec3 q = p - vec3(0.0, 1.8, 0.0);
    q.xz *= rot(uTime * 0.8);
    q.xy *= rot(uTime * 0.5);
    float star = sdOctahedron(q, 1.15 + kick * 0.3);
    float halo = sdTorus(q, vec2(2.7 + arp * 0.25, 0.12));
    vec3 g = p;
    g.xz = mod(g.xz + 4.0, 8.0) - 4.0;
    float spire = sdBox(g - vec3(0.0, -0.5, 0.0), vec3(0.32, 3.2, 0.32));
    res = opU(res, vec2(spire, 2.0));
    res = opU(res, vec2(min(star, halo), 7.0));
  } else {
    // Act V (Epoch 4 PBR baseline — deeply sculpted in Epoch 6)
    res = vec2(p.y + 2.2, 1.0);
    vec3 q = p - vec3(0.0, 2.6, -14.0);
    float mono = sdBox(q, vec3(1.5, 5.4, 0.8));
    float ring = sdTorus((p - vec3(0.0, 4.9, -14.0)).xzy, vec2(3.6, 0.11));
    res = opU(res, vec2(mono, 2.0));
    res = opU(res, vec2(ring, 4.0));
  }
  return res;
}

vec2 map(vec3 p) {
  return mapAct(p, int(uAct + 0.5));
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.0025, -0.0025);
  return normalize(
    e.xyy * map(p + e.xyy).x +
    e.yyx * map(p + e.yyx).x +
    e.yxy * map(p + e.yxy).x +
    e.xxx * map(p + e.xxx).x
  );
}

float calcAO(vec3 p, vec3 n) {
  float occ = 0.0, sca = 1.0;
  for (int i = 1; i <= 5; i++) {
    float h = 0.12 * float(i);
    occ += (h - map(p + n * h).x) * sca;
    sca *= 0.68;
  }
  return clamp(1.0 - 1.65 * occ, 0.08, 1.0);
}

float calcSoftShadow(vec3 ro, vec3 rd, float mint, float maxt, float k) {
  float res = 1.0;
  float t = mint;
  for (int i = 0; i < 20; i++) {
    float h = map(ro + rd * t).x;
    if (h < 0.001) return 0.08;
    res = min(res, k * h / t);
    t += clamp(h, 0.06, 0.65);
    if (t > maxt) break;
  }
  return clamp(res, 0.08, 1.0);
}

vec3 getLightDir(int act) {
  if (act == 0) return normalize(vec3(0.58, 0.68, -0.44)); // Diagonal golden clerestory shafts
  if (act == 1) return normalize(vec3(0.32, 0.55, -0.77));
  if (act == 2) return normalize(vec3(-0.35, 0.72, -0.60));
  if (act == 3) return normalize(vec3(0.20, 0.50, -0.84));
  return normalize(vec3(0.0, 0.24, -0.97));
}

vec3 getSky(vec3 rd, int act) {
  float h = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 cBot, cTop, sunCol;
  if (act == 0) {
    cBot = vec3(0.09, 0.13, 0.18); cTop = vec3(0.015, 0.03, 0.07); sunCol = vec3(1.15, 0.76, 0.34);
  } else if (act == 1) {
    cBot = vec3(0.16, 0.08, 0.04); cTop = vec3(0.02, 0.02, 0.05); sunCol = vec3(1.25, 0.68, 0.24);
  } else if (act == 2) {
    cBot = vec3(0.04, 0.14, 0.20); cTop = vec3(0.06, 0.02, 0.14); sunCol = vec3(0.38, 0.90, 1.15);
  } else if (act == 3) {
    cBot = vec3(0.24, 0.08, 0.05); cTop = vec3(0.05, 0.02, 0.10); sunCol = vec3(1.25, 0.84, 0.42);
  } else {
    cBot = vec3(0.22, 0.13, 0.11); cTop = vec3(0.02, 0.04, 0.10); sunCol = vec3(1.10, 0.78, 0.46);
  }
  vec3 col = mix(cBot, cTop, pow(h, 0.62));
  vec3 lDir = getLightDir(act);
  float sun = pow(max(dot(rd, lDir), 0.0), 28.0);
  float halo = pow(max(dot(rd, lDir), 0.0), 5.0);
  col += sunCol * (sun * 0.95 + halo * 0.22) * (0.75 + 0.3 * uAudio2.z);
  return col;
}

vec3 shadeHit(vec3 p, vec3 n, vec3 rd, float matId, int act, bool isRefl) {
  vec3 v = -rd;
  vec3 lDir = getLightDir(act);
  float diff = max(dot(n, lDir), 0.0);
  float ndv = max(dot(n, v), 0.0);
  float fres = pow(1.0 - ndv, 4.0);
  float ao = isRefl ? 0.72 : calcAO(p, n);
  float sh = isRefl ? 0.75 : calcSoftShadow(p + n * 0.03, lDir, 0.08, 18.0, 7.0);

  vec3 base = vec3(0.18, 0.20, 0.24);
  vec3 emis = vec3(0.0);
  float rough = 0.48;
  float metal = 0.1;

  if (matId < 1.5) {
    // Flooded reflective water / obsidian mirror floor
    base = (act == 1) ? vec3(0.04, 0.045, 0.06) : vec3(0.03, 0.07, 0.10);
    rough = 0.12; metal = 0.35;
  } else if (matId < 2.5) {
    // Brutalist carved basalt / gothic limestone with subtle procedural grain
    float grain = fbm3(p * 0.85);
    base = mix(vec3(0.10, 0.12, 0.15), vec3(0.26, 0.25, 0.23), grain);
    if (act == 1) base = mix(vec3(0.07, 0.08, 0.11), vec3(0.18, 0.15, 0.14), grain);
    rough = 0.58 - grain * 0.18;
    metal = (act == 1) ? 0.42 : 0.08;
  } else if (matId < 3.5) {
    // Aged clockwork brass & bronze
    float patina = fbm3(p * 1.4);
    base = mix(vec3(0.58, 0.36, 0.14), vec3(0.88, 0.66, 0.32), patina);
    rough = 0.24 + patina * 0.14;
    metal = 0.88;
  } else if (matId < 4.5) {
    // Gilded sanctuary / clockwork core emissive filaments
    base = vec3(1.0, 0.78, 0.36);
    emis = vec3(1.35, 0.78, 0.24) * (0.75 + 0.55 * uAudio1.x + 0.25 * uAudio1.w);
    rough = 0.18; metal = 0.9;
  } else if (matId < 5.5) {
    // Iridescent crystalline stone
    base = mix(vec3(0.14, 0.28, 0.40), thinFilm(ndv, 2.2 + 0.4 * sin(p.z * 0.5)), 0.45);
    rough = 0.22; metal = 0.65;
  } else if (matId < 6.5) {
    base = thinFilm(ndv, 2.8);
    emis = vec3(0.25, 0.85, 1.05) * (0.65 + 0.4 * uAudio2.z);
    rough = 0.14; metal = 0.8;
  } else {
    base = vec3(1.0, 0.85, 0.55);
    emis = vec3(1.4, 0.72, 0.26) * (0.8 + uAudio1.x * 0.6);
    rough = 0.15; metal = 0.85;
  }

  vec3 keyCol = (act == 2) ? vec3(0.60, 0.94, 1.25)
              : (act == 1) ? vec3(1.30, 0.82, 0.42)
              : vec3(1.35, 0.96, 0.56);
  vec3 fillCol = (act == 1) ? vec3(0.10, 0.16, 0.26) : vec3(0.11, 0.18, 0.28);

  vec3 f0 = mix(vec3(0.04), base, metal);
  vec3 specF = f0 + (1.0 - f0) * fres;
  float sp = ggxSpec(n, v, lDir, rough);
  vec3 kd = (1.0 - specF) * (1.0 - metal * 0.85);

  vec3 skyRefl = getSky(reflect(rd, n), act);
  vec3 direct = (kd * base / PI + specF * sp * 0.85) * keyCol * diff * sh * 2.2;
  vec3 ambient = base * fillCol * ao * (0.55 + 0.45 * n.y) + skyRefl * specF * (0.35 + 0.55 * (1.0 - rough)) * ao;

  // Warm interior sanctuary point light in Act I & II
  vec3 ptPos = (act == 0) ? vec3(0.0, 2.2, uCamPos.z - 14.0) : vec3(0.0, 0.6, uCamPos.z - 7.5);
  vec3 toPt = ptPos - p;
  float ptD = length(toPt);
  vec3 ptDir = toPt / max(ptD, 0.001);
  float ptAtt = 1.0 / (1.0 + 0.025 * ptD * ptD);
  vec3 ptCol = (act == 2) ? vec3(0.3, 0.85, 1.1) : vec3(1.2, 0.68, 0.25);
  vec3 ptLight = (base * max(dot(n, ptDir), 0.0) + specF * ggxSpec(n, v, ptDir, rough) * 0.5) * ptCol * ptAtt * (1.1 + 0.45 * uAudio1.x);

  return direct + ambient + ptLight + emis;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  int act = int(uAct + 0.5);
  mat3 cam = getCam(uCamPos, uCamTgt, uCamRoll);
  vec3 rd = normalize(cam * vec3(uv, uFov));

  float t = 0.0, tMax = 68.0;
  float matId = -1.0;
  float volAccum = 0.0;
  float coreGlow = 0.0;

  // Raymarch primary ray + accumulate volumetric god-rays / atmospheric scatter
  for (int i = 0; i < 88; i++) {
    vec3 p = uCamPos + rd * t;
    vec2 h = map(p);

    // Act I: Volumetric clerestory god-rays slanting diagonally through cathedral mist
    if (act == 0 && t > 1.5 && t < 36.0 && p.y > -2.1 && p.y < 7.2) {
      // Diagonal beam planes aligned to bay clerestory windows
      float beamZ = mod(p.z + 4.0, 8.0) - 4.0;
      float slant = p.x - (p.y - 2.6) * 0.72;
      float shaft = exp(-beamZ * beamZ * 0.55) * exp(-slant * slant * 0.22);
      float mist = 0.55 + 0.45 * noise3(p * 0.35 + vec3(0.0, -uTime * 0.14, uTime * 0.08));
      volAccum += shaft * mist * clamp(h.x, 0.04, 0.85) * 0.026;
    } else if (act == 1 && t > 1.0 && t < 32.0) {
      // Act II: Subtle glowing golden dust haze around central astrolabe axis
      float rAxis = length(p.xy - vec2(0.0, 0.6));
      float beam = exp(-rAxis * rAxis * 0.18) * (0.4 + 0.6 * uAudio1.x);
      volAccum += beam * clamp(h.x, 0.04, 0.7) * 0.015;
    }

    if (h.y >= 3.5) {
      coreGlow += 0.012 / (0.14 + h.x * h.x * 1.8);
    }

    if (h.x < 0.0022) {
      matId = h.y;
      break;
    }
    t += h.x * 0.88;
    if (t > tMax) break;
  }

  vec3 sky = getSky(rd, act);
  vec3 col = sky;

  if (matId > 0.0) {
    vec3 p = uCamPos + rd * t;
    vec3 n = calcNormal(p);

    // Flooded water ripple normal + single-bounce planar reflection for floor (matId == 1.0)
    if (matId < 1.5) {
      float waveAmp = (act == 0) ? 0.042 : (act == 1 ? 0.018 : 0.032);
      n = waterNormal(p.xz * 0.85, uTime * 0.9, waveAmp);
      col = shadeHit(p, n, rd, matId, act, false);

      // Trace reflection ray for crisp cathedral arch & clockwork reflections in water
      vec3 rrd = reflect(rd, n);
      vec3 rro = p + n * 0.04;
      float rt = 0.05, rMat = -1.0;
      for (int j = 0; j < 34; j++) {
        vec2 rh = map(rro + rrd * rt);
        if (rh.x < 0.008) { rMat = rh.y; break; }
        rt += rh.x * 1.05;
        if (rt > 34.0) break;
      }
      vec3 rCol = getSky(rrd, act);
      if (rMat > 1.5) {
        vec3 rp = rro + rrd * rt;
        vec3 rn = calcNormal(rp);
        rCol = shadeHit(rp, rn, rrd, rMat, act, true);
        float rfog = 1.0 - exp(-rt * rt * 0.0025);
        rCol = mix(rCol, getSky(rrd, act), clamp(rfog, 0.0, 1.0));
      }
      float fresW = 0.14 + 0.82 * pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
      col = mix(col, rCol, fresW * 0.78);

      // Subtle underwater caustic shimmer in Act I & III
      if (act == 0 || act == 2) {
        float csh = causticPattern(p.xz * 0.45, uTime * 0.7);
        vec3 cCol = (act == 0) ? vec3(0.85, 0.62, 0.30) : vec3(0.32, 0.85, 1.0);
        col += cCol * csh * 0.24 * exp(-t * 0.045);
      }
    } else {
      col = shadeHit(p, n, rd, matId, act, false);
    }

    // Distance exponential height-aware atmospheric fog
    float fogDens = (act == 0) ? 0.0018 : (act == 1 ? 0.0015 : 0.0013);
    float fog = 1.0 - exp(-t * t * fogDens);
    col = mix(col, sky, clamp(fog, 0.0, 1.0));
  }

  // Add volumetric golden god-rays & emissive halo scatter
  vec3 volCol = (act == 0) ? vec3(1.28, 0.86, 0.42)
              : (act == 1) ? vec3(1.18, 0.62, 0.22)
              : (act == 2) ? vec3(0.30, 0.82, 1.12)
              : vec3(1.22, 0.74, 0.34);
  col += volCol * volAccum * (0.95 + 0.35 * uAudio2.x);
  col += volCol * coreGlow * (0.016 + 0.014 * uAudio2.z);

  fragColor = vec4(max(col, vec3(0.0)), 1.0);
}
