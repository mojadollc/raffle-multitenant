import Link from 'next/link';
import { HelpCircle, BookOpen, MessageSquare, ExternalLink } from 'lucide-react';

const ARTICLES = [
  { title: 'How to create your first raffle',       href: '#' },
  { title: 'Understanding the 1% platform fee',     href: '#' },
  { title: 'Verification requirements explained',   href: '#' },
  { title: 'How to request a settlement payout',    href: '#' },
  { title: 'Setting up your Draw Arena event',      href: '#' },
  { title: 'Team roles and permissions',            href: '#' },
];

export default function HelpPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Help Center</h1>
        <p className="text-gray-400 text-sm mt-1">Guides and documentation for organizers.</p>
      </div>

      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-800 flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-violet-400" />
          <h3 className="text-sm font-semibold text-white">Popular Articles</h3>
        </div>
        <div className="divide-y divide-gray-800">
          {ARTICLES.map(({ title, href }) => (
            <Link key={title} href={href} className="flex items-center gap-3 px-5 py-3.5 hover:bg-gray-800/50 transition-colors group">
              <HelpCircle className="w-4 h-4 text-gray-600 flex-shrink-0" />
              <span className="text-sm text-gray-300 group-hover:text-white transition-colors flex-1">{title}</span>
              <ExternalLink className="w-3.5 h-3.5 text-gray-600 flex-shrink-0" />
            </Link>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-4 p-5 rounded-xl bg-violet-500/10 border border-violet-500/20">
        <MessageSquare className="w-6 h-6 text-violet-400 flex-shrink-0" />
        <div className="flex-1">
          <p className="text-sm font-semibold text-white">Can't find what you need?</p>
          <p className="text-xs text-gray-400">Our support team is here to help.</p>
        </div>
        <Link href="/organizer/contact" className="text-sm font-semibold text-violet-400 hover:text-violet-300 transition-colors whitespace-nowrap">
          Contact Us →
        </Link>
      </div>
    </div>
  );
}
