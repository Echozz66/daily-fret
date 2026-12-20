/**
 * Modified 2026-12-20 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 *
 * Uses Aliyun OSS only when ACCESSKEY_ID and ACCESSKEY_SECRET are set.
 * Otherwise stores files on the local replica disk.
 */
import type { NextApiRequest, NextApiResponse } from "next";
import OSS from "ali-oss";
import { v4 } from "uuid";
import { IncomingForm } from "formidable";
import fs from "fs";
import path from "path";
import { jwtAuth } from "@/services/auth";

const ACCESSKEY_ID = process.env.ACCESSKEY_ID?.trim();
const ACCESSKEY_SECRET = process.env.ACCESSKEY_SECRET?.trim();
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);
const ALLOWED_EXT = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp"]);

type ImgResData = {
  url?: string;
  error?: string;
};

export const config = {
  api: {
    bodyParser: false,
  },
};

async function handler(req: NextApiRequest, res: NextApiResponse<ImgResData>) {
  const data = await new Promise<{ files: any }>((resolve, reject) => {
    const form = new IncomingForm({
      maxFileSize: MAX_UPLOAD_BYTES,
      maxFiles: 1,
    });
    form.parse(req, (err, fields, files) => {
      if (err) return reject(err);
      resolve({ files });
    });
  }).catch(() => null);

  if (!data) {
    return res.status(400).json({ error: "UPLOAD_FAILED" });
  }

  const file = data.files?.file?.[0];
  if (!file?.filepath) {
    return res.status(400).json({ error: "NO_FILE" });
  }

  const originalFilename = file.originalFilename || "upload.bin";
  const ext = path.extname(originalFilename).toLowerCase();
  const mime = String(file.mimetype || "").toLowerCase();
  if (!ALLOWED_EXT.has(ext) || !ALLOWED_TYPES.has(mime)) {
    return res.status(400).json({ error: "UNSUPPORTED_FILE" });
  }

  const safeName = `${v4()}${ext}`;

  if (ACCESSKEY_ID && ACCESSKEY_SECRET) {
    const client = new OSS({
      region: "oss-cn-chengdu",
      accessKeyId: ACCESSKEY_ID,
      accessKeySecret: ACCESSKEY_SECRET,
      bucket: "luv-club",
    });
    const ossRes = await client.put(safeName, path.normalize(file.filepath));
    res.status(200).json({
      url: ossRes.url,
    });
    return;
  }

  const uploadDir = path.join(process.cwd(), "public", "uploads");
  fs.mkdirSync(uploadDir, { recursive: true });
  const dest = path.join(uploadDir, safeName);
  fs.copyFileSync(file.filepath, dest);

  res.status(200).json({
    url: `/uploads/${safeName}`,
  });
}

export default jwtAuth(handler);
