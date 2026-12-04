import Link from 'next/link';
import { Award } from 'lucide-react';

export default function WinnersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Winners</h1>
        <p className="text-gray-400 text-sm mt-1">Winners from all your completed raffles.</p>
      </div>
      <div className="flex flex-col items-center py-16 bg-gray-900 rounded-2xl border border-gray-800 text-gray-500">
        <Award className="w-10 h-10 mb-3 text-gray-700" />
        <p className="text-sm mb-4">No completed draws yet.</p>
        <Link href="/organizer/draw-arena" className="text-sm text-violet-400 hover:text-violet-300 transition-colors">
          Go to Draw Arena →
        </Link>
      </div>
    </div>
  );
}
