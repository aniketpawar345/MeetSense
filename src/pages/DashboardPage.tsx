import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  MoreVertical, 
  Calendar, 
  Clock, 
  ArrowUpRight,
  PlayCircle,
  FileText,
  Bot,
  Video,
  ExternalLink,
  CheckCircle2,
  Loader2
} from 'lucide-react';
import { Button, Card, Input } from '../components/ui';
import { Meeting } from '../types';
import { useNavigate } from 'react-router-dom';
import { cn } from '../utils/utils';

export const DashboardPage: React.FC = () => {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [botUrl, setBotUrl] = useState('');
  const [isInviting, setIsInviting] = useState(false);
  const [botMessage, setBotMessage] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchMeetings = async () => {
      try {
        const res = await fetch('/api/meetings');
        if (res.ok) {
          const data = await res.json();
          setMeetings(data);
        } else {
          const storedMeetings = JSON.parse(localStorage.getItem('meet_sense_meetings') || '[]');
          setMeetings(storedMeetings);
        }
      } catch (err) {
        const storedMeetings = JSON.parse(localStorage.getItem('meet_sense_meetings') || '[]');
        setMeetings(storedMeetings);
      }
    };
    fetchMeetings();
  }, []);

  const handleInviteBot = async () => {
    if (!botUrl.trim()) return;
    setIsInviting(true);
    setBotMessage(null);

    try {
      const platform = botUrl.includes('zoom.us') ? 'Zoom' : 
                       botUrl.includes('meet.google.com') ? 'Google Meet' : 
                       botUrl.includes('teams.microsoft.com') ? 'Microsoft Teams' : 'Meeting';
      
      const res = await fetch('/api/bot/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meetingUrl: botUrl, platform })
      });
      
      const data = await res.json();
      setBotMessage(data.message);
      setBotUrl('');
      
      // Simulate a new meeting appearing after a delay
      setTimeout(() => {
        const newMeeting: Meeting = {
          id: `ext_${Math.random().toString(36).substr(2, 9)}`,
          title: `${platform} Sync - ${new Date().toLocaleDateString()}`,
          date: new Date().toLocaleDateString(),
          duration: 'Pending',
          status: 'processing',
          transcript: [],
          actionItems: []
        };
        const updated = [newMeeting, ...meetings];
        setMeetings(updated);
        localStorage.setItem('meet_sense_meetings', JSON.stringify(updated));
      }, 3000);

    } catch (err) {
      console.error(err);
    } finally {
      setIsInviting(false);
    }
  };

  const filteredMeetings = meetings.filter(m => 
    m.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-500">Welcome back, {JSON.parse(localStorage.getItem('meet_sense_user') || '{}').name || 'User'}! Here's your meeting intelligence.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-bold uppercase tracking-wider border border-emerald-100 animate-pulse">
            <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full mr-2" />
            Live Sync Active
          </div>
          <Button onClick={() => navigate('/recorder')} className="shadow-lg shadow-indigo-200">
            <Plus size={18} className="mr-2" />
            New Meeting
          </Button>
        </div>
      </div>

      {/* Bot Invite Section */}
      <Card className="p-6 bg-indigo-600 text-white border-none shadow-xl shadow-indigo-200 overflow-hidden relative">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Bot size={24} className="text-indigo-200" />
              <h2 className="text-xl font-bold">Invite MeetSense Bot</h2>
            </div>
            <p className="text-indigo-100 text-sm max-w-md">
              Paste a Zoom, Google Meet, or Teams link. Our AI bot will join as a participant to record and analyze the meeting for you.
            </p>
          </div>
          <div className="flex-1 max-w-lg">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Video className="absolute left-3 top-1/2 -translate-y-1/2 text-indigo-400" size={18} />
                <Input 
                  placeholder="Paste meeting link here..." 
                  className="pl-10 bg-white/10 border-white/20 text-white placeholder:text-indigo-300 focus:bg-white/20 h-12"
                  value={botUrl}
                  onChange={(e) => setBotUrl(e.target.value)}
                />
              </div>
              <Button 
                onClick={handleInviteBot} 
                className="bg-white text-indigo-600 hover:bg-indigo-50 h-12 px-6 font-bold"
                disabled={isInviting || !botUrl.trim()}
              >
                {isInviting ? <Loader2 className="animate-spin" size={20} /> : 'Invite Bot'}
              </Button>
            </div>
            {botMessage && (
              <div className="mt-3 flex items-center gap-2 text-xs font-medium text-emerald-300 animate-in fade-in slide-in-from-top-1">
                <CheckCircle2 size={14} />
                {botMessage}
              </div>
            )}
          </div>
        </div>
        {/* Decorative elements */}
        <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute -left-8 -top-8 w-32 h-32 bg-indigo-400/20 rounded-full blur-3xl" />
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard title="Total Meetings" value={meetings.length.toString()} trend="+12% from last month" />
        <StatCard title="Hours Recorded" value="24.5" trend="+5.2h this week" />
        <StatCard title="Action Items" value="18" trend="4 pending" />
      </div>

      {/* Meetings List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Recent Meetings</h2>
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <Input 
              placeholder="Search meetings..." 
              className="pl-10 h-9" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {filteredMeetings.length === 0 ? (
          <Card className="p-12 text-center">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
              <Calendar size={32} />
            </div>
            <h3 className="text-lg font-medium text-slate-900 mb-1">No meetings found</h3>
            <p className="text-slate-500 text-sm mb-6">Start your first meeting or invite the bot to see it here.</p>
            <Button variant="outline" onClick={() => navigate('/recorder')}>
              Record a meeting
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filteredMeetings.map((meeting) => (
              <Card key={meeting.id} className="p-4 hover:border-indigo-200 transition-all hover:shadow-md cursor-pointer group" onClick={() => navigate(`/summary/${meeting.id}`)}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "w-12 h-12 rounded-xl flex items-center justify-center transition-colors",
                      meeting.status === 'processing' ? "bg-indigo-50 text-indigo-600 animate-pulse" : "bg-slate-50 text-slate-600 group-hover:bg-indigo-50 group-hover:text-indigo-600"
                    )}>
                      {meeting.id.startsWith('ext_') ? <Bot size={24} /> : <FileText size={24} />}
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{meeting.title}</h4>
                      <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                        <span className="flex items-center gap-1"><Calendar size={12} /> {meeting.date}</span>
                        <span className="flex items-center gap-1"><Clock size={12} /> {meeting.duration}</span>
                        <span className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider",
                          meeting.status === 'completed' ? "bg-emerald-50 text-emerald-700" : "bg-indigo-50 text-indigo-700"
                        )}>
                          {meeting.status}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {meeting.status === 'processing' && (
                      <span className="text-[10px] font-bold text-indigo-600 animate-pulse uppercase tracking-widest">AI Analyzing...</span>
                    )}
                    <Button variant="ghost" size="icon" className="group-hover:bg-indigo-50 group-hover:text-indigo-600">
                      <ArrowUpRight size={18} />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const StatCard: React.FC<{ title: string; value: string; trend: string }> = ({ title, value, trend }) => (
  <Card className="p-6 hover:shadow-lg transition-shadow border-slate-100">
    <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
    <div className="flex items-end justify-between">
      <h3 className="text-3xl font-bold text-slate-900">{value}</h3>
      <span className="text-xs font-medium text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg">{trend}</span>
    </div>
  </Card>
);
