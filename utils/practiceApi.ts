import { apiState } from "@/services/state";

function practiceUrl(path: string) {
  const base = process.env.NEXT_PUBLIC_SERVER_BASE ?? "";
  return `${base}/api/practice/${path}`;
}

function practiceError(data: { error?: string }, fallback: string) {
  if (data.error === "USER NOT LOGIN") return "请先登录";
  return data.error || fallback;
}

function authHeaders(): HeadersInit {
  return { "authorization-auth": apiState.authToken || "" };
}

export async function practiceGet<T>(path: string): Promise<T> {
  const res = await fetch(practiceUrl(path), { headers: authHeaders() });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(practiceError(data, "请求失败"));
  return data as T;
}

export async function practicePost<T>(
  path: string,
  body: unknown,
  options?: { keepalive?: boolean }
): Promise<T> {
  const res = await fetch(practiceUrl(path), {
    method: "POST",
    headers: { ...authHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: options?.keepalive,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(practiceError(data, "请求失败"));
  return data as T;
}

export async function uploadPracticeRecording(form: FormData) {
  const res = await fetch(practiceUrl("recordings"), {
    method: "POST",
    headers: authHeaders(),
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(practiceError(data, "上传失败"));
  return data;
}

export async function recordingObjectUrl(id: number): Promise<string> {
  const res = await fetch(practiceUrl(`recording/${id}`), {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("录音读取失败");
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
