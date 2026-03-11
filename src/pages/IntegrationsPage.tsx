import React, { useState } from 'react';
import { 
  Share2, 
  CheckCircle2, 
  ExternalLink,
  AlertCircle,
  Zap
} from 'lucide-react';
import { Button, Card } from '../components/ui';

export const IntegrationsPage: React.FC = () => {
  const [integrations, setIntegrations] = useState([
    { 
      id: 'slack', 
      name: 'Slack', 
      connected: false, 
      description: 'Send meeting summaries and action items directly to Slack channels.',
      icon: 'https://cdn-icons-png.flaticon.com/512/2111/2111615.png'
    },
    { 
      id: 'notion', 
      name: 'Notion', 
      connected: false, 
      description: 'Sync meeting notes and transcripts to your Notion workspace.',
      icon: 'https://cdn-icons-png.flaticon.com/512/5968/5968914.png'
    },
    { 
      id: 'google-cal', 
      name: 'Google Calendar', 
      connected: false, 
      description: 'Automatically record scheduled meetings from your calendar.',
      icon: 'https://cdn-icons-png.flaticon.com/512/2965/2965302.png'
    },
    { 
      id: 'zoom', 
      name: 'Zoom', 
      connected: false, 
      description: 'Direct integration with Zoom for seamless recording.',
      icon: 'https://cdn-icons-png.flaticon.com/512/4406/4406234.png'
    }
  ]);

  const [isLoading, setIsLoading] = useState<string | null>(null);

  const handleConnect = async (id: string) => {
    setIsLoading(id);
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    setIntegrations(prev => prev.map(int => 
      int.id === id ? { ...int, connected: !int.connected } : int
    ));
    setIsLoading(null);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Integrations</h1>
        <p className="text-slate-500 text-sm">Connect MeetSense AI with your favorite tools.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {integrations.map((int) => (
          <Card key={int.id} className="p-6">
            <div className="flex items-start justify-between mb-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl border border-slate-100 flex items-center justify-center bg-white shadow-sm">
                  <img src={int.icon} alt={int.name} className="w-8 h-8" referrerPolicy="no-referrer" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{int.name}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    {int.connected ? (
                      <span className="flex items-center gap-1 text-[10px] font-bold text-green-600 uppercase tracking-wider">
                        <CheckCircle2 size={10} /> Connected
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Not connected</span>
                    )}
                  </div>
                </div>
              </div>
              <Button 
                variant={int.connected ? "outline" : "primary"} 
                size="sm"
                onClick={() => handleConnect(int.id)}
                isLoading={isLoading === int.id}
              >
                {int.connected ? "Disconnect" : "Connect"}
              </Button>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              {int.description}
            </p>
            <div className="pt-4 border-t border-slate-50 flex items-center justify-between">
              <button className="text-xs font-medium text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
                View documentation <ExternalLink size={12} />
              </button>
              {int.connected && (
                <button className="text-xs font-medium text-slate-500 hover:text-slate-700">
                  Settings
                </button>
              )}
            </div>
          </Card>
        ))}
      </div>

      {/* Custom Webhook Card */}
      <Card className="p-8 bg-indigo-600 text-white border-none">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-left">
            <h3 className="text-xl font-bold flex items-center justify-center md:justify-start gap-2">
              <Zap size={20} fill="currentColor" />
              Need a custom integration?
            </h3>
            <p className="text-indigo-100 text-sm max-w-md">
              Use our Webhooks and API to connect MeetSense AI to any internal tool or custom workflow.
            </p>
          </div>
          <Button variant="secondary" className="bg-white text-indigo-600 hover:bg-indigo-50 border-none">
            View API Docs
          </Button>
        </div>
      </Card>
    </div>
  );
};
