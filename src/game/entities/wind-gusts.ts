import { AnimatedSprite, type AsepriteAtlas } from "../../engine/animated-sprite";
import { gameClock } from "../../engine/clock";
import { SceneNode } from "../../engine/scene-node";
import { randomRange } from "../../utils/math";
import { assets, type AtlasAssetKey, type ImageAssetKey } from "../assets";
import { COUNTDOWN_DURATION_MS } from "../config";

const WIND_ASSETS: readonly { image: ImageAssetKey; atlas: AtlasAssetKey }[] = [
  { image: "wind1", atlas: "wind1" },
  { image: "wind2", atlas: "wind2" },
  { image: "wind3", atlas: "wind3" },
  { image: "wind4", atlas: "wind4" },
];

class WindGust extends SceneNode {
  public readonly sprite: AnimatedSprite;
  public readonly duration: number;

  constructor(texture: HTMLImageElement, atlas: AsepriteAtlas) {
    super();
    this.sprite = new AnimatedSprite({ texture, atlas });
    this.object = this.sprite;
    this.scaling = [2, 2, 1];
    this.duration = this.sprite.animations.idle.duration;
  }
}

export class WindGusts extends SceneNode<WindGust> {
  private currentEnd = 0;
  private nextStart = 0;
  private readonly gusts: WindGust[] = [];

  constructor() {
    super();
    WIND_ASSETS.forEach((item, index) => {
      const gust = new WindGust(
        assets.getImage(item.image),
        assets.getAtlas(item.atlas),
      );
      gust.position = [0, 0, 0.5 + 0.1 * index];
      this.gusts.push(gust);
    });
  }

  public override update(): void {
    if (gameClock.time > this.nextStart) {
      const index = Math.floor(randomRange([0, this.gusts.length]));
      const gust = this.gusts[index];
      gust.sprite.changeAnimation("idle");
      this.currentEnd = gameClock.time + gust.duration;
      this.nextStart = this.currentEnd + randomRange([500, 1000]);
      this.addChild(gust);
    } else if (gameClock.time > this.currentEnd && this.children.length > 0) {
      this.children.shift();
    }
  }

  public reset(): void {
    this.children = [];
    this.currentEnd = 0;
    this.nextStart = COUNTDOWN_DURATION_MS + randomRange([500, 1000]);
  }

  public override destroy(): void {
    // Detach active references before destroying cached gust nodes once
    this.children = [];
    super.destroy();
    for (const gust of this.gusts) {
      gust.destroy();
    }
  }
}
