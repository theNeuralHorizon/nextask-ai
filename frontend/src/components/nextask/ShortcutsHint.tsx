import { useEffect } from "react";

const KEYS = [
  { k: "⌘ K", d: "Command palette" },
  { k: "⌘ J", d: "AI Copilot" },
  { k: "F", d: "Focus mode" },
  { k: "/", d: "Quick capture" },
  { k: "?", d: "Shortcuts" },
];

export function ShortcutsHint({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[95] bg-black/50 backdrop-blur-sm grid place-items-center" onClick={onClose}>
      <div className="bg-surface ring-1 ring-white/10 rounded-2xl p-6 w-[320px] space-y-3" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-sm font-semibold">Keyboard Shortcuts</h3>
        <div className="space-y-2">
          {KEYS.map((k) => (
            <div key={k.k} className="flex justify-between items-center text-xs">
              <span className="text-muted-foreground">{k.d}</span>
              <kbd className="font-mono text-[10px] px-2 py-1 rounded bg-surface-2 ring-1 ring-white/10">{k.k}</kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function useGlobalShortcuts(handlers: {
  onPalette: () => void;
  onFocus: () => void;
  onShortcuts: () => void;
  onCopilot: () => void;
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const inField = tag === "INPUT" || tag === "TEXTAREA";
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        handlers.onPalette();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        handlers.onCopilot();
      } else if (!inField && e.key.toLowerCase() === "f") {
        handlers.onFocus();
      } else if (!inField && e.key === "?") {
        handlers.onShortcuts();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [handlers]);
}
