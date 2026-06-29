import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface AICopilotProps {
  open: boolean;
  onClose: () => void;
  chatLog: ChatMessage[];
  onSendMessage: (message: string) => Promise<void>;
  isThinking: boolean;
}

export function AICopilot({ open, onClose, chatLog, onSendMessage, isThinking }: AICopilotProps) {
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of chat when messages change or panel opens
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (open) {
      scrollToBottom();
      // Brief delay to allow rendering
      setTimeout(scrollToBottom, 100);
    }
  }, [open, chatLog, isThinking]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isSending || isThinking) return;

    const text = input.trim();
    setInput("");
    setIsSending(true);
    try {
      await onSendMessage(text);
    } catch (err) {
      console.error("Failed to send copilot message:", err);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex justify-end bg-black/60 backdrop-blur-sm transition-opacity"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className="w-full max-w-md bg-surface border-l border-white/10 h-full flex flex-col shadow-2xl outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="h-16 border-b border-white/5 flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-2">
            <span className="size-2 bg-accent rounded-full animate-pulse" />
            <h3 className="text-sm font-semibold text-white uppercase tracking-widest">
              AI Copilot
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-dim hover:text-white text-xs font-mono cursor-pointer"
          >
            ✕ Close
          </button>
        </div>

        {/* Chat Feed */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {chatLog.map((msg, idx) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={idx}
                className={cn(
                  "flex flex-col max-w-[85%] rounded-2xl p-3.5 text-xs leading-relaxed anim-slide-in-up",
                  isUser
                    ? "bg-accent/15 border border-accent/25 text-white ml-auto rounded-tr-none"
                    : "bg-white/[0.03] border border-white/5 text-muted-foreground rounded-tl-none"
                )}
              >
                <p className="font-mono text-[9px] uppercase tracking-wider text-dim mb-1">
                  {isUser ? "You" : "NexTask Agent"}
                </p>
                <div className="space-y-1 leading-relaxed">
                  {(() => {
                    const lines = msg.content.split("\n");
                    return lines.map((line, lineIdx) => {
                      const isBullet = line.trim().startsWith("- ") || line.trim().startsWith("* ");
                      const cleanLine = isBullet ? line.trim().substring(2) : line;
                      const parts = cleanLine.split(/\*\*([\s\S]*?)\*\*/g);
                      
                      const inlineContent = parts.map((part, partIdx) => {
                        if (partIdx % 2 === 1) {
                          return <strong key={partIdx} className="font-semibold text-white">{part}</strong>;
                        }
                        return part;
                      });

                      if (isBullet) {
                        return (
                          <div key={lineIdx} className="flex gap-1.5 items-start pl-1 py-0.5">
                            <span className="text-accent select-none mt-1 shrink-0">•</span>
                            <span>{inlineContent}</span>
                          </div>
                        );
                      }
                      return (
                        <p key={lineIdx} className="min-h-[1em]">
                          {inlineContent}
                        </p>
                      );
                    });
                  })()}
                </div>
              </div>
            );
          })}

          {/* Thinking overlay */}
          {(isThinking || isSending) && (
            <div className="bg-white/[0.03] border border-white/5 text-muted-foreground rounded-2xl rounded-tl-none p-3.5 text-xs max-w-[85%] anim-slide-in-up">
              <p className="font-mono text-[9px] uppercase tracking-wider text-dim mb-1">
                NexTask Agent
              </p>
              <div className="flex items-center gap-2 py-1">
                <span className="size-1.5 bg-accent rounded-full animate-bounce" />
                <span className="size-1.5 bg-accent rounded-full animate-bounce [animation-delay:0.2s]" />
                <span className="size-1.5 bg-accent rounded-full animate-bounce [animation-delay:0.4s]" />
                <span className="text-[10px] font-mono text-dim ml-1">Analyzing...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Text Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-white/5 bg-background/50 shrink-0"
        >
          <div className="relative flex items-center">
            <input
              type="text"
              required
              disabled={isSending || isThinking}
              placeholder="Command the agent or ask a question..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="w-full bg-background border border-white/5 rounded-xl pl-4 pr-12 py-3 text-xs text-foreground placeholder-dim focus:outline-none focus:border-accent/40 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || isSending || isThinking}
              className="absolute right-2 p-2 bg-accent text-background hover:bg-accent/90 disabled:opacity-30 rounded-lg transition-all active:scale-95 cursor-pointer"
            >
              <svg className="size-3.5" viewBox="0 0 16 16" fill="currentColor">
                <path d="M15.89 1.11a.75.75 0 0 0-.8-.1l-14 6a.75.75 0 0 0 .02 1.38L6 10l4.22-4.22a.75.75 0 1 1 1.06 1.06L7 11l1.61 4.89a.75.75 0 0 0 1.38.02l6-14a.75.75 0 0 0-.1-.8Z" />
              </svg>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
