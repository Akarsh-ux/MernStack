import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/axios.js';
import { useToast } from '../context/ToastContext.jsx';
import Pagination from '../components/Pagination.jsx';
import { TypeBadge } from '../components/StatusBadge.jsx';
import { formatDateTime, reasonLabel } from '../utils/format.js';

export default function StockHistory() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ type: '', productId: '', categoryId: '', from: '', to: '' });
  const [page, setPage] = useState(1);

  useEffect(() => {
    api.get('/products', { params: { limit: 100, sortBy: 'name', order: 'asc' } }).then(({ data }) => setProducts(data.data)).catch(() => {});
    api.get('/categories').then(({ data }) => setCategories(data.data)).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 15 };
      Object.entries(filters).forEach(([k, v]) => v && (params[k] = v));
      const { data } = await api.get('/stock/history', { params });
      setItems(data.data);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filters, page, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const setFilter = (key) => (e) => {
    setFilters((f) => ({ ...f, [key]: e.target.value }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters({ type: '', productId: '', categoryId: '', from: '', to: '' });
    setPage(1);
  };

  const detailsFor = (t) => {
    if (t.type === 'IN') {
      return [t.supplier?.name, t.purchaseDetails?.invoiceNumber && `Inv: ${t.purchaseDetails.invoiceNumber}`]
        .filter(Boolean).join(' · ') || '-';
    }
    if (t.type === 'OUT') return reasonLabel(t.reason);
    return t.reason || '-';
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Stock History</h1>
          <p>Every stock movement, who made it, and when</p>
        </div>
        <button className="btn btn-ghost" onClick={clearFilters}>Clear filters</button>
      </div>

      <div className="toolbar">
        <select className="select" value={filters.type} onChange={setFilter('type')}>
          <option value="">All types</option>
          <option value="IN">Stock In</option>
          <option value="OUT">Stock Out</option>
          <option value="ADJUSTMENT">Adjustments</option>
        </select>
        <select className="select" value={filters.categoryId} onChange={setFilter('categoryId')}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <select className="select" value={filters.productId} onChange={setFilter('productId')}>
          <option value="">All products</option>
          {products.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
        </select>
        <input type="date" className="input" style={{ width: 'auto' }} value={filters.from} onChange={setFilter('from')} title="From date" />
        <input type="date" className="input" style={{ width: 'auto' }} value={filters.to} onChange={setFilter('to')} title="To date" />
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Date</th><th>Type</th><th>Product</th><th className="num">Change</th>
              <th className="num">Before → After</th><th>Details</th><th>By</th><th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr className="empty-row"><td colSpan={8}>Loading history...</td></tr>}
            {!loading && items.length === 0 && <tr className="empty-row"><td colSpan={8}>No stock movements match these filters.</td></tr>}
            {!loading && items.map((t) => {
              const diff = t.quantityAfter - t.quantityBefore;
              return (
                <tr key={t._id}>
                  <td>{formatDateTime(t.transactionDate)}</td>
                  <td><TypeBadge type={t.type} /></td>
                  <td>
                    <strong>{t.productName}</strong>
                    <div className="sku">{t.sku}</div>
                  </td>
                  <td className={`num ${diff >= 0 ? 'pos' : 'neg'}`}>{diff > 0 ? `+${diff}` : diff}</td>
                  <td className="num">{t.quantityBefore} → {t.quantityAfter}</td>
                  <td>{detailsFor(t)}</td>
                  <td>{t.performedBy?.name || '-'}</td>
                  <td className="wrap-cell">{t.notes || '-'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Pagination page={page} pages={pagination.pages} onChange={setPage} />
    </div>
  );
}
