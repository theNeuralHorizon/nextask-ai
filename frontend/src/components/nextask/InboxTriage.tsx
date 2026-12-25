import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api";
import { formatDue } from "@/lib/due";

interface InboxItem {
  id: string;
  subject: string;
  from: string;
  time: string;
  quote: string;
  commitment: string;
  read?: boolean;
  /** When the email says it is due, if it names a day. */
  due?: string | null;
}

interface InboxTriageProps {
  onAddTask: (title: string, description: string, hours: number, priority: "critical" | "high" | "medium" | "low", due?: Date) => Promise<void>;
  onRunTriageAgent: () => Promise<void>;
  isTriaging: boolean;
}

function SenderAvatar({ name }: { name: string }) {
  // Extract clean name, e.g. "Sarah Jenkins <sarah@company.com>" -> "Sarah Jenkins"
  const cleanName = name.split("<")[0].trim();
  const initials = cleanName
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const displayInitials = initials || name.slice(0, 1).toUpperCase();
  const colors = [
    "bg-indigo-600/80 ring-indigo-500/30",
    "bg-emerald-600/80 ring-emerald-500/30",
    "bg-amber-600/80 ring-amber-500/30",
    "bg-rose-600/80 ring-rose-500/30",
    "bg-purple-600/80 ring-purple-500/30",
  ];
  // Stable color based on char code sum
  const charSum = cleanName.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const colorClass = colors[charSum % colors.length];

  return (
    <div className={cn(
      "size-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0 ring-4",
      colorClass
    )}>
      {displayInitials}
    </div>
  );
}

export function InboxTriage({ onAddTask, onRunTriageAgent, isTriaging }: InboxTriageProps) {
  const [items, setItems] = useState<InboxItem[]>([]);
  const [created, setCreated] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gmailAuth, setGmailAuth] = useState<{ authenticated: boolean; mode: string } | null>(null);

  // Fetch Gmail auth status
  useEffect(() => {
    const fetchGmailStatus = async () => {
      try {
        const res = await apiFetch("/api/gmail/status");
        if (res.ok) {
          const data = await res.json();
          setGmailAuth(data);
        }
      } catch {
        // Backend unavailable
      }
    };
    fetchGmailStatus();
  }, []);

  // Finish connecting Gmail when Google sends the visitor back here
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const code = params.get("gmail_code");
    if (!code && !params.has("gmail_error")) return;
    window.history.replaceState({}, "", window.location.pathname);

    const finishConnecting = async () => {
      const res = code
        ? await apiFetch("/api/gmail/complete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code, state: params.get("gmail_state") ?? "" }),
          }).catch(() => null)
        : null;
      if (!res?.ok) {
        setError("Gmail was not connected. Please try again.");
        return;
      }
      setGmailAuth({ authenticated: true, mode: "gmail" });
      fetchEmails();
    };
    finishConnecting();
  }, []);

  const fetchEmails = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await apiFetch("/api/agents/inbox/emails");
      if (res.ok) {
        const data: InboxItem[] = await res.json();
        setItems(data);
      } else {
        setError("Failed to load inbox.");
      }
    } catch {
      setError("Cannot connect to backend.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchEmails();
  }, []);

  const handleConnectGmail = async () => {
    try {
      const res = await apiFetch("/api/gmail/auth-url");
      if (res.ok) {
        const data = await res.json();
        if (data.auth_url) {
          window.location.href = data.auth_url;
        }
      }
    } catch {
      setError("Failed to start Gmail auth.");
    }
  };

  const handleDisconnectGmail = async () => {
    try {
      await apiFetch("/api/gmail/logout", { method: "POST" });
      setGmailAuth({ authenticated: false, mode: "simulated" });
      setItems([]);
      fetchEmails();
    } catch {
      setError("Failed to disconnect.");
    }
  };

  const handleCreateTask = async (item: InboxItem) => {
    let priority: "critical" | "high" | "medium" | "low" = "medium";
    const titleLower = item.commitment.toLowerCase();
    if (titleLower.includes("urg") || titleLower.includes("critical") || titleLower.includes("eod") || titleLower.includes("q3")) {
      priority = "critical";
    } else if (titleLower.includes("soon") || titleLower.includes("today") || titleLower.includes("friday") || titleLower.includes("review")) {
      priority = "high";
    }

    let hours = 1.5;
    if (titleLower.includes("report") || titleLower.includes("analysis") || titleLower.includes("migration")) {
      hours = 3.5;
    } else if (titleLower.includes("review") || titleLower.includes("prepare") || titleLower.includes("proposal")) {
      hours = 2.0;
    } else if (titleLower.includes("schedule") || titleLower.includes("quick") || titleLower.includes("demo")) {
      hours = 0.5;
    }

    setCreated((s) => new Set(s).add(item.id));

    try {
      await onAddTask(
        `[Gmail] ${item.commitment}`,
        `From: ${item.from} — "${item.quote}"`,
        hours,
        priority,
        item.due ? new Date(item.due) : undefined,
      );

      setTimeout(() => {
        setItems((prev) => prev.filter((x) => x.id !== item.id));
        setCreated((s) => {
          const next = new Set(s);
          next.delete(item.id);
          return next;
        });
      }, 1800);
    } catch (err) {
      console.error("Failed to create task from email:", err);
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
    setItems([]);
  };

  const handleRefresh = async () => {
    try {
      const authRes = await apiFetch("/api/gmail/status");
      if (authRes.ok) setGmailAuth(await authRes.json());
    } catch { /* ignore */ }
    fetchEmails();
  };

  return (
    <aside className="w-96 shrink-0 border-l border-white/5 flex flex-col p-6 gap-6 bg-background/40 overflow-y-auto" aria-label="Inbox triage">
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <h3 className="text-[10px] font-semibold text-dim uppercase tracking-[0.2em]">
            INBOX · {items.filter((it) => !it.read).length} unread
          </h3>
          <p className="text-[9px] text-dim font-mono">
            {isLoading ? "Scanning…" : `${items.length} item${items.length !== 1 ? "s" : ""} detected`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleRefresh}
            disabled={isLoading}
            className="flex items-center justify-center size-7 rounded-full bg-surface hover:bg-surface/80 border border-white/10 text-dim hover:text-foreground transition-all disabled:opacity-40 cursor-pointer"
            title="Refresh inbox"
          >
            <svg className={cn("size-3", isLoading && "animate-spin")} viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 3a5 5 0 1 0 4.546 2.914.5.5 0 0 1 .908-.417A6 6 0 1 1 8 2v1z"/>
              <path d="M8 4.466V.534a.25.25 0 0 1 .41-.192l2.36 1.966c.12.1.12.284 0 .384L8.41 4.658A.25.25 0 0 1 8 4.466z"/>
            </svg>
          </button>

          <button
            disabled={isTriaging || items.length === 0}
            onClick={handleTriageAgentClick}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success/5 hover:bg-success/15 border border-success/15 text-[10px] font-mono text-success uppercase tracking-wider transition-all disabled:opacity-50 cursor-pointer"
          >
            <span className={cn("size-1.5 bg-success rounded-full", isTriaging ? "animate-ping" : "animate-pulse")} />
            {isTriaging ? "Triaging…" : "AI Triage"}
          </button>
        </div>
      </div>

      {/* Email list */}
      <div className="space-y-3 overflow-y-auto -mx-1 px-1 flex-1">
        {isLoading && (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="p-4 rounded-xl bg-surface ring-1 ring-white/5 space-y-3 animate-pulse" style={{ opacity: 1 - i * 0.25 }}>
                <div className="h-3 bg-white/5 rounded w-3/4" />
                <div className="h-2 bg-white/5 rounded w-1/2" />
                <div className="h-8 bg-white/5 rounded" />
              </div>
            ))}
          </div>
        )}

        {error && !isLoading && (
          <div className="p-4 rounded-xl border border-critical/20 bg-critical/5 text-center space-y-2">
            <p className="text-xs text-critical">⚠️ {error}</p>
            <button onClick={handleRefresh} className="text-[10px] font-mono text-accent hover:underline uppercase tracking-wider cursor-pointer">
              Retry Connection
            </button>
          </div>
        )}

        {!isLoading && !error && items.map((it, i) => {
          const isCreated = created.has(it.id);
          return (
            <div
              key={it.id}
              className={cn(
                "p-4 rounded-xl bg-surface ring-1 ring-white/5 space-y-3 anim-slide-in-up transition-all duration-500",
                isCreated && "ring-success/40 bg-success/[0.02]",
                it.read && "opacity-75",
              )}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="flex gap-3 items-start min-w-0">
                <SenderAvatar name={it.from} />
                <div className="space-y-0.5 min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {!it.read && (
                        <span className="size-1.5 rounded-full bg-accent shrink-0" />
                      )}
                      <p className="text-xs font-medium truncate text-foreground">{it.subject}</p>
                    </div>
                    <span className="text-[10px] font-mono text-dim shrink-0 ml-2">{it.time}</span>
                  </div>
                  <p className="text-[11px] text-dim truncate">From {it.from}</p>
                </div>
              </div>

              <div className="bg-background/60 p-2.5 rounded-md border border-white/5">
                <p className="text-[11px] text-muted-foreground italic leading-snug">"{it.quote}"</p>
              </div>
              <div className="flex items-start gap-2 min-w-0">
                <span className="text-[10px] font-mono text-accent uppercase tracking-wider px-2 py-1 rounded bg-accent/10 shrink-0">
                  Action
                </span>
                <span className="text-[11px] text-foreground whitespace-normal break-words max-w-full leading-snug">{it.commitment}{it.due && ` · due ${formatDue(new Date(it.due))}`}</span>
              </div>

              {isCreated ? (
                <div className="w-full flex items-center justify-center gap-2 py-2 bg-success/10 text-success text-[11px] font-semibold rounded-lg ring-1 ring-success/20 animate-pulse">
                  <svg className="size-3" viewBox="0 0 16 16" fill="currentColor">
                    <path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-6.5 6.5a.75.75 0 0 1-1.06 0L2.97 8.53a.75.75 0 1 1 1.06-1.06l2.72 2.72 5.97-5.97a.75.75 0 0 1 1.06 0Z"/>
                  </svg>
                  Task Created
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

        {!isLoading && !error && items.length === 0 && (
          <div className="p-8 rounded-xl border border-dashed border-white/10 text-center space-y-2">
            <p className="text-xs text-dim">Inbox clear. No action items detected.</p>
            <button onClick={handleRefresh} className="text-[10px] font-mono text-accent hover:underline uppercase tracking-wider block mx-auto cursor-pointer">
              Scan Gmail Again
            </button>
          </div>
        )}
      </div>

      <div className="mt-auto pt-4 text-center border-t border-white/5">
        {!gmailAuth?.authenticated ? (
          <button
            onClick={handleConnectGmail}
            className="text-[10px] font-mono text-dim hover:text-accent uppercase tracking-wider transition-colors cursor-pointer"
          >
            Connect Gmail for live inbox →
          </button>
        ) : (
          <button
            onClick={handleDisconnectGmail}
            className="text-[10px] font-mono text-critical uppercase tracking-wider hover:underline cursor-pointer"
          >
            Disconnect Live Gmail ×
          </button>
        )}
      </div>
    </aside>
  );
}
