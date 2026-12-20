const SAMPLE_BY_MIDI: Record<number, string> = {
  40: "/audios/tuner-guitar/E2.wav",
  45: "/audios/tuner-guitar/A2.wav",
  50: "/audios/tuner-guitar/D3.wav",
  55: "/audios/tuner-guitar/G3.wav",
  59: "/audios/tuner-guitar/B3.wav",
  64: "/audios/tuner-guitar/E4.wav",
};

const bufferCache = new Map<number, AudioBuffer>();

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function renderPluck(ctx: BaseAudioContext, freq: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const total = Math.floor(sampleRate * 2.8);
  const buffer = ctx.createBuffer(1, total, sampleRate);
  const out = buffer.getChannelData(0);
  const period = sampleRate / freq;
  const length = Math.max(2, Math.round(period));

  for (let i = 0; i < length; i++) {
    const env = 1 - i / length;
    out[i] = (Math.random() * 2 - 1) * env;
  }

  const decay = 0.996;
  for (let n = length; n < total; n++) {
    const prev = out[n - length];
    const next = n - length + 1 < total ? out[n - length + 1] : prev;
    out[n] = decay * 0.5 * (prev + next);
  }

  let peak = 0;
  for (let n = 0; n < total; n++) peak = Math.max(peak, Math.abs(out[n]));
  const norm = peak > 0 ? 0.45 / peak : 1;
  for (let n = 0; n < total; n++) out[n] *= norm;
  return buffer;
}

async function loadSample(ctx: BaseAudioContext, midi: number) {
  const cached = bufferCache.get(midi);
  if (cached) return cached;
  const url = SAMPLE_BY_MIDI[midi];
  if (!url) return null;
  const response = await fetch(url);
  if (!response.ok) return null;
  const bytes = await response.arrayBuffer();
  const buffer = await ctx.decodeAudioData(bytes.slice(0));
  bufferCache.set(midi, buffer);
  return buffer;
}

export async function playGuitarNote(ctx: BaseAudioContext, midi: number) {
  let buffer = await loadSample(ctx, midi).catch(() => null);
  if (!buffer) {
    buffer = renderPluck(ctx, midiToFreq(midi));
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = 0.9;
  source.connect(gain).connect(ctx.destination);
  source.start();
}
