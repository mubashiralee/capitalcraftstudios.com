// Figures that line up in a column, with a plain zero.
//
// The page's typeface draws numerals of one width only as "tabular" figures,
// and its tabular zero has a slash through it. The font carries no feature to
// turn the slash off. A slashed zero belongs in a serial number, where it must
// not be read as the letter O. In a ledger or a count it reads as a mistake.
//
// So a figure is set in tabular numerals, and each of its zeros is set in the
// typeface's ordinary numeral, drawn in to the width of a tabular one
// (css/site.css, ".zero"). A zero stays a plain piece of the line of text: the
// figure reads as one number to a screen reader, and copies as one.

/**
 * Cut a figure up so that each zero can be set on its own.
 * @param {string} text  the figure as it is written, such as "12,960.00"
 * @returns {string[]} its pieces, in order: every "0" alone, and each run of anything else whole
 */
export function zeroParts(text) {
  if (typeof text !== 'string') throw new TypeError(`a figure is cut up as text, not as ${text === null ? 'null' : typeof text}`);
  // Split on each zero and keep the zeros; the empty pieces between two neighbours are dropped.
  return text.split(/(0)/).filter((part) => part !== '');
}

/**
 * Fill an element with a figure, each zero in a span of its own (class "zero").
 * @param {Element} el    what to fill; whatever it held is replaced
 * @param {string} text   the figure as it is written
 */
export function setFigure(el, text) {
  el.replaceChildren(
    ...zeroParts(text).map((part) => {
      if (part !== '0') return part;
      const zero = document.createElement('span');
      zero.className = 'zero';
      zero.textContent = part;
      return zero;
    }),
  );
}
