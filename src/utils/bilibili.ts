import type { BiliUserData } from "../env";

export interface ReportEventMeta {
  type: string;
  spm_id?: string;
  c?: string;
  CBlock?: string;
  d?: string;
  DBlock?: string;
  e?: string;
}

export interface UploadedImageResult {
  location: string;
}

const IMAGE_MIME_EXTENSIONS: Record<string, string> = {
  "x-icon": "ico",
  jpeg: "jpg",
  "x-portable-bitmap": "bmp",
  pict: "pic",
  "x-macpaint": "pnt",
  "x-portable-pixmap": "ppm",
  "x-rgb": "rgb",
  "svg+xml": "svg",
};

function getCookie(name: string): string | undefined {
  const prefix = `${name}=`;
  return document.cookie
    .split(";")
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(prefix))
    ?.slice(prefix.length);
}

export function reportEvent(
  meta: ReportEventMeta,
  payload: Record<string, unknown> = {},
): void {
  if (!meta.type) {
    throw new Error("report need type");
  }

  const spmMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="spm_prefix"]',
  );
  const spmPrefix = meta.spm_id || spmMeta?.content || "0.0";
  const cBlock = meta.c || meta.CBlock;
  const dBlock = meta.d || meta.DBlock;
  const eBlock = meta.e;
  const fullSpmId = eBlock
    ? `${spmPrefix}.${cBlock}.${dBlock}.${eBlock}`
    : `${spmPrefix}.${cBlock}.${dBlock}`;

  if (window.MReporter) {
    const evt = eBlock ? `${cBlock}.${dBlock}.${eBlock}` : `${cBlock}.${dBlock}`;
    window.MReporter[meta.type]?.({
      spmBiz: meta.spm_id,
      evt,
      msg: typeof payload.msg === "string" ? payload.msg : undefined,
    });
  } else {
    const data = { ...payload, spm_id: fullSpmId };
    window.reportObserver?.reportCustomData?.(meta.type, data);
  }
}

export async function fetchScorePercentile(score: number): Promise<number> {
  try {
    const response = await fetch(
      `https://api.bilibili.com/x/web-frontend/score/score?score=${score}`,
      { credentials: "include" },
    );
    const json = (await response.json()) as { result?: { pct?: number } };
    return json.result?.pct || 0;
  } catch {
    return 0;
  }
}

export async function fetchBiliNavUser(): Promise<BiliUserData | null> {
  try {
    const response = await fetch("//api.bilibili.com/x/web-interface/nav", {
      credentials: "include",
    });
    const json = (await response.json()) as { data?: BiliUserData };
    if (json.data?.isLogin) {
      return json.data;
    }
  } catch {
    // Offline or cross-origin outside bilibili.com
  }
  return null;
}

export async function uploadBiliImage(
  blob: Blob,
): Promise<UploadedImageResult | undefined> {
  const formData = new FormData();
  const csrf = getCookie("bili_jct") || "";
  const rawSubtype = blob.type.replace("image/", "");
  const extension = IMAGE_MIME_EXTENSIONS[rawSubtype] || rawSubtype || "png";

  formData.append("csrf", csrf);
  formData.append("bucket", "active");
  formData.append("file", blob, `UPLOAD_IMG_${Date.now()}.${extension}`);

  const response = await fetch("//api.bilibili.com/x/upload/web/image", {
    method: "POST",
    body: formData,
    credentials: "include",
  });
  const json = (await response.json()) as { data?: UploadedImageResult };
  return json.data;
}
