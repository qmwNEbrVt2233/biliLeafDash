#version 300 es
precision mediump float;

uniform float pct;
uniform vec2 center;
uniform vec2 size;

in vec2 position;
out vec4 fragColor;

void main() {
  vec2 uv = position * size;
  float d = length(uv - center);
  if (d / (size.x - 600.) > 1. - pct) {
    fragColor = vec4(0., 0., 0., 1.);
  } else {
    fragColor = vec4(0., 0., 0., 0.);
  }
}
