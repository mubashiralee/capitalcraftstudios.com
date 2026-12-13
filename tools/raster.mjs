// Turns an outline into a picture, and a picture into a PNG file. Nothing here is installed: it
// uses what Node comes with.
//
// The site's home-screen icon has to be a PNG (a phone will not take an SVG for it), and it has to
// be the same drawing as every other copy of the logo. So it is drawn here, from the logo's own
// outline (tools/logo.mjs), and tests/logo.test.mjs fails if the file in the site falls behind.

import { deflateSync, inflateSync } from 'node:zlib';

/** How many straight steps stand in for one curve. An icon's curves are a few pixels long. */
const STEPS = 24;

/** How many lines each pixel is read on, down the picture. */
const LINES = 16;

/**
 * The outlines of a path, each as a list of [x, y] points.
 * The path may use M, L, H, V, Q and Z (absolute) and nothing else: the steps a letter outline in
 * js/logo.js contains. A curve becomes a run of short straight steps.
 * @param {string} d
 * @returns {number[][][]}
 */
export function outlinesOf(d) {
  const outlines = [];
  let outline = null;
  let x = 0;
  let y = 0;
  const to = (nextX, nextY) => {
    if (!outline) throw new Error('outlinesOf: the path draws before its first M');
    x = nextX;
    y = nextY;
    outline.push([x, y]);
  };
  for (const [, command, rest] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    if (!'MLHVQZ'.includes(command)) throw new Error(`outlinesOf does not know the path step "${command}"`);
    const numbers = rest.trim() === '' ? [] : rest.trim().split(/[\s,]+/).map(Number);
    if (numbers.some((value) => !Number.isFinite(value))) throw new Error(`outlinesOf met a bad number in "${command}${rest}"`);
    const each = command === 'Q' ? 4 : command === 'H' || command === 'V' ? 1 : command === 'Z' ? 0 : 2;
    if (each === 0 ? numbers.length !== 0 : numbers.length === 0 || numbers.length % each !== 0) {
      throw new Error(`outlinesOf: the step "${command}" has ${numbers.length} numbers, which is not a whole count of points`);
    }
    if (command === 'Z') {
      outline = null;
      continue;
    }
    for (let at = 0; at < numbers.length; at += each) {
      if (command === 'M' && at === 0) {
        outline = [];
        outlines.push(outline);
        to(numbers[0], numbers[1]);
      } else if (command === 'H') to(numbers[at], y);
      else if (command === 'V') to(x, numbers[at]);
      else if (command === 'Q') {
        const [fromX, fromY] = [x, y];
        const [bendX, bendY, endX, endY] = numbers.slice(at, at + 4);
        for (let step = 1; step <= STEPS; step += 1) {
          const t = step / STEPS;
          const back = 1 - t;
          to(back * back * fromX + 2 * back * t * bendX + t * t * endX, back * back * fromY + 2 * back * t * bendY + t * t * endY);
        }
      } else to(numbers[at], numbers[at + 1]); // M after its first point, and L
    }
  }
  return outlines;
}

/**
 * How much of each pixel the outlines cover, filled as a browser fills a path ("nonzero": an
 * outline inside another is a hole when it runs the other way round).
 * Across a row the share is exact. Down the picture each pixel is read on `LINES` lines.
 * @param {number[][][]} outlines  from `outlinesOf`, in pixels
 * @returns {Float64Array} `width * height` shares from 0 to 1, row by row
 */
export function coverOf(outlines, width, height) {
  for (const [name, size] of [['width', width], ['height', height]]) {
    if (!Number.isInteger(size) || size < 1) throw new RangeError(`coverOf: the ${name} is a whole number of one or more, not ${size}`);
  }
  // Each side of each outline, closed back to its start. A level side crosses no line and is left out.
  const sides = [];
  for (const outline of outlines) {
    outline.forEach(([x0, y0], index) => {
      const [x1, y1] = outline[(index + 1) % outline.length];
      if (y0 !== y1) sides.push({ x0, y0, x1, y1, turn: y1 > y0 ? 1 : -1 });
    });
  }
  const cover = new Float64Array(width * height);
  const share = 1 / LINES;
  for (let line = 0; line < height * LINES; line += 1) {
    const y = (line + 0.5) / LINES;
    const crossings = [];
    for (const side of sides) {
      if (side.y0 <= y === side.y1 <= y) continue;
      crossings.push({ x: side.x0 + ((y - side.y0) * (side.x1 - side.x0)) / (side.y1 - side.y0), turn: side.turn });
    }
    crossings.sort((a, b) => a.x - b.x);
    const row = Math.floor(line / LINES) * width;
    let turns = 0;
    for (let at = 0; at < crossings.length - 1; at += 1) {
      turns += crossings[at].turn;
      if (turns === 0) continue;
      // Inside, from this crossing to the next: each pixel takes the part of the span that lies on it.
      const from = Math.max(0, crossings[at].x);
      const until = Math.min(width, crossings[at + 1].x);
      for (let pixel = Math.floor(from); pixel < until; pixel += 1) {
        cover[row + pixel] += share * (Math.min(until, pixel + 1) - Math.max(from, pixel));
      }
    }
  }
  return cover;
}

// ---------------------------------------------------------------------------
// PNG: eight bits to a colour, three colours to a pixel, no transparency
// ---------------------------------------------------------------------------

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

/** The check a PNG keeps on each of its parts. */
function check(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes) value = CRC[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

function part(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  data.copy(out, 8);
  out.writeUInt32BE(check(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/**
 * A picture as a PNG file.
 * @param {{ width: number, height: number, rgb: Uint8Array }} picture  `rgb` is red, green, blue for each pixel, row by row
 * @returns {Buffer}
 */
export function pngOf({ width, height, rgb }) {
  for (const [name, size] of [['width', width], ['height', height]]) {
    if (!Number.isInteger(size) || size < 1) throw new RangeError(`pngOf: the ${name} is a whole number of one or more, not ${size}`);
  }
  if (rgb.length !== width * height * 3) throw new Error(`pngOf: a ${width} by ${height} picture is ${width * height * 3} numbers, not ${rgb.length}`);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head[8] = 8; // bits to a colour
  head[9] = 2; // red, green, blue
  // Each row is written as it stands, after a byte that says so.
  const rowLength = width * 3;
  const rows = Buffer.alloc(height * (1 + rowLength));
  for (let y = 0; y < height; y += 1) rows.set(rgb.subarray(y * rowLength, (y + 1) * rowLength), y * (1 + rowLength) + 1);
  return Buffer.concat([SIGNATURE, part('IHDR', head), part('IDAT', deflateSync(rows, { level: 9 })), part('IEND', Buffer.alloc(0))]);
}

/**
 * Read back a PNG that `pngOf` wrote. A file of another kind, a damaged one, or a PNG saved some
 * other way (with transparency, a palette, or its rows filtered) is refused, and the error says why.
 * @param {Buffer} file
 * @returns {{ width: number, height: number, rgb: Uint8Array }}
 */
export function readPng(file) {
  if (file.length < SIGNATURE.length || !file.subarray(0, SIGNATURE.length).equals(SIGNATURE)) throw new Error('readPng: this is not a PNG file');
  let head = null;
  const data = [];
  let ended = false;
  for (let at = SIGNATURE.length; at < file.length; ) {
    if (at + 12 > file.length) throw new Error('readPng: the file ends in the middle of a part');
    const length = file.readUInt32BE(at);
    const type = file.toString('latin1', at + 4, at + 8);
    if (at + 12 + length > file.length) throw new Error(`readPng: the file ends in the middle of its "${type}" part`);
    if (check(file.subarray(at + 4, at + 8 + length)) !== file.readUInt32BE(at + 8 + length)) throw new Error(`readPng: the "${type}" part is damaged`);
    const body = file.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') head = body;
    else if (type === 'IDAT') data.push(body);
    else if (type === 'IEND') ended = true;
    at += 12 + length;
  }
  if (!ended) throw new Error('readPng: the file ends before its last part');
  if (!head || head.length !== 13) throw new Error('readPng: the file does not say what size the picture is');
  const width = head.readUInt32BE(0);
  const height = head.readUInt32BE(4);
  if (head[8] !== 8 || head[9] !== 2 || head[10] !== 0 || head[11] !== 0 || head[12] !== 0) {
    throw new Error('readPng: this PNG was saved some other way (it is not eight bits of red, green and blue to a pixel, row after row)');
  }
  const rowLength = width * 3;
  const rows = inflateSync(Buffer.concat(data));
  if (rows.length !== height * (1 + rowLength)) throw new Error(`readPng: the picture's data is ${rows.length} bytes, not the ${height * (1 + rowLength)} its size calls for`);
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    const start = y * (1 + rowLength);
    if (rows[start] !== 0) throw new Error('readPng: this PNG was saved some other way (its rows are filtered)');
    rgb.set(rows.subarray(start + 1, start + 1 + rowLength), y * rowLength);
  }
  return { width, height, rgb };
}
