import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Filter, 
  CheckCircle2, 
  Circle, 
  Clock, 
  AlertCircle,
  MoreHorizontal,
  Trash2
} from 'lucide-react';
import { Button, Card, Input } from '../components/ui';
import { ActionItem } from '../types';
import { cn } from '../utils/utils';

export const ActionItemsPage: React.FC = () => {
  const [tasks, setTasks] = useState<ActionItem[]>([]);
  const [newTask, setNewTask] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem('meet_sense_tasks') || '[]');
    setTasks(stored);
  }, []);

  const saveTasks = (updated: ActionItem[]) => {
    setTasks(updated);
    localStorage.setItem('meet_sense_tasks', JSON.stringify(updated));
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;

    setIsLoading(true);
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const item: ActionItem = {
      id: Math.random().toString(36).substr(2, 9),
      task: newTask,
      priority,
      status: 'pending',
      dueDate: new Date().toLocaleDateString()
    };

    saveTasks([item, ...tasks]);
    setNewTask('');
    setIsLoading(false);
  };

  const toggleStatus = (id: string) => {
    const updated = tasks.map(t => 
      t.id === id ? { ...t, status: t.status === 'completed' ? 'pending' : 'completed' } : t
    );
    saveTasks(updated as ActionItem[]);
  };

  const deleteTask = (id: string) => {
    const updated = tasks.filter(t => t.id !== id);
    saveTasks(updated);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Action Items</h1>
        <p className="text-slate-500 text-sm">Track and manage tasks extracted from your meetings.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Task Form */}
        <div className="lg:col-span-1">
          <Card className="p-6 sticky top-8">
            <h3 className="text-lg font-bold text-slate-900 mb-6">Add New Task</h3>
            <form onSubmit={handleAddTask} className="space-y-4">
              <Input 
                label="Task Description" 
                placeholder="What needs to be done?" 
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                required
              />
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">Priority</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['low', 'medium', 'high'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={cn(
                        "px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-wider border transition-all",
                        priority === p 
                          ? "bg-indigo-600 border-indigo-600 text-white shadow-sm" 
                          : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <Button type="submit" className="w-full" isLoading={isLoading}>
                <Plus size={18} className="mr-2" /> Add Task
              </Button>
            </form>
          </Card>
        </div>

        {/* Task List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-900">All Tasks</span>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                {tasks.length}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="h-8">
                <Filter size={14} className="mr-2" /> Filter
              </Button>
            </div>
          </div>

          {tasks.length === 0 ? (
            <Card className="p-12 text-center">
              <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="text-lg font-medium text-slate-900 mb-1">No tasks yet</h3>
              <p className="text-slate-500 text-sm">Add a task manually or record a meeting to extract them.</p>
            </Card>
          ) : (
            <div className="space-y-3">
              {tasks.map((task) => (
                <Card key={task.id} className="p-4 group">
                  <div className="flex items-start gap-4">
                    <button 
                      onClick={() => toggleStatus(task.id)}
                      className="mt-1 text-slate-300 hover:text-indigo-600 transition-colors"
                    >
                      {task.status === 'completed' ? (
                        <CheckCircle2 className="text-green-500" size={20} />
                      ) : (
                        <Circle size={20} />
                      )}
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className={cn(
                        "text-sm font-medium transition-all",
                        task.status === 'completed' ? "text-slate-400 line-through" : "text-slate-900"
                      )}>
                        {task.task}
                      </p>
                      <div className="flex items-center gap-4 mt-2">
                        <span className={cn(
                          "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded",
                          task.priority === 'high' ? "bg-red-50 text-red-600" : 
                          task.priority === 'medium' ? "bg-yellow-50 text-yellow-600" : 
                          "bg-blue-50 text-blue-600"
                        )}>
                          {task.priority}
                        </span>
                        <span className="flex items-center gap-1 text-[10px] text-slate-400 font-medium">
                          <Clock size={10} /> {task.dueDate}
                        </span>
                      </div>
                    </div>
                    <button 
                      onClick={() => deleteTask(task.id)}
                      className="opacity-0 group-hover:opacity-100 p-2 text-slate-400 hover:text-red-600 transition-all"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
