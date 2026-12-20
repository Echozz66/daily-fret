import { describe, expect, it } from "vitest";
import { calcStreak } from "../utils/practiceDate";
import { buildHistoryPlan } from "../services/practicePlan";

describe("calcStreak", () => {
  it("counts back from today", () => {
    expect(
      calcStreak(["2026-12-20", "2026-12-19", "2026-12-18"], "2026-12-20")
    ).toBe(3);
  });

  it("keeps the streak if today is still empty but yesterday was practiced", () => {
    expect(calcStreak(["2026-12-19", "2026-12-18"], "2026-12-20")).toBe(2);
  });
});

describe("buildHistoryPlan", () => {
  it("starts from an empty history and says a model is still needed", () => {
    const plan = buildHistoryPlan({
      today: "2026-12-20",
      checkins: [],
      recordings: [],
      activities: [],
    });
    expect(plan.mode).toBe("history");
    expect(plan.modelNeeded).toContain("AI_API_KEY");
    expect(plan.actions.some((action) => action.primary)).toBe(true);
    expect(plan.actions[0]?.href).toBe("/practice");
  });
});
