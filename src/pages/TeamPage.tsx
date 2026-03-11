import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Mail, 
  Shield, 
  MoreVertical, 
  Trash2, 
  UserPlus,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Button, Card, Input } from '../components/ui';
import { TeamMember } from '../types';
import { cn } from '../utils/utils';

export const TeamPage: React.FC = () => {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [isInviting, setIsInviting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error', message: string } | null>(null);

  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem('meet_sense_team') || '[]');
    if (stored.length === 0) {
      const initial: TeamMember[] = [
        { id: '1', name: 'Alex Rivera', email: 'alex@company.com', role: 'admin', status: 'active' }
      ];
      setMembers(initial);
      localStorage.setItem('meet_sense_team', JSON.stringify(initial));
    } else {
      setMembers(stored);
    }
  }, []);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;

    setIsInviting(true);
    setFeedback(null);
    
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    const newMember: TeamMember = {
      id: Math.random().toString(36).substr(2, 9),
      name: inviteEmail.split('@')[0],
      email: inviteEmail,
      role: 'member',
      status: 'invited'
    };

    const updated = [...members, newMember];
    setMembers(updated);
    localStorage.setItem('meet_sense_team', JSON.stringify(updated));
    
    setInviteEmail('');
    setIsInviting(false);
    setFeedback({ type: 'success', message: `Invitation sent to ${inviteEmail}` });
    
    setTimeout(() => setFeedback(null), 3000);
  };

  const removeMember = (id: string) => {
    const updated = members.filter(m => m.id !== id);
    setMembers(updated);
    localStorage.setItem('meet_sense_team', JSON.stringify(updated));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Team Management</h1>
          <p className="text-slate-500 text-sm">Manage your team members and their access levels.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Invite Form */}
        <div className="lg:col-span-1">
          <Card className="p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-6">Invite Member</h3>
            <form onSubmit={handleInvite} className="space-y-4">
              <Input 
                label="Email Address" 
                type="email"
                placeholder="colleague@company.com" 
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
              />
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">Role</label>
                <select className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <Button type="submit" className="w-full" isLoading={isInviting}>
                <UserPlus size={18} className="mr-2" /> Send Invite
              </Button>
            </form>

            {feedback && (
              <div className={cn(
                "mt-4 p-3 rounded-lg text-sm flex items-center gap-2",
                feedback.type === 'success' ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
              )}>
                {feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                {feedback.message}
              </div>
            )}
          </Card>
        </div>

        {/* Member List */}
        <div className="lg:col-span-2">
          <Card className="overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Member</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Role</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((member) => (
                  <tr key={member.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-700 font-bold text-xs uppercase">
                          {member.name.charAt(0)}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">{member.name}</p>
                          <p className="text-xs text-slate-500">{member.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-xs font-medium text-slate-600 capitalize">{member.role}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full",
                        member.status === 'active' ? "bg-green-50 text-green-700" : "bg-yellow-50 text-yellow-700"
                      )}>
                        {member.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {member.role !== 'admin' && (
                        <button 
                          onClick={() => removeMember(member.id)}
                          className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      </div>
    </div>
  );
};
