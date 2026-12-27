// Modified 2026-12-20 for an unofficial MoonBox replica.
// Original work: moayuisuda/two-moons (GPL-3.0).
import { getAuthSecret } from "@/services/constants";
import { ensureReplicaSecrets } from "@/services/replicaSecrets";
import { client } from "@/services/client";
import { response } from "@/services/utils";
import { genHash } from "@/utils/crypto";
import { allowRequest, socketKey } from "@/services/rateLimit";
import jwt from "jsonwebtoken";

export default async function handler(req, res) {
  switch (req.method) {
    case "POST":
      return login(req, res);
    default:
      return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}

const login = async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const password =
    typeof req.body?.password === "string" ? req.body.password : "";

  if (!name || !password) {
    return res.status(400).json({ error: "用户名和密码都是必填项" });
  }

  if (!allowRequest(`login:${socketKey(req)}`, 20, 10 * 60 * 1000)) {
    return res.status(429).json({ error: "请求过于频繁，请稍后再试" });
  }

  try {
    await ensureReplicaSecrets();
    const hash = genHash(password);
    const { data, error } = await client
      .from("user")
      .select("id, name")
      .eq("password", hash)
      .eq("name", name)
      .single();

    if (error && error.code !== "PGRST116") {
      throw error;
    }

    if (!data) {
      return res.status(403).json({ error: "用户名或密码错误" });
    }

    const token = jwt.sign(
      { id: data.id, timestamp: Date.now() },
      getAuthSecret(),
      { algorithm: "HS256", expiresIn: "5d" }
    );

    response(res, { token, name: data.name, id: data.id });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "登录失败，请稍后重试" });
  }
};
