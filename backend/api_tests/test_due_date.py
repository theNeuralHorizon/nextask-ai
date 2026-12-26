"""A task made from an email is due when the email says."""

import json
import os
import sys
from datetime import datetime
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import gmail_service
from agents.due_date import parse_due_date
from main import app, get_gemini_client

FRIDAY = datetime(2026, 12, 25, 14, 30)


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Thursday, 5:00 PM", datetime(2026, 12, 31, 17)),
        ("EOD Thursday", datetime(2026, 12, 31, 18)),
        ("Thursday afternoon", datetime(2026, 12, 31, 15)),
        ("Sunday evening", datetime(2026, 12, 27, 18)),
        ("Mon 10 am", datetime(2026, 12, 28, 10)),
        ("Friday, 9:00 AM", datetime(2027, 1, 1, 9)),
        ("Friday, 5 PM", datetime(2026, 12, 25, 17)),
        ("Next Wednesday, 5:00 PM", datetime(2026, 12, 30, 17)),
        ("next Sunday", datetime(2027, 1, 3, 18)),
        ("tomorrow 12 AM", datetime(2026, 12, 26, 0)),
        ("tomorrow at noon", datetime(2026, 12, 26, 12)),
        ("today 16:45", datetime(2026, 12, 25, 16, 45)),
        ("January 5th, 12 PM", datetime(2027, 1, 5, 12)),
        ("Dec 20", datetime(2026, 12, 20, 18)),
        ("June 28, 5:00 PM", datetime(2027, 6, 28, 17)),
        ("February 30", None),
        ("This week", None),
        ("Money for the sunset, monthly", None),
        ("we may 5x this", None),
        ("", None),
    ],
)
def test_parse_due_date(text, expected):
    assert parse_due_date(text, FRIDAY) == expected


def test_leap_day_named_in_a_common_year():
    assert parse_due_date("Feb 29", datetime(2028, 5, 1)) is None


@pytest.fixture
def client(request):
    app.state.limiter.reset()
    session_id = request.node.name.encode().hex()[-64:].rjust(64, "0")
    yield TestClient(app, headers={"X-Session-Id": session_id, "X-Utc-Offset": "330"})
    app.dependency_overrides.clear()


def due_days(client):
    tasks = client.get("/api/tasks").json()
    return {
        t["title"]: datetime.fromisoformat(t["deadline"])
        for t in tasks
        if t["title"].startswith("[Inbox]")
    }


def test_demo_triage_and_inbox_panel_agree(client):
    emails = client.get("/api/agents/inbox/emails").json()
    shown = {e["commitment"]: e["due"] for e in emails if e["due"]}
    client.post("/api/agents/triage")
    created = due_days(client)
    assert len(created) == 5
    for title, due in created.items():
        assert datetime.fromisoformat(shown[title.removeprefix("[Inbox] ")]) == due
    weekdays = {d.strftime("%A") for d in created.values()}
    assert len(weekdays) > 1


def test_real_email_counts_from_the_day_it_came(client, monkeypatch):
    """Read on a later day, "Thursday" still means the Thursday after it was sent."""
    emails = [
        {
            "id": name,
            "from": "a@b.c",
            "subject": name,
            "body": "",
            "received": "2026-03-02T09:00:00",
            "read": False,
        }
        for name in ("Report", "Hello")
    ]
    monkeypatch.setattr(gmail_service, "fetch_real_emails", lambda _: emails)
    reply = [
        {
            "title": "Send report",
            "deadline_label": "Thursday",
            "source_email": "Report",
        },
        {"title": "Say hello", "deadline_label": None, "source_email": "Hello"},
    ]
    gemini = SimpleNamespace(
        models=SimpleNamespace(
            generate_content=lambda **_: SimpleNamespace(text=json.dumps(reply))
        )
    )
    app.dependency_overrides[get_gemini_client] = lambda: gemini
    assert client.post("/api/agents/triage").status_code == 200
    due = due_days(client)
    assert due["[Inbox] Send report"].date().isoformat() == "2026-03-05"
    assert due["[Inbox] Say hello"].year >= datetime.now().year
