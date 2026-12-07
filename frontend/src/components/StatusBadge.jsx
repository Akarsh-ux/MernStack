const STOCK_LABELS = { ok: 'In stock', low: 'Low stock', out: 'Out of stock' };

export function StockBadge({ status }) {
  return <span className={`badge badge-${status}`}>{STOCK_LABELS[status] || status}</span>;
}

const TYPE_CLASS = { IN: 'in', OUT: 'out', ADJUSTMENT: 'adj' };
const TYPE_TEXT = { IN: 'Stock In', OUT: 'Stock Out', ADJUSTMENT: 'Adjustment' };

export function TypeBadge({ type }) {
  return <span className={`badge badge-type-${TYPE_CLASS[type] || 'adj'}`}>{TYPE_TEXT[type] || type}</span>;
}
