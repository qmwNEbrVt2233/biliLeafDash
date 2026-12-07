import { gameClock } from "../../engine/clock";
import { SceneNode } from "../../engine/scene-node";
import { Sprite } from "../../engine/sprite";
import { assets, type ImageAssetKey } from "../assets";

const PARALLAX_LAYERS: readonly { asset: ImageAssetKey; scrollSpeed: number }[] =
  [
    { asset: "backgroundSky", scrollSpeed: 5e-6 },
    { asset: "backgroundClouds", scrollSpeed: 1e-5 },
    { asset: "backgroundMountain", scrollSpeed: 2e-5 },
    { asset: "backgroundNear", scrollSpeed: 3e-5 },
  ];

export class Background extends SceneNode {
  private readonly layerSprites: Sprite[] = [];

  constructor() {
    super();

    // Solid color cap above the parallax sky for when the camera pans upward
    const spaceSprite = new Sprite({
      texture: assets.getImage("backgroundSpace"),
    });
    const spaceNode = new SceneNode(spaceSprite);
    spaceNode.translate([0, 360, -51]);
    spaceNode.scale([240, 45, 1]);
    this.addChild(spaceNode);

    for (let i = 0; i < PARALLAX_LAYERS.length; i++) {
      const sprite = new Sprite({
        texture: assets.getImage(PARALLAX_LAYERS[i].asset),
      });
      sprite.uvOffset[0] = -0.065;
      this.layerSprites.push(sprite);

      const layerNode = new SceneNode(sprite);
      layerNode.translate([0, 0, i - PARALLAX_LAYERS.length - 50]);
      layerNode.scale([2, 2, 1]);
      this.addChild(layerNode);
    }
  }

  public override update(): void {
    for (let i = 0; i < PARALLAX_LAYERS.length; i++) {
      const sprite = this.layerSprites[i];
      sprite.uvOffset[0] =
        (sprite.uvOffset[0] +
          PARALLAX_LAYERS[i].scrollSpeed * gameClock.deltaTime) %
        1;
    }
  }
}
