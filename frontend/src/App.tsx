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
import { DayTimeline, type CalendarEvent } from "@/components/nextask/DayTimeline";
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
import { apiFetch } from "@/lib/api";
import { formatDue, parseDue } from "@/lib/due";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export default function App() {
  // App Core States
  const [tasks, setTasks] = useState<Task[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [morningBriefText, setMorningBriefText] = useState<string>("");
  const [chatLog, setChatLog] = useState<ChatMessage[]>([]);
  
  // Connection and Loading States
  const [isDemoMode, setIsDemoMode] = useState<boolean>(true);
  const [isThinking, setIsThinking] = useState<boolean>(false);
  const [isTriaging, setIsTriaging] = useState<boolean>(false);
  const [isGeneratingBrief, setIsGeneratingBrief] = useState<boolean>(false);
  const [lastSyncSeconds, setLastSyncSeconds] = useState<number>(0);
  const [lastSyncTime, setLastSyncTime] = useState<number>(Date.now());

  // Overlay States
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [focus, setFocus] = useState<{ task?: Task; minutes: number } | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [finishedTask, setFinishedTask] = useState<Task | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Agent Status States
  const [agentStatus, setAgentStatus] = useState<Record<string, any>>({});
  const [statusError, setStatusError] = useState<boolean>(false);

  // Mount the reactive accessibility preference hook
  useA11yPrefs();

  // Mount the global keyboard shortcuts hook
  useGlobalShortcuts({
    onPalette: () => setPaletteOpen(true),
    onFocus: () => setFocus({ task: nextTask, minutes: 25 }),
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
    try {
      const [tasksRes, goalsRes, alertsRes, chatRes, statusRes, eventsRes] = await Promise.all([
        apiFetch("/api/tasks"),
        apiFetch("/api/goals"),
        apiFetch("/api/alerts"),
        apiFetch("/api/chat/history"),
        apiFetch("/api/agents/status"),
        apiFetch("/api/calendar/events"),
      ]);

      if (eventsRes.ok) setEvents(await eventsRes.json());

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

      if (chatRes.ok) {
        const chatData = await chatRes.json();
        setChatLog(chatData.map(mapBackendChat));
      }

      if (statusRes.ok) {
        setAgentStatus(await statusRes.json());
        setStatusError(false);
      } else {
        setStatusError(true);
      }

      setLastSyncTime(Date.now());
      setLastSyncSeconds(0);
    } catch (e) {
      console.error("Error refreshing state from backend:", e);
      setStatusError(true);
    }
  };

  // Compile the brief once per visit. It changes when the visitor regenerates it.
  useEffect(() => {
    setIsGeneratingBrief(true);
    apiFetch("/api/agents/morning-brief")
      .then((res) => (res.ok ? res.json() : null))
      .then((brief) => setMorningBriefText(brief?.narrative ?? ""))
      .catch((e) => console.error("Error generating morning brief on load:", e))
      .finally(() => setIsGeneratingBrief(false));
  }, []);

  // Check Backend Configuration & set up periodic poll
  useEffect(() => {
    const checkBackend = async () => {
      try {
        const res = await apiFetch("/health");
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track seconds since last successful sync
  useEffect(() => {
    const timer = setInterval(() => {
      setLastSyncSeconds(Math.floor((Date.now() - lastSyncTime) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [lastSyncTime]);

  // Event Handlers
  const handleAddTask = async (title: string, description: string, hours: number, priority: Priority, due?: Date) => {
    const deadline = due ?? new Date(Date.now() + 24 * 60 * 60 * 1000);
    setIsThinking(true);
    try {
      const res = await apiFetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          deadline: deadline.toISOString(),
          deadline_label: formatDue(deadline),
          estimated_hours: hours,
          priority,
        }),
      });
      if (!res.ok) throw new Error(`The backend answered ${res.status}`);
      await refreshAll();
    } catch (e) {
      setNotice("The task was not saved. Please try again.");
      throw e;
    } finally {
      setIsThinking(false);
    }
  };

  const handleCompleteTask = async (id: string) => {
    setIsThinking(true);
    try {
      const res = await apiFetch(`/api/tasks/${id}/complete`, {
        method: "POST",
      });
      if (res.ok) {
        // A second click reopens the task, and then there is nothing to ask.
        const { completed } = await res.json();
        setFinishedTask((completed && tasks.find((t) => t.id === id)) || null);
        await refreshAll();
      }
    } catch (e) {
      console.error("Failed to complete task:", e);
    } finally {
      setIsThinking(false);
    }
  };

  const handleRecordHours = async (hours: number) => {
    if (!finishedTask) return;
    try {
      const res = await apiFetch(`/api/tasks/${finishedTask.id}/hours`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hours }),
      });
      if (!res.ok) throw new Error(`The backend answered ${res.status}`);
      setNotice(`Saved: ${hours}h spent, ${finishedTask.estimatedHours}h planned.`);
      setFinishedTask(null);
    } catch (e) {
      console.error("Failed to record the hours:", e);
      setNotice("The hours were not saved. Please try again.");
    }
  };

  const handleLogGoalProgress = async (goalId: string) => {
    setIsThinking(true);
    try {
      const res = await apiFetch(`/api/goals/${goalId}/progress`, {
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
      const res = await apiFetch(`/api/alerts/${id}/approve`, {
        method: "POST",
      });
      if (!res.ok) throw new Error(`The backend answered ${res.status}`);
      const data = await res.json();
      if (data.message) setNotice(data.message);
      await refreshAll();
    } catch (e) {
      console.error("Failed to approve alert:", e);
      setNotice("That did not work. Please try again.");
    } finally {
      setIsThinking(false);
    }
  };

  const handleAlertDismiss = async (id: string) => {
    setIsThinking(true);
    try {
      const res = await apiFetch(`/api/alerts/${id}/dismiss`, {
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
      const res = await apiFetch("/api/agents/triage", {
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
      const res = await apiFetch("/api/agents/morning-brief", {
        method: "POST",
      });
      if (res.ok) {
        setMorningBriefText((await res.json()).narrative);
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
      const res = await apiFetch("/api/chat", {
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

  // Handle voice response — log the conversation to chat history and refresh state
  const handleVoiceResponse = async (heard: string, _aiResponse: string) => {
    // Voice conversations are already logged server-side by the voice handler.
    // We just need to refresh local state to show the new chat messages.
    await refreshAll();
    // If the user asked something task-related, open copilot to show the exchange
    if (heard) {
      setCopilotOpen(true);
    }
  };


  // Handle Command Palette actions
  const handleCommandAction = async (id: string) => {
    if (id === "c1") {
      await handleRegenerateBrief();
    } else if (id === "c2") {
      if (alerts.length > 0) await handleAlertApprove(alerts[0].id);
      else setNotice("There are no risks to resolve.");
    } else if (id === "c3") {
      await handleAsk("Draft a reply to Sarah Kim regarding the auth latency regression.");
    } else if (id === "c4") {
      await handleAsk("What is your velocity prediction for our shipping timeline by Friday?");
    } else if (id === "c5" || id === "c6") {
      setFocus({ task: nextTask, minutes: id === "c5" ? 25 : 90 });
    } else if (id === "c7") {
      const inboxEl = document.querySelector('[aria-label="Inbox triage"]');
      inboxEl?.scrollIntoView({ behavior: "smooth" });
    } else if (id === "c8") {
      const alertsEl = document.querySelector('[aria-label="Agent telemetry and risk alerts"]');
      alertsEl?.scrollIntoView({ behavior: "smooth" });
    } else if (id === "c9") {
      const text = (await navigator.clipboard.readText().catch(() => "")).trim();
      if (!text) {
        setNotice("There is no text on the clipboard, or the browser did not allow reading it.");
        return;
      }
      const title = text.split("\n")[0].slice(0, 120);
      await handleAddTask(title, text, 1.5, "medium", parseDue(text) ?? undefined).catch(console.error);
    } else if (id === "c10") {
      setA11yOpen(true);
    }
  };

  const handleAsk = async (question: string) => {
    setCopilotOpen(true);
    await handleSendMessage(question);
  };

  const PRIORITY_ORDER: Priority[] = ["critical", "high", "medium", "low"];
  const nextTask = [...tasks].sort(
    (a, b) => PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority),
  )[0] as Task | undefined;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-accent/30 font-sans">
      <a href="#main-content" className="skip-link">
        Skip to dashboard content
      </a>

      {/* Top Nav */}
      <header role="banner">
        <TopNav
          isDemoMode={isDemoMode}
          onOpenPalette={() => setPaletteOpen(true)}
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
            onVoiceResponse={handleVoiceResponse}
            tasksCount={tasks.length}
            lastSyncSeconds={lastSyncSeconds}
            agentStatus={agentStatus}
            statusError={statusError}
            isGeneratingBrief={isGeneratingBrief}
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
            <NextBestAction
              alerts={alerts}
              nextTask={nextTask}
              onApprove={handleAlertApprove}
              onFocus={(task) => setFocus({ task, minutes: 25 })}
              onOpenPalette={() => setPaletteOpen(true)}
            />

            {/* Calendar Timeline and Meeting Prep Row */}
            <section aria-label="Day timeline and next meeting" className="grid grid-cols-1 lg:grid-cols-5 gap-5">
              <div className="lg:col-span-3">
                <DayTimeline events={events} />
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
              <FlowMeter tasks={tasks} alerts={alerts} />
            </section>

            {/* Active task priorities queue */}
            <TaskList
              tasks={tasks}
              onCompleteTask={handleCompleteTask}
              finishedTask={finishedTask}
              onRecordHours={handleRecordHours}
              onSkipHours={() => setFinishedTask(null)}
              onAddTask={handleAddTask}
              onFocusTask={(task) => setFocus({ task, minutes: 25 })}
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
      <QuickCapture
        onOpenPalette={() => setPaletteOpen(true)}
        onAddTask={handleAddTask}
      />
      
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onAction={handleCommandAction}
        onAsk={handleAsk}
      />
      
      {focus && <FocusMode task={focus.task} minutes={focus.minutes} onClose={() => setFocus(null)} />}
      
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

      <div role="status" className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[105] pointer-events-none">
        {notice && (
          <p className="max-w-[80vw] px-4 py-2.5 rounded-xl bg-surface-2 ring-1 ring-white/15 shadow-2xl text-xs text-foreground">
            {notice}
          </p>
        )}
      </div>
    </div>
  );
}
