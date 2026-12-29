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

  // Simple 5-tap bloom placeholder in Epoch 1
  vec3 blm = vec3(0.0);
  blm += max(texture(uTex, vUv + px * vec2( 3.0,  0.0)).rgb - 0.75, 0.0);
  blm += max(texture(uTex, vUv + px * vec2(-3.0,  0.0)).rgb - 0.75, 0.0);
  blm += max(texture(uTex, vUv + px * vec2( 0.0,  3.0)).rgb - 0.75, 0.0);
  blm += max(texture(uTex, vUv + px * vec2( 0.0, -3.0)).rgb - 0.75, 0.0);
  col += blm * 0.18;

  col = aces(col * 1.05);

  // Subtle vignette
  vec2 q = vUv * 2.0 - 1.0;
  col *= clamp(1.08 - 0.22 * dot(q, q), 0.25, 1.0);

  // Lift floor slightly to preserve atmospheric detail and avoid crushed blacks
  col = mix(vec3(0.025, 0.03, 0.045), col, 0.96);

  // Gamma encode
  col = pow(clamp(col, 0.0, 0.975), vec3(1.0 / 2.2));
  fragColor = vec4(col, 1.0);
}
