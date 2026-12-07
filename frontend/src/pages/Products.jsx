import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, Eye, Pencil, Trash2, Package, ArrowUp, ArrowDown } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Pagination from '../components/Pagination.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { StockBadge } from '../components/StatusBadge.jsx';
import { formatCurrency } from '../utils/format.js';

const SORT_OPTIONS = [
  { value: 'created', label: 'Date added' },
  { value: 'name', label: 'Name' },
  { value: 'sku', label: 'SKU' },
  { value: 'price', label: 'Selling price' },
  { value: 'stock', label: 'Stock quantity' },
];

const STATUS_OPTIONS = [
  { value: '', label: 'All stock levels' },
  { value: 'low', label: 'Low stock' },
  { value: 'out', label: 'Out of stock' },
];

export default function Products() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [stockStatus, setStockStatus] = useState(searchParams.get('stockStatus') || '');
  const [sortBy, setSortBy] = useState('created');
  const [order, setOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    api.get('/categories').then(({ data }) => setCategories(data.data)).catch(() => {});
  }, []);

  // Wait 350ms after typing stops before searching
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/products', {
        params: { search: debouncedSearch, category, stockStatus, sortBy, order, page, limit: 10 },
      });
      setProducts(data.data);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, category, stockStatus, sortBy, order, page, toast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const resetPageAnd = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/products/${deleteTarget._id}`);
      toast.success(`"${deleteTarget.name}" deleted`);
      setDeleteTarget(null);
      loadProducts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Products</h1>
          <p>{pagination.total} product(s) in inventory</p>
        </div>
        {isAdmin && (
          <Link to="/products/new" className="btn btn-primary">
            <Plus size={16} /> Add Product
          </Link>
        )}
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input className="input" placeholder="Search by name or SKU..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="select" value={category} onChange={resetPageAnd(setCategory)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <select className="select" value={stockStatus} onChange={resetPageAnd(setStockStatus)}>
          {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <div className="toolbar-section">
          <select className="select" value={sortBy} onChange={resetPageAnd(setSortBy)}>
            {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>Sort: {o.label}</option>)}
          </select>
          <button className="btn btn-ghost btn-icon" onClick={() => setOrder((o) => (o === 'asc' ? 'desc' : 'asc'))} title="Toggle sort order" aria-label="Toggle sort order">
            {order === 'asc' ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
          </button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Product</th>
              <th>SKU</th>
              <th>Category</th>
              <th>Supplier</th>
              <th className="num">Stock</th>
              <th className="num">Min</th>
              <th className="num">Selling Price</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr className="empty-row"><td colSpan={9}>Loading products...</td></tr>
            )}
            {!loading && products.length === 0 && (
              <tr className="empty-row"><td colSpan={9}>No products found. {isAdmin && <Link to="/products/new">Add your first product</Link>}</td></tr>
            )}
            {!loading && products.map((p) => (
              <tr key={p._id}>
                <td>
                  <div className="product-cell">
                    <div className="thumb">
                      {p.imageUrl ? <img src={p.imageUrl} alt={p.name} /> : <Package size={18} />}
                    </div>
                    <Link to={`/products/${p._id}`} className="clickable-name">{p.name}</Link>
                  </div>
                </td>
                <td className="sku">{p.sku}</td>
                <td>{p.category?.name || '-'}</td>
                <td>{p.supplier?.name || '-'}</td>
                <td className="num">{p.currentStock} {p.unit}</td>
                <td className="num">{p.minStockLevel}</td>
                <td className="num">{formatCurrency(p.sellingPrice)}</td>
                <td><StockBadge status={p.stockStatus} /></td>
                <td>
                  <div className="icon-action">
                    <Link to={`/products/${p._id}`} className="btn-icon" title="View details" aria-label="View details"><Eye size={17} /></Link>
                    {isAdmin && (
                      <>
                        <Link to={`/products/${p._id}/edit`} className="btn-icon edit" title="Edit" aria-label="Edit"><Pencil size={17} /></Link>
                        <button className="btn-icon delete" title="Delete" aria-label="Delete" onClick={() => setDeleteTarget(p)}><Trash2 size={17} /></button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination page={page} pages={pagination.pages} onChange={setPage} />

      {deleteTarget && (
        <ConfirmDialog
          title="Delete product"
          message={`Delete "${deleteTarget.name}" (${deleteTarget.sku})? Its past stock records will remain in the history.`}
          confirmText="Delete product"
          danger
          loading={deleting}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
