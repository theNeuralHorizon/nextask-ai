import { useState } from "react";
import { INBOX, type InboxItem } from "./mock-data";
import { cn } from "@/lib/utils";

interface InboxTriageProps {
  onAddTask: (title: string, description: string, hours: number, priority: "critical" | "high" | "medium" | "low") => Promise<void>;
  onRunTriageAgent: () => Promise<void>;
  isTriaging: boolean;
}

export function InboxTriage({ onAddTask, onRunTriageAgent, isTriaging }: InboxTriageProps) {
  const [items, setItems] = useState<InboxItem[]>(INBOX);
  const [created, setCreated] = useState<Set<string>>(new Set());

  const handleCreateTask = async (item: InboxItem) => {
    // Determine priority based on email content
    let priority: "critical" | "high" | "medium" | "low" = "medium";
    const titleLower = item.commitment.toLowerCase();
    if (titleLower.includes("urg") || titleLower.includes("critical") || titleLower.includes("eod")) {
      priority = "critical";
    } else if (titleLower.includes("soon") || titleLower.includes("today")) {
      priority = "high";
    }

    // Determine estimated hours
    let hours = 1.5;
    if (titleLower.includes("deck") || titleLower.includes("report")) {
      hours = 3.0;
    } else if (titleLower.includes("quick") || titleLower.includes("archive")) {
      hours = 0.5;
    }

    // Add to created list to trigger UI morph transition
    setCreated((s) => new Set(s).add(item.id));

    try {
      // Execute real task addition to backend
      await onAddTask(
        `[Inbox] ${item.commitment}`,
        `Extracted commitment from email "${item.subject}" from ${item.from}. Original quote: "${item.quote}"`,
        hours,
        priority
      );
      
      // Animate card removal after a brief delay
      setTimeout(() => {
        setItems((prev) => prev.filter((x) => x.id !== item.id));
      }, 1500);
    } catch (err) {
      console.error("Failed to create task from email:", err);
      // Remove from created list if failed
      setCreated((s) => {
        const next = new Set(s);
        next.delete(item.id);
        return next;
      });
    }
  };

  const handleArchiveClick = (id: string) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
  };

  const handleTriageAgentClick = async () => {
    await onRunTriageAgent();
    // After running the triage agent, all tasks are automatically added in the backend database.
    // We can clear our local mockup items since they are now real tasks in the database!
    setItems([]);
  };

  return (
    <aside className="w-96 shrink-0 border-l border-white/5 flex flex-col p-6 gap-6 bg-background/40 overflow-y-auto">
      <div className="flex items-center justify-between">
        <h3 className="text-[10px] font-semibold text-dim uppercase tracking-[0.2em]">
          Inbox Triage
        </h3>
        <button
          disabled={isTriaging || items.length === 0}
          onClick={handleTriageAgentClick}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success/5 hover:bg-success/15 border border-success/15 text-[10px] font-mono text-success uppercase tracking-wider transition-all disabled:opacity-50 cursor-pointer"
        >
          <span className={cn("size-1.5 bg-success rounded-full", isTriaging ? "animate-ping" : "animate-pulse")} />
          {isTriaging ? "Agent Running..." : "Run AI Triage"}
        </button>
      </div>

      <div className="space-y-3 overflow-y-auto -mx-1 px-1 flex-1">
        {items.map((it, i) => {
          const isCreated = created.has(it.id);
          return (
            <div
              key={it.id}
              className={cn(
                "p-4 rounded-xl bg-surface ring-1 ring-white/5 space-y-3 anim-slide-in-up transition-all duration-500",
                isCreated && "ring-success/40 bg-success/[0.02] border-success/20",
              )}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="flex justify-between items-start">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs font-medium truncate text-foreground group-hover:text-white transition-colors">{it.subject}</p>
                  <p className="text-[11px] text-dim">From {it.from}</p>
                </div>
                <span className="text-[10px] font-mono text-dim shrink-0 ml-2">{it.time}</span>
              </div>
              <div className="bg-background/60 p-2.5 rounded-md border border-white/5">
                <p className="text-[11px] text-muted-foreground italic leading-snug">"{it.quote}"</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-accent uppercase tracking-wider px-2 py-1 rounded bg-accent/10">
                  Commitment
                </span>
                <span className="text-[11px] text-foreground truncate">{it.commitment}</span>
              </div>
              
              {isCreated ? (
                <div className="w-full flex items-center justify-center gap-2 py-2 bg-success/10 text-success text-[11px] font-semibold rounded-lg ring-1 ring-success/20 animate-pulse">
                  <svg className="size-3" viewBox="0 0 16 16" fill="currentColor">
                    <path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-6.5 6.5a.75.75 0 0 1-1.06 0L2.97 8.53a.75.75 0 1 1 1.06-1.06l2.72 2.72 5.97-5.97a.75.75 0 0 1 1.06 0Z"/>
                  </svg>
                  Added to Active Tasks
                </div>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={() => handleCreateTask(it)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-accent/10 hover:bg-accent/15 text-accent text-[11px] font-semibold rounded-lg ring-1 ring-accent/20 transition-colors cursor-pointer"
                  >
                    <svg className="size-3" viewBox="0 0 16 16" fill="currentColor">
                      <path d="M8.75 3.75a.75.75 0 0 0-1.5 0v3.5h-3.5a.75.75 0 0 0 0 1.5h3.5v3.5a.75.75 0 0 0 1.5 0v-3.5h3.5a.75.75 0 0 0 0-1.5h-3.5v-3.5Z" />
                    </svg>
                    Create Task
                  </button>
                  <button
                    onClick={() => handleArchiveClick(it.id)}
                    className="px-3 py-2 bg-surface-2 text-muted-foreground text-[11px] font-semibold rounded-lg ring-1 ring-white/5 hover:text-foreground transition-colors cursor-pointer"
                  >
                    Archive
                  </button>
                </div>
              )}
            </div>
          );
        })}
        
        {items.length === 0 && (
          <div className="p-8 rounded-xl border border-dashed border-white/10 text-center space-y-2">
            <p className="text-xs text-dim">No pending emails in triage queue.</p>
            {!isTriaging && (
              <button
                onClick={onRunTriageAgent}
                className="text-[10px] font-mono text-accent hover:underline uppercase tracking-wider block mx-auto cursor-pointer"
              >
                Scan Gmail Again
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-auto p-3 rounded-lg border border-dashed border-white/10">
        <p className="text-[11px] text-dim leading-relaxed">
          Voice ready. Try:{" "}
          <span className="text-muted-foreground italic">
            "Hey NexTask, shift my Q3 Budget review to tomorrow."
          </span>
        </p>
      </div>
    </aside>
  );
}
