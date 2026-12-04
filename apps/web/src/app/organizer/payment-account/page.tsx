'use client';
import { useEffect, useState } from 'react';
import { orgApi, type MerchantAccount, type MerchantDto } from '@/lib/organizer-api';
import { Loader2, CreditCard, Save } from 'lucide-react';

const STATUS_COLOR: Record<string, string> = {
  NOT_SUBMITTED: 'text-gray-400',
  PENDING:       'text-amber-400',
  APPROVED:      'text-emerald-400',
  REJECTED:      'text-red-400',
};

export default function PaymentAccountPage() {
  const [merchant, setMerchant] = useState<MerchantAccount | null>(null);
  const [form, setForm] = useState<MerchantDto>({ bankName: '', accountName: '', accountNumber: '', bankBranch: '', gatewayProvider: 'hitpay' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    orgApi.getMyMerchant()
      .then((m) => { setMerchant(m); setForm({ bankName: m.bankName, accountName: m.accountName, accountNumber: '', bankBranch: m.bankBranch, gatewayProvider: m.gatewayProvider }); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setError(''); setSaved(false);
    try {
      const updated = merchant
        ? await orgApi.updateMyMerchant(form)
        : await orgApi.submitMerchant(form);
      setMerchant(updated); setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-violet-500 animate-spin" /></div>;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Payment Account</h1>
        <p className="text-gray-400 text-sm mt-1">Bank details used for settlement payouts.</p>
      </div>

      {merchant && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-gray-900 border border-gray-800">
          <CreditCard className="w-5 h-5 text-violet-400 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium text-white">{merchant.bankName} — {merchant.accountName}</p>
            <p className="text-xs text-gray-500">Account: {merchant.accountNumber}</p>
          </div>
          <span className={`ml-auto text-xs font-semibold ${STATUS_COLOR[merchant.status] ?? 'text-gray-400'}`}>
            {merchant.status}
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-gray-900 rounded-2xl p-6 border border-gray-800 space-y-5">
        <h3 className="text-sm font-semibold text-white">{merchant ? 'Update Bank Details' : 'Add Bank Details'}</h3>
        {([
          { label: 'Bank Name', key: 'bankName' as const, required: true },
          { label: 'Account Name', key: 'accountName' as const, required: true },
          { label: 'Account Number', key: 'accountNumber' as const, required: !merchant, placeholder: merchant ? '(leave blank to keep current)' : '' },
          { label: 'Branch', key: 'bankBranch' as const },
        ]).map(({ label, key, required, placeholder }) => (
          <div key={key}>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">{label}</label>
            <input
              value={form[key] ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
              required={required}
              placeholder={placeholder}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-violet-500"
            />
          </div>
        ))}

        {error && <p className="text-red-400 text-sm">{error}</p>}
        {saved && <p className="text-emerald-400 text-sm">✓ Saved — pending review</p>}

        <button type="submit" disabled={saving} className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-xl transition-colors text-sm">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {merchant ? 'Update Account' : 'Submit Account'}
        </button>
      </form>
    </div>
  );
}
