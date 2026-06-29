import { useEffect, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

type Event = { id: string; timestamp: string; icon: string; text: string };

const ICON_MAP: Record<string, string> = {
  agent: "◆",
  sync: "✦",
  inbox: "●",
  sentinel: "▲",
  brief: "◆",
  voice: "●",
  default: "●",
};

const TONE_MAP: Record<string, string> = {
  agent: "text-accent",
  sync: "text-dim",
  inbox: "text-success",
  sentinel: "text-warn",
  brief: "text-accent",
  voice: "text-accent",
  default: "text-dim",
};

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const diffSec = Math.floor((now.getTime() - d.getTime()) / 1000);
    if (diffSec < 60) return "just now";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
  } catch {
    return "";
  }
}

export function ActivityStream() {
  const [events, setEvents] = useState<Event[]>([]);

  const fetchActivity = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/activity`);
      if (res.ok) {
        const data = await res.json();
        setEvents(data);
      }
    } catch {
      // Backend unavailable
    }
  };

  useEffect(() => {
    fetchActivity();
    const interval = setInterval(fetchActivity, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Agent Activity · Live
        </h2>
        <span className="flex items-center gap-1.5 text-[10px] font-mono text-dim">
          <span className="size-1.5 bg-success rounded-full animate-pulse" />
          streaming
        </span>
      </div>
      <ol className="space-y-1.5 font-mono">
        {events.map((e, i) => (
          <li
            key={e.id}
            className="flex items-baseline gap-3 text-[11px] anim-slide-in-left"
            style={{ animationDelay: `${Math.min(i, 4) * 30}ms` }}
          >
            <span className="text-dim shrink-0 w-12">{formatTime(e.timestamp)}</span>
            <span className={`${TONE_MAP[e.icon] || TONE_MAP.default} shrink-0`}>{ICON_MAP[e.icon] || ICON_MAP.default}</span>
            <span className="text-muted-foreground truncate">{e.text}</span>
          </li>
        ))}
        {events.length === 0 && (
          <li className="text-[11px] text-dim italic">No recent activity</li>
        )}
      </ol>
    </section>
  );
}
