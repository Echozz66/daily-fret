function decodeJwtExp(token: string): number | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const json =
      typeof atob === "function"
        ? decodeURIComponent(
            atob(padded)
              .split("")
              .map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))
              .join("")
          )
        : Buffer.from(padded, "base64").toString("utf8");
    const payload = JSON.parse(json) as { exp?: unknown };
    return typeof payload?.exp === "number" && Number.isFinite(payload.exp)
      ? payload.exp
      : null;
  } catch {
    return null;
  }
}

export const isTokenExpiringSoon = (
  token: string,
  bufferMinutes: number = 60 * 12
): boolean => {
  const exp = decodeJwtExp(token);
  if (exp === null) return true;
  const now = Math.floor(Date.now() / 1000);
  return exp - now < bufferMinutes * 60;
};

export const isTokenExpired = (token: string): boolean => {
  const exp = decodeJwtExp(token);
  if (exp === null) return true;
  const now = Math.floor(Date.now() / 1000);
  return exp < now;
};

export const getTokenRemainingTime = (token: string): number => {
  const exp = decodeJwtExp(token);
  if (exp === null) return 0;
  const now = Math.floor(Date.now() / 1000);
  return Math.max(0, exp - now);
};
