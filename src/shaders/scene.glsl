// Epoch 5: Sculpted Acts I-IV + Optimized Bounding Volumes, 16-Step Volumetric Pass & Gyroid PBR

// Fast 3D gyroid architectural vein/patina texture (10x faster than 3-oct fBm)
float gyroid(vec3 p) {
  return dot(sin(p), cos(p.yzx));
}

// Folding fractal vault SDF for Act II (bounded outside central flight corridor)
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

// Hollow unobstructed toothed clockwork brass gear ring (inner corridor stays 100% open!)
float sdGearRing(vec3 p, float r, float w, float thick, float teeth, float angle) {
  float dz = abs(p.z) - thick - 0.1;
  float dr = abs(length(p.xy) - r) - (w + 0.65);
  if (max(dz, dr) > 0.85) return max(dz, dr); // Fast bounding shell
  p.xy *= rot(angle);
  float rxy = length(p.xy);
  float outerRing = max(abs(rxy - r) - w, abs(p.z) - thick);
  float innerRing = max(abs(rxy - (r - 0.62)) - w * 0.42, abs(p.z) - thick * 0.72);
  vec3 tp = p;
  pModPolar(tp.xy, teeth);
  float tooth = sdBox(tp - vec3(r + w + 0.13, 0.0, 0.0), vec3(0.17, 0.10, thick * 0.82));
  // Short radial struts ONLY between inner ring and outer ring (never crossing center!)
  vec3 sp = p;
  pModPolar(sp.xy, 8.0);
  float strut = sdBox(sp - vec3(r - 0.31, 0.0, 0.0), vec3(0.31, 0.08, thick * 0.62));
  return min(min(outerRing, innerRing), min(tooth, strut)) - 0.02;
}

vec2 mapAct(vec3 p, int act) {
  float kick = uAudio1.x;
  float arp = uAudio1.w;
  float energy = uAudio2.z;
  vec2 res = vec2(1e5, 0.0);

  if (act == 0) {
    // ACT I: EMERGENCE — Submerged Brutalist Gothic Cathedral Nave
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
    float halo = sdTorus((p - vec3(0.0, 2.4, -34.0)).xzy, vec2(2.6, 0.11));
    res = opU(res, vec2(min(inlay, halo), 4.0));

  } else if (act == 1) {
    // ACT II: THE MECHANISM — Unobstructed Kinetic Clockwork & Folding Fractal Vaults
    res = vec2(p.y + 3.6, 1.0);
    vec3 q = p;
    float cellZ = floor((p.z + 5.0) / 10.0);
    q.z = mod(p.z + 5.0, 10.0) - 5.0;

    float stepRot = uTime * 0.44 + arp * 0.24 + cellZ * 0.7;
    float gearA = sdGearRing(q - vec3(0.0, 0.6, 0.0), 4.35 + kick * 0.10, 0.30, 0.22, 24.0, stepRot);
    float gearB = sdGearRing(q - vec3(0.0, 0.6, 2.8), 3.30, 0.22, 0.15, 18.0, -stepRot * 1.35);
    float gearC = sdGearRing(q - vec3(0.0, 0.6, -2.8), 3.75, 0.22, 0.15, 20.0, stepRot * 0.85);
    res = opU(res, vec2(min(gearA, min(gearB, gearC)), 3.0));

    // Bounding-volume gated folding fractal vault around outer perimeter (r > 4.6)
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

    // Floating astrolabe beacon suspended cleanly ahead of the camera along the open axis
    vec3 gp = p - vec3(0.0, 0.6, uCamPos.z - 12.5);
    if (length(gp) < 2.6) {
      vec3 g1 = gp; g1.xz *= rot(uTime * 1.1); g1.xy *= rot(uTime * 0.65);
      float ast1 = sdTorus(g1, vec2(1.15 + kick * 0.14, 0.06));
      vec3 g2 = gp; g2.yz *= rot(-uTime * 1.45); g2.xy *= rot(0.75);
      float ast2 = sdTorus(g2, vec2(0.80, 0.05));
      float prism = sdOctahedron(g1, 0.36 + kick * 0.12);
      res = opU(res, vec2(min(min(ast1, ast2), prism), 4.0));
    }

  } else if (act == 2) {
    // ACT III: METAMORPHOSIS — Non-Euclidean Warped Crystal Cathedral, Thin-Film PBR & Caustics
    res = vec2(p.y + 2.6, 1.0);

    // Non-Euclidean helical space warp along Z
    vec3 wp = p;
    float twist = p.z * 0.085 + sin(uTime * 0.35 + p.z * 0.04) * 0.38;
    wp.y -= 1.6;
    wp.xy *= rot(twist);

    vec3 rq = wp;
    float bay = floor((wp.z + 3.5) / 7.0);
    rq.z = mod(wp.z + 3.5, 7.0) - 3.5;

    // 6-fold radial non-Euclidean Gothic crystal ribs arching over the warped tunnel
    vec3 pp = rq;
    pModPolar(pp.xy, 6.0);
    float ribArc = sdBox(pp - vec3(4.1 + 0.35 * sin(wp.z * 0.22 + uTime), 0.0, 0.0), vec3(0.32, 0.24, 3.5));
    // Sculpted transverse warped arch ring every 7m
    float ringFrame = max(abs(length(rq.xy) - 4.15) - 0.38, abs(rq.z) - 0.42);
    // Floating crystalline obelisk buttresses along the tunnel sides
    vec3 ob = pp - vec3(3.15, 0.0, 0.0);
    ob.xz *= rot(uTime * 0.3 + bay);
    float crystal = sdOctahedron(ob * vec3(1.2, 0.55, 1.2), 0.72) * 0.8;
    float archSurf = smin(min(ribArc, ringFrame), crystal, 0.35);
    res = opU(res, vec2(archSurf * 0.85, 5.0));

    // Levitating liquid-mercury / iridescent faceted reliquary orbs down the axis (offset clear of camera)
    vec3 cp = vec3(p.x - sin(bay * 1.7 + uTime * 0.6) * 0.75, p.y - (1.7 + cos(bay * 1.3 + uTime * 0.7) * 0.45), rq.z);
    if (length(cp) < 2.2) {
      vec3 c1 = cp; c1.xz *= rot(uTime * 0.9 + bay); c1.xy *= rot(uTime * 0.5);
      float morph = smin(sdOctahedron(c1, 0.62 + kick * 0.14), length(c1) - 0.46, 0.25);
      float halo = sdTorus(c1, vec2(0.95 + arp * 0.14, 0.045));
      res = opU(res, vec2(morph, 5.5));
      res = opU(res, vec2(halo, 6.0));
    }

  } else if (act == 3) {
    // ACT IV: SUPERNOVA / CLIMAX — Astrophysical Plasma Core, Accretion Rings & Silhouetted Cathedral Crown
    res = vec2(p.y + 2.6, 1.0);

    // Central Supernova Core + 3 Counter-Rotating Braided Accretion Rings at (0, 2.5, 0)
    vec3 sp = p - vec3(0.0, 2.5, 0.0);
    float dCore = length(sp);
    if (dCore < 6.2) {
      vec3 q0 = sp;
      q0.xz *= rot(uTime * 0.75); q0.xy *= rot(uTime * 0.45);
      // Turbulent plasma surface displacement
      float disp = 0.14 * gyroid(q0 * 2.6 + uTime * 1.6);
      float core = length(q0) - (1.02 + kick * 0.22 + disp);
      // Three tilted braided orbital accretion rings
      vec3 r1 = sp; r1.xy *= rot(0.45 + uTime * 0.5); r1.xz *= rot(uTime * 0.9);
      float ring1 = sdTorus(r1, vec2(2.15 + arp * 0.16, 0.065 + kick * 0.025));
      vec3 r2 = sp; r2.yz *= rot(-0.65 - uTime * 0.6); r2.xz *= rot(-uTime * 0.7);
      float ring2 = sdTorus(r2, vec2(3.10 + energy * 0.18, 0.055));
      vec3 r3 = sp; r3.xy *= rot(-0.35 + sin(uTime * 0.4) * 0.4); r3.yz *= rot(uTime * 0.35);
      float ring3 = sdTorus(r3, vec2(4.25, 0.045));
      res = opU(res, vec2(min(min(core, ring1), min(ring2, ring3)), 7.0));
    }

    // Crown of 12 Towering Silhouetted Obsidian Cathedral Spires encircling the Supernova
    float rXZ = length(p.xz);
    if (rXZ > 6.5 && rXZ < 22.0) {
      vec3 cp = p;
      pModPolar(cp.xz, 12.0);
      // Inner monumental Gothic buttress spire at r = 9.5
      vec3 s1 = cp - vec3(9.5, 3.2, 0.0);
      float taper = clamp((s1.y + 5.8) * 0.06, 0.0, 0.55);
      float spire1 = sdBox(s1, vec3(0.75 - taper * 0.5, 7.2, 0.65 - taper * 0.4));
      // Flying buttress fin reaching inward
      float fin = sdBox(cp - vec3(8.2, 1.4, 0.0), vec3(1.1, 3.6, 0.18));
      // Outer colossal monolith ring at r = 16.5
      float spire2 = sdBox(cp - vec3(16.5, 5.5, 0.0), vec3(1.1, 10.5, 1.0));
      res = opU(res, vec2(min(min(spire1, fin), spire2), 2.0));
      // Molten gold energy veins running up the inner spire faces
      float vein = sdBox(cp - vec3(8.72, 2.8, 0.0), vec3(0.05, 5.8, 0.08));
      res = opU(res, vec2(vein, 4.0));
    }

  } else {
    // Act V (baseline — deeply sculpted in Epoch 6)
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
  for (int i = 1; i <= 4; i++) {
    float h = 0.14 * float(i);
    occ += (h - map(p + n * h).x) * sca;
    sca *= 0.65;
  }
  return clamp(1.0 - 1.55 * occ, 0.10, 1.0);
}

float calcSoftShadow(vec3 ro, vec3 rd, float mint, float maxt, float k) {
  float res = 1.0;
  float t = mint;
  for (int i = 0; i < 16; i++) {
    float h = map(ro + rd * t).x;
    if (h < 0.0015) return 0.08;
    res = min(res, k * h / t);
    t += clamp(h, 0.08, 0.85);
    if (t > maxt) break;
  }
  return clamp(res, 0.08, 1.0);
}

vec3 getLightDir(int act) {
  if (act == 0) return normalize(vec3(0.58, 0.68, -0.44));
  if (act == 1) return normalize(vec3(0.32, 0.55, -0.77));
  if (act == 2) return normalize(vec3(-0.35, 0.72, -0.60));
  if (act == 3) return normalize(vec3(0.0, 0.35, -0.94));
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
    cBot = vec3(0.03, 0.15, 0.22); cTop = vec3(0.07, 0.02, 0.16); sunCol = vec3(0.36, 0.92, 1.25);
  } else if (act == 3) {
    cBot = vec3(0.20, 0.06, 0.04); cTop = vec3(0.03, 0.015, 0.09); sunCol = vec3(1.35, 0.78, 0.32);
  } else {
    cBot = vec3(0.22, 0.13, 0.11); cTop = vec3(0.02, 0.04, 0.10); sunCol = vec3(1.10, 0.78, 0.46);
  }
  vec3 col = mix(cBot, cTop, pow(h, 0.62));
  vec3 lDir = getLightDir(act);
  float sun = pow(max(dot(rd, lDir), 0.0), 28.0);
  float halo = pow(max(dot(rd, lDir), 0.0), 5.0);
  col += sunCol * (sun * 0.95 + halo * 0.22) * (0.75 + 0.3 * uAudio2.z);

  // Act III aurora shimmer & Act IV supernova nebula / radial particle streaks in sky
  if (act == 2) {
    float aur = sin(rd.x * 7.0 + uTime * 0.6) * cos(rd.z * 5.0 - uTime * 0.4);
    col += vec3(0.12, 0.52, 0.72) * smoothstep(0.25, 0.95, aur) * smoothstep(0.0, 0.6, rd.y) * 0.35;
  } else if (act == 3) {
    float neb = 0.5 + 0.5 * gyroid(rd * 5.5 + vec3(0.0, uTime * 0.2, 0.0));
    col += mix(vec3(0.45, 0.08, 0.22), vec3(0.95, 0.42, 0.12), neb) * 0.22 * (1.0 - abs(rd.y));
  }
  return col;
}

vec3 shadeHit(vec3 p, vec3 n, vec3 rd, float matId, int act, bool isRefl) {
  vec3 v = -rd;
  vec3 lDir = getLightDir(act);
  float diff = max(dot(n, lDir), 0.0);
  float ndv = max(dot(n, v), 0.0);
  float fres = pow(1.0 - ndv, 4.0);
  float ao = isRefl ? 0.72 : calcAO(p, n);
  float sh = isRefl ? 0.75 : calcSoftShadow(p + n * 0.03, lDir, 0.08, 16.0, 7.0);

  vec3 base = vec3(0.18, 0.20, 0.24);
  vec3 emis = vec3(0.0);
  float rough = 0.46;
  float metal = 0.1;
  float gTex = 0.5 + 0.33 * gyroid(p * 1.1);

  if (matId < 1.5) {
    base = (act == 1) ? vec3(0.04, 0.045, 0.06) : (act == 3 ? vec3(0.05, 0.03, 0.04) : vec3(0.03, 0.07, 0.10));
    rough = 0.11; metal = 0.38;
  } else if (matId < 2.5) {
    base = mix(vec3(0.09, 0.11, 0.14), vec3(0.25, 0.24, 0.22), gTex);
    if (act == 1) base = mix(vec3(0.06, 0.07, 0.10), vec3(0.18, 0.15, 0.13), gTex);
    if (act == 3) base = mix(vec3(0.04, 0.04, 0.06), vec3(0.14, 0.11, 0.13), gTex);
    rough = 0.56 - gTex * 0.16;
    metal = (act == 1 || act == 3) ? 0.45 : 0.10;
  } else if (matId < 3.5) {
    base = mix(vec3(0.56, 0.35, 0.13), vec3(0.90, 0.68, 0.32), gTex);
    rough = 0.22 + gTex * 0.12;
    metal = 0.90;
  } else if (matId < 4.5) {
    base = vec3(1.0, 0.78, 0.36);
    emis = vec3(1.35, 0.78, 0.24) * (0.75 + 0.55 * uAudio1.x + 0.25 * uAudio1.w);
    rough = 0.18; metal = 0.9;
  } else if (matId < 5.25) {
    // Act III Iridescent Thin-Film Warped Crystal Cathedral
    vec3 iri = thinFilm(ndv, 2.3 + 0.6 * sin(p.z * 0.35 + gTex * 2.0));
    base = mix(vec3(0.10, 0.18, 0.28), iri, 0.62);
    // Projected caustics dancing across the warped cathedral ribs
    float cRib = causticPattern(p.xz * 0.35 + p.y * 0.25, uTime * 0.75);
    emis = mix(vec3(0.15, 0.68, 0.95), vec3(0.75, 0.42, 0.98), gTex) * cRib * 0.55;
    rough = 0.16; metal = 0.75;
  } else if (matId < 5.75) {
    // Act III Liquid-Mercury Thin-Film Reliquary Prism
    base = thinFilm(ndv, 3.1 + 0.5 * uAudio2.y);
    emis = base * (0.28 + 0.35 * fres + 0.25 * uAudio1.x);
    rough = 0.08; metal = 0.96;
  } else if (matId < 6.5) {
    base = vec3(0.45, 0.95, 1.0);
    emis = vec3(0.32, 0.92, 1.25) * (0.85 + 0.55 * uAudio1.w);
    rough = 0.12; metal = 0.85;
  } else {
    // Act IV Supernova Incandescent Plasma & Accretion Rings
    float hot = 0.5 + 0.5 * gyroid(p * 2.8 + uTime * 2.2);
    base = vec3(1.0, 0.88, 0.62);
    emis = mix(vec3(1.45, 0.46, 0.10), vec3(1.85, 1.38, 0.78), hot) * (0.85 + 0.55 * uAudio1.x);
    rough = 0.14; metal = 0.80;
  }

  vec3 keyCol = (act == 2) ? vec3(0.58, 0.95, 1.28)
              : (act == 1) ? vec3(1.30, 0.82, 0.42)
              : (act == 3) ? vec3(1.45, 0.86, 0.44)
              : vec3(1.35, 0.96, 0.56);
  vec3 fillCol = (act == 2) ? vec3(0.16, 0.10, 0.28)
               : (act == 3) ? vec3(0.18, 0.08, 0.16)
               : vec3(0.11, 0.18, 0.28);

  vec3 f0 = mix(vec3(0.04), base, metal);
  vec3 specF = f0 + (1.0 - f0) * fres;
  float sp = ggxSpec(n, v, lDir, rough);
  vec3 kd = (1.0 - specF) * (1.0 - metal * 0.85);

  vec3 skyRefl = getSky(reflect(rd, n), act);
  vec3 direct = (kd * base / PI + specF * sp * 0.85) * keyCol * diff * sh * 2.2;
  vec3 ambient = base * fillCol * ao * (0.55 + 0.45 * n.y) + skyRefl * specF * (0.35 + 0.55 * (1.0 - rough)) * ao;

  // Dynamic point light (central Supernova core in Act IV; moving sanctuary beacon in Acts I-III)
  vec3 ptPos = (act == 3) ? vec3(0.0, 2.5, 0.0)
             : (act == 0) ? vec3(0.0, 2.2, uCamPos.z - 14.0)
             : (act == 1) ? vec3(0.0, 0.6, uCamPos.z - 12.5)
             : vec3(0.0, 1.8, uCamPos.z - 9.0);
  vec3 toPt = ptPos - p;
  float ptD = length(toPt);
  vec3 ptDir = toPt / max(ptD, 0.001);
  float ptAtt = (act == 3) ? (2.6 / (1.0 + 0.014 * ptD * ptD)) : (1.15 / (1.0 + 0.025 * ptD * ptD));
  vec3 ptCol = (act == 2) ? vec3(0.32, 0.88, 1.18)
             : (act == 3) ? vec3(1.55, 0.78, 0.30)
             : vec3(1.22, 0.68, 0.25);
  vec3 ptLight = (base * max(dot(n, ptDir), 0.0) + specF * ggxSpec(n, v, ptDir, rough) * 0.6) * ptCol * ptAtt * (1.0 + 0.45 * uAudio1.x);

  return direct + ambient + ptLight + emis;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  int act = int(uAct + 0.5);
  mat3 cam = getCam(uCamPos, uCamTgt, uCamRoll);
  vec3 rd = normalize(cam * vec3(uv, uFov));

  float t = 0.0, tMax = 66.0;
  float matId = -1.0;
  float coreGlow = 0.0;

  // Fast adaptive-epsilon raymarch (72 steps max)
  for (int i = 0; i < 72; i++) {
    vec3 p = uCamPos + rd * t;
    vec2 h = map(p);
    if (h.y >= 3.5) {
      coreGlow += 0.011 / (0.16 + h.x * h.x * 2.0);
    }
    float eps = 0.002 + t * 0.00055;
    if (h.x < eps) {
      matId = h.y;
      break;
    }
    t += h.x * 0.90;
    if (t > tMax) break;
  }

  vec3 sky = getSky(rd, act);
  vec3 col = sky;
  float hitDist = (matId > 0.0) ? t : tMax;

  if (matId > 0.0) {
    vec3 p = uCamPos + rd * t;
    vec3 n = calcNormal(p);

    if (matId < 1.5) {
      float waveAmp = (act == 0) ? 0.036 : (act == 1 ? 0.015 : (act == 3 ? 0.025 : 0.030));
      n = waterNormal(p.xz * 0.80, uTime * 0.85, waveAmp);
      col = shadeHit(p, n, rd, matId, act, false);

      // Fast 24-step planar reflection pass
      vec3 rrd = reflect(rd, n);
      vec3 rro = p + n * 0.04;
      float rt = 0.06, rMat = -1.0;
      for (int j = 0; j < 24; j++) {
        vec2 rh = map(rro + rrd * rt);
        if (rh.x < 0.01 + rt * 0.002) { rMat = rh.y; break; }
        rt += rh.x * 1.08;
        if (rt > 32.0) break;
      }
      vec3 rCol = getSky(rrd, act);
      if (rMat > 1.5) {
        vec3 rp = rro + rrd * rt;
        vec3 rn = calcNormal(rp);
        rCol = shadeHit(rp, rn, rrd, rMat, act, true);
        rCol = mix(rCol, getSky(rrd, act), clamp(1.0 - exp(-rt * rt * 0.0025), 0.0, 1.0));
      }
      float fresW = 0.14 + 0.82 * pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
      col = mix(col, rCol, fresW * 0.78);

      // Soft anti-aliased underwater caustics in Acts I & III
      if (act == 0 || act == 2) {
        float csh = causticPattern(p.xz * 0.42, uTime * 0.65);
        vec3 cCol = (act == 0) ? vec3(0.88, 0.64, 0.30) : vec3(0.28, 0.88, 1.12);
        col += cCol * csh * 0.28 * exp(-t * 0.055);
      }
    } else {
      col = shadeHit(p, n, rd, matId, act, false);
    }

    float fogDens = (act == 0) ? 0.0017 : (act == 1 ? 0.0014 : (act == 3 ? 0.0009 : 0.0013));
    col = mix(col, sky, clamp(1.0 - exp(-t * t * fogDens), 0.0, 1.0));
  }

  // Dedicated 16-step jittered volumetric pass (god-rays in Act I, axis dust in II, aurora mist in III, supernova plasma rays & light-streaks in IV)
  float jit = hash21(gl_FragCoord.xy + fract(uTime) * 37.0);
  float vMax = min(hitDist, (act == 3) ? 26.0 : 34.0);
  float vStep = vMax / 16.0;
  vec3 volSum = vec3(0.0);

  if (act <= 3) {
    for (int k = 0; k < 16; k++) {
      float vt = (float(k) + jit) * vStep;
      vec3 vp = uCamPos + rd * vt;
      if (act == 0) {
        float beamZ = mod(vp.z + 4.0, 8.0) - 4.0;
        float slant = vp.x - (vp.y - 2.6) * 0.72;
        float shaft = exp(-beamZ * beamZ * 0.58) * exp(-slant * slant * 0.24) * smoothstep(-2.2, 0.5, vp.y);
        float mist = 0.55 + 0.35 * gyroid(vp * 0.45 + vec3(0.0, -uTime * 0.2, uTime * 0.1));
        volSum += vec3(1.30, 0.86, 0.42) * shaft * mist * vStep * 0.055;
      } else if (act == 1) {
        float rAx = length(vp.xy - vec2(0.0, 0.6));
        float haze = exp(-rAx * rAx * 0.20) * (0.45 + 0.55 * uAudio1.x);
        volSum += vec3(1.20, 0.65, 0.24) * haze * vStep * 0.025;
      } else if (act == 2) {
        float rAx = length(vp.xy - vec2(0.0, 1.6));
        float wisp = exp(-rAx * rAx * 0.16) * (0.5 + 0.5 * sin(vp.z * 0.6 - uTime * 1.4));
        vec3 cV = mix(vec3(0.18, 0.78, 1.05), vec3(0.75, 0.35, 1.05), 0.5 + 0.5 * sin(vp.z * 0.25 + uTime));
        volSum += cV * wisp * vStep * 0.028;
      } else {
        // Act IV: Supernova volumetric corona + radial particle light-streaks!
        vec3 sp = vp - vec3(0.0, 2.5, 0.0);
        float r = length(sp);
        float corona = exp(-r * 0.42) * (0.8 + 0.6 * uAudio1.x);
        // Radial volumetric rays + outward racing light-streaks
        vec3 dir = sp / max(r, 0.001);
        float angA = atan(dir.z, dir.x);
        float angB = asin(clamp(dir.y, -1.0, 1.0));
        float streak = pow(0.5 + 0.5 * sin(angA * 14.0 + uTime * 0.8) * cos(angB * 10.0 - uTime * 0.6), 4.0);
        float pulseR = pow(0.5 + 0.5 * sin(r * 1.8 - uTime * 5.2 + angA * 2.0), 6.0);
        vec3 pCol = mix(vec3(1.45, 0.58, 0.16), vec3(1.75, 1.25, 0.65), streak);
        volSum += pCol * (corona * 0.55 + corona * streak * 0.85 + exp(-r * 0.22) * pulseR * streak * 1.15) * vStep * 0.095;
      }
    }
  }

  col += volSum * (0.92 + 0.28 * uAudio2.x);
  vec3 glowCol = (act == 2) ? vec3(0.28, 0.85, 1.18)
               : (act == 3) ? vec3(1.42, 0.72, 0.24)
               : vec3(1.18, 0.72, 0.28);
  col += glowCol * coreGlow * (0.015 + 0.015 * uAudio2.z);

  fragColor = vec4(max(col, vec3(0.0)), 1.0);
}
