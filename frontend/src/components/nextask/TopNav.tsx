import { useEffect, useState } from "react";
import { MomentumStreak } from "./MomentumStreak";
import { cn } from "@/lib/utils";

interface TopNavProps {
  isDemoMode: boolean;
  onOpenPalette: () => void;
}

export function TopNav({
  isDemoMode,
  onOpenPalette,
}: TopNavProps) {
  const [time, setTime] = useState("");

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
          className="bg-surface ring-1 ring-white/10 px-3 py-1.5 rounded-md flex items-center gap-2 hover:ring-white/20 transition-colors cursor-pointer text-muted-foreground hover:text-foreground"
          title="Open Command Palette (⌘K)"
        >
          <span className="text-[11px] font-mono">⌘K quick capture</span>
        </button>

        {/* Gemini API Status Badge */}
        <div
          className={cn(
            "text-[10px] font-mono uppercase tracking-[0.18em] px-2.5 py-1.5 rounded-md ring-1 flex items-center gap-1.5",
            isDemoMode
              ? "bg-critical/5 text-critical ring-critical/20"
              : "bg-success/5 text-success ring-success/20"
          )}
          title={isDemoMode ? "Backend operating in Demo/Fallback mode" : "Gemini API active via Cloud Run"}
        >
          <span className={cn(
            "size-1.5 rounded-full",
            isDemoMode ? "bg-critical" : "bg-success animate-pulse gemini-dot shadow-[0_0_8px_#10b981]"
          )} />
          {isDemoMode ? "GEMINI OFFLINE" : "GEMINI LIVE"}
        </div>
      </div>
    </nav>
  );
}
