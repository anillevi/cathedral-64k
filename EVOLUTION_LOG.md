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
