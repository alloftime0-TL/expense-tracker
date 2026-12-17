/**
 * Safe expression calculator for the custom iPhone numeric keypad.
 * Supports digits, decimal point, addition (+), and subtraction (-),
 * using integer-cent arithmetic to prevent floating-point drift.
 */

const OPERATORS = new Set(['+', '-']);

/**
 * Process a single keypad input against the current expression string.
 * @param {string} expr
 * @param {string} key - '0'..'9', '.', '+', '-', 'backspace', 'clear', '='
 * @param {number} [maxDecimals=2]
 * @returns {string}
 */
export function applyCalculatorKey(expr, key, maxDecimals = 2) {
  const current = typeof expr === 'string' ? expr : '';

  if (key === 'clear') {
    return '';
  }

  if (key === 'backspace') {
    return current.slice(0, -1);
  }

  if (key === '=') {
    const evaluated = evaluateExpression(current);
    if (!evaluated.valid) return current;
    return formatEvaluatedNumber(evaluated.value, maxDecimals);
  }

  if (OPERATORS.has(key)) {
    if (!current) return '';
    const lastChar = current[current.length - 1];
    if (OPERATORS.has(lastChar)) {
      return current.slice(0, -1) + key;
    }
    if (lastChar === '.') {
      return current.slice(0, -1) + key;
    }
    return current + key;
  }

  if (key === '.') {
    if (maxDecimals === 0) return current;
    const activeToken = getActiveNumberToken(current);
    if (activeToken.includes('.')) return current;
    if (!activeToken) return current + '0.';
    return current + '.';
  }

  if (/^[0-9]$/.test(key)) {
    const activeToken = getActiveNumberToken(current);
    // Limit decimal places
    const dotIdx = activeToken.indexOf('.');
    if (dotIdx !== -1 && activeToken.length - dotIdx - 1 >= maxDecimals) {
      return current;
    }
    // Prevent overly long single numbers (max 9 integer digits)
    const intPart = dotIdx === -1 ? activeToken : activeToken.slice(0, dotIdx);
    if (dotIdx === -1 && intPart.length >= 9) {
      return current;
    }
    // Replace standalone leading zero
    if (activeToken === '0') {
      return current.slice(0, -1) + key;
    }
    return current + key;
  }

  return current;
}

/**
 * Safely evaluate a simple +/- arithmetic expression without eval().
 * @param {string} expr
 * @returns {{ valid: boolean, value: number, hasOperator: boolean }}
 */
export function evaluateExpression(expr) {
  if (!expr || typeof expr !== 'string') {
    return { valid: false, value: 0, hasOperator: false };
  }

  // Strip trailing operator or dangling decimal point for live preview
  let cleaned = expr.trim();
  while (cleaned.length > 0 && (OPERATORS.has(cleaned[cleaned.length - 1]) || cleaned[cleaned.length - 1] === '.')) {
    cleaned = cleaned.slice(0, -1);
  }

  if (!cleaned) {
    return { valid: false, value: 0, hasOperator: false };
  }

  const tokens = cleaned.match(/[+-]?[0-9]+(?:\.[0-9]+)?/g);
  if (!tokens || tokens.join('') !== cleaned) {
    return { valid: false, value: 0, hasOperator: false };
  }

  let totalCents = 0;
  for (const token of tokens) {
    const num = Number(token);
    if (!Number.isFinite(num)) {
      return { valid: false, value: 0, hasOperator: false };
    }
    totalCents += Math.round(num * 100);
  }

  const value = totalCents / 100;
  const hasOperator = tokens.length > 1;
  return { valid: true, value, hasOperator };
}

function getActiveNumberToken(expr) {
  let idx = Math.max(expr.lastIndexOf('+'), expr.lastIndexOf('-'));
  return idx === -1 ? expr : expr.slice(idx + 1);
}

function formatEvaluatedNumber(num, maxDecimals) {
  const clamped = Math.max(0, num);
  if (maxDecimals === 0) {
    return String(Math.round(clamped));
  }
  const fixed = clamped.toFixed(maxDecimals);
  return fixed.replace(/\.?0+$/, '') || '0';
}
