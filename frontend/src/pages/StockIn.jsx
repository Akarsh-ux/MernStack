import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDownToLine } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios.js';
import { useToast } from '../context/ToastContext.jsx';
import Loader from '../components/Loader.jsx';
import { todayInputValue, formatNumber } from '../utils/format.js';

// Records stock coming into the warehouse (purchases / deliveries)
export default function StockIn() {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({
    productId: searchParams.get('product') || '',
    quantity: '',
    unitCost: '',
    supplierId: '',
    invoiceNumber: '',
    batchNo: '',
    date: todayInputValue(),
    notes: '',
  });

  useEffect(() => {
    Promise.all([
      api.get('/products', { params: { limit: 100, sortBy: 'name', order: 'asc' } }),
      api.get('/suppliers'),
    ])
      .then(([p, s]) => {
        setProducts(p.data.data);
        setSuppliers(s.data.data);
        const preselected = p.data.data.find((x) => x._id === searchParams.get('product'));
        if (preselected?.supplier) setForm((f) => ({ ...f, supplierId: preselected.supplier._id }));
      })
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = products.find((p) => p._id === form.productId);
  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const onProductChange = (e) => {
    const prod = products.find((p) => p._id === e.target.value);
    setForm({ ...form, productId: e.target.value, supplierId: prod?.supplier?._id || '' });
  };

  const validate = () => {
    const e = {};
    if (!form.productId) e.productId = 'Select a product';
    if (!/^\d+$/.test(form.quantity) || Number(form.quantity) <= 0) e.quantity = 'Enter a whole number greater than 0';
    if (form.unitCost !== '' && Number(form.unitCost) < 0) e.unitCost = 'Unit cost cannot be negative';
    if (!form.date) e.date = 'Select a date';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        productId: form.productId,
        quantity: Number(form.quantity),
        date: form.date,
        notes: form.notes,
        invoiceNumber: form.invoiceNumber,
        batchNo: form.batchNo,
      };
      if (form.unitCost !== '') payload.unitCost = Number(form.unitCost);
      if (form.supplierId) payload.supplierId = form.supplierId;

      const { data } = await api.post('/stock/in', payload);
      const updated = data.data.product;
      setProducts((list) => list.map((p) => (p._id === updated._id ? { ...p, currentStock: updated.currentStock } : p)));
      toast.success(`Stock added. New stock level: ${updated.currentStock}`);
      setForm((f) => ({ ...f, quantity: '', unitCost: '', invoiceNumber: '', batchNo: '', notes: '' }));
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
          <h1>Stock In</h1>
          <p>Record goods received from suppliers. Stock increases automatically.</p>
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
              {products.length === 0 && <span className="hint">No products yet. Add a product first.</span>}
            </div>

            <div className="field">
              <label htmlFor="quantity">Quantity <span className="req">*</span></label>
              <input id="quantity" type="number" min="1" step="1" className={`input ${errors.quantity ? 'invalid' : ''}`} value={form.quantity} onChange={update('quantity')} placeholder="e.g. 50" />
              {errors.quantity && <span className="field-error">{errors.quantity}</span>}
            </div>

            <div className="field">
              <label htmlFor="date">Date <span className="req">*</span></label>
              <input id="date" type="date" className={`input ${errors.date ? 'invalid' : ''}`} value={form.date} onChange={update('date')} />
              {errors.date && <span className="field-error">{errors.date}</span>}
            </div>

            <div className="field">
              <label htmlFor="unitCost">Purchase cost per unit</label>
              <input id="unitCost" type="number" min="0" step="0.01" className={`input ${errors.unitCost ? 'invalid' : ''}`} value={form.unitCost} onChange={update('unitCost')} placeholder="Optional" />
              {errors.unitCost && <span className="field-error">{errors.unitCost}</span>}
            </div>

            <div className="field">
              <label htmlFor="supplier">Supplier</label>
              <select id="supplier" className="select" value={form.supplierId} onChange={update('supplierId')}>
                <option value="">No supplier</option>
                {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>

            <div className="field">
              <label htmlFor="invoice">Invoice / PO number</label>
              <input id="invoice" className="input" value={form.invoiceNumber} onChange={update('invoiceNumber')} />
            </div>

            <div className="field">
              <label htmlFor="batch">Batch number</label>
              <input id="batch" className="input" value={form.batchNo} onChange={update('batchNo')} />
            </div>

            <div className="field full">
              <label htmlFor="notes">Notes</label>
              <textarea id="notes" className="textarea" value={form.notes} onChange={update('notes')} maxLength={500} />
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <ArrowDownToLine size={16} /> {saving ? 'Saving...' : 'Record Stock In'}
            </button>
          </div>
        </form>

        <div className="card">
          <h3>Selected product</h3>
          {selected ? (
            <dl className="detail-grid">
              <div><dt>Name</dt><dd>{selected.name}</dd></div>
              <div><dt>SKU</dt><dd className="sku">{selected.sku}</dd></div>
              <div><dt>Current stock</dt><dd>{formatNumber(selected.currentStock)} {selected.unit}</dd></div>
              <div><dt>Minimum level</dt><dd>{selected.minStockLevel}</dd></div>
            </dl>
          ) : (
            <p className="muted">Choose a product to see its current stock.</p>
          )}
        </div>
      </div>
    </div>
  );
}
