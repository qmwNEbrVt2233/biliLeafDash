import type { BiliUserData } from "../../env";
import {
  fetchBiliNavUser,
  reportEvent,
  uploadBiliImage,
} from "../../utils/bilibili";
import { loadFontFace, loadImage } from "../../utils/loader";
import { UI_ASSETS } from "../assets";
import { GAME_NAME } from "../config";
import type { ScoreTextRef } from "./game-dom";

const SVG_NS = "http://www.w3.org/2000/svg";
const POSTER_WIDTH = 720;
const POSTER_HEIGHT = 935;

let shareFontsLoaded = false;
let shareFontsPromise: Promise<void> | null = null;
let shareModalOpen = false;

async function loadShareFonts(): Promise<void> {
  await Promise.all([
    loadFontFace("FZLanTYJW", UI_ASSETS.shareFonts.fzLanTing),
    loadFontFace("HighPixel7", UI_ASSETS.shareFonts.highPixel),
  ]);
  shareFontsLoaded = true;
}

function ensureShareFonts(): Promise<void> {
  if (shareFontsLoaded) {
    return Promise.resolve();
  }
  if (!shareFontsPromise) {
    shareFontsPromise = loadShareFonts().catch(() => {
      shareFontsPromise = null;
    });
  }
  return shareFontsPromise;
}

// Preload share fonts in the background after 15 seconds, matching original behavior
window.setTimeout(() => {
  if (!shareFontsLoaded && !shareFontsPromise) {
    void ensureShareFonts();
  }
}, 15_000);

function createSvgIcon(
  viewBox: string,
  width: string,
  height: string,
  innerMarkup: string,
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("width", width);
  svg.setAttribute("height", height);
  svg.setAttribute("fill", "none");
  svg.innerHTML = innerMarkup;
  return svg;
}

function createActionButton(
  label: string,
  svg: SVGSVGElement,
  marginRight?: string,
): HTMLDivElement {
  const button = document.createElement("div");
  Object.assign(button.style, {
    width: "76px",
    height: "68px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    cursor: "pointer",
    ...(marginRight ? { marginRight } : {}),
  });
  Object.assign(svg.style, { width: "45px", height: "44px" });

  const caption = document.createElement("div");
  Object.assign(caption.style, {
    color: "#fff",
    marginTop: "8px",
    fontSize: "14px",
    lineHeight: "16px",
  });
  caption.innerText = label;

  button.appendChild(svg);
  button.appendChild(caption);
  return button;
}

function drawFallbackPosterBackground(ctx: CanvasRenderingContext2D): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, POSTER_HEIGHT);
  gradient.addColorStop(0, "#9fe1dc");
  gradient.addColorStop(0.65, "#d8f3c6");
  gradient.addColorStop(1, "#a4d341");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);
}

export async function openShareModal(
  score: number,
  scoreTextRef: ScoreTextRef,
): Promise<void> {
  if (shareModalOpen) return;
  shareModalOpen = true;

  let user: BiliUserData | null = window.__BiliUser__?.cache?.data?.isLogin
    ? window.__BiliUser__.cache.data
    : null;

  if (!user) {
    user = await fetchBiliNavUser();
  }

  if (!user) {
    if (window.__BiliUser__?.quickLogin) {
      window.__BiliUser__.quickLogin();
      shareModalOpen = false;
      return;
    }
    // Standalone offline fallback so players can still generate & save the score card
    user = { uname: "22的伙伴", face: "" };
  }

  await ensureShareFonts();

  const canvas = document.createElement("canvas");
  canvas.width = POSTER_WIDTH;
  canvas.height = POSTER_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    shareModalOpen = false;
    return;
  }

  drawFallbackPosterBackground(ctx);

  const bodyFont =
    'bold 30px "FZLanTYJW","PingFang SC","Microsoft YaHei", sans-serif';
  ctx.font = bodyFont;
  ctx.fillStyle = "#324232";
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 6;
  ctx.strokeText("在风叶穿行挑战中", 54, 96);
  ctx.fillText("在风叶穿行挑战中", 54, 96);

  const username = user.uname;
  ctx.fillStyle = "#ec7100";
  ctx.strokeText(username, 54, 140);
  ctx.fillText(username, 54, 140);

  const usernameWidth = ctx.measureText(username).width;
  ctx.fillStyle = "#324232";
  ctx.strokeText("得分：", 54 + usernameWidth + 8, 140);
  ctx.fillText("得分：", 54 + usernameWidth + 8, 140);

  ctx.font = '200px "HighPixel7", sans-serif';
  ctx.fillStyle = "#E35200";
  ctx.lineWidth = 10;
  ctx.strokeText(score.toString(), 54, 360);
  ctx.fillText(score.toString(), 54, 360);
  ctx.lineWidth = 6;

  const line1 = scoreTextRef.r1.replace(/<\/?span>|<br\/>|恭喜你|^你/g, "");
  ctx.font = bodyFont;
  ctx.fillStyle = "#324232";
  ctx.strokeText(line1, 54, 440);
  ctx.fillText(line1, 54, 440);

  const line2 = scoreTextRef.r2.replace(/<\/?span>|<br\/>/g, "");
  if (line2.length > 16) {
    const splitAt = line2[14] === "，" ? 13 : 14;
    const part1 = line2.slice(0, splitAt);
    const part2 = line2.slice(splitAt);
    ctx.strokeText(part1, 54, 484);
    ctx.fillText(part1, 54, 484);
    ctx.strokeText(part2, 54, 528);
    ctx.fillText(part2, 54, 528);
  } else {
    ctx.strokeText(line2, 54, 484);
    ctx.fillText(line2, 54, 484);
  }

  ctx.strokeText(username, 132, 720);
  ctx.fillText(username, 132, 720);

  if (user.face) {
    try {
      const avatar = await loadImage(user.face);
      const radius = 36;
      const centerX = 36 + radius;
      const centerY = 668 + radius;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2, false);
      ctx.closePath();
      ctx.stroke();
      ctx.save();
      ctx.clip();
      ctx.drawImage(
        avatar,
        0,
        0,
        avatar.naturalWidth,
        avatar.naturalHeight,
        36,
        668,
        72,
        72,
      );
      ctx.restore();
    } catch {
      // Ignore avatar load failures
    }
  }

  const backdrop = document.createElement("div");
  Object.assign(backdrop.style, {
    position: "fixed",
    width: "100vw",
    height: "100vh",
    top: "0",
    left: "0",
    background: "rgba(0, 0, 0, 0.5)",
    zIndex: "3000",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
  });
  Object.assign(canvas.style, {
    borderRadius: "8px",
    width: "360px",
    height: "468px",
  });
  backdrop.appendChild(canvas);

  const controlsWrap = document.createElement("div");
  Object.assign(controlsWrap.style, {
    marginTop: "30px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  });

  const actionRow = document.createElement("div");
  Object.assign(actionRow.style, {
    display: "flex",
    justifyContent: "center",
  });

  const downloadBtn = createActionButton(
    "保存至本地",
    createSvgIcon(
      "0 0 45 44",
      "45",
      "44",
      `
        <path fill-rule="evenodd" clip-rule="evenodd" d="M22.5 0C10.35 0 0.5 9.85 0.5 22C0.5 34.15 10.35 44 22.5 44C34.65 44 44.5 34.15 44.5 22C44.5 9.85 34.65 0 22.5 0Z" fill="#5A62C7"/>
        <path fill-rule="evenodd" clip-rule="evenodd" d="M29.5723 19.5522H26.8603C26.3483 19.5522 25.9333 19.1372 25.9333 18.6262V14.5152C25.9333 13.7212 25.2843 13.0732 24.4913 13.0732H20.1643C19.3713 13.0732 18.7213 13.7212 18.7213 14.5152V18.6262C18.7213 19.1372 18.3073 19.5522 17.7963 19.5522H15.4273C14.5683 19.5522 14.1733 20.6222 14.8253 21.1812L21.6423 27.0212C22.1353 27.4442 22.8643 27.4442 23.3573 27.0212L30.1753 21.1812C30.8273 20.6222 30.4313 19.5522 29.5723 19.5522Z" fill="white" stroke="white" stroke-width="2"/>
        <path d="M17.5 31H27.5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      `,
    ),
    "40px",
  );

  const feedBtn = createActionButton(
    "分享至动态",
    createSvgIcon(
      "0 0 45 44",
      "45",
      "44",
      `
        <circle cx="22.5" cy="22" r="22" fill="#FB7299"/>
        <path fill-rule="evenodd" clip-rule="evenodd" d="M16.5 16C16.5 13.2386 18.7386 11 21.5 11V21C18.7386 21 16.5 18.7614 16.5 16ZM28.5 28C28.5 25.2386 26.2614 23 23.5 23V33C26.2614 33 28.5 30.7614 28.5 28ZM23.5 21C23.5 18.2386 25.7386 16 28.5 16C31.2614 16 33.5 18.2386 33.5 21H23.5ZM16.5 28C13.7386 28 11.5 25.7614 11.5 23H21.5C21.5 25.7614 19.2614 28 16.5 28Z" fill="white"/>
        <path d="M21.5 11H22C22 10.7239 21.7761 10.5 21.5 10.5V11ZM21.5 21V21.5C21.7761 21.5 22 21.2761 22 21H21.5ZM23.5 23V22.5C23.2239 22.5 23 22.7239 23 23H23.5ZM23.5 33H23C23 33.2761 23.2239 33.5 23.5 33.5V33ZM23.5 21H23C23 21.2761 23.2239 21.5 23.5 21.5V21ZM33.5 21V21.5C33.7761 21.5 34 21.2761 34 21H33.5ZM11.5 23V22.5C11.2239 22.5 11 22.7239 11 23H11.5ZM21.5 23H22C22 22.7239 21.7761 22.5 21.5 22.5V23ZM21.5 10.5C18.4624 10.5 16 12.9624 16 16H17C17 13.5147 19.0147 11.5 21.5 11.5V10.5ZM22 21V11H21V21H22ZM16 16C16 19.0376 18.4624 21.5 21.5 21.5V20.5C19.0147 20.5 17 18.4853 17 16H16ZM23.5 23.5C25.9853 23.5 28 25.5147 28 28H29C29 24.9624 26.5376 22.5 23.5 22.5V23.5ZM24 33V23H23V33H24ZM28 28C28 30.4853 25.9853 32.5 23.5 32.5V33.5C26.5376 33.5 29 31.0376 29 28H28ZM28.5 15.5C25.4624 15.5 23 17.9624 23 21H24C24 18.5147 26.0147 16.5 28.5 16.5V15.5ZM34 21C34 17.9624 31.5376 15.5 28.5 15.5V16.5C30.9853 16.5 33 18.5147 33 21H34ZM23.5 21.5H33.5V20.5H23.5V21.5ZM11 23C11 26.0376 13.4624 28.5 16.5 28.5V27.5C14.0147 27.5 12 25.4853 12 23H11ZM21.5 22.5H11.5V23.5H21.5V22.5ZM16.5 28.5C19.5376 28.5 22 26.0376 22 23H21C21 25.4853 18.9853 27.5 16.5 27.5V28.5Z" fill="white"/>
      `,
    ),
  );

  const canvasToBlob = (): Promise<Blob | null> =>
    new Promise((resolve) => canvas.toBlob((blob) => resolve(blob)));

  let isSaving = false;
  downloadBtn.addEventListener("click", async () => {
    if (isSaving) return;
    isSaving = true;
    reportEvent(
      { type: "click", c: "banner_game", d: "share_page", e: "save" },
      { msg: JSON.stringify({ id: 0, game: GAME_NAME }) },
    );

    try {
      const blob = await canvasToBlob();
      if (blob) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "share.png";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }
    } catch {
      // Ignore save failures
    }
    isSaving = false;
  });

  const publishToBiliFeed = async (): Promise<void> => {
    const blob = await canvasToBlob();
    if (!blob) return;

    const uploaded = await uploadBiliImage(blob);
    if (!uploaded?.location) return;

    const params = new URLSearchParams();
    params.append("text", `在风叶穿行挑战中，我的得分是：${score}`);
    params.append("img_src", uploaded.location);
    params.append("img_width", POSTER_WIDTH.toString());
    params.append("img_height", POSTER_HEIGHT.toString());
    params.append("img_size", blob.size.toString());

    const iframe = document.createElement("iframe");
    Object.assign(iframe.style, {
      position: "fixed",
      width: "100vw",
      height: "100vh",
      top: "0",
      left: "0",
      border: "none",
      zIndex: "3000",
    });
    iframe.onload = () => {
      if (backdrop.parentNode) {
        backdrop.parentNode.removeChild(backdrop);
      }
    };
    iframe.src = `https://www.bilibili.com/blackboard/fe/activity-Jxv8XB9Wcp.html?${params.toString()}`;
    document.body.appendChild(iframe);

    const handleMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; id?: unknown } | null;
      if (data?.type === "close-share-pub") {
        if (data.id) {
          reportEvent(
            {
              type: "click",
              c: "banner_game",
              d: "share_page",
              e: "share_to_feed_publish",
            },
            { msg: JSON.stringify({ id: 0, game: GAME_NAME }) },
          );
        }
        window.setTimeout(() => {
          iframe.remove();
          shareModalOpen = false;
        }, 1000);
        window.removeEventListener("message", handleMessage);
      }
    };
    window.addEventListener("message", handleMessage);
  };

  let isPublishing = false;
  feedBtn.addEventListener("click", async () => {
    if (isPublishing) return;
    isPublishing = true;
    reportEvent(
      { type: "click", c: "banner_game", d: "share_page", e: "share_to_feed" },
      { msg: JSON.stringify({ id: 0, game: GAME_NAME }) },
    );

    try {
      await publishToBiliFeed();
    } catch {
      // Offline or unauthenticated outside bilibili.com
    }
    isPublishing = false;
  });

  actionRow.appendChild(downloadBtn);
  actionRow.appendChild(feedBtn);
  controlsWrap.appendChild(actionRow);

  const closeIcon = createSvgIcon(
    "0 0 41 40",
    "41",
    "40",
    `
      <circle cx="20.5" cy="20" r="19.75" fill="white" fill-opacity="0.2" stroke="white" stroke-width="0.5"/>
      <path fill-rule="evenodd" clip-rule="evenodd" d="M19.5104 21.0711L13.9697 15.5303C13.6768 15.2374 13.6768 14.7626 13.9697 14.4697C14.2626 14.1768 14.7374 14.1768 15.0303 14.4697L20.5711 20.0104L26.1118 14.4697C26.4047 14.1768 26.8796 14.1768 27.1725 14.4697C27.4654 14.7626 27.4654 15.2374 27.1725 15.5303L21.6317 21.0711L27.1725 26.6118C27.4654 26.9047 27.4654 27.3796 27.1725 27.6725C26.8796 27.9654 26.4047 27.9654 26.1118 27.6725L20.5711 22.1317L15.0303 27.6725C14.7374 27.9654 14.2626 27.9654 13.9697 27.6725C13.6768 27.3796 13.6768 26.9047 13.9697 26.6118L19.5104 21.0711Z" fill="#FEFEFE"/>
    `,
  );
  Object.assign(closeIcon.style, {
    position: "absolute",
    width: "45px",
    height: "44px",
    top: "-496px",
    transform: "translateX(240px)",
    cursor: "pointer",
  });
  closeIcon.addEventListener("click", () => {
    if (backdrop.parentNode) {
      backdrop.parentNode.removeChild(backdrop);
    }
    shareModalOpen = false;
  });

  controlsWrap.appendChild(closeIcon);
  backdrop.appendChild(controlsWrap);
  document.body.appendChild(backdrop);
}
