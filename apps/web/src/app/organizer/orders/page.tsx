'use client';
import { useEffect, useState } from 'react';
import { orgApi, type OrgOrder } from '@/lib/organizer-api';
import { Loader2 } from 'lucide-react';

const STATUS_COLOR: Record<string, string> = {
  PENDING:   'bg-amber-500/20 text-amber-400',
  PAID:      'bg-emerald-500/20 text-emerald-400',
  FAILED:    'bg-red-500/20 text-red-400',
  REFUNDED:  'bg-blue-500/20 text-blue-400',
  CANCELLED: 'bg-gray-700 text-gray-300',
};

function fmt(cents: number) {
  return '₱' + (cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 });
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrgOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    orgApi.getMyOrders().then(setOrders).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-violet-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">My Orders</h1>
        <p className="text-gray-400 text-sm mt-1">{orders.length} orders</p>
      </div>

      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {orders.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No orders yet.</div>
        ) : (
          <div className="divide-y divide-gray-800">
            {orders.map((o) => (
              <div key={o.id} className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{o.raffle.title}</p>
                  <p className="text-xs text-gray-500 truncate">{o.user.name} · {new Date(o.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="text-right flex-shrink-0 space-y-0.5">
                  <p className="text-sm font-semibold text-white">{fmt(o.amountCents)}</p>
                  <p className="text-xs text-gray-500">Net: {fmt(o.organizerNetCents)}</p>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full flex-shrink-0 ${STATUS_COLOR[o.status] ?? 'bg-gray-700 text-gray-300'}`}>
                  {o.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
