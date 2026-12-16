// 生成 PWA 图标（玫瑰渐变圆角 + 白色爱心），输出 icon-192.png / icon-512.png
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

let crcTable = null;
function crc32(buf) {
  if (!crcTable) {
    crcTable = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function sample(px, py, size) {
  const radius = size * 0.24;
  const cx = Math.max(radius, Math.min(size - radius, px));
  const cy = Math.max(radius, Math.min(size - radius, py));
  if ((px - cx) * (px - cx) + (py - cy) * (py - cy) > radius * radius) return [0, 0, 0, 0];

  // 背景：玫瑰 → 深梅子 对角渐变
  const t = (px + py) / (2 * size);
  const r = 208 - 122 * t;
  const g = 90 - 60 * t;
  const b = 128 - 68 * t;

  // 白色爱心（隐式方程 (u^2+v^2-1)^3 - u^2 v^3 <= 0，v 向上为正，心尖朝下）
  const u = (px / size - 0.5) * 1.9;
  const v = (0.5 - py / size) * 1.9;
  const f = Math.pow(u * u + v * v - 1, 3) - u * u * v * v * v;
  if (f <= 0) return [255, 247, 242, 255]; // 暖白

  return [r, g, b, 255];
}

function makeIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const ss = 2; // 2x2 超采样抗锯齿
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const c = sample(x + (sx + 0.5) / ss, y + (sy + 0.5) / ss, size);
          r += c[0]; g += c[1]; b += c[2]; a += c[3];
        }
      }
      const n = ss * ss;
      const i = (y * size + x) * 4;
      buf[i] = Math.round(r / n);
      buf[i + 1] = Math.round(g / n);
      buf[i + 2] = Math.round(b / n);
      buf[i + 3] = Math.round(a / n);
    }
  }
  return encodePNG(size, size, buf);
}

const out = path.join(__dirname, 'public');
fs.writeFileSync(path.join(out, 'icon-192.png'), makeIcon(192));
fs.writeFileSync(path.join(out, 'icon-512.png'), makeIcon(512));
console.log('图标已生成：icon-192.png / icon-512.png');
