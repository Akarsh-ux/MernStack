import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Eye, Tags, Search } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Loader from '../components/Loader.jsx';
import { StockBadge } from '../components/StatusBadge.jsx';
import { formatCurrency } from '../utils/format.js';

// Add / edit form shown in a popup
function CategoryForm({ initial, onSaved, onClose }) {
  const toast = useToast();
  const [name, setName] = useState(initial?.name || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('Category name is required');
    setSaving(true);
    try {
      if (initial?._id) await api.put(`/categories/${initial._id}`, { name, description });
      else await api.post('/categories', { name, description });
      toast.success(initial?._id ? 'Category updated' : 'Category created');
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={initial?._id ? 'Edit category' : 'Add category'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
        </>
      }
    >
      <form onSubmit={submit} className="stack">
        {error && <div className="alert alert-error">{error}</div>}
        <div className="field">
          <label htmlFor="cname">Name <span className="req">*</span></label>
          <input id="cname" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Electronics" maxLength={60} />
        </div>
        <div className="field">
          <label htmlFor="cdesc">Description</label>
          <textarea id="cdesc" className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
        </div>
      </form>
    </Modal>
  );
}

export default function Categories() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [formTarget, setFormTarget] = useState(null); // null = closed, {} = new, object = edit
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reassignTo, setReassignTo] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [viewTarget, setViewTarget] = useState(null);
  const [viewProducts, setViewProducts] = useState([]);
  const [viewLoading, setViewLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/categories');
      setCategories(data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openDelete = (cat) => {
    setReassignTo('');
    setDeleteTarget(cat);
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const params = deleteTarget.productCount > 0 ? { reassignTo } : {};
      const { data } = await api.delete(`/categories/${deleteTarget._id}`, { params });
      const moved = data.data?.movedProducts || 0;
      toast.success(moved ? `Category deleted. ${moved} product(s) reassigned.` : 'Category deleted');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const openView = async (cat) => {
    setViewTarget(cat);
    setViewLoading(true);
    try {
      const { data } = await api.get(`/categories/${cat._id}/products`);
      setViewProducts(data.data.products);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setViewLoading(false);
    }
  };

  const filtered = categories.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()));
  const otherCategories = (cat) => categories.filter((c) => c._id !== cat._id);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Categories</h1>
          <p>Group products for easier tracking and reporting</p>
        </div>
        {isAdmin && (
          <button className="btn btn-primary" onClick={() => setFormTarget({})}>
            <Plus size={16} /> Add Category
          </button>
        )}
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input className="input" placeholder="Search categories..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {loading ? <Loader /> : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Category</th><th>Description</th><th className="num">Products</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {filtered.length === 0 && <tr className="empty-row"><td colSpan={4}><Tags size={20} /> No categories yet.</td></tr>}
              {filtered.map((c) => (
                <tr key={c._id}>
                  <td><strong>{c.name}</strong></td>
                  <td className="wrap-cell muted">{c.description || '-'}</td>
                  <td className="num">{c.productCount}</td>
                  <td>
                    <div className="icon-action">
                      <button className="btn-icon" title="View products" aria-label="View products" onClick={() => openView(c)}><Eye size={17} /></button>
                      {isAdmin && (
                        <>
                          <button className="btn-icon edit" title="Edit" aria-label="Edit" onClick={() => setFormTarget(c)}><Pencil size={17} /></button>
                          <button className="btn-icon delete" title="Delete" aria-label="Delete" onClick={() => openDelete(c)}><Trash2 size={17} /></button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {formTarget && (
        <CategoryForm
          initial={formTarget._id ? formTarget : null}
          onClose={() => setFormTarget(null)}
          onSaved={() => { setFormTarget(null); load(); }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete category"
          danger
          confirmText="Delete category"
          loading={deleting}
          message={
            deleteTarget.productCount > 0
              ? `"${deleteTarget.name}" still has ${deleteTarget.productCount} product(s). Choose where to move them first.`
              : `Delete "${deleteTarget.name}"? This cannot be undone.`
          }
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        >
          {deleteTarget.productCount > 0 && (
            <div className="field" style={{ marginTop: '1rem' }}>
              <label htmlFor="reassign">Move products to</label>
              <select id="reassign" className="select" value={reassignTo} onChange={(e) => setReassignTo(e.target.value)}>
                <option value="">Select a category</option>
                {otherCategories(deleteTarget).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </div>
          )}
        </ConfirmDialog>
      )}

      {viewTarget && (
        <Modal title={`Products in "${viewTarget.name}"`} onClose={() => setViewTarget(null)} wide>
          {viewLoading ? <Loader /> : viewProducts.length === 0 ? (
            <div className="empty-state">No products in this category yet.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Product</th><th>SKU</th><th>Supplier</th><th className="num">Stock</th><th className="num">Price</th><th>Status</th></tr></thead>
                <tbody>
                  {viewProducts.map((p) => (
                    <tr key={p._id}>
                      <td>{p.name}</td>
                      <td className="sku">{p.sku}</td>
                      <td>{p.supplier?.name || '-'}</td>
                      <td className="num">{p.currentStock} {p.unit}</td>
                      <td className="num">{formatCurrency(p.sellingPrice)}</td>
                      <td><StockBadge status={p.stockStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
