import type { ReadonlyVec3, vec3 } from "gl-matrix";
import Matter from "matter-js";
import { AnimatedSprite } from "../../engine/animated-sprite";
import { gameClock } from "../../engine/clock";
import { SceneNode } from "../../engine/scene-node";
import { StateMachine } from "../../engine/state-machine";
import { assets } from "../assets";
import { COLLISION_CATEGORY } from "../config";
import { gameSession, physicsWorld } from "../session";

export const PLAYER_SIZE = { w: 52, h: 78 } as const;
const GROUND_SENSOR_OFFSET_Y = -PLAYER_SIZE.h / 4 - 5;
const GROUND_SENSOR_SIZE = {
  w: PLAYER_SIZE.w - 2,
  h: PLAYER_SIZE.h / 2,
} as const;

export const PLAYER_STATES = ["Air", "Ground", "Climb", "Transition"] as const;
export type PlayerState = (typeof PLAYER_STATES)[number];

export const PLAYER_ANIMATIONS = [
  "idle",
  "run",
  "jump",
  "fall",
  "into_climb",
  "climb",
  "try_climb",
  "jump_try_climb",
] as const;
export type PlayerAnimation = (typeof PLAYER_ANIMATIONS)[number];

export const FACING_DIRECTIONS = ["right", "left"] as const;
export type FacingDirection = (typeof FACING_DIRECTIONS)[number];

export class Player extends SceneNode {
  public readonly body: Matter.Body;
  public readonly groundSensor: Matter.Body;

  public readonly state = new StateMachine<PlayerState>(PLAYER_STATES);
  public readonly animationState = new StateMachine<PlayerAnimation>(
    PLAYER_ANIMATIONS,
  );
  public readonly facingState = new StateMachine<FacingDirection>(
    FACING_DIRECTIONS,
  );

  public readonly sprite: AnimatedSprite;
  public ground: Matter.Body | null = null;
  public stem: Matter.Body | null = null;

  public readonly size = PLAYER_SIZE;
  public readonly zIndex = 0;

  public intoClimbTime = NaN;
  public tryClimbTime = NaN;
  public groundJumpTime = NaN;

  public lockGround = false;
  public lockGroundEndAt = NaN;
  public lockStem = false;
  public lockStemEndAt = NaN;

  constructor() {
    super();

    this.sprite = new AnimatedSprite({
      texture: assets.getImage("character22"),
      atlas: assets.getAtlas("character22"),
    });
    this.object = this.sprite;
    this.translate([100, 50, 0]);
    this.scale([2, 2, 1]);

    this.body = Matter.Bodies.rectangle(0, 230, PLAYER_SIZE.w, PLAYER_SIZE.h, {
      inertia: Infinity,
      label: "player",
      collisionFilter: {
        category: COLLISION_CATEGORY.PLAYER,
        mask: COLLISION_CATEGORY.PLATFORM,
      },
    });
    Matter.Body.setMass(this.body, 10);

    this.groundSensor = Matter.Bodies.rectangle(
      0,
      230 + GROUND_SENSOR_OFFSET_Y,
      GROUND_SENSOR_SIZE.w,
      GROUND_SENSOR_SIZE.h,
      {
        isSensor: true,
        inertia: Infinity,
        label: "groundSensor",
        collisionFilter: {
          category: COLLISION_CATEGORY.GROUND_SENSOR,
          mask: COLLISION_CATEGORY.PLATFORM,
        },
      },
    );

    Matter.Composite.add(physicsWorld.engine.world, [
      this.body,
      this.groundSensor,
    ]);

    this.setupAnimationStateMachine();
    this.setupPhysicsStateMachine();
    this.setupFacingStateMachine();
  }

  private setupAnimationStateMachine(): void {
    for (const anim of PLAYER_ANIMATIONS) {
      this.animationState.addHook(anim, "enter", () => {
        const leftAnim = `${anim}_left`;
        if (
          this.sprite.animations[leftAnim] &&
          this.facingState.currentState === "left"
        ) {
          this.sprite.changeAnimation(leftAnim);
        } else {
          this.sprite.changeAnimation(anim);
        }
      });
    }

    this.animationState.addCondition(
      "jump",
      "fall",
      () => this.body.velocity.y < 0,
    );
    this.animationState.addCondition(
      "fall",
      "idle",
      () => this.ground !== null,
    );
    this.animationState.addCondition(
      "idle",
      "jump",
      () => this.ground === null && this.body.velocity.y > 0.2,
    );
    this.animationState.addCondition(
      "idle",
      "fall",
      () => this.ground === null && this.body.velocity.y < 0.2,
    );
    this.animationState.addCondition(
      "idle",
      "run",
      () => !this.lockGround && this.body.velocity.x > 0.3,
    );
    this.animationState.addCondition(
      "idle",
      "run",
      () => !this.lockGround && this.body.velocity.x < -0.3,
    );
    this.animationState.addCondition(
      "run",
      "idle",
      () => Math.abs(this.body.velocity.x) < 0.3,
    );
    this.animationState.addCondition(
      "run",
      "jump",
      () => this.ground === null && this.body.velocity.y > 0.2,
    );
    this.animationState.addCondition(
      "run",
      "fall",
      () => this.ground === null && this.body.velocity.y < 0.2,
    );
    this.animationState.addCondition(
      "into_climb",
      "climb",
      () => gameSession.duration - this.intoClimbTime > 450,
    );
    this.animationState.addCondition(
      "try_climb",
      "idle",
      () => gameSession.duration - this.tryClimbTime > 300,
    );
    this.animationState.addCondition(
      "jump_try_climb",
      "jump",
      () => gameSession.duration - this.tryClimbTime > 200,
    );
  }

  private setupPhysicsStateMachine(): void {
    this.state.addCondition("Air", "Ground", () => this.ground !== null);
    this.state.addCondition(
      "Ground",
      "Air",
      () => !this.lockGround && this.ground === null,
    );

    this.state.addHook("Climb", "enter", () => {
      if (!this.body.isStatic) {
        Matter.Body.setStatic(this.body, true);
        Matter.Body.setVelocity(this.body, { x: 0, y: 0 });
      }
      if (this.stem) {
        Matter.Body.setPosition(this.body, {
          x: this.stem.position.x - 5,
          y: this.stem.position.y - 20,
        });
      }
      if (this.body.velocity.x > -0.2) {
        this.animationState.changeState("into_climb");
        this.intoClimbTime = gameSession.duration;
      } else {
        this.animationState.changeState("climb");
      }
    });

    this.state.addHook("Climb", "leave", () => {
      if (this.body.isStatic) {
        Matter.Body.setStatic(this.body, false);
      }
      this.animationState.changeState("jump");
    });

    this.state.addHook("Air", "update", () => {
      Matter.Body.translate(this.body, {
        x: gameClock.deltaTime * gameSession.stage.speed,
        y: 0,
      });
    });

    this.state.addHook("Ground", "update", () => {
      Matter.Body.translate(this.body, {
        x: gameClock.deltaTime * gameSession.stage.speed,
        y: 0,
      });
    });

    this.state.addHook("Climb", "update", () => {
      if (this.stem) {
        Matter.Body.setPosition(this.body, {
          x: this.stem.position.x - 5,
          y: this.stem.position.y - 20,
        });
      } else {
        this.state.changeState("Air");
      }
    });
  }

  private setupFacingStateMachine(): void {
    const refreshAnimation = () => {
      if (this.animationState.currentState !== "into_climb") {
        this.animationState.changeState(this.animationState.currentState);
      }
    };
    this.facingState.addHook("right", "enter", refreshAnimation);
    this.facingState.addHook("left", "enter", refreshAnimation);
  }

  public override get position(): vec3 {
    return super.position;
  }

  public override set position(value: ReadonlyVec3) {
    super.position = value;
    Matter.Body.setPosition(this.body, { x: value[0], y: value[1] });
  }

  public override update(): void {
    if (this.lockGround) {
      if (this.animationState.currentState !== "idle") {
        this.animationState.changeState("idle");
      }
      if (
        this.lockGroundEndAt &&
        gameSession.duration < this.lockGroundEndAt &&
        this.ground
      ) {
        Matter.Body.setPosition(this.body, {
          x: this.ground.position.x,
          y: this.ground.position.y + 50,
        });
      } else {
        this.lockGround = false;
        Matter.Body.translate(this.body, { x: 0, y: 4 });
        Matter.Body.setStatic(this.body, false);
        this.body.collisionFilter.mask = COLLISION_CATEGORY.PLATFORM;
        Matter.Body.setVelocity(this.body, { x: 0, y: 0 });
      }
    }

    if (this.lockStem) {
      if (
        this.lockStemEndAt &&
        gameSession.duration < this.lockStemEndAt &&
        this.stem
      ) {
        Matter.Body.setPosition(this.body, {
          x: this.stem.position.x,
          y: this.stem.position.y - 50,
        });
      } else {
        this.lockStem = false;
        this.body.collisionFilter.mask = COLLISION_CATEGORY.PLATFORM;
      }
    }

    this.state.update();
    this.animationState.update();

    const pos = this.body.position;
    super.position = [Math.round(pos.x), Math.round(pos.y), 0];
    Matter.Body.setPosition(this.groundSensor, {
      x: pos.x,
      y: pos.y + GROUND_SENSOR_OFFSET_Y,
    });
    Matter.Body.setVelocity(this.groundSensor, { x: 0, y: 0 });
  }
}
