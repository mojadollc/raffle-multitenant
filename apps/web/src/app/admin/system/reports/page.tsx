import { BarChart3 } from 'lucide-react';

export default function ReportsPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Reports</h1>
        <p className="text-gray-400 text-sm mt-1">Exportable financial and operational reports.</p>
      </div>
      <div className="flex flex-col items-center py-16 bg-gray-900 rounded-2xl border border-gray-800 text-gray-500">
        <BarChart3 className="w-10 h-10 mb-3 text-gray-700" />
        <p className="text-sm">CSV/PDF export for financial reports.</p>
        <p className="text-xs text-gray-600 mt-2">Coming in a future phase.</p>
      </div>
    </div>
  );
}
