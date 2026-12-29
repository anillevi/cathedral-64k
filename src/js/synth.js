// Epoch 3 Mastered 90s Procedural Web Audio Synth:
// 2-op FM Glass Chimes, Cathedral Choir Formants, Detuned Stereo Pads, Reese Bass,
// Clockwork Pluck Arp, Vibrato Lead, Stereo Drums/Risers/Impacts, Decorrelated Schroeder/FDN Reverb,
// Stereo Ping-Pong Delay, and Multi-Band Mastering Chain
const mHz = m => 440 * Math.pow(2, (m - 69) / 12);

function mkNoise(ctx, sec) {
  const n = (ctx.sampleRate * sec) | 0, b = ctx.createBuffer(2, n, ctx.sampleRate);
  let s = 133791;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
  }
  return b;
}

// Decorrelated Stereo Schroeder/FDN Reverb IR (distinct prime comb lengths per ear + 2 allpasses)
function mkFDN(ctx, sec) {
  const sr = ctx.sampleRate, len = (sr * sec) | 0, buf = ctx.createBuffer(2, len, sr);
  const cSets = [[1557, 1617, 1491, 1422, 1277, 1356], [1637, 1511, 1699, 1381, 1453, 1291]];
  const aSets = [[225, 556], [263, 593]];
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    const combs = cSets[ch].map((n, k) => ({
      b: new Float32Array(((n * sr) / 44100) | 0), p: 0, lp: 0, fb: 0.84 - k * 0.011, dm: 0.22 + k * 0.03
    }));
    const aps = aSets[ch].map(n => ({ b: new Float32Array(((n * sr) / 44100) | 0), p: 0 }));
    const pre = ((0.016 + ch * 0.007) * sr) | 0;
    let seed = ch ? 918273 : 314159;
    for (let i = 0; i < len; i++) {
      let x = i === pre ? (ch ? -1 : 1) : 0;
      if (i > pre && i < pre + 240 && (i % (ch ? 17 : 21) === 0)) {
        seed = (seed * 16807) % 2147483647;
        x = (seed / 1073741823.5 - 1) * 0.42;
      }
      let sum = 0;
      for (let c = 0; c < combs.length; c++) {
        const cb = combs[c], y = cb.b[cb.p];
        cb.lp = y * (1 - cb.dm) + cb.lp * cb.dm;
        cb.b[cb.p] = x + cb.lp * cb.fb;
        if (++cb.p >= cb.b.length) cb.p = 0;
        sum += ((c + ch) & 1) ? -y : y;
      }
      let y = sum * 0.24;
      for (let a = 0; a < 2; a++) {
        const ap = aps[a], b = ap.b[ap.p], v = y + b * 0.5;
        ap.b[ap.p] = v;
        if (++ap.p >= ap.b.length) ap.p = 0;
        y = b - v * 0.5;
      }
      out[i] = y * Math.min(1, (len - i) / (sr * 0.16));
    }
  }
  return buf;
}

function mkClip(drv) {
  const n = 1024, c = new Float32Array(n), norm = Math.tanh(drv);
  for (let i = 0; i < n; i++) c[i] = Math.tanh(((i * 2) / (n - 1) - 1) * drv) / norm;
  return c;
}

function mkPingPong(ctx, wet) {
  const inp = ctx.createGain(), out = ctx.createGain();
  out.gain.value = wet;
  const dL = ctx.createDelay(0.6), dR = ctx.createDelay(0.6);
  dL.delayTime.value = BEAT_SEC * 0.75; dR.delayTime.value = BEAT_SEC * 0.5;
  const lL = ctx.createBiquadFilter(), lR = ctx.createBiquadFilter();
  lL.type = lR.type = 'lowpass'; lL.frequency.value = 3800; lR.frequency.value = 3100;
  const fL = ctx.createGain(), fR = ctx.createGain(); fL.gain.value = fR.gain.value = 0.44;
  const m = ctx.createChannelMerger(2);
  inp.connect(dL); dL.connect(lL); lL.connect(m, 0, 0); lL.connect(fL); fL.connect(dR);
  dR.connect(lR); lR.connect(m, 0, 1); lR.connect(fR); fR.connect(dL);
  m.connect(out);
  return { input: inp, output: out };
}

function scheduleTrack(ctx, dest, offsetSec) {
  const t0 = ctx.currentTime - offsetSec;
  const dry = ctx.createGain(); dry.gain.value = 0.88;

  // Spatial FX: Decorrelated Schroeder/FDN Convolver + Ping-Pong Delay
  const revIn = ctx.createBiquadFilter(); revIn.type = 'highpass'; revIn.frequency.value = 170;
  const revC = ctx.createConvolver(); revC.buffer = mkFDN(ctx, 2.7);
  const revOut = ctx.createGain(); revOut.gain.value = 0.44;
  revIn.connect(revC); revC.connect(revOut);
  const dly = mkPingPong(ctx, 0.34);

  // Mastering EQ + Analog Soft-Clipper + Glue Compressor + Headroom Trim
  const eq = (tp, f, q, g) => {
    const b = ctx.createBiquadFilter(); b.type = tp; b.frequency.value = f;
    if (q) b.Q.value = q; if (g) b.gain.value = g; return b;
  };
  const hpM = eq('highpass', 28, 0.7, 0);
  const eq1 = eq('peaking', 145, 1.1, -3.6);
  const eq2 = eq('peaking', 1200, 0.85, 2.8);
  const eq3 = eq('peaking', 3900, 0.9, 3.8);
  const eq4 = eq('highshelf', 8200, 0, 4.6);
  const shaper = ctx.createWaveShaper(); shaper.curve = mkClip(1.55);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12; comp.knee.value = 9; comp.ratio.value = 5.5; comp.attack.value = 0.003; comp.release.value = 0.11;
  const trim = ctx.createGain(); trim.gain.value = 0.86; // Peak ~ -1.5 dBFS, well below -0.5 dBFS

  dry.connect(hpM); revOut.connect(hpM); dly.output.connect(hpM);
  hpM.connect(eq1); eq1.connect(eq2); eq2.connect(eq3); eq3.connect(eq4);
  eq4.connect(shaper); shaper.connect(comp); comp.connect(trim); trim.connect(dest);

  const mkBus = (pan, rev, dl, ft, ff, fq) => {
    const inp = ctx.createGain();
    let tail = inp, flt = null;
    if (ft) { flt = eq(ft, ff, fq || 1, 0); inp.connect(flt); tail = flt; }
    let out = tail;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner(); p.pan.value = pan; tail.connect(p); out = p;
    }
    out.connect(dry);
    if (rev) { const g = ctx.createGain(); g.gain.value = rev; out.connect(g); g.connect(revIn); }
    if (dl)  { const g = ctx.createGain(); g.gain.value = dl;  out.connect(g); g.connect(dly.input); }
    return { i: inp, f: flt };
  };

  // 17 persistent stereo buses (including dual Cathedral Choir Formants!)
  const bKick   = mkBus(0,     0.03, 0,    null);
  const bSnare  = mkBus(0.12,  0.38, 0.10, 'bandpass', 2500, 0.8);
  const bSnBody = mkBus(-0.12, 0.12, 0,    null);
  const bHatL   = mkBus(-0.52, 0.18, 0.12, 'highpass', 7400, 0.7);
  const bHatR   = mkBus(0.52,  0.18, 0.12, 'highpass', 6200, 0.7);
  const bBass   = mkBus(0,     0.05, 0,    'lowpass',  520,  2.1);
  const bPadL   = mkBus(-0.74, 0.72, 0.16, 'lowpass',  1200, 1.3);
  const bPadR   = mkBus(0.74,  0.72, 0.16, 'lowpass',  1260, 1.3);
  const bChoirL = mkBus(-0.82, 0.85, 0.24, 'bandpass', 660,  3.2);
  const bChoirR = mkBus(0.82,  0.85, 0.24, 'bandpass', 1240, 3.4);
  const bArpL   = mkBus(-0.72, 0.28, 0.50, 'lowpass',  2500, 2.8);
  const bArpR   = mkBus(0.72,  0.28, 0.50, 'lowpass',  2500, 2.8);
  const bLeadL  = mkBus(-0.28, 0.46, 0.58, 'lowpass',  4400, 1.6);
  const bLeadR  = mkBus(0.32,  0.46, 0.58, 'lowpass',  4200, 1.6);
  const bChimeL = mkBus(-0.78, 0.80, 0.56, null);
  const bChimeR = mkBus(0.78,  0.80, 0.56, null);
  const bRiser  = mkBus(0,     0.48, 0.24, 'bandpass', 600,  2.5);
  const bCrash  = mkBus(-0.22, 0.70, 0.30, 'highpass', 3000, 0.7);

  const nBuf = mkNoise(ctx, 2.0);
  const win = (st, du) => {
    if (st + du < offsetSec || st >= DURATION) return null;
    const s = Math.max(ctx.currentTime, t0 + st), e = t0 + Math.min(DURATION + 0.05, st + du);
    return e > s + 0.014 ? [s, e] : null;
  };

  function fmChime(m, st, du, amp, r) {
    const w = win(st, du); if (!w) return;
    const [s, e] = w, f0 = mHz(m);
    const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    car.frequency.setValueAtTime(f0, s); mod.frequency.setValueAtTime(f0 * 2.756, s);
    mg.gain.setValueAtTime(f0 * 2.5, s); mg.gain.exponentialRampToValueAtTime(f0 * 0.06, s + du * 0.45);
    g.gain.setValueAtTime(1e-4, s); g.gain.linearRampToValueAtTime(amp, s + 0.007); g.gain.exponentialRampToValueAtTime(1e-4, e);
    mod.connect(mg); mg.connect(car.frequency); car.connect(g); g.connect((r ? bChimeR : bChimeL).i);
    car.start(s); mod.start(s); car.stop(e + 0.015); mod.stop(e + 0.015);
  }

  function padChord(notes, st, du, amp, c0, c1, choirAmt) {
    const w = win(st, du); if (!w) return;
    const [s, e] = w;
    bPadL.f.frequency.setValueAtTime(c0, s); bPadL.f.frequency.exponentialRampToValueAtTime(Math.max(160, c1), e);
    bPadR.f.frequency.setValueAtTime(c0 * 1.07, s); bPadR.f.frequency.exponentialRampToValueAtTime(Math.max(160, c1 * 0.94), e);
    for (let i = 0; i < notes.length; i++) {
      const f = mHz(notes[i]), vA = amp * (i === 0 ? 0.28 : 0.17);
      for (let d = -1; d <= 1; d += 2) {
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(f * (1 + d * 0.0044), s);
        g.gain.setValueAtTime(1e-4, s);
        g.gain.linearRampToValueAtTime(vA, s + Math.min(0.42, du * 0.24));
        g.gain.setValueAtTime(vA * 0.86, Math.max(s + 0.04, e - 0.30));
        g.gain.exponentialRampToValueAtTime(1e-4, e);
        osc.connect(g);
        g.connect((d < 0 ? bPadL : bPadR).i);
        if (choirAmt > 0 && i >= 2) {
          const cg = ctx.createGain(); cg.gain.value = choirAmt;
          g.connect(cg); cg.connect((d < 0 ? bChoirL : bChoirR).i);
        }
        osc.start(s); osc.stop(e + 0.02);
      }
    }
  }

  function bass(m, st, du, amp, cut) {
    const w = win(st, du); if (!w) return;
    const [s, e] = w, f = mHz(m);
    bBass.f.frequency.setValueAtTime(cut * 1.8, s); bBass.f.frequency.exponentialRampToValueAtTime(Math.max(95, cut * 0.52), e);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'triangle';
    o1.frequency.setValueAtTime(f * 1.003, s); o2.frequency.setValueAtTime(f * 0.997, s);
    g.gain.setValueAtTime(1e-4, s); g.gain.linearRampToValueAtTime(amp, s + 0.01); g.gain.exponentialRampToValueAtTime(1e-4, e);
    o1.connect(g); o2.connect(g); g.connect(bBass.i);
    o1.start(s); o2.start(s); o1.stop(e + 0.015); o2.stop(e + 0.015);
  }

  function arp(m, st, du, amp, cut, r) {
    const w = win(st, du); if (!w) return;
    const [s, e] = w, f = mHz(m), bus = r ? bArpR : bArpL;
    bus.f.frequency.setValueAtTime(cut, s); bus.f.frequency.exponentialRampToValueAtTime(Math.max(300, cut * 0.22), e);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; g2.gain.value = 0.26;
    o1.frequency.setValueAtTime(f, s); o2.frequency.setValueAtTime(f * 2.002, s);
    g.gain.setValueAtTime(1e-4, s); g.gain.linearRampToValueAtTime(amp, s + 0.005); g.gain.exponentialRampToValueAtTime(1e-4, e);
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(bus.i);
    o1.start(s); o2.start(s); o1.stop(e + 0.015); o2.stop(e + 0.015);
  }

  function lead(m, st, du, amp, alt) {
    const w = win(st, du); if (!w) return;
    const [s, e] = w, f = mHz(m), bus = alt ? bLeadR : bLeadL;
    bus.f.frequency.setValueAtTime(5600, s); bus.f.frequency.exponentialRampToValueAtTime(1800, e);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'triangle';
    o1.frequency.setValueAtTime(f * 1.0035, s); o2.frequency.setValueAtTime(f * 0.9965, s);
    o1.frequency.setValueAtTime(f * 1.006, s + du * 0.35); o1.frequency.linearRampToValueAtTime(f * 0.9985, e);
    g.gain.setValueAtTime(1e-4, s); g.gain.linearRampToValueAtTime(amp, s + 0.02);
    g.gain.setValueAtTime(amp * 0.84, Math.max(s + 0.024, e - 0.065)); g.gain.exponentialRampToValueAtTime(1e-4, e);
    o1.connect(g); o2.connect(g); g.connect(bus.i);
    o1.start(s); o2.start(s); o1.stop(e + 0.015); o2.stop(e + 0.015);
  }

  function kick(st, amp) {
    const w = win(st, 0.32); if (!w) return;
    const [s] = w, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(166, s); o.frequency.exponentialRampToValueAtTime(43, s + 0.072);
    g.gain.setValueAtTime(amp, s); g.gain.exponentialRampToValueAtTime(1e-4, s + 0.29);
    o.connect(g); g.connect(bKick.i); o.start(s); o.stop(s + 0.31);
  }

  function snare(st, amp) {
    const w = win(st, 0.23); if (!w) return;
    const [s] = w, src = ctx.createBufferSource(), ng = ctx.createGain();
    src.buffer = nBuf; ng.gain.setValueAtTime(amp, s); ng.gain.exponentialRampToValueAtTime(1e-4, s + 0.19);
    src.connect(ng); ng.connect(bSnare.i); src.start(s); src.stop(s + 0.21);
    const b = ctx.createOscillator(), bg = ctx.createGain();
    b.type = 'triangle'; b.frequency.setValueAtTime(218, s); b.frequency.exponentialRampToValueAtTime(116, s + 0.08);
    bg.gain.setValueAtTime(amp * 0.68, s); bg.gain.exponentialRampToValueAtTime(1e-4, s + 0.11);
    b.connect(bg); bg.connect(bSnBody.i); b.start(s); b.stop(s + 0.13);
  }

  function hat(st, amp, open, r) {
    const du = open ? 0.22 : 0.055, w = win(st, du); if (!w) return;
    const [s] = w, src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = nBuf; g.gain.setValueAtTime(amp, s); g.gain.exponentialRampToValueAtTime(1e-4, s + du);
    src.connect(g); g.connect((r ? bHatR : bHatL).i); src.start(s); src.stop(s + du + 0.015);
  }

  function riser(st, du, amp) {
    const w = win(st, du); if (!w) return;
    const [s, e] = w;
    bRiser.f.frequency.setValueAtTime(250, s); bRiser.f.frequency.exponentialRampToValueAtTime(5800, e);
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = nBuf; src.loop = true;
    g.gain.setValueAtTime(1e-4, s); g.gain.exponentialRampToValueAtTime(amp, e);
    src.connect(g); g.connect(bRiser.i); src.start(s); src.stop(e + 0.02);
  }

  function impact(st, amp) {
    const w = win(st, 1.8); if (!w) return;
    const [s] = w, o = ctx.createOscillator(), og = ctx.createGain();
    o.frequency.setValueAtTime(106, s); o.frequency.exponentialRampToValueAtTime(34, s + 0.85);
    og.gain.setValueAtTime(amp, s); og.gain.exponentialRampToValueAtTime(1e-4, s + 1.35);
    o.connect(og); og.connect(bKick.i); o.start(s); o.stop(s + 1.4);
    const src = ctx.createBufferSource(), ng = ctx.createGain();
    src.buffer = nBuf; ng.gain.setValueAtTime(amp * 0.52, s); ng.gain.exponentialRampToValueAtTime(1e-4, s + 1.55);
    src.connect(ng); ng.connect(bCrash.i); src.start(s); src.stop(s + 1.6);
  }

  // Cinematic risers & impacts locked to Act boundaries (18s, 36s, 56s, 76s)
  riser(14, 4, 0.18); impact(18, 0.46);
  riser(32, 4, 0.22); impact(36, 0.50);
  riser(52, 4, 0.26); impact(56, 0.56);
  impact(76, 0.38);

  // 45 bars (180 beats = 90s @ 120 BPM) with dynamic macro loudness arc
  for (let bar = 0; bar < 45; bar++) {
    const bt = bar * 2, info = getActInfo(bt + 0.01), act = info.act;
    const chord = CHORDS[act][bar & 3], root = chord[0];

    const pAmp = act === 0 ? (0.095 + 0.065 * info.actT)
               : act === 1 ? 0.14
               : act === 2 ? 0.24
               : act === 3 ? 0.28
               : 0.16 * (1 - 0.30 * info.actT);
    const c0 = act === 0 ? 640 + info.actT * 820
             : act === 1 ? 1250
             : act === 2 ? 1800 + info.actT * 1500
             : act === 3 ? 3800
             : 1850 - info.actT * 850;
    const choir = act === 0 ? 0.55 : (act >= 2 ? 0.65 : 0.25);
    padChord(chord, bt, 2.28, pAmp, c0, c0 * 1.35, choir);

    if (act === 0 || act === 4) {
      const ci = (bar * 2) % CHIME_NOTES.length;
      fmChime(CHIME_NOTES[ci], bt, 1.9, act === 0 ? 0.14 : 0.13, (bar & 1) === 1);
      if ((bar & 1) || act === 4) fmChime(CHIME_NOTES[(ci + 3) % CHIME_NOTES.length], bt + 0.75, 1.5, 0.10, (bar & 1) === 0);
      bass(root, bt, 1.9, act === 0 ? 0.13 : 0.11, 250);
    }

    for (let st = 0; st < 16; st++) {
      const t = bt + st * STEP_SEC;
      if (t >= DURATION) break;
      const sa = getActInfo(t).act;

      const kv = KICK_PAT[sa][st];
      if (kv) kick(t, kv * (sa === 3 ? 0.50 : (sa === 2 ? 0.44 : 0.38)));

      const sv = SNARE_PAT[sa][st];
      if (sv) snare(t, sv * (sa === 3 ? 0.40 : (sa === 2 ? 0.32 : 0.26)));

      if (sa >= 1 && sa <= 3) {
        if (st % 4 === 2) hat(t, sa === 3 ? 0.22 : 0.15, sa >= 2 && (st === 10 || st === 14), (st & 4) !== 0);
        else if ((st & 1) && (sa >= 2 || st % 4 === 3)) hat(t, 0.085, false, (st & 2) === 0);
        if (sa === 1 && !(st & 1)) fmChime(chord[3] + 24, t, 0.085, 0.065, (st & 2) !== 0);
        if (sa === 3 && (st % 4 === 0)) fmChime(chord[4] + 12, t, 0.26, 0.075, (st & 4) !== 0);
        if (!(st & 1)) bass(root + (st % 4 === 2 ? 12 : 0), t, 0.22, (st % 4 === 0 ? 0.14 : 0.25) * (sa === 3 ? 1.15 : 1), 450 + sa * 230);
        const an = chord[ARP_IDX[st]] + (sa === 3 && st % 4 === 3 ? 12 : 0);
        arp(an, t, 0.14, sa === 3 ? 0.16 : (sa === 2 ? 0.13 : 0.12), 2000 + sa * 1400 + (st % 4 === 0 ? 1100 : 0), (st & 1) === 1);
      }

      if ((sa === 2 || sa === 3) && !(st & 1)) {
        const semi = (sa === 2 ? LEAD_A3 : LEAD_A4)[(bar & 1) * 8 + (st >> 1)];
        if (semi >= 0) lead(62 + semi, t, st % 4 === 0 ? 0.46 : 0.24, sa === 3 ? 0.21 : 0.16, (bar & 1) === 1);
      }

      if (bar === 27 && st >= 8) snare(t, 0.14 + ((st - 7) / 8) * 0.24);
    }
  }
  return trim;
}

class SoundEngine {
  constructor() { this.ctx = this.gain = this.an = this.fft = null; this.muted = false; }
  start(off) {
    this.stop();
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.gain = this.ctx.createGain(); this.gain.gain.value = this.muted ? 0 : 1;
    this.an = this.ctx.createAnalyser(); this.an.fftSize = 256; this.an.smoothingTimeConstant = 0.75;
    this.fft = new Uint8Array(this.an.frequencyBinCount);
    this.gain.connect(this.an); this.an.connect(this.ctx.destination);
    scheduleTrack(this.ctx, this.gain, off);
  }
  sampleLiveBands() {
    if (!this.an || !this.fft || this.muted) return null;
    this.an.getByteFrequencyData(this.fft);
    let s = 0, m = 0, h = 0;
    for (let i = 1; i < 6; i++) s += this.fft[i];
    for (let i = 6; i < 32; i++) m += this.fft[i];
    for (let i = 32; i < 96; i++) h += this.fft[i];
    return { sub: s / 1275, mid: m / 6630, hi: h / 16320 };
  }
  stop() { if (this.ctx) { try { this.ctx.close(); } catch (e) {} this.ctx = this.gain = this.an = null; } }
  setMuted(m) { this.muted = m; if (this.gain && this.ctx) this.gain.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.02); }
  async renderOffline(sr = 44100) {
    const o = new OfflineAudioContext(2, (sr * DURATION) | 0, sr);
    scheduleTrack(o, o.destination, 0);
    return await o.startRendering();
  }
}
