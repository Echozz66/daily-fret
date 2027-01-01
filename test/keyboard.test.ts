import { describe, expect, it } from "vitest";
import { isTypingTarget } from "@/utils/keyboard";

describe("isTypingTarget", () => {
  it("输入类元素返回 true", () => {
    for (const tag of ["input", "textarea", "select"]) {
      expect(isTypingTarget(document.createElement(tag))).toBe(true);
    }
  });
  it("contentEditable 返回 true", () => {
    const el = document.createElement("div");
    el.contentEditable = "true";
    expect(isTypingTarget(el)).toBe(true);
  });
  it("按钮/普通 div/null 返回 false", () => {
    expect(isTypingTarget(document.createElement("button"))).toBe(false);
    expect(isTypingTarget(document.createElement("div"))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
