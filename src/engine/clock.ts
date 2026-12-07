export interface GameClock {
  /** Current requestAnimationFrame handle. */
  rafId: number;
  /** Logical game clock in milliseconds (advances in fixed 1000/60 ms steps). */
  time: number;
  /** Previous logical clock timestamp in milliseconds. */
  lastTime: number;
  /** Fixed logical frame duration in milliseconds (1000 / 60). */
  deltaTime: number;
  /** Real RAF timestamp of the previous rendered frame. */
  lastRafTimestamp: number;
  /** Minimum real interval between rendered frames (~16.39ms for 60 FPS cap). */
  frameInterval: number;
  /** Real elapsed time since the previous rendered frame. */
  rawDeltaTime: number;
}

const initialNow = performance.now();

export const gameClock: GameClock = {
  rafId: NaN,
  time: initialNow,
  lastTime: initialNow,
  deltaTime: 0,
  lastRafTimestamp: initialNow,
  frameInterval: 1000 / 61,
  rawDeltaTime: 0,
};
