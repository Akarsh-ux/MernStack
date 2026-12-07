import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpFromLine } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios.js';
import { useToast } from '../context/ToastContext.jsx';
import Loader from '../components/Loader.jsx';
import { todayInputValue, formatNumber, STOCK_OUT_REASONS } from '../utils/format.js';

// Records stock leaving the warehouse (sales, damage, expiry, etc.)
export default function StockOut() {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({
    productId: searchParams.get('product') || '',
    quantity: '',
    reason: '',
    date: todayInputValue(),
    notes: '',
  });

  useEffect(() => {
    api.get('/products', { params: { limit: 100, sortBy: 'name', order: 'asc' } })
      .then(({ data }) => setProducts(data.data))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = products.find((p) => p._id === form.productId);
  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const validate = () => {
    const e = {};
    if (!form.productId) e.productId = 'Select a product';
    if (!/^\d+$/.test(form.quantity) || Number(form.quantity) <= 0) e.quantity = 'Enter a whole number greater than 0';
    else if (selected && Number(form.quantity) > selected.currentStock) {
      e.quantity = `Only ${selected.currentStock} ${selected.unit} available`;
    }
    if (!form.reason) e.reason = 'Select a reason';
    if (!form.date) e.date = 'Select a date';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const { data } = await api.post('/stock/out', {
        productId: form.productId,
        quantity: Number(form.quantity),
        reason: form.reason,
        date: form.date,
        notes: form.notes,
      });
      const updated = data.data.product;
      setProducts((list) => list.map((p) => (p._id === updated._id ? { ...p, currentStock: updated.currentStock, stockStatus: updated.stockStatus } : p)));
      toast.success(`Stock removed. Remaining: ${updated.currentStock}`);
      setForm((f) => ({ ...f, quantity: '', notes: '' }));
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
          <h1>Stock Out</h1>
          <p>Record items leaving stock. You cannot take out more than is available.</p>
        </div>
      </div>

      <div className="grid-2">
        <form className="card" onSubmit={submit} noValidate>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="product">Product <span className="req">*</span></label>
              <select id="product" className={`select ${errors.productId ? 'invalid' : ''}`} value={form.productId} onChange={update('productId')}>
                <option value="">Select product</option>
                {products.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.sku}) – {p.currentStock} {p.unit}</option>)}
              </select>
              {errors.productId && <span className="field-error">{errors.productId}</span>}
            </div>

            <div className="field">
              <label htmlFor="quantity">Quantity <span className="req">*</span></label>
              <input id="quantity" type="number" min="1" step="1" className={`input ${errors.quantity ? 'invalid' : ''}`} value={form.quantity} onChange={update('quantity')} placeholder="e.g. 5" />
              {errors.quantity && <span className="field-error">{errors.quantity}</span>}
            </div>

            <div className="field">
              <label htmlFor="reason">Reason <span className="req">*</span></label>
              <select id="reason" className={`select ${errors.reason ? 'invalid' : ''}`} value={form.reason} onChange={update('reason')}>
                <option value="">Select reason</option>
                {STOCK_OUT_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
              {errors.reason && <span className="field-error">{errors.reason}</span>}
            </div>

            <div className="field">
              <label htmlFor="date">Date <span className="req">*</span></label>
              <input id="date" type="date" className={`input ${errors.date ? 'invalid' : ''}`} value={form.date} onChange={update('date')} />
              {errors.date && <span className="field-error">{errors.date}</span>}
            </div>

            <div className="field full">
              <label htmlFor="notes">Notes</label>
              <textarea id="notes" className="textarea" value={form.notes} onChange={update('notes')} maxLength={500} />
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <ArrowUpFromLine size={16} /> {saving ? 'Saving...' : 'Record Stock Out'}
            </button>
          </div>
        </form>

        <div className="card">
          <h3>Selected product</h3>
          {selected ? (
            <dl className="detail-grid">
              <div><dt>Name</dt><dd>{selected.name}</dd></div>
              <div><dt>SKU</dt><dd className="sku">{selected.sku}</dd></div>
              <div><dt>Available</dt><dd>{formatNumber(selected.currentStock)} {selected.unit}</dd></div>
              <div><dt>Minimum level</dt><dd>{selected.minStockLevel}</dd></div>
            </dl>
          ) : (
            <p className="muted">Choose a product to see how much is available.</p>
          )}
        </div>
      </div>
    </div>
  );
}
