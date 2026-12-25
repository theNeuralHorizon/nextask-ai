import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useFocusTrap } from "@/hooks/use-focus-trap";

type Cmd = {
  id: string;
  label: string;
  hint: string;
  group: "AI" | "Navigate" | "Action" | "Focus";
  kbd?: string;
};

const COMMANDS: Cmd[] = [
  { id: "c1", label: "Summarize my day in 30 seconds", hint: "Regenerates the brief", group: "AI" },
  { id: "c2", label: "Resolve the top risk", hint: "Books focus time before the deadline", group: "AI" },
  { id: "c3", label: "Draft reply to Sarah Kim", hint: "Re: latency regression", group: "AI" },
  { id: "c4", label: "Predict: will I ship by Friday?", hint: "From how fast you finish tasks", group: "AI" },
  { id: "c5", label: "Start Focus Mode · 25 min", hint: "Timer for your top task", group: "Focus", kbd: "F" },
  { id: "c6", label: "Deep Work · 90 min", hint: "Longer timer for your top task", group: "Focus" },
  { id: "c7", label: "Open Inbox Triage", hint: "Right rail", group: "Navigate" },
  { id: "c8", label: "Open Risk Alerts", hint: "Left rail", group: "Navigate" },
  { id: "c9", label: "Create task from clipboard", hint: "Uses the copied text and its due date", group: "Action" },
  { id: "c10", label: "Accessibility settings", hint: "Contrast, motion and text size", group: "Action" },
];

export function CommandPalette({
  open,
  onClose,
  onAction,
  onAsk,
}: {
  open: boolean;
  onClose: () => void;
  onAction: (id: string) => void;
  onAsk: (question: string) => void;
}) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [status, setStatus] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const trapRef = useFocusTrap<HTMLDivElement>(open, { label: "Command palette" });
  const titleId = useId();
  const listId = useId();
  const inputId = useId();
  const statusId = useId();

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return COMMANDS;
    return COMMANDS.filter((c) => c.label.toLowerCase().includes(s) || c.hint.toLowerCase().includes(s));
  }, [q]);

  useEffect(() => {
    if (open) {
      setQ("");
      setSel(0);
      setStatus(`Command palette opened. ${COMMANDS.length} commands available.`);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  // Announce result count as the query changes (debounced so we don't spam SR).
  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => {
      if (results.length === 0) {
        setStatus(`No matches for "${q}". Press Enter to ask the agent anyway.`);
      } else {
        const top = results[0];
        setStatus(
          `${results.length} ${results.length === 1 ? "match" : "matches"}${
            q ? ` for "${q}"` : ""
          }. Selected: ${top.label}.`,
        );
      }
    }, 220);
    return () => clearTimeout(id);
  }, [q, results, open]);

  // Announce highlighted option as user arrows through results.
  useEffect(() => {
    if (!open) return;
    const current = results[sel];
    if (!current) return;
    setStatus(
      `${current.label}. ${current.group}. ${sel + 1} of ${results.length}.`,
    );
  }, [sel, results, open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSel((s) => Math.min(s + 1, results.length - 1));
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSel((s) => Math.max(s - 1, 0));
      }
      if (e.key === "Enter" && results[sel]) {
        setStatus(`Running ${results[sel].label}.`);
        onAction(results[sel].id);
        onClose();
      } else if (e.key === "Enter" && q.trim()) {
        onAsk(q.trim());
        onClose();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, sel, results, q, onAction, onAsk, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-start pt-[12vh] px-4 bg-black/60 backdrop-blur-sm anim-slide-in-up"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={trapRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="w-full max-w-[640px] mx-auto bg-surface ring-1 ring-white/10 rounded-2xl shadow-2xl overflow-hidden outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={titleId} className="sr-only">Command palette</h2>
        <p
          id={statusId}
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
        >
          {status}
        </p>
        <div className="flex items-center gap-3 px-4 h-14 border-b border-white/5">
          <svg className="size-4 text-accent" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M11 2a5 5 0 1 0 3.196 8.832l2.486 2.486a1 1 0 0 0 1.414-1.414l-2.486-2.486A5 5 0 0 0 11 2Zm-3 5a3 3 0 1 1 6 0 3 3 0 0 1-6 0Z" />
          </svg>
          <label htmlFor={inputId} className="sr-only">
            Ask the agent or run a command
          </label>
          <input
            id={inputId}
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
            }}
            placeholder="Ask the agent or run a command…"
            className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted-foreground"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={results[sel] ? `cmd-opt-${results[sel].id}` : undefined}
          />
          <kbd className="text-[10px] font-mono text-dim px-1.5 py-0.5 rounded bg-surface-2 ring-1 ring-white/10" aria-hidden="true">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="sr-only focus:not-sr-only focus:ring-1 focus:ring-accent rounded px-2 py-1 text-xs"
          >
            Close
          </button>
        </div>
        <ul
          id={listId}
          role="listbox"
          aria-label="Commands"
          className="max-h-[50vh] overflow-y-auto p-1.5 m-0 list-none"
        >
          {results.length === 0 && (
            <li>
              <p className="text-center text-xs text-muted-foreground py-8" role="status">
                No matches. Press ⏎ to ask the agent anyway.
              </p>
            </li>
          )}
          {results.map((c, i) => (
            <li key={c.id} role="presentation">
              <button
                id={`cmd-opt-${c.id}`}
                role="option"
                aria-selected={sel === i}
                onMouseEnter={() => setSel(i)}
                onClick={() => {
                  onAction(c.id);
                  onClose();
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                  sel === i ? "bg-accent/10 ring-1 ring-accent/20" : "hover:bg-white/[0.03]",
                )}
              >
                <span
                  className={cn(
                    "text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0",
                    c.group === "AI" && "bg-accent/15 text-accent",
                    c.group === "Focus" && "bg-warn/15 text-warn",
                    c.group === "Navigate" && "bg-white/[0.05] text-muted-foreground",
                    c.group === "Action" && "bg-success/15 text-success",
                  )}
                  aria-label={`Category ${c.group}`}
                >
                  {c.group}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm truncate">{c.label}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{c.hint}</p>
                </div>
                {c.kbd && (
                  <kbd className="text-[10px] font-mono text-dim px-1.5 py-0.5 rounded bg-surface-2 ring-1 ring-white/10 shrink-0" aria-hidden="true">
                    {c.kbd}
                  </kbd>
                )}
              </button>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between px-4 h-9 border-t border-white/5 text-[10px] font-mono text-dim" aria-hidden="true">
          <span>↑↓ navigate · ⏎ run</span>
          <span>Powered by Orbital Agent · v2.4</span>
        </div>
      </div>
    </div>
  );
}
