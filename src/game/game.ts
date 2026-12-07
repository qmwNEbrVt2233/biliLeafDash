import { vec3 } from "gl-matrix";
import Matter from "matter-js";
import { Camera } from "../engine/camera";
import { gameClock } from "../engine/clock";
import { KeyboardInput } from "../engine/keyboard-input";
import { Renderer } from "../engine/renderer";
import { SceneNode } from "../engine/scene-node";
import { StateMachine } from "../engine/state-machine";
import { reportEvent } from "../utils/bilibili";
import { assets } from "./assets";
import {
  BANNER_ASPECT_RATIO,
  CAMERA_FOLLOW_THRESHOLD_Y,
  CANVAS_WIDTH,
  COLLISION_CATEGORY,
  COUNTDOWN_DURATION_MS,
  DEATH_MIN_X,
  DEATH_MIN_Y,
  GAME_NAME,
  GRAVITY_Y,
  JUMP_VELOCITY_Y,
  PLAYER_ACCEL_LEFT,
  PLAYER_ACCEL_RIGHT,
  PLAYER_MAX_VX_LEFT,
  PLAYER_MAX_VX_RIGHT,
  SKY_CLEAR_COLOR,
  WORLD_SCROLL_SPEED,
} from "./config";
import { Background } from "./entities/background";
import { CountDown } from "./entities/countdown";
import { EndWipeEffect } from "./entities/end-wipe-effect";
import { FallingLeaves } from "./entities/falling-leaves";
import { MilestoneBird } from "./entities/milestone-bird";
import { Player } from "./entities/player";
import { ShamrockManager } from "./entities/shamrock-manager";
import { WindGusts } from "./entities/wind-gusts";
import { gameSession, physicsWorld } from "./session";
import { createGameDom, type GameDomElements } from "./ui/game-dom";
import { showGuideOverlay } from "./ui/guide-overlay";
import { openShareModal } from "./ui/share-modal";

const GAME_STATES = ["MainMenu", "InGame", "Paused", "EndPage"] as const;
type GameState = (typeof GAME_STATES)[number];

function reportJump(position: vec3): void {
  reportEvent(
    { type: "tech", c: "banner_game", d: "gaming", e: "jump" },
    {
      msg: JSON.stringify({
        id: 0,
        game: GAME_NAME,
        score: gameSession.score,
        position: position.toString(),
      }),
    },
  );
}

function reportClimb(position: vec3, success: boolean): void {
  reportEvent(
    { type: "tech", c: "banner_game", d: "gaming", e: "climb" },
    {
      msg: JSON.stringify({
        id: 0,
        game: GAME_NAME,
        score: gameSession.score,
        position: position.toString(),
        success,
      }),
    },
  );
}

function matchCollisionPair(
  pair: Matter.Pair,
  labelA: string,
  labelBPrefix: string,
): Matter.Body | null {
  if (
    pair.bodyA.label === labelA &&
    pair.bodyB.label.startsWith(labelBPrefix)
  ) {
    return pair.bodyB;
  }
  if (
    pair.bodyB.label === labelA &&
    pair.bodyA.label.startsWith(labelBPrefix)
  ) {
    return pair.bodyA;
  }
  return null;
}

export class BannerGameSpring2022 {
  private readonly banner: HTMLElement;
  private readonly gameContainer: HTMLDivElement;
  private readonly root: ShadowRoot;
  private readonly canvas: HTMLCanvasElement;
  private readonly domElements: GameDomElements;

  public onExit?: () => void;

  private readonly renderer: Renderer;
  private readonly camera: Camera;
  private readonly scene: SceneNode;
  private readonly keyboardInput: KeyboardInput;
  private lockInput = false;

  private player: Player | null = null;
  private shamrocks: ShamrockManager | null = null;
  private winds: WindGusts | null = null;
  private birds: MilestoneBird | null = null;
  private endEffectNode: SceneNode | null = null;
  private countDown: CountDown | null = null;

  public readonly gameState = new StateMachine<GameState>(GAME_STATES);
  private lagReported = false;
  private lastFrameRealTime = 0;
  private pendingTimeouts: number[] = [];

  private readonly listeners: {
    blur?: () => void;
    focus?: () => void;
    visibilitychange?: () => void;
    resize?: () => void;
    beforeunload?: () => void;
  } = {};

  private readonly boundAnimationFrame: FrameRequestCallback;

  constructor(banner: HTMLElement) {
    this.banner = banner;
    this.domElements = createGameDom(banner);
    this.gameContainer = this.domElements.bannerGame;
    this.root = this.domElements.root;
    this.canvas = this.domElements.canvas;

    this.renderer = new Renderer(this.canvas);
    this.camera = new Camera({
      position: vec3.fromValues(0, 0, 10),
      direction: vec3.fromValues(0, 0, -1),
      width: this.canvas.width,
      height: this.canvas.height,
      orthographic: true,
    });
    this.scene = new SceneNode();

    Matter.Engine.clear(physicsWorld.engine);
    physicsWorld.engine = Matter.Engine.create();
    physicsWorld.engine.gravity.y = GRAVITY_Y;

    this.keyboardInput = new KeyboardInput(this.gameContainer);
    this.boundAnimationFrame = this.onAnimationFrame.bind(this);
  }

  public async init(): Promise<void> {
    await assets.load();

    const player = new Player();
    const shamrocks = new ShamrockManager();
    const winds = new WindGusts();
    const birds = new MilestoneBird();
    const countDown = new CountDown();

    this.player = player;
    this.shamrocks = shamrocks;
    this.winds = winds;
    this.birds = birds;
    this.countDown = countDown;

    // Scene child order matches original render layering and update sequence
    this.scene.addChild(new Background());
    this.scene.addChild(birds);
    this.scene.addChild(shamrocks);
    this.scene.addChild(countDown);
    this.scene.addChild(player);
    this.scene.addChild(new FallingLeaves());
    this.scene.addChild(winds);

    this.bindUiControls();
    this.bindStateHooks(player, shamrocks);
    this.bindKeyboardControls(player, shamrocks);
    this.bindPhysicsCollisions(player, shamrocks);

    this.renderer.render(this.camera, this.scene);

    if (this.banner.children.length > 2 && this.banner.lastElementChild) {
      this.banner.insertBefore(
        this.gameContainer,
        this.banner.lastElementChild,
      );
    } else {
      this.banner.append(this.gameContainer);
    }

    this.bindWindowListeners();
  }

  private bindUiControls(): void {
    gameSession.scoreElement = this.domElements.scoreEl;

    this.domElements.restartEl.onclick = () => {
      reportEvent(
        { type: "click", c: "banner_game", d: "end_page", e: "restart" },
        { msg: JSON.stringify({ id: 0, game: GAME_NAME }) },
      );
      this.start();
    };

    this.domElements.closeEl.onclick = () => {
      reportEvent(
        { type: "click", c: "banner_game", d: "end_page", e: "close" },
        { msg: JSON.stringify({ id: 0, game: GAME_NAME }) },
      );
      this.onExit?.();
      this.destroy();
    };

    this.domElements.shareEl.onclick = () => {
      reportEvent(
        { type: "click", c: "banner_game", d: "end_page", e: "share" },
        {
          msg: JSON.stringify({
            id: 0,
            game: GAME_NAME,
            score: gameSession.score,
            login: Boolean(window.__BiliUser__?.cache?.data?.isLogin),
          }),
        },
      );
      void openShareModal(gameSession.score, this.domElements.scoreTextRef);
    };

    this.domElements.viewGuideEl.onclick = () => {
      reportEvent(
        { type: "click", c: "banner_game", d: "end_page", e: "view_guide" },
        { msg: JSON.stringify({ id: 0, game: GAME_NAME }) },
      );
      this.showGuide(true);
    };
  }

  private bindStateHooks(player: Player, shamrocks: ShamrockManager): void {
    this.gameState.addHook("EndPage", "enter", () => {
      reportEvent(
        { type: "click", c: "banner_game", d: "gaming", e: "duration" },
        { msg: JSON.stringify({ id: 0, duration: gameSession.score }) },
      );
      reportEvent(
        { type: "tech", c: "banner_game", d: "gaming", e: "score" },
        {
          msg: JSON.stringify({
            id: 0,
            game: GAME_NAME,
            score: gameSession.score,
            position: this.player?.position.toString(),
          }),
        },
      );

      const playerPos = player.position;
      const wipeEffect = new EndWipeEffect({
        center: [playerPos[0], playerPos[1]],
        duration: 1000,
      });
      this.endEffectNode = new SceneNode(wipeEffect);
      this.endEffectNode.position = [0, 0, 1];
      this.scene.addChild(this.endEffectNode);

      this.domElements.scoreEl.style.display = "none";
      this.lockInput = true;

      this.scheduleTimeout(() => {
        this.domElements.endCover.style.display = "block";
        void this.domElements.updateEndScore(gameSession.score);

        this.scheduleTimeout(() => {
          this.domElements.endCover.style.opacity = "1";
        }, 50);

        this.scheduleTimeout(() => {
          if (this.endEffectNode) {
            const idx = this.scene.children.indexOf(this.endEffectNode);
            if (idx >= 0) {
              this.scene.children.splice(idx, 1);
            }
            this.endEffectNode.destroy();
            this.endEffectNode = null;
          }
          this.lockInput = false;
        }, 550);
      }, 1000);
    });

    this.gameState.addHook("EndPage", "leave", () => {
      this.domElements.endCover.style.display = "none";
      this.domElements.endCover.style.opacity = "0";
    });

    this.gameState.addHook("InGame", "enter", () => {
      gameClock.lastTime = performance.now();
      gameClock.lastRafTimestamp = performance.now() - gameClock.frameInterval;
      cancelAnimationFrame(gameClock.rafId);
      gameClock.rafId = requestAnimationFrame(this.boundAnimationFrame);
    });

    this.gameState.addHook("InGame", "update", () => {
      gameSession.duration += gameClock.deltaTime;
      const currentSeconds = Math.floor(gameSession.duration / 1000);
      if (currentSeconds > gameSession.score) {
        gameSession.score = currentSeconds;
      }

      gameSession.updateStage();
      gameSession.translateSpeed =
        gameSession.baseSpeed + gameSession.bonusSpeed;

      if (player.position[1] > CAMERA_FOLLOW_THRESHOLD_Y) {
        this.camera.position = [
          0,
          player.position[1] - CAMERA_FOLLOW_THRESHOLD_Y,
          this.camera.position[2],
        ];
      } else if (this.camera.position[1] > 0) {
        this.camera.position = [0, 0, this.camera.position[2]];
      }

      Matter.Engine.update(physicsWorld.engine, gameClock.deltaTime);

      const moveLeft = Boolean(
        this.keyboardInput.keys.ArrowLeft ||
          this.keyboardInput.keys.a ||
          this.keyboardInput.keys.A,
      );
      const moveRight = Boolean(
        this.keyboardInput.keys.ArrowRight ||
          this.keyboardInput.keys.d ||
          this.keyboardInput.keys.D,
      );
      const onlyLeft = moveLeft && !moveRight;
      const onlyRight = moveRight && !moveLeft;

      if (onlyLeft && player.facingState.currentState !== "left") {
        player.facingState.changeState("left");
      } else if (onlyRight && player.facingState.currentState !== "right") {
        player.facingState.changeState("right");
      }

      if (
        !player.lockGround &&
        (player.state.currentState === "Air" ||
          player.state.currentState === "Ground")
      ) {
        if (onlyRight && player.body.velocity.x < PLAYER_MAX_VX_RIGHT) {
          Matter.Body.setVelocity(player.body, {
            x: Math.min(
              PLAYER_MAX_VX_RIGHT,
              player.body.velocity.x + PLAYER_ACCEL_RIGHT,
            ),
            y: player.body.velocity.y,
          });
        } else if (onlyLeft && player.body.velocity.x > PLAYER_MAX_VX_LEFT) {
          Matter.Body.setVelocity(player.body, {
            x: Math.max(
              PLAYER_MAX_VX_LEFT,
              player.body.velocity.x - PLAYER_ACCEL_LEFT,
            ),
            y: player.body.velocity.y,
          });
        }
      }

      // One-way platform collision: solid only when falling onto the top edge
      for (const shamrock of shamrocks.all) {
        if (shamrock.leafDisableLock) continue;
        const leafBody = shamrock.leafBody;
        const playerFeetY = player.body.position.y - player.size.h / 2;
        const currentMask = leafBody.collisionFilter.mask ?? 0;
        if (player.body.velocity.y < 0.5 && playerFeetY > leafBody.position.y + 8) {
          leafBody.collisionFilter.mask =
            currentMask | COLLISION_CATEGORY.PLAYER_AND_SENSOR;
        } else {
          leafBody.collisionFilter.mask =
            currentMask & ~COLLISION_CATEGORY.PLAYER_AND_SENSOR;
        }
      }

      Matter.Composite.translate(physicsWorld.engine.world, {
        x: WORLD_SCROLL_SPEED * gameClock.deltaTime,
        y: 0,
      });
    });

    this.gameState.addCondition("InGame", "EndPage", () => {
      const pos = player.position;
      return pos[0] < DEATH_MIN_X || pos[1] < DEATH_MIN_Y;
    });
  }

  private bindKeyboardControls(
    player: Player,
    shamrocks: ShamrockManager,
  ): void {
    // Restart shortcut on end screen
    this.keyboardInput.onKeyDown((event) => {
      if (
        this.domElements.endCover.style.display !== "none" &&
        !this.lockInput &&
        (event.key === "z" || event.key === "Z")
      ) {
        this.start();
      }
    });

    // Gameplay actions
    this.keyboardInput.onKeyDown((event) => {
      if (gameClock.time < COUNTDOWN_DURATION_MS) return;

      const handleJump = () => {
        if (player.state.currentState === "Ground") {
          if (player.lockGround) {
            shamrocks.luckies
              .find((lucky) => lucky.leafBody === player.ground)
              ?.triggerEnd();
            player.lockGround = false;
            Matter.Body.translate(player.body, { x: 0, y: 4 });
            Matter.Body.setStatic(player.body, false);
            player.body.collisionFilter.mask = COLLISION_CATEGORY.PLATFORM;
            Matter.Body.setVelocity(player.body, { x: 0, y: 0 });
          }
          Matter.Body.setVelocity(player.body, {
            x: player.body.velocity.x,
            y: JUMP_VELOCITY_Y,
          });
          player.groundJumpTime = gameSession.duration;
          reportJump(player.position);
        } else if (player.state.currentState === "Climb") {
          if (player.lockStem) {
            shamrocks.luckies
              .find((lucky) => lucky.stemBody === player.stem)
              ?.triggerEnd();
            player.lockStem = false;
            player.body.collisionFilter.mask = COLLISION_CATEGORY.PLATFORM;
          }
          player.state.changeState("Air");
          Matter.Body.setVelocity(player.body, {
            x: player.body.velocity.x,
            y: JUMP_VELOCITY_Y,
          });
          player.groundJumpTime = gameSession.duration;
          reportJump(player.position);
        }
      };

      const handleClimb = () => {
        if (
          player.state.currentState !== "Ground" &&
          player.state.currentState !== "Air"
        ) {
          return;
        }
        if (player.lockGround || player.lockStem) return;

        reportClimb(player.position, Boolean(player.stem));

        if (player.stem) {
          if (player.stem.label === "stem_trap") {
            shamrocks.traps
              .find((trap) => trap.stemBody === player.stem)
              ?.triggerTrap();
            reportEvent(
              { type: "tech", c: "banner_game", d: "gaming", e: "trap" },
              {
                msg: JSON.stringify({
                  id: 0,
                  game: GAME_NAME,
                  score: gameSession.score,
                  position: player.position.toString(),
                }),
              },
            );
          } else if (player.stem.label === "stem_lucky") {
            const lucky = shamrocks.luckies.find(
              (item) => item.stemBody === player.stem,
            );
            if (lucky?.state.currentState === "idle") {
              lucky.triggerFly();
              player.lockStem = true;
              player.lockStemEndAt =
                gameSession.duration + gameSession.luckyDuration;
              player.body.collisionFilter.mask = 0;
              reportEvent(
                { type: "tech", c: "banner_game", d: "gaming", e: "lucky" },
                {
                  msg: JSON.stringify({
                    id: 0,
                    game: GAME_NAME,
                    score: gameSession.score,
                    position: player.position.toString(),
                  }),
                },
              );
            }
          }
          player.state.changeState("Climb");
        } else if (player.state.currentState === "Ground") {
          player.tryClimbTime = gameSession.duration;
          player.animationState.changeState("try_climb");
        } else if (player.state.currentState === "Air") {
          player.tryClimbTime = gameSession.duration;
          player.animationState.changeState("jump_try_climb");
        }
      };

      const handleDropThrough = () => {
        const currentLeaf = shamrocks.all.find(
          (item) => item.leafBody === player.ground,
        );
        if (currentLeaf) {
          currentLeaf.leafDisableLockTime = gameSession.duration;
          currentLeaf.leafDisableLock = true;
          const currentMask = currentLeaf.leafBody.collisionFilter.mask ?? 0;
          currentLeaf.leafBody.collisionFilter.mask =
            currentMask & ~COLLISION_CATEGORY.PLAYER_AND_SENSOR;
        }
      };

      const normalizedKey =
        event.key.length === 1 ? event.key.toLowerCase() : event.key;

      switch (normalizedKey) {
        case " ":
        case "c":
        case "ArrowUp":
        case "j":
        case "w":
          handleJump();
          break;
        case "z":
        case "k":
          handleClimb();
          break;
        case "ArrowDown":
        case "s":
          handleDropThrough();
          break;
      }
    });

    this.keyboardInput.onKeyUp((event) => {
      if (event.key === " " && player.groundJumpTime) {
        player.groundJumpTime = NaN;
      }
    });
  }

  private bindPhysicsCollisions(
    player: Player,
    shamrocks: ShamrockManager,
  ): void {
    Matter.Events.on(physicsWorld.engine, "collisionStart", (event) => {
      for (const pair of event.pairs) {
        const touchedLeaf = matchCollisionPair(pair, "groundSensor", "leaf");
        if (!player.lockGround && touchedLeaf) {
          player.ground = touchedLeaf;
          if (touchedLeaf.label === "leaf_trap") {
            shamrocks.traps
              .find((trap) => trap.leafBody === touchedLeaf)
              ?.triggerTrap();
            reportEvent(
              { type: "tech", c: "banner_game", d: "gaming", e: "trap" },
              {
                msg: JSON.stringify({
                  id: 0,
                  game: GAME_NAME,
                  score: gameSession.score,
                  position: player.position.toString(),
                }),
              },
            );
          } else if (touchedLeaf.label === "leaf_lucky") {
            const lucky = shamrocks.luckies.find(
              (item) => item.leafBody === touchedLeaf,
            );
            if (lucky?.state.currentState === "idle") {
              lucky.triggerFly();
              player.lockGround = true;
              player.lockGroundEndAt =
                gameSession.duration + gameSession.luckyDuration;
              Matter.Body.setStatic(player.body, true);
              player.body.collisionFilter.mask = 0;
              reportEvent(
                { type: "tech", c: "banner_game", d: "gaming", e: "lucky" },
                {
                  msg: JSON.stringify({
                    id: 0,
                    game: GAME_NAME,
                    score: gameSession.score,
                    position: player.position.toString(),
                  }),
                },
              );
            }
          }
        }

        const touchedStem = matchCollisionPair(pair, "player", "stem");
        if (
          !player.lockStem &&
          touchedStem &&
          player.state.currentState !== "Climb"
        ) {
          player.stem = touchedStem;
        }
      }
    });

    Matter.Events.on(physicsWorld.engine, "collisionEnd", (event) => {
      for (const pair of event.pairs) {
        const leftLeaf = matchCollisionPair(pair, "groundSensor", "leaf");
        if (!player.lockGround && leftLeaf && player.ground === leftLeaf) {
          player.ground = null;
        }

        const leftStem = matchCollisionPair(pair, "player", "stem");
        if (!player.lockStem && leftStem && player.stem === leftStem) {
          player.stem = null;
        }
      }
    });
  }

  private bindWindowListeners(): void {
    this.listeners.blur = () => this.pause();
    this.listeners.focus = () => this.resume();
    this.listeners.visibilitychange = () => {
      if (document.visibilityState === "hidden") {
        this.pause();
      } else if (document.visibilityState === "visible") {
        this.resume();
      }
    };
    this.listeners.resize = () => {
      const bannerHeight = this.banner.clientWidth / BANNER_ASPECT_RATIO;
      this.banner.style.height = `${bannerHeight}px`;
      this.banner.style.maxHeight = `${bannerHeight}px`;
      this.gameContainer.style.height = `${bannerHeight}px`;
      this.canvas.style.height = `${bannerHeight}px`;

      const scale = this.banner.clientWidth / CANVAS_WIDTH || 1;
      this.domElements.endContainer.style.transform = `scale(${scale})`;
      const guideContainer =
        this.root.querySelector<HTMLElement>(".guide-container");
      if (guideContainer) {
        guideContainer.style.transform = `scale(${scale})`;
      }
    };
    this.listeners.beforeunload = () => {
      if (this.gameState.currentState === "InGame") {
        reportEvent(
          { type: "click", c: "banner_game", d: "gaming", e: "duration" },
          {
            msg: JSON.stringify({
              id: 0,
              game: GAME_NAME,
              duration: gameSession.score,
            }),
          },
        );
      }
      this.destroy();
    };

    this.gameContainer.addEventListener("blur", this.listeners.blur);
    this.gameContainer.addEventListener("focus", this.listeners.focus);
    window.addEventListener(
      "visibilitychange",
      this.listeners.visibilitychange,
    );
    window.addEventListener("resize", this.listeners.resize);
    window.addEventListener("beforeunload", this.listeners.beforeunload);
  }

  private scheduleTimeout(callback: () => void, delayMs: number): void {
    const id = window.setTimeout(() => {
      this.pendingTimeouts = this.pendingTimeouts.filter((t) => t !== id);
      callback();
    }, delayMs);
    this.pendingTimeouts.push(id);
  }

  private clearPendingTimeouts(): void {
    for (const id of this.pendingTimeouts) {
      window.clearTimeout(id);
    }
    this.pendingTimeouts = [];
  }

  public destroy(): void {
    try {
      this.clearPendingTimeouts();
      cancelAnimationFrame(gameClock.rafId);
      this.keyboardInput.destroy();

      if (this.listeners.blur) {
        this.gameContainer.removeEventListener("blur", this.listeners.blur);
      }
      if (this.listeners.focus) {
        this.gameContainer.removeEventListener("focus", this.listeners.focus);
      }
      if (this.listeners.visibilitychange) {
        window.removeEventListener(
          "visibilitychange",
          this.listeners.visibilitychange,
        );
      }
      if (this.listeners.beforeunload) {
        window.removeEventListener("beforeunload", this.listeners.beforeunload);
      }
      if (this.listeners.resize) {
        window.removeEventListener("resize", this.listeners.resize);
      }

      const containerEl = this.banner.querySelector(".banner-game");
      if (containerEl) {
        this.banner.removeChild(containerEl);
      }

      this.scene.destroy();
      this.renderer.initializedObjects.clear();
      Matter.Engine.clear(physicsWorld.engine);
    } catch {
      // Ignore teardown errors
    }
  }

  public start(): void {
    if (
      this.gameState.currentState !== "MainMenu" &&
      this.gameState.currentState !== "EndPage"
    ) {
      return;
    }
    this.clearPendingTimeouts();
    if (this.endEffectNode) {
      const idx = this.scene.children.indexOf(this.endEffectNode);
      if (idx >= 0) {
        this.scene.children.splice(idx, 1);
      }
      this.endEffectNode.destroy();
      this.endEffectNode = null;
    }
    this.lockInput = false;
    this.domElements.scoreEl.style.display = "flex";
    this.reset();
    this.gameState.changeState("InGame");
    this.gameContainer.focus();
  }

  public pause(): void {
    if (this.gameState.currentState === "InGame") {
      this.keyboardInput.clearKeys();
      this.gameState.changeState("Paused");
    }
  }

  public resume(): void {
    if (this.gameState.currentState === "Paused") {
      this.lastFrameRealTime = performance.now();
      this.gameState.changeState("InGame");
    }
  }

  public reset(): void {
    gameSession.reset();
    gameClock.time = 0;

    this.shamrocks?.reset();
    this.winds?.reset();
    this.birds?.reset();
    this.countDown?.reset();
    this.camera.position = [0, 0, this.camera.position[2]];

    this.lastFrameRealTime = performance.now();
    this.lagReported = false;

    if (this.player) {
      this.player.lockGround = false;
      this.player.lockStem = false;
      this.player.ground = null;
      this.player.body.collisionFilter.mask = COLLISION_CATEGORY.PLATFORM;
      this.player.facingState.currentState = "right";

      const firstShamrock = this.shamrocks?.firstNormal;
      if (firstShamrock) {
        const shamrockPos = firstShamrock.position;
        this.player.stem = firstShamrock.stemBody;
        if (!this.player.body.isStatic) {
          Matter.Body.setStatic(this.player.body, true);
        }
        Matter.Body.setVelocity(this.player.body, { x: 0, y: 0 });
        this.player.position = [
          shamrockPos[0] + firstShamrock.stemOffset[0] - 5,
          shamrockPos[1] + firstShamrock.stemOffset[1] - 20,
          this.player.zIndex,
        ];
        this.player.animationState.changeState("climb");
        const playerRef = this.player;
        this.scheduleTimeout(() => {
          playerRef.sprite.lastChange = COUNTDOWN_DURATION_MS;
        }, 34);
        this.player.state.currentState = "Climb";
      }

      Matter.Body.setVelocity(this.player.body, { x: 0, y: 0 });
    }

    Matter.Engine.update(physicsWorld.engine, 0);
  }

  public renderFirstFrame(): void {
    this.reset();
    this.gameLoop();
  }

  private gameLoop(): void {
    const gl = this.renderer.gl;
    gl.clearColor(
      SKY_CLEAR_COLOR[0],
      SKY_CLEAR_COLOR[1],
      SKY_CLEAR_COLOR[2],
      SKY_CLEAR_COLOR[3],
    );
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    if (gameClock.time > COUNTDOWN_DURATION_MS) {
      this.gameState.update();
      this.scene.updateRecursive();
    }

    this.renderer.render(this.camera, this.scene);
  }

  private onAnimationFrame(timestamp: number): void {
    gameClock.rafId = requestAnimationFrame(this.boundAnimationFrame);

    if (this.gameState.currentState === "Paused") {
      return;
    }

    gameClock.rawDeltaTime = timestamp - gameClock.lastRafTimestamp;
    if (gameClock.rawDeltaTime < gameClock.frameInterval) {
      return;
    }

    gameClock.lastRafTimestamp = timestamp;
    gameClock.deltaTime = 1000 / 60;
    gameClock.lastTime = gameClock.time;
    gameClock.time = gameClock.lastTime + gameClock.deltaTime;

    if (this.gameState.currentState === "InGame") {
      this.gameLoop();
      if (!this.lagReported && timestamp - this.lastFrameRealTime > 100) {
        this.lagReported = true;
        reportEvent(
          { type: "tech", c: "banner_game", d: "lag" },
          {
            msg: JSON.stringify({
              id: 0,
              game: GAME_NAME,
              duration: gameSession.score,
              lag: Math.round(timestamp - this.lastFrameRealTime),
            }),
          },
        );
      }
      this.lastFrameRealTime = timestamp;
    } else if (
      this.gameState.currentState === "EndPage" &&
      this.endEffectNode
    ) {
      this.renderer.render(this.camera, this.scene);
    }
  }

  public showGuide(fromEndPage = false): void {
    showGuideOverlay(
      this.root,
      this.banner.clientWidth / CANVAS_WIDTH,
      () => this.start(),
      fromEndPage,
    );
  }
}
