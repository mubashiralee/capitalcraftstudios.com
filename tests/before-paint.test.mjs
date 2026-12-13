// Checks on what a page does before it paints (js/before-paint.js): which light it opens in, and
// the colour it gives the browser's own bars.
// Run with: node --test tests/
//
// The script is run here as a browser runs it, as a plain script with a page to act on. The page is
// stood in for by the few things the script asks of one.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const beforePaint = new vm.Script(readFileSync(new URL('../js/before-paint.js', import.meta.url), 'utf8'), { filename: 'js/before-paint.js' });

/** The one thing the scripts ask the page to find: the tag that colours the browser's bars. */
function barOf(page) {
  return (selector) => {
    assert.equal(selector, 'meta[name="theme-color"]', 'the stand-in page can find one thing only');
    return page.bar;
  };
}

/** A tag whose colour can be read back, starting with a colour that is neither light's. */
const tag = () => ({
  content: '#123456',
  setAttribute(name, value) {
    assert.equal(name, 'content');
    this.content = String(value);
  },
});

/**
 * Open a page and run the script on it.
 * @param {object} visit
 * @param {'uv' | 'daylight' | string | null} [visit.saved]  the light kept from an earlier visit, if any
 * @param {boolean} [visit.dark]     the reader's system is set to dark
 * @param {boolean} [visit.blocked]  the browser refuses to open its storage
 * @param {boolean} [visit.hasBar]   the page carries the tag that colours the browser's bars
 */
function open({ saved = null, dark = false, blocked = false, hasBar = true } = {}) {
  const attributes = { 'data-theme': 'daylight' };
  const classes = new Set(['no-js']);
  const page = { bar: hasBar ? tag() : null };
  const root = {
    setAttribute: (name, value) => (attributes[name] = String(value)),
    getAttribute: (name) => attributes[name] ?? null,
    classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) },
  };
  beforePaint.runInNewContext({
    document: { documentElement: root, querySelector: barOf(page) },
    localStorage: {
      getItem(key) {
        if (blocked) throw new Error('The operation is insecure.');
        return key === 'cc-light' ? saved : null;
      },
    },
    window: { matchMedia: (query) => ({ matches: query === '(prefers-color-scheme: dark)' && dark }) },
    history: { scrollRestoration: 'auto', state: null, replaceState() {} },
    performance: { getEntriesByType: () => [{ type: 'navigate' }] },
    location: { hash: '', pathname: '/', search: '' },
  });
  return { light: attributes['data-theme'], bar: page.bar?.content, classes: [...classes] };
}

/** The colour the lamp gives the browser's bars in each light, once the page's scripts have arrived. */
async function lampColours() {
  globalThis.matchMedia = () => ({ matches: true, addEventListener() {} }); // js/motion.js asks, on arrival
  const { startLamp } = await import('../js/lamp.js');
  const colours = {};
  for (const light of ['daylight', 'uv']) {
    const page = { bar: tag() };
    globalThis.document = { documentElement: { dataset: { theme: light } }, querySelector: barOf(page) };
    startLamp({ buttons: [] });
    colours[light] = page.bar.content;
  }
  return colours;
}
const LAMP = await lampColours();

test('the lamp gives the browser\'s bars a colour of their own in each light', () => {
  for (const light of ['daylight', 'uv']) assert.match(LAMP[light], /^#[0-9a-f]{6}$/, `in ${light}`);
  assert.notEqual(LAMP.daylight, LAMP.uv);
});

test('before the page paints, the browser\'s bars already have the colour of the light the page opens in', () => {
  // Each visit, and the light it opens in.
  const visits = [
    [{ saved: 'uv' }, 'uv', 'UV kept from an earlier visit'],
    [{ saved: 'uv', dark: false }, 'uv', 'UV kept, on a system set to light'],
    [{ saved: 'daylight', dark: true }, 'daylight', 'daylight kept, on a system set to dark'],
    [{ dark: true }, 'uv', 'nothing kept, on a system set to dark'],
    [{ dark: false }, 'daylight', 'nothing kept, on a system set to light'],
    [{ saved: 'candlelight', dark: true }, 'uv', 'something kept that is not a light, on a system set to dark'],
    [{ blocked: true, dark: true }, 'uv', 'storage refused, on a system set to dark'],
    [{ blocked: true }, 'daylight', 'storage refused, on a system set to light'],
  ];
  for (const [visit, light, told] of visits) {
    const page = open(visit);
    assert.equal(page.light, light, `${told}: the light`);
    // The same colour the lamp sets a moment later, so the bars never change colour as the page arrives.
    assert.equal(page.bar, LAMP[light], `${told}: the colour of the bars`);
  }
});

test('the bars are the colour of the paper in each light, and every page asks for the daylight paper before its scripts run', () => {
  // The paper is decided in the stylesheet: the root's --paper, and the root's again in UV light.
  const sheet = readFileSync(new URL('../css/site.css', import.meta.url), 'utf8');
  const paperIn = (selector) => {
    const start = sheet.indexOf(`${selector} {`);
    assert.ok(start >= 0, `the stylesheet has no ${selector} block`);
    const block = sheet.slice(start, sheet.indexOf('}', start));
    return block.match(/--paper:\s*(#[0-9a-f]{6});/)?.[1];
  };
  const paper = { daylight: paperIn(':root'), uv: paperIn(':root[data-theme="uv"]') };
  assert.deepEqual(LAMP, paper, 'the lamp gives the bars the colour of the paper');

  for (const name of ['index.html', '404.html', 'money-tycoon/privacy-policy/index.html', 'money-tycoon/terms-of-service/index.html']) {
    const page = readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
    const asked = page.match(/<meta name="theme-color" content="(#[0-9a-f]{6})">/)?.[1];
    assert.equal(asked, paper.daylight, `${name} asks for a bar of another colour`);
  }
});

test('a page with no such tag opens in its light all the same', () => {
  const page = open({ dark: true, hasBar: false });
  assert.equal(page.light, 'uv');
  assert.deepEqual(page.classes, ['js'], 'and is marked as having its scripts');
});
