const RMS_GATE = 0.01;
const CMND_THRESHOLD = 0.15;
const MIN_FREQ = 60;
const MAX_FREQ = 1200;

export type PitchResult = {
  freq: number;
  clarity: number;
};

/**
 * YIN 类基频检测：差函数 → 累积均值归一化（CMND）→ 阈值取 tau → 抛物线插值。
 * 相比朴素自相关，对低弦（E2 约 82Hz）和含强泛音的吉他信号更稳，不跳八度。
 */
export function detectPitch(
  samples: Float32Array,
  sampleRate: number
): PitchResult | null {
  const size = samples.length;
  const half = Math.floor(size / 2);
  if (half < 2) return null;

  let sumSquares = 0;
  for (let i = 0; i < size; i++) sumSquares += samples[i] * samples[i];
  if (Math.sqrt(sumSquares / size) < RMS_GATE) return null;

  const minTau = Math.max(2, Math.floor(sampleRate / MAX_FREQ));
  const maxTau = Math.min(half - 1, Math.ceil(sampleRate / MIN_FREQ));
  if (maxTau <= minTau) return null;

  // 差函数，只需算到 maxTau（60Hz 下限对应的 lag），省掉约六成运算
  const diff = new Float32Array(maxTau + 1);
  for (let tau = 0; tau <= maxTau; tau++) {
    let sum = 0;
    for (let i = 0; i < half; i++) {
      const delta = samples[i] - samples[i + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
  }

  // 累积均值归一化
  const cmnd = new Float32Array(maxTau + 1);
  cmnd[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    runningSum += diff[tau];
    cmnd[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  // 第一个低于阈值的 tau，延伸到其后第一个局部极小
  let tau = -1;
  for (let t = minTau; t <= maxTau; t++) {
    if (cmnd[t] < CMND_THRESHOLD) {
      while (t + 1 <= maxTau && cmnd[t + 1] < cmnd[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) return null;

  // 抛物线插值细化
  let refined = tau;
  if (tau > 0 && tau < maxTau) {
    const left = cmnd[tau - 1];
    const center = cmnd[tau];
    const right = cmnd[tau + 1];
    const denominator = left - 2 * center + right;
    if (denominator !== 0) {
      refined = tau + (left - right) / (2 * denominator);
    }
  }

  const freq = sampleRate / refined;
  if (freq < MIN_FREQ || freq > MAX_FREQ) return null;

  return { freq, clarity: 1 - cmnd[tau] };
}
