import { formatMoney } from './currency.js';

/**
 * Clean 1.75px stroke line icons (no external font dependency).
 */
export const ICONS = {
  utensils: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>',
  train: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="16" rx="3"/><path d="M4 11h16"/><path d="M12 3v8"/><path d="m8 19-2 3"/><path d="m18 22-2-3"/><circle cx="8" cy="15" r="1"/><circle cx="16" cy="15" r="1"/></svg>',
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
  cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
  plane: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>',
  ticket: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>',
  tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/></svg>',
  dots: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>'
};

export function getIconSvg(name) {
  return ICONS[name] || ICONS.dots;
}

/**
 * Render an interactive SVG Donut Chart for category breakdown.
 */
export function renderDonutChart(container, breakdown, totalBase, selectedCategoryId, onSelect) {
  if (!container) return;

  if (!breakdown || breakdown.length === 0 || totalBase <= 0) {
    container.innerHTML = '<p class="section-sub" style="padding:24px 0;text-align:center;">呢段期間暫時未有消費記錄</p>';
    return;
  }

  const size = 210;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 76;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;
  const segments = breakdown.map((item) => {
    const ratio = item.amount / totalBase;
    const dash = Math.max(2, ratio * circumference - 2);
    const gap = Math.max(0, circumference - dash);
    const isSelected = selectedCategoryId === item.categoryId;
    const dimmed = selectedCategoryId && !isSelected;
    const seg = `
      <circle
        class="donut-segment"
        data-cat-id="${item.categoryId}"
        cx="${cx}"
        cy="${cy}"
        r="${radius}"
        fill="none"
        stroke="${item.color}"
        stroke-width="${isSelected ? 26 : 21}"
        stroke-dasharray="${dash} ${gap}"
        stroke-dashoffset="${-offset}"
        opacity="${dimmed ? 0.35 : 1}"
        transform="rotate(-90 ${cx} ${cy})"
      />
    `;
    offset += ratio * circumference;
    return seg;
  }).join('');

  const activeItem = selectedCategoryId
    ? breakdown.find((b) => b.categoryId === selectedCategoryId)
    : null;
  const centerLabel = activeItem ? activeItem.name : '總支出';
  const centerValue = activeItem
    ? formatMoney(activeItem.amount, 'HKD', { compactDecimals: true })
    : formatMoney(totalBase, 'HKD', { compactDecimals: true });
  const centerSub = activeItem ? `${activeItem.percentage}%` : `${breakdown.length} 個分類`;

  container.innerHTML = `
    <svg class="donut-svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="分類消費圓環圖">
      <circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="var(--bg-surface-subtle)" stroke-width="21" />
      ${segments}
      <text x="${cx}" y="${cy - 14}" text-anchor="middle" fill="var(--text-muted)" font-size="12" font-weight="600">${escapeHtml(centerLabel)}</text>
      <text x="${cx}" y="${cy + 10}" text-anchor="middle" fill="var(--text-primary)" font-size="18" font-weight="700" class="tabular">${escapeHtml(centerValue)}</text>
      <text x="${cx}" y="${cy + 29}" text-anchor="middle" fill="var(--accent)" font-size="12" font-weight="600">${escapeHtml(centerSub)}</text>
    </svg>
  `;

  container.querySelectorAll('.donut-segment').forEach((el) => {
    el.addEventListener('click', () => {
      const catId = el.getAttribute('data-cat-id');
      onSelect(selectedCategoryId === catId ? null : catId);
    });
  });
}

/**
 * Render a clean interactive SVG Bar Chart for 6-month trend or trip daily spend.
 */
export function renderBarChart(container, series, activeKey, onSelect) {
  if (!container) return;

  if (!series || series.length === 0 || series.every((s) => s.total === 0)) {
    container.innerHTML = '<p class="section-sub" style="padding:24px 0;text-align:center;">未有足夠趨勢資料</p>';
    return;
  }

  const width = 340;
  const height = 184;
  const padTop = 26;
  const padBottom = 30;
  const padX = 10;
  const chartH = height - padTop - padBottom;
  const maxVal = Math.max(...series.map((s) => s.total), 1);

  const count = series.length;
  const slotW = (width - padX * 2) / count;
  const barW = Math.min(32, Math.max(16, slotW * 0.54));

  const bars = series.map((item, idx) => {
    const barH = item.total > 0 ? Math.max(6, (item.total / maxVal) * chartH) : 3;
    const x = padX + idx * slotW + (slotW - barW) / 2;
    const y = padTop + (chartH - barH);
    const isActive = item.key === activeKey;
    const fill = isActive ? 'var(--accent)' : 'var(--bg-surface-subtle)';
    const textFill = isActive ? 'var(--accent)' : 'var(--text-muted)';
    const valLabel = item.total >= 1000
      ? `${(item.total / 1000).toFixed(1)}k`
      : item.total > 0
        ? String(Math.round(item.total))
        : '';

    return `
      <g class="trend-bar-group" data-series-key="${escapeHtml(item.key)}">
        <rect x="${x}" y="${y}" width="${barW}" height="${barH}" rx="6" fill="${fill}" />
        ${valLabel ? `<text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" fill="${textFill}" font-size="11" font-weight="600" class="tabular">${escapeHtml(valLabel)}</text>` : ''}
        <text x="${x + barW / 2}" y="${height - 8}" text-anchor="middle" fill="${textFill}" font-size="12" font-weight="${isActive ? '700' : '500'}">${escapeHtml(item.label)}</text>
      </g>
    `;
  }).join('');

  container.innerHTML = `
    <svg class="trend-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="消費趨勢圖">
      <line x1="${padX}" y1="${padTop + chartH}" x2="${width - padX}" y2="${padTop + chartH}" stroke="var(--border-hairline)" stroke-width="1" />
      ${bars}
    </svg>
  `;

  if (typeof onSelect === 'function') {
    container.querySelectorAll('.trend-bar-group').forEach((group) => {
      group.addEventListener('click', () => {
        onSelect(group.getAttribute('data-series-key'));
      });
    });
  }
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
