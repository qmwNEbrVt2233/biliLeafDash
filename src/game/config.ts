export interface DifficultyStage {
  /** Elapsed gameplay duration (ms) at which this stage begins. */
  time: number;
  /** Horizontal drift speed applied to platforms and air/ground player. */
  speed: number;
  /** Probability [0, 1] of spawning a trap shamrock. */
  trap: number;
  /** Probability [0, 1] of spawning a lucky (33-boost) shamrock. */
  lucky: number;
}

export const GAME_NAME = "叶间穿行";

export const CANVAS_WIDTH = 1920;
export const CANVAS_HEIGHT = 360;
export const BANNER_ASPECT_RATIO = 16 / 3;

export const COUNTDOWN_DURATION_MS = 3000;
export const COUNTDOWN_HIDE_AT_MS = 4000;

export const GRAVITY_Y = -1.25;
export const WORLD_SCROLL_SPEED = -0.18;

export const JUMP_VELOCITY_Y = 12;
export const PLAYER_MAX_VX_RIGHT = 5.5;
export const PLAYER_ACCEL_RIGHT = 1;
export const PLAYER_MAX_VX_LEFT = -3;
export const PLAYER_ACCEL_LEFT = 0.5;

export const CAMERA_FOLLOW_THRESHOLD_Y = 130;
export const DEATH_MIN_X = -980;
export const DEATH_MIN_Y = -220;

export const LUCKY_DURATION_MS = 10_000;
export const LUCKY_BONUS_SPEED = -0.12;

export const SKY_CLEAR_COLOR: readonly [number, number, number, number] = [
  0.6235294117647059,
  0.8823529411764706,
  0.8627450980392157,
  1,
];

/** Matter.js collision bitmask categories. */
export const COLLISION_CATEGORY = {
  PLAYER: 1,
  PLATFORM: 2,
  GROUND_SENSOR: 4,
  PLAYER_AND_SENSOR: 5,
  ALL: 15,
} as const;

export const DIFFICULTY_STAGES: readonly DifficultyStage[] = [
  { time: 0, speed: -0.06, trap: 0.2, lucky: 0.1 },
  { time: 30_000, speed: -0.09, trap: 0.5, lucky: 0.1 },
  { time: 90_000, speed: -0.12, trap: 0.8, lucky: 0.1 },
];

const TIER_MESSAGES: readonly (readonly string[])[] = [
  ["天赋异禀·疾风征服者·被22选中的人！", "成就达成，进击的22！"],
  ["平平无奇小天才ㄟ( ▔, ▔ )ㄏ ", "不愧是你，22拯救者！"],
  [
    "再接再厉，芜湖起飞！",
    "22必不能轻易认输！",
    "是时候展现真正的技术了！",
  ],
  ["就这，绝对不是我 (°ー°〃)", "是意外啦，22绝不会轻易狗带！"],
  [
    "身残志坚，答应22不要放弃治疗！",
    "这河狸吗？<br/>o(一︿一+)o  ",
    "是什么糊住了22的眼睛？是风！ ",
    "落地成盒，虾仁猪心 (ノへ￣、)",
  ],
];

export const END_SCREEN_COPY = {
  timeStage: [70, 50, 30, 15, 0] as readonly number[],
  timeText: TIER_MESSAGES,
  scorePercent: [95, 70, 50, 25, 10] as readonly number[],
  scoreText: TIER_MESSAGES,
};
