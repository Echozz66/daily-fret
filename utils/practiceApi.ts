import { apiState } from "@/services/state";

export const PRACTICE_API_BASE = `${process.env.NEXT_PUBLIC_SERVER_BASE ?? ""}/api/practice`;

function authHeaders(token: string): HeadersInit {
  return { "authorization-auth": token };
}

function handleUnauthorized(status: number, sentToken: string) {
  if (status === 401 && sentToken && sentToken === apiState.authToken) {
    void import("@/utils/session").then((mod) => mod.resetClientSession());
  }
}

async function practiceRequest<T>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown
): Promise<T> {
  const sentToken = apiState.authToken || "";
  const headers: HeadersInit =
    body === undefined
      ? authHeaders(sentToken)
      : { ...authHeaders(sentToken), "Content-Type": "application/json" };
  const res = await fetch(`${PRACTICE_API_BASE}/${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  handleUnauthorized(res.status, sentToken);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "请求失败");
  return data as T;
}

export function practiceGet<T>(path: string): Promise<T> {
  return practiceRequest<T>("GET", path);
}

export function practicePost<T>(path: string, body: unknown): Promise<T> {
  return practiceRequest<T>("POST", path, body);
}

export function practicePatch<T>(path: string, body: unknown): Promise<T> {
  return practiceRequest<T>("PATCH", path, body);
}

export function practiceDelete<T>(path: string): Promise<T> {
  return practiceRequest<T>("DELETE", path);
}

export async function uploadPracticeRecording(form: FormData) {
  const sentToken = apiState.authToken || "";
  const res = await fetch(`${PRACTICE_API_BASE}/recordings`, {
    method: "POST",
    headers: authHeaders(sentToken),
    body: form,
  });
  handleUnauthorized(res.status, sentToken);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "上传失败");
  return data;
}

export function recordingStreamUrl(id: number, streamToken: string): string {
  return `${PRACTICE_API_BASE}/recording/${id}?token=${encodeURIComponent(streamToken)}`;
}

const signedUrlCache = new Map<number, { url: string; expMs: number }>();

/** 轻量换取短时 HMAC 签名直链（让未修改的首页 <video src> 也能原生走 HTTP 206 Range 流式播放） */
export async function getRecordingStreamUrl(id: number): Promise<string> {
  const now = Date.now();
  const cached = signedUrlCache.get(id);
  if (cached && cached.expMs > now + 60_000) {
    return cached.url;
  }
  const data = await practiceGet<{ streamToken: string; expiresAt: number }>(
    `recording/${id}/sign`
  );
  const url = recordingStreamUrl(id, data.streamToken);
  signedUrlCache.set(id, { url, expMs: data.expiresAt });
  return url;
}

export function clearRecordingStreamCache(id?: number) {
  if (id === undefined) signedUrlCache.clear();
  else signedUrlCache.delete(id);
}

export async function recordingObjectUrl(id: number): Promise<string> {
  const sentToken = apiState.authToken || "";
  const res = await fetch(`${PRACTICE_API_BASE}/recording/${id}`, {
    headers: authHeaders(sentToken),
  });
  handleUnauthorized(res.status, sentToken);
  if (!res.ok) throw new Error("读取失败");
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
