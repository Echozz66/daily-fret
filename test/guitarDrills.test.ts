import { describe, expect, it } from "vitest";
import {
  OPEN_CHORDS,
  RHYTHM_PATTERNS,
  buildSpiderSequence,
  chordToMidiNotes,
  getChordAnchorStrings,
} from "../constants/guitarDrills";

describe("buildSpiderSequence", () => {
  it("builds a closed 40-note cycle across 6->1 and 2->5 strings", () => {
    const seq = buildSpiderSequence("1234", 1);
    expect(seq).toHaveLength(40);
    expect(seq[0]).toMatchObject({
      stringNum: 6,
      fret: 1,
      finger: 1,
      stepInString: 0,
    });
    expect(seq[3].held.map((h) => h.finger)).toEqual([1, 2, 3]);
    expect(seq[2].nextPreview?.stringNum).toBe(5);
    expect(seq[39].stringNum).toBe(5);
    expect(seq[39].nextPreview?.stringNum).toBe(6);
  });

  it("lifts higher fingers on the same string in descending 4321 order", () => {
    const seq = buildSpiderSequence("4321", 5);
    expect(seq[0]).toMatchObject({ stringNum: 6, fret: 8, finger: 4 });
    // 下一个音是同弦更低品位（7品），必须抬起 8 品无名指以免阻音
    expect(seq[1].held).toEqual([]);
  });

  it("keeps other non-blocking fingers resting on the previous string during spider crossing", () => {
    const seq = buildSpiderSequence("spider", 1);
    // 1-3-2-4 中按 2 品时 3 指抬起防阻音，因此 6 弦结束时真实保留指为 1/2/4；切到 5 弦按 1 指时 6 弦保留 2/4
    const firstOn5 = seq[4];
    expect(firstOn5.stringNum).toBe(5);
    expect(firstOn5.held.map((h) => h.finger)).toEqual([2, 4]);
    expect(firstOn5.held.every((h) => h.stringNum === 6)).toBe(true);
  });
});

describe("OPEN_CHORDS & anchors", () => {
  it("contains all 10 core chords with valid MIDI pitches", () => {
    expect(OPEN_CHORDS.map((c) => c.id)).toEqual([
      "C",
      "G",
      "Am",
      "Em",
      "D",
      "Dm",
      "E",
      "A",
      "F",
      "Bm",
    ]);
    for (const chord of OPEN_CHORDS) {
      const notes = chordToMidiNotes(chord);
      expect(notes.length).toBeGreaterThanOrEqual(4);
    }
  });

  it("detects shared anchor fingers between Am <-> C and G <-> Em", () => {
    const am = OPEN_CHORDS.find((c) => c.id === "Am")!;
    const c = OPEN_CHORDS.find((c) => c.id === "C")!;
    const g = OPEN_CHORDS.find((c) => c.id === "G")!;
    const em = OPEN_CHORDS.find((c) => c.id === "Em")!;
    // Am 和 C 共享 4弦2品(idx 2) 与 2弦1品(idx 4)
    expect(getChordAnchorStrings(am, c)).toEqual([2, 4]);
    // G 和 Em 共享 5弦2品(idx 1)
    expect(getChordAnchorStrings(g, em)).toEqual([1]);
  });
});

describe("RHYTHM_PATTERNS", () => {
  it("provides all 7 guitar rhythm patterns including folk default and arpeggio", () => {
    expect(RHYTHM_PATTERNS).toHaveLength(7);
    expect(RHYTHM_PATTERNS.some((p) => p.id === "folk")).toBe(true);
    expect(RHYTHM_PATTERNS.find((p) => p.id === "arpeggio")?.isArpeggio).toBe(
      true
    );
  });
});
