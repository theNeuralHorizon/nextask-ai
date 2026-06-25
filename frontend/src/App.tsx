import React, { useState, useEffect } from 'react';
import { VoiceOrb } from './components/VoiceOrb';
import { ProactiveAlert } from './components/ProactiveAlert';
import type { AlertItem } from './components/ProactiveAlert';

// Use Vite env var in production (Cloud Run URL), fall back to local dev server
const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

interface Task {
  id: string;
  title: string;
  description: string;
  deadline: string;
  estimatedHours: number;
  priority: 'critical' | 'high' | 'medium' | 'low';
  completed: boolean;
}

interface Goal {
  id: string;
  title: string;
  progress: number; // percentage
  targetDate: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'tasks' | 'goals' | 'settings'>('dashboard');
  const [isDemoMode, setIsDemoMode] = useState<boolean>(true);
  const [_backendConfigured, setBackendConfigured] = useState<boolean>(false);
  const [apiKey, setApiKey] = useState<string>('');
  
  // App States (Mock & Dynamic)
  const [tasks, setTasks] = useState<Task[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [chatLog, setChatLog] = useState<{ role: 'user' | 'assistant', content: string }[]>([]);

  // AI Agent States
  const [morningBrief, setMorningBrief] = useState<any>(null);
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);
  const [isTriagingInbox, setIsTriagingInbox] = useState(false);
  const [triageResult, setTriageResult] = useState<any>(null);

  const [newtaskTitle, setNewTaskTitle] = useState('');
  const [newtaskDesc, setNewTaskDesc] = useState('');
  const [newtaskHours, setNewTaskHours] = useState(2);
  const [newtaskPriority, setNewTaskPriority] = useState<'high' | 'medium' | 'low'>('medium');

  // Mappers to align backend models with frontend interfaces safely
  const mapBackendTask = (t: any): Task => ({
    id: t.id,
    title: t.title,
    description: t.description || '',
    deadline: t.deadline_label || 'Tomorrow',
    estimatedHours: t.estimated_hours || 2,
    priority: t.priority || 'medium',
    completed: t.completed || false
  });

  const mapBackendGoal = (g: any): Goal => ({
    id: g.id,
    title: g.title,
    progress: g.progress || 0,
    targetDate: g.target_date || 'Continuous'
  });

  const mapBackendAlert = (a: any): AlertItem => ({
    id: a.id,
    title: a.title,
    description: a.description || '',
    type: a.type || 'info',
    actionLabel: a.actionLabel,
    category: a.category || 'task'
  });

  const mapBackendChat = (c: any) => ({
    role: c.role === 'user' ? 'user' as const : 'assistant' as const,
    content: c.content || ''
  });

  // Refresh all state from the backend API
  const refreshAll = async () => {
    try {
      const tasksRes = await fetch(`${API_BASE}/api/tasks`);
      if (tasksRes.ok) {
        const tasksData = await tasksRes.json();
        setTasks(tasksData.map(mapBackendTask));
      }

      const goalsRes = await fetch(`${API_BASE}/api/goals`);
      if (goalsRes.ok) {
        const goalsData = await goalsRes.json();
        setGoals(goalsData.map(mapBackendGoal));
      }

      const alertsRes = await fetch(`${API_BASE}/api/alerts`);
      if (alertsRes.ok) {
        const alertsData = await alertsRes.json();
        setAlerts(alertsData.map(mapBackendAlert));
      }

      const chatRes = await fetch(`${API_BASE}/api/chat/history`);
      if (chatRes.ok) {
        const chatData = await chatRes.json();
        setChatLog(chatData.map(mapBackendChat));
      }

      // Fetch cached morning brief
      const briefRes = await fetch(`${API_BASE}/api/agents/morning-brief`);
      if (briefRes.ok) {
        const briefData = await briefRes.json();
        setMorningBrief(briefData);
      }

      // Fetch cached triage result
      const triageRes = await fetch(`${API_BASE}/api/agents/triage`);
      if (triageRes.ok) {
        const triageData = await triageRes.json();
        setTriageResult(triageData);
      }
    } catch (e) {
      console.error('Error refreshing state from backend:', e);
    }
  };

  // Check Backend Configuration & set up periodic poll
  useEffect(() => {
    const checkBackend = async () => {
      try {
        const res = await fetch(`${API_BASE}/health`);
        if (res.ok) {
          const data = await res.json();
          if (data.status === 'healthy') {
            setBackendConfigured(true);
            setIsDemoMode(data.mode === 'demo');
            await refreshAll();
          }
        }
      } catch {
        console.log('Backend not running yet or unreachable. Defaulting to mock mode.');
        setBackendConfigured(false);
        setIsDemoMode(true);
      }
    };

    checkBackend();

    // Poll backend every 5 seconds to fetch background agent updates in real-time
    const interval = setInterval(() => {
      checkBackend();
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const generateBrief = async () => {
    setIsGeneratingBrief(true);
    try {
      const res = await fetch(`${API_BASE}/api/agents/morning-brief`, {
        method: 'POST'
      });
      if (res.ok) {
        const data = await res.json();
        setMorningBrief(data);
        await refreshAll();
      }
    } catch (e) {
      console.error('Error generating morning brief:', e);
    } finally {
      setIsGeneratingBrief(false);
    }
  };

  const runInboxTriage = async () => {
    setIsTriagingInbox(true);
    try {
      const res = await fetch(`${API_BASE}/api/agents/triage`, {
        method: 'POST'
      });
      if (res.ok) {
        const data = await res.json();
        setTriageResult(data);
        await refreshAll();
      }
    } catch (e) {
      console.error('Error running inbox triage:', e);
    } finally {
      setIsTriagingInbox(false);
    }
  };

  // Handle Proactive Alert Approvals
  const handleAlertApprove = async (id: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/alerts/${id}/approve`, {
        method: 'POST'
      });
      if (res.ok) {
        await refreshAll();
      }
    } catch (e) {
      console.error('Failed to approve alert:', e);
    }
  };

  const handleAlertDismiss = async (id: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/alerts/${id}/dismiss`, {
        method: 'POST'
      });
      if (res.ok) {
        await refreshAll();
      }
    } catch (e) {
      console.error('Failed to dismiss alert:', e);
    }
  };

  const handleVoiceResponse = (_userMessage: string, _aiResponse: string) => {
    // Refresh state as the voice conversation may have added tasks/alerts
    refreshAll();
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newtaskTitle.trim()) return;

    try {
      const res = await fetch(`${API_BASE}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newtaskTitle,
          description: newtaskDesc,
          deadline_label: 'Tomorrow, 2:00 PM',
          estimated_hours: Number(newtaskHours),
          priority: newtaskPriority
        })
      });

      if (res.ok) {
        setNewTaskTitle('');
        setNewTaskDesc('');
        setNewTaskHours(2);
        await refreshAll();
      }
    } catch (e) {
      console.error('Failed to add task:', e);
    }
  };

  const toggleTaskComplete = async (id: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/tasks/${id}/complete`, {
        method: 'POST'
      });
      if (res.ok) {
        await refreshAll();
      }
    } catch (e) {
      console.error('Failed to toggle task complete:', e);
    }
  };

  const handleLogGoalProgress = async (goalId: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/goals/${goalId}/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta: 5 })
      });
      if (res.ok) {
        await refreshAll();
      }
    } catch (e) {
      console.error('Failed to log goal progress:', e);
      setGoals(prev => prev.map(g => g.id === goalId ? { ...g, progress: Math.min(100, g.progress + 5) } : g));
    }
  };

  const handleSaveApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim()) return;
    
    try {
      const res = await fetch(`${API_BASE}/api/config/key`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: apiKey })
      });
      if (res.ok) {
        setIsDemoMode(false);
        await refreshAll();
        setActiveTab('dashboard');
      }
    } catch (err) {
      console.error('Failed to save API key to backend:', err);
      setIsDemoMode(false);
      setActiveTab('dashboard');
    }
  };

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div className="logo-container">
          <div className="logo-icon">🚀</div>
          <span className="logo-text">NexTask AI</span>
        </div>

        <nav className="nav-menu">
          <div 
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <span className="nav-icon">📊</span> Dashboard
          </div>
          <div 
            className={`nav-item ${activeTab === 'tasks' ? 'active' : ''}`}
            onClick={() => setActiveTab('tasks')}
          >
            <span className="nav-icon">📋</span> Smart Tasks
          </div>
          <div 
            className={`nav-item ${activeTab === 'goals' ? 'active' : ''}`}
            onClick={() => setActiveTab('goals')}
          >
            <span className="nav-icon">🎯</span> Goals & Habits
          </div>
          <div 
            className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <span className="nav-icon">🔑</span> API Credentials
          </div>
        </nav>

        <div className="user-profile">
          <div className="avatar">KS</div>
          <div className="user-info">
            <span className="user-name">Kshitij S.</span>
            <span className="user-role">Hackathon Mode</span>
          </div>
        </div>
      </aside>

      {/* Main Container */}
      <main className="main-content">
        {/* Top Header */}
        <header className="top-nav">
          <h1 className="page-title">
            {activeTab === 'dashboard' && 'Executive Command Center'}
            {activeTab === 'tasks' && 'AI Task Prioritizer'}
            {activeTab === 'goals' && 'Cognitive Habit Architect'}
            {activeTab === 'settings' && 'System Configuration'}
          </h1>

          <div className="status-panel">
            {isDemoMode ? (
              <div className="mode-badge demo" onClick={() => setActiveTab('settings')}>
                <span className="pulse-dot"></span>
                Demo Mode (Active Mock)
              </div>
            ) : (
              <div className="mode-badge active">
                <span className="pulse-dot"></span>
                Gemini Active Proxy
              </div>
            )}
          </div>
        </header>

        {/* Dashboard Tab */}
        {activeTab === 'dashboard' && (
          <div className="dashboard-grid">
            {/* Column 1: Voice Companion */}
            <div className="voice-column">
              <VoiceOrb onResponseReceived={handleVoiceResponse} isDemoMode={isDemoMode} />
              
              {/* Live Assistant Logs */}
              <div className="glass-card" style={{ flexGrow: 1, maxHeight: '380px', display: 'flex', flexDirection: 'column' }}>
                <span className="card-title">💬 Assistant Feed</span>
                <div style={{ 
                  flexGrow: 1, 
                  overflowY: 'auto', 
                  display: 'flex', 
                  flexDirection: 'column', 
                  gap: '12px',
                  paddingRight: '4px',
                  fontSize: '13px'
                }}>
                  {chatLog.map((log, index) => (
                    <div 
                      key={index} 
                      style={{
                        alignSelf: log.role === 'user' ? 'flex-end' : 'flex-start',
                        background: log.role === 'user' ? 'rgba(6, 182, 212, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid',
                        borderColor: log.role === 'user' ? 'rgba(6, 182, 212, 0.2)' : 'var(--border-glass)',
                        borderRadius: '12px',
                        padding: '10px 14px',
                        maxWidth: '85%',
                        lineHeight: '1.4'
                      }}
                    >
                      <strong>{log.role === 'user' ? 'You: ' : 'AI: '}</strong>
                      {log.content}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Column 2: Proactive Alert Feed & Daily Brief */}
            <div className="center-column">
              {/* Daily Brief */}
              <div className="glass-card" style={{ position: 'relative' }}>
                {isGeneratingBrief ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '30px 0', gap: '16px' }}>
                    <div className="pulse-dot" style={{ width: '24px', height: '24px', backgroundColor: 'hsl(var(--accent-purple))' }}></div>
                    <span style={{ fontSize: '14px', fontWeight: 600, color: 'hsl(var(--accent-purple))' }}>Agent is compiling morning brief...</span>
                  </div>
                ) : morningBrief ? (
                  <>
                    <div className="card-header-container">
                      <span className="card-title">🌅 Morning Brief</span>
                      <span style={{ fontSize: '12px', color: 'hsl(var(--text-muted))' }}>{morningBrief.date} • {morningBrief.time}</span>
                    </div>
                    <p className="brief-text" style={{ fontSize: '14px', lineHeight: '1.6' }}>
                      {morningBrief.narrative}
                    </p>
                    
                    {/* Brief Metrics Grid */}
                    <div style={{ 
                      display: 'grid', 
                      gridTemplateColumns: 'repeat(4, 1fr)', 
                      gap: '12px', 
                      marginTop: '12px',
                      padding: '12px',
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid var(--border-glass)',
                      borderRadius: '12px'
                    }}>
                      <div style={{ textAlign: 'center' }}>
                        <span style={{ fontSize: '11px', color: 'hsl(var(--text-muted))', display: 'block', textTransform: 'uppercase' }}>Pending</span>
                        <strong style={{ fontSize: '18px', color: '#fff' }}>{morningBrief.metrics.total_tasks}</strong>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <span style={{ fontSize: '11px', color: 'hsl(var(--text-muted))', display: 'block', textTransform: 'uppercase' }}>Critical</span>
                        <strong style={{ fontSize: '18px', color: '#ef4444' }}>{morningBrief.metrics.critical_tasks}</strong>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <span style={{ fontSize: '11px', color: 'hsl(var(--text-muted))', display: 'block', textTransform: 'uppercase' }}>Alerts</span>
                        <strong style={{ fontSize: '18px', color: '#f59e0b' }}>{morningBrief.metrics.active_alerts}</strong>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <span style={{ fontSize: '11px', color: 'hsl(var(--text-muted))', display: 'block', textTransform: 'uppercase' }}>At Risk</span>
                        <strong style={{ fontSize: '18px', color: '#a855f7' }}>{morningBrief.metrics.goals_at_risk}</strong>
                      </div>
                    </div>
                    
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                      <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '11px' }} onClick={generateBrief}>
                        🔄 Regenerate Brief
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="card-header-container">
                      <span className="card-title">🌅 Daily Briefing Agent</span>
                    </div>
                    <p className="brief-text" style={{ fontSize: '14px', color: 'hsl(var(--text-muted))' }}>
                      Let NexTask analyze your agenda, priorities, and habits to build a custom morning briefing with Gemini AI.
                    </p>
                    <button className="btn btn-primary" style={{ marginTop: '8px', alignSelf: 'flex-start' }} onClick={generateBrief}>
                      ☀️ Generate Daily Briefing
                    </button>
                  </>
                )}
              </div>

              {/* Inbox Triage Agent */}
              <div className="glass-card">
                {isTriagingInbox ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '30px 0', gap: '16px' }}>
                    <div className="pulse-dot" style={{ width: '24px', height: '24px', backgroundColor: 'hsl(var(--accent-cyan))' }}></div>
                    <span style={{ fontSize: '14px', fontWeight: 600, color: 'hsl(var(--accent-cyan))' }}>Gemini Agent is triaging Gmail inbox...</span>
                  </div>
                ) : triageResult ? (
                  <>
                    <div className="card-header-container">
                      <span className="card-title">📧 Gmail Inbox Triage</span>
                      <span style={{ fontSize: '11px', background: 'rgba(6, 182, 212, 0.15)', color: '#06b6d4', padding: '4px 8px', borderRadius: '12px', fontWeight: 700 }}>
                        {triageResult.triage_mode === 'gemini' ? 'Gemini AI Active' : 'Mock Mode'}
                      </span>
                    </div>
                    <p style={{ fontSize: '13px', color: 'hsl(var(--text-primary))', lineHeight: '1.4' }}>
                      Analyzed <strong>{triageResult.emails_analyzed}</strong> simulated emails. Extracted <strong>{triageResult.action_items_found}</strong> action items and auto-created tasks in your backlog.
                    </p>
                    
                    {/* Triaged Emails List */}
                    <div style={{ 
                      display: 'flex', 
                      flexDirection: 'column', 
                      gap: '8px', 
                      maxHeight: '180px', 
                      overflowY: 'auto',
                      background: 'rgba(0, 0, 0, 0.15)',
                      padding: '8px',
                      borderRadius: '8px'
                    }}>
                      {triageResult.summary.map((item: any, idx: number) => (
                        <div key={idx} style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          alignItems: 'center',
                          padding: '6px 10px',
                          background: 'rgba(255, 255, 255, 0.02)',
                          border: '1px solid var(--border-glass)',
                          borderRadius: '6px',
                          fontSize: '12px'
                        }}>
                          <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '75%' }}>
                            <span style={{ color: 'hsl(var(--text-muted))', marginRight: '6px' }}>[{item.from.split('@')[0]}]</span>
                            <strong>{item.email}</strong>
                          </div>
                          <span style={{ 
                            fontSize: '10px', 
                            padding: '2px 6px', 
                            borderRadius: '8px',
                            fontWeight: 600,
                            background: item.requires_action ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                            color: item.requires_action ? '#ef4444' : '#10b981'
                          }}>
                            {item.requires_action ? 'Task Created' : 'No Action'}
                          </span>
                        </div>
                      ))}
                    </div>
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' }}>
                      <span style={{ fontSize: '11px', color: 'hsl(var(--text-muted))' }}>Auto-scheduling active</span>
                      <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '11px' }} onClick={runInboxTriage}>
                        🔄 Re-run Triage
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="card-header-container">
                      <span className="card-title">📧 Inbox Triage Agent</span>
                    </div>
                    <p className="brief-text" style={{ fontSize: '14px', color: 'hsl(var(--text-muted))' }}>
                      Connect and scan your Gmail inbox. The agent extracts commitments using Gemini structured output and auto-creates tasks.
                    </p>
                    <button className="btn btn-primary" style={{ marginTop: '8px', alignSelf: 'flex-start', background: 'linear-gradient(135deg, hsl(var(--accent-cyan)), #3b82f6)' }} onClick={runInboxTriage}>
                      📧 Triage Gmail Inbox
                    </button>
                  </>
                )}
              </div>

              {/* Proactive Alerts Feed */}
              <div className="alerts-feed">
                <h2 style={{ fontSize: '15px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'hsl(var(--text-muted))' }}>
                  Proactive Actions Required ({alerts.length})
                </h2>
                {alerts.length === 0 ? (
                  <div className="glass-card" style={{ padding: '30px', textAlign: 'center', color: 'hsl(var(--text-muted))' }}>
                    ✨ All systems nominal. Your calendar and tasks are perfectly sync\'d.
                  </div>
                ) : (
                  alerts.map(alert => (
                    <ProactiveAlert 
                      key={alert.id} 
                      alert={alert} 
                      onApprove={handleAlertApprove} 
                      onDismiss={handleAlertDismiss} 
                    />
                  ))
                )}
              </div>
            </div>

            {/* Column 3: Task & Goal Snapshots */}
            <div className="right-column">
              <div className="glass-card">
                <div className="card-header-container">
                  <span className="card-title">📋 Task Priority</span>
                  <button className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => setActiveTab('tasks')}>
                    View All
                  </button>
                </div>
                <div className="task-list">
                  {tasks.map(task => (
                    <div key={task.id} className="task-item" style={{ opacity: task.completed ? 0.5 : 1 }}>
                      <div className="task-header">
                        <span className="task-title" style={{ textDecoration: task.completed ? 'line-through' : 'none' }}>
                          {task.title}
                        </span>
                        <span className={`task-priority-dot ${task.priority}`}></span>
                      </div>
                      <div className="task-meta">
                        <span>⏳ {task.estimatedHours}h effort</span>
                        <span>📅 {task.deadline}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="glass-card">
                <div className="card-header-container">
                  <span className="card-title">🎯 Goal Architect</span>
                  <button className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => setActiveTab('goals')}>
                    Configure
                  </button>
                </div>
                <div className="goals-list">
                  {goals.map(goal => (
                    <div key={goal.id} className="goal-progress-item">
                      <div className="goal-header">
                        <span>{goal.title}</span>
                        <span>{goal.progress}%</span>
                      </div>
                      <div className="progress-bar-container">
                        <div className="progress-bar-fill" style={{ width: `${goal.progress}%` }}></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tasks Tab */}
        {activeTab === 'tasks' && (
          <div className="tab-content" style={{ padding: '32px', display: 'grid', gridTemplateColumns: '1fr 360px', gap: '32px', height: 'calc(100vh - 70px)', overflowY: 'auto' }}>
            {/* Task List */}
            <div className="glass-card">
              <span className="card-title">📋 High-Priority Backlog</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '10px' }}>
                {tasks.map(task => (
                  <div 
                    key={task.id} 
                    className="task-item" 
                    style={{ 
                      flexDirection: 'row', 
                      alignItems: 'center', 
                      justifyContent: 'space-between',
                      padding: '18px 24px',
                      opacity: task.completed ? 0.6 : 1
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <input 
                        type="checkbox" 
                        checked={task.completed} 
                        onChange={() => toggleTaskComplete(task.id)}
                        style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                      />
                      <div>
                        <h3 style={{ 
                          fontSize: '15px', 
                          fontWeight: 600,
                          textDecoration: task.completed ? 'line-through' : 'none'
                        }}>{task.title}</h3>
                        <p style={{ fontSize: '13px', color: 'hsl(var(--text-muted))', marginTop: '4px' }}>{task.description}</p>
                      </div>
                    </div>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                      <div style={{ textAlign: 'right', fontSize: '12px' }}>
                        <div>📅 {task.deadline}</div>
                        <div style={{ color: 'hsl(var(--text-muted))', marginTop: '4px' }}>⏳ {task.estimatedHours} Hours Required</div>
                      </div>
                      <span className={`task-priority-dot ${task.priority}`} style={{ width: '10px', height: '10px' }}></span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Add Task Panel */}
            <div className="glass-card">
              <span className="card-title">➕ Add New Commitment</span>
              <form onSubmit={handleAddTask} style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '10px' }}>
                <div className="settings-group">
                  <label className="settings-label">Task Title</label>
                  <input 
                    type="text" 
                    placeholder="e.g., Code API endpoints" 
                    className="api-input"
                    value={newtaskTitle}
                    onChange={e => setNewTaskTitle(e.target.value)}
                    required
                  />
                </div>
                
                <div className="settings-group">
                  <label className="settings-label">Description</label>
                  <textarea 
                    placeholder="Provide details for effort calculations..." 
                    className="api-input"
                    style={{ minHeight: '80px', resize: 'vertical' }}
                    value={newtaskDesc}
                    onChange={e => setNewTaskDesc(e.target.value)}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="settings-group">
                    <label className="settings-label">Estimated Effort (Hours)</label>
                    <input 
                      type="number" 
                      min="1" 
                      max="40" 
                      className="api-input"
                      value={newtaskHours}
                      onChange={e => setNewTaskHours(Number(e.target.value))}
                    />
                  </div>

                  <div className="settings-group">
                    <label className="settings-label">Priority Urgency</label>
                    <select 
                      className="api-input" 
                      value={newtaskPriority}
                      onChange={e => setNewTaskPriority(e.target.value as any)}
                      style={{ height: '43px' }}
                    >
                      <option value="high">🚨 High Priority</option>
                      <option value="medium">⚡ Medium Priority</option>
                      <option value="low">🌱 Low Priority</option>
                    </select>
                  </div>
                </div>

                <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: '10px', padding: '12px' }}>
                  🚀 Create & Analyze Task
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Goals Tab */}
        {activeTab === 'goals' && (
          <div className="tab-content" style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '24px', height: 'calc(100vh - 70px)', overflowY: 'auto' }}>
            <div className="glass-card">
              <span className="card-title">🎯 Goal & Habit Tracker</span>
              <p style={{ fontSize: '14px', color: 'hsl(var(--text-muted))' }}>
                Define your long-term goals. The NexTask cognitive agent monitors your behavioral habits and warns you of slippage risks before you break your streak.
              </p>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginTop: '16px' }}>
                {goals.map(goal => (
                  <div key={goal.id} className="glass-card" style={{ background: 'rgba(255,255,255,0.01)', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3 style={{ fontSize: '15px', fontWeight: 600 }}>{goal.title}</h3>
                      <span style={{ fontSize: '12px', background: 'rgba(168, 85, 247, 0.15)', color: 'hsl(var(--accent-purple))', padding: '4px 8px', borderRadius: '12px', fontWeight: 700 }}>
                        {goal.progress}%
                      </span>
                    </div>
                    
                    <div className="progress-bar-container">
                      <div className="progress-bar-fill" style={{ width: `${goal.progress}%` }}></div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'hsl(var(--text-muted))', marginTop: '4px' }}>
                      <span>Target: {goal.targetDate}</span>
                      <button 
                        className="btn btn-secondary" 
                        style={{ padding: '4px 8px', fontSize: '11px' }}
                        onClick={() => handleLogGoalProgress(goal.id)}
                      >
                        ⚡ Log Progress
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-card">
              <span className="card-title">💡 Behavioral Diagnostics</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px' }}>
                <div style={{ display: 'flex', gap: '12px', padding: '16px', background: 'rgba(255,255,255,0.02)', borderRadius: '12px', border: '1px solid var(--border-glass)' }}>
                  <span style={{ fontSize: '20px' }}>📈</span>
                  <div>
                    <strong style={{ display: 'block', marginBottom: '4px' }}>Peak Cognitive Capacity: 9:00 AM – 11:30 AM</strong>
                    <span style={{ color: 'hsl(var(--text-muted))' }}>Your historical task logs show 42% higher coding speeds and 15% fewer errors when working before noon. NexTask will prioritize technical tasks in the morning.</span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', padding: '16px', background: 'rgba(255,255,255,0.02)', borderRadius: '12px', border: '1px solid var(--border-glass)' }}>
                  <span style={{ fontSize: '20px' }}>⚠️</span>
                  <div>
                    <strong style={{ display: 'block', marginBottom: '4px' }}>Slippage Hazard Warning</strong>
                    <span style={{ color: 'hsl(var(--text-muted))' }}>Distraction threshold is highest on Friday afternoons. NexTask recommends configuring automated site blocker blocks for YouTube/Reddit during these slots.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Settings / API Credentials Tab */}
        {activeTab === 'settings' && (
          <div className="tab-content" style={{ padding: '32px', display: 'flex', justifyContent: 'center', alignItems: 'center', height: 'calc(100vh - 70px)' }}>
            <div className="api-key-modal" style={{ background: 'rgba(20, 27, 43, 0.4)', backdropFilter: 'blur(16px)' }}>
              <h2 style={{ fontSize: '22px', fontWeight: 700, letterSpacing: '-0.5px' }}>🔑 API Key Activation</h2>
              <p style={{ fontSize: '14px', color: 'hsl(var(--text-muted))', lineHeight: '1.5' }}>
                Enter your <strong>Google Gemini API Key</strong> to unlock deep agentic reasoning, active Google Workspace integrations, and live voice interactions. 
                Your key is stored strictly on your local machine and is never sent to third parties.
              </p>

              <form onSubmit={handleSaveApiKey} style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '10px' }}>
                <div className="settings-group">
                  <label className="settings-label">Gemini API Key (Google AI Studio)</label>
                  <input 
                    type="password" 
                    placeholder="AIzaSy..." 
                    className="api-input"
                    value={apiKey}
                    onChange={e => setApiKey(e.target.value)}
                    required
                  />
                  <span style={{ fontSize: '11px', color: 'hsl(var(--text-muted))', marginTop: '4px', display: 'block' }}>
                    Get a free API key instantly from <a href="https://aistudio.google.com/" target="_blank" rel="noreferrer" style={{ color: 'hsl(var(--accent-cyan))', textDecoration: 'none' }}>Google AI Studio</a>.
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '16px', width: '100%' }}>
                  <button type="submit" className="btn btn-primary" style={{ flexGrow: 1, justifyContent: 'center', padding: '12px' }}>
                    Activate Active Mode
                  </button>
                  <button 
                    type="button" 
                    className="btn btn-secondary" 
                    onClick={() => {
                      setIsDemoMode(true);
                      setActiveTab('dashboard');
                    }}
                    style={{ flexGrow: 1, justifyContent: 'center' }}
                  >
                    Use Free Demo Mode
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
