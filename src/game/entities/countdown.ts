import { AnimatedSprite } from "../../engine/animated-sprite";
import { gameClock } from "../../engine/clock";
import { SceneNode } from "../../engine/scene-node";
import { assets } from "../assets";
import { COUNTDOWN_HIDE_AT_MS } from "../config";
import { gameSession } from "../session";

export class CountDown extends SceneNode {
  private readonly sprite: AnimatedSprite;

  constructor() {
    super();
    this.sprite = new AnimatedSprite({
      texture: assets.getImage("countdown"),
      atlas: assets.getAtlas("countdown"),
    });
    this.scaling = [2, 2, 1];
    this.reset();
  }

  public reset(): void {
    this.position = [0, 100, -1];
    this.sprite.changeAnimation("idle");
    this.sprite.lastChange = 0;
    this.object = this.sprite;
  }

  public override update(): void {
    if (this.object && gameClock.time > COUNTDOWN_HIDE_AT_MS) {
      this.object = undefined;
    } else if (this.object) {
      this.translate([
        (gameClock.deltaTime * (gameSession.translateSpeed - 0.18)) / 2,
        0,
        0,
      ]);
    }
  }

  public override destroy(): void {
    if (this.object !== this.sprite) {
      this.sprite.destroy();
    }
    super.destroy();
  }
}
