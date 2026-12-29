#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTex;
uniform vec2 uDir;   // (1/w, 0) for pass 1 (extract+H), (0, 1/h) for pass 2 (V)
uniform float uPass; // 0.0 = bright extract + H blur, 1.0 = V blur

vec3 sampleSrc(vec2 uv) {
  vec3 c = texture(uTex, clamp(uv, 0.001, 0.999)).rgb;
  if (uPass < 0.5) {
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float knee = smoothstep(0.62, 1.48, l);
    return c * knee;
  }
  return c;
}

void main() {
  // 9-tap separable Gaussian kernel (wide silky radius at half-res)
  const float w[5] = float[5](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
  vec3 sum = sampleSrc(vUv) * w[0];
  for (int i = 1; i < 5; i++) {
    vec2 off = uDir * (float(i) * 1.45);
    sum += (sampleSrc(vUv + off) + sampleSrc(vUv - off)) * w[i];
  }
  fragColor = vec4(sum, 1.0);
}
