import { useEffect, useState } from "react";

export interface Goal {
  id: string;
  title: string;
  progress: number;
  targetDate: string;
}

interface GoalCardProps {
  goal: Goal;
  delay?: number;
  onLogProgress: (id: string) => Promise<void>;
}

export function GoalCard({ goal, delay = 0, onLogProgress }: GoalCardProps) {
  const [pct, setPct] = useState(0);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setPct(goal.progress), 200 + delay);
    return () => clearTimeout(t);
  }, [goal.progress, delay]);

  const R = 22;
  const C = 2 * Math.PI * R;
  const dash = (pct / 100) * C;

  // Dynamically derive category and metadata based on backend goal titles
  let category = "Habit";
  let meta = `Target: ${goal.targetDate}`;

  const titleLower = goal.title.toLowerCase();
  if (titleLower.includes("thesis") || titleLower.includes("project")) {
    category = "Infrastructure";
    meta = `Due by ${goal.targetDate} · 4 milestones remaining`;
  } else if (titleLower.includes("python") || titleLower.includes("learn") || titleLower.includes("api")) {
    category = "Performance";
    meta = `Due by ${goal.targetDate} · Daily milestone`;
  } else if (titleLower.includes("focus") || titleLower.includes("habit")) {
    category = "Productivity";
    meta = "Continuous daily habit streak";
  }

  const handleLogClick = async (e: React.MouseEvent) => {
    e.stopPropagation(); // prevent card-level clicks if any
    setIsUpdating(true);
    await onLogProgress(goal.id);
    setIsUpdating(false);
  };

  return (
    <div
      className="bg-surface/50 p-5 rounded-2xl ring-1 ring-white/5 flex flex-col justify-between h-40 hover:ring-white/10 hover:bg-surface/60 transition-all duration-300 anim-slide-in-up group"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex justify-between items-start">
        <div className="space-y-1">
          <p className="text-[10px] text-dim font-mono uppercase tracking-[0.18em]">
            Goal / {category}
          </p>
          <h4 className="text-base font-medium text-foreground leading-snug max-w-[15ch] group-hover:text-accent transition-colors" title={goal.title}>
            {goal.title}
          </h4>
        </div>
        
        {/* SVG Progress Ring */}
        <div className="relative size-14 shrink-0">
          <svg viewBox="0 0 56 56" className="size-14 -rotate-90">
            <circle cx="28" cy="28" r={R} fill="none" stroke="var(--surface-2)" strokeWidth="4" />
            <circle
              cx="28" cy="28" r={R}
              fill="none" stroke="var(--accent)" strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${C}`}
              style={{ transition: "stroke-dasharray 1.2s cubic-bezier(0.16,1,0.3,1)" }}
            />
          </svg>
          <span className="absolute inset-0 grid place-items-center text-[10px] font-mono text-foreground">
            {pct}%
          </span>
        </div>
      </div>
 
      <div className="flex items-center justify-between mt-2 gap-2 min-w-0">
        <div className="relative group/tooltip flex-1 min-w-0">
          <p className="text-[11px] text-dim font-mono leading-relaxed cursor-help whitespace-normal break-words">{meta}</p>
          <div className="absolute left-0 bottom-full mb-1.5 hidden group-hover/tooltip:block bg-surface ring-1 ring-white/10 text-foreground text-[10px] p-2.5 rounded-lg shadow-2xl z-50 whitespace-normal w-64 break-words leading-normal">
            {meta}
          </div>
        </div>
        
        <button
          disabled={isUpdating}
          onClick={handleLogClick}
          className="text-[10px] font-mono text-accent hover:text-accent/80 bg-accent/5 border border-accent/15 px-2.5 py-1.5 rounded-md hover:bg-accent/10 transition-all active:scale-95 disabled:opacity-50 cursor-pointer shrink-0"
        >
          {isUpdating ? "+..." : "+5% Log"}
        </button>
      </div>
    </div>
  );
}
