"""
Deadline Sentinel Agent
=======================
The crown-jewel proactive feature. Continuously analyses tasks against
available calendar time and fires alerts when a deadline collision is imminent.

In production this runs as a Cloud Tasks-triggered Cloud Run endpoint.
"""

import uuid
from datetime import datetime
from typing import List, Dict


def analyse_risks(tasks: List[Dict], calendar_free_fn) -> List[Dict]:
    """
    Given a list of tasks, compute effort-vs-time for each one.
    Returns a list of high-risk alert dicts ready to store.
    """
    alerts: List[Dict] = []

    for task in tasks:
        if task.get("completed"):
            continue

        deadline_iso = task.get("deadline", "")
        estimated_hours: float = task.get("estimated_hours", 0)
        priority: str = task.get("priority", "low")

        available_hours: float = calendar_free_fn(deadline_iso)

        if estimated_hours <= 0 or available_hours >= estimated_hours:
            continue  # no risk

        deficit = estimated_hours - available_hours
        risk_ratio = deficit / estimated_hours  # 0..1

        if risk_ratio < 0.25:
            continue  # minor, skip

        # Determine severity
        if risk_ratio >= 0.6 or priority == "high":
            alert_type = "danger"
            badge = "🚨 Critical Risk"
        else:
            alert_type = "warning"
            badge = "⚠️ Schedule Warning"

        # Try to compute a human-readable deadline label
        try:
            dl_dt = datetime.fromisoformat(deadline_iso)
            dl_label = dl_dt.strftime("%A, %b %d at %I:%M %p")
        except Exception:
            dl_label = task.get("deadline_label", "soon")

        alerts.append(
            {
                "id": f"sentinel-{uuid.uuid4().hex[:8]}",
                "title": f"{badge}: '{task['title']}'",
                "description": (
                    f"This task requires ~{estimated_hours:.0f} hours of focused work, "
                    f"but only {available_hours:.1f} hours are free before the deadline "
                    f"({dl_label}). Approving will reschedule {int(deficit + 0.5)} hours "
                    f"of flexible meetings to reclaim focus time."
                ),
                "type": alert_type,
                "category": "calendar",
                "task_id": task["id"],
                "deficit_hours": deficit,
                "actionLabel": "Reclaim Focus Time (Approve Rescheduling)",
                "created_at": datetime.now().isoformat(),
            }
        )

    return alerts


def run_sentinel(store_module) -> List[Dict]:
    """
    Entry point called by the backend scheduler or on task creation.
    Returns newly created alerts (already added to store).
    """
    if hasattr(store_module, "update_agent_status"):
        store_module.update_agent_status(
            "sentinel", "Checking deadlines and calendar availability...", "running"
        )
    try:
        tasks = store_module.get_all_tasks()

        # Only analyse tasks not already alerted or completed
        tasks_to_check = [
            t for t in tasks if not t.get("alerted") and not t.get("completed")
        ]

        new_alerts = analyse_risks(
            tasks_to_check, store_module.calculate_free_hours_before
        )

        for alert in new_alerts:
            store_module.add_alert(alert)
            task_id = alert.get("task_id")
            if task_id:
                store_module.update_task(task_id, {"alerted": True})

        if hasattr(store_module, "update_agent_status"):
            store_module.update_agent_status(
                "sentinel",
                f"Analyzed {len(tasks)} tasks. Created {len(new_alerts)} risk alerts.",
                "idle",
            )
        return new_alerts
    except Exception as e:
        if hasattr(store_module, "update_agent_status"):
            store_module.update_agent_status(
                "sentinel", f"Error: {str(e)[:80]}", "error"
            )
        raise
