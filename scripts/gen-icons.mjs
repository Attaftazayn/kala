// Zero-dependency Kala icon generator -> src-tauri/icons/{icon.png,32x32.png,128x128.png,icon.ico}
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve('src-tauri/icons');
fs.mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const body = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function renderIconRGBA(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const rOuter = size * 0.44;
  const corner = size * 0.24;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Rounded square SDF
      const qx = Math.abs(x - cx) - (rOuter - corner);
      const qy = Math.abs(y - cy) - (rOuter - corner);
      const dist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - corner;

      const idx = (y * size + x) * 4;
      if (dist > 0.7) {
        buf[idx + 3] = 0;
        continue;
      }
      const alpha = Math.max(0, Math.min(1, 0.7 - dist));

      // Velvet plum-obsidian gradient background
      const t = (x + y) / (size * 2);
      let r = Math.round(28 + (12 - 28) * t);
      let g = Math.round(19 + (9 - 19) * t);
      let b = Math.round(44 + (22 - 44) * t);

      // Subtle lavender rim highlight
      if (dist > -size * 0.035) {
        r = Math.min(255, r + 48);
        g = Math.min(255, g + 36);
        b = Math.min(255, b + 68);
      }

      // Kala sundial arc + horizon line
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy);
      const horizonY = size * 0.06;
      const inDome = dy <= horizonY && d <= size * 0.21;
      const onRing = Math.abs(d - size * 0.3) <= Math.max(0.9, size * 0.028);
      const onHorizon = Math.abs(dy - horizonY) <= Math.max(0.9, size * 0.026) && Math.abs(dx) <= size * 0.28;
      const onDot = Math.hypot(dx, dy + size * 0.2) <= Math.max(1.2, size * 0.042);

      if (inDome) {
        // Soft iris lavender #b388ff
        r = 179;
        g = 136;
        b = 255;
      } else if (onHorizon || onDot) {
        r = 244;
        g = 240;
        b = 250;
      } else if (onRing) {
        r = 158;
        g = 130;
        b = 212;
      }

      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = Math.round(alpha * 255);
    }
  }
  return buf;
}

function encodePNG(size) {
  const rgba = renderIconRGBA(size);
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function encodeICO(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // ICO
  header.writeUInt16LE(pngs.length, 4);
  let offset = 6 + pngs.length * 16;
  const entries = [];
  for (const { size, data } of pngs) {
    const e = Buffer.alloc(16);
    e[0] = size >= 256 ? 0 : size;
    e[1] = size >= 256 ? 0 : size;
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(e);
  }
  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]);
}

const p32 = encodePNG(32);
const p128 = encodePNG(128);
const p256 = encodePNG(256);

fs.writeFileSync(path.join(outDir, '32x32.png'), p32);
fs.writeFileSync(path.join(outDir, '128x128.png'), p128);
fs.writeFileSync(path.join(outDir, 'icon.png'), p256);
fs.writeFileSync(path.join(outDir, 'icon.ico'), encodeICO([{ size: 32, data: p32 }, { size: 128, data: p128 }, { size: 256, data: p256 }]));
console.log('Generated Kala icons in', outDir);
