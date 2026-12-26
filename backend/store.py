"""
NexTask In-Memory Data Store
Replaces Firestore for local/demo mode. All state lives here.
In production this would be backed by Cloud Firestore.

Every visitor gets their own copy of the demo data below. Functions in this module
read and write only the session chosen by use_session() for the current request.
"""

import re
import uuid
from collections import OrderedDict
from contextvars import ContextVar
from copy import deepcopy
from datetime import datetime, timedelta
from types import SimpleNamespace

# --------------------------------------------------------------------------- #
# Task Store
# --------------------------------------------------------------------------- #
_tasks: dict[str, dict] = {
    "task-1": {
        "id": "task-1",
        "title": "Q3 Financial Analysis",
        "description": "Analyze budget data and compile the quarterly review document.",
        "deadline": (datetime.now() + timedelta(hours=22)).isoformat(),
        "deadline_label": "Tomorrow, 2:00 PM",
        "estimated_hours": 6,
        "actual_hours_spent": None,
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
        "actual_hours_spent": None,
        "priority": "medium",
        "completed": False,
        "created_at": datetime.now().isoformat(),
    },
    "task-3": {
        "id": "task-3",
        "title": "Review Vendor Contracts",
        "description": "Audit the new SLA terms with the cloud provider before Friday sign-off deadline.",
        "deadline": (datetime.now() + timedelta(days=4)).isoformat(),
        "deadline_label": "June 29, 5:00 PM",
        "estimated_hours": 4,
        "actual_hours_spent": None,
        "priority": "medium",
        "completed": False,
        "created_at": datetime.now().isoformat(),
    },
    "hist-1": {
        "id": "hist-1",
        "title": "Write Q2 slide deck",
        "description": "Finalize Q2 board-level slides — revenue variance section needs CFO input first.",
        "deadline": (datetime.now() - timedelta(days=4)).isoformat(),
        "deadline_label": "5 days ago",
        "estimated_hours": 3.0,
        "actual_hours_spent": 4.2,
        "priority": "high",
        "completed": True,
        "created_at": (datetime.now() - timedelta(days=5)).isoformat(),
    },
    "hist-2": {
        "id": "hist-2",
        "title": "Compile sales report",
        "description": "Pull CRM export, merge with ops data, and surface top 5 pipeline anomalies for Monday.",
        "deadline": (datetime.now() - timedelta(days=3)).isoformat(),
        "deadline_label": "4 days ago",
        "estimated_hours": 4.0,
        "actual_hours_spent": 4.0,
        "priority": "high",
        "completed": True,
        "created_at": (datetime.now() - timedelta(days=4)).isoformat(),
    },
    "hist-3": {
        "id": "hist-3",
        "title": "Review legal contracts",
        "description": "Legal flagged 2 indemnification clauses in the enterprise MSA — review and redline.",
        "deadline": (datetime.now() - timedelta(days=2)).isoformat(),
        "deadline_label": "3 days ago",
        "estimated_hours": 2.0,
        "actual_hours_spent": 1.5,
        "priority": "medium",
        "completed": True,
        "created_at": (datetime.now() - timedelta(days=3)).isoformat(),
    },
    "hist-4": {
        "id": "hist-4",
        "title": "Setup payments database",
        "description": "Provision RDS instance, run migration scripts, verify Stripe webhook endpoint is live.",
        "deadline": (datetime.now() - timedelta(days=1)).isoformat(),
        "deadline_label": "Yesterday",
        "estimated_hours": 8.0,
        "actual_hours_spent": 12.0,
        "priority": "high",
        "completed": True,
        "created_at": (datetime.now() - timedelta(days=2)).isoformat(),
    },
    "hist-5": {
        "id": "hist-5",
        "title": "Focus habit study session",
        "description": "Deep work block — 90-min uninterrupted study on system design patterns, no Slack.",
        "deadline": (datetime.now() - timedelta(hours=12)).isoformat(),
        "deadline_label": "12 hours ago",
        "estimated_hours": 1.0,
        "actual_hours_spent": 1.0,
        "priority": "low",
        "completed": True,
        "created_at": (datetime.now() - timedelta(days=1)).isoformat(),
    },
    "hist-6": {
        "id": "hist-6",
        "title": "Draft budget review",
        "description": "Prepare Q3 budget proposal with headcount projections for VP sign-off by EOW.",
        "deadline": (datetime.now() - timedelta(days=5)).isoformat(),
        "deadline_label": "6 days ago",
        "estimated_hours": 5.0,
        "actual_hours_spent": 7.5,
        "priority": "medium",
        "completed": True,
        "created_at": (datetime.now() - timedelta(days=6)).isoformat(),
    },
}


# --------------------------------------------------------------------------- #
# Calendar / Free-time Store (simulates Google Calendar data)
# --------------------------------------------------------------------------- #
def _demo_calendar(clock_shift: timedelta) -> list[dict]:
    """Three meetings, at sensible hours on the visitor's own clock."""
    today = datetime.now() + clock_shift

    def event(event_id, title, hour, minutes, is_flexible, day_offset=0):
        start = today.replace(hour=hour, minute=0, second=0, microsecond=0)
        if day_offset == 0 and start < today:
            day_offset = 1
        start += timedelta(days=day_offset) - clock_shift
        return {
            "id": event_id,
            "title": title,
            "start": start.isoformat(),
            "end": (start + timedelta(minutes=minutes)).isoformat(),
            "is_flexible": is_flexible,
        }

    return [
        event("cal-1", "Engineering Standup", 10, 30, True),
        event("cal-2", "Marketing Review Sync", 14, 60, True),
        event("cal-3", "Client Presentation", 11, 60, False, day_offset=1),
    ]


# --------------------------------------------------------------------------- #
# Goal Store
# --------------------------------------------------------------------------- #
_goals: dict[str, dict] = {
    "goal-1": {
        "id": "goal-1",
        "title": "Complete Project Thesis",
        "progress": 75,
        "target_date": (datetime.now() + timedelta(days=2)).strftime("%B %d"),
        "streak_days": 5,
        "last_logged": (datetime.now() - timedelta(hours=2)).isoformat(),
    },
    "goal-2": {
        "id": "goal-2",
        "title": "Learn Advanced Python APIs",
        "progress": 40,
        "target_date": (datetime.now() + timedelta(days=8)).strftime("%B %d"),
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

# Agent Status Tracker
_agent_status: dict[str, dict] = {
    "sentinel": {"status": "idle", "last_run": None, "last_result": "Not yet run"},
    "triage": {"status": "idle", "last_run": None, "last_result": "Not yet run"},
    "brief": {"status": "idle", "last_run": None, "last_result": "Not yet run"},
    "voice": {"status": "idle", "last_run": None, "last_result": "Not yet run"},
}

# Activity log for real-time agent activity stream
_activity_log: list[dict] = [
    {
        "id": "act-1",
        "timestamp": (datetime.now() - timedelta(seconds=30)).isoformat(),
        "icon": "agent",
        "text": "Sentinel checking deadlines and calendar availability...",
    },
    {
        "id": "act-2",
        "timestamp": (datetime.now() - timedelta(seconds=90)).isoformat(),
        "icon": "sync",
        "text": "Calendar reconciled · 3 events indexed",
    },
    {
        "id": "act-3",
        "timestamp": (datetime.now() - timedelta(seconds=180)).isoformat(),
        "icon": "inbox",
        "text": "Inbox scan complete · 0 new action items",
    },
]


# --------------------------------------------------------------------------- #
# Visitor Sessions
# --------------------------------------------------------------------------- #
# Sessions live in memory, so the least recently used is dropped when this is full.
MAX_SESSIONS = 1000

# Whoever knows a session id can read that session, so short ones are refused.
_SESSION_ID = re.compile(r"[0-9a-f]{64}")


# The demo dates above are relative to this moment.
_started_at = datetime.now()


def _demo_tasks() -> dict[str, dict]:
    """The demo tasks, dated from now rather than from when the server started."""
    uptime = datetime.now() - _started_at
    tasks = deepcopy(_tasks)
    for task in tasks.values():
        for key in ("deadline", "created_at"):
            task[key] = (datetime.fromisoformat(task[key]) + uptime).isoformat()
        if not task["completed"]:
            deadline = datetime.fromisoformat(task["deadline"])
            task["deadline_label"] = deadline.strftime("%A, %B %d")
    return tasks


def _new_session(utc_offset: timedelta | None = None) -> SimpleNamespace:
    # How far the visitor's clock is ahead of the server's.
    clock_shift = timedelta(0)
    if utc_offset is not None:
        clock_shift = utc_offset - datetime.now().astimezone().utcoffset()
    return SimpleNamespace(
        clock_shift=clock_shift,
        tasks=_demo_tasks(),
        calendar_events=_demo_calendar(clock_shift),
        goals=deepcopy(_goals),
        agent_status=deepcopy(_agent_status),
        activity_log=deepcopy(_activity_log),
        alerts={},
        alerts_dismissed=set(),
        chat_history=[],
        prep_materials={},
        last_morning_brief=None,
        last_triage_result=None,
        user_api_key=None,
        gmail_auth_state=None,
        gmail_code_verifier=None,
        gmail_credentials=_empty_gmail_credentials(),
        gmail_authenticated=False,
    )


def _empty_gmail_credentials() -> dict:
    return {"access_token": None, "refresh_token": None, "expires_at": None}


_sessions: OrderedDict[str, SimpleNamespace] = OrderedDict()
_current_session: ContextVar[SimpleNamespace] = ContextVar("current_session")


def use_session(session_id: str | None, utc_offset: timedelta | None = None):
    """Select the visitor's session for the current request.

    Without a valid id the visitor gets fresh demo data that is not kept.
    """
    if not session_id or not _SESSION_ID.fullmatch(session_id):
        _current_session.set(_new_session(utc_offset))
        return
    session = _sessions.get(session_id) or _new_session(utc_offset)
    _sessions[session_id] = session
    _sessions.move_to_end(session_id)
    while len(_sessions) > MAX_SESSIONS:
        _sessions.popitem(last=False)
    _current_session.set(session)


def _session() -> SimpleNamespace:
    return _current_session.get()


# --------------------------------------------------------------------------- #
# Public API
# --------------------------------------------------------------------------- #
def get_user_api_key() -> str | None:
    return _session().user_api_key


def set_user_api_key(api_key: str):
    _session().user_api_key = api_key


def get_all_tasks() -> list[dict]:
    return list(_session().tasks.values())


def get_task(task_id: str) -> dict | None:
    return _session().tasks.get(task_id)


def create_task(
    title: str,
    description: str,
    deadline_label: str,
    estimated_hours: float,
    priority: str,
    actual_hours_spent: float | None = None,
    deadline: datetime | None = None,
) -> dict:
    task_id = f"task-{uuid.uuid4().hex[:8]}"
    deadline_dt = deadline or datetime.now() + timedelta(days=1)
    task = {
        "id": task_id,
        "title": title,
        "description": description,
        "deadline": deadline_dt.isoformat(),
        "deadline_label": deadline_label,
        "estimated_hours": estimated_hours,
        "actual_hours_spent": actual_hours_spent,
        "priority": priority,
        "completed": False,
        "created_at": datetime.now().isoformat(),
    }
    _session().tasks[task_id] = task
    return task


def update_task(task_id: str, updates: dict) -> dict | None:
    if task_id in _session().tasks:
        # If task is being marked completed, auto-impute actual_hours_spent if missing
        if (
            updates.get("completed") is True
            and not _session().tasks[task_id].get("completed", False)
            and "actual_hours_spent" not in updates
            and _session().tasks[task_id].get("actual_hours_spent") is None
        ):
            import random

            est = _session().tasks[task_id].get("estimated_hours", 2.0)
            # Deterministic random based on task title to keep tests repeatable
            title = _session().tasks[task_id].get("title", "")
            seed_val = sum(ord(c) for c in title)
            random.seed(seed_val)
            factor = random.uniform(0.8, 1.4)
            updates["actual_hours_spent"] = round(est * factor, 2)
        _session().tasks[task_id].update(updates)
        return _session().tasks[task_id]
    return None


def get_all_goals() -> list[dict]:
    return list(_session().goals.values())


def update_goal_progress(goal_id: str, delta: int) -> dict | None:
    if goal_id in _session().goals:
        _session().goals[goal_id]["progress"] = min(
            100, _session().goals[goal_id]["progress"] + delta
        )
        _session().goals[goal_id]["last_logged"] = datetime.now().isoformat()
        _session().goals[goal_id]["streak_days"] += 1
        return _session().goals[goal_id]
    return None


def get_clock_shift() -> timedelta:
    """How far the visitor's clock is ahead of the server's."""
    return _session().clock_shift


def on_visitor_clock(iso: str) -> datetime:
    return datetime.fromisoformat(iso) + _session().clock_shift


def get_calendar_events() -> list[dict]:
    return _session().calendar_events


def get_flexible_events() -> list[dict]:
    return [e for e in _session().calendar_events if e.get("is_flexible")]


_SLOT = timedelta(minutes=30)
WORKDAY_HOURS = range(8, 20)


def schedule_focus_blocks(task_id: str) -> list[dict]:
    """Book the task's estimated hours into free calendar time before its deadline.

    An overdue task gets the first free time in the next two days. Returns the new
    events, which cover less than the estimate when there is not enough free time.
    """
    task = _session().tasks[task_id]
    events = _session().calendar_events
    now = datetime.now()
    deadline = datetime.fromisoformat(task["deadline"])
    if deadline <= now:
        deadline = now + timedelta(days=2)

    busy = [
        (datetime.fromisoformat(e["start"]), datetime.fromisoformat(e["end"]))
        for e in events
    ]
    slot = now.replace(minute=0, second=0, microsecond=0)
    while slot < now:
        slot += _SLOT

    blocks: list[list[datetime]] = []
    remaining = timedelta(hours=task["estimated_hours"])
    while remaining > timedelta(0) and slot + _SLOT <= deadline:
        end = slot + _SLOT
        in_workday = (slot + _session().clock_shift).hour in WORKDAY_HOURS
        if in_workday and not any(slot < e and end > s for s, e in busy):
            if blocks and blocks[-1][1] == slot:
                blocks[-1][1] = end
            else:
                blocks.append([slot, end])
            remaining -= _SLOT
        slot = end

    booked = [
        {
            "id": f"focus-{uuid.uuid4().hex[:8]}",
            "title": f"Focus: {task['title']}",
            "start": start.isoformat(),
            "end": end.isoformat(),
            "is_flexible": False,
            "task_id": task_id,
        }
        for start, end in blocks
    ]
    events.extend(booked)
    # The booked hours now count as busy, which must not raise a new alert for this task.
    task["alerted"] = True
    return booked


def get_all_alerts() -> list[dict]:
    # Dynamic Sentinel alerts derived from unfinished tasks. A task the sentinel has
    # already raised an alert for does not get a second one.
    alerted = {a.get("task_id") for a in _session().alerts.values()}
    tasks = [
        t for t in get_all_tasks() if not t.get("completed") and t["id"] not in alerted
    ]
    risks = []

    for t in tasks:
        # Calculate hours until due
        try:
            deadline_dt = datetime.fromisoformat(t["deadline"])
            hours_until_due = (deadline_dt - datetime.now()).total_seconds() / 3600.0
        except (KeyError, TypeError, ValueError):
            hours_until_due = 0

        # Overdue tasks
        if hours_until_due < 0:
            hours_late = abs(int(hours_until_due))
            alert_id = f"risk-{t['id']}"
            if alert_id not in _session().alerts_dismissed:
                risks.append(
                    {
                        "id": alert_id,
                        "title": f"{t['title']} is overdue",
                        "description": f"{hours_late}h past deadline. Book time for it now.",
                        "category": "critical",
                        "actionLabel": "Book focus time",
                        "task_id": t["id"],
                    }
                )
        # Due within 24h with effort >= 3h
        elif 0 <= hours_until_due < 24 and t.get("estimated_hours", 2) >= 3:
            hours_rem = int(hours_until_due)
            alert_id = f"risk-effort-{t['id']}"
            if alert_id not in _session().alerts_dismissed:
                risks.append(
                    {
                        "id": alert_id,
                        "title": f"Deadline crunch: {t['title']}",
                        "description": f"{t['estimated_hours']}h effort, {hours_rem}h remaining. Book focus time now.",
                        "category": "warning",
                        "actionLabel": "Book focus time",
                        "task_id": t["id"],
                    }
                )

    # Combine computed task risks with static alerts in _session().alerts (filter out dismissed ones)
    combined = list(risks)
    for alert_id, alert in _session().alerts.items():
        if alert_id not in _session().alerts_dismissed:
            combined.append(alert)

    # Sort: critical first, then warning, then others
    def sort_key(x):
        cat = x.get("category", "")
        if cat == "critical":
            return 0
        elif cat == "warning":
            return 1
        return 2

    combined.sort(key=sort_key)
    return combined


def add_alert(alert: dict) -> dict:
    _session().alerts[alert["id"]] = alert
    return alert


def dismiss_alert(alert_id: str) -> bool:
    _session().alerts_dismissed.add(alert_id)
    alert = _session().alerts.pop(alert_id, None)
    task = get_task((alert or {}).get("task_id") or "")
    if task:
        # Otherwise the same risk would come straight back as a computed one.
        overdue = datetime.fromisoformat(task["deadline"]) < datetime.now()
        kind = "risk" if overdue else "risk-effort"
        _session().alerts_dismissed.add(f"{kind}-{task['id']}")
    return True


def get_chat_history() -> list[dict]:
    return _session().chat_history


def append_chat(role: str, content: str):
    _session().chat_history.append({"role": role, "content": content})


def calculate_free_hours_before(deadline_iso: str) -> float:
    """Compute rough free hours between now and a deadline."""
    try:
        deadline = datetime.fromisoformat(deadline_iso)
    except (TypeError, ValueError):
        return 8.0  # fallback
    now = datetime.now()
    if deadline <= now:
        return 0.0
    total_hours = (deadline - now).total_seconds() / 3600
    # Subtract blocked calendar time
    busy_hours = 0.0
    for ev in _session().calendar_events:
        try:
            ev_start = datetime.fromisoformat(ev["start"])
            ev_end = datetime.fromisoformat(ev["end"])
            if now <= ev_start <= deadline:
                busy_hours += (ev_end - ev_start).total_seconds() / 3600
        except (KeyError, TypeError, ValueError):
            pass
    # Deduct non-working hours (assume 8 working hours per day)
    working_days = total_hours / 24
    available = working_days * 8 - busy_hours
    return max(0.0, available)


def get_morning_brief() -> dict | None:
    return _session().last_morning_brief


def set_morning_brief(brief: dict):
    _session().last_morning_brief = brief


def get_triage_result() -> dict | None:
    return _session().last_triage_result


def set_triage_result(result: dict):
    _session().last_triage_result = result


def get_gmail_credentials() -> dict:
    return _session().gmail_credentials


def set_gmail_credentials(
    access_token: str | None, refresh_token: str | None, expires_in: int | None
):
    expires_at_ts = None
    if expires_in:
        expires_at_ts = (datetime.now() + timedelta(seconds=expires_in)).isoformat()
    _session().gmail_credentials["access_token"] = access_token
    if refresh_token:
        _session().gmail_credentials["refresh_token"] = refresh_token
    if expires_at_ts:
        _session().gmail_credentials["expires_at"] = expires_at_ts


def clear_gmail_credentials():
    _session().gmail_credentials = _empty_gmail_credentials()


def set_gmail_auth_mode(authenticated: bool):
    _session().gmail_authenticated = authenticated


def is_gmail_authenticated() -> bool:
    return _session().gmail_authenticated


def set_gmail_auth_state(state: str | None):
    _session().gmail_auth_state = state


def get_gmail_auth_state() -> str | None:
    return _session().gmail_auth_state


def set_gmail_code_verifier(verifier: str | None):
    _session().gmail_code_verifier = verifier


def get_gmail_code_verifier() -> str | None:
    return _session().gmail_code_verifier


def update_agent_status(agent: str, last_result: str = "", status: str = "active"):
    """Update the running status of a named background agent."""
    if agent in _session().agent_status:
        _session().agent_status[agent]["status"] = status
        _session().agent_status[agent]["last_run"] = datetime.now().isoformat()
        if last_result:
            _session().agent_status[agent]["last_result"] = last_result


def get_prep_materials(event_id: str) -> list[dict]:
    materials = _session().prep_materials.get(event_id)
    if materials:
        return materials
    # Auto-generate prep materials from calendar event context
    event = None
    for e in _session().calendar_events:
        if e["id"] == event_id:
            event = e
            break
    if not event:
        return []
    title_lower = event.get("title", "").lower()
    materials = []
    if "standup" in title_lower or "sync" in title_lower:
        materials = [
            {
                "type": "Action Items",
                "label": "Review yesterday's action items and blockers",
            },
            {"type": "PR", "label": "PR #247 — feature/payment-gateway needs review"},
        ]
    elif "client" in title_lower or "presentation" in title_lower:
        materials = [
            {"type": "Slide Deck", "label": "Q3 Financial Analysis deck (draft)"},
            {"type": "Context", "label": "Client email chain from this morning"},
        ]
    elif "review" in title_lower:
        materials = [
            {
                "type": "Telemetry",
                "label": "p99 latency auth path — check latest metrics",
            },
            {"type": "PR", "label": "PR #247 — feature/payment-gateway"},
        ]
    elif "marketing" in title_lower:
        materials = [
            {"type": "Brief", "label": "Campaign performance summary"},
            {"type": "Agenda", "label": "Q3 content calendar review"},
        ]
    else:
        materials = [
            {"type": "Summary", "label": f"Prepare notes for {event['title']}"},
        ]
    _session().prep_materials[event_id] = materials
    return materials


def append_activity(icon: str, text: str):
    entry = {
        "id": f"act-{uuid.uuid4().hex[:8]}",
        "timestamp": datetime.now().isoformat(),
        "icon": icon,
        "text": text,
    }
    _session().activity_log.insert(0, entry)
    _session().activity_log[:] = _session().activity_log[:50]


def get_activity_log() -> list[dict]:
    return _session().activity_log


def compute_streak() -> dict:
    goals = get_all_goals()
    max_streak = max((g.get("streak_days", 0) for g in goals), default=0)
    category = "focus"
    for g in goals:
        if g.get("streak_days", 0) == max_streak:
            title_lower = g.get("title", "").lower()
            if "focus" in title_lower or "habit" in title_lower:
                category = "focus"
            elif "python" in title_lower or "learn" in title_lower:
                category = "learning"
            elif "thesis" in title_lower or "project" in title_lower:
                category = "project"
            break
    return {"streak_days": max_streak, "category": category}


def get_agent_status() -> dict:
    """Return a snapshot of all agent statuses."""
    return {
        k: {**v, "last_run_display": _format_ago(v["last_run"])}
        for k, v in _session().agent_status.items()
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
    except (TypeError, ValueError):
        return "unknown"


def build_full_project_context() -> str:
    """Build a comprehensive context string representing the current state of the dashboard."""
    try:
        now = datetime.now()
        current_time_str = now.strftime("%A, %B %d, %Y, %I:%M %p")

        # 1. Tasks
        tasks = get_all_tasks()
        pending_tasks = [t for t in tasks if not t.get("completed")]

        task_lines = []
        for t in pending_tasks:
            task_lines.append(
                f"- [{t.get('priority', 'medium').upper()}] {t['title']} "
                f"(Due: {t.get('deadline_label', 'TBD')}, Est: {t.get('estimated_hours', 2)}h) "
                f"- Description: {t.get('description', '')}"
            )
        task_str = "\n".join(task_lines) if task_lines else "None"

        # 2. Calendar
        events = get_calendar_events()
        event_lines = []
        for e in events:
            try:
                start_dt = datetime.fromisoformat(e["start"])
                end_dt = datetime.fromisoformat(e["end"])
                time_str = f"{start_dt.strftime('%b %d, %I:%M %p')} - {end_dt.strftime('%I:%M %p')}"
            except (KeyError, TypeError, ValueError):
                time_str = f"{e['start']} to {e['end']}"
            flex_str = "Flexible" if e.get("is_flexible") else "Fixed"
            event_lines.append(f"- {e['title']} ({time_str}, {flex_str})")
        calendar_str = "\n".join(event_lines) if event_lines else "None"

        # 3. Goals
        goals = get_all_goals()
        goal_lines = []
        for g in goals:
            goal_lines.append(
                f"- {g['title']}: {g.get('progress', 0)}% complete "
                f"(Target: {g.get('target_date', 'Continuous')}, Streak: {g.get('streak_days', 0)} days)"
            )
        goal_str = "\n".join(goal_lines) if goal_lines else "None"

        # 4. Proactive Alerts
        alerts = get_all_alerts()
        alert_lines = []
        for a in alerts:
            alert_lines.append(
                f"- [{a.get('category', 'general').upper()}] {a['title']}: {a.get('description', '')}"
            )
        alert_str = "\n".join(alert_lines) if alert_lines else "None"

        # 5. Active Emails & Inbox Triage Summary
        try:
            from agents.inbox_triage import SIMULATED_EMAILS

            emails = SIMULATED_EMAILS
        except ImportError:
            emails = []

        email_lines = []
        for e in emails:
            email_lines.append(
                f"  * From: {e.get('from', '')} | Subject: '{e.get('subject', '')}' | Body: '{e.get('body', '')}'"
            )
        email_str = "\n".join(email_lines) if email_lines else "None"

        triage = get_triage_result()
        if triage:
            triage_str = (
                f"Triage Analysis:\n"
                f"  - Emails Analyzed: {triage.get('emails_analyzed', 0)}\n"
                f"  - Action Items Found: {triage.get('action_items_found', 0)}\n"
            )
            for item in triage.get("summary", []):
                action_needed = "Yes" if item.get("requires_action") else "No"
                triage_str += f"  * Email: '{item.get('email')}' from {item.get('from')} (Requires Action: {action_needed})\n"
        else:
            triage_str = "No email triage has been run yet."

        triage_str = f"Active Emails in Inbox:\n{email_str}\n\n{triage_str}"

        # 6. Morning Brief Narrative
        brief = get_morning_brief()
        if brief and brief.get("narrative"):
            brief_str = f"Morning Brief Narrative:\n{brief['narrative']}"
        else:
            brief_str = "No daily briefing generated yet."

        return (
            f"CURRENT DATE & TIME: {current_time_str}\n\n"
            f"ACTIVE TASKS:\n{task_str}\n\n"
            f"CALENDAR SCHEDULE:\n{calendar_str}\n\n"
            f"USER GOALS:\n{goal_str}\n\n"
            f"PROACTIVE ALERTS:\n{alert_str}\n\n"
            f"INBOX TRIAGE SUMMARY:\n{triage_str.strip()}\n\n"
            f"DAILY BRIEFING:\n{brief_str}"
        )
    except Exception as e:  # noqa: BLE001
        return f"Productivity context unavailable: {e}"
