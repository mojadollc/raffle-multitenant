'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { orgApi, type OrgProfile, type SubmitVerificationDto, type MerchantDto } from '@/lib/organizer-api';
import { CheckCircle2, Circle, Loader2, ArrowRight, ArrowLeft, Upload } from 'lucide-react';

type Step = 'details' | 'documents' | 'compliance' | 'merchant';

const STEPS: { key: Step; label: string; num: number }[] = [
  { key: 'details',    label: 'Business Details',    num: 2 },
  { key: 'documents',  label: 'Verification Docs',   num: 3 },
  { key: 'compliance', label: 'Compliance Info',     num: 4 },
  { key: 'merchant',   label: 'Payment Account',     num: 5 },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('details');
  const [org, setOrg] = useState<OrgProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Verification docs form
  const [docs, setDocs] = useState<SubmitVerificationDto>({
    businessRegDocUrl: '',
    govIdDocUrl: '',
    proofOfAddressUrl: '',
    notes: '',
  });

  // Merchant form
  const [merchant, setMerchant] = useState<MerchantDto>({
    bankName: '',
    accountName: '',
    accountNumber: '',
    bankBranch: '',
    gatewayProvider: 'hitpay',
  });

  useEffect(() => {
    orgApi.getMyOrg().then(setOrg).catch(() => router.replace('/organizer/register')).finally(() => setLoading(false));
  }, [router]);

  const currentIndex = STEPS.findIndex((s) => s.key === step);

  async function handleDocSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await orgApi.submitVerification(docs);
      setStep('compliance');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit documents');
    } finally {
      setSaving(false);
    }
  }

  async function handleMerchantSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await orgApi.submitMerchant(merchant);
      router.push('/organizer/verification');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit merchant details');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <Loader2 className="w-7 h-7 text-violet-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 p-6">
      <div className="max-w-2xl mx-auto">
        {/* Progress */}
        <div className="mb-10">
          <h1 className="text-2xl font-bold text-white mb-6">Complete your onboarding</h1>
          <div className="flex items-center gap-2">
            {STEPS.map((s, i) => (
              <div key={s.key} className="flex items-center gap-2 flex-1">
                <button
                  onClick={() => i < currentIndex && setStep(s.key)}
                  className="flex items-center gap-2 group"
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                    s.key === step ? 'bg-violet-600 text-white' :
                    i < currentIndex ? 'bg-emerald-600 text-white' :
                    'bg-gray-800 text-gray-500'
                  }`}>
                    {i < currentIndex ? <CheckCircle2 className="w-4 h-4" /> : s.num}
                  </div>
                  <span className={`text-xs font-medium hidden sm:block ${s.key === step ? 'text-white' : i < currentIndex ? 'text-emerald-400' : 'text-gray-500'}`}>
                    {s.label}
                  </span>
                </button>
                {i < STEPS.length - 1 && <div className={`flex-1 h-px ${i < currentIndex ? 'bg-emerald-600' : 'bg-gray-800'}`} />}
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-6 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>
        )}

        {/* Step: Business Details */}
        {step === 'details' && (
          <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
            <h2 className="text-lg font-semibold text-white mb-1">Business Details</h2>
            <p className="text-gray-400 text-sm mb-6">Confirm your organization information.</p>
            <div className="space-y-4">
              <InfoRow label="Organization Name" value={org?.name} />
              <InfoRow label="Slug" value={org?.slug} />
              <InfoRow label="Contact Email" value={org?.contactEmail} />
              <InfoRow label="Contact Phone" value={org?.contactPhone ?? '—'} />
              <InfoRow label="Business Reg. No." value={org?.businessRegNumber ?? '—'} />
              <InfoRow label="Address" value={org?.address || '—'} />
            </div>
            <div className="flex gap-3 mt-8">
              <button onClick={() => router.push('/organizer/register')} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-800 text-gray-300 hover:text-white text-sm font-medium transition-colors">
                <ArrowLeft className="w-4 h-4" /> Edit
              </button>
              <button onClick={() => setStep('documents')} className="flex-1 flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm">
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step: Verification Documents */}
        {step === 'documents' && (
          <form onSubmit={handleDocSubmit} className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
            <h2 className="text-lg font-semibold text-white mb-1">Verification Documents</h2>
            <p className="text-gray-400 text-sm mb-6">Upload your business verification documents. Provide the file URLs (R2/S3).</p>
            <div className="space-y-5">
              <DocField label="Business Registration Document *" value={docs.businessRegDocUrl} onChange={(v) => setDocs((p) => ({ ...p, businessRegDocUrl: v }))} required />
              <DocField label="Government-Issued ID *" value={docs.govIdDocUrl} onChange={(v) => setDocs((p) => ({ ...p, govIdDocUrl: v }))} required />
              <DocField label="Proof of Address *" value={docs.proofOfAddressUrl} onChange={(v) => setDocs((p) => ({ ...p, proofOfAddressUrl: v }))} required />
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Additional Notes</label>
                <textarea
                  value={docs.notes}
                  onChange={(e) => setDocs((p) => ({ ...p, notes: e.target.value }))}
                  rows={3}
                  placeholder="Any additional information for the compliance team..."
                  className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-violet-500 resize-none"
                />
              </div>
            </div>
            <div className="flex gap-3 mt-8">
              <button type="button" onClick={() => setStep('details')} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-800 text-gray-300 hover:text-white text-sm font-medium transition-colors">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button type="submit" disabled={saving} className="flex-1 flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Submit Documents <ArrowRight className="w-4 h-4" /></>}
              </button>
            </div>
          </form>
        )}

        {/* Step: Compliance */}
        {step === 'compliance' && (
          <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
            <h2 className="text-lg font-semibold text-white mb-1">Compliance Information</h2>
            <p className="text-gray-400 text-sm mb-6">Review and acknowledge the platform compliance requirements.</p>
            <div className="space-y-4">
              {[
                'I confirm that all submitted documents are authentic and accurate.',
                'I understand that running raffles may require local government permits.',
                'I agree to the Payroo Organizer Terms of Service and Anti-Money Laundering policy.',
                'I acknowledge that the platform charges a 1% fee on successful ticket sales.',
                'I understand that my account will be reviewed before I can run live paid raffles.',
              ].map((item, i) => (
                <label key={i} className="flex items-start gap-3 cursor-pointer group">
                  <Circle className="w-5 h-5 text-gray-600 group-hover:text-violet-400 mt-0.5 flex-shrink-0 transition-colors" />
                  <span className="text-sm text-gray-300">{item}</span>
                </label>
              ))}
            </div>
            <div className="flex gap-3 mt-8">
              <button onClick={() => setStep('documents')} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-800 text-gray-300 hover:text-white text-sm font-medium transition-colors">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button onClick={() => setStep('merchant')} className="flex-1 flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm">
                I Agree & Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step: Merchant */}
        {step === 'merchant' && (
          <form onSubmit={handleMerchantSubmit} className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
            <h2 className="text-lg font-semibold text-white mb-1">Payment Account</h2>
            <p className="text-gray-400 text-sm mb-6">Enter your bank details for receiving payouts.</p>
            <div className="space-y-4">
              {([
                { label: 'Bank Name', key: 'bankName', placeholder: 'e.g. BDO Unibank' },
                { label: 'Account Name', key: 'accountName', placeholder: 'Full name on account' },
                { label: 'Account Number', key: 'accountNumber', placeholder: 'Bank account number' },
                { label: 'Branch', key: 'bankBranch', placeholder: 'Branch name (optional)' },
              ] as const).map(({ label, key, placeholder }) => (
                <div key={key}>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">{label}</label>
                  <input
                    value={merchant[key]}
                    onChange={(e) => setMerchant((p) => ({ ...p, [key]: e.target.value }))}
                    placeholder={placeholder}
                    required={key !== 'bankBranch'}
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-violet-500"
                  />
                </div>
              ))}
            </div>
            <div className="flex gap-3 mt-8">
              <button type="button" onClick={() => setStep('compliance')} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-800 text-gray-300 hover:text-white text-sm font-medium transition-colors">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button type="submit" disabled={saving} className="flex-1 flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Submit & Continue <ArrowRight className="w-4 h-4" /></>}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between py-2 border-b border-gray-800">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm text-white font-medium">{value}</span>
    </div>
  );
}

function DocField({ label, value, onChange, required }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-300 mb-1.5">
        <Upload className="w-3.5 h-3.5 inline mr-1.5 text-gray-500" />{label}
      </label>
      <input
        type="url"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder="https://files.example.com/document.pdf"
        className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-violet-500"
      />
    </div>
  );
}
