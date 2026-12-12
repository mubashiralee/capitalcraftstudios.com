// Checks on how a figure is cut up so that its zeros can be set plain, and on how it is put on the page.
// Run with: node --test tests/

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { setFigure, zeroParts } from '../js/figures.js';

// The two things setFigure asks of a page: making an element, and filling one.
globalThis.document = {
  createElement(tag) {
    return { tag, className: '', textContent: '' };
  },
};
const holder = (held = []) => ({
  children: held,
  replaceChildren(...parts) {
    this.children = parts;
  },
});
const ZERO = { tag: 'span', className: 'zero', textContent: '0' };

function testDice(seed = 1) {
  let state = seed >>> 0;
  return (sides) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * sides);
  };
}

test('worked examples: each zero of a figure stands alone, and what lies between the zeros stays in one piece', () => {
  assert.deepEqual(zeroParts('12,960.00'), ['12,96', '0', '.', '0', '0']);
  assert.deepEqual(zeroParts('8,428.05'), ['8,428.', '0', '5']);
  assert.deepEqual(zeroParts('10,000'), ['1', '0', ',', '0', '0', '0']);
  assert.deepEqual(zeroParts('Diff 0.00'), ['Diff ', '0', '.', '0', '0']);
  assert.deepEqual(zeroParts('0'), ['0']);
  // A figure with no zero in it is one piece, and nothing at all is no pieces.
  assert.deepEqual(zeroParts('1,976.95'), ['1,976.95']);
  assert.deepEqual(zeroParts(''), []);
});

test('cutting a figure up loses nothing: the pieces, in order, are the figure', () => {
  const dice = testDice(7);
  for (let round = 0; round < 400; round += 1) {
    const pence = dice(3) === 0 ? dice(100) : dice(2_000_000_00);
    const text = `${Math.floor(pence / 100).toLocaleString('en-GB')}.${String(pence % 100).padStart(2, '0')}`;
    const parts = zeroParts(text);
    assert.equal(parts.join(''), text);
    parts.forEach((part, index) => {
      assert.ok(part.length > 0, `${text}: an empty piece`);
      assert.ok(part === '0' || !part.includes('0'), `${text}: the piece "${part}" holds a zero and something else`);
      if (index > 0 && part !== '0') assert.equal(parts[index - 1], '0', `${text}: "${parts[index - 1]}" and "${part}" should be one piece`);
    });
    assert.equal(parts.filter((part) => part === '0').length, [...text].filter((letter) => letter === '0').length, `${text}: a zero was lost or made`);
  }
});

test('only text can be cut up: a number has to be written out first, and the error says what it was given', () => {
  const refusal = (given) => ({ name: 'TypeError', message: `a figure is cut up as text, not as ${given}` });
  assert.throws(() => zeroParts(1200), refusal('number'));
  assert.throws(() => zeroParts(undefined), refusal('undefined'));
  assert.throws(() => zeroParts(null), refusal('null'));
  assert.throws(() => zeroParts(['12,960.00']), refusal('object'));
});

test('a figure goes on the page as text, with each zero in a span of its own (class "zero"), in place of what was there', () => {
  const el = holder(['what was there']);
  setFigure(el, '12,960.00');
  assert.deepEqual(el.children, ['12,96', ZERO, '.', ZERO, ZERO]);
  assert.notEqual(el.children[3], el.children[4], 'two zeros side by side are two spans, not one span in two places');
  // Read back as text, it is the figure: nothing is added for a screen reader or a copy to trip on.
  assert.equal(el.children.map((part) => (typeof part === 'string' ? part : part.textContent)).join(''), '12,960.00');
  // A figure with no zero in it is plain text, and an empty one empties the element (an empty cell of a table).
  setFigure(el, '1,976.95');
  assert.deepEqual(el.children, ['1,976.95']);
  setFigure(el, '');
  assert.deepEqual(el.children, []);
});

test('a figure that is not text is refused before the element is touched', () => {
  const el = holder(['what was there']);
  assert.throws(() => setFigure(el, 1200), { name: 'TypeError', message: 'a figure is cut up as text, not as number' });
  assert.deepEqual(el.children, ['what was there']);
});
