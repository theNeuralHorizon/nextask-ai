export function MeetingPrep() {
  const meeting = {
    title: "Latency Regression Sync",
    with: "Sarah Kim (SRE)",
    time: "15:00 - 15:30",
    countdown: "in 12 mins",
    location: "Google Meet",
  };

  const prepMaterials = [
    { type: "Telemetry", label: "p99 Latency auth path (climbed to 840ms)", link: "#" },
    { type: "Pull Request", label: "PR #247 — feature/payment-gateway", link: "#" },
    { type: "Email", label: "Re: Latency regression? (Sarah Kim)", link: "#" },
  ];

  return (
    <div className="bg-surface/40 ring-1 ring-white/5 rounded-2xl p-5 flex flex-col justify-between h-[180px] hover:ring-white/10 transition-shadow">
      <div className="space-y-2">
        {/* Meeting Header */}
        <div className="flex justify-between items-start">
          <div className="space-y-0.5">
            <span className="text-[10px] font-mono text-dim uppercase tracking-wider">
              Next Meeting Prep
            </span>
            <h4 className="text-sm font-semibold text-white leading-tight">
              {meeting.title}
            </h4>
            <p className="text-[11px] text-muted-foreground">
              with {meeting.with}
            </p>
          </div>
          <span className="text-[10px] font-mono text-critical bg-critical/5 ring-1 ring-critical/15 px-2 py-0.5 rounded-full uppercase tracking-wider font-medium">
            {meeting.countdown}
          </span>
        </div>

        {/* Prep items list */}
        <div className="space-y-1.5 pt-1">
          {prepMaterials.map((p, i) => (
            <div key={i} className="flex items-center gap-2 text-[11px]">
              <span className="text-[9px] font-mono text-accent bg-accent/10 px-1 rounded shrink-0 uppercase tracking-wider">
                {p.type}
              </span>
              <p className="text-muted-foreground truncate hover:text-white cursor-pointer select-none">
                {p.label}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Meet Button */}
      <div className="flex justify-between items-center border-t border-white/5 pt-2 mt-2">
        <span className="text-[10px] font-mono text-dim">{meeting.time} · {meeting.location}</span>
        <button className="text-[10px] font-mono text-accent hover:underline uppercase tracking-wider cursor-pointer">
          Join Meet ↗
        </button>
      </div>
    </div>
  );
}
