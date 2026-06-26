import { useState, useEffect } from "react";
import { TopNav } from "@/components/nextask/TopNav";
import { AgentRail, type AlertItem } from "@/components/nextask/AgentRail";
import { ExecutiveBrief } from "@/components/nextask/ExecutiveBrief";
import { GoalCard, type Goal } from "@/components/nextask/GoalCard";
import { TaskList, type Task, type Priority } from "@/components/nextask/TaskList";
import { InboxTriage } from "@/components/nextask/InboxTriage";

// Upgraded advanced components
import { CommandPalette } from "@/components/nextask/CommandPalette";
import { FocusMode } from "@/components/nextask/FocusMode";
import { DayTimeline } from "@/components/nextask/DayTimeline";
import { FlowMeter } from "@/components/nextask/FlowMeter";
import { QuickCapture } from "@/components/nextask/QuickCapture";
import { ShortcutsHint } from "@/components/nextask/ShortcutsHint";
import { useGlobalShortcuts } from "@/hooks/use-global-shortcuts";
import { NextBestAction } from "@/components/nextask/NextBestAction";
import { MeetingPrep } from "@/components/nextask/MeetingPrep";
import { AICopilot } from "@/components/nextask/AICopilot";
import { AccessibilitySettings } from "@/components/nextask/AccessibilitySettings";

// Upgraded accessibility hooks
import { useA11yPrefs } from "@/hooks/use-a11y-prefs";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export default function App() {
  // App Core States
  const [tasks, setTasks] = useState<Task[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [morningBriefText, setMorningBriefText] = useState<string>("");
  const [chatLog, setChatLog] = useState<ChatMessage[]>([]);
  
  // Connection and Loading States
  const [isDemoMode, setIsDemoMode] = useState<boolean>(true);
  const [isThinking, setIsThinking] = useState<boolean>(false);
  const [isTriaging, setIsTriaging] = useState<boolean>(false);
  const [isGeneratingBrief, setIsGeneratingBrief] = useState<boolean>(false);
  const [lastSyncSeconds, setLastSyncSeconds] = useState<number>(0);
  const [lastSyncTime, setLastSyncTime] = useState<number>(Date.now());

  // Upgraded Overlay States
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [focusOpen, setFocusOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);
  
  // Configuration Settings Modal States
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [apiKey, setApiKey] = useState<string>("");
  const [isSavingKey, setIsSavingKey] = useState<boolean>(false);

  // Mount the reactive accessibility preference hook
  useA11yPrefs();

  // Mount the global keyboard shortcuts hook
  useGlobalShortcuts({
    onPalette: () => setPaletteOpen(true),
    onFocus: () => setFocusOpen(true),
    onShortcuts: () => setShortcutsOpen(true),
    onCopilot: () => setCopilotOpen(true),
  });

  // Mappers to safely align backend models with frontend interfaces
  const mapBackendTask = (t: any): Task => ({
    id: t.id,
    title: t.title,
    description: t.description || "",
    deadline: t.deadline || t.created_at || new Date().toISOString(),
    estimatedHours: t.estimated_hours || 2,
    priority: t.priority || "medium",
  });

  const mapBackendGoal = (g: any): Goal => ({
    id: g.id,
    title: g.title,
    progress: g.progress || 0,
    targetDate: g.target_date || "Continuous",
  });

  const mapBackendAlert = (a: any): AlertItem => ({
    id: a.id,
    title: a.title,
    description: a.description || "",
    category: a.category || "task",
    actionLabel: a.actionLabel,
  });

  const mapBackendChat = (c: any): ChatMessage => ({
    role: c.role === "user" ? "user" : "assistant",
    content: c.content || "",
  });

  // Refresh all state from the backend API
  const refreshAll = async () => {
    setIsThinking(true);
    try {
      const [tasksRes, goalsRes, alertsRes, briefRes, chatRes] = await Promise.all([
        fetch(`${API_BASE}/api/tasks`),
        fetch(`${API_BASE}/api/goals`),
        fetch(`${API_BASE}/api/alerts`),
        fetch(`${API_BASE}/api/agents/morning-brief`),
        fetch(`${API_BASE}/api/chat/history`),
      ]);

      if (tasksRes.ok) {
        const tasksData = await tasksRes.json();
        setTasks(tasksData.map(mapBackendTask));
      }

      if (goalsRes.ok) {
        const goalsData = await goalsRes.json();
        setGoals(goalsData.map(mapBackendGoal));
      }

      if (alertsRes.ok) {
        const alertsData = await alertsRes.json();
        setAlerts(alertsData.map(mapBackendAlert));
      }

      if (briefRes.ok) {
        const briefData = await briefRes.json();
        if (briefData && briefData.narrative) {
          setMorningBriefText(briefData.narrative);
        }
      }

      if (chatRes.ok) {
        const chatData = await chatRes.json();
        setChatLog(chatData.map(mapBackendChat));
      }

      setLastSyncTime(Date.now());
      setLastSyncSeconds(0);
    } catch (e) {
      console.error("Error refreshing state from backend:", e);
    } finally {
      setIsThinking(false);
    }
  };

  // Check Backend Configuration & set up periodic poll
  useEffect(() => {
    const checkBackend = async () => {
      try {
        const res = await fetch(`${API_BASE}/health`);
        if (res.ok) {
          const data = await res.json();
          if (data.status === "healthy") {
            setIsDemoMode(data.mode === "demo");
            await refreshAll();
          }
        }
      } catch {
        console.log("Backend not running yet or unreachable. Defaulting to mock mode.");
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

  // Track seconds since last successful sync
  useEffect(() => {
    const timer = setInterval(() => {
      setLastSyncSeconds(Math.floor((Date.now() - lastSyncTime) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [lastSyncTime]);

  // Event Handlers
  const handleAddTask = async (title: string, description: string, hours: number, priority: Priority) => {
    setIsThinking(true);
    try {
      const res = await fetch(`${API_BASE}/api/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          deadline_label: "Tomorrow, 5:00 PM",
          estimated_hours: hours,
          priority,
        }),
      });

      if (res.ok) {
        await refreshAll();
      }
    } catch (e) {
      console.error("Failed to add task:", e);
    } finally {
      setIsThinking(false);
    }
  };

  const handleCompleteTask = async (id: string) => {
    setIsThinking(true);
    try {
      const res = await fetch(`${API_BASE}/api/tasks/${id}/complete`, {
        method: "POST",
      });
      if (res.ok) {
        await refreshAll();
      }
    } catch (e) {
      console.error("Failed to complete task:", e);
    } finally {
      setIsThinking(false);
    }
  };

  const handleLogGoalProgress = async (goalId: string) => {
    setIsThinking(true);
    try {
      const res = await fetch(`${API_BASE}/api/goals/${goalId}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delta: 5 }),
      });
      if (res.ok) {
        await refreshAll();
      }
    } catch (e) {
      console.error("Failed to log goal progress:", e);
      // Optimistic local state update in case of network issues
      setGoals((prev) =>
        prev.map((g) => (g.id === goalId ? { ...g, progress: Math.min(100, g.progress + 5) } : g))
      );
    } finally {
      setIsThinking(false);
    }
  };

  const handleAlertApprove = async (id: string) => {
    setIsThinking(true);
    try {
      const res = await fetch(`${API_BASE}/api/alerts/${id}/approve`, {
        method: "POST",
      });
      if (res.ok) {
        await refreshAll();
      }
    } catch (e) {
      console.error("Failed to approve alert:", e);
    } finally {
      setIsThinking(false);
    }
  };

  const handleAlertDismiss = async (id: string) => {
    setIsThinking(true);
    try {
      const res = await fetch(`${API_BASE}/api/alerts/${id}/dismiss`, {
        method: "POST",
      });
      if (res.ok) {
        await refreshAll();
      }
    } catch (e) {
      console.error("Failed to dismiss alert:", e);
    } finally {
      setIsThinking(false);
    }
  };

  const handleRunTriageAgent = async () => {
    setIsTriaging(true);
    try {
      const res = await fetch(`${API_BASE}/api/agents/triage`, {
        method: "POST",
      });
      if (res.ok) {
        await refreshAll();
      }
    } catch (e) {
      console.error("Error running inbox triage:", e);
    } finally {
      setIsTriaging(false);
    }
  };

  const handleRegenerateBrief = async () => {
    setIsGeneratingBrief(true);
    try {
      const res = await fetch(`${API_BASE}/api/agents/morning-brief`, {
        method: "POST",
      });
      if (res.ok) {
        await refreshAll();
      }
    } catch (e) {
      console.error("Error generating morning brief:", e);
    } finally {
      setIsGeneratingBrief(false);
    }
  };

  // Live Copilot chat message sending
  const handleSendMessage = async (message: string) => {
    // Append message to chatLog locally first
    setChatLog((prev) => [...prev, { role: "user", content: message }]);
    setIsThinking(true);
    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          history: [], // backend gathers full history
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.response) {
          setChatLog((prev) => [...prev, { role: "assistant", content: data.response }]);
        }
        await refreshAll();
      }
    } catch (err) {
      console.error("Failed to send copilot message:", err);
    } finally {
      setIsThinking(false);
    }
  };

  const handleSaveApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim()) return;

    setIsSavingKey(true);
    try {
      const res = await fetch(`${API_BASE}/api/config/key`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: apiKey }),
      });
      if (res.ok) {
        setIsDemoMode(false);
        setApiKey("");
        setIsSettingsOpen(false);
        await refreshAll();
      }
    } catch (err) {
      console.error("Failed to save API key to backend:", err);
    } finally {
      setIsSavingKey(false);
    }
  };

  // Handle Command Palette actions
  const handleCommandAction = async (id: string) => {
    if (id === "c1") {
      // Summarize day in 30 seconds
      await handleRegenerateBrief();
    } else if (id === "c2") {
      // Propose rescheduling: trigger first alert approval
      if (alerts.length > 0) {
        await handleAlertApprove(alerts[0].id);
      }
    } else if (id === "c3") {
      // Draft reply: open Copilot and pre-populate message
      setCopilotOpen(true);
      await handleSendMessage("Draft a reply to Sarah Kim regarding the auth latency regression.");
    } else if (id === "c4") {
      // Predict velocity: ask copilot
      setCopilotOpen(true);
      await handleSendMessage("What is your velocity prediction for our shipping timeline by Friday?");
    } else if (id === "c5" || id === "c6") {
      // Focus mode
      setFocusOpen(true);
    } else if (id === "c7") {
      // Open Inbox Triage
      // Highlight / scroll to right rail
      const inboxEl = document.querySelector('[aria-label="Inbox triage"]');
      inboxEl?.scrollIntoView({ behavior: "smooth" });
    } else if (id === "c8") {
      // Open Risk Alerts
      const alertsEl = document.querySelector('[aria-label="Agent telemetry and risk alerts"]');
      alertsEl?.scrollIntoView({ behavior: "smooth" });
    } else if (id === "c9") {
      // Create task from clipboard
      await handleAddTask("New Task from Clipboard", "Extracted via Quick Action Command Palette", 1.5, "medium");
    } else if (id === "c10") {
      // Archive all read
      await handleRunTriageAgent();
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-accent/30 font-sans">
      <a href="#main-content" className="skip-link">
        Skip to dashboard content
      </a>

      {/* Settings Credentials Modal Overlay */}
      {isSettingsOpen && (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-surface p-6 rounded-2xl ring-1 ring-white/10 max-w-md w-full space-y-4 shadow-[0_0_50px_rgba(0,0,0,0.8)] anim-slide-in-up">
            <div className="flex justify-between items-center border-b border-white/5 pb-2">
              <h3 className="text-base font-medium text-white">Gemini API Credentials</h3>
              <button
                onClick={() => setIsSettingsOpen(false)}
                className="text-dim hover:text-white text-xs font-mono cursor-pointer"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Unlock real-time proactive scheduling, live email triage, and active voice reasoning by configuring your personal Gemini API key.
            </p>
            <form onSubmit={handleSaveApiKey} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase tracking-wider text-dim">
                  Gemini API Key
                </label>
                <input
                  type="password"
                  required
                  placeholder="AIzaSy..."
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="w-full bg-background border border-white/5 rounded-lg px-3 py-2 text-xs text-foreground placeholder-dim focus:outline-none focus:border-accent/40"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(false)}
                  className="bg-surface-2 text-muted-foreground hover:text-foreground text-[11px] font-semibold px-4 py-2 rounded-lg ring-1 ring-white/5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingKey || !apiKey.trim()}
                  className="bg-accent hover:bg-accent/90 text-foreground text-[11px] font-semibold px-4 py-2 rounded-lg transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {isSavingKey ? "Configuring..." : "Save Configuration"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upgraded Top Nav */}
      <header role="banner">
        <TopNav
          isDemoMode={isDemoMode}
          isThinking={isThinking}
          onOpenPalette={() => setPaletteOpen(true)}
          onOpenFocus={() => setFocusOpen(true)}
          onOpenCopilot={() => setCopilotOpen(true)}
          onOpenA11y={() => setA11yOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
      </header>

      {/* Main Upgraded 3-Column Command Dashboard */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left column: Agent telemetry and alerts */}
        <aside role="complementary" aria-label="Agent telemetry and risk alerts">
          <AgentRail
            alerts={alerts}
            onAlertApprove={handleAlertApprove}
            onAlertDismiss={handleAlertDismiss}
            onVoiceResponse={refreshAll}
            tasksCount={tasks.length}
            lastSyncSeconds={lastSyncSeconds}
          />
        </aside>

        {/* Center column: Primary dashboard pane */}
        <main
          id="main-content"
          tabIndex={-1}
          aria-label="Dashboard"
          className="flex-1 flex flex-col min-w-0 overflow-y-auto outline-none"
        >
          <div className="p-8 pb-32 max-w-5xl mx-auto w-full space-y-8">
            {/* Streaming Executive Brief */}
            <ExecutiveBrief
              briefText={morningBriefText}
              isLoading={isGeneratingBrief}
              onRegenerate={handleRegenerateBrief}
            />

            {/* Smart Next Best Action Suggestion */}
            <NextBestAction onAccept={() => setFocusOpen(true)} />

            {/* Calendar Timeline and Meeting Prep Row */}
            <section aria-label="Day timeline and next meeting" className="grid grid-cols-1 lg:grid-cols-5 gap-5">
              <div className="lg:col-span-3">
                <DayTimeline />
              </div>
              <div className="lg:col-span-2">
                <MeetingPrep />
              </div>
            </section>

            {/* Goals and habits section */}
            <section aria-label="Goals and energy" className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {goals.slice(0, 2).map((g, i) => (
                <GoalCard
                  key={g.id}
                  goal={g}
                  delay={i * 120}
                  onLogProgress={handleLogGoalProgress}
                />
              ))}
              <FlowMeter />
            </section>

            {/* Active task priorities queue */}
            <TaskList
              tasks={tasks}
              onCompleteTask={handleCompleteTask}
              onAddTask={handleAddTask}
            />
          </div>
        </main>

        {/* Right column: Email commitments triage */}
        <aside role="complementary" aria-label="Inbox triage">
          <InboxTriage
            onAddTask={handleAddTask}
            onRunTriageAgent={handleRunTriageAgent}
            isTriaging={isTriaging}
          />
        </aside>
      </div>

      {/* Upgraded Dashboard Modal overlays */}
      <QuickCapture onOpenPalette={() => setPaletteOpen(true)} />
      
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onAction={handleCommandAction}
      />
      
      <FocusMode
        open={focusOpen}
        onClose={() => setFocusOpen(false)}
      />
      
      <ShortcutsHint
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
      
      <AICopilot
        open={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        chatLog={chatLog}
        onSendMessage={handleSendMessage}
        isThinking={isThinking}
      />
      
      <AccessibilitySettings
        open={a11yOpen}
        onClose={() => setA11yOpen(false)}
      />
    </div>
  );
}
