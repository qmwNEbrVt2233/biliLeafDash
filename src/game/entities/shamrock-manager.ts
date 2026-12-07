import type { ReadonlyVec3 } from "gl-matrix";
import Matter from "matter-js";
import type { AsepriteAtlas } from "../../engine/animated-sprite";
import { gameClock } from "../../engine/clock";
import { SceneNode } from "../../engine/scene-node";
import { randomRange } from "../../utils/math";
import { assets, type AtlasAssetKey, type ImageAssetKey } from "../assets";
import { DIFFICULTY_STAGES } from "../config";
import { gameSession } from "../session";
import {
  LuckyShamrock,
  NormalShamrock,
  TrapShamrock,
  type ShamrockEntity,
} from "./shamrock";

interface ShamrockVariantConfig {
  image: ImageAssetKey;
  atlas: AtlasAssetKey;
  leafSize: readonly [number, number];
  leafOffset: readonly [number, number];
  stemOffset: readonly [number, number];
}

const NORMAL_VARIANTS: readonly ShamrockVariantConfig[] = [
  {
    image: "shamrock1",
    atlas: "shamrock1",
    leafSize: [92, 20],
    leafOffset: [0, 26],
    stemOffset: [-5, -46],
  },
  {
    image: "shamrock2",
    atlas: "shamrock2",
    leafSize: [102, 20],
    leafOffset: [0, 34],
    stemOffset: [-8, -48],
  },
  {
    image: "shamrock3",
    atlas: "shamrock3",
    leafSize: [122, 20],
    leafOffset: [0, 32],
    stemOffset: [-16, -50],
  },
  {
    image: "shamrock4",
    atlas: "shamrock4",
    leafSize: [94, 20],
    leafOffset: [0, 30],
    stemOffset: [-14, -46],
  },
];

const INITIAL_LAYOUT: readonly {
  variantIndex: number;
  startFrame: number;
  position: readonly [number, number];
}[] = [
  { variantIndex: 0, startFrame: 1, position: [-100, 20] },
  { variantIndex: 3, startFrame: 5, position: [88, -60] },
  { variantIndex: 2, startFrame: 5, position: [237, 25] },
  { variantIndex: 3, startFrame: 5, position: [420, 15] },
  { variantIndex: 1, startFrame: 5, position: [613, -130] },
  { variantIndex: 0, startFrame: 5, position: [723, -4] },
  { variantIndex: 2, startFrame: 5, position: [885, 68] },
];

type ShamrockKind = "normal" | "trap" | "lucky";

export class ShamrockManager extends SceneNode {
  private readonly normalGroup = new SceneNode<NormalShamrock>();
  private readonly trapGroup = new SceneNode<TrapShamrock>();
  private readonly luckyGroup = new SceneNode<LuckyShamrock>();

  private lastZIndex = -40;
  private lastAddType: ShamrockKind = "normal";
  private allowLuckyAfter = 15_000;

  private readonly normalImages: HTMLImageElement[];
  private readonly normalAtlases: AsepriteAtlas[];
  private readonly trapTexture: HTMLImageElement;
  private readonly trapAtlas: AsepriteAtlas;
  private readonly luckyTexture: HTMLImageElement;
  private readonly luckyAtlas: AsepriteAtlas;

  constructor() {
    super();

    this.normalImages = NORMAL_VARIANTS.map((v) => assets.getImage(v.image));
    this.normalAtlases = NORMAL_VARIANTS.map((v) => assets.getAtlas(v.atlas));
    this.trapTexture = assets.getImage("shamrockTrap");
    this.trapAtlas = assets.getAtlas("shamrockTrap");
    this.luckyTexture = assets.getImage("shamrockLucky");
    this.luckyAtlas = assets.getAtlas("shamrockLucky");

    this.addChild(this.normalGroup);
    this.addChild(this.trapGroup);
    this.addChild(this.luckyGroup);
  }

  public addInitial(): void {
    for (const item of INITIAL_LAYOUT) {
      const variant = NORMAL_VARIANTS[item.variantIndex];
      const shamrock = new NormalShamrock({
        texture: this.normalImages[item.variantIndex],
        atlas: this.normalAtlases[item.variantIndex],
        stemOffset: variant.stemOffset,
        leafSize: variant.leafSize,
        leafOffset: variant.leafOffset,
        startFrame: item.startFrame,
      });
      shamrock.position = [item.position[0], item.position[1], -40];
      this.normalGroup.addChild(shamrock);
    }
    this.lastAddType = "normal";
  }

  public reset(): void {
    this.allowLuckyAfter = 15_000;
    this.lastZIndex = -40;
    this.normalGroup.clear();
    this.trapGroup.clear();
    this.luckyGroup.clear();
    this.addInitial();
  }

  private createNormalShamrock(): NormalShamrock {
    const idx = Math.floor(Math.random() * NORMAL_VARIANTS.length);
    const variant = NORMAL_VARIANTS[idx];
    return new NormalShamrock({
      texture: this.normalImages[idx],
      atlas: this.normalAtlases[idx],
      stemOffset: variant.stemOffset,
      leafSize: variant.leafSize,
      leafOffset: variant.leafOffset,
      startFrame: Math.floor(Math.random() * 6),
    });
  }

  private createTrapShamrock(): TrapShamrock {
    return new TrapShamrock({
      texture: this.trapTexture,
      atlas: this.trapAtlas,
    });
  }

  private createLuckyShamrock(): LuckyShamrock {
    return new LuckyShamrock({
      texture: this.luckyTexture,
      atlas: this.luckyAtlas,
    });
  }

  private get lastNodePosition(): ReadonlyVec3 {
    const lastByType: Record<ShamrockKind, SceneNode | undefined> = {
      normal: this.normalGroup.children[this.normalGroup.children.length - 1],
      trap: this.trapGroup.children[this.trapGroup.children.length - 1],
      lucky: this.luckyGroup.children[this.luckyGroup.children.length - 1],
    };
    return lastByType[this.lastAddType]?.position ?? [0, 0, 0];
  }

  private addNext(): void {
    const gapRange: readonly [number, number] = [50, 200];
    const yRange: readonly [number, number] = [-100, 100];
    const prevPos = this.lastNodePosition;

    let nextX = randomRange(gapRange);
    const nextY = randomRange(yRange);
    const roll = Math.random();

    this.lastZIndex += 1;
    if (this.lastZIndex > -30) {
      this.lastZIndex = -40;
      nextX = Math.max(150, nextX);
    }

    let stageIndex = 0;
    for (
      let i = 0;
      i < DIFFICULTY_STAGES.length &&
      DIFFICULTY_STAGES[i].time <= gameSession.duration;
      i++
    ) {
      stageIndex = i;
    }
    const stage = DIFFICULTY_STAGES[stageIndex];

    if (roll < stage.trap) {
      if (this.lastAddType === "lucky") {
        nextX = Math.max(150, nextX);
      }
      const shamrock = this.createTrapShamrock();
      nextX += prevPos[0];
      shamrock.position = [nextX, nextY, this.lastZIndex];
      this.trapGroup.addChild(shamrock);
      this.lastAddType = "trap";
    } else if (
      roll < stage.trap + stage.lucky &&
      gameSession.duration > this.allowLuckyAfter
    ) {
      const shamrock = this.createLuckyShamrock();
      nextX += prevPos[0];
      shamrock.position = [nextX, nextY, this.lastZIndex];
      this.luckyGroup.addChild(shamrock);
      this.lastAddType = "lucky";
      this.allowLuckyAfter = gameSession.duration + 30_000;
    } else {
      if (this.lastAddType === "trap" || this.lastAddType === "lucky") {
        nextX = Math.max(150, nextX);
      }
      nextX += prevPos[0];
      const shamrock = this.createNormalShamrock();
      shamrock.position = [nextX, nextY, this.lastZIndex];
      this.normalGroup.addChild(shamrock);
      this.lastAddType = "normal";
    }

    // Spawn a companion normal platform when the height is extreme
    if (nextY > 80 || nextY < -60) {
      this.lastZIndex += 0.1;
      let extraX = randomRange(gapRange);
      if (this.lastAddType === "trap" || this.lastAddType === "lucky") {
        extraX = Math.max(150, extraX);
      }
      extraX += nextX;
      const extraY = randomRange(yRange);
      const extraShamrock = this.createNormalShamrock();
      extraShamrock.position = [extraX, extraY, this.lastZIndex];
      this.normalGroup.addChild(extraShamrock);
      this.lastAddType = "normal";
    }
  }

  public override update(): void {
    while (
      this.normalGroup.children.length > 0 &&
      this.normalGroup.children[0].position[0] < -1000
    ) {
      this.normalGroup.children.shift()?.destroy();
    }
    while (
      this.trapGroup.children.length > 0 &&
      this.trapGroup.children[0].position[0] < -1000
    ) {
      this.trapGroup.children.shift()?.destroy();
    }
    while (
      this.luckyGroup.children.length > 0 &&
      this.luckyGroup.children[0].position[0] < -1000
    ) {
      this.luckyGroup.children.shift()?.destroy();
    }

    if (this.lastNodePosition[0] < 1100) {
      this.addNext();
    }

    const bobbingTargets: ShamrockEntity[] = [
      ...this.normalGroup.children,
      ...this.trapGroup.children,
    ];
    bobbingTargets.forEach((shamrock, index) => {
      Matter.Body.translate(shamrock.leafBody, {
        x: 0,
        y: 0.5 * Math.sin(gameClock.time / 400 + 1.23 * index),
      });
    });

    for (const shamrock of this.all) {
      Matter.Body.translate(shamrock.leafBody, {
        x: gameClock.deltaTime * gameSession.translateSpeed,
        y: 0,
      });
    }
  }

  public get firstNormal(): NormalShamrock | undefined {
    return this.normalGroup.children[0];
  }

  public get all(): ShamrockEntity[] {
    return [
      ...this.normalGroup.children,
      ...this.trapGroup.children,
      ...this.luckyGroup.children,
    ];
  }

  public get traps(): readonly TrapShamrock[] {
    return this.trapGroup.children;
  }

  public get luckies(): readonly LuckyShamrock[] {
    return this.luckyGroup.children;
  }
}
