'use client';
import { useEffect, useState } from 'react';
import { adminApi, type AdminOrder } from '@/lib/auth/admin-api';
import { Loader2, RotateCcw } from 'lucide-react';

function fmt(cents: number) { return '₱' + (cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 }); }

export default function RefundsPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.listOrders('REFUNDED').then(setOrders).catch(() => {}).finally(() => setLoading(false));
  }, []);

  async function refund(id: string) {
    const reason = prompt('Refund reason:');
    if (!reason) return;
    await adminApi.adminRefund(id, reason).catch(() => {});
    setOrders((p) => p.map((o) => o.id === id ? { ...o, status: 'REFUNDED' } : o));
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Refunds & Disputes</h1>
        <p className="text-gray-400 text-sm mt-1">{orders.length} refunded orders</p>
      </div>
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {orders.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-gray-500">
            <RotateCcw className="w-10 h-10 mb-3 text-gray-700" />
            <p className="text-sm">No refunded orders.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-800">
            {orders.map((o) => (
              <div key={o.id} className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white">{fmt(o.amountCents)}</p>
                  <p className="text-xs text-gray-500 truncate">{o.user?.name ?? '—'} · {o.raffle?.title ?? '—'}</p>
                  <p className="text-xs text-gray-600">{new Date(o.createdAt).toLocaleDateString()}</p>
                </div>
                <span className="text-xs font-semibold text-violet-400">REFUNDED</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
