import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  LineChart, Line, PieChart, Pie, Cell,
} from 'recharts';
import { Package, Boxes, AlertTriangle, PackageX, Truck, Wallet, Plus } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios.js';
import { useToast } from '../context/ToastContext.jsx';
import StatCard from '../components/StatCard.jsx';
import Loader from '../components/Loader.jsx';
import { StockBadge, TypeBadge } from '../components/StatusBadge.jsx';
import { formatCurrency, formatNumber, formatDateTime } from '../utils/format.js';

const COLORS = ['#FF7A35', '#E94B28', '#FFB347', '#171717', '#8A8A85', '#F2C94C', '#C94B28', '#5C5C57'];

const EmptyChart = () => <div className="empty-state">No data yet. Add products and stock to see charts.</div>;

export default function Dashboard() {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [charts, setCharts] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/dashboard/stats'), api.get('/dashboard/charts')])
      .then(([s, c]) => {
        if (!active) return;
        setStats(s.data.data);
        setCharts(c.data.data);
      })
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [toast]);

  if (loading) return <Loader text="Loading dashboard..." />;
  if (!stats || !charts) return <div className="empty-state">Could not load dashboard data.</div>;

  const cards = [
    { label: 'Total Products', value: formatNumber(stats.totalProducts), icon: Package, tone: 'primary' },
    { label: 'Total Stock Quantity', value: formatNumber(stats.totalStock), icon: Boxes, tone: 'ink' },
    { label: 'Low Stock Items', value: formatNumber(stats.lowStock), icon: AlertTriangle, tone: 'warning', hint: 'At or below minimum' },
    { label: 'Out of Stock', value: formatNumber(stats.outOfStock), icon: PackageX, tone: 'danger' },
    { label: 'Total Suppliers', value: formatNumber(stats.totalSuppliers), icon: Truck, tone: 'ink' },
    { label: 'Inventory Value', value: formatCurrency(stats.inventoryValue), icon: Wallet, tone: 'primary', hint: 'At purchase cost' },
  ];

  const overview = charts.stockOverview.map((p) => ({
    name: p.name.length > 14 ? `${p.name.slice(0, 14)}…` : p.name,
    stock: p.currentStock,
    minimum: p.minStockLevel,
  }));
  const flow = charts.stockFlow.map((d) => ({ ...d, day: d.date.slice(5) }));
  const hasFlow = flow.some((d) => d.stockIn || d.stockOut);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Live overview of your inventory</p>
        </div>
        <div className="page-actions">
          <Link to="/stock/in" className="btn btn-ghost">Stock In</Link>
          <Link to="/stock/out" className="btn btn-ghost">Stock Out</Link>
          <Link to="/products/new" className="btn btn-primary"><Plus size={16} /> Add Product</Link>
        </div>
      </div>

      <div className="stats-grid">
        {cards.map((c) => <StatCard key={c.label} {...c} />)}
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header"><h3>Stock overview</h3><small className="muted">Top 10 by stock</small></div>
          {overview.length ? (
            <div className="chart-box">
              <ResponsiveContainer>
                <BarChart data={overview}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="stock" fill="#FF7A35" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="minimum" fill="#171717" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyChart />}
        </div>

        <div className="card">
          <div className="card-header"><h3>Stock in vs stock out</h3><small className="muted">Last 14 days</small></div>
          {hasFlow ? (
            <div className="chart-box">
              <ResponsiveContainer>
                <LineChart data={flow}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="stockIn" name="Stock In" stroke="#1F9D55" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="stockOut" name="Stock Out" stroke="#E94B28" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyChart />}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header"><h3>Category distribution</h3><small className="muted">Products per category</small></div>
          {charts.categoryDistribution.length ? (
            <div className="chart-box">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={charts.categoryDistribution} dataKey="products" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={3}>
                    {charts.categoryDistribution.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyChart />}
        </div>

        <div className="card">
          <div className="card-header"><h3>Recent inventory activity</h3><Link to="/stock/history">View all</Link></div>
          {charts.recentActivity.length ? (
            <ul className="activity-list">
              {charts.recentActivity.map((t) => {
                const diff = t.quantityAfter - t.quantityBefore;
                return (
                  <li key={t._id}>
                    <div>
                      <TypeBadge type={t.type} /> <strong>{t.productName}</strong>
                      <small>{t.performedBy?.name || 'Unknown'} · {formatDateTime(t.transactionDate)}</small>
                    </div>
                    <span className={diff >= 0 ? 'pos' : 'neg'}>{diff > 0 ? `+${diff}` : diff}</span>
                  </li>
                );
              })}
            </ul>
          ) : <div className="empty-state">No stock activity yet.</div>}
        </div>
      </div>

      <div className="card">
        <div className="card-header"><h3>Low-stock products</h3><Link to="/products?stockStatus=low">View all</Link></div>
        {charts.lowStockProducts.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Product</th><th>SKU</th><th className="num">Stock</th><th className="num">Minimum</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {charts.lowStockProducts.map((p) => (
                  <tr key={p._id}>
                    <td><Link to={`/products/${p._id}`} className="clickable-name">{p.name}</Link></td>
                    <td className="sku">{p.sku}</td>
                    <td className="num">{p.currentStock} {p.unit}</td>
                    <td className="num">{p.minStockLevel}</td>
                    <td><StockBadge status={p.stockStatus} /></td>
                    <td><Link to={`/stock/in?product=${p._id}`} className="btn btn-ghost btn-sm">Restock</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="empty-state">All products are well stocked.</div>}
      </div>
    </div>
  );
}
