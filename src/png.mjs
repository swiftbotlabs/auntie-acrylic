import zlib from 'node:zlib';
const T = new Int32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = (b) => { let c = -1; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
/** RGBA buffer to PNG, on a plain background so the file looks the same everywhere. */
export function png(rgba, w, h, bg = [250, 240, 220]) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0, o = 0, i = 0; y < h; y++) { o++; for (let x = 0; x < w; x++, i += 4) { const a = rgba[i + 3] / 255; for (let k = 0; k < 3; k++) raw[o++] = rgba[i + k] * a + bg[k] * (1 - a); } }
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
