import React, { useState, useEffect, useRef, useCallback } from "react";
import { cn } from "@/lib/utils";
import { API_BASE, getSessionId } from "@/lib/api";

// Convert http(s) → ws(s) for WebSocket connection
const WS_BASE = API_BASE.replace("https://", "wss://").replace("http://", "ws://");

interface VoiceOrbProps {
  onResponseReceived: (userMessage: string, aiResponse: string) => void;
  isGeneratingBrief?: boolean;
  activeRisksCount?: number;
}

type OrbStatus = "idle" | "connecting" | "listening" | "thinking" | "speaking";

const STYLE_INJECT = `
@keyframes orb-standby {
  0%, 100% { box-shadow: 0 0 20px 4px rgba(99, 102, 241, 0.3); transform: scale(1); }
  50% { box-shadow: 0 0 40px 8px rgba(99, 102, 241, 0.6); transform: scale(1.04); }
}
@keyframes orb-active {
  0%, 100% { box-shadow: 0 0 30px 6px rgba(16, 185, 129, 0.4); transform: scale(1); }
  50% { box-shadow: 0 0 60px 12px rgba(16, 185, 129, 0.7); transform: scale(1.04); }
}
@keyframes orb-alert {
  0%, 100% { box-shadow: 0 0 25px 5px rgba(239, 68, 68, 0.4); transform: scale(1); }
  50% { box-shadow: 0 0 50px 10px rgba(239, 68, 68, 0.75); transform: scale(1.04); }
}
@keyframes orb-voice-ring {
  0% { transform: scale(1); opacity: 0.8; }
  100% { transform: scale(1.8); opacity: 0; }
}

.animate-orb-standby {
  animation: orb-standby 3s infinite ease-in-out;
}
.animate-orb-active {
  animation: orb-active 1.5s infinite ease-in-out;
}
.animate-orb-alert {
  animation: orb-alert 2s infinite ease-in-out;
}
.animate-orb-voice-ring {
  animation: orb-voice-ring 1.8s infinite cubic-bezier(0.16, 1, 0.3, 1);
}
`;

export const VoiceOrb: React.FC<VoiceOrbProps> = ({
  onResponseReceived,
  isGeneratingBrief = false,
  activeRisksCount = 0,
}) => {
  const [status, setStatus] = useState<OrbStatus>("idle");
  const [transcript, setTranscript] = useState<string>("");
  const [heard, setHeard] = useState<string>(""); // What the AI heard/transcribed
  const [error, setError] = useState<string | null>(null);
  const [isWsConnected, setIsWsConnected] = useState(false);

  // Stable refs — never stale in async callbacks
  const wsRef = useRef<WebSocket | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number>(0);
  const statusRef = useRef<OrbStatus>("idle");
  const onResponseRef = useRef(onResponseReceived);
  const speakFnRef = useRef<((text: string) => void) | null>(null);

  // Keep refs fresh every render
  statusRef.current = status;
  onResponseRef.current = onResponseReceived;

  // ── stopRecording ─────────────────────────────────────────────────────────
  const stopRecording = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = 0;
    }
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (canvasRef.current) {
      canvasRef.current.getContext("2d")
        ?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    mediaRecorderRef.current = null;
    analyserRef.current = null;
  }, []);

  // ── connectWebSocket ──────────────────────────────────────────────────────
  const connectWebSocket = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    setStatus("connecting");
    const ws = new WebSocket(`${WS_BASE}/ws/voice`, ["nextask", getSessionId()]);
    ws.binaryType = "arraybuffer";
    wsRef.current = ws;

    ws.onopen = () => {
      setIsWsConnected(true);
      setStatus("idle");
      setError(null);
    };

    ws.onmessage = (event: MessageEvent) => {
      try {
        const msg = JSON.parse(event.data as string) as {
          type: string;
          text?: string;
          heard?: string;
          demo?: boolean;
        };

        switch (msg.type) {
          case "thinking":
            setStatus("thinking");
            setTranscript("NexTask is processing your request…");
            break;

          case "response":
            setTranscript("");
            // Show what was heard (transcript)
            if (msg.heard) {
              setHeard(msg.heard);
              // Clear heard display after 8 seconds
              setTimeout(() => setHeard(""), 8000);
            }
            if (msg.text) {
              speakFnRef.current?.(msg.text);
              // Pass heard text and response to parent (for chat logging)
              onResponseRef.current(msg.heard ?? "", msg.text);
            }
            break;

          case "cancelled":
            setStatus("idle");
            setTranscript("");
            break;

          case "error":
            setError(msg.text ?? "Unknown error");
            setStatus("idle");
            break;

          case "status":
            if (msg.text) setTranscript(msg.text);
            break;

          default:
            break;
        }
      } catch {
        // Ignore non-JSON frames
      }
    };

    ws.onclose = () => {
      setIsWsConnected(false);
      if (statusRef.current !== "listening") setStatus("idle");
    };

    ws.onerror = () => {
      setIsWsConnected(false);
      setError("Voice engine unavailable. Tap to retry.");
      setStatus("idle");
    };
  }, []);

  // ── Mount: connect WS + cleanup on unmount ────────────────────────────────
  useEffect(() => {
    connectWebSocket();
    return () => {
      wsRef.current?.close();
      stopRecording();
      window.speechSynthesis.cancel();
    };
  }, [connectWebSocket, stopRecording]);

  // ── Waveform visualizer ───────────────────────────────────────────────────
  const drawWaveform = useCallback(() => {
    if (!canvasRef.current || !analyserRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const analyser = analyserRef.current;
    const bufLen = analyser.frequencyBinCount;
    const dataArr = new Uint8Array(bufLen);

    const frame = () => {
      if (statusRef.current !== "listening") return;
      animFrameRef.current = requestAnimationFrame(frame);
      analyser.getByteFrequencyData(dataArr);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const barW = (canvas.width / bufLen) * 2;
      let x = 0;

      for (let i = 0; i < bufLen; i++) {
        const barH = (dataArr[i] / 255) * canvas.height * 0.85;
        // Electric blue/cyan gradient per bar matching our theme
        const hue = 200 + (i / bufLen) * 40;
        ctx.fillStyle = `hsla(${hue}, 90%, 65%, 0.85)`;
        ctx.beginPath();
        ctx.roundRect(x, canvas.height - barH, Math.max(barW - 1, 1), barH, 2);
        ctx.fill();
        x += barW;
      }
    };
    frame();
  }, []);

  // ── speakResponse ─────────────────────────────────────────────────────────
  const speakResponse = useCallback((text: string) => {
    window.speechSynthesis.cancel();
    setStatus("speaking");
    const preview = text.length > 80 ? `${text.substring(0, 80)}…` : text;
    setTranscript(preview);

    const clean = text.replace(/[*#_`~]/g, "");
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = "en-US";
    utterance.rate = 1.05;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const best = voices.find((v) =>
      v.name.includes("Google US English") ||
      v.name.includes("Microsoft Aria") ||
      v.name.includes("Natural") ||
      v.name.includes("Samantha")
    );
    if (best) utterance.voice = best;

    utterance.onend = () => {
      setStatus("idle");
      setTranscript("");
    };
    utterance.onerror = () => {
      setStatus("idle");
      setTranscript("");
    };

    window.speechSynthesis.speak(utterance);
  }, []);

  speakFnRef.current = speakResponse;

  // ── startRecording ────────────────────────────────────────────────────────
  const startRecording = useCallback(async () => {
    setError(null);
    setHeard("");

    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Microphone API not supported.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      analyserRef.current = analyser;

      const mimeType =
        MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" :
        MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" :
        "";

      const recOptions: MediaRecorderOptions = mimeType ? { mimeType } : {};
      const recorder = new MediaRecorder(stream, recOptions);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e: BlobEvent) => {
        if (e.data.size > 0 && wsRef.current?.readyState === WebSocket.OPEN) {
          e.data.arrayBuffer().then((buf) => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(buf);
            }
          });
        }
      };

      recorder.start(150);
      setStatus("listening");
      setTranscript("Listening… speak now");
      drawWaveform();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Microphone access denied.";
      setError(msg);
      setStatus("idle");
    }
  }, [drawWaveform]);

  // ── toggleListening ───────────────────────────────────────────────────────
  const handleOrbClick = async () => {
    if (status === "speaking") {
      window.speechSynthesis.cancel();
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "cancel" }));
      }
      await startRecording();
      return;
    }

    if (status === "listening") {
      stopRecording();
      setStatus("thinking");
      setTranscript("Processing audio…");
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "end_of_speech" }));
      } else {
        setError("Connection lost. Reconnecting...");
        connectWebSocket();
        setStatus("idle");
      }
      return;
    }

    if (status === "idle") {
      if (!isWsConnected) {
        connectWebSocket();
        setTimeout(() => {
          startRecording();
        }, 700);
      } else {
        await startRecording();
      }
    }
  };

  // Derived state for reactive animations
  let orbState: "standby" | "active" | "voice" | "alert" = "standby";
  let stateText = "STANDBY";
  let coreOrbClass = "bg-primary shadow-[0_0_24px_rgba(59,130,246,0.55)]";
  let animateClass = "animate-orb-standby";

  if (isGeneratingBrief) {
    orbState = "active";
    stateText = "BRIEF GENERATING";
    coreOrbClass = "bg-emerald-500 shadow-[0_0_24px_rgba(16,185,129,0.65)]";
    animateClass = "animate-orb-active";
  } else if (status === "listening" || status === "speaking" || status === "thinking") {
    orbState = "voice";
    stateText = status === "listening" ? "LISTENING" : status === "thinking" ? "PROCESSING" : "RESPONDING";
    coreOrbClass = status === "listening" ? "bg-cyan-500 shadow-[0_0_24px_rgba(6,182,212,0.65)]" :
                   status === "thinking" ? "bg-purple-500 shadow-[0_0_24px_rgba(168,85,247,0.65)]" :
                   "bg-emerald-500 shadow-[0_0_24px_rgba(16,185,129,0.65)]";
    animateClass = "";
  } else if (activeRisksCount > 0) {
    orbState = "alert";
    stateText = "RISK DETECTED";
    coreOrbClass = "bg-critical shadow-[0_0_24px_rgba(239,68,68,0.65)]";
    animateClass = "animate-orb-alert";
  }

  return (
    <div className="flex flex-col items-center p-6 bg-surface/40 rounded-2xl ring-1 ring-white/5 w-full hover:ring-white/10 transition-shadow">
      <style>{STYLE_INJECT}</style>
      
      {/* Waveform Visualizer & Orb Button */}
      <button
        onClick={handleOrbClick}
        className="relative size-28 flex items-center justify-center focus:outline-none group"
      >
        {/* Core animating glow container */}
        <div className={cn(
          "absolute inset-0 rounded-full transition-all duration-300",
          animateClass,
          orbState === "voice" && "bg-cyan-500/5",
        )} />
        
        {/* Voice active ripple rings */}
        {orbState === "voice" && (
          <>
            <div className="absolute inset-0 rounded-full border border-cyan-500/30 animate-orb-voice-ring" style={{ animationDelay: "0s" }} />
            <div className="absolute inset-0 rounded-full border border-cyan-500/25 animate-orb-voice-ring" style={{ animationDelay: "0.6s" }} />
            <div className="absolute inset-0 rounded-full border border-cyan-500/15 animate-orb-voice-ring" style={{ animationDelay: "1.2s" }} />
          </>
        )}
        
        {/* Decorative inner rings */}
        <div className={cn(
          "absolute inset-3 rounded-full border transition-all duration-300",
          orbState === "voice" ? "border-cyan-500/20" :
          orbState === "active" ? "border-emerald-500/20" :
          orbState === "alert" ? "border-critical/20" : "border-accent/20"
        )} />
        <div className={cn(
          "absolute inset-6 rounded-full border transition-all duration-300",
          orbState === "voice" ? "border-cyan-500/10" :
          orbState === "active" ? "border-emerald-500/10" :
          orbState === "alert" ? "border-critical/10" : "border-accent/10"
        )} />
        
        {/* Core Pulsing Orb */}
        <div
          className={cn(
            "size-9 rounded-full transition-all duration-500",
            coreOrbClass,
            (status === "connecting" || status === "thinking") && "animate-pulse"
          )}
        />
      </button>

      {/* Label and Status */}
      <div className="mt-4 text-center space-y-1.5 w-full">
        <p className="text-sm font-medium">Orbital Agent</p>
        <div className="flex items-center justify-center gap-1.5">
          <span className={cn(
            "size-1.5 rounded-full transition-all duration-300",
            isWsConnected ? "bg-success shadow-[0_0_8px_#10b981]" : "bg-dim"
          )} />
          <p className="text-[10px] text-dim font-mono uppercase tracking-[0.18em]">
            State: <span className={cn(
              orbState === "voice" ? "text-cyan-400" :
              orbState === "active" ? "text-emerald-400" :
              orbState === "alert" ? "text-critical" : "text-accent"
            )}>{stateText}</span>
          </p>
        </div>

        {/* Live Audio Waveform Visualizer */}
        <div className={cn(
          "w-full overflow-hidden transition-all duration-350 bg-black/25 rounded-lg",
          status === "listening" ? "h-10 mt-2 p-1" : "h-0 mt-0"
        )}>
          <canvas
            ref={canvasRef}
            width={240}
            height={40}
            className="w-full h-full"
          />
        </div>

        {/* What the AI Heard (transcript) */}
        {heard && (
          <div className="mt-2 text-left bg-accent/[0.05] border border-accent/15 rounded-lg px-3 py-2 space-y-0.5">
            <p className="text-[9px] font-mono uppercase tracking-widest text-accent">You said</p>
            <p className="text-[11px] text-muted-foreground italic leading-snug">"{heard}"</p>
          </div>
        )}

        {/* Processing / Speaking transcript */}
        {transcript && !heard ? (
          <p className="text-[11px] text-muted-foreground italic bg-white/[0.02] border border-white/5 py-1.5 px-3 rounded-lg max-h-12 overflow-y-auto mt-2 leading-snug">
            {transcript}
          </p>
        ) : !transcript && !heard && (
          <p className="text-[10px] text-dim font-mono uppercase tracking-wider mt-1">
            {isWsConnected ? "Tap to converse" : "Connecting voice..."}
          </p>
        )}

        {error && (
          <p className="text-[11px] text-critical mt-2 font-medium">
            ⚠️ {error}
          </p>
        )}
      </div>
    </div>
  );
};
