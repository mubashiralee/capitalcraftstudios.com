// The Capitalcraft Books card: a broadsheet ledger specimen with Solvency,
// Profit & loss (project-filterable), Trial balance, 3-level provenance
// drill-down, and deterministic Capitalcraft AI diagnostics with
// PseudonymVault masking and staged draft approval.

import {
  ENTRIES,
  behind,
  behindAccount,
  explain,
  pounds,
  projects,
  solvency,
  statement,
  trialBalance,
} from './books.js';
import { setFigure } from './figures.js';
import { reduceMotion } from './motion.js';

const MONTH = 'Nov';
const VIEWS = [
  { id: 'solvency', label: 'Solvency' },
  { id: 'pnl', label: 'Profit & loss' },
  { id: 'tb', label: 'Trial balance' },
];

/** The id of the element the three views are drawn in: the tabs' panel. */
const PANEL = 'bk-panel';

const make = (tag, className, text) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
};

/** An element that holds a figure of money: numerals of one width, with plain zeros (js/figures.js). */
const money = (tag, className, figure) => {
  const el = make(tag, className);
  setFigure(el, figure);
  return el;
};

/** A ledger row: optional sign/content on the left, tabular figure on the right. */
function row(parts, figure, onPress, { rowMod = '', figureMod = '' } = {}) {
  const el = make(onPress ? 'button' : 'div', rowMod ? `bk__row ${rowMod}` : 'bk__row');
  if (onPress) {
    el.type = 'button';
    el.addEventListener('click', onPress);
  }
  for (const part of parts) el.append(part);
  el.append(money('span', figureMod ? `bk__figure ${figureMod}` : 'bk__figure', figure));
  return el;
}

/**
 * @param {{ stage: HTMLElement, status: HTMLElement }} parts
 *   `stage` is emptied and drawn into; `status` is told, for screen readers,
 *   what has just been opened or toggled.
 */
export function startBooks({ stage, status }) {
  const projectList = projects();
  let view = 'solvency'; // 'solvency' | 'pnl' | 'tb'
  let project = 'all';
  let path = []; // [] | ['pnl', key] | ['pnl', key, id] | ['account', acct] | ['account', acct, id]
  let aiOpen = false;
  let masked = false;
  let draftApproved = false;

  const card = make('div', 'bk__card');

  const modes = make('div', 'bk__modes');
  modes.setAttribute('role', 'tablist');
  modes.setAttribute('aria-label', 'Books view');
  const tabEls = VIEWS.map(({ id, label }) => {
    const tab = make('button', 'bk__tab', label);
    tab.type = 'button';
    tab.id = `bk-tab-${id}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', PANEL);
    tab.dataset.bkView = id;
    tab.addEventListener('click', () => switchView(id));
    modes.append(tab);
    return tab;
  });
  modes.addEventListener('keydown', (event) => {
    const idx = VIEWS.findIndex((each) => each.id === view);
    if (idx < 0) return;
    let nextIdx = -1;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % VIEWS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + VIEWS.length) % VIEWS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = VIEWS.length - 1;
    if (nextIdx < 0) return;
    event.preventDefault();
    switchView(VIEWS[nextIdx].id);
    tabEls[nextIdx].focus({ preventScroll: true });
  });

  const crumbs = make('nav', 'bk__crumbs');
  crumbs.setAttribute('aria-label', 'Where you are in the books');
  const bar = make('div', 'bk__bar');
  bar.append(crumbs, make('p', 'bk__sample', 'Sample books · GBP'));

  const filters = make('div', 'bk__filters');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', 'Filter by project');
  const filterOptions = [{ id: 'all', label: 'All projects' }, ...projectList.map((name) => ({ id: name, label: name }))];
  const filterEls = filterOptions.map(({ id, label }) => {
    const btn = make('button', 'bk__filter', label);
    btn.type = 'button';
    btn.dataset.bkProject = id;
    btn.addEventListener('click', () => {
      if (project === id) return;
      project = id;
      draw({ announce: `${label} selected.` });
    });
    filters.append(btn);
    return btn;
  });

  // The statement is the tabs' panel: each tab says it fills it, and it is named by the tab that is open.
  const body = make('div', 'bk__level');
  body.id = PANEL;
  body.setAttribute('role', 'tabpanel');

  const aiBar = make('div', 'bk__ai-bar');
  const aiToggle = make('button', 'bk__ai-btn');
  aiToggle.type = 'button';
  aiToggle.dataset.bkAiToggle = '';
  aiToggle.append(make('span', 'bk__ai-dot'), make('span', '', 'Ask AI'));
  aiToggle.firstElementChild.setAttribute('aria-hidden', 'true');
  aiToggle.addEventListener('click', () => {
    aiOpen = !aiOpen;
    drawAi();
    status.textContent = aiOpen ? 'Capitalcraft AI analysis opened.' : 'Capitalcraft AI analysis closed.';
  });

  // A switch: the name stays put, and the knob (with aria-pressed) says whether it is on.
  const vaultBtn = make('button', 'bk__vault-btn');
  vaultBtn.type = 'button';
  vaultBtn.dataset.bkVault = '';
  const vaultKnob = make('span', 'bk__switch');
  vaultKnob.setAttribute('aria-hidden', 'true');
  vaultBtn.append(make('span', '', 'PseudonymVault'), vaultKnob);
  vaultBtn.addEventListener('click', () => {
    masked = !masked;
    if (masked && !aiOpen) aiOpen = true;
    drawAi();
    status.textContent = masked
      ? 'PseudonymVault enabled: project and counterparty names masked.'
      : 'PseudonymVault disabled: showing local names.';
  });
  aiBar.append(aiToggle, vaultBtn);

  const aiPanel = make('div', 'bk__ai-panel');
  const aiHead = make('div', 'bk__ai-head');
  const aiTitle = make('p', 'bk__ai-title', 'Capitalcraft AI');
  const aiScope = make('p', 'bk__ai-scope');
  aiHead.append(aiTitle, aiScope);
  const aiSummary = make('p', 'bk__ai-summary');
  const aiPoints = make('ul', 'bk__ai-points');

  const draftEl = make('div', 'bk__draft');
  const draftCopy = make('div', 'bk__draft-copy');
  const draftTitle = make('p', 'bk__draft-title');
  const draftDetail = make('p', 'bk__draft-detail');
  draftCopy.append(draftTitle, draftDetail);
  const draftBtn = make('button', 'bk__draft-btn');
  draftBtn.type = 'button';
  draftBtn.dataset.bkDraftApprove = '';
  draftBtn.addEventListener('click', () => {
    draftApproved = !draftApproved;
    drawAi();
    status.textContent = draftApproved
      ? 'VAT transfer draft approved and staged for final review.'
      : 'VAT transfer draft returned to pending approval.';
  });
  draftEl.append(draftCopy, draftBtn);
  aiPanel.append(aiHead, aiSummary, aiPoints, draftEl);

  card.append(modes, bar, filters, body, aiBar, aiPanel);
  stage.replaceChildren(card);
  stage.classList.add('is-live');

  function animateTransition(deeper) {
    if (reduceMotion.matches) return;
    body.animate(
      [{ opacity: 0, transform: `translateX(${deeper ? 18 : -18}px)` }, { opacity: 1, transform: 'none' }],
      { duration: 240, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    );
  }

  function switchView(nextView) {
    if (view === nextView && path.length === 0) return;
    view = nextView;
    path = [];
    const label = VIEWS.find((v) => v.id === view).label;
    draw({ announce: `${label} view.` });
    animateTransition(false);
  }

  function go(next, { focus = true } = {}) {
    const deeper = next.length > path.length;
    path = next;
    draw();
    animateTransition(deeper);
    if (focus) (body.querySelector('button') ?? crumbs.querySelector('button:last-of-type'))?.focus({ preventScroll: true });
  }

  function crumb(text, to) {
    if (!to) {
      const here = make('span', 'bk__crumb', text);
      here.setAttribute('aria-current', 'page');
      return here;
    }
    const back = make('button', 'bk__crumb', text);
    back.type = 'button';
    back.addEventListener('click', () => go(to));
    return back;
  }

  function renderEntry(chosen) {
    const table = make('table', 'bk__entry');
    const head = table.createTHead().insertRow();
    for (const name of ['Account', 'Debit', 'Credit']) head.append(make('th', '', name));
    const tbody = table.createTBody();
    for (const { account, debit, credit } of chosen.lines) {
      const tr = tbody.insertRow();
      tr.append(make('td', '', account), money('td', '', debit ? pounds(debit) : ''), money('td', '', credit ? pounds(credit) : ''));
    }
    const foot = table.createTFoot().insertRow();
    const total = chosen.lines.reduce((sum, each) => sum + each.debit, 0);
    foot.append(make('td', '', 'Balanced'), money('td', '', pounds(total)), money('td', '', pounds(total)));
    const meta = make('p', 'bk__meta');
    meta.append(make('span', '', `${chosen.day} ${MONTH}`), make('span', 'bk__tag', chosen.project));
    body.replaceChildren(meta, table);
    return total;
  }

  function renderEntriesList(rows, totalPence, nextPrefix) {
    body.replaceChildren(
      ...rows.map(({ entry, pence }) =>
        row(
          [make('span', 'bk__day', `${entry.day} ${MONTH}`), make('span', 'bk__what', entry.what), make('span', 'bk__tag', entry.project)],
          pounds(pence),
          () => go([...nextPrefix, entry.id]),
        ),
      ),
      row([make('span', 'bk__what bk__what--total', `${rows.length} ${rows.length === 1 ? 'entry' : 'entries'}`)], pounds(totalPence), null, {
        rowMod: 'bk__row--total',
        figureMod: 'bk__figure--total',
      }),
    );
  }

  function drawAi() {
    aiToggle.setAttribute('aria-expanded', String(aiOpen));
    vaultBtn.setAttribute('aria-pressed', String(masked));
    aiPanel.hidden = !aiOpen;
    if (!aiOpen) return;

    const info = explain(view, project, masked, { draftApproved });
    aiScope.textContent = masked ? `Looking at: ${info.scopeLabel} · Masked` : `Looking at: ${info.scopeLabel}`;
    aiSummary.textContent = info.summary;
    aiPoints.replaceChildren(...info.points.map((point) => make('li', '', point)));
    draftEl.dataset.approved = String(info.draft.approved);
    draftTitle.textContent = info.draft.title;
    draftDetail.textContent = info.draft.detail;
    draftBtn.textContent = info.draft.actionLabel;
    draftBtn.setAttribute('aria-pressed', String(info.draft.approved));
    draftBtn.disabled = info.draft.amountPence <= 0;
  }

  function draw({ announce = '' } = {}) {
    tabEls.forEach((tab) => {
      const selected = tab.dataset.bkView === view;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected) body.setAttribute('aria-labelledby', tab.id);
    });

    filters.hidden = !(view === 'pnl' && path.length === 0);
    filterEls.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.bkProject === project));
    });

    const rootName = VIEWS.find((v) => v.id === view).label;
    const [kind, target, entryId] = path;
    const chosen = entryId ? ENTRIES.find((entry) => entry.id === entryId) : null;

    if (kind === 'pnl') {
      const pnlLines = statement(ENTRIES, project);
      const fig = pnlLines.find((each) => each.key === target);
      const rows = behind(target, ENTRIES, project);
      crumbs.replaceChildren(crumb(rootName, []));
      crumbs.append(crumb(fig.name, chosen ? ['pnl', target] : null));
      if (chosen) {
        crumbs.append(crumb(chosen.what, null));
        const total = renderEntry(chosen);
        status.textContent = `${chosen.what}, ${chosen.day} ${MONTH}: ${chosen.lines.length} lines, balanced at ${pounds(total)}.`;
      } else {
        renderEntriesList(rows, fig.pence, ['pnl', target]);
        status.textContent = `${fig.name}: ${rows.length} entries, ${pounds(fig.pence)} in all.`;
      }
      body.dataset.depth = chosen ? '2' : '1';
    } else if (kind === 'account') {
      const rows = behindAccount(target, ENTRIES);
      const total = rows.reduce((sum, r) => sum + r.pence, 0);
      const solvLine = view === 'solvency' ? solvency().lines.find((l) => l.account === target) : null;
      const groupLabel = solvLine ? solvLine.label : target;
      crumbs.replaceChildren(crumb(rootName, []));
      crumbs.append(crumb(groupLabel, chosen ? ['account', target] : null));
      if (chosen) {
        crumbs.append(crumb(chosen.what, null));
        const balancedAt = renderEntry(chosen);
        status.textContent = `${chosen.what}, ${chosen.day} ${MONTH}: ${chosen.lines.length} lines, balanced at ${pounds(balancedAt)}.`;
      } else {
        renderEntriesList(rows, total, ['account', target]);
        status.textContent = `${groupLabel}: ${rows.length} entries, ${pounds(total)} net.`;
      }
      body.dataset.depth = chosen ? '2' : '1';
    } else if (view === 'solvency') {
      crumbs.replaceChildren(crumb(rootName, null));
      const data = solvency();
      body.replaceChildren(
        ...data.lines.map((item) => {
          const parts = [];
          if (item.sign) parts.push(make('span', 'bk__sign', item.sign));
          const what = make('span', item.kind === 'total' ? 'bk__what bk__what--total' : 'bk__what', item.label);
          parts.push(what);
          if (item.note) parts.push(make('span', 'bk__note', item.note));
          const rowMod = item.kind === 'total' ? 'bk__row--total' : item.kind === 'deduct' ? 'bk__row--deduct' : '';
          const figureMod = item.kind === 'total' ? 'bk__figure--total' : item.kind === 'deduct' ? 'bk__figure--deduct' : 'bk__figure--good';
          return row(parts, pounds(item.pence), item.drillable ? () => go(['account', item.account]) : null, { rowMod, figureMod });
        }),
      );
      body.dataset.depth = '0';
      status.textContent = announce;
    } else if (view === 'pnl') {
      crumbs.replaceChildren(crumb(rootName, null));
      const pnlLines = statement(ENTRIES, project);
      body.replaceChildren(
        ...pnlLines.map(({ key, name, pence }) => {
          if (key === 'profit') {
            return row([make('span', 'bk__what bk__what--total', name)], pounds(pence), null, {
              rowMod: 'bk__row--total',
              figureMod: 'bk__figure--total',
            });
          }
          const hasEntries = behind(key, ENTRIES, project).length > 0;
          return row([make('span', 'bk__what', name)], pounds(pence), hasEntries ? () => go(['pnl', key]) : null);
        }),
      );
      body.dataset.depth = '0';
      status.textContent = announce;
    } else {
      crumbs.replaceChildren(crumb(rootName, null));
      const tb = trialBalance();
      const table = make('table', 'bk__tb');
      const head = table.createTHead().insertRow();
      for (const name of ['Account', 'Debit', 'Credit']) head.append(make('th', '', name));
      const tbody = table.createTBody();
      for (const item of tb.rows) {
        const tr = tbody.insertRow();
        const tdAcct = make('td');
        const btn = make('button', 'bk__tb-btn', item.account);
        btn.type = 'button';
        btn.addEventListener('click', () => go(['account', item.account]));
        tdAcct.append(btn);
        tr.append(tdAcct, money('td', '', item.debit ? pounds(item.debit) : ''), money('td', '', item.credit ? pounds(item.credit) : ''));
      }
      const foot = table.createTFoot().insertRow();
      const tdSummary = make('td', '', 'Balanced ');
      tdSummary.append(money('span', 'bk__diff', `Diff ${pounds(tb.diff)}`));
      foot.append(tdSummary, money('td', '', pounds(tb.totalDebit)), money('td', '', pounds(tb.totalCredit)));
      body.replaceChildren(table);
      body.dataset.depth = '0';
      status.textContent = announce;
    }

    body.dataset.view = view;
    drawAi();
  }

  draw();

  return {
    open(next = []) {
      if (next.length === 0) {
        go([], { focus: false });
        return;
      }
      if (next[0] === 'account' || next[0] === 'pnl') {
        if (next[0] === 'pnl') {
          view = 'pnl';
          project = 'all';
        }
        go(next, { focus: false });
        return;
      }
      view = 'pnl';
      project = 'all';
      go(['pnl', ...next], { focus: false });
    },
    setView(nextView) {
      switchView(nextView);
    },
  };
}
