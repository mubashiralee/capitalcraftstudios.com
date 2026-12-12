// The sample books shown on the CapitalCraft Books sheet (js/books.js): a
// month of double-entry in whole pence, the statement made from it, and the
// way from any figure down to the entries behind it.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  ACCOUNTS,
  ACCOUNT_KIND,
  ENTRIES,
  VAULT_ALIASES,
  balanced,
  behind,
  behindAccount,
  explain,
  filterEntries,
  maskName,
  maskText,
  pounds,
  projects,
  solvency,
  statement,
  trialBalance,
} from '../js/books.js';
import { zeroParts } from '../js/figures.js';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const booksScript = readFileSync(new URL('../js/books.js', import.meta.url), 'utf8');
const booksViewScript = readFileSync(new URL('../js/books-view.js', import.meta.url), 'utf8');
const figure = (lines, key) => lines.find((line) => line.key === key).pence;

test('the statement the page comes with (before any script runs) shows the same figures as the sample books, set as the script sets them', () => {
  // A figure's zeros are each in a span of their own, so that they can be set plain (js/figures.js).
  // The page's own figures are written that way by hand; anything else inside a figure fails here.
  const set = (text) => zeroParts(text).map((part) => (part === '0' ? '<span class="zero">0</span>' : part)).join('');
  const shown = [...page.matchAll(/data-figure="([a-z]+)">(.*?)<\/span><\/div>/g)].map(([, key, inner]) => [key, inner]);
  assert.deepEqual(shown, statement().map((line) => [line.key, set(pounds(line.pence))]));
});

test('every sample entry is proper double entry: whole pence, one side to a line, and debits equal to credits', () => {
  assert.ok(ENTRIES.length >= 8);
  assert.equal(new Set(ENTRIES.map((entry) => entry.id)).size, ENTRIES.length, 'two entries share an id');
  for (const entry of ENTRIES) {
    assert.ok(entry.lines.length >= 2, `${entry.what}: an entry has at least two lines`);
    for (const line of entry.lines) {
      assert.ok(line.account in ACCOUNTS, `${entry.what}: there is no account called "${line.account}"`);
      assert.ok(Number.isInteger(line.debit) && Number.isInteger(line.credit), `${entry.what}: ${line.account} is not in whole pence`);
      assert.ok(line.debit >= 0 && line.credit >= 0, `${entry.what}: ${line.account} has a negative side`);
      assert.ok((line.debit > 0) !== (line.credit > 0), `${entry.what}: ${line.account} must have exactly one side`);
    }
    assert.ok(balanced(entry), `${entry.what} does not balance`);
    assert.ok(entry.project.length > 0, `${entry.what} is not tagged to a project`);
    assert.ok(Number.isInteger(entry.day) && entry.day >= 1 && entry.day <= 30, `${entry.what}: day ${entry.day}`);
  }
  assert.deepEqual(ENTRIES.map((entry) => entry.day), [...ENTRIES.map((entry) => entry.day)].sort((a, b) => a - b), 'the entries are in date order');
});

test('an entry whose sides differ by a penny does not balance', () => {
  const entry = { lines: [{ account: 'Hosting', debit: 12000, credit: 0 }, { account: 'Bank', debit: 0, credit: 11999 }] };
  assert.equal(balanced(entry), false);
  entry.lines[1].credit = 12000;
  assert.equal(balanced(entry), true);
});

test('the statement, worked by hand from the sample entries', () => {
  const lines = statement();
  assert.deepEqual(lines.map((line) => line.key), ['income', 'cost', 'overheads', 'profit']);
  assert.deepEqual(lines.map((line) => line.name), ['Income', 'Cost of sales', 'Overheads', 'Profit']);
  // Income: invoices of 4,800.00 and 6,000.00 before VAT, and 4,500.00 from the app stores.
  assert.equal(figure(lines, 'income'), 1530000);
  // Cost of sales: store fees 1,350.00, contractors 1,800.00 and 950.00.
  assert.equal(figure(lines, 'cost'), 410000);
  // Overheads: hosting 240.00 and 60.00, software 310.00, insurance 185.00.
  assert.equal(figure(lines, 'overheads'), 79500);
  assert.equal(figure(lines, 'profit'), 1530000 - 410000 - 79500);
});

test('VAT, the bank and what is owed never reach the statement', () => {
  const entries = [
    { id: 'a', day: 1, what: 'A bill with VAT', project: 'Studio', lines: [
      { account: 'Software', debit: 10000, credit: 0 },
      { account: 'VAT', debit: 2000, credit: 0 },
      { account: 'Creditors', debit: 0, credit: 12000 },
    ] },
    { id: 'b', day: 2, what: 'Paying it', project: 'Studio', lines: [
      { account: 'Creditors', debit: 12000, credit: 0 },
      { account: 'Bank', debit: 0, credit: 12000 },
    ] },
  ];
  const lines = statement(entries);
  assert.equal(figure(lines, 'income'), 0);
  assert.equal(figure(lines, 'overheads'), 10000);
  assert.equal(figure(lines, 'profit'), -10000);
  assert.deepEqual(behind('overheads', entries).map((row) => row.entry.id), ['a'], 'paying a bill is not a second cost');
});

test('every figure on the statement is the sum of the entries behind it, to the penny', () => {
  const lines = statement();
  for (const key of ['income', 'cost', 'overheads']) {
    const rows = behind(key);
    assert.ok(rows.length >= 2, `${key}: ${rows.length} entries behind it`);
    assert.equal(rows.reduce((sum, row) => sum + row.pence, 0), figure(lines, key), key);
    for (const row of rows) {
      assert.ok(ENTRIES.includes(row.entry));
      assert.ok(row.pence !== 0, `${row.entry.what} adds nothing to ${key}`);
    }
  }
  // Between them the three figures use every entry that touches income or a cost, once each.
  const used = ['income', 'cost', 'overheads'].flatMap((key) => behind(key).map((row) => `${key}/${row.entry.id}`));
  assert.equal(new Set(used).size, used.length);
});

test('one entry can stand behind two figures: an app store payout is income, and its fee is a cost', () => {
  const payout = ENTRIES.find((entry) => entry.lines.some((line) => line.account === 'Store fees'));
  assert.equal(behind('income').find((row) => row.entry === payout).pence, 450000);
  assert.equal(behind('cost').find((row) => row.entry === payout).pence, 135000);
});

test('a refund takes away from the figure it stands behind', () => {
  const entries = [
    { id: 'sale', day: 3, what: 'An invoice', project: 'A', lines: [{ account: 'Debtors', debit: 50000, credit: 0 }, { account: 'Sales', debit: 0, credit: 50000 }] },
    { id: 'refund', day: 9, what: 'A credit note', project: 'A', lines: [{ account: 'Sales', debit: 12000, credit: 0 }, { account: 'Debtors', debit: 0, credit: 12000 }] },
  ];
  assert.equal(figure(statement(entries), 'income'), 38000);
  assert.deepEqual(behind('income', entries).map((row) => row.pence), [50000, -12000]);
});

test('profit has no entries of its own, and a figure that does not exist is refused', () => {
  assert.throws(() => behind('profit'), RangeError);
  assert.throws(() => behind('turnover'), RangeError);
});

test('pence are written as pounds, with commas, two places and a true minus sign', () => {
  assert.equal(pounds(0), '0.00');
  assert.equal(pounds(5), '0.05');
  assert.equal(pounds(79500), '795.00');
  assert.equal(pounds(1530000), '15,300.00');
  assert.equal(pounds(123456789), '1,234,567.89');
  assert.equal(pounds(-1250), '−12.50');
  assert.equal(pounds(-5), '−0.05');
  assert.throws(() => pounds(12.5), RangeError, 'half a penny');
  assert.throws(() => pounds(Number.NaN), RangeError);
});

test('every chart account has an explicit normal-side classification', () => {
  assert.deepEqual(Object.keys(ACCOUNT_KIND).sort(), Object.keys(ACCOUNTS).sort());
});

test('solvency computes Safe-to-Spend net of bills, VAT, and 19% Corp. Tax with every ledger line tying to entries', () => {
  const solv = solvency();
  assert.equal(solv.bank, 252100);
  assert.equal(solv.debtors, 1296000);
  assert.equal(solv.creditors, 303800);
  assert.equal(solv.vatOwed, 203800);
  assert.equal(solv.profit, 1040500);
  assert.equal(solv.corpTax, 197695);
  assert.equal(solv.grossLiquidity, 1548100);
  assert.equal(solv.reservedOutflows, 705295);
  assert.equal(solv.safeToSpend, 842805);
  assert.equal(solv.grossLiquidity - solv.reservedOutflows, solv.safeToSpend);

  for (const item of solv.lines) {
    if (item.drillable) {
      const rows = behindAccount(item.account);
      assert.ok(rows.length >= 2, `${item.account} has entries behind it`);
      assert.equal(rows.reduce((sum, r) => sum + r.pence, 0), item.pence, `${item.account} ties to entries`);
    }
  }
  assert.throws(() => behindAccount('Nonexistent'), RangeError);
});

test('solvency handles reclaimable VAT and zero/negative profit safely', () => {
  const lossEntries = [
    {
      id: 'loss-1',
      day: 4,
      what: 'Software bill with input VAT',
      project: 'Studio',
      lines: [
        { account: 'Software', debit: 100000, credit: 0 },
        { account: 'VAT', debit: 20000, credit: 0 },
        { account: 'Creditors', debit: 0, credit: 120000 },
      ],
    },
  ];
  const solv = solvency(lossEntries);
  assert.equal(solv.vatBalance, -20000);
  assert.equal(solv.vatOwed, 0);
  assert.equal(solv.profit, -100000);
  assert.equal(solv.corpTax, 0);
  assert.equal(solv.safeToSpend, -120000);
});

test('trial balance balances exactly across all 11 accounts with Diff 0.00', () => {
  const tb = trialBalance();
  assert.equal(tb.rows.length, 11);
  assert.equal(tb.totalDebit, 2037600);
  assert.equal(tb.totalCredit, 2037600);
  assert.equal(tb.diff, 0);
  assert.equal(tb.balanced, true);

  for (const row of tb.rows) {
    const entriesTotal = behindAccount(row.account).reduce((sum, each) => sum + each.pence, 0);
    const signedFromTb = ACCOUNT_KIND[row.account] === 'income' || ACCOUNT_KIND[row.account] === 'liability'
      ? row.credit - row.debit
      : row.debit - row.credit;
    assert.equal(signedFromTb, entriesTotal, `${row.account} TB net equals behindAccount total`);
  }

  const broken = [{ id: 'bad', day: 1, what: 'Unbalanced', project: 'Studio', lines: [{ account: 'Bank', debit: 100, credit: 0 }] }];
  const badTb = trialBalance(broken);
  assert.equal(badTb.balanced, false);
  assert.equal(badTb.diff, 100);
});

test('project filtering slices P&L and behind() exactly and sums back to the whole statement', () => {
  const names = projects();
  assert.deepEqual(names, ['Client website', 'Mobile game', 'Studio', 'Client CRM']);
  assert.equal(filterEntries('all').length, ENTRIES.length);

  const whole = statement();
  for (const figKey of ['income', 'cost', 'overheads', 'profit']) {
    let projectSum = 0;
    for (const name of names) {
      const scopedStmt = statement(ENTRIES, name);
      const figVal = figure(scopedStmt, figKey);
      projectSum += figVal;
      if (figKey !== 'profit') {
        const behindSum = behind(figKey, ENTRIES, name).reduce((sum, r) => sum + r.pence, 0);
        assert.equal(behindSum, figVal, `${name} ${figKey} behind() ties to statement`);
      }
    }
    assert.equal(projectSum, figure(whole, figKey), `projects sum to ${figKey}`);
  }
});

test('Capitalcraft AI explain() derives figures from entries, masks names via PseudonymVault, and stages draft approval', () => {
  for (const view of ['solvency', 'pnl', 'tb']) {
    const unmasked = explain(view, 'all', false);
    assert.ok(unmasked.summary.length > 20);
    assert.ok(unmasked.points.length >= 2);
    assert.equal(unmasked.draft.amountPence, 203800);
    assert.equal(unmasked.draft.approved, false);
    assert.equal(unmasked.draft.actionLabel, 'Approve');

    const masked = explain(view, 'all', true);
    for (const realName of Object.keys(VAULT_ALIASES)) {
      assert.ok(!masked.scopeLabel.includes(realName), `${view} scopeLabel leaks ${realName}`);
      assert.ok(!masked.summary.includes(realName), `${view} summary leaks ${realName}`);
      for (const point of masked.points) {
        assert.ok(!point.includes(realName), `${view} point leaks ${realName}`);
      }
    }
  }

  const crmMasked = explain('pnl', 'Client CRM', true);
  assert.match(crmMasked.scopeLabel, /Customer_1/);
  assert.match(crmMasked.summary, /Customer_1/);
  assert.equal(maskName('Client CRM', true), 'Customer_1');
  assert.equal(maskText('Check Client CRM and Client website', true), 'Check Customer_1 and Customer_2');

  const approved = explain('solvency', 'all', false, { draftApproved: true });
  assert.equal(approved.draft.approved, true);
  assert.equal(approved.draft.actionLabel, 'Approved · Undo');
  assert.match(approved.draft.detail, /2,038\.00/);

  assert.throws(() => explain('unknown', 'all', false), RangeError);
});

test('books.js and books-view.js stay pure/CSP-safe with no inline style strings or external fetches', () => {
  assert.doesNotMatch(booksScript, /\b(?:document|window|fetch|XMLHttpRequest)\b/);
  assert.doesNotMatch(booksViewScript, /\b(?:eval|Function|fetch|XMLHttpRequest)\b/);
  assert.doesNotMatch(booksViewScript, /\.style\.cssText|setAttribute\(\s*['"]style['"]/);
});
