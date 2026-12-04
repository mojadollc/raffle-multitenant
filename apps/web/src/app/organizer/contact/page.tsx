'use client';
import { useState } from 'react';
import { MessageSquare, Loader2, CheckCircle2 } from 'lucide-react';

export default function ContactPage() {
  const [form, setForm] = useState({ subject: '', message: '' });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    // Placeholder — wire to support ticket API when available
    await new Promise((r) => setTimeout(r, 1000));
    setSent(true);
    setSending(false);
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Contact Support</h1>
        <p className="text-gray-400 text-sm mt-1">We typically respond within 1 business day.</p>
      </div>

      {sent ? (
        <div className="flex flex-col items-center py-16 bg-gray-900 rounded-2xl border border-gray-800">
          <CheckCircle2 className="w-12 h-12 text-emerald-400 mb-4" />
          <p className="text-white font-semibold mb-2">Message sent!</p>
          <p className="text-gray-400 text-sm">We'll get back to you within 1 business day.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-gray-900 rounded-2xl p-6 border border-gray-800 space-y-5">
          <div className="flex items-center gap-2 mb-2">
            <MessageSquare className="w-4 h-4 text-violet-400" />
            <h3 className="text-sm font-semibold text-white">Send a Message</h3>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">Subject</label>
            <input
              value={form.subject}
              onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
              required
              placeholder="e.g. Question about verification"
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">Message</label>
            <textarea
              value={form.message}
              onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
              required
              rows={5}
              placeholder="Describe your issue or question in detail..."
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-violet-500 resize-none"
            />
          </div>

          <button type="submit" disabled={sending} className="w-full flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors text-sm">
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Send Message'}
          </button>
        </form>
      )}
    </div>
  );
}
