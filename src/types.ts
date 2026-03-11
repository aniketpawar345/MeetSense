export type User = {
  id: string;
  email: string;
  name: string;
};

export type Meeting = {
  id: string;
  title: string;
  date: string;
  duration: string;
  status: 'completed' | 'recording' | 'processing';
  transcript?: TranscriptEntry[];
  summary?: string;
  actionItems?: ActionItem[];
};

export type TranscriptEntry = {
  speaker: string;
  text: string;
  timestamp: string;
};

export type ActionItem = {
  id: string;
  task: string;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'completed';
  dueDate?: string;
};

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'member';
  status: 'active' | 'invited';
};

export type Integration = {
  id: string;
  name: string;
  connected: boolean;
  description: string;
  icon: string;
};
