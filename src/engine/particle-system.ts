import { vec3, type ReadonlyVec3 } from "gl-matrix";
import { gameClock } from "./clock";
import { Renderable, type RenderContext, type Renderer } from "./renderer";
import { ShaderProgram } from "./shader-program";
import particleVert from "./shaders/particle.vert.glsl?raw";
import particleFrag from "./shaders/particle.frag.glsl?raw";

export interface ParticleSystemOptions {
  texture: HTMLImageElement;
  scale: number;
  numParticles: number;
  particleBirthRate: number;
  originA: ReadonlyVec3;
  originB: ReadonlyVec3;
  angle2d: number;
  angleRadius: number;
  speedRange: [number, number];
  gravity: ReadonlyVec3;
  ageRange: [number, number];
}

/** Float stride per particle: pos(3), vel(3), life(1), age(1). */
const FLOATS_PER_PARTICLE = 8;
const BYTES_PER_PARTICLE = FLOATS_PER_PARTICLE * Float32Array.BYTES_PER_ELEMENT;
const BILLBOARD_QUAD = new Float32Array([-1, 1, -1, -1, 1, 1, 1, -1]);
const ZERO_ORIGIN: ReadonlyVec3 = [0, 0, 0];

export class ParticleSystem extends Renderable {
  public readonly options: ParticleSystemOptions;

  private renderer: Renderer | null = null;
  private particleTexture: WebGLTexture | null = null;
  private instanceBuffer: WebGLBuffer | null = null;
  private quadBuffer: WebGLBuffer | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private shader: ShaderProgram | null = null;

  private readonly particleData: Float32Array;
  private bornParticles = 0;
  private spawnAccumulator = 0;
  private spawnOffset = 0;

  private readonly tempVec = vec3.create();
  private readonly randomUnit = vec3.create();

  constructor(options: ParticleSystemOptions) {
    super();
    this.options = options;

    const data = new Float32Array(FLOATS_PER_PARTICLE * options.numParticles);
    for (let i = 0; i < options.numParticles; i++) {
      const base = i * FLOATS_PER_PARTICLE;
      data[base] = 1e10;
      data[base + 1] = 1e10;
      data[base + 2] = 1e10;
      data[base + 3] = 0;
      data[base + 4] = 0;
      data[base + 5] = 0;

      const life =
        options.ageRange[0] +
        Math.random() * (options.ageRange[1] - options.ageRange[0]);
      data[base + 6] = life;
      data[base + 7] = life + 1;
    }
    this.particleData = data;
  }

  public init(renderer: Renderer): void {
    const gl = renderer.gl;
    this.renderer = renderer;

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      this.options.texture.naturalWidth,
      this.options.texture.naturalHeight,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      this.options.texture,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.particleTexture = texture;

    this.instanceBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.particleData, gl.DYNAMIC_DRAW);

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);

    // Per-instance attributes: position, velocity, life, age
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, BYTES_PER_PARTICLE, 0);
    gl.vertexAttribDivisor(0, 1);

    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, BYTES_PER_PARTICLE, 12);
    gl.vertexAttribDivisor(1, 1);

    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, BYTES_PER_PARTICLE, 24);
    gl.vertexAttribDivisor(2, 1);

    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, BYTES_PER_PARTICLE, 28);
    gl.vertexAttribDivisor(3, 1);

    // Per-vertex quad corner coordinates
    this.quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, BILLBOARD_QUAD, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 2, gl.FLOAT, true, 8, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindVertexArray(null);

    this.shader = new ShaderProgram({
      gl,
      vs: particleVert,
      fs: particleFrag,
    });
  }

  private updateParticles(): void {
    if (!this.renderer || !this.instanceBuffer) return;
    const gl = this.renderer.gl;
    const data = this.particleData;
    const dtSeconds = gameClock.deltaTime / 1000;

    for (let i = 0; i < this.bornParticles; i++) {
      const base = i * FLOATS_PER_PARTICLE;
      const life = data[base + 6];
      const age = data[base + 7];

      if (age > life) {
        vec3.random(this.randomUnit);
        vec3.subtract(this.tempVec, this.options.originB, this.options.originA);
        vec3.multiply(this.tempVec, this.tempVec, this.randomUnit);
        vec3.add(this.tempVec, this.options.originA, this.tempVec);

        data[base] = this.tempVec[0];
        data[base + 1] = this.tempVec[1];
        data[base + 2] = this.tempVec[2];

        const spreadAngle = (2 * Math.random() - 1) * this.options.angleRadius;
        vec3.set(
          this.tempVec,
          Math.cos(spreadAngle),
          Math.sin(spreadAngle),
          0,
        );
        vec3.rotateZ(
          this.tempVec,
          this.tempVec,
          ZERO_ORIGIN,
          this.options.angle2d,
        );

        const speed =
          this.options.speedRange[0] +
          Math.random() *
            (this.options.speedRange[1] - this.options.speedRange[0]);
        vec3.scale(this.tempVec, this.tempVec, speed);

        data[base + 3] = this.tempVec[0];
        data[base + 4] = this.tempVec[1];
        data[base + 5] = this.tempVec[2];
        data[base + 7] = 0;
      } else {
        data[base] += data[base + 3] * dtSeconds;
        data[base + 1] += data[base + 4] * dtSeconds;
        data[base + 2] += data[base + 5] * dtSeconds;

        data[base + 3] += this.options.gravity[0] * dtSeconds;
        data[base + 4] += this.options.gravity[1] * dtSeconds;
        data[base + 5] += this.options.gravity[2] * dtSeconds;

        data[base + 7] = age + dtSeconds;
      }
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.particleData, gl.DYNAMIC_DRAW);
  }

  private drawParticles(context: RenderContext): void {
    if (!this.renderer || !this.shader) return;
    const gl = this.renderer.gl;

    gl.bindVertexArray(this.vao);
    this.shader.use();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.particleTexture);

    this.shader.setUniform("u_Sprite", "INT", 0);
    this.shader.setUniform("u_Size", "VEC2", [
      this.options.scale * this.options.texture.naturalWidth,
      this.options.scale * this.options.texture.naturalHeight,
    ]);
    this.shader.setUniform("u_ViewMatrix", "MAT4", context.viewMatrix);
    this.shader.setUniform(
      "u_ProjectionMatrix",
      "MAT4",
      context.projectionMatrix,
    );

    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.bornParticles);
  }

  public render(context: RenderContext): void {
    if (gameClock.time < 3000) return;

    this.spawnAccumulator += this.options.particleBirthRate / 60;
    const newlyBorn = Math.floor(this.spawnAccumulator) - this.spawnOffset;
    if (newlyBorn > 0) {
      this.spawnAccumulator -= newlyBorn;
      this.spawnOffset = 0;
    }

    this.bornParticles = Math.min(
      this.options.numParticles,
      this.bornParticles + newlyBorn,
    );

    if (this.bornParticles > 0) {
      this.updateParticles();
      this.drawParticles(context);
    }
  }

  public destroy(): void {
    if (!this.renderer) return;
    const gl = this.renderer.gl;
    gl.deleteVertexArray(this.vao);
    gl.deleteBuffer(this.instanceBuffer);
    gl.deleteBuffer(this.quadBuffer);
    gl.deleteTexture(this.particleTexture);
    this.shader?.destroy();
    this.renderer.initializedObjects.delete(this);
    this.renderer = null;
    this.shader = null;
  }
}
