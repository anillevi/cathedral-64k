// Epoch 2 Studio-Grade Bus-Architected Procedural Web Audio Synth
// Features: 2-op FM Glass Chimes, Detuned Stereo Cathedral Pads, Reese Bass, Resonant Pluck Arp,
// Vibrato Lead, Drum Kit, Risers/Impacts, Stereo Ping-Pong Delay, Schroeder/FDN Reverb, Mastering Chain
function midiToHz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function createNoiseBuffer(ctx, sec) {
  const len = Math.floor(ctx.sampleRate * sec);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  let seed = 133791;
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647;
      d[i] = (seed / 1073741823.5) - 1.0;
    }
  }
  return buf;
}

// Procedural Stereo Schroeder / FDN Reverb Impulse Response (4 damped combs + 2 allpasses per ear)
function createSchroederFDNImpulse(ctx, sec) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * sec);
  const buf = ctx.createBuffer(2, len, sr);
  const combBase = [1557, 1617, 1491, 1422, 1277, 1356];
  const apBase = [225, 556];

  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    const spread = ch === 0 ? 0 : 23;
    const combs = combBase.map((n, idx) => ({
      buf: new Float32Array(Math.floor((n + spread) * sr / 44100)),
      pos: 0,
      lp: 0,
      fb: 0.835 - idx * 0.012,
      damp: 0.24 + idx * 0.03
    }));
    const aps = apBase.map(n => ({
      buf: new Float32Array(Math.floor((n + spread) * sr / 44100)),
      pos: 0
    }));

    // Seed with deterministic stereo micro-impulse burst (early reflections)
    const pre = Math.floor(0.018 * sr);
    let seed = ch ? 918273 : 314159;
    for (let i = 0; i < len; i++) {
      let x = 0;
      if (i === pre) x = 1.0;
      else if (i > pre && i < pre + 180 && (i % 19 === 0)) {
        seed = (seed * 16807) % 2147483647;
        x = ((seed / 1073741823.5) - 1.0) * 0.35;
      }

      // Parallel damped Schroeder comb bank
      let sum = 0;
      for (let c = 0; c < combs.length; c++) {
        const cb = combs[c];
        const y = cb.buf[cb.pos];
        cb.lp = y * (1 - cb.damp) + cb.lp * cb.damp;
        cb.buf[cb.pos] = x + cb.lp * cb.fb;
        if (++cb.pos >= cb.buf.length) cb.pos = 0;
        sum += (c & 1) ? -y : y;
      }
      let y = sum * 0.22;

      // Series Schroeder allpass diffusers
      for (let a = 0; a < aps.length; a++) {
        const ap = aps[a];
        const b = ap.buf[ap.pos];
        const v = y + b * 0.5;
        ap.buf[ap.pos] = v;
        if (++ap.pos >= ap.buf.length) ap.pos = 0;
        y = b - v * 0.5;
      }
      out[i] = y * Math.min(1, (len - i) / (sr * 0.15));
    }
  }
  return buf;
}

function makeSoftClipCurve(drive) {
  const n = 1024;
  const curve = new Float32Array(n);
  const norm = Math.tanh(drive);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  return curve;
}

// Persistent Stereo Ping-Pong Delay (dotted-8th L / 8th R)
function createPingPongDelay(ctx, wet) {
  const input = ctx.createGain();
  const output = ctx.createGain();
  output.gain.value = wet;
  const dL = ctx.createDelay(0.6); dL.delayTime.value = BEAT_SEC * 0.75;
  const dR = ctx.createDelay(0.6); dR.delayTime.value = BEAT_SEC * 0.50;
  const lpL = ctx.createBiquadFilter(); lpL.type = 'lowpass'; lpL.frequency.value = 3400;
  const lpR = ctx.createBiquadFilter(); lpR.type = 'lowpass'; lpR.frequency.value = 3000;
  const fbL = ctx.createGain(); fbL.gain.value = 0.40;
  const fbR = ctx.createGain(); fbR.gain.value = 0.40;
  const m = ctx.createChannelMerger(2);

  input.connect(dL); dL.connect(lpL); lpL.connect(m, 0, 0); lpL.connect(fbL); fbL.connect(dR);
  dR.connect(lpR); lpR.connect(m, 0, 1); lpR.connect(fbR); fbR.connect(dL);
  m.connect(output);
  return { input, output };
}

function scheduleTrack(ctx, dest, offsetSec) {
  const t0 = ctx.currentTime - offsetSec;
  const dryBus = ctx.createGain(); dryBus.gain.value = 0.90;

  // Spatial FX: Schroeder/FDN Convolver + Stereo Ping-Pong Delay
  const revIn = ctx.createBiquadFilter(); revIn.type = 'highpass'; revIn.frequency.value = 180;
  const revConv = ctx.createConvolver(); revConv.buffer = createSchroederFDNImpulse(ctx, 2.5);
  const revOut = ctx.createGain(); revOut.gain.value = 0.36;
  revIn.connect(revConv); revConv.connect(revOut);

  const dly = createPingPongDelay(ctx, 0.28);

  // Mastering Chain: 28Hz HPF -> Mud Cut -> Warm Mid -> Presence -> Air Shelf -> Soft Clip -> Comp -> Trim
  const hpM = ctx.createBiquadFilter(); hpM.type = 'highpass'; hpM.frequency.value = 28;
  const eq1 = ctx.createBiquadFilter(); eq1.type = 'peaking'; eq1.frequency.value = 150; eq1.Q.value = 1.1; eq1.gain.value = -3.5;
  const eq2 = ctx.createBiquadFilter(); eq2.type = 'peaking'; eq2.frequency.value = 1250; eq2.Q.value = 0.85; eq2.gain.value = 2.8;
  const eq3 = ctx.createBiquadFilter(); eq3.type = 'peaking'; eq3.frequency.value = 4000; eq3.Q.value = 0.9; eq3.gain.value = 3.8;
  const eq4 = ctx.createBiquadFilter(); eq4.type = 'highshelf'; eq4.frequency.value = 8000; eq4.gain.value = 4.4;

  const shaper = ctx.createWaveShaper(); shaper.curve = makeSoftClipCurve(1.4);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10.5; comp.knee.value = 10; comp.ratio.value = 5.0; comp.attack.value = 0.004; comp.release.value = 0.13;
  const trim = ctx.createGain(); trim.gain.value = 0.78;

  dryBus.connect(hpM); revOut.connect(hpM); dly.output.connect(hpM);
  hpM.connect(eq1); eq1.connect(eq2); eq2.connect(eq3); eq3.connect(eq4);
  eq4.connect(shaper); shaper.connect(comp); comp.connect(trim); trim.connect(dest);

  // Helper to create reusable persistent stereo channel strip
  function makeBus(panVal, revAmt, dlyAmt, filterType, filterFreq, filterQ) {
    const input = ctx.createGain();
    let tail = input;
    if (filterType) {
      const f = ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.value = filterFreq;
      if (filterQ) f.Q.value = filterQ;
      input.connect(f);
      tail = f;
    }
    let out = tail;
    if (panVal !== 0 && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = panVal;
      tail.connect(p);
      out = p;
    }
    out.connect(dryBus);
    if (revAmt > 0) { const rg = ctx.createGain(); rg.gain.value = revAmt; out.connect(rg); rg.connect(revIn); }
    if (dlyAmt > 0) { const dg = ctx.createGain(); dg.gain.value = dlyAmt; out.connect(dg); dg.connect(dly.input); }
    return { input, filter: filterType ? tail : null };
  }

  // Persistent instrument buses (total graph ~45 nodes -> blazingly fast!)
  const bKick   = makeBus(0,     0.03, 0.0,  null);
  const bSnare  = makeBus(0.08,  0.34, 0.08, 'bandpass', 2400, 0.8);
  const bSnBody = makeBus(-0.08, 0.12, 0.0,  null);
  const bHatL   = makeBus(-0.42, 0.14, 0.10, 'highpass', 7200, 0.7);
  const bHatR   = makeBus(0.42,  0.14, 0.10, 'highpass', 6400, 0.7);
  const bBass   = makeBus(0,     0.05, 0.0,  'lowpass',  500,  2.0);
  const bPadL   = makeBus(-0.55, 0.65, 0.14, 'lowpass',  1200, 1.3);
  const bPadR   = makeBus(0.55,  0.65, 0.14, 'lowpass',  1250, 1.3);
  const bArpL   = makeBus(-0.62, 0.25, 0.44, 'lowpass',  2400, 2.8);
  const bArpR   = makeBus(0.62,  0.25, 0.44, 'lowpass',  2400, 2.8);
  const bLead   = makeBus(0.18,  0.42, 0.54, 'lowpass',  4200, 1.6);
  const bChimeL = makeBus(-0.66, 0.74, 0.52, null);
  const bChimeR = makeBus(0.66,  0.74, 0.52, null);
  const bRiser  = makeBus(0,     0.45, 0.22, 'bandpass', 600,  2.4);
  const bCrash  = makeBus(-0.15, 0.65, 0.26, 'highpass', 3000, 0.7);

  const noiseBuf = createNoiseBuffer(ctx, 2.0);

  // Voice helpers (ultra-lightweight: only Osc/Noise + Gain per note!)
  function playFMChime(midi, start, dur, amp, right) {
    if (start + dur < offsetSec || start >= DURATION) return;
    const s = Math.max(ctx.currentTime, t0 + start);
    const e = t0 + Math.min(DURATION, start + dur);
    if (e <= s + 0.02) return;
    const f0 = midiToHz(midi);
    const car = ctx.createOscillator(), mod = ctx.createOscillator();
    const mg = ctx.createGain(), g = ctx.createGain();
    car.type = 'sine'; car.frequency.setValueAtTime(f0, s);
    mod.type = 'sine'; mod.frequency.setValueAtTime(f0 * 2.756, s);
    mg.gain.setValueAtTime(f0 * 2.3, s);
    mg.gain.exponentialRampToValueAtTime(f0 * 0.06, s + dur * 0.45);
    g.gain.setValueAtTime(0.0001, s);
    g.gain.linearRampToValueAtTime(amp, s + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0001, e);
    mod.connect(mg); mg.connect(car.frequency); car.connect(g);
    g.connect((right ? bChimeR : bChimeL).input);
    car.start(s); mod.start(s); car.stop(e + 0.015); mod.stop(e + 0.015);
  }

  function playPadChord(notes, start, dur, amp, cut0, cut1) {
    if (start + dur < offsetSec || start >= DURATION) return;
    const s = Math.max(ctx.currentTime, t0 + start);
    const e = t0 + Math.min(DURATION + 0.1, start + dur);
    if (e <= s + 0.05) return;
    bPadL.filter.frequency.setValueAtTime(cut0, s);
    bPadL.filter.frequency.exponentialRampToValueAtTime(Math.max(150, cut1), e);
    bPadR.filter.frequency.setValueAtTime(cut0 * 1.04, s);
    bPadR.filter.frequency.exponentialRampToValueAtTime(Math.max(150, cut1 * 0.96), e);

    for (let i = 0; i < notes.length; i++) {
      const f = midiToHz(notes[i]);
      const bus = (i & 1) ? bPadR.input : bPadL.input;
      const vAmp = amp * (i === 0 ? 0.30 : 0.18);
      for (let d = -1; d <= 1; d += 2) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = (i === 0) ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(f * (1 + d * 0.0036), s);
        g.gain.setValueAtTime(0.0001, s);
        g.gain.linearRampToValueAtTime(vAmp, s + Math.min(0.42, dur * 0.25));
        g.gain.setValueAtTime(vAmp * 0.85, Math.max(s + 0.04, e - 0.32));
        g.gain.exponentialRampToValueAtTime(0.0001, e);
        osc.connect(g); g.connect(bus);
        osc.start(s); osc.stop(e + 0.02);
      }
    }
  }

  function playBass(midi, start, dur, amp, cut) {
    if (start + dur < offsetSec || start >= DURATION) return;
    const s = Math.max(ctx.currentTime, t0 + start);
    const e = t0 + Math.min(DURATION, start + dur);
    if (e <= s + 0.015) return;
    const f = midiToHz(midi);
    bBass.filter.frequency.setValueAtTime(cut * 1.75, s);
    bBass.filter.frequency.exponentialRampToValueAtTime(Math.max(95, cut * 0.55), e);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'triangle';
    o1.frequency.setValueAtTime(f * 1.003, s); o2.frequency.setValueAtTime(f * 0.997, s);
    g.gain.setValueAtTime(0.0001, s);
    g.gain.linearRampToValueAtTime(amp, s + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, e);
    o1.connect(g); o2.connect(g); g.connect(bBass.input);
    o1.start(s); o2.start(s); o1.stop(e + 0.015); o2.stop(e + 0.015);
  }

  function playArp(midi, start, dur, amp, cut, right) {
    if (start + dur < offsetSec || start >= DURATION) return;
    const s = Math.max(ctx.currentTime, t0 + start);
    const e = t0 + Math.min(DURATION, start + dur);
    if (e <= s + 0.015) return;
    const f = midiToHz(midi);
    const bus = right ? bArpR : bArpL;
    bus.filter.frequency.setValueAtTime(cut, s);
    bus.filter.frequency.exponentialRampToValueAtTime(Math.max(320, cut * 0.22), e);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'square';
    o1.frequency.setValueAtTime(f, s); o2.frequency.setValueAtTime(f * 2.002, s);
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    g.gain.setValueAtTime(0.0001, s);
    g.gain.linearRampToValueAtTime(amp, s + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, e);
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(bus.input);
    o1.start(s); o2.start(s); o1.stop(e + 0.015); o2.stop(e + 0.015);
  }

  function playLead(midi, start, dur, amp) {
    if (start + dur < offsetSec || start >= DURATION) return;
    const s = Math.max(ctx.currentTime, t0 + start);
    const e = t0 + Math.min(DURATION, start + dur);
    if (e <= s + 0.02) return;
    const f = midiToHz(midi);
    bLead.filter.frequency.setValueAtTime(5400, s);
    bLead.filter.frequency.exponentialRampToValueAtTime(1700, e);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'triangle';
    o1.frequency.setValueAtTime(f * 1.003, s); o2.frequency.setValueAtTime(f * 0.997, s);
    // Expressive pitch vibrato tail
    o1.frequency.setValueAtTime(f * 1.005, s + dur * 0.35);
    o1.frequency.linearRampToValueAtTime(f * 0.999, e);
    g.gain.setValueAtTime(0.0001, s);
    g.gain.linearRampToValueAtTime(amp, s + 0.022);
    g.gain.setValueAtTime(amp * 0.82, Math.max(s + 0.025, e - 0.07));
    g.gain.exponentialRampToValueAtTime(0.0001, e);
    o1.connect(g); o2.connect(g); g.connect(bLead.input);
    o1.start(s); o2.start(s); o1.stop(e + 0.015); o2.stop(e + 0.015);
  }

  function playKick(start, amp) {
    if (start + 0.34 < offsetSec || start >= DURATION) return;
    const s = Math.max(ctx.currentTime, t0 + start);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, s);
    osc.frequency.exponentialRampToValueAtTime(44, s + 0.072);
    g.gain.setValueAtTime(amp, s);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 0.29);
    osc.connect(g); g.connect(bKick.input);
    osc.start(s); osc.stop(s + 0.31);
  }

  function playSnare(start, amp) {
    if (start + 0.25 < offsetSec || start >= DURATION) return;
    const s = Math.max(ctx.currentTime, t0 + start);
    const src = ctx.createBufferSource(), ng = ctx.createGain();
    src.buffer = noiseBuf;
    ng.gain.setValueAtTime(amp, s);
    ng.gain.exponentialRampToValueAtTime(0.0001, s + 0.19);
    src.connect(ng); ng.connect(bSnare.input);
    src.start(s); src.stop(s + 0.21);

    const body = ctx.createOscillator(), bg = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(215, s);
    body.frequency.exponentialRampToValueAtTime(118, s + 0.08);
    bg.gain.setValueAtTime(amp * 0.65, s);
    bg.gain.exponentialRampToValueAtTime(0.0001, s + 0.11);
    body.connect(bg); bg.connect(bSnBody.input);
    body.start(s); body.stop(s + 0.13);
  }

  function playHat(start, amp, open, right) {
    const dur = open ? 0.22 : 0.055;
    if (start + dur < offsetSec || start >= DURATION) return;
    const s = Math.max(ctx.currentTime, t0 + start);
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = noiseBuf;
    g.gain.setValueAtTime(amp, s);
    g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    src.connect(g); g.connect((right ? bHatR : bHatL).input);
    src.start(s); src.stop(s + dur + 0.015);
  }

  function playRiser(start, dur, amp) {
    if (start + dur < offsetSec || start >= DURATION) return;
    const s = Math.max(ctx.currentTime, t0 + start);
    const e = t0 + Math.min(DURATION, start + dur);
    if (e <= s + 0.05) return;
    bRiser.filter.frequency.setValueAtTime(260, s);
    bRiser.filter.frequency.exponentialRampToValueAtTime(5400, e);
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(amp, e);
    src.connect(g); g.connect(bRiser.input);
    src.start(s); src.stop(e + 0.02);
  }

  function playImpact(start, amp) {
    if (start + 2.0 < offsetSec || start >= DURATION) return;
    const s = Math.max(ctx.currentTime, t0 + start);
    const osc = ctx.createOscillator(), og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(102, s);
    osc.frequency.exponentialRampToValueAtTime(34, s + 0.85);
    og.gain.setValueAtTime(amp, s);
    og.gain.exponentialRampToValueAtTime(0.0001, s + 1.35);
    osc.connect(og); og.connect(bKick.input);
    osc.start(s); osc.stop(s + 1.4);

    const src = ctx.createBufferSource(), ng = ctx.createGain();
    src.buffer = noiseBuf;
    ng.gain.setValueAtTime(amp * 0.48, s);
    ng.gain.exponentialRampToValueAtTime(0.0001, s + 1.55);
    src.connect(ng); ng.connect(bCrash.input);
    src.start(s); src.stop(s + 1.6);
  }

  // Schedule Act transitions
  playRiser(14.0, 4.0, 0.16); playImpact(18.0, 0.42);
  playRiser(32.0, 4.0, 0.20); playImpact(36.0, 0.46);
  playRiser(52.0, 4.0, 0.24); playImpact(56.0, 0.50);
  playImpact(76.0, 0.36);

  // Schedule 45 bars (180 beats = 90.0s @ 120 BPM)
  for (let bar = 0; bar < 45; bar++) {
    const barT = bar * 2.0;
    const info = getActInfo(barT + 0.01);
    const act = info.act;
    const chord = CHORDS[act][bar % 4];
    const root = chord[0];

    // Cathedral stereo pad every bar
    const padAmp = act === 0 ? (0.14 + 0.08 * info.actT)
                 : act === 1 ? 0.12
                 : act === 2 ? 0.20
                 : act === 3 ? 0.23
                 : 0.19 * (1.0 - 0.30 * info.actT);
    const cut0 = act === 0 ? 720 + info.actT * 850
               : act === 1 ? 1150
               : act === 2 ? 1650 + info.actT * 1400
               : act === 3 ? 3400
               : 1950 - info.actT * 820;
    playPadChord(chord, barT, 2.25, padAmp, cut0, cut0 * 1.32);

    // Act I & V sparse FM glass chimes + sub drone
    if (act === 0 || act === 4) {
      const cIdx = (bar * 2) % CHIME_NOTES.length;
      playFMChime(CHIME_NOTES[cIdx], barT, 1.85, act === 0 ? 0.16 : 0.14, (bar & 1) === 1);
      if ((bar & 1) === 1 || act === 4) {
        playFMChime(CHIME_NOTES[(cIdx + 3) % CHIME_NOTES.length], barT + 0.75, 1.5, 0.11, (bar & 1) === 0);
      }
      playBass(root, barT, 1.9, act === 0 ? 0.16 : 0.12, 260);
    }

    // 16 sixteenth-steps per bar
    for (let st = 0; st < 16; st++) {
      const t = barT + st * STEP_SEC;
      if (t >= DURATION) break;
      const stAct = getActInfo(t).act;

      const kv = KICK_PAT[stAct][st];
      if (kv > 0) playKick(t, kv * (stAct === 3 ? 0.42 : 0.35));

      const sv = SNARE_PAT[stAct][st];
      if (sv > 0) playSnare(t, sv * (stAct === 3 ? 0.34 : 0.26));

      // Hi-hats & clockwork FM ticks in Acts II-IV
      if (stAct >= 1 && stAct <= 3) {
        if (st % 4 === 2) {
          playHat(t, stAct === 3 ? 0.19 : 0.13, stAct >= 2 && (st === 10 || st === 14), (st & 4) !== 0);
        } else if ((st & 1) === 1 && (stAct >= 2 || st % 4 === 3)) {
          playHat(t, 0.075, false, (st & 2) === 0);
        }
        if (stAct === 1 && (st & 1) === 0) {
          playFMChime(chord[3] + 24, t, 0.085, 0.055, (st & 2) !== 0);
        }
      }

      // Driving 8th-note bassline in Acts II-IV
      if (stAct >= 1 && stAct <= 3 && (st & 1) === 0) {
        const oct = (st % 4 === 2) ? 12 : 0;
        const bAmp = (st % 4 === 0) ? 0.12 : 0.21;
        playBass(root + oct, t, 0.22, bAmp, 420 + stAct * 210);
      }

      // Kinetic 16th stereo alternating arpeggiator in Acts II-IV
      if (stAct >= 1 && stAct <= 3) {
        const arpNote = chord[ARP_IDX[st]] + (stAct === 3 && (st % 4 === 3) ? 12 : 0);
        const arpCut = 1900 + stAct * 1350 + ((st % 4 === 0) ? 1100 : 0);
        playArp(arpNote, t, 0.14, stAct === 3 ? 0.13 : 0.10, arpCut, (st & 1) === 1);
      }

      // Soaring melodic lead in Acts III & IV
      if ((stAct === 2 || stAct === 3) && (st & 1) === 0) {
        const idx = ((bar & 1) * 8 + (st >> 1));
        const semi = (stAct === 2) ? LEAD_A3[idx] : LEAD_A4[idx];
        if (semi >= 0) {
          playLead(62 + semi, t, (st % 4 === 0) ? 0.45 : 0.23, stAct === 3 ? 0.17 : 0.13);
        }
      }

      // Accelerating tension snare roll before Act IV drop (t=54..56s)
      if (bar === 27 && st >= 8) {
        playSnare(t, 0.12 + ((st - 7) / 8) * 0.22);
      }
    }
  }
  return trim;
}

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.gain = null;
    this.analyser = null;
    this.fft = null;
    this.muted = false;
  }
  start(offsetSec) {
    this.stop();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.gain = this.ctx.createGain();
    this.gain.gain.value = this.muted ? 0 : 1;
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.75;
    this.fft = new Uint8Array(this.analyser.frequencyBinCount);
    this.gain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
    scheduleTrack(this.ctx, this.gain, offsetSec);
  }
  sampleLiveBands() {
    if (!this.analyser || !this.fft || this.muted) return null;
    this.analyser.getByteFrequencyData(this.fft);
    let sub = 0, mid = 0, hi = 0;
    for (let i = 1; i < 6; i++) sub += this.fft[i];
    for (let i = 6; i < 32; i++) mid += this.fft[i];
    for (let i = 32; i < 96; i++) hi += this.fft[i];
    return { sub: sub / 1275, mid: mid / 6630, hi: hi / 16320 };
  }
  stop() {
    if (this.ctx) {
      try { this.ctx.close(); } catch (e) {}
      this.ctx = null; this.gain = null; this.analyser = null;
    }
  }
  setMuted(m) {
    this.muted = m;
    if (this.gain && this.ctx) this.gain.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.02);
  }
  async renderOffline(sr = 44100) {
    const oac = new OfflineAudioContext(2, Math.floor(sr * DURATION), sr);
    scheduleTrack(oac, oac.destination, 0);
    return await oac.startRendering();
  }
}
