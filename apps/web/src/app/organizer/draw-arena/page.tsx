import Link from 'next/link';
import { Radio } from 'lucide-react';

export default function OrgDrawArenaPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Draw Arena</h1>
        <p className="text-gray-400 text-sm mt-1">Manage and run live draw events for your raffles.</p>
      </div>
      <div className="flex flex-col items-center py-16 bg-gray-900 rounded-2xl border border-gray-800 text-gray-500">
        <Radio className="w-10 h-10 mb-3 text-gray-700" />
        <p className="text-sm mb-2">Select a raffle to access its draw arena.</p>
        <p className="text-xs text-gray-600 mb-6">Draw events are created and managed per raffle.</p>
        <div className="flex gap-3">
          <Link href="/organizer/raffles" className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors">
            My Raffles
          </Link>
          <Link href="/arena" className="px-4 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm font-medium transition-colors">
            Public Arena
          </Link>
        </div>
      </div>
    </div>
  );
}
