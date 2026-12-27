// Modified 2026-12-20 for an unofficial MoonBox replica.
// Original work: moayuisuda/two-moons (GPL-3.0).
import { getAuthSecret } from "@/services/constants";
import { ensureReplicaSecrets } from "@/services/replicaSecrets";
import { client } from "@/services/client";
import { response } from "@/services/utils";
import { genHash } from "@/utils/crypto";
import { allowRequest, socketKey } from "@/services/rateLimit";
import jwt from "jsonwebtoken";

const USERNAME_PATTERN = /^[a-zA-Z0-9_\u4e00-\u9fa5]+$/;

export default async function handler(req, res) {
  switch (req.method) {
    case "POST":
      return regist(req, res);
    default:
      return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}

const regist = async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const password =
    typeof req.body?.password === "string" ? req.body.password : "";

  if (!name || !password) {
    return res.status(400).json({ error: "用户名和密码都是必填项" });
  }
  if (name.length < 2 || name.length > 20 || !USERNAME_PATTERN.test(name)) {
    return res
      .status(400)
      .json({ error: "用户名需为 2–20 位字母、数字、下划线或中文" });
  }
  if (password.length < 6 || password.length > 50) {
    return res.status(400).json({ error: "密码长度需为 6–50 位" });
  }

  if (!allowRequest(`regist:${socketKey(req)}`, 10, 10 * 60 * 1000)) {
    return res.status(429).json({ error: "请求过于频繁，请稍后再试" });
  }

  try {
    await ensureReplicaSecrets();
    const { data: existingUser } = await client
      .from("user")
      .select("id")
      .eq("name", name)
      .single();

    if (existingUser) {
      return res.status(409).json({ error: "用户名已存在" });
    }

    const hashedPassword = genHash(password);
    const { data: newUser, error: createError } = await client
      .from("user")
      .insert({ name, password: hashedPassword })
      .select("id, name")
      .single();

    if (createError) {
      const msg = String(createError.message || "").toLowerCase();
      if (msg.includes("duplicate") || msg.includes("unique")) {
        return res.status(409).json({ error: "用户名已存在" });
      }
      throw createError;
    }

    const token = jwt.sign(
      { id: newUser.id, timestamp: Date.now() },
      getAuthSecret(),
      { algorithm: "HS256", expiresIn: "5d" }
    );

    response(res, { token, name: newUser.name, id: newUser.id });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ error: "注册失败，请稍后重试" });
  }
};
