"""
NexTask — Inbox Triage Agent
Simulates Gmail inbox analysis using Gemini structured output.
Extracts commitments and action items, auto-creates tasks in the store.
"""

from datetime import datetime, timedelta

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
        "body": "This is a reminder that self-assessment submissions for Q2 performance reviews are due by June 28th at 5 PM. Please complete the form in Workday. Estimated time: 30-45 minutes.",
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
]


def triage_inbox(store, gemini_client=None) -> dict:
    """
    Analyse the simulated inbox with Gemini structured output.
    Returns triage results and auto-creates high-priority tasks.

    Args:
        store: The application data store
        gemini_client: Optional Gemini client (uses mock if None)

    Returns:
        dict: Triage summary with extracted commitments and created tasks
    """
    extracted_tasks = []

    if gemini_client:
        # Use Gemini to intelligently extract commitments from emails
        try:
            email_summaries = "\n\n".join(
                [
                    f"Email {i + 1} from {e['from']}:\nSubject: {e['subject']}\nBody: {e['body']}"
                    for i, e in enumerate(SIMULATED_EMAILS)
                ]
            )

            prompt = f"""Analyze these emails and extract concrete action items and commitments.
For each email that requires action, output a JSON object with:
- title: concise task title (under 60 chars)
- deadline_label: when this is due (e.g. "Thursday, 5:00 PM", "Monday, 10:00 AM")
- estimated_hours: realistic estimate in hours (float)
- priority: one of "critical", "high", "medium", "low"
- source_email: the email subject

Return ONLY a JSON array. No markdown, no explanation.

EMAILS:
{email_summaries}"""

            from google.genai import types

            response = gemini_client.models.generate_content(
                model="gemini-2.5-flash",  # Use Flash for speed in background tasks
                contents=[
                    types.Content(
                        role="user", parts=[types.Part.from_text(text=prompt)]
                    )
                ],
            )

            import json

            raw = response.text.strip()
            # Strip markdown code fences if present
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]

            extracted_tasks = json.loads(raw.strip())

        except Exception as e:
            print(f"Gemini triage error, falling back to mock: {e}")
            extracted_tasks = _mock_triage()
    else:
        # Deterministic mock extraction for demo mode / tests
        extracted_tasks = _mock_triage()

    # Create tasks in the store for each extracted commitment
    created_task_ids = []
    for task_data in extracted_tasks:
        new_task = store.create_task(
            title=f"[Inbox] {task_data.get('title', 'Action Item')}",
            description=f"Extracted from email: {task_data.get('source_email', 'Unknown')}",
            deadline_label=task_data.get("deadline_label", "This week"),
            estimated_hours=float(task_data.get("estimated_hours", 2.0)),
            priority=task_data.get("priority", "medium"),
        )
        created_task_ids.append(new_task["id"])

    # Add a chat notification
    store.append_chat(
        "assistant",
        f"📧 Inbox Triage Complete: Analyzed {len(SIMULATED_EMAILS)} emails. "
        f"Extracted {len(extracted_tasks)} action items and created tasks automatically. "
        f"Highest priority: Q3 Financial Report section due Thursday.",
    )

    return {
        "emails_analyzed": len(SIMULATED_EMAILS),
        "action_items_found": len(extracted_tasks),
        "tasks_created": created_task_ids,
        "triage_mode": "gemini" if gemini_client else "mock",
        "summary": [
            {
                "email": e["subject"],
                "from": e["from"],
                "requires_action": any(
                    t.get("source_email", "") in e["subject"] for t in extracted_tasks
                ),
            }
            for e in SIMULATED_EMAILS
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
            "deadline_label": "June 28, 5:00 PM",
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
