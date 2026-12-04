'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  LayoutDashboard,
  Building2, ShieldCheck, CheckCircle2, Ban, CreditCard,
  TrendingUp, Settings2, History, Wallet, ArrowUpCircle, Banknote, RefreshCw,
  Tag, Clock, Radio, Megaphone, Trophy,
  FileText, ScrollText, AlertTriangle, RotateCcw, BookOpen,
  Plug, Settings, Bell, BarChart3,
  LogOut, ChevronRight, X, Menu, Shield,
} from 'lucide-react';
import { Loader2 } from 'lucide-react';

const NAV_GROUPS = [
  {
    label: 'Platform Admin',
    items: [
      { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
    ],
  },
  {
    label: 'Organizers',
    items: [
      { href: '/admin/organizers',                    label: 'All Organizers',       icon: Building2 },
      { href: '/admin/organizers/pending-verification',label: 'Pending Verification', icon: Clock },
      { href: '/admin/organizers/approved',           label: 'Approved Organizers',  icon: CheckCircle2 },
      { href: '/admin/organizers/suspended',          label: 'Suspended Accounts',   icon: Ban },
      { href: '/admin/organizers/merchants',          label: 'Merchant Accounts',    icon: CreditCard },
    ],
  },
  {
    label: 'Financial Management',
    items: [
      { href: '/admin/financial/revenue',      label: 'Platform Revenue',    icon: TrendingUp },
      { href: '/admin/financial/fee-settings', label: 'Platform Fee Settings',icon: Settings2 },
      { href: '/admin/financial/transactions', label: 'All Transactions',    icon: History },
      { href: '/admin/financial/gateway-fees', label: 'Payment Gateway Fees',icon: Wallet },
      { href: '/admin/financial/balances',     label: 'Organizer Balances',  icon: Wallet },
      { href: '/admin/financial/settlements',  label: 'Settlement Requests', icon: ArrowUpCircle },
      { href: '/admin/financial/payouts',      label: 'Payout History',      icon: Banknote },
      { href: '/admin/financial/reconciliation',label: 'Reconciliation',     icon: RefreshCw },
    ],
  },
  {
    label: 'Raffle Operations',
    items: [
      { href: '/admin/raffles',                label: 'All Raffles',         icon: Tag },
      { href: '/admin/raffles/pending',        label: 'Pending Approval',    icon: Clock },
      { href: '/admin/campaigns',              label: 'Active Campaigns',    icon: Megaphone },
      { href: '/admin/raffles/completed',      label: 'Completed Raffles',   icon: CheckCircle2 },
      { href: '/admin/arena',                  label: 'Draw Arena',          icon: Radio },
      { href: '/admin/winner-stories',         label: 'Winner Verification', icon: Trophy },
    ],
  },
  {
    label: 'Risk & Compliance',
    items: [
      { href: '/admin/compliance/documents',  label: 'Compliance Documents', icon: FileText },
      { href: '/admin/compliance/permits',    label: 'Permit Verification',  icon: ShieldCheck },
      { href: '/admin/fraud',                 label: 'Fraud Monitoring',     icon: AlertTriangle },
      { href: '/admin/orders/refunds',        label: 'Refunds & Disputes',   icon: RotateCcw },
      { href: '/admin/audit',                 label: 'Audit Logs',           icon: ScrollText },
    ],
  },
  {
    label: 'System',
    items: [
      { href: '/admin/system/providers',      label: 'Payment Providers',    icon: Plug },
      { href: '/admin/settings',              label: 'System Settings',      icon: Settings },
      { href: '/admin/system/notifications',  label: 'Notifications',        icon: Bell },
      { href: '/admin/system/reports',        label: 'Reports',              icon: BarChart3 },
      { href: '/admin/help',                  label: 'Knowledge Base',       icon: BookOpen },
    ],
  },
];

const ALLOWED_ROLES = ['ADMIN', 'SUPER_ADMIN', 'FINANCE_ADMIN', 'COMPLIANCE_ADMIN'];

function isActive(href: string, pathname: string, exact?: boolean) {
  return exact ? pathname === href : pathname.startsWith(href);
}

function Sidebar({ pathname, user, logout, onClose }: {
  pathname: string;
  user: { name: string; email: string; role: string };
  logout: () => void;
  onClose?: () => void;
}) {
  return (
    <div className="flex flex-col h-full bg-gray-950 border-r border-gray-800">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center flex-shrink-0">
            <Shield className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">Platform Admin</p>
            <p className="text-xs text-gray-500 truncate">{user.email}</p>
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} className="text-gray-500 hover:text-white lg:hidden ml-2 flex-shrink-0">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider px-3 mb-1.5">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item.href, pathname, 'exact' in item ? item.exact : undefined);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all group ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-4 h-4 flex-shrink-0 ${active ? 'text-white' : 'text-gray-500 group-hover:text-gray-300'}`} />
                    <span className="flex-1 truncate">{item.label}</span>
                    {active && <ChevronRight className="w-3.5 h-3.5 text-indigo-300 flex-shrink-0" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-3 py-3 border-t border-gray-800 space-y-1">
        <div className="flex items-center gap-3 px-3 py-2">
          <div className="w-7 h-7 rounded-full bg-indigo-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-white truncate">{user.name}</p>
            <p className="text-xs text-gray-500 truncate">{user.role}</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-all"
        >
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && (!user || !ALLOWED_ROLES.includes(user.role))) {
      router.replace('/dashboard');
    }
  }, [user, loading, router]);

  useEffect(() => { setMobileOpen(false); }, [pathname]);

  if (loading || !user || !ALLOWED_ROLES.includes(user.role)) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <Loader2 className="w-7 h-7 text-indigo-500 animate-spin" />
      </div>
    );
  }

  const pageTitle = NAV_GROUPS.flatMap((g) => g.items).find((i) =>
    isActive(i.href, pathname, 'exact' in i ? (i.exact as boolean) : undefined)
  )?.label ?? 'Admin';

  return (
    <div className="min-h-screen bg-gray-900 flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-64 flex-shrink-0 flex-col fixed inset-y-0 left-0 z-30">
        <Sidebar pathname={pathname} user={user} logout={logout} />
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-64 z-50">
            <Sidebar pathname={pathname} user={user} logout={logout} onClose={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 lg:ml-64 flex flex-col min-h-screen">
        <header className="sticky top-0 z-20 bg-gray-900/80 backdrop-blur border-b border-gray-800 px-4 lg:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm font-semibold text-white">{pageTitle}</h1>
          </div>
          <Link href="/" className="text-xs text-gray-500 hover:text-gray-300 transition-colors">
            ← Back to site
          </Link>
        </header>

        <main className="flex-1 p-4 lg:p-6 xl:p-8">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
