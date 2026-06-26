import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const PARSE_HINTS = [
  { match: /tomorrow/i, chip: "tomorrow 09:00" },
  { match: /eod|tonight/i, chip: "today 18:00" },
  { match: /next week/i, chip: "next Mon 09:00" },
  { match: /urgent|asap|critical/i, chip: "priority: critical" },
];

export function QuickCapture({ onOpenPalette }: { onOpenPalette: () => void }) {
  const [v, setV] = useState("");
  const [flash, setFlash] = useState(false);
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

  const submit = () => {
    if (!v.trim()) return;
    setFlash(true);
    setV("");
    setTimeout(() => setFlash(false), 700);
  };

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[min(720px,calc(100%-2rem))]">
      <div
        className={cn(
          "flex items-center gap-2 bg-surface/90 backdrop-blur-md ring-1 ring-white/10 rounded-2xl p-2 shadow-2xl transition-shadow",
          flash && "ring-success/40 shadow-[0_0_30px_rgba(16,185,129,0.25)]",
        )}
      >
        <button
          onClick={onOpenPalette}
          className="px-3 py-2 rounded-xl bg-accent/10 ring-1 ring-accent/20 text-accent flex items-center gap-1.5 text-[11px] font-semibold"
          title="Open command palette"
        >
          <svg className="size-3.5" viewBox="0 0 16 16" fill="currentColor">
            <path d="M8 1.5a.75.75 0 0 1 .75.75v5h5a.75.75 0 0 1 0 1.5h-5v5a.75.75 0 0 1-1.5 0v-5h-5a.75.75 0 0 1 0-1.5h5v-5A.75.75 0 0 1 8 1.5Z" />
          </svg>
          ⌘K
        </button>
        <div className="h-6 w-px bg-white/10" />
        <input
          ref={inputRef}
          value={v}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder='Capture a task — try "Send roadmap to Marco tomorrow EOD urgent"'
          className="flex-1 bg-transparent outline-none text-sm placeholder:text-dim px-2"
        />
        {chips.map((c) => (
          <span key={c} className="text-[10px] font-mono text-accent bg-accent/10 px-2 py-1 rounded-md ring-1 ring-accent/20">
            {c}
          </span>
        ))}
        <kbd className="text-[10px] font-mono text-dim px-1.5 py-0.5 rounded bg-surface-2 ring-1 ring-white/10">/</kbd>
        <button
          onClick={submit}
          className="px-3 py-2 rounded-xl bg-foreground text-background text-[11px] font-semibold active:scale-95 transition-transform"
        >
          Capture
        </button>
      </div>
      {flash && (
        <p className="text-center text-[11px] text-success font-mono mt-2 anim-slide-in-up">
          ✓ Parsed · added to Active Tasks · agent assigning priority
        </p>
      )}
    </div>
  );
}
