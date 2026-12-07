import { mat4, vec2, vec3 } from "gl-matrix";
import { Renderable, type RenderContext, type Renderer } from "./renderer";
import { ShaderProgram } from "./shader-program";
import spriteVert from "./shaders/sprite.vert.glsl?raw";
import spriteFrag from "./shaders/sprite.frag.glsl?raw";

export interface SpriteOptions {
  texture: HTMLImageElement;
  repeat?: [number, number];
}

const QUAD_VERTICES = new Float32Array([
  -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5, -0.5,
]);

export class Sprite extends Renderable {
  private renderer: Renderer | null = null;
  private buffer: WebGLBuffer | null = null;
  private shader: ShaderProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private texture: WebGLTexture | null = null;

  public readonly textureImage: HTMLImageElement;
  public readonly size: [number, number];
  public repeat: [number, number];
  public uvOffset: [number, number];

  private readonly scale = vec2.create();
  private readonly mvp = mat4.create();
  private readonly tempScale3 = vec3.create();

  constructor(options: SpriteOptions) {
    super();
    this.repeat = options.repeat ?? [1, 1];
    this.uvOffset = [0, 0];
    this.size = [options.texture.naturalWidth, options.texture.naturalHeight];
    this.textureImage = options.texture;
  }

  public init(renderer: Renderer): void {
    const gl = renderer.gl;
    this.renderer = renderer;
    this.shader = new ShaderProgram({ gl, vs: spriteVert, fs: spriteFrag });

    this.vao = gl.createVertexArray();
    this.buffer = gl.createBuffer();

    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, QUAD_VERTICES, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, true, 8, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    this.texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      this.textureImage,
    );
  }

  public render(context: RenderContext): void {
    if (!this.shader || !this.renderer) return;
    const gl = this.renderer.gl;

    gl.bindVertexArray(this.vao);
    this.shader.use();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);

    mat4.getScaling(this.tempScale3, context.modelMatrix);
    vec2.set(this.scale, this.tempScale3[0], this.tempScale3[1]);

    this.shader.setUniform("half_pixel", "VEC2", [
      0.5 / (this.size[0] * this.scale[0]),
      0.5 / (this.size[1] * this.scale[1]),
    ]);

    mat4.scale(this.mvp, context.modelMatrix, [this.size[0], this.size[1], 1]);
    mat4.multiply(this.mvp, context.viewProjection, this.mvp);

    this.shader.setUniform("mvp_matrix", "MAT4", this.mvp);
    this.shader.setUniform("uv_offset", "VEC2", this.uvOffset);
    this.shader.setUniform("repeat", "VEC2", this.repeat);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  public destroy(): void {
    if (!this.renderer) return;
    const gl = this.renderer.gl;
    gl.deleteVertexArray(this.vao);
    gl.deleteBuffer(this.buffer);
    gl.deleteTexture(this.texture);
    this.renderer.initializedObjects.delete(this);
    this.shader?.destroy();
    this.renderer = null;
    this.shader = null;
  }
}
