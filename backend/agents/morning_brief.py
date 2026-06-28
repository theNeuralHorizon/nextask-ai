"""
NexTask — Morning Brief Agent
Generates a rich daily briefing using Gemini 1.5 Pro.
Summarizes pending tasks, at-risk deadlines, goal slippage, and today's priority stack.
"""

from datetime import datetime


def generate_morning_brief(store, gemini_client=None) -> dict:
    """
    Generate a comprehensive daily briefing with AI-enhanced insights.

    Args:
        store: The application data store
        gemini_client: Optional Gemini client (uses structured mock if None)

    Returns:
        dict: Morning brief with structured sections and narrative summary
    """
    # Gather data from store
    all_tasks = store.get_all_tasks()
    all_goals = store.get_all_goals()
    all_alerts = store.get_all_alerts()

    # Analyze task risk levels
    pending_tasks = [t for t in all_tasks if not t.get("completed", False)]
    critical_tasks = [t for t in pending_tasks if t.get("priority") == "critical"]
    high_tasks = [t for t in pending_tasks if t.get("priority") == "high"]
    at_risk_tasks = critical_tasks + high_tasks

    # Analyze goals
    low_progress_goals = [g for g in all_goals if g.get("progress", 0) < 30]

    # Count active alerts
    active_alerts = [a for a in all_alerts if a.get("status") != "dismissed"]

    today = datetime.now()

    # Build brief data structure
    brief_data = {
        "date": today.strftime("%A, %B %d, %Y"),
        "time": today.strftime("%I:%M %p"),
        "metrics": {
            "total_tasks": len(pending_tasks),
            "critical_tasks": len(critical_tasks),
            "high_priority_tasks": len(high_tasks),
            "active_alerts": len(active_alerts),
            "goals_at_risk": len(low_progress_goals),
        },
        "priority_stack": [
            {
                "rank": i + 1,
                "task_id": t["id"],
                "title": t["title"],
                "priority": t.get("priority", "medium"),
                "deadline": t.get("deadline_label", "TBD"),
                "hours": t.get("estimated_hours", 2),
            }
            for i, t in enumerate(
                sorted(
                    pending_tasks,
                    key=lambda x: (
                        {"critical": 0, "high": 1, "medium": 2, "low": 3}.get(
                            x.get("priority", "medium"), 2
                        ),
                        x.get("estimated_hours", 2),
                    ),
                )[:5]  # Top 5 priorities
            )
        ],
        "goals_summary": [
            {
                "id": g["id"],
                "title": g["title"],
                "progress": g.get("progress", 0),
                "target_date": g.get("target_date", "Ongoing"),
                "on_track": g.get("progress", 0) >= 30,
            }
            for g in all_goals
        ],
        "at_risk_count": len(at_risk_tasks),
    }

    # Generate AI narrative if Gemini is available
    if gemini_client and (pending_tasks or all_goals):
        try:
            brief_data["narrative"] = _generate_ai_narrative(
                gemini_client, brief_data, at_risk_tasks, low_progress_goals
            )
            brief_data["mode"] = "gemini"
        except Exception as e:
            print(f"Morning Brief: Gemini narrative failed, using mock: {e}")
            brief_data["narrative"] = _mock_narrative(brief_data)
            brief_data["mode"] = "mock-fallback"
    else:
        brief_data["narrative"] = _mock_narrative(brief_data)
        brief_data["mode"] = "demo"

    # Post brief to chat
    store.append_chat(
        "assistant",
        f"☀️ Good morning! Here's your daily brief for {brief_data['date']}. "
        f"You have {brief_data['metrics']['total_tasks']} pending tasks, "
        f"{brief_data['metrics']['critical_tasks']} marked critical, "
        f"and {brief_data['metrics']['active_alerts']} proactive alerts waiting for your review. "
        f"\n\n{brief_data['narrative']}",
    )

    return brief_data


def _generate_ai_narrative(
    gemini_client, brief_data: dict, at_risk_tasks: list, low_progress_goals: list
) -> str:
    """Generate a rich narrative summary using Gemini 1.5 Pro."""
    from google.genai import types

    context = f"""Today is {brief_data["date"]}.
    
Pending Tasks: {brief_data["metrics"]["total_tasks"]} total
- Critical: {brief_data["metrics"]["critical_tasks"]}
- High priority: {brief_data["metrics"]["high_priority_tasks"]}
- Active proactive alerts: {brief_data["metrics"]["active_alerts"]}

Top Priority Tasks:
{chr(10).join([f"  {p['rank']}. [{p['priority'].upper()}] {p['title']} — Due: {p['deadline']}, Est: {p['hours']}h" for p in brief_data["priority_stack"]])}

Goals at Risk (< 30% progress):
{chr(10).join([f"  - {g['title']}: {g['progress']}% complete" for g in low_progress_goals]) if low_progress_goals else "  None — all goals on track!"}
"""

    prompt = f"""You are NexTask, a proactive AI productivity companion. 
Generate a concise, motivating morning brief (3-4 sentences) that:
1. Acknowledges the most urgent item
2. Gives a realistic assessment of the day
3. Offers one specific, actionable recommendation
4. Ends with an encouraging but honest note

Be direct, not fluffy. Sound like a smart chief of staff, not a motivational poster.

Context:
{context}"""

    response = gemini_client.models.generate_content(
        model="gemini-2.5-flash",
        contents=[
            types.Content(role="user", parts=[types.Part.from_text(text=prompt)])
        ],
    )
    return response.text.strip()


def _mock_narrative(brief_data: dict) -> str:
    """Generate a structured mock narrative for demo mode."""
    critical = brief_data["metrics"]["critical_tasks"]
    total = brief_data["metrics"]["total_tasks"]
    at_risk = brief_data["at_risk_count"]

    if critical > 0:
        return (
            f"Critical alert: You have {critical} task(s) marked critical today — "
            f"prioritize these above all else. "
            f"With {total} pending tasks and {at_risk} high-priority items, "
            f"I recommend blocking your morning for deep focus work and deferring non-urgent meetings. "
            f"I'll monitor your calendar and alert you before any deadline slippage becomes critical."
        )
    elif at_risk > 0:
        return (
            f"Today looks manageable but attention is needed: {at_risk} high-priority tasks "
            f"require dedicated focus blocks. "
            f"I've analyzed your calendar and there's a window from 9-11 AM that I recommend protecting "
            f"for your most demanding work. "
            f"Review your proactive alerts — I've already identified potential schedule conflicts."
        )
    else:
        return (
            f"Your task queue is in good shape with {total} items, none critical. "
            f"This is a good opportunity to make progress on longer-horizon goals — "
            f"I've noticed some goal progress slippage that could compound if not addressed soon. "
            f"Use this lighter day to invest in strategic work."
        )


# Line ending normalization comment to force LF in repository
