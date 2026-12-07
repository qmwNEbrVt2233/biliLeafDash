import { ParticleSystem } from "../../engine/particle-system";
import { SceneNode } from "../../engine/scene-node";
import { assets, type ImageAssetKey } from "../assets";

const LEAF_ASSETS: readonly ImageAssetKey[] = [
  "leaf1",
  "leaf2",
  "leaf3",
  "leaf4",
];

export class FallingLeaves extends SceneNode {
  constructor() {
    super();

    for (const assetKey of LEAF_ASSETS) {
      const particleSystem = new ParticleSystem({
        texture: assets.getImage(assetKey),
        scale: 1,
        numParticles: 15,
        particleBirthRate: 1,
        originA: [960, 280, 0.5],
        originB: [-960, 280, 0.5],
        angle2d: Math.PI * (17 / 16),
        angleRadius: 0.01,
        speedRange: [400, 450],
        gravity: [0, -10, 0],
        ageRange: [10, 11],
      });
      this.addChild(new SceneNode(particleSystem));
    }
  }
}
