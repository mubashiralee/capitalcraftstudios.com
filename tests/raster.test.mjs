// Checks on the small rasteriser that turns an outline into a picture (tools/raster.mjs), and on the
// PNG it writes and reads back. The site's home-screen icon is made with it (tools/logo.mjs).
// Run with: node --test tests/

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { coverOf, outlinesOf, pngOf, readPng } from '../tools/raster.mjs';

const sum = (cover) => cover.reduce((total, share) => total + share, 0);
const near = (actual, expected, slack, told) => assert.ok(Math.abs(actual - expected) <= slack, `${told}: ${actual}, expected ${expected} (give or take ${slack})`);

test('a path is read as outlines: each M starts one, and H, V, L and Z are straight steps', () => {
  assert.deepEqual(outlinesOf('M1 2H5V6L1 6Z'), [[[1, 2], [5, 2], [5, 6], [1, 6]]]);
  assert.deepEqual(outlinesOf('M0 0L4 0L4 4ZM10 10L12 10L12 12Z'), [
    [[0, 0], [4, 0], [4, 4]],
    [[10, 10], [12, 10], [12, 12]],
  ]);
  // A curve becomes a run of short straight steps that starts where the pen was and ends where the curve does.
  const [curve] = outlinesOf('M0 10Q5 0 10 10Z');
  assert.deepEqual(curve[0], [0, 10]);
  assert.deepEqual(curve.at(-1), [10, 10]);
  assert.ok(curve.length > 10, 'a curve is more than a couple of steps');
  // Halfway along, this curve is at its top: (5, 5).
  assert.ok(curve.some(([x, y]) => Math.abs(x - 5) < 1e-9 && Math.abs(y - 5) < 1e-9), 'the curve passes through its middle point');
});

test('a step the rasteriser does not know is refused by name, and so is a number that is not one', () => {
  assert.throws(() => outlinesOf('M0 0C1 1 2 2 3 3Z'), { message: 'outlinesOf does not know the path step "C"' });
  assert.throws(() => outlinesOf('M0 0L1'), { message: 'outlinesOf: the step "L" has 1 numbers, which is not a whole count of points' });
  assert.throws(() => outlinesOf('L1 1Z'), { message: 'outlinesOf: the path draws before its first M' });
});

test('a square is filled to its edges: whole pixels inside, the right share of each pixel it cuts, and nothing outside', () => {
  // From x 2.25 to 7.75 and y 3.5 to 8: five and a half pixels wide, four and a half tall.
  const cover = coverOf(outlinesOf('M2.25 3.5H7.75V8H2.25Z'), 10, 10);
  const at = (x, y) => cover[y * 10 + x];
  near(sum(cover), 5.5 * 4.5, 1e-9, 'the area filled');
  assert.equal(at(4, 5), 1, 'a pixel inside is full');
  assert.equal(at(0, 0), 0, 'a pixel outside is empty');
  assert.equal(at(8, 5), 0, 'the pixel just past the right edge is empty');
  near(at(2, 5), 0.75, 1e-9, 'the pixel the left edge cuts');
  near(at(7, 5), 0.75, 1e-9, 'the pixel the right edge cuts');
  near(at(4, 3), 0.5, 1e-9, 'the pixel the top edge cuts');
  near(at(2, 3), 0.375, 1e-9, 'the corner pixel');
  assert.ok(cover.every((share) => share >= 0 && share <= 1 + 1e-12), 'no pixel is more than full or less than empty');
});

test('it makes no difference which way round an outline is drawn', () => {
  const clockwise = coverOf(outlinesOf('M2 2H8V8H2Z'), 10, 10);
  const anticlockwise = coverOf(outlinesOf('M2 2V8H8V2Z'), 10, 10);
  assert.deepEqual([...anticlockwise], [...clockwise]);
  assert.equal(sum(clockwise), 36);
});

test('an outline inside another is a hole when it is drawn the other way round, and not when it is drawn the same way', () => {
  // The rule a browser fills by ("nonzero"): the letters of a typeface are drawn so that it leaves their counters open.
  const ring = coverOf(outlinesOf('M1 1H9V9H1ZM3 3V7H7V3Z'), 10, 10);
  assert.equal(sum(ring), 64 - 16);
  assert.equal(ring[5 * 10 + 5], 0, 'the middle of the ring is empty');
  const solid = coverOf(outlinesOf('M1 1H9V9H1ZM3 3H7V7H3Z'), 10, 10);
  assert.equal(sum(solid), 64);
});

test('a curve is filled to its true area', () => {
  // Between this curve and the line that closes it lies two thirds of the triangle of its three points.
  // The straight steps that stand in for the curve run just inside it: with 24 of them, a 576th of the area is lost.
  const cover = coverOf(outlinesOf('M0 10Q5 0 10 10Z'), 10, 10);
  const area = (2 / 3) * 50;
  near(sum(cover), area, 0.1, 'the area under the curve');
  assert.ok(sum(cover) < area, 'the steps stay inside the curve');
});

test('what lies outside the picture is cut off, not wrapped round to the other side', () => {
  const cover = coverOf(outlinesOf('M-3 -3H2V2H-3ZM8 8H13V13H8Z'), 10, 10);
  assert.equal(sum(cover), 4 + 4);
  assert.equal(cover[0], 1);
  assert.equal(cover[99], 1);
  assert.equal(cover[9], 0, 'the top right corner is empty');
  assert.equal(cover[90], 0, 'the bottom left corner is empty');
});

test('a picture with no size, or a size that is not a whole number of pixels, is refused', () => {
  for (const [width, height] of [[0, 10], [10, 0], [2.5, 10], [10, -1], [NaN, 10]]) {
    assert.throws(() => coverOf([], width, height), { name: 'RangeError' }, `${width} by ${height}`);
  }
});

test('a picture written as a PNG reads back as the same pixels', () => {
  const width = 7;
  const height = 5;
  const rgb = Uint8Array.from({ length: width * height * 3 }, (_, index) => (index * 37 + 11) % 256);
  const file = pngOf({ width, height, rgb });
  assert.deepEqual([...file.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'it opens as every PNG does');
  const back = readPng(file);
  assert.equal(back.width, width);
  assert.equal(back.height, height);
  assert.deepEqual([...back.rgb], [...rgb]);
});

test('a PNG is written only from a whole picture: three numbers to every pixel, and a size of one pixel or more', () => {
  assert.throws(() => pngOf({ width: 2, height: 2, rgb: new Uint8Array(11) }), { message: 'pngOf: a 2 by 2 picture is 12 numbers, not 11' });
  assert.throws(() => pngOf({ width: 0, height: 2, rgb: new Uint8Array(0) }), { name: 'RangeError' });
});

test('a damaged PNG, or a file that is not one, is refused and not read as a picture', () => {
  const file = pngOf({ width: 4, height: 4, rgb: new Uint8Array(48).fill(200) });
  const damaged = Buffer.from(file);
  damaged[damaged.length - 20] ^= 0xff; // inside the picture's data
  assert.throws(() => readPng(damaged), /readPng: the "IDAT" part is damaged/);
  assert.throws(() => readPng(Buffer.from('not a picture at all')), { message: 'readPng: this is not a PNG file' });
  assert.throws(() => readPng(file.subarray(0, file.length - 12)), /readPng: the file ends before its last part/);
});
