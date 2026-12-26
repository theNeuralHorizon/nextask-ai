"""Turns the words an email uses for a deadline into a date."""

import re
from datetime import datetime, timedelta

_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
_MONTHS = [
    "jan",
    "feb",
    "mar",
    "apr",
    "may",
    "jun",
    "jul",
    "aug",
    "sep",
    "oct",
    "nov",
    "dec",
]
_DAY_PARTS = {"morning": 9, "noon": 12, "afternoon": 15, "evening": 18, "eod": 18}
_END_OF_DAY = 18

_WEEKDAY = re.compile(
    r"\b(next\s+)?(mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?\b"
)
_MONTH_DAY = re.compile(
    rf"\b({'|'.join(_MONTHS)})[a-z]*\.?\s+(\d{{1,2}})(?:st|nd|rd|th)?\b"
)
_CLOCK = re.compile(r"\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b|\b(\d{1,2}):(\d{2})\b")


def parse_due_date(text: str, sent: datetime) -> datetime | None:
    """Return the deadline text names, counted from when the email was sent.

    A day without a time means 18:00. Returns None when text names no day.
    """
    text = text.lower()
    day = _day(text, sent)
    if day is None:
        return None
    hour, minute = _time(text)
    due = day.replace(hour=hour, minute=minute, second=0, microsecond=0)
    # "Friday 9 AM", written on a Friday afternoon, is a week away.
    if due <= sent and due.date() == sent.date() and _WEEKDAY.search(text):
        due += timedelta(days=7)
    return due


def _day(text: str, sent: datetime) -> datetime | None:
    if match := _MONTH_DAY.search(text):
        month, number = _MONTHS.index(match[1]) + 1, int(match[2])
        try:
            day = sent.replace(month=month, day=number)
            # In December, "January 5" is next year. A date just missed is not.
            if sent - day > timedelta(days=30):
                day = day.replace(year=sent.year + 1)
        except ValueError:
            return None
        return day
    if match := _WEEKDAY.search(text):
        weekday = _DAYS.index(match[2][:3])
        if match[1]:
            return sent + timedelta(days=7 - sent.weekday() + weekday)
        return sent + timedelta(days=(weekday - sent.weekday()) % 7)
    if re.search(r"\btomorrow\b", text):
        return sent + timedelta(days=1)
    if re.search(r"\b(today|tonight|eod)\b", text):
        return sent
    return None


def _time(text: str) -> tuple[int, int]:
    if match := _CLOCK.search(text):
        if match[3]:
            hour = int(match[1]) % 12 + (12 if match[3] == "pm" else 0)
            minute = int(match[2] or 0)
        else:
            hour, minute = int(match[4]), int(match[5])
        if hour < 24 and minute < 60:
            return hour, minute
    for word, hour in _DAY_PARTS.items():
        if re.search(rf"\b{word}\b", text):
            return hour, 0
    return _END_OF_DAY, 0
