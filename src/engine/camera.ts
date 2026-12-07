import { mat4, vec3, type ReadonlyVec3 } from "gl-matrix";

export interface CameraOptions {
  position: ReadonlyVec3;
  direction: ReadonlyVec3;
  up?: ReadonlyVec3;
  fovY?: number;
  orthographic?: boolean;
  width: number;
  height: number;
  near?: number;
  far?: number;
}

export class Camera {
  private _position: vec3;
  private _direction: vec3;
  private _up: vec3;
  private readonly tempTarget = vec3.create();

  public fovY: number;
  public orthographic: boolean;
  public width: number;
  public height: number;
  public near: number;
  public far: number;

  public readonly viewMatrix = mat4.create();
  public readonly projectionMatrix = mat4.create();
  public readonly viewProjection = mat4.create();

  constructor(options: CameraOptions) {
    this._position = vec3.clone(options.position);
    this._direction = vec3.clone(options.direction);
    this._up = options.up ? vec3.clone(options.up) : vec3.fromValues(0, 1, 0);
    this.fovY = options.fovY ?? Math.PI / 4;
    this.orthographic = options.orthographic ?? false;
    this.width = options.width;
    this.height = options.height;
    this.near = options.near ?? 0.1;
    this.far = options.far ?? 1000;

    this.updateProjectionMatrix();
    this.updateViewProjection();
  }

  public get position(): vec3 {
    return this._position;
  }

  public set position(value: ReadonlyVec3) {
    vec3.copy(this._position, value);
    this.updateViewProjection();
  }

  public get direction(): vec3 {
    return this._direction;
  }

  public set direction(value: ReadonlyVec3) {
    vec3.copy(this._direction, value);
    this.updateViewProjection();
  }

  public get up(): vec3 {
    return this._up;
  }

  public set up(value: ReadonlyVec3) {
    vec3.copy(this._up, value);
    this.updateViewProjection();
  }

  public updateViewMatrix(): void {
    vec3.add(this.tempTarget, this._position, this._direction);
    mat4.lookAt(this.viewMatrix, this._position, this.tempTarget, this._up);
  }

  public updateViewProjection(): void {
    this.updateViewMatrix();
    mat4.multiply(this.viewProjection, this.projectionMatrix, this.viewMatrix);
  }

  public updateProjectionMatrix(): mat4 {
    if (this.orthographic) {
      const halfWidth = this.width / 2;
      const halfHeight = this.height / 2;
      return mat4.ortho(
        this.projectionMatrix,
        -halfWidth,
        halfWidth,
        -halfHeight,
        halfHeight,
        this.near,
        this.far,
      );
    }
    return mat4.perspective(
      this.projectionMatrix,
      this.fovY,
      this.width / this.height,
      this.near,
      this.far,
    );
  }
}
