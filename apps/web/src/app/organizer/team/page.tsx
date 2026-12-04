'use client';
import { useEffect, useState } from 'react';
import { orgApi, type OrgMember, type OrgMemberRole } from '@/lib/organizer-api';
import { Loader2, UserPlus, Trash2, Crown, Shield, Eye, DollarSign, Users } from 'lucide-react';

const ROLE_CONFIG: Record<OrgMemberRole, { label: string; icon: React.ElementType; color: string }> = {
  OWNER:   { label: 'Owner',   icon: Crown,       color: 'text-yellow-400' },
  ADMIN:   { label: 'Admin',   icon: Shield,      color: 'text-violet-400' },
  STAFF:   { label: 'Staff',   icon: Users,       color: 'text-blue-400'   },
  FINANCE: { label: 'Finance', icon: DollarSign,  color: 'text-emerald-400'},
  VIEWER:  { label: 'Viewer',  icon: Eye,         color: 'text-gray-400'   },
};

export default function TeamPage() {
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<OrgMemberRole>('STAFF');
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    try {
      setMembers(await orgApi.getMembers());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true); setError('');
    try {
      const member = await orgApi.addMember({ email: inviteEmail, role: inviteRole });
      setMembers((p) => [...p, member]);
      setInviteEmail(''); setShowInvite(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to invite member');
    } finally {
      setInviting(false);
    }
  }

  async function handleRemove(userId: string) {
    if (!confirm('Remove this team member?')) return;
    await orgApi.removeMember(userId).catch(() => {});
    setMembers((p) => p.filter((m) => m.userId !== userId));
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-violet-500 animate-spin" /></div>;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Team Members</h1>
          <p className="text-gray-400 text-sm mt-1">{members.length} member{members.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={() => setShowInvite(true)} className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white font-semibold px-4 py-2.5 rounded-xl transition-colors text-sm">
          <UserPlus className="w-4 h-4" /> Invite Member
        </button>
      </div>

      {/* Invite form */}
      {showInvite && (
        <form onSubmit={handleInvite} className="bg-gray-900 rounded-2xl p-5 border border-violet-500/30 space-y-4">
          <h3 className="text-sm font-semibold text-white">Invite a team member</h3>
          <div className="flex gap-3">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              required
              placeholder="colleague@example.com"
              className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-violet-500"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as OrgMemberRole)}
              className="bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-violet-500"
            >
              {(Object.keys(ROLE_CONFIG) as OrgMemberRole[]).filter((r) => r !== 'OWNER').map((r) => (
                <option key={r} value={r}>{ROLE_CONFIG[r].label}</option>
              ))}
            </select>
          </div>
          {error && <p className="text-red-400 text-xs">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setShowInvite(false)} className="px-4 py-2 rounded-xl bg-gray-800 text-gray-300 text-sm hover:text-white transition-colors">Cancel</button>
            <button type="submit" disabled={inviting} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-sm font-medium transition-colors">
              {inviting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null} Send Invite
            </button>
          </div>
        </form>
      )}

      {/* Members list */}
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {members.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No team members yet.</div>
        ) : (
          <div className="divide-y divide-gray-800">
            {members.map((m) => {
              const cfg = ROLE_CONFIG[m.role] ?? ROLE_CONFIG.VIEWER;
              const Icon = cfg.icon;
              return (
                <div key={m.id} className="flex items-center gap-4 px-5 py-4">
                  <div className="w-9 h-9 rounded-full bg-gray-700 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                    {m.user.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">{m.user.name}</p>
                    <p className="text-xs text-gray-500 truncate">{m.user.email}</p>
                  </div>
                  <div className={`flex items-center gap-1.5 text-xs font-medium ${cfg.color}`}>
                    <Icon className="w-3.5 h-3.5" /> {cfg.label}
                  </div>
                  {m.role !== 'OWNER' && (
                    <button onClick={() => handleRemove(m.userId)} className="p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Role descriptions */}
      <div className="bg-gray-900 rounded-2xl p-5 border border-gray-800">
        <h3 className="text-sm font-semibold text-gray-300 mb-4">Role Permissions</h3>
        <div className="space-y-3">
          {(Object.entries(ROLE_CONFIG) as [OrgMemberRole, typeof ROLE_CONFIG[OrgMemberRole]][]).map(([role, cfg]) => {
            const Icon = cfg.icon;
            const desc: Record<OrgMemberRole, string> = {
              OWNER:   'Full access. Can manage all settings, team, and finances.',
              ADMIN:   'Can manage raffles, team members, and view finances.',
              STAFF:   'Can manage raffles and view orders and tickets.',
              FINANCE: 'Can view finances and request settlements.',
              VIEWER:  'Read-only access to all sections.',
            };
            return (
              <div key={role} className="flex items-start gap-3">
                <Icon className={`w-4 h-4 ${cfg.color} mt-0.5 flex-shrink-0`} />
                <div>
                  <span className={`text-xs font-semibold ${cfg.color}`}>{cfg.label}</span>
                  <span className="text-xs text-gray-500 ml-2">{desc[role]}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
