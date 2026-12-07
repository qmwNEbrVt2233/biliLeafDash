/// <reference types="vite/client" />

import type { BannerGameSpring2022 } from "./game/game";

declare module "*.glsl?raw" {
  const source: string;
  export default source;
}

export interface BiliUserData {
  isLogin?: boolean;
  uname: string;
  face: string;
}

export interface BiliUserGlobal {
  cache?: {
    data?: BiliUserData;
  };
  quickLogin?: () => void;
}

export interface BiliMReporter {
  [eventType: string]: (payload: {
    spmBiz?: string;
    evt: string;
    msg?: string;
  }) => void;
}

export interface BiliReportObserver {
  reportCustomData?: (type: string, data: Record<string, unknown>) => void;
}

declare global {
  interface Window {
    BannerGameSpring2022?: typeof BannerGameSpring2022;
    __BiliUser__?: BiliUserGlobal;
    MReporter?: BiliMReporter;
    reportObserver?: BiliReportObserver;
  }
}
