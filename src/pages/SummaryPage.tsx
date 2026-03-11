import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  FileText, 
  MessageSquare, 
  CheckSquare, 
  Share2, 
  Download, 
  MoreVertical,
  ChevronLeft,
  Sparkles,
  Clock,
  Calendar,
  AlertCircle,
  Search,
  Video,
  Send,
  BarChart3,
  GitGraph,
  Smile,
  Frown,
  Meh,
  HelpCircle
} from 'lucide-react';
import { Button, Card, Input } from '../components/ui';
import { Meeting, ActionItem, TranscriptEntry } from '../types';
import { cn } from '../utils/utils';
import { GoogleGenAI, Type } from "@google/genai";
import ReactMarkdown from 'react-markdown';
import mermaid from 'mermaid';

// Initialize mermaid
mermaid.initialize({
  startOnLoad: true,
  theme: 'neutral',
  securityLevel: 'loose',
});

const Mermaid: React.FC<{ chart: string }> = ({ chart }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current && chart) {
      ref.current.removeAttribute('data-processed');
      mermaid.contentLoaded();
      mermaid.render('mermaid-svg-' + Math.random().toString(36).substr(2, 9), chart).then((res) => {
        if (ref.current) ref.current.innerHTML = res.svg;
      });
    }
  }, [chart]);

  return <div ref={ref} className="mermaid flex justify-center p-4 bg-white rounded-xl border border-slate-100" />;
};

export const SummaryPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [activeTab, setActiveTab] = useState<'summary' | 'transcript' | 'action-items' | 'visuals' | 'sentiment'>('summary');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  
  // RAG Chat State
  const [chatQuery, setChatQuery] = useState('');
  const [chatHistory, setChatHistory] = useState<{role: 'user' | 'ai', text: string}[]>([]);
  const [isAsking, setIsAsking] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Visuals State
  const [flowchart, setFlowchart] = useState<string | null>(null);
  const [sentimentData, setSentimentData] = useState<{score: number, label: string, analysis: string} | null>(null);

  useEffect(() => {
    const fetchMeeting = async () => {
      try {
        const res = await fetch(`/api/meetings/${id}`);
        if (res.ok) {
          const data = await res.json();
          setMeeting(data);
          if (data.status === 'processing') {
            generateAISummary(data);
          }
        } else {
          // Fallback to localStorage if API fails
          const meetings = JSON.parse(localStorage.getItem('meet_sense_meetings') || '[]');
          const found = meetings.find((m: Meeting) => m.id === id);
          if (found) {
            setMeeting(found);
            if (found.status === 'processing') {
              generateAISummary(found);
            }
          }
        }
      } catch (err) {
        console.error(err);
      }
    };

    fetchMeeting();

    // Check for recording
    const url = sessionStorage.getItem(`recording_${id}`);
    if (url) setRecordingUrl(url);
  }, [id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory]);

  const handleAskAI = async () => {
    if (!chatQuery.trim() || !meeting) return;
    
    const userMsg = chatQuery;
    setChatQuery('');
    setChatHistory(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsAsking(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const transcriptText = meeting.transcript?.map(t => `${t.speaker}: ${t.text}`).join('\n');
      
      const prompt = `
        You are an AI assistant for MeetSense AI. You have access to the following meeting transcript.
        Answer the user's question based ONLY on the transcript provided. If the answer is not in the transcript, say you don't know.
        
        Transcript:
        ${transcriptText}
        
        User Question: ${userMsg}
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
      });

      setChatHistory(prev => [...prev, { role: 'ai', text: response.text || "I'm sorry, I couldn't process that." }]);
    } catch (err) {
      console.error(err);
      setChatHistory(prev => [...prev, { role: 'ai', text: "Error connecting to AI service." }]);
    } finally {
      setIsAsking(false);
    }
  };

  const generateAISummary = async (currentMeeting: Meeting) => {
    if (!currentMeeting.transcript || currentMeeting.transcript.length === 0) {
      updateMeeting(currentMeeting.id, { status: 'completed', summary: 'No speech detected during meeting.', actionItems: [] });
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const transcriptText = currentMeeting.transcript.map(t => `${t.speaker}: ${t.text}`).join('\n');
      
      const prompt = `
        Analyze the following meeting transcript and provide a comprehensive, professional summary.
        
        Transcript:
        ${transcriptText}

        Please extract:
        1. A high-level executive summary (Meeting Overview).
        2. Key discussion points organized by topic.
        3. All significant decisions made during the meeting.
        4. Action items with specific tasks, assigned owners (if mentioned), and priority levels.
        5. A list of concrete "Next Steps" for the team.
        6. A Mermaid.js flowchart representing the process or workflow discussed (if applicable).
        7. A sentiment analysis of the meeting (overall mood, any conflicts detected, and how they were resolved).

        Format the response as a valid JSON object with this exact structure:
        {
          "summary": "string",
          "discussionPoints": ["string"],
          "decisions": ["string"],
          "actionItems": [{"task": "string", "responsible": "string", "priority": "low|medium|high"}],
          "nextSteps": ["string"],
          "flowchart": "string (mermaid code starting with graph TD or similar)",
          "sentiment": {
            "score": number (0-100),
            "label": "Positive|Neutral|Conflict Detected",
            "analysis": "string"
          }
        }
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              discussionPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
              decisions: { type: Type.ARRAY, items: { type: Type.STRING } },
              actionItems: { 
                type: Type.ARRAY, 
                items: { 
                  type: Type.OBJECT, 
                  properties: {
                    task: { type: Type.STRING },
                    responsible: { type: Type.STRING },
                    priority: { type: Type.STRING }
                  }
                } 
              },
              nextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
              flowchart: { type: Type.STRING },
              sentiment: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER },
                  label: { type: Type.STRING },
                  analysis: { type: Type.STRING }
                }
              }
            }
          }
        }
      });

      const result = JSON.parse(response.text);
      
      const actionItems: ActionItem[] = result.actionItems.map((item: any) => ({
        id: Math.random().toString(36).substr(2, 9),
        task: `${item.task} (Assigned to: ${item.responsible})`,
        priority: item.priority as 'low' | 'medium' | 'high',
        status: 'pending'
      }));

      const updatedData = {
        status: 'completed',
        summary: result.summary,
        actionItems: actionItems,
        discussionPoints: result.discussionPoints,
        decisions: result.decisions,
        nextSteps: result.nextSteps,
        flowchart: result.flowchart,
        sentiment: result.sentiment
      };

      setFlowchart(result.flowchart);
      setSentimentData(result.sentiment);
      updateMeeting(currentMeeting.id, updatedData);
    } catch (err: any) {
      console.error("AI Generation Error:", err);
      setError("Failed to generate AI summary. Please try again.");
      updateMeeting(currentMeeting.id, { status: 'completed' });
    } finally {
      setIsGenerating(false);
    }
  };

  const updateMeeting = async (meetingId: string, updates: Partial<Meeting> & any) => {
    // Update Local State
    setMeeting(prev => prev ? { ...prev, ...updates } : null);

    // Update LocalStorage
    const meetings = JSON.parse(localStorage.getItem('meet_sense_meetings') || '[]');
    const updatedMeetings = meetings.map((m: Meeting) => 
      m.id === meetingId ? { ...m, ...updates } : m
    );
    localStorage.setItem('meet_sense_meetings', JSON.stringify(updatedMeetings));

    // Update Backend
    try {
      await fetch('/api/meetings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: meetingId, ...updates })
      });
    } catch (err) {
      console.error("Failed to sync with backend:", err);
    }
  };

  if (!meeting) return <div className="p-8 text-center">Meeting not found</div>;

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-120px)]">
      {/* Main Content Area */}
      <div className="flex-1 space-y-6 overflow-y-auto pr-2 custom-scrollbar">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')}>
              <ChevronLeft size={20} />
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{meeting.title}</h1>
              <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                <span className="flex items-center gap-1"><Calendar size={12} /> {meeting.date}</span>
                <span className="flex items-center gap-1"><Clock size={12} /> {meeting.duration}</span>
                <span className={cn(
                  "px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider",
                  meeting.status === 'completed' ? "bg-green-50 text-green-700" : "bg-yellow-50 text-yellow-700"
                )}>
                  {meeting.status}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {recordingUrl && (
              <Button variant="outline" size="sm" onClick={() => {
                const a = document.createElement('a');
                a.href = recordingUrl;
                a.download = `recording_${id}.webm`;
                a.click();
              }}>
                <Video size={16} className="mr-2" /> Download
              </Button>
            )}
            <Button variant="outline" size="sm">
              <Share2 size={16} className="mr-2" /> Share
            </Button>
          </div>
        </div>

        {meeting.status === 'processing' && (
          <Card className="p-4 bg-indigo-600 text-white border-none flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full border-2 border-white/30 border-t-white animate-spin" />
              <div>
                <p className="text-sm font-bold">MeetSense AI is analyzing your meeting...</p>
                <p className="text-xs text-indigo-100">Generating summary, sentiment, and flowcharts.</p>
              </div>
            </div>
          </Card>
        )}

        <div className="flex items-center border-b border-slate-200 overflow-x-auto">
          <TabButton active={activeTab === 'summary'} onClick={() => setActiveTab('summary')} icon={<Sparkles size={16} />} label="AI Summary" />
          <TabButton active={activeTab === 'transcript'} onClick={() => setActiveTab('transcript')} icon={<MessageSquare size={16} />} label="Transcript" />
          <TabButton active={activeTab === 'action-items'} onClick={() => setActiveTab('action-items')} icon={<CheckSquare size={16} />} label="Action Items" />
          <TabButton active={activeTab === 'visuals'} onClick={() => setActiveTab('visuals')} icon={<GitGraph size={16} />} label="Visuals" />
          <TabButton active={activeTab === 'sentiment'} onClick={() => setActiveTab('sentiment')} icon={<BarChart3 size={16} />} label="Sentiment" />
        </div>

        <div className="space-y-6">
          {activeTab === 'summary' && (
            <Card className="p-8 space-y-8">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="text-indigo-600" size={20} />
                  Meeting Overview
                </h3>
                {meeting.status === 'completed' && (
                  <Button variant="ghost" size="sm" onClick={() => generateAISummary(meeting)} isLoading={isGenerating}>Regenerate</Button>
                )}
              </div>
              
              {isGenerating ? (
                <div className="space-y-4 animate-pulse">
                  <div className="h-4 bg-slate-100 rounded w-3/4" />
                  <div className="h-4 bg-slate-100 rounded w-1/2" />
                </div>
              ) : (
                <div className="prose prose-slate max-w-none">
                  <p className="text-slate-600 leading-relaxed text-lg italic">{meeting.summary || "Processing..."}</p>
                  {(meeting as any).discussionPoints && (
                    <div className="mt-8">
                      <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">Key Discussion Points</h4>
                      <ul className="space-y-3 list-disc pl-5 text-slate-600">
                        {(meeting as any).discussionPoints.map((p: string, i: number) => <li key={i}>{p}</li>)}
                      </ul>
                    </div>
                  )}
                  {(meeting as any).decisions && (
                    <div className="mt-8">
                      <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">Important Decisions</h4>
                      <div className="grid grid-cols-1 gap-3">
                        {(meeting as any).decisions.map((d: string, i: number) => (
                          <div key={i} className="p-3 bg-green-50 border border-green-100 rounded-lg text-green-800 text-sm font-medium">{d}</div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Card>
          )}

          {activeTab === 'transcript' && (
            <Card className="p-0 overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Full Transcript</h3>
                  <span className="text-xs text-slate-500">{Array.from(new Set(meeting.transcript?.map(t => t.speaker))).length} speakers</span>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                  <Input 
                    placeholder="Search transcript..." 
                    className="pl-9 h-9 text-xs"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
              <div className="h-[500px] overflow-y-auto p-6 space-y-8 custom-scrollbar">
                {meeting.transcript && meeting.transcript.length > 0 ? (
                  meeting.transcript
                    .filter(entry => 
                      entry.text.toLowerCase().includes(searchQuery.toLowerCase()) || 
                      entry.speaker.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                    .map((entry, i) => (
                      <div key={i} className="flex gap-4">
                        <div className="w-10 h-10 rounded-full bg-indigo-100 flex-shrink-0 flex items-center justify-center text-indigo-700 font-bold text-xs">{entry.speaker.charAt(0)}</div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">{entry.speaker}</span>
                            <span className="text-[10px] text-slate-400 font-medium">{entry.timestamp}</span>
                          </div>
                          <p className="text-slate-600 text-sm leading-relaxed">{entry.text}</p>
                        </div>
                      </div>
                    ))
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400">
                    <MessageSquare size={48} className="mb-4 opacity-20" />
                    <p>No transcript available for this meeting.</p>
                  </div>
                )}
              </div>
            </Card>
          )}

          {activeTab === 'action-items' && (
            <Card className="p-8 space-y-6">
              <h3 className="text-lg font-bold text-slate-900">Action Items</h3>
              <div className="space-y-4">
                {meeting.actionItems?.map((item) => (
                  <div key={item.id} className="flex items-start gap-4 p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                    <CheckSquare className={item.status === 'completed' ? 'text-green-500' : 'text-slate-300'} size={20} />
                    <div className="flex-1">
                      <p className={cn("text-sm font-medium", item.status === 'completed' ? "text-slate-400 line-through" : "text-slate-900")}>{item.task}</p>
                      <span className={cn("text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded mt-2 inline-block", item.priority === 'high' ? "bg-red-50 text-red-600" : item.priority === 'medium' ? "bg-yellow-50 text-yellow-600" : "bg-blue-50 text-blue-600")}>{item.priority}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {activeTab === 'visuals' && (
            <Card className="p-8 space-y-6">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <GitGraph className="text-indigo-600" size={20} />
                Meeting Flowchart
              </h3>
              <p className="text-sm text-slate-500">AI-generated visualization of the meeting's logic and workflow.</p>
              {(meeting as any).flowchart ? (
                <Mermaid chart={(meeting as any).flowchart} />
              ) : (
                <div className="p-12 text-center text-slate-400 border-2 border-dashed border-slate-100 rounded-xl">
                  <HelpCircle size={48} className="mx-auto mb-4 opacity-20" />
                  <p>No flowchart generated for this meeting.</p>
                </div>
              )}
            </Card>
          )}

          {activeTab === 'sentiment' && (
            <Card className="p-8 space-y-6">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 className="text-indigo-600" size={20} />
                Sentiment Analysis
              </h3>
              {(meeting as any).sentiment ? (
                <div className="space-y-8">
                  <div className="flex items-center gap-8">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-bold text-slate-700">Overall Mood</span>
                        <span className="text-sm font-bold text-indigo-600">{(meeting as any).sentiment.score}% Positive</span>
                      </div>
                      <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-indigo-600 transition-all duration-1000" 
                          style={{ width: `${(meeting as any).sentiment.score}%` }} 
                        />
                      </div>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      {(meeting as any).sentiment.score > 70 ? <Smile size={40} className="text-green-500" /> : 
                       (meeting as any).sentiment.score > 40 ? <Meh size={40} className="text-yellow-500" /> : 
                       <Frown size={40} className="text-red-500" />}
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{(meeting as any).sentiment.label}</span>
                    </div>
                  </div>
                  <div className="p-6 bg-slate-50 rounded-xl border border-slate-100">
                    <h4 className="text-sm font-bold text-slate-900 mb-3">AI Analysis</h4>
                    <p className="text-sm text-slate-600 leading-relaxed">{(meeting as any).sentiment.analysis}</p>
                  </div>
                </div>
              ) : (
                <div className="p-12 text-center text-slate-400 border-2 border-dashed border-slate-100 rounded-xl">
                  <BarChart3 size={48} className="mx-auto mb-4 opacity-20" />
                  <p>Sentiment analysis is being processed...</p>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>

      {/* RAG Chat Sidebar */}
      <Card className="w-full lg:w-80 flex flex-col h-full border-indigo-100 shadow-xl shadow-indigo-50/50 overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-indigo-50/30 flex items-center gap-2">
          <Sparkles className="text-indigo-600" size={18} />
          <h3 className="text-sm font-bold text-slate-900">Chat with Meeting</h3>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
          {chatHistory.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-4 text-slate-400">
              <MessageSquare size={32} className="mb-3 opacity-20" />
              <p className="text-xs">Ask anything about this meeting. I'll search the transcript for you.</p>
            </div>
          ) : (
            chatHistory.map((msg, i) => (
              <div key={i} className={cn(
                "max-w-[85%] p-3 rounded-2xl text-xs leading-relaxed",
                msg.role === 'user' ? "bg-indigo-600 text-white ml-auto rounded-tr-none" : "bg-slate-100 text-slate-700 rounded-tl-none"
              )}>
                <ReactMarkdown>{msg.text}</ReactMarkdown>
              </div>
            ))
          )}
          {isAsking && (
            <div className="bg-slate-100 text-slate-700 p-3 rounded-2xl rounded-tl-none max-w-[85%] flex gap-1">
              <div className="w-1 h-1 bg-slate-400 rounded-full animate-bounce" />
              <div className="w-1 h-1 bg-slate-400 rounded-full animate-bounce [animation-delay:0.2s]" />
              <div className="w-1 h-1 bg-slate-400 rounded-full animate-bounce [animation-delay:0.4s]" />
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <div className="p-4 border-t border-slate-100 bg-white">
          <div className="relative">
            <Input 
              placeholder="Ask a question..." 
              className="pr-10 text-xs h-10 rounded-full border-slate-200 focus:border-indigo-500"
              value={chatQuery}
              onChange={(e) => setChatQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAskAI()}
            />
            <button 
              onClick={handleAskAI}
              disabled={isAsking || !chatQuery.trim()}
              className="absolute right-1 top-1 w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              <Send size={14} />
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
};

const TabButton: React.FC<{ active: boolean; onClick: () => void; icon: React.ReactNode; label: string }> = ({ active, onClick, icon, label }) => (
  <button onClick={onClick} className={cn("flex items-center gap-2 px-6 py-4 text-sm font-medium transition-colors relative whitespace-nowrap", active ? "text-indigo-600" : "text-slate-500 hover:text-slate-700")}>
    {icon} {label}
    {active && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />}
  </button>
);
