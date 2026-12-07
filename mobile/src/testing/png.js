import fs from "fs";
import zlib from "zlib";

/* Just enough PNG for tests that look at our own pictures: 8 bits a
   channel, not interlaced, grey, grey and alpha, RGB or RGBA. The rows
   are inflated with zlib and un-filtered by hand (the five PNG filters). */

const CHANNELS = { 0: 1, 2: 3, 4: 2, 6: 4 };

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

/** The picture at `file` as { width, height, rgba }, four bytes a pixel. */
export function readPng(file) {
  const buf = fs.readFileSync(file);
  if (buf.readUInt32BE(0) !== 0x89504e47 || buf.readUInt32BE(4) !== 0x0d0a1a0a) {
    throw new Error(`${file} is not a PNG`);
  }
  let width = 0;
  let height = 0;
  let colour = -1;
  const idat = [];
  for (let pos = 8; pos < buf.length; ) {
    const length = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    const body = buf.subarray(pos + 8, pos + 8 + length);
    if (type === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      colour = body[9];
      if (body[8] !== 8 || body[12] !== 0 || !(colour in CHANNELS)) {
        throw new Error(`${file}: only 8-bit, non-interlaced grey or RGB(A) PNGs are read here`);
      }
    } else if (type === "IDAT") {
      idat.push(body);
    } else if (type === "IEND") {
      break;
    }
    pos += 12 + length;
  }

  const n = CHANNELS[colour];
  const stride = width * n;
  const joined = new Uint8Array(idat.reduce((sum, part) => sum + part.length, 0));
  idat.reduce((at, part) => (joined.set(part, at), at + part.length), 0);
  const raw = zlib.inflateSync(joined);
  const pixels = new Uint8Array(stride * height);
  let above = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const row = pixels.subarray(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= n ? row[i - n] : 0;
      const b = above[i];
      const c = i >= n ? above[i - n] : 0;
      const guess = [0, a, b, (a + b) >> 1, paeth(a, b, c)][filter];
      if (guess === undefined) throw new Error(`${file}: unknown PNG filter ${filter}`);
      row[i] = (line[i] + guess) & 255;
    }
    above = row;
  }

  const rgba = new Uint8Array(width * height * 4);
  for (let p = 0; p < width * height; p++) {
    const at = p * n;
    const grey = n < 3;
    rgba[p * 4] = pixels[at];
    rgba[p * 4 + 1] = pixels[grey ? at : at + 1];
    rgba[p * 4 + 2] = pixels[grey ? at : at + 2];
    rgba[p * 4 + 3] = n === 2 || n === 4 ? pixels[at + n - 1] : 255;
  }
  return { width, height, rgba };
}
