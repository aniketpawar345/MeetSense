import React, { useState } from 'react';
import { 
  User, 
  Bell, 
  Lock, 
  CreditCard, 
  Globe, 
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Button, Card, Input } from '../components/ui';
import { useAuth } from '../AuthContext';
import { cn } from '../utils/utils';

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    setIsSaving(false);
    setFeedback('Profile updated successfully');
    setTimeout(() => setFeedback(null), 3000);
  };

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-slate-500 text-sm">Manage your account preferences and subscription.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        {/* Sidebar Nav */}
        <div className="md:col-span-1 space-y-1">
          <SettingsNavItem icon={<User size={18} />} label="Profile" active />
          <SettingsNavItem icon={<Bell size={18} />} label="Notifications" />
          <SettingsNavItem icon={<Lock size={18} />} label="Security" />
          <SettingsNavItem icon={<CreditCard size={18} />} label="Billing" />
          <SettingsNavItem icon={<Globe size={18} />} label="Language" />
        </div>

        {/* Content */}
        <div className="md:col-span-3 space-y-6">
          <Card className="p-6">
            <h3 className="text-lg font-bold text-slate-900 mb-6">Profile Information</h3>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex items-center gap-6 mb-6">
                <div className="w-20 h-20 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 text-2xl font-bold">
                  {user?.name.charAt(0)}
                </div>
                <Button variant="outline" size="sm">Change Avatar</Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input 
                  label="Full Name" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)} 
                />
                <Input 
                  label="Email Address" 
                  type="email" 
                  value={email} 
                  onChange={(e) => setEmail(e.target.value)} 
                />
              </div>
              <div className="flex items-center justify-between pt-4">
                {feedback && (
                  <p className="text-sm text-green-600 flex items-center gap-1">
                    <CheckCircle2 size={16} /> {feedback}
                  </p>
                )}
                <div />
                <Button type="submit" isLoading={isSaving}>Save Changes</Button>
              </div>
            </form>
          </Card>

          <Card className="p-6 border-red-100">
            <h3 className="text-lg font-bold text-red-600 mb-2">Danger Zone</h3>
            <p className="text-sm text-slate-500 mb-6">
              Permanently delete your account and all associated data. This action cannot be undone.
            </p>
            <Button variant="danger" size="sm">Delete Account</Button>
          </Card>
        </div>
      </div>
    </div>
  );
};

const SettingsNavItem: React.FC<{ icon: React.ReactNode; label: string; active?: boolean }> = ({ icon, label, active }) => (
  <button className={cn(
    "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
    active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
  )}>
    {icon}
    {label}
  </button>
);
