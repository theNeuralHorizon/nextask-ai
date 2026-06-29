import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export function MeetingPrep() {
  const [meeting, setMeeting] = useState<any>(null);
  const [prepMaterials, setPrepMaterials] = useState<any[]>([]);

  useEffect(() => {
    const fetchNextMeeting = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/calendar/next-meeting`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.meeting) {
            const m = data.meeting;
            const startTime = new Date(m.start);
            const endTime = new Date(m.end);
            const timeStr = `${startTime.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })} - ${endTime.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}`;
            const now = new Date();
            const diffMs = startTime.getTime() - now.getTime();
            const diffMins = Math.floor(diffMs / 60000);
            const countdown = diffMins <= 0 ? "Now" : diffMins < 60 ? `in ${diffMins}m` : `in ${Math.floor(diffMins / 60)}h`;

            setMeeting({
              title: m.title,
              time: timeStr,
              countdown,
              location: m.is_flexible ? "Flexible" : "Calendar",
            });
            setPrepMaterials(data.prep_materials || []);
          }
        }
      } catch {
        // Backend unavailable
      }
    };
    fetchNextMeeting();
  }, []);

  if (!meeting) {
    return (
      <div className="bg-surface/40 ring-1 ring-white/5 rounded-2xl p-5 h-[180px] flex items-center justify-center">
        <p className="text-[11px] text-dim">No upcoming meetings</p>
      </div>
    );
  }

  return (
    <div className="bg-surface/40 ring-1 ring-white/5 rounded-2xl p-5 flex flex-col justify-between min-h-[180px] h-auto hover:ring-white/10 transition-shadow pb-4">
      <div className="space-y-2">
        <div className="flex justify-between items-start">
          <div className="space-y-0.5">
            <span className="text-[10px] font-mono text-dim uppercase tracking-wider">
              Next Meeting Prep
            </span>
            <h4 className="text-sm font-semibold text-white leading-tight" title={meeting.title}>
              {meeting.title}
            </h4>
          </div>
          <span className="text-[10px] font-mono text-critical bg-critical/5 ring-1 ring-critical/15 px-2 py-0.5 rounded-full uppercase tracking-wider font-medium">
            {meeting.countdown}
          </span>
        </div>

        <div className="space-y-1.5 pt-1">
          {prepMaterials.map((p: any, i: number) => (
            <div key={i} className="flex items-start gap-2 text-[11px] min-w-0">
              <span className={cn(
                "text-[9px] font-mono px-1.5 py-0.5 rounded shrink-0 uppercase tracking-wider font-semibold",
                p.type.toUpperCase() === "PR"
                  ? "text-[#3b82f6] bg-[#3b82f6]/10 border border-[#3b82f6]/20"
                  : "text-accent bg-accent/10"
              )}>
                {p.type}
              </span>
              <div className="relative group/tooltip flex-1 min-w-0">
                <p className="text-muted-foreground whitespace-normal break-words cursor-help leading-relaxed">{p.label}</p>
                <div className="absolute left-0 bottom-full mb-1.5 hidden group-hover/tooltip:block bg-surface ring-1 ring-white/10 text-foreground text-[10px] p-2.5 rounded-lg shadow-2xl z-50 whitespace-normal w-64 break-words leading-normal">
                  {p.label}
                </div>
              </div>
            </div>
          ))}
          {prepMaterials.length === 0 && (
            <p className="text-[11px] text-dim italic">No prep materials available</p>
          )}
        </div>
      </div>

      <div className="flex justify-between items-center border-t border-white/5 pt-2 mt-3">
        <span className="text-[10px] font-mono text-dim">{meeting.time} · {meeting.location}</span>
      </div>
    </div>
  );
}
