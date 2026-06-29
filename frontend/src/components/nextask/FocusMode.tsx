import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export function FocusMode({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(true);
  const [taskName, setTaskName] = useState("Deep Work");
  const [taskMeta, setTaskMeta] = useState("Focus block");

  useEffect(() => {
    if (open) {
      setSeconds(25 * 60);
      setRunning(true);
      // Fetch the highest priority task for display
      fetch(`${API_BASE}/api/tasks`).then(r => r.ok && r.json()).then(tasks => {
        if (tasks && tasks.length > 0) {
          const pending = tasks.filter((t: any) => !t.completed);
          if (pending.length > 0) {
            const top = pending.sort((a: any, b: any) => {
              const pri: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
              return (pri[a.priority] || 2) - (pri[b.priority] || 2);
            })[0];
            setTaskName(top.title);
            setTaskMeta(`${top.estimated_hours}h · ${top.priority} priority`);
          }
        }
      }).catch(() => {});
    }
  }, [open]);

  useEffect(() => {
    if (!open || !running) return;
    const t = setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [open, running]);

  if (!open) return null;

  const total = 25 * 60;
  const pct = ((total - seconds) / total) * 100;
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  const R = 140;
  const C = 2 * Math.PI * R;
  const dash = (pct / 100) * C;

  return (
    <div className="fixed inset-0 z-[110] bg-background/95 backdrop-blur-xl grid place-items-center anim-slide-in-up">
      <button
        onClick={onClose}
        className="absolute top-6 right-6 text-[11px] font-mono text-dim hover:text-foreground px-3 py-1.5 rounded-md ring-1 ring-white/10"
      >
        EXIT FOCUS · ESC
      </button>

      <div className="absolute top-6 left-6 flex items-center gap-2">
        <span className="size-2 rounded-full bg-success animate-pulse" />
        <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-success">Flow Protocol Active</span>
      </div>

      <div className="text-center space-y-10">
        <div className="space-y-2">
          <p className="text-[11px] font-mono uppercase tracking-[0.3em] text-dim">Current Block</p>
          <h2 className="text-2xl font-medium">{taskName}</h2>
          <p className="text-sm text-muted-foreground">{taskMeta}</p>
        </div>

        <div className="relative size-[320px] mx-auto">
          <svg viewBox="0 0 320 320" className="size-full -rotate-90">
            <circle cx="160" cy="160" r={R} fill="none" stroke="var(--surface)" strokeWidth="6" />
            <circle
              cx="160" cy="160" r={R}
              fill="none" stroke="var(--accent)" strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${C}`}
              style={{ transition: "stroke-dasharray 0.9s linear", filter: "drop-shadow(0 0 14px rgba(59,130,246,0.5))" }}
            />
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <div className="text-center">
              <p className="font-mono text-7xl font-medium tabular-nums tracking-tight">
                {mm}:{ss}
              </p>
              <p className="text-[11px] font-mono text-dim uppercase tracking-[0.25em] mt-2">
                {seconds === 0 ? "Cycle complete" : running ? "Deep work" : "Paused"}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => setRunning((r) => !r)}
            className={cn(
              "px-5 py-2 rounded-lg text-xs font-semibold ring-1 transition-colors",
              running
                ? "bg-warn/10 text-warn ring-warn/20"
                : "bg-accent text-accent-foreground ring-accent",
            )}
          >
            {running ? "Pause" : "Resume"}
          </button>
          <button
            onClick={() => setSeconds(25 * 60)}
            className="px-5 py-2 bg-surface ring-1 ring-white/10 text-xs font-semibold rounded-lg text-muted-foreground hover:text-foreground"
          >
            Reset
          </button>
        </div>

        <div className="flex items-center justify-center gap-6 text-[10px] font-mono uppercase tracking-[0.2em] text-dim">
          <span>· Slack muted</span>
          <span>· Calendar holds</span>
          <span>· Notifications paused</span>
        </div>
      </div>
    </div>
  );
}
