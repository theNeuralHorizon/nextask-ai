import { useEffect, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

interface NextBestActionProps {
  onAccept: () => void;
}

export function NextBestAction({ onAccept }: NextBestActionProps) {
  const [suggestion, setSuggestion] = useState<{ title: string; action: string; detail: string } | null>(null);

  useEffect(() => {
    const fetchSuggestion = async () => {
      try {
        const [tasksRes, alertsRes, briefRes] = await Promise.all([
          fetch(`${API_BASE}/api/tasks`),
          fetch(`${API_BASE}/api/alerts`),
          fetch(`${API_BASE}/api/agents/morning-brief`),
        ]);

        const tasks = tasksRes.ok ? await tasksRes.json() : [];
        const alerts = alertsRes.ok ? await alertsRes.json() : [];
        const brief = briefRes.ok ? await briefRes.json() : null;

        const pendingTasks = tasks.filter((t: any) => !t.completed);
        const criticalTasks = pendingTasks.filter((t: any) => t.priority === "critical" || t.priority === "high");

        if (alerts.length > 0) {
          const alert = alerts[0];
          setSuggestion({
            title: alert.category === "calendar" ? "Proactive Deconfliction" : "Action Required",
            action: alert.actionLabel || "Approve & Resolve",
            detail: alert.description,
          });
        } else if (criticalTasks.length > 0) {
          const top = criticalTasks[0];
          setSuggestion({
            title: "Priority Task",
            action: "Start Focus Mode",
            detail: `${top.title} (${top.estimated_hours}h estimated) — due ${top.deadline_label || "soon"}. Let's block focus time now.`,
          });
        } else if (brief && brief.narrative) {
          setSuggestion({
            title: "Morning Brief Insight",
            action: "Start Working",
            detail: brief.narrative.slice(0, 200),
          });
        } else {
          setSuggestion({
            title: "Get Started",
            action: "Open Command Palette",
            detail: "No tasks or alerts pending. Use the command palette to create a task or run an AI action.",
          });
        }
      } catch {
        setSuggestion({
          title: "Welcome to NexTask",
          action: "Open Command Palette",
          detail: "Connect to the backend to see personalized suggestions. Tap ⌘K to get started.",
        });
      }
    };
    fetchSuggestion();
    const interval = setInterval(fetchSuggestion, 15000);
    return () => clearInterval(interval);
  }, []);

  if (!suggestion) return null;

  return (
    <div className="p-4 rounded-xl bg-accent/[0.03] ring-1 ring-accent/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 anim-slide-in-up">
      <div className="flex gap-3 items-start">
        <div className="size-8 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
          <svg className="size-4 text-accent" viewBox="0 0 16 16" fill="currentColor">
            <path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16Zm.93-9.412-1 4.705c-.07.34.029.533.304.533.194 0 .487-.07.686-.246l-.088.416c-.287.346-.92.598-1.465.598-.703 0-1.002-.422-.808-1.319l.738-3.468c.064-.293.006-.399-.287-.47l-.451-.081.082-.381 2.29-.287zM8 5.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"/>
          </svg>
        </div>
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono text-accent uppercase tracking-wider font-semibold">
              {suggestion.title}
            </span>
            <span className="size-1 bg-accent/40 rounded-full" />
            <span className="text-[10px] font-mono text-dim uppercase tracking-wider">
              Recommended Action
            </span>
          </div>
          <p className="text-xs text-foreground font-medium leading-snug">
            {suggestion.detail}
          </p>
        </div>
      </div>

      <div className="flex gap-2 shrink-0 w-full sm:w-auto">
        <button
          onClick={onAccept}
          className="flex-1 sm:flex-initial text-[10px] font-mono uppercase tracking-widest bg-accent text-background hover:bg-accent/95 px-3 py-2 rounded-lg font-semibold active:scale-95 transition-all cursor-pointer"
        >
          {suggestion.action}
        </button>
      </div>
    </div>
  );
}
