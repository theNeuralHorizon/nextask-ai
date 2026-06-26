import { useState } from "react";
import { VoiceOrb } from "./VoiceOrb";
import { cn } from "@/lib/utils";

export interface AlertItem {
  id: string;
  title: string;
  description: string;
  category: "calendar" | "goal" | "task";
  actionLabel?: string;
}

interface AgentRailProps {
  alerts: AlertItem[];
  onAlertApprove: (id: string) => Promise<void>;
  onAlertDismiss: (id: string) => Promise<void>;
  onVoiceResponse: () => void;
  tasksCount: number;
  lastSyncSeconds: number;
}

export function AgentRail({
  alerts,
  onAlertApprove,
  onAlertDismiss,
  onVoiceResponse,
  tasksCount,
  lastSyncSeconds,
}: AgentRailProps) {
  const [actioning, setActioning] = useState<Set<string>>(new Set());

  const handleApproveClick = async (id: string) => {
    setActioning((s) => new Set(s).add(id));
    await onAlertApprove(id);
    setActioning((s) => {
      const next = new Set(s);
      next.delete(id);
      return next;
    });
  };

  const handleDismissClick = async (id: string) => {
    setActioning((s) => new Set(s).add(id));
    await onAlertDismiss(id);
    setActioning((s) => {
      const next = new Set(s);
      next.delete(id);
      return next;
    });
  };

  // Compute dynamic telemetry values from actual state
  const riskScore = alerts.length > 0 ? "Elevated" : "Minimal";
  const riskTone = alerts.length > 0 ? "warn" : "accent";
  
  const lastSyncText = 
    lastSyncSeconds < 5 ? "Just now" :
    lastSyncSeconds < 60 ? `${lastSyncSeconds}s ago` :
    `${Math.floor(lastSyncSeconds / 60)}m ago`;

  const telemetryData = [
    { label: "Active Risks", value: alerts.length.toString(), tone: alerts.length > 0 ? "warn" : ("dim" as const) },
    { label: "Risk Score", value: riskScore, tone: riskTone },
    { label: "Pending Tasks", value: tasksCount.toString(), tone: "accent" as const },
    { label: "Last Sync", value: lastSyncText, tone: ("dim" as const) },
  ];

  // Dynamic thinking trace based on live system state
  let thinkingTraceText = "All engines nominal. Scanning inbox and calendar in background for scheduling conflicts.";
  if (alerts.length > 0) {
    const primaryAlert = alerts[0];
    if (primaryAlert.category === "calendar") {
      thinkingTraceText = `Detected conflict: Engineering sync overlaps with budget deadlines. Drafted focus block rescheduling proposal.`;
    } else if (primaryAlert.category === "task") {
      thinkingTraceText = `Analyzed task load: "${primaryAlert.title.replace("✨ ", "")}" has high estimated hours relative to free calendar slots. Recommend split.`;
    } else if (primaryAlert.category === "goal") {
      thinkingTraceText = `Habit slippage: Learning milestones lagging behind target date. Prepared calendar study block recommendation.`;
    }
  }

  return (
    <aside className="w-80 shrink-0 border-r border-white/5 flex flex-col p-6 gap-8 overflow-y-auto bg-background">
      {/* Voice Orb */}
      <VoiceOrb onResponseReceived={onVoiceResponse} />

      {/* Telemetry Section */}
      <div className="space-y-3">
        <h3 className="text-[10px] font-semibold text-dim uppercase tracking-[0.2em] px-1">
          Telemetry
        </h3>
        <div className="space-y-1.5 font-mono text-[11px]">
          {telemetryData.map((t) => (
            <div key={t.label} className="flex justify-between p-2.5 rounded-md bg-white/[0.03] ring-1 ring-white/5">
              <span className="text-muted-foreground">{t.label}</span>
              <span className={cn(
                t.tone === "accent" && "text-accent",
                t.tone === "warn" && "text-critical font-medium",
                t.tone === "dim" && "text-dim",
              )}>{t.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Proactive Risk Alerts Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-[10px] font-semibold text-dim uppercase tracking-[0.2em]">
            Risk Alerts
          </h3>
          <span className={cn(
            "text-[10px] font-mono",
            alerts.length > 0 ? "text-critical font-medium" : "text-dim"
          )}>
            {alerts.length} active
          </span>
        </div>
        
        <div className="space-y-2.5">
          {alerts.map((a, i) => {
            const isPending = actioning.has(a.id);
            return (
              <div
                key={a.id}
                className={cn(
                  "p-3 rounded-lg bg-critical/[0.04] ring-1 ring-critical/20 space-y-2.5 anim-slide-in-left transition-all duration-350",
                  isPending && "opacity-50 scale-95"
                )}
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className="flex gap-2 items-start">
                  <svg className="size-4 shrink-0 text-critical mt-0.5" viewBox="0 0 16 16" fill="currentColor">
                    <path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Zm.75 4v3.5a.75.75 0 0 1-1.5 0V5a.75.75 0 0 1 1.5 0ZM8 11a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z" />
                  </svg>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-foreground">{a.title}</p>
                    <p className="text-[11px] leading-relaxed text-muted-foreground">{a.description}</p>
                  </div>
                </div>
                <div className="flex gap-2 pt-0.5">
                  <button
                    disabled={isPending}
                    onClick={() => handleApproveClick(a.id)}
                    className="flex-1 py-1.5 bg-foreground text-background text-[10px] font-semibold rounded-md transition-transform active:scale-95 hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {a.actionLabel || "Approve"}
                  </button>
                  <button
                    disabled={isPending}
                    onClick={() => handleDismissClick(a.id)}
                    className="flex-1 py-1.5 bg-surface-2 text-muted-foreground text-[10px] font-semibold rounded-md ring-1 ring-white/5 hover:text-foreground transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            );
          })}
          
          {alerts.length === 0 && (
            <div className="p-4 rounded-lg border border-dashed border-white/10 text-center">
              <p className="text-[11px] text-dim">All clear. No risks detected.</p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Thinking Trace */}
      <div className="mt-auto p-3 rounded-lg bg-accent/[0.04] ring-1 ring-accent/15 space-y-1.5">
        <div className="flex items-center gap-1.5">
          <span className="size-1.5 bg-accent rounded-full animate-pulse" />
          <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-accent">
            Thinking Trace
          </span>
        </div>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          {thinkingTraceText}
        </p>
      </div>
    </aside>
  );
}
