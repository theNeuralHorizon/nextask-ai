"""Faults found by using the app, one test each."""

import os
import sys
from datetime import UTC, datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import store
from agents.analytics import VarianceAnalyzer
from agents.morning_brief import generate_morning_brief
from main import _build_project_context, app


@pytest.fixture
def client(request):
    """A new visitor, whose clock is on India time, for every test."""
    app.state.limiter.reset()
    session_id = request.node.name.encode().hex()[-64:].rjust(64, "0")
    headers = {"X-Session-Id": session_id, "X-Utc-Offset": "330"}
    yield TestClient(app, headers=headers)
    store._sessions.pop(session_id, None)


def add_task(client, **fields):
    task = {"title": "Write the report", "estimated_hours": 2, **fields}
    return client.post("/api/tasks", json=task).json()


def in_hours(hours):
    return (datetime.now(UTC) + timedelta(hours=hours)).isoformat()


def risks_about(client, task_id):
    return [a for a in client.get("/api/alerts").json() if a["task_id"] == task_id]


def focus_blocks(client, task_id):
    events = client.get("/api/calendar/events").json()
    return [e for e in events if e.get("task_id") == task_id]


def test_finished_tasks_are_not_risks(client):
    active = {t["id"] for t in client.get("/api/tasks").json()}
    assert {a["task_id"] for a in client.get("/api/alerts").json()} <= active

    task = add_task(client, deadline=in_hours(-3))
    assert len(risks_about(client, task["id"])) == 1
    client.post(f"/api/tasks/{task['id']}/complete")
    assert risks_about(client, task["id"]) == []

    brief = client.post("/api/agents/morning-brief").json()["narrative"]
    assert "Write Q2 slide deck" not in brief


def test_a_task_has_one_alert_at_most(client):
    task = add_task(client, estimated_hours=12)
    assert len(risks_about(client, task["id"])) == 1


@pytest.mark.parametrize("due_in", [23, -3])
def test_approving_a_risk_books_free_time(client, due_in):
    task = add_task(client, estimated_hours=3, deadline=in_hours(due_in))
    taken = client.get("/api/calendar/events").json()

    [alert] = risks_about(client, task["id"])
    client.post(f"/api/alerts/{alert['id']}/approve")
    assert risks_about(client, task["id"]) == []

    blocks = focus_blocks(client, task["id"])
    times = [[datetime.fromisoformat(b[k]) for k in ("start", "end")] for b in blocks]
    assert sum((e - s for s, e in times), timedelta()) == timedelta(hours=3)
    india = timezone(timedelta(minutes=330))
    for start, end in times:
        assert 8 <= start.astimezone(india).hour < 20
        for other in taken:
            assert (
                datetime.fromisoformat(other["end"]) <= start
                or datetime.fromisoformat(other["start"]) >= end
            )
    assert "Booked 3 hours" in client.get("/api/chat/history").json()[-1]["content"]

    # Approving twice must not book twice.
    assert client.post(f"/api/alerts/{alert['id']}/approve").status_code == 404
    assert focus_blocks(client, task["id"]) == blocks


def test_approval_says_when_time_runs_out(client):
    task = add_task(client, estimated_hours=40, deadline=in_hours(23))
    [alert] = risks_about(client, task["id"])
    client.post(f"/api/alerts/{alert['id']}/approve")
    reply = client.get("/api/chat/history").json()[-1]["content"]
    assert "of the 40 hours" in reply


def test_deadline_is_kept_and_carries_an_offset(client):
    due = datetime(2031, 5, 6, 18, 0, tzinfo=timezone(timedelta(minutes=330)))
    task = add_task(client, deadline=due.isoformat())
    assert datetime.fromisoformat(task["deadline"]) == due
    for event in client.get("/api/calendar/events").json():
        assert datetime.fromisoformat(event["start"]).tzinfo


def test_demo_meetings_follow_the_visitors_clock(client):
    india = timezone(timedelta(minutes=330))
    events = client.get("/api/calendar/events").json()
    starts = [datetime.fromisoformat(e["start"]).astimezone(india) for e in events]
    assert [s.strftime("%H:%M") for s in starts] == ["10:00", "14:00", "11:00"]


@pytest.mark.parametrize("offset", ["", "abc", "99999", "-1e3"])
def test_a_bad_offset_is_ignored(offset):
    response = TestClient(app).get("/api/tasks", headers={"X-Utc-Offset": offset})
    assert response.status_code == 200


def test_demo_tasks_are_dated_from_the_visit(monkeypatch):
    monkeypatch.setattr(store, "_started_at", datetime.now() - timedelta(days=9))
    task = TestClient(app).get("/api/tasks").json()[0]
    left = datetime.fromisoformat(task["deadline"]) - datetime.now(UTC)
    assert timedelta(days=8) < left < timedelta(days=11)


def test_text_is_stored_as_typed(client):
    title = 'R&D "plan" <draft>'
    assert add_task(client, title=title)["title"] == title
    client.post("/api/chat", json={"message": title})
    assert title in [c["content"] for c in client.get("/api/chat/history").json()]


def test_triage_twice_adds_tasks_once(client):
    add_task(client, title="[Gmail] Complete Q2 self-assessment in Workday")
    client.post("/api/agents/triage")
    count = len(client.get("/api/tasks").json())
    assert count == 3 + 1 + 4
    client.post("/api/agents/triage")
    assert len(client.get("/api/tasks").json()) == count


def test_demo_replies_answer_the_question(client):
    def ask(message):
        return client.post("/api/chat", json={"message": message}).json()["response"]

    assert "latency" in ask("Draft a reply to Sarah Kim regarding auth latency").lower()
    assert "Q3 Financial Report" in ask("Draft a reply to Sarah Chen")
    assert "Engineering Standup" in ask("What is on my calendar?")
    assert "Q3 Financial Analysis" in ask("What should I do first?")


def hours_recorded(client, task_id):
    store.use_session(client.headers["X-Session-Id"])
    return store.get_task(task_id)["actual_hours_spent"]


def test_finishing_a_task_does_not_make_up_how_long_it_took(client):
    before = client.get("/api/analytics/variance").json()
    task = add_task(client, title="Write the launch post")

    assert client.post(f"/api/tasks/{task['id']}/complete").json()["completed"]

    assert hours_recorded(client, task["id"]) is None
    assert client.get("/api/analytics/variance").json() == before


def test_the_hours_a_user_enters_count_towards_the_accuracy(client):
    before = client.get("/api/analytics/variance").json()
    task = add_task(client, title="Write the launch post", estimated_hours=2)
    url = f"/api/tasks/{task['id']}/hours"

    assert client.post(url, json={"hours": 5}).status_code == 409
    client.post(f"/api/tasks/{task['id']}/complete")
    # Sent twice, for example after a lost answer: it still counts once.
    for _ in range(2):
        assert client.post(url, json={"hours": 5}).status_code == 200

    after = client.get("/api/analytics/variance").json()
    assert after["total_completed_tasks"] == before["total_completed_tasks"] + 1
    assert after["critical_deviations"][-1]["actual_hours_spent"] == 5
    assert client.post("/api/tasks/none/hours", json={"hours": 5}).status_code == 404


@pytest.mark.parametrize("hours", [0, -1, 1001, "soon", None])
def test_impossible_hours_are_refused(client, hours):
    task = add_task(client)
    client.post(f"/api/tasks/{task['id']}/complete")
    url = f"/api/tasks/{task['id']}/hours"
    assert client.post(url, json={"hours": hours}).status_code == 422
    assert hours_recorded(client, task["id"]) is None


def finished(estimated, actual):
    return {
        "id": "t",
        "title": "Write the report",
        "completed": True,
        "estimated_hours": estimated,
        "actual_hours_spent": actual,
    }


@pytest.mark.parametrize("tasks", [[], [finished(2, None)], [finished(0, 3)]])
def test_accuracy_is_unknown_without_a_task_to_measure(tasks):
    result = VarianceAnalyzer.analyze_variance(tasks)

    assert result["total_completed_tasks"] == 0
    assert result["accuracy_score"] is None
    assert result["average_variance"] is None
    assert result["average_variance_percentage"] is None


class FakeGemini:
    """Keeps the prompt that the morning brief sends."""

    def __init__(self):
        self.models = self

    def generate_content(self, model, contents):
        self.prompt = contents[0].parts[0].text
        return SimpleNamespace(text="A brief")


@pytest.mark.parametrize(
    ("actual", "expected"), [(None, "not known yet"), (3, "50.0%")]
)
def test_copilot_and_brief_are_told_only_measured_accuracy(client, actual, expected):
    client.get("/api/tasks")
    store.use_session(client.headers["X-Session-Id"])
    store._session().tasks.clear()
    store._session().tasks["t"] = {**finished(2, actual), "priority": "low"}
    gemini = FakeGemini()

    brief = generate_morning_brief(store, gemini)

    for prompt in (_build_project_context(), gemini.prompt):
        assert f"Estimation Accuracy Score: {expected}" in prompt
        assert "Analytics context unavailable" not in prompt
        assert "None" not in prompt.split("Estimation Accuracy Score")[1][:200]
    assert brief["analytics"]["accuracy_score"] == (50.0 if actual else None)
