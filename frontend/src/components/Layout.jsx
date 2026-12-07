import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Package, Tags, Truck, ArrowDownToLine, ArrowUpFromLine,
  SlidersHorizontal, History, BarChart3, Bell, Users, Settings, LogOut, Menu, Sun, Moon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import api from '../api/axios.js';
import { initials } from '../utils/format.js';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/categories', label: 'Categories', icon: Tags },
  { to: '/suppliers', label: 'Suppliers', icon: Truck },
  { to: '/stock/in', label: 'Stock In', icon: ArrowDownToLine },
  { to: '/stock/out', label: 'Stock Out', icon: ArrowUpFromLine },
  { to: '/stock/adjust', label: 'Stock Adjustment', icon: SlidersHorizontal, adminOnly: true },
  { to: '/stock/history', label: 'Stock History', icon: History },
  { to: '/reports', label: 'Reports', icon: BarChart3, adminOnly: true },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/users', label: 'User Management', icon: Users, adminOnly: true },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  // Refresh the unread notification count every 30 seconds
  useEffect(() => {
    let active = true;
    const load = () =>
      api
        .get('/notifications', { params: { limit: 1 } })
        .then(({ data }) => active && setUnread(data.unreadCount || 0))
        .catch(() => {});
    load();
    const timer = setInterval(load, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    toast.info('You have been logged out');
    navigate('/login', { replace: true });
  };

  const visibleNav = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''} no-print`}>
        <div className="brand">
          <div className="brand-mark">SP</div>
          <div>
            <strong>StockPro</strong>
            <small>Inventory System</small>
          </div>
        </div>

        <nav className="nav">
          {visibleNav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="nav-link" onClick={() => setSidebarOpen(false)}>
              <Icon size={18} />
              <span>{label}</span>
              {label === 'Notifications' && unread > 0 && <span className="nav-count">{unread}</span>}
            </NavLink>
          ))}
        </nav>

        <button className="nav-link logout-btn" onClick={handleLogout}>
          <LogOut size={18} />
          <span>Logout</span>
        </button>
      </aside>

      {sidebarOpen && <div className="overlay" onClick={() => setSidebarOpen(false)} />}

      <div className="main">
        <header className="topbar no-print">
          <button className="btn-icon menu-toggle" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
            <Menu size={22} />
          </button>
          <div className="topbar-right">
            <button className="btn-icon" onClick={toggleTheme} aria-label="Toggle theme" title="Toggle light / dark mode">
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <NavLink to="/notifications" className="btn-icon bell" aria-label="Notifications">
              <Bell size={18} />
              {unread > 0 && <span className="bell-dot">{unread > 9 ? '9+' : unread}</span>}
            </NavLink>
            <div className="user-chip">
              <div className="avatar">{initials(user?.name)}</div>
              <div className="user-meta">
                <strong>{user?.name}</strong>
                <small>{user?.role === 'admin' ? 'Administrator' : 'Staff'}</small>
              </div>
            </div>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
