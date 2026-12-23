import { describe, expect, it } from "vitest";
import { detectPitch } from "@/utils/pitchDetect";

const SAMPLE_RATE = 48000;
const SIZE = 4096;

function sine(freq: number, amplitude = 0.5): Float32Array {
  const samples = new Float32Array(SIZE);
  for (let i = 0; i < SIZE; i++) {
    samples[i] = amplitude * Math.sin((2 * Math.PI * freq * i) / SAMPLE_RATE);
  }
  return samples;
}

function withHarmonic(
  fundamental: number,
  harmonicAmplitude: number
): Float32Array {
  const samples = new Float32Array(SIZE);
  for (let i = 0; i < SIZE; i++) {
    samples[i] =
      0.3 * Math.sin((2 * Math.PI * fundamental * i) / SAMPLE_RATE) +
      harmonicAmplitude *
        Math.sin((2 * Math.PI * fundamental * 2 * i) / SAMPLE_RATE);
  }
  return samples;
}

function noise(amplitude: number): Float32Array {
  const samples = new Float32Array(SIZE);
  let seed = 42;
  for (let i = 0; i < SIZE; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    samples[i] = amplitude * ((seed / 0x7fffffff) * 2 - 1);
  }
  return samples;
}

describe("detectPitch", () => {
  it.each([
    ["E2", 82.41],
    ["A2", 110],
    ["D3", 146.83],
    ["G3", 196],
    ["B3", 246.94],
    ["E4", 329.63],
    ["A4", 440],
  ])("detects pure tone %s (%f Hz)", (_name, target) => {
    const result = detectPitch(sine(target), SAMPLE_RATE);
    expect(result).not.toBeNull();
    expect(Math.abs(result!.freq - target)).toBeLessThan(
      Math.max(1, target * 0.01)
    );
    expect(result!.clarity).toBeGreaterThan(0.9);
  });

  it("returns the fundamental when a harmonic is louder", () => {
    const result = detectPitch(withHarmonic(82.41, 0.6), SAMPLE_RATE);
    expect(result).not.toBeNull();
    expect(Math.abs(result!.freq - 82.41)).toBeLessThan(1);
  });

  it("returns null for silence", () => {
    expect(detectPitch(new Float32Array(SIZE), SAMPLE_RATE)).toBeNull();
  });

  it("returns null for noise below the RMS gate", () => {
    expect(detectPitch(noise(0.001), SAMPLE_RATE)).toBeNull();
  });

  it("runs within the tuner frame budget", () => {
    const samples = sine(82.41);
    detectPitch(samples, SAMPLE_RATE);
    // 取最快值而非平均值：排除并行测试带来的调度抖动，只衡量纯计算量
    let best = Infinity;
    for (let i = 0; i < 20; i++) {
      const started = performance.now();
      detectPitch(samples, SAMPLE_RATE);
      best = Math.min(best, performance.now() - started);
    }
    expect(best).toBeLessThan(12);
  });
});
