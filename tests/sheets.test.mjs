// Checks on the stack of sheets as the script runs it: which sheets are hidden while Tab is pressed.
// Run with: node --test tests/
//
// There is no browser here. The page is stood in for by the few things js/sheets.js asks of one
// (sheets with a height, a dock, a window that scrolls, a frame to wait for). Where each sheet lies
// is worked out by the real arithmetic (js/stack.js), and what is read back is what the stylesheet
// goes by: a sheet that carries "data-covered" is hidden, and the browser passes over its controls.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';

const WINDOW = 800; // how tall the stand-in window is
const LIP = 28; // how far a docked sheet stands above the window (the stylesheet's "--lip")

/** One element of the stand-in page. A search within it turns up what it was given for that search. */
class Part {
  constructor({ height = 0, finds = {} } = {}) {
    this.offsetTop = 0;
    this.offsetHeight = height;
    this.finds = finds;
    this.attributes = new Set();
    this.dataset = {};
    this.style = { setProperty() {}, removeProperty() {} };
    this.classList = { add() {} };
  }

  querySelector(selector) {
    return this.finds[selector] ?? null;
  }

  querySelectorAll(selector) {
    return this.finds[selector] ?? [];
  }

  setAttribute(name) {
    this.attributes.add(name);
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }

  hasAttribute(name) {
    return this.attributes.has(name);
  }

  toggleAttribute(name, on) {
    if (on) this.attributes.add(name);
    else this.attributes.delete(name);
  }

  cloneNode() {
    return new Part();
  }

  getBoundingClientRect() {
    return { top: 0, height: 0 };
  }

  append() {}

  after() {}

  addEventListener() {}

  dispatchEvent() {}
}

const heard = {}; // what the page listens for, on the window and on the document, by name
const frames = []; // what the page has asked to run on the next frame
const listen = (type, run) => (heard[type] ??= []).push(run);

globalThis.window = globalThis;
globalThis.innerHeight = WINDOW;
globalThis.scrollY = 0;
globalThis.addEventListener = listen;
globalThis.location = { hash: '' };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.getComputedStyle = () => ({ borderTopLeftRadius: `${LIP}px`, getPropertyValue: () => '' });
globalThis.requestAnimationFrame = (run) => frames.push(run);
globalThis.ResizeObserver = class {
  observe() {}
};
globalThis.MutationObserver = class {
  observe() {}
};
globalThis.document = {
  body: new Part(),
  fonts: { ready: new Promise(() => {}) }, // the typeface is already here: nothing more arrives
  createElement: () => new Part(),
  createElementNS: () => new Part(),
  addEventListener: listen,
};
const { startSheets } = await import('../js/sheets.js');

/** Scroll the stand-in page, and let the frame the stack asks for go by. */
function scrollTo(y) {
  globalThis.scrollY = y;
  for (const run of heard.scroll) run();
  for (const run of frames.splice(0)) run();
}

/** A page of four sheets, scrolled to its foot: the last sheet is in front and the others lie under it. */
function atTheFoot() {
  for (const type of Object.keys(heard)) delete heard[type];
  frames.length = 0;
  globalThis.scrollY = 0;
  // The first sheet is as tall as the window. Each of the others stands a lip taller (css/site.css, ".has-stack .sheet").
  const sheets = [WINDOW, WINDOW + LIP, WINDOW + LIP, WINDOW + LIP].map((height) => new Part({ height }));
  const tall = sheets.reduce((sum, sheet) => sum + sheet.offsetHeight, 0);
  document.documentElement = Object.assign(new Part(), { scrollHeight: tall });
  const list = new Part(); // with no chapter names in it: the dock's light is not what is checked here
  const rail = new Part({ finds: { '.dock__list': list } });
  const dock = new Part({ finds: { '[data-dock-rail]': rail } });
  startSheets({ main: new Part({ finds: { ':scope > .sheet': sheets } }), top: new Part({ finds: { '[data-dock]': dock } }) });
  scrollTo(tall - WINDOW);

  const hidden = () => sheets.map((sheet) => sheet.hasAttribute('data-covered'));
  assert.deepEqual(hidden(), [true, true, true, false], 'at the foot of the page every sheet but the last is out of sight, and hidden');
  /** A key goes down: Tab, unless told otherwise, with whichever other keys are held. */
  const press = (keys) => {
    const event = { type: 'keydown', key: 'Tab', shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, defaultPrevented: false, ...keys };
    for (const run of heard.keydown) run(event);
  };
  return { hidden, press };
}

/** Press a key at the foot of the page: which sheets are hidden while it is down, and a moment after. */
async function pressAtTheFoot(keys) {
  const page = atTheFoot();
  page.press(keys);
  const whileDown = page.hidden();
  await wait(5); // no focus lands anywhere on the stand-in page, so the stack settles by itself a moment later
  return { whileDown, after: page.hidden() };
}

test('Shift+Tab from the last sheet finds no sheet hidden, so the browser can reach the control before it, and the hiding goes back afterwards', async () => {
  const { whileDown, after } = await pressAtTheFoot({ shiftKey: true });
  assert.deepEqual(whileDown, [false, false, false, false], 'a sheet was still hidden while the key was down');
  assert.deepEqual(after, [true, true, true, false], 'the hiding did not go back once the key press was over');
});

test('Option+Shift+Tab does the same: it is how Safari goes back through links and buttons, unless it is told to use Tab alone', async () => {
  // As Safari comes, Tab alone stops only at text fields and menus, and Option+Tab stops at every
  // link and button. A stack that looked for Shift+Tab without Option left its sheets hidden for
  // those readers, and the focus went from the last sheet straight to the header.
  const { whileDown, after } = await pressAtTheFoot({ shiftKey: true, altKey: true });
  assert.deepEqual(whileDown, [false, false, false, false], 'a sheet was still hidden while the key was down');
  assert.deepEqual(after, [true, true, true, false], 'the hiding did not go back once the key press was over');
});

test('a key press that takes no focus back through the page leaves the hiding as it is', () => {
  const others = {
    Tab: {},
    'Control+Shift+Tab': { shiftKey: true, ctrlKey: true }, // the browser's own tabs
    'Command+Shift+Tab': { shiftKey: true, metaKey: true },
    'Shift+Enter': { key: 'Enter', shiftKey: true },
    'a Shift+Tab that something on the page has already answered': { shiftKey: true, defaultPrevented: true },
  };
  for (const [name, keys] of Object.entries(others)) {
    const page = atTheFoot();
    page.press(keys);
    assert.deepEqual(page.hidden(), [true, true, true, false], `${name} lifted the hiding`);
  }
});
