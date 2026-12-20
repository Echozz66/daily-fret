const HEAD_BYTES = 64 * 1024;
const ID_INFO = [0x15, 0x49, 0xa9, 0x66];
const ID_SEGMENT = [0x18, 0x53, 0x80, 0x67];
const ID_TIMECODE_SCALE = [0x2a, 0xd7, 0xb1];

function findBytes(
  hay: Uint8Array,
  needle: number[],
  from: number,
  to: number
) {
  outer: for (let i = from; i + needle.length <= to; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (hay[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

function readVint(buf: Uint8Array, pos: number): [number, number] | null {
  if (pos >= buf.length) return null;
  const first = buf[pos];
  let len = 1;
  let mask = 0x80;
  while (len <= 8 && !(first & mask)) {
    len++;
    mask >>= 1;
  }
  if (len > 8 || pos + len > buf.length) return null;
  let value = first & (mask - 1);
  for (let i = 1; i < len; i++) value = value * 256 + buf[pos + i];
  return [value, len];
}

function writeVint(buf: Uint8Array, pos: number, len: number, value: number) {
  const max = Math.pow(2, 7 * len) - 2;
  if (value > max) return false;
  const bytes = new Array<number>(len);
  let rest = value;
  for (let i = len - 1; i >= 0; i--) {
    bytes[i] = rest & 0xff;
    rest = Math.floor(rest / 256);
  }
  bytes[0] |= 1 << (8 - len);
  for (let i = 0; i < len; i++) buf[pos + i] = bytes[i];
  return true;
}

export async function fixWebmDuration(
  blob: Blob,
  durationMs: number
): Promise<Blob> {
  try {
    const headLen = Math.min(blob.size, HEAD_BYTES);
    const head = new Uint8Array(await blob.slice(0, headLen).arrayBuffer());
    const segIdx = findBytes(head, ID_SEGMENT, 0, head.length);
    const infoIdx = findBytes(
      head,
      ID_INFO,
      segIdx < 0 ? 0 : segIdx,
      head.length
    );
    if (infoIdx < 0) return blob;

    const infoSizePos = infoIdx + 4;
    const infoSize = readVint(head, infoSizePos);
    if (!infoSize) return blob;
    const [infoLen, infoVintLen] = infoSize;
    const payloadStart = infoSizePos + infoVintLen;
    const payloadEnd = Math.min(payloadStart + infoLen, head.length);

    let scale = 1000000;
    const tsIdx = findBytes(head, ID_TIMECODE_SCALE, payloadStart, payloadEnd);
    if (tsIdx >= 0) {
      const tsSize = readVint(head, tsIdx + 3);
      if (tsSize) {
        const [tsLen, tsVintLen] = tsSize;
        const valuePos = tsIdx + 3 + tsVintLen;
        let value = 0;
        for (let i = 0; i < tsLen && valuePos + i < head.length; i++) {
          value = value * 256 + head[valuePos + i];
        }
        if (value > 0) scale = value;
      }
    }
    const durationValue = (durationMs * 1000000) / scale;
    const durIdx = findBytes(head, [0x44, 0x89], payloadStart, payloadEnd);
    if (durIdx >= 0) {
      const durSize = readVint(head, durIdx + 2);
      if (!durSize) return blob;
      const [durLen, durVintLen] = durSize;
      const valuePos = durIdx + 2 + durVintLen;
      const view = new DataView(head.buffer, head.byteOffset);
      if (durLen === 8) view.setFloat64(valuePos, durationValue, false);
      else if (durLen === 4) view.setFloat32(valuePos, durationValue, false);
      else return blob;
      return new Blob([head, blob.slice(headLen)], { type: blob.type });
    }

    const insert = new Uint8Array(11);
    insert[0] = 0x44;
    insert[1] = 0x89;
    insert[2] = 0x88;
    new DataView(insert.buffer).setFloat64(3, durationValue, false);
    if (!writeVint(head, infoSizePos, infoVintLen, infoLen + 11)) return blob;
    if (segIdx >= 0) {
      const segSizePos = segIdx + 4;
      const segSize = readVint(head, segSizePos);
      if (segSize) {
        const [segLen, segVintLen] = segSize;
        const unknownMax = Math.pow(2, 7 * segVintLen) - 1;
        if (segLen !== unknownMax) {
          if (!writeVint(head, segSizePos, segVintLen, segLen + 11))
            return blob;
        }
      }
    }
    const patched = new Uint8Array(head.length + 11);
    patched.set(head.subarray(0, payloadStart), 0);
    patched.set(insert, payloadStart);
    patched.set(head.subarray(payloadStart), payloadStart + 11);
    return new Blob([patched, blob.slice(headLen)], { type: blob.type });
  } catch {
    return blob;
  }
}
