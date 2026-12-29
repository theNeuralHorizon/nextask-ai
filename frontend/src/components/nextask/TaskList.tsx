import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export type Priority = "critical" | "high" | "medium" | "low";

export interface Task {
  id: string;
  title: string;
  description: string;
  deadline: string;
  estimatedHours: number;
  priority: Priority;
}

const DOT: Record<Priority, string> = {
  critical: "bg-critical ring-critical/20",
  high: "bg-warn ring-warn/20",
  medium: "bg-accent ring-accent/20",
  low: "bg-dim ring-white/10",
};

function formatDue(diff: number): { label: string; tone: string } {
  if (diff <= 0) {
    const hoursLate = Math.abs(diff) / 3600000;
    if (hoursLate < 12) {
      return { label: `${Math.round(hoursLate)}h late`, tone: "text-warn font-medium" };
    } else if (hoursLate < 48) {
      const daysLate = hoursLate / 24;
      if (hoursLate < 24) {
        return { label: `${Math.round(hoursLate)}h late`, tone: "text-critical font-medium" };
      } else {
        return { label: `${Math.round(daysLate)}d late`, tone: "text-critical font-medium" };
      }
    } else {
      const daysLate = Math.round(hoursLate / 24);
      return { label: `⚠️ ${daysLate}d late`, tone: "text-critical font-bold" };
    }
  }
  const m = Math.floor(diff / 60000);
  if (m < 60) return { label: `Due in ${m}m`, tone: m < 30 ? "text-critical font-medium" : "text-warn" };
  const h = Math.floor(m / 60);
  if (h < 24) return { label: `Due in ${h}h`, tone: "text-muted-foreground" };
  const d = Math.floor(h / 24);
  return { label: d === 1 ? "Tomorrow" : `${d}d`, tone: "text-dim" };
}

const PRIORITY_MARKER: Record<Priority, { dotColor: string; label: string }> = {
  critical: { dotColor: "bg-critical", label: "Critical" },
  high: { dotColor: "bg-critical", label: "High" },
  medium: { dotColor: "bg-warn", label: "Medium" },
  low: { dotColor: "bg-white/30", label: "Low" },
};

interface TaskListProps {
  tasks: Task[];
  onCompleteTask: (id: string) => Promise<void>;
  onAddTask: (title: string, description: string, hours: number, priority: Priority, due?: Date) => Promise<void>;
  onFocusTask: (task: Task) => void;
  finishedTask: Task | null;
  onRecordHours: (hours: number) => Promise<void>;
  onSkipHours: () => void;
}

/** Starts empty: a filled-in estimate would make every estimate look right. */
function HoursSpentForm({ task, onSave, onSkip }: {
  task: Task;
  onSave: (hours: number) => Promise<void>;
  onSkip: () => void;
}) {
  const [hours, setHours] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    await onSave(Number(hours));
    setIsSaving(false);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-4 rounded-xl bg-surface/40 ring-1 ring-white/5 flex flex-wrap items-center justify-between gap-3 anim-slide-in-up"
    >
      <label htmlFor="hours-spent" className="text-xs text-foreground min-w-0">
        Done: <span className="font-medium">{task.title}</span>. How many hours did it take?
      </label>
      <div className="flex items-center gap-2">
        <input
          id="hours-spent"
          type="number"
          min="0.05"
          max="1000"
          step="any"
          required
          placeholder="Hours"
          value={hours}
          onChange={(e) => setHours(e.target.value)}
          className="w-20 bg-background/50 border border-white/5 rounded-md px-2 py-1.5 text-xs text-foreground text-center focus:outline-none focus:border-accent/40"
        />
        <button
          type="submit"
          disabled={isSaving}
          className="bg-accent hover:bg-accent/90 text-foreground text-[10px] font-semibold px-4 py-1.5 rounded-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
        >
          {isSaving ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          onClick={onSkip}
          className="text-[10px] font-semibold text-dim hover:text-foreground px-2 py-1.5 cursor-pointer"
        >
          Skip
        </button>
      </div>
    </form>
  );
}

export function TaskList({ tasks, onCompleteTask, onAddTask, onFocusTask, finishedTask, onRecordHours, onSkipHours }: TaskListProps) {
  const [, force] = useState(0);
  const [showAddForm, setShowAddForm] = useState(false);
  
  // Quick Add form states
  const [title, setTitle] = useState("");
  const [hours, setHours] = useState(2);
  const [dueDay, setDueDay] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Force tick every 10 seconds to update due countdowns
  useEffect(() => {
    const t = setInterval(() => force((n) => n + 1), 10000);
    return () => clearInterval(t);
  }, []);

  const handleCompleteClick = async (id: string) => {
    await onCompleteTask(id);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsSubmitting(true);
    try {
      await onAddTask(title, "Quick added task", hours, priority, dueDay ? new Date(`${dueDay}T18:00`) : undefined);
      setTitle("");
      setDueDay("");
      setHours(2);
      setPriority("medium");
      setShowAddForm(false);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Active Tasks
        </h2>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="text-[10px] font-mono text-accent hover:text-accent/80 uppercase tracking-widest cursor-pointer"
          >
            {showAddForm ? "✕ Cancel" : "+ Quick Add"}
          </button>
          <span className="text-[10px] font-mono text-dim">{tasks.length} pending</span>
        </div>
      </div>

      {/* Quick Add Collapsible Form */}
      {showAddForm && (
        <form
          onSubmit={handleFormSubmit}
          className="p-4 rounded-xl bg-surface/40 ring-1 ring-white/5 space-y-3 anim-slide-in-up"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Task title..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="md:col-span-2 bg-background/50 border border-white/5 rounded-md px-3 py-1.5 text-xs text-foreground placeholder-dim focus:outline-none focus:border-accent/40"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min="0.25"
                max="24"
                step="0.25"
                required
                placeholder="Hours"
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
                className="w-20 bg-background/50 border border-white/5 rounded-md px-2 py-1.5 text-xs text-foreground text-center focus:outline-none focus:border-accent/40"
                title="Estimated Hours"
              />
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="flex-1 bg-background/50 border border-white/5 rounded-md px-2 py-1.5 text-xs text-foreground focus:outline-none focus:border-accent/40"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs text-dim">
              Due
              <input
                type="date"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="bg-background/50 border border-white/5 rounded-md px-2 py-1.5 text-xs text-foreground [color-scheme:dark] focus:outline-none focus:border-accent/40"
              />
              {dueDay ? "at 18:00" : "in 24 hours if left empty"}
            </label>
            <button
              type="submit"
              disabled={isSubmitting}
              className="bg-accent hover:bg-accent/90 text-foreground text-[10px] font-semibold px-4 py-1.5 rounded-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? "Adding..." : "Add Task"}
            </button>
          </div>
        </form>
      )}

      {finishedTask && (
        <HoursSpentForm key={finishedTask.id} task={finishedTask} onSave={onRecordHours} onSkip={onSkipHours} />
      )}

      {/* Task List items */}
      <div className="space-y-2">
        {tasks.map((t, i) => {
          // Parse due date
          const dueTime = new Date(t.deadline).getTime();
          const due = formatDue(dueTime - Date.now());
          
          return (
            <div
              key={t.id}
              className="group bg-surface/30 p-4 rounded-xl ring-1 ring-white/5 flex items-center justify-between hover:bg-surface/60 transition-all duration-300 anim-slide-in-up"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div className="flex items-center gap-4 min-w-0">
                <button
                  onClick={() => handleCompleteClick(t.id)}
                  className={cn(
                    "size-2.5 rounded-full ring-4 shrink-0 hover:scale-125 transition-transform cursor-pointer",
                    DOT[t.priority] || DOT.medium
                  )}
                  title="Mark complete"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium truncate text-foreground group-hover:text-white transition-colors">
                      {t.title}
                    </p>
                    <span className="flex items-center gap-1 bg-white/[0.03] ring-1 ring-white/5 px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wider text-dim shrink-0">
                      <span className={cn("size-1.5 rounded-full", PRIORITY_MARKER[t.priority].dotColor)} />
                      {PRIORITY_MARKER[t.priority].label}
                    </span>
                  </div>
                  <p className="text-[11px] text-dim truncate">
                    {t.description || "No description provided"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 text-[11px] font-mono shrink-0 pl-4">
                <span className="text-dim">{t.estimatedHours}h</span>
                <div className="relative w-24 h-6 flex items-center justify-end">
                  <span className={cn("absolute right-0 transition-opacity duration-300 group-hover:opacity-0", due.tone)}>
                    {due.label}
                  </span>
                  <button
                    onClick={() => onFocusTask(t)}
                    className="absolute right-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-all duration-300 bg-accent/10 border border-accent/20 px-2.5 py-1 rounded text-[10px] text-accent font-semibold flex items-center gap-1 hover:bg-accent/20 cursor-pointer"
                  >
                    ▶ Focus
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        
        {tasks.length === 0 && (
          <div className="p-8 rounded-xl border border-dashed border-white/10 text-center">
            <p className="text-sm text-dim">No pending tasks. You are all caught up!</p>
          </div>
        )}
      </div>
    </section>
  );
}
