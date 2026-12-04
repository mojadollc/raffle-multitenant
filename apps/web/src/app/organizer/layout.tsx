'use client';
import { useEffect, useState, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { OrgSidebarContent } from '@/components/organizer/OrgSidebar';
import { orgApi, type OrgProfile } from '@/lib/organizer-api';
import { Loader2, Menu } from 'lucide-react';

const ALLOWED_ROLES = ['ORGANIZER', 'ORGANIZER_STAFF', 'ADMIN', 'SUPER_ADMIN', 'FINANCE_ADMIN', 'COMPLIANCE_ADMIN'];

export default function OrganizerLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [org, setOrg] = useState<OrgProfile | null>(null);

  // Auth guard — redirect non-organizer roles
  useEffect(() => {
    if (!loading && !user) router.replace('/auth/login?from=/organizer/dashboard');
    if (!loading && user && !ALLOWED_ROLES.includes(user.role)) {
      router.replace('/dashboard');
    }
  }, [user, loading, router]);

  // New users with USER role who hit /organizer/register are allowed through
  const isRegistrationFlow = pathname.startsWith('/organizer/register') || pathname.startsWith('/organizer/onboarding');

  const loadOrg = useCallback(async () => {
    try {
      const data = await orgApi.getMyOrg();
      setOrg(data);
    } catch {
      // No org yet — user is in registration flow
    }
  }, []);

  useEffect(() => {
    if (user) loadOrg();
  }, [user, loadOrg]);

  useEffect(() => { setMobileOpen(false); }, [pathname]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <Loader2 className="w-7 h-7 text-violet-500 animate-spin" />
      </div>
    );
  }

  // Allow any logged-in user through registration/onboarding
  if (!ALLOWED_ROLES.includes(user.role) && !isRegistrationFlow) return null;

  const pageTitle = getPageTitle(pathname);

  return (
    <div className="min-h-screen bg-gray-900 flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-64 flex-shrink-0 flex-col fixed inset-y-0 left-0 z-30">
        <OrgSidebarContent pathname={pathname} user={user} org={org} logout={logout} />
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-64 z-50">
            <OrgSidebarContent pathname={pathname} user={user} org={org} logout={logout} onClose={() => setMobileOpen(false)} />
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
          <span className="text-xs text-gray-500 hidden sm:block">
            {org?.name ?? 'Organizer Portal'}
          </span>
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

function getPageTitle(pathname: string): string {
  const map: Record<string, string> = {
    '/organizer/dashboard':       'Overview',
    '/organizer/raffles':         'My Raffles',
    '/organizer/raffles/create':  'Create Raffle',
    '/organizer/prizes':          'My Prizes',
    '/organizer/customers':       'My Customers',
    '/organizer/tickets':         'My Tickets',
    '/organizer/orders':          'My Orders',
    '/organizer/income':          'Income Overview',
    '/organizer/transactions':    'Transaction History',
    '/organizer/fees':            'Fee Breakdown',
    '/organizer/balance':         'Available Balance',
    '/organizer/settlements':     'Settlement Requests',
    '/organizer/payouts':         'Payout History',
    '/organizer/draw-calendar':   'Draw Calendar',
    '/organizer/draw-arena':      'Draw Arena',
    '/organizer/winners':         'Winners',
    '/organizer/profile':         'Organization Profile',
    '/organizer/verification':    'Verification',
    '/organizer/payment-account': 'Payment Account',
    '/organizer/team':            'Team Members',
    '/organizer/notifications':   'Notifications',
    '/organizer/security':        'Security',
    '/organizer/help':            'Help Center',
    '/organizer/contact':         'Contact Support',
    '/organizer/register':        'Register as Organizer',
    '/organizer/onboarding':      'Business Onboarding',
  };
  return map[pathname] ?? 'Organizer Portal';
}
