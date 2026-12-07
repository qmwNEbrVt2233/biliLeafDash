import { mat4, quat, vec3, type ReadonlyQuat, type ReadonlyVec3 } from "gl-matrix";
import type { Renderable } from "./renderer";

export interface ISceneNode {
  readonly modelMatrix: mat4;
  readonly worldMatrix: mat4;
  parentTransform: mat4;
  object?: Renderable;
  readonly children: readonly ISceneNode[];
  update(): void;
  destroy(): void;
}

function propagateTransform(node: ISceneNode): void {
  mat4.multiply(node.worldMatrix, node.parentTransform, node.modelMatrix);
  for (const child of node.children) {
    propagateTransform(child);
  }
}

function updateSubtree(node: ISceneNode): void {
  node.update();
  for (const child of node.children) {
    updateSubtree(child);
  }
}

export class SceneNode<TChild extends ISceneNode = ISceneNode>
  implements ISceneNode
{
  public readonly modelMatrix = mat4.create();
  public readonly worldMatrix = mat4.create();
  public parentTransform: mat4 = mat4.create();

  public object?: Renderable;
  public children: TChild[] = [];

  private readonly cachedPosition = vec3.create();
  private readonly cachedScaling = vec3.create();
  private readonly cachedRotation = quat.create();

  constructor(object?: Renderable) {
    this.object = object;
  }

  public addChild(child: TChild): void {
    this.children.push(child);
    child.parentTransform = this.worldMatrix;
    propagateTransform(child);
  }

  public clear(): void {
    for (const child of this.children) {
      child.destroy();
    }
    this.children = [];
  }

  public scale(factor: ReadonlyVec3): void {
    mat4.scale(this.modelMatrix, this.modelMatrix, factor);
    this.updateTransform();
  }

  public translate(offset: ReadonlyVec3): void {
    mat4.translate(this.modelMatrix, this.modelMatrix, offset);
    this.updateTransform();
  }

  public rotate(radians: number, axis: ReadonlyVec3): void {
    mat4.rotate(this.modelMatrix, this.modelMatrix, radians, axis);
    this.updateTransform();
  }

  public updateTransform(): void {
    propagateTransform(this);
  }

  public get position(): vec3 {
    return mat4.getTranslation(this.cachedPosition, this.modelMatrix);
  }

  public set position(value: ReadonlyVec3) {
    mat4.fromRotationTranslationScale(
      this.modelMatrix,
      this.rotation,
      value,
      this.scaling,
    );
    propagateTransform(this);
  }

  public get scaling(): vec3 {
    return mat4.getScaling(this.cachedScaling, this.modelMatrix);
  }

  public set scaling(value: ReadonlyVec3) {
    mat4.fromRotationTranslationScale(
      this.modelMatrix,
      this.rotation,
      this.position,
      value,
    );
    propagateTransform(this);
  }

  public get rotation(): quat {
    return mat4.getRotation(this.cachedRotation, this.modelMatrix);
  }

  public set rotation(value: ReadonlyQuat) {
    mat4.fromRotationTranslationScale(
      this.modelMatrix,
      value,
      this.position,
      this.scaling,
    );
    propagateTransform(this);
  }

  public update(): void {
    // Subclasses override this hook for per-frame updates.
  }

  public updateRecursive(): void {
    updateSubtree(this);
  }

  public destroy(): void {
    if (this.children.length > 0) {
      for (const child of this.children) {
        child.destroy();
      }
      this.children = [];
    }
    if (this.object) {
      this.object.destroy();
      this.object = undefined;
    }
  }
}
