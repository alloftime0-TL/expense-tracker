import {
  BASE_CURRENCY,
  CURRENCIES,
  convertFromBase,
  convertToBase,
  getCurrencyMeta,
  getDefaultRates,
  getRateToBase
} from './currency.js';

export const STORAGE_KEY = 'yuejieji_v2';

export const DEFAULT_CATEGORIES = [
  { id: 'food', name: '餐飲', icon: 'utensils', color: '#D96B43', scope: 'all' },
  { id: 'transport', name: '交通', icon: 'train', color: '#2E7D8C', scope: 'all' },
  { id: 'shopping', name: '購物手信', icon: 'bag', color: '#C48A2B', scope: 'all' },
  { id: 'groceries', name: '日用品', icon: 'cart', color: '#4E8B63', scope: 'local' },
  { id: 'bills', name: '賬單租金', icon: 'home', color: '#5C6F82', scope: 'local' },
  { id: 'hotel', name: '機票酒店', icon: 'plane', color: '#3E6E9E', scope: 'travel' },
  { id: 'ticket', name: '景點門票', icon: 'ticket', color: '#B85D74', scope: 'travel' },
  { id: 'entertainment', name: '娛樂', icon: 'spark', color: '#A35C7A', scope: 'local' },
  { id: 'health', name: '醫療健康', icon: 'heart', color: '#3C8D7B', scope: 'all' },
  { id: 'other', name: '其他', icon: 'dots', color: '#7A7E85', scope: 'all' }
];

export const DEFAULT_PAYMENT_METHODS = [
  'Apple Pay',
  '八達通',
  '信用卡',
  'PayMe / FPS',
  '外幣現金',
  '港幣現金'
];

export function formatDateISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthKey(dateStr) {
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}/.test(dateStr)) {
    return dateStr.slice(0, 7);
  }
  return formatDateISO().slice(0, 7);
}

export function shiftMonthKey(monthKey, delta) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getDaysInMonth(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function createDefaultState(todayStr = formatDateISO()) {
  const tripId = 'trip_default_jp';
  return {
    version: 2,
    settings: {
      baseCurrency: BASE_CURRENCY,
      monthlyBudget: 12000,
      theme: 'auto',
      activeLedger: 'local', // 'local' | 'travel'
      activeTripId: tripId,
      exchangeRatesUpdatedAt: null,
      exchangeRates: getDefaultRates()
    },
    trips: [
      {
        id: tripId,
        name: '日本之旅',
        currency: 'JPY',
        budgetBase: 15000,
        startDate: todayStr,
        endDate: todayStr
      }
    ],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    paymentMethods: [...DEFAULT_PAYMENT_METHODS],
    expenses: [],
    recurring: []
  };
}

function generateId(prefix) {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now()}_${rand}`;
}

function normalizeState(raw) {
  const fallback = createDefaultState();
  if (!raw || typeof raw !== 'object') return fallback;

  const mergedRates = {
    ...getDefaultRates(),
    ...(raw.settings && typeof raw.settings.exchangeRates === 'object' ? raw.settings.exchangeRates : {})
  };
  mergedRates[BASE_CURRENCY] = 1;

  const trips = Array.isArray(raw.trips) && raw.trips.length > 0
    ? raw.trips.map((t) => ({
        id: String(t.id || generateId('trip')),
        name: String(t.name || '未命名行程').trim(),
        currency: getCurrencyMeta(t.currency).code,
        budgetBase: Math.max(0, Number(t.budgetBase) || 0),
        startDate: t.startDate || formatDateISO(),
        endDate: t.endDate || t.startDate || formatDateISO()
      }))
    : fallback.trips;

  const activeTripId = trips.some((t) => t.id === raw.settings?.activeTripId)
    ? raw.settings.activeTripId
    : trips[0].id;

  const categories = Array.isArray(raw.categories) && raw.categories.length > 0
    ? raw.categories.map((c) => ({
        id: String(c.id),
        name: String(c.name || '其他'),
        icon: String(c.icon || 'dots'),
        color: String(c.color || '#7A7E85'),
        scope: ['all', 'local', 'travel'].includes(c.scope) ? c.scope : 'all'
      }))
    : fallback.categories;

  const paymentMethods = Array.isArray(raw.paymentMethods) && raw.paymentMethods.length > 0
    ? raw.paymentMethods.map(String)
    : fallback.paymentMethods;

  const expenses = Array.isArray(raw.expenses)
    ? raw.expenses
        .filter((e) => e && Number(e.amount) > 0)
        .map((e) => {
          const currency = getCurrencyMeta(e.currency || BASE_CURRENCY).code;
          const rateToBase = Number(e.rateToBase) > 0
            ? Number(e.rateToBase)
            : getRateToBase(currency, mergedRates);
          const amount = Number(e.amount);
          const baseAmount = Number(e.baseAmount) > 0
            ? Math.round(Number(e.baseAmount) * 100) / 100
            : Math.round(amount * rateToBase * 100) / 100;
          const ledger = e.ledger === 'travel' ? 'travel' : 'local';
          return {
            id: String(e.id || generateId('exp')),
            ledger,
            tripId: ledger === 'travel' ? (e.tripId || activeTripId) : null,
            amount,
            currency,
            rateToBase,
            baseAmount,
            categoryId: String(e.categoryId || 'other'),
            paymentMethod: String(e.paymentMethod || paymentMethods[0]),
            note: String(e.note || ''),
            date: /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? e.date : formatDateISO(),
            createdAt: Number(e.createdAt) || Date.now()
          };
        })
    : [];

  const recurring = Array.isArray(raw.recurring)
    ? raw.recurring
        .filter((r) => r && Number(r.amount) > 0)
        .map((r) => ({
          id: String(r.id || generateId('rec')),
          name: String(r.name || '固定開支'),
          amount: Number(r.amount),
          currency: getCurrencyMeta(r.currency || BASE_CURRENCY).code,
          categoryId: String(r.categoryId || 'bills'),
          paymentMethod: String(r.paymentMethod || '信用卡'),
          dayOfMonth: Math.min(28, Math.max(1, Number(r.dayOfMonth) || 1)),
          lastAppliedMonth: typeof r.lastAppliedMonth === 'string' ? r.lastAppliedMonth : null
        }))
    : [];

  return {
    version: 2,
    settings: {
      baseCurrency: BASE_CURRENCY,
      monthlyBudget: Math.max(0, Number(raw.settings?.monthlyBudget ?? fallback.settings.monthlyBudget)),
      theme: ['auto', 'light', 'dark'].includes(raw.settings?.theme) ? raw.settings.theme : 'auto',
      activeLedger: raw.settings?.activeLedger === 'travel' ? 'travel' : 'local',
      activeTripId,
      exchangeRatesUpdatedAt: raw.settings?.exchangeRatesUpdatedAt || null,
      exchangeRates: mergedRates
    },
    trips,
    categories,
    paymentMethods,
    expenses,
    recurring
  };
}

/**
 * Parse iOS Shortcuts / Apple Pay quick-entry URL parameters.
 * Example: ?add=1&amount=1500&currency=JPY&ledger=travel&note=Lawson&category=food&pay=Apple%20Pay
 */
export function parseShortcutParams(searchString) {
  if (!searchString) return null;
  const params = new URLSearchParams(searchString.startsWith('?') ? searchString : `?${searchString}`);
  const shouldOpen = params.get('add') === '1' || params.get('quick') === '1' || params.has('amount');
  if (!shouldOpen) return null;

  const rawAmount = params.get('amount');
  const parsedAmount = rawAmount ? Number(rawAmount.replace(/[^0-9.]/g, '')) : 0;
  const rawCurrency = (params.get('currency') || '').toUpperCase();
  const validCurrency = CURRENCIES.some((c) => c.code === rawCurrency) ? rawCurrency : null;
  const ledgerParam = (params.get('ledger') || params.get('mode') || '').toLowerCase();
  const ledger = ledgerParam === 'travel' ? 'travel' : ledgerParam === 'local' ? 'local' : null;
  const rawDate = params.get('date');
  const date = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null;

  return {
    amount: Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : null,
    currency: validCurrency,
    ledger,
    tripName: params.get('trip') ? params.get('trip').trim() : null,
    categoryId: params.get('category') ? params.get('category').trim() : null,
    paymentMethod: params.get('pay') ? params.get('pay').trim() : null,
    note: params.get('note') ? params.get('note').trim() : '',
    date
  };
}

function escapeCSVField(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function createStore(storage = globalThis.localStorage) {
  let state = loadInitial();
  const listeners = new Set();

  function loadInitial() {
    try {
      const saved = storage?.getItem?.(STORAGE_KEY);
      if (saved) {
        return normalizeState(JSON.parse(saved));
      }
    } catch {
      // Fall back to clean default state
    }
    return createDefaultState();
  }

  function persist() {
    try {
      storage?.setItem?.(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in restricted preview modes
    }
    for (const listener of listeners) {
      listener(state);
    }
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function getState() {
    return state;
  }

  function getActiveTrip() {
    return state.trips.find((t) => t.id === state.settings.activeTripId) || state.trips[0];
  }

  function getCategoriesForLedger(ledger = state.settings.activeLedger) {
    return state.categories.filter((c) => c.scope === 'all' || c.scope === ledger);
  }

  function setActiveLedger(ledger) {
    if (ledger !== 'local' && ledger !== 'travel') return;
    state = {
      ...state,
      settings: { ...state.settings, activeLedger: ledger }
    };
    persist();
  }

  function setActiveTrip(tripId) {
    if (!state.trips.some((t) => t.id === tripId)) return;
    state = {
      ...state,
      settings: { ...state.settings, activeTripId: tripId }
    };
    persist();
  }

  function updateSettings(patch) {
    const nextSettings = { ...state.settings, ...patch };
    if (patch.monthlyBudget !== undefined) {
      nextSettings.monthlyBudget = Math.max(0, Number(patch.monthlyBudget) || 0);
    }
    state = { ...state, settings: nextSettings };
    persist();
  }

  function setExchangeRate(currencyCode, rate) {
    if (currencyCode === BASE_CURRENCY) return;
    const numeric = Number(rate);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    state = {
      ...state,
      settings: {
        ...state.settings,
        exchangeRates: {
          ...state.settings.exchangeRates,
          [currencyCode]: numeric
        }
      }
    };
    persist();
  }

  function setAllExchangeRates(rates, updatedAt) {
    state = {
      ...state,
      settings: {
        ...state.settings,
        exchangeRates: {
          ...state.settings.exchangeRates,
          ...rates,
          [BASE_CURRENCY]: 1
        },
        exchangeRatesUpdatedAt: updatedAt || formatDateISO()
      }
    };
    persist();
  }

  function addTrip({ name, currency = 'JPY', budgetBase = 10000, startDate = formatDateISO(), endDate = startDate }) {
    const cleanName = String(name || '').trim();
    if (!cleanName) throw new Error('請輸入旅程名稱');
    const trip = {
      id: generateId('trip'),
      name: cleanName,
      currency: getCurrencyMeta(currency).code,
      budgetBase: Math.max(0, Number(budgetBase) || 0),
      startDate,
      endDate
    };
    state = {
      ...state,
      trips: [trip, ...state.trips],
      settings: {
        ...state.settings,
        activeTripId: trip.id,
        activeLedger: 'travel'
      }
    };
    persist();
    return trip;
  }

  function updateTrip(tripId, patch) {
    const exists = state.trips.some((t) => t.id === tripId);
    if (!exists) return null;
    let updated = null;
    const trips = state.trips.map((t) => {
      if (t.id !== tripId) return t;
      updated = {
        ...t,
        ...patch,
        name: patch.name !== undefined ? String(patch.name).trim() || t.name : t.name,
        currency: patch.currency ? getCurrencyMeta(patch.currency).code : t.currency,
        budgetBase: patch.budgetBase !== undefined ? Math.max(0, Number(patch.budgetBase) || 0) : t.budgetBase
      };
      return updated;
    });
    state = { ...state, trips };
    persist();
    return updated;
  }

  function deleteTrip(tripId) {
    if (state.trips.length <= 1) {
      throw new Error('最少需保留一個旅行賬本');
    }
    const trips = state.trips.filter((t) => t.id !== tripId);
    const expenses = state.expenses.filter((e) => !(e.ledger === 'travel' && e.tripId === tripId));
    const activeTripId = state.settings.activeTripId === tripId ? trips[0].id : state.settings.activeTripId;
    state = {
      ...state,
      trips,
      expenses,
      settings: { ...state.settings, activeTripId }
    };
    persist();
  }

  function addCategory({ name, color = '#4E8B63', icon = 'tag', scope = 'all' }) {
    const cleanName = String(name || '').trim();
    if (!cleanName) throw new Error('請輸入分類名稱');
    const cat = {
      id: generateId('cat'),
      name: cleanName,
      color,
      icon,
      scope: ['all', 'local', 'travel'].includes(scope) ? scope : 'all'
    };
    state = { ...state, categories: [...state.categories, cat] };
    persist();
    return cat;
  }

  function deleteCategory(categoryId) {
    if (categoryId === 'other') return;
    const categories = state.categories.filter((c) => c.id !== categoryId);
    const expenses = state.expenses.map((e) =>
      e.categoryId === categoryId ? { ...e, categoryId: 'other' } : e
    );
    state = { ...state, categories, expenses };
    persist();
  }

  function addExpense(payload) {
    const amount = Number(payload.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('金額必須大於 0');
    }
    const ledger = payload.ledger === 'travel' ? 'travel' : 'local';
    const tripId = ledger === 'travel' ? (payload.tripId || getActiveTrip().id) : null;
    const currency = getCurrencyMeta(payload.currency || BASE_CURRENCY).code;
    const rateToBase = Number(payload.rateToBase) > 0
      ? Number(payload.rateToBase)
      : getRateToBase(currency, state.settings.exchangeRates);
    const baseAmount = Math.round(amount * rateToBase * 100) / 100;

    const expense = {
      id: generateId('exp'),
      ledger,
      tripId,
      amount: Math.round(amount * 100) / 100,
      currency,
      rateToBase,
      baseAmount,
      categoryId: payload.categoryId || 'other',
      paymentMethod: payload.paymentMethod || state.paymentMethods[0],
      note: String(payload.note || '').trim(),
      date: /^\d{4}-\d{2}-\d{2}$/.test(payload.date) ? payload.date : formatDateISO(),
      createdAt: Date.now()
    };

    state = {
      ...state,
      expenses: [expense, ...state.expenses]
    };
    persist();
    return expense;
  }

  function updateExpense(id, patch) {
    let updated = null;
    const expenses = state.expenses.map((item) => {
      if (item.id !== id) return item;
      const nextLedger = patch.ledger ? (patch.ledger === 'travel' ? 'travel' : 'local') : item.ledger;
      const nextTripId = nextLedger === 'travel'
        ? (patch.tripId || item.tripId || getActiveTrip().id)
        : null;
      const nextCurrency = patch.currency ? getCurrencyMeta(patch.currency).code : item.currency;
      const nextAmount = patch.amount !== undefined ? Number(patch.amount) : item.amount;
      if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
        throw new Error('金額必須大於 0');
      }
      const currencyChanged = nextCurrency !== item.currency;
      const nextRate = Number(patch.rateToBase) > 0
        ? Number(patch.rateToBase)
        : currencyChanged
          ? getRateToBase(nextCurrency, state.settings.exchangeRates)
          : item.rateToBase;
      const nextBaseAmount = Math.round(nextAmount * nextRate * 100) / 100;

      updated = {
        ...item,
        ...patch,
        ledger: nextLedger,
        tripId: nextTripId,
        amount: Math.round(nextAmount * 100) / 100,
        currency: nextCurrency,
        rateToBase: nextRate,
        baseAmount: nextBaseAmount,
        note: patch.note !== undefined ? String(patch.note).trim() : item.note
      };
      return updated;
    });
    if (!updated) return null;
    state = { ...state, expenses };
    persist();
    return updated;
  }

  function deleteExpense(id) {
    const target = state.expenses.find((e) => e.id === id);
    if (!target) return null;
    state = {
      ...state,
      expenses: state.expenses.filter((e) => e.id !== id)
    };
    persist();
    return target;
  }

  function restoreExpense(expense) {
    if (!expense || !expense.id) return;
    if (state.expenses.some((e) => e.id === expense.id)) return;
    state = {
      ...state,
      expenses: [expense, ...state.expenses]
    };
    persist();
  }

  function addRecurring({ name, amount, currency = BASE_CURRENCY, categoryId = 'bills', paymentMethod = '信用卡', dayOfMonth = 1 }) {
    const cleanName = String(name || '').trim();
    const numeric = Number(amount);
    if (!cleanName) throw new Error('請輸入固定開支名稱');
    if (!Number.isFinite(numeric) || numeric <= 0) throw new Error('金額必須大於 0');

    const item = {
      id: generateId('rec'),
      name: cleanName,
      amount: Math.round(numeric * 100) / 100,
      currency: getCurrencyMeta(currency).code,
      categoryId,
      paymentMethod,
      dayOfMonth: Math.min(28, Math.max(1, Number(dayOfMonth) || 1)),
      lastAppliedMonth: null
    };
    state = { ...state, recurring: [...state.recurring, item] };
    persist();
    return item;
  }

  function deleteRecurring(id) {
    state = {
      ...state,
      recurring: state.recurring.filter((r) => r.id !== id)
    };
    persist();
  }

  function getPendingRecurring(monthKey) {
    return state.recurring.filter((r) => r.lastAppliedMonth !== monthKey);
  }

  function applyRecurringForMonth(monthKey) {
    const pending = getPendingRecurring(monthKey);
    if (pending.length === 0) return [];

    const maxDay = getDaysInMonth(monthKey);
    const created = [];
    const nextRecurring = state.recurring.map((r) => {
      if (r.lastAppliedMonth === monthKey) return r;
      const day = String(Math.min(r.dayOfMonth, maxDay)).padStart(2, '0');
      const rateToBase = getRateToBase(r.currency, state.settings.exchangeRates);
      const baseAmount = convertToBase(r.amount, r.currency, state.settings.exchangeRates);
      created.push({
        id: generateId('exp'),
        ledger: 'local',
        tripId: null,
        amount: r.amount,
        currency: r.currency,
        rateToBase,
        baseAmount,
        categoryId: r.categoryId,
        paymentMethod: r.paymentMethod,
        note: `${r.name}（固定開支）`,
        date: `${monthKey}-${day}`,
        createdAt: Date.now()
      });
      return { ...r, lastAppliedMonth: monthKey };
    });

    state = {
      ...state,
      expenses: [...created, ...state.expenses],
      recurring: nextRecurring
    };
    persist();
    return created;
  }

  function buildBreakdowns(expensesList) {
    const totalBase = Math.round(expensesList.reduce((acc, e) => acc + e.baseAmount, 0) * 100) / 100;
    const catTotals = new Map();
    const payTotals = new Map();

    for (const exp of expensesList) {
      catTotals.set(exp.categoryId, (catTotals.get(exp.categoryId) || 0) + exp.baseAmount);
      payTotals.set(exp.paymentMethod, (payTotals.get(exp.paymentMethod) || 0) + exp.baseAmount);
    }

    const catMap = new Map(state.categories.map((c) => [c.id, c]));
    const categoryBreakdown = Array.from(catTotals.entries())
      .map(([categoryId, amount]) => {
        const meta = catMap.get(categoryId) || { id: categoryId, name: '其他', color: '#7A7E85', icon: 'dots' };
        const rounded = Math.round(amount * 100) / 100;
        return {
          categoryId,
          name: meta.name,
          color: meta.color,
          icon: meta.icon,
          amount: rounded,
          percentage: totalBase > 0 ? Math.round((rounded / totalBase) * 1000) / 10 : 0
        };
      })
      .sort((a, b) => b.amount - a.amount);

    const paymentBreakdown = Array.from(payTotals.entries())
      .map(([method, amount]) => {
        const rounded = Math.round(amount * 100) / 100;
        return {
          method,
          amount: rounded,
          percentage: totalBase > 0 ? Math.round((rounded / totalBase) * 1000) / 10 : 0
        };
      })
      .sort((a, b) => b.amount - a.amount);

    return { totalBase, categoryBreakdown, paymentBreakdown };
  }

  function getLocalMonthSummary(monthKey, todayStr = formatDateISO()) {
    const localExpenses = state.expenses
      .filter((e) => e.ledger === 'local' && e.date.startsWith(monthKey))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

    const { totalBase, categoryBreakdown, paymentBreakdown } = buildBreakdowns(localExpenses);
    const budgetBase = state.settings.monthlyBudget;
    const remainingBase = Math.round((budgetBase - totalBase) * 100) / 100;
    const percentUsed = budgetBase > 0 ? Math.round((totalBase / budgetBase) * 1000) / 10 : 0;

    const daysInMonth = getDaysInMonth(monthKey);
    const currentMonthKey = todayStr.slice(0, 7);
    let daysElapsed = daysInMonth;
    let daysLeft = 0;

    if (monthKey === currentMonthKey) {
      daysElapsed = Math.max(1, Number(todayStr.slice(8, 10)));
      daysLeft = Math.max(1, daysInMonth - daysElapsed + 1);
    } else if (monthKey > currentMonthKey) {
      daysElapsed = 1;
      daysLeft = daysInMonth;
    }

    const dailyAverage = Math.round((totalBase / daysElapsed) * 100) / 100;
    const suggestedDailyRemaining = daysLeft > 0 && remainingBase > 0
      ? Math.round((remainingBase / daysLeft) * 100) / 100
      : 0;

    // 6-month trend ending at monthKey
    const trend6Months = [];
    for (let i = -5; i <= 0; i++) {
      const mKey = shiftMonthKey(monthKey, i);
      const sum = state.expenses
        .filter((e) => e.ledger === 'local' && e.date.startsWith(mKey))
        .reduce((acc, e) => acc + e.baseAmount, 0);
      trend6Months.push({
        key: mKey,
        label: `${Number(mKey.slice(5, 7))}月`,
        total: Math.round(sum * 100) / 100
      });
    }

    return {
      monthKey,
      expenses: localExpenses,
      totalBase,
      budgetBase,
      remainingBase,
      percentUsed,
      dailyAverage,
      suggestedDailyRemaining,
      daysElapsed,
      daysInMonth,
      categoryBreakdown,
      paymentBreakdown,
      trend6Months
    };
  }

  function getTravelTripSummary(tripId = state.settings.activeTripId) {
    const trip = state.trips.find((t) => t.id === tripId) || state.trips[0];
    const tripExpenses = state.expenses
      .filter((e) => e.ledger === 'travel' && e.tripId === trip.id)
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

    const { totalBase, categoryBreakdown, paymentBreakdown } = buildBreakdowns(tripExpenses);
    const rates = state.settings.exchangeRates;
    const totalInTripCurrency = convertFromBase(totalBase, trip.currency, rates);
    const budgetBase = trip.budgetBase || 0;
    const budgetInTripCurrency = convertFromBase(budgetBase, trip.currency, rates);
    const remainingBase = Math.round((budgetBase - totalBase) * 100) / 100;
    const percentUsed = budgetBase > 0 ? Math.round((totalBase / budgetBase) * 1000) / 10 : 0;

    // Daily spending series across days with recorded expenses
    const dayMap = new Map();
    for (const exp of tripExpenses) {
      dayMap.set(exp.date, (dayMap.get(exp.date) || 0) + exp.baseAmount);
    }
    const dailySeries = Array.from(dayMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, total]) => ({
        key: date,
        label: `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`,
        total: Math.round(total * 100) / 100
      }));

    const activeDays = Math.max(1, dailySeries.length);
    const dailyAverage = Math.round((totalBase / activeDays) * 100) / 100;

    return {
      trip,
      expenses: tripExpenses,
      totalBase,
      totalInTripCurrency,
      budgetBase,
      budgetInTripCurrency,
      remainingBase,
      percentUsed,
      dailyAverage,
      categoryBreakdown,
      paymentBreakdown,
      dailySeries
    };
  }

  function exportCSV({ scope = 'all', monthKey, tripId } = {}) {
    let list = [...state.expenses];
    if (scope === 'local') {
      list = list.filter((e) => e.ledger === 'local' && (!monthKey || e.date.startsWith(monthKey)));
    } else if (scope === 'travel') {
      const targetTrip = tripId || getActiveTrip().id;
      list = list.filter((e) => e.ledger === 'travel' && e.tripId === targetTrip);
    }
    list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

    const catMap = new Map(state.categories.map((c) => [c.id, c.name]));
    const tripMap = new Map(state.trips.map((t) => [t.id, t.name]));

    const header = ['賬本', '日期', '分類', '原幣金額', '幣種', '匯率(對HKD)', '折合港幣(HKD)', '付款方式', '備註'];
    const rows = list.map((e) => {
      const ledgerLabel = e.ledger === 'travel'
        ? `旅行：${tripMap.get(e.tripId) || '旅程'}`
        : '本地消費';
      return [
        ledgerLabel,
        e.date,
        catMap.get(e.categoryId) || '其他',
        e.amount,
        e.currency,
        e.rateToBase,
        e.baseAmount,
        e.paymentMethod,
        e.note
      ].map(escapeCSVField).join(',');
    });

    return `\uFEFF${header.join(',')}\r\n${rows.join('\r\n')}`;
  }

  function exportJSON() {
    return JSON.stringify(state, null, 2);
  }

  function importJSON(jsonText) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      throw new Error('備份檔案格式不正確（非有效 JSON）');
    }
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.expenses)) {
      throw new Error('備份檔案缺少消費記錄資料');
    }
    state = normalizeState(parsed);
    persist();
    return state;
  }

  function seedDemoData(todayStr = formatDateISO()) {
    const monthKey = todayStr.slice(0, 7);
    const prevMonth = shiftMonthKey(monthKey, -1);
    const prev2Month = shiftMonthKey(monthKey, -2);
    const activeTrip = getActiveTrip();
    const rates = state.settings.exchangeRates;

    const samples = [
      // Local current month
      { ledger: 'local', amount: 68, currency: 'HKD', categoryId: 'food', paymentMethod: 'Apple Pay', note: '叉燒飯配凍檸茶', date: todayStr },
      { ledger: 'local', amount: 18.6, currency: 'HKD', categoryId: 'transport', paymentMethod: '八達通', note: '港鐵來回', date: todayStr },
      { ledger: 'local', amount: 245, currency: 'HKD', categoryId: 'groceries', paymentMethod: '信用卡', note: '超市日用品', date: `${monthKey}-12` },
      { ledger: 'local', amount: 320, currency: 'HKD', categoryId: 'food', paymentMethod: 'PayMe / FPS', note: '朋友聚餐夾錢', date: `${monthKey}-10` },
      { ledger: 'local', amount: 42, currency: 'USD', categoryId: 'shopping', paymentMethod: '信用卡', note: '網購外幣用品', date: `${monthKey}-08` },
      { ledger: 'local', amount: 188, currency: 'HKD', categoryId: 'bills', paymentMethod: '信用卡', note: '手機月費', date: `${monthKey}-01` },
      // Previous months for trend chart
      { ledger: 'local', amount: 4850, currency: 'HKD', categoryId: 'food', paymentMethod: '信用卡', note: '上月餐飲總結', date: `${prevMonth}-15` },
      { ledger: 'local', amount: 2300, currency: 'HKD', categoryId: 'shopping', paymentMethod: 'Apple Pay', note: '秋冬衣物', date: `${prevMonth}-09` },
      { ledger: 'local', amount: 5400, currency: 'HKD', categoryId: 'bills', paymentMethod: '信用卡', note: '雜費與家用', date: `${prev2Month}-18` },
      // Travel sample expenses
      { ledger: 'travel', tripId: activeTrip.id, amount: 4200, currency: 'HKD', categoryId: 'hotel', paymentMethod: '信用卡', note: '東京來回機票', date: `${monthKey}-05` },
      { ledger: 'travel', tripId: activeTrip.id, amount: 3600, currency: 'JPY', categoryId: 'food', paymentMethod: '外幣現金', note: '築地海鮮丼', date: `${monthKey}-14` },
      { ledger: 'travel', tripId: activeTrip.id, amount: 14500, currency: 'JPY', categoryId: 'shopping', paymentMethod: '信用卡', note: '藥妝免稅手信', date: `${monthKey}-15` },
      { ledger: 'travel', tripId: activeTrip.id, amount: 2800, currency: 'JPY', categoryId: 'transport', paymentMethod: 'Apple Pay', note: 'Suica 增值', date: `${monthKey}-15` },
      { ledger: 'travel', tripId: activeTrip.id, amount: 6500, currency: 'JPY', categoryId: 'ticket', paymentMethod: '信用卡', note: 'teamLab 門票', date: `${monthKey}-16` }
    ];

    const newExpenses = samples.map((s, idx) => {
      const rate = getRateToBase(s.currency, rates);
      return {
        id: `demo_${Date.now()}_${idx}`,
        ledger: s.ledger,
        tripId: s.ledger === 'travel' ? s.tripId : null,
        amount: s.amount,
        currency: s.currency,
        rateToBase: rate,
        baseAmount: convertToBase(s.amount, s.currency, rates),
        categoryId: s.categoryId,
        paymentMethod: s.paymentMethod,
        note: s.note,
        date: s.date,
        createdAt: Date.now() - idx * 60000
      };
    });

    state = {
      ...state,
      expenses: [...newExpenses, ...state.expenses],
      recurring: state.recurring.length > 0 ? state.recurring : [
        { id: 'rec_demo_1', name: '寬頻上網', amount: 198, currency: 'HKD', categoryId: 'bills', paymentMethod: '信用卡', dayOfMonth: 5, lastAppliedMonth: null },
        { id: 'rec_demo_2', name: 'iCloud+ / 音樂月費', amount: 78, currency: 'HKD', categoryId: 'entertainment', paymentMethod: 'Apple Pay', dayOfMonth: 12, lastAppliedMonth: null }
      ]
    };
    persist();
  }

  return {
    getState,
    subscribe,
    getActiveTrip,
    getCategoriesForLedger,
    setActiveLedger,
    setActiveTrip,
    updateSettings,
    setExchangeRate,
    setAllExchangeRates,
    addTrip,
    updateTrip,
    deleteTrip,
    addCategory,
    deleteCategory,
    addExpense,
    updateExpense,
    deleteExpense,
    restoreExpense,
    addRecurring,
    deleteRecurring,
    getPendingRecurring,
    applyRecurringForMonth,
    getLocalMonthSummary,
    getTravelTripSummary,
    exportCSV,
    exportJSON,
    importJSON,
    seedDemoData
  };
}
