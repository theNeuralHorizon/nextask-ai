import { useEffect, useState } from "react";

// Hourly energy curve (0-100) starting 08:00
const CURVE = [55, 72, 88, 92, 85, 70, 60, 78, 86, 80, 65, 50];

export function FlowMeter() {
  const [hover, setHover] = useState<number | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);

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
    <div className="bg-surface/50 p-5 rounded-2xl ring-1 ring-white/5 space-y-4">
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
