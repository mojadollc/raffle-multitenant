'use client';
import { useEffect, useState } from 'react';
import { orgApi, type OrgCustomer } from '@/lib/organizer-api';
import { Loader2, Users } from 'lucide-react';

export default function CustomersPage() {
  const [customers, setCustomers] = useState<OrgCustomer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    orgApi.getMyCustomers().then(setCustomers).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-violet-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">My Customers</h1>
        <p className="text-gray-400 text-sm mt-1">{customers.length} unique buyers across all your raffles.</p>
      </div>

      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {customers.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-gray-500">
            <Users className="w-10 h-10 mb-3 text-gray-700" />
            <p className="text-sm">No customers yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-800">
            {customers.map((c) => (
              <div key={c.userId} className="flex items-center gap-4 px-5 py-4">
                <div className="w-9 h-9 rounded-full bg-gray-700 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                  {c.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{c.name}</p>
                  <p className="text-xs text-gray-500 truncate">{c.email}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-semibold text-white">{c.ticketCount} tickets</p>
                  <p className="text-xs text-gray-500">₱{(c.totalSpentCents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
