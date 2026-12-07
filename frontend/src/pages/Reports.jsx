import { useEffect, useState } from 'react';
import { Download, Printer, FileBarChart } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios.js';
import { useToast } from '../context/ToastContext.jsx';
import Loader from '../components/Loader.jsx';
import { StockBadge } from '../components/StatusBadge.jsx';
import { formatDateTime } from '../utils/format.js';

const REPORT_TYPES = [
  { value: 'current-inventory', label: 'Current inventory', usesProduct: true },
  { value: 'low-stock', label: 'Low-stock report', usesProduct: true },
  { value: 'out-of-stock', label: 'Out-of-stock report', usesProduct: true },
  { value: 'stock-in', label: 'Stock-in report', usesDates: true, usesProduct: true },
  { value: 'stock-out', label: 'Stock-out report', usesDates: true, usesProduct: true },
  { value: 'movements', label: 'Stock movement history', usesDates: true, usesProduct: true },
  { value: 'category', label: 'Category-wise inventory', usesDates: false, usesProduct: false },
  { value: 'valuation', label: 'Inventory valuation', usesProduct: true },
];

const EMPTY_FILTERS = { from: '', to: '', categoryId: '', productId: '' };

export default function Reports() {
  const toast = useToast();
  const [type, setType] = useState('current-inventory');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const def = REPORT_TYPES.find((r) => r.value === type);

  useEffect(() => {
    api.get('/categories').then(({ data }) => setCategories(data.data)).catch(() => {});
    api.get('/products', { params: { limit: 100, sortBy: 'name', order: 'asc' } }).then(({ data }) => setProducts(data.data)).catch(() => {});
  }, []);

  // Only send the filters that apply to the chosen report
  const buildParams = () => {
    const params = {};
    if (def.usesDates) {
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;
    }
    if (filters.categoryId) params.categoryId = filters.categoryId;
    if (def.usesProduct && filters.productId) params.productId = filters.productId;
    return params;
  };

  const generate = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/reports/${type}`, { params: buildParams() });
      setReport(data.data);
      if (data.data.count === 0) toast.info('No records match these filters');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const response = await api.get(`/reports/${type}`, {
        params: { ...buildParams(), format: 'csv' },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${type}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('CSV exported');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const setFilter = (key) => (e) => setFilters({ ...filters, [key]: e.target.value });

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h1>Reports & Analytics</h1>
          <p>Filter, review, export to CSV or print</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-ghost" onClick={exportCsv} disabled={!report || exporting}>
            <Download size={16} /> {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
          <button className="btn btn-ghost" onClick={() => window.print()} disabled={!report}>
            <Printer size={16} /> Print
          </button>
        </div>
      </div>

      <div className="card no-print" style={{ marginBottom: '1rem' }}>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="rtype">Report</label>
            <select id="rtype" className="select" value={type} onChange={(e) => { setType(e.target.value); setReport(null); }}>
              {REPORT_TYPES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>

          {def.usesDates && (
            <>
              <div className="field">
                <label htmlFor="from">From</label>
                <input id="from" type="date" className="input" value={filters.from} onChange={setFilter('from')} />
              </div>
              <div className="field">
                <label htmlFor="to">To</label>
                <input id="to" type="date" className="input" value={filters.to} onChange={setFilter('to')} />
              </div>
            </>
          )}

          <div className="field">
            <label htmlFor="cat">Category</label>
            <select id="cat" className="select" value={filters.categoryId} onChange={setFilter('categoryId')}>
              <option value="">All categories</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </div>

          {def.usesProduct && (
            <div className="field">
              <label htmlFor="prod">Product</label>
              <select id="prod" className="select" value={filters.productId} onChange={setFilter('productId')}>
                <option value="">All products</option>
                {products.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            </div>
          )}
        </div>
        <div className="form-actions">
          <button className="btn btn-ghost" onClick={() => { setFilters(EMPTY_FILTERS); }}>Reset filters</button>
          <button className="btn btn-primary" onClick={generate} disabled={loading}>
            <FileBarChart size={16} /> {loading ? 'Generating...' : 'Generate report'}
          </button>
        </div>
      </div>

      {loading && <Loader text="Generating report..." />}

      {!loading && !report && (
        <div className="empty-state no-print">Choose a report and filters, then click <strong>Generate report</strong>.</div>
      )}

      {!loading && report && (
        <div className="card">
          <div className="print-header">
            <h2>StockPro – {report.title}</h2>
            <p>Generated on {formatDateTime(new Date())}</p>
          </div>
          <div className="card-header no-print">
            <h3>{report.title}</h3>
            <small className="muted">{report.count} record(s)</small>
          </div>
          <div className="table-wrap" style={{ border: 'none', boxShadow: 'none' }}>
            <table className="table">
              <thead>
                <tr>{report.columns.map((c) => <th key={c}>{c}</th>)}</tr>
              </thead>
              <tbody>
                {report.rows.length === 0 && (
                  <tr className="empty-row"><td colSpan={report.columns.length}>No data for this report.</td></tr>
                )}
                {report.rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => {
                      const column = report.columns[j];
                      if (column === 'Status') return <td key={j}><StockBadge status={cell} /></td>;
                      const isNumber = typeof cell === 'number';
                      return <td key={j} className={isNumber ? 'num' : ''}>{String(cell ?? '')}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
