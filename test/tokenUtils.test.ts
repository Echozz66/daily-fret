import { describe, expect, it } from "vitest";
import {
  getTokenRemainingTime,
  isTokenExpired,
  isTokenExpiringSoon,
} from "../utils/tokenUtils";

function makeJwt(expSeconds: number): string {
  const enc = (obj: object) =>
    Buffer.from(JSON.stringify(obj))
      .toString("base64")
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
  return `${enc({ alg: "HS256" })}.${enc({ id: 1, exp: expSeconds })}.sig`;
}

describe("tokenUtils (browser base64url decoder)", () => {
  it("checks 12h refresh buffer and handles invalid tokens safely", () => {
    const now = Math.floor(Date.now() / 1000);
    expect(isTokenExpiringSoon(makeJwt(now + 6 * 3600))).toBe(true);
    expect(isTokenExpiringSoon(makeJwt(now + 24 * 3600))).toBe(false);
    expect(isTokenExpired(makeJwt(now - 10))).toBe(true);
    expect(isTokenExpired(makeJwt(now + 60))).toBe(false);
    expect(isTokenExpired("invalid")).toBe(true);
    expect(getTokenRemainingTime("invalid")).toBe(0);
  });
});
