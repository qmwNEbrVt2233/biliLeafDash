import { mat4, vec2, vec3 } from "gl-matrix";
import { gameClock } from "./clock";
import { Renderable, type RenderContext, type Renderer } from "./renderer";
import { ShaderProgram } from "./shader-program";
import animatedSpriteVert from "./shaders/animated-sprite.vert.glsl?raw";
import animatedSpriteFrag from "./shaders/animated-sprite.frag.glsl?raw";

export interface AtlasRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AtlasSize {
  w: number;
  h: number;
}

export interface AsepriteFrame {
  filename: string;
  frame: AtlasRect;
  rotated: boolean;
  trimmed: boolean;
  spriteSourceSize: AtlasRect;
  sourceSize: AtlasSize;
  duration: number;
}

export interface AsepriteFrameTag {
  name: string;
  from: number;
  to: number;
  direction: string;
}

export interface AsepriteAtlas {
  frames: AsepriteFrame[];
  meta: {
    image: string;
    size: AtlasSize;
    frameTags: AsepriteFrameTag[];
  };
}

export interface AnimationClip {
  start: number;
  length: number;
  duration: number;
}

export interface AnimatedSpriteOptions {
  texture: HTMLImageElement;
  atlas: AsepriteAtlas;
}

const QUAD_VERTICES = new Float32Array([
  -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5, -0.5,
]);

export class AnimatedSprite extends Renderable {
  private renderer: Renderer | null = null;
  private shader: ShaderProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private texture: WebGLTexture | null = null;
  private buffer: WebGLBuffer | null = null;

  public readonly textureImage: HTMLImageElement;
  public readonly atlas: AsepriteAtlas;
  public readonly spriteSize: [number, number];
  public readonly animations: Record<string, AnimationClip> = {};

  private readonly scale = vec2.create();
  private readonly mvp = mat4.create();
  private readonly tempScale3 = vec3.create();

  public lastChange = gameClock.time;
  public currentFrame = 0;
  public currentAnimation: string;

  private pendingAnimation: string | null = null;
  private pendingStartFrame = 0;

  constructor(options: AnimatedSpriteOptions) {
    super();
    this.textureImage = options.texture;
    this.atlas = options.atlas;
    this.spriteSize = [options.atlas.meta.size.w, options.atlas.meta.size.h];

    for (const tag of options.atlas.meta.frameTags) {
      let totalDuration = 0;
      for (let i = tag.from; i <= tag.to; i++) {
        totalDuration += options.atlas.frames[i].duration;
      }
      this.animations[tag.name] = {
        start: tag.from,
        length: tag.to - tag.from + 1,
        duration: totalDuration,
      };
    }

    this.currentAnimation = Object.keys(this.animations)[0];
    this.pendingAnimation = this.currentAnimation;
  }

  public init(renderer: Renderer): void {
    this.renderer = renderer;
    const gl = renderer.gl;

    this.shader = new ShaderProgram({
      gl,
      vs: animatedSpriteVert,
      fs: animatedSpriteFrag,
    });
    this.shader.use();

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

    const startIndex = this.animations[this.currentAnimation].start;
    let frameData = this.atlas.frames[startIndex + this.currentFrame];

    if (
      gameClock.time > this.lastChange + frameData.duration ||
      this.pendingAnimation
    ) {
      if (this.pendingAnimation) {
        this.currentAnimation = this.pendingAnimation;
        this.currentFrame = this.pendingStartFrame;
        this.pendingAnimation = null;
        const clip = this.animations[this.currentAnimation];
        frameData = this.atlas.frames[clip.start + this.currentFrame];
      } else {
        const clip = this.animations[this.currentAnimation];
        this.currentFrame = (this.currentFrame + 1) % clip.length;
        frameData = this.atlas.frames[clip.start + this.currentFrame];
      }

      const { frame, sourceSize, spriteSourceSize } = frameData;
      this.shader.use();
      this.shader.setUniform("sprite_box", "VEC4", [
        spriteSourceSize.x / sourceSize.w,
        spriteSourceSize.y / sourceSize.h,
        spriteSourceSize.w / sourceSize.w,
        spriteSourceSize.h / sourceSize.h,
      ]);
      this.shader.setUniform("sprite_position", "VEC4", [
        frame.x / this.spriteSize[0],
        frame.y / this.spriteSize[1],
        frame.w / this.spriteSize[0],
        frame.h / this.spriteSize[1],
      ]);

      mat4.getScaling(this.tempScale3, context.modelMatrix);
      vec2.set(this.scale, this.tempScale3[0], this.tempScale3[1]);

      this.shader.setUniform("half_pixel", "VEC2", [
        0.5 / (sourceSize.w * this.scale[0]),
        0.5 / (sourceSize.h * this.scale[1]),
      ]);
      this.lastChange = gameClock.time;
    }

    mat4.scale(this.mvp, context.modelMatrix, [
      frameData.sourceSize.w,
      frameData.sourceSize.h,
      1,
    ]);
    mat4.multiply(this.mvp, context.viewProjection, this.mvp);
    this.shader.setUniform("mvp_matrix", "MAT4", this.mvp);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  public changeAnimation(name: string, startFrame = 0): void {
    this.pendingAnimation = name;
    this.pendingStartFrame = startFrame;
  }

  public destroy(): void {
    if (!this.renderer) return;
    const gl = this.renderer.gl;
    gl.deleteVertexArray(this.vao);
    gl.deleteBuffer(this.buffer);
    gl.deleteTexture(this.texture);
    this.shader?.destroy();
    this.renderer.initializedObjects.delete(this);
    this.renderer = null;
    this.shader = null;
  }
}
