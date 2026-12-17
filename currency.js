/**
 * Multi-currency catalog, conversion helpers, and live reference FX sync.
 * All exchange rates are stored as "HKD per 1 unit of foreign currency"
 * (e.g. JPY = 0.051 means 1 JPY = 0.051 HKD, so 1000 JPY = 51 HKD).
 */

export const BASE_CURRENCY = 'HKD';

export const CURRENCIES = [
  { code: 'HKD', symbol: 'HK$', name: '港幣', shortLabel: 'HKD 港幣', decimals: 2, defaultRate: 1 },
  { code: 'JPY', symbol: '¥', name: '日圓', shortLabel: 'JPY 日圓', decimals: 0, defaultRate: 0.051 },
  { code: 'TWD', symbol: 'NT$', name: '新台幣', shortLabel: 'TWD 台幣', decimals: 0, defaultRate: 0.24 },
  { code: 'KRW', symbol: '₩', name: '韓元', shortLabel: 'KRW 韓元', decimals: 0, defaultRate: 0.0055 },
  { code: 'THB', symbol: '฿', name: '泰銖', shortLabel: 'THB 泰銖', decimals: 2, defaultRate: 0.225 },
  { code: 'CNY', symbol: '¥', name: '人民幣', shortLabel: 'CNY 人民幣', decimals: 2, defaultRate: 1.07 },
  { code: 'USD', symbol: 'US$', name: '美元', shortLabel: 'USD 美元', decimals: 2, defaultRate: 7.78 },
  { code: 'EUR', symbol: '€', name: '歐元', shortLabel: 'EUR 歐元', decimals: 2, defaultRate: 8.2 },
  { code: 'GBP', symbol: '£', name: '英鎊', shortLabel: 'GBP 英鎊', decimals: 2, defaultRate: 9.85 },
  { code: 'SGD', symbol: 'S$', name: '新加坡元', shortLabel: 'SGD 星幣', decimals: 2, defaultRate: 5.8 },
  { code: 'AUD', symbol: 'A$', name: '澳元', shortLabel: 'AUD 澳元', decimals: 2, defaultRate: 5.0 },
  { code: 'MOP', symbol: 'MOP$', name: '澳門元', shortLabel: 'MOP 澳門元', decimals: 2, defaultRate: 0.97 }
];

const CURRENCY_MAP = new Map(CURRENCIES.map((c) => [c.code, c]));

export function getCurrencyMeta(code) {
  return CURRENCY_MAP.get(code) || CURRENCY_MAP.get(BASE_CURRENCY);
}

export function getDefaultRates() {
  const rates = {};
  for (const item of CURRENCIES) {
    rates[item.code] = item.defaultRate;
  }
  return rates;
}

export function getRateToBase(currencyCode, rates) {
  if (currencyCode === BASE_CURRENCY) return 1;
  const custom = rates && typeof rates[currencyCode] === 'number' && rates[currencyCode] > 0
    ? rates[currencyCode]
    : getCurrencyMeta(currencyCode).defaultRate;
  return custom;
}

/**
 * Convert an amount in `currencyCode` to HKD (rounded to 2 decimal places).
 */
export function convertToBase(amount, currencyCode, rates) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  const rate = getRateToBase(currencyCode, rates);
  return Math.round(numeric * rate * 100) / 100;
}

/**
 * Convert an amount in HKD to `targetCurrencyCode`.
 */
export function convertFromBase(baseAmount, targetCurrencyCode, rates) {
  const numeric = Number(baseAmount);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  const rate = getRateToBase(targetCurrencyCode, rates);
  const meta = getCurrencyMeta(targetCurrencyCode);
  const raw = numeric / rate;
  const factor = Math.pow(10, meta.decimals);
  return Math.round(raw * factor) / factor;
}

/**
 * Format an amount cleanly with symbol and thousand separators.
 * @param {number} amount
 * @param {string} [currencyCode='HKD']
 * @param {{ showCode?: boolean, compactDecimals?: boolean }} [options]
 */
export function formatMoney(amount, currencyCode = BASE_CURRENCY, options = {}) {
  const meta = getCurrencyMeta(currencyCode);
  const numeric = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const absVal = Math.abs(numeric);
  const isWhole = Math.abs(absVal - Math.round(absVal)) < 0.005;
  const decimals = options.compactDecimals && isWhole ? 0 : meta.decimals;

  const formattedNumber = absVal.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: meta.decimals
  });

  const sign = numeric < 0 ? '-' : '';
  const prefix = options.showCode && meta.code !== BASE_CURRENCY
    ? `${meta.code} ${meta.symbol}`
    : meta.symbol;
  return `${sign}${prefix}${formattedNumber}`;
}

/**
 * Fetch live reference rates relative to HKD using open.er-api.com (no API key required).
 * Returns { rates, updatedAt } where each rate is HKD per 1 unit of foreign currency.
 */
export async function fetchLiveRates(fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('環境不支援網絡請求');
  }
  const response = await fetchImpl('https://open.er-api.com/v6/latest/HKD');
  if (!response.ok) {
    throw new Error(`匯率伺服器回應錯誤 (${response.status})`);
  }
  const data = await response.json();
  if (!data || data.result !== 'success' || !data.rates) {
    throw new Error('匯率資料格式無效');
  }

  const nextRates = getDefaultRates();
  for (const item of CURRENCIES) {
    if (item.code === BASE_CURRENCY) {
      nextRates[item.code] = 1;
      continue;
    }
    const perOneHKD = Number(data.rates[item.code]);
    if (Number.isFinite(perOneHKD) && perOneHKD > 0) {
      const hkdPerUnit = 1 / perOneHKD;
      // Keep 5 significant figures for clean display (e.g. 0.00548, 0.0512, 7.781)
      nextRates[item.code] = Number(hkdPerUnit.toPrecision(4));
    }
  }

  const now = new Date();
  const updatedAt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return { rates: nextRates, updatedAt };
}
