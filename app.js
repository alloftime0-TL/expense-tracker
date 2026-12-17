import { applyCalculatorKey, evaluateExpression } from './calculator.js';
import {
  BASE_CURRENCY,
  CURRENCIES,
  convertToBase,
  fetchLiveRates,
  formatMoney,
  getCurrencyMeta,
  getRateToBase
} from './currency.js';
import { escapeHtml, getIconSvg, renderBarChart, renderDonutChart } from './charts.js';
import {
  createStore,
  formatDateISO,
  parseShortcutParams,
  shiftMonthKey
} from './store.js';

const store = createStore(window.localStorage);

const ui = {
  activeTab: 'ledger',
  selectedMonth: formatDateISO().slice(0, 7),
  searchQuery: '',
  filterCategoryId: null,
  analyticsSelectedCat: null,
  editingExpenseId: null,
  editingTripId: null,
  sheet: {
    ledger: 'local',
    tripId: null,
    currency: BASE_CURRENCY,
    expr: '',
    categoryId: 'food',
    paymentMethod: 'Apple Pay',
    date: formatDateISO(),
    note: ''
  },
  lastDeleted: null,
  toastTimer: null
};

// DOM References
const $ = (id) => document.getElementById(id);

const els = {
  themeColorMeta: $('themeColorMeta'),
  btnModeLocal: $('btnModeLocal'),
  btnModeTravel: $('btnModeTravel'),
  contextBar: $('contextBar'),
  summaryCard: $('summaryCard'),
  recurringBanner: $('recurringBanner'),
  searchInput: $('searchInput'),
  btnClearSearch: $('btnClearSearch'),
  categoryFilterRow: $('categoryFilterRow'),
  expenseListContainer: $('expenseListContainer'),

  analyticsContextBar: $('analyticsContextBar'),
  donutTitle: $('donutTitle'),
  donutHint: $('donutHint'),
  donutChartContainer: $('donutChartContainer'),
  categoryBreakdownList: $('categoryBreakdownList'),
  trendTitle: $('trendTitle'),
  trendSub: $('trendSub'),
  trendChartContainer: $('trendChartContainer'),
  paymentBreakdownList: $('paymentBreakdownList'),

  fxFromCurrency: $('fxFromCurrency'),
  fxFromAmount: $('fxFromAmount'),
  fxConvertedOutput: $('fxConvertedOutput'),
  fxUpdatedHint: $('fxUpdatedHint'),
  btnSyncRates: $('btnSyncRates'),
  btnOpenNewTrip: $('btnOpenNewTrip'),
  tripListContainer: $('tripListContainer'),
  fxRatesEditor: $('fxRatesEditor'),

  inputMonthlyBudget: $('inputMonthlyBudget'),
  themeSegment: $('themeSegment'),
  recurringForm: $('recurringForm'),
  recName: $('recName'),
  recAmount: $('recAmount'),
  recCategory: $('recCategory'),
  recDay: $('recDay'),
  recurringList: $('recurringList'),
  categoryForm: $('categoryForm'),
  catNewName: $('catNewName'),
  catNewScope: $('catNewScope'),
  customCategoryList: $('customCategoryList'),
  btnExportCsvCurrent: $('btnExportCsvCurrent'),
  btnExportCsvAll: $('btnExportCsvAll'),
  btnExportJson: $('btnExportJson'),
  inputImportJson: $('inputImportJson'),
  btnLoadDemo: $('btnLoadDemo'),
  shortcutExampleUrl: $('shortcutExampleUrl'),

  btnOpenQuickAdd: $('btnOpenQuickAdd'),
  sheetBackdrop: $('sheetBackdrop'),
  expenseSheet: $('expenseSheet'),
  expenseSheetTitle: $('expenseSheetTitle'),
  btnDeleteExpense: $('btnDeleteExpense'),
  btnCloseExpenseSheet: $('btnCloseExpenseSheet'),
  sheetLedgerLocal: $('sheetLedgerLocal'),
  sheetLedgerTravel: $('sheetLedgerTravel'),
  sheetTripSelect: $('sheetTripSelect'),
  sheetCurrency: $('sheetCurrency'),
  sheetAmountExpr: $('sheetAmountExpr'),
  sheetAmountConversion: $('sheetAmountConversion'),
  sheetCategoryGrid: $('sheetCategoryGrid'),
  sheetPayChips: $('sheetPayChips'),
  sheetDate: $('sheetDate'),
  sheetNote: $('sheetNote'),
  calcKeypad: $('calcKeypad'),

  tripSheet: $('tripSheet'),
  tripSheetTitle: $('tripSheetTitle'),
  btnCloseTripSheet: $('btnCloseTripSheet'),
  tripForm: $('tripForm'),
  tripNameInput: $('tripNameInput'),
  tripCurrencySelect: $('tripCurrencySelect'),
  tripBudgetInput: $('tripBudgetInput'),
  tripStartInput: $('tripStartInput'),
  tripEndInput: $('tripEndInput'),
  btnDeleteTrip: $('btnDeleteTrip'),

  toast: $('toast'),
  toastMessage: $('toastMessage'),
  toastUndoBtn: $('toastUndoBtn')
};

// ============================================================================
// Formatting Helpers
// ============================================================================
function formatMonthTitle(monthKey) {
  const [y, m] = monthKey.split('-');
  return `${y}年${Number(m)}月`;
}

function formatDayHeading(dateStr) {
  const today = formatDateISO();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = formatDateISO(yesterdayDate);

  const [y, m, d] = dateStr.split('-').map(Number);
  const weekdayNames = ['日', '一', '二', '三', '四', '五', '六'];
  const dow = weekdayNames[new Date(y, m - 1, d).getDay()];
  const baseLabel = `${m}月${d}日 (週${dow})`;

  if (dateStr === today) return `今日 · ${baseLabel}`;
  if (dateStr === yesterday) return `昨日 · ${baseLabel}`;
  return baseLabel;
}

function showToast(message, options = {}) {
  clearTimeout(ui.toastTimer);
  els.toastMessage.textContent = message;
  if (options.undo) {
    els.toastUndoBtn.style.display = 'inline-block';
  } else {
    els.toastUndoBtn.style.display = 'none';
  }
  els.toast.classList.add('visible');
  ui.toastTimer = setTimeout(() => {
    els.toast.classList.remove('visible');
    ui.lastDeleted = null;
  }, options.undo ? 4500 : 2600);
}

// ============================================================================
// Theme & Ledger Mode Sync
// ============================================================================
function syncDocumentAttributes() {
  const { theme, activeLedger } = store.getState().settings;
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.setAttribute('data-ledger', activeLedger);

  const isLocal = activeLedger === 'local';
  els.btnModeLocal.classList.toggle('active', isLocal);
  els.btnModeLocal.setAttribute('aria-selected', String(isLocal));
  els.btnModeTravel.classList.toggle('active', !isLocal);
  els.btnModeTravel.setAttribute('aria-selected', String(!isLocal));

  // Sync Safari status bar theme color
  const isDark = theme === 'dark' || (theme === 'auto' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  els.themeColorMeta.setAttribute('content', isDark ? '#14161A' : '#F8F5F0');
}

function switchTab(tabName) {
  ui.activeTab = tabName;
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  const target = $(`view-${tabName}`);
  if (target) target.classList.add('active');

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  render();
}

// ============================================================================
// Render Context Bar (Month Nav vs Trip Selector)
// ============================================================================
function renderContextBarInto(container) {
  const state = store.getState();
  const isLocal = state.settings.activeLedger === 'local';

  if (isLocal) {
    const isCurrentMonth = ui.selectedMonth === formatDateISO().slice(0, 7);
    container.innerHTML = `
      <div class="month-nav">
        <button type="button" class="icon-circle-btn" data-action="prev-month" aria-label="上一個月">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <span class="month-label tabular">${escapeHtml(formatMonthTitle(ui.selectedMonth))}</span>
        <button type="button" class="icon-circle-btn" data-action="next-month" aria-label="下一個月">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
        </button>
      </div>
      ${!isCurrentMonth ? '<button type="button" class="btn-pill-soft" data-action="this-month">返去本月</button>' : '<span class="section-sub">港幣主賬本</span>'}
    `;
  } else {
    const activeTrip = store.getActiveTrip();
    const options = state.trips.map((t) => {
      const meta = getCurrencyMeta(t.currency);
      return `<option value="${escapeHtml(t.id)}" ${t.id === activeTrip.id ? 'selected' : ''}>${escapeHtml(t.name)}（${meta.code}）</option>`;
    }).join('');
    container.innerHTML = `
      <div class="trip-bar">
        <div class="trip-select-wrap">
          <select class="trip-select" data-action="select-trip" aria-label="選擇旅行行程">${options}</select>
          <span class="trip-select-chevron">▾</span>
        </div>
        <button type="button" class="btn-pill-soft" data-action="new-trip">+ 新行程</button>
      </div>
    `;
  }

  container.querySelector('[data-action="prev-month"]')?.addEventListener('click', () => {
    ui.selectedMonth = shiftMonthKey(ui.selectedMonth, -1);
    ui.analyticsSelectedCat = null;
    render();
  });
  container.querySelector('[data-action="next-month"]')?.addEventListener('click', () => {
    ui.selectedMonth = shiftMonthKey(ui.selectedMonth, 1);
    ui.analyticsSelectedCat = null;
    render();
  });
  container.querySelector('[data-action="this-month"]')?.addEventListener('click', () => {
    ui.selectedMonth = formatDateISO().slice(0, 7);
    ui.analyticsSelectedCat = null;
    render();
  });
  container.querySelector('[data-action="select-trip"]')?.addEventListener('change', (e) => {
    ui.filterCategoryId = null;
    ui.analyticsSelectedCat = null;
    store.setActiveTrip(e.target.value);
  });
  container.querySelector('[data-action="new-trip"]')?.addEventListener('click', () => {
    openTripSheet(null);
  });
}

// ============================================================================
// Render View 1: Ledger (Home)
// ============================================================================
function renderLedgerView() {
  const state = store.getState();
  const isLocal = state.settings.activeLedger === 'local';

  renderContextBarInto(els.contextBar);

  // Summary Card
  if (isLocal) {
    const summary = store.getLocalMonthSummary(ui.selectedMonth);
    const barPercent = Math.min(100, summary.percentUsed);
    const barClass = summary.percentUsed >= 100 ? 'over' : summary.percentUsed >= 80 ? 'warn' : '';
    const remainHtml = summary.budgetBase > 0
      ? summary.remainingBase >= 0
        ? `剩餘 <strong>${formatMoney(summary.remainingBase, 'HKD', { compactDecimals: true })}</strong>`
        : `<span class="is-over">超支 ${formatMoney(Math.abs(summary.remainingBase), 'HKD', { compactDecimals: true })}</span>`
      : '未設預算';

    els.summaryCard.innerHTML = `
      <div class="summary-top">
        <div>
          <div class="summary-kicker">
            <span class="mode-badge">本地月結</span>
            <span>${escapeHtml(formatMonthTitle(ui.selectedMonth))}總支出</span>
          </div>
          <div class="summary-amount tabular">${formatMoney(summary.totalBase, 'HKD')}</div>
        </div>
        <button type="button" class="summary-edit-budget" id="btnQuickEditBudget">改預算</button>
      </div>
      ${summary.budgetBase > 0 ? `
        <div class="budget-block">
          <div class="budget-track">
            <div class="budget-fill ${barClass}" style="width:${barPercent}%"></div>
          </div>
          <div class="budget-meta tabular">
            <span>已用 ${summary.percentUsed}% · 預算 ${formatMoney(summary.budgetBase, 'HKD', { compactDecimals: true })}</span>
            <span>${remainHtml}</span>
          </div>
        </div>
      ` : ''}
      <div class="summary-metrics">
        <div class="metric-item">
          <span class="metric-label">本月日均消費</span>
          <span class="metric-value tabular">${formatMoney(summary.dailyAverage, 'HKD', { compactDecimals: true })}</span>
        </div>
        <div class="metric-item">
          <span class="metric-label">餘下每日建議可用</span>
          <span class="metric-value tabular">${summary.suggestedDailyRemaining > 0 ? formatMoney(summary.suggestedDailyRemaining, 'HKD', { compactDecimals: true }) : '—'}</span>
        </div>
      </div>
    `;

    $('btnQuickEditBudget')?.addEventListener('click', () => {
      switchTab('settings');
      setTimeout(() => els.inputMonthlyBudget.focus(), 120);
    });

    // Pending recurring banner
    const pending = store.getPendingRecurring(ui.selectedMonth);
    if (pending.length > 0) {
      const pendingSum = pending.reduce((acc, r) => acc + convertToBase(r.amount, r.currency, state.settings.exchangeRates), 0);
      els.recurringBanner.style.display = 'flex';
      els.recurringBanner.innerHTML = `
        <span class="recurring-banner-text">本月有 <strong>${pending.length}</strong> 項固定開支未入賬（約 ${formatMoney(pendingSum, 'HKD', { compactDecimals: true })}）</span>
        <button type="button" class="recurring-banner-btn" id="btnApplyRecurring">一鍵入賬</button>
      `;
      $('btnApplyRecurring')?.addEventListener('click', () => {
        const added = store.applyRecurringForMonth(ui.selectedMonth);
        showToast(`已套用 ${added.length} 項本月固定開支`);
      });
    } else {
      els.recurringBanner.style.display = 'none';
    }

    renderFilterChips(state);
    renderExpenseList(summary.expenses, state);
  } else {
    const summary = store.getTravelTripSummary();
    const trip = summary.trip;
    const barPercent = Math.min(100, summary.percentUsed);
    const barClass = summary.percentUsed >= 100 ? 'over' : summary.percentUsed >= 80 ? 'warn' : '';
    const remainHtml = summary.budgetBase > 0
      ? summary.remainingBase >= 0
        ? `剩餘 <strong>${formatMoney(summary.remainingBase, 'HKD', { compactDecimals: true })}</strong>`
        : `<span class="is-over">超支 ${formatMoney(Math.abs(summary.remainingBase), 'HKD', { compactDecimals: true })}</span>`
      : '未設預算';
    const showLocalCurrencyLine = trip.currency !== BASE_CURRENCY;

    els.summaryCard.innerHTML = `
      <div class="summary-top">
        <div>
          <div class="summary-kicker">
            <span class="mode-badge">旅行消費表</span>
            <span>${escapeHtml(trip.name)}</span>
          </div>
          <div class="summary-amount tabular">${formatMoney(summary.totalBase, 'HKD')}</div>
          ${showLocalCurrencyLine ? `<div class="summary-secondary-amount tabular">折合當地貨幣約 ${formatMoney(summary.totalInTripCurrency, trip.currency, { showCode: true })}</div>` : ''}
        </div>
        <button type="button" class="summary-edit-budget" id="btnEditActiveTrip">編輯行程</button>
      </div>
      ${summary.budgetBase > 0 ? `
        <div class="budget-block">
          <div class="budget-track">
            <div class="budget-fill ${barClass}" style="width:${barPercent}%"></div>
          </div>
          <div class="budget-meta tabular">
            <span>已用 ${summary.percentUsed}% · 預算 ${formatMoney(summary.budgetBase, 'HKD', { compactDecimals: true })}</span>
            <span>${remainHtml}</span>
          </div>
        </div>
      ` : ''}
      <div class="summary-metrics">
        <div class="metric-item">
          <span class="metric-label">旅程記賬筆數</span>
          <span class="metric-value tabular">${summary.expenses.length} 筆</span>
        </div>
        <div class="metric-item">
          <span class="metric-label">有消費日均花費</span>
          <span class="metric-value tabular">${formatMoney(summary.dailyAverage, 'HKD', { compactDecimals: true })}</span>
        </div>
      </div>
    `;

    $('btnEditActiveTrip')?.addEventListener('click', () => openTripSheet(trip));
    els.recurringBanner.style.display = 'none';
    renderFilterChips(state);
    renderExpenseList(summary.expenses, state);
  }
}

function renderFilterChips(state) {
  const categories = store.getCategoriesForLedger(state.settings.activeLedger);
  const allChip = `<button type="button" class="filter-chip ${!ui.filterCategoryId ? 'active' : ''}" data-cat-filter="">全部</button>`;
  const catChips = categories.map((c) => `
    <button type="button" class="filter-chip ${ui.filterCategoryId === c.id ? 'active' : ''}" data-cat-filter="${escapeHtml(c.id)}">
      <span class="chip-dot" style="background:${escapeHtml(c.color)}"></span>
      ${escapeHtml(c.name)}
    </button>
  `).join('');

  els.categoryFilterRow.innerHTML = allChip + catChips;
  els.categoryFilterRow.querySelectorAll('.filter-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.filterCategoryId = btn.dataset.catFilter || null;
      renderLedgerView();
    });
  });
}

function renderExpenseList(expenses, state) {
  const query = ui.searchQuery.trim().toLowerCase();
  const catMap = new Map(state.categories.map((c) => [c.id, c]));

  const filtered = expenses.filter((e) => {
    if (ui.filterCategoryId && e.categoryId !== ui.filterCategoryId) return false;
    if (query) {
      const catName = (catMap.get(e.categoryId)?.name || '').toLowerCase();
      const hay = `${e.note} ${e.paymentMethod} ${catName} ${e.currency}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    const isTravel = state.settings.activeLedger === 'travel';
    const hasFilter = Boolean(query || ui.filterCategoryId);
    els.expenseListContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${getIconSvg(isTravel ? 'plane' : 'bag')}</div>
        <h3>${hasFilter ? '搵唔到符合條件嘅消費' : isTravel ? '呢個旅行表暫時未有記錄' : '今個月仲未有消費記錄'}</h3>
        <p>${hasFilter ? '試下清除搜尋字眼或者轉返「全部」分類。' : isTravel ? '按下面「+」記一筆，會自動預設用當地貨幣並幫你即時換算港幣。' : '按下面「+」即可單手極速記賬，或者先載入示範數據試玩。'}</p>
        <div class="empty-actions">
          ${hasFilter
            ? '<button type="button" class="btn-secondary" id="btnResetFilters">清除篩選</button>'
            : `<button type="button" class="btn-primary" id="btnEmptyAdd">+ 立即記一筆</button>
               ${state.expenses.length === 0 ? '<button type="button" class="btn-secondary" id="btnEmptyDemo">載入示範數據</button>' : ''}`
          }
        </div>
      </div>
    `;
    $('btnResetFilters')?.addEventListener('click', () => {
      ui.searchQuery = '';
      ui.filterCategoryId = null;
      els.searchInput.value = '';
      els.btnClearSearch.classList.remove('visible');
      renderLedgerView();
    });
    $('btnEmptyAdd')?.addEventListener('click', () => openExpenseSheet());
    $('btnEmptyDemo')?.addEventListener('click', () => {
      store.seedDemoData();
      showToast('已載入本地與日本旅行示範數據');
    });
    return;
  }

  // Group by date
  const groups = new Map();
  for (const exp of filtered) {
    if (!groups.has(exp.date)) groups.set(exp.date, []);
    groups.get(exp.date).push(exp);
  }

  const html = Array.from(groups.entries()).map(([date, list]) => {
    const daySumBase = list.reduce((acc, item) => acc + item.baseAmount, 0);
    const rows = list.map((exp) => {
      const cat = catMap.get(exp.categoryId) || { name: '其他', color: '#7A7E85', icon: 'dots' };
      const title = exp.note || cat.name;
      const isForeign = exp.currency !== BASE_CURRENCY;
      const primaryAmount = isForeign
        ? formatMoney(exp.amount, exp.currency, { showCode: true })
        : formatMoney(exp.amount, BASE_CURRENCY, { compactDecimals: true });
      const convertedLine = isForeign
        ? `<div class="expense-converted-amt tabular">≈ ${formatMoney(exp.baseAmount, BASE_CURRENCY)}</div>`
        : '';

      return `
        <button type="button" class="expense-row" data-expense-id="${escapeHtml(exp.id)}">
          <span class="cat-avatar" style="background:${escapeHtml(cat.color)}">${getIconSvg(cat.icon)}</span>
          <div class="expense-body">
            <div class="expense-title">${escapeHtml(title)}</div>
            <div class="expense-sub">
              <span>${escapeHtml(cat.name)}</span>
              <span>·</span>
              <span>${escapeHtml(exp.paymentMethod)}</span>
            </div>
          </div>
          <div class="expense-amounts">
            <div class="expense-primary-amt tabular">${escapeHtml(primaryAmount)}</div>
            ${convertedLine}
          </div>
        </button>
      `;
    }).join('');

    return `
      <div class="date-group">
        <div class="date-group-header">
          <span>${escapeHtml(formatDayHeading(date))}</span>
          <span class="tabular">${formatMoney(daySumBase, 'HKD', { compactDecimals: true })}</span>
        </div>
        <div class="expense-group-card">${rows}</div>
      </div>
    `;
  }).join('');

  els.expenseListContainer.innerHTML = html;
  els.expenseListContainer.querySelectorAll('.expense-row').forEach((row) => {
    row.addEventListener('click', () => {
      const exp = state.expenses.find((e) => e.id === row.dataset.expenseId);
      if (exp) openExpenseSheet(exp);
    });
  });
}

// ============================================================================
// Render View 2: Analytics
// ============================================================================
function renderAnalyticsView() {
  const state = store.getState();
  const isLocal = state.settings.activeLedger === 'local';

  renderContextBarInto(els.analyticsContextBar);

  const summary = isLocal
    ? store.getLocalMonthSummary(ui.selectedMonth)
    : store.getTravelTripSummary();

  els.donutTitle.textContent = isLocal ? '本月分類佔比' : `${summary.trip.name} · 分類佔比`;
  els.trendTitle.textContent = isLocal ? '近 6 個月消費趨勢' : '旅程每日消費分佈';
  els.trendSub.textContent = isLocal ? '點擊月份切換（HK$）' : '港幣折算（HK$）';

  renderDonutChart(
    els.donutChartContainer,
    summary.categoryBreakdown,
    summary.totalBase,
    ui.analyticsSelectedCat,
    (catId) => {
      ui.analyticsSelectedCat = catId;
      renderAnalyticsView();
    }
  );

  // Category Breakdown List
  if (summary.categoryBreakdown.length === 0) {
    els.categoryBreakdownList.innerHTML = '';
  } else {
    els.categoryBreakdownList.innerHTML = summary.categoryBreakdown.map((item) => `
      <button type="button" class="breakdown-item ${ui.analyticsSelectedCat === item.categoryId ? 'selected' : ''}" data-breakdown-cat="${escapeHtml(item.categoryId)}">
        <div class="breakdown-top">
          <span class="breakdown-name">
            <span class="chip-dot" style="background:${escapeHtml(item.color)}"></span>
            ${escapeHtml(item.name)}
          </span>
          <span class="tabular"><strong>${formatMoney(item.amount, 'HKD', { compactDecimals: true })}</strong> · ${item.percentage}%</span>
        </div>
        <div class="breakdown-bar-track">
          <div class="breakdown-bar-fill" style="width:${item.percentage}%;background:${escapeHtml(item.color)}"></div>
        </div>
      </button>
    `).join('');

    els.categoryBreakdownList.querySelectorAll('.breakdown-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.breakdownCat;
        ui.analyticsSelectedCat = ui.analyticsSelectedCat === id ? null : id;
        renderAnalyticsView();
      });
    });
  }

  // Trend / Daily Bar Chart
  if (isLocal) {
    renderBarChart(els.trendChartContainer, summary.trend6Months, ui.selectedMonth, (monthKey) => {
      ui.selectedMonth = monthKey;
      ui.analyticsSelectedCat = null;
      renderAnalyticsView();
    });
  } else {
    renderBarChart(els.trendChartContainer, summary.dailySeries, summary.dailySeries[summary.dailySeries.length - 1]?.key, null);
  }

  // Payment Methods Breakdown
  if (summary.paymentBreakdown.length === 0) {
    els.paymentBreakdownList.innerHTML = '<p class="section-sub" style="text-align:center;padding:12px 0;">未有付款方式資料</p>';
  } else {
    els.paymentBreakdownList.innerHTML = summary.paymentBreakdown.map((item) => `
      <div class="breakdown-item">
        <div class="breakdown-top">
          <span class="breakdown-name">${escapeHtml(item.method)}</span>
          <span class="tabular"><strong>${formatMoney(item.amount, 'HKD', { compactDecimals: true })}</strong> · ${item.percentage}%</span>
        </div>
        <div class="breakdown-bar-track">
          <div class="breakdown-bar-fill" style="width:${item.percentage}%;background:var(--accent)"></div>
        </div>
      </div>
    `).join('');
  }
}

// ============================================================================
// Render View 3: FX Converter & Trips Manager
// ============================================================================
function renderFxView() {
  const state = store.getState();
  const foreignCurrencies = CURRENCIES.filter((c) => c.code !== BASE_CURRENCY);

  // Populate currency converter dropdown once if empty
  if (els.fxFromCurrency.options.length === 0) {
    els.fxFromCurrency.innerHTML = foreignCurrencies
      .map((c) => `<option value="${c.code}">${c.shortLabel}</option>`)
      .join('');
    els.fxFromCurrency.value = store.getActiveTrip()?.currency !== BASE_CURRENCY
      ? store.getActiveTrip().currency
      : 'JPY';
  }

  updateFxConverterOutput();

  els.fxUpdatedHint.textContent = state.settings.exchangeRatesUpdatedAt
    ? `上次同步參考匯率：${state.settings.exchangeRatesUpdatedAt}（可隨時手動覆寫）`
    : '使用預設參考匯率，聯網時可按右上角更新，或於下方自訂唱錢匯率';

  // Render Trips List
  const activeTripId = state.settings.activeTripId;
  els.tripListContainer.innerHTML = state.trips.map((trip) => {
    const tripSummary = store.getTravelTripSummary(trip.id);
    const isActive = trip.id === activeTripId;
    return `
      <div class="trip-list-item">
        <div class="trip-item-info">
          <div class="trip-item-name">
            ${escapeHtml(trip.name)}
            <span class="mode-badge">${escapeHtml(trip.currency)}</span>
          </div>
          <div class="trip-item-meta tabular">
            已花 ${formatMoney(tripSummary.totalBase, 'HKD', { compactDecimals: true })} · ${tripSummary.expenses.length} 筆記錄
          </div>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn-pill-soft" data-trip-use="${escapeHtml(trip.id)}">${isActive && state.settings.activeLedger === 'travel' ? '使用中' : '切換去'}</button>
          <button type="button" class="summary-edit-budget" data-trip-edit="${escapeHtml(trip.id)}">編輯</button>
        </div>
      </div>
    `;
  }).join('');

  els.tripListContainer.querySelectorAll('[data-trip-use]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.setActiveTrip(btn.dataset.tripUse);
      store.setActiveLedger('travel');
      switchTab('ledger');
      showToast('已切換至旅行消費表');
    });
  });

  els.tripListContainer.querySelectorAll('[data-trip-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const trip = state.trips.find((t) => t.id === btn.dataset.tripEdit);
      if (trip) openTripSheet(trip);
    });
  });

  // Render Custom FX Rate Editor
  els.fxRatesEditor.innerHTML = foreignCurrencies.map((c) => {
    const rate = getRateToBase(c.code, state.settings.exchangeRates);
    return `
      <div class="fx-rate-row">
        <div>
          <div class="fx-code">${c.code} · ${c.symbol}</div>
          <div class="fx-name">${escapeHtml(c.name)}（100 ${c.code} ≈ ${formatMoney(100 * rate, 'HKD', { compactDecimals: true })}）</div>
        </div>
        <input class="fx-rate-input tabular" type="number" inputmode="decimal" step="any" min="0.0001" data-rate-code="${c.code}" value="${rate}" aria-label="${c.name}兌港幣匯率" />
      </div>
    `;
  }).join('');

  els.fxRatesEditor.querySelectorAll('[data-rate-code]').forEach((input) => {
    input.addEventListener('change', (e) => {
      const val = Number(e.target.value);
      if (Number.isFinite(val) && val > 0) {
        store.setExchangeRate(e.target.dataset.rateCode, val);
        showToast(`已更新 ${e.target.dataset.rateCode} 自訂匯率`);
      } else {
        renderFxView();
      }
    });
  });
}

function updateFxConverterOutput() {
  const code = els.fxFromCurrency.value || 'JPY';
  const amount = Number(els.fxFromAmount.value) || 0;
  const hkd = convertToBase(amount, code, store.getState().settings.exchangeRates);
  els.fxConvertedOutput.textContent = formatMoney(hkd, 'HKD');
}

// ============================================================================
// Render View 4: Settings
// ============================================================================
function renderSettingsView() {
  const state = store.getState();

  if (document.activeElement !== els.inputMonthlyBudget) {
    els.inputMonthlyBudget.value = state.settings.monthlyBudget;
  }

  els.themeSegment.querySelectorAll('.segment-opt').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.themeVal === state.settings.theme);
  });

  // Recurring category dropdown
  const localCats = store.getCategoriesForLedger('local');
  els.recCategory.innerHTML = localCats
    .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
    .join('');

  // Recurring items list
  if (state.recurring.length === 0) {
    els.recurringList.innerHTML = '<p class="setting-hint">未設定固定開支（新增後每月可一鍵入賬）</p>';
  } else {
    els.recurringList.innerHTML = state.recurring.map((r) => `
      <div class="setting-row">
        <div>
          <div class="setting-label">${escapeHtml(r.name)}</div>
          <div class="setting-hint tabular">每月 ${r.dayOfMonth} 日 · ${formatMoney(r.amount, r.currency, { compactDecimals: true })}</div>
        </div>
        <button type="button" class="btn-danger-soft" style="height:32px;padding:0 12px;font-size:12px;" data-del-rec="${escapeHtml(r.id)}">移除</button>
      </div>
    `).join('');

    els.recurringList.querySelectorAll('[data-del-rec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        store.deleteRecurring(btn.dataset.delRec);
        showToast('已移除固定開支');
      });
    });
  }

  // Categories list
  els.customCategoryList.innerHTML = state.categories.map((c) => `
    <span class="filter-chip" style="gap:6px;">
      <span class="chip-dot" style="background:${escapeHtml(c.color)}"></span>
      ${escapeHtml(c.name)}
      ${c.id !== 'other' ? `<button type="button" data-del-cat="${escapeHtml(c.id)}" style="color:var(--text-muted);font-size:11px;margin-left:2px;" aria-label="刪除分類">✕</button>` : ''}
    </span>
  `).join('');

  els.customCategoryList.querySelectorAll('[data-del-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.deleteCategory(btn.dataset.delCat);
      showToast('已刪除分類');
    });
  });

  // Update Shortcut example URL
  const baseUrl = window.location.protocol.startsWith('http')
    ? `${window.location.origin}${window.location.pathname}`
    : 'https://你的網址/';
  els.shortcutExampleUrl.textContent = `${baseUrl}?add=1&amount=【金額】&note=【商戶】&pay=Apple%20Pay`;
}

// ============================================================================
// Quick-Add / Edit Expense Bottom Sheet
// ============================================================================
function openExpenseSheet(existingExpense = null, prefill = null) {
  const state = store.getState();
  const activeTrip = store.getActiveTrip();

  if (existingExpense) {
    ui.editingExpenseId = existingExpense.id;
    els.expenseSheetTitle.textContent = '編輯消費記錄';
    els.btnDeleteExpense.style.display = 'inline-flex';
    ui.sheet = {
      ledger: existingExpense.ledger,
      tripId: existingExpense.tripId || activeTrip.id,
      currency: existingExpense.currency,
      expr: String(existingExpense.amount),
      categoryId: existingExpense.categoryId,
      paymentMethod: existingExpense.paymentMethod,
      date: existingExpense.date,
      note: existingExpense.note
    };
  } else {
    ui.editingExpenseId = null;
    els.expenseSheetTitle.textContent = '記一筆消費';
    els.btnDeleteExpense.style.display = 'none';

    const targetLedger = prefill?.ledger || state.settings.activeLedger;
    const matchedTrip = prefill?.tripName
      ? state.trips.find((t) => t.name.includes(prefill.tripName)) || activeTrip
      : activeTrip;
    const defaultCurrency = prefill?.currency || (targetLedger === 'travel' ? matchedTrip.currency : BASE_CURRENCY);
    const ledgerCats = store.getCategoriesForLedger(targetLedger);
    const defaultCat = prefill?.categoryId && ledgerCats.some((c) => c.id === prefill.categoryId)
      ? prefill.categoryId
      : ledgerCats[0]?.id || 'other';
    const defaultPay = prefill?.paymentMethod && state.paymentMethods.includes(prefill.paymentMethod)
      ? prefill.paymentMethod
      : state.paymentMethods[0];

    ui.sheet = {
      ledger: targetLedger,
      tripId: matchedTrip.id,
      currency: defaultCurrency,
      expr: prefill?.amount ? String(prefill.amount) : '',
      categoryId: defaultCat,
      paymentMethod: defaultPay,
      date: prefill?.date || formatDateISO(),
      note: prefill?.note || ''
    };
  }

  renderExpenseSheetUI();
  els.sheetBackdrop.classList.add('open');
  els.expenseSheet.classList.add('open');
}

function closeAllSheets() {
  els.sheetBackdrop.classList.remove('open');
  els.expenseSheet.classList.remove('open');
  els.tripSheet.classList.remove('open');
}

function renderExpenseSheetUI() {
  const state = store.getState();
  const s = ui.sheet;

  // Target ledger toggle
  const isTravel = s.ledger === 'travel';
  els.sheetLedgerLocal.classList.toggle('active', !isTravel);
  els.sheetLedgerTravel.classList.toggle('active', isTravel);

  els.sheetTripSelect.style.display = isTravel ? 'block' : 'none';
  els.sheetTripSelect.innerHTML = state.trips
    .map((t) => `<option value="${escapeHtml(t.id)}" ${t.id === s.tripId ? 'selected' : ''}>${escapeHtml(t.name)}</option>`)
    .join('');

  // Currency dropdown
  els.sheetCurrency.innerHTML = CURRENCIES
    .map((c) => `<option value="${c.code}" ${c.code === s.currency ? 'selected' : ''}>${c.code} ${c.symbol}</option>`)
    .join('');

  // Categories for selected ledger
  const categories = store.getCategoriesForLedger(s.ledger);
  if (!categories.some((c) => c.id === s.categoryId)) {
    s.categoryId = categories[0]?.id || 'other';
  }
  els.sheetCategoryGrid.innerHTML = categories.map((c) => `
    <button type="button" class="sheet-cat-btn ${c.id === s.categoryId ? 'active' : ''}" data-sheet-cat="${escapeHtml(c.id)}">
      <span class="sheet-cat-icon" style="background:${escapeHtml(c.color)}">${getIconSvg(c.icon)}</span>
      <span>${escapeHtml(c.name)}</span>
    </button>
  `).join('');

  els.sheetCategoryGrid.querySelectorAll('.sheet-cat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.sheet.categoryId = btn.dataset.sheetCat;
      renderExpenseSheetUI();
    });
  });

  // Payment chips
  els.sheetPayChips.innerHTML = state.paymentMethods.map((m) => `
    <button type="button" class="pay-chip ${m === s.paymentMethod ? 'active' : ''}" data-sheet-pay="${escapeHtml(m)}">${escapeHtml(m)}</button>
  `).join('');

  els.sheetPayChips.querySelectorAll('.pay-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.sheet.paymentMethod = btn.dataset.sheetPay;
      renderExpenseSheetUI();
    });
  });

  els.sheetDate.value = s.date;
  els.sheetNote.value = s.note;

  updateSheetAmountDisplay();
}

function updateSheetAmountDisplay() {
  const s = ui.sheet;
  const meta = getCurrencyMeta(s.currency);
  const expr = s.expr || '0';
  const evaluated = evaluateExpression(s.expr);

  els.sheetAmountExpr.textContent = `${meta.symbol}${expr}`;

  const parts = [];
  if (evaluated.valid && evaluated.hasOperator) {
    parts.push(`= ${formatMoney(evaluated.value, s.currency)}`);
  }
  if (s.currency !== BASE_CURRENCY && evaluated.valid && evaluated.value > 0) {
    const rates = store.getState().settings.exchangeRates;
    const hkd = convertToBase(evaluated.value, s.currency, rates);
    const rate = getRateToBase(s.currency, rates);
    parts.push(evaluated.hasOperator ? `≈ ${formatMoney(hkd, 'HKD')}` : `≈ ${formatMoney(hkd, 'HKD')} (@${rate})`);
  }
  els.sheetAmountConversion.textContent = parts.join(' · ');
}

function saveExpenseFromSheet() {
  const evaluated = evaluateExpression(ui.sheet.expr);
  if (!evaluated.valid || evaluated.value <= 0) {
    showToast('請輸入大於 0 嘅金額');
    return;
  }

  const payload = {
    ledger: ui.sheet.ledger,
    tripId: ui.sheet.ledger === 'travel' ? ui.sheet.tripId : null,
    amount: evaluated.value,
    currency: ui.sheet.currency,
    categoryId: ui.sheet.categoryId,
    paymentMethod: ui.sheet.paymentMethod,
    date: els.sheetDate.value || formatDateISO(),
    note: els.sheetNote.value.trim()
  };

  if (ui.editingExpenseId) {
    store.updateExpense(ui.editingExpenseId, payload);
    showToast('已更新消費記錄');
  } else {
    store.addExpense(payload);
    // Keep view synced to the month of a newly added local expense
    if (payload.ledger === 'local') {
      ui.selectedMonth = payload.date.slice(0, 7);
    } else if (payload.tripId) {
      store.setActiveTrip(payload.tripId);
    }
    showToast(`已記賬 ${formatMoney(payload.amount, payload.currency, { showCode: true })}`);
  }

  closeAllSheets();
}

// ============================================================================
// Trip Creator / Editor Bottom Sheet
// ============================================================================
function openTripSheet(existingTrip = null) {
  const foreignFirst = [
    ...CURRENCIES.filter((c) => c.code !== BASE_CURRENCY),
    getCurrencyMeta(BASE_CURRENCY)
  ];
  els.tripCurrencySelect.innerHTML = foreignFirst
    .map((c) => `<option value="${c.code}">${c.shortLabel}</option>`)
    .join('');

  if (existingTrip) {
    ui.editingTripId = existingTrip.id;
    els.tripSheetTitle.textContent = '編輯旅行消費表';
    els.tripNameInput.value = existingTrip.name;
    els.tripCurrencySelect.value = existingTrip.currency;
    els.tripBudgetInput.value = existingTrip.budgetBase;
    els.tripStartInput.value = existingTrip.startDate;
    els.tripEndInput.value = existingTrip.endDate;
    els.btnDeleteTrip.style.display = store.getState().trips.length > 1 ? 'inline-block' : 'none';
    els.tripForm.querySelector('button[type="submit"]').textContent = '儲存行程設定';
  } else {
    ui.editingTripId = null;
    els.tripSheetTitle.textContent = '新增旅行消費表';
    els.tripNameInput.value = '';
    els.tripCurrencySelect.value = 'JPY';
    els.tripBudgetInput.value = 15000;
    const today = formatDateISO();
    els.tripStartInput.value = today;
    els.tripEndInput.value = today;
    els.btnDeleteTrip.style.display = 'none';
    els.tripForm.querySelector('button[type="submit"]').textContent = '建立並切換至此行程';
  }

  els.sheetBackdrop.classList.add('open');
  els.tripSheet.classList.add('open');
}

// ============================================================================
// File Download Helper
// ============================================================================
function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ============================================================================
// Master Render & Event Bindings
// ============================================================================
function render() {
  syncDocumentAttributes();
  if (ui.activeTab === 'ledger') renderLedgerView();
  if (ui.activeTab === 'analytics') renderAnalyticsView();
  if (ui.activeTab === 'fx') renderFxView();
  if (ui.activeTab === 'settings') renderSettingsView();
}

function bindEvents() {
  // Top One-Tap Local <-> Travel Mode Switcher
  els.btnModeLocal.addEventListener('click', () => {
    ui.filterCategoryId = null;
    ui.analyticsSelectedCat = null;
    store.setActiveLedger('local');
  });

  els.btnModeTravel.addEventListener('click', () => {
    ui.filterCategoryId = null;
    ui.analyticsSelectedCat = null;
    store.setActiveLedger('travel');
  });

  // Bottom Navigation Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  els.btnOpenQuickAdd.addEventListener('click', () => openExpenseSheet());

  // Search Input
  els.searchInput.addEventListener('input', (e) => {
    ui.searchQuery = e.target.value;
    els.btnClearSearch.classList.toggle('visible', Boolean(ui.searchQuery));
    renderLedgerView();
  });

  els.btnClearSearch.addEventListener('click', () => {
    ui.searchQuery = '';
    els.searchInput.value = '';
    els.btnClearSearch.classList.remove('visible');
    renderLedgerView();
  });

  // Sheet Backdrop & Close Buttons
  els.sheetBackdrop.addEventListener('click', closeAllSheets);
  els.btnCloseExpenseSheet.addEventListener('click', closeAllSheets);
  els.btnCloseTripSheet.addEventListener('click', closeAllSheets);

  // Inside Expense Sheet: Ledger switch & currency select
  els.sheetLedgerLocal.addEventListener('click', () => {
    ui.sheet.ledger = 'local';
    if (!ui.editingExpenseId && !ui.sheet.expr) {
      ui.sheet.currency = BASE_CURRENCY;
    }
    renderExpenseSheetUI();
  });

  els.sheetLedgerTravel.addEventListener('click', () => {
    ui.sheet.ledger = 'travel';
    const trip = store.getState().trips.find((t) => t.id === ui.sheet.tripId) || store.getActiveTrip();
    ui.sheet.tripId = trip.id;
    if (!ui.editingExpenseId && !ui.sheet.expr) {
      ui.sheet.currency = trip.currency;
    }
    renderExpenseSheetUI();
  });

  els.sheetTripSelect.addEventListener('change', (e) => {
    ui.sheet.tripId = e.target.value;
    const trip = store.getState().trips.find((t) => t.id === ui.sheet.tripId);
    if (trip && !ui.editingExpenseId && !ui.sheet.expr) {
      ui.sheet.currency = trip.currency;
    }
    renderExpenseSheetUI();
  });

  els.sheetCurrency.addEventListener('change', (e) => {
    ui.sheet.currency = e.target.value;
    updateSheetAmountDisplay();
  });

  els.sheetDate.addEventListener('change', (e) => {
    ui.sheet.date = e.target.value;
  });

  els.sheetNote.addEventListener('input', (e) => {
    ui.sheet.note = e.target.value;
  });

  // Custom Numeric Calculator Keypad
  els.calcKeypad.addEventListener('click', (e) => {
    const btn = e.target.closest('.key-btn');
    if (!btn) return;
    const key = btn.dataset.key;
    if (key === 'save') {
      saveExpenseFromSheet();
      return;
    }
    ui.sheet.expr = applyCalculatorKey(ui.sheet.expr, key, 2);
    updateSheetAmountDisplay();
  });

  // Delete expense with Undo
  els.btnDeleteExpense.addEventListener('click', () => {
    if (!ui.editingExpenseId) return;
    const deleted = store.deleteExpense(ui.editingExpenseId);
    closeAllSheets();
    if (deleted) {
      ui.lastDeleted = deleted;
      showToast('已刪除該筆消費', { undo: true });
    }
  });

  els.toastUndoBtn.addEventListener('click', () => {
    if (ui.lastDeleted) {
      store.restoreExpense(ui.lastDeleted);
      ui.lastDeleted = null;
      els.toast.classList.remove('visible');
      showToast('已復原消費記錄');
    }
  });

  // Keyboard shortcuts when Expense Sheet is open
  document.addEventListener('keydown', (e) => {
    if (!els.expenseSheet.classList.contains('open')) return;
    if (e.key === 'Escape') {
      closeAllSheets();
      return;
    }
    if (document.activeElement === els.sheetNote || document.activeElement === els.sheetDate) {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveExpenseFromSheet();
      }
      return;
    }
    if (/^[0-9.+-]$/.test(e.key)) {
      e.preventDefault();
      ui.sheet.expr = applyCalculatorKey(ui.sheet.expr, e.key, 2);
      updateSheetAmountDisplay();
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      ui.sheet.expr = applyCalculatorKey(ui.sheet.expr, 'backspace', 2);
      updateSheetAmountDisplay();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      saveExpenseFromSheet();
    }
  });

  // FX Converter & Sync
  els.fxFromCurrency.addEventListener('change', updateFxConverterOutput);
  els.fxFromAmount.addEventListener('input', updateFxConverterOutput);

  els.btnSyncRates.addEventListener('click', async () => {
    const originalText = els.btnSyncRates.textContent;
    els.btnSyncRates.textContent = '更新中…';
    els.btnSyncRates.disabled = true;
    try {
      const { rates, updatedAt } = await fetchLiveRates();
      store.setAllExchangeRates(rates, updatedAt);
      showToast('已更新最新參考匯率');
    } catch {
      showToast('未能連線，繼續使用本地匯率');
    } finally {
      els.btnSyncRates.textContent = originalText;
      els.btnSyncRates.disabled = false;
    }
  });

  // Trip Sheet Form
  els.btnOpenNewTrip.addEventListener('click', () => openTripSheet(null));

  els.tripForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const payload = {
      name: els.tripNameInput.value.trim(),
      currency: els.tripCurrencySelect.value,
      budgetBase: Number(els.tripBudgetInput.value) || 0,
      startDate: els.tripStartInput.value || formatDateISO(),
      endDate: els.tripEndInput.value || formatDateISO()
    };
    if (!payload.name) {
      showToast('請輸入行程名稱');
      return;
    }
    if (ui.editingTripId) {
      store.updateTrip(ui.editingTripId, payload);
      showToast('已更新行程設定');
    } else {
      store.addTrip(payload);
      switchTab('ledger');
      showToast(`已建立並切換至「${payload.name}」`);
    }
    closeAllSheets();
  });

  els.btnDeleteTrip.addEventListener('click', () => {
    if (!ui.editingTripId) return;
    try {
      store.deleteTrip(ui.editingTripId);
      closeAllSheets();
      showToast('已刪除旅行消費表');
    } catch (err) {
      showToast(err.message);
    }
  });

  // Settings Events
  els.inputMonthlyBudget.addEventListener('change', (e) => {
    store.updateSettings({ monthlyBudget: Number(e.target.value) || 0 });
    showToast('已更新本地每月預算');
  });

  els.themeSegment.addEventListener('click', (e) => {
    const btn = e.target.closest('.segment-opt');
    if (!btn) return;
    store.updateSettings({ theme: btn.dataset.themeVal });
  });

  els.recurringForm.addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      store.addRecurring({
        name: els.recName.value,
        amount: Number(els.recAmount.value),
        categoryId: els.recCategory.value,
        dayOfMonth: Number(els.recDay.value)
      });
      els.recName.value = '';
      els.recAmount.value = '';
      showToast('已新增每月固定開支');
    } catch (err) {
      showToast(err.message);
    }
  });

  els.categoryForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const palette = ['#4E8B63', '#2E7D8C', '#C48A2B', '#B85D74', '#5C6F82', '#D96B43'];
    const color = palette[store.getState().categories.length % palette.length];
    try {
      store.addCategory({
        name: els.catNewName.value,
        scope: els.catNewScope.value,
        color,
        icon: 'tag'
      });
      els.catNewName.value = '';
      showToast('已新增自訂分類');
    } catch (err) {
      showToast(err.message);
    }
  });

  // Export / Import / Demo
  els.btnExportCsvCurrent.addEventListener('click', () => {
    const state = store.getState();
    const isLocal = state.settings.activeLedger === 'local';
    const csv = isLocal
      ? store.exportCSV({ scope: 'local', monthKey: ui.selectedMonth })
      : store.exportCSV({ scope: 'travel', tripId: store.getActiveTrip().id });
    const filename = isLocal
      ? `月結記_本地_${ui.selectedMonth}.csv`
      : `月結記_旅行_${store.getActiveTrip().name}.csv`;
    triggerDownload(filename, csv, 'text/csv;charset=utf-8;');
    showToast('已匯出 CSV 檔案');
  });

  els.btnExportCsvAll.addEventListener('click', () => {
    const csv = store.exportCSV({ scope: 'all' });
    triggerDownload(`月結記_全部記錄_${formatDateISO()}.csv`, csv, 'text/csv;charset=utf-8;');
    showToast('已匯出全部 CSV 記錄');
  });

  els.btnExportJson.addEventListener('click', () => {
    triggerDownload(`月結記_備份_${formatDateISO()}.json`, store.exportJSON(), 'application/json');
    showToast('已下載 JSON 備份檔');
  });

  els.inputImportJson.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      store.importJSON(text);
      showToast('已成功還原 JSON 備份');
    } catch (err) {
      showToast(err.message || '還原失敗');
    } finally {
      e.target.value = '';
    }
  });

  els.btnLoadDemo.addEventListener('click', () => {
    store.seedDemoData();
    switchTab('ledger');
    showToast('已載入示範數據（含本地與日本旅行表）');
  });
}

// ============================================================================
// Bootstrap
// ============================================================================
function init() {
  store.subscribe(render);
  bindEvents();
  render();

  // Handle iOS Shortcuts / Apple Pay quick-entry URL params
  const shortcut = parseShortcutParams(window.location.search);
  if (shortcut) {
    if (shortcut.ledger) store.setActiveLedger(shortcut.ledger);
    openExpenseSheet(null, shortcut);
    if (window.history?.replaceState) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }

  // Register offline Service Worker
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

init();
