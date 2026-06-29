import { useEffect, useState } from "react";

interface ExecutiveBriefProps {
  briefText: string;
  isLoading: boolean;
  onRegenerate: () => Promise<void>;
}

export function ExecutiveBrief({ briefText, isLoading, onRegenerate }: ExecutiveBriefProps) {
  const [n, setN] = useState(0);
  const [currentText, setCurrentText] = useState("");

  // When briefText changes, restart the typing streaming animation
  useEffect(() => {
    setN(0);
    setCurrentText("");
  }, [briefText]);

  useEffect(() => {
    if (isLoading) {
      setN(0);
      setCurrentText("");
      return;
    }
    if (n >= briefText.length) return;

    // Type out chunks of characters to make it feel like a live streaming effect
    const t = setTimeout(() => {
      const delta = Math.max(1, Math.round(Math.random() * 3));
      setN(prev => Math.min(briefText.length, prev + delta));
    }, 15);

    return () => clearTimeout(t);
  }, [n, briefText, isLoading]);

  useEffect(() => {
    setCurrentText(briefText.slice(0, n));
  }, [n, briefText]);

  const done = n >= briefText.length;

  return (
    <header className="space-y-5 anim-slide-in-up">
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-accent/5 ring-1 ring-accent/20">
          <span className="size-1.5 rounded-full bg-accent animate-pulse" />
          <span className="text-[10px] font-semibold text-accent uppercase tracking-[0.18em]">
            {isLoading ? "Executive Brief · Syncing..." : "Executive Brief · Streaming"}
          </span>
        </div>
        
        <button
          disabled={isLoading}
          onClick={onRegenerate}
          className="text-[10px] font-mono text-accent hover:text-accent/80 uppercase tracking-widest px-2 py-1 rounded hover:bg-white/[0.03] ring-1 ring-white/5 transition-all disabled:opacity-50 cursor-pointer"
        >
          {isLoading ? "Regenerating..." : "↻ Regenerate Brief"}
        </button>
      </div>

      <h1 className="text-3xl font-medium tracking-tight text-balance leading-[1.15] max-w-[28ch]">
        {briefText ? briefText.slice(0, 80) + (briefText.length > 80 ? "..." : "") : "Your NexTask Dashboard"}
      </h1>

      <div className="max-w-[64ch] text-pretty text-muted-foreground leading-relaxed text-[15px] min-h-[4.5rem]">
        {isLoading ? (
          <div className="flex items-center gap-2 py-2">
            <span className="size-2 bg-accent rounded-full animate-bounce" />
            <span className="size-2 bg-accent rounded-full animate-bounce [animation-delay:0.2s]" />
            <span className="size-2 bg-accent rounded-full animate-bounce [animation-delay:0.4s]" />
            <span className="text-xs font-mono text-dim ml-1">Gemini is analyzing your agenda...</span>
          </div>
        ) : (
          <>
            {currentText}
            {!done && briefText.length > 0 && (
              <span className="inline-block w-[2px] h-4 ml-0.5 bg-accent align-middle caret-blink" />
            )}
            {!briefText && !isLoading && (
              <span className="text-dim italic">No brief available yet. Click Regenerate to compile with Gemini.</span>
            )}
          </>
        )}
      </div>
    </header>
  );
}
