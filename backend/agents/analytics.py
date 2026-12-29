"""
NexTask — Preprocessing & Analytics Agents
Implements TaskSanitizer, VarianceAnalyzer, and ProductivityTrendDetector
using only Python standard library to ensure seamless CI/CD execution.
"""

import statistics
import uuid
from datetime import datetime, timedelta
from typing import Any

from gemini import GEMINI_MODEL


class TaskSanitizer:
    """
    Cleans task details, standardizes priorities, and imputes missing metadata (like estimated hours).
    """

    @staticmethod
    def sanitize_text(text: str) -> str:
        """Strip whitespace. The frontend escapes text when it shows it."""
        if not text:
            return ""
        return text.strip()

    @classmethod
    def impute_hours(
        cls, title: str, description: str = "", gemini_client: Any = None
    ) -> float:
        """
        Impute missing estimated hours using natural language keyword mapping or Gemini LLM.
        """
        title_lower = title.lower()

        # If Gemini client is available, try to get a smart estimation
        if gemini_client:
            try:
                from google.genai import types

                prompt = (
                    f"Estimate the hours needed to complete the task: '{title}'. "
                    f"Description: '{description}'. "
                    f"Respond with ONLY a number (float or int). Example: 3.5"
                )
                response = gemini_client.models.generate_content(
                    model=GEMINI_MODEL,
                    contents=[
                        types.Content(
                            role="user", parts=[types.Part.from_text(text=prompt)]
                        )
                    ],
                )
                raw_text = response.text.strip()
                # Clean and parse numeric output
                import re

                match = re.search(r"[-+]?\d*\.\d+|\d+", raw_text)
                if match:
                    val = float(match.group())
                    if 0.1 <= val <= 100.0:
                        return round(val, 2)
            except Exception as e:  # noqa: BLE001
                print(f"Effort estimate failed, using heuristics: {e}")

        # Heuristic keyword matching
        if "report" in title_lower or "analysis" in title_lower:
            return 6.0
        elif (
            "slide" in title_lower
            or "presentation" in title_lower
            or "deck" in title_lower
        ):
            return 3.0
        elif (
            "review" in title_lower
            or "audit" in title_lower
            or "contract" in title_lower
        ):
            return 2.0
        elif (
            "meeting" in title_lower
            or "sync" in title_lower
            or "standup" in title_lower
        ):
            return 0.5
        elif (
            "stripe" in title_lower
            or "database" in title_lower
            or "setup" in title_lower
            or "integrate" in title_lower
        ):
            return 8.0
        elif (
            "email" in title_lower or "triage" in title_lower or "brief" in title_lower
        ):
            return 1.0

        return 2.0  # standard default

    @classmethod
    def sanitize_and_impute(
        cls, task_data: dict[str, Any], gemini_client: Any = None
    ) -> dict[str, Any]:
        """
        Sanitize strings and impute missing estimated hours or priorities.
        Returns cleaned task data and data quality warnings.
        """
        title = cls.sanitize_text(task_data.get("title", "Untitled Task"))
        description = cls.sanitize_text(task_data.get("description", ""))
        priority = task_data.get("priority", "medium").lower()
        if priority not in ["critical", "high", "medium", "low"]:
            priority = "medium"

        est_hours = task_data.get("estimated_hours")
        if est_hours is None or est_hours <= 0:
            est_hours = cls.impute_hours(title, description, gemini_client)

        warnings = []
        # Check deadline in the past
        deadline_iso = task_data.get("deadline")
        if deadline_iso:
            try:
                deadline_dt = datetime.fromisoformat(deadline_iso)
                if deadline_dt < datetime.now():
                    warnings.append("Warning: Deadline is in the past.")
            except (TypeError, ValueError):
                pass

        if len(title) < 5:
            warnings.append("Warning: Title is extremely brief and might lack context.")

        return {
            "cleaned_task": {
                "title": title,
                "description": description,
                "priority": priority,
                "estimated_hours": est_hours,
            },
            "warnings": warnings,
            "data_quality_score": max(0, 100 - len(warnings) * 20),
        }


class VarianceAnalyzer:
    """
    Computes estimation variance, accuracy scores, and generates project duration recommendations.
    """

    @classmethod
    def analyze_variance(cls, tasks: list[dict[str, Any]]) -> dict[str, Any]:
        """
        Analyze completed tasks to evaluate variance between estimated vs actual hours.

        Only tasks whose real hours are recorded count. With none, the scores are None.
        """
        completed_tasks = [
            t
            for t in tasks
            if t.get("completed")
            and (t.get("estimated_hours") or 0) > 0
            and t.get("actual_hours_spent") is not None
        ]

        if not completed_tasks:
            return {
                "total_completed_tasks": 0,
                "accuracy_score": None,
                "average_variance": None,
                "average_variance_percentage": None,
                "critical_deviations": [],
                "recommendations": [
                    "No finished task has its real hours recorded, so estimates cannot be judged yet."
                ],
            }

        variances = []
        variance_percentages = []
        critical_deviations = []
        category_stats = {}

        for t in completed_tasks:
            est = float(t["estimated_hours"])
            act = float(t["actual_hours_spent"])

            var = act - est
            pct = (var / est) * 100.0
            variances.append(var)
            variance_percentages.append(pct)

            # Define category based on keywords
            category = "general"
            title_lower = t.get("title", "").lower()
            if "report" in title_lower or "analysis" in title_lower:
                category = "reports"
            elif (
                "deck" in title_lower
                or "slide" in title_lower
                or "presentation" in title_lower
            ):
                category = "presentations"
            elif (
                "code" in title_lower
                or "database" in title_lower
                or "setup" in title_lower
                or "stripe" in title_lower
            ):
                category = "development"
            elif (
                "review" in title_lower
                or "audit" in title_lower
                or "contract" in title_lower
            ):
                category = "reviews"

            if category not in category_stats:
                category_stats[category] = {
                    "estimates": [],
                    "actuals": [],
                    "variances": [],
                    "pcts": [],
                }
            category_stats[category]["estimates"].append(est)
            category_stats[category]["actuals"].append(act)
            category_stats[category]["variances"].append(var)
            category_stats[category]["pcts"].append(pct)

            # Flag tasks with actual overrun > 40%
            if pct > 40.0:
                critical_deviations.append(
                    {
                        "task_id": t.get("id"),
                        "title": t.get("title"),
                        "estimated_hours": est,
                        "actual_hours_spent": act,
                        "overrun_percentage": round(pct, 1),
                    }
                )

        avg_var = sum(variances) / len(variances)
        avg_pct = sum(variance_percentages) / len(variance_percentages)
        accuracy = max(0.0, min(100.0, 100.0 - abs(avg_pct)))

        # Build recommendations
        recommendations = []
        for cat, stats in category_stats.items():
            cat_avg_pct = sum(stats["pcts"]) / len(stats["pcts"])
            if cat_avg_pct > 20.0:
                recommendations.append(
                    f"You underestimate {cat} tasks by {round(cat_avg_pct, 1)}% on average. "
                    f"Add a buffer to future task estimates in this category."
                )
            elif cat_avg_pct < -20.0:
                recommendations.append(
                    f"You overestimate {cat} tasks by {round(abs(cat_avg_pct), 1)}% on average. "
                    f"Consider allocating slightly less time for these in your schedule."
                )

        if not recommendations:
            if accuracy >= 85.0:
                recommendations.append(
                    "Excellent estimation accuracy! Keep doing what you're doing."
                )
            else:
                recommendations.append(
                    "Your overall estimations are balanced, but monitor category-specific patterns as you complete more tasks."
                )

        return {
            "total_completed_tasks": len(completed_tasks),
            "accuracy_score": round(accuracy, 1),
            "average_variance": round(avg_var, 2),
            "average_variance_percentage": round(avg_pct, 1),
            "critical_deviations": critical_deviations,
            "recommendations": recommendations,
        }

    @staticmethod
    def format_score(value: float | None, pattern: str) -> str:
        return "not known yet" if value is None else pattern.format(value)


class ProductivityTrendDetector:
    """
    Analyzes daily completion counts to detect performance trends and flag completion anomalies.
    """

    @classmethod
    def detect_trends_and_anomalies(
        cls, tasks: list[dict[str, Any]], store_module: Any = None
    ) -> dict[str, Any]:
        """
        Analyze daily completion rates over the last 14 days and flag anomalies.
        """
        now = datetime.now()
        day_range = 14
        daily_completions = {
            (now - timedelta(days=i)).date(): 0 for i in range(day_range)
        }

        completed_tasks = [t for t in tasks if t.get("completed")]

        for t in completed_tasks:
            # Parse completed timestamp (fallback to created_at or updated if not set)
            completed_time_iso = (
                t.get("updated_at") or t.get("created_at") or now.isoformat()
            )
            try:
                comp_date = datetime.fromisoformat(completed_time_iso).date()
                if comp_date in daily_completions:
                    daily_completions[comp_date] += 1
            except (TypeError, ValueError):
                pass

        completion_counts = [
            daily_completions[d] for d in sorted(daily_completions.keys())
        ]

        # Calculate statistics
        avg_completion_rate = statistics.mean(completion_counts)

        # Anomaly detection: check if today's completion count represents a significant drop
        today_date = now.date()
        today_completions = daily_completions.get(today_date, 0)

        anomaly_detected = False
        anomaly_reason = ""

        # Anomaly trigger: 0 completions today when historical average is > 0.5/day and high priority tasks are pending
        if today_completions == 0 and avg_completion_rate > 0.5:
            pending_critical = len(
                [
                    t
                    for t in tasks
                    if not t.get("completed")
                    and t.get("priority") in ["critical", "high"]
                ]
            )
            if pending_critical > 0:
                anomaly_detected = True
                anomaly_reason = f"Productivity Drop: 0 tasks completed today vs. historical average of {avg_completion_rate:.1f} per day, with {pending_critical} high-priority tasks pending."

        # Add a proactive alert if a productivity anomaly is detected
        if anomaly_detected and store_module:
            # Avoid duplicate warnings: check if there's already a productivity warning alert
            alerts = store_module.get_all_alerts()
            has_warning = any(a.get("category") == "productivity" for a in alerts)

            if not has_warning:
                alert_id = f"productivity-{uuid.uuid4().hex[:8]}"
                store_module.add_alert(
                    {
                        "id": alert_id,
                        "title": "⚠️ Productivity Anomaly Detected",
                        "description": (
                            f"Your task completion velocity dropped significantly today compared to your 14-day average of {avg_completion_rate:.1f} tasks/day. "
                            "I suggest reviewing your calendar and blocking focus time to catch up on pending tasks."
                        ),
                        "type": "warning",
                        "category": "productivity",
                        "actionLabel": "Block Focus Time",
                        "created_at": now.isoformat(),
                    }
                )

        # Assess Seasonality: group completions by weekday
        weekday_names = [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday",
        ]
        weekday_stats = {name: [] for name in weekday_names}

        for date_obj, count in daily_completions.items():
            day_name = weekday_names[date_obj.weekday()]
            weekday_stats[day_name].append(count)

        weekday_averages = {
            day: round(statistics.mean(counts), 1) if counts else 0.0
            for day, counts in weekday_stats.items()
        }

        # Find most productive weekday
        best_day = max(weekday_averages, key=weekday_averages.get)
        worst_day = min(weekday_averages, key=weekday_averages.get)

        return {
            "daily_completions": {str(k): v for k, v in daily_completions.items()},
            "average_completions_per_day": round(avg_completion_rate, 2),
            "weekly_velocity": round(avg_completion_rate * 7, 1),
            "anomaly_detected": anomaly_detected,
            "anomaly_reason": anomaly_reason,
            "seasonality": {
                "weekday_averages": weekday_averages,
                "peak_productivity_day": best_day,
                "trough_productivity_day": worst_day,
            },
        }
