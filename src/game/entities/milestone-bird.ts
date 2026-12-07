import { AnimatedSprite } from "../../engine/animated-sprite";
import { SceneNode } from "../../engine/scene-node";
import { Sprite } from "../../engine/sprite";
import { assets } from "../assets";
import { gameSession } from "../session";

const MILESTONE_INTERVAL_SECONDS = 30;
const DIGIT_WIDTH = 12;
const DIGIT_HEIGHT = 16;
const MAX_DIGITS = 5;

export class MilestoneBird extends SceneNode {
  private readonly numberCanvas: HTMLCanvasElement;
  private readonly numberCtx: CanvasRenderingContext2D;
  private readonly numbersTexture: HTMLImageElement;
  private readonly birdSprite: AnimatedSprite;
  private readonly birdNode: SceneNode;
  private readonly numberNode: SceneNode;

  private nextAppearSeconds = MILESTONE_INTERVAL_SECONDS;

  constructor() {
    super();

    this.numberCanvas = document.createElement("canvas");
    this.numberCanvas.width = DIGIT_WIDTH * MAX_DIGITS;
    this.numberCanvas.height = DIGIT_HEIGHT;

    const ctx = this.numberCanvas.getContext("2d");
    if (!ctx) {
      throw new Error("Failed to acquire 2D context for milestone banner");
    }
    this.numberCtx = ctx;

    this.numbersTexture = assets.getImage("milestoneNumbers");
    this.birdSprite = new AnimatedSprite({
      texture: assets.getImage("bird"),
      atlas: assets.getAtlas("bird"),
    });
    this.birdSprite.changeAnimation("idle");

    this.birdNode = new SceneNode();
    this.birdNode.scaling = [2, 2, 1];
    this.birdNode.translate([-2000, 75, -49]);

    this.numberNode = new SceneNode();
    this.numberNode.scaling = [1, 1, 1];
    this.numberNode.position = [20, -10, 1];

    this.birdNode.addChild(this.numberNode);
    this.addChild(this.birdNode);
  }

  public override update(): void {
    if (gameSession.duration / 1000 > this.nextAppearSeconds) {
      const milestone = this.nextAppearSeconds;
      this.nextAppearSeconds = milestone + MILESTONE_INTERVAL_SECONDS;

      void this.generateNumberImage(milestone).then((image) => {
        this.numberNode.object?.destroy();
        this.numberNode.object = new Sprite({ texture: image });
        this.birdNode.position = [1100, 75, -49];
        this.birdNode.object = this.birdSprite;
        this.birdSprite.lastChange = 0;
      });
    }

    if (this.birdNode.position[0] > -1100) {
      this.birdNode.translate([-4, 0, 0]);
    } else if (this.birdNode.object) {
      this.birdNode.object = undefined;
    }
  }

  public reset(): void {
    this.birdNode.object = undefined;
    this.numberNode.object?.destroy();
    this.numberNode.object = undefined;
    this.birdSprite.lastChange = 0;
    this.nextAppearSeconds = MILESTONE_INTERVAL_SECONDS;
  }

  private generateNumberImage(value: number): Promise<HTMLImageElement> {
    this.numberCtx.clearRect(
      0,
      0,
      this.numberCanvas.width,
      this.numberCanvas.height,
    );

    const digits = Math.floor(value)
      .toString()
      .split("")
      .map((char) => Number(char));
    const count = Math.min(digits.length, MAX_DIGITS);
    const startX = (this.numberCanvas.width - DIGIT_WIDTH * count) / 2;

    for (let i = 0; i < count; i++) {
      this.numberCtx.drawImage(
        this.numbersTexture,
        DIGIT_WIDTH * digits[i],
        0,
        DIGIT_WIDTH,
        DIGIT_HEIGHT,
        startX + DIGIT_WIDTH * i,
        0,
        DIGIT_WIDTH,
        DIGIT_HEIGHT,
      );
    }

    return new Promise((resolve) => {
      const img = document.createElement("img");
      img.onload = () => resolve(img);
      img.src = this.numberCanvas.toDataURL();
    });
  }

  public override destroy(): void {
    // Ensure birdSprite is released even if currently detached from birdNode
    if (this.birdNode.object !== this.birdSprite) {
      this.birdSprite.destroy();
    }
    super.destroy();
  }
}
