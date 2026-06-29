import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

type Block = {
  id: string;
  label: string;
  start: number;
  end: number;
  tone: "accent" | "warn" | "critical" | "dim" | "success";
};



const TONE_MAP: Record<string, Block["tone"]> = {
  standup: "dim",
  sync: "dim",
  review: "critical",
  client: "warn",
  presentation: "warn",
  "deep work": "accent",
  marketing: "warn",
  "1:1": "success",
  default: "accent",
};

const TONE_BG: Record<Block["tone"], string> = {
  accent: "bg-accent/30 ring-accent/40",
  warn: "bg-warn/30 ring-warn/40",
  critical: "bg-critical/30 ring-critical/40",
  dim: "bg-white/10 ring-white/15",
  success: "bg-success/30 ring-success/40",
};

export function DayTimeline() {
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [nowPct, setNowPct] = useState(0);
  const [timelineWindow, setTimelineWindow] = useState({ start: 8, end: 19 });

  useEffect(() => {
    const calcWindow = () => {
      const currentHour = new Date().getHours();
      // Center a 10-hour window around the current hour, bound between 0 and 24
      const start = Math.max(0, Math.min(14, currentHour - 3));
      const end = Math.min(24, start + 10);
      setTimelineWindow({ start, end });
    };
    calcWindow();
    const t = setInterval(calcWindow, 60_000);
    return () => clearInterval(t);
  }, []);

  const START = timelineWindow.start;
  const END = timelineWindow.end;
  const SPAN = END - START;

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/calendar/events`);
        if (res.ok) {
          const events = await res.json();
          const mapped: Block[] = events
            .filter((e: any) => {
              const evDate = new Date(e.start).toDateString();
              const todayDate = new Date().toDateString();
              return evDate === todayDate;
            })
            .map((e: any) => {
              const startH = new Date(e.start).getHours() + new Date(e.start).getMinutes() / 60;
              const endH = new Date(e.end).getHours() + new Date(e.end).getMinutes() / 60;
              const titleLower = e.title.toLowerCase();
              let tone: Block["tone"] = "accent";
              for (const [key, t] of Object.entries(TONE_MAP)) {
                if (titleLower.includes(key)) { tone = t; break; }
              }
              return { id: e.id, label: e.title, start: startH, end: endH, tone };
            });
          setBlocks(mapped);
        }
      } catch {
        // Backend unavailable
      }
    };
    fetchEvents();
  }, []);

  useEffect(() => {
    const calc = () => {
      const d = new Date();
      const h = d.getHours() + d.getMinutes() / 60;
      const p = Math.max(0, Math.min(100, ((h - START) / SPAN) * 100));
      setNowPct(p);
    };
    calc();
    const t = setInterval(calc, 30_000);
    return () => clearInterval(t);
  }, [START, SPAN]);

  const hours = Array.from({ length: SPAN + 1 }, (_, i) => START + i);

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Day Timeline · {String(START).padStart(2, "0")}:00 → {String(END).padStart(2, "0")}:00
        </h2>
        <span className="text-[10px] font-mono text-dim">{blocks.length} block{blocks.length !== 1 ? "s" : ""} scheduled</span>
      </div>

      <div className="relative bg-surface/40 ring-1 ring-white/5 rounded-2xl p-5 pt-10">
        <div className="absolute inset-x-5 top-3 flex justify-between text-[9px] font-mono text-dim uppercase">
          {hours.map((h) => (
            <span key={h} style={{ width: 1 }} className="text-center">
              {String(h).padStart(2, "0")}
            </span>
          ))}
        </div>

        <div className="relative h-14 bg-background/60 rounded-xl ring-1 ring-white/5 overflow-hidden">
          {hours.slice(1, -1).map((_, i) => (
            <div
              key={i}
              className="absolute top-0 bottom-0 w-px bg-white/[0.04]"
              style={{ left: `${((i + 1) / SPAN) * 100}%` }}
            />
          ))}

          {blocks
            .filter((b) => b.end > START && b.start < END)
            .map((b) => {
              const startClamped = Math.max(START, b.start);
              const endClamped = Math.min(END, b.end);
              const left = ((startClamped - START) / SPAN) * 100;
              const width = ((endClamped - startClamped) / SPAN) * 100;
              return (
                <div
                  key={b.id}
                  className={cn(
                    "absolute top-2 bottom-2 rounded-lg ring-1 px-3 flex items-center text-[10px] font-medium text-foreground/90 truncate select-none transition-all duration-300 hover:brightness-110",
                    TONE_BG[b.tone],
                  )}
                  style={{ left: `${left}%`, width: `${width}%` }}
                  title={`${b.label} (${Math.floor(b.start)}:00-${Math.floor(b.end)}:00)`}
                >
                  {b.label}
                </div>
              );
            })}

          {nowPct > 0 && nowPct < 100 && (
            <div
              className="absolute top-0 bottom-0 w-px bg-accent shadow-[0_0_10px_var(--accent)] z-10 transition-all duration-300"
              style={{ left: `${nowPct}%` }}
            >
              <div className="absolute -top-1.5 -left-1 size-2 rounded-full bg-accent" />
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center gap-5 text-[10px] font-mono text-dim flex-wrap border-t border-white/[0.03] pt-3">
          <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-critical/50 shadow-[0_0_6px_#ef4444]" />Critical</span>
          <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-warn/50 shadow-[0_0_6px_#f59e0b]" />Deadline-risk</span>
          <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-accent/50 shadow-[0_0_6px_#3b82f6]" />Deep work</span>
          <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-success/50 shadow-[0_0_6px_#10b981]" />Sync</span>
        </div>
      </div>
    </section>
  );
}
