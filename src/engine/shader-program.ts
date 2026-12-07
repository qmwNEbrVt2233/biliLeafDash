export type UniformType =
  | "BOOLEAN"
  | "INT"
  | "FLOAT"
  | "VEC2"
  | "VEC3"
  | "VEC4"
  | "MAT2"
  | "MAT3"
  | "MAT4";

export interface ShaderProgramOptions {
  gl: WebGL2RenderingContext;
  vs: string;
  fs: string;
  transformFeedbackVaryings?: string[];
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: GLenum,
  source: string,
): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error("Failed to create WebGL shader");
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`An error occurred compiling the shaders: ${log}`);
  }
  return shader;
}

export class ShaderProgram {
  private readonly gl: WebGL2RenderingContext;
  public readonly program: WebGLProgram;
  private readonly locations: Record<string, WebGLUniformLocation | null> = {};
  private readonly uniformBuffers: Record<string, WebGLBuffer> = {};

  constructor({ gl, vs, fs, transformFeedbackVaryings }: ShaderProgramOptions) {
    this.gl = gl;

    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vs);
    const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fs);
    const program = gl.createProgram();
    if (!program) {
      throw new Error("Cannot create shader program");
    }

    this.program = program;
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    if (transformFeedbackVaryings) {
      gl.transformFeedbackVaryings(
        program,
        transformFeedbackVaryings,
        gl.INTERLEAVED_ATTRIBS,
      );
    }
    gl.linkProgram(program);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(
        `Unable to initialize the shader program: ${gl.getProgramInfoLog(program)}`,
      );
    }
  }

  public use(): void {
    this.gl.useProgram(this.program);
  }

  public setUniform(
    name: string,
    type: UniformType,
    value: boolean | number | Iterable<number>,
  ): void {
    let location = this.locations[name];
    if (location === undefined) {
      location = this.gl.getUniformLocation(this.program, name);
      this.locations[name] = location;
    }

    switch (type) {
      case "BOOLEAN":
        this.gl.uniform1i(location, Number(value));
        break;
      case "INT":
        this.gl.uniform1i(location, Math.round(value as number));
        break;
      case "FLOAT":
        this.gl.uniform1f(location, value as number);
        break;
      case "VEC2":
        this.gl.uniform2fv(location, value as Float32List);
        break;
      case "VEC3":
        this.gl.uniform3fv(location, value as Float32List);
        break;
      case "VEC4":
        this.gl.uniform4fv(location, value as Float32List);
        break;
      case "MAT2":
        this.gl.uniformMatrix2fv(location, false, value as Float32List);
        break;
      case "MAT3":
        this.gl.uniformMatrix3fv(location, false, value as Float32List);
        break;
      case "MAT4":
        this.gl.uniformMatrix4fv(location, false, value as Float32List);
        break;
    }
  }

  public setUniformBuffer(name: string, data: ArrayBufferView): void {
    let buffer = this.uniformBuffers[name];
    if (!buffer) {
      const created = this.gl.createBuffer();
      if (!created) {
        throw new Error("Failed to create uniform buffer");
      }
      buffer = created;
      this.gl.bindBuffer(this.gl.UNIFORM_BUFFER, buffer);
      this.gl.uniformBlockBinding(this.program, 0, 0);
      this.gl.bindBufferBase(this.gl.UNIFORM_BUFFER, 0, buffer);
      this.uniformBuffers[name] = buffer;
    }
    this.gl.bindBuffer(this.gl.UNIFORM_BUFFER, buffer);
    this.gl.bufferData(this.gl.UNIFORM_BUFFER, data, this.gl.DYNAMIC_DRAW);
  }

  public destroy(): void {
    for (const buffer of Object.values(this.uniformBuffers)) {
      this.gl.deleteBuffer(buffer);
    }
    this.gl.deleteProgram(this.program);
  }
}
