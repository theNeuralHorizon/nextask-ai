"""
NexTask Voice WebSocket Handler — Gemini Multimodal Audio Bridge

Receives raw audio chunks from the frontend via WebSocket, accumulates
them, then sends the full audio blob to Gemini 2.0 Flash for multimodal
processing. Returns BOTH the transcribed text (what was heard) and the
AI's task-aware response, and logs the conversation to chat history.
"""

import asyncio
import json
from typing import Optional


from fastapi import WebSocket, WebSocketDisconnect
from google.genai import types


def _build_task_context(store_module) -> str:
    """Build a concise task/goal context string for the AI system prompt."""
    try:
        tasks = store_module.get_all_tasks()
        goals = store_module.get_all_goals()

        pending = [t for t in tasks if not t.get("completed", False)]
        # Top 5 by priority
        priority_order = {"critical": 0, "high": 1, "medium": 2, "low": 3}
        top_tasks = sorted(
            pending,
            key=lambda t: priority_order.get(t.get("priority", "medium"), 2),
        )[:5]

        task_lines = [
            f"  [{t.get('priority', 'medium').upper()}] {t['title']} — due {t.get('deadline_label', 'TBD')}, "
            f"est. {t.get('estimated_hours', 2)}h"
            for t in top_tasks
        ]
        goal_lines = [
            f"  {g['title']}: {g.get('progress', 0)}% complete" for g in goals
        ]

        context = "CURRENT TASKS:\n"
        context += "\n".join(task_lines) if task_lines else "  (none)"
        context += "\n\nGOALS:\n"
        context += "\n".join(goal_lines) if goal_lines else "  (none)"
        return context
    except Exception:
        return "(task context unavailable)"


async def handle_voice_websocket(  # noqa: C901
    websocket: WebSocket,
    client: Optional[object],
    store_module=None,
) -> None:
    """
    Handle a real-time voice session over WebSocket.

    Protocol:
      - Client sends binary audio chunks (audio/webm;codecs=opus)
      - Client sends JSON text: {"type": "end_of_speech"} when done speaking
      - Client sends JSON text: {"type": "cancel"} for barge-in reset
      - Server sends JSON: {"type": "thinking"} when processing begins
      - Server sends JSON: {"type": "response", "text": "...", "heard": "..."} with AI reply
      - Server sends JSON: {"type": "error", "text": "..."} on failure
    """
    await websocket.accept()
    audio_buffer: bytearray = bytearray()

    try:
        # Initial handshake status message
        if client:
            await websocket.send_text(
                json.dumps(
                    {
                        "type": "status",
                        "text": "Voice engine connected — start speaking!",
                    }
                )
            )
        else:
            await websocket.send_text(
                json.dumps(
                    {
                        "type": "status",
                        "text": "Demo mode active — voice is available once API key is set in backend .env.",
                    }
                )
            )

        while True:
            # 30-second idle timeout keeps the connection alive with a ping
            try:
                data = await asyncio.wait_for(websocket.receive(), timeout=30.0)
            except asyncio.TimeoutError:
                try:
                    await websocket.send_text(json.dumps({"type": "ping"}))
                except Exception:  # noqa: BLE001
                    break
                continue

            # ── Binary audio chunk received ──────────────────────────────
            if data.get("bytes"):
                audio_buffer.extend(data["bytes"])

            # ── Text control message received ────────────────────────────
            elif data.get("text"):
                try:
                    msg: dict = json.loads(data["text"])
                except json.JSONDecodeError:
                    continue

                msg_type: str = msg.get("type", "")

                # ── End of speech: process accumulated audio ────────────
                if msg_type == "end_of_speech":
                    if not audio_buffer:
                        await websocket.send_text(
                            json.dumps(
                                {
                                    "type": "error",
                                    "text": "No audio received. Please try speaking again.",
                                }
                            )
                        )
                        continue

                    audio_data = bytes(audio_buffer)
                    audio_buffer = bytearray()

                    # Demo mode: return canned response
                    if not client:
                        await websocket.send_text(
                            json.dumps(
                                {
                                    "type": "response",
                                    "text": (
                                        "I am running in Demo Mode. "
                                        "The Gemini API key is set in the backend .env file to enable "
                                        "live voice processing with real AI reasoning."
                                    ),
                                    "heard": "",
                                    "demo": True,
                                }
                            )
                        )
                        continue

                    # Live mode: send audio + task context to Gemini
                    try:
                        await websocket.send_text(json.dumps({"type": "thinking"}))

                        # Build task context for task-aware responses
                        task_context = (
                            _build_task_context(store_module) if store_module else ""
                        )

                        mime = "audio/webm;codecs=opus"

                        # Ask Gemini to both transcribe AND respond with task awareness
                        full_prompt = (
                            "You are NexTask AI, embedded in a smart productivity dashboard. "
                            "A user just spoke to you via voice. "
                            "Your job is to:\n"
                            "1. Transcribe exactly what you heard (field 'heard')\n"
                            "2. Give a helpful, concise response (2-3 sentences) based on their request "
                            "and their current task context (field 'response')\n"
                            "Your response will be spoken aloud — NO markdown, NO bullet points.\n"
                            "Be direct, warm, and action-oriented.\n\n"
                            f"USER'S CURRENT CONTEXT:\n{task_context}\n\n"
                            "Respond ONLY with valid JSON in exactly this format "
                            "(no markdown fences, no extra text):\n"
                            '{"heard": "<exact transcription of what you heard>", '
                            '"response": "<your helpful 2-3 sentence response>"}'
                        )

                        response = client.models.generate_content(  # type: ignore[attr-defined]
                            model="gemini-2.5-flash",
                            contents=types.Content(
                                role="user",
                                parts=[
                                    types.Part.from_bytes(
                                        data=audio_data,
                                        mime_type=mime,
                                    ),
                                    types.Part.from_text(text=full_prompt),
                                ],
                            ),
                            config=types.GenerateContentConfig(
                                temperature=0.7,
                                max_output_tokens=400,
                            ),
                        )

                        raw = (response.text or "").strip()

                        # Parse JSON response
                        heard_text = ""
                        response_text = raw

                        try:
                            # Strip markdown code fences if present
                            if raw.startswith("```"):
                                raw = raw.split("```")[1]
                                if raw.startswith("json"):
                                    raw = raw[4:]
                            parsed = json.loads(raw.strip())
                            heard_text = parsed.get("heard", "")
                            response_text = parsed.get("response", raw)
                        except (json.JSONDecodeError, KeyError):
                            # If JSON parsing fails, use raw text as response
                            heard_text = ""
                            response_text = (
                                raw
                                if raw
                                else "I received your audio but couldn't generate a response. Please try again."
                            )

                        # Log voice conversation to chat history
                        if store_module:
                            if heard_text:
                                store_module.append_chat(
                                    "user", f"[Voice] {heard_text}"
                                )
                            store_module.append_chat("assistant", response_text)
                            # Update agent status
                            if hasattr(store_module, "update_agent_status"):
                                store_module.update_agent_status(
                                    "voice",
                                    f'Processed: "{heard_text[:60]}"'
                                    if heard_text
                                    else "Processed audio",
                                )

                        await websocket.send_text(
                            json.dumps(
                                {
                                    "type": "response",
                                    "text": response_text,
                                    "heard": heard_text,
                                    "demo": False,
                                }
                            )
                        )

                    except Exception as gemini_err:  # noqa: BLE001
                        err_msg = str(gemini_err)
                        is_fallback = (
                            "429" in err_msg
                            or "quota" in err_msg.lower()
                            or "exhausted" in err_msg.lower()
                            or "getaddrinfo" in err_msg
                            or "ssl" in err_msg.lower()
                            or "timeout" in err_msg.lower()
                            or "404" in err_msg
                            or "not found" in err_msg.lower()
                        )

                        if is_fallback:
                            fallback_text = (
                                "The voice companion is currently running in offline fallback mode. "
                                "I can hear your audio, but the Gemini API is rate-limited or unreachable. "
                                "You can continue using the dashboard controls for scheduling, alerts, and task tracking."
                            )
                            # Log voice conversation to chat history
                            if store_module:
                                store_module.append_chat("user", "[Voice Input]")
                                store_module.append_chat(
                                    "assistant", f"⚠️ {fallback_text}"
                                )
                                # Update agent status
                                if hasattr(store_module, "update_agent_status"):
                                    store_module.update_agent_status(
                                        "voice",
                                        "Offline Fallback (Gemini Offline)",
                                        "error",
                                    )

                            await websocket.send_text(
                                json.dumps(
                                    {
                                        "type": "response",
                                        "text": fallback_text,
                                        "heard": "Audio speech detected",
                                        "demo": True,
                                    }
                                )
                            )
                        else:
                            await websocket.send_text(
                                json.dumps(
                                    {
                                        "type": "error",
                                        "text": f"Gemini processing error: {err_msg[:160]}",
                                    }
                                )
                            )

                # ── Cancel / barge-in: discard buffer ──────────────────
                elif msg_type == "cancel":
                    audio_buffer = bytearray()
                    await websocket.send_text(json.dumps({"type": "cancelled"}))

                # ── Client keepalive pong ───────────────────────────────
                elif msg_type == "ping":
                    await websocket.send_text(json.dumps({"type": "pong"}))

    except WebSocketDisconnect:
        pass  # Client disconnected cleanly
    except Exception:  # noqa: BLE001
        try:
            await websocket.send_text(
                json.dumps(
                    {
                        "type": "error",
                        "text": "Voice session encountered an unexpected error. Please refresh.",
                    }
                )
            )
        except Exception:  # noqa: BLE001
            pass
