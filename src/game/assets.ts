import type { AsepriteAtlas } from "../engine/animated-sprite";
import { loadFontFace, loadImage } from "../utils/loader";

export const UI_ASSETS = {
  bubble: "./assets/ui/bubble.webp",
  optionBubble: "./assets/ui/option-bubble.png",
  endCover: "./assets/ui/end-cover.webp",
  scoreNumbers: "./assets/ui/score-numbers.png",
  icons: {
    share: "./assets/ui/icons/share.png",
    book: "./assets/ui/icons/book.png",
    exit: "./assets/ui/icons/exit.png",
    close: "./assets/ui/icons/close.png",
    arrow: "./assets/ui/icons/arrow.png",
  },
  guideSteps: [
    "./assets/ui/guide/step-01.png",
    "./assets/ui/guide/step-02.png",
    "./assets/ui/guide/step-03.png",
    "./assets/ui/guide/step-04.png",
    "./assets/ui/guide/step-05.png",
    "./assets/ui/guide/step-06.png",
    "./assets/ui/guide/step-07.png",
    "./assets/ui/guide/step-08.png",
    "./assets/ui/guide/step-09.png",
    "./assets/ui/guide/step-10.png",
    "./assets/ui/guide/step-11.png",
  ] as readonly string[],
  shareFonts: {
    fzLanTing: "./assets/fonts/FZLanTYJW.ttf",
    highPixel: "./assets/fonts/HighPixel7.ttf",
  },
} as const;

export const IMAGE_ASSET_PATHS = {
  backgroundSky: "./assets/sprites/background/sky.webp",
  backgroundClouds: "./assets/sprites/background/clouds.webp",
  backgroundMountain: "./assets/sprites/background/mountain.webp",
  backgroundNear: "./assets/sprites/background/near.webp",
  backgroundSpace: "./assets/sprites/background/space.webp",

  leaf1: "./assets/sprites/leaves/leaf-1.webp",
  leaf2: "./assets/sprites/leaves/leaf-2.webp",
  leaf3: "./assets/sprites/leaves/leaf-3.webp",
  leaf4: "./assets/sprites/leaves/leaf-4.webp",

  character22: "./assets/sprites/characters/22.webp",
  character33: "./assets/sprites/characters/33.webp",

  shamrock1: "./assets/sprites/shamrocks/shamrock-1.webp",
  shamrock2: "./assets/sprites/shamrocks/shamrock-2.webp",
  shamrock3: "./assets/sprites/shamrocks/shamrock-3.webp",
  shamrock4: "./assets/sprites/shamrocks/shamrock-4.webp",
  shamrockTrap: "./assets/sprites/shamrocks/shamrock-trap.webp",
  shamrockLucky: "./assets/sprites/shamrocks/shamrock-lucky.webp",

  wind1: "./assets/sprites/wind/wind-1.webp",
  wind2: "./assets/sprites/wind/wind-2.webp",
  wind3: "./assets/sprites/wind/wind-3.webp",
  wind4: "./assets/sprites/wind/wind-4.webp",

  bird: "./assets/sprites/bird/bird.webp",
  scoreNumbers: "./assets/ui/score-numbers.png",
  milestoneNumbers: "./assets/sprites/bird/milestone-numbers.webp",
  countdown: "./assets/sprites/countdown/countdown.webp",

  uiBubble: "./assets/ui/bubble.webp",
  uiEndCover: "./assets/ui/end-cover.webp",
} as const;

export const ATLAS_ASSET_PATHS = {
  character22: "./assets/sprites/characters/22.json",
  character33: "./assets/sprites/characters/33.json",

  shamrock1: "./assets/sprites/shamrocks/shamrock-1.json",
  shamrock2: "./assets/sprites/shamrocks/shamrock-2.json",
  shamrock3: "./assets/sprites/shamrocks/shamrock-3.json",
  shamrock4: "./assets/sprites/shamrocks/shamrock-4.json",
  shamrockTrap: "./assets/sprites/shamrocks/shamrock-trap.json",
  shamrockLucky: "./assets/sprites/shamrocks/shamrock-lucky.json",

  wind1: "./assets/sprites/wind/wind-1.json",
  wind2: "./assets/sprites/wind/wind-2.json",
  wind3: "./assets/sprites/wind/wind-3.json",
  wind4: "./assets/sprites/wind/wind-4.json",

  bird: "./assets/sprites/bird/bird.json",
  countdown: "./assets/sprites/countdown/countdown.json",
} as const;

export const PRELOAD_FONTS = [
  { family: "Vonwaon", src: "./assets/fonts/VonwaonBitmap-12px.woff2" },
] as const;

export type ImageAssetKey = keyof typeof IMAGE_ASSET_PATHS;
export type AtlasAssetKey = keyof typeof ATLAS_ASSET_PATHS;

class AssetManager {
  private readonly images = new Map<ImageAssetKey, HTMLImageElement>();
  private readonly atlases = new Map<AtlasAssetKey, AsepriteAtlas>();
  private loadPromise: Promise<void> | null = null;
  public loaded = false;

  public load(): Promise<void> {
    if (this.loaded) {
      return Promise.resolve();
    }
    if (this.loadPromise) {
      return this.loadPromise;
    }

    const tasks: Promise<unknown>[] = [];

    for (const font of PRELOAD_FONTS) {
      tasks.push(loadFontFace(font.family, font.src));
    }

    for (const [key, src] of Object.entries(IMAGE_ASSET_PATHS) as [
      ImageAssetKey,
      string,
    ][]) {
      tasks.push(
        loadImage(src).then((image) => {
          this.images.set(key, image);
        }),
      );
    }

    for (const [key, src] of Object.entries(ATLAS_ASSET_PATHS) as [
      AtlasAssetKey,
      string,
    ][]) {
      tasks.push(
        fetch(src)
          .then((res) => {
            if (!res.ok) {
              throw new Error(`Failed to load atlas: ${src} (${res.status})`);
            }
            return res.json() as Promise<AsepriteAtlas>;
          })
          .then((atlas) => {
            this.atlases.set(key, atlas);
          }),
      );
    }

    this.loadPromise = Promise.all(tasks)
      .then(() => {
        this.loaded = true;
      })
      .catch((error) => {
        this.loadPromise = null;
        throw error;
      });

    return this.loadPromise;
  }

  public getImage(key: ImageAssetKey): HTMLImageElement {
    const image = this.images.get(key);
    if (!image) {
      throw new Error(`Image asset not loaded: ${key}`);
    }
    return image;
  }

  public getAtlas(key: AtlasAssetKey): AsepriteAtlas {
    const atlas = this.atlases.get(key);
    if (!atlas) {
      throw new Error(`Atlas asset not loaded: ${key}`);
    }
    return atlas;
  }
}

export const assets = new AssetManager();
