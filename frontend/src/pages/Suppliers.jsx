import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Eye, Search, Mail, Phone, MapPin } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Loader from '../components/Loader.jsx';
import { StockBadge } from '../components/StatusBadge.jsx';

const EMPTY = { name: '', contactPerson: '', phone: '', email: '', address: '', companyDetails: '' };

// Add / edit supplier popup
function SupplierForm({ initial, onSaved, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState({ ...EMPTY, ...(initial || {}) });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Supplier name is required');
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) return setError('Enter a valid supplier email');
    setSaving(true);
    setError('');
    try {
      if (initial?._id) await api.put(`/suppliers/${initial._id}`, form);
      else await api.post('/suppliers', form);
      toast.success(initial?._id ? 'Supplier updated' : 'Supplier added');
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const inputs = [
    ['name', 'Supplier name', true],
    ['contactPerson', 'Contact person'],
    ['phone', 'Phone number'],
    ['email', 'Email'],
  ];

  return (
    <Modal
      title={initial?._id ? 'Edit supplier' : 'Add supplier'}
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={saving}>{saving ? 'Saving...' : 'Save supplier'}</button>
        </>
      }
    >
      <form onSubmit={submit}>
        {error && <div className="alert alert-error">{error}</div>}
        <div className="form-grid">
          {inputs.map(([key, label, required]) => (
            <div className="field" key={key}>
              <label htmlFor={`s-${key}`}>{label} {required && <span className="req">*</span>}</label>
              <input id={`s-${key}`} className="input" value={form[key]} onChange={update(key)} />
            </div>
          ))}
          <div className="field full">
            <label htmlFor="s-address">Address</label>
            <textarea id="s-address" className="textarea" value={form.address} onChange={update('address')} />
          </div>
          <div className="field full">
            <label htmlFor="s-company">Company details</label>
            <textarea id="s-company" className="textarea" value={form.companyDetails} onChange={update('companyDetails')} placeholder="Registration number, tax ID, website, payment terms..." />
          </div>
        </div>
      </form>
    </Modal>
  );
}

export default function Suppliers() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [formTarget, setFormTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [viewTarget, setViewTarget] = useState(null);
  const [viewData, setViewData] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/suppliers');
      setSuppliers(data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/suppliers/${deleteTarget._id}`);
      toast.success('Supplier deleted');
      setDeleteTarget(null);
      load();
    } catch (err) {
      // Backend explains why it was blocked (linked products or stock records)
      toast.error(getErrorMessage(err));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const openView = async (s) => {
    setViewTarget(s);
    setViewData(null);
    try {
      const { data } = await api.get(`/suppliers/${s._id}/products`);
      setViewData(data.data.products);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const filtered = suppliers.filter((s) => {
    const q = search.toLowerCase();
    return s.name.toLowerCase().includes(q) || (s.contactPerson || '').toLowerCase().includes(q);
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Suppliers</h1>
          <p>Manage the companies you buy stock from</p>
        </div>
        {isAdmin && (
          <button className="btn btn-primary" onClick={() => setFormTarget({})}><Plus size={16} /> Add Supplier</button>
        )}
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input className="input" placeholder="Search by supplier or contact..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {loading ? <Loader /> : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Supplier</th><th>Contact person</th><th>Phone</th><th>Email</th><th className="num">Products</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {filtered.length === 0 && <tr className="empty-row"><td colSpan={6}>No suppliers found.</td></tr>}
              {filtered.map((s) => (
                <tr key={s._id}>
                  <td><strong>{s.name}</strong></td>
                  <td>{s.contactPerson || '-'}</td>
                  <td>{s.phone || '-'}</td>
                  <td>{s.email || '-'}</td>
                  <td className="num">{s.productCount}</td>
                  <td>
                    <div className="icon-action">
                      <button className="btn-icon" title="View products" aria-label="View products" onClick={() => openView(s)}><Eye size={17} /></button>
                      {isAdmin && (
                        <>
                          <button className="btn-icon edit" title="Edit" aria-label="Edit" onClick={() => setFormTarget(s)}><Pencil size={17} /></button>
                          <button className="btn-icon delete" title="Delete" aria-label="Delete" onClick={() => setDeleteTarget(s)}><Trash2 size={17} /></button>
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
        <SupplierForm
          initial={formTarget._id ? formTarget : null}
          onClose={() => setFormTarget(null)}
          onSaved={() => { setFormTarget(null); load(); }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete supplier"
          danger
          confirmText="Delete supplier"
          loading={deleting}
          message={`Delete "${deleteTarget.name}"? Suppliers linked to products or stock records cannot be deleted.`}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {viewTarget && (
        <Modal title={`Products from ${viewTarget.name}`} onClose={() => setViewTarget(null)} wide>
          <div className="detail-grid" style={{ marginBottom: '1rem' }}>
            <div><dt className="muted">Contact</dt><dd>{viewTarget.contactPerson || '-'}</dd></div>
            <div><dt className="muted"><Phone size={12} /> Phone</dt><dd>{viewTarget.phone || '-'}</dd></div>
            <div><dt className="muted"><Mail size={12} /> Email</dt><dd>{viewTarget.email || '-'}</dd></div>
            <div><dt className="muted"><MapPin size={12} /> Address</dt><dd>{viewTarget.address || '-'}</dd></div>
          </div>
          {!viewData ? <Loader /> : viewData.length === 0 ? (
            <div className="empty-state">No products are linked to this supplier.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Product</th><th>SKU</th><th>Category</th><th className="num">Stock</th><th>Status</th></tr></thead>
                <tbody>
                  {viewData.map((p) => (
                    <tr key={p._id}>
                      <td>{p.name}</td>
                      <td className="sku">{p.sku}</td>
                      <td>{p.category?.name || '-'}</td>
                      <td className="num">{p.currentStock} {p.unit}</td>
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
