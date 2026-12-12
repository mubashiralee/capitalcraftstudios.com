// Writes the logo into every place that carries it:
//   img/logo.svg           the full logo, as a file of its own
//   favicon.svg            the bold C alone, for the browser tab
//   apple-touch-icon.png   the bold C on a whole tile, for a phone's home screen
//   the header of each page listed in tools/logo.mjs
// Run it after changing the logo:  node tools/make-logo.mjs
import { readFileSync, writeFileSync } from 'node:fs';

import { PAGES_WITH_LOGO, TOUCH_ICON, faviconSvg, logoSvg, stampHeader, touchIconPixels, touchIconPng } from './logo.mjs';
import { readPng } from './raster.mjs';

const site = new URL('../', import.meta.url);
const write = (path, text) => {
  const file = new URL(path, site);
  let before = null;
  try {
    before = readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error; // a missing file is simply written; anything else is a real fault
  }
  if (before === text) {
    console.log(`unchanged  ${path}`);
    return;
  }
  writeFileSync(file, text);
  console.log(`${before === null ? 'created  ' : 'updated  '}  ${path}`);
};

/** The pixels of the picture already there; nothing if there is none, or it cannot be read as one of ours. */
const pixelsOf = (path) => {
  let file;
  try {
    file = readFileSync(new URL(path, site));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error; // as above
    return { had: false, rgb: null };
  }
  try {
    return { had: true, rgb: readPng(file).rgb };
  } catch (error) {
    console.log(`${path} is being written again: ${error.message}`);
    return { had: true, rgb: null };
  }
};
// A picture is current when its pixels are, however the file was packed.
const writePicture = (path, pixels, file) => {
  const before = pixelsOf(path);
  if (before.rgb && Buffer.from(before.rgb).equals(Buffer.from(pixels))) {
    console.log(`unchanged  ${path}`);
    return;
  }
  writeFileSync(new URL(path, site), file);
  console.log(`${before.had ? 'updated  ' : 'created  '}  ${path}`);
};

write('img/logo.svg', logoSvg());
write('favicon.svg', faviconSvg());
writePicture(TOUCH_ICON.file, touchIconPixels(), touchIconPng());
for (const page of PAGES_WITH_LOGO) write(page, stampHeader(readFileSync(new URL(page, site), 'utf8')));
