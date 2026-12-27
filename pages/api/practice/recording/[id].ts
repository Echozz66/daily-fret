import type { NextApiRequest, NextApiResponse } from "next";
import { readAuthUser } from "@/services/auth";
import { ensureReplicaSecrets } from "@/services/replicaSecrets";
import { deleteRecording, getRecording } from "@/services/practiceStore";
import {
  deleteRecordingFile,
  openRecordingStream,
  parseRangeHeader,
  statRecordingFile,
  verifyRecordingStreamToken,
} from "@/services/recordingStorage";

export const config = {
  api: { responseLimit: false },
};

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const id = Number(req.query.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "INVALID_ID" });
  }

  if (req.method === "GET") {
    return handleGet(req, res, id);
  }
  if (req.method === "DELETE") {
    return handleDelete(req, res, id);
  }
  return res.status(405).json({ error: "Method not allowed" });
}

async function handleGet(
  req: NextApiRequest,
  res: NextApiResponse,
  id: number
) {
  await ensureReplicaSecrets();
  const headerUser = await readAuthUser(req);
  let userId: number | null = headerUser?.id ? Number(headerUser.id) : null;

  if (!userId) {
    const queryToken =
      typeof req.query.token === "string" ? req.query.token : "";
    userId = verifyRecordingStreamToken(queryToken, id);
  }
  if (!userId) {
    return res.status(401).json({ error: "USER NOT LOGIN" });
  }

  const recording = await getRecording(userId, id);
  if (!recording) return res.status(404).json({ error: "NOT_FOUND" });

  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Type", recording.mime);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, max-age=300");

  // 兼容存量 Postgres content bytea 数据，同时完整支持 Range 206
  if (recording.content) {
    const buf = Buffer.isBuffer(recording.content)
      ? recording.content
      : Buffer.from(recording.content);
    const parsedRange = parseRangeHeader(req.headers.range, buf.byteLength);
    if (parsedRange && !parsedRange.valid) {
      res.setHeader("Content-Range", `bytes */${buf.byteLength}`);
      return res.status(416).end();
    }
    const validRange = parsedRange && parsedRange.valid ? parsedRange : null;
    if (validRange) {
      const slice = buf.subarray(validRange.start, validRange.end + 1);
      res.status(206);
      res.setHeader(
        "Content-Range",
        `bytes ${validRange.start}-${validRange.end}/${buf.byteLength}`
      );
      res.setHeader("Content-Length", String(slice.byteLength));
      return res.send(slice);
    }
    res.setHeader("Content-Length", String(buf.byteLength));
    return res.status(200).send(buf);
  }

  let info;
  try {
    info = await statRecordingFile(recording.storage_name);
  } catch {
    return res.status(404).json({ error: "FILE_MISSING" });
  }

  const totalSize = info.size;
  const parsedRange = parseRangeHeader(req.headers.range, totalSize);
  if (parsedRange && !parsedRange.valid) {
    res.setHeader("Content-Range", `bytes */${totalSize}`);
    return res.status(416).end();
  }

  const validRange = parsedRange && parsedRange.valid ? parsedRange : null;
  const stream = validRange
    ? openRecordingStream(recording.storage_name, {
        start: validRange.start,
        end: validRange.end,
      })
    : openRecordingStream(recording.storage_name);

  if (validRange) {
    const chunkSize = validRange.end - validRange.start + 1;
    res.status(206);
    res.setHeader(
      "Content-Range",
      `bytes ${validRange.start}-${validRange.end}/${totalSize}`
    );
    res.setHeader("Content-Length", String(chunkSize));
  } else {
    res.status(200);
    res.setHeader("Content-Length", String(totalSize));
  }

  req.on("close", () => {
    if (!stream.destroyed) stream.destroy();
  });
  stream.on("error", () => {
    if (!res.headersSent) res.status(500).end();
    else res.end();
  });
  stream.pipe(res);
}

async function handleDelete(
  req: NextApiRequest,
  res: NextApiResponse,
  id: number
) {
  const user = await readAuthUser(req);
  if (!user?.id) return res.status(401).json({ error: "USER NOT LOGIN" });

  const removed = await deleteRecording(Number(user.id), id);
  if (!removed) return res.status(404).json({ error: "NOT_FOUND" });

  await deleteRecordingFile(removed.storageName);
  return res.status(200).json({ deleted: true, id });
}
