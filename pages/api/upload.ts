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

type ImgResData = {
  url: string;
};

export const config = {
  api: {
    bodyParser: false,
  },
};

async function handler(req: NextApiRequest, res: NextApiResponse<ImgResData>) {
  const data = await new Promise((resolve, reject) => {
    const form = new IncomingForm();
    form.parse(req, (err, fields, files) => {
      if (err) return reject(err);
      resolve({ fields, files });
    });
  });

  const file = (data as any).files?.file?.[0];
  const { originalFilename, filepath } = file;
  const id = v4();
  const safeName = `${id}-${path.basename(originalFilename || "upload.bin")}`;

  if (ACCESSKEY_ID && ACCESSKEY_SECRET) {
    const client = new OSS({
      region: "oss-cn-chengdu",
      accessKeyId: ACCESSKEY_ID,
      accessKeySecret: ACCESSKEY_SECRET,
      bucket: "luv-club",
    });
    const ossRes = await client.put(safeName, path.normalize(filepath));
    res.status(200).json({
      url: ossRes.url,
    });
    return;
  }

  const uploadDir = path.join(process.cwd(), "public", "uploads");
  fs.mkdirSync(uploadDir, { recursive: true });
  const dest = path.join(uploadDir, safeName);
  fs.copyFileSync(filepath, dest);

  res.status(200).json({
    url: `/uploads/${safeName}`,
  });
}

export default jwtAuth(handler);
