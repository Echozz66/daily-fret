/**
 * Modified 2026-12-20 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 *
 * Helper for hashing a username/password pair. No account password is stored here.
 */
import { genHash } from "../utils/crypto";

export const genUser = (name: string, password: string) => {
  return {
    name,
    password: genHash(password),
  };
};
