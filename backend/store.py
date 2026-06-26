"""
NexTask In-Memory Data Store
Replaces Firestore for local/demo mode. All state lives here.
In production this would be backed by Cloud Firestore.
"""

from datetime import datetime, timedelta
from typing import List, Dict
import uuid

# --------------------------------------------------------------------------- #
# Task Store
# --------------------------------------------------------------------------- #
_tasks: Dict[str, Dict] = {
    "task-1": {
        "id": "task-1",
        "title": "Q3 Financial Analysis",
        "description": "Analyze budget data and compile the quarterly review document.",
        "deadline": (datetime.now() + timedelta(hours=22)).isoformat(),
        "deadline_label": "Tomorrow, 2:00 PM",
        "estimated_hours": 6,
        "priority": "high",
        "completed": False,
        "created_at": datetime.now().isoformat(),
    },
    "task-2": {
        "id": "task-2",
        "title": "Prepare Slide Deck",
        "description": "Create presentation slides for the engineering sync meeting.",
        "deadline": (datetime.now() + timedelta(days=2)).isoformat(),
        "deadline_label": "June 27, 10:00 AM",
        "estimated_hours": 2,
        "priority": "medium",
        "completed": False,
        "created_at": datetime.now().isoformat(),
    },
    "task-3": {
        "id": "task-3",
        "title": "Review Vendor Contracts",
        "description": "Audit the new SLA with our cloud provider.",
        "deadline": (datetime.now() + timedelta(days=4)).isoformat(),
        "deadline_label": "June 29, 5:00 PM",
        "estimated_hours": 4,
        "priority": "low",
        "completed": False,
        "created_at": datetime.now().isoformat(),
    },
}

# --------------------------------------------------------------------------- #
# Calendar / Free-time Store (simulates Google Calendar data)
# --------------------------------------------------------------------------- #
_calendar_events: List[Dict] = [
    {
        "id": "cal-1",
        "title": "Engineering Standup",
        "start": (datetime.now() + timedelta(hours=9)).isoformat(),
        "end": (datetime.now() + timedelta(hours=9, minutes=30)).isoformat(),
        "is_flexible": True,
    },
    {
        "id": "cal-2",
        "title": "Marketing Review Sync",
        "start": (datetime.now() + timedelta(hours=13)).isoformat(),
        "end": (datetime.now() + timedelta(hours=14)).isoformat(),
        "is_flexible": True,
    },
    {
        "id": "cal-3",
        "title": "Client Presentation",
        "start": (datetime.now() + timedelta(days=1, hours=14)).isoformat(),
        "end": (datetime.now() + timedelta(days=1, hours=15)).isoformat(),
        "is_flexible": False,
    },
]

# --------------------------------------------------------------------------- #
# Goal Store
# --------------------------------------------------------------------------- #
_goals: Dict[str, Dict] = {
    "goal-1": {
        "id": "goal-1",
        "title": "Complete Project Thesis",
        "progress": 75,
        "target_date": "June 29",
        "streak_days": 5,
        "last_logged": (datetime.now() - timedelta(hours=2)).isoformat(),
    },
    "goal-2": {
        "id": "goal-2",
        "title": "Learn Advanced Python APIs",
        "progress": 40,
        "target_date": "July 5",
        "streak_days": 0,
        "last_logged": (datetime.now() - timedelta(days=3)).isoformat(),
    },
    "goal-3": {
        "id": "goal-3",
        "title": "Daily Focus Habit (45m)",
        "progress": 60,
        "target_date": "Continuous",
        "streak_days": 3,
        "last_logged": (datetime.now() - timedelta(hours=18)).isoformat(),
    },
}

# --------------------------------------------------------------------------- #
# Proactive Alerts Store
# --------------------------------------------------------------------------- #
_alerts: Dict[str, Dict] = {}

# --------------------------------------------------------------------------- #
# Chat History Store (per session)
# --------------------------------------------------------------------------- #
_chat_history: List[Dict] = []

# Agent Cache
_last_morning_brief: Dict | None = None
_last_triage_result: Dict | None = None

# Agent Status Tracker
_agent_status: Dict[str, Dict] = {
    "sentinel": {"status": "idle", "last_run": None, "last_result": "Not yet run"},
    "triage": {"status": "idle", "last_run": None, "last_result": "Not yet run"},
    "brief": {"status": "idle", "last_run": None, "last_result": "Not yet run"},
    "voice": {"status": "idle", "last_run": None, "last_result": "Not yet run"},
}


# --------------------------------------------------------------------------- #
# Public API
# --------------------------------------------------------------------------- #
def get_all_tasks() -> List[Dict]:
    return list(_tasks.values())


def get_task(task_id: str) -> Dict | None:
    return _tasks.get(task_id)


def create_task(
    title: str,
    description: str,
    deadline_label: str,
    estimated_hours: float,
    priority: str,
) -> Dict:
    task_id = f"task-{uuid.uuid4().hex[:8]}"
    deadline_dt = datetime.now() + timedelta(days=1)
    task = {
        "id": task_id,
        "title": title,
        "description": description,
        "deadline": deadline_dt.isoformat(),
        "deadline_label": deadline_label,
        "estimated_hours": estimated_hours,
        "priority": priority,
        "completed": False,
        "created_at": datetime.now().isoformat(),
    }
    _tasks[task_id] = task
    return task


def update_task(task_id: str, updates: Dict) -> Dict | None:
    if task_id in _tasks:
        _tasks[task_id].update(updates)
        return _tasks[task_id]
    return None


def get_all_goals() -> List[Dict]:
    return list(_goals.values())


def update_goal_progress(goal_id: str, delta: int) -> Dict | None:
    if goal_id in _goals:
        _goals[goal_id]["progress"] = min(100, _goals[goal_id]["progress"] + delta)
        _goals[goal_id]["last_logged"] = datetime.now().isoformat()
        _goals[goal_id]["streak_days"] += 1
        return _goals[goal_id]
    return None


def get_calendar_events() -> List[Dict]:
    return _calendar_events


def get_flexible_events() -> List[Dict]:
    return [e for e in _calendar_events if e.get("is_flexible")]


def get_all_alerts() -> List[Dict]:
    return list(_alerts.values())


def add_alert(alert: Dict) -> Dict:
    _alerts[alert["id"]] = alert
    return alert


def dismiss_alert(alert_id: str) -> bool:
    if alert_id in _alerts:
        del _alerts[alert_id]
        return True
    return False


def get_chat_history() -> List[Dict]:
    return _chat_history


def append_chat(role: str, content: str):
    _chat_history.append({"role": role, "content": content})


def calculate_free_hours_before(deadline_iso: str) -> float:
    """Compute rough free hours between now and a deadline."""
    try:
        deadline = datetime.fromisoformat(deadline_iso)
    except Exception:
        return 8.0  # fallback
    now = datetime.now()
    if deadline <= now:
        return 0.0
    total_hours = (deadline - now).total_seconds() / 3600
    # Subtract blocked calendar time
    busy_hours = 0.0
    for ev in _calendar_events:
        try:
            ev_start = datetime.fromisoformat(ev["start"])
            ev_end = datetime.fromisoformat(ev["end"])
            if now <= ev_start <= deadline:
                busy_hours += (ev_end - ev_start).total_seconds() / 3600
        except Exception:
            pass
    # Deduct non-working hours (assume 8 working hours per day)
    working_days = total_hours / 24
    available = working_days * 8 - busy_hours
    return max(0.0, available)


def get_morning_brief() -> Dict | None:
    return _last_morning_brief


def set_morning_brief(brief: Dict):
    global _last_morning_brief
    _last_morning_brief = brief


def get_triage_result() -> Dict | None:
    return _last_triage_result


def set_triage_result(result: Dict):
    global _last_triage_result
    _last_triage_result = result


def update_agent_status(agent: str, last_result: str = "", status: str = "active"):
    """Update the running status of a named background agent."""
    if agent in _agent_status:
        _agent_status[agent]["status"] = status
        _agent_status[agent]["last_run"] = datetime.now().isoformat()
        if last_result:
            _agent_status[agent]["last_result"] = last_result


def get_agent_status() -> Dict:
    """Return a snapshot of all agent statuses."""
    return {
        k: {**v, "last_run_display": _format_ago(v["last_run"])}
        for k, v in _agent_status.items()
    }


def _format_ago(iso: str | None) -> str:
    """Convert an ISO timestamp to a human-readable 'X ago' string."""
    if not iso:
        return "never"
    try:
        delta = datetime.now() - datetime.fromisoformat(iso)
        secs = int(delta.total_seconds())
        if secs < 60:
            return f"{secs}s ago"
        if secs < 3600:
            return f"{secs // 60}m ago"
        return f"{secs // 3600}h ago"
    except Exception:
        return "unknown"
