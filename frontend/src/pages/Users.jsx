import { useCallback, useEffect, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Pagination from '../components/Pagination.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Loader from '../components/Loader.jsx';
import { formatDate, initials } from '../utils/format.js';

// Admin only: change roles, enable/disable accounts, remove users
export default function Users() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/users', { params: { search: debounced, page, limit: 10 } });
      setUsers(data.data);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [debounced, page, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const updateUser = async (u, changes, successMsg) => {
    try {
      await api.put(`/users/${u._id}`, changes);
      toast.success(successMsg);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/users/${deleteTarget._id}`);
      toast.success('User removed');
      setDeleteTarget(null);
      load();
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
          <h1>User Management</h1>
          <p>{pagination.total} user(s). Admins manage products, suppliers and reports. Staff handle daily stock movements.</p>
        </div>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input className="input" placeholder="Search by name or email..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {loading ? <Loader /> : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>User</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {users.length === 0 && <tr className="empty-row"><td colSpan={6}>No users found.</td></tr>}
              {users.map((u) => {
                const isMe = u._id === me?._id;
                return (
                  <tr key={u._id}>
                    <td>
                      <div className="product-cell">
                        <div className="avatar" style={{ width: 34, height: 34, fontSize: '0.8rem' }}>{initials(u.name)}</div>
                        <strong>{u.name} {isMe && <span className="muted">(you)</span>}</strong>
                      </div>
                    </td>
                    <td>{u.email}</td>
                    <td>
                      <select className="select" style={{ width: 'auto', padding: '0.35rem 0.6rem' }} value={u.role} disabled={isMe}
                        onChange={(e) => updateUser(u, { role: e.target.value }, `Role updated to ${e.target.value}`)}>
                        <option value="admin">Admin</option>
                        <option value="staff">Staff</option>
                      </select>
                    </td>
                    <td>
                      <button
                        className={`badge ${u.isActive ? 'badge-ok' : 'badge-out'}`}
                        style={{ border: 'none', cursor: isMe ? 'not-allowed' : 'pointer' }}
                        disabled={isMe}
                        onClick={() => updateUser(u, { isActive: !u.isActive }, u.isActive ? 'User disabled' : 'User enabled')}
                        title={isMe ? 'You cannot disable your own account' : 'Click to toggle'}
                      >
                        {u.isActive ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                    <td>{formatDate(u.createdAt)}</td>
                    <td>
                      <button className="btn-icon delete" title="Delete user" aria-label="Delete user" disabled={isMe} onClick={() => setDeleteTarget(u)}>
                        <Trash2 size={17} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} pages={pagination.pages} onChange={setPage} />

      {deleteTarget && (
        <ConfirmDialog
          title="Remove user"
          danger
          confirmText="Remove user"
          loading={deleting}
          message={`Permanently remove ${deleteTarget.name} (${deleteTarget.email})? They will lose access immediately.`}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
