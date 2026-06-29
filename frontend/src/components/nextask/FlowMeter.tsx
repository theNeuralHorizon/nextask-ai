import { useEffect, useState } from "react";

interface FlowMeterProps {
  tasks?: any[];
  alerts?: any[];
}

// Base hourly multipliers (0.6 to 1.25) starting 08:00
const MULTIPLIERS = [0.75, 0.9, 1.15, 1.25, 1.15, 0.9, 0.8, 1.0, 1.1, 1.0, 0.8, 0.65];

export function FlowMeter({ tasks = [], alerts = [] }: FlowMeterProps) {
  const [hover, setHover] = useState<number | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  // Calculate current base load from tasks & alerts
  const pending = tasks.filter((t: any) => !t.completed);
  const criticalCount = pending.filter((t: any) => t.priority === "critical").length;
  const highCount = pending.filter((t: any) => t.priority === "high").length;
  const otherCount = pending.length - criticalCount - highCount;
  const alertCount = alerts.length;

  const baseLoad = Math.min(
    95,
    Math.max(
      15,
      35 + criticalCount * 15 + highCount * 10 + otherCount * 4 + alertCount * 15
    )
  );

  // Generate the curve relative to the current baseLoad
  const CURVE = MULTIPLIERS.map((m) => Math.min(100, Math.round(baseLoad * m)));

  const now = new Date();
  const hourIdx = Math.max(0, Math.min(CURVE.length - 1, now.getHours() - 8));
  const current = CURVE[hourIdx];
  const _ = tick; // re-eval on tick
  void _;

  const peak = Math.max(...CURVE);
  const peakIdx = CURVE.indexOf(peak);
  const peakHour = `${String(8 + peakIdx).padStart(2, "0")}:00`;

  const W = 280;
  const H = 64;
  const step = W / (CURVE.length - 1);
  const points = CURVE.map((v, i) => `${i * step},${H - (v / 100) * H}`).join(" ");
  const area = `M0,${H} L${points} L${W},${H} Z`;

  return (
    <div className="bg-indigo-950/30 border border-indigo-500/20 p-5 rounded-2xl space-y-4">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-[10px] text-dim font-mono uppercase tracking-[0.18em]">Flow / Energy Model</p>
          <h4 className="text-base font-medium">Cognitive Load</h4>
        </div>
        <div className="text-right">
          <p className="font-mono text-2xl text-accent leading-none">{hover ?? current}<span className="text-xs text-dim">%</span></p>
          <p className="text-[10px] text-dim font-mono uppercase tracking-wider mt-1">Now</p>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-16 overflow-visible">
        <defs>
          <linearGradient id="flowGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.45" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#flowGrad)" />
        <polyline points={points} fill="none" stroke="var(--accent)" strokeWidth="1.5" />
        {CURVE.map((v, i) => (
          <circle
            key={i}
            cx={i * step}
            cy={H - (v / 100) * H}
            r={i === hourIdx ? 3 : 1.5}
            fill={i === hourIdx ? "var(--accent)" : "var(--dim)"}
            className="cursor-pointer"
            onMouseEnter={() => setHover(v)}
            onMouseLeave={() => setHover(null)}
          />
        ))}
        <line
          x1={hourIdx * step} y1={0} x2={hourIdx * step} y2={H}
          stroke="var(--accent)" strokeWidth="1" strokeDasharray="2 3" opacity="0.4"
        />
      </svg>

      <div className="flex items-center justify-between text-[10px] font-mono text-dim">
        <span>Peak window <span className="text-accent">{peakHour}</span></span>
        <span>Forecast: dip @ 18:00</span>
      </div>
    </div>
  );
}
