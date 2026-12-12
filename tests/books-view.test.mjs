// Checks on the Books card as the script draws it: what a screen reader is told about its three views.
// Run with: node --test tests/
//
// There is no browser here. The page is stood in for by the few things js/books-view.js asks of one
// (making an element, filling it, naming it, listening to it), and the card is then read back as a
// screen reader would meet it: by role, by name and by state.

import assert from 'node:assert/strict';
import { test } from 'node:test';

/** One element of the stand-in page. */
class Part {
  constructor(tag) {
    this.tag = tag;
    this.parent = null;
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this.listeners = {};
    this.className = '';
    this.id = '';
    this.hidden = false;
    this.tabIndex = tag === 'button' ? 0 : -1;
  }

  get textContent() {
    return this.children.map((child) => (typeof child === 'string' ? child : child.textContent)).join('');
  }

  set textContent(text) {
    this.children = text === '' ? [] : [String(text)];
  }

  #take(parts) {
    for (const part of parts) if (part instanceof Part) part.parent = this;
    return parts;
  }

  append(...parts) {
    this.children.push(...this.#take(parts));
  }

  replaceChildren(...parts) {
    this.children = this.#take(parts);
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }

  addEventListener(type, heard) {
    (this.listeners[type] ??= []).push(heard);
  }

  get classList() {
    return { add: (name) => (this.className = `${this.className} ${name}`.trim()) };
  }

  get firstElementChild() {
    return this.children.find((child) => child instanceof Part) ?? null;
  }

  focus() {
    Part.focused = this;
  }

  // A table makes its own parts.
  #made(tag) {
    const part = new Part(tag);
    this.append(part);
    return part;
  }

  createTHead() {
    return this.#made('thead');
  }

  createTBody() {
    return this.#made('tbody');
  }

  createTFoot() {
    return this.#made('tfoot');
  }

  insertRow() {
    return this.#made('tr');
  }

  /** Every element inside this one, in the order it is read. */
  *within() {
    for (const child of this.children) {
      if (!(child instanceof Part)) continue;
      yield child;
      yield* child.within();
    }
  }

  /** Something happens to this element; it is heard here and then by each element it lies in. */
  send(type, about = {}) {
    const event = { type, target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...about };
    for (let at = this; at; at = at.parent) for (const heard of at.listeners[type] ?? []) heard(event);
    return event;
  }
}

globalThis.document = { createElement: (tag) => new Part(tag) };
// The card moves nothing when it is drawn here: the page asks for reduced motion.
globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
const { startBooks } = await import('../js/books-view.js');

/** The card, drawn afresh, with its tabs, its panel and the line a screen reader is told. */
function drawCard() {
  const stage = new Part('div');
  const status = new Part('p');
  const books = startBooks({ stage, status });
  const parts = [...stage.within()];
  const byRole = (role) => parts.filter((part) => part.attributes.role === role);
  const tabs = byRole('tab');
  const open = () => tabs.filter((tab) => tab.attributes['aria-selected'] === 'true');
  const panels = byRole('tabpanel');
  assert.equal(panels.length, 1, 'the card has one tab panel');
  return { books, stage, status, tabs, lists: byRole('tablist'), panel: panels[0], open };
}

test('the card\'s three views are tabs a screen reader can follow: one list of them, and one panel that every tab says it fills', () => {
  const { tabs, lists, panel, stage } = drawCard();
  assert.deepEqual(tabs.map((tab) => tab.textContent), ['Solvency', 'Profit & loss', 'Trial balance']);
  assert.equal(lists.length, 1, 'the tabs are in one list');
  assert.ok(tabs.every((tab) => tab.parent === lists[0]), 'each tab is a child of the list of tabs');
  // A panel is found from its tab by name, so each needs a name, and no two the same.
  assert.match(panel.id, /\S/, 'the panel has an id');
  for (const tab of tabs) {
    assert.match(tab.id, /\S/, `the "${tab.textContent}" tab has an id`);
    assert.equal(tab.attributes['aria-controls'], panel.id, `the "${tab.textContent}" tab says it fills the panel`);
  }
  const ids = [panel.id, ...tabs.map((tab) => tab.id)];
  assert.equal(new Set(ids).size, ids.length, `two of the card's parts have one id: ${ids.join(', ')}`);
  assert.equal([...stage.within()].filter((part) => ids.includes(part.id)).length, ids.length, 'an id is used once in the card');
});

test('the panel is named by the tab that is open, from the first drawing', () => {
  const { tabs, panel, open } = drawCard();
  assert.deepEqual(open(), [tabs[0]], 'the card opens on Solvency, and one tab is open');
  assert.equal(panel.attributes['aria-labelledby'], tabs[0].id);
  // The statement is in the panel: Solvency runs from the cash at the bank to what is safe to spend.
  assert.match(panel.textContent, /^Cleared bank cash.*Safe to spend/);
});

test('pressing a tab opens its view: it alone is selected and in the Tab order, the panel takes its name, and the reader is told', () => {
  const { tabs, panel, open, status } = drawCard();
  tabs[1].send('click');
  assert.deepEqual(open(), [tabs[1]]);
  assert.deepEqual(tabs.map((tab) => tab.tabIndex), [-1, 0, -1]);
  assert.equal(panel.attributes['aria-labelledby'], tabs[1].id);
  assert.equal(status.textContent, 'Profit & loss view.');
  assert.match(panel.textContent, /^Income/);
});

test('the arrow keys, Home and End move along the tabs, and the panel is named by each tab reached', () => {
  const { tabs, panel, open } = drawCard();
  const reach = (from, key, to) => {
    const event = tabs[from].send('keydown', { key });
    assert.equal(event.defaultPrevented, true, `${key} is the tabs' own key: the page does not scroll for it`);
    assert.deepEqual(open(), [tabs[to]], `${key} from "${tabs[from].textContent}" opens "${tabs[to].textContent}"`);
    assert.equal(panel.attributes['aria-labelledby'], tabs[to].id, `after ${key} the panel is named by "${tabs[to].textContent}"`);
    assert.equal(Part.focused, tabs[to], `after ${key} the keyboard is on "${tabs[to].textContent}"`);
  };
  reach(0, 'ArrowRight', 1);
  reach(1, 'ArrowRight', 2);
  reach(2, 'ArrowRight', 0); // round to the first
  reach(0, 'ArrowLeft', 2); // and back round to the last
  reach(2, 'Home', 0);
  reach(0, 'End', 2);
  // Any other key is left to the page.
  assert.equal(tabs[2].send('keydown', { key: 'a' }).defaultPrevented, false);
  assert.deepEqual(open(), [tabs[2]]);
});

test('a view opened from outside the card (the page\'s own link to it) names the panel too', () => {
  const { books, tabs, panel, open } = drawCard();
  books.setView('tb');
  assert.deepEqual(open(), [tabs[2]]);
  assert.equal(panel.attributes['aria-labelledby'], tabs[2].id);
  // The trial balance is a table, and it is in the panel.
  assert.deepEqual([...panel.within()].filter((part) => part.tag === 'th').map((part) => part.textContent), ['Account', 'Debit', 'Credit']);
});
