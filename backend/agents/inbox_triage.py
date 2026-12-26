"""
NexTask — Inbox Triage Agent
Simulates Gmail inbox analysis using Gemini structured output.
Extracts commitments and action items, auto-creates tasks in the store.
"""

import re
from datetime import datetime, timedelta

from agents.due_date import parse_due_date
from gemini import GEMINI_MODEL

# Simulated Gmail inbox — representative emails a busy professional receives
SIMULATED_EMAILS = [
    {
        "id": "email-001",
        "from": "sarah.chen@acme.com",
        "subject": "Q3 Financial Report — URGENT: Need your section by EOD Thursday",
        "body": "Hi, the board deck is due Friday morning. I need your section on regional performance by Thursday 5 PM. It should include revenue breakdown, cost analysis, and 3-month projections. Please prioritize this.",
        "received": (datetime.now() - timedelta(hours=2)).isoformat(),
        "read": False,
    },
    {
        "id": "email-002",
        "from": "team@github.com",
        "subject": "Pull request review requested: feature/payment-gateway",
        "body": "Alex Kumar has requested your review on PR #247 — feature/payment-gateway. This PR adds Stripe integration and needs review before the release on Friday. Please review and approve or request changes.",
        "received": (datetime.now() - timedelta(hours=5)).isoformat(),
        "read": False,
    },
    {
        "id": "email-003",
        "from": "cto@company.com",
        "subject": "Architecture Review — Monday 10 AM",
        "body": "We have the architecture review session on Monday at 10 AM. Please come prepared with the microservices migration proposal (Confluence page) and performance benchmarks from last week's load tests. Action required: send me the doc link by Sunday evening.",
        "received": (datetime.now() - timedelta(hours=8)).isoformat(),
        "read": True,
    },
    {
        "id": "email-004",
        "from": "hr@company.com",
        "subject": "Performance Review Submissions Due Next Week",
        "body": "This is a reminder that self-assessment submissions for Q2 performance reviews are due next Wednesday at 5 PM. Please complete the form in Workday. Estimated time: 30-45 minutes.",
        "received": (datetime.now() - timedelta(days=1)).isoformat(),
        "read": True,
    },
    {
        "id": "email-005",
        "from": "client@enterprise.com",
        "subject": "Demo Request — NexTask integration for our team",
        "body": "Hi, we are very interested in NexTask for our 200-person engineering org. Could you schedule a 30-minute demo this week? We are available Thursday afternoon or Friday morning. Please send a calendar invite.",
        "received": (datetime.now() - timedelta(hours=1)).isoformat(),
        "read": False,
    },
    {
        "id": "email-006",
        "from": "sarah.kim@company.com",
        "subject": "Auth Latency Regression in Production",
        "body": "Hi, we've noticed a significant latency regression in the OAuth login flow since yesterday's release. P99 latency is up to 4.2 seconds. Could you please look into this and draft a fix? Let me know when it's resolved.",
        "received": (datetime.now() - timedelta(hours=3)).isoformat(),
        "read": False,
    },
]


def due_date(
    store, task_data: dict, real_emails: list | None = None
) -> datetime | None:
    """The deadline of an extracted task, or None when its email names no day."""
    # "Thursday" counts from the day the email came in, on the visitor's clock.
    # The demo emails are always new.
    sent = datetime.now()
    for email in real_emails or []:
        if email["subject"] == task_data.get("source_email"):
            sent = datetime.fromisoformat(email["received"])
            break
    shift = store.get_clock_shift()
    due = parse_due_date(task_data.get("deadline_label") or "", sent + shift)
    return due - shift if due else None


def triage_inbox(store, gemini_client=None, real_emails: list | None = None) -> dict:
    """
    Analyse inbox with Gemini structured output.
    Falls back to simulated emails when real ones are unavailable.

    Args:
        store: The application data store
        gemini_client: Optional Gemini client (uses mock if None)
        real_emails: Optional list of real emails from Gmail API

    Returns:
        dict: Triage summary with extracted commitments and created tasks
    """
    emails = real_emails if real_emails else SIMULATED_EMAILS
    extracted_tasks = []

    if gemini_client:
        try:
            email_summaries = "\n\n".join(
                [
                    f"Email {i + 1} from {e['from']}:\nSubject: {e['subject']}\nBody: {e['body']}"
                    for i, e in enumerate(emails)
                ]
            )

            prompt = f"""Analyze these emails and extract concrete action items and commitments.
For each email that requires action, output a JSON object with:
- title: concise task title (under 60 chars)
- deadline_label: when this is due, in the email's own words (e.g. "Thursday, 5:00 PM", "June 28, 10:00 AM"), or "" if it names no day
- estimated_hours: realistic estimate in hours (float)
- priority: one of "critical", "high", "medium", "low"
- source_email: the email subject

Return ONLY a JSON array. No markdown, no explanation.

EMAILS:
{email_summaries}"""

            from google.genai import types

            response = gemini_client.models.generate_content(
                model=GEMINI_MODEL,
                contents=[
                    types.Content(
                        role="user", parts=[types.Part.from_text(text=prompt)]
                    )
                ],
            )

            import json

            raw = response.text.strip()
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                raw = raw.removeprefix("json")

            extracted_tasks = json.loads(raw.strip())

        except Exception as e:  # noqa: BLE001
            print(f"Gemini triage error, falling back to mock: {e}")
            extracted_tasks = _mock_triage()
    else:
        extracted_tasks = _mock_triage()

    # Running triage again must not add the same commitments twice, including those
    # the visitor already added from the inbox panel.
    known = {
        re.sub(r"^\[(Inbox|Gmail)\] ", "", t["title"]) for t in store.get_all_tasks()
    }
    known |= {t["description"] for t in store.get_all_tasks()}

    created_task_ids = []
    for task_data in extracted_tasks:
        source = f"Extracted from email: {task_data.get('source_email', 'Unknown')}"
        if task_data.get("title") in known or source in known:
            continue
        new_task = store.create_task(
            title=f"[Inbox] {task_data.get('title', 'Action Item')}",
            description=source,
            deadline_label=task_data.get("deadline_label") or "No date given",
            estimated_hours=float(task_data.get("estimated_hours", 2.0)),
            priority=task_data.get("priority", "medium"),
            deadline=due_date(store, task_data, real_emails),
        )
        created_task_ids.append(new_task["id"])

    store.append_chat(
        "assistant",
        f"📧 Inbox Triage Complete: Analyzed {len(emails)} emails. "
        f"Extracted {len(extracted_tasks)} action items and created {len(created_task_ids)} new tasks.",
    )

    source = "gmail" if real_emails else "simulated"
    return {
        "emails_analyzed": len(emails),
        "action_items_found": len(extracted_tasks),
        "tasks_created": created_task_ids,
        "triage_mode": "gemini" if gemini_client else "mock",
        "source": source,
        "summary": [
            {
                "email": e.get("subject", "(no subject)"),
                "from": e.get("from", "unknown"),
                "requires_action": any(
                    t.get("source_email", "") in e.get("subject", "")
                    for t in extracted_tasks
                ),
            }
            for e in emails
        ],
    }


def _mock_triage() -> list:
    """Deterministic mock triage for demo mode / CI tests."""
    return [
        {
            "title": "Write Q3 Financial Report regional section",
            "deadline_label": "Thursday, 5:00 PM",
            "estimated_hours": 4.0,
            "priority": "critical",
            "source_email": "Q3 Financial Report — URGENT: Need your section by EOD Thursday",
        },
        {
            "title": "Review PR #247 — feature/payment-gateway",
            "deadline_label": "Friday, 9:00 AM",
            "estimated_hours": 1.5,
            "priority": "high",
            "source_email": "Pull request review requested: feature/payment-gateway",
        },
        {
            "title": "Prepare microservices migration proposal for Architecture Review",
            "deadline_label": "Sunday, 6:00 PM",
            "estimated_hours": 3.0,
            "priority": "high",
            "source_email": "Architecture Review — Monday 10 AM",
        },
        {
            "title": "Complete Q2 self-assessment in Workday",
            "deadline_label": "Next Wednesday, 5:00 PM",
            "estimated_hours": 0.75,
            "priority": "medium",
            "source_email": "Performance Review Submissions Due Next Week",
        },
        {
            "title": "Schedule 30-min demo with Enterprise client",
            "deadline_label": "Thursday afternoon",
            "estimated_hours": 0.25,
            "priority": "medium",
            "source_email": "Demo Request — NexTask integration for our team",
        },
    ]


# Line ending normalization comment to force LF in repository
