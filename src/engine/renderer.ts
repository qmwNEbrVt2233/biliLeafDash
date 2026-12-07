import type { mat4 } from "gl-matrix";
import type { Camera } from "./camera";
import type { ISceneNode } from "./scene-node";

export interface RenderContext {
  modelMatrix: mat4;
  viewMatrix: mat4;
  projectionMatrix: mat4;
  viewProjection: mat4;
}

export abstract class Renderable {
  public abstract init(renderer: Renderer): void;
  public abstract render(context: RenderContext): void;
  public abstract destroy(): void;
}

export class Renderer {
  public readonly gl: WebGL2RenderingContext;
  public readonly initializedObjects = new Set<Renderable>();

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      premultipliedAlpha: true,
      antialias: false,
    });
    if (!gl) {
      throw new Error("WebGL2 is not available");
    }

    this.gl = gl;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
  }

  public render(camera: Camera, node: ISceneNode): void {
    if (node.object) {
      if (!this.initializedObjects.has(node.object)) {
        node.object.init(this);
        this.initializedObjects.add(node.object);
      }
      node.object.render({
        modelMatrix: node.worldMatrix,
        viewMatrix: camera.viewMatrix,
        projectionMatrix: camera.projectionMatrix,
        viewProjection: camera.viewProjection,
      });
    }
    for (const child of node.children) {
      this.render(camera, child);
    }
  }
}
