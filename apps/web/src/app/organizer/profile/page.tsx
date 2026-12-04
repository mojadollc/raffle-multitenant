'use client';
import { useEffect, useState } from 'react';
import { orgApi, type OrgProfile } from '@/lib/organizer-api';
import { Loader2, Save } from 'lucide-react';

export default function OrgProfilePage() {
  const [org, setOrg] = useState<OrgProfile | null>(null);
  const [form, setForm] = useState<{
    name: string; contactEmail: string; contactPhone: string;
    websiteUrl: string; businessRegNumber: string; address: string; description: string;
  }>({ name: '', contactEmail: '', contactPhone: '', websiteUrl: '', businessRegNumber: '', address: '', description: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    orgApi.getMyOrg().then((o) => {
      setOrg(o);
      setForm({
        name: o.name,
        contactEmail: o.contactEmail,
        contactPhone: o.contactPhone ?? '',
        websiteUrl: o.websiteUrl ?? '',
        businessRegNumber: o.businessRegNumber ?? '',
        address: o.address,
        description: o.description,
      });
    }).finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setError(''); setSaved(false);
    try {
      const updated = await orgApi.updateMyOrg({
        name: form.name,
        contactEmail: form.contactEmail,
        contactPhone: form.contactPhone || undefined,
        websiteUrl: form.websiteUrl || undefined,
        businessRegNumber: form.businessRegNumber || undefined,
        address: form.address,
        description: form.description,
      });
      setOrg(updated); setSaved(true);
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
        <h1 className="text-xl font-bold text-white">Organization Profile</h1>
        <p className="text-gray-400 text-sm mt-1">Update your public organization details.</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-gray-900 rounded-2xl p-6 border border-gray-800 space-y-5">
        {([
          { label: 'Organization Name', key: 'name' as const, required: true },
          { label: 'Contact Email', key: 'contactEmail' as const, type: 'email' as const, required: true },
          { label: 'Contact Phone', key: 'contactPhone' as const, type: 'tel' as const },
          { label: 'Website', key: 'websiteUrl' as const, type: 'url' as const },
          { label: 'Business Reg. Number', key: 'businessRegNumber' as const },
          { label: 'Address', key: 'address' as const },
        ]).map(({ label, key, type, required }) => (
          <div key={key}>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">{label}</label>
            <input
              type={type ?? 'text'}
              value={(form[key] as string) ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
              required={required}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-violet-500"
            />
          </div>
        ))}

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Description</label>
          <textarea
            value={form.description ?? ''}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            rows={3}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-violet-500 resize-none"
          />
        </div>

        {error && <p className="text-red-400 text-sm">{error}</p>}
        {saved && <p className="text-emerald-400 text-sm">✓ Changes saved</p>}

        <button type="submit" disabled={saving} className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-xl transition-colors text-sm">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Changes
        </button>
      </form>

      {/* Read-only info */}
      <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
        <h3 className="text-sm font-semibold text-gray-300 mb-4">Account Information</h3>
        <div className="space-y-3">
          {[
            { label: 'Slug', value: org?.slug },
            { label: 'Status', value: org?.status },
            { label: 'Verification', value: org?.verificationStatus },
            { label: 'Merchant Status', value: org?.merchantStatus },
            { label: 'Member Since', value: org?.createdAt ? new Date(org.createdAt).toLocaleDateString() : '—' },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between py-2 border-b border-gray-800 last:border-0">
              <span className="text-sm text-gray-500">{label}</span>
              <span className="text-sm text-white font-medium">{value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
