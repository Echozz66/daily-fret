// Modified 2026-12-20 for an unofficial MoonBox replica.
// Original work: moayuisuda/two-moons (GPL-3.0).
import { AUTH_TOKEN_EXPIRES_IN, getAuthSecret } from "@/services/constants";
import { ensureReplicaSecrets } from "@/services/replicaSecrets";
import { client } from "@/services/client";
import { response } from "@/services/utils";
import jwt from "jsonwebtoken";

// 过期后 7 天内可换发新 token，超窗必须重新登录
const REFRESH_WINDOW_SECONDS = 7 * 24 * 3600;

export default async function handler(req, res) {
  switch (req.method) {
    case "POST":
      return refreshToken(req, res);
    default:
      return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}

const refreshToken = async (req, res) => {
  const tokenHeaderKey = "authorization-auth";
  const token = req.headers[tokenHeaderKey] as string;

  if (!token) {
    return res.status(401).json({ error: "NO TOKEN PROVIDED" });
  }

  try {
    await ensureReplicaSecrets();
    // 验签只认签名，过期窗口单独控制：未过期原样返回，超窗强制重新登录
    const decoded = jwt.verify(token, getAuthSecret(), {
      ignoreExpiration: true,
    }) as any;

    const now = Math.floor(Date.now() / 1000);
    if (decoded.exp && now > decoded.exp + REFRESH_WINDOW_SECONDS) {
      return res.status(401).json({ error: "TOKEN EXPIRED" });
    }

    // 验证用户是否仍然存在
    const { data: user, error } = await client
      .from("user")
      .select("id, name")
      .eq("id", decoded.id)
      .single();

    if (error || !user) {
      return res.status(401).json({ error: "USER NOT FOUND" });
    }

    // 还没过期就不换发，原样返回
    if (decoded.exp && decoded.exp > now) {
      return response(res, {
        token,
        name: user.name,
        id: user.id,
        refreshed: false,
      });
    }

    // 生成新的token
    const headers = { alg: "HS256", sign_type: "SIGN" };
    const payload = {
      id: user.id,
      timestamp: Date.now(),
    };

    const newToken = jwt.sign(payload, getAuthSecret(), {
      header: headers,
      expiresIn: AUTH_TOKEN_EXPIRES_IN,
    });

    response(res, {
      token: newToken,
      name: user.name,
      id: user.id,
      refreshed: true,
    });
  } catch (error) {
    console.log("Token refresh error:", error);
    res.status(401).json({ error: "INVALID TOKEN" });
  }
};
