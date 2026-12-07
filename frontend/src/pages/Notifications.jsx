import { useCallback, useEffect, useState } from 'react';
import { Bell, AlertTriangle, PackageX, Boxes, Package, Trash2, Info, CheckCheck } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios.js';
import { useToast } from '../context/ToastContext.jsx';
import Pagination from '../components/Pagination.jsx';
import Loader from '../components/Loader.jsx';
import { formatDateTime } from '../utils/format.js';

const ICONS = {
  low_stock: AlertTriangle,
  out_of_stock: PackageX,
  stock_update: Boxes,
  product_created: Package,
  product_deleted: Trash2,
  info: Info,
};

export default function Notifications() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/notifications', { params: { page, limit: 15, unread: unreadOnly } });
      setItems(data.data);
      setPagination(data.pagination);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, unreadOnly, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const markAll = async () => {
    try {
      await api.patch('/notifications/read-all');
      toast.success('All notifications marked as read');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Notifications</h1>
          <p>{unreadCount} unread · low stock, out-of-stock and inventory activity</p>
        </div>
        <div className="page-actions">
          <button className={`btn ${unreadOnly ? 'btn-primary' : 'btn-ghost'}`} onClick={() => { setUnreadOnly((v) => !v); setPage(1); }}>
            <Bell size={16} /> {unreadOnly ? 'Showing unread' : 'Show unread only'}
          </button>
          <button className="btn btn-ghost" onClick={markAll} disabled={unreadCount === 0}>
            <CheckCheck size={16} /> Mark all as read
          </button>
        </div>
      </div>

      <div className="card list-card">
        {loading ? <Loader /> : items.length === 0 ? (
          <div className="empty-state">
            <Bell size={28} />
            <p>{unreadOnly ? 'No unread notifications.' : 'No notifications yet.'}</p>
          </div>
        ) : items.map((n) => {
          const Icon = ICONS[n.type] || Info;
          return (
            <div key={n._id} className={`notif-item ${n.isRead ? '' : 'unread'}`}>
              <div className="notif-icon"><Icon size={18} /></div>
              <div className="notif-body">
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <strong>{n.title}</strong>
                  <span className={`badge ${n.isRead ? 'badge-read' : 'badge-unread'}`}>{n.isRead ? 'Read' : 'New'}</span>
                </div>
                <p>{n.message}</p>
                <small>{formatDateTime(n.createdAt)}</small>
              </div>
              {!n.isRead && (
                <button className="btn btn-ghost btn-sm" onClick={() => markRead(n._id)}>Mark read</button>
              )}
            </div>
          );
        })}
      </div>

      <Pagination page={page} pages={pagination.pages} onChange={setPage} />
    </div>
  );
}
