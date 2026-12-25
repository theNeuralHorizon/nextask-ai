"""
NexTask Analytics & Sanitizer Test Suite
"""

import os
import sys

import pytest
from fastapi.testclient import TestClient

# Ensure backend is importable when running from repo root
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import store
from agents.analytics import ProductivityTrendDetector, TaskSanitizer, VarianceAnalyzer
from main import app

# These tests also read the store directly, so both sides use one visitor session.
SESSION_ID = "1" * 64


@pytest.fixture(autouse=True)
def visitor_session():
    store.use_session(SESSION_ID)


client = TestClient(app, headers={"X-Session-Id": SESSION_ID})


def test_task_sanitizer_heuristics():
    """Verify TaskSanitizer cleans text and correctly imputes estimated hours from keywords."""
    # 1. Escaping and cleaning
    data = {
        "title": "  <b>Urgent</b> task  ",
        "description": "  <script>alert('hack')</script> details  ",
        "priority": "invalid-priority",
        "estimated_hours": 0.0,
    }
    result = TaskSanitizer.sanitize_and_impute(data)
    cleaned = result["cleaned_task"]

    assert cleaned["title"] == "&lt;b&gt;Urgent&lt;/b&gt; task"
    assert (
        cleaned["description"]
        == "&lt;script&gt;alert(&#x27;hack&#x27;)&lt;/script&gt; details"
    )
    assert cleaned["priority"] == "medium"  # defaulted from invalid
    assert result["data_quality_score"] == 100  # no warnings based on length/deadline

    # 2. Imputations
    assert TaskSanitizer.impute_hours("financial report") == 6.0
    assert TaskSanitizer.impute_hours("Prepare presentation slide deck") == 3.0
    assert TaskSanitizer.impute_hours("Review contract with vendor") == 2.0
    assert TaskSanitizer.impute_hours("Engineering sync meeting") == 0.5
    assert TaskSanitizer.impute_hours("Stripe integration database setup") == 8.0
    assert TaskSanitizer.impute_hours("Routine cleanup task") == 2.0  # default


def test_variance_analyzer():
    """Verify VarianceAnalyzer calculates accuracy, variance, and recommendations."""
    # Custom mock task list
    mock_tasks = [
        {
            "completed": True,
            "estimated_hours": 4.0,
            "actual_hours_spent": 5.0,
            "title": "Draft report",
        },  # category: reports
        {
            "completed": True,
            "estimated_hours": 2.0,
            "actual_hours_spent": 2.0,
            "title": "Engineering sync",
        },  # category: general
        {
            "completed": True,
            "estimated_hours": 3.0,
            "actual_hours_spent": 4.5,
            "title": "Create slide deck",
        },  # category: presentations
        {
            "completed": False,
            "estimated_hours": 10.0,
            "actual_hours_spent": None,
            "title": "Incomplete task",
        },
    ]

    analysis = VarianceAnalyzer.analyze_variance(mock_tasks)
    assert analysis["total_completed_tasks"] == 3
    # Average estimated = 3.0, actual = 3.833, variance = +0.833
    assert analysis["average_variance"] > 0
    assert analysis["accuracy_score"] < 100.0
    assert len(analysis["recommendations"]) >= 1


def test_trend_detector_and_anomaly_alerts():
    """Verify trend detector detects productivity anomalies and adds proactive alerts to the store."""
    from datetime import datetime, timedelta

    # Reset store alerts
    for alert in store.get_all_alerts():
        store.dismiss_alert(alert["id"])

    two_days_ago_iso = (datetime.now() - timedelta(days=2)).isoformat()

    # Pre-seed tasks with historical completions (avg > 1.0 per day) and today has 0 completions
    mock_tasks = [
        {
            "completed": True,
            "created_at": two_days_ago_iso,
            "updated_at": two_days_ago_iso,
            "priority": "medium",
            "title": "Completed 1",
        },
        {
            "completed": True,
            "created_at": two_days_ago_iso,
            "updated_at": two_days_ago_iso,
            "priority": "medium",
            "title": "Completed 2",
        },
        {
            "completed": True,
            "created_at": two_days_ago_iso,
            "updated_at": two_days_ago_iso,
            "priority": "medium",
            "title": "Completed 3",
        },
        {
            "completed": True,
            "created_at": two_days_ago_iso,
            "updated_at": two_days_ago_iso,
            "priority": "medium",
            "title": "Completed 4",
        },
        {
            "completed": True,
            "created_at": two_days_ago_iso,
            "updated_at": two_days_ago_iso,
            "priority": "medium",
            "title": "Completed 5",
        },
        {
            "completed": True,
            "created_at": two_days_ago_iso,
            "updated_at": two_days_ago_iso,
            "priority": "medium",
            "title": "Completed 6",
        },
        {
            "completed": True,
            "created_at": two_days_ago_iso,
            "updated_at": two_days_ago_iso,
            "priority": "medium",
            "title": "Completed 7",
        },
        {
            "completed": True,
            "created_at": two_days_ago_iso,
            "updated_at": two_days_ago_iso,
            "priority": "medium",
            "title": "Completed 8",
        },
        {
            "completed": True,
            "created_at": two_days_ago_iso,
            "updated_at": two_days_ago_iso,
            "priority": "medium",
            "title": "Completed 9",
        },
        {
            "completed": True,
            "created_at": two_days_ago_iso,
            "updated_at": two_days_ago_iso,
            "priority": "medium",
            "title": "Completed 10",
        },
        {
            "completed": True,
            "created_at": two_days_ago_iso,
            "updated_at": two_days_ago_iso,
            "priority": "medium",
            "title": "Completed 11",
        },
        {
            "completed": True,
            "created_at": two_days_ago_iso,
            "updated_at": two_days_ago_iso,
            "priority": "medium",
            "title": "Completed 12",
        },
        {
            "completed": True,
            "created_at": two_days_ago_iso,
            "updated_at": two_days_ago_iso,
            "priority": "medium",
            "title": "Completed 13",
        },
        {
            "completed": True,
            "created_at": two_days_ago_iso,
            "updated_at": two_days_ago_iso,
            "priority": "medium",
            "title": "Completed 14",
        },
        {
            "completed": True,
            "created_at": two_days_ago_iso,
            "updated_at": two_days_ago_iso,
            "priority": "medium",
            "title": "Completed 15",
        },
        # 2 critical pending tasks today
        {"completed": False, "priority": "critical", "title": "Overdue task 1"},
        {"completed": False, "priority": "high", "title": "Overdue task 2"},
    ]

    # We pass store so it can inject the productivity warning alert
    analysis = ProductivityTrendDetector.detect_trends_and_anomalies(mock_tasks, store)

    assert analysis["average_completions_per_day"] > 0.0
    assert analysis["anomaly_detected"] is True

    # Check if proactive alert was added to the store
    alerts = store.get_all_alerts()
    productivity_alerts = [a for a in alerts if a.get("category") == "productivity"]
    assert len(productivity_alerts) == 1
    assert "Productivity Anomaly" in productivity_alerts[0]["title"]


def test_analytics_endpoints():
    """Verify that /api/analytics/variance and /api/analytics/trends return valid outputs."""
    # Test variance route
    v_resp = client.get("/api/analytics/variance")
    assert v_resp.status_code == 200
    v_data = v_resp.json()
    assert "accuracy_score" in v_data
    assert "average_variance" in v_data
    assert "recommendations" in v_data
    assert v_data["total_completed_tasks"] >= 6  # due to seeded historical tasks

    # Test trends route
    t_resp = client.get("/api/analytics/trends")
    assert t_resp.status_code == 200
    t_data = t_resp.json()
    assert "weekly_velocity" in t_data
    assert "seasonality" in t_data
    assert "peak_productivity_day" in t_data["seasonality"]


def test_task_creation_sanitization_integration():
    """Verify that POST /api/tasks automatically cleans and imputes missing fields."""
    payload = {
        "title": "  <b>FastAPI</b> report  ",
        "description": "Details about endpoints.",
        "deadline_label": "Next week",
        "estimated_hours": 0.0,  # omitted / 0
        "priority": "critical",
    }

    # Override client API key to trigger active mode without live LLM calls to keep tests reliable
    old_key = store.get_user_api_key()
    store.set_user_api_key("AIzaSyTestKey12345")

    try:
        response = client.post("/api/tasks", json=payload)
        assert response.status_code == 200
        new_task = response.json()

        # Check text sanitization and hour imputation (report keyword -> 6.0 hours)
        assert new_task["title"] == "&lt;b&gt;FastAPI&lt;/b&gt; report"
        assert new_task["estimated_hours"] == 6.0
        assert new_task["priority"] == "critical"
    finally:
        store.set_user_api_key(old_key)
