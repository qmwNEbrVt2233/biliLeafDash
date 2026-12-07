import Matter from "matter-js";
import {
  DIFFICULTY_STAGES,
  LUCKY_DURATION_MS,
  type DifficultyStage,
} from "./config";

export const physicsWorld: { engine: Matter.Engine } = {
  engine: Matter.Engine.create(),
};

class GameSession {
  public duration = 0;
  private _score = 0;
  public scoreElement: HTMLElement | null = null;
  public luckyDuration = LUCKY_DURATION_MS;
  public baseSpeed = DIFFICULTY_STAGES[0].speed;
  public bonusSpeed = 0;
  public translateSpeed = 0;
  public stageIndex = 0;
  public stage: DifficultyStage = DIFFICULTY_STAGES[0];

  public get score(): number {
    return this._score;
  }

  public set score(value: number) {
    this._score = value;
    if (!this.scoreElement) return;

    const digits = value
      .toString()
      .split("")
      .map((char) => Number(char));
    this.scoreElement.innerHTML = "";
    for (const digit of digits) {
      const digitEl = document.createElement("div");
      digitEl.classList.add("number");
      digitEl.style.backgroundPosition = `-${24 * digit}px 0px`;
      this.scoreElement.appendChild(digitEl);
    }
  }

  public updateStage(): void {
    let targetIndex = 0;
    for (
      let i = 0;
      i < DIFFICULTY_STAGES.length && DIFFICULTY_STAGES[i].time <= this.duration;
      i++
    ) {
      targetIndex = i;
    }

    if (targetIndex !== this.stageIndex) {
      this.stageIndex = targetIndex;
      this.stage = DIFFICULTY_STAGES[targetIndex];
      this.baseSpeed = this.stage.speed;
    }
  }

  public reset(): void {
    this.duration = 0;
    this.score = 0;
    this.stageIndex = 0;
    this.stage = DIFFICULTY_STAGES[0];
    this.baseSpeed = DIFFICULTY_STAGES[0].speed;
    this.bonusSpeed = 0;
    this.translateSpeed = 0;
  }
}

export const gameSession = new GameSession();
