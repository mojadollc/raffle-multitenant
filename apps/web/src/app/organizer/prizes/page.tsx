import Link from 'next/link';
import { Trophy } from 'lucide-react';

export default function PrizesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">My Prizes</h1>
        <p className="text-gray-400 text-sm mt-1">Prizes are configured per raffle. Go to a raffle to manage its prizes.</p>
      </div>
      <div className="flex flex-col items-center py-16 bg-gray-900 rounded-2xl border border-gray-800 text-gray-500">
        <Trophy className="w-10 h-10 mb-3 text-gray-700" />
        <p className="text-sm mb-4">Prizes are defined when creating or editing a raffle.</p>
        <Link href="/organizer/raffles" className="text-sm text-violet-400 hover:text-violet-300 transition-colors">
          Go to My Raffles →
        </Link>
      </div>
    </div>
  );
}
