'use strict';

/* global Buffer, __dirname */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT = path.join(__dirname, '..', 'assets');
const PUBLIC = path.join(__dirname, '..', 'public');

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

const GAP_CENTER_DEG = -45;
const GAP_HALF_DEG = 30;
const SS = 4;

function angleDistanceDeg(a, b) {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return Math.abs(d);
}

function endpoint(angleDeg, radius, cx, cy) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + Math.cos(rad) * radius, y: cy + Math.sin(rad) * radius };
}

function ringCoverage(px, py, cx, cy, radius, stroke) {
  const dx = px - cx;
  const dy = py - cy;
  const dist = Math.hypot(dx, dy);
  const half = stroke / 2;
  const inAnnulus = Math.abs(dist - radius) <= half;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const inArc = angleDistanceDeg(angle, GAP_CENTER_DEG) >= GAP_HALF_DEG;
  if (inAnnulus && inArc) return true;
  const capA = endpoint(GAP_CENTER_DEG - GAP_HALF_DEG, radius, cx, cy);
  const capB = endpoint(GAP_CENTER_DEG + GAP_HALF_DEG, radius, cx, cy);
  if (Math.hypot(px - capA.x, py - capA.y) <= half) return true;
  if (Math.hypot(px - capB.x, py - capB.y) <= half) return true;
  return false;
}

function renderRing(size, opts) {
  const { radius, stroke, ringColor, background, opaque, dotColor } = opts;
  const ring = hexToRgb(ringColor);
  const dot = dotColor ? hexToRgb(dotColor) : null;
  const bg = background ? hexToRgb(background) : null;
  const cx = size / 2;
  const cy = size / 2;
  // Matches the in-app SVG: cx21.5/cy7.5 on r9.5, i.e. -40.9deg from +x.
  const spark = dot ? endpoint(-40.9, radius, cx, cy) : null;
  const sparkRadius = dot ? stroke * 0.78 : 0;
  const rgba = Buffer.alloc(size * size * 4);
  const step = 1 / SS;
  const total = SS * SS;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let hits = 0;
      let dotHits = 0;
      for (let sy = 0; sy < SS; sy += 1) {
        for (let sx = 0; sx < SS; sx += 1) {
          const px = x + (sx + 0.5) * step;
          const py = y + (sy + 0.5) * step;
          if (ringCoverage(px, py, cx, cy, radius, stroke)) hits += 1;
          if (spark && Math.hypot(px - spark.x, py - spark.y) <= sparkRadius) {
            dotHits += 1;
          }
        }
      }
      const coverage = hits / total;
      const dotCoverage = dotHits / total;
      const offset = (y * size + x) * 4;
      if (opaque && bg) {
        let red = bg.r + (ring.r - bg.r) * coverage;
        let green = bg.g + (ring.g - bg.g) * coverage;
        let blue = bg.b + (ring.b - bg.b) * coverage;
        if (dot && dotCoverage > 0) {
          red += (dot.r - red) * dotCoverage;
          green += (dot.g - green) * dotCoverage;
          blue += (dot.b - blue) * dotCoverage;
        }
        rgba[offset] = Math.round(red);
        rgba[offset + 1] = Math.round(green);
        rgba[offset + 2] = Math.round(blue);
        rgba[offset + 3] = 255;
      } else {
        const useDot = dot && dotCoverage > 0;
        const color = useDot ? dot : ring;
        rgba[offset] = color.r;
        rgba[offset + 1] = color.g;
        rgba[offset + 2] = color.b;
        rgba[offset + 3] = Math.round(255 * Math.max(coverage, dotCoverage));
      }
    }
  }
  return encodePng(size, size, rgba);
}

function writePng(name, buffer) {
  fs.writeFileSync(path.join(OUT, name), buffer);
}

function writePublicPng(name, buffer) {
  fs.writeFileSync(path.join(PUBLIC, name), buffer);
}

function writeWav(name, samples, sampleRate) {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8, 'ascii');
  buffer.write('fmt ', 12, 'ascii');
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36, 'ascii');
  buffer.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < numSamples; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  fs.writeFileSync(path.join(OUT, name), buffer);
}

function makeChime() {
  const sampleRate = 44100;
  const duration = 1.25;
  const length = Math.floor(sampleRate * duration);
  const samples = new Float32Array(length);
  // A short, light C-major bounce: do-mi-sol-do, then a playful two-note tail.
  const notes = [
    { freq: 523.25, start: 0.0, end: 0.14 },
    { freq: 659.25, start: 0.14, end: 0.28 },
    { freq: 783.99, start: 0.28, end: 0.44 },
    { freq: 1046.5, start: 0.44, end: 0.72 },
    { freq: 783.99, start: 0.76, end: 0.88 },
    { freq: 1046.5, start: 0.92, end: 1.16 },
  ];
  const tau = 0.1;
  const attack = 0.006;
  const amplitude = 0.24;
  for (const note of notes) {
    const startSample = Math.floor(note.start * sampleRate);
    const endSample = Math.floor(note.end * sampleRate);
    for (let i = startSample; i < endSample && i < length; i += 1) {
      const t = (i - startSample) / sampleRate;
      const env = (t < attack ? t / attack : 1) * Math.exp(-t / tau);
      const fundamental = Math.sin(2 * Math.PI * note.freq * t);
      const partial = Math.sin(2 * Math.PI * note.freq * 2 * t) * 0.12;
      samples[i] += amplitude * env * (fundamental + partial);
    }
  }
  return { samples, sampleRate };
}

fs.mkdirSync(path.join(OUT, 'sounds'), { recursive: true });

writePng(
  'icon.png',
  renderRing(1024, {
    radius: 270,
    stroke: 84,
    ringColor: '#F8FAF6',
    background: '#00513D',
    dotColor: '#E8743B',
    opaque: true,
  })
);
writePng(
  'adaptive-icon.png',
  renderRing(1024, {
    radius: 230,
    stroke: 72,
    ringColor: '#F8FAF6',
    dotColor: '#E8743B',
    opaque: false,
  })
);
writePng(
  'splash.png',
  renderRing(1024, {
    radius: 300,
    stroke: 64,
    ringColor: '#00513D',
    dotColor: '#E8743B',
    opaque: false,
  })
);
writePng(
  'splash-dark.png',
  renderRing(1024, {
    radius: 300,
    stroke: 64,
    ringColor: '#90D4B9',
    dotColor: '#FFB596',
    opaque: false,
  })
);
writePng(
  'favicon.png',
  renderRing(48, {
    radius: (270 / 1024) * 48,
    stroke: (84 / 1024) * 48,
    ringColor: '#F8FAF6',
    background: '#00513D',
    dotColor: '#E8743B',
    opaque: true,
  })
);
writePng(
  'notification-icon.png',
  renderRing(96, { radius: 34, stroke: 10, ringColor: '#FFFFFF', opaque: false })
);

fs.mkdirSync(PUBLIC, { recursive: true });
writePublicPng(
  'icon-192.png',
  renderRing(192, {
    radius: (270 / 1024) * 192,
    stroke: (84 / 1024) * 192,
    ringColor: '#F8FAF6',
    background: '#00513D',
    dotColor: '#E8743B',
    opaque: true,
  })
);
writePublicPng(
  'icon-512.png',
  renderRing(512, {
    radius: (270 / 1024) * 512,
    stroke: (84 / 1024) * 512,
    ringColor: '#F8FAF6',
    background: '#00513D',
    dotColor: '#E8743B',
    opaque: true,
  })
);

const chime = makeChime();
writeWav('sounds/chime.wav', chime.samples, chime.sampleRate);

process.stdout.write('assets generated\n');
