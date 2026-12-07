import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/axios.js';
import { useToast } from '../context/ToastContext.jsx';
import Loader from '../components/Loader.jsx';
import { formatNumber } from '../utils/format.js';

const EMPTY = {
  name: '', sku: '', description: '', category: '', supplier: '',
  purchasePrice: '', sellingPrice: '', minStockLevel: '0', unit: 'pcs', imageUrl: '',
};

// Used for both "Add Product" and "Edit Product"
export default function ProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState(EMPTY);
  const [current, setCurrent] = useState(null);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [c, s] = await Promise.all([api.get('/categories'), api.get('/suppliers')]);
        if (!active) return;
        setCategories(c.data.data);
        setSuppliers(s.data.data);

        if (isEdit) {
          const { data } = await api.get(`/products/${id}`);
          if (!active) return;
          const p = data.data;
          setCurrent(p);
          setForm({
            name: p.name,
            sku: p.sku,
            description: p.description || '',
            category: p.category?._id || '',
            supplier: p.supplier?._id || '',
            purchasePrice: String(p.purchasePrice),
            sellingPrice: String(p.sellingPrice),
            minStockLevel: String(p.minStockLevel),
            unit: p.unit || 'pcs',
            imageUrl: p.imageUrl || '',
          });
        }
      } catch (err) {
        if (active) {
          toast.error(getErrorMessage(err));
          if (isEdit) navigate('/products');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [id, isEdit, navigate, toast]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Product name is required';
    if (!form.sku.trim()) e.sku = 'SKU is required';
    else if (!/^[A-Za-z0-9_-]+$/.test(form.sku.trim())) e.sku = 'Use letters, numbers, hyphen or underscore only';
    if (!form.category) e.category = 'Please select a category';
    if (form.purchasePrice === '' || Number(form.purchasePrice) < 0) e.purchasePrice = 'Enter a price of 0 or more';
    if (form.sellingPrice === '' || Number(form.sellingPrice) < 0) e.sellingPrice = 'Enter a price of 0 or more';
    if (!/^\d+$/.test(String(form.minStockLevel))) e.minStockLevel = 'Enter a whole number (0 or more)';
    if (form.imageUrl && !/^https?:\/\//i.test(form.imageUrl.trim())) e.imageUrl = 'Must start with http:// or https://';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim().toUpperCase(),
      description: form.description.trim(),
      category: form.category,
      supplier: form.supplier || null,
      purchasePrice: Number(form.purchasePrice),
      sellingPrice: Number(form.sellingPrice),
      minStockLevel: Number(form.minStockLevel),
      unit: form.unit.trim() || 'pcs',
      imageUrl: form.imageUrl.trim(),
    };

    try {
      if (isEdit) {
        await api.put(`/products/${id}`, payload);
        toast.success('Product updated successfully');
      } else {
        await api.post('/products', payload);
        toast.success('Product created successfully');
      }
      navigate('/products');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader text="Loading product..." />;

  const field = (name, label, props = {}, required = false, full = false) => (
    <div className={`field ${full ? 'full' : ''}`} key={name}>
      <label htmlFor={name}>
        {label} {required && <span className="req">*</span>}
      </label>
      <input id={name} name={name} className={`input ${errors[name] ? 'invalid' : ''}`} value={form[name]} onChange={onChange} {...props} />
      {errors[name] && <span className="field-error">{errors[name]}</span>}
    </div>
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>{isEdit ? 'Edit Product' : 'Add Product'}</h1>
          <p>{isEdit ? 'Update product details. Stock quantity changes are recorded through stock transactions.' : 'Create a new product. Add its initial stock with Stock In.'}</p>
        </div>
        <Link to="/products" className="btn btn-ghost">Back to products</Link>
      </div>

      {isEdit && current && (
        <div className="info-box">
          <div><span>Current stock</span><strong>{formatNumber(current.currentStock)} {current.unit}</strong></div>
          <div><span>Minimum level</span><strong>{current.minStockLevel}</strong></div>
          <div className="page-actions" style={{ marginLeft: 'auto', alignItems: 'center' }}>
            <Link to={`/stock/in?product=${id}`} className="btn btn-ghost btn-sm">Stock In</Link>
            <Link to={`/stock/adjust?product=${id}`} className="btn btn-ghost btn-sm">Adjust stock</Link>
          </div>
        </div>
      )}

      <form className="card" onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          {field('name', 'Product name', { placeholder: 'e.g. Wireless Mouse' }, true, true)}
          {field('sku', 'SKU / Product code', { placeholder: 'e.g. WM-001' }, true)}
          <div className="field">
            <label htmlFor="category">Category <span className="req">*</span></label>
            <select id="category" name="category" className={`select ${errors.category ? 'invalid' : ''}`} value={form.category} onChange={onChange}>
              <option value="">Select category</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            {errors.category && <span className="field-error">{errors.category}</span>}
            {categories.length === 0 && <span className="hint">Create a category first in the Categories page.</span>}
          </div>
          <div className="field">
            <label htmlFor="supplier">Supplier</label>
            <select id="supplier" name="supplier" className="select" value={form.supplier} onChange={onChange}>
              <option value="">No supplier</option>
              {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </div>
          {field('purchasePrice', 'Purchase price', { type: 'number', step: '0.01', min: '0' }, true)}
          {field('sellingPrice', 'Selling price', { type: 'number', step: '0.01', min: '0' }, true)}
          {field('minStockLevel', 'Minimum stock level', { type: 'number', min: '0', step: '1' })}
          {field('unit', 'Unit of measurement', { placeholder: 'pcs, kg, box...' })}
          {field('imageUrl', 'Product image URL (optional)', { placeholder: 'https://...' }, false, true)}
          <div className="field full">
            <label htmlFor="description">Description</label>
            <textarea id="description" name="description" className="textarea" value={form.description} onChange={onChange} maxLength={1000} placeholder="Short product description" />
          </div>
        </div>

        <div className="form-actions">
          <Link to="/products" className="btn btn-ghost">Cancel</Link>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create product'}
          </button>
        </div>
      </form>
    </div>
  );
}
