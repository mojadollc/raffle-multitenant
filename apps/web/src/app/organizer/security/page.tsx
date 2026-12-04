import Link from 'next/link';
import { Lock, Shield, Key } from 'lucide-react';

export default function SecurityPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Security</h1>
        <p className="text-gray-400 text-sm mt-1">Manage your account security settings.</p>
      </div>

      <div className="space-y-3">
        {[
          { icon: Key,    label: 'Change Password',         desc: 'Update your account password.',                href: '/dashboard/security' },
          { icon: Shield, label: 'Two-Factor Authentication', desc: 'Add an extra layer of security to your account.', href: '/dashboard/security' },
          { icon: Lock,   label: 'Active Sessions',         desc: 'View and revoke active login sessions.',        href: '/dashboard/security' },
        ].map(({ icon: Icon, label, desc, href }) => (
          <Link key={label} href={href} className="flex items-center gap-4 p-4 rounded-xl bg-gray-900 border border-gray-800 hover:border-gray-600 transition-all group">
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

      <p className="text-xs text-gray-600">Security settings are shared with your main account.</p>
    </div>
  );
}
