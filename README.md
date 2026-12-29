# CATHEDRAL OF LAST LIGHT

> **A zero-dependency, 90-second procedural audiovisual WebGL2 + Web Audio 64K demoscene short film — packed into a single self-contained HTML file (`56,471 / 65,536 bytes`, zero external requests, fonts, images, or CDNs), sculpted across 9 closed-loop automated art, audio, and performance critic epochs.**

![Epoch 1 vs Final Master Comparison](gallery/epoch1_vs_final.png)

## What Is This? (In Plain English)

**Cathedral of Last Light** is a 90-second animated short film with its own original soundtrack—all packed into a single file smaller than a low-resolution profile photo, with no video file, no MP3, and no internet connection required.

Normally, a 90-second movie with 3D visuals and music takes tens of megabytes because it stores millions of pixels and sound waves. Instead of storing a recording, this project stores a tiny **56-kilobyte recipe**—about the size of a 10-page Word document. The moment you open the file in a web browser, your computer uses pure math to sculpt the 3D worlds, paint the lighting, and synthesize every musical instrument live from scratch: a flooded gothic cathedral with sunbeams, a giant spinning clockwork vault, a glowing crystal tunnel, an exploding star, and a quiet starry horizon.

- **Smaller than a single photo:** One smartphone photo is roughly **50× to 100× larger** than this entire 90-second film and soundtrack combined (`56 KB` vs. `3–5 MB`).
- **Zero pre-made ingredients:** There are no saved images, 3D models, fonts, or recorded instruments anywhere inside the file—every stone pillar, water ripple, beam of light, drum hit, and choir note is calculated live from mathematical equations.
- **Refined like a movie studio on autopilot:** Rather than generating the film once, an automated critic inspected 31 still frames and analyzed the full 90-second soundtrack after every draft—flagging flat lighting, muddy audio, or camera obstructions—and iteratively improved the film across **9 saved milestones** from Draft 1 to the Final Cut.

## Quick Start & Controls

- **Watch immediately:** Open [`dist/demo.html`](dist/demo.html) (or [`index.html`](index.html)) in any WebGL2-capable browser and click **ENTER & PLAY**.
- **Deterministic Frame Seeking:** Append `?t=<seconds>` (e.g., `demo.html?t=45` or `demo.html?t=84&audit=1`) to seek deterministically to any exact millisecond with matched analytical synth envelopes.
- **Keyboard Shortcuts:**
  - `Space` — Play / Pause
  - `H` — Toggle HUD (live Act, timestamp, FPS, and exact packed byte count)
  - `M` — Mute / Unmute audio
  - `F` — Fullscreen
  - `←` / `→` — Scrub ±3 seconds

---

## The Five Acts (90 Seconds · 120 BPM · 180 Beats)

| Act | Time | Title | Visual & Acoustic Choreography |
| :--- | :--- | :--- | :--- |
| **I** | `00–18s` | **Emergence** | Fluted brutalist Gothic nave, pointed lancet arches, diagonal clerestory god-rays, rotating 12-spoke rose-window sanctuary halo, rising golden dust motes, planar flooded water reflections & caustics; sub-bass cathedral drone, choir formants, and 2-op FM glass chimes. |
| **II** | `18–36s` | **The Mechanism** | Unobstructed flight through concentric hollow toothed brass clockwork gears, escapement ticks, 3-fold architectural fractal vaults, and a levitating gyroscopic astrolabe pulsing directly to 16th-note resonant acid arps & punchy kick envelopes. |
| **III** | `36–56s` | **Metamorphosis** | Non-Euclidean helically warped 6-fold crystal cathedral with procedural thin-film spectral iridescence, animated projected caustics, and suspended liquid-mercury reliquaries; full polyphonic stereo supersaw pads, rolling bassline, and soaring vibrato lead. |
| **IV** | `56–76s` | **Supernova** | Beat-synced 5-angle camera choreography inside a crown of 12 silhouetted obsidian cathedral spires surrounding a turbulent plasma core, 3 counter-rotating accretion rings, 3D orbital plasma sparks, and radial light-streaks; full climactic anthem & snare rolls. |
| **V** | `76–90s` | **Quiet Horizon** | Majestic slow pullback across a dark mirror sea reflecting a ruined Gothic cathedral silhouette, flying buttresses, glowing lancet doorway, broken golden halo, and pinpoint twinkling stars beneath tracked cinema credits. |

---

## Epoch 1 vs. Final Master (Epoch 9) Gallery

| Act | Epoch 1 Baseline (`28,593 B`) | Final Master — Epoch 9 (`56,471 B`) |
| :--- | :---: | :---: |
| **Act I — Emergence (`t=06s`)** | ![Act I E1](gallery/epoch-01/t_006.png) | ![Act I Final](gallery/final/t_006.png) |
| **Act II — Mechanism (`t=24s`)** | ![Act II E1](gallery/epoch-01/t_024.png) | ![Act II Final](gallery/final/t_024.png) |
| **Act III — Metamorphosis (`t=45s`)** | ![Act III E1](gallery/epoch-01/t_045.png) | ![Act III Final](gallery/final/t_045.png) |
| **Act IV — Supernova (`t=63s`)** | ![Act IV E1](gallery/epoch-01/t_063.png) | ![Act IV Final](gallery/final/t_063.png) |
| **Act V — Quiet Horizon (`t=84s`)** | ![Act V E1](gallery/epoch-01/t_084.png) | ![Act V Final](gallery/final/t_084.png) |

### Final 31-Keyframe Contact Sheet (`t=0..90s`) & 90s Offline Audio Mastering Plot

![Final Contact Sheet](gallery/final/contact_sheet.png)
![Final Audio Analysis](gallery/final/audio_analysis.png)

---

## Byte-Budget Breakdown (`56,471 / 65,536 bytes` — 86.17%)

| Component | Packed Bytes | Share of 64 KB | Notes |
| :--- | ---: | ---: | :--- |
| `src/shaders/common.glsl` + `scene.glsl` | `18,890 B` | 28.82% | 5 compile-time `#define ACT_ID` specialized raymarching worlds, PBR, soft shadows, water reflections, 14-step IGN volumetrics |
| `src/js/synth.js` | `13,622 B` | 20.79% | Bus-architected Web Audio synth, 2-op FM chimes, choir formants, decorrelated Schroeder/FDN reverb IR, ping-pong delay, mastering chain |
| `src/js/main.js` | `9,278 B` | 14.16% | WebGL2 4-pass HDR `RGBA16F` pipeline, 5 specialized programs, accessible HUD toolbar, live `AnalyserNode`, `?t=` seek API |
| `src/js/timeline.js` | `5,590 B` | 8.53% | Shared 5-act musical score tables, analytical 1:1 envelope predictor, beat-synced camera splines |
| `src/index.html` (HTML + CSS) | `4,016 B` | 6.13% | Semantic accessible toolbar (`focusgroup="toolbar wrap"` + roving tabindex fallback), dual canvas layers, inline `data:,` favicon |
| `src/js/overlay.js` | `2,490 B` | 3.80% | Tracked 2D canvas procedural cinema typography, golden hairline dividers, and Act V stats |
| `src/shaders/post.glsl` | `1,671 B` | 2.55% | FXAA-lite edge smoothing, radial chromatic aberration, peripheral DoF, bloom composite, ACES tonemap, 35mm film grain |
| `src/shaders/bloom.glsl` + `quad.vert` | `673 B` | 1.03% | Half-res separable 9-tap Gaussian HDR bloom + fullscreen triangle vertex shader |
| Wrapper / Escaping Overhead | `241 B` | 0.37% | JSON shader literals & exact embedded byte count |
| **TOTAL (`dist/demo.html`)** | **`56,471 B`** | **86.17%** | **`9,065 bytes` remaining under the 65,536-byte limit** |

---

## System & Closed-Loop Critic Architecture

```mermaid
flowchart LR
  subgraph SRC["Modular Source (src/)"]
    S1["shaders/common+scene.glsl\n(#define ACT_ID 0..4)"]
    S2["shaders/bloom+post.glsl"]
    J1["js/timeline.js\n(Score + Cameras + Envelopes)"]
    J2["js/synth.js\n(Web Audio + Schroeder FDN)"]
    J3["js/overlay.js + main.js"]
  end

  PACK["scripts/pack.mjs\nGLSL Symbol Table + CSS/JS Minifier"]
  OUT["dist/demo.html\n(56,471 B <= 65,536 B)"]

  subgraph GPU["4-Pass WebGL2 HDR Pipeline"]
    P1["Pass 1: Specialized Act SDF\n(RGBA16F Full-Res)"]
    P2["Pass 2: Bright Extract + H-Blur\n(Half-Res)"]
    P3["Pass 3: V-Blur Gaussian\n(Half-Res)"]
    P4["Pass 4: FXAA-Lite + CA + ACES\n+ Grain + 2D Typography"]
    P1 --> P2 --> P3 --> P4
  end

  subgraph CRITIC["scripts/critic.py (Headless Chrome CDP)"]
    C1["Purity & Byte Gate\n(<=64KB, 0 URLs, 0 Errors)"]
    C2["31-Frame Visual Diagnostics\n(DR, Clipping <5%, Entropy, Motion)"]
    C3["90s OfflineAudioContext WAV\n(Peak <-0.5dBFS, PSD, Onsets)"]
    C4["Frame-Budget Telemetry\n(Per-Act SwiftShader ms)"]
  end

  SRC --> PACK --> OUT
  OUT --> GPU
  OUT --> CRITIC
  CRITIC -. "Closed-Loop Critique\n(9 Tagged Epochs)" .-> SRC
```

---

## Evolutionary Progression Across 9 Epochs

Full per-epoch metrics, spectrogram analyses, and visual critiques are logged in [`EVOLUTION_LOG.md`](EVOLUTION_LOG.md) and tagged `epoch-01` through `epoch-09`.

| Epoch | Tag | Packed Bytes | Mean DR | Sat Entropy | Crushed / Blown | Audio Peak / RMS | Stereo Corr | Beat Align | SwiftShader Mean | Key Milestone |
| :---: | :---: | ---: | :---: | :---: | :---: | :---: | :---: | :---: | ---: | :--- |
| 1 | `epoch-01` | 28,593 B | 0.5987 | 2.412 | 0% / 0% | -7.04 / -26.25 dB | 0.986 | 100% | 283.9 ms | Packer, CDP critic harness & 5-act skeleton |
| 2 | `epoch-02` | 41,418 B | 0.6003 | 2.411 | 0% / 0% | -3.02 / -18.44 dB | 0.842 | 100% | 282.1 ms | Bus-architected synth, Schroeder/FDN reverb, ping-pong delay |
| 3 | `epoch-03` | 39,406 B | 0.6003 | 2.411 | 0% / 0% | -2.58 / -16.83 dB | 0.729 | 100% | 285.3 ms | Decorrelated FDN stereo, choir formants, dynamic 5-act arc |
| 4 | `epoch-04` | 46,655 B | 0.6678 | 2.401 | 0% / 0% | -2.58 / -16.83 dB | 0.729 | 100% | 1501.2 ms | Cook-Torrance PBR, soft shadows, water refl, sculpted Acts I–II |
| 5 | `epoch-05` | 50,383 B | 0.5730 | 2.396 | 0% / 0% | -2.58 / -16.83 dB | 0.729 | 100% | 1906.9 ms | Hollow Act II corridor, sculpted Acts III–IV, 5-angle beat cuts |
| 6 | `epoch-06` | 52,279 B | 0.6991 | 2.618 | 0% / 0% | -2.58 / -16.83 dB | 0.729 | 100% | 1997.7 ms | Sculpted Act V silhouette, IGN volumetrics, deep chiaroscuro |
| 7 | `epoch-07` | 55,866 B | 0.7132 | 2.745 | 0% / 0% | -2.58 / -16.83 dB | 0.729 | 100% | 2234.8 ms | 4-pass HDR Gaussian bloom, FXAA-lite, CA, film grain, typography |
| 8 | `epoch-08` | 56,298 B | 0.7243 | 2.787 | 0% / 0% | -2.58 / -16.83 dB | 0.729 | 100% | 631.4 ms | **3.54× speedup** via `#define ACT_ID`, rose window, sparks, buttresses |
| 9 | `epoch-09` | **56,471 B** | **0.7094** | **2.730** | **0% / 0%** | **-2.58 / -16.83 dB** | **0.729** | **100%** | **652.3 ms** | Velvety 14-step volumetrics, act-cut glow, P95 `< 1s` SwiftShader |

## Reproducing the Build & Automated Critic

```bash
# Pack src/ -> dist/demo.html + index.html (enforces <= 65,536 bytes)
node scripts/pack.mjs

# Run full headless Chrome purity, visual, 90s WAV audio & telemetry audit
python3 scripts/critic.py --epoch verify
```
