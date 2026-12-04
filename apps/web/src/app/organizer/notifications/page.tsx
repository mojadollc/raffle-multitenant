'use client';
import { useState } from 'react';
import { Bell } from 'lucide-react';

const PREFS = [
  { key: 'ticketSold',       label: 'Ticket Sold',           desc: 'When a customer purchases a ticket for your raffle.' },
  { key: 'raffleApproved',   label: 'Raffle Approved',       desc: 'When compliance approves your raffle submission.' },
  { key: 'raffleRejected',   label: 'Raffle Rejected',       desc: 'When compliance rejects your raffle submission.' },
  { key: 'settlementUpdate', label: 'Settlement Update',     desc: 'When your settlement request status changes.' },
  { key: 'drawReminder',     label: 'Draw Reminder',         desc: '24 hours before a scheduled draw event.' },
  { key: 'verificationUpdate', label: 'Verification Update', desc: 'When your verification status changes.' },
];

export default function NotificationsPage() {
  const [prefs, setPrefs] = useState<Record<string, boolean>>(
    Object.fromEntries(PREFS.map((p) => [p.key, true]))
  );

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Notification Preferences</h1>
        <p className="text-gray-400 text-sm mt-1">Choose which events trigger notifications.</p>
      </div>

      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-800 flex items-center gap-2">
          <Bell className="w-4 h-4 text-violet-400" />
          <h3 className="text-sm font-semibold text-white">Email & In-App Notifications</h3>
        </div>
        <div className="divide-y divide-gray-800">
          {PREFS.map(({ key, label, desc }) => (
            <label key={key} className="flex items-center gap-4 px-5 py-4 cursor-pointer hover:bg-gray-800/50 transition-colors">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white">{label}</p>
                <p className="text-xs text-gray-500">{desc}</p>
              </div>
              <button
                role="switch"
                aria-checked={prefs[key]}
                onClick={() => setPrefs((p) => ({ ...p, [key]: !p[key] }))}
                className={`relative w-10 h-6 rounded-full transition-colors flex-shrink-0 ${prefs[key] ? 'bg-violet-600' : 'bg-gray-700'}`}
              >
                <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${prefs[key] ? 'translate-x-5' : 'translate-x-1'}`} />
              </button>
            </label>
          ))}
        </div>
      </div>

      <p className="text-xs text-gray-600">Notification preferences are saved automatically.</p>
    </div>
  );
}
