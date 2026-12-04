import Link from 'next/link';
import { Building2, ShieldCheck, CreditCard, UserCog, Bell, Lock } from 'lucide-react';

const SETTINGS = [
  { href: '/organizer/profile',         icon: Building2,  label: 'Organization Profile',  desc: 'Update your business name, contact, and branding.' },
  { href: '/organizer/verification',    icon: ShieldCheck,label: 'Verification',           desc: 'View and manage your compliance verification status.' },
  { href: '/organizer/payment-account', icon: CreditCard, label: 'Payment Account',        desc: 'Manage bank details for settlement payouts.' },
  { href: '/organizer/team',            icon: UserCog,    label: 'Team Members',           desc: 'Invite and manage your organization team.' },
  { href: '/organizer/notifications',   icon: Bell,       label: 'Notifications',          desc: 'Configure notification preferences.' },
  { href: '/organizer/security',        icon: Lock,       label: 'Security',               desc: 'Password, two-factor authentication, and sessions.' },
];

export default function SettingsPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Business Settings</h1>
        <p className="text-gray-400 text-sm mt-1">Manage your organization configuration.</p>
      </div>
      <div className="space-y-3">
        {SETTINGS.map(({ href, icon: Icon, label, desc }) => (
          <Link key={href} href={href} className="flex items-center gap-4 p-4 rounded-xl bg-gray-900 border border-gray-800 hover:border-gray-600 transition-all group">
            <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center flex-shrink-0">
              <Icon className="w-5 h-5 text-violet-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white">{label}</p>
              <p className="text-xs text-gray-500">{desc}</p>
            </div>
            <span className="text-gray-600 group-hover:text-gray-400 transition-colors text-lg">›</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
