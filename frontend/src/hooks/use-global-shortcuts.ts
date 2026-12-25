import { useEffect } from "react";

export function useGlobalShortcuts(handlers: {
  onPalette: () => void;
  onFocus: () => void;
  onShortcuts: () => void;
  onCopilot: () => void;
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const inField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.ctrlKey || e.metaKey;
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
