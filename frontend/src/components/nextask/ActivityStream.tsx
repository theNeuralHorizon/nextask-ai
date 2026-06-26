import { useEffect, useState } from "react";

type Event = { id: string; t: string; icon: string; tone: string; text: string };

const SEED: Event[] = [
  { id: "e1", t: "12:42", icon: "◆", tone: "text-accent", text: "Agent rescheduled 'Marketing sync' → 16:30" },
  { id: "e2", t: "12:38", icon: "▲", tone: "text-warn", text: "Conflict detected: Q3 Budget vs Eng Sync" },
  { id: "e3", t: "12:31", icon: "●", tone: "text-success", text: "Inbox triaged · 4 commitments extracted" },
  { id: "e4", t: "12:24", icon: "◆", tone: "text-accent", text: "Brief composed from 14 signals" },
  { id: "e5", t: "12:11", icon: "✦", tone: "text-dim", text: "Calendar reconciled · 3 holds applied" },
];

const FEED: Omit<Event, "id" | "t">[] = [
  { icon: "◆", tone: "text-accent", text: "Slack thread #incidents summarized" },
  { icon: "●", tone: "text-success", text: "Pull request #482 auto-linked to task t1" },
  { icon: "▲", tone: "text-warn", text: "Risk score raised: ship-date drift +3h" },
  { icon: "✦", tone: "text-dim", text: "Vector store synced · 122 new docs" },
];

export function ActivityStream() {
  const [events, setEvents] = useState<Event[]>(SEED);

  useEffect(() => {
    const t = setInterval(() => {
      const pick = FEED[Math.floor(Math.random() * FEED.length)];
      const d = new Date();
      const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      setEvents((es) => [{ id: `e-${Date.now()}`, t: time, ...pick }, ...es].slice(0, 8));
    }, 7000);
    return () => clearInterval(t);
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
            <span className="text-dim shrink-0 w-12">{e.t}</span>
            <span className={`${e.tone} shrink-0`}>{e.icon}</span>
            <span className="text-muted-foreground truncate">{e.text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
