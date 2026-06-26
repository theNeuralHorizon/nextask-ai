"""
NexTask Voice WebSocket Handler — Gemini Multimodal Audio Bridge

Receives raw audio chunks from the frontend via WebSocket, accumulates
them, then sends the full audio blob to Gemini 2.0 Flash for multimodal
processing and returns a natural-language text response.
"""

import asyncio
import json
from typing import Optional

from fastapi import WebSocket, WebSocketDisconnect
from google.genai import types

VOICE_SYSTEM_PROMPT = (
    "You are NexTask AI, a proactive productivity companion embedded in a smart dashboard. "
    "The user is speaking to you via voice, so keep ALL responses concise — maximum 2-3 sentences. "
    "Be direct, warm, and action-oriented. "
    "You help users: create and prioritize tasks, manage deadlines, reschedule calendar events "
    "intelligently, track goal progress, and get quick status updates. "
    "Never use markdown formatting — your response will be spoken aloud."
)


async def handle_voice_websocket(  # noqa: C901
    websocket: WebSocket,
    client: Optional[object],
) -> None:
    """
    Handle a real-time voice session over WebSocket.

    Protocol:
      - Client sends binary audio chunks (audio/webm;codecs=opus)
      - Client sends JSON text: {"type": "end_of_speech"} when done speaking
      - Client sends JSON text: {"type": "cancel"} for barge-in reset
      - Server sends JSON: {"type": "thinking"} when processing begins
      - Server sends JSON: {"type": "response", "text": "..."} with AI reply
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
                        "text": "Demo mode active — configure Gemini API key for live voice processing.",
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
                                        "Add your Gemini API key in the Settings tab to enable "
                                        "live voice processing with real AI reasoning."
                                    ),
                                    "demo": True,
                                }
                            )
                        )
                        continue

                    # Live mode: send audio to Gemini 2.0 Flash multimodal
                    try:
                        await websocket.send_text(json.dumps({"type": "thinking"}))

                        # Determine MIME type — prefer opus, fall back to webm
                        mime = "audio/webm;codecs=opus"

                        response = client.models.generate_content(  # type: ignore[attr-defined]
                            model="gemini-2.0-flash",
                            contents=types.Content(
                                role="user",
                                parts=[
                                    types.Part.from_bytes(
                                        data=audio_data,
                                        mime_type=mime,
                                    ),
                                    types.Part.from_text(
                                        text=(
                                            "Listen to this voice message and respond helpfully. "
                                            "Keep your response to 2-3 sentences — it will be spoken aloud."
                                        ),
                                    ),
                                ],
                            ),
                            config=types.GenerateContentConfig(
                                system_instruction=VOICE_SYSTEM_PROMPT,
                                temperature=0.7,
                                max_output_tokens=300,
                            ),
                        )

                        response_text: str = (
                            response.text
                            if response.text
                            else "I received your audio but couldn't generate a response. Please try again."
                        )

                        await websocket.send_text(
                            json.dumps(
                                {
                                    "type": "response",
                                    "text": response_text,
                                    "demo": False,
                                }
                            )
                        )

                    except Exception as gemini_err:  # noqa: BLE001
                        err_msg = str(gemini_err)[:160]
                        await websocket.send_text(
                            json.dumps(
                                {
                                    "type": "error",
                                    "text": f"Gemini processing error: {err_msg}",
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
