import { afterEach, describe, expect, it } from "vitest";
import {
  clearLocalAutoLoginSkip,
  markLocalAutoLoginSkipped,
  shouldSkipLocalAutoLogin,
} from "@/utils/localAuth";

describe("local auto-login skip flag", () => {
  afterEach(() => {
    clearLocalAutoLoginSkip();
  });

  it("does not skip until the user logs out", () => {
    expect(shouldSkipLocalAutoLogin()).toBe(false);
  });

  it("skips auto-login after logout until the flag is cleared", () => {
    markLocalAutoLoginSkipped();
    expect(shouldSkipLocalAutoLogin()).toBe(true);
    clearLocalAutoLoginSkip();
    expect(shouldSkipLocalAutoLogin()).toBe(false);
  });
});
