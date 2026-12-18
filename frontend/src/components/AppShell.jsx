import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingBag,
  FileText,
  Store,
  CreditCard,
  Sprout,
  Receipt,
  TrendingUp,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldCheck,
} from 'lucide-react';
import RoseMark from './RoseMark';
import { useAuth } from '../context/AuthContext';

const NAV_GROUPS = [
  {
    label: 'Operations',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/sales', label: 'Daily Sales', icon: ShoppingBag },
      { to: '/invoices', label: 'Invoices & Bills', icon: FileText },
      { to: '/shops', label: 'Shops & Ledgers', icon: Store },
      { to: '/payments', label: 'Payments', icon: CreditCard },
    ],
  },
  {
    label: 'Farm & Expenses',
    items: [
      { to: '/medicines', label: 'Medicine & Fertilizer', icon: Sprout },
      { to: '/expenses', label: 'Expenses', icon: Receipt },
    ],
  },
  {
    label: 'Finance & Admin',
    items: [
      { to: '/profit-loss', label: 'Profit & Loss', icon: TrendingUp },
      { to: '/reports', label: 'Reports & Export', icon: BarChart3 },
      { to: '/settings', label: 'Settings & Backup', icon: Settings },
    ],
  },
];

export default function AppShell() {
  const { ownerName, maskedMobile, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-[#F0E2E5]">
      <div className="flex items-center justify-between px-4 py-4 border-b border-[#F0E2E5] pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-3 min-w-0">
          <RoseMark className="h-9 w-9 shrink-0" />
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-zinc-900 leading-tight truncate">
              PRASHANT ROSE
            </div>
            <div className="text-[11px] font-medium text-rosebrand-700 tracking-wide">
              SUPPLIERS
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-2 text-zinc-500 hover:bg-rosebrand-50 min-h-[40px] min-w-[40px] flex items-center justify-center"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-1.5 text-xs font-medium text-zinc-400">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg px-3 py-2.5 lg:py-2 text-sm transition-colors ${
                        isActive
                          ? 'bg-rosebrand-50 text-rosebrand-800 font-semibold'
                          : 'text-zinc-600 hover:bg-zinc-100/70 hover:text-zinc-900 font-medium'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#F0E2E5] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2.5">
        <div className="rounded-lg bg-[#FFF9FA] border border-[#F0E2E5] px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-rosebrand-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Authorized Owner</span>
          </div>
          <div className="mt-0.5 text-sm font-semibold text-zinc-900 truncate">
            {ownerName}
          </div>
          <div className="text-xs text-zinc-500 tabular-nums">{maskedMobile}</div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-rosebrand-50 hover:text-rosebrand-800 hover:border-rosebrand-200 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] flex bg-[#FFF9FA] overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-60 shrink-0 sticky top-0 h-[100dvh]">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-zinc-950/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-72 max-w-[85vw] h-[100dvh]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar */}
        <header className="no-print lg:hidden sticky top-0 z-30 flex items-center justify-between gap-3 bg-white border-b border-[#F0E2E5] px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))]">
          <div className="flex items-center gap-2.5 min-w-0">
            <RoseMark className="h-7 w-7 shrink-0" />
            <span className="font-display text-sm font-bold text-zinc-900 truncate">
              PRASHANT ROSE SUPPLIERS
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-[#F0E2E5] p-2 text-zinc-700 hover:bg-rosebrand-50 min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] max-w-[1440px] w-full mx-auto min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
