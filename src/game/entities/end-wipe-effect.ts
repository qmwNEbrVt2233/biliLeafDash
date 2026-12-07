import { mat4 } from "gl-matrix";
import { gameClock } from "../../engine/clock";
import { Renderable, type RenderContext, type Renderer } from "../../engine/renderer";
import { ShaderProgram } from "../../engine/shader-program";
import endWipeVert from "../../engine/shaders/end-wipe.vert.glsl?raw";
import endWipeFrag from "../../engine/shaders/end-wipe.frag.glsl?raw";

export interface EndWipeEffectOptions {
  center?: [number, number];
  duration?: number;
  size?: [number, number];
}

const QUAD_VERTICES = new Float32Array([
  -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5, -0.5,
]);

export class EndWipeEffect extends Renderable {
  private renderer: Renderer | null = null;
  private buffer: WebGLBuffer | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private shader: ShaderProgram | null = null;

  private readonly mvp = mat4.create();
  private startTime = NaN;
  private readonly center: [number, number];
  private readonly duration: number;
  private readonly size: [number, number];

  constructor(options?: EndWipeEffectOptions) {
    super();
    this.center = options?.center ?? [0, 0];
    this.duration = options?.duration ?? 1000;
    this.size = options?.size ?? [1920, 720];
  }

  public init(renderer: Renderer): void {
    const gl = renderer.gl;
    this.renderer = renderer;
    this.shader = new ShaderProgram({
      gl,
      vs: endWipeVert,
      fs: endWipeFrag,
    });
    this.shader.use();
    this.shader.setUniform("size", "VEC2", this.size);
    this.shader.setUniform("center", "VEC2", this.center);

    this.vao = gl.createVertexArray();
    this.buffer = gl.createBuffer();

    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, QUAD_VERTICES, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, true, 8, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    this.startTime = gameClock.time;
  }

  public render(context: RenderContext): void {
    if (!this.renderer || !this.shader) return;
    const gl = this.renderer.gl;

    gl.bindVertexArray(this.vao);
    this.shader.use();
    mat4.scale(this.mvp, context.modelMatrix, [this.size[0], this.size[1], 1]);
    mat4.multiply(this.mvp, context.viewProjection, this.mvp);
    this.shader.setUniform("mvp_matrix", "MAT4", this.mvp);
    this.shader.setUniform(
      "pct",
      "FLOAT",
      (gameClock.time - this.startTime) / this.duration,
    );
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  public destroy(): void {
    if (!this.renderer) return;
    const gl = this.renderer.gl;
    gl.deleteVertexArray(this.vao);
    gl.deleteBuffer(this.buffer);
    this.renderer.initializedObjects.delete(this);
    this.shader?.destroy();
    this.renderer = null;
    this.shader = null;
  }
}
