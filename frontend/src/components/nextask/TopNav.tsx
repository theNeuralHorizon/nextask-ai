import { useEffect, useState } from "react";
import { MomentumStreak } from "./MomentumStreak";
import { cn } from "@/lib/utils";

interface TopNavProps {
  isDemoMode: boolean;
  isThinking: boolean;
  agentStatus?: Record<string, any>;
  onOpenPalette: () => void;
  onOpenFocus: () => void;
  onOpenCopilot: () => void;
  onOpenA11y: () => void;
}

export function TopNav({
  isDemoMode,
  isThinking: parentIsThinking,
  agentStatus = {},
  onOpenPalette,
  onOpenFocus,
  onOpenCopilot,
  onOpenA11y,
}: TopNavProps) {
  // Check if any agent is running
  const activeAgent = Object.entries(agentStatus).find(
    ([, s]) => s.status === "running" || s.status === "listening"
  );
  const isThinking = parentIsThinking || !!activeAgent;

  // Cycle through background standby/idle states
  const IDLE_STATES = ["OS_NOMINAL", "STANDBY", "MONITORING"];
  const [idx, setIdx] = useState(0);
  const [time, setTime] = useState("");

  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % IDLE_STATES.length), 4000);
    return () => clearInterval(t);
  }, []);

  const getThinkingDisplay = () => {
    if (activeAgent) {
      const [key] = activeAgent;
      const agentNames: Record<string, string> = {
        sentinel: "RISK_EVAL",
        triage: "INBOX_SCAN",
        brief: "BRIEF_COMPOSE",
        voice: "VOICE_ACTIVE",
      };
      return agentNames[key] || "PROCESSING...";
    }
    return IDLE_STATES[idx];
  };

  // Update clock every second
  useEffect(() => {
    const update = () => {
      const d = new Date();
      setTime(
        d.toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      );
    };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <nav className="h-14 border-b border-white/5 flex items-center justify-between px-6 bg-background/60 backdrop-blur-md sticky top-0 z-40">
      {/* Brand & System Status */}
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <div className="size-2 rounded-full bg-accent shadow-[0_0_10px_#3b82f6]" />
          <span className="text-sm font-semibold tracking-tight text-white">
            NEXTASK / OS
          </span>
        </div>
        
        <div className="h-4 w-px bg-white/10 hidden sm:block" />
        
        <div className="hidden sm:flex items-center gap-3 text-[10px] font-medium text-muted-foreground uppercase tracking-[0.18em]">
          <span>System Active</span>
          <span className="text-dim">/</span>
          <span>Mid-Day Cycle</span>
          <span className="text-dim">/</span>
          <span className="font-mono normal-case tracking-tight">{time}</span>
        </div>
      </div>

      {/* Advanced Action Panel */}
      <div className="flex items-center gap-2.5">
        <MomentumStreak />

        {/* Command Palette Trigger */}
        <button
          onClick={onOpenPalette}
          className="bg-surface ring-1 ring-white/10 px-3 py-1.5 rounded-md flex items-center gap-2 hover:ring-white/20 transition-colors cursor-pointer"
          title="Open Command Palette (⌘K)"
        >
          <svg className="size-3 text-dim" viewBox="0 0 16 16" fill="currentColor">
            <path d="M11 2a5 5 0 1 0 3.196 8.832l2.486 2.486a1 1 0 0 0 1.414-1.414l-2.486-2.486A5 5 0 0 0 11 2Zm-3 5a3 3 0 1 1 6 0 3 3 0 0 1-6 0Z" />
          </svg>
          <span className="text-[11px] text-dim hidden md:inline">Ask agent or run…</span>
          <kbd className="text-[9px] font-mono text-dim px-1.5 py-0.5 rounded bg-surface-2 ring-1 ring-white/10 ml-4 hidden md:inline">⌘K</kbd>
        </button>

        {/* Copilot Sidebar Trigger */}
        <button
          onClick={onOpenCopilot}
          className="bg-accent/10 ring-1 ring-accent/20 px-3 py-1.5 rounded-md text-[11px] font-semibold text-accent hover:bg-accent/15 transition-colors flex items-center gap-1.5 cursor-pointer"
          title="Open AI Copilot"
        >
          <span className={cn("size-1.5 rounded-full bg-accent", isThinking ? "animate-ping" : "animate-pulse")} />
          Copilot
        </button>

        {/* Focus Mode Trigger */}
        <button
          onClick={onOpenFocus}
          className="bg-warn/10 ring-1 ring-warn/20 px-3 py-1.5 rounded-md text-[11px] font-semibold text-warn hover:bg-warn/15 transition-colors cursor-pointer"
          title="Enter Focus Mode (F)"
        >
          ◐ Focus
        </button>

        {/* Accessibility Panel Trigger */}
        <button
          onClick={onOpenA11y}
          aria-label="Open accessibility settings"
          title="Accessibility (reduced motion, larger text, high contrast)"
          className="bg-surface ring-1 ring-white/10 size-8 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:ring-white/20 transition-colors focus-visible:outline-none focus-visible:ring-accent cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="12" cy="4" r="1.6" fill="currentColor" />
            <path d="M5 8.5h14M9 22l3-8 3 8M9.5 13.5h5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        {/* Separator */}
        <div className="h-4 w-px bg-white/10 hidden md:block" />

        {/* Rotating Thinking Chip */}
        <div className="hidden lg:flex bg-surface ring-1 ring-white/5 px-3 py-1.5 rounded-md items-center gap-2">
          <div className={cn("size-3 rounded-full border-2 border-accent/30 border-t-accent", isThinking && "animate-spin")} />
          <span className="text-[11px] font-mono text-muted-foreground tracking-tight w-28 truncate text-left">
            <span>{getThinkingDisplay()}</span>
          </span>
        </div>

        {/* API Key Status Badge — non-interactive, shows backend state */}
        <div
          className={cn(
            "text-[10px] font-mono uppercase tracking-[0.18em] px-2.5 py-1.5 rounded-md ring-1 hidden md:inline-block",
            isDemoMode
              ? "bg-critical/5 text-critical ring-critical/20"
              : "bg-success/5 text-success ring-success/20"
          )}
          title={isDemoMode ? "Backend API key not set in .env" : "Gemini API active via backend .env"}
        >
          {isDemoMode ? "DEMO" : "GEMINI"}
        </div>
      </div>
    </nav>
  );
}
