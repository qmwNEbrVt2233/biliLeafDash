#version 300 es
precision mediump float;

uniform sampler2D u_Sprite;

in float v_Life;
in float v_Age;
in vec2 v_Uv;
out vec4 o_FragColor;

void main() {
  o_FragColor = texture(u_Sprite, v_Uv);
}
