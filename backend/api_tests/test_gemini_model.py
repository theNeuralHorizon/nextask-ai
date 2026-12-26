"""Every AI feature must call a model that a new Gemini key can use."""

import json
import os
import sys
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import main
import store
from gemini import GEMINI_MODEL

SESSION = "7" * 64


class Gemini:
    """Stands in for Google, and refuses what it refuses for a new key."""

    def __init__(self, reply):
        self.models = self
        self.reply = reply
        self.answered = 0

    def generate_content(self, *, model, contents, config=None):
        if model != GEMINI_MODEL or model.startswith(("gemini-1.", "gemini-2.")):
            raise RuntimeError(f"404 {model} is no longer available to new users")
        for name in ("temperature", "top_p", "top_k"):
            assert getattr(config, name, None) is None, f"{name} is deprecated"
        self.answered += 1
        return SimpleNamespace(text=self.reply)


@pytest.fixture
def visit(monkeypatch):
    """A visitor's client, with Gemini giving the reply passed in."""

    def start(reply):
        gemini = Gemini(reply)
        monkeypatch.setattr(main, "get_gemini_client", lambda: gemini)
        main.app.dependency_overrides[original] = lambda: gemini
        main.app.state.limiter.reset()
        return gemini, TestClient(main.app, headers={"X-Session-Id": SESSION})

    original = main.get_gemini_client
    yield start
    main.app.dependency_overrides.pop(original, None)
    store._sessions.pop(SESSION, None)


def test_copilot(visit):
    gemini, client = visit("Start with the slides.")
    answer = client.post("/api/chat", json={"message": "What first?"}).json()
    assert answer == {"response": "Start with the slides.", "demo": False}
    assert gemini.answered == 1


def test_morning_brief(visit):
    gemini, client = visit("## A brief")
    brief = client.post("/api/agents/morning-brief").json()
    assert (brief["mode"], brief["narrative"]) == ("gemini", "## A brief")
    assert gemini.answered == 1


def test_inbox_triage(visit):
    gemini, client = visit(json.dumps([{"title": "Sign the lease"}]))
    client.post("/api/agents/triage")
    assert gemini.answered == 1
    assert "[Inbox] Sign the lease" in [
        t["title"] for t in client.get("/api/tasks").json()
    ]


def test_estimate(visit):
    gemini, client = visit("7.5")
    task = {"title": "Paint the fence", "estimated_hours": 0}
    assert client.post("/api/tasks", json=task).json()["estimated_hours"] == 7.5
    assert gemini.answered == 1


def test_voice(visit):
    gemini, client = visit('{"heard": "hello", "response": "Hi"}')
    with client.websocket_connect("/ws/voice") as ws:
        ws.send_bytes(b"audio")
        ws.send_text(json.dumps({"type": "end_of_speech"}))
        while (message := ws.receive_json())["type"] not in ("response", "error"):
            pass
    assert (message["text"], message["demo"]) == ("Hi", False)
    assert gemini.answered == 1
