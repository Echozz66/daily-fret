import { describe, expect, it } from "vitest";
import { isTypingTarget, isSpaceActivatable } from "@/utils/keyboard";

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

describe("isSpaceActivatable", () => {
  it("按钮/链接返回 true（空格应让位给元素自身激活行为）", () => {
    expect(isSpaceActivatable(document.createElement("button"))).toBe(true);
    expect(isSpaceActivatable(document.createElement("a"))).toBe(true);
  });
  it("输入框/普通 div/null 返回 false", () => {
    expect(isSpaceActivatable(document.createElement("input"))).toBe(false);
    expect(isSpaceActivatable(document.createElement("div"))).toBe(false);
    expect(isSpaceActivatable(null)).toBe(false);
  });
});
