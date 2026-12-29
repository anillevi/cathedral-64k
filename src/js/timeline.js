// Shared 90-second Musical Score, Deterministic Envelopes, Act Choreography & Camera Rig
const DURATION = 90.0;
const BPM = 120.0;
const BEAT_SEC = 60.0 / BPM; // 0.500s per beat, 0.125s per 16th note
const STEP_SEC = BEAT_SEC * 0.25;

const ACTS = [
  { id: 0, roman: 'I',   name: 'EMERGENCE',      start: 0,  end: 18 },
  { id: 1, roman: 'II',  name: 'THE MECHANISM',  start: 18, end: 36 },
  { id: 2, roman: 'III', name: 'METAMORPHOSIS',  start: 36, end: 56 },
  { id: 3, roman: 'IV',  name: 'SUPERNOVA',      start: 56, end: 76 },
  { id: 4, roman: 'V',   name: 'QUIET HORIZON',  start: 76, end: 90 }
];

// 4-bar chord progressions per act (MIDI note arrays: [root, fifth, third, ninth/seventh])
const CHORDS = [
  // Act I: D minor9 -> Bb maj7 -> F maj9 -> Asus4
  [[38, 50, 57, 64, 65], [34, 46, 53, 57, 62], [41, 53, 60, 64, 67], [33, 45, 52, 57, 62]],
  // Act II: Dm -> C/E -> Bb -> A7sus4
  [[38, 50, 57, 60, 65], [36, 48, 55, 60, 64], [34, 46, 53, 58, 62], [33, 45, 52, 57, 64]],
  // Act III: Dm9 -> Bbmaj7 -> Fmaj9 -> C6/9
  [[38, 50, 57, 64, 69], [34, 46, 53, 62, 65], [41, 53, 60, 67, 69], [36, 48, 55, 62, 67]],
  // Act IV: Supernova Anthem (Dm -> Bb -> F -> C -> Gm -> Dm -> Bb -> A)
  [[38, 50, 57, 65, 69], [34, 46, 53, 62, 69], [41, 53, 60, 65, 72], [36, 48, 55, 64, 71]],
  // Act V: Quiet Horizon (Dsus2 -> Bbmaj7#11 -> Gsus2 -> Dsus2)
  [[38, 50, 57, 64, 69], [34, 46, 53, 64, 69], [43, 55, 62, 69, 74], [38, 50, 57, 64, 74]]
];

// Rhythmic 16-step patterns per act (1 = accent, 0.6 = ghost, 0 = rest)
const KICK_PAT = [
  [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0], // Act I
  [1,0,0,0, 1,0,0,0, 1,0,0,0.6, 1,0,0,0], // Act II
  [1,0,0,0, 1,0,0,0.5, 1,0,0.6,0, 1,0,0,0], // Act III
  [1,0,0,0.5, 1,0,0,0, 1,0,0.6,0, 1,0,0.5,0], // Act IV
  [0.5,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0]  // Act V heartbeat
];

const SNARE_PAT = [
  [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
  [0,0,0,0, 0.85,0,0,0, 0,0,0,0, 0.9,0,0.35,0],
  [0,0,0,0, 1.0,0,0,0, 0,0,0,0, 1.0,0,0,0.4],
  [0,0,0,0, 1.0,0,0,0.35, 0,0,0,0, 1.0,0,0.45,0.35],
  [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0]
];

// 16-step melodic motif intervals (semitones above D4 = 62) for Acts III & IV lead
const LEAD_A3 = [0,-1,3,-1, 7,-1,5,3, 2,-1,-2,-1, 0,-1,-1,-1,  5,-1,7,-1, 10,-1,9,7, 5,-1,3,-1, 2,-1,-1,-1];
const LEAD_A4 = [12,-1,10,12, 15,-1,14,12, 10,-1,7,-1, 12,-1,10,7,  8,-1,10,12, 15,-1,17,15, 14,-1,12,10, 12,-1,-1,-1];

// 16-step clockwork arp indices into current chord + octaves
const ARP_IDX = [0,2,3,4, 2,4,3,1, 0,3,4,2, 4,3,2,1];

// Sparse FM glass chime steps in Act I & V
const CHIME_NOTES = [69, 74, 76, 77, 81, 74, 72, 69, 76, 81, 86, 81];

function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function getActInfo(t) {
  const tc = clamp(t, 0, DURATION - 0.0001);
  for (let i = 0; i < ACTS.length; i++) {
    if (tc < ACTS[i].end) {
      const a = ACTS[i];
      return {
        act: a.id,
        roman: a.roman,
        name: a.name,
        actT: (tc - a.start) / (a.end - a.start),
        localT: tc - a.start
      };
    }
  }
  const last = ACTS[ACTS.length - 1];
  return { act: last.id, roman: last.roman, name: last.name, actT: 1, localT: last.end - last.start };
}

function getStepHitDecay(t, pat, decayRate) {
  const stepF = t / STEP_SEC;
  const curStep = Math.floor(stepF);
  let val = 0;
  // Look back up to 6 sixteenth-steps for exact smooth release envelope
  for (let k = 0; k < 6; k++) {
    const s = curStep - k;
    if (s < 0) break;
    const st = s * STEP_SEC;
    const act = getActInfo(st).act;
    const vel = pat[act][s & 15];
    if (vel > 0) {
      const dt = t - st;
      if (dt >= 0) {
        const e = vel * Math.exp(-dt * decayRate);
        if (e > val) val = e;
      }
    }
  }
  return val;
}

// Analytical envelopes locked 1:1 to SCORE for deterministic seeking & shader uniforms
function getAudioEnvelopes(t) {
  const tc = clamp(t, 0, DURATION);
  const info = getActInfo(tc);
  const act = info.act;
  const beat = tc / BEAT_SEC;
  const beatFrac = beat - Math.floor(beat);
  const stepF = tc / STEP_SEC;
  const stepFrac = stepF - Math.floor(stepF);

  const kick = getStepHitDecay(tc, KICK_PAT, 9.5);
  const snare = getStepHitDecay(tc, SNARE_PAT, 12.0);

  let bass = 0, arp = 0, pad = 0, lead = 0;
  if (act === 0) {
    const swell = smoothstep(0.0, 0.25, info.actT);
    pad = 0.28 + 0.32 * swell + 0.12 * Math.sin(tc * 0.45);
    bass = 0.38 + 0.22 * swell + 0.1 * Math.sin(tc * 0.6);
    const chimeFrac = (tc / 1.5) - Math.floor(tc / 1.5);
    arp = Math.exp(-chimeFrac * 3.2) * 0.55;
  } else if (act === 1) {
    bass = 0.45 + 0.45 * Math.exp(-((beat * 2) % 1) * 5.0);
    arp = Math.exp(-stepFrac * 6.5) * (0.65 + 0.35 * ((Math.floor(stepF) % 4 === 0) ? 1 : 0.6));
    pad = 0.42 + 0.2 * info.actT;
    lead = 0.15 * smoothstep(0.6, 1.0, info.actT);
  } else if (act === 2) {
    bass = 0.58 + 0.35 * Math.exp(-((beat * 2) % 1) * 4.5);
    arp = Math.exp(-stepFrac * 5.5) * 0.8;
    pad = 0.72 + 0.2 * Math.sin(tc * 0.5);
    const lStep = Math.floor(beat * 2) % LEAD_A3.length;
    lead = (LEAD_A3[lStep] >= 0 ? 0.85 : 0.35) * (0.7 + 0.3 * Math.exp(-((beat * 2) % 1) * 3.0));
  } else if (act === 3) {
    bass = 0.75 + 0.25 * kick;
    arp = Math.exp(-stepFrac * 4.8) * 0.95;
    pad = 0.88;
    const lStep = Math.floor(beat * 2) % LEAD_A4.length;
    lead = (LEAD_A4[lStep] >= 0 ? 1.0 : 0.55) * (0.75 + 0.25 * Math.exp(-((beat * 2) % 1) * 2.8));
  } else {
    const tail = 1.0 - smoothstep(0.75, 1.0, info.actT) * 0.45;
    pad = (0.62 - 0.15 * info.actT) * tail;
    bass = (0.35 + 0.2 * kick) * tail;
    const chimeFrac = (tc / 1.5) - Math.floor(tc / 1.5);
    arp = Math.exp(-chimeFrac * 2.8) * 0.48 * tail;
    lead = 0.22 * (1.0 - info.actT);
  }

  // Impact boost on Act transitions (18, 36, 56, 76)
  let impact = 0;
  for (let i = 1; i < ACTS.length; i++) {
    const d = tc - ACTS[i].start;
    if (d >= 0 && d < 1.5) impact = Math.max(impact, Math.exp(-d * 3.5));
  }

  const energy = clamp(
    0.22 * kick + 0.14 * snare + 0.20 * bass + 0.16 * arp + 0.14 * pad + 0.14 * lead + 0.28 * impact,
    0, 1.25
  );
  return {
    kick: clamp(kick + impact * 0.5, 0, 1.2),
    snare,
    bass,
    arp,
    pad,
    lead,
    energy,
    beatPhase: beatFrac
  };
}

function getCamera(t, env) {
  const info = getActInfo(t);
  const u = info.actT;
  const lt = info.localT;
  let pos = [0, 1.5, 6];
  let tgt = [0, 1.5, -10];
  let roll = 0;
  let fov = 1.5;

  if (info.act === 0) {
    pos = [Math.sin(lt * 0.14) * 1.1, 0.7 + u * 2.1, 8.0 - lt * 1.15];
    tgt = [Math.sin(lt * 0.08) * 0.4, 2.3 + u * 1.0, pos[2] - 12.0];
    roll = Math.sin(lt * 0.12) * 0.035;
    fov = 1.55;
  } else if (info.act === 1) {
    // Smooth unobstructed center-corridor sweep through hollow clockwork gears
    const a = lt * 0.24;
    pos = [Math.sin(a) * 0.95, 0.6 + Math.cos(a * 0.7) * 0.55, 6.0 - lt * 1.48];
    tgt = [Math.sin(a * 0.5) * 0.3, 0.6 + env.kick * 0.08, pos[2] - 12.5];
    roll = Math.sin(a * 0.6) * 0.14;
    fov = 1.42 - env.kick * 0.05;
  } else if (info.act === 2) {
    // Flowing non-Euclidean cathedral glide with subtle roll matching tunnel twist
    const a = lt * 0.22;
    pos = [Math.sin(a) * 1.15, 1.5 + Math.sin(lt * 0.32) * 0.65, 6.0 - lt * 1.38];
    tgt = [Math.cos(a * 0.7) * 0.55, 1.65, pos[2] - 11.5];
    roll = Math.sin(lt * 0.20) * 0.22;
    fov = 1.36;
  } else if (info.act === 3) {
    // Beat-synced 5-angle Supernova choreography (cuts every 4.0s = 2 bars)
    const cut = Math.floor(lt / 4.0) % 5;
    const sub = lt - Math.floor(lt / 4.0) * 4.0;
    const ang = lt * 0.42 + cut * 1.32;
    if (cut === 0) {
      // Hero low-angle across reflective dark water toward spires & supernova
      pos = [Math.cos(ang) * 7.8, -0.3 + sub * 0.25, Math.sin(ang) * 7.8];
      tgt = [0, 2.7, 0];
      roll = -0.05 + env.kick * 0.025;
      fov = 1.38 - env.kick * 0.05;
    } else if (cut === 1) {
      // Dramatic mid-orbit framing core + rings + 12 background obsidian spires
      pos = [Math.cos(ang * 1.1) * 6.8, 2.4 + Math.sin(sub * 1.1) * 0.85, Math.sin(ang * 1.1) * 6.8];
      tgt = [0, 2.5, 0];
      roll = 0.09;
      fov = 1.30 - env.kick * 0.05;
    } else if (cut === 2) {
      // High god's-eye plunging orbit inside crown looking down into vortex
      pos = [Math.cos(ang) * 8.4, 7.6 - sub * 0.55, Math.sin(ang) * 8.4];
      tgt = [0, 2.2, 0];
      roll = -0.08;
      fov = 1.35;
    } else if (cut === 3) {
      // Wide interior amphitheater angle showcasing spire crown + supernova
      pos = [Math.cos(ang * 0.85) * 9.4, 1.2 + sub * 0.35, Math.sin(ang * 0.85) * 9.4];
      tgt = [0.4, 2.7, 0];
      roll = 0.06;
      fov = 1.48 - env.kick * 0.05;
    } else {
      // Heroic orbital pullback as the supernova climaxes
      const rad = 7.2 + sub * 0.65;
      pos = [Math.cos(ang) * rad, 1.8 + sub * 0.45, Math.sin(ang) * rad];
      tgt = [0, 2.6, 0];
      roll = Math.sin(sub) * 0.07;
      fov = 1.34;
    }
  } else {
    // Act V: Majestic calm pullback framing ruined cathedral in lower horizon beneath starry twilight sky
    pos = [Math.sin(lt * 0.10) * 1.6, 0.25 + u * 1.5, -2.5 + u * 14.5];
    tgt = [0, 6.2 + u * 2.0, -24.0];
    roll = 0;
    fov = 1.48;
  }
  return { pos, tgt, roll, fov };
}
