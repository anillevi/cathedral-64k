# CATHEDRAL OF LAST LIGHT — Evolution Log

Automated closed-loop art, audio, purity, and performance evolution ledger across epochs. Every epoch is verified by `scripts/critic.py` (headless Chrome WebGL2 + `OfflineAudioContext`), committed, and tagged on GitHub.

---

## Epoch 1 (`epoch-01`) — Harness, Packer & End-to-End Skeleton
- **Status:** PASS (all gates)
- **Packed Size:** `28,593 / 65,536 bytes` (43.63% utilization, `36,943 bytes` free)
  - HTML/CSS: `4,043 B` | Shaders: `6,684 B` | JS (Timeline/Synth/Overlay/Main): `17,788 B`
- **Audio Spectral & Dynamics Stats (90s WAV @ 44.1 kHz):**
  - Peak: `-7.04 dBFS` (0 clipped samples) | Overall RMS: `-26.25 dBFS` | Min active 1s RMS: `-36.01 dBFS`
  - Stereo Correlation: `0.986` (nearly mono — targeted for stereo widening in Epoch 2)
  - Bands: Sub `23.57%` | Bass `52.58%` | Mid `12.94%` | Upper `0.94%` | Treble `0.39%`
  - Beat Onset Alignment (120 BPM grid): `100.0%` (232 onsets) | Act Cut Flux Ratios: `18s=15.97x`, `36s=8.45x`, `56s=15.35x`, `76s=5.26x`
- **Frame-Budget Telemetry (Headless Chrome SwiftShader, 960×540):**
  - Mean: `283.87 ms` | P95: `321.50 ms` | Max: `333.40 ms`
  - Per-Act Mean: I `289.2 ms` | II `296.7 ms` | III `280.7 ms` | IV `276.4 ms` | V `277.1 ms`
- **Visual Diagnostics (31 keyframes, t=0..90s):**
  - Mean Dynamic Range: `0.5987` | Mean Saturation Entropy: `2.412` | Max Crushed Black: `0.0%` | Max Blown White: `0.0%` | Mean Motion Delta: `0.1354`
- **Art & Engineering Critique:**
  - Built zero-dependency GLSL/JS/HTML packer (`scripts/pack.mjs`) and CDP critic harness (`scripts/critic.py`).
  - Fixed `/favicon.ico` 404 console error with inline `data:,` icon and added `gl.readPixels` 1×1 GPU sync in audit mode for true SwiftShader frame-time measurements.
  - **Visual defects to fix in Epochs 4–7:** Shadows are overly milky/washed out (`p01 ≈ 0.20`) because the floor lift was applied in linear space before gamma encoding; all 5 acts currently use placeholder primitives without architectural detail, soft shadows, water reflections, volumetric god-rays, or thin-film PBR materials; Act IV's octahedron fills too much center frame.
  - **Audio defects to fix in Epochs 2–3:** Mix is quiet (`-26.25 dBFS` RMS), almost mono (`0.986` correlation), bass-heavy (`76%` sub+bass), and lacks FM glass chimes, stereo ping-pong delay, Schroeder/FDN reverb network, polyphonic voice leading, risers/impacts, and soaring melodic lead.

---

## Epoch 2 (`epoch-02`) — Full 90s Multi-Track Web Audio Synth & Spatial FX Bus
- **Status:** PASS (all gates)
- **Packed Size:** `41,418 / 65,536 bytes` (63.20% utilization, `24,118 bytes` free)
  - HTML/CSS: `4,043 B` | Shaders: `6,684 B` | JS Timeline: `5,077 B` | JS Synth: `15,634 B` | JS Overlay/Main: `9,902 B`
- **Audio Spectral & Dynamics Stats (90s WAV @ 44.1 kHz):**
  - Peak: `-3.02 dBFS` (0 clipped samples) | Overall RMS: `-18.44 dBFS` (+7.8 dB over Epoch 1) | Min active 1s RMS: `-26.91 dBFS`
  - Stereo Correlation: `0.842` (improved from `0.986`)
  - Act RMS Arc: I `-20.64` | II `-20.73` | III `-17.91` | IV `-15.58` | V `-21.32 dBFS`
  - Bands: Sub `18.16%` | Bass `22.57%` | Mid `46.19%` | Upper `5.77%` | Treble `1.51%`
  - Beat Onset Alignment: `100.0%` (229 onsets) | Act Cut Flux Ratios: `18s=15.34x`, `36s=11.67x`, `56s=13.62x`, `76s=16.54x`
- **Frame-Budget Telemetry (SwiftShader 960×540):**
  - Mean: `282.09 ms` | P95: `329.35 ms` | Max: `339.70 ms`
- **Visual Diagnostics:**
  - Mean DR: `0.6003` | Sat Entropy: `2.411` | Max Black: `0.0%` | Max White: `0.0%`
- **Engineering & Mix Critique:**
  - Solved a major Web Audio `OfflineAudioContext` graph-scaling bottleneck: replacing 6,000+ per-note panner/filter/send nodes with 15 persistent filtered stereo instrument buses + a procedural 6-comb/2-allpass Schroeder/FDN convolution IR + true stereo ping-pong delay made 90s offline rendering fast and CPU-light.
  - Wired shared `CHORDS`, `KICK_PAT`, `SNARE_PAT`, `ARP_IDX`, `LEAD_A3/A4` score tables into both `synth.js` and `timeline.js`, plus live `AnalyserNode` FFT blending in `main.js`.
  - **Refinements for Epoch 3:** Sculpt a stronger macro dynamic arc across Acts I→IV→V (Act I currently equals Act II RMS), widen stereo imaging below `0.75` correlation via decorrelated L/R Schroeder IR + cathedral vocal formant bus, and trim synth code verbosity to reclaim byte budget for Epochs 4–7 shaders.
