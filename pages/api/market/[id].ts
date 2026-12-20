import { client } from "@/services/client";
import { response } from "@/services/utils";
import { NextApiRequest, NextApiResponse } from "next";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    return response(res, { error: "Method not allowed" }, 405);
  }

  const { id } = req.query;

  if (!id || Array.isArray(id)) {
    return response(res, { error: "Invalid ID" }, 400);
  }

  try {
    const byCode = await client
      .from("market")
      .select(
        "id, created_at, content, created_by, type, is_public, share_code"
      )
      .eq("share_code", id)
      .single();

    let data = byCode.data;
    if (byCode.error || !data) {
      const numericId = Number(id);
      if (!Number.isInteger(numericId)) {
        return response(res, { error: "Item not found" }, 404);
      }
      const byId = await client
        .from("market")
        .select(
          "id, created_at, content, created_by, type, is_public, share_code"
        )
        .eq("id", numericId)
        .single();
      if (byId.error || !byId.data || !byId.data.is_public) {
        return response(res, { error: "Item not found" }, 404);
      }
      data = byId.data;
    }

    let content = data.content;
    try {
      if (typeof content === "string") content = JSON.parse(content);
    } catch (e) {}

    response(
      res,
      {
        id: data.share_code || data.id,
        created_at: data.created_at,
        content,
        created_by: data.created_by,
        type: data.type,
      },
      200
    );
  } catch (error) {
    console.error("Failed to get market item:", error);
    res.status(500).json({ error: "Failed to get market item" });
  }
}
