"""The Gemini model that every AI feature calls."""

import os

GEMINI_MODEL = os.getenv("GEMINI_MODEL") or "gemini-3.5-flash-lite"
