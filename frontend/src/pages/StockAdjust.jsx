import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios.js';
import { useToast } from '../context/ToastContext.jsx';
import Loader from '../components/Loader.jsx';
import { formatNumber } from '../utils/format.js';

const REASON_SUGGESTIONS = ['Physical count correction', 'Damaged in storage', 'Data entry error', 'Stock found', 'Other'];

// Admin only: set the exact stock quantity after a physical count
export default function StockAdjust() {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({ productId: searchParams.get('product') || '', newQuantity: '', reason: '', notes: '' });

  useEffect(() => {
    api.get('/products', { params: { limit: 100, sortBy: 'name', order: 'asc' } })
      .then(({ data }) => setProducts(data.data))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = products.find((p) => p._id === form.productId);
  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const onProductChange = (e) => {
    const prod = products.find((p) => p._id === e.target.value);
    setForm({ ...form, productId: e.target.value, newQuantity: prod ? String(prod.currentStock) : '' });
  };

  const change = selected && form.newQuantity !== '' ? Number(form.newQuantity) - selected.currentStock : null;

  const validate = () => {
    const e = {};
    if (!form.productId) e.productId = 'Select a product';
    if (!/^\d+$/.test(form.newQuantity)) e.newQuantity = 'Enter a whole number (0 or more)';
    else if (selected && Number(form.newQuantity) === selected.currentStock) e.newQuantity = 'This is already the current stock';
    if (!form.reason.trim()) e.reason = 'A reason is required for adjustments';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const { data } = await api.post('/stock/adjust', {
        productId: form.productId,
        newQuantity: Number(form.newQuantity),
        reason: form.reason.trim(),
        notes: form.notes,
      });
      const updated = data.data.product;
      setProducts((list) => list.map((p) => (p._id === updated._id ? { ...p, currentStock: updated.currentStock } : p)));
      toast.success(`Stock adjusted to ${updated.currentStock}`);
      setForm((f) => ({ ...f, newQuantity: String(updated.currentStock), reason: '', notes: '' }));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader text="Loading products..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Stock Adjustment</h1>
          <p>Correct stock after a physical count or error. Every adjustment is logged.</p>
        </div>
      </div>

      <div className="grid-2">
        <form className="card" onSubmit={submit} noValidate>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="product">Product <span className="req">*</span></label>
              <select id="product" className={`select ${errors.productId ? 'invalid' : ''}`} value={form.productId} onChange={onProductChange}>
                <option value="">Select product</option>
                {products.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>)}
              </select>
              {errors.productId && <span className="field-error">{errors.productId}</span>}
            </div>

            <div className="field">
              <label htmlFor="newQty">Correct quantity <span className="req">*</span></label>
              <input id="newQty" type="number" min="0" step="1" className={`input ${errors.newQuantity ? 'invalid' : ''}`} value={form.newQuantity} onChange={update('newQuantity')} disabled={!selected} />
              {errors.newQuantity && <span className="field-error">{errors.newQuantity}</span>}
            </div>

            <div className="field">
              <label htmlFor="reason">Reason <span className="req">*</span></label>
              <input id="reason" list="reasons" className={`input ${errors.reason ? 'invalid' : ''}`} value={form.reason} onChange={update('reason')} placeholder="Why is stock changing?" />
              <datalist id="reasons">{REASON_SUGGESTIONS.map((r) => <option key={r} value={r} />)}</datalist>
              {errors.reason && <span className="field-error">{errors.reason}</span>}
            </div>

            <div className="field full">
              <label htmlFor="notes">Notes</label>
              <textarea id="notes" className="textarea" value={form.notes} onChange={update('notes')} maxLength={500} />
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving || !selected}>
              <SlidersHorizontal size={16} /> {saving ? 'Saving...' : 'Apply adjustment'}
            </button>
          </div>
        </form>

        <div className="card">
          <h3>Adjustment preview</h3>
          {selected ? (
            <dl className="detail-grid">
              <div><dt>Product</dt><dd>{selected.name}</dd></div>
              <div><dt>Current stock</dt><dd>{formatNumber(selected.currentStock)} {selected.unit}</dd></div>
              <div><dt>New stock</dt><dd>{form.newQuantity !== '' ? formatNumber(form.newQuantity) : '-'}</dd></div>
              <div>
                <dt>Change</dt>
                <dd className={change > 0 ? 'pos' : change < 0 ? 'neg' : ''}>
                  {change === null || isNaN(change) ? '-' : change > 0 ? `+${change}` : change}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="muted">Select a product to preview the adjustment.</p>
          )}
        </div>
      </div>
    </div>
  );
}
