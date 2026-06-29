import { useEffect, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export function MomentumStreak() {
  const [streak, setStreak] = useState<{ streak_days: number; category: string } | null>(null);

  useEffect(() => {
    const fetchStreak = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/streak`);
        if (res.ok) {
          const data = await res.json();
          setStreak(data);
        }
      } catch {
        // Backend unavailable
      }
    };
    fetchStreak();
    const interval = setInterval(fetchStreak, 30000);
    return () => clearInterval(interval);
  }, []);

  if (!streak || streak.streak_days === 0) return null;

  return (
    <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-warn/10 ring-1 ring-warn/20 text-warn text-[11px] font-medium font-mono" title={`${streak.category} streak`}>
      <span>{streak.streak_days >= 5 ? "🔥" : "★"}</span>
      <span>{streak.streak_days}D STREAK</span>
    </div>
  );
}
