/**
 * Generates icons/icon{16,48,128}.png with no external dependencies.
 * Draws a LinkedIn-blue rounded square with three white "text lines".
 * Run: node scripts/make-icons.js
 */
const zlib = require("zlib");
const fs = require("fs");
const path = require("path");

const BLUE = [0x0a, 0x66, 0xc2];
const WHITE = [0xff, 0xff, 0xff];

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (~c) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  // 10-12 default (deflate, adaptive filter, no interlace)
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function makeIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const radius = size * 0.2;

  const inRounded = (x, y) => {
    const r = radius;
    // distance into a corner; outside => transparent
    const cx = x < r ? r - x : x > size - r ? x - (size - r) : 0;
    const cy = y < r ? r - y : y > size - r ? y - (size - r) : 0;
    return cx * cx + cy * cy <= r * r;
  };

  // three text-line bars (x start/end as fractions, y center fraction)
  const bars = [
    { x0: 0.24, x1: 0.76, y: 0.32 },
    { x0: 0.24, x1: 0.7, y: 0.5 },
    { x0: 0.24, x1: 0.58, y: 0.68 },
  ];
  const barH = Math.max(1, Math.round(size * 0.08));

  const put = (x, y, c) => {
    const i = (y * size + x) * 4;
    rgba[i] = c[0];
    rgba[i + 1] = c[1];
    rgba[i + 2] = c[2];
    rgba[i + 3] = 255;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!inRounded(x, y)) continue; // transparent outside rounded square
      let color = BLUE;
      for (const b of bars) {
        const yc = b.y * size;
        if (
          y >= yc - barH / 2 &&
          y <= yc + barH / 2 &&
          x >= b.x0 * size &&
          x <= b.x1 * size
        ) {
          color = WHITE;
          break;
        }
      }
      put(x, y, color);
    }
  }
  return encodePNG(size, size, rgba);
}

const outDir = path.join(__dirname, "..", "icons");
fs.mkdirSync(outDir, { recursive: true });
[16, 48, 128].forEach((s) => {
  fs.writeFileSync(path.join(outDir, `icon${s}.png`), makeIcon(s));
  console.log(`wrote icon${s}.png`);
});
