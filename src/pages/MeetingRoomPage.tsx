import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  Mic, 
  MicOff, 
  Video, 
  VideoOff, 
  Square, 
  Play, 
  Users, 
  MessageSquare, 
  Settings,
  AlertCircle,
  CheckCircle2,
  Clock,
  Sparkles,
  PhoneOff,
  Maximize2,
  Bot,
  Calendar,
  ExternalLink,
  Loader2
} from 'lucide-react';
import { Button, Card } from '../components/ui';
import { cn } from '../utils/utils';
import { Meeting, TranscriptEntry } from '../types';
import { io, Socket } from 'socket.io-client';

// Extend Window for SpeechRecognition
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

interface ExtendedTranscriptEntry extends TranscriptEntry {
  importance?: 'low' | 'medium' | 'high';
  id: string;
}

export const MeetingRoomPage: React.FC = () => {
  const { id: roomId } = useParams<{ id: string }>();
  const [isRecording, setIsRecording] = useState(false);
  const [isMicOn, setIsMicOn] = useState(true);
  const [isCamOn, setIsCamOn] = useState(true);
  const [timer, setTimer] = useState(0);
  const [transcript, setTranscript] = useState<ExtendedTranscriptEntry[]>([]);
  const [participants, setParticipants] = useState<{id: string, name: string, isSpeaking: boolean}[]>([
    { id: 'me', name: 'You (Host)', isSpeaking: false }
  ]);
  const [currentSpeaker, setCurrentSpeaker] = useState('You (Host)');
  const [error, setError] = useState<string | null>(null);
  
  // Bot Queue State
  const [botQueue, setBotQueue] = useState<Meeting[]>([]);
  const [showBotQueue, setShowBotQueue] = useState(true);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const dataArrayRef = useRef<Uint8Array | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  
  const navigate = useNavigate();

  // Fetch Bot Queue
  useEffect(() => {
    const fetchQueue = async () => {
      try {
        const res = await fetch('/api/bot/queue');
        if (res.ok) {
          const data = await res.json();
          setBotQueue(data);
        }
      } catch (err) {
        console.error("Failed to fetch bot queue:", err);
      }
    };
    fetchQueue();
    const interval = setInterval(fetchQueue, 10000);
    return () => clearInterval(interval);
  }, []);

  // Auto-scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  // Initialize Socket and Media
  useEffect(() => {
    socketRef.current = io();
    
    const initMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: true, 
          audio: true 
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        
        // Setup Audio Level Detection
        setupAudioAnalysis(stream);
        
        setError(null);
      } catch (err: any) {
        console.error("Error accessing media devices:", err);
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setError("Camera and microphone access required for meeting. Please check your browser permissions.");
        } else {
          setError(`Failed to access media: ${err.message || 'Unknown error'}`);
        }
      }
    };

    initMedia();

    return () => {
      streamRef.current?.getTracks().forEach(track => track.stop());
      socketRef.current?.disconnect();
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (audioContextRef.current) audioContextRef.current.close();
    };
  }, []);

  const setupAudioAnalysis = (stream: MediaStream) => {
    const audioContext = new AudioContext();
    const source = audioContext.createMediaStreamSource(stream);
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    
    audioContextRef.current = audioContext;
    analyserRef.current = analyser;
    dataArrayRef.current = dataArray;
    
    const checkAudioLevel = () => {
      if (!analyserRef.current || !dataArrayRef.current) return;
      
      analyserRef.current.getByteFrequencyData(dataArrayRef.current);
      let sum = 0;
      for (let i = 0; i < dataArrayRef.current.length; i++) {
        sum += dataArrayRef.current[i];
      }
      const average = sum / dataArrayRef.current.length;
      
      // If speaking (threshold), update state
      const isSpeaking = average > 30;
      setParticipants(prev => prev.map(p => p.id === 'me' ? { ...p, isSpeaking } : p));
      
      animationFrameRef.current = requestAnimationFrame(checkAudioLevel);
    };
    
    checkAudioLevel();
  };

  // Speech Recognition Setup
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event: any) => {
        const result = event.results[event.results.length - 1];
        if (result.isFinal) {
          const text = result[0].transcript;
          const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          
          // Detect Importance
          const importance = detectImportance(text);
          
          const newEntry: ExtendedTranscriptEntry = {
            id: Math.random().toString(36).substr(2, 9),
            speaker: currentSpeaker,
            text: text,
            timestamp: timestamp,
            importance: importance
          };
          
          setTranscript(prev => [...prev, newEntry]);
          
          // Sync with others via socket
          socketRef.current?.emit('transcript-update', { roomId, entry: newEntry });
        }
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error("Speech recognition error:", event.error);
      };
    }
  }, [currentSpeaker, roomId]);

  const detectImportance = (text: string): 'low' | 'medium' | 'high' => {
    const lowerText = text.toLowerCase();
    const highSignals = ['decision', 'important', 'deadline', 'must', 'critical', 'action item', 'follow up'];
    const mediumSignals = ['we should', 'maybe', 'consider', 'next steps', 'plan'];
    
    if (highSignals.some(s => lowerText.includes(s))) return 'high';
    if (mediumSignals.some(s => lowerText.includes(s))) return 'medium';
    return 'low';
  };

  // Timer Logic
  useEffect(() => {
    if (isRecording) {
      timerRef.current = setInterval(() => {
        setTimer(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRecording]);

  const toggleMic = () => {
    if (streamRef.current) {
      const audioTrack = streamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !isMicOn;
        setIsMicOn(!isMicOn);
      }
    }
  };

  const toggleCam = () => {
    if (streamRef.current) {
      const videoTrack = streamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !isCamOn;
        setIsCamOn(!isCamOn);
      }
    }
  };

  const startRecording = () => {
    if (!streamRef.current) return;
    
    setIsRecording(true);
    recordedChunksRef.current = [];
    
    // Start Speech Recognition
    if (recognitionRef.current) {
      try {
        recognitionRef.current.start();
      } catch (e) {
        console.warn("Recognition already started");
      }
    }

    // Start Media Recording
    try {
      const mimeTypes = ['video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4'];
      let selectedMimeType = '';
      for (const type of mimeTypes) {
        if (MediaRecorder.isTypeSupported(type)) {
          selectedMimeType = type;
          break;
        }
      }

      const recorder = new MediaRecorder(streamRef.current, selectedMimeType ? { mimeType: selectedMimeType } : undefined);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };
      recorder.start(1000);
      mediaRecorderRef.current = recorder;
    } catch (e) {
      console.error("MediaRecorder error:", e);
    }
  };

  const stopRecording = async () => {
    setIsRecording(false);
    if (recognitionRef.current) recognitionRef.current.stop();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }

    const newMeeting: Meeting = {
      id: Math.random().toString(36).substr(2, 9),
      title: `Meeting - ${new Date().toLocaleDateString()}`,
      date: new Date().toLocaleDateString(),
      duration: formatTime(timer),
      status: 'processing',
      transcript: transcript
    };

    if (recordedChunksRef.current.length > 0) {
      const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      sessionStorage.setItem(`recording_${newMeeting.id}`, url);
    }

    const existing = JSON.parse(localStorage.getItem('meet_sense_meetings') || '[]');
    localStorage.setItem('meet_sense_meetings', JSON.stringify([newMeeting, ...existing]));
    
    navigate(`/summary/${newMeeting.id}`);
  };

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h > 0 ? h + ':' : ''}${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Group transcript by speaker for the column layout
  const speakers = useMemo(() => {
    const uniqueSpeakers = Array.from(new Set(transcript.map(t => t.speaker)));
    if (uniqueSpeakers.length === 0) uniqueSpeakers.push('You (Host)');
    // Add Sarah and Alex for demo if they don't exist
    if (!uniqueSpeakers.includes('Sarah')) uniqueSpeakers.push('Sarah');
    if (!uniqueSpeakers.includes('Alex')) uniqueSpeakers.push('Alex');
    return uniqueSpeakers;
  }, [transcript]);

  return (
    <div className="h-[calc(100vh-100px)] flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200">
            <Mic size={20} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Weekly Product Sync</h1>
            <div className="flex items-center gap-2 text-slate-500 text-xs">
              <Clock size={12} />
              <span>{formatTime(timer)}</span>
              {isRecording && (
                <span className="flex items-center gap-1.5 text-red-600 font-bold animate-pulse ml-2">
                  <div className="w-1.5 h-1.5 bg-red-600 rounded-full" />
                  Recording
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex -space-x-2 mr-4">
            {participants.map((p, i) => (
              <div 
                key={p.id} 
                className={cn(
                  "w-8 h-8 rounded-full border-2 border-white flex items-center justify-center text-[10px] font-bold text-white",
                  i === 0 ? "bg-indigo-500" : i === 1 ? "bg-emerald-500" : "bg-amber-500"
                )}
                title={p.name}
              >
                {p.name.charAt(0)}
              </div>
            ))}
            <div className="w-8 h-8 rounded-full border-2 border-white bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-400">
              +2
            </div>
          </div>
          <Button 
            variant={showBotQueue ? "primary" : "outline"} 
            size="sm" 
            className="gap-2"
            onClick={() => setShowBotQueue(!showBotQueue)}
          >
            <Bot size={16} />
            Bot Queue
          </Button>
          <Button variant="outline" size="sm" className="gap-2">
            <Settings size={16} />
            Settings
          </Button>
          <Button variant="danger" size="sm" className="gap-2" onClick={() => navigate('/dashboard')}>
            <PhoneOff size={16} />
            Leave
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 text-red-600 rounded-xl flex items-center gap-3 text-sm animate-shake">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {/* Main Content Grid */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0">
        {/* Video Area */}
        <div className="lg:col-span-2 flex flex-col gap-4 overflow-y-auto pr-2 custom-scrollbar">
          {participants.map((p) => (
            <Card 
              key={p.id} 
              className={cn(
                "relative aspect-video bg-slate-900 overflow-hidden flex items-center justify-center transition-all duration-300 border-2",
                p.isSpeaking ? "border-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.5)]" : "border-transparent"
              )}
            >
              {p.id === 'me' && isCamOn ? (
                <video 
                  ref={videoRef} 
                  autoPlay 
                  muted 
                  playsInline 
                  className="w-full h-full object-cover mirror"
                />
              ) : (
                <div className="flex flex-col items-center gap-3 text-slate-500">
                  <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 text-xl font-bold">
                    {p.name.charAt(0)}
                  </div>
                  <p className="text-[10px] font-medium uppercase tracking-wider">{p.name}</p>
                </div>
              )}
              
              <div className="absolute bottom-2 left-2 flex items-center gap-2">
                <div className="px-2 py-0.5 bg-black/50 backdrop-blur-md rounded text-white text-[10px] font-medium flex items-center gap-1.5">
                  {p.id === 'me' ? (
                    isMicOn ? <Mic size={10} className="text-green-400" /> : <MicOff size={10} className="text-red-400" />
                  ) : (
                    <Mic size={10} className="text-green-400" />
                  )}
                  {p.name}
                </div>
              </div>

              {p.isSpeaking && (
                <div className="absolute top-2 right-2">
                  <div className="flex gap-0.5 items-end h-3">
                    <div className="w-0.5 bg-indigo-400 animate-music-bar-1" />
                    <div className="w-0.5 bg-indigo-400 animate-music-bar-2" />
                    <div className="w-0.5 bg-indigo-400 animate-music-bar-3" />
                  </div>
                </div>
              )}
            </Card>
          ))}
          
          {/* Controls Card */}
          <Card className="p-4 flex items-center justify-between mt-auto sticky bottom-0 bg-white/80 backdrop-blur-md border-indigo-100">
            <div className="flex gap-2">
              <Button 
                variant={isMicOn ? "secondary" : "danger"} 
                size="icon" 
                className="w-10 h-10 rounded-full"
                onClick={toggleMic}
              >
                {isMicOn ? <Mic size={18} /> : <MicOff size={18} />}
              </Button>
              <Button 
                variant={isCamOn ? "secondary" : "danger"} 
                size="icon" 
                className="w-10 h-10 rounded-full"
                onClick={toggleCam}
              >
                {isCamOn ? <Video size={18} /> : <VideoOff size={18} />}
              </Button>
            </div>
            
            {!isRecording ? (
              <Button 
                className="bg-red-600 hover:bg-red-700 text-white rounded-full px-6 gap-2 text-xs font-bold"
                onClick={startRecording}
                disabled={!!error}
              >
                <Play size={14} fill="currentColor" />
                Record
              </Button>
            ) : (
              <Button 
                variant="danger"
                className="rounded-full px-6 gap-2 text-xs font-bold"
                onClick={stopRecording}
              >
                <Square size={14} fill="currentColor" />
                Stop
              </Button>
            )}
          </Card>
        </div>

        {/* Transcription Area - Columnar Layout */}
        <div className={cn(
          "flex flex-col min-h-0 transition-all duration-300",
          showBotQueue ? "lg:col-span-7" : "lg:col-span-10"
        )}>
          <Card className="flex-1 flex flex-col min-h-0 border-indigo-100 shadow-indigo-50/50 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-indigo-50/30">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <MessageSquare size={16} className="text-indigo-600" />
                Structured Conversation View
              </h3>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                  <span className="text-[10px] font-bold text-green-600 uppercase tracking-wider">Live Transcription</span>
                </div>
                <Button variant="ghost" size="icon" className="w-8 h-8">
                  <Maximize2 size={14} />
                </Button>
              </div>
            </div>
            
            <div className="flex-1 overflow-x-auto overflow-y-hidden flex">
              {speakers.map((speaker, idx) => (
                <div 
                  key={speaker} 
                  className={cn(
                    "flex-1 min-w-[300px] border-r border-slate-100 flex flex-col",
                    idx % 2 === 0 ? "bg-white" : "bg-slate-50/30",
                    currentSpeaker === speaker && isRecording ? "ring-2 ring-indigo-500/20 z-10" : ""
                  )}
                >
                  <div className="p-3 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-inherit z-10">
                    <div className="flex items-center gap-2">
                      <div className={cn(
                        "w-6 h-6 rounded-lg flex items-center justify-center text-white text-[10px] font-bold",
                        idx === 0 ? "bg-indigo-500" : idx === 1 ? "bg-emerald-500" : "bg-amber-500"
                      )}>
                        {speaker.charAt(0)}
                      </div>
                      <span className="text-xs font-bold text-slate-900">{speaker}</span>
                    </div>
                    {currentSpeaker === speaker && isRecording && (
                      <div className="flex gap-0.5 items-end h-2">
                        <div className="w-0.5 bg-indigo-400 animate-music-bar-1" />
                        <div className="w-0.5 bg-indigo-400 animate-music-bar-2" />
                        <div className="w-0.5 bg-indigo-400 animate-music-bar-3" />
                      </div>
                    )}
                  </div>
                  
                  <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                    {transcript
                      .filter(t => t.speaker === speaker)
                      .map((entry) => (
                        <div 
                          key={entry.id} 
                          className={cn(
                            "group relative p-3 rounded-xl transition-all duration-300",
                            entry.importance === 'high' ? "bg-amber-50 border border-amber-100 shadow-sm" : 
                            entry.importance === 'medium' ? "bg-indigo-50/50 border border-indigo-100/50" : 
                            "hover:bg-slate-100/50"
                          )}
                        >
                          {entry.importance === 'high' && (
                            <div className="absolute -top-2 -left-2 w-5 h-5 bg-amber-500 rounded-full flex items-center justify-center text-white shadow-sm">
                              <Sparkles size={10} />
                            </div>
                          )}
                          <p className={cn(
                            "text-sm leading-relaxed",
                            entry.importance === 'high' ? "text-slate-900 font-medium" : "text-slate-600"
                          )}>
                            {entry.text}
                          </p>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-[10px] text-slate-400 font-medium">
                              {entry.timestamp}
                            </span>
                            {entry.importance === 'high' && (
                              <span className="text-[9px] font-bold text-amber-600 uppercase tracking-tighter">Important Point</span>
                            )}
                          </div>
                        </div>
                      ))}
                    {transcript.filter(t => t.speaker === speaker).length === 0 && (
                      <div className="h-full flex items-center justify-center opacity-20 grayscale">
                        <MessageSquare size={40} />
                      </div>
                    )}
                    <div ref={transcriptEndRef} />
                  </div>
                </div>
              ))}
            </div>

            {/* Speaker Switcher (Demo Only) */}
            {isRecording && (
              <div className="p-3 border-t border-slate-100 bg-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Simulate Speaker:</span>
                  <div className="flex gap-1">
                    {['You (Host)', 'Sarah', 'Alex'].map(s => (
                      <button
                        key={s}
                        onClick={() => setCurrentSpeaker(s)}
                        className={cn(
                          "px-3 py-1 rounded-full text-[10px] font-bold transition-all duration-200",
                          currentSpeaker === s ? "bg-indigo-600 text-white shadow-md shadow-indigo-200" : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                        )}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="text-[10px] text-slate-400 font-medium">
                  Auto-scrolling enabled
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* Bot Queue Sidebar */}
        {showBotQueue && (
          <div className="lg:col-span-3 flex flex-col min-h-0 animate-in slide-in-from-right-4 duration-300">
            <Card className="flex-1 flex flex-col min-h-0 border-indigo-100 shadow-xl shadow-indigo-50/50 overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-indigo-600 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bot size={18} className="text-indigo-200" />
                  <h3 className="text-sm font-bold">Bot Schedule</h3>
                </div>
                <div className="px-2 py-0.5 bg-white/20 rounded text-[10px] font-bold uppercase tracking-widest">
                  {botQueue.length} Active
                </div>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                {botQueue.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                    <Calendar size={32} className="mb-3 opacity-20" />
                    <p className="text-xs">No bots scheduled. Invite a bot from the dashboard to see it here.</p>
                  </div>
                ) : (
                  botQueue.map((m) => (
                    <div key={m.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50 hover:border-indigo-200 transition-all group">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-indigo-600 shadow-sm">
                            <Video size={14} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">{m.title}</p>
                            <p className="text-[10px] text-slate-500">{m.date}</p>
                          </div>
                        </div>
                        <div className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse" />
                      </div>
                      <div className="flex items-center justify-between mt-3">
                        <span className="text-[9px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded uppercase tracking-tighter">
                          Bot Joining...
                        </span>
                        <Button variant="ghost" size="icon" className="w-6 h-6 opacity-0 group-hover:opacity-100 transition-opacity">
                          <ExternalLink size={12} />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="p-4 border-t border-slate-100 bg-slate-50">
                <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-100">
                  <div className="flex items-center gap-2 mb-1">
                    <Sparkles size={12} className="text-indigo-600" />
                    <span className="text-[10px] font-bold text-indigo-900 uppercase tracking-wider">Pro Tip</span>
                  </div>
                  <p className="text-[10px] text-indigo-700 leading-relaxed">
                    Bots automatically join 2 minutes before the start time to ensure no discussion is missed.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};
