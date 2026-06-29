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
def _get_event_time(hour: int, minute: int, day_offset: int = 0) -> datetime:
    now = datetime.now()
    target = now.replace(hour=hour, minute=minute, second=0, microsecond=0)
    if day_offset == 0 and target < now:
        target += timedelta(days=1)
    elif day_offset > 0:
        target += timedelta(days=day_offset)
    return target


_calendar_events: List[Dict] = [
    {
        "id": "cal-1",
        "title": "Engineering Standup",
        "start": _get_event_time(10, 0, 0).isoformat(),
        "end": _get_event_time(10, 30, 0).isoformat(),
        "is_flexible": True,
    },
    {
        "id": "cal-2",
        "title": "Marketing Review Sync",
        "start": _get_event_time(14, 0, 0).isoformat(),
        "end": _get_event_time(15, 0, 0).isoformat(),
        "is_flexible": True,
    },
    {
        "id": "cal-3",
        "title": "Client Presentation",
        "start": _get_event_time(11, 0, 1).isoformat(),
        "end": _get_event_time(12, 0, 1).isoformat(),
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

# Gmail OAuth CSRF state
_gmail_auth_state: str | None = None
_gmail_code_verifier: str | None = None

# Gmail OAuth Credentials Store
_gmail_credentials: Dict = {
    "access_token": None,
    "refresh_token": None,
    "expires_at": None,
}

# Gmail auth mode tracking (True = real Gmail, False = simulated/demo)
_gmail_authenticated: bool = False

# Agent Status Tracker
_agent_status: Dict[str, Dict] = {
    "sentinel": {"status": "idle", "last_run": None, "last_result": "Not yet run"},
    "triage": {"status": "idle", "last_run": None, "last_result": "Not yet run"},
    "brief": {"status": "idle", "last_run": None, "last_result": "Not yet run"},
    "voice": {"status": "idle", "last_run": None, "last_result": "Not yet run"},
}

# Activity log for real-time agent activity stream
_activity_log: List[Dict] = [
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

# Meeting prep materials keyed by calendar event id
_prep_materials: Dict[str, List[Dict]] = {}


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
    actual_hours_spent: float | None = None,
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
        "actual_hours_spent": actual_hours_spent,
        "priority": priority,
        "completed": False,
        "created_at": datetime.now().isoformat(),
    }
    _tasks[task_id] = task
    return task


def update_task(task_id: str, updates: Dict) -> Dict | None:
    if task_id in _tasks:
        # If task is being marked completed, auto-impute actual_hours_spent if missing
        if updates.get("completed") is True and not _tasks[task_id].get(
            "completed", False
        ):
            if (
                "actual_hours_spent" not in updates
                and _tasks[task_id].get("actual_hours_spent") is None
            ):
                import random

                est = _tasks[task_id].get("estimated_hours", 2.0)
                # Deterministic random based on task title to keep tests repeatable
                title = _tasks[task_id].get("title", "")
                seed_val = sum(ord(c) for c in title)
                random.seed(seed_val)
                factor = random.uniform(0.8, 1.4)
                updates["actual_hours_spent"] = round(est * factor, 2)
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


_alerts_dismissed = set()


def get_all_alerts() -> List[Dict]:
    # Dynamic Sentinel alerts derived from tasks
    tasks = get_all_tasks()
    risks = []

    for t in tasks:
        # Check if the task is completed in the UI context (since hist-1 to hist-6 are completed in store but active in UI, we check all of them!)
        # Calculate hours until due
        try:
            deadline_dt = datetime.fromisoformat(t["deadline"])
            hours_until_due = (deadline_dt - datetime.now()).total_seconds() / 3600.0
        except Exception:
            hours_until_due = 0

        # Overdue tasks
        if hours_until_due < 0:
            hours_late = abs(int(hours_until_due))
            alert_id = f"risk-{t['id']}"
            if alert_id not in _alerts_dismissed:
                risks.append(
                    {
                        "id": alert_id,
                        "title": f"{t['title']} is overdue",
                        "description": f"{hours_late}h past deadline. Reschedule or escalate immediately.",
                        "category": "critical",
                        "actionLabel": "Fix",
                        "taskId": t["id"],
                    }
                )
        # Due within 24h with effort >= 3h
        elif 0 <= hours_until_due < 24 and t.get("estimated_hours", 2) >= 3:
            hours_rem = int(hours_until_due)
            alert_id = f"risk-effort-{t['id']}"
            if alert_id not in _alerts_dismissed:
                risks.append(
                    {
                        "id": alert_id,
                        "title": f"Deadline crunch: {t['title']}",
                        "description": f"{t['estimated_hours']}h effort, {hours_rem}h remaining. Block focus time now.",
                        "category": "warning",
                        "actionLabel": "Fix",
                        "taskId": t["id"],
                    }
                )

    # Combine computed task risks with static alerts in _alerts (filter out dismissed ones)
    combined = list(risks)
    for alert_id, alert in _alerts.items():
        if alert_id not in _alerts_dismissed:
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


def add_alert(alert: Dict) -> Dict:
    _alerts[alert["id"]] = alert
    return alert


def dismiss_alert(alert_id: str) -> bool:
    _alerts_dismissed.add(alert_id)
    if alert_id in _alerts:
        del _alerts[alert_id]
    return True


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


def get_gmail_credentials() -> Dict:
    return _gmail_credentials


def set_gmail_credentials(
    access_token: str | None, refresh_token: str | None, expires_in: int | None
):
    global _gmail_credentials
    expires_at_ts = None
    if expires_in:
        expires_at_ts = (datetime.now() + timedelta(seconds=expires_in)).isoformat()
    _gmail_credentials["access_token"] = access_token
    if refresh_token:
        _gmail_credentials["refresh_token"] = refresh_token
    if expires_at_ts:
        _gmail_credentials["expires_at"] = expires_at_ts


def clear_gmail_credentials():
    global _gmail_credentials
    _gmail_credentials = {
        "access_token": None,
        "refresh_token": None,
        "expires_at": None,
    }


def set_gmail_auth_mode(authenticated: bool):
    global _gmail_authenticated
    _gmail_authenticated = authenticated


def is_gmail_authenticated() -> bool:
    return _gmail_authenticated


def set_gmail_auth_state(state: str | None):
    global _gmail_auth_state
    _gmail_auth_state = state


def get_gmail_auth_state() -> str | None:
    return _gmail_auth_state


def set_gmail_code_verifier(verifier: str | None):
    global _gmail_code_verifier
    _gmail_code_verifier = verifier


def get_gmail_code_verifier() -> str | None:
    return _gmail_code_verifier


def update_agent_status(agent: str, last_result: str = "", status: str = "active"):
    """Update the running status of a named background agent."""
    if agent in _agent_status:
        _agent_status[agent]["status"] = status
        _agent_status[agent]["last_run"] = datetime.now().isoformat()
        if last_result:
            _agent_status[agent]["last_result"] = last_result


def get_prep_materials(event_id: str) -> List[Dict]:
    materials = _prep_materials.get(event_id)
    if materials:
        return materials
    # Auto-generate prep materials from calendar event context
    event = None
    for e in _calendar_events:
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
    _prep_materials[event_id] = materials
    return materials


def append_activity(icon: str, text: str):
    entry = {
        "id": f"act-{uuid.uuid4().hex[:8]}",
        "timestamp": datetime.now().isoformat(),
        "icon": icon,
        "text": text,
    }
    _activity_log.insert(0, entry)
    _activity_log[:] = _activity_log[:50]


def get_activity_log() -> List[Dict]:
    return _activity_log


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
            except Exception:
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
        except Exception:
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
    except Exception as e:
        return f"Productivity context unavailable: {e}"
