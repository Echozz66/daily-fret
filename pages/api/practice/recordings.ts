import type { NextApiRequest, NextApiResponse } from "next";
import { IncomingForm } from "formidable";
import { copyFile, mkdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { v4 } from "uuid";
import { readAuthUser } from "@/services/auth";
import { insertRecording, upsertCheckin } from "@/services/practiceStore";
import { acceptPracticeDay } from "@/utils/practiceDate";
import { allowRequest } from "@/services/rateLimit";

export const config = {
  api: { bodyParser: false },
};

// 安全网上限；源头限码率后正常录像远达不到（约等于 2 小时）
const MAX_BYTES = 500 * 1024 * 1024;
const STORAGE_ROOT = path.resolve(
  process.cwd(),
  ".data",
  "practice-recordings"
);
const ALLOWED = new Set([
  "video/webm",
  "video/mp4",
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/wav",
  "audio/mpeg",
]);

function baseMime(value: string) {
  return value.split(";")[0].trim().toLowerCase();
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const user = await readAuthUser(req);
  if (!user?.id) return res.status(401).json({ error: "USER NOT LOGIN" });
  if (!allowRequest(`practice-upload:${user.id}`, 20, 10 * 60 * 1000)) {
    return res.status(429).json({ error: "请求过于频繁，请稍后再试" });
  }

  const parsed = await new Promise<{ fields: any; files: any } | null>(
    (resolve) => {
      const form = new IncomingForm({ maxFileSize: MAX_BYTES, maxFiles: 1 });
      form.parse(req, (err, fields, files) => {
        if (err) resolve(null);
        else resolve({ fields, files });
      });
    }
  );
  if (!parsed) return res.status(400).json({ error: "UPLOAD_FAILED" });

  const file = parsed.files?.file?.[0];
  if (!file?.filepath) return res.status(400).json({ error: "NO_FILE" });

  const mime = baseMime(String(file.mimetype || ""));
  if (!ALLOWED.has(mime)) {
    await unlink(file.filepath).catch(() => undefined);
    return res.status(400).json({ error: "UNSUPPORTED_FILE" });
  }

  const kind = mime.startsWith("audio/") ? "audio" : "video";
  const practicedOn = acceptPracticeDay(field(parsed.fields.practicedOn));
  const durationRaw = Number(field(parsed.fields.durationSeconds));
  const durationSeconds =
    Number.isFinite(durationRaw) && durationRaw > 0
      ? Math.min(Math.round(durationRaw), 24 * 3600)
      : null;
  const title = (field(parsed.fields.title) || `${practicedOn} 练习`).slice(
    0,
    255
  );
  const ext =
    kind === "audio" ? audioExt(mime) : mime.includes("mp4") ? ".mp4" : ".webm";
  const storageName = `${user.id}/${v4()}${ext}`;
  const fileStat = await stat(file.filepath).catch(() => null);
  if (!fileStat || fileStat.size === 0 || fileStat.size > MAX_BYTES) {
    await unlink(file.filepath).catch(() => undefined);
    return res.status(400).json({ error: "INVALID_SIZE" });
  }

  const targetPath = path.resolve(STORAGE_ROOT, storageName);
  if (!targetPath.startsWith(STORAGE_ROOT + path.sep)) {
    return res.status(400).json({ error: "INVALID_NAME" });
  }
  try {
    await mkdir(path.dirname(targetPath), { recursive: true });
    // copyFile + unlink 实现跨设备的移动
    await copyFile(file.filepath, targetPath);
    await unlink(file.filepath).catch(() => undefined);
  } catch {
    return res.status(500).json({ error: "STORE_FAILED" });
  }

  let recording;
  try {
    recording = await insertRecording({
      userId: Number(user.id),
      practicedOn,
      kind,
      title,
      mime,
      size: fileStat.size,
      durationSeconds,
      storageName,
    });
  } catch {
    // 元数据写不进去就清掉已落盘的文件，不留孤儿
    await unlink(targetPath).catch(() => undefined);
    return res.status(500).json({ error: "STORE_FAILED" });
  }

  const minutes = durationSeconds
    ? Math.max(1, Math.round(durationSeconds / 60))
    : 1;
  const checkin = await upsertCheckin({
    userId: Number(user.id),
    practicedOn,
    minutes,
    note: kind === "audio" ? "录音打卡" : "录像打卡",
    source: "recording",
    keepExistingNote: true,
  });

  return res.status(200).json({ recording, checkin });
}

function field(value: unknown): string {
  if (Array.isArray(value)) return String(value[0] ?? "");
  return value == null ? "" : String(value);
}

function audioExt(mime: string) {
  if (mime.includes("mp4")) return ".m4a";
  if (mime.includes("ogg")) return ".ogg";
  if (mime.includes("wav")) return ".wav";
  if (mime.includes("mpeg")) return ".mp3";
  return ".webm";
}
