// Modified 2026-12-20 for an unofficial MoonBox replica.
// Original work: moayuisuda/two-moons (GPL-3.0).
import { AUTH_TOKEN_EXPIRES_IN, getAuthSecret } from "@/services/constants";
import { ensureReplicaSecrets } from "@/services/replicaSecrets";
import { client } from "@/services/client";
import { response } from "@/services/utils";
import { genHash } from "@/utils/crypto";
import { allowRequest, socketKey } from "@/services/rateLimit";
import jwt from "jsonwebtoken";

export default async function handler(req, res) {
  switch (req.method) {
    case "POST":
      return regist(req, res);
    default:
      return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}

const regist = async (req, res) => {
  const { password, name } = req.body;

  if (!password || !name) {
    return res.status(400).json({ error: "用户名和密码都是必填项" });
  }

  if (!allowRequest(`regist:${socketKey(req)}`, 10, 10 * 60 * 1000)) {
    return res.status(429).json({ error: "请求过于频繁，请稍后再试" });
  }

  try {
    await ensureReplicaSecrets();
    const { data: existingUser } = await client
      .from("user")
      .select("*")
      .eq("name", name)
      .single();

    if (existingUser) {
      return res.status(400).json({ error: "用户名已存在" });
    }

    const hashedPassword = genHash(password);
    const { data: newUser, error: createError } = await client
      .from("user")
      .insert({
        name,
        password: hashedPassword,
      })
      .select()
      .single();

    if (createError) {
      throw createError;
    }

    const { id } = newUser;
    const headers = { alg: "HS256", sign_type: "SIGN" };
    const payload = {
      id,
      timestamp: Date.now(),
    };

    const token = jwt.sign(payload, getAuthSecret(), {
      header: headers,
      expiresIn: AUTH_TOKEN_EXPIRES_IN,
    });

    response(res, {
      token,
      name,
      id,
    });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ error: "注册失败，请稍后重试" });
  }
};
