import Link from 'next/link';
import { CalendarDays } from 'lucide-react';

export default function DrawCalendarPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Draw Calendar</h1>
        <p className="text-gray-400 text-sm mt-1">Upcoming draw events for your raffles.</p>
      </div>
      <div className="flex flex-col items-center py-16 bg-gray-900 rounded-2xl border border-gray-800 text-gray-500">
        <CalendarDays className="w-10 h-10 mb-3 text-gray-700" />
        <p className="text-sm mb-4">No upcoming draws scheduled.</p>
        <Link href="/organizer/raffles" className="text-sm text-violet-400 hover:text-violet-300 transition-colors">
          Manage Raffles →
        </Link>
      </div>
    </div>
  );
}
