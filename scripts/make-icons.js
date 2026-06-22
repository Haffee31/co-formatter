/**
 * Generates extension icons + a Chrome Web Store submission icon.
 * Uses SDF (signed-distance-field) anti-aliasing for smooth, professional edges.
 *
 * Design: LinkedIn-blue rounded square + three white pill-shaped lines
 * (long → medium → short), representing clean structured text formatting.
 *
 * Run: node scripts/make-icons.js
 *
 * Outputs:
 *   icons/icon16.png     – browser toolbar
 *   icons/icon48.png     – extensions management page
 *   icons/icon128.png    – extensions management page (large)
 *   icons/icon-store.png – Web Store upload: 128×128, design 96×96 + 16px transparent padding
 */
const zlib = require("zlib");
const fs   = require("fs");
const path = require("path");

// ── PNG encoder ───────────────────────────────────────────────────────────────

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (~c) >>> 0;
}

function pngChunk(type, data) {
  const len  = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t    = Buffer.from(type, "ascii");
  const body = Buffer.concat([t, data]);
  const crc  = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(w, h, rgba) {
  const sig  = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk("IHDR", ihdr), pngChunk("IDAT", idat), pngChunk("IEND", Buffer.alloc(0))]);
}

// ── SDF primitives ───────────────────────────────────────────────────────────
//
// Each SDF returns the signed distance to the shape boundary:
//   negative = inside, positive = outside.
// We convert to alpha with a 1-pixel smooth step for clean anti-aliased edges.

// Rounded rectangle SDF (all coords in canvas pixels)
function sdfRoundRect(px, py, x1, y1, x2, y2, r) {
  const cx = (x1 + x2) * 0.5, cy = (y1 + y2) * 0.5;
  const hx = Math.max(0, (x2 - x1) * 0.5 - r);
  const hy = Math.max(0, (y2 - y1) * 0.5 - r);
  const dx = Math.max(0, Math.abs(px - cx) - hx);
  const dy = Math.max(0, Math.abs(py - cy) - hy);
  return Math.sqrt(dx * dx + dy * dy) - r;
}

// Alpha from SDF: smoothstep over a 1.2 px band centred on the boundary
function alpha(sdf) {
  return Math.max(0, Math.min(1, 0.5 - sdf / 1.2));
}

// Alpha-composite `src` (r,g,b,a) over the current pixel at index `i`
function composite(rgba, i, r, g, b, a) {
  if (a <= 0) return;
  const da = rgba[i + 3] / 255;
  const oa = a + da * (1 - a);
  if (oa < 1e-6) return;
  rgba[i]     = Math.round((r * a + rgba[i]     * da * (1 - a)) / oa);
  rgba[i + 1] = Math.round((g * a + rgba[i + 1] * da * (1 - a)) / oa);
  rgba[i + 2] = Math.round((b * a + rgba[i + 2] * da * (1 - a)) / oa);
  rgba[i + 3] = Math.round(oa * 255);
}

// ── Icon renderer ─────────────────────────────────────────────────────────────
//
// All geometry is defined in a 96-unit virtual space.
// `dx`/`dy` = canvas offset; `size` = how many pixels the 96 units map to.
//
// Design rationale:
//   Three left-anchored white pill lines, decreasing in width top→bottom,
//   give an instant "document / text formatter" read at every size.

function drawIcon(rgba, canvasSize, dx, dy, size) {
  const sc = size / 96; // 1 virtual unit → sc canvas pixels

  // Virtual → canvas helpers
  const cx  = vx => dx + vx * sc;
  const cy  = vy => dy + vy * sc;

  const [BR, BG, BB] = [0x0a, 0x66, 0xc2]; // LinkedIn blue
  const [WR, WG, WB] = [255,  255,  255];   // white

  // Scan only the bounding box of the icon to save time
  const x0 = Math.floor(dx), y0 = Math.floor(dy);
  const x1 = Math.ceil(dx + size), y1 = Math.ceil(dy + size);

  // Background corner radius — 22% of icon size = modern, not too blobby
  const bgR = size * 0.22;

  // Three pill lines (virtual coords): [x_left, x_right, y_centre, half_height]
  const lineH = 7.5;   // half-height of each bar in virtual units
  const lines = [
    [14, 82, 30, lineH],   // top   — longest  (68 units wide)
    [14, 70, 50, lineH],   // mid   — medium   (56 units wide)
    [14, 56, 70, lineH],   // bottom — shortest (42 units wide)
  ];

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * canvasSize + x) * 4;

      // Background
      const bgSdf = sdfRoundRect(x, y, cx(0), cy(0), cx(96), cy(96), bgR);
      const bgA   = alpha(bgSdf);
      composite(rgba, i, BR, BG, BB, bgA);

      // Only render lines if we're inside (or near) the background
      if (bgSdf > 2) continue;

      // White pill lines
      for (const [vx0, vx1, vym, vh] of lines) {
        const r     = vh * sc;  // corner radius = half height → full pill
        const lineSdf = sdfRoundRect(x, y, cx(vx0), cy(vym - vh), cx(vx1), cy(vym + vh), r);
        const lineA   = alpha(lineSdf);
        if (lineA > 0) composite(rgba, i, WR, WG, WB, lineA);
      }
    }
  }
}

// ── Generate files ────────────────────────────────────────────────────────────

const outDir = path.join(__dirname, "..", "icons");
fs.mkdirSync(outDir, { recursive: true });

// Extension icons (fill the entire canvas)
for (const size of [16, 48, 128]) {
  const rgba = Buffer.alloc(size * size * 4);
  drawIcon(rgba, size, 0, 0, size);
  const file = path.join(outDir, `icon${size}.png`);
  fs.writeFileSync(file, encodePNG(size, size, rgba));
  console.log(`wrote ${path.basename(file)}  (${size}×${size})`);
}

// Store icon: 128×128 canvas, 96×96 design, 16px transparent padding on all sides
{
  const CANVAS = 128, DESIGN = 96, PAD = 16;
  const rgba   = Buffer.alloc(CANVAS * CANVAS * 4);
  drawIcon(rgba, CANVAS, PAD, PAD, DESIGN);
  const file   = path.join(outDir, "icon-store.png");
  fs.writeFileSync(file, encodePNG(CANVAS, CANVAS, rgba));
  console.log(`wrote ${path.basename(file)}  (${CANVAS}×${CANVAS}, design ${DESIGN}×${DESIGN} + ${PAD}px padding)`);
}
