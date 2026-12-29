"""
NexTask — Morning Brief Agent
Generates a rich daily briefing using Gemini.
Summarizes pending tasks, at-risk deadlines, goal slippage, and today's priority stack.
"""

from datetime import datetime

from gemini import GEMINI_MODEL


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

    # Calculate variance and trend analytics
    from agents.analytics import ProductivityTrendDetector, VarianceAnalyzer

    variance_data = VarianceAnalyzer.analyze_variance(all_tasks)
    trend_data = ProductivityTrendDetector.detect_trends_and_anomalies(all_tasks, store)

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
            "completed_tasks": len(all_tasks) - len(pending_tasks),
            "longest_streak": store.compute_streak()["streak_days"],
        },
        "analytics": {
            "accuracy_score": variance_data["accuracy_score"],
            "average_variance": variance_data["average_variance"],
            "weekly_velocity": trend_data.get("weekly_velocity", 0.0),
            "peak_day": trend_data.get("seasonality", {}).get(
                "peak_productivity_day", "N/A"
            ),
            "recommendations": variance_data.get("recommendations", []),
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
        except Exception as e:  # noqa: BLE001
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
    """Generate a rich narrative summary using Gemini in exact markdown template structure."""
    from google.genai import types

    from agents.analytics import VarianceAnalyzer

    analytics = brief_data.get("analytics", {})
    recs_str = "; ".join(analytics.get("recommendations", []))

    context = f"""Today is {brief_data["date"]}.
    
Pending Tasks: {brief_data["metrics"]["total_tasks"]} total
- Critical: {brief_data["metrics"]["critical_tasks"]}
- High priority: {brief_data["metrics"]["high_priority_tasks"]}
- Active proactive alerts: {brief_data["metrics"]["active_alerts"]}

Top Priority Tasks:
{chr(10).join([f"  {p['rank']}. [{p['priority'].upper()}] {p['title']} — Due: {p['deadline']}, Est: {p['hours']}h" for p in brief_data["priority_stack"]])}

Goals at Risk (< 30% progress):
{chr(10).join([f"  - {g['title']}: {g['progress']}% complete" for g in low_progress_goals]) if low_progress_goals else "  None — all goals on track!"}

Productivity Analytics & Historical Variance:
- Task Estimation Accuracy Score: {VarianceAnalyzer.format_score(analytics["accuracy_score"], "{}%")}
- Avg task duration error: {VarianceAnalyzer.format_score(analytics["average_variance"], "{:+.1f} hours")}
- Historical feedback / suggestions: {recs_str}
- Weekly completion velocity: {analytics.get("weekly_velocity", 0.0)} tasks/week
- Peak day: {analytics.get("peak_day", "N/A")}
"""

    prompt = f"""You are NexTask, a proactive AI productivity companion.
Generate a morning brief in this EXACT markdown layout. Do not add any conversational text or pleasantries outside these markdown sections:

## Good morning. Here's your NexTask OS briefing.

**Today's mission**: [one crisp sentence on the single most important thing based on pending tasks and due dates]

### ⚠ At risk ([count] items)
- **[Task Title]** · [X]h effort · due in [Y]h · no focus blocks scheduled
- **[Task Title]** · [X]h effort · **OVERDUE** · needs immediate attention

### ✅ Momentum
{_momentum(brief_data)}

### 🎯 Recommended execution order
1. Block 9–11 AM for [Task Title] (peak cognitive window)
2. Quick-complete [Task Title] before lunch (high ROI)
3. Delegate or defer [Task Title] to tomorrow

Context:
{context}"""

    response = gemini_client.models.generate_content(
        model=GEMINI_MODEL,
        contents=[
            types.Content(role="user", parts=[types.Part.from_text(text=prompt)])
        ],
    )
    return response.text.strip()


def _momentum(brief_data: dict) -> str:
    metrics = brief_data["metrics"]
    return (
        f"{metrics['completed_tasks']} tasks completed. "
        f"Longest goal streak: {metrics['longest_streak']} days."
    )


def _mock_narrative(brief_data: dict) -> str:
    """Generate a structured mock narrative for demo mode matching Vibe2Ship template."""
    from store import get_all_tasks

    tasks = get_all_tasks()

    # Filter pending
    pending = [t for t in tasks if not t.get("completed", False)]

    # Filter overdue & tight deadline
    at_risk = []
    for t in pending:
        try:
            deadline_dt = datetime.fromisoformat(t["deadline"])
            hours_until_due = (deadline_dt - datetime.now()).total_seconds() / 3600.0
        except (KeyError, TypeError, ValueError):
            hours_until_due = 0

        if hours_until_due < 0:
            at_risk.append(
                f"- **{t['title']}** · {t.get('estimated_hours', 2)}h effort · **OVERDUE** · needs immediate attention"
            )
        elif 0 <= hours_until_due < 24 and t.get("estimated_hours", 2) >= 3:
            hours_rem = int(hours_until_due)
            at_risk.append(
                f"- **{t['title']}** · {t.get('estimated_hours', 2)}h effort · due in {hours_rem}h · no focus blocks scheduled"
            )

    at_risk_section = (
        "\n".join(at_risk[:2])
        if at_risk
        else "- **No active risks** · all tasks on schedule"
    )
    at_risk_count = len(at_risk)

    mission = "Finalize Q3 Financial Analysis to resolve budget projections."
    if pending:
        mission = f"Focus on completing {pending[0]['title']} to secure our roadmap commitments."

    order_items = []
    if pending:
        order_items.append(
            f"1. Block 9–11 AM for {pending[0]['title']} (peak cognitive window)"
        )
    if len(pending) > 1:
        order_items.append(
            f"2. Quick-complete {pending[1]['title']} before lunch (high ROI)"
        )
    if len(pending) > 2:
        order_items.append(f"3. Delegate or defer {pending[2]['title']} to tomorrow")
    else:
        order_items.append(
            "3. Review inbox triage action items for additional follow-ups"
        )

    order_section = "\n".join(order_items)

    narrative = f"""## Good morning. Here's your NexTask OS briefing.

**Today's mission**: {mission}

### ⚠ At risk ({at_risk_count} items)
{at_risk_section}

### ✅ Momentum
{_momentum(brief_data)}

### 🎯 Recommended execution order
{order_section}"""
    return narrative


# Line ending normalization comment to force LF in repository
