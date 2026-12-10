import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Users,
  FileText,
  CreditCard,
  PieChart,
  Bell,
  Settings,
  LogOut,
  ShieldAlert,
  Building2
} from 'lucide-react';

const Layout = () => {
  const { user, business, logout, isOwner } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Invoices', path: '/invoices', icon: FileText },
    { name: 'Payments', path: '/payments', icon: CreditCard },
    { name: 'Customers', path: '/customers', icon: Users },
    { name: 'Aging & Reports', path: '/reports', icon: PieChart },
    { name: 'Reminders', path: '/reminders', icon: Bell },
    ...(isOwner ? [{ name: 'Audit Logs', path: '/audit-logs', icon: ShieldAlert }] : []),
    ...(isOwner ? [{ name: 'Settings', path: '/settings', icon: Settings }] : [])
  ];

  return (
    <div className="flex h-screen bg-slate-50">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between">
        <div>
          {/* Logo & Workspace */}
          <div className="p-6 border-b border-slate-800">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold text-xl">
                CW
              </div>
              <div>
                <h1 className="text-white font-semibold tracking-tight text-lg">CollectWise</h1>
                <div className="flex items-center space-x-1 text-xs text-slate-400 truncate max-w-[130px]" title={business?.name}>
                  <Building2 className="w-3 h-3 text-emerald-400 flex-shrink-0" />
                  <span className="truncate">{business?.name || 'Workspace'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Nav Links */}
          <nav className="p-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  className={({ isActive }) =>
                    `flex items-center space-x-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  <span>{item.name}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* User Card & Logout */}
        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center justify-between p-2 rounded-lg bg-slate-800/40">
            <div className="overflow-hidden">
              <p className="text-sm font-medium text-white truncate">{user?.name}</p>
              <span className="inline-block text-[11px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-medium">
                {user?.role}
              </span>
            </div>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-y-auto">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 sticky top-0 z-10">
          <div className="flex items-center space-x-2 text-sm text-slate-500">
            <span className="text-slate-400">Workspace:</span>
            <span className="font-medium text-slate-800">{business?.name}</span>
            <span className="text-slate-300">•</span>
            <span className="bg-slate-100 text-slate-600 text-xs px-2 py-0.5 rounded font-mono">
              Base Currency: {business?.currency || 'INR'}
            </span>
          </div>
          <div className="flex items-center space-x-4">
            <div className="text-right">
              <p className="text-xs text-slate-400">Logged in as</p>
              <p className="text-sm font-medium text-slate-700">{user?.email}</p>
            </div>
          </div>
        </header>

        <div className="p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default Layout;
