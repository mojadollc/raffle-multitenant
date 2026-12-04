'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { use } from 'react';
import { ArrowLeft, ShieldCheck, Hash, Search, XCircle, Loader2, CheckCircle2, Download, Trophy } from 'lucide-react';
import { authApi, type DrawSnapshot, type PublicDrawResult } from '@/lib/auth/api';
import { formatDate } from '@/lib/utils';

export default function RaffleDrawPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: raffleId } = use(params);

  const [loading, setLoading]           = useState(true);
  const [snapshot, setSnapshot]         = useState<DrawSnapshot | null>(null);
  const [result, setResult]             = useState<PublicDrawResult | null>(null);
  const [error, setError]               = useState<string | null>(null);
  const [hashInput, setHashInput]       = useState('');
  const [verifyResult, setVerifyResult] = useState<{ match: boolean } | null>(null);
  const [verifying, setVerifying]       = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const ev = await authApi.getDrawEventByRaffle(raffleId);
        const snap = ev.snapshots?.[0] ?? null;
        setSnapshot(snap ?? null);
        if (!snap) { setError('No snapshot recorded yet — the pre-draw snapshot has not been taken.'); return; }
        try { setResult(await authApi.getPublicResult(raffleId)); } catch { /* not yet published */ }
      } catch {
        setError('No draw event found for this raffle.');
      } finally {
        setLoading(false);
      }
    })();
  }, [raffleId]);

  async function verify() {
    if (!snapshot || !hashInput.trim()) return;
    setVerifying(true);
    try {
      const res = await authApi.verifySnapshot(snapshot.id, hashInput.trim());
      setVerifyResult(res);
    } catch { setVerifyResult({ match: false }); }
    finally { setVerifying(false); }
  }

  async function downloadTicketList() {
    if (!snapshot) return;
    const res = await authApi.getSnapshotTickets(snapshot.id);
    const blob = new Blob([res.ticketIds.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bys-snapshot-${snapshot.id.slice(0, 8)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="pt-[var(--nav-height)] min-h-screen bg-dark-900">
      <div className="max-w-2xl mx-auto px-4 py-12 space-y-8">

        <Link href={`/raffles/${raffleId}`} className="inline-flex items-center gap-2 text-dark-300 hover:text-white text-sm transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Raffle
        </Link>

        {/* Header */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-8 h-8 text-brand-500" />
          </div>
          <h1 className="text-3xl font-black text-white">Draw Verification</h1>
          <p className="text-dark-100 text-sm leading-relaxed max-w-md mx-auto">
            Verify that the ticket pool was not altered before this draw. Download the ticket list and re-hash it independently to confirm the recorded SHA-256 hash.
          </p>
        </div>

        {loading && (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 text-brand-500 animate-spin" />
          </div>
        )}

        {error && !loading && (
          <div className="card p-6 text-center space-y-3">
            <XCircle className="w-10 h-10 text-dark-400 mx-auto" />
            <p className="text-dark-200 text-sm">{error}</p>
            <Link href={`/raffles/${raffleId}`} className="text-brand-400 hover:text-brand-300 text-sm transition-colors">
              ← Back to raffle
            </Link>
          </div>
        )}

        {snapshot && !loading && (
          <div className="card p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Hash className="w-5 h-5 text-brand-400" />
              <h2 className="text-white font-bold">Pre-Draw Snapshot</h2>
              {result?.verificationStatus === 'VERIFIED' && (
                <span className="ml-auto flex items-center gap-1 text-xs text-emerald-400 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" /> Verified
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              {[
                { label: 'Tickets in pool', value: snapshot.ticketCount },
                { label: 'Participants',    value: snapshot.participantCount },
                { label: 'Snapshot taken',  value: formatDate(snapshot.createdAt) },
              ].map(({ label, value }) => (
                <div key={label} className="bg-dark-700 rounded-lg p-3">
                  <p className="text-dark-300 mb-1">{label}</p>
                  <p className="text-white font-bold">{value}</p>
                </div>
              ))}
            </div>

            <div>
              <p className="text-dark-300 text-xs mb-1.5">Recorded SHA-256 hash</p>
              <p className="font-mono text-[11px] text-brand-300 break-all bg-dark-700 rounded-lg px-3 py-2.5 select-all leading-relaxed">
                {snapshot.ticketPoolHash}
              </p>
            </div>

            <div className="flex items-center justify-between">
              <p className="text-dark-300 text-xs">Download ticket list to re-hash independently:</p>
              <button
                onClick={downloadTicketList}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-dark-700 hover:bg-dark-600 border border-dark-500 text-white rounded-lg transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> ticket-list.txt
              </button>
            </div>

            {/* Draw result */}
            {result && (
              <div className="border border-brand-500/20 bg-brand-500/5 rounded-xl p-4 space-y-2 text-sm">
                <div className="flex items-center gap-2 mb-3">
                  <Trophy className="w-4 h-4 text-yellow-400" />
                  <span className="text-white font-bold text-sm">Draw Result</span>
                </div>
                {([
                  ['Winner',         result.winnerName],
                  ['Winning Ticket', `#${result.winningTicketNumber}`],
                  ['Drawn At',       formatDate(result.drawnAt)],
                  ['Auth Ref',       result.mechanicRef ?? '—'],
                ] as [string, string][]).map(([label, value]) => (
                  <div key={label} className="flex justify-between py-1 border-b border-dark-600 last:border-0">
                    <span className="text-dark-300">{label}</span>
                    <span className="text-white font-medium">{value}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Hash verifier */}
            <div className="space-y-2">
              <p className="text-dark-200 text-xs">Paste a SHA-256 hash to verify it matches the recorded pool:</p>
              <div className="flex gap-2">
                <input
                  value={hashInput}
                  onChange={(e) => { setHashInput(e.target.value); setVerifyResult(null); }}
                  onKeyDown={(e) => e.key === 'Enter' && verify()}
                  placeholder="Paste SHA-256 hash…"
                  className="flex-1 bg-dark-700 border border-dark-500 rounded-lg px-3 py-2 text-xs text-white font-mono placeholder-dark-400 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
                <button
                  onClick={verify}
                  disabled={verifying || !hashInput.trim()}
                  className="px-3 py-2 text-xs font-semibold bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white rounded-lg transition-colors flex items-center gap-1.5"
                >
                  {verifying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  Verify
                </button>
              </div>
              {verifyResult && (
                <div className={`flex items-center gap-2 text-xs font-semibold px-3 py-2 rounded-lg ${
                  verifyResult.match
                    ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
                    : 'bg-red-500/10 border border-red-500/20 text-red-400'
                }`}>
                  {verifyResult.match
                    ? <><ShieldCheck className="w-3.5 h-3.5" /> Hash matches — ticket pool is unmodified</>
                    : <><XCircle className="w-3.5 h-3.5" /> Hash does not match</>}
                </div>
              )}
            </div>
          </div>
        )}

        {/* How it works */}
        <div className="card p-5 space-y-3">
          <h3 className="text-white text-sm font-bold">How to verify independently</h3>
          <ol className="space-y-2">
            {[
              'Click "ticket-list.txt" above to download the exact ticket IDs in the snapshot.',
              'Hash the file using any SHA-256 tool (e.g. sha256sum on Linux/macOS, or an online tool).',
              'Paste your computed hash into the field above — it must match exactly.',
              'Confirm the winning ticket number appears in the verified list.',
            ].map((step, i) => (
              <li key={i} className="flex gap-3 text-xs text-dark-100">
                <span className="text-brand-500 font-black w-4 flex-shrink-0">{i + 1}.</span>
                {step}
              </li>
            ))}
          </ol>
        </div>

        <div className="flex items-center justify-between text-sm">
          <Link href={`/raffles/${raffleId}/winners`} className="text-brand-400 hover:text-brand-300 transition-colors">
            View winners →
          </Link>
          <Link href="/arena/verify" className="text-dark-400 hover:text-white transition-colors">
            Full verification tool
          </Link>
        </div>
      </div>
    </div>
  );
}
