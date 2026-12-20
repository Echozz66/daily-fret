const HEAD_BYTES = 256 * 1024;

function boxType(buf: Uint8Array, pos: number) {
  return String.fromCharCode(
    buf[pos],
    buf[pos + 1],
    buf[pos + 2],
    buf[pos + 3]
  );
}

export async function fixMp4Duration(
  blob: Blob,
  durationMs: number
): Promise<Blob> {
  try {
    const headLen = Math.min(blob.size, HEAD_BYTES);
    const head = new Uint8Array(await blob.slice(0, headLen).arrayBuffer());
    const view = new DataView(head.buffer, head.byteOffset);

    let pos = 0;
    let moovStart = -1;
    let moovEnd = -1;
    while (pos + 8 <= head.length) {
      let size = view.getUint32(pos, false);
      const headerSize = size === 1 ? 16 : 8;
      if (size === 1) size = Number(view.getBigUint64(pos + 8, false));
      if (size === 0) size = head.length - pos;
      if (size < headerSize) return blob;
      if (boxType(head, pos + 4) === "moov") {
        moovStart = pos + headerSize;
        moovEnd = Math.min(pos + size, head.length);
        break;
      }
      pos += size;
    }
    if (moovStart < 0) return blob;

    let movieTimescale = 1000;
    let cursor = moovStart;
    while (cursor + 8 <= moovEnd) {
      let size = view.getUint32(cursor, false);
      const headerSize = size === 1 ? 16 : 8;
      if (size === 1) size = Number(view.getBigUint64(cursor + 8, false));
      if (size === 0) size = moovEnd - cursor;
      if (size < headerSize) break;
      if (boxType(head, cursor + 4) === "mvhd") {
        const version = head[cursor + headerSize];
        movieTimescale =
          version === 1
            ? view.getUint32(cursor + headerSize + 20, false)
            : view.getUint32(cursor + headerSize + 12, false);
        break;
      }
      cursor += size;
    }
    const movieDuration = Math.round((durationMs * movieTimescale) / 1000);
    let patched = false;

    const walk = (start: number, end: number) => {
      let p = start;
      while (p + 8 <= end) {
        let size = view.getUint32(p, false);
        const headerSize = size === 1 ? 16 : 8;
        if (size === 1) size = Number(view.getBigUint64(p + 8, false));
        if (size === 0) size = end - p;
        if (size < headerSize || p + size > end + 8) break;
        const type = boxType(head, p + 4);
        const data = p + headerSize;
        if (type === "mvhd") {
          const version = head[data];
          if (version === 1)
            view.setBigUint64(data + 24, BigInt(movieDuration), false);
          else view.setUint32(data + 16, movieDuration, false);
          patched = true;
        } else if (type === "tkhd") {
          const version = head[data];
          if (version === 1)
            view.setBigUint64(data + 28, BigInt(movieDuration), false);
          else view.setUint32(data + 20, movieDuration, false);
          patched = true;
        } else if (type === "mdhd") {
          const version = head[data];
          const mediaTimescale =
            version === 1
              ? view.getUint32(data + 20, false)
              : view.getUint32(data + 12, false);
          const mediaDuration = Math.round(
            (durationMs * mediaTimescale) / 1000
          );
          if (version === 1)
            view.setBigUint64(data + 24, BigInt(mediaDuration), false);
          else view.setUint32(data + 16, mediaDuration, false);
          patched = true;
        } else if (type === "trak" || type === "mdia") {
          walk(data, Math.min(p + size, end));
        }
        p += size;
      }
    };
    walk(moovStart, moovEnd);
    if (!patched) return blob;
    return new Blob([head, blob.slice(headLen)], { type: blob.type });
  } catch {
    return blob;
  }
}
