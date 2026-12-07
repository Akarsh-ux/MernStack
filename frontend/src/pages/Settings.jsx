import { useState } from 'react';
import { KeyRound, Sun, Moon, ShieldCheck } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function Settings() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.currentPassword) next.currentPassword = 'Enter your current password';
    if (form.newPassword.length < 6) next.newPassword = 'New password must be at least 6 characters';
    if (form.confirmPassword !== form.newPassword) next.confirmPassword = 'Passwords do not match';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      await api.put('/auth/change-password', {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      toast.success('Password changed successfully');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p>Manage your profile, password and appearance</p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Profile</h3>
          <dl className="detail-grid" style={{ marginTop: '0.8rem' }}>
            <div><dt>Name</dt><dd>{user?.name}</dd></div>
            <div><dt>Email</dt><dd>{user?.email}</dd></div>
            <div>
              <dt>Role</dt>
              <dd>
                <span className="badge badge-ok" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                  <ShieldCheck size={12} /> {user?.role === 'admin' ? 'Administrator' : 'Staff'}
                </span>
              </dd>
            </div>
          </dl>
        </div>

        <div className="card">
          <h3>Appearance</h3>
          <p className="muted">Switch between light and dark mode. Your choice is saved on this device.</p>
          <button className="btn btn-ghost" onClick={toggleTheme} style={{ marginTop: '0.6rem' }}>
            {theme === 'light' ? <><Moon size={16} /> Switch to dark mode</> : <><Sun size={16} /> Switch to light mode</>}
          </button>
        </div>
      </div>

      <form className="card" onSubmit={submit} noValidate style={{ maxWidth: 640 }}>
        <h3><KeyRound size={18} style={{ verticalAlign: '-3px' }} /> Change password</h3>
        <div className="form-grid" style={{ marginTop: '0.8rem' }}>
          <div className="field full">
            <label htmlFor="cur">Current password</label>
            <input id="cur" type="password" className={`input ${errors.currentPassword ? 'invalid' : ''}`} value={form.currentPassword} onChange={update('currentPassword')} />
            {errors.currentPassword && <span className="field-error">{errors.currentPassword}</span>}
          </div>
          <div className="field">
            <label htmlFor="newp">New password</label>
            <input id="newp" type="password" className={`input ${errors.newPassword ? 'invalid' : ''}`} value={form.newPassword} onChange={update('newPassword')} />
            {errors.newPassword && <span className="field-error">{errors.newPassword}</span>}
          </div>
          <div className="field">
            <label htmlFor="confp">Confirm new password</label>
            <input id="confp" type="password" className={`input ${errors.confirmPassword ? 'invalid' : ''}`} value={form.confirmPassword} onChange={update('confirmPassword')} />
            {errors.confirmPassword && <span className="field-error">{errors.confirmPassword}</span>}
          </div>
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Updating...' : 'Update password'}</button>
        </div>
      </form>
    </div>
  );
}
