// Epoch 1 minimal procedural Web Audio synth (realtime + OfflineAudioContext)
function midiToHz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function createNoiseBuffer(ctx, sec) {
  const len = Math.floor(ctx.sampleRate * sec);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let seed = 1337;
  for (let i = 0; i < len; i++) {
    seed = (seed * 16807) % 2147483647;
    d[i] = (seed / 1073741823.5) - 1.0;
  }
  return buf;
}

function createImpulseBuffer(ctx, sec, decay) {
  const len = Math.floor(ctx.sampleRate * sec);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  let seed = 424242;
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647;
      const r = (seed / 1073741823.5) - 1.0;
      d[i] = r * Math.pow(1 - i / len, decay);
    }
  }
  return buf;
}

function scheduleTrack(ctx, dest, offsetSec) {
  const sr = ctx.sampleRate;
  const master = ctx.createGain();
  master.gain.value = 0.62;

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -8;
  comp.knee.value = 12;
  comp.ratio.value = 6;
  comp.attack.value = 0.004;
  comp.release.value = 0.14;

  const rev = ctx.createConvolver();
  rev.buffer = createImpulseBuffer(ctx, 2.4, 2.8);
  const revGain = ctx.createGain();
  revGain.gain.value = 0.28;

  master.connect(comp);
  master.connect(rev);
  rev.connect(revGain);
  revGain.connect(comp);
  comp.connect(dest);

  const noiseBuf = createNoiseBuffer(ctx, 1.5);
  const t0 = ctx.currentTime - offsetSec;

  // Root progression (D minor: D2, Bb1, F1, C2)
  const roots = [38, 34, 41, 36];
  const scale = [50, 53, 57, 60, 62, 65, 69, 72];

  // Helper: schedule a clean tone with envelope
  function tone(type, freq, start, dur, peak, lpFreq) {
    if (start + dur < offsetSec || start >= DURATION) return;
    const s = Math.max(ctx.currentTime, t0 + start);
    const e = t0 + start + dur;
    if (e <= s + 0.01) return;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, s);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(lpFreq, s);
    g.gain.setValueAtTime(0.0001, s);
    g.gain.linearRampToValueAtTime(peak, s + Math.min(0.03, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, e);
    osc.connect(flt);
    flt.connect(g);
    g.connect(master);
    osc.start(s);
    osc.stop(e + 0.02);
  }

  function kick(start, amp) {
    if (start + 0.35 < offsetSec || start >= DURATION) return;
    const s = Math.max(ctx.currentTime, t0 + start);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, s);
    osc.frequency.exponentialRampToValueAtTime(42, s + 0.09);
    g.gain.setValueAtTime(amp, s);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 0.32);
    osc.connect(g);
    g.connect(master);
    osc.start(s);
    osc.stop(s + 0.34);
  }

  function snare(start, amp) {
    if (start + 0.25 < offsetSec || start >= DURATION) return;
    const s = Math.max(ctx.currentTime, t0 + start);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(amp, s);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 0.18);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(s);
    src.stop(s + 0.2);
  }

  function hat(start, amp) {
    if (start + 0.08 < offsetSec || start >= DURATION) return;
    const s = Math.max(ctx.currentTime, t0 + start);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(amp, s);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 0.055);
    src.connect(hp);
    hp.connect(g);
    g.connect(master);
    src.start(s);
    src.stop(s + 0.065);
  }

  // Schedule 180 beats (90s at 120 BPM)
  for (let b = 0; b < 180; b++) {
    const bt = b * BEAT_SEC;
    const bar = Math.floor(b / 4);
    const root = roots[bar % roots.length];
    const act = getActInfo(bt).act;

    // Pad chords every 4 beats
    if (b % 4 === 0) {
      const padAmp = (act === 0) ? 0.11 : (act === 4 ? 0.12 : 0.15);
      const cut = (act === 3) ? 3200 : (act === 2 ? 2200 : 1200);
      tone('sawtooth', midiToHz(root + 12), bt, 2.1, padAmp, cut);
      tone('triangle', midiToHz(root + 19), bt, 2.1, padAmp * 0.8, cut);
      tone('sine', midiToHz(root), bt, 2.1, padAmp * 1.1, 400);
    }

    // Drums in Acts II, III, IV
    if (act >= 1 && act <= 3) {
      kick(bt, act === 3 ? 0.42 : 0.34);
      if (b % 2 === 1) snare(bt, act === 1 ? 0.16 : 0.24);
      hat(bt + 0.25, act === 3 ? 0.13 : 0.09);
      if (act >= 2) hat(bt + 0.125, 0.05);
    }

    // Bass & arp
    if (act >= 1 && act <= 3) {
      for (let sub = 0; sub < 4; sub++) {
        const st = bt + sub * 0.125;
        const n = scale[(b * 3 + sub * 2) % scale.length] + (act === 3 ? 12 : 0);
        tone('sawtooth', midiToHz(n), st, 0.12, act === 3 ? 0.12 : 0.08, 4800 + act * 1200);
      }
      tone('sawtooth', midiToHz(root), bt, 0.44, 0.16, 480 + act * 180);
    } else {
      // Act I & V sparse glass chime with upper harmonic
      if (b % 2 === 0) {
        const n = scale[(b / 2) % scale.length] + 12;
        tone('sine', midiToHz(n), bt, 0.9, 0.11, 8000);
        tone('sine', midiToHz(n + 24), bt, 0.45, 0.045, 10000);
      }
    }
  }
  return master;
}

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.gain = null;
    this.muted = false;
  }
  start(offsetSec) {
    this.stop();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.gain = this.ctx.createGain();
    this.gain.gain.value = this.muted ? 0 : 1;
    this.gain.connect(this.ctx.destination);
    scheduleTrack(this.ctx, this.gain, offsetSec);
  }
  stop() {
    if (this.ctx) {
      try { this.ctx.close(); } catch (e) {}
      this.ctx = null;
      this.gain = null;
    }
  }
  setMuted(m) {
    this.muted = m;
    if (this.gain && this.ctx) {
      this.gain.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.02);
    }
  }
  async renderOffline(sr = 44100) {
    const oac = new OfflineAudioContext(2, Math.floor(sr * DURATION), sr);
    scheduleTrack(oac, oac.destination, 0);
    return await oac.startRendering();
  }
}
