/**
 * Modified 2026-12-20 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 */
import { getReplicaSecret } from "./replicaSecrets";

export function getAuthSecret() {
  return getReplicaSecret("AUTH_SECRET");
}

export function getPasswordSalt() {
  return getReplicaSecret("PASSWORD_SALT");
}

// 个人练习场景，一次登录管 30 天；到期前客户端会走 refresh-token 自动续
export const AUTH_TOKEN_EXPIRES_IN = "30d";

export const AUTH_SECRET = process.env.AUTH_SECRET || "";
export const PASSWORD_SALT = process.env.PASSWORD_SALT || "";
