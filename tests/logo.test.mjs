// Checks on the logo: the letter outlines are sound, and every copy of the
// logo in the site is the current drawing.
// Run with: node --test tests/

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { CEE, LOGO, placeCee, placeLogo } from '../js/logo.js';
import { LOGO_BOX, PAGES_WITH_LOGO, TOUCH_ICON, faviconSvg, headerLogo, logoPath, logoSvg, placePath, stampHeader, touchIconPixels, touchIconPng } from '../tools/logo.mjs';
import { readPng } from '../tools/raster.mjs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

/** Every point named in a path made of M, L, H, V, Q and Z, as [x, y] pairs (H and V carry the other coordinate on). */
function pointsOf(d) {
  const points = [];
  let x = 0;
  let y = 0;
  for (const [, command, rest] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    assert.ok('MLHVQZ'.includes(command), `unexpected path command ${command}`);
    const numbers = rest.trim() === '' ? [] : rest.trim().split(/[\s,]+/).map(Number);
    assert.ok(numbers.every(Number.isFinite), `bad number in "${command}${rest}"`);
    if (command === 'H') for (const value of numbers) points.push([(x = value), y]);
    else if (command === 'V') for (const value of numbers) points.push([x, (y = value)]);
    else for (let i = 0; i < numbers.length; i += 2) points.push([(x = numbers[i]), (y = numbers[i + 1])]);
  }
  return points;
}
const boxOf = (points) => ({
  left: Math.min(...points.map(([x]) => x)),
  right: Math.max(...points.map(([x]) => x)),
  top: Math.min(...points.map(([, y]) => y)),
  bottom: Math.max(...points.map(([, y]) => y)),
});

test('the bold C is one closed outline, and its stated box is its real extent', () => {
  assert.ok(CEE.d.startsWith('M') && CEE.d.endsWith('Z'));
  assert.equal(CEE.d.match(/M/g).length, 1, 'the C should be a single outline');
  assert.deepEqual(boxOf(pointsOf(CEE.d)), { ...CEE.box });
});

test('placeCee centres the C where asked, at the height asked', () => {
  for (const [height, x, y] of [[100, 0, 0], [38, 32, 32], [0.9, -3, 7.5]]) {
    const { scale, dx, dy } = placeCee(height, x, y);
    const box = boxOf(pointsOf(CEE.d).map(([px, py]) => [px * scale + dx, py * scale + dy]));
    assert.ok(Math.abs(box.bottom - box.top - height) < 1e-9, 'height');
    assert.ok(Math.abs((box.left + box.right) / 2 - x) < 1e-9, 'centred across');
    assert.ok(Math.abs((box.top + box.bottom) / 2 - y) < 1e-9, 'centred up and down');
  }
  assert.throws(() => placeCee(0), RangeError);
  assert.throws(() => placeCee(Number.NaN), RangeError);
});

test('the full logo states how far it reaches from its middle, so that it can be set inside a circle', () => {
  assert.equal(LOGO.d, logoPath());
  assert.deepEqual({ ...LOGO.box }, { ...LOGO_BOX });
  const middle = [LOGO.box.width / 2, LOGO.box.height / 2];
  const far = Math.max(...pointsOf(LOGO.d).map(([x, y]) => Math.hypot(x - middle[0], y - middle[1])));
  assert.ok(far <= LOGO.reach, `a point lies ${far} from the middle, past the stated reach of ${LOGO.reach}`);
  assert.ok(LOGO.reach - far < 8, `the stated reach of ${LOGO.reach} is slack: nothing lies past ${far}`);
});

test('placeLogo sets the whole logo inside the circle asked for, with its middle on the circle\'s middle', () => {
  for (const [radius, x, y] of [[100, 0, 0], [215, 512, 512], [0.8, -3, 7.5]]) {
    const { scale, dx, dy } = placeLogo(radius, x, y);
    const placed = pointsOf(LOGO.d).map(([px, py]) => [px * scale + dx, py * scale + dy]);
    const far = Math.max(...placed.map(([px, py]) => Math.hypot(px - x, py - y)));
    assert.ok(far <= radius * (1 + 1e-9), `the logo reaches ${far}, outside a circle of ${radius}`);
    assert.ok(far > 0.99 * radius, `the logo only reaches ${far} in a circle of ${radius}`);
    const box = boxOf(placed);
    assert.ok(Math.abs((box.left + box.right) / 2 - x) < 0.004 * radius, 'centred across');
    assert.ok(Math.abs((box.top + box.bottom) / 2 - y) < 0.004 * radius, 'centred up and down');
  }
  assert.throws(() => placeLogo(0), RangeError);
  assert.throws(() => placeLogo(Number.NaN), RangeError);
});

test('placePath moves and scales every kind of step, and refuses a step it does not know', () => {
  assert.equal(placePath('M10 20L30 40H50V60Q70 80 90 100Z', 2, 1, -1), 'M21 39L61 79H101V119Q141 159 181 199Z');
  assert.equal(placePath('M-10 -20Z', 0.5, 0, 0), 'M-5 -10Z');
  assert.throws(() => placePath('M0 0C1 1 2 2 3 3Z', 1, 0, 0), /does not know/);
  assert.throws(() => placePath('M0 0l5 5Z', 1, 0, 0), /does not know/);
});

test('the full logo fills its box: the large C at the left, the two words stacked to its right', () => {
  const d = logoPath();
  const outlines = d.split(/(?=M)/);
  // C + a p i t a l + r a f t, with the counters of a, p, a, a and the dot of the i: 11 letters, 16 outlines.
  assert.equal(outlines.length, 16);
  const box = boxOf(pointsOf(d));
  assert.ok(box.left >= 0 && box.left <= 2, `left edge at ${box.left}`);
  assert.ok(box.top >= 0 && box.top <= 4, `top edge at ${box.top}`);
  assert.ok(box.right <= LOGO_BOX.width && box.right >= LOGO_BOX.width - 8, `right edge at ${box.right} of ${LOGO_BOX.width}`);
  assert.ok(box.bottom <= LOGO_BOX.height && box.bottom >= LOGO_BOX.height - 4, `bottom edge at ${box.bottom} of ${LOGO_BOX.height}`);

  // The large C is the first outline and the tallest thing in the logo: it spans both lines of letters.
  const cee = boxOf(pointsOf(outlines[0]));
  assert.ok(cee.bottom - cee.top > 0.97 * LOGO_BOX.height);
  // Nothing else starts until the C's opening: the words sit in its mouth, not on top of it.
  const words = boxOf(pointsOf(outlines.slice(1).join('')));
  assert.ok(words.left > cee.right, `the words start at ${words.left}, inside the C that ends at ${cee.right}`);
  assert.ok(words.left - cee.right < 0.03 * LOGO_BOX.width, 'the words have drifted away from the C');
});

test('every copy of the logo in the site is the current drawing', () => {
  assert.equal(read('img/logo.svg'), logoSvg(), 'img/logo.svg is stale: run node tools/make-logo.mjs');
  assert.equal(read('favicon.svg'), faviconSvg(), 'favicon.svg is stale: run node tools/make-logo.mjs');
  assert.ok(PAGES_WITH_LOGO.length >= 1);
  for (const page of PAGES_WITH_LOGO) {
    const html = read(page);
    assert.equal(stampHeader(html), html, `${page} carries an old logo: run node tools/make-logo.mjs`);
    assert.ok(html.includes(headerLogo()), `${page} does not carry the logo`);
  }
});

test('each logo file states its own size, in the proportions of its drawing', () => {
  // A drawing with a viewBox and no size opens at whatever size the program showing it falls back to.
  for (const [name, svg] of [['img/logo.svg', logoSvg()], ['favicon.svg', faviconSvg()]]) {
    const open = svg.match(/<svg[^>]*>/)[0];
    const size = (attribute) => Number(open.match(new RegExp(`\\s${attribute}="([\\d.]+)"`))?.[1]);
    const [, , boxWidth, boxHeight] = open.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    const width = size('width');
    const height = size('height');
    assert.ok(width > 0 && height > 0, `${name} does not state its width and height`);
    assert.ok(Math.abs(width / height - boxWidth / boxHeight) < 0.005, `${name} states ${width} by ${height}, not the shape of its drawing`);
  }
});

test('the logo files are plain drawings: no scripts, no links out, nothing loaded from elsewhere', () => {
  for (const svg of [logoSvg(), faviconSvg(), headerLogo()]) {
    assert.ok(!/<script|href=|url\(|<image|<foreignObject|\son\w+=/i.test(svg), 'the logo markup reaches outside itself');
  }
});

// ---------------------------------------------------------------------------
// The home-screen icon: the picture a phone shows for the site
// ---------------------------------------------------------------------------

/** The colour of one pixel of the icon, and the box of the pixels that are nearer paper than ink. */
function readIcon(rgb, size) {
  const at = (x, y) => [...rgb.subarray((y * size + x) * 3, (y * size + x) * 3 + 3)];
  const box = { left: size, right: -1, top: size, bottom: -1 };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (at(x, y)[0] < 128) continue; // red runs from 13 (ink) to 243 (paper): 128 is halfway
      box.left = Math.min(box.left, x);
      box.right = Math.max(box.right, x + 1);
      box.top = Math.min(box.top, y);
      box.bottom = Math.max(box.bottom, y + 1);
    }
  }
  return { at, box };
}

test('the home-screen icon in the site is the current drawing', () => {
  const file = readPng(readFileSync(new URL(`../${TOUCH_ICON.file}`, import.meta.url)));
  assert.equal(file.width, TOUCH_ICON.size);
  assert.equal(file.height, TOUCH_ICON.size);
  // Pixel for pixel, however the file was packed.
  assert.ok(Buffer.from(file.rgb).equals(Buffer.from(touchIconPixels())), `${TOUCH_ICON.file} is stale: run node tools/make-logo.mjs`);
  assert.deepEqual([...readPng(touchIconPng()).rgb], [...touchIconPixels()], 'the file the tool writes holds the pixels it drew');
});

test('the home-screen icon is the size a phone asks for, and a whole tile of the site\'s ink', () => {
  const { size } = TOUCH_ICON;
  assert.equal(size, 180, 'an iPhone asks for 180 pixels square');
  const rgb = touchIconPixels();
  assert.equal(rgb.length, size * size * 3);
  const { at } = readIcon(rgb, size);
  // A phone cuts the corners round itself, and shows black behind whatever a picture leaves clear.
  // So the tile has no round corners of its own (the browser-tab icon has), and the ink reaches all four.
  const ink = [0x0d, 0x23, 0x19]; // the page's ink (css/site.css)
  for (const [x, y] of [[0, 0], [size - 1, 0], [0, size - 1], [size - 1, size - 1], [size / 2, 0], [0, size / 2]]) {
    assert.deepEqual(at(x, y), ink, `the pixel at ${x}, ${y}`);
  }
  // Two colours and the shades between them where an edge crosses a pixel: nothing else.
  const paper = [0xf3, 0xf1, 0xe7]; // and its paper
  for (let pixel = 0; pixel < size * size; pixel += 1) {
    const share = (rgb[pixel * 3] - ink[0]) / (paper[0] - ink[0]);
    assert.ok(share >= 0 && share <= 1, `pixel ${pixel} is outside the two colours`);
    for (let colour = 1; colour < 3; colour += 1) {
      assert.ok(Math.abs(rgb[pixel * 3 + colour] - (ink[colour] + (paper[colour] - ink[colour]) * share)) <= 1.5, `pixel ${pixel} is off the line from ink to paper`);
    }
  }
});

test('the C on the home-screen icon is the browser-tab icon\'s, larger: the same place and the same share of its tile', () => {
  const { size } = TOUCH_ICON;
  const { box } = readIcon(touchIconPixels(), size);
  assert.ok(box.right > box.left && box.bottom > box.top, 'there is a C on the tile');
  // The browser-tab icon's C, read from its own file: a tile of 64.
  const tab = faviconSvg();
  const tile = Number(tab.match(/viewBox="0 0 (\d+) \1"/)[1]);
  const drawn = boxOf(pointsOf(tab.match(/<path[^>]* d="([^"]+)"/)[1]));
  const pixel = 1 / size; // an edge can land a pixel either side
  for (const side of ['left', 'right', 'top', 'bottom']) {
    assert.ok(Math.abs(box[side] / size - drawn[side] / tile) <= pixel, `the C's ${side} edge is at ${(box[side] / size).toFixed(4)} of the tile, and at ${(drawn[side] / tile).toFixed(4)} on the browser-tab icon`);
  }
  // In the middle, and clear of the corners a phone cuts off.
  assert.ok(Math.abs((box.left + box.right) / 2 - size / 2) <= 1, 'centred across');
  assert.ok(Math.abs((box.top + box.bottom) / 2 - size / 2) <= 1, 'centred up and down');
  for (const side of ['left', 'top']) assert.ok(box[side] >= size * 0.18, `the C's ${side} edge is clear of the tile's edge`);
  for (const side of ['right', 'bottom']) assert.ok(box[side] <= size * 0.82, `the C's ${side} edge is clear of the tile's edge`);
});
