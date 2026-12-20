// Modified 2026-12-20 for an unofficial MoonBox replica.
// Original work: moayuisuda/two-moons (GPL-3.0).
import { NextApiRequest } from "next";
import { getAuthSecret } from "./constants";
import { ensureReplicaSecrets } from "./replicaSecrets";
import jwt from "jsonwebtoken";

async function verify(req: NextApiRequest, res) {
  const tokenHeaderKey = "authorization-auth";
  const token = req.headers[tokenHeaderKey] as string;

  if (!token) {
    res.status(401).json({ error: "USER NOT LOGIN" });
    return null;
  }

  try {
    await ensureReplicaSecrets();
    const decoded = jwt.verify(token, getAuthSecret()) as any;
    return decoded;
  } catch {
    console.log("TOKEN NOT VALID");
    res.status(401).json({ error: "TOKEN NOT VALID" });
    return null;
  }
}

export async function readAuthUser(req: NextApiRequest) {
  const tokenHeaderKey = "authorization-auth";
  const token = req.headers[tokenHeaderKey] as string;
  if (!token) return null;

  try {
    await ensureReplicaSecrets();
    return jwt.verify(token, getAuthSecret()) as any;
  } catch {
    return null;
  }
}

export function jwtAuth(handler) {
  return async (req: NextApiRequest & { user?: any }, res) => {
    const user = await verify(req, res);
    if (user) {
      req.user = user;
      await handler(req, res);
    }
  };
}
