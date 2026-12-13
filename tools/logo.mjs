// Writes the CapitalCraft logo ("Shared C") out as files and page headers.
//
// The drawing itself lives in js/logo.js, because the page draws it too (on
// the seal's stone). This file wraps that drawing as markup, and as the one
// picture a phone asks for. It only works things out: tools/make-logo.mjs
// writes the results to img/logo.svg, favicon.svg, apple-touch-icon.png and
// the header of each page, and tests/logo.test.mjs fails if any of those
// copies falls behind.

import { CEE, LOGO_BOX, logoPath, placeCee, placePath } from '../js/logo.js';
import { coverOf, outlinesOf, pngOf } from './raster.mjs';

export { LOGO_BOX, logoPath, placePath };

/** The pages whose header carries the logo, relative to the site folder. */
export const PAGES_WITH_LOGO = Object.freeze(['index.html', 'money-tycoon/privacy-policy/index.html', 'money-tycoon/terms-of-service/index.html']);

// The page's own ink and paper (css/site.css): green-black on cotton.
const INK = '#0d2319';
const PAPER = '#f3f1e7';

/** The logo as it sits in a page header: it takes the colour of the text around it. */
export function headerLogo() {
  return (
    `<svg class="brand__logo" viewBox="0 0 ${LOGO_BOX.width} ${LOGO_BOX.height}" aria-hidden="true" focusable="false">` +
    `<path d="${logoPath()}"/></svg>`
  );
}

/** Put the current logo into a page's header. Throws if the page has no place for it. */
export function stampHeader(html) {
  const place = /<svg class="brand__logo"[\s\S]*?<\/svg>/g;
  const found = html.match(place);
  if (!found || found.length !== 1) {
    throw new Error(`expected one <svg class="brand__logo"> in the page, found ${found ? found.length : 0}`);
  }
  return html.replace(place, headerLogo());
}

/**
 * The logo as a file of its own: ink on nothing, to place on any pale ground.
 * It states a size (a tenth of its box) so that a program showing the bare file has one to use.
 */
export function logoSvg() {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${LOGO_BOX.width / 10}" height="${LOGO_BOX.height / 10}" ` +
    `viewBox="0 0 ${LOGO_BOX.width} ${LOGO_BOX.height}" role="img" aria-label="CapitalCraft">\n` +
    '  <title>CapitalCraft</title>\n' +
    `  <path fill="${INK}" d="${logoPath()}"/>\n` +
    '</svg>\n'
  );
}

/** The bold C on a tile: the tile's side, and how tall the C stands on it. */
const TILE = Object.freeze({ side: 64, cee: 35 });

/** The browser-tab icon: the bold C alone, on a tile of the site's ink. */
export function faviconSvg() {
  const { side, cee } = TILE;
  const { scale, dx, dy } = placeCee(cee, side / 2, side / 2);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" viewBox="0 0 ${side} ${side}">\n` +
    `  <rect width="${side}" height="${side}" rx="14" fill="${INK}"/>\n` +
    `  <path fill="${PAPER}" d="${placePath(CEE.d, scale, dx, dy, 2)}"/>\n` +
    '</svg>\n'
  );
}

/**
 * The home-screen icon: what a phone shows for the site when it is kept on the home screen or among
 * the browser's favourites. A phone asks for it by this name at the top of the site, and takes a
 * PNG only, 180 pixels square on an iPhone.
 */
export const TOUCH_ICON = Object.freeze({ file: 'apple-touch-icon.png', size: 180 });

/** A colour written "#rrggbb" as its three numbers. */
const shades = (colour) => [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));

/**
 * The home-screen icon's pixels: the browser-tab icon's C, in the same place on its tile, on a
 * tile of the site's ink that runs to all four corners. A phone cuts the corners round itself, and
 * shows black behind whatever a picture leaves clear.
 * @returns {Uint8Array} red, green and blue for each pixel, row by row
 */
export function touchIconPixels() {
  const { size } = TOUCH_ICON;
  const { scale, dx, dy } = placeCee((TILE.cee / TILE.side) * size, size / 2, size / 2);
  const cover = coverOf(outlinesOf(placePath(CEE.d, scale, dx, dy, 4)), size, size);
  const ink = shades(INK);
  const paper = shades(PAPER);
  const rgb = new Uint8Array(size * size * 3);
  cover.forEach((share, pixel) => {
    for (let colour = 0; colour < 3; colour += 1) rgb[pixel * 3 + colour] = Math.round(ink[colour] + (paper[colour] - ink[colour]) * share);
  });
  return rgb;
}

/** The home-screen icon as the file a phone fetches. */
export function touchIconPng() {
  return pngOf({ width: TOUCH_ICON.size, height: TOUCH_ICON.size, rgb: touchIconPixels() });
}
