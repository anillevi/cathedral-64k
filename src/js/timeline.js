// Timeline, Act scheduling, Camera Splines, and Analytical Audio Envelope Sync
const DURATION = 90.0;
const BPM = 120.0;
const BEAT_SEC = 60.0 / BPM; // 0.5s
const ACTS = [
  { id: 0, roman: 'I',   name: 'EMERGENCE',      start: 0,  end: 18 },
  { id: 1, roman: 'II',  name: 'THE MECHANISM',  start: 18, end: 36 },
  { id: 2, roman: 'III', name: 'METAMORPHOSIS',  start: 36, end: 56 },
  { id: 3, roman: 'IV',  name: 'SUPERNOVA',      start: 56, end: 76 },
  { id: 4, roman: 'V',   name: 'QUIET HORIZON',  start: 76, end: 90 }
];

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

// Analytical audio envelopes matching the synth score deterministically at any time t
function getAudioEnvelopes(t) {
  const info = getActInfo(t);
  const beat = t / BEAT_SEC;
  const beatFrac = beat - Math.floor(beat);
  const halfFrac = (beat * 2) - Math.floor(beat * 2);
  const step16 = Math.floor(beat * 4);
  const step16Frac = (beat * 4) - step16;
  const act = info.act;

  let kick = 0, snare = 0, bass = 0, arp = 0, pad = 0, lead = 0;

  if (act === 0) {
    // Act I: sparse drone + chimes
    pad = 0.35 + 0.25 * Math.sin(t * 0.35);
    bass = 0.4 + 0.2 * Math.sin(t * 0.5);
    arp = Math.exp(-halfFrac * 6.0) * 0.45;
  } else if (act === 1) {
    // Act II: pulsing kick + clockwork arp
    kick = Math.exp(-beatFrac * 7.5);
    snare = (Math.floor(beat) % 2 === 1) ? Math.exp(-beatFrac * 10.0) * 0.6 : 0;
    arp = Math.exp(-step16Frac * 5.0) * (0.55 + 0.45 * ((step16 % 4 === 0) ? 1 : 0.6));
    bass = 0.5 + 0.4 * Math.exp(-beatFrac * 4.0);
    pad = 0.45;
  } else if (act === 2) {
    // Act III: full swell
    kick = Math.exp(-beatFrac * 7.0);
    snare = (Math.floor(beat) % 2 === 1) ? Math.exp(-beatFrac * 9.0) * 0.85 : 0;
    arp = Math.exp(-step16Frac * 4.5) * 0.75;
    bass = 0.65 + 0.3 * Math.exp(-beatFrac * 3.5);
    pad = 0.75 + 0.2 * Math.sin(t * 0.4);
    lead = 0.55 + 0.45 * Math.sin(beat * 0.75);
  } else if (act === 3) {
    // Act IV: supernova climax
    kick = Math.exp(-beatFrac * 6.5) * 1.1;
    snare = (Math.floor(beat) % 2 === 1) ? Math.exp(-beatFrac * 8.5) : 0;
    arp = Math.exp(-step16Frac * 4.0) * 0.95;
    bass = 0.8 + 0.2 * kick;
    pad = 0.85;
    lead = 0.75 + 0.25 * Math.sin(beat * 1.5);
  } else {
    // Act V: quiet horizon
    const fade = 1.0 - smoothstep(0.65, 1.0, info.actT) * 0.6;
    pad = 0.55 * fade;
    bass = 0.3 * fade;
    arp = Math.exp(-halfFrac * 5.0) * 0.35 * fade;
  }

  const energy = clamp(0.18 * kick + 0.14 * snare + 0.22 * bass + 0.16 * arp + 0.15 * pad + 0.15 * lead, 0, 1.2);
  return { kick, snare, bass, arp, pad, lead, energy, beatPhase: beatFrac };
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
    pos = [Math.sin(lt * 0.14) * 1.2, 0.8 + u * 2.1, 8.0 - lt * 1.15];
    tgt = [Math.sin(lt * 0.08) * 0.5, 2.2 + u * 1.1, pos[2] - 12.0];
    roll = Math.sin(lt * 0.12) * 0.04;
    fov = 1.55;
  } else if (info.act === 1) {
    const a = lt * 0.25;
    pos = [Math.sin(a) * 1.4, 0.5 + Math.cos(a * 0.7) * 0.9, 6.0 - lt * 1.45];
    tgt = [0, 0.4 + env.kick * 0.12, pos[2] - 10.0];
    roll = Math.sin(a * 0.5) * 0.12;
    fov = 1.4;
  } else if (info.act === 2) {
    const a = lt * 0.22;
    pos = [Math.sin(a) * 1.8, 1.4 + Math.sin(lt * 0.31) * 0.9, 6.0 - lt * 1.35];
    tgt = [Math.cos(a * 0.8) * 0.8, 1.5, pos[2] - 11.0];
    roll = Math.sin(lt * 0.18) * 0.16;
    fov = 1.35;
  } else if (info.act === 3) {
    const cut = Math.floor(lt / 4.0) % 4;
    const ang = lt * 0.55 + cut * 1.57;
    const rad = (cut === 1) ? 4.8 : (cut === 3 ? 8.5 : 6.4);
    const h = (cut === 2) ? 4.2 : 1.6 + Math.sin(lt * 0.8) * 1.0;
    pos = [Math.cos(ang) * rad, h, Math.sin(ang) * rad];
    tgt = [0, 1.5, 0];
    roll = ((cut % 2) ? 0.08 : -0.08) + env.kick * 0.03;
    fov = (cut === 1) ? 1.2 : 1.45;
  } else {
    pos = [Math.sin(lt * 0.1) * 1.5, 1.4 + u * 2.8, 4.0 + u * 11.0];
    tgt = [0, 2.8 + u * 0.8, -14.0];
    roll = 0;
    fov = 1.65;
  }
  return { pos, tgt, roll, fov };
}
