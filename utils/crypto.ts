// Modified 2026-12-20 for an unofficial MoonBox replica.
// Original work: moayuisuda/two-moons (GPL-3.0).
import crypto from "crypto";
import { getPasswordSalt } from "@/services/constants";

export function genHash(password) {
  const salt = getPasswordSalt();
  const hash = crypto.createHmac("sha512", salt);
  hash.update(password);
  const value = hash.digest("hex");
  return value;
}
