"""
NexTask API Test Suite
Full test coverage using FastAPI's TestClient (synchronous)
"""

import os
import sys

import pytest
from fastapi.testclient import TestClient

# Ensure backend is importable when running from repo root
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import store
from main import app

# These tests also read the store directly, so both sides use one visitor session.
SESSION_ID = "0" * 64


@pytest.fixture(autouse=True)
def visitor_session():
    store.use_session(SESSION_ID)


client = TestClient(app, headers={"X-Session-Id": SESSION_ID})


# ---------------------------------------------------------------------------
# Health & Config
# ---------------------------------------------------------------------------


def test_health_check():
    """GET /health should always return status=healthy."""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "api_key" in data
    assert "mode" in data


def test_get_config():
    """GET /api/config should return a features dict."""
    response = client.get("/api/config")
    assert response.status_code == 200
    data = response.json()
    assert "features" in data
    assert "proactive_alerts" in data["features"]


# ---------------------------------------------------------------------------
# Tasks
# ---------------------------------------------------------------------------


def test_get_tasks_returns_list():
    """GET /api/tasks should return a list (can be empty or pre-seeded)."""
    response = client.get("/api/tasks")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_create_task_creates_alert():
    """
    POST /api/tasks with a high-effort, urgent task should trigger the
    Deadline Sentinel and produce at least one alert.
    """
    payload = {
        "title": "Test High-Risk Task CI",
        "description": "An urgent project requiring many hours",
        "deadline_label": "Today, 5:00 PM",
        "estimated_hours": 12.0,
        "priority": "critical",
    }
    create_resp = client.post("/api/tasks", json=payload)
    assert create_resp.status_code == 200
    new_task = create_resp.json()
    assert new_task["title"] == payload["title"]
    assert "id" in new_task

    # Sentinel should fire after task creation — fetch alerts
    alerts_resp = client.get("/api/alerts")
    assert alerts_resp.status_code == 200
    alerts = alerts_resp.json()
    assert isinstance(alerts, list)
    # At minimum the sentinel seeds one alert for a 12-hour task
    assert len(alerts) >= 1


def test_approve_alert():
    """
    After creating a high-effort task, approve the first available alert.
    Response should include status=approved.
    """
    # Ensure there is at least one alert
    client.post(
        "/api/tasks",
        json={
            "title": "Approve Alert Test",
            "deadline_label": "Tomorrow, 9:00 AM",
            "estimated_hours": 10.0,
            "priority": "high",
        },
    )
    alerts = client.get("/api/alerts").json()
    pending = [a for a in alerts if a.get("status") != "dismissed"]
    assert len(pending) >= 1, "No pending alerts to approve"

    alert_id = pending[0]["id"]
    approve_resp = client.post(f"/api/alerts/{alert_id}/approve")
    assert approve_resp.status_code == 200
    result = approve_resp.json()
    assert result["status"] == "approved"
    assert result["alert_id"] == alert_id


def test_dismiss_alert():
    """
    Create a task, get the resulting alert, and dismiss it.
    """
    client.post(
        "/api/tasks",
        json={
            "title": "Dismiss Alert Test Task",
            "deadline_label": "Tomorrow, 3:00 PM",
            "estimated_hours": 11.0,
            "priority": "high",
        },
    )
    alerts = client.get("/api/alerts").json()
    pending = [a for a in alerts if a.get("status") != "dismissed"]
    assert len(pending) >= 1, "No pending alerts to dismiss"

    alert_id = pending[0]["id"]
    dismiss_resp = client.post(f"/api/alerts/{alert_id}/dismiss")
    assert dismiss_resp.status_code == 200
    result = dismiss_resp.json()
    assert result["status"] == "dismissed"
    assert result["alert_id"] == alert_id


# ---------------------------------------------------------------------------
# Chat History
# ---------------------------------------------------------------------------


def test_chat_history():
    """
    GET /api/chat/history should return a list and contain at least one
    assistant welcome message.
    """
    response = client.get("/api/chat/history")
    assert response.status_code == 200
    history = response.json()
    assert isinstance(history, list)
    assert len(history) >= 1
    # The first message should be from assistant
    roles = [m.get("role") for m in history]
    assert "assistant" in roles


# ---------------------------------------------------------------------------
# Agent Endpoints
# ---------------------------------------------------------------------------


def test_trigger_inbox_triage():
    """POST /api/agents/triage should trigger Gmail inbox triage, cache, and return status."""
    # Run POST to trigger and cache
    post_resp = client.post("/api/agents/triage")
    assert post_resp.status_code == 200
    post_data = post_resp.json()
    assert "emails_analyzed" in post_data
    assert "action_items_found" in post_data
    assert "tasks_created" in post_data

    # Run GET to retrieve cached
    get_resp = client.get("/api/agents/triage")
    assert get_resp.status_code == 200
    get_data = get_resp.json()
    assert get_data == post_data


def test_trigger_morning_brief():
    """POST /api/agents/morning-brief should generate, cache, and return the morning briefing."""
    # Run POST to trigger and cache
    post_resp = client.post("/api/agents/morning-brief")
    assert post_resp.status_code == 200
    post_data = post_resp.json()
    assert "date" in post_data
    assert "metrics" in post_data
    assert "narrative" in post_data

    # Run GET to retrieve cached
    get_resp = client.get("/api/agents/morning-brief")
    assert get_resp.status_code == 200
    get_data = get_resp.json()
    assert get_data == post_data


def test_rate_limiting_on_tasks():
    """POST /api/tasks should eventually trigger rate limiting (429) if flooded."""
    payload = {
        "title": "Rate Limit Test Task",
        "deadline_label": "Tomorrow",
        "estimated_hours": 1.0,
        "priority": "low",
    }

    # Send requests in a loop until we hit a 429, up to 25 times
    status_codes = []
    for _ in range(25):
        resp = client.post("/api/tasks", json=payload)
        status_codes.append(resp.status_code)
        if resp.status_code == 429:
            assert "Rate limit exceeded" in resp.json().get("error", "")
            break

    # Assert that we indeed hit a 429 at least once
    assert 429 in status_codes


def test_set_api_key_updates_health_and_config():
    """POST /api/config/key should update the dynamic key, health, and config status."""
    # Set a new dynamic key
    set_resp = client.post("/api/config/key", json={"api_key": "AIzaSyTestKey12345"})
    assert set_resp.status_code == 200
    assert set_resp.json()["status"] == "configured"

    # Verify health returns active
    health_resp = client.get("/health")
    assert health_resp.status_code == 200
    assert health_resp.json()["mode"] == "active"
    assert health_resp.json()["api_key"] == "configured"

    # Verify config returns demo_mode = False
    config_resp = client.get("/api/config")
    assert config_resp.status_code == 200
    assert config_resp.json()["demo_mode"] is False
    assert config_resp.json()["features"]["gmail_triage"] is True


def test_chat_history_formatting_and_alternation():
    """
    Verify that the chat history formatting logic correctly alternates
    roles (user/model), merges consecutive roles, and starts with 'user'.
    """
    from unittest.mock import MagicMock

    from main import app, get_gemini_client

    # 1. Clear chat history and set up custom sequence
    store.get_chat_history().clear()

    # Pre-seed history with: assistant, assistant, user, user, assistant, user
    store.append_chat("assistant", "Welcome 1")
    store.append_chat("assistant", "Welcome 2")
    store.append_chat("user", "Hello 1")
    store.append_chat("user", "Hello 2")
    store.append_chat("assistant", "Response 1")
    store.append_chat("user", "Hello 3")

    mock_client = MagicMock()
    mock_response = MagicMock()
    mock_response.text = "Mocked AI Response"
    mock_client.models.generate_content.return_value = mock_response

    # Use FastAPI dependency overrides and set the API key global variable
    app.dependency_overrides[get_gemini_client] = lambda: mock_client
    old_key = store.get_user_api_key()
    store.set_user_api_key("AIzaSyTestKey12345")

    try:
        response = client.post("/api/chat", json={"message": "Hello 4"})
        assert response.status_code == 200
        assert response.json()["response"] == "Mocked AI Response"

        # Verify how generate_content was called
        assert mock_client.models.generate_content.called
        call_kwargs = mock_client.models.generate_content.call_args[1]
        contents = call_kwargs["contents"]

        # Expected sequence:
        # - The leading "assistant" turns are skipped because they map to "model" and first must be "user".
        # - "Hello 1" and "Hello 2" (both "user") are merged to "Hello 1\nHello 2".
        # - "Response 1" ("assistant" -> "model") is added.
        # - "Hello 3" and the new "Hello 4" are merged to "Hello 3\nHello 4".

        assert len(contents) == 3
        assert contents[0].role == "user"
        assert contents[0].parts[0].text == "Hello 1\nHello 2"

        assert contents[1].role == "model"
        assert contents[1].parts[0].text == "Response 1"

        assert contents[2].role == "user"
        assert contents[2].parts[0].text == "Hello 3\nHello 4"
    finally:
        # Clean up overrides and restore globals
        app.dependency_overrides.clear()
        store.set_user_api_key(old_key)


def test_inbox_emails_endpoint():
    """GET /api/agents/inbox/emails should return enriched email list from backend."""
    response = client.get("/api/agents/inbox/emails")
    assert response.status_code == 200
    emails = response.json()
    assert isinstance(emails, list)
    assert len(emails) > 0
    # Each email should have required fields for InboxTriage frontend component
    first = emails[0]
    assert "id" in first
    assert "from" in first
    assert "subject" in first
    assert "quote" in first
    assert "commitment" in first
    assert "time" in first


def test_agents_status_endpoint():
    """GET /api/agents/status should return status for all background agents."""
    response = client.get("/api/agents/status")
    assert response.status_code == 200
    status = response.json()
    assert isinstance(status, dict)
    # Must include all four agents
    assert "sentinel" in status
    assert "triage" in status
    assert "brief" in status
    assert "voice" in status
    # Each agent entry should have required fields
    for agent_data in status.values():
        assert "status" in agent_data
        assert "last_result" in agent_data
        assert "last_run_display" in agent_data


def test_chat_off_topic_decline():
    """
    Verify that if the AI copilot receives an off-topic query, the prompt
    instructs the model to decline. We check that the generate_content call
    is made with instructions detailing off-topic limits.
    """
    from unittest.mock import MagicMock

    from main import app, get_gemini_client

    store.get_chat_history().clear()

    mock_client = MagicMock()
    mock_response = MagicMock()
    mock_response.text = "I am your Chief of Staff and NexTask productivity companion. I can only assist you with project tasks, goals, calendar events, emails, and dashboard productivity. Let's focus on your pending tasks."
    mock_client.models.generate_content.return_value = mock_response

    # Override client
    app.dependency_overrides[get_gemini_client] = lambda: mock_client
    old_key = store.get_user_api_key()
    store.set_user_api_key("AIzaSyTestKey12345")

    try:
        response = client.post("/api/chat", json={"message": "tell me a joke"})
        assert response.status_code == 200
        assert "Chief of Staff" in response.json()["response"]

        # Check call arguments
        assert mock_client.models.generate_content.called
        call_kwargs = mock_client.models.generate_content.call_args[1]
        system_instruction = call_kwargs["config"].system_instruction
        assert "STRICT SCOPE LIMITATION" in system_instruction
        assert "OFF-TOPIC HANDLING" in system_instruction
    finally:
        app.dependency_overrides.clear()
        store.set_user_api_key(old_key)


def test_chat_project_context_injected():
    """
    Verify that the current tasks and goals context is properly compiled and
    injected into the system instructions for generate_content.
    """
    from unittest.mock import MagicMock

    from main import app, get_gemini_client

    store.get_chat_history().clear()

    mock_client = MagicMock()
    mock_response = MagicMock()
    mock_response.text = "Here is your progress summary."
    mock_client.models.generate_content.return_value = mock_response

    app.dependency_overrides[get_gemini_client] = lambda: mock_client
    old_key = store.get_user_api_key()
    store.set_user_api_key("AIzaSyTestKey12345")

    try:
        response = client.post(
            "/api/chat", json={"message": "what is my schedule today?"}
        )
        assert response.status_code == 200

        # Check call arguments to see if full project context was injected
        assert mock_client.models.generate_content.called
        call_kwargs = mock_client.models.generate_content.call_args[1]
        system_instruction = call_kwargs["config"].system_instruction
        assert "CURRENT DATE & TIME" in system_instruction
        assert "ACTIVE TASKS" in system_instruction
        assert "CALENDAR SCHEDULE" in system_instruction
        assert "USER GOALS" in system_instruction
    finally:
        app.dependency_overrides.clear()
        store.set_user_api_key(old_key)


def test_local_fallback_off_topic_decline():
    """
    Verify that if the Gemini client call raises an exception (e.g., rate limit / quota),
    the local fallback code in main.py correctly intercepts off-topic queries
    and refuses them, rather than returning the general offline message.
    """
    from unittest.mock import MagicMock

    from main import app, get_gemini_client

    store.get_chat_history().clear()

    mock_client = MagicMock()
    # Force generate_content to raise an API offline exception
    mock_client.models.generate_content.side_effect = Exception(
        "429 Resource exhausted (quota limit exceeded)"
    )

    app.dependency_overrides[get_gemini_client] = lambda: mock_client
    old_key = store.get_user_api_key()
    store.set_user_api_key("AIzaSyTestKey12345")

    try:
        # Send an off-topic message under simulated offline state
        response = client.post("/api/chat", json={"message": "tell me a joke"})
        assert response.status_code == 200
        data = response.json()
        assert "Chief of Staff" in data["response"]
        assert "only assist" in data["response"]

        # Send an on-topic message under simulated offline state (should get scheduling fallback)
        response_on_topic = client.post(
            "/api/chat", json={"message": "please schedule focus block"}
        )
        assert response_on_topic.status_code == 200
        data_on_topic = response_on_topic.json()
        assert (
            "reschedule" in data_on_topic["response"]
            or "focus time" in data_on_topic["response"]
        )
    finally:
        app.dependency_overrides.clear()
        store.set_user_api_key(old_key)
