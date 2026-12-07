const CURRENCY = import.meta.env.VITE_CURRENCY || 'USD';

export const formatCurrency = (value) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY, maximumFractionDigits: 2 }).format(
    Number(value || 0)
  );

export const formatNumber = (value) => new Intl.NumberFormat('en-US').format(Number(value || 0));

export const formatDate = (value) => (value ? new Date(value).toLocaleDateString() : '-');

export const formatDateTime = (value) => (value ? new Date(value).toLocaleString() : '-');

// Today's date as YYYY-MM-DD (used as default for date inputs)
export const todayInputValue = () => {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

export const STOCK_OUT_REASONS = [
  { value: 'sale', label: 'Sale' },
  { value: 'damaged', label: 'Damaged' },
  { value: 'expired', label: 'Expired' },
  { value: 'returned_to_supplier', label: 'Returned to supplier' },
  { value: 'internal_use', label: 'Internal use' },
  { value: 'other', label: 'Other' },
];

export const reasonLabel = (value) => {
  const found = STOCK_OUT_REASONS.find((r) => r.value === value);
  return found ? found.label : value || '-';
};

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('') || 'U';
