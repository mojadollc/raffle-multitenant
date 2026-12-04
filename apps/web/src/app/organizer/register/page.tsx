'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { orgApi, type RegisterOrgDto } from '@/lib/organizer-api';
import { Building2, ArrowRight, Loader2, CheckCircle2 } from 'lucide-react';

const STEPS = [
  'Create free account',
  'Enter business details',
  'Upload verification documents',
  'Submit compliance information',
  'Complete merchant onboarding',
  'Wait for approval',
  'Start creating raffles',
];

export default function OrgRegisterPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState<RegisterOrgDto>({
    name: '',
    slug: '',
    contactEmail: user?.email ?? '',
    contactPhone: '',
    description: '',
    address: '',
    businessRegNumber: '',
    websiteUrl: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
      // Auto-generate slug from name
      ...(name === 'name' ? { slug: value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') } : {}),
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await orgApi.register(form);
      router.push('/organizer/onboarding');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 flex">
      {/* Left — steps */}
      <div className="hidden lg:flex w-80 flex-shrink-0 bg-gray-900 border-r border-gray-800 flex-col p-8">
        <div className="flex items-center gap-3 mb-10">
          <div className="w-9 h-9 rounded-xl bg-violet-600 flex items-center justify-center">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-white font-semibold text-sm">Organizer Portal</p>
            <p className="text-gray-500 text-xs">Powered by Payroo</p>
          </div>
        </div>

        <h2 className="text-white font-bold text-lg mb-2">Onboarding Process</h2>
        <p className="text-gray-400 text-sm mb-8">Complete these steps to start running raffles.</p>

        <ol className="space-y-4">
          {STEPS.map((step, i) => (
            <li key={i} className="flex items-start gap-3">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 text-xs font-bold ${
                i === 0 ? 'bg-violet-600 text-white' : 'bg-gray-800 text-gray-500'
              }`}>
                {i === 0 ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
              </div>
              <span className={`text-sm ${i === 0 ? 'text-white font-medium' : 'text-gray-500'}`}>{step}</span>
            </li>
          ))}
        </ol>

        <div className="mt-auto pt-8 p-4 rounded-xl bg-violet-500/10 border border-violet-500/20">
          <p className="text-violet-300 text-xs font-semibold mb-1">Your account is FREE</p>
          <p className="text-gray-400 text-xs">You only pay a 1% platform fee on eligible successful ticket sales.</p>
        </div>
      </div>

      {/* Right — form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-lg">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-white mb-2">Register your organization</h1>
            <p className="text-gray-400 text-sm">Step 1 of 7 — Basic details</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <Field label="Organization Name" name="name" value={form.name} onChange={handleChange} required placeholder="e.g. Acme Raffles Inc." />
            <Field label="URL Slug" name="slug" value={form.slug} onChange={handleChange} required placeholder="acme-raffles" hint="payroo.app/org/acme-raffles" />
            <Field label="Contact Email" name="contactEmail" type="email" value={form.contactEmail} onChange={handleChange} required />
            <Field label="Contact Phone" name="contactPhone" type="tel" value={form.contactPhone ?? ''} onChange={handleChange} placeholder="+63 9XX XXX XXXX" />
            <Field label="Business Registration Number" name="businessRegNumber" value={form.businessRegNumber ?? ''} onChange={handleChange} placeholder="Optional" />
            <Field label="Website" name="websiteUrl" type="url" value={form.websiteUrl ?? ''} onChange={handleChange} placeholder="https://yoursite.com" />

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Description</label>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                rows={3}
                placeholder="Brief description of your organization..."
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-violet-500 resize-none"
              />
            </div>

            <Field label="Business Address" name="address" value={form.address ?? ''} onChange={handleChange} placeholder="Full address" />

            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Continue <ArrowRight className="w-4 h-4" /></>}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function Field({ label, hint, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-300 mb-1.5">{label}</label>
      <input
        {...props}
        className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-violet-500"
      />
      {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
    </div>
  );
}
