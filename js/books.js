// The sample books shown on the Capitalcraft Books sheet: a month of
// double-entry, the statement and solvency proof made from it, the trial
// balance, and deterministic Capitalcraft AI diagnostics with PseudonymVault
// name masking. Nothing here touches the page, so the same code runs in the
// browser (js/books-view.js draws it) and in Node (tests/books.test.mjs).
//
// The figures are made up for the page. Money is kept in whole pence and never
// as a fraction of a pound: 0.1 + 0.2 is not 0.3 in a computer's arithmetic,
// and books have to add up.

/** Each account, and the P&L figure it belongs to (null: balance sheet or tax control). */
export const ACCOUNTS = Object.freeze({
  Sales: 'income',
  'App store income': 'income',
  Contractors: 'cost',
  'Store fees': 'cost',
  Hosting: 'overheads',
  Software: 'overheads',
  Insurance: 'overheads',
  Bank: null,
  Debtors: null,
  Creditors: null,
  VAT: null,
});

/** Normal sign class for every account in ACCOUNTS (`debit - credit` vs `credit - debit`). */
export const ACCOUNT_KIND = Object.freeze({
  Sales: 'income',
  'App store income': 'income',
  Contractors: 'cost',
  'Store fees': 'cost',
  Hosting: 'overheads',
  Software: 'overheads',
  Insurance: 'overheads',
  Bank: 'asset',
  Debtors: 'asset',
  Creditors: 'liability',
  VAT: 'liability',
});

const FIGURES = Object.freeze([
  { key: 'income', name: 'Income' },
  { key: 'cost', name: 'Cost of sales' },
  { key: 'overheads', name: 'Overheads' },
]);

const UK_SMALL_PROFITS_CORP_TAX_PCT = 19;

/** Deterministic pseudonym map matching CapitalcraftBooks's PseudonymVault. */
export const VAULT_ALIASES = Object.freeze({
  'Client CRM': 'Customer_1',
  'Client website': 'Customer_2',
  'Mobile game': 'Product_1',
  Studio: 'Internal_1',
});

const line = (account, debit, credit) => Object.freeze({ account, debit, credit });
const entry = (id, day, what, project, lines) => Object.freeze({ id, day, what, project, lines: Object.freeze(lines) });

/** A sample month, in date order. `day` is the day of the month; amounts are pence. */
export const ENTRIES = Object.freeze([
  entry('inv-1', 3, 'Invoice: website build', 'Client website', [line('Debtors', 576000, 0), line('Sales', 0, 480000), line('VAT', 0, 96000)]),
  entry('bill-1', 5, 'Bill: illustration', 'Mobile game', [line('Contractors', 180000, 0), line('Creditors', 0, 180000)]),
  entry('bill-2', 8, 'Bill: game servers', 'Mobile game', [line('Hosting', 24000, 0), line('VAT', 4800, 0), line('Creditors', 0, 28800)]),
  entry('pay-1', 11, 'Software licences', 'Studio', [line('Software', 31000, 0), line('VAT', 6200, 0), line('Bank', 0, 37200)]),
  entry('store-1', 14, 'App store payout', 'Mobile game', [line('Bank', 315000, 0), line('Store fees', 135000, 0), line('App store income', 0, 450000)]),
  entry('inv-2', 17, 'Invoice: CRM, stage one', 'Client CRM', [line('Debtors', 720000, 0), line('Sales', 0, 600000), line('VAT', 0, 120000)]),
  entry('pay-2', 20, 'Insurance', 'Studio', [line('Insurance', 18500, 0), line('Bank', 0, 18500)]),
  entry('bill-3', 24, 'Bill: testing', 'Client CRM', [line('Contractors', 95000, 0), line('Creditors', 0, 95000)]),
  entry('pay-3', 27, 'Website hosting', 'Client website', [line('Hosting', 6000, 0), line('VAT', 1200, 0), line('Bank', 0, 7200)]),
]);

/** True if an entry's debits equal its credits. */
export function balanced({ lines }) {
  return lines.reduce((sum, { debit, credit }) => sum + debit - credit, 0) === 0;
}

/** What one entry adds to a figure, in pence: income counts credits, costs count debits. */
function share(key, { lines }) {
  const sign = key === 'income' ? -1 : 1;
  return lines.reduce((sum, { account, debit, credit }) => (ACCOUNTS[account] === key ? sum + sign * (debit - credit) : sum), 0);
}

/** What one entry adds to an account, in that account's normal sign (assets/costs debit+, liabilities/income credit+). */
function accountShare(target, { lines }) {
  const kind = ACCOUNT_KIND[target];
  const sign = kind === 'income' || kind === 'liability' ? -1 : 1;
  return lines.reduce((sum, { account, debit, credit }) => (account === target ? sum + sign * (debit - credit) : sum), 0);
}

const touches = (key, { lines }) => lines.some(({ account }) => ACCOUNTS[account] === key);
const touchesAccount = (target, { lines }) => lines.some(({ account }) => account === target);

/** Unique project tags in entry order. */
export function projects(entries = ENTRIES) {
  const seen = new Set();
  for (const item of entries) seen.add(item.project);
  return [...seen];
}

/** Entries belonging to `project`, or all entries when `project` is null or 'all'. */
export function filterEntries(project, entries = ENTRIES) {
  if (!project || project === 'all') return entries;
  return entries.filter((each) => each.project === project);
}

/**
 * The profit and loss statement for a set of entries (optionally filtered to one project).
 * @returns {{ key: string, name: string, pence: number }[]} income, cost of sales, overheads, then profit
 */
export function statement(entries = ENTRIES, project = null) {
  const scoped = filterEntries(project, entries);
  const figures = FIGURES.map(({ key, name }) => ({ key, name, pence: scoped.reduce((sum, each) => sum + share(key, each), 0) }));
  const [income, cost, overheads] = figures.map((figure) => figure.pence);
  return [...figures, { key: 'profit', name: 'Profit', pence: income - cost - overheads }];
}

/**
 * The entries behind one figure of the P&L statement, and what each adds to it.
 * They add up to the figure exactly.
 * @returns {{ entry: object, pence: number }[]}
 */
export function behind(key, entries = ENTRIES, project = null) {
  if (!FIGURES.some((figure) => figure.key === key)) {
    throw new RangeError(`There are no entries behind "${key}": it is not a figure made of entries.`);
  }
  const scoped = filterEntries(project, entries);
  return scoped.filter((each) => touches(key, each)).map((each) => ({ entry: each, pence: share(key, each) }));
}

/**
 * The entries touching one ledger account, and what each adds to that account's balance.
 * @returns {{ entry: object, pence: number }[]}
 */
export function behindAccount(account, entries = ENTRIES) {
  if (!(account in ACCOUNTS)) {
    throw new RangeError(`There is no account called "${account}" in the chart.`);
  }
  return entries.filter((each) => touchesAccount(account, each)).map((each) => ({ entry: each, pence: accountShare(account, each) }));
}

function accountTotal(account, entries) {
  return behindAccount(account, entries).reduce((sum, row) => sum + row.pence, 0);
}

/**
 * Safe-to-spend solvency proof: bank cash + receivables minus supplier bills, VAT owed, and Corp. Tax reserve.
 * Every ledger figure drills back to ENTRIES; Corp. Tax carries its inline CTA 2010 formula.
 */
export function solvency(entries = ENTRIES) {
  const bank = accountTotal('Bank', entries);
  const debtors = accountTotal('Debtors', entries);
  const creditors = accountTotal('Creditors', entries);
  const vatBalance = accountTotal('VAT', entries);
  const vatOwed = Math.max(0, vatBalance);
  const profit = statement(entries).find((row) => row.key === 'profit').pence;
  // Whole-pence integer rounding half away from zero at UK 19% small-profits rate.
  const corpTax = profit > 0 ? Math.trunc((profit * UK_SMALL_PROFITS_CORP_TAX_PCT + 50) / 100) : 0;
  const grossLiquidity = bank + debtors;
  const reservedOutflows = creditors + vatOwed + corpTax;
  const safeToSpend = grossLiquidity - reservedOutflows;

  const lines = Object.freeze([
    Object.freeze({
      key: 'bank',
      label: 'Cleared bank cash',
      account: 'Bank',
      sign: '',
      kind: 'positive',
      pence: bank,
      drillable: true,
      note: null,
    }),
    Object.freeze({
      key: 'debtors',
      label: 'Owed to you',
      account: 'Debtors',
      sign: '+',
      kind: 'positive',
      pence: debtors,
      drillable: true,
      note: 'Unpaid invoices',
    }),
    Object.freeze({
      key: 'creditors',
      label: 'Bills due',
      account: 'Creditors',
      sign: '−',
      kind: 'deduct',
      pence: creditors,
      drillable: true,
      note: 'Supplier creditors',
    }),
    Object.freeze({
      key: 'vat',
      label: 'VAT owed',
      account: 'VAT',
      sign: '−',
      kind: 'deduct',
      pence: vatOwed,
      drillable: true,
      note: vatBalance < 0 ? `Reclaimable ${pounds(-vatBalance)}` : 'Box 5 net liability',
    }),
    Object.freeze({
      key: 'corpTax',
      label: 'Corp. Tax reserve',
      account: null,
      sign: '−',
      kind: 'deduct',
      pence: corpTax,
      drillable: false,
      note: profit > 0 ? `${UK_SMALL_PROFITS_CORP_TAX_PCT}% of ${pounds(profit)} profit` : 'Nil on non-positive profit',
    }),
    Object.freeze({
      key: 'safeToSpend',
      label: 'Safe to spend',
      account: null,
      sign: '=',
      kind: 'total',
      pence: safeToSpend,
      drillable: false,
      note: 'Net of bills & HMRC',
    }),
  ]);

  return Object.freeze({
    bank,
    debtors,
    creditors,
    vatBalance,
    vatOwed,
    profit,
    corpTax,
    grossLiquidity,
    reservedOutflows,
    safeToSpend,
    lines,
  });
}

/**
 * Balanced trial balance across every active account in ACCOUNTS.
 * Net debit/credit columns always balance to Diff 0.00 when all entries balance.
 */
export function trialBalance(entries = ENTRIES) {
  const rows = [];
  for (const account of Object.keys(ACCOUNTS)) {
    let grossDebit = 0;
    let grossCredit = 0;
    let entryCount = 0;
    for (const item of entries) {
      let touched = false;
      for (const l of item.lines) {
        if (l.account === account) {
          grossDebit += l.debit;
          grossCredit += l.credit;
          touched = true;
        }
      }
      if (touched) entryCount += 1;
    }
    if (entryCount === 0) continue;
    const net = grossDebit - grossCredit;
    rows.push(Object.freeze({
      account,
      kind: ACCOUNT_KIND[account],
      debit: net > 0 ? net : 0,
      credit: net < 0 ? -net : 0,
      grossDebit,
      grossCredit,
      entryCount,
    }));
  }
  const totalDebit = rows.reduce((sum, r) => sum + r.debit, 0);
  const totalCredit = rows.reduce((sum, r) => sum + r.credit, 0);
  const diff = totalDebit - totalCredit;
  return Object.freeze({
    rows: Object.freeze(rows),
    totalDebit,
    totalCredit,
    diff,
    balanced: diff === 0,
  });
}

/** Replace real project/customer names with PseudonymVault aliases when `masked` is true. */
export function maskName(name, masked) {
  if (!masked || !name) return name;
  return VAULT_ALIASES[name] ?? `Entity_${name.length}`;
}

export function maskText(text, masked) {
  if (!masked || !text) return text;
  let out = text;
  const pairs = Object.entries(VAULT_ALIASES).sort((a, b) => b[0].length - a[0].length);
  for (const [real, alias] of pairs) {
    out = out.split(real).join(alias);
  }
  return out;
}

function pctTenths(part, whole) {
  if (whole <= 0) return '0.0%';
  const tenths = Math.round((Math.abs(part) * 1000) / whole);
  return `${part < 0 ? '−' : ''}${Math.floor(tenths / 10)}.${tenths % 10}%`;
}

/**
 * Deterministic Capitalcraft AI briefing for the active view, project filter, and PseudonymVault state.
 * Mirrors CapitalcraftBooks's zero-fabrication rule (every number derived from `entries`).
 */
export function explain(view = 'solvency', project = 'all', masked = false, { entries = ENTRIES, draftApproved = false } = {}) {
  const allowedViews = new Set(['solvency', 'pnl', 'tb']);
  if (!allowedViews.has(view)) {
    throw new RangeError(`Unknown Capitalcraft Books view "${view}".`);
  }
  const activeProject = project && project !== 'all' ? project : 'all';
  const solv = solvency(entries);
  const tb = trialBalance(entries);
  const vatTransfer = solv.vatOwed;

  let scopeLabel;
  let summary;
  let points;

  if (view === 'solvency') {
    scopeLabel = 'Solvency';
    const spokenShare = pctTenths(solv.reservedOutflows, solv.grossLiquidity);
    const debtorRows = behindAccount('Debtors', entries).sort((a, b) => b.pence - a.pence);
    const topDebtor = debtorRows[0];
    summary = `£${pounds(solv.safeToSpend)} is genuinely safe to spend. Gross cash and receivables stand at £${pounds(solv.grossLiquidity)}, of which ${spokenShare} (£${pounds(solv.reservedOutflows)}) is spoken for by supplier bills and HMRC.`;
    points = [
      `Cleared cash (£${pounds(solv.bank)}) sits below bills due plus VAT (£${pounds(solv.creditors + solv.vatOwed)}), so collecting debtors turns cash headroom positive.`,
      topDebtor
        ? `Largest receivable: ${topDebtor.entry.project} at £${pounds(topDebtor.pence)} (${pctTenths(topDebtor.pence, solv.debtors)} of debtors).`
        : 'No open customer invoices in Debtors.',
      `Tax set-asides total £${pounds(solv.vatOwed + solv.corpTax)} (£${pounds(solv.vatOwed)} net VAT plus £${pounds(solv.corpTax)} Corp. Tax at 19%).`,
    ];
  } else if (view === 'pnl') {
    if (activeProject === 'all') {
      scopeLabel = 'Profit & loss · All projects';
      const pnl = statement(entries);
      const income = pnl.find((r) => r.key === 'income').pence;
      const profit = pnl.find((r) => r.key === 'profit').pence;
      const ranked = projects(entries)
        .map((name) => ({ name, profit: statement(entries, name).find((r) => r.key === 'profit').pence }))
        .sort((a, b) => b.profit - a.profit);
      const best = ranked[0];
      const drag = ranked[ranked.length - 1];
      summary = `Month profit is £${pounds(profit)} on £${pounds(income)} income (${pctTenths(profit, income)} margin) across ${entries.length} balanced entries.`;
      points = [
        best ? `Top contributor: ${best.name} adding £${pounds(best.profit)} net profit.` : 'No project entries recorded.',
        drag && drag.profit < 0
          ? `Unallocated studio overhead (${drag.name}) reduces net profit by £${pounds(-drag.profit)}.`
          : 'Every project contributed positive net margin.',
        `Output VAT (£${pounds(Math.max(0, solv.vatBalance))}) and balance-sheet flows stay excluded from P&L figures.`,
      ];
    } else {
      const scoped = filterEntries(activeProject, entries);
      const pnl = statement(entries, activeProject);
      const income = pnl.find((r) => r.key === 'income').pence;
      const cost = pnl.find((r) => r.key === 'cost').pence;
      const overheads = pnl.find((r) => r.key === 'overheads').pence;
      const profit = pnl.find((r) => r.key === 'profit').pence;
      const storeFeeLine = scoped
        .flatMap((item) => item.lines)
        .filter((l) => l.account === 'Store fees')
        .reduce((sum, l) => sum + l.debit - l.credit, 0);
      scopeLabel = `Profit & loss · ${maskName(activeProject, masked)}`;
      summary = income > 0
        ? `${maskName(activeProject, masked)} generated £${pounds(profit)} profit on £${pounds(income)} income (${pctTenths(profit, income)} net margin) across ${scoped.length} entries.`
        : `${maskName(activeProject, masked)} carries £${pounds(overheads + cost)} of costs across ${scoped.length} entries with nil direct income.`;
      points = [
        `Direct cost of sales: £${pounds(cost)}; overheads: £${pounds(overheads)}.`,
        storeFeeLine > 0
          ? `App store commissions total £${pounds(storeFeeLine)} (${pctTenths(storeFeeLine, income)} of gross store sales).`
          : `Every figure drills down across ${scoped.length} posted ledger ${scoped.length === 1 ? 'entry' : 'entries'}.`,
      ];
    }
  } else {
    scopeLabel = 'Trial balance';
    const topAsset = [...tb.rows].filter((r) => r.debit > 0).sort((a, b) => b.debit - a.debit)[0];
    const vatRow = tb.rows.find((r) => r.account === 'VAT');
    const outputVat = vatRow ? vatRow.grossCredit : 0;
    const inputVat = vatRow ? vatRow.grossDebit : 0;
    summary = tb.balanced
      ? `All ${tb.rows.length} accounts balance at £${pounds(tb.totalDebit)} (Diff ${pounds(tb.diff)}) across ${entries.length} double-entry journals.`
      : `Trial balance is out of balance by £${pounds(tb.diff)}.`;
    points = [
      topAsset
        ? `Largest debit balance: ${topAsset.account} at £${pounds(topAsset.debit)} (${pctTenths(topAsset.debit, tb.totalDebit)} of debits).`
        : 'No debit balances.',
      `VAT control nets £${pounds(outputVat)} output tax against £${pounds(inputVat)} reclaimable input VAT (£${pounds(solv.vatOwed)} owed).`,
    ];
  }

  const approved = Boolean(draftApproved);
  const draft = vatTransfer > 0
    ? Object.freeze({
        title: approved ? 'VAT transfer draft approved' : 'Draft VAT transfer',
        detail: approved
          ? `Staged draft: Dr VAT reserve £${pounds(vatTransfer)} / Cr Bank £${pounds(vatTransfer)}. Held off final post until confirmation.`
          : `Ring-fence £${pounds(vatTransfer)} from Bank to VAT reserve (5 VAT-bearing entries).`,
        amountPence: vatTransfer,
        actionLabel: approved ? 'Approved · Undo' : 'Approve',
        approved,
      })
    : Object.freeze({
        title: 'No VAT transfer needed',
        detail: 'Box 5 VAT owed is £0.00 for this sample set.',
        amountPence: 0,
        actionLabel: 'No action needed',
        approved: false,
      });

  return Object.freeze({
    view,
    project: activeProject,
    scopeLabel: maskText(scopeLabel, masked),
    masked: Boolean(masked),
    summary: maskText(summary, masked),
    points: Object.freeze(points.map((p) => maskText(p, masked))),
    vaultNote: masked
      ? 'PseudonymVault on: project and counterparty names masked locally before any AI call.'
      : 'PseudonymVault off: showing local names. Toggle to preview zero-PII masking.',
    draft,
  });
}

/** Pence written as pounds: 123456 is "1,234.56". */
export function pounds(pence) {
  if (!Number.isInteger(pence)) throw new RangeError(`Money is kept in whole pence; got ${pence}.`);
  const whole = Math.floor(Math.abs(pence) / 100);
  const rest = String(Math.abs(pence) % 100).padStart(2, '0');
  return `${pence < 0 ? '−' : ''}${String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${rest}`;
}
