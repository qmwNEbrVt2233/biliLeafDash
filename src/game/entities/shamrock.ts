import type { ReadonlyVec3, vec3 } from "gl-matrix";
import Matter from "matter-js";
import { AnimatedSprite, type AsepriteAtlas } from "../../engine/animated-sprite";
import { gameClock } from "../../engine/clock";
import { SceneNode } from "../../engine/scene-node";
import { StateMachine } from "../../engine/state-machine";
import { assets } from "../assets";
import {
  COLLISION_CATEGORY,
  COUNTDOWN_DURATION_MS,
  LUCKY_BONUS_SPEED,
} from "../config";
import { gameSession, physicsWorld } from "../session";

export interface ShamrockEntity extends SceneNode {
  leafBody: Matter.Body;
  stemBody: Matter.Body;
  leafDisableLock: boolean;
  leafDisableLockTime: number;
}

export interface NormalShamrockOptions {
  texture: HTMLImageElement;
  atlas: AsepriteAtlas;
  stemOffset: readonly [number, number];
  leafSize: readonly [number, number];
  leafOffset: readonly [number, number];
  startFrame: number;
}

export interface SpecialShamrockOptions {
  texture: HTMLImageElement;
  atlas: AsepriteAtlas;
}

const TRAP_LEAF_SIZE: readonly [number, number] = [92, 20];
const TRAP_LEAF_OFFSET: readonly [number, number] = [0, 26];
const TRAP_STEM_OFFSET: readonly [number, number] = [-5, -46];

const LUCKY_LEAF_SIZE: readonly [number, number] = [92, 20];
const LUCKY_LEAF_OFFSET: readonly [number, number] = [0, 26];
const LUCKY_STEM_OFFSET: readonly [number, number] = [-8, -46];

const LUCKY_STATES = ["idle", "entering", "blowing", "leaving"] as const;
type LuckyState = (typeof LUCKY_STATES)[number];

export class NormalShamrock extends SceneNode implements ShamrockEntity {
  public readonly leafBody: Matter.Body;
  public readonly stemBody: Matter.Body;
  public leafDisableLock = false;
  public leafDisableLockTime = NaN;

  public readonly stemOffset: readonly [number, number];
  public readonly leafSize: readonly [number, number];
  public readonly leafOffset: readonly [number, number];
  private freezeTimerId: number | null = null;

  constructor(options: NormalShamrockOptions) {
    super();
    this.stemOffset = options.stemOffset;
    this.leafSize = options.leafSize;
    this.leafOffset = options.leafOffset;

    const sprite = new AnimatedSprite({
      texture: options.texture,
      atlas: options.atlas,
    });
    sprite.changeAnimation("idle", options.startFrame);
    // Keep the initial frame frozen during the 3-second countdown
    this.freezeTimerId = window.setTimeout(() => {
      sprite.lastChange = COUNTDOWN_DURATION_MS;
      this.freezeTimerId = null;
    }, 34);

    this.object = sprite;
    this.scaling = [2, 2, 1];

    this.leafBody = Matter.Bodies.rectangle(
      0,
      0,
      this.leafSize[0],
      this.leafSize[1],
      {
        isStatic: true,
        friction: 0.5,
        frictionAir: 0.6,
        label: "leaf",
        collisionFilter: {
          category: COLLISION_CATEGORY.PLATFORM,
          mask: COLLISION_CATEGORY.ALL,
        },
      },
    );

    this.stemBody = Matter.Bodies.circle(0, 0, 30, {
      isSensor: true,
      inertia: Infinity,
      label: "stem",
      collisionFilter: {
        category: COLLISION_CATEGORY.PLATFORM,
        mask: COLLISION_CATEGORY.PLAYER,
      },
    });

    Matter.Composite.add(physicsWorld.engine.world, [
      this.leafBody,
      this.stemBody,
    ]);
  }

  public override get position(): vec3 {
    return super.position;
  }

  public override set position(value: ReadonlyVec3) {
    super.position = value;
    Matter.Body.setPosition(this.leafBody, {
      x: value[0] + this.leafOffset[0],
      y: value[1] + this.leafOffset[1],
    });
  }

  public override update(): void {
    if (gameSession.duration - this.leafDisableLockTime > 500) {
      this.leafDisableLock = false;
    }

    const bodyPos = this.leafBody.position;
    const syncedPos: [number, number, number] = [
      Math.round(bodyPos.x - this.leafOffset[0]),
      Math.round(bodyPos.y - this.leafOffset[1]),
      this.position[2],
    ];
    super.position = syncedPos;

    Matter.Body.setPosition(this.stemBody, {
      x: syncedPos[0] + this.stemOffset[0],
      y: syncedPos[1] + this.stemOffset[1],
    });
    Matter.Body.setVelocity(this.stemBody, { x: 0, y: 0 });
  }

  public override destroy(): void {
    if (this.freezeTimerId !== null) {
      window.clearTimeout(this.freezeTimerId);
      this.freezeTimerId = null;
    }
    super.destroy();
    Matter.Composite.remove(physicsWorld.engine.world, this.leafBody);
    Matter.Composite.remove(physicsWorld.engine.world, this.stemBody);
  }
}

export class TrapShamrock extends SceneNode implements ShamrockEntity {
  public readonly leafBody: Matter.Body;
  public readonly stemBody: Matter.Body;
  public readonly sprite: AnimatedSprite;

  public disabled = false;
  public disableLeafAt = NaN;
  public disableStemAt = NaN;
  public disappearAt = NaN;
  public leafDisableLock = false;
  public leafDisableLockTime = NaN;

  constructor({ texture, atlas }: SpecialShamrockOptions) {
    super();

    const sprite = new AnimatedSprite({ texture, atlas });
    this.sprite = sprite;
    this.object = sprite;
    this.scaling = [2, 2, 1];
    sprite.changeAnimation("idle");

    this.leafBody = Matter.Bodies.rectangle(
      0,
      0,
      TRAP_LEAF_SIZE[0],
      TRAP_LEAF_SIZE[1],
      {
        isStatic: true,
        friction: 0.5,
        frictionAir: 0.6,
        label: "leaf_trap",
        collisionFilter: {
          category: COLLISION_CATEGORY.PLATFORM,
          mask: COLLISION_CATEGORY.ALL,
        },
      },
    );

    this.stemBody = Matter.Bodies.circle(0, 0, 30, {
      isSensor: true,
      inertia: Infinity,
      label: "stem_trap",
      collisionFilter: {
        category: COLLISION_CATEGORY.PLATFORM,
        mask: COLLISION_CATEGORY.PLAYER,
      },
    });

    Matter.Composite.add(physicsWorld.engine.world, [
      this.leafBody,
      this.stemBody,
    ]);
  }

  public override get position(): vec3 {
    return super.position;
  }

  public override set position(value: ReadonlyVec3) {
    super.position = value;
    if (this.leafBody) {
      Matter.Body.setPosition(this.leafBody, {
        x: value[0] + TRAP_LEAF_OFFSET[0],
        y: value[1] + TRAP_LEAF_OFFSET[1],
      });
    }
  }

  public override update(): void {
    const bodyPos = this.leafBody.position;
    const syncedPos: [number, number, number] = [
      Math.round(bodyPos.x - TRAP_LEAF_OFFSET[0]),
      Math.round(bodyPos.y - TRAP_LEAF_OFFSET[1]),
      this.position[2],
    ];
    super.position = syncedPos;

    if (this.disabled) {
      if (this.object) {
        Matter.Body.setPosition(this.stemBody, {
          x: this.leafBody.position.x,
          y: this.stemBody.position.y - 1,
        });
        Matter.Body.setVelocity(this.stemBody, { x: 0, y: 0 });
      }
      if (this.disableLeafAt < gameSession.duration) {
        this.leafBody.collisionFilter.mask = 0;
      }
      if (this.disableStemAt < gameSession.duration) {
        this.stemBody.collisionFilter.mask = 0;
      }
      if (this.disappearAt < gameSession.duration && this.object) {
        this.destroy();
        this.object = undefined;
      }
    } else {
      Matter.Body.setPosition(this.stemBody, {
        x: syncedPos[0] + TRAP_STEM_OFFSET[0],
        y: syncedPos[1] + TRAP_STEM_OFFSET[1],
      });
      Matter.Body.setVelocity(this.stemBody, { x: 0, y: 0 });
    }
  }

  public triggerTrap(): void {
    this.disableLeafAt = gameSession.duration + 200;
    this.disableStemAt = gameSession.duration + 300;
    this.disappearAt =
      gameSession.duration + (this.sprite.animations.vanish?.duration || 0) - 20;
    this.sprite.changeAnimation("vanish");
    this.leafDisableLock = true;
    this.disabled = true;
  }

  public override destroy(): void {
    super.destroy();
    Matter.Composite.remove(physicsWorld.engine.world, this.leafBody);
    Matter.Composite.remove(physicsWorld.engine.world, this.stemBody);
  }
}

export class LuckyShamrock extends SceneNode implements ShamrockEntity {
  public readonly leafBody: Matter.Body;
  public readonly stemBody: Matter.Body;
  public readonly sprite: AnimatedSprite;
  public readonly state = new StateMachine<LuckyState>(LUCKY_STATES);

  private readonly companion33Node = new SceneNode();
  private readonly companion33Sprite: AnimatedSprite;
  private endFlyAt = NaN;
  private intoDizzyAt = NaN;
  private earlyLeave = false;

  public leafDisableLock = false;
  public leafDisableLockTime = NaN;

  constructor({ texture, atlas }: SpecialShamrockOptions) {
    super();

    const sprite = new AnimatedSprite({ texture, atlas });
    this.sprite = sprite;
    this.object = sprite;
    this.scaling = [2, 2, 1];
    sprite.changeAnimation("idle");

    this.leafBody = Matter.Bodies.rectangle(
      0,
      0,
      LUCKY_LEAF_SIZE[0],
      LUCKY_LEAF_SIZE[1],
      {
        isStatic: true,
        friction: 0.5,
        frictionAir: 0.6,
        label: "leaf_lucky",
        collisionFilter: {
          category: COLLISION_CATEGORY.PLATFORM,
          mask: COLLISION_CATEGORY.ALL,
        },
      },
    );

    this.stemBody = Matter.Bodies.circle(0, 0, 30, {
      isSensor: true,
      inertia: Infinity,
      label: "stem_lucky",
      collisionFilter: {
        category: COLLISION_CATEGORY.PLATFORM,
        mask: COLLISION_CATEGORY.PLAYER,
      },
    });

    Matter.Composite.add(physicsWorld.engine.world, [
      this.leafBody,
      this.stemBody,
    ]);

    this.companion33Sprite = new AnimatedSprite({
      texture: assets.getImage("character33"),
      atlas: assets.getAtlas("character33"),
    });
    this.companion33Sprite.changeAnimation("fly");
    this.companion33Node.position = [
      this.position[1] - 200 - 80,
      this.position[1] + 200,
      0,
    ];
    this.companion33Node.object = this.companion33Sprite;

    let counterScrollSpeed = 0;

    this.state.addHook("entering", "enter", () => {
      this.addChild(this.companion33Node);
      const pos = this.position;
      this.position = [pos[0], pos[1], -20];
      counterScrollSpeed = 0.18 - gameSession.stage.speed;
    });

    this.state.addHook("entering", "update", () => {
      this.companion33Node.translate([4, -4, 0]);
      Matter.Body.translate(this.leafBody, {
        x: counterScrollSpeed * gameClock.deltaTime,
        y: 0,
      });
    });

    this.state.addHook("blowing", "enter", () => {
      gameSession.bonusSpeed = LUCKY_BONUS_SPEED;
      counterScrollSpeed =
        0.18 - (gameSession.baseSpeed + gameSession.bonusSpeed);
      if (this.position[0] < 300) {
        counterScrollSpeed +=
          (300 - this.position[0]) / gameSession.luckyDuration;
      }
      this.companion33Sprite.changeAnimation("blow");
    });

    this.state.addHook("blowing", "update", () => {
      Matter.Body.translate(this.leafBody, {
        x: counterScrollSpeed * gameClock.deltaTime,
        y: 0,
      });
    });

    this.state.addHook("leaving", "enter", () => {
      gameSession.bonusSpeed = 0;
      if (this.earlyLeave) {
        this.companion33Sprite.changeAnimation("fly");
      } else {
        this.companion33Sprite.changeAnimation("into_dizzy");
        this.intoDizzyAt =
          gameSession.duration +
          this.companion33Sprite.animations.into_dizzy.duration;
      }
    });

    this.state.addHook("leaving", "update", () => {
      if (
        this.companion33Sprite.currentAnimation === "dizzy" ||
        this.earlyLeave
      ) {
        this.companion33Node.translate([-3, 3, 0]);
      } else if (gameSession.duration > this.intoDizzyAt) {
        this.companion33Sprite.changeAnimation("dizzy");
      }
    });

    this.state.addCondition(
      "entering",
      "blowing",
      () => this.companion33Node.position[1] < 1,
    );
    this.state.addCondition(
      "blowing",
      "leaving",
      () => gameSession.duration > this.endFlyAt,
    );
  }

  public override get position(): vec3 {
    return super.position;
  }

  public override set position(value: ReadonlyVec3) {
    super.position = value;
    if (this.leafBody) {
      Matter.Body.setPosition(this.leafBody, {
        x: value[0] + LUCKY_LEAF_OFFSET[0],
        y: value[1] + LUCKY_LEAF_OFFSET[1],
      });
    }
  }

  public override update(): void {
    if (gameSession.duration - this.leafDisableLockTime > 500) {
      this.leafDisableLock = false;
    }

    this.state.update();

    const bodyPos = this.leafBody.position;
    const syncedPos: [number, number, number] = [
      Math.round(bodyPos.x - LUCKY_LEAF_OFFSET[0]),
      Math.round(bodyPos.y - LUCKY_LEAF_OFFSET[1]),
      this.position[2],
    ];
    super.position = syncedPos;

    Matter.Body.setPosition(this.stemBody, {
      x: syncedPos[0] + LUCKY_STEM_OFFSET[0],
      y: syncedPos[1] + LUCKY_STEM_OFFSET[1],
    });
    Matter.Body.setVelocity(this.stemBody, { x: 0, y: 0 });
  }

  public triggerFly(): void {
    this.endFlyAt = gameSession.duration + gameSession.luckyDuration;
    this.state.changeState("entering");
  }

  public triggerEnd(): void {
    this.endFlyAt = NaN;
    this.earlyLeave = true;
    this.state.changeState("leaving");
  }

  public override destroy(): void {
    super.destroy();
    Matter.Composite.remove(physicsWorld.engine.world, this.leafBody);
    Matter.Composite.remove(physicsWorld.engine.world, this.stemBody);
  }
}
