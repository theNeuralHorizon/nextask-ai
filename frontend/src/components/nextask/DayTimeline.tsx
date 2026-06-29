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

const START = 8;
const END = 19;
const SPAN = END - START;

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

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/calendar/events`);
        if (res.ok) {
          const events = await res.json();
          const mapped: Block[] = events.map((e: any) => {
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
  }, []);

  const hours = Array.from({ length: SPAN + 1 }, (_, i) => START + i);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Day Timeline · 08:00 → 19:00
        </h2>
        <span className="text-[10px] font-mono text-dim">{blocks.length} blocks scheduled</span>
      </div>

      <div className="relative bg-surface/40 ring-1 ring-white/5 rounded-xl p-4 pt-8">
        <div className="absolute inset-x-4 top-2 flex justify-between text-[9px] font-mono text-dim uppercase">
          {hours.map((h) => (
            <span key={h} style={{ width: 1 }}>
              {String(h).padStart(2, "0")}
            </span>
          ))}
        </div>

        <div className="relative h-12 bg-background/60 rounded-md ring-1 ring-white/5 overflow-hidden">
          {hours.slice(1, -1).map((_, i) => (
            <div
              key={i}
              className="absolute top-0 bottom-0 w-px bg-white/[0.04]"
              style={{ left: `${((i + 1) / SPAN) * 100}%` }}
            />
          ))}

          {blocks.map((b) => {
            const left = ((b.start - START) / SPAN) * 100;
            const width = ((b.end - b.start) / SPAN) * 100;
            return (
              <div
                key={b.id}
                className={cn(
                  "absolute top-1.5 bottom-1.5 rounded ring-1 px-2 flex items-center text-[10px] font-medium text-foreground/90 truncate",
                  TONE_BG[b.tone],
                )}
                style={{ left: `${left}%`, width: `${width}%` }}
                title={b.label}
              >
                {b.label}
              </div>
            );
          })}

          <div
            className="absolute top-0 bottom-0 w-px bg-accent shadow-[0_0_8px_var(--accent)] z-10"
            style={{ left: `${nowPct}%` }}
          >
            <div className="absolute -top-1.5 -left-1 size-2 rounded-full bg-accent" />
          </div>
        </div>

        <div className="mt-3 flex items-center gap-4 text-[10px] font-mono text-dim">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-critical/40" />Critical</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-warn/40" />Deadline-risk</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-accent/40" />Deep work</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-success/40" />Sync</span>
        </div>
      </div>
    </section>
  );
}
