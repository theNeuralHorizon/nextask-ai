import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const PARSE_HINTS = [
  { match: /tomorrow/i, chip: "tomorrow 09:00" },
  { match: /eod|tonight/i, chip: "today 18:00" },
  { match: /next week/i, chip: "next Mon 09:00" },
  { match: /urgent|asap|critical/i, chip: "priority: critical" },
];

interface QuickCaptureProps {
  onOpenPalette: () => void;
  onAddTask: (title: string, description: string, hours: number, priority: "critical" | "high" | "medium" | "low") => Promise<void>;
}

export function QuickCapture({ onOpenPalette, onAddTask }: QuickCaptureProps) {
  const [v, setV] = useState("");
  const [flash, setFlash] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const chips = PARSE_HINTS.filter((p) => p.match.test(v)).map((p) => p.chip);

  const submit = async () => {
    if (!v.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      let priority: "critical" | "high" | "medium" | "low" = "medium";
      if (/urgent|asap|critical/i.test(v)) {
        priority = "critical";
      }
      
      await onAddTask(v, "Captured via Quick Capture Bar", 1.5, priority);
      
      setFlash(true);
      setV("");
      setTimeout(() => setFlash(false), 2000);
    } catch (err) {
      console.error("Failed to add task from command bar:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[min(720px,calc(100%-2rem))]">
      {/* Toast Alert */}
      {flash && (
        <div className="absolute -top-14 left-1/2 -translate-x-1/2 bg-emerald-500/90 backdrop-blur-xl border border-emerald-400/30 px-4 py-2 rounded-xl shadow-2xl flex items-center gap-2 text-xs text-white font-semibold animate-bounce z-50 whitespace-nowrap">
          <svg className="size-3.5 text-white" viewBox="0 0 16 16" fill="currentColor">
            <path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-6.5 6.5a.75.75 0 0 1-1.06 0L2.97 8.53a.75.75 0 1 1 1.06-1.06l2.72 2.72 5.97-5.97a.75.75 0 0 1 1.06 0Z"/>
          </svg>
          Task Captured Successfully!
        </div>
      )}

      <div
        className={cn(
          "flex items-center gap-2 bg-surface/90 backdrop-blur-xl ring-1 ring-white/10 rounded-2xl p-2.5 shadow-2xl transition-all duration-300 hover:ring-white/15",
          flash && "ring-success/40 shadow-[0_0_30px_rgba(16,185,129,0.25)]",
        )}
      >
        <button
          onClick={onOpenPalette}
          className="px-3 py-2 rounded-xl bg-accent/10 hover:bg-accent/15 ring-1 ring-accent/20 text-accent flex items-center gap-1.5 text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
          title="Open command palette"
        >
          <svg className="size-3.5" viewBox="0 0 16 16" fill="currentColor">
            <path d="M8 1.5a.75.75 0 0 1 .75.75v5h5a.75.75 0 0 1 0 1.5h-5v5a.75.75 0 0 1-1.5 0v-5h-5a.75.75 0 0 1 0-1.5h5v-5A.75.75 0 0 1 8 1.5Z" />
          </svg>
          ⌘K
        </button>
        
        <div className="h-6 w-px bg-white/10 shrink-0" />
        
        <div className="flex-1 min-w-0 flex flex-col justify-center px-1">
          <input
            ref={inputRef}
            value={v}
            disabled={isSubmitting}
            onChange={(e) => setV(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder='Quick capture a task...'
            className="w-full bg-transparent outline-none text-sm placeholder:text-dim py-0.5"
          />
          {v.length === 0 && (
            <p className="text-[10px] text-dim font-mono tracking-tight mt-0.5 truncate select-none">
              Try: "Send roadmap to Marco tomorrow EOD urgent" (Press / to focus)
            </p>
          )}
        </div>

        {chips.map((c) => (
          <span key={c} className="text-[10px] font-mono text-accent bg-accent/10 px-2 py-1 rounded-md ring-1 ring-accent/20 shrink-0">
            {c}
          </span>
        ))}
        
        <kbd className="text-[10px] font-mono text-dim px-1.5 py-0.5 rounded bg-surface-2 ring-1 ring-white/10 shrink-0 select-none">/</kbd>
        
        <button
          onClick={submit}
          disabled={isSubmitting || !v.trim()}
          className="px-3.5 py-2 rounded-xl bg-foreground text-background text-[11px] font-semibold active:scale-95 transition-transform disabled:opacity-50 cursor-pointer shrink-0"
        >
          {isSubmitting ? "Saving..." : "Capture"}
        </button>
      </div>
    </div>
  );
}
