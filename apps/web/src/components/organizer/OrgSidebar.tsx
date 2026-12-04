'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Tag, PlusCircle, Trophy, Users, Ticket, ShoppingBag,
  TrendingUp, History, Receipt, Wallet, ArrowUpCircle, Banknote,
  CalendarDays, Radio, Award,
  Building2, ShieldCheck, CreditCard, UserCog, Bell, Lock,
  HelpCircle, MessageSquare,
  LogOut, ChevronRight, X,
} from 'lucide-react';
import type { OrgProfile } from '@/lib/organizer-api';

const NAV_GROUPS = [
  {
    label: 'Dashboard',
    items: [
      { href: '/organizer/dashboard', icon: LayoutDashboard, label: 'Overview', exact: true },
    ],
  },
  {
    label: 'My Business',
    items: [
      { href: '/organizer/raffles',   icon: Tag,          label: 'My Raffles' },
      { href: '/organizer/raffles/create', icon: PlusCircle, label: 'Create Raffle' },
      { href: '/organizer/prizes',    icon: Trophy,       label: 'My Prizes' },
      { href: '/organizer/customers', icon: Users,        label: 'My Customers' },
      { href: '/organizer/tickets',   icon: Ticket,       label: 'My Tickets' },
      { href: '/organizer/orders',    icon: ShoppingBag,  label: 'My Orders' },
    ],
  },
  {
    label: 'Financials',
    items: [
      { href: '/organizer/income',      icon: TrendingUp,     label: 'Income Overview' },
      { href: '/organizer/transactions',icon: History,        label: 'Transaction History' },
      { href: '/organizer/fees',        icon: Receipt,        label: 'Fee Breakdown' },
      { href: '/organizer/balance',     icon: Wallet,         label: 'Available Balance' },
      { href: '/organizer/settlements', icon: ArrowUpCircle,  label: 'Settlement Requests' },
      { href: '/organizer/payouts',     icon: Banknote,       label: 'Payout History' },
    ],
  },
  {
    label: 'Draw Management',
    items: [
      { href: '/organizer/draw-calendar', icon: CalendarDays, label: 'Draw Calendar' },
      { href: '/organizer/draw-arena',    icon: Radio,        label: 'Draw Arena' },
      { href: '/organizer/winners',       icon: Award,        label: 'Winners' },
    ],
  },
  {
    label: 'Business Settings',
    items: [
      { href: '/organizer/profile',       icon: Building2,    label: 'Organization Profile' },
      { href: '/organizer/verification',  icon: ShieldCheck,  label: 'Verification' },
      { href: '/organizer/payment-account', icon: CreditCard, label: 'Payment Account' },
      { href: '/organizer/team',          icon: UserCog,      label: 'Team Members' },
      { href: '/organizer/notifications', icon: Bell,         label: 'Notifications' },
      { href: '/organizer/security',      icon: Lock,         label: 'Security' },
    ],
  },
  {
    label: 'Support',
    items: [
      { href: '/organizer/help',    icon: HelpCircle,    label: 'Help Center' },
      { href: '/organizer/contact', icon: MessageSquare, label: 'Contact Support' },
    ],
  },
];

function isActive(href: string, pathname: string, exact?: boolean) {
  return exact ? pathname === href : pathname.startsWith(href);
}

interface SidebarProps {
  pathname: string;
  user: { name: string; email: string };
  org: OrgProfile | null;
  logout: () => void;
  onClose?: () => void;
}

export function OrgSidebarContent({ pathname, user, org, logout, onClose }: SidebarProps) {
  return (
    <div className="flex flex-col h-full bg-gray-950 border-r border-gray-800">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center flex-shrink-0">
            <Building2 className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">
              {org?.name ?? 'Organizer Portal'}
            </p>
            <p className="text-xs text-gray-500 truncate">{user.email}</p>
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} className="text-gray-500 hover:text-white lg:hidden ml-2 flex-shrink-0">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Org status badge */}
      {org && (
        <div className="px-5 py-2 border-b border-gray-800">
          <StatusBadge status={org.status} verificationStatus={org.verificationStatus} />
        </div>
      )}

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
                    className={cn(
                      'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all group',
                      active
                        ? 'bg-violet-600 text-white'
                        : 'text-gray-400 hover:bg-gray-800 hover:text-white',
                    )}
                  >
                    <Icon className={cn('w-4 h-4 flex-shrink-0', active ? 'text-white' : 'text-gray-500 group-hover:text-gray-300')} />
                    <span className="flex-1">{item.label}</span>
                    {active && <ChevronRight className="w-3.5 h-3.5 text-violet-300" />}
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
          <div className="w-7 h-7 rounded-full bg-violet-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-white truncate">{user.name}</p>
            <p className="text-xs text-gray-500 truncate">{user.email}</p>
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

function StatusBadge({ status, verificationStatus }: { status: string; verificationStatus: string }) {
  if (status === 'ACTIVE' && verificationStatus === 'APPROVED') {
    return <span className="text-xs text-emerald-400 font-medium">✓ Verified & Active</span>;
  }
  if (verificationStatus === 'PENDING') {
    return <span className="text-xs text-amber-400 font-medium">⏳ Verification Pending</span>;
  }
  if (status === 'SUSPENDED') {
    return <span className="text-xs text-red-400 font-medium">⚠ Account Suspended</span>;
  }
  return <span className="text-xs text-gray-500 font-medium">○ Setup Incomplete</span>;
}
