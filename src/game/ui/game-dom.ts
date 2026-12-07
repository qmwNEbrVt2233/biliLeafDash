import { fetchScorePercentile } from "../../utils/bilibili";
import { UI_ASSETS } from "../assets";
import {
  BANNER_ASPECT_RATIO,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  END_SCREEN_COPY,
} from "../config";

export interface ScoreTextRef {
  r1: string;
  r2: string;
}

export interface GameDomElements {
  bannerGame: HTMLDivElement;
  root: ShadowRoot;
  canvas: HTMLCanvasElement;
  scoreEl: HTMLDivElement;
  endContainer: HTMLDivElement;
  restartEl: HTMLDivElement;
  shareEl: HTMLDivElement;
  viewGuideEl: HTMLDivElement;
  closeEl: HTMLDivElement;
  endCover: HTMLDivElement;
  updateEndScore: (score: number) => Promise<void>;
  scoreTextRef: ScoreTextRef;
}

function getTierIndex(value: number, thresholds: readonly number[]): number {
  for (let i = 0; i < thresholds.length; i++) {
    if (value >= thresholds[i]) {
      return i;
    }
  }
  return thresholds.length - 1;
}

export function createGameDom(banner: HTMLElement): GameDomElements {
  const scoreTextRef: ScoreTextRef = { r1: "", r2: "" };

  const bannerGame = document.createElement("div");
  bannerGame.className = "banner-game";

  const bannerHeight = banner.clientWidth / BANNER_ASPECT_RATIO;
  Object.assign(bannerGame.style, {
    width: "100%",
    height: `${bannerHeight}px`,
    position: "absolute",
    top: "30%",
    left: "0",
    userSelect: "none",
    fontFamily: "Vonwaon, sans-serif",
    letterSpacing: "1px",
    textRendering: "geometricPrecision",
  });

  const root = bannerGame.attachShadow({ mode: "closed" });

  const styleEl = document.createElement("style");
  styleEl.textContent = `
    canvas {
      width: 100%;
      height: ${bannerHeight}px;
      position: absolute;
      top: 0;
      left: 0;
      cursor: default;
    }
    .full {
      position: absolute;
      width: 100%;
      height: 100%;
      top: 0;
      left: 0;
      image-rendering: pixelated;
    }
    .content-bubble {
      position: absolute;
      width: 650px;
      height: 314px;
      top: 24px;
      left: 634px;
      background: url(${UI_ASSETS.bubble});
    }
    .option-bubble {
      width: 220px;
      height: 80px;
      background: url(${UI_ASSETS.optionBubble});
      cursor: pointer;
      text-align: center;
      font-size: 24px;
      line-height: 24px;
      color: rgb(89, 164, 87);
      box-sizing: border-box;
      padding-top: 28px;
      padding-right: 28px;
      transition: 0.3s;
    }
    .option-bubble:hover {
      transform: translateY(-5px);
    }
    .end-content-left {
      position: absolute;
      width: 220px;
      height: 160px;
      top: 80px;
      left: 70px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      box-sizing: border-box;
      padding-left: 20px;
    }
    .end-content-right {
      position: absolute;
      width: 220px;
      height: 160px;
      top: 80px;
      left: 310px;
      font-size: 24px;
      color: rgb(116, 167, 166);
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .end-content-right span {
      color: #a4d341;
      letter-spacing: -3px;
      margin-right: 3px;
    }
    .end-option-icon {
      position: absolute;
      width: 36px;
      height: 36px;
      top: 20px;
      left: 160px;
      background-size: 100%;
      background-repeat: no-repeat;
      background-position: center;
    }
    .score {
      position: absolute;
      color: #fff;
      top: 48px;
      right: 24px;
      text-shadow: 3px 3px #000;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      width: 240px;
      height: 32px;
      transform: scale(1.5);
      transform-origin: right;
    }
    .number {
      width: 24px;
      height: 32px;
      background-image: url(${UI_ASSETS.scoreNumbers});
      background-repeat: no-repeat;
      background-size: 240px 32px;
      image-rendering: pixelated;
    }
  `;
  root.appendChild(styleEl);

  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  root.appendChild(canvas);

  const endCover = document.createElement("div");
  endCover.classList.add("full");
  Object.assign(endCover.style, {
    display: "none",
    opacity: "0",
    transition: "opacity 0.5s",
    backgroundImage: `url(${UI_ASSETS.endCover})`,
    backgroundSize: "cover",
    backgroundRepeat: "no-repeat",
  });
  root.appendChild(endCover);

  const endContainer = document.createElement("div");
  Object.assign(endContainer.style, {
    position: "absolute",
    width: `${CANVAS_WIDTH}px`,
    height: `${CANVAS_HEIGHT}px`,
    top: "0",
    left: "0",
    transformOrigin: "top left",
    transform: `scale(${banner.clientWidth / CANVAS_WIDTH || 1})`,
  });

  const contentBubble = document.createElement("div");
  contentBubble.classList.add("content-bubble");
  endContainer.appendChild(contentBubble);

  const leftPanel = document.createElement("div");
  leftPanel.classList.add("end-content-left");

  const labelEl = document.createElement("div");
  labelEl.textContent = "坚持了";
  Object.assign(labelEl.style, {
    fontSize: "24px",
    lineHeight: "24px",
    marginBottom: "8px",
    color: "#74a7a6",
  });
  leftPanel.appendChild(labelEl);

  const secondsRow = document.createElement("div");
  secondsRow.textContent = "秒";
  Object.assign(secondsRow.style, {
    fontSize: "24px",
    lineHeight: "24px",
    marginBottom: "8px",
    color: "#74a7a6",
  });

  const scoreValueEl = document.createElement("span");
  Object.assign(scoreValueEl.style, {
    fontSize: "72px",
    lineHeight: "72px",
    color: "#a4d341",
    position: "relative",
    bottom: "-10px",
    left: "-5px",
    letterSpacing: "-10px",
    marginRight: "5px",
  });
  secondsRow.insertBefore(scoreValueEl, secondsRow.firstChild);
  leftPanel.appendChild(secondsRow);
  contentBubble.appendChild(leftPanel);

  const rightPanel = document.createElement("div");
  rightPanel.classList.add("end-content-right");

  const rightLine1 = document.createElement("div");
  rightLine1.style.marginBottom = "20px";
  const rightLine2 = document.createElement("div");
  rightPanel.appendChild(rightLine1);
  rightPanel.appendChild(rightLine2);
  contentBubble.appendChild(rightPanel);

  const optionConfigs = [
    {
      y: 10,
      html: '再来！(<span style="color:#a4d341;">按Z</span>)',
      icon: "",
    },
    { y: 97, html: "分享结果", icon: UI_ASSETS.icons.share },
    { y: 185, html: "回看教程", icon: UI_ASSETS.icons.book },
    { y: 273, html: "退出", icon: UI_ASSETS.icons.exit },
  ] as const;

  const optionElements = optionConfigs.map((opt, index) => {
    const button = document.createElement("div");
    button.classList.add("option-bubble");
    Object.assign(button.style, {
      position: "absolute",
      top: `${opt.y}px`,
      left: "1186px",
    });
    button.innerHTML = opt.html;

    if (index === 0) {
      button.style.paddingRight = "0px";
      button.style.paddingLeft = "16px";
    } else {
      const iconEl = document.createElement("div");
      iconEl.classList.add("end-option-icon");
      iconEl.style.backgroundImage = `url(${opt.icon})`;
      button.appendChild(iconEl);
    }

    endContainer.appendChild(button);
    return button;
  });

  endCover.appendChild(endContainer);

  const scoreEl = document.createElement("div");
  scoreEl.classList.add("score");
  root.appendChild(scoreEl);

  const { timeStage, timeText, scorePercent, scoreText } = END_SCREEN_COPY;

  const updateEndScore = async (score: number): Promise<void> => {
    scoreValueEl.textContent = score.toString();
    const percentile = await fetchScorePercentile(score);

    if (percentile) {
      const tier = getTierIndex(percentile, scorePercent);
      const variants = scoreText[tier];
      const pick = Math.floor(Math.random() * variants.length);
      scoreTextRef.r1 = `你超过了<span>${percentile}%</span><br/>的玩家！`;
      scoreTextRef.r2 = variants[pick];
    } else {
      const tier = getTierIndex(score, timeStage);
      const variants = timeText[tier];
      const pick = Math.floor(Math.random() * variants.length);
      scoreTextRef.r1 = `恭喜你坚持了<span>${score}</span>秒！`;
      scoreTextRef.r2 = variants[pick];
    }

    rightLine1.innerHTML = scoreTextRef.r1;
    rightLine2.innerHTML = scoreTextRef.r2;
  };

  return {
    bannerGame,
    root,
    canvas,
    scoreEl,
    endContainer,
    restartEl: optionElements[0],
    shareEl: optionElements[1],
    viewGuideEl: optionElements[2],
    closeEl: optionElements[3],
    endCover,
    updateEndScore,
    scoreTextRef,
  };
}
