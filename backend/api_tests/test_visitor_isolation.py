"""Each visitor must only ever see their own data."""

import os
import sys
from datetime import datetime
from hashlib import sha256
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import gmail_service
from main import app

SECRET = "PRIVATE-MARKER"
READ_ROUTES = [
    "/api/agents/inbox/emails",
    "/api/agents/triage",
    "/api/agents/morning-brief",
    "/api/brief",
    "/api/agents/status",
    "/api/activity",
    "/api/alerts",
    "/api/chat/history",
    "/api/goals",
    "/api/gmail/status",
    "/api/tasks",
]


def session_id(name: str) -> str:
    return sha256(name.encode()).hexdigest()


def visitor(name: str | None) -> TestClient:
    headers = {"X-Session-Id": session_id(name)} if name else {}
    return TestClient(app, headers=headers, follow_redirects=False)


@pytest.fixture(autouse=True)
def fake_google(monkeypatch):
    """Stand in for Google: whoever holds stored credentials has one private email."""
    app.state.limiter.reset()

    class Credentials:
        token = "access"
        refresh_token = "refresh"
        expiry = None

    class Flow:
        code_verifier = None
        credentials = Credentials()

        def __init__(self, state):
            self.state = state

        def authorization_url(self, **_):
            self.code_verifier = "verifier"
            return f"https://google.test/auth?state={self.state}", self.state

        def fetch_token(self, code):
            assert (code, self.code_verifier) == ("good-code", "verifier")

    def fetch_real_emails(store, max_results=20):
        if not store.get_gmail_credentials()["access_token"]:
            return []
        return [
            {
                "id": "m1",
                "from": f"{SECRET}@example.test",
                "subject": f"{SECRET} please review the report",
                "body": f"{SECRET} please send the report by Friday",
                "received": datetime.now().isoformat(),
                "read": False,
            }
        ]

    monkeypatch.setattr(gmail_service, "create_auth_flow", Flow)
    monkeypatch.setattr(gmail_service, "fetch_real_emails", fetch_real_emails)
    monkeypatch.setattr(
        gmail_service,
        "get_valid_credentials",
        lambda store: store.get_gmail_credentials()["access_token"],
    )
    monkeypatch.setenv("GEMINI_API_KEY", "")


def start_gmail(client: TestClient) -> str:
    url = client.get("/api/gmail/auth-url").json()["auth_url"]
    return parse_qs(urlparse(url).query)["state"][0]


def connect_gmail(client: TestClient):
    state = start_gmail(client)
    done = client.post(
        "/api/gmail/complete", json={"code": "good-code", "state": state}
    )
    assert done.status_code == 200


def test_owner_sees_their_inbox_and_nobody_else_does():
    owner = visitor("a")
    connect_gmail(owner)
    assert SECRET in owner.get("/api/agents/inbox/emails").text

    owner.post("/api/agents/triage")
    owner.post("/api/tasks", json={"title": SECRET, "estimated_hours": 9})

    for other in (visitor("b"), visitor(None)):
        for route in READ_ROUTES:
            response = other.get(route)
            assert response.status_code == 200, route
            assert SECRET not in response.text, route
        assert other.get("/api/gmail/status").json()["authenticated"] is False


def test_other_visitors_cannot_disconnect_gmail():
    owner = visitor("c")
    connect_gmail(owner)
    visitor("d").post("/api/gmail/logout")
    assert owner.get("/api/gmail/status").json()["authenticated"] is True


def test_gmail_connects_only_in_the_browser_that_started():
    starter, other = visitor("e"), visitor("f")
    state = start_gmail(starter)

    body = {"code": "good-code", "state": state}
    assert other.post("/api/gmail/complete", json=body).status_code == 400
    assert starter.get("/api/gmail/status").json()["authenticated"] is False

    assert starter.post("/api/gmail/complete", json=body).status_code == 200
    # A state works once.
    assert starter.post("/api/gmail/complete", json=body).status_code == 400


def test_callback_only_hands_the_code_back_to_the_frontend():
    response = visitor("g").get("/api/gmail/callback?code=good-code&state=s")
    assert response.status_code == 303
    location = urlparse(response.headers["location"])
    assert parse_qs(location.fragment)["gmail_code"] == ["good-code"]
    assert "good-code" not in location.query


def test_api_key_applies_only_to_the_visitor_who_set_it():
    visitor("h").post("/api/config/key", json={"api_key": "AIzaSyTestKey12345"})
    assert visitor("h").get("/api/config").json()["demo_mode"] is False
    assert visitor("i").get("/api/config").json()["demo_mode"] is True


def test_guessable_session_ids_are_not_stored():
    weak = TestClient(app, headers={"X-Session-Id": "1"})
    weak.post("/api/tasks", json={"title": SECRET})
    assert SECRET not in weak.get("/api/tasks").text


def test_voice_socket_uses_the_same_session():
    import store

    protocols = ["nextask", session_id("j")]
    with visitor(None).websocket_connect("/ws/voice", subprotocols=protocols) as ws:
        assert ws.accepted_subprotocol == "nextask"
    store.use_session(session_id("j"))
    assert store.get_agent_status()["voice"]["last_run"] is not None
    store.use_session(session_id("k"))
    assert store.get_agent_status()["voice"]["last_run"] is None


def test_oldest_session_is_dropped_when_full(monkeypatch):
    import store

    monkeypatch.setattr(store, "MAX_SESSIONS", 2)
    visitor("l").post("/api/tasks", json={"title": SECRET})
    visitor("m").get("/api/tasks")
    assert SECRET in visitor("l").get("/api/tasks").text
    visitor("n").get("/api/tasks")
    visitor("o").get("/api/tasks")
    assert SECRET not in visitor("l").get("/api/tasks").text
