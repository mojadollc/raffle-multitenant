import { Bell } from 'lucide-react';

export default function SystemNotificationsPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">System Notifications</h1>
        <p className="text-gray-400 text-sm mt-1">Platform-wide notification configuration.</p>
      </div>
      <div className="flex flex-col items-center py-16 bg-gray-900 rounded-2xl border border-gray-800 text-gray-500">
        <Bell className="w-10 h-10 mb-3 text-gray-700" />
        <p className="text-sm">Notification templates and delivery settings.</p>
        <p className="text-xs text-gray-600 mt-2">Coming in a future phase.</p>
      </div>
    </div>
  );
}
