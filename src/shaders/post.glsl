#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTex;
uniform sampler2D uBloom;
uniform vec2 uRes;
uniform float uTime;
uniform float uEnergy;
uniform float uKick;
uniform float uAct;

vec3 aces(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

void main() {
  vec2 px = 1.0 / uRes;
  vec2 q = vUv * 2.0 - 1.0;
  float r2 = dot(q, q);

  // Subtle radial chromatic aberration (amplified cleanly on Act IV supernova beats)
  float caAmt = (0.0011 + 0.0018 * uKick * (uAct > 2.5 && uAct < 3.5 ? 1.5 : 0.6)) * r2;
  vec2 caDir = q * caAmt;

  // FXAA-lite diagonal luma edge anti-aliasing on center sample
  vec3 cM  = texture(uTex, vUv).rgb;
  vec3 cNW = texture(uTex, vUv + px * vec2(-1.0, -1.0)).rgb;
  vec3 cNE = texture(uTex, vUv + px * vec2( 1.0, -1.0)).rgb;
  vec3 cSW = texture(uTex, vUv + px * vec2(-1.0,  1.0)).rgb;
  vec3 cSE = texture(uTex, vUv + px * vec2( 1.0,  1.0)).rgb;
  float lM = luma(cM);
  float lMin = min(lM, min(min(luma(cNW), luma(cNE)), min(luma(cSW), luma(cSE))));
  float lMax = max(lM, max(max(luma(cNW), luma(cNE)), max(luma(cSW), luma(cSE))));
  float edge = smoothstep(0.06, 0.28, lMax - lMin);
  vec3 cAA = mix(cM, 0.25 * (cNW + cNE + cSW + cSE), edge * 0.42);

  // Apply subtle chromatic aberration shift on R and B channels
  vec3 col = vec3(
    mix(cAA.r, texture(uTex, clamp(vUv + caDir, 0.001, 0.999)).r, 0.72),
    cAA.g,
    mix(cAA.b, texture(uTex, clamp(vUv - caDir, 0.001, 0.999)).b, 0.72)
  );

  // Multi-pass silky Gaussian bloom + subtle peripheral lens DoF softness
  vec3 blm = texture(uBloom, vUv).rgb;
  col = mix(col, max(col, blm * 0.95), smoothstep(0.55, 1.65, r2) * 0.14);
  // Subtle beat-locked Act cut energy pulse at 18s, 36s, 56s, 76s
  float dCut = min(min(abs(uTime - 18.0), abs(uTime - 36.0)), min(abs(uTime - 56.0), abs(uTime - 76.0)));
  float cutPulse = exp(-dCut * 6.5) * 0.14;
  col += blm * (0.52 + 0.16 * uEnergy + cutPulse * 1.4) + vec3(1.0, 0.86, 0.64) * cutPulse;

  // ACES Filmic Tonemapping with clean contrast curve
  col = aces(col * 1.14);

  // Subtle cinematic radial vignette
  col *= clamp(1.06 - 0.25 * r2, 0.36, 1.0);

  // Gamma encode
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));

  // Whisper-fine 35mm cinema film grain (clean organic texture without halftone artifacts)
  float grain = (ign(gl_FragCoord.xy + fract(uTime * 17.3) * 113.0) - 0.5) * 0.013;
  col += grain * (1.0 - col * 0.65);

  // Subtle perceptual shadow floor after gamma (preserves deep obsidian blacks with 0% clipping)
  col = mix(vec3(0.020, 0.024, 0.034), col, 0.974);
  col = clamp(col, 0.017, 0.978);

  fragColor = vec4(col, 1.0);
}
