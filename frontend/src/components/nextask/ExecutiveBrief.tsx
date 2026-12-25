import { useEffect, useState } from "react";
import { RichText } from "./RichText";

interface ExecutiveBriefProps {
  briefText: string;
  isLoading: boolean;
  onRegenerate: () => Promise<void>;
}

const MISSION = /^\*\*Today's mission\*\*:\s*(.*)$/m;

export function ExecutiveBrief({ briefText, isLoading, onRegenerate }: ExecutiveBriefProps) {
  // The mission is the headline. The greeting above it says nothing new.
  const mission = briefText.match(MISSION)?.[1];
  const lines = briefText
    .replace(MISSION, "")
    .split("\n")
    .filter((line) => line.trim() && !/^## /.test(line));

  // Reveal line by line, once per brief
  const [shown, setShown] = useState(0);
  useEffect(() => setShown(0), [briefText]);
  useEffect(() => {
    if (isLoading || shown >= lines.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), 80);
    return () => clearTimeout(t);
  }, [shown, lines.length, isLoading]);

  return (
    <header className="space-y-5 anim-slide-in-up">
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-accent/5 ring-1 ring-accent/20">
          <span className="size-1.5 rounded-full bg-accent animate-pulse" />
          <span className="text-[10px] font-semibold text-accent uppercase tracking-[0.18em]">
            {isLoading ? "Executive Brief · Syncing..." : "Executive Brief"}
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
        {mission ?? "Your NexTask Dashboard"}
      </h1>

      <div className="max-w-[64ch] text-pretty text-muted-foreground leading-relaxed text-[15px] min-h-[4.5rem]">
        {isLoading ? (
          <div className="space-y-3 py-1.5 animate-pulse">
            <div className="h-3.5 bg-white/10 rounded-md w-full"></div>
            <div className="h-3.5 bg-white/10 rounded-md w-[92%]"></div>
            <div className="h-3.5 bg-white/10 rounded-md w-[78%]"></div>
          </div>
        ) : (
          <>
            <RichText text={lines.slice(0, shown).join("\n")} />
            {!briefText && !isLoading && (
              <span className="text-dim italic">No brief available yet. Click Regenerate to compile one.</span>
            )}
          </>
        )}
      </div>
    </header>
  );
}
