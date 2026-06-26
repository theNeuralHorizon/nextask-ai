import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type Block = {
  id: string;
  label: string;
  start: number; // hours 0-24
  end: number;
  tone: "accent" | "warn" | "critical" | "dim" | "success";
};

const BLOCKS: Block[] = [
  { id: "b1", label: "Morning Standup", start: 9, end: 9.5, tone: "dim" },
  { id: "b2", label: "Deep Work · Patch", start: 9.75, end: 11.5, tone: "accent" },
  { id: "b3", label: "Tech Debt Review", start: 13.5, end: 15.5, tone: "critical" },
  { id: "b4", label: "Design Hand-off", start: 16, end: 17, tone: "warn" },
  { id: "b5", label: "1:1 Marco", start: 17.25, end: 17.75, tone: "success" },
];

const START = 8;
const END = 19;
const SPAN = END - START;

const TONE_BG: Record<Block["tone"], string> = {
  accent: "bg-accent/30 ring-accent/40",
  warn: "bg-warn/30 ring-warn/40",
  critical: "bg-critical/30 ring-critical/40",
  dim: "bg-white/10 ring-white/15",
  success: "bg-success/30 ring-success/40",
};

export function DayTimeline() {
  const [nowPct, setNowPct] = useState(0);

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
        <span className="text-[10px] font-mono text-dim">5 blocks scheduled · 1 risk window</span>
      </div>

      <div className="relative bg-surface/40 ring-1 ring-white/5 rounded-xl p-4 pt-8">
        {/* Hour ticks */}
        <div className="absolute inset-x-4 top-2 flex justify-between text-[9px] font-mono text-dim uppercase">
          {hours.map((h) => (
            <span key={h} style={{ width: 1 }}>
              {String(h).padStart(2, "0")}
            </span>
          ))}
        </div>

        <div className="relative h-12 bg-background/60 rounded-md ring-1 ring-white/5 overflow-hidden">
          {/* Hour grid */}
          {hours.slice(1, -1).map((_, i) => (
            <div
              key={i}
              className="absolute top-0 bottom-0 w-px bg-white/[0.04]"
              style={{ left: `${((i + 1) / SPAN) * 100}%` }}
            />
          ))}

          {/* Blocks */}
          {BLOCKS.map((b) => {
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

          {/* Now indicator */}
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
