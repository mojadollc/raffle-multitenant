import { Plug } from 'lucide-react';

export default function ProvidersPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Payment Providers</h1>
        <p className="text-gray-400 text-sm mt-1">Configure payment gateway integrations.</p>
      </div>
      <div className="space-y-3">
        {[
          { name: 'Mock Provider',    key: 'mock',        status: 'Active (dev/test)', color: 'text-amber-400' },
          { name: 'HitPay',           key: 'hitpay',      status: 'Configured',        color: 'text-emerald-400' },
          { name: 'Marketplace (stub)',key: 'marketplace', status: 'Disabled',          color: 'text-gray-500' },
        ].map(({ name, key, status, color }) => (
          <div key={key} className="flex items-center gap-4 p-4 bg-gray-900 rounded-xl border border-gray-800">
            <div className="w-10 h-10 rounded-xl bg-gray-800 flex items-center justify-center flex-shrink-0">
              <Plug className="w-5 h-5 text-gray-400" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-white">{name}</p>
              <p className="text-xs text-gray-500">Provider key: {key}</p>
            </div>
            <span className={`text-xs font-semibold ${color}`}>{status}</span>
          </div>
        ))}
      </div>
      <p className="text-xs text-gray-600">Switch providers via PAYMENT_PROVIDER env var. Restart API container after changes.</p>
    </div>
  );
}
