import { describe, expect, it } from "vitest";
import { samePitch, pitchLabel } from "../utils/pitch";
import { isCMajorNote, noteAt, positionsForNote } from "../utils/fretboard";
import {
  clampSessionByElapsed,
  clampSessionDelta,
  isGuitarDayComplete,
  takeFlushableSeconds,
} from "../utils/guitarDay";
import { formatRemain, visibleNote } from "../utils/practiceSummary";
import {
  acceptPracticeDay,
  addDaysStr,
  todayShanghai,
} from "../utils/practiceDate";
import {
  gradeFretAttempt,
  summarizeFretAttempts,
} from "../services/practiceDetect";

describe("guitar day", () => {
  it("completes only after 10 minutes", () => {
    expect(isGuitarDayComplete(599)).toBe(false);
    expect(isGuitarDayComplete(600)).toBe(true);
  });

  it("caps heartbeat deltas", () => {
    expect(clampSessionDelta(0)).toBeNull();
    expect(clampSessionDelta(12.2)).toBe(12);
    expect(clampSessionDelta(90)).toBe(30);
  });

  it("flushes whole seconds and keeps the remainder", () => {
    expect(takeFlushableSeconds(12500)).toEqual({ seconds: 12, restMs: 500 });
    expect(takeFlushableSeconds(45000)).toEqual({ seconds: 30, restMs: 15000 });
  });

  it("rejects a heartbeat that arrives faster than wall time", () => {
    expect(clampSessionByElapsed(12, null)).toBe(12);
    expect(clampSessionByElapsed(12, 0.2)).toBe(0);
    expect(clampSessionByElapsed(12, 8.9)).toBe(8);
  });

  it("accepts yesterday and today in Shanghai, not a two-day jump", () => {
    const today = todayShanghai();
    expect(acceptPracticeDay(today)).toBe(today);
    expect(acceptPracticeDay(addDaysStr(today, -1))).toBe(
      addDaysStr(today, -1)
    );
    expect(acceptPracticeDay(addDaysStr(today, 1))).toBe(addDaysStr(today, 1));
    expect(acceptPracticeDay(addDaysStr(today, -2))).toBe(today);
  });

  it("shows remaining time until 10 minutes", () => {
    expect(formatRemain(0)).toBe("10:00");
    expect(formatRemain(75)).toBe("8:45");
    expect(formatRemain(600)).toBe("0:00");
  });

  it("hides the automatic practice check-in note", () => {
    expect(visibleNote("练琴")).toBe("");
    expect(visibleNote("右手还紧")).toBe("右手还紧");
  });
});

describe("pitch and fretboard", () => {
  it("treats sharps and flats as the same pitch", () => {
    expect(samePitch("C#", "Db")).toBe(true);
    expect(samePitch("F#", "Gb")).toBe(true);
    expect(pitchLabel("C#")).toBe("C#/Db");
  });

  it("maps open strings and finds reverse positions", () => {
    expect(noteAt(0, 0)).toBe("E");
    expect(noteAt(1, 3)).toBe("C");
    const positions = positionsForNote("C");
    expect(positions).toContainEqual({ string: 1, fret: 3 });
    expect(positions).toContainEqual({ string: 4, fret: 1 });
    expect(
      positions.every((pos) => samePitch(noteAt(pos.string, pos.fret), "C"))
    ).toBe(true);
  });

  it("marks C major notes across 12 frets", () => {
    expect(isCMajorNote("C")).toBe(true);
    expect(isCMajorNote("B")).toBe(true);
    expect(isCMajorNote("Db")).toBe(false);
    expect(isCMajorNote("F#")).toBe(false);
  });
});

describe("fret grading", () => {
  it("grades naming and reverse lookup on the server rules", () => {
    expect(
      gradeFretAttempt({
        direction: "name",
        stringIndex: 1,
        fret: 3,
        prompt: "1-3",
        answer: "C",
      })
    ).toBe(true);
    expect(
      gradeFretAttempt({
        direction: "find",
        stringIndex: null,
        fret: null,
        prompt: "4:C",
        answer: "4-1",
      })
    ).toBe(true);
    expect(
      gradeFretAttempt({
        direction: "find",
        stringIndex: null,
        fret: null,
        prompt: "0:C",
        answer: "4-1",
      })
    ).toBe(false);
    expect(
      gradeFretAttempt({
        direction: "name",
        stringIndex: 1,
        fret: 3,
        prompt: "0-0",
        answer: "C",
      })
    ).toBe(false);
  });

  it("summarizes accuracy and the slowest spot", () => {
    const stats = summarizeFretAttempts([
      {
        id: 1,
        practiced_on: "2026-12-20",
        direction: "name",
        string_index: 0,
        fret: 5,
        prompt: "0-5",
        answer: "A",
        correct: true,
        reaction_ms: 1200,
        created_at: "",
      },
      {
        id: 2,
        practiced_on: "2026-12-20",
        direction: "name",
        string_index: 0,
        fret: 5,
        prompt: "0-5",
        answer: "A",
        correct: false,
        reaction_ms: 2400,
        created_at: "",
      },
    ]);
    expect(stats.accuracy).toBe(50);
    expect(stats.medianMs).toBe(1800);
    expect(stats.slowest?.label).toBe("6弦5品");
    expect(stats.name.attempts).toBe(2);
    expect(stats.name.slowest?.label).toBe("6弦5品");
    expect(stats.find.attempts).toBe(0);
  });

  it("labels the slowest find spot with string and fret", () => {
    const stats = summarizeFretAttempts([
      {
        id: 3,
        practiced_on: "2026-12-20",
        direction: "find",
        string_index: 4,
        fret: 1,
        prompt: "4:C",
        answer: "4-1",
        correct: true,
        reaction_ms: 1800,
        created_at: "",
      },
    ]);
    expect(stats.find.slowest?.label).toBe("2弦1品");
  });
});
