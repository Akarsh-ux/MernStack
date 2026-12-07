import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Pencil, ArrowDownToLine, ArrowUpFromLine, ArrowLeft } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Loader from '../components/Loader.jsx';
import { StockBadge, TypeBadge } from '../components/StatusBadge.jsx';
import { formatCurrency, formatDate, formatDateTime, reasonLabel } from '../utils/format.js';

export default function ProductDetails() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [product, setProduct] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.get(`/products/${id}`),
      api.get('/stock/history', { params: { productId: id, limit: 10 } }),
    ])
      .then(([p, h]) => {
        if (!active) return;
        setProduct(p.data.data);
        setHistory(h.data.data);
      })
      .catch((err) => {
        if (!active) return;
        if (err.response?.status === 404) setNotFound(true);
        toast.error(getErrorMessage(err));
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id, toast]);

  if (loading) return <Loader text="Loading product..." />;
  if (notFound || !product) {
    return (
      <div className="empty-state">
        <h2>Product not found</h2>
        <Link to="/products" className="btn btn-primary">Back to products</Link>
      </div>
    );
  }

  const details = [
    ['SKU', product.sku],
    ['Category', product.category?.name || '-'],
    ['Supplier', product.supplier?.name || '-'],
    ['Purchase price', formatCurrency(product.purchasePrice)],
    ['Selling price', formatCurrency(product.sellingPrice)],
    ['Current stock', `${product.currentStock} ${product.unit}`],
    ['Minimum stock level', product.minStockLevel],
    ['Inventory value (cost)', formatCurrency(product.currentStock * product.purchasePrice)],
    ['Created', formatDate(product.createdAt)],
    ['Last updated', formatDateTime(product.updatedAt)],
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <Link to="/products" className="muted"><ArrowLeft size={14} /> Back to products</Link>
          <h1 style={{ marginTop: '0.3rem' }}>{product.name}</h1>
          <p>SKU: <span className="sku">{product.sku}</span></p>
        </div>
        <div className="page-actions">
          <Link to={`/stock/in?product=${id}`} className="btn btn-ghost"><ArrowDownToLine size={16} /> Stock In</Link>
          <Link to={`/stock/out?product=${id}`} className="btn btn-ghost"><ArrowUpFromLine size={16} /> Stock Out</Link>
          {isAdmin && (
            <Link to={`/products/${id}/edit`} className="btn btn-primary"><Pencil size={16} /> Edit</Link>
          )}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3>Product information</h3>
            <StockBadge status={product.stockStatus} />
          </div>
          <dl className="detail-grid">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {product.description && (
            <>
              <h4 style={{ marginTop: '1.2rem' }}>Description</h4>
              <p className="muted">{product.description}</p>
            </>
          )}
        </div>

        <div className="card">
          {product.imageUrl ? (
            <img src={product.imageUrl} alt={product.name} style={{ width: '100%', maxHeight: 260, objectFit: 'contain', borderRadius: 12 }} />
          ) : (
            <div className="empty-state">No product image added.</div>
          )}
          {product.supplier && (
            <>
              <h4 style={{ marginTop: '1rem' }}>Supplier contact</h4>
              <p className="muted">
                {product.supplier.contactPerson || '-'}<br />
                {product.supplier.phone || ''} {product.supplier.email || ''}
              </p>
            </>
          )}
        </div>
      </div>

      <div className="card-header"><h3>Recent stock movements</h3><Link to="/stock/history">Full history</Link></div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr><th>Date</th><th>Type</th><th className="num">Quantity</th><th className="num">Before → After</th><th>Reason</th><th>By</th></tr>
          </thead>
          <tbody>
            {history.length === 0 && <tr className="empty-row"><td colSpan={6}>No stock movements recorded yet.</td></tr>}
            {history.map((t) => {
              const diff = t.quantityAfter - t.quantityBefore;
              return (
                <tr key={t._id}>
                  <td>{formatDateTime(t.transactionDate)}</td>
                  <td><TypeBadge type={t.type} /></td>
                  <td className={`num ${diff >= 0 ? 'pos' : 'neg'}`}>{diff > 0 ? `+${diff}` : diff}</td>
                  <td className="num">{t.quantityBefore} → {t.quantityAfter}</td>
                  <td>{t.type === 'OUT' ? reasonLabel(t.reason) : t.reason || '-'}</td>
                  <td>{t.performedBy?.name || '-'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
