import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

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

export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
}

const START = 8;
const END = 20;
const SPAN = END - START;

const hourOf = (d: Date) => d.getHours() + d.getMinutes() / 60;

function toBlock(e: CalendarEvent): Block {
  const title = e.title.toLowerCase();
  const tone = title.startsWith("focus:")
    ? "accent"
    : (Object.entries(TONE_MAP).find(([key]) => title.includes(key))?.[1] ?? TONE_MAP.default);
  return { id: e.id, label: e.title, start: hourOf(new Date(e.start)), end: hourOf(new Date(e.end)), tone };
}

export function DayTimeline({ events }: { events: CalendarEvent[] }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  // Once today has nothing left, tomorrow is the useful day to show.
  const today = now.toDateString();
  const showToday = events.some((e) => new Date(e.start).toDateString() === today && new Date(e.end) > now);
  const shownDay = new Date(now);
  if (!showToday) shownDay.setDate(shownDay.getDate() + 1);
  const blocks = events
    .filter((e) => new Date(e.start).toDateString() === shownDay.toDateString())
    .map(toBlock);
  const nowPct = showToday ? ((hourOf(now) - START) / SPAN) * 100 : -1;

  const hours = Array.from({ length: SPAN + 1 }, (_, i) => START + i);

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          {showToday ? "Today" : "Tomorrow"} · {String(START).padStart(2, "0")}:00 → {String(END).padStart(2, "0")}:00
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
              const duration = b.end - b.start;
              const showLabel = duration >= 1.5;
              return (
                <div
                  key={b.id}
                  className={cn(
                    "absolute top-[20%] bottom-[20%] rounded-[4px] ring-1 px-3 flex items-center text-[10px] font-medium text-foreground/90 truncate select-none transition-all duration-300 hover:brightness-110",
                    TONE_BG[b.tone],
                  )}
                  style={{ left: `${left}%`, width: `${width}%` }}
                  title={`${b.label} (${duration.toFixed(1)}h)`}
                >
                  {showLabel ? b.label : ""}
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
