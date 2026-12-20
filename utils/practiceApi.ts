import { apiState } from "@/services/state";

function authHeaders(): HeadersInit {
  return { "authorization-auth": apiState.authToken || "" };
}

export async function practiceGet<T>(path: string): Promise<T> {
  const res = await fetch(`/api/practice/${path}`, { headers: authHeaders() });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "请求失败");
  return data as T;
}

export async function practicePost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`/api/practice/${path}`, {
    method: "POST",
    headers: { ...authHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "请求失败");
  return data as T;
}

export async function uploadPracticeRecording(form: FormData) {
  const res = await fetch("/api/practice/recordings", {
    method: "POST",
    headers: authHeaders(),
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "上传失败");
  return data;
}

export async function recordingObjectUrl(id: number): Promise<string> {
  const res = await fetch(`/api/practice/recording/${id}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("录音读取失败");
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
