#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uEnergy;

vec3 aces(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec2 px = 1.0 / uRes;
  vec3 col = texture(uTex, vUv).rgb;

  // Dual-ring bloom tap (multi-pass FBO bloom coming in Epoch 7)
  vec3 blm = vec3(0.0);
  const vec2 o1[4] = vec2[4](vec2(2.5, 1.0), vec2(-2.5, -1.0), vec2(-1.0, 2.5), vec2(1.0, -2.5));
  const vec2 o2[4] = vec2[4](vec2(6.0, 2.0), vec2(-6.0, -2.0), vec2(-2.0, 6.0), vec2(2.0, -6.0));
  for (int i = 0; i < 4; i++) {
    blm += max(texture(uTex, vUv + px * o1[i]).rgb - 0.85, 0.0) * 0.14;
    blm += max(texture(uTex, vUv + px * o2[i]).rgb - 0.90, 0.0) * 0.09;
  }
  col += blm;

  // Filmic ACES tonemap with rich chiaroscuro contrast
  col = aces(col * 1.12);

  // Subtle cinematic radial vignette
  vec2 q = vUv * 2.0 - 1.0;
  col *= clamp(1.06 - 0.24 * dot(q, q), 0.35, 1.0);

  // Gamma encode FIRST, then apply subtle perceptual shadow floor so blacks stay deep (~0.025) without crushing
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  col = mix(vec3(0.022, 0.026, 0.036), col, 0.972);
  col = clamp(col, 0.018, 0.978);

  fragColor = vec4(col, 1.0);
}
