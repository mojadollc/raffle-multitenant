'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { orgApi, type CreateRaffleDto } from '@/lib/organizer-api';
import { Loader2, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function CreateRafflePage() {
  const router = useRouter();
  const [form, setForm] = useState<CreateRaffleDto>({
    title: '',
    description: '',
    prizeDescription: '',
    ticketPrice: 100,
    maxTickets: 1000,
    drawDate: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function set(key: keyof CreateRaffleDto, value: string | number) {
    setForm((p) => ({ ...p, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      await orgApi.createRaffle(form);
      router.push('/organizer/raffles');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create raffle');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/organizer/raffles" className="p-2 rounded-xl bg-gray-800 text-gray-400 hover:text-white transition-colors">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-white">Create Raffle</h1>
          <p className="text-gray-400 text-sm">New raffle will require compliance approval before going live.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-gray-900 rounded-2xl p-6 border border-gray-800 space-y-5">
        {([
          { label: 'Raffle Title', key: 'title', placeholder: 'e.g. Win a Brand New Toyota Vios', required: true },
          { label: 'Prize Description', key: 'prizeDescription', placeholder: 'Describe the prize in detail', required: true },
        ] as const).map(({ label, key, placeholder, required }) => (
          <div key={key}>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">{label}</label>
            <input
              value={form[key] as string}
              onChange={(e) => set(key, e.target.value)}
              placeholder={placeholder}
              required={required}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-violet-500"
            />
          </div>
        ))}

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Description</label>
          <textarea
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            rows={4}
            required
            placeholder="Full raffle description, terms, and mechanics..."
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-violet-500 resize-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">Ticket Price (₱)</label>
            <input
              type="number"
              min={1}
              value={form.ticketPrice}
              onChange={(e) => set('ticketPrice', Number(e.target.value))}
              required
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-violet-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">Max Tickets</label>
            <input
              type="number"
              min={10}
              value={form.maxTickets}
              onChange={(e) => set('maxTickets', Number(e.target.value))}
              required
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-violet-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Draw Date</label>
          <input
            type="datetime-local"
            value={form.drawDate}
            onChange={(e) => set('drawDate', e.target.value)}
            required
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-violet-500"
          />
        </div>

        {/* Fee preview */}
        {form.ticketPrice > 0 && form.maxTickets > 0 && (
          <div className="p-4 rounded-xl bg-violet-500/10 border border-violet-500/20 text-sm space-y-1">
            <p className="text-violet-300 font-semibold">Revenue Estimate (if fully sold)</p>
            <p className="text-gray-400">Gross: <span className="text-white">₱{(form.ticketPrice * form.maxTickets).toLocaleString()}</span></p>
            <p className="text-gray-400">Platform fee (1%): <span className="text-white">₱{(form.ticketPrice * form.maxTickets * 0.01).toLocaleString()}</span></p>
            <p className="text-gray-400">Your net (est.): <span className="text-emerald-400 font-semibold">₱{(form.ticketPrice * form.maxTickets * 0.99).toLocaleString()}</span></p>
          </div>
        )}

        {error && <p className="text-red-400 text-sm">{error}</p>}

        <button type="submit" disabled={loading} className="w-full flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors text-sm">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Raffle (Save as Draft)'}
        </button>
      </form>
    </div>
  );
}
