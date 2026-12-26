import { useState } from "react";
import { VoiceOrb } from "./VoiceOrb";
import { cn } from "@/lib/utils";

export interface AlertItem {
  id: string;
  title: string;
  description: string;
  category: "calendar" | "goal" | "task" | "critical" | "warning" | "productivity";
  actionLabel?: string;
}

interface AgentStatus {
  status: "idle" | "running" | "listening" | "error";
  last_run: string | null;
  last_result: string;
  last_run_display: string;
}

interface AgentRailProps {
  alerts: AlertItem[];
  onAlertApprove: (id: string) => Promise<void>;
  onAlertDismiss: (id: string) => Promise<void>;
  onVoiceResponse: (heard: string, response: string) => void;
  tasksCount: number;
  lastSyncSeconds: number;
  agentStatus?: Record<string, AgentStatus>;
  statusError?: boolean;
  isGeneratingBrief?: boolean;
}

export function AgentRail({
  alerts,
  onAlertApprove,
  onAlertDismiss,
  onVoiceResponse,
  tasksCount,
  lastSyncSeconds,
  agentStatus = {},
  statusError = false,
  isGeneratingBrief = false,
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
  const lastSyncText =
    lastSyncSeconds < 5 ? "Just now" :
    lastSyncSeconds < 60 ? `${lastSyncSeconds}s ago` :
    `${Math.floor(lastSyncSeconds / 60)}m ago`;

  const hasCritical = alerts.some(a => a.category === "critical");
  const hasWarning = alerts.some(a => a.category === "warning" || a.category === "calendar" || a.category === "task" || alerts.length > 0);
  
  const riskScoreText = hasCritical ? "Critical" : hasWarning ? "Elevated" : "Minimal";
  const riskTone = hasCritical || hasWarning ? ("warn" as const) : ("dim" as const);

  const telemetryData = [
    { label: "Active Risks", value: alerts.length.toString(), tone: alerts.length > 0 ? "warn" : ("dim" as const) },
    { label: "Risk Score", value: riskScoreText, tone: riskTone },
    { label: "Pending Tasks", value: tasksCount.toString(), tone: "accent" as const },
    { label: "Last Sync", value: lastSyncText, tone: ("dim" as const) },
  ];

  // Build a real thinking trace from live agent status
  const buildThinkingTrace = (): string => {
    const agentNames: Record<string, string> = {
      sentinel: "Deadline Sentinel",
      triage: "Inbox Triage Agent",
      brief: "Morning Brief Agent",
      voice: "Voice AI",
    };

    // Find the most recently active agent
    const activeAgent = Object.entries(agentStatus).find(
      ([, s]) => s.status === "running" || s.status === "listening"
    );

    if (activeAgent) {
      const [key, s] = activeAgent;
      return `${agentNames[key] || key}: ${s.last_result}`;
    }

    // Find the most recently completed agent
    const recentAgents = Object.entries(agentStatus)
      .filter(([, s]) => s.last_run !== null)
      .sort((a, b) => {
        const ta = new Date(a[1].last_run!).getTime();
        const tb = new Date(b[1].last_run!).getTime();
        return tb - ta;
      });

    if (recentAgents.length > 0) {
      const [key, s] = recentAgents[0];
      return `${agentNames[key] || key} (${s.last_run_display}): ${s.last_result}`;
    }

    if (alerts.length > 0) {
      const primary = alerts[0];
      if (primary.category === "calendar") {
        return "Sentinel: Calendar conflict detected — engineering sync overlaps with deadline block. Reschedule proposal drafted.";
      } else if (primary.category === "task") {
        return `Sentinel: High-risk task "${primary.title.replace("✨ ", "")}" — estimated hours exceed available free time. Action required.`;
      } else if (primary.category === "goal") {
        return "Sentinel: Goal slippage detected — learning milestones behind target. Study block recommendation prepared.";
      }
    }

    return "All agents nominal. Scanning inbox, calendar, and task deadlines in the background.";
  };

  const thinkingTraceText = buildThinkingTrace();

  // Check if any agent is running
  const isAnyAgentRunning = Object.values(agentStatus).some(
    (s) => s.status === "running" || s.status === "listening"
  );

  return (
    <aside className="w-80 shrink-0 border-r border-white/5 flex flex-col p-6 gap-8 overflow-y-auto bg-background" aria-label="Agent telemetry and risk alerts">
      {/* Voice Orb */}
      <VoiceOrb
        onResponseReceived={onVoiceResponse}
        isGeneratingBrief={isGeneratingBrief}
        activeRisksCount={alerts.length}
      />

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

      {/* Real Agent Status Grid */}
      {Object.keys(agentStatus).length > 0 && (
        <div className="space-y-3">
          <h3 className="text-[10px] font-semibold text-dim uppercase tracking-[0.2em] px-1">
            Agent Status
          </h3>
          <div className="space-y-1.5">
            {Object.entries(agentStatus).map(([key, s]) => {
              const agentNames: Record<string, string> = {
                sentinel: "Sentinel",
                triage: "Inbox AI",
                brief: "Brief AI",
                voice: "Voice AI",
              };
              const isRunning = s.status === "running" || s.status === "listening";
              return (
                <div key={key} className="flex items-center justify-between p-2.5 rounded-md bg-white/[0.02] ring-1 ring-white/5 gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={cn(
                      "size-1.5 rounded-full shrink-0",
                      isRunning && "bg-success animate-pulse shadow-[0_0_8px_#10b981]",
                      s.status === "idle" && "bg-success/60",
                      s.status === "error" && "bg-critical",
                      !s.last_run && "bg-dim",
                    )} />
                    <span className="text-[10px] font-mono text-muted-foreground truncate">
                      {agentNames[key] || key}
                    </span>
                  </div>
                  <span className={cn(
                    "text-[9px] font-mono shrink-0",
                    isRunning ? "text-accent" : "text-dim",
                  )}>
                    {isRunning ? "RUNNING" : s.last_run_display}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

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
                  "p-3 rounded-lg space-y-2.5 anim-slide-in-left transition-all duration-350",
                  a.category === "critical"
                    ? "bg-critical/[0.04] ring-1 ring-critical/20"
                    : "bg-warn/[0.04] ring-1 ring-warn/20",
                  isPending && "opacity-50 scale-95"
                )}
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className="flex gap-2 items-start">
                  <svg className={cn("size-4 shrink-0 mt-0.5", a.category === "critical" ? "text-critical" : "text-warn")} viewBox="0 0 16 16" fill="currentColor">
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

      {/* Bottom Thinking Trace — now powered by real agent status */}
      <div className="mt-auto p-3 rounded-lg bg-accent/[0.04] ring-1 ring-accent/15 space-y-1.5">
        <div className="flex items-center gap-1.5">
          <span className={cn(
            "size-1.5 rounded-full",
            isAnyAgentRunning ? "bg-accent animate-ping" : "bg-accent animate-pulse",
          )} />
          <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-accent">
            {isAnyAgentRunning ? "Agent Running" : "Thinking Trace"}
          </span>
          {statusError && (
            <span className="ml-auto text-[9px] text-critical font-mono">offline</span>
          )}
        </div>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          {thinkingTraceText}
        </p>
      </div>
    </aside>
  );
}
